import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/** The shipped bundle in desktop Chromium, with the real questions. */

const PHONE = { width: 390, height: 844 };
/** Wins with Nam, as in t08-journey.spec.ts. */
const WINNING_SEED = 2;
/** The second prompt asks a listening question at level A1. Pinned in tests/journey/t10-english.test.ts. */
const LISTENING_SEED = 4;

interface BankQuestion {
  readonly type: string;
  readonly askVi: string;
  readonly text?: string;
  readonly audio?: { readonly transcript: string };
  readonly choices: Record<string, string>;
  readonly correct: readonly string[];
}
const { questions: BANK } = JSON.parse(
  readFileSync(new URL('../../packages/content/data/questions/c3.json', import.meta.url), 'utf8'),
) as { questions: readonly BankQuestion[] };

const diary = (page: Page) => page.getByRole('region', { name: 'Nhật ký hôm nay' });
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const primary = (page: Page) => page.locator('.actions .primary-action');
const choices = (page: Page) => page.locator('.choice');
const offer = (page: Page, level: string) => button(page, new RegExp(`^Thử câu ${level}`));
/** Taps are dropped for 350 ms after a new step. */
const settle = (page: Page) => page.waitForTimeout(400);
const namesOf = (page: Page) =>
  choices(page).evaluateAll((buttons) =>
    buttons.map((element) => element.getAttribute('aria-label') ?? element.textContent),
  );

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      problems.push(message.text());
    }
  });
  await page.setViewportSize(PHONE);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

async function startRun(page: Page, seed = WINNING_SEED) {
  await page.addInitScript((wanted) => {
    const original = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = <T extends ArrayBufferView | null>(array: T): T => {
      if (array instanceof Uint32Array && array.length === 1) {
        array[0] = wanted;
        return array;
      }
      return original(array as never) as T;
    };
  }, seed);
  await page.goto('/');
  await button(page, 'Đi học').click();
  await button(page, /^Đi cùng Nam/).click();
  await expect(diary(page).getByRole('heading', { level: 1 })).toHaveText(/^Ngày 1 /);
}

/** The first choice if there is one, else the fixed button, which also skips effects and questions. */
async function tapOn(page: Page) {
  const before = await page.locator('.panel').innerText();
  // An effect may end by itself just before the tap that skips it, which then falls on a new step.
  await expect(async () => {
    await settle(page);
    await ((await choices(page).count()) > 0 ? choices(page).first() : primary(page)).click();
    await expect.poll(() => page.locator('.panel').innerText(), { timeout: 1500 }).not.toBe(before);
  }).toPass({ timeout: 15_000 });
}

async function playUntil(page: Page, isThere: () => Promise<boolean>) {
  for (let taps = 0; !(await isThere()); taps += 1) {
    expect(taps).toBeLessThan(160);
    await tapOn(page);
  }
  await settle(page);
}

const hasOffer = (page: Page) => async () => (await offer(page, 'A1').count()) > 0;

async function openQuestion(page: Page, level: string) {
  await offer(page, level).click();
  await expect(choices(page)).toHaveCount(3);
  await settle(page);
}

/** What is asked now, found by the words on the screen. */
async function askedOn(page: Page): Promise<BankQuestion> {
  const names = await namesOf(page);
  const english = page.locator('.english');
  const text = (await english.count()) > 0 ? await english.innerText() : null;
  const found = BANK.find(
    (question) =>
      Object.values(question.choices).every((choice) => names.includes(choice)) &&
      (text === null || text === question.text || text === question.audio?.transcript),
  );
  if (!found) {
    throw new Error(`Not in the bank: ${names.join(', ')}`);
  }
  return found;
}

const answersOf = ({ choices: all, correct }: BankQuestion, right: boolean) =>
  Object.entries(all)
    .filter(([id]) => correct.includes(id) === right)
    .map(([, text]) => text);

async function choiceNamed(page: Page, name: string) {
  return choices(page).nth((await namesOf(page)).indexOf(name));
}

