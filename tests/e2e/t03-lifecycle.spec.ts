import { chromium, expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';
import { DEV_URL } from '../../playwright.config.ts';

/** Desktop Chromium only. Android and iOS need the device trial in docs/T03-DEVICE-TRIAL.md. */

const OFFLINE_TEXT = 'Sẵn sàng chơi khi không có mạng.';
const host = (page: Page) => page.locator('[data-scene]');
const saveLine = (page: Page) => page.locator('[data-save]');
const greetButton = (page: Page) => page.getByRole('button', { name: 'Chào Minh' });
const savedText = (count: number) => `Cậu đã chào Minh ${String(count)} lần. Đã lưu trên máy này.`;

/** Playwright cannot hide a headless page, so the test reports the state itself. */
async function setVisible(page: Page, visible: boolean) {
  await page.evaluate((state) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => state === 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  }, visible ? 'visible' : 'hidden');
}

async function greet(page: Page, times: number, total: number) {
  for (let i = 0; i < times; i += 1) {
    await greetButton(page).click();
  }
  await expect(saveLine(page)).toHaveText(savedText(total));
}

test('T03-B the browser restarts offline with the scene, sound and save', async ({
  baseURL,
}, testInfo) => {
  const profile = testInfo.outputPath('profile');
  const start = async (offline: boolean): Promise<[BrowserContext, Page]> => {
    const context = await chromium.launchPersistentContext(profile, {
      baseURL: baseURL ?? '',
      offline,
      viewport: { width: 390, height: 844 },
    });
    return [context, await context.newPage()];
  };

  let [context, page] = await start(false);
  await page.goto('/');
  await expect(page.getByText(OFFLINE_TEXT)).toBeVisible({ timeout: 20_000 });
  await greet(page, 3, 3);
  await context.close();

  // Five cold starts, each a new browser process without a network.
  for (let round = 1; round <= 5; round += 1) {
    [context, page] = await start(true);
    await page.goto('/');
    await expect(host(page)).toHaveAttribute('data-scene', 'ready');
    await expect(saveLine(page)).toHaveText(savedText(2 + round));
    await expect(page.getByText(OFFLINE_TEXT)).toBeVisible();
    // Restored greetings are not played again.
    await expect(host(page)).not.toHaveAttribute('data-reaction');
    // Proves that the network really is off.
    expect(
      await page.evaluate(() =>
        fetch('./not-stored.txt').then(
          () => 'online',
          () => 'offline',
        ),
      ),
    ).toBe('offline');
    await greet(page, 1, 3 + round);
    await expect(page.getByRole('status')).toHaveText('Minh: “Chào cậu!”');
    await context.close();
  }
});

test('T03-B the offline copy holds the whole build and no test panel', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(OFFLINE_TEXT)).toBeVisible({ timeout: 20_000 });
  const stored = await page.evaluate(async () => {
    const names = await caches.keys();
    const cache = await caches.open(names[0] ?? '');
    const files = await Promise.all(
      (await cache.keys()).map(async (request) => ({
        path: new URL(request.url).pathname,
        text: (await (await cache.match(request))?.text()) ?? '',
      })),
    );
    return {
      caches: names.length,
      paths: files.map((file) => file.path.replace(/-[\w-]{8}\./, '.')).sort(),
      withPanel: files.filter((file) => file.text.includes('Số đo máy thử')).length,
    };
  });
  expect(stored.caches).toBe(1);
  expect(stored.withPanel).toBe(0);
  expect(stored.paths).toEqual(
    expect.arrayContaining([
      '/',
      ...['create-game.js', 'index.css', 'index.js'].map((file) => `/assets/${file}`),
      ...['leaf-shade', 'minh-arm', 'minh-body', 'phoenix-branch', 'schoolyard'].map(
        (name) => `/assets/${name}.svg`,
      ),
    ]),
  );
});

