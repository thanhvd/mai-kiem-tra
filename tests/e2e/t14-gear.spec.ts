import type { ProfileState } from '@mkt/core';
import { expect, test } from '@playwright/test';
import type { Locator, Page, TestInfo } from '@playwright/test';
import { CHAPTER_ID } from '../../apps/game/src/journey/chapter.ts';
import type { JourneySession } from '../../apps/game/src/journey/journey-session.ts';
import { journeyOn, memoryStore, play } from '../journey/support.ts';

/*
 * The shipped bundle in desktop Chromium. Coins are earned in Node by the real session with a pinned
 * seed, and that save is put into the browser. Everything about the bag happens in the browser.
 */

type Saves = Record<string, string>;
const PHONE = { width: 390, height: 844 };
const PLAYER = { day8: 'study' } as const;

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const bag = (page: Page) => page.getByRole('region', { name: 'Balo' });
const gear = (page: Page, id: string) => page.locator(`[data-gear="${id}"]`);
const pencilCase = (page: Page) => gear(page, 'item.rare_pencil_case');
const nextStats = (page: Page) => page.locator('[data-stats="next"]');
const said = (page: Page) => page.getByRole('status');
/** Taps are dropped for 350 ms after a new step. */
const settle = (page: Page) => page.waitForTimeout(400);

let problems: string[] = [];

