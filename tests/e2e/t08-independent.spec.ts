import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

/** Independent QA of T08 on the shipped bundle. Seed 2 with Nam wins, as in t08-journey.spec.ts. */

const PHONE = { width: 390, height: 844 };
const SMALL = { width: 320, height: 568 };
/** Between the two taps of a double tap. Systems accept up to about 500 ms. */
const DOUBLE_TAP_MS = 150;

const diary = (page: Page) => page.getByRole('region', { name: 'Nhật ký hôm nay' });
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const heading = (page: Page) => diary(page).getByRole('heading', { level: 1 });
const primary = (page: Page) => page.locator('.actions .primary-action');
const panelText = (page: Page) => page.locator('.panel').innerText();

test.beforeEach(async ({ page }) => {
  await page.context().addInitScript(() => {
    const original = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = <T extends ArrayBufferView | null>(array: T): T => {
      if (array instanceof Uint32Array && array.length === 1) {
        array[0] = 2;
        return array;
      }
      return original(array as never) as T;
    };
  });
  await page.setViewportSize(PHONE);
});

async function startRun(page: Page) {
  await page.goto('/');
  await button(page, 'Đi học').click();
  await button(page, /^Đi cùng Nam/).click();
  await expect(heading(page)).toHaveText(/^Ngày 1 /);
  await settle(page);
}

/** Taps are dropped for 350 ms after a new step. Added with the fix of the double taps below. */
const settle = (page: Page) => page.waitForTimeout(400);

async function tapOn(page: Page) {
  await settle(page);
  const before = await panelText(page);
  const choices = page.locator('.choice');
  await ((await choices.count()) > 0 ? choices.first() : primary(page)).click();
  await expect.poll(() => panelText(page)).not.toBe(before);
}

async function playUntil(page: Page, target: Locator) {
  for (let taps = 0; (await target.count()) === 0; taps += 1) {
    expect(taps).toBeLessThan(120);
    await tapOn(page);
  }
  await settle(page);
}

