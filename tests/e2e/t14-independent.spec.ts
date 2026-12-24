import type { ProfileState } from '@mkt/core';
import { expect, test } from '@playwright/test';
import type { BrowserContext, Locator, Page } from '@playwright/test';
import { CHAPTER_ID } from '../../apps/game/src/journey/chapter.ts';
import type { JourneySession } from '../../apps/game/src/journey/journey-session.ts';
import { journeyOn, memoryStore, play } from '../journey/support.ts';

/*
 * Independent check of T14 on the shipped bundle in desktop Chromium. Coins are earned in Node by the
 * real session with a pinned seed. Prices and stats are typed in from plan section 07.
 */

type Saves = Record<string, string>;
const PLAYER = { day8: 'study' } as const;
const PHONE = { width: 390, height: 844 };

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const bag = (page: Page) => page.getByRole('region', { name: 'Balo' });
const nextStats = (page: Page) => page.locator('[data-stats="next"]');
const said = (page: Page) => page.getByRole('status');
/** Taps are dropped for 350 ms after a new step. */
const settle = (page: Page) => page.waitForTimeout(400);

test.beforeEach(({ page }) => page.setViewportSize(PHONE));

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

async function profileIn(page: Page): Promise<ProfileState> {
  const newest = Object.entries(await saves(page))
    .filter(([key]) => key.startsWith('save.slot'))
    .map(([, raw]) => JSON.parse(raw.slice(raw.indexOf('\n') + 1)) as ProfileState)
    .sort((a, b) => b.revision - a.revision)[0];
  if (!newest) {
    throw new Error('No save');
  }
  return newest;
}

async function savesAfter(way: (journey: JourneySession) => Promise<unknown>): Promise<Saves> {
  const store = memoryStore();
  const journey = journeyOn(store, 2);
  await journey.load();
  await way(journey);
  return Object.fromEntries(store.values);
}

/** `runs` 1 leaves 150 coins and the pencil case. */
const cleared = (runs = 1) =>
  savesAfter(async (journey) => {
    for (let done = 0; done < runs; done += 1) {
      await journey.start(CHAPTER_ID, 'companion.nam');
      await play(journey, PLAYER);
    }
  });

const inBattle = () =>
  savesAfter(async (journey) => {
    await journey.start(CHAPTER_ID, 'companion.nam');
    await play(journey, PLAYER);
    await journey.start(CHAPTER_ID, 'companion.nam');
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

/** Two real clicks on one point of the screen, whatever is there for the second one. */
async function clickTwice(page: Page, target: Locator, gap: number) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) {
    throw new Error('Nothing to click');
  }
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.click(x, y);
  await page.waitForTimeout(gap);
  await page.mouse.click(x, y);
}

async function reopen(context: BrowserContext, page: Page): Promise<Page> {
  await page.close();
  const next = await context.newPage();
  await next.setViewportSize(PHONE);
  await next.goto('/');
  await expect(button(next, 'Mở balo')).toBeVisible();
  return next;
}

test('T14-A QA05 a page that goes away while it pays has both the coins and the level, or neither', async ({
  context,
}) => {
  test.setTimeout(120_000);
  const start = await cleared();
  let page = await context.newPage();
  await page.setViewportSize(PHONE);
  // Closing right after the click came before the write in every run so far. A reload asked for during
  // the write did not stop it. So both results occur, but which one is up to the browser.
  for (const moment of ['click', 'before write', 'after write'] as const) {
    for (let round = 1; round <= 5; round += 1) {
      const label = `${moment} ${String(round)}`;
      await openWith(page, start);
      const before = await profileIn(page);
      const buy = button(page, 'Nâng bậc 1 · 60 xu: Hộp bút hiếm');
      if (moment === 'click') {
        await buy.click({ noWaitAfter: true });
        page = await reopen(context, page);
      } else {
        await page.evaluate((isBefore) => {
          const put = Reflect.get(IDBObjectStore.prototype, 'put') as IDBObjectStore['put'];
          IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore['put']>) {
            if (isBefore) {
              location.reload();
            }
            const request = put.apply(this, args);
            request.addEventListener('success', () => {
              location.reload();
            });
            return request;
          };
        }, moment === 'before write');
        await Promise.all([page.waitForEvent('load'), buy.click({ noWaitAfter: true })]);
        await expect(button(page, 'Mở balo')).toBeVisible();
      }
      await expect(page.getByRole('alert')).toHaveCount(0);
      const after = await profileIn(page);
      if (after.revision === before.revision) {
        expect(after, label).toEqual(before);
      } else {
        expect(after, label).toMatchObject({ revision: before.revision + 1, coins: 90, run: before.run });
        expect(after.ledger.map(({ delta }) => delta), label).toEqual([150, -60]);
      }
      await openBag(page);
      await expect(bag(page)).toContainText(`Bạn có ${String(after.coins)} xu.`);
    }
  }
});

