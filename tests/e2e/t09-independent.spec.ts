import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/** Independent QA of T09 on the shipped bundle. Seed 2 with Nam drinks the milk at the boss and wins. */

const PHONE = { width: 390, height: 844 };

const diary = (page: Page) => page.getByRole('region', { name: 'Nhật ký hôm nay' });
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const primary = (page: Page) => page.locator('.actions .primary-action');
const skip = (page: Page) => button(page, 'Bỏ qua hiệu ứng');
const caption = (page: Page) => page.locator('.battle-caption');
const stats = (page: Page) => page.locator('.panel .stats');
/** Taps are dropped for 350 ms after a new step. */
const settle = (page: Page) => page.waitForTimeout(400);
const beatsShown = (page: Page) => page.evaluate(() => Reflect.get(window, 'beats') as string[]);

async function prepare(page: Page) {
  await page.addInitScript(() => {
    const original = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = <T extends ArrayBufferView | null>(array: T): T => {
      if (array instanceof Uint32Array && array.length === 1) {
        array[0] = 2;
        return array;
      }
      return original(array as never) as T;
    };
    // Every beat the canvas really showed, in order.
    const beats: string[] = [];
    Object.assign(window, { beats });
    new MutationObserver((changes) => {
      for (const { target } of changes) {
        beats.push((target as HTMLElement).dataset['beat'] ?? '');
      }
    }).observe(document, { subtree: true, attributeFilter: ['data-beat'] });
  });
  await page.setViewportSize(PHONE);
}

test.beforeEach(async ({ page }) => {
  await prepare(page);
});

async function startRun(page: Page, scene = 'ready') {
  await page.goto('/');
  await expect(page.locator('[data-scene]')).toHaveAttribute('data-scene', scene);
  await button(page, 'Đi học').click();
  await button(page, /^Đi cùng Nam/).click();
  await expect(diary(page).getByRole('heading', { level: 1 })).toHaveText(/^Ngày 1 /);
}

async function tapOn(page: Page) {
  await settle(page);
  const before = await page.locator('.panel').innerText();
  const choices = page.locator('.choice');
  await ((await choices.count()) > 0 ? choices.first() : primary(page)).click();
  await expect.poll(() => page.locator('.panel').innerText()).not.toBe(before);
}

async function playUntil(page: Page, isThere: () => Promise<boolean>) {
  for (let taps = 0; !(await isThere()); taps += 1) {
    expect(taps).toBeLessThan(150);
    await tapOn(page);
  }
}

const toFirstBattle = (page: Page) =>
  playUntil(page, async () => (await button(page, 'Đánh lượt 1').count()) > 0);

