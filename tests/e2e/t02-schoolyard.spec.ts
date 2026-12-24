import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

declare global {
  interface Window {
    /** Filled by the init script below. The game itself knows nothing about it. */
    openedAudio: AudioContext[];
  }
}

const STORY_START = 'Nắng sớm rải vàng khắp sân trường';
const STORY_END = 'mình phải tìm lại hộp bút cho bằng được!”';
const PHONE = { width: 390, height: 844 };
const SMALL_PHONE = { width: 320, height: 568 };
const DESKTOP = { width: 1280, height: 720 };

const host = (page: Page) => page.locator('[data-scene]');
const greetButton = (page: Page) => page.getByRole('button', { name: 'Chào Minh' });
const soundToggle = (page: Page) => page.getByRole('button', { name: 'Âm thanh' });
const audioStates = (page: Page) =>
  page.evaluate(() => window.openedAudio.map((context) => context.state));

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = [];
  page.on('console', (message) => {
    // Headless Chromium reports readback stalls, even when no screenshot is taken.
    if (
      ['error', 'warning'].includes(message.type()) &&
      !message.text().includes('GPU stall due to ReadPixels')
    ) {
      problems.push(message.text());
    }
  });
  page.on('pageerror', (error) => problems.push(error.message));
  await page.addInitScript(() => {
    window.openedAudio = [];
    window.AudioContext = class extends window.AudioContext {
      constructor(options?: AudioContextOptions) {
        super(options);
        window.openedAudio.push(this);
      }
    };
  });
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

async function openYard(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size);
  await page.goto('/');
  await expect(host(page)).toHaveAttribute('data-scene', 'ready');
  await expect(page.locator('canvas')).toHaveCount(1);
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error('Element has no box');
  }
  return box;
}

/** Page position of a point given in the 1024 x 512 units of schoolyard.svg. */
async function yardPoint(page: Page, x: number, y: number) {
  const box = await boxOf(page.locator('canvas'));
  const scale = Math.max(box.width / 1024, box.height / 512);
  return {
    x: box.x + box.width / 2 + (x - 512) * scale,
    y: box.y + box.height - (512 - y) * scale,
  };
}

/** Mean brightness (0-255) of a small square around a yard point. */
async function brightness(page: Page, x: number, y: number) {
  const point = await yardPoint(page, x, y);
  const png = await page.screenshot({
    clip: { x: Math.round(point.x) - 3, y: Math.round(point.y) - 3, width: 6, height: 6 },
  });
  return page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('No 2D context');
    }
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, image.width, image.height);
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      sum += ((data[i] ?? 0) + (data[i + 1] ?? 0) + (data[i + 2] ?? 0)) / 3;
    }
    return sum / (data.length / 4);
  }, png.toString('base64'));
}

async function expectReadableAndOperable(page: Page) {
  const story = page.getByRole('region', { name: 'Câu chuyện' });
  await expect(story).toContainText(STORY_START);
  await expect(story).toContainText(STORY_END);

  const overflow = await page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll('main, main *:not(canvas, svg, path)')]
      .filter((element) => element.scrollWidth > element.clientWidth + 1 && element.clientWidth > 0)
      .map((element) => element.className || element.tagName),
  );
  expect(overflow).toEqual([]);

  // Every line of the text must be reachable inside the visible part of the region.
  const unreachable = await story.evaluate((region) => {
    const missed: string[] = [];
    for (const element of region.querySelectorAll('h1, p')) {
      const range = document.createRange();
      range.selectNodeContents(element);
      const count = range.getClientRects().length;
      for (let i = 0; i < count; i += 1) {
        const before = range.getClientRects()[i];
        const frame = region.getBoundingClientRect();
        if (before) {
          region.scrollTop += before.top - frame.top - (frame.height - before.height) / 2;
        }
        const line = range.getClientRects()[i];
        if (
          !line ||
          line.top < frame.top - 1 ||
          line.bottom > frame.bottom + 1 ||
          line.left < frame.left - 1 ||
          line.right > frame.right + 1
        ) {
          missed.push(`${element.tagName} line ${String(i)}`);
        }
      }
    }
    region.scrollTop = 0;
    return missed;
  });
  expect(unreachable).toEqual([]);

  const viewport = page.viewportSize();
  for (const button of [greetButton(page), soundToggle(page)]) {
    const box = await boxOf(button);
    expect(box.width).toBeGreaterThanOrEqual(48);
    expect(box.height).toBeGreaterThanOrEqual(48);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport?.width ?? 0);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport?.height ?? 0);
  }

  const before = Number((await host(page).getAttribute('data-reaction')) ?? '0');
  await greetButton(page).click();
  await expect(host(page)).toHaveAttribute('data-reaction', String(before + 1));
}