test.beforeEach(async ({ page, context }) => {
  problems = [];
  context.on('weberror', (error) => problems.push(error.error().message));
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

/** Reads all saves. With `replacement`, puts those in their place first. */
function saves(page: Page, replacement: Saves | null = null): Promise<Saves> {
  return page.evaluate(async (entries) => {
    const done = <T>(request: IDBRequest<T>) =>
      new Promise<T>((resolve, reject) => {
        request.onsuccess = () => {
          resolve(request.result);
        };
        request.onerror = () => {
          reject(new Error('IndexedDB'));
        };
      });
    const database = await done(indexedDB.open('mai-kiem-tra'));
    const table = database.transaction('saves', 'readwrite', { durability: 'strict' }).objectStore('saves');
    if (entries) {
      table.clear();
      for (const [key, value] of Object.entries(entries)) {
        table.put(value, key);
      }
    }
    const [keys, values] = await Promise.all([done(table.getAllKeys()), done<unknown[]>(table.getAll())]);
    database.close();
    return Object.fromEntries(keys.map((key, index) => [String(key), String(values[index])]));
  }, replacement);
}

async function profileIn(page: Page): Promise<ProfileState | undefined> {
  return Object.values(await saves(page))
    .filter((raw) => raw.startsWith('mkt-save '))
    .map((raw) => JSON.parse(raw.slice(raw.indexOf('\n') + 1)) as ProfileState)
    .sort((a, b) => b.revision - a.revision)[0];
}

async function savesAfter(way: (journey: JourneySession) => Promise<unknown>): Promise<Saves> {
  const store = memoryStore();
  const journey = journeyOn(store, 2);
  await journey.load();
  await way(journey);
  return Object.fromEntries(store.values);
}

const startRun = (journey: JourneySession) => journey.start(CHAPTER_ID, 'companion.nam');

/** 150 coins and the pencil case. */
const cleared = () =>
  savesAfter(async (journey) => {
    await startRun(journey);
    await play(journey, PLAYER);
  });

const clearedAndInBattle = () =>
  savesAfter(async (journey) => {
    await startRun(journey);
    await play(journey, PLAYER);
    await startRun(journey);
    await play(journey, PLAYER, ({ phase }) => phase.kind === 'battle' && phase.battle.turn === 1);
  });

async function openBag(page: Page) {
  await button(page, 'Mở balo').click();
  await expect(bag(page)).toBeVisible();
  await settle(page);
}

async function openWith(page: Page, replacement: Saves | null = null) {
  await page.goto('/');
  await expect(button(page, 'Mở balo')).toBeVisible();
  if (replacement) {
    await saves(page, replacement);
    await page.reload();
  }
  await openBag(page);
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

const repairSaving = (page: Page) => page.evaluate(() => Object.assign(window, { full: false }));

/** Everything can be reached, nothing sticks out, and the fixed buttons stay on the screen. */
async function checkFit(page: Page, testInfo: TestInfo, label: string) {
  await settle(page);
  await page.screenshot({ path: testInfo.outputPath(`${label}.png`) });
  const overflow = await page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll('main, main *:not(canvas, svg, path)')]
      .filter((element) => element.scrollWidth > element.clientWidth + 1 && element.clientWidth > 0)
      .map((element) => element.className || element.tagName),
  );
  expect(overflow, label).toEqual([]);
  for (const control of await page.locator('.actions button').all()) {
    await expect(control).toBeInViewport({ ratio: 0.99 });
  }
  const story = await page.locator('.story').boundingBox();
  const size = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  expect(story?.height, label).toBeGreaterThanOrEqual(size * 1.75);
  for (const control of await page.locator('main button').all()) {
    await control.scrollIntoViewIfNeeded();
    const box = await control.boundingBox();
    expect(Math.min(box?.height ?? 0, box?.width ?? 0)).toBeGreaterThanOrEqual(44);
    // With large type a label can be taller than the text region, and is read by scrolling.
    if ((box?.height ?? 0) < (story?.height ?? 0)) {
      await expect(control).toBeInViewport({ ratio: 0.99 });
    }
  }
  await page.locator('.story').evaluate((region) => {
    region.scrollTop = 0;
  });
}

test('T14-A the difference is shown, and an upgrade takes its price once', async ({ page }, testInfo) => {
  await openWith(page, await cleared());
  await expect(bag(page)).toContainText('Bạn có 150 xu.');
  await expect(nextStats(page)).toHaveText('Kiến thức 44, Chí mạng 10%, Tinh thần 100');
  await expect(page.locator('[data-stats="run"]')).toHaveCount(0);
  await expect(page.locator('.gear')).toHaveCount(8);
  await expect(pencilCase(page)).toContainText('Bậc 0/2 · +8 kiến thức, +5 điểm phần trăm chí mạng');
  await expect(pencilCase(page)).toContainText('Nếu mang: Kiến thức 44 → 52, Chí mạng 10% → 15%');
  await expect(pencilCase(page)).toContainText('Nếu nâng và mang: Kiến thức 44 → 53, Chí mạng 10% → 15%');
  await page.screenshot({ path: testInfo.outputPath('compare.png') });

  await button(page, 'Mang: Hộp bút hiếm').click();
  await expect(said(page)).toHaveText('Đã mang Hộp bút hiếm.');
  await expect(nextStats(page)).toHaveText('Kiến thức 52, Chí mạng 15%, Tinh thần 100');
  await expect(pencilCase(page)).toContainText('Nếu nâng: Kiến thức 52 → 53');
  await settle(page);
  // The button of the next level appears in the same place, and must not take the second click.
  await button(page, 'Nâng bậc 1 · 60 xu: Hộp bút hiếm').dblclick();
  await expect(said(page)).toHaveText('Đã nâng Hộp bút hiếm lên bậc 1. Còn 90 xu.');
  await expect(nextStats(page)).toHaveText('Kiến thức 53, Chí mạng 15%, Tinh thần 100');
  await settle(page);
  const next = button(page, 'Nâng bậc 2 · 120 xu: Hộp bút hiếm');
  await expect(next).toHaveAttribute('aria-disabled', 'true');
  await expect(next).toHaveAccessibleDescription('Còn thiếu 30 xu.');
  await page.screenshot({ path: testInfo.outputPath('upgraded.png') });

  const saved = await profileIn(page);
  expect(saved).toMatchObject({ coins: 90, equipped: { tool: 'item.rare_pencil_case' } });
  expect(saved?.ledger.map(({ delta }) => delta)).toEqual([150, -60]);
  await page.reload();
  await openBag(page);
  await expect(pencilCase(page)).toContainText('Đang mang · Bậc 1/2');
  await expect(nextStats(page)).toHaveText('Kiến thức 53, Chí mạng 15%, Tinh thần 100');
  expect(await profileIn(page)).toEqual(saved);
});

/** Coins for both levels of an item. */
const rich = () =>
  savesAfter(async (journey) => {
    for (let runs = 0; runs < 4; runs += 1) {
      await startRun(journey);
      await play(journey, PLAYER);
    }
  });

test('T14-A a double click cannot buy two levels when there are coins for both', async ({ page }) => {
  await openWith(page, await rich());
  const { coins = 0 } = (await profileIn(page)) ?? {};
  expect(coins).toBeGreaterThanOrEqual(180);
  await button(page, /^Nâng bậc 1 .*Bút bi xanh/).dblclick();
  await settle(page);
  expect(await profileIn(page)).toMatchObject({ coins: coins - 60 });
  await button(page, /^Nâng bậc 2 .*Bút bi xanh/).click();
  await expect(gear(page, 'item.ballpoint_pen')).toContainText('Đã đạt bậc cao nhất.');
  expect(await profileIn(page)).toMatchObject({ coins: coins - 180 });
});

test('T14-B without enough coins nothing is sent, and the missing coins are named', async ({ page }, testInfo) => {
  await openWith(page);
  const before = await saves(page);
  await expect(pencilCase(page)).toContainText('Nhận khi qua Chương 3: Bí ẩn hộp bút');
  await expect(pencilCase(page).getByRole('button')).toHaveCount(0);
  for (const [name, missing] of [
    ['Nâng bậc 1 · 60 xu: Bút bi xanh', 60],
    ['Tập · 80 xu: Ngủ sớm', 80],
  ] as const) {
    await expect(button(page, name)).toHaveAttribute('aria-disabled', 'true');
    await expect(button(page, name)).toHaveAccessibleDescription(`Còn thiếu ${String(missing)} xu.`);
    await button(page, name).click({ force: true });
    await button(page, name).press('Enter');
  }
  await settle(page);
  await page.screenshot({ path: testInfo.outputPath('no-coins.png') });
  expect(await saves(page)).toEqual(before);
  await expect(page.getByRole('alert')).toHaveCount(0);

  // What costs nothing works all the same.
  await button(page, 'Mang: Giày vải').click();
  await expect(nextStats(page)).toHaveText('Kiến thức 44, Chí mạng 10%, Tinh thần 102');
  await settle(page);
  await button(page, 'Mang: Dép tổ ong').click();
  await expect(nextStats(page)).toHaveText('Kiến thức 44, Chí mạng 12%, Tinh thần 100');
  await settle(page);
  await button(page, 'Cất đi: Dép tổ ong').click();
  await expect(said(page)).toHaveText('Đã cất Dép tổ ong.');
  await expect(nextStats(page)).toHaveText('Kiến thức 44, Chí mạng 10%, Tinh thần 100');
});

test('T14-B a change in the middle of a battle leaves that run as it is', async ({ page }, testInfo) => {
  await openWith(page, await clearedAndInBattle());
  const before = await profileIn(page);
  await expect(page.locator('[data-stats="run"]')).toHaveText(
    'Lượt đang chơi giữ nguyên: Kiến thức 44, Chí mạng 10%, Tinh thần 100. Thay đổi ở đây dùng từ lượt sau.',
  );
  await button(page, 'Mang: Hộp bút hiếm').click();
  await expect(nextStats(page)).toHaveText('Kiến thức 52, Chí mạng 15%, Tinh thần 100');
  await settle(page);
  await button(page, 'Nâng bậc 1 · 60 xu: Hộp bút hiếm').click();
  await expect(nextStats(page)).toHaveText('Kiến thức 53, Chí mạng 15%, Tinh thần 100');
  await expect(page.locator('[data-stats="run"]')).toContainText('Kiến thức 44, Chí mạng 10%, Tinh thần 100');
  await page.screenshot({ path: testInfo.outputPath('in-run.png') });
  const changed = await profileIn(page);
  expect(changed?.run).toEqual(before?.run);
  expect(changed?.coins).toBe(90);

  await button(page, 'Sân trường').click();
  await settle(page);
  await button(page, 'Tiếp tục').click();
  await expect(page.locator('.battle-status')).toBeVisible();
  await page.reload();
  expect((await profileIn(page))?.run).toEqual(before?.run);
});

test('T14 the first habit is paid for, and changing it is free', async ({ page }) => {
  await openWith(page, await cleared());
  await button(page, 'Tập · 80 xu: Ngủ sớm').click();
  await expect(said(page)).toHaveText('Thói quen: Ngủ sớm. Còn 70 xu.');
  await settle(page);
  await button(page, 'Đổi sang: Ôn bài mỗi tối').click();
  await expect(said(page)).toHaveText('Thói quen: Ôn bài mỗi tối. Còn 70 xu.');
  await expect(nextStats(page)).toHaveText('Kiến thức 45, Chí mạng 10%, Tinh thần 100');
  expect(await profileIn(page)).toMatchObject({ coins: 70, habitId: 'habit.nightly_review' });
});

test('T14 a purchase that could not be saved is not shown as done, and is paid once', async ({ page }) => {
  await openWith(page, await cleared());
  await breakSaving(page);
  await button(page, 'Nâng bậc 1 · 60 xu: Bút bi xanh').click();
  await expect(page.getByRole('alert')).toContainText('Chưa lưu được');
  await expect(bag(page)).toContainText('Bạn có 150 xu.');
  await expect(said(page)).toHaveText('');
  await expect(button(page, 'Mang: Bút bi xanh')).toHaveAttribute('aria-disabled', 'true');
  await repairSaving(page);
  await button(page, 'Lưu lại').click();
  await expect(said(page)).toHaveText('Đã nâng Bút bi xanh lên bậc 1. Còn 90 xu.');
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect((await profileIn(page))?.ledger.map(({ delta }) => delta)).toEqual([150, -60]);
});

test('T14 coins already spent in another tab are not spent again', async ({ page, context }) => {
  await openWith(page, await cleared());
  const other = await context.newPage();
  await openWith(other);
  await button(other, 'Tập · 80 xu: Ngủ sớm').click();
  await expect(said(other)).toContainText('Còn 70 xu.');
  await other.close();

  await button(page, 'Nâng bậc 1 · 60 xu: Bút bi xanh').click();
  await expect(page.getByRole('alert')).toContainText('Bản lưu trên máy vừa thay đổi');
  await expect(bag(page)).toContainText('Bạn có 70 xu.');
  await expect(said(page)).toHaveText('');
  expect(await profileIn(page)).toMatchObject({ coins: 70, habitId: 'habit.early_sleep' });
});

test('T14 a double click on the way out does nothing in the yard', async ({ page }) => {
  await openWith(page);
  await button(page, 'Sân trường').dblclick();
  await settle(page);
  await expect(button(page, 'Đi học')).toBeVisible();
  await expect(page.locator('.scene-canvas')).not.toHaveAttribute('data-reaction');
});

for (const [label, size, scale] of [
  ['320x568', { width: 320, height: 568 }, 100],
  ['320x568-text200', { width: 320, height: 568 }, 200],
  ['390x844', PHONE, 100],
  ['390x844-text200', PHONE, 200],
  ['desktop', { width: 1280, height: 720 }, 100],
  ['landscape', { width: 844, height: 390 }, 100],
  ['568x320-text200', { width: 568, height: 320 }, 200],
] as const) {
  test(`T14 QA09 ${label} keeps everything in reach, also after a purchase and a failed save`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    await page.setViewportSize(size);
    await openWith(page, await clearedAndInBattle());
    await page.addStyleTag({ content: `html { font-size: ${String(scale)}%; }` });
    await checkFit(page, testInfo, 'bag');
    await button(page, 'Nâng bậc 1 · 60 xu: Hộp bút hiếm').click();
    await expect(said(page)).toContainText('Còn 90 xu.');
    await checkFit(page, testInfo, 'bought');
    await breakSaving(page);
    await button(page, 'Mang: Hộp bút hiếm').click();
    await expect(page.getByRole('alert')).toBeInViewport();
    await checkFit(page, testInfo, 'failed-save');
    await button(page, 'Sân trường').click();
    await checkFit(page, testInfo, 'yard');
  });
}

