import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

/** Independent QA of T10 on the shipped bundle. Seed 2 with Nam reaches the boss and wins. */

const PHONE = { width: 390, height: 844 };
const SMALL = { width: 320, height: 568 };

interface BankQuestion {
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
const status = (page: Page) => page.locator('p.status');
/** Taps are dropped for 350 ms after a new step. */
const settle = (page: Page) => page.waitForTimeout(400);
const namesOf = (page: Page) =>
  choices(page).evaluateAll((all) => all.map((one) => one.getAttribute('aria-label') ?? one.textContent));

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(PHONE);
});

async function startRun(page: Page, seed = 2) {
  await page.context().addInitScript((wanted) => {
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

async function tapOn(page: Page) {
  const before = await page.locator('.panel').innerText();
  // An effect may end by itself just before the tap that skips it.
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

async function toDay(page: Page, day: number) {
  await playUntil(
    page,
    async () => (await page.getByRole('heading', { name: new RegExp(`^Ngày ${String(day)} `) }).count()) > 0,
  );
}

async function openQuestion(page: Page, level: string) {
  await offer(page, level).click();
  await expect(choices(page)).toHaveCount(3);
  await settle(page);
}

/** The buttons with the right and with a wrong answer. */
async function answersOn(page: Page): Promise<{ right: Locator; wrong: Locator; rightName: string }> {
  const names = await namesOf(page);
  const english = page.locator('.english');
  const text = (await english.count()) > 0 ? await english.innerText() : null;
  const asked = BANK.find(
    (question) =>
      Object.values(question.choices).every((choice) => names.includes(choice)) &&
      (text === null || text === question.text || text === question.audio?.transcript),
  );
  const rightName = asked?.choices[asked.correct[0] ?? ''];
  if (rightName === undefined) {
    throw new Error(`Not in the bank: ${names.join(', ')}`);
  }
  const place = names.indexOf(rightName);
  return { right: choices(page).nth(place), wrong: choices(page).nth((place + 1) % 3), rightName };
}

interface SavedProfile {
  readonly revision: number;
  readonly attempts: readonly { readonly correct: boolean; readonly level: string }[];
  readonly run: { readonly journal: readonly { readonly events: readonly { readonly type: string }[] }[] };
}

/** The newest save. */
async function profileOf(page: Page): Promise<SavedProfile> {
  const values = await page.evaluate(async () => {
    const done = <T,>(request: IDBRequest<T>) =>
      new Promise<T>((resolve, reject) => {
        request.onsuccess = () => {
          resolve(request.result);
        };
        request.onerror = () => {
          reject(new Error('Cannot read the save'));
        };
      });
    const database = await done(indexedDB.open('mai-kiem-tra'));
    const all = await done<unknown[]>(database.transaction('saves').objectStore('saves').getAll());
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

/** The database refuses every write while `window.full` is true. */
async function breakSaving(page: Page) {
  await page.evaluate(() => {
    const put = Reflect.get(IDBObjectStore.prototype, 'put') as IDBObjectStore['put'];
    Object.assign(window, { full: true });
    IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore['put']>) {
      const request = put.apply(this, args);
      if (Reflect.get(window, 'full') === true) {
        this.transaction.abort();
      }
      return request;
    };
  });
}

/** From the next time the page is opened, as the setting of a phone does it. */
async function useLargeType(page: Page) {
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      document.documentElement.style.fontSize = '200%';
    });
  });
}

/** Both in the same instant, as two fingers do it. */
async function tapBoth(first: Locator, second: Locator) {
  const other = await second.elementHandle();
  await first.evaluate((element: HTMLElement, also) => {
    element.click();
    (also as HTMLElement | null)?.click();
  }, other);
}

test('T10-B a failed save of an answer: "Lưu lại" records the first tap once, on a small screen with large type', async ({
  page,
}, testInfo) => {
  test.setTimeout(90_000);
  await startRun(page);
  await playUntil(page, hasOffer(page));
  await openQuestion(page, 'A1');
  await page.setViewportSize(SMALL);
  await useLargeType(page);
  await page.reload();
  await button(page, 'Tiếp tục').click();
  await expect(choices(page)).toHaveCount(3);
  await settle(page);
  const order = await namesOf(page);
  const before = await profileOf(page);
  const { right, wrong } = await answersOn(page);
  await breakSaving(page);
  await tapBoth(wrong, right);
  await expect(button(page, 'Lưu lại')).toBeInViewport({ ratio: 0.99 });
  await page.screenshot({ path: testInfo.outputPath('failed-save.png') });
  // Nothing of the result may show, and no other answer may replace the first.
  await expect(page.locator('.question[data-correct]')).toHaveCount(0);
  await settle(page);
  await right.click({ force: true });
  expect(await namesOf(page)).toEqual(order);
  expect(await profileOf(page)).toEqual(before);

  await page.evaluate(() => Object.assign(window, { full: false }));
  await button(page, 'Lưu lại').dblclick();
  await expect(status(page)).toHaveText('Chưa đúng, không sao cả.');
  await expect(page.locator('.question[data-correct=false]')).toBeVisible();
  const after = await profileOf(page);
  expect(after.revision).toBe(before.revision + 1);
  expect(after.attempts).toMatchObject([{ correct: false, level: 'A1' }]);
});

test('T10-B two tabs with the same question: one result, and the late tab shows it', async ({ page, context }) => {
  test.setTimeout(90_000);
  await startRun(page);
  await playUntil(page, hasOffer(page));
  await openQuestion(page, 'A2');
  const before = await profileOf(page);
  const other = await context.newPage();
  await other.setViewportSize(PHONE);
  await other.goto('/');
  await button(other, 'Tiếp tục').click();
  await expect(choices(other)).toHaveCount(3);
  expect(await namesOf(other)).toEqual(await namesOf(page));
  await settle(other);

  const late = await answersOn(page);
  await (await answersOn(other)).right.click();
  await expect(status(other)).toHaveText('Đúng rồi!');
  await late.wrong.click();
  await expect(page.getByRole('alert')).toContainText('Bản lưu trên máy vừa thay đổi.');
  await expect(status(page)).toHaveText('Đúng rồi!');
  const after = await profileOf(page);
  expect(after.revision).toBe(before.revision + 1);
  expect(after.attempts).toMatchObject([{ correct: true, level: 'A2' }]);
  await settle(page);
  await button(page, 'Đi tiếp').click();
  await expect(page.locator('.question')).toHaveCount(0);
});

test('T10-B without a network: the open question comes back, also after the map, and Tự đi waits', async ({
  page,
  context,
}) => {
  test.setTimeout(120_000);
  await startRun(page);
  await button(page, 'Bản đồ').click();
  await button(page, 'Sân trường').click();
  await expect(page.getByText('Sẵn sàng chơi khi không có mạng.')).toBeVisible({ timeout: 20_000 });
  await button(page, 'Tiếp tục').click();
  await playUntil(page, hasOffer(page));
  // On before the question is opened.
  await button(page, 'Tự đi').click();
  await openQuestion(page, 'A1');
  const order = await namesOf(page);
  const saved = await profileOf(page);
  await context.setOffline(true);

  await button(page, 'Bản đồ').click();
  await button(page, /^Vào ngày/).click();
  expect(await namesOf(page)).toEqual(order);
  // Longer than the eight seconds after which an unopened prompt is passed by.
  await page.waitForTimeout(9000);
  expect(await profileOf(page)).toEqual(saved);
  await button(page, 'Tự đi').click();

  for (let round = 0; round < 5; round += 1) {
    await page.reload();
    await button(page, 'Tiếp tục').click();
    await expect(choices(page)).toHaveCount(3);
    expect(await namesOf(page)).toEqual(order);
  }
  expect(await profileOf(page)).toEqual(saved);
  await settle(page);
  await (await answersOn(page)).right.click();
  await expect(status(page)).toHaveText('Đúng rồi!');
  expect((await profileOf(page)).attempts).toHaveLength(1);
  await context.setOffline(false);
});

test('QA02 day 7: closing on the explanation, then the battle starts with the same spirit', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await startRun(page);
  await toDay(page, 7);
  await playUntil(page, hasOffer(page));
  const spiritOf = async () => (await page.locator('.panel .stats').innerText()).split('EXP')[0]?.trim();
  await openQuestion(page, 'A1');
  const { right, wrong, rightName } = await answersOn(page);
  await tapBoth(right, wrong);
  await expect(status(page)).toHaveText('Đúng rồi!');
  await page.screenshot({ path: testInfo.outputPath('answer-day-7.png') });
  const answered = await profileOf(page);

  for (let round = 0; round < 5; round += 1) {
    await page.reload();
    await button(page, 'Tiếp tục').click();
    await expect(status(page)).toHaveText('Đúng rồi!');
    await expect(diary(page)).toContainText(`Đáp án: ${rightName}`);
    // The battle behind the card must not start or be played yet.
    await expect(page.locator('.battle-status')).toHaveCount(0);
  }
  const spirit = await spiritOf();
  await button(page, 'Bản đồ').click();
  await button(page, /^Vào ngày/).click();
  await expect(status(page)).toHaveText('Đúng rồi!');
  await settle(page);
  await button(page, 'Đi tiếp').click();
  await expect(button(page, 'Đánh lượt 1')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.battle-status')).toContainText('Bài tập còn thiếu');
  expect(await spiritOf()).toBe(spirit);
  expect(await profileOf(page)).toEqual(answered);
  await page.screenshot({ path: testInfo.outputPath('battle-day-7.png') });
});

test('QA09 the boss on page two, 320x568 with 200% text: read, reopened, answered, and the armor breaks', async ({
  page,
}, testInfo) => {
  test.setTimeout(240_000);
  await startRun(page);
  await playUntil(page, async () => (await button(page, 'Đánh lượt 1').count()) > 0);
  // Without effects, only to get there sooner.
  await button(page, 'Hiệu ứng ×1').click();
  await button(page, 'Hiệu ứng ×2').click();
  await toDay(page, 10);
  const armor = page.locator('.battle-status').getByText('Giáp 7');
  await playUntil(page, async () => (await armor.count()) > 0 && (await hasOffer(page)()));
  await openQuestion(page, 'A2');
  const order = await namesOf(page);
  await page.setViewportSize(SMALL);
  await useLargeType(page);
  await page.reload();
  await button(page, 'Tiếp tục').click();
  await expect(choices(page)).toHaveCount(3);
  expect(await namesOf(page)).toEqual(order);
  await expect(page.locator('.battle-status')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('boss-question.png') });
  await expect(page.locator('.question .prompt')).toBeInViewport({ ratio: 0.5 });
  await expect(button(page, /^Bỏ qua$/)).toBeInViewport({ ratio: 0.99 });
  for (const choice of await choices(page).all()) {
    await choice.scrollIntoViewIfNeeded();
    await expect(choice).toBeInViewport({ ratio: 0.99 });
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('boss-choices.png') });
  await settle(page);
  await (await answersOn(page)).right.click();
  await expect(status(page)).toHaveText('Đúng rồi!');
  await page.screenshot({ path: testInfo.outputPath('boss-answer.png') });
  await settle(page);
  await button(page, 'Đi tiếp').click();
  await expect(page.locator('.battle-status')).toContainText('2 đòn tới xuyên giáp', { timeout: 15_000 });
  // The button only comes when the effect is over, which is a new step.
  await expect(button(page, /^Đánh lượt/)).toBeVisible({ timeout: 15_000 });
  await expect(offer(page, 'A2')).toHaveCount(0);
  await settle(page);
  await button(page, /^Đánh lượt/).click();
  await expect(page.locator('.battle-caption')).toContainText('Xuyên giáp!', { timeout: 10_000 });
  const types = (await profileOf(page)).run.journal.flatMap(({ events }) => events.map(({ type }) => type));
  expect(types.filter((type) => type === 'armor_break_gained')).toHaveLength(1);
});