test.describe('T02-A', () => {
  test('T02-A first press shows the reaction and only then opens audio', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openYard(page, PHONE);

    // Minh's hair is dark and his shadow is darker than the sunlit yard around it.
    expect(await brightness(page, 512, 190)).toBeLessThan(90);
    const ground = await brightness(page, 512 - 150, 466);
    expect(await brightness(page, 512 - 78, 466)).toBeLessThan(ground - 25);

    expect(await audioStates(page)).toEqual([]);
    await expect(host(page)).not.toHaveAttribute('data-reaction');
    await page.screenshot({ path: 'test-results/t02-390x844.png' });

    await greetButton(page).click();
    await expect(host(page)).toHaveAttribute('data-reaction', '1');
    await expect(page.getByRole('status')).toHaveText('Minh: “Chào cậu!”');
    await expect.poll(() => audioStates(page)).toEqual(['running']);

    await greetButton(page).click();
    await expect(host(page)).toHaveAttribute('data-reaction', '2');
    expect(await audioStates(page)).toEqual(['running']);
  });

  test('T02-A Minh on the canvas is clickable, also after a resize', async ({ page }) => {
    await openYard(page, PHONE);
    const canvas = page.locator('canvas');

    for (const [index, size] of [PHONE, DESKTOP, SMALL_PHONE].entries()) {
      await page.setViewportSize(size);
      await expect
        .poll(async () => {
          const box = await boxOf(canvas);
          const buffer = await canvas.evaluate((element: HTMLCanvasElement) => element.width);
          return Math.abs(buffer - box.width);
        })
        .toBeLessThanOrEqual(1);

      const beside = await yardPoint(page, 512 + 130, 300);
      await page.mouse.move(beside.x, beside.y);
      await expect(canvas).not.toHaveCSS('cursor', 'pointer');
      const minh = await yardPoint(page, 512 + 90, 300);
      await page.mouse.move(minh.x, minh.y);
      await expect(canvas).toHaveCSS('cursor', 'pointer');
      await page.mouse.click(minh.x, minh.y);
      await expect(host(page)).toHaveAttribute('data-reaction', String(index + 1));
    }
    await expect(canvas).toHaveCount(1);
    await expect.poll(() => audioStates(page)).toEqual(['running']);
  });

  test('T02-A sound can be switched off before the first press', async ({ page }) => {
    await openYard(page, PHONE);
    await expect(soundToggle(page)).toHaveAttribute('aria-pressed', 'true');
    await soundToggle(page).click();
    await expect(soundToggle(page)).toHaveAttribute('aria-pressed', 'false');

    await greetButton(page).click();
    await expect(host(page)).toHaveAttribute('data-reaction', '1');
    expect(await audioStates(page)).toEqual([]);
    await page.screenshot({ path: 'test-results/t02-390x844-muted.png' });

    await soundToggle(page).click();
    await greetButton(page).click();
    await expect.poll(() => audioStates(page)).toEqual(['running']);
  });

  test('T02-A missing audio is explained and does not block play', async ({ page }) => {
    await page.addInitScript(() => {
      window.AudioContext = class extends window.AudioContext {
        constructor() {
          super();
          throw new Error('No audio device');
        }
      };
    });
    await openYard(page, PHONE);
    await greetButton(page).click();
    await expect(page.getByRole('status')).toHaveText(
      'Minh: “Chào cậu!” Máy chưa phát được tiếng.',
    );
    await expect(host(page)).toHaveAttribute('data-reaction', '1');
  });

  test('T02-B 320x568 with 200% text leaves room for the story below an audio error', async ({
    page,
  }) => {
    // Never resumes, which is how browsers block audio.
    await page.addInitScript(() => {
      window.AudioContext = class extends window.AudioContext {
        override get state(): AudioContextState {
          return 'suspended';
        }
      };
    });
    await openYard(page, SMALL_PHONE);
    await page.addStyleTag({ content: 'html { font-size: 200%; }' });
    await greetButton(page).click();
    await expect(page.getByRole('status')).toHaveText(
      'Minh: “Chào cậu!” Chưa có tiếng, chạm lại nhé.',
    );
    await page.screenshot({ path: 'test-results/t02-320x568-text200-audio-error.png' });
    await expectReadableAndOperable(page);
  });

  test('T02-A reduced motion keeps the idle scene still', async ({ page }) => {
    const canvas = page.locator('canvas');
    const changesWhileIdle = async () => {
      const before = await canvas.screenshot();
      await page.waitForTimeout(700);
      return !before.equals(await canvas.screenshot());
    };
    await openYard(page, PHONE);
    expect(await changesWhileIdle()).toBe(true);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(200);
    expect(await changesWhileIdle()).toBe(false);

    await greetButton(page).click();
    await expect(host(page)).toHaveAttribute('data-reaction', '1');
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/t02-390x844-greeting.png' });
    await expect(greetButton(page)).toHaveCSS('transition-duration', '0s');
  });
});