interface SavedProfile {
  readonly revision: number;
  readonly attempts: readonly { readonly correct: boolean; readonly helps: readonly string[]; readonly level: string }[];
  readonly run: { readonly journal: readonly { readonly events: readonly { readonly type: string }[] }[] };
}

/** The newest save. */
async function profileOf(page: Page): Promise<SavedProfile> {
  const values = await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open('mai-kiem-tra');
      request.onsuccess = () => {
        resolve(request.result);
      };
    });
    const request = database.transaction('saves').objectStore('saves').getAll();
    const all = await new Promise<unknown[]>((resolve) => {
      request.onsuccess = () => {
        resolve(request.result);
      };
    });
    database.close();
    return all.map(String);
  });
  const [newest] = values
    .filter((raw) => raw.startsWith('mkt-save '))
    .map((raw) => JSON.parse(raw.slice(raw.indexOf('\n') + 1)) as SavedProfile)
    .sort((a, b) => b.revision - a.revision);
  if (!newest) {
    throw new Error('No save');
  }
  return newest;
}

const typesOf = ({ run }: SavedProfile) => run.journal.flatMap(({ events }) => events.map(({ type }) => type));

test('T10-B closing on a question keeps its order, and two taps count once', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  await startRun(page);
  await playUntil(page, hasOffer(page));
  await page.screenshot({ path: testInfo.outputPath('offer.png') });
  await openQuestion(page, 'A1');
  await page.screenshot({ path: testInfo.outputPath('question.png') });
  const order = await namesOf(page);
  const before = await profileOf(page);

  await page.reload();
  await button(page, 'Tiếp tục').click();
  await expect(choices(page)).toHaveCount(3);
  expect(await namesOf(page)).toEqual(order);
  expect(await profileOf(page)).toEqual(before);

  const question = await askedOn(page);
  const [right = ''] = answersOf(question, true);
  await settle(page);
  const box = await (await choiceNamed(page, right)).boundingBox();
  if (!box) {
    throw new Error('No answer on the screen');
  }
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator('p.status')).toHaveText('Đúng rồi!');
  await expect(diary(page)).toContainText(`Đáp án: ${right}`);
  await page.screenshot({ path: testInfo.outputPath('right.png') });
  const answered = await profileOf(page);
  expect(answered.revision).toBe(before.revision + 1);
  expect(answered.attempts).toMatchObject([{ correct: true, level: 'A1', helps: [] }]);

  // Closed again before the explanation was read: it is still there, and gives nothing more.
  await page.reload();
  await button(page, 'Tiếp tục').click();
  await expect(page.locator('p.status')).toHaveText('Đúng rồi!');
  await settle(page);
  await button(page, 'Đi tiếp').click();
  await expect(page.locator('.question')).toHaveCount(0);
  await expect(diary(page)).toContainText('Bạn trả lời đúng câu tiếng Anh.');
  await page.screenshot({ path: testInfo.outputPath('diary.png') });
  expect(await profileOf(page)).toEqual(answered);
  await playUntil(page, hasOffer(page));
  expect((await profileOf(page)).attempts).toHaveLength(1);
});

for (const level of ['A1', 'A2']) {
  test(`T10-A a player at level ${level} opens and skips every question and still ends the chapter`, async ({ page }) => {
    test.setTimeout(180_000);
    await startRun(page);
    const isOver = async () => (await button(page, 'Về sân trường').count()) > 0;
    for (let prompt = 0; prompt < 4; prompt += 1) {
      await playUntil(page, hasOffer(page));
      await openQuestion(page, level);
      await askedOn(page);
      await button(page, /^Bỏ qua$/).click();
      await expect(diary(page)).toContainText('Bạn bỏ qua phần tiếng Anh.');
      await expect(offer(page, level)).toHaveCount(0);
    }
    await playUntil(page, isOver);
    await expect(diary(page)).toContainText('Bạn đã qua chương!');
    const saved = await profileOf(page);
    expect(saved.attempts).toEqual([]);
    expect(typesOf(saved).filter((type) => type === 'question_opened')).toHaveLength(4);
    expect(typesOf(saved)).not.toContain('question_answered');
  });
}

