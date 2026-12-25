import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/** The shipped bundle in desktop Chromium. No question bank yet (T10), so every prompt is passed by. */

const PHONE = { width: 390, height: 844 };
/** Wins with Nam on every day 8 branch, after one box of milk. Same as in tests/journey. */
const WINNING_SEED = 2;

const diary = (page: Page) => page.getByRole('region', { name: 'Nhật ký hôm nay' });
const primary = (page: Page) => page.locator('.actions .primary-action');
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      problems.push(message.text());
    }
  });
  // The game asks the browser for one 32-bit number per run. Nothing in the game itself is changed.
  await page.addInitScript((seed) => {
    const original = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = <T extends ArrayBufferView | null>(array: T): T => {
      if (array instanceof Uint32Array && array.length === 1) {
        array[0] = seed;
        return array;
      }
      return original(array as never) as T;
    };
  }, WINNING_SEED);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

async function startRun(page: Page, size = PHONE) {
  await page.setViewportSize(size);
  await page.goto('/');
  await button(page, 'Đi học').click();
  await button(page, /^Đi cùng Nam/).click();
  await expect(diary(page).getByRole('heading', { level: 1 })).toHaveText('Ngày 1 · Hộp bút biến mất');
  await settle(page);
}

/** A new step drops taps for 350 ms, so that a double tap cannot press the button behind it. */
const settle = (page: Page) => page.waitForTimeout(400);

/** The part of the screen that changes with every saved step. */
const snapshot = (page: Page) => page.locator('.panel').innerText();

/** One tap: the wanted choice if it is there, else the first choice, else the fixed button. */
async function tapOn(page: Page, wanted: RegExp) {
  const before = await snapshot(page);
  const choices = page.locator('.choice');
  if ((await choices.count()) > 0) {
    const match = choices.filter({ hasText: wanted });
    await ((await match.count()) > 0 ? match : choices).first().click();
  } else {
    await primary(page).click();
  }
  await expect.poll(() => snapshot(page)).not.toBe(before);
  await settle(page);
}

async function playUntil(page: Page, wanted: RegExp, isThere: () => Promise<boolean>) {
  await settle(page);
  for (let taps = 0; !(await isThere()); taps += 1) {
    expect(taps).toBeLessThan(120);
    await tapOn(page, wanted);
  }
}

const isOnDay = (page: Page, day: number) => async () =>
  (await diary(page).getByRole('heading', { level: 1 }).innerText()).startsWith(`Ngày ${String(day)} `);

const BRANCHES = [
  { choice: 'Ôn bài với Lan', promise: '+20 EXP', gain: '+20 EXP', xp: 20, hp: 0 },
  { choice: 'Ra sân đá cầu', promise: '+15 tinh thần', gain: '+15 tinh thần', xp: 0, hp: 15 },
  { choice: 'Tìm hộp bút', promise: '+1 manh mối', gain: 'Manh mối: Đề thi có mặt sau', xp: 0, hp: 0 },
];

for (const { choice, promise, gain, xp, hp } of BRANCHES) {
  test(`T08-A T08-B "${choice}" gives its effect, day 9 offers a skill and day 10 ends the chapter`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await startRun(page);
    const wanted = new RegExp(choice);
    const option = page.locator('.choice', { hasText: choice });
    await playUntil(page, wanted, async () => (await option.count()) > 0);
    await expect(option).toContainText(promise);

    const stats = async () => {
      const [, spirit, exp] = /Tinh thần (\d+)\/100\s+EXP (\d+)/.exec(await page.locator('.stats').innerText()) ?? [];
      return { hp: Number(spirit), xp: Number(exp) };
    };
    const before = await stats();
    await option.click();
    await expect(diary(page).locator('.gains').last()).toContainText(gain);
    expect(await stats()).toEqual({ hp: before.hp + hp, xp: before.xp + xp });

    await playUntil(page, wanted, async () => (await button(page, /^Viết thần tốc/).count()) > 0 && isOnDay(page, 9)());
    // Below the 100 EXP of the extra swap, except after studying.
    expect((await stats()).xp).toBe(80 + xp);
    await expect(page.locator('.choice')).toHaveText([/Viết thần tốc/, /Vững tâm/, /Trúng tủ/]);
    await playUntil(page, wanted, isOnDay(page, 10));
    await playUntil(page, wanted, async () => (await button(page, 'Về sân trường').count()) > 0);
    await expect(diary(page)).toContainText('Bạn đã qua chương!');
    await expect(diary(page)).toContainText('+150 xu');
    await button(page, 'Về sân trường').click();
    await expect(button(page, 'Đi học')).toBeVisible();
  });
}