async function toBell(page: Page) {
  await playUntil(
    page,
    async () =>
      (await button(page, 'Đánh lượt 1').count()) > 0 &&
      (await page.locator('.battle-status').innerText()).startsWith('Chuông reo'),
  );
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

for (const [mode, presses] of [
  ['×1', 0],
  ['×2', 1],
  ['tắt', 2],
] as const) {
  test(`T09-B Tự đi fights a normal battle by itself, effects ${mode}`, async ({ page }) => {
    test.setTimeout(90_000);
    await startRun(page);
    await toFirstBattle(page);
    const before = (await beatsShown(page)).length;
    for (let press = 0; press < presses; press += 1) {
      await button(page, /^Hiệu ứng/).click();
    }
    await button(page, 'Tự đi').click();
    await expect(diary(page)).toContainText(/Bạn thắng Giấy nháp vo tròn sau \d+ lượt\./, { timeout: 45_000 });
    await expect(page.locator('.battle-status')).toHaveCount(0);
    const text = await diary(page).innerText();
    const turns = Number(/sau (\d+) lượt/.exec(text)?.[1]);
    for (let turn = 1; turn <= turns; turn += 1) {
      expect(text.split(`Lượt ${String(turn)}: gây`)).toHaveLength(2);
    }
    const beats = (await beatsShown(page)).slice(before);
    expect(new Set(beats).size).toBe(beats.length);
    expect(beats.filter((beat) => beat.endsWith('battle_ended'))).toHaveLength(mode === 'tắt' ? 0 : 1);
  });
}

test('T09-B a turn whose save fails is shown once after "Lưu lại", also with a double tap', async ({ page }) => {
  test.setTimeout(90_000);
  await startRun(page);
  await toBell(page);
  await settle(page);
  await breakSaving(page);
  const spirit = await stats(page).innerText();
  const status = await page.locator('.battle-status').innerText();
  const before = (await beatsShown(page)).length;

  await primary(page).click();
  await expect(button(page, 'Lưu lại')).toBeVisible();
  // Nothing of the unsaved turn may show.
  expect(await stats(page).innerText()).toBe(spirit);
  expect(await page.locator('.battle-status').innerText()).toBe(status);
  await expect(caption(page)).toHaveCount(0);
  await button(page, 'Lưu lại').click();
  await expect(button(page, 'Lưu lại')).toHaveAttribute('aria-disabled', 'false');
  expect((await beatsShown(page)).length).toBe(before);

  await page.evaluate(() => Object.assign(window, { full: false }));
  const box = await button(page, 'Lưu lại').boundingBox();
  if (!box) {
    throw new Error('No button');
  }
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.click(x, y);
  await page.waitForTimeout(150);
  await page.mouse.click(x, y);
  await expect(skip(page)).toBeVisible();
  await expect(button(page, 'Đánh lượt 2')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('alert')).toHaveCount(0);
  const beats = (await beatsShown(page)).slice(before);
  expect(beats.map((beat) => beat.split(' ')[1])).toEqual(['enemy_damaged', 'student_damaged']);
  expect((await diary(page).innerText()).split('Lượt 1: gây')).toHaveLength(2);

  // A pause holds the movements too, also when the phone is turned meanwhile.
  await settle(page);
  await primary(page).click();
  await button(page, 'Tạm dừng').click();
  const held = await caption(page).innerText();
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(300);
  const picture = await page.locator('canvas').screenshot();
  await page.waitForTimeout(600);
  expect((await page.locator('canvas').screenshot()).equals(picture)).toBe(true);
  await expect(caption(page)).toHaveText(held);
  await button(page, 'Tạm dừng').click();
  await expect(button(page, 'Đánh lượt 3')).toBeVisible({ timeout: 15_000 });
});

test('T09 the HP stays on screen after a failed save and after turning the phone', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  const hp = page.locator('.battle-status').getByText(/^HP /);
  await startRun(page);
  await toBell(page);
  await page.setViewportSize({ width: 320, height: 568 });
  await tapOn(page);
  await expect(button(page, 'Đánh lượt 2')).toBeVisible({ timeout: 15_000 });
  await expect(hp).toBeInViewport({ ratio: 0.99 });
  await settle(page);
  await breakSaving(page);
  await primary(page).click();
  await expect(button(page, 'Lưu lại')).toBeInViewport({ ratio: 0.99 });
  await page.screenshot({ path: testInfo.outputPath('failed-save.png') });
  await expect.soft(hp, 'after a failed save').toBeInViewport({ ratio: 0.99 });
  await page.evaluate(() => Object.assign(window, { full: false }));
  await button(page, 'Lưu lại').click();
  await expect(button(page, 'Đánh lượt 3')).toBeVisible({ timeout: 15_000 });
  await expect(hp).toBeInViewport({ ratio: 0.99 });
  for (const [name, size] of [
    ['sideways', { width: 568, height: 320 }],
    ['upright', { width: 320, height: 568 }],
  ] as const) {
    await page.setViewportSize(size);
    await page.waitForTimeout(300);
    await page.screenshot({ path: testInfo.outputPath(`${name}.png`) });
    await expect.soft(hp, name).toBeInViewport({ ratio: 0.99 });
  }
});