/** Two real taps on the same spot, as a finger does it. */
async function doubleTap(page: Page, target: Locator) {
  const box = await target.boundingBox();
  if (!box) {
    throw new Error('Nothing to tap');
  }
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.click(x, y);
  await page.waitForTimeout(DOUBLE_TAP_MS);
  await page.mouse.click(x, y);
  await page.waitForTimeout(500);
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

/** Day 2, one tap before the English prompt. */
async function goBeforePrompt(page: Page) {
  await startRun(page);
  await playUntil(page, page.getByRole('heading', { name: /^Ngày 2 / }));
  await expect(button(page, 'Đi tiếp')).toBeVisible();
}

test('T08 a double tap on "Đi tiếp" does not give away the English prompt behind it', async ({ page }) => {
  await goBeforePrompt(page);
  await doubleTap(page, primary(page));
  expect(await diary(page).innerText()).not.toContain('Bạn bỏ qua phần tiếng Anh.');
  await expect(button(page, 'Đi tiếp, không trả lời')).toBeVisible();
});

test('T08 holding Enter on "Đi tiếp" does not run through the day', async ({ page }) => {
  await goBeforePrompt(page);
  await primary(page).focus();
  // Playwright marks every further `down` without an `up` as a key repeat.
  for (let repeat = 0; repeat < 10; repeat += 1) {
    await page.keyboard.down('Enter');
    await page.waitForTimeout(50);
  }
  await page.keyboard.up('Enter');
  await page.waitForTimeout(300);
  await expect(heading(page)).toHaveText(/^Ngày 2 /);
  await expect(button(page, 'Đi tiếp, không trả lời')).toBeVisible();
});

test('T08 a double tap on "Kết chương" still shows the result and the reward', async ({ page }) => {
  test.setTimeout(120_000);
  await startRun(page);
  await playUntil(page, button(page, 'Kết chương'));
  await doubleTap(page, button(page, 'Kết chương'));
  await expect(page.getByText('Bạn đã qua chương!')).toBeVisible();
  await expect(page.getByText('+150 xu')).toBeVisible();
});

test('QA05 reloading on the result does not give the first reward again', async ({ page }) => {
  test.setTimeout(120_000);
  await startRun(page);
  await playUntil(page, button(page, 'Kết chương'));
  await button(page, 'Kết chương').click();
  await expect(page.getByText('+150 xu')).toBeVisible();
  await page.reload();
  await expect(button(page, 'Đi học')).toBeVisible();
  await button(page, 'Đi học').click();
  await expect(page.getByText('Qua chương nhận 50 xu.')).toBeVisible();
});

test('T08 Tự đi stays paused when the window lost the focus while a new run was being saved', async ({ page }) => {
  test.setTimeout(120_000);
  await startRun(page);
  await playUntil(page, button(page, 'Kết chương'));
  // Tự đi stays on for the next run.
  await button(page, 'Tự đi').click();
  await button(page, 'Kết chương').click();
  await expect(button(page, 'Về sân trường')).toBeVisible();
  await settle(page);
  await button(page, 'Về sân trường').click();
  await button(page, 'Đi học').click();
  await button(page, /^Đi cùng Nam/).evaluate((element: HTMLElement) => {
    element.click();
    // The player leaves for another window while the new run is being saved.
    window.dispatchEvent(new Event('blur'));
  });
  await expect(heading(page)).toHaveText(/^Ngày 1 /);
  await expect(page.getByRole('status')).toHaveText('Tự đi tạm dừng.');
});

test('T08 reloading right after a tap never loses, repeats or blocks a step', async ({ page }) => {
  test.setTimeout(120_000);
  await startRun(page);
  for (let round = 0; round < 25; round += 1) {
    await settle(page);
    const before = await panelText(page);
    const choices = page.locator('.choice');
    const target = (await choices.count()) > 0 ? choices.first() : primary(page);
    await target.click({ noWaitAfter: true });
    await page.waitForTimeout(round % 5);
    await page.reload();
    await button(page, 'Tiếp tục').click();
    // Either the old step or the next one, and it can be played on from there.
    await expect(page.locator('.panel .stats')).toBeVisible();
    if ((await panelText(page)) === before) {
      await tapOn(page);
    }
  }
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('T08 two real tabs share one run', async ({ page, context }) => {
  await startRun(page);
  const other = await context.newPage();
  await other.setViewportSize(PHONE);
  await other.goto('/');
  await button(other, 'Tiếp tục').click();
  await tapOn(other);
  await tapOn(other);
  const latest = await panelText(other);

  await button(page, 'Đi tiếp').click();
  await expect(page.getByRole('alert')).toContainText('Bản lưu trên máy vừa thay đổi.');
  expect(await diary(page).innerText()).toBe(await diary(other).innerText());
  await tapOn(page);
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(await panelText(page)).not.toBe(latest);
});

test('T08 going back to the schoolyard by keyboard keeps the focus', async ({ page }) => {
  await startRun(page);
  await button(page, 'Bản đồ').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: 'Bản đồ chương' })).toBeFocused();
  await button(page, 'Sân trường').focus();
  await page.keyboard.press('Enter');
  await expect(button(page, 'Tiếp tục')).toBeVisible();
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe('BODY');
});

for (const [name, size, scale] of [
  ['320x568', SMALL, 100],
  ['320x568 with 200% text', SMALL, 200],
  ['390x844 with 200% text', PHONE, 200],
  ['844x390 with 200% text', { width: 844, height: 390 }, 200],
] as const) {
  test(`T08 ${name}: a failed save leaves the story readable and the retry on screen`, async ({ page }, testInfo) => {
    await startRun(page);
    await page.setViewportSize(size);
    await page.addStyleTag({ content: `html { font-size: ${String(scale)}%; }` });
    // Paused from the start, so nothing moves while the page is measured.
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await button(page, 'Tự đi').click();
    await breakSaving(page);
    await button(page, 'Đi tiếp').click();
    await expect(page.getByRole('alert')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('failed-save.png') });

    const layout = await page.evaluate(() => {
      const heightOf = (selector: string) => document.querySelector(selector)?.getBoundingClientRect().height ?? 0;
      return { story: heightOf('.panel .story'), line: parseFloat(getComputedStyle(document.documentElement).fontSize) * 1.5 };
    });
    // At least one line of the story, next to its 24 px of padding.
    expect.soft(layout.story).toBeGreaterThanOrEqual(layout.line + 24);
    await expect.soft(page.getByRole('alert')).toBeInViewport({ ratio: 0.99 });
    await expect.soft(button(page, 'Lưu lại')).toBeInViewport({ ratio: 0.99 });
  });
}
