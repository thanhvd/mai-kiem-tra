import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { TRIAL_URL } from '../../playwright.config.ts';
import { trialLogSchema } from '../../tools/playtest/schema.ts';

/** The trial build that observers use (docs/T12-PLAYTEST.md), in desktop Chromium. A machine plays here, not a person. */

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
/** Taps are dropped for 350 ms after a new step. */
const settle = (page: Page) => page.waitForTimeout(400);

async function playToDay2(page: Page, url: string) {
  await page.goto(url);
  await button(page, 'Đi học').click();
  await button(page, 'Đi cùng Lan').click();
  for (let taps = 0; (await button(page, /^Thử câu A1/).count()) === 0; taps += 1) {
    expect(taps).toBeLessThan(30);
    await settle(page);
    const before = await page.locator('.panel').innerText();
    const choices = page.locator('.choice');
    await ((await choices.count()) > 0 ? choices.first() : page.locator('.actions .primary-action')).click();
    await expect.poll(() => page.locator('.panel').innerText()).not.toBe(before);
  }
  await settle(page);
}

test('T12 the trial build looks the same, records on the device and gives the file by hand', async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(60_000);
  const outside: string[] = [];
  context.on('request', (request) => {
    if (!/^(blob:|data:)/.test(request.url()) && !request.url().startsWith(TRIAL_URL)) {
      outside.push(request.url());
    }
  });
  await playToDay2(page, TRIAL_URL);
  await expect(page.getByText(/buổi thử|số liệu/i)).toHaveCount(0);
  await button(page, 'Đi tiếp, không trả lời').click();
  await settle(page);

  const report = await context.newPage();
  await report.goto(`${TRIAL_URL}/#trial`);
  await expect(report.getByRole('heading', { name: 'Số liệu buổi thử' })).toBeVisible();
  await report.getByLabel('Mã người thử').selectOption('P3');
  await report.screenshot({ path: testInfo.outputPath('report.png') });
  const [download] = await Promise.all([
    report.waitForEvent('download'),
    button(report, 'Tải P3.json').click(),
  ]);
  expect(download.suggestedFilename()).toBe('P3.json');
  const text = readFileSync(await download.path(), 'utf8');
  expect(await report.locator('pre').innerText()).toBe(text);
  const log = trialLogSchema.parse(JSON.parse(text));
  expect(log).toMatchObject({ incomplete: false });
  const types = log.events.map(({ type }) => type);
  expect(types.slice(0, 2)).toEqual(['run_start', 'day_start']);
  expect(types.slice(types.indexOf('prompt_shown'), types.indexOf('prompt_shown') + 2)).toEqual(['prompt_shown', 'prompt_skip']);
  expect(log.events.at(-1)?.at).toBeGreaterThan(0);

  // Reopening the game goes on with the same run and the same record.
  await page.reload();
  await expect(button(page, 'Tiếp tục')).toBeVisible();
  await report.reload();
  const after = trialLogSchema.parse(JSON.parse(await report.locator('pre').innerText()));
  expect(after.events).toEqual(log.events);
  expect(outside).toEqual([]);
});

test('T12 time away is left out, and a question passed by on its own is marked', async ({ page }) => {
  test.setTimeout(60_000);
  const recorded = async () => {
    const text = await page.evaluate(() => localStorage.getItem('mkt.trial'));
    return trialLogSchema.parse((JSON.parse(text ?? '{}') as { log?: unknown }).log).events;
  };
  await playToDay2(page, TRIAL_URL);
  const before = (await recorded()).at(-1)?.at ?? 0;
  const startedAt = Date.now();
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(4000);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await button(page, 'Tự đi').click();
  await expect.poll(async () => (await recorded()).some(({ type }) => type === 'prompt_skip'), { timeout: 25_000 }).toBe(true);
  const elapsed = Date.now() - startedAt;
  const skip = (await recorded()).find((event) => event.type === 'prompt_skip');
  expect(skip).toMatchObject({ auto: true, opened: false });
  // `before` was recorded a little earlier than `startedAt`, in playToDay2.
  expect((skip?.at ?? 0) - before).toBeLessThan(elapsed - 4000 + 1500);
  expect((skip?.at ?? 0) - before).toBeGreaterThan(5000);
});

test('T12 the report says when there is nothing yet', async ({ page }) => {
  await page.goto(`${TRIAL_URL}/#trial`);
  await expect(page.getByText('Chưa có số liệu trong cửa sổ này.')).toBeVisible();
});

test('T12 the shipped game contains and keeps no record', async ({ page }) => {
  test.setTimeout(60_000);
  await playToDay2(page, '/');
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  // Only the hash changes, which loads nothing by itself.
  await page.goto('/#trial');
  await page.reload();
  await expect(button(page, 'Tiếp tục')).toBeVisible();
  const scripts = readdirSync('apps/game/dist', { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.js'));
  expect(scripts.length).toBeGreaterThan(1);
  for (const name of scripts) {
    expect(readFileSync(`apps/game/dist/${name}`, 'utf8')).not.toContain('mkt.trial');
  }
});