test('T08 the map shows past, current and locked days and never jumps ahead', async ({ page }) => {
  await startRun(page);
  await playUntil(page, /Xem ngăn bàn/, isOnDay(page, 3));
  await button(page, 'Bản đồ').click();
  const days = page.locator('.days > li');
  await expect(days).toHaveCount(10);
  await expect(page.locator('.days > li[data-day="past"]')).toHaveCount(2);
  await expect(page.locator('.days > li[data-day="locked"]')).toHaveCount(7);
  await expect(page.locator('.days > li[data-day="locked"]').getByRole('button')).toHaveCount(0);
  await expect(days.last()).toContainText('Trận cuối chương');
  await expect(page.getByText('Mảnh giấy trong ngăn bàn có dấu mực của thư viện.').first()).toBeVisible();
  await page.screenshot({ path: 'test-results/t08-map.png' });

  await days.first().locator('summary').click();
  await expect(days.first()).toContainText('Bạn lôi ra một mảnh giấy gấp tư');
  await days.nth(2).getByRole('button').click();
  expect(await isOnDay(page, 3)()).toBe(true);
});

test('T08 reopening the game goes on from the same step', async ({ page }) => {
  await startRun(page);
  // The card of day 4 is the random draw that must not be drawn again.
  await playUntil(page, /./, async () => (await isOnDay(page, 4)()) && (await page.locator('.choice').count()) > 0);
  // The diary holds the question of a card, so the group needs a name of its own.
  await expect(page.getByRole('group', { name: 'Các lựa chọn' })).toBeVisible();
  const before = await snapshot(page);
  for (let round = 0; round < 3; round += 1) {
    await page.reload();
    await button(page, 'Tiếp tục').click();
    await expect.poll(() => snapshot(page)).toBe(before);
  }
});

test('T08 Tự đi walks, waits for decisions, and pauses in the background', async ({ page }) => {
  await startRun(page);
  // Only the waits of the walk are this long. Ten times faster, the longest of them takes 0.8 s.
  await page.evaluate(() => {
    const original = window.setTimeout.bind(window);
    window.setTimeout = ((run: () => void, delay = 0) =>
      original(run, delay >= 1500 ? delay / 10 : delay)) as typeof window.setTimeout;
  });
  const longerThanAnyWait = () => page.waitForTimeout(1500);
  const toggle = button(page, 'Tự đi');
  const status = page.getByRole('status');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await longerThanAnyWait();
  await expect(button(page, 'Đi tiếp')).toBeVisible();

  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await toggle.click();
  await expect(status).toHaveText('Tự đi tạm dừng.');
  await longerThanAnyWait();
  await expect(button(page, 'Đi tiếp')).toBeVisible();

  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(status).toHaveText('Tự đi đang chờ bạn quyết định.');
  await longerThanAnyWait();
  await expect(page.locator('.choice')).toHaveCount(2);
  await button(page, /^Hỏi Lan/).click();

  // From here to the support card of day 3 there is nothing to decide.
  await expect(page.locator('.choice')).toHaveCount(3, { timeout: 15_000 });
  expect(await isOnDay(page, 3)()).toBe(true);
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await toggle.click();
  await expect(status).toHaveText('');
});

