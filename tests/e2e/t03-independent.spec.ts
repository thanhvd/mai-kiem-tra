import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { chromium, expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';

/**
 * Independent counterexamples for T03, desktop Chromium only. Nothing here is
 * evidence for Android or iOS.
 */

const OFFLINE_TEXT = 'Sẵn sàng chơi khi không có mạng.';
const DIST = fileURLToPath(new URL('../../apps/game/dist/', import.meta.url));
const host = (page: Page) => page.locator('[data-scene]');
const saveLine = (page: Page) => page.locator('[data-save]');
const offlineLine = (page: Page) => page.getByText(OFFLINE_TEXT);
const greetButton = (page: Page) => page.getByRole('button', { name: 'Chào Minh' });
const retryButton = (page: Page) => page.getByRole('button', { name: 'Thử lưu lại' });
const savedText = (count: number) => `Cậu đã chào Minh ${String(count)} lần. Đã lưu trên máy này.`;

async function greet(page: Page, times: number, total: number) {
  for (let i = 0; i < times; i += 1) {
    await greetButton(page).click();
  }
  await expect(saveLine(page)).toHaveText(savedText(total));
}

/** The number the game claims to have saved, or null while it claims nothing. */
async function shownSaved(page: Page): Promise<number | null> {
  const match = /chào Minh (\d+) lần/.exec((await saveLine(page).textContent()) ?? '');
  return match ? Number(match[1]) : null;
}

const start = (profile: string, baseURL: string) =>
  chromium.launchPersistentContext(profile, { baseURL, viewport: { width: 390, height: 844 } });

/** SIGKILL to the whole browser: no close handlers and no flushing. */
async function killBrowser(context: BrowserContext) {
  const browser = context.browser();
  if (!browser) {
    throw new Error('No browser to kill');
  }
  const session = await browser.newBrowserCDPSession();
  const { processInfo } = await session.send('SystemInfo.getProcessInfo');
  const pid = processInfo.find((info) => info.type === 'browser')?.id;
  if (pid === undefined) {
    throw new Error('Browser process not found');
  }
  const gone = new Promise<void>((resolve) => {
    browser.on('disconnected', () => {
      resolve();
    });
  });
  process.kill(pid, 'SIGKILL');
  await gone;
}

/**
 * Chromium remembers the free space it saw at an earlier IndexedDB write, so a
 * smaller quota only counts when it is set before the first write of a process.
 */
async function setQuota(page: Page, quotaSize?: number) {
  const session = await page.context().newCDPSession(page);
  const origin = new URL(page.url()).origin;
  await session.send('Storage.overrideQuotaForOrigin', {
    origin,
    ...(quotaSize === undefined ? {} : { quotaSize }),
  });
}

type Files = ReadonlyMap<string, Buffer>;

function firstBuild(): Files {
  const files = new Map<string, Buffer>();
  for (const entry of readdirSync(DIST, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) {
      const path = `${entry.parentPath}/${entry.name}`.replaceAll('//', '/');
      files.set(`/${path.slice(DIST.length)}`, readFileSync(path));
    }
  }
  return files;
}

/** The next release: every asset has a new name and the page carries a mark. */
function secondBuild(first: Files): Files {
  const renames = [...first.keys()]
    .filter((path) => path.startsWith('/assets/'))
    .map((path) => {
      const name = path.slice('/assets/'.length);
      return [name, name.replace(/-[\w-]{8}\./, '-SECOND00.')] as const;
    });
  const rename = (text: string) =>
    renames.reduce((result, [from, to]) => result.replaceAll(from, to), text);
  const files = new Map<string, Buffer>();
  for (const [path, body] of first) {
    let text = rename(body.toString('utf8'));
    if (path === '/index.html') {
      text = text.replace('<head>', '<head><meta name="build" content="second">');
    }
    if (path === '/sw.js') {
      text = text.replace(/PREFIX \+ "\w+"/, 'PREFIX + "second"');
    }
    files.set(rename(path), Buffer.from(text));
  }
  // A real build lists the hash of each of its own files in the worker.
  let worker = files.get('/sw.js')?.toString('utf8') ?? '';
  for (const [path, body] of first) {
    worker = worker.replace(integrity(body), integrity(files.get(rename(path)) ?? body));
  }
  files.set('/sw.js', Buffer.from(worker));
  return files;
}

const integrity = (body: Buffer) => `sha256-${createHash('sha256').update(body).digest('base64')}`;

type Fault = 'drop' | 'truncate' | null;

/** A host whose build and connection quality the test controls. */
async function serve(files: Files) {
  const site: { files: Files; fault: (path: string) => Fault; requests: string[] } = {
    files,
    fault: () => null,
    requests: [],
  };
  const types: Record<string, string> = {
    html: 'text/html; charset=utf-8',
    js: 'text/javascript',
    css: 'text/css',
    svg: 'image/svg+xml',
  };
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost');
    const path = pathname === '/' ? '/index.html' : pathname;
    site.requests.push(path);
    const fault = site.fault(path);
    const body = site.files.get(path);
    if (fault === 'drop') {
      request.socket.destroy();
    } else if (!body) {
      response.writeHead(404).end('missing');
    } else {
      response.writeHead(200, {
        'content-type': types[path.split('.').at(-1) ?? ''] ?? 'application/octet-stream',
        'content-length': body.length,
        'cache-control': 'no-cache',
      });
      if (fault === 'truncate') {
        response.write(body.subarray(0, body.length / 2), () => request.socket.destroy());
      } else {
        response.end(body);
      }
    }
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  return {
    site,
    url: `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`,
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}

const isSecond = (page: Page) => page.locator('meta[name="build"]').count();
const workerStates = (page: Page) =>
  page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    return {
      active: registration?.active?.state,
      waiting: registration?.waiting?.state,
      installing: registration?.installing?.state,
    };
  });

