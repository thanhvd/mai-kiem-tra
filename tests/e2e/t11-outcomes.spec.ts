import { expect, test } from '@playwright/test';
import type { Page, TestInfo } from '@playwright/test';

/**
 * The shipped bundle in desktop Chromium. The seeds are those of tests/journey/t11-outcomes.test.ts:
 * nothing but the random number of the browser is replaced.
 */

const PHONE = { width: 390, height: 844 };
const SMALL = { width: 320, height: 568 };
const WINNING = { seed: 2, companion: 'Nam' };
/** Exhausted on turn 11 of the boss, and out of turns after the milk. */
const LATE_MILK = { seed: 5, companion: 'Lan' };

const diary = (page: Page) => page.getByRole('region', { name: 'Nhật ký hôm nay' });
const map = (page: Page) => page.getByRole('region', { name: 'Bản đồ chương' });
const notebook = (page: Page) => page.getByRole('region', { name: 'Sổ tay tiếng Anh' });
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const primary = (page: Page) => page.locator('.actions .primary-action');
/** Taps are dropped for 350 ms after a new step. */
const settle = (page: Page) => page.waitForTimeout(400);

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    // The four recordings of T10 are still missing, and the browser reports each of them.
    if (message.type() === 'error' && !message.location().url.endsWith('.mp3')) {
      problems.push(message.text());
    }
  });
  await page.setViewportSize(PHONE);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

async function startRun(page: Page, { seed, companion }: { readonly seed: number; readonly companion: string }) {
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
  await button(page, `Đi cùng ${companion}`).click();
  await expect(diary(page).getByRole('heading', { level: 1 })).toHaveText(/^Ngày 1 /);
}

/** Names of all buttons seen on the way. */
type Seen = Set<string>;

async function playUntil(page: Page, isThere: () => Promise<boolean>, seen: Seen = new Set()) {
  for (let taps = 0; !(await isThere()); taps += 1) {
    expect(taps).toBeLessThan(150);
    await settle(page);
    for (const name of await page.locator('main button:not(.choice)').allInnerTexts()) {
      seen.add(name.trim());
    }
    // Effects are only in the way here. They are what t09-battle.spec.ts is about.
    const speed = button(page, /^Hiệu ứng ×/);
    if ((await speed.count()) > 0) {
      await speed.click();
      continue;
    }
    const before = await page.locator('.panel').innerText();
    const choices = page.locator('.choice');
    await ((await choices.count()) > 0 ? choices.first() : primary(page)).click();
    await expect.poll(() => page.locator('.panel').innerText()).not.toBe(before);
  }
  await settle(page);
}

const has = (page: Page, name: string | RegExp) => async () => (await button(page, name).count()) > 0;
/** The offer of milk mentions playing again too, so the start of the name counts. */
const isOver = (page: Page) => has(page, /^Chơi lại từ ngày 1$/);

/** Everything can be reached, nothing sticks out, and the fixed buttons stay on the screen. */
async function checkFit(page: Page, testInfo: TestInfo, label: string) {
  await page.waitForTimeout(100);
  await page.screenshot({ path: testInfo.outputPath(`${label}.png`) });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  for (const control of await page.locator('.actions button').all()) {
    await expect(control).toBeInViewport({ ratio: 0.99 });
  }
  for (const control of await page.locator('main button:visible, main summary:visible').all()) {
    await control.scrollIntoViewIfNeeded();
    await expect(control).toBeInViewport({ ratio: 0.99 });
    const box = await control.boundingBox();
    expect(Math.min(box?.height ?? 0, box?.width ?? 0)).toBeGreaterThanOrEqual(44);
  }
}

async function useLargeTypeOnSmallScreen(page: Page) {
  await page.setViewportSize(SMALL);
  await page.addStyleTag({ content: 'html { font-size: 200%; }' });
}