test('T14 with the keyboard alone the focus stays in the bag, and a held key buys once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openWith(page, await rich());
  const { coins = 0 } = (await profileIn(page)) ?? {};
  // Enough for level 2 as well, so only the held key is what stops it.
  expect(coins).toBeGreaterThanOrEqual(260);
  await expect(bag(page)).toBeFocused();
  const tabTo = async (target: Locator) => {
    for (let presses = 0; !(await target.evaluate((element) => element === document.activeElement)); presses += 1) {
      expect(presses).toBeLessThan(25);
      await page.keyboard.press('Tab');
    }
  };
  await tabTo(button(page, 'Nâng bậc 1 · 60 xu: Bút bi xanh'));
  await page.keyboard.down('Enter');
  for (let repeats = 0; repeats < 20; repeats += 1) {
    await page.waitForTimeout(40);
    await page.keyboard.down('Enter');
  }
  await page.keyboard.up('Enter');
  await expect(said(page)).toHaveText(`Đã nâng Bút bi xanh lên bậc 1. Còn ${String(coins - 60)} xu.`);
  expect((await profileIn(page))?.coins).toBe(coins - 60);
  // Still on the same button, which now names the next level.
  await expect(button(page, 'Nâng bậc 2 · 120 xu: Bút bi xanh')).toBeFocused();
  await tabTo(button(page, 'Tập · 80 xu: Ngủ sớm'));
  await page.keyboard.press('Space');
  await expect(said(page)).toHaveText(`Thói quen: Ngủ sớm. Còn ${String(coins - 140)} xu.`);
  // That button is gone.
  await expect(bag(page)).toBeFocused();
});
