import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { TRIAL_URL } from '../../playwright.config.ts';
import { trialLogSchema } from '../../tools/playtest/schema.ts';

/** Independent check of the trial build, at the width the guide asks for. A machine plays here, not a person. */

test.use({ viewport: { width: 390, height: 844 } });

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
/** Taps are dropped for 350 ms after a new step. */
const settle = (page: Page) => page.waitForTimeout(400);

/** Every tap is a double one, so a second tap that counts would show up in the record. */
async function doubleTapToDay2(page: Page) {
  for (let taps = 0; (await button(page, /^Thử câu A1/).count()) === 0; taps += 1) {
    expect(taps).toBeLessThan(30);
    await settle(page);
    const before = await page.locator('.panel').innerText();
    const choices = page.locator('.choice');
    await ((await choices.count()) > 0 ? choices.first() : page.locator('.actions .primary-action')).dblclick();
    await expect.poll(() => page.locator('.panel').innerText()).not.toBe(before);
  }
  await settle(page);
}

test('T12 double taps, a reload with an open question, giving up and playing again are each recorded once', async ({
  page,
  context,
}) => {
  test.setTimeout(60_000);
  await page.goto(TRIAL_URL);
  await button(page, 'Đi học').click();
  await button(page, 'Đi cùng Lan').dblclick();
  await doubleTapToDay2(page);
  await button(page, /^Thử câu A1/).dblclick();
  await expect(page.locator('.question')).toBeVisible();
  await page.reload();
  await button(page, 'Tiếp tục').click();
  await expect(page.locator('.question')).toBeVisible();
  await button(page, 'Bản đồ').click();
  await button(page, 'Bỏ lượt này…').click();
  await settle(page);
  await button(page, 'Bỏ lượt').click();
  await settle(page);
  await button(page, 'Đi cùng Nam').click();
  await expect(button(page, 'Bản đồ')).toBeVisible();

  const report = await context.newPage();
  await report.goto(`${TRIAL_URL}/#trial`);
  const text = await report.locator('pre').innerText();
  const { events, incomplete } = trialLogSchema.parse(JSON.parse(text));
  expect(incomplete).toBe(false);
  const count = (wanted: string, run: number) =>
    events.filter((event) => event.type === wanted && 'run' in event && event.run === run).length;
  expect(['run_start', 'day_start', 'prompt_shown', 'prompt_open', 'prompt_skip', 'run_end'].map((type) => count(type, 1))).toEqual([
    1, 2, 1, 1, 0, 1,
  ]);
  expect(count('run_start', 2)).toBe(1);
  expect(events.find(({ type }) => type === 'run_end')).toMatchObject({ result: 'abandoned', run: 1, day: 2 });
  // Nothing that names the browser, the device, the time of day or the save.
  expect(text).not.toMatch(/Mozilla|Chrome|https?:|profile|runId|command|seed|20\d\d-\d\d|\d{13}/i);
});

test('T12 the trial build stays playable when localStorage always fails', async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', ({ message }) => errors.push(message));
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
  });
  await page.goto(TRIAL_URL);
  await button(page, 'Đi học').click();
  await button(page, 'Đi cùng Lan').click();
  await doubleTapToDay2(page);
  await button(page, 'Đi tiếp, không trả lời').click();
  await expect(button(page, /^Thử câu A1/)).toHaveCount(0);
  await page.goto(`${TRIAL_URL}/#trial`);
  await expect(page.getByText('Chưa có số liệu trong cửa sổ này.')).toBeVisible();
  expect(errors).toEqual([]);
});
