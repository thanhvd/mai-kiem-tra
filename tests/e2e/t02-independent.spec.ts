import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { DEV_URL } from '../../playwright.config.ts';
import { expectReadableByFinger, readStory } from './finger.ts';

/** Filled by `spyOnAudio`. The game itself knows nothing about it. */
interface AudioSpy {
  contexts: AudioContext[];
  /** Loudest sample currently leaving the game, and the loudest one so far. */
  level: number;
  peak: number;
  /** When the last sound left the game, on the clock of the audio device. Looks back 0.7 seconds. */
  lastHeardAt: () => number;
}

test.use({
  hasTouch: true,
  viewport: { width: 390, height: 844 },
  // Chromium's strict policy. The similarly named `user-gesture-required` does
  // not cover Web Audio: contexts start running there without any gesture.
  launchOptions: { args: ['--autoplay-policy=document-user-activation-required'] },
});

/**
 * Evaluates without a user gesture. `page.evaluate`, and with it every locator
 * query and assertion, counts as one and would unlock audio by itself.
 */
async function peek(page: Page, expression: string): Promise<unknown> {
  const session = await page.context().newCDPSession(page);
  const { result, exceptionDetails } = await session.send('Runtime.evaluate', {
    expression,
    userGesture: false,
    returnByValue: true,
  });
  await session.detach();
  if (exceptionDetails) {
    throw new Error(exceptionDetails.text);
  }
  return result.value;
}

const sceneData = (page: Page, key: 'scene' | 'reaction') =>
  peek(page, `document.querySelector('[data-scene]')?.dataset.${key}`);
const contextStates = (page: Page) => peek(page, 'audioSpy.contexts.map((c) => c.state)');
const wasActivated = (page: Page) => peek(page, 'navigator.userActivation.hasBeenActive');

async function centreOf(page: Page, selector: string): Promise<{ x: number; y: number }> {
  const centre = await peek(
    page,
    `(() => {
      const box = document.querySelector('${selector}').getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    })()`,
  );
  return centre as { x: number; y: number };
}

async function spyOnAudio(page: Page) {
  await page.addInitScript(() => {
    const spy: AudioSpy = { contexts: [], level: 0, peak: 0, lastHeardAt: () => NaN };
    Object.assign(window, { audioSpy: spy });
    window.AudioContext = class extends window.AudioContext {
      constructor(options?: AudioContextOptions) {
        super(options);
        spy.contexts.push(this);
      }
    };
    const connect = Reflect.get(AudioNode.prototype, 'connect') as (to: AudioNode) => AudioNode;
    Reflect.set(AudioNode.prototype, 'connect', function (this: AudioNode, to: AudioNode) {
      if (to instanceof AudioDestinationNode) {
        const analyser = to.context.createAnalyser();
        connect.call(this, analyser);
        const samples = new Float32Array(analyser.fftSize);
        setInterval(() => {
          analyser.getFloatTimeDomainData(samples);
          spy.level = Math.max(...samples.map(Math.abs));
          spy.peak = Math.max(spy.peak, spy.level);
        }, 5);
        // The timer above stands still while the page is busy, for example starting Phaser, and
        // the sound lasts only 300 ms. The audio thread keeps about the last 2.5 seconds here,
        // so the sound is still found unless the page was busy for longer than that.
        const history = [0, 1, 2, 3].map((part) => {
          const memory = to.context.createAnalyser();
          memory.fftSize = 32768;
          const delay = to.context.createDelay(3);
          delay.delayTime.value = (part * 0.9 * memory.fftSize) / to.context.sampleRate;
          connect.call(this, delay);
          connect.call(delay, memory);
          return memory;
        });
        const past = new Float32Array(32768);
        spy.lastHeardAt = () => {
          history[0]?.getFloatTimeDomainData(past);
          const silent = past.length - 1 - past.findLastIndex((sample) => Math.abs(sample) > 0.001);
          return to.context.currentTime - silent / to.context.sampleRate;
        };
        setInterval(() => {
          for (const memory of history) {
            memory.getFloatTimeDomainData(past);
            spy.peak = past.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), spy.peak);
          }
        }, 200);
      }
      return connect.call(this, to);
    });
  });
}