test('T10 a wrong answer explains itself and the story goes on', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  await page.clock.install();
  await startRun(page);
  await playUntil(page, hasOffer(page));
  await openQuestion(page, 'A2');
  const question = await askedOn(page);
  const [wrong = ''] = answersOf(question, false);
  await (await choiceNamed(page, wrong)).click();
  await expect(page.locator('p.status')).toHaveText('Chưa đúng, không sao cả.');
  await expect(diary(page)).toContainText(`Bạn chọn: ${wrong}`);
  await expect(diary(page)).toContainText(`Đáp án: ${answersOf(question, true).join('')}`);
  await page.screenshot({ path: testInfo.outputPath('wrong.png') });
  // Walking by itself also waits until it has been read.
  await button(page, 'Tự đi').click();
  const { revision } = await profileOf(page);
  // Longer than the walk ever takes to read a step.
  await page.clock.fastForward(60_000);
  await page.waitForTimeout(1000);
  expect((await profileOf(page)).revision).toBe(revision);
  await button(page, 'Đi tiếp').click();
  await settle(page);
  expect((await profileOf(page)).revision).toBe(revision);
  await page.clock.fastForward(60_000);
  await expect.poll(async () => (await profileOf(page)).revision).toBeGreaterThan(revision);
});

test('T10 a right answer in the last battle breaks the armor, and the battle waits meanwhile', async ({
  page,
}, testInfo) => {
  test.setTimeout(180_000);
  await startRun(page);
  await playUntil(
    page,
    async () => (await hasOffer(page)()) && (await page.locator('.battle-status').count()) > 0,
  );
  await page.screenshot({ path: testInfo.outputPath('boss-offer.png') });
  await expect(offer(page, 'A1')).toBeInViewport({ ratio: 1 });
  await openQuestion(page, 'A1');
  await page.screenshot({ path: testInfo.outputPath('boss-question.png') });
  await expect(page.locator('.battle-status')).toHaveCount(0);
  const [right = ''] = answersOf(await askedOn(page), true);
  await (await choiceNamed(page, right)).click();
  await expect(page.locator('p.status')).toHaveText('Đúng rồi!');
  await page.waitForTimeout(1500);
  await expect(page.locator('.battle-caption')).toHaveCount(0);
  await button(page, 'Đi tiếp').click();
  await expect(page.locator('.battle-caption')).toHaveText('2 đòn tới xuyên giáp');
  await expect(button(page, /^Đánh lượt/)).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('.battle-status')).toContainText('2 đòn tới xuyên giáp');
  await page.screenshot({ path: testInfo.outputPath('boss-armor.png') });
  await playUntil(page, async () => (await button(page, 'Về sân trường').count()) > 0);
  const saved = await profileOf(page);
  expect(typesOf(saved).filter((type) => type === 'armor_break_gained')).toHaveLength(1);
});