test.describe('T03-B sudden end of the browser', () => {
  test('ten kills right after "saved" lose nothing', async ({ baseURL }, testInfo) => {
    test.setTimeout(120_000);
    const profile = testInfo.outputPath('profile');
    for (let round = 0; round < 10; round += 1) {
      const context = await start(profile, baseURL ?? '');
      const page = await context.newPage();
      await page.goto('/');
      if (round > 0) {
        await expect(saveLine(page)).toHaveText(savedText(round));
      }
      await greet(page, 1, round + 1);
      await killBrowser(context);
    }
    const context = await start(profile, baseURL ?? '');
    const page = await context.newPage();
    await page.goto('/');
    await expect(saveLine(page)).toHaveText(savedText(10));
    await context.close();
  });

  test('kills during rapid presses keep every number that was shown as saved', async ({
    baseURL,
  }, testInfo) => {
    test.setTimeout(120_000);
    const profile = testInfo.outputPath('profile');
    let shown = 0;
    for (let round = 0; round < 6; round += 1) {
      const context = await start(profile, baseURL ?? '');
      const page = await context.newPage();
      await page.goto('/');
      if (round > 0) {
        await expect(saveLine(page)).toHaveAttribute('data-save', 'saved');
        expect(await shownSaved(page)).toBeGreaterThanOrEqual(shown);
      }
      page.on('console', (message) => {
        const match = /^shown (\d+)$/.exec(message.text());
        if (match) {
          shown = Math.max(shown, Number(match[1]));
        }
      });
      const before = shown;
      await page.evaluate(() => {
        const button = document.querySelector<HTMLElement>('.primary-action');
        new MutationObserver(() => {
          const line = document.querySelector('[data-save="saved"]')?.textContent ?? '';
          const count = /chào Minh (\d+) lần/.exec(line)?.[1];
          if (count) {
            console.log(`shown ${count}`);
          }
        }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
        // Bursts in pairs: presses overlap with the write of the first one, and on a slow disk so does
        // the whole second burst. The next pair waits until something was shown as saved, which
        // never happens while presses outrun the disk.
        let bursts = 0;
        setInterval(() => {
          if (bursts === 0 || bursts % 2 === 1 || document.querySelector('[data-save="saved"]')) {
            bursts += 1;
            for (let i = 0; i < 5; i += 1) {
              button?.click();
            }
          }
        }, 40);
      });
      await expect.poll(() => shown).toBeGreaterThan(before + 10);
      await killBrowser(context);
    }
  });

  test('closing the tab straight after rapid presses keeps a readable save', async ({
    page,
    context,
  }) => {
    await page.goto('/');
    await greet(page, 1, 1);
    await page.evaluate(() => {
      const button = document.querySelector<HTMLElement>('.primary-action');
      for (let i = 0; i < 50; i += 1) {
        button?.click();
      }
    });
    await page.close();
    const next = await context.newPage();
    await next.goto('/');
    await expect(saveLine(next)).toHaveAttribute('data-save', 'saved');
    const restored = await shownSaved(next);
    expect(restored).toBeGreaterThanOrEqual(1);
    expect(restored).toBeLessThanOrEqual(51);
  });
});

test.describe('T03-B storage changes while playing', () => {
  test('two open tabs never lower a total that was shown as saved', async ({ page, context }) => {
    await page.goto('/');
    await greet(page, 3, 3);
    const other = await context.newPage();
    await other.goto('/');
    await greet(other, 5, 8);

    // The first tab still remembers 3. One more greeting must not undo the other five.
    await greetButton(page).click();
    await expect(host(page)).toHaveAttribute('data-reaction', '4');
    await expect(saveLine(page)).toHaveAttribute('data-save', 'saved');
    await page.reload();
    await expect(saveLine(page)).toHaveAttribute('data-save', 'saved');
    expect(await shownSaved(page)).toBe(9);
  });

  test('cleared site data is written again by the next greeting', async ({ page }) => {
    await page.goto('/');
    await greet(page, 2, 2);
    const session = await page.context().newCDPSession(page);
    await session.send('Storage.clearDataForOrigin', {
      origin: new URL(page.url()).origin,
      storageTypes: 'indexeddb',
    });
    await greet(page, 1, 3);
    await page.reload();
    await expect(saveLine(page)).toHaveText(savedText(3));
  });

  test('a database deleted by another tab does not block or break saving', async ({
    page,
    context,
  }) => {
    await page.goto('/');
    await greet(page, 2, 2);
    const other = await context.newPage();
    await other.goto('/');
    await expect(saveLine(other)).toHaveText(savedText(2));
    expect(
      await other.evaluate(
        () =>
          new Promise((resolve) => {
            const request = indexedDB.deleteDatabase('mai-kiem-tra');
            request.onsuccess = () => {
              resolve('deleted');
            };
            request.onerror = () => {
              resolve('failed');
            };
          }),
      ),
    ).toBe('deleted');
    await greet(page, 1, 3);
    await page.reload();
    await expect(saveLine(page)).toHaveText(savedText(3));
  });

  test('a full disk keeps the old save, and retrying after making room saves everything', async ({
    baseURL,
  }, testInfo) => {
    const profile = testInfo.outputPath('profile');
    let context = await start(profile, baseURL ?? '');
    let page = await context.newPage();
    await page.goto('/');
    await expect(offlineLine(page)).toBeVisible({ timeout: 20_000 });
    await greet(page, 2, 2);
    await context.close();

    context = await start(profile, baseURL ?? '');
    page = await context.newPage();
    await page.goto('/');
    await expect(saveLine(page)).toHaveText(savedText(2));
    await setQuota(page, 1);
    await greetButton(page).click();
    await expect(saveLine(page)).toContainText('Máy hết chỗ trống nên chưa lưu được.');
    await greetButton(page).click();
    await expect(host(page)).toHaveAttribute('data-reaction', '2');
    await retryButton(page).click();
    await expect(saveLine(page)).toContainText('Bản lưu trước vẫn còn.');

    // The promise in that sentence, checked from a second page.
    const other = await context.newPage();
    await other.goto('/');
    await expect(saveLine(other)).toHaveText(savedText(2));
    await other.close();

    await setQuota(page);
    await retryButton(page).click();
    await expect(saveLine(page)).toHaveText(savedText(4));
    await page.reload();
    await expect(saveLine(page)).toHaveText(savedText(4));
    await context.close();
  });
});

test.describe('T03-B installing and updating', () => {
  for (const fault of ['drop', 'truncate'] as const) {
    test(`a first install with a ${fault} fault is not called ready, and the next visit repairs it`, async ({
      page,
    }) => {
      const server = await serve(firstBuild());
      try {
        // Only the copy for offline play fails, the page itself loads normally.
        let sceneShown = false;
        server.site.fault = (path) =>
          sceneShown && path.includes('create-game') ? fault : null;
        await page.addInitScript(() => {
          // Holds the registration until the test has armed the fault.
          const register = ServiceWorkerContainer.prototype.register;
          ServiceWorkerContainer.prototype.register = async function (...args) {
            while (!Reflect.get(window, 'armed')) {
              await new Promise((resolve) => setTimeout(resolve, 10));
            }
            return register.apply(this, args);
          };
        });
        await page.goto(server.url);
        await expect(host(page)).toHaveAttribute('data-scene', 'ready');
        sceneShown = true;
        const before = server.site.requests.length;
        await page.evaluate(() => Reflect.set(window, 'armed', true));
        await expect
          .poll(() => server.site.requests.slice(before).some((path) => path.includes('create-game')))
          .toBe(true);
        await expect
          .poll(() => page.evaluate(async () => !(await navigator.serviceWorker.getRegistration())))
          .toBe(true);
        await expect(offlineLine(page)).toHaveCount(0);
        await greet(page, 1, 1);

        server.site.fault = () => null;
        await page.reload();
        await expect(host(page)).toHaveAttribute('data-scene', 'ready');
        await page.evaluate(() => Reflect.set(window, 'armed', true));
        await expect(offlineLine(page)).toBeVisible({ timeout: 20_000 });
        server.site.fault = () => 'drop';
        await page.reload();
        await expect(host(page)).toHaveAttribute('data-scene', 'ready');
        await expect(saveLine(page)).toHaveText(savedText(1));
      } finally {
        server.close();
      }
    });
  }

  test('a full disk during the first install is not called ready', async ({ page }) => {
    const server = await serve(firstBuild());
    try {
      let release: (() => void) | undefined;
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      // Scene files wait, so the quota is in place before the game stores anything.
      await page.route(/minh-body[^/]*\.svg/, async (route) => {
        await held;
        await route.continue();
      });
      await page.goto(server.url);
      await setQuota(page, 1000);
      release?.();
      await expect(host(page)).toHaveAttribute('data-scene', 'ready');
      await expect.poll(() => server.site.requests.includes('/sw.js')).toBe(true);
      await expect
        .poll(() => page.evaluate(async () => !(await navigator.serviceWorker.getRegistration())))
        .toBe(true);
      await expect(offlineLine(page)).toHaveCount(0);
      await greetButton(page).click();
      await expect(host(page)).toHaveAttribute('data-reaction', '1');
    } finally {
      server.close();
    }
  });

  test('an update waits for the old page, then opens offline with the same save', async () => {
    const first = firstBuild();
    const server = await serve(first);
    const profile = test.info().outputPath('profile');
    let context = await start(profile, server.url);
    try {
      let page = await context.newPage();
      await page.goto('/');
      await expect(offlineLine(page)).toBeVisible({ timeout: 20_000 });
      await greet(page, 2, 2);

      server.site.files = secondBuild(first);
      await page.reload();
      await expect(host(page)).toHaveAttribute('data-scene', 'ready');
      await expect.poll(async () => (await workerStates(page)).waiting).toBe('installed');
      expect(await isSecond(page)).toBe(0);
      await greet(page, 1, 3);

      // The old version still starts, although the host no longer has its files.
      server.site.fault = () => 'drop';
      await page.reload();
      await expect(host(page)).toHaveAttribute('data-scene', 'ready');
      await expect(offlineLine(page)).toBeVisible();
      expect(await isSecond(page)).toBe(0);
      await greet(page, 1, 4);
      await context.close();

      context = await start(profile, server.url);
      page = await context.newPage();
      await page.goto('/');
      await expect(host(page)).toHaveAttribute('data-scene', 'ready');
      expect(await isSecond(page)).toBe(1);
      await expect(saveLine(page)).toHaveText(savedText(4));
      await expect(offlineLine(page)).toBeVisible();
      await expect.poll(() => page.evaluate(() => caches.keys())).toEqual(['mai-kiem-tra-second']);
    } finally {
      await context.close();
      server.close();
    }
  });

  for (const fault of ['drop', 'truncate'] as const) {
    test(`an update with a ${fault} fault leaves the old version playable offline`, async ({
      page,
    }) => {
      const first = firstBuild();
      const server = await serve(first);
      try {
        await page.goto(server.url);
        await expect(offlineLine(page)).toBeVisible({ timeout: 20_000 });
        await greet(page, 1, 1);

        server.site.files = secondBuild(first);
        const wanted = [...server.site.files.keys()].find((path) => path.includes('create-game'));
        server.site.fault = (path) => (path === wanted ? fault : null);
        await page.reload();
        await expect.poll(() => server.site.requests.includes(wanted ?? '')).toBe(true);
        // Settled after a failed install: nothing is being downloaded or waiting any more. The
        // browser may look for the update a second time on its own.
        await expect.poll(() => workerStates(page)).toEqual({ active: 'activated' });

        server.site.fault = () => 'drop';
        await page.reload();
        await expect(host(page)).toHaveAttribute('data-scene', 'ready');
        expect(await isSecond(page)).toBe(0);
        await expect(offlineLine(page)).toBeVisible();
        await expect(saveLine(page)).toHaveText(savedText(1));

        // The next visit with a working network fetches the update after all.
        server.site.fault = () => null;
        await page.reload();
        await expect.poll(async () => (await workerStates(page)).waiting).toBe('installed');
      } finally {
        server.close();
      }
    });
  }

  test('repairing a dropped page never mixes two versions', async ({ page }) => {
    const first = firstBuild();
    const server = await serve(first);
    try {
      await page.goto(server.url);
      await expect(offlineLine(page)).toBeVisible({ timeout: 20_000 });
      expect(
        await page.evaluate(async () => {
          const cache = await caches.open((await caches.keys())[0] ?? '');
          return cache.delete('./');
        }),
      ).toBe(true);

      // The host moves on, but the update itself does not finish downloading.
      server.site.files = secondBuild(first);
      server.site.fault = (path) => (path.includes('leaf-shade') ? 'drop' : null);
      const ready = await page.evaluate(async () => {
        const worker = (await navigator.serviceWorker.ready).active;
        return new Promise<unknown>((resolve) => {
          const channel = new MessageChannel();
          channel.port1.onmessage = (event: MessageEvent<unknown>) => {
            resolve(event.data);
          };
          worker?.postMessage('verify', [channel.port2]);
        });
      });
      // The page of the new build must not be stored among the files of the old one.
      expect(ready).toBe(false);
      expect(
        await page.evaluate(async () => {
          const cache = await caches.open((await caches.keys())[0] ?? '');
          return (await cache.match('./')) === undefined;
        }),
      ).toBe(true);
    } finally {
      server.close();
    }
  });
});

test.describe('T03-B save problem on a small screen', () => {
  for (const scale of [100, 200]) {
    test(`320x568 with ${String(scale)}% text can read the problem and repair it by keyboard`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize({ width: 320, height: 568 });
      await page.goto('/');
      await expect(host(page)).toHaveAttribute('data-scene', 'ready');
      await page.addStyleTag({ content: `html { font-size: ${String(scale)}%; }` });
      await setQuota(page, 1);
      await greetButton(page).click();
      await expect(saveLine(page)).toHaveAttribute('data-save', 'save_failed');

      const story = page.getByRole('region', { name: 'Câu chuyện' });
      const visibleWithoutScrolling = await saveLine(page).evaluate((line) => {
        const frame = line.closest('.story')?.getBoundingClientRect();
        return frame !== undefined && line.getBoundingClientRect().top < frame.bottom - 16;
      });
      testInfo.annotations.push({
        type: 'measured',
        description: `error visible without scrolling: ${String(visibleWithoutScrolling)}`,
      });
      console.log(`[${String(scale)}%] error visible without scrolling: ${String(visibleWithoutScrolling)}`);

      await retryButton(page).focus();
      const inside = await retryButton(page).evaluate((button) => {
        const box = button.getBoundingClientRect();
        const frame = button.closest('.story')?.getBoundingClientRect();
        return (
          frame !== undefined &&
          box.top >= frame.top - 1 &&
          box.bottom <= frame.bottom + 1 &&
          box.left >= frame.left &&
          box.right <= frame.right &&
          box.height >= 44
        );
      });
      await page.screenshot({ path: testInfo.outputPath(`save-problem-${String(scale)}.png`) });
      expect(inside).toBe(true);
      expect(await story.evaluate((region) => region.scrollWidth - region.clientWidth)).toBe(0);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      ).toBeLessThanOrEqual(0);
      await expect(greetButton(page)).toBeInViewport({ ratio: 1 });

      // A retry that fails again keeps the problem on screen and the focus on the button.
      await page.evaluate(() => {
        const line = document.querySelector('[data-save]');
        const seen: (string | null)[] = [];
        Object.assign(window, { seen });
        if (line) {
          new MutationObserver(() => seen.push(line.getAttribute('data-save'))).observe(line, {
            attributeFilter: ['data-save'],
          });
        }
      });
      await page.keyboard.press('Enter');
      await expect
        .poll(() => page.evaluate(() => (Reflect.get(window, 'seen') as string[]).at(-1)))
        .toBe('save_failed');
      await expect(retryButton(page)).toBeFocused();

      await setQuota(page);
      await retryButton(page).focus();
      await page.keyboard.press('Enter');
      await expect(saveLine(page)).toHaveText(savedText(1));
    });
  }
});

test('T03-A the background keeps the mute choice and a save that was still running', async ({
  page,
}) => {
  const setVisible = (state: 'visible' | 'hidden') =>
    page.evaluate((value) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => value });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  await page.goto('/');
  await expect(host(page)).toHaveAttribute('data-scene', 'ready');
  const toggle = page.getByRole('button', { name: 'Âm thanh' });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  for (let round = 1; round <= 5; round += 1) {
    await page.evaluate(() => {
      document.querySelector<HTMLElement>('.primary-action')?.click();
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await setVisible('visible');
    await expect(saveLine(page)).toHaveText(savedText(round));
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  }
  await expect(host(page)).toHaveAttribute('data-reaction', '5');
  await expect(page.locator('canvas')).toHaveCount(1);
  await page.reload();
  await expect(saveLine(page)).toHaveText(savedText(5));
});