/** A failure tells a sound that was never started (context, status line) from one that was missed. */
async function expectSoundPlayed(page: Page) {
  await expect
    .poll(() =>
      peek(
        page,
        `audioSpy.peak > 0.05 ? 'heard' : JSON.stringify({
          peak: audioSpy.peak,
          contexts: audioSpy.contexts.map((c) => [c.state, c.currentTime]),
          status: document.querySelector('.status')?.textContent,
        })`,
      ),
    )
    .toBe('heard');
}

const FIRST_GESTURES: Record<string, (page: Page) => Promise<void>> = {
  'mouse on the button': async (page) => {
    const { x, y } = await centreOf(page, '.primary-action');
    await page.mouse.click(x, y);
  },
  'touch on the button': async (page) => {
    const { x, y } = await centreOf(page, '.primary-action');
    await page.touchscreen.tap(x, y);
  },
  'mouse on Minh': async (page) => {
    const { x, y } = await centreOf(page, 'canvas');
    await page.mouse.click(x, y);
  },
  'touch on Minh': async (page) => {
    const { x, y } = await centreOf(page, 'canvas');
    await page.touchscreen.tap(x, y);
  },
  'keyboard on the button': async (page) => {
    // Loudspeaker, story, since T11 the notebook, since T13 the student, and since T14 the bag come first.
    await expect(page.getByRole('button', { name: 'Mở balo' })).toBeVisible();
    for (let i = 0; i < 6; i += 1) {
      await page.keyboard.press('Tab');
    }
    await page.keyboard.press('Enter');
  },
};

for (const [name, gesture] of Object.entries(FIRST_GESTURES)) {
  test(`T02-A ${name} really unlocks blocked audio`, async ({ page }) => {
    await spyOnAudio(page);
    await page.goto('/');
    await expect.poll(() => sceneData(page, 'scene')).toBe('ready');
    expect(await contextStates(page)).toEqual([]);

    // Control: this page is not allowed to make a sound yet.
    expect(await wasActivated(page)).toBe(false);
    await peek(page, 'window.blocked = new AudioContext(); blocked.resume(); 0');
    await page.waitForTimeout(300);
    expect(await contextStates(page)).toEqual(['suspended']);

    await gesture(page);
    await expect.poll(() => peek(page, 'audioSpy.contexts.at(-1).state')).toBe('running');
    await expectSoundPlayed(page);
    expect(await peek(page, 'audioSpy.contexts.length')).toBe(2);
    expect(await sceneData(page, 'reaction')).toBe('1');
  });
}

test('T02-A StrictMode remount leaves one canvas, one reaction and one audio context', async ({
  page,
}) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    // Headless Chromium reports readback stalls, even when no screenshot is taken.
    if (
      ['error', 'warning'].includes(message.type()) &&
      !message.text().includes('GPU stall due to ReadPixels')
    ) {
      problems.push(message.text());
    }
  });
  await spyOnAudio(page);
  await page.goto(DEV_URL);
  await expect.poll(() => sceneData(page, 'scene')).toBe('ready');
  // A leaked first mount would have added its canvas by now.
  await page.waitForTimeout(500);
  await expect(page.locator('canvas')).toHaveCount(1);
  expect(await contextStates(page)).toEqual([]);

  await page.getByRole('button', { name: 'Chào Minh' }).click();
  await expect.poll(() => sceneData(page, 'reaction')).toBe('1');
  const minh = await centreOf(page, 'canvas');
  await page.mouse.click(minh.x, minh.y);
  await expect.poll(() => sceneData(page, 'reaction')).toBe('2');
  await page.waitForTimeout(300);
  expect(await sceneData(page, 'reaction')).toBe('2');
  await expect.poll(() => contextStates(page)).toEqual(['running']);
  expect(problems).toEqual([]);
});