test('T09 exhausted at the boss: milk or giving up, each shown once', async ({ page, browser }, testInfo) => {
  test.setTimeout(240_000);
  await startRun(page);
  await toFirstBattle(page);
  // Only the way there is hurried. Opening the game again brings the effects back.
  await button(page, 'Hiệu ứng ×1').click();
  await button(page, 'Hiệu ứng ×2').click();
  await playUntil(page, async () => (await button(page, /^Uống sữa/).count()) > 0);
  const storageState = await page.context().storageState({ indexedDB: true });
  await page.reload();
  await expect(page.locator('[data-scene]')).toHaveAttribute('data-scene', 'ready');
  await button(page, 'Tiếp tục').click();
  await expect(stats(page)).toContainText('Tinh thần 0/100');
  const status = page.locator('.battle-status');
  const before = await status.innerText();
  // The whole diary is unfolded for this choice. Added after the review.
  await expect(page.locator('.diary')).toContainText('Lượt 1:');
  await page.screenshot({ path: testInfo.outputPath('revive.png') });
  // battle-scene.ts promises that both fighters always fit. Beside the boss, above the ground line,
  // the last columns of the scene are only sky, so dark ink there is an arm that was cut off.
  await page.waitForTimeout(300);
  const scene = (await page.locator('canvas').screenshot()).toString('base64');
  const inkAtEdge = await page.evaluate(async (data) => {
    const bytes = Uint8Array.from(atob(data), (character) => character.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const drawing = new OffscreenCanvas(image.width, image.height).getContext('2d');
    if (!drawing) {
      throw new Error('No 2d context');
    }
    drawing.drawImage(image, 0, 0);
    const top = Math.round(image.height * 0.35);
    const { data: pixels } = drawing.getImageData(image.width - 2, top, 2, Math.round(image.height * 0.35));
    let dark = 0;
    for (let index = 0; index < pixels.length; index += 4) {
      dark += (pixels[index] ?? 255) < 80 && (pixels[index + 1] ?? 255) < 90 ? 1 : 0;
    }
    return dark;
  }, scene);
  expect.soft(inkAtEdge, 'the boss is cut off at the right edge of the scene').toBe(0);
  // Both answers can be reached, and the battle tools are gone with the battle.
  await expect(button(page, 'Tạm dừng')).toHaveCount(0);

  await settle(page);
  await button(page, /^Uống sữa/).dblclick();
  await expect(stats(page)).toContainText('Tinh thần 50/100');
  await expect(button(page, /^Đánh lượt/)).toBeVisible({ timeout: 15_000 });
  await expect(stats(page)).toContainText('Tinh thần 50/100');
  const hpOf = (text: string) => /HP \d+\/600/.exec(text)?.[0];
  const turnOf = (text: string) => /Đã đánh \d+\/12 lượt/.exec(text)?.[0];
  const after = await status.innerText();
  expect([hpOf(before), turnOf(before)]).not.toContain(undefined);
  expect([hpOf(after), turnOf(after)]).toEqual([hpOf(before), turnOf(before)]);
  expect((await beatsShown(page)).map((beat) => beat.split(' ')[1])).toEqual(['student_revived']);

  await playUntil(page, async () => (await button(page, 'Về sân trường').count()) > 0);
  await expect(page.getByText('Bạn đã qua chương!')).toBeVisible();

  // The same moment again, with the other answer.
  const context = await browser.newContext({ storageState, baseURL: new URL(page.url()).origin });
  const other = await context.newPage();
  await prepare(other);
  await other.goto('/');
  await expect(other.locator('[data-scene]')).toHaveAttribute('data-scene', 'ready');
  await button(other, 'Tiếp tục').click();
  await settle(other);
  await button(other, /^Dừng lượt này/).click();
  // Since T11 it asks again.
  await expect(other.getByText('Bạn chắc muốn dừng lượt này?')).toBeVisible();
  await settle(other);
  await button(other, /^Dừng lượt này/).click();
  await expect(caption(other)).toHaveText('Hết tinh thần…');
  // The coins are saved already, but come after the end of the battle.
  await expect(other.getByText(/^\+\d+ xu$/)).toHaveCount(0);
  await expect(button(other, 'Về sân trường')).toBeVisible({ timeout: 15_000 });
  await expect(diary(other)).toContainText('Bạn thua Đề thi hai mặt vì hết tinh thần.');
  await expect(other.getByText('+24 xu')).toHaveCount(1);
  await expect(other.locator('.battle-status')).toHaveCount(0);
  expect((await beatsShown(other)).map((beat) => beat.split(' ')[1])).toEqual(['battle_ended']);
  await context.close();
});

test('T09 going in and out of a battle keeps one canvas, and Minh can only be tapped in the yard', async ({ page }) => {
  test.setTimeout(90_000);
  // Still pictures, so that they can be compared.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startRun(page);
  await button(page, 'Bản đồ').click();
  const canvas = page.locator('canvas');
  await page.waitForTimeout(300);
  const yard = await canvas.screenshot();
  await button(page, /^Vào ngày/).click();
  await toFirstBattle(page);
  await page.waitForTimeout(300);
  const battle = await canvas.screenshot();
  expect(battle.equals(yard)).toBe(false);

  const reaction = () => page.locator('[data-scene]').getAttribute('data-reaction');
  const box = await canvas.boundingBox();
  if (!box) {
    throw new Error('No canvas');
  }
  // Minh of the yard stands in the middle, near the ground.
  const tapMinh = () => page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.7);
  await tapMinh();
  await page.waitForTimeout(200);
  expect(await reaction()).toBeNull();

  for (let round = 0; round < 20; round += 1) {
    await button(page, 'Bản đồ').click();
    // From within one frame to a few frames.
    await page.waitForTimeout((round % 4) * 20);
    await button(page, /^Vào ngày/).click();
    await page.waitForTimeout((round % 3) * 20);
  }
  await expect(canvas).toHaveCount(1);
  await page.waitForTimeout(300);
  await tapMinh();
  await page.waitForTimeout(200);
  expect(await reaction()).toBeNull();
  await page.mouse.move(0, 0);
  expect((await canvas.screenshot()).equals(battle)).toBe(true);

  await button(page, 'Bản đồ').click();
  await page.waitForTimeout(300);
  expect((await canvas.screenshot()).equals(yard)).toBe(true);
  await tapMinh();
  await expect.poll(reaction).toBe('1');
});