for (const [name, size, scale] of [
  ['320x568', { width: 320, height: 568 }, 100],
  ['320x568 with 200% text', { width: 320, height: 568 }, 200],
  ['390x844', PHONE, 100],
  ['844x390', { width: 844, height: 390 }, 100],
  ['1280x720', { width: 1280, height: 720 }, 100],
] as const) {
  test(`T08 ${name} fits, scrolls to every choice and works by keyboard`, async ({ page }, testInfo) => {
    test.setTimeout(60_000);
    await startRun(page, size);
    await page.addStyleTag({ content: `html { font-size: ${String(scale)}%; }` });
    const checkFit = async (label: string) => {
      const overflow = await page.evaluate(() =>
        [document.documentElement, ...document.querySelectorAll('main, main *:not(canvas, svg, path)')]
          .filter((element) => element.scrollWidth > element.clientWidth + 1 && element.clientWidth > 0)
          .map((element) => element.className || element.tagName),
      );
      expect(overflow).toEqual([]);
      for (const control of await page.locator('main button').all()) {
        await control.scrollIntoViewIfNeeded();
        await expect(control).toBeInViewport({ ratio: 0.99 });
        const box = await control.boundingBox();
        expect(box?.height).toBeGreaterThanOrEqual(44);
        expect(box?.width).toBeGreaterThanOrEqual(44);
      }
      await page.screenshot({ path: testInfo.outputPath(`${label}.png`) });
    };
    await checkFit('day-1');
    await playUntil(page, /./, async () => (await page.locator('.choice').count()) > 0);
    await checkFit('day-1-choice');

    // The pressed choice disappears, so the focus must land on the text and not get lost.
    await page.locator('.choice').first().focus();
    await page.keyboard.press('Enter');
    await expect(diary(page)).toBeFocused();
    await playUntil(page, /./, async () => (await isOnDay(page, 3)()) && (await page.locator('.battle-status').count()) > 0);
    // The battle opens with an effect of 0.9 s. Its end scrolls back to the HP, away from any button.
    await expect(page.locator('.battle-caption')).toHaveCount(0);
    await settle(page);
    await checkFit('day-3-battle');
    await button(page, 'Bản đồ').click();
    await checkFit('map');
  });
}

test('T08 a long battle keeps its newest turn and the HP on a small screen', async ({ page }) => {
  test.setTimeout(60_000);
  await startRun(page, { width: 320, height: 568 });
  await playUntil(page, /./, async () => (await button(page, 'Đánh lượt 6').count()) > 0);
  await expect(page.locator('.battle-status')).toBeInViewport({ ratio: 0.99 });
  await expect(page.locator('.gains li').last()).toContainText('Lượt 5:');
  await expect(page.locator('.gains li').last()).toBeInViewport({ ratio: 0.99 });
});

test('T08 the map takes the focus when there is no run yet', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/');
  await button(page, 'Đi học').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: 'Bản đồ chương' })).toBeFocused();
});

test('T08 the result can still be opened after closing the game on it', async ({ page }) => {
  test.setTimeout(120_000);
  await startRun(page);
  await playUntil(page, /./, async () => (await button(page, 'Về sân trường').count()) > 0);
  await page.reload();
  await button(page, 'Đi học').click();
  await button(page, 'Xem kết quả lượt trước').click();
  await expect(diary(page)).toContainText('Bạn đã qua chương!');
  await expect(diary(page)).toContainText('+150 xu');
  await settle(page);
  await button(page, 'Về sân trường').click();
  await expect(button(page, 'Đi học')).toBeVisible();
});

test('T08 a run that does not fit on the full device starts once there is room', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  // Chromium only notices a smaller quota before the first write of a process, which is this one.
  const session = await page.context().newCDPSession(page);
  const origin = new URL(page.url()).origin;
  await session.send('Storage.overrideQuotaForOrigin', { origin, quotaSize: 1 });
  await button(page, 'Đi học').click();
  await button(page, /^Đi cùng Nam/).click();
  await expect(page.getByRole('alert')).toContainText('Máy hết chỗ trống');
  await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 });
  await button(page, 'Lưu lại').click();
  // The failed retry has to finish first, or the room made below would let it succeed.
  await expect(button(page, 'Lưu lại')).toHaveAttribute('aria-disabled', 'false');
  await expect(page.getByRole('alert')).toBeVisible();

  await session.send('Storage.overrideQuotaForOrigin', { origin });
  await button(page, 'Lưu lại').click();
  await button(page, 'Vào ngày 1').click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(await isOnDay(page, 1)()).toBe(true);
});

test('T08 a choice that could not be saved is kept back until saving works', async ({ page }) => {
  await startRun(page, { width: 320, height: 568 });
  // Simulated: the database refuses every write as a full device would.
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
  const before = await diary(page).innerText();
  await button(page, 'Đi tiếp').click();
  await expect(page.getByRole('alert')).toContainText('Chưa lưu được');
  await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 });
  expect(await diary(page).innerText()).toBe(before);
  await expect(button(page, 'Đi tiếp')).toHaveCount(0);

  await page.evaluate(() => Reflect.set(window, 'full', false));
  await button(page, 'Lưu lại').click();
  await expect(page.locator('.choice')).toHaveCount(2);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.reload();
  await button(page, 'Tiếp tục').click();
  await expect(page.locator('.choice')).toHaveCount(2);
});