test('T10 the keyboard alone opens, answers and goes on', async ({ page }) => {
  test.setTimeout(90_000);
  await startRun(page);
  await playUntil(page, hasOffer(page));
  await offer(page, 'A1').focus();
  await page.keyboard.press('Enter');
  await expect(choices(page)).toHaveCount(3);
  await expect(diary(page)).toBeFocused();
  await settle(page);
  await page.keyboard.press('Tab');
  await expect(choices(page).first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(button(page, 'Đi tiếp')).toBeVisible();
  await settle(page);
  await expect(diary(page)).toBeFocused();
  await button(page, 'Đi tiếp').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.question')).toHaveCount(0);
});

/** FIXTURE. A quarter of a second of a plain tone as WAV, in place of a voice. */
function tone(): Buffer {
  const samples = 2000;
  const wav = Buffer.alloc(44 + samples * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + samples * 2, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(samples * 2, 40);
  for (let index = 0; index < samples; index += 1) {
    wav.writeInt16LE(Math.round(Math.sin(index / 3) * 8000), 44 + index * 2);
  }
  return wav;
}

test.describe('T10 listening', () => {
  // The worker would answer for the audio before the fixture can.
  test.use({ serviceWorkers: 'block' });

  async function openListening(page: Page) {
    await startRun(page, LISTENING_SEED);
    await playUntil(page, hasOffer(page));
    await tapOn(page);
    await playUntil(page, hasOffer(page));
    await openQuestion(page, 'A1');
    await expect(button(page, 'Nghe')).toBeVisible();
    // Reading it is a choice of the player.
    await expect(page.locator('.english')).toHaveCount(0);
  }

  test('T10 is heard as often as wanted without changing the save', async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    const asked: string[] = [];
    await page.route('**/audio/*.mp3', async (route) => {
      asked.push(route.request().url());
      await route.fulfill({ body: tone(), contentType: 'audio/wav' });
    });
    await openListening(page);
    const before = await profileOf(page);
    expect(asked).toEqual([]);
    await button(page, 'Nghe').click();
    await button(page, 'Nghe lại').click();
    await expect.poll(() => asked.length).toBe(2);
    expect(asked[0]).toMatch(/\/audio\/voice\.a1\.[a-z_]+\.003\.mp3$/);
    await page.screenshot({ path: testInfo.outputPath('listening.png') });
    expect(await profileOf(page)).toEqual(before);

    await button(page, 'Âm thanh').click();
    await button(page, 'Nghe lại').click();
    await expect(page.locator('.question [role=status]')).toContainText('Âm thanh đang tắt.');
  });

  test('T10 without a recording it says so and can be read instead', async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    await page.route('**/audio/*.mp3', (route) => route.fulfill({ body: '<html></html>', contentType: 'text/html' }));
    await openListening(page);
    await button(page, 'Nghe').click();
    await expect(page.locator('.question [role=status]')).toContainText('Câu này chưa có tiếng.');
    const order = await namesOf(page);
    await settle(page);
    await button(page, 'Đọc lời thoại').click();
    await expect(page.locator('.english')).toBeVisible();
    await expect(button(page, 'Đọc lời thoại')).toHaveCount(0);
    expect(await namesOf(page)).toEqual(order);
    await page.screenshot({ path: testInfo.outputPath('transcript.png') });
    const [right = ''] = answersOf(await askedOn(page), true);
    await settle(page);
    await (await choiceNamed(page, right)).click();
    await expect(page.locator('p.status')).toHaveText('Đúng rồi!');
    expect((await profileOf(page)).attempts).toMatchObject([{ correct: true, helps: ['transcript'] }]);
  });
});

for (const [name, size, scale] of [
  ['320x568', { width: 320, height: 568 }, 100],
  ['320x568 with 200% text', { width: 320, height: 568 }, 200],
  ['390x844', PHONE, 100],
  ['844x390', { width: 844, height: 390 }, 100],
  ['1280x720', { width: 1280, height: 720 }, 100],
] as const) {
  test(`T10 ${name}: a question can be read, answered and skipped`, async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    await startRun(page);
    await playUntil(page, hasOffer(page));
    await page.setViewportSize(size);
    if (scale !== 100) {
      await page.addStyleTag({ content: `html { font-size: ${String(scale)}%; }` });
    }
    const expectOperable = async (what: string) => {
      await page.screenshot({ path: testInfo.outputPath(`${what}.png`) });
      await expect(primary(page)).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      for (const target of await page.locator('.panel button').all()) {
        await target.scrollIntoViewIfNeeded();
        // On the smallest phone with the largest type an answer can be taller than the part that scrolls.
        await expect(target).toBeInViewport({ ratio: scale === 100 ? 0.99 : 0.3 });
        const box = await target.boundingBox();
        expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44);
      }
    };
    await expectOperable('offer');
    await openQuestion(page, 'A2');
    await expectOperable('question');
    const [wrong = ''] = answersOf(await askedOn(page), false);
    await (await choiceNamed(page, wrong)).click();
    await expect(page.locator('p.status')).toHaveText('Chưa đúng, không sao cả.');
    await expectOperable('answer');
  });
}