test('T14-A two tabs that buy the same level together pay once', async ({ page, context }) => {
  test.setTimeout(60_000);
  const start = await cleared();
  const other = await context.newPage();
  await other.setViewportSize(PHONE);
  for (let round = 1; round <= 5; round += 1) {
    await openWith(page, start);
    await openWith(other);
    const name = 'Nâng bậc 1 · 60 xu: Bút bi xanh';
    await Promise.all([page, other].map((tab) => button(tab, name).evaluate((element: HTMLElement) => {
      element.click();
    })));
    await expect(button(page, 'Nâng bậc 2 · 120 xu: Bút bi xanh')).toBeVisible();
    await expect(button(other, 'Nâng bậc 2 · 120 xu: Bút bi xanh')).toBeVisible();
    const saved = await profileIn(page);
    expect(saved.ledger.map(({ delta }) => delta), String(round)).toEqual([150, -60]);
    for (const tab of [page, other]) {
      await expect(bag(tab)).toContainText('Bạn có 90 xu.');
    }
  }
});

test('T14-A a double tap with a finger buys one level when there are coins for both', async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: PHONE });
  const page = await context.newPage();
  await openWith(page, await cleared(4));
  const { coins } = await profileIn(page);
  expect(coins).toBeGreaterThanOrEqual(180);
  const buy = button(page, /^Nâng bậc 1 .*Bút bi xanh/);
  await buy.scrollIntoViewIfNeeded();
  const box = await buy.boundingBox();
  const [x, y] = [(box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2];
  await page.touchscreen.tap(x, y);
  await page.waitForTimeout(120);
  await page.touchscreen.tap(x, y);
  await settle(page);
  await expect(said(page)).toContainText(`Còn ${String(coins - 60)} xu.`);
  expect((await profileIn(page)).coins).toBe(coins - 60);
  await context.close();
});

test('T14-A a double click on the way into the bag buys and changes nothing', async ({ page }) => {
  await openWith(page, await cleared(4));
  await button(page, 'Sân trường').click();
  await settle(page);
  const before = await saves(page);
  for (const gap of [0, 80, 200]) {
    await clickTwice(page, button(page, 'Mở balo'), gap);
    await settle(page);
    expect(await saves(page), String(gap)).toEqual(before);
    if (await bag(page).isVisible()) {
      await button(page, 'Sân trường').click();
    }
    await settle(page);
  }
});

for (const [label, size, scale] of [
  ['390x844', PHONE, 100],
  ['320x568', { width: 320, height: 568 }, 100],
  ['320x568-text200', { width: 320, height: 568 }, 200],
  ['desktop', { width: 1280, height: 720 }, 100],
] as const) {
  test(`T14 ${label} a double click on "Lưu lại" pays once and stays in the bag`, async ({ page }) => {
    await page.setViewportSize(size);
    await openWith(page, await cleared());
    await page.addStyleTag({ content: `html { font-size: ${String(scale)}%; }` });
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
    await button(page, 'Nâng bậc 1 · 60 xu: Hộp bút hiếm').click();
    await expect(page.getByRole('alert')).toContainText('Chưa lưu được');
    await page.evaluate(() => Object.assign(window, { full: false }));
    await clickTwice(page, button(page, 'Lưu lại'), 120);
    await settle(page);
    expect((await profileIn(page)).ledger.map(({ delta }) => delta)).toEqual([150, -60]);
    // The confirmation is only said here, so the second click must not leave.
    await expect(bag(page)).toBeVisible();
    await expect(said(page)).toHaveText('Đã nâng Hộp bút hiếm lên bậc 1. Còn 90 xu.');
  });
}