/** Pictures only, to be looked at. Which seeds show all of them is pinned in tests/journey. */
test('T10 every picture question on the smallest phone', async ({ browser }, testInfo) => {
  test.setTimeout(150_000);
  const seen = new Set<string>();
  for (let seed = 1; seed <= 8 && seen.size < 6; seed += 1) {
    const context = await browser.newContext({ viewport: SMALL, deviceScaleFactor: 2 });
    const page = await context.newPage();
    await startRun(page, seed);
    await playUntil(page, hasOffer(page));
    const storageState = await context.storageState({ indexedDB: true });
    for (const level of ['A1', 'A2']) {
      const second = await browser.newContext({ viewport: SMALL, deviceScaleFactor: 2, storageState });
      const copy = await second.newPage();
      await copy.goto('/');
      await button(copy, 'Tiếp tục').click();
      await settle(copy);
      await openQuestion(copy, level);
      const text = await copy.locator('.english').innerText();
      if (!seen.has(text)) {
        seen.add(text);
        await expect(choices(copy).locator('svg')).toHaveCount(3);
        await copy.locator('.panel').screenshot({ path: testInfo.outputPath(`picture-${String(seen.size)}.png`) });
      }
      await second.close();
    }
    await context.close();
  }
  expect(seen.size).toBe(6);
});