test('T02-A rapid presses count once each and muting silences a playing sound', async ({
  page,
}) => {
  await spyOnAudio(page);
  await page.goto('/');
  await expect.poll(() => sceneData(page, 'scene')).toBe('ready');
  const { x, y } = await centreOf(page, '.primary-action');
  for (let i = 0; i < 20; i += 1) {
    await page.mouse.click(x, y);
  }
  await expect.poll(() => sceneData(page, 'reaction')).toBe('20');
  await expect.poll(() => contextStates(page)).toEqual(['running']);
  await expect.poll(() => peek(page, 'audioSpy.level')).toBe(0);

  // Timed inside the page, because the sound lasts only 300 ms, and by the clock of the audio
  // device, because a busy page notices the silence late.
  const levels = await page.evaluate(async () => {
    const spy = Reflect.get(window, 'audioSpy') as AudioSpy;
    const heard = async (wanted: (level: number) => boolean) => {
      const deadline = performance.now() + 2000;
      while (!wanted(spy.level) && performance.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 2));
      }
      return spy.level;
    };
    document.querySelector<HTMLElement>('.primary-action')?.click();
    const playing = await heard((level) => level > 0.05);
    const mutedAt = spy.contexts[0]?.currentTime ?? NaN;
    document.querySelector<HTMLElement>('.sound-toggle')?.click();
    const muted = await heard((level) => level === 0);
    return { playing, muted, silentAfter: (spy.lastHeardAt() - mutedAt) * 1000 };
  });
  expect(levels.playing).toBeGreaterThan(0.05);
  expect(levels.muted).toBe(0);
  // Well before the sound would have ended on its own.
  expect(levels.silentAfter).toBeLessThan(150);
});

test('T02-A pressing before the scene is ready plays sound now and the reaction later', async ({
  page,
}) => {
  let release: (() => void) | undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/minh-body[^/]*\.svg/, async (route) => {
    await held;
    await route.continue();
  });
  await spyOnAudio(page);
  await page.goto('/');
  const greet = page.getByRole('button', { name: 'Chào Minh' });
  await greet.click();
  await expectSoundPlayed(page);
  expect(await sceneData(page, 'scene')).toBe('loading');
  expect(await sceneData(page, 'reaction')).toBeUndefined();

  release?.();
  await expect.poll(() => sceneData(page, 'scene')).toBe('ready');
  await expect.poll(() => sceneData(page, 'reaction')).toBe('1');
  await expect(page.getByRole('status')).toHaveText('Minh: “Chào cậu!”');
  await greet.click();
  await expect.poll(() => sceneData(page, 'reaction')).toBe('2');
});

test('T02-A unreachable art is explained and the buttons keep working', async ({ page }) => {
  await page.route(/minh-body[^/]*\.svg/, (route) => route.abort());
  await spyOnAudio(page);
  await page.goto('/');
  // Phaser retries for about three seconds before it gives up.
  await expect(page.getByRole('status')).toHaveText(
    'Chưa mở được khung cảnh. Hãy tải lại trang.',
    { timeout: 15_000 },
  );
  await page.getByRole('button', { name: 'Chào Minh' }).click();
  await expectSoundPlayed(page);
  const toggle = page.getByRole('button', { name: 'Âm thanh' });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
});

for (const size of [
  { width: 320, height: 568 },
  { width: 568, height: 320 },
]) {
  test(`T02-B ${size.width}x${size.height} with 200% text is read by finger scrolling`, async ({
    page,
  }) => {
    // Swiping still has to be done in 20 s. The rest lets a failure say how far the story got.
    test.setTimeout(60_000);
    await page.setViewportSize(size);
    await page.goto('/');
    await expect.poll(() => sceneData(page, 'scene')).toBe('ready');
    await page.addStyleTag({ content: 'html { font-size: 200%; }' });

    await expect(page.getByRole('region', { name: 'Câu chuyện' })).toBeVisible();
    const session = await page.context().newCDPSession(page);
    expect(await readStory(session)).toMatchObject({ isLastLineSeen: false });
    await expectReadableByFinger(session);
    // The page itself stays put, so the button is still under the thumb.
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await page.getByRole('button', { name: 'Chào Minh' }).tap();
    await expect.poll(() => sceneData(page, 'reaction')).toBe('1');
  });
}