test.describe('T02-A touch', () => {
  test.use({ hasTouch: true, deviceScaleFactor: 3 });

  test('T02-A one tap on Minh counts once and opens audio', async ({ page }) => {
    await openYard(page, PHONE);
    expect(await audioStates(page)).toEqual([]);
    const minh = await yardPoint(page, 512, 300);
    await page.touchscreen.tap(minh.x, minh.y);
    await expect.poll(() => audioStates(page)).toEqual(['running']);
    // Emulated mouse events would arrive by now and count a second time.
    await page.waitForTimeout(400);
    await expect(host(page)).toHaveAttribute('data-reaction', '1');
    await greetButton(page).tap();
    await expect(host(page)).toHaveAttribute('data-reaction', '2');
  });
});

test.describe('T02-B', () => {
  test('T02-B 320x568 with 200% text stays readable and operable', async ({ page }) => {
    await openYard(page, SMALL_PHONE);
    await page.screenshot({ path: 'test-results/t02-320x568.png' });
    await expectReadableAndOperable(page);

    await page.addStyleTag({ content: 'html { font-size: 200%; }' });
    await expect(page.locator('h1')).toHaveCSS('font-size', '48px');
    await expectReadableAndOperable(page);
    await page.screenshot({ path: 'test-results/t02-320x568-text200.png' });
  });

  for (const [name, size] of [
    ['390x844', PHONE],
    ['desktop', DESKTOP],
    ['landscape', { width: 844, height: 390 }],
  ] as const) {
    test(`T02-B ${name} stays readable and operable`, async ({ page }) => {
      await openYard(page, size);
      await expectReadableAndOperable(page);
      await page.screenshot({ path: `test-results/t02-${name}-after-greeting.png` });
      await page.addStyleTag({ content: 'html { font-size: 200%; }' });
      await expectReadableAndOperable(page);
      await page.screenshot({ path: `test-results/t02-${name}-text200.png` });
    });
  }

  test('T02-B controls and text keep clear of the safe area', async ({ page }) => {
    await openYard(page, PHONE);
    const inset = { top: 59, right: 21, bottom: 34, left: 23 };
    await page.addStyleTag({
      content: `:root { --safe-top: ${inset.top}px; --safe-right: ${inset.right}px;
        --safe-bottom: ${inset.bottom}px; --safe-left: ${inset.left}px; }`,
    });
    for (const locator of [greetButton(page), soundToggle(page), page.locator('h1')]) {
      const box = await boxOf(locator);
      expect(box.x).toBeGreaterThanOrEqual(inset.left);
      expect(box.y).toBeGreaterThanOrEqual(inset.top);
      expect(box.x + box.width).toBeLessThanOrEqual(PHONE.width - inset.right);
      expect(box.y + box.height).toBeLessThanOrEqual(PHONE.height - inset.bottom);
    }
    await expectReadableAndOperable(page);
    await page.screenshot({ path: 'test-results/t02-390x844-safe-area.png' });
  });

  test('T02-B works with the keyboard alone and shows focus', async ({ page }) => {
    await openYard(page, SMALL_PHONE);
    await page.addStyleTag({ content: 'html { font-size: 200%; }' });

    await page.keyboard.press('Tab');
    await expect(soundToggle(page)).toBeFocused();
    await page.keyboard.press('Space');
    await expect(soundToggle(page)).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('Space');
    await expect(soundToggle(page)).toHaveAttribute('aria-pressed', 'true');

    await page.keyboard.press('Tab');
    const story = page.getByRole('region', { name: 'Câu chuyện' });
    await expect(story).toBeFocused();
    await page.keyboard.press('End');
    await expect.poll(() => story.evaluate((region) => region.scrollTop)).toBeGreaterThan(0);

    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Mở sổ tay' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Tạo hồ sơ' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Mở balo' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(greetButton(page)).toBeFocused();
    await expect(greetButton(page)).toHaveCSS('outline-style', 'solid');
    await page.keyboard.press('Enter');
    await expect(host(page)).toHaveAttribute('data-reaction', '1');
    await expect.poll(() => audioStates(page)).toEqual(['running']);
    await page.screenshot({ path: 'test-results/t02-320x568-text200-keyboard.png' });
  });
});