test('T09 turning the phone during a turn draws the same battle as opening it that way', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startRun(page);
  await toBell(page);
  await settle(page);
  await primary(page).click();
  await expect(caption(page)).toBeVisible();
  const sideways = { width: 844, height: 390 };
  await page.setViewportSize(sideways);
  await expect(button(page, 'Đánh lượt 2')).toBeVisible({ timeout: 15_000 });
  const canvas = page.locator('canvas');
  await page.waitForTimeout(300);
  const turned = await canvas.screenshot();
  const size = await canvas.evaluate((element: HTMLCanvasElement) => ({
    drawn: element.width / element.height,
    shown: element.clientWidth / element.clientHeight,
  }));
  expect(Math.abs(size.drawn - size.shown)).toBeLessThan(0.02);

  await page.reload();
  await expect(page.locator('[data-scene]')).toHaveAttribute('data-scene', 'ready');
  await button(page, 'Tiếp tục').click();
  await expect(button(page, 'Đánh lượt 2')).toBeVisible();
  await page.waitForTimeout(300);
  expect((await canvas.screenshot()).equals(turned)).toBe(true);
});

test('T09 a battle can be played without its picture', async ({ page }) => {
  test.setTimeout(90_000);
  await page.route(/exam-back[^/]*\.svg/, (route) => route.abort());
  await startRun(page, 'failed');
  await toFirstBattle(page);
  await settle(page);
  await primary(page).click();
  await expect(caption(page)).toHaveText(/^(Chí mạng! )?Gây \d+$/);
  await expect(button(page, 'Đánh lượt 2')).toBeVisible({ timeout: 15_000 });
  await expect(diary(page)).toContainText('Lượt 1: gây');
  await playUntil(page, async () => (await diary(page).innerText()).includes('Bạn thắng Giấy nháp vo tròn'));
  expect(await beatsShown(page)).toEqual([]);
});