test('T11-A QA04 milk on turn 11 once, out of time after turn 12, then a new run from day 1', async ({
  page,
}, testInfo) => {
  test.setTimeout(180_000);
  await startRun(page, LATE_MILK);
  await playUntil(page, has(page, /^Uống sữa/));
  await expect(page.locator('.battle-status')).toContainText('Đã đánh 11/12 lượt');
  await expect(button(page, /^Uống sữa/)).toContainText('Còn 1 lượt đánh, không thêm lượt.');
  await checkFit(page, testInfo, 'milk');
  const enemyHp = async () => /HP \d+\/600/.exec(await page.locator('.battle-status').innerText())?.[0];
  const before = await enemyHp();

  // Closing the game on the offer brings it back.
  await page.reload();
  await button(page, 'Tiếp tục').click();
  await settle(page);

  // Two quick taps do not end the run, and the player can still change their mind.
  await button(page, /^Dừng lượt này/).dblclick();
  await settle(page);
  await expect(diary(page)).toContainText('Bạn chắc muốn dừng lượt này?');
  await checkFit(page, testInfo, 'stop');
  await button(page, 'Khoan, chọn lại').click();
  await settle(page);
  await button(page, /^Uống sữa/).dblclick();
  await expect(button(page, 'Đánh lượt 12')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.panel .stats')).toContainText('Tinh thần 50/100');
  expect(await enemyHp()).toBe(before);

  await playUntil(page, isOver(page));
  const card = page.locator('.outcome');
  await expect(card).toContainText(/Hết giờ! Đã đánh đủ 12 lượt mà Đề thi hai mặt còn \d+ HP\./);
  await expect(card).toContainText('Hộp sữa của chương này đã uống rồi.');
  await expect(card).toContainText('+24 xu');
  await expect(card).toContainText('Lần sau thử xem');
  // By the plan, this pair wins more often than the same skill with Nam.
  await expect(card).not.toContainText('Rủ Nam');
  await expect(button(page, /^Uống sữa/)).toHaveCount(0);
  await expect(card.getByRole('heading', { level: 1 })).toBeInViewport({ ratio: 0.99 });
  await checkFit(page, testInfo, 'lost');

  await button(page, 'Chơi lại từ ngày 1').click();
  await button(page, /^Đi cùng Nam/).click();
  await expect(diary(page).getByRole('heading', { level: 1 })).toHaveText(/^Ngày 1 /);
  await expect(page.locator('.panel .stats')).toHaveText(/Tinh thần 100\/100\s*EXP 0/);
});

/** Everything a player can press outside the choices of the story. A shortcut to winning is none of it. */
const KNOWN_BUTTONS = [
  /^$/, // The loudspeaker is a picture.
  /^(Bản đồ|Tự đi|Đi tiếp|Đi tiếp, không trả lời|Ngày tiếp theo|Kết chương|Đánh lượt \d+)$/,
  /^(Hiệu ứng (×1|×2|tắt)|Bỏ qua hiệu ứng|Tạm dừng|Nhật ký|Kỹ năng)$/,
  /^Thử câu A[12]/,
];

test('T11-B the pencil case is given once, the notebook opens, and nothing wins by itself', async ({
  page,
}, testInfo) => {
  test.setTimeout(240_000);
  const seen: Seen = new Set();
  await startRun(page, WINNING);
  await playUntil(page, has(page, /^Thử câu A1/), seen);
  await button(page, /^Thử câu A1/).click();
  await settle(page);
  const english = await page.locator('.question .english').innerText();
  await page.locator('.choice').first().click();
  await expect(page.locator('.question[data-correct]')).toBeVisible();
  await playUntil(page, has(page, 'Kết chương'), seen);
  // The boss is beaten. Giving up would only throw the pencil case away.
  await button(page, 'Bản đồ').click();
  await expect(button(page, 'Vào ngày 10')).toBeVisible();
  await expect(button(page, 'Bỏ lượt này…')).toHaveCount(0);
  await button(page, 'Vào ngày 10').click();
  await playUntil(page, isOver(page), seen);
  expect([...seen].filter((name) => !KNOWN_BUTTONS.some((known) => known.test(name)))).toEqual([]);

  const card = page.locator('.outcome');
  await expect(card).toContainText('Bạn đã qua chương!');
  await expect(card).toContainText('+150 xu');
  await expect(card).toContainText('Hộp bút hiếm, chỉ nhận một lần');
  await expect(card).toContainText('Bạn đang có 150 xu');
  await checkFit(page, testInfo, 'won');
  const shown = await card.innerText();
  const allButtons = async () =>
    (await page.locator('button').allInnerTexts()).map((name) => name.trim().split('\n')[0]);
  expect(await allButtons()).toEqual(['', 'Mở sổ tay', 'Về sân trường', 'Chơi lại từ ngày 1']);

  await button(page, 'Mở sổ tay').click();
  await expect(notebook(page)).toBeFocused();
  await expect(notebook(page).locator('details')).toHaveCount(1);
  await notebook(page).locator('summary').click();
  await expect(notebook(page).locator('.question .english')).toHaveText(english);
  await expect(notebook(page)).toContainText('Đáp án:');
  await checkFit(page, testInfo, 'notebook');
  await button(page, 'Đóng sổ').click();
  expect(await card.innerText()).toBe(shown);

  for (let round = 0; round < 5; round += 1) {
    await page.reload();
    await expect(button(page, 'Đi học')).toBeVisible();
    expect(await allButtons()).toEqual(['', 'Mở sổ tay', 'Tạo hồ sơ', 'Mở balo', 'Chào Minh', 'Đi học']);
    await button(page, 'Đi học').click();
    expect(await allButtons()).toEqual(['', 'Xem kết quả lượt trước', 'Đi cùng Lan', 'Đi cùng Nam', 'Sân trường']);
    await expect(map(page)).toContainText('Bạn đã có Hộp bút hiếm và 150 xu.');
    await expect(map(page)).toContainText('Qua chương nhận 50 xu.');
    await button(page, 'Xem kết quả lượt trước').click();
    expect(await card.innerText()).toBe(shown);
  }
  await useLargeTypeOnSmallScreen(page);
  await checkFit(page, testInfo, 'won-small');
  await button(page, 'Mở sổ tay').click();
  await notebook(page).locator('summary').click();
  await checkFit(page, testInfo, 'notebook-small');
});

test('T11 a run is only given up after a second, deliberate tap', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  await startRun(page, WINNING);
  await playUntil(page, async () => (await page.getByRole('heading', { name: /^Ngày 2 / }).count()) > 0);
  await button(page, 'Bản đồ').click();
  await button(page, 'Bỏ lượt này…').dblclick();
  await settle(page);
  // Whatever the second tap hit, the run is still there, and so is the question.
  await expect(map(page)).toContainText('Hôm nay');
  await useLargeTypeOnSmallScreen(page);
  await checkFit(page, testInfo, 'give-up');
  await button(page, 'Không, giữ lượt này').click();

  // With the keyboard, pressing on keeps the run as well.
  await expect(button(page, 'Bỏ lượt này…')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(button(page, 'Không, giữ lượt này')).toBeFocused();
  await settle(page);
  await page.keyboard.press('Enter');
  await expect(button(page, 'Bỏ lượt này…')).toBeFocused();
  await expect(button(page, 'Vào ngày 2')).toBeVisible();

  await button(page, 'Bỏ lượt này…').click();
  await settle(page);
  await button(page, /^Bỏ lượt$/).click();
  await expect(button(page, /^Đi cùng Lan/)).toBeVisible();
  await expect(map(page)).toBeFocused();
  await expect(map(page).getByRole('heading', { level: 1 })).toBeInViewport();
  await expect(button(page, 'Xem kết quả lượt trước')).toHaveCount(0);
  await page.reload();
  await expect(button(page, 'Đi học')).toBeVisible();
});

test('T11 the notebook opens from the yard, and says why it is empty', async ({ page }, testInfo) => {
  await page.goto('/');
  await button(page, 'Mở sổ tay').click();
  await expect(notebook(page)).toContainText('Sổ còn trống.');
  await checkFit(page, testInfo, 'notebook-empty');
  await button(page, 'Đóng sổ').click();
  await expect(button(page, 'Đi học')).toBeVisible();
});