test('T03-B a dropped file is stored again before the game says it is ready', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(OFFLINE_TEXT)).toBeVisible({ timeout: 20_000 });
  const drop = () =>
    page.evaluate(async () => {
      const cache = await caches.open((await caches.keys())[0] ?? '');
      const svg = (await cache.keys()).find((request) => request.url.includes('leaf-shade'));
      return svg ? cache.delete(svg) : false;
    });
  const isStored = () =>
    page.evaluate(async () => {
      const cache = await caches.open((await caches.keys())[0] ?? '');
      return (await cache.keys()).some((request) => request.url.includes('leaf-shade'));
    });

  expect(await drop()).toBe(true);
  await page.reload();
  await expect(page.getByText(OFFLINE_TEXT)).toBeVisible({ timeout: 20_000 });
  expect(await isStored()).toBe(true);
});

test('T03-B an unreadable save is kept, explained and does not stop play', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await greet(page, 1, 1);
  const access = (value: string | null) =>
    page.evaluate(
      (text) =>
        new Promise<unknown>((resolve, reject) => {
          const open = indexedDB.open('mai-kiem-tra');
          open.onerror = () => {
            reject(new Error('open failed'));
          };
          open.onsuccess = () => {
            const table = open.result.transaction('saves', 'readwrite').objectStore('saves');
            const request = text === null ? table.get('schoolyard') : table.put(text, 'schoolyard');
            request.onsuccess = () => {
              open.result.close();
              resolve(request.result);
            };
          };
        }),
      value,
    );
  await access('{"version":1,"gree');
  await page.reload();
  await expect(saveLine(page)).toContainText('Không đọc được bản lưu cũ.');

  await greetButton(page).click();
  await expect(host(page)).toHaveAttribute('data-reaction', '1');
  const retry = page.getByRole('button', { name: 'Thử lưu lại' });
  await retry.scrollIntoViewIfNeeded();
  expect((await retry.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await retry.click();
  await expect(saveLine(page)).toContainText('Không đọc được bản lưu cũ.');
  expect(await access(null)).toBe('{"version":1,"gree');
});

test('T03-A going to the background releases audio and returning keeps the scene', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const opened: AudioContext[] = [];
    Object.assign(window, { opened });
    window.AudioContext = class extends window.AudioContext {
      constructor(options?: AudioContextOptions) {
        super(options);
        opened.push(this);
      }
    };
  });
  const audio = () =>
    page.evaluate(() =>
      (window as unknown as { opened: AudioContext[] }).opened.map((context) => context.state),
    );

  await page.goto(DEV_URL);
  const report = page.getByRole('region', { name: 'Số đo máy thử' });
  const row = (name: string) =>
    report.locator('div').filter({ has: page.getByText(name, { exact: true }) }).locator('dd');
  await expect(report).toBeVisible();
  await expect(row('Từ mở trang đến có cảnh')).toHaveText(/^\d+ ms$/);
  await expect(row('5 giây gần nhất')).toHaveText(/FPS/, { timeout: 15_000 });

  await greet(page, 1, 1);
  await expect.poll(audio).toEqual(['running']);
  await setVisible(page, false);
  await expect.poll(audio).toEqual(['closed']);
  await page.waitForTimeout(500);
  await setVisible(page, true);

  await expect(row('Số lần quay lại từ nền')).toHaveText('1');
  await expect(row('Quay lại đến khung đầu tiên')).toHaveText(/^\d+ ms$/);
  await expect(row('5 giây đầu sau khi quay lại')).toHaveText(/FPS/, { timeout: 15_000 });
  await expect(row('Số lần mất ngữ cảnh đồ họa')).toHaveText('0');
  await expect(page.locator('canvas')).toHaveCount(1);

  await greet(page, 1, 2);
  await expect(host(page)).toHaveAttribute('data-reaction', '2');
  await expect.poll(audio).toEqual(['closed', 'running']);
});