test('T14-B gear bought in one tab does not reach the battle open in another', async ({ page, context }) => {
  await openWith(page, await inBattle());
  const before = await profileIn(page);
  const other = await context.newPage();
  await other.setViewportSize(PHONE);
  await other.goto('/');
  await button(other, 'Tiếp tục').click();
  await expect(other.locator('.battle-status')).toBeVisible();

  await button(page, 'Mang: Hộp bút hiếm').click();
  await expect(said(page)).toHaveText('Đã mang Hộp bút hiếm.');
  await settle(page);
  await button(page, 'Nâng bậc 1 · 60 xu: Hộp bút hiếm').click();
  await expect(said(page)).toContainText('Còn 90 xu.');

  await settle(other);
  const turn = button(other, /^Đánh lượt/);
  await turn.click();
  await expect(other.getByRole('alert')).toBeVisible();
  expect((await profileIn(page)).run).toEqual(before.run);
  await settle(other);
  await turn.click();
  await expect.poll(async () => (await profileIn(page)).run?.revision).toBe((before.run?.revision ?? 0) + 1);
  expect(await profileIn(page)).toMatchObject({
    coins: 90,
    equipped: { tool: 'item.rare_pencil_case' },
    run: { attack: 44, critPercent: 10, maxHp: 100 },
  });
});

test('T14-B the next run has the stats that the bag promised', async ({ page }) => {
  await openWith(page, await cleared());
  await button(page, 'Mang: Hộp bút hiếm').click();
  await expect(nextStats(page)).toHaveText('Kiến thức 52, Chí mạng 15%, Tinh thần 100');
  await settle(page);
  await button(page, 'Mang: Giày vải').click();
  await expect(nextStats(page)).toHaveText('Kiến thức 52, Chí mạng 15%, Tinh thần 102');
  await settle(page);
  await button(page, 'Tập · 80 xu: Ngủ sớm').click();
  await expect(nextStats(page)).toHaveText('Kiến thức 52, Chí mạng 15%, Tinh thần 104');
  await button(page, 'Sân trường').click();
  await settle(page);
  await button(page, 'Đi học').click();
  await settle(page);
  await button(page, /^Đi cùng Nam/).click();
  await expect(page.getByText('Tinh thần 104/104')).toBeVisible();
  expect((await profileIn(page)).run).toMatchObject({ attack: 52, critPercent: 15, maxHp: 104, hp: 104 });
});

test('T14-B with the keyboard, a price out of reach sends nothing and the last level leaves the focus in the bag', async ({
  page,
}) => {
  await openWith(page, await cleared(4));
  const pen = page.locator('[data-gear="item.ballpoint_pen"]');
  await button(page, /^Nâng bậc 1 .*Bút bi xanh/).focus();
  await page.keyboard.press('Enter');
  await expect(pen).toContainText('Bậc 1/2');
  await settle(page);
  await expect(button(page, /^Nâng bậc 2 .*Bút bi xanh/)).toBeFocused();
  await page.keyboard.press('Space');
  await expect(pen).toContainText('Đã đạt bậc cao nhất.');
  await expect(bag(page)).toBeFocused();
  await settle(page);
  // Spends the rest, until nothing is within reach.
  for (;;) {
    const affordable = page.locator('.gear-actions button:not([data-short])', { hasText: 'Nâng bậc' });
    if ((await affordable.count()) === 0) {
      break;
    }
    const { coins } = await profileIn(page);
    await affordable.first().press('Enter');
    await expect(bag(page)).not.toContainText(`Bạn có ${String(coins)} xu.`);
    await settle(page);
  }
  const before = await saves(page);
  const short = page.locator('button[data-short]').first();
  for (const key of ['Enter', 'Space']) {
    await short.press(key);
  }
  await settle(page);
  expect(await saves(page)).toEqual(before);
  await expect(page.getByRole('alert')).toHaveCount(0);
});
