import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { DEV_URL } from '../../playwright.config.ts';

/** The shipped bundle in desktop Chromium. Seed 2 with Nam wins, as in t08-journey.spec.ts. */

const PHONE = { width: 390, height: 844 };
const FLIP = 'Đề thi hai mặt lật sang trang hai, lộ giáp 7.';

const diary = (page: Page) => page.getByRole('region', { name: 'Nhật ký hôm nay' });
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const primary = (page: Page) => page.locator('.actions .primary-action');
const skip = (page: Page) => button(page, 'Bỏ qua hiệu ứng');
const caption = (page: Page) => page.locator('.battle-caption');
/** Taps are dropped for 350 ms after a new step. */
const settle = (page: Page) => page.waitForTimeout(400);

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      problems.push(message.text());
    }
  });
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
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

const beatsShown = (page: Page) => page.evaluate(() => Reflect.get(window, 'beats') as string[]);

async function open(page: Page) {
  await page.goto('/');
  await expect(page.locator('[data-scene]')).toHaveAttribute('data-scene', 'ready');
}

async function startRun(page: Page) {
  await open(page);
  await button(page, 'Đi học').click();
  await button(page, /^Đi cùng Nam/).click();
  await expect(diary(page).getByRole('heading', { level: 1 })).toHaveText(/^Ngày 1 /);
}

/** One tap on the way on. Lets animations end by themselves unless `hurry` is set. */
async function tapOn(page: Page, hurry: boolean) {
  await settle(page);
  const before = await page.locator('.panel').innerText();
  const choices = page.locator('.choice');
  await ((await choices.count()) > 0 ? choices.first() : primary(page)).click();
  await expect.poll(() => page.locator('.panel').innerText()).not.toBe(before);
  if (!hurry) {
    await expect(skip(page)).toHaveCount(0, { timeout: 15_000 });
  }
}

async function playUntil(page: Page, isThere: () => Promise<boolean>, hurry = true) {
  for (let taps = 0; !(await isThere()); taps += 1) {
    expect(taps).toBeLessThan(150);
    await tapOn(page, hurry);
  }
}

const isAtBoss = (page: Page) => async () =>
  (await button(page, 'Đánh lượt 1').count()) > 0 &&
  (await page.locator('.battle-status').innerText()).startsWith('Đề thi hai mặt');
const isOver = (page: Page) => async () => (await button(page, 'Về sân trường').count()) > 0;

type Saved = Record<string, string>;

function readSaves(page: Page): Promise<Saved> {
  return page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('mai-kiem-tra');
      request.onsuccess = () => {
        resolve(request.result);
      };
      request.onerror = () => {
        reject(new Error('open'));
      };
    });
    const table = database.transaction('saves').objectStore('saves');
    const read = <T>(request: IDBRequest<T>) =>
      new Promise<T>((resolve) => {
        request.onsuccess = () => {
          resolve(request.result);
        };
      });
    const [keys, values] = await Promise.all([read(table.getAllKeys()), read(table.getAll())]);
    database.close();
    return Object.fromEntries(keys.map((key, index) => [String(key), String(values[index])]));
  });
}

async function writeSaves(page: Page, saves: Saved) {
  await page.evaluate(async (entries) => {
    const database = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open('mai-kiem-tra');
      request.onsuccess = () => {
        resolve(request.result);
      };
    });
    await new Promise<void>((resolve) => {
      const transaction = database.transaction('saves', 'readwrite');
      const table = transaction.objectStore('saves');
      table.clear();
      for (const [key, value] of Object.entries(entries)) {
        table.put(value, key);
      }
      transaction.oncomplete = () => {
        resolve();
      };
    });
    database.close();
  }, saves);
}

interface Outcome {
  readonly events: unknown;
  readonly hp: unknown;
  readonly coins: unknown;
  readonly ledger: readonly unknown[];
}

/** The newest save, without the random IDs and the times. */
function outcomeOf(saves: Saved): Outcome {
  const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
  // One line with version and checksum, then the profile as JSON.
  const profiles = Object.values(saves)
    .filter((raw) => raw.startsWith('mkt-save '))
    .map((raw): unknown => JSON.parse(raw.slice(raw.indexOf('\n') + 1)))
    .filter(isRecord)
    .sort((a, b) => Number(b['revision']) - Number(a['revision']));
  const [profile] = profiles;
  const run = profile?.['run'];
  if (!profile || !isRecord(run) || !Array.isArray(run['journal']) || !Array.isArray(profile['ledger'])) {
    throw new Error('No saved run');
  }
  const runId = String(run['runId']);
  return {
    events: run['journal'].map((entry: Record<string, unknown>) => ({
      revision: entry['revision'],
      action: entry['action'],
      events: JSON.parse(JSON.stringify(entry['events']).replaceAll(runId, 'run')) as unknown,
    })),
    hp: run['hp'],
    coins: profile['coins'],
    ledger: profile['ledger'],
  };
}

test('T09-A three kinds of battle on the canvas, and the page turns once with its armor in the diary', async ({
  page,
}, testInfo) => {
  test.setTimeout(240_000);
  await startRun(page);
  const shots = new Set<string>();
  for (let taps = 0; !(await isAtBoss(page)()); taps += 1) {
    expect(taps).toBeLessThan(120);
    await tapOn(page, false);
    const status = page.locator('.battle-status strong');
    const enemy = (await status.count()) > 0 ? await status.innerText() : null;
    if (enemy && !shots.has(enemy)) {
      shots.add(enemy);
      await page.screenshot({ path: testInfo.outputPath(`battle-${String(shots.size)}.png`) });
    }
  }
  expect([...shots]).toEqual(['Giấy nháp vo tròn', 'Chuông reo', 'Bài tập còn thiếu', 'Đề thi hai mặt']);

  // The boss folds the diary away for a bigger scene, and gives it back on request.
  const sceneHeight = async () => (await page.locator('.scene').boundingBox())?.height ?? 0;
  const big = await sceneHeight();
  await expect(page.locator('.diary')).toHaveCount(0);
  await button(page, 'Nhật ký').click();
  await expect(page.locator('.diary')).toBeVisible();
  await expect.poll(sceneHeight).toBeLessThan(big - 40);
  await button(page, 'Nhật ký').click();
  await button(page, 'Kỹ năng').click();
  await expect(page.getByRole('group', { name: 'Kỹ năng đang có' })).toContainText(
    'Viết thần tốc Cứ 3 lượt đánh thêm một đòn bằng 40% sức.',
  );
  await button(page, 'Kỹ năng').click();
  await page.screenshot({ path: testInfo.outputPath('boss.png') });

  const flipped = caption(page).filter({ hasText: 'Lật sang trang hai! Giáp 7' });
  for (let turn = 1; (await page.getByText('Giáp 7', { exact: true }).count()) === 0; turn += 1) {
    expect(turn).toBeLessThan(13);
    await expect(button(page, `Đánh lượt ${String(turn)}`)).toBeVisible({ timeout: 15_000 });
    if (turn % 3 === 0) {
      await expect(page.locator('.battle-warning')).toContainText('lượt tới có đòn mạnh');
    }
    await settle(page);
    await primary(page).click();
    await expect(skip(page)).toBeVisible();
    // Either the page turns now, or the turn ends without it.
    await expect(flipped.or(button(page, /^Đánh lượt/)).first()).toBeVisible({ timeout: 15_000 });
  }
  await expect(page.locator('.battle-status')).toContainText('Giáp 7');
  await page.waitForTimeout(300);
  await page.screenshot({ path: testInfo.outputPath('flip.png') });
  // The diary is told when the turn has been shown, not before.
  await expect(diary(page)).not.toContainText(FLIP);
  await expect(diary(page)).toContainText(FLIP, { timeout: 15_000 });
  await page.screenshot({ path: testInfo.outputPath('second-page.png') });

  await playUntil(page, isOver(page), false);
  const beats = await beatsShown(page);
  expect(beats.filter((beat) => beat.endsWith('battle_started'))).toHaveLength(4);
  expect(beats.filter((beat) => beat.endsWith('enemy_phase_changed'))).toHaveLength(1);
  expect(new Set(beats).size).toBe(beats.length);
  expect((await diary(page).innerText()).split(FLIP)).toHaveLength(2);
});

test('T09-B QA08 ×1, ×2, no effects and skipping end in the same save', async ({ page }) => {
  test.setTimeout(300_000);
  await startRun(page);
  await playUntil(page, isAtBoss(page));
  const atBoss = await readSaves(page);
  const flips = (beats: readonly string[]) => beats.filter((beat) => beat.endsWith('enemy_phase_changed')).length;

  const outcomes: Record<string, Outcome> = {};
  for (const [mode, presses, hurry, expectedFlips] of [
    ['Hiệu ứng ×1', 0, false, 1],
    ['Hiệu ứng ×2', 1, false, 1],
    ['Hiệu ứng tắt', 2, false, 0],
    ['Hiệu ứng ×1 with skipping', 0, true, null],
  ] as const) {
    await page.goto('about:blank');
    await page.goto('/');
    await writeSaves(page, atBoss);
    await open(page);
    await button(page, 'Tiếp tục').click();
    await expect(button(page, 'Đánh lượt 1')).toBeVisible();
    for (let press = 0; press < presses; press += 1) {
      await button(page, /^Hiệu ứng/).click();
    }
    await expect(button(page, mode.slice(0, 12).trim())).toBeVisible();
    await playUntil(page, isOver(page), hurry);
    const beats = await beatsShown(page);
    expect(new Set(beats).size).toBe(beats.length);
    if (expectedFlips === null) {
      expect(flips(beats)).toBeLessThanOrEqual(1);
    } else {
      expect(flips(beats)).toBe(expectedFlips);
    }
    outcomes[mode] = outcomeOf(await readSaves(page));
    await page.reload();
    expect(outcomeOf(await readSaves(page))).toEqual(outcomes[mode]);
  }
  const [first, ...others] = Object.values(outcomes);
  expect(first?.ledger).toHaveLength(1);
  expect(first?.coins).toBe(150);
  expect(JSON.stringify(first?.events).split('"enemy_phase_changed"')).toHaveLength(2);
  for (const other of others) {
    expect(other.events).toEqual(first?.events);
    expect([other.hp, other.coins, other.ledger.length]).toEqual([first?.hp, first?.coins, 1]);
  }
});

test('T09-B a double tap, a changed speed, leaving and reloading during a turn never play it again', async ({ page }) => {
  test.setTimeout(120_000);
  await startRun(page);
  // The first enemy may fall in two turns. The bell of day 5 lasts long enough.
  await playUntil(
    page,
    async () =>
      (await button(page, 'Đánh lượt 1').count()) > 0 &&
      (await page.locator('.battle-status').innerText()).startsWith('Chuông reo'),
  );
  const revision = async () => {
    const { events } = outcomeOf(await readSaves(page));
    return (events as unknown[]).length;
  };
  await settle(page);
  let before = await revision();

  // The second tap lands on the skip button and is dropped, so the turn is still shown.
  const box = await primary(page).boundingBox();
  if (!box) {
    throw new Error('No button');
  }
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(150);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(skip(page)).toBeVisible();
  expect(await revision()).toBe(before + 1);

  // From ×1 to off in the middle of a turn, and back on: the turn is over and stays over.
  await button(page, 'Hiệu ứng ×1').click();
  await button(page, 'Hiệu ứng ×2').click();
  await expect(button(page, 'Đánh lượt 2')).toBeVisible();
  await button(page, 'Hiệu ứng tắt').click();
  await expect(button(page, 'Đánh lượt 2')).toBeVisible();

  // Pausing holds the turn. Leaving drops what is left of it.
  before = await revision();
  await settle(page);
  await primary(page).click();
  await button(page, 'Tạm dừng').click();
  await expect(page.getByRole('status')).toHaveText('Trận đấu tạm dừng.');
  const held = await caption(page).innerText();
  await page.waitForTimeout(2500);
  await expect(caption(page)).toHaveText(held);
  await button(page, 'Bản đồ').click();
  await button(page, /^Vào ngày/).click();
  await expect(caption(page)).toHaveCount(0);
  await expect(button(page, 'Đánh lượt 3')).toBeVisible();
  expect(await revision()).toBe(before + 1);

  await settle(page);
  await primary(page).click();
  await expect(skip(page)).toBeVisible();
  await page.reload();
  await button(page, 'Tiếp tục').click();
  await expect(caption(page)).toHaveCount(0);
  await expect(diary(page)).toContainText('Lượt 3:');
  expect(await revision()).toBe(before + 2);
});

test('T09-B a new speed, a pause, skipping and reloading while the page turns end in the same save', async ({ page }) => {
  test.setTimeout(240_000);
  await startRun(page);
  await playUntil(page, isAtBoss(page));
  const flipped = caption(page).filter({ hasText: 'Lật sang trang hai! Giáp 7' });

  // Finds the turn that flips, and the save right before it.
  let beforeFlip: Saved;
  for (let turn = 1; ; turn += 1) {
    expect(turn).toBeLessThan(13);
    await settle(page);
    beforeFlip = await readSaves(page);
    await primary(page).click();
    await expect(skip(page)).toBeVisible();
    await expect(flipped.or(button(page, /^Đánh lượt/)).first()).toBeVisible({ timeout: 15_000 });
    if ((await flipped.count()) > 0) {
      break;
    }
  }
  const expected = outcomeOf(await readSaves(page));

  const acts: Record<string, () => Promise<void>> = {
    speed: async () => {
      const startedAt = Date.now();
      await button(page, 'Hiệu ứng ×1').click();
      // Looks at every frame. The retries of expect() are up to a second apart.
      await page.waitForFunction(
        () => !document.querySelector('.battle-caption')?.textContent.includes('Lật sang trang hai!'),
      );
      // 1.6 s at normal speed, so less at a higher one, but never cut to nothing.
      expect(Date.now() - startedAt).toBeLessThan(1500);
    },
    off: async () => {
      await button(page, 'Hiệu ứng ×1').click();
      await button(page, 'Hiệu ứng ×2').click();
      await expect(caption(page)).toHaveCount(0);
    },
    pause: async () => {
      await button(page, 'Tạm dừng').click();
      await page.waitForTimeout(2000);
      await expect(flipped).toBeVisible();
      await button(page, 'Tạm dừng').click();
    },
    skip: async () => {
      await settle(page);
      await skip(page).click();
      await expect(caption(page)).toHaveCount(0);
    },
    reload: async () => {
      await page.reload();
      await button(page, 'Tiếp tục').click();
      await expect(caption(page)).toHaveCount(0);
    },
  };
  for (const [name, act] of Object.entries(acts)) {
    await page.goto('about:blank');
    await page.goto('/');
    await writeSaves(page, beforeFlip);
    await open(page);
    await button(page, 'Tiếp tục').click();
    await settle(page);
    await primary(page).click();
    await expect(flipped).toBeVisible({ timeout: 15_000 });
    await act();
    await expect(skip(page)).toHaveCount(0, { timeout: 15_000 });
    await expect(page.locator('.battle-status')).toContainText('Giáp 7');
    expect((await beatsShown(page)).filter((beat) => beat.endsWith('enemy_phase_changed')).length).toBe(
      name === 'reload' ? 0 : 1,
    );
    const { events, hp, coins, ledger } = outcomeOf(await readSaves(page));
    expect({ name, events, hp, coins, ledger }).toEqual({ name, ...expected });
  }
});

test('T09 a pause does not outlive its battle, and another tab is not played back', async ({ page, context }) => {
  test.setTimeout(120_000);
  await startRun(page);
  await playUntil(page, async () => (await button(page, 'Đánh lượt 1').count()) > 0);
  const other = await context.newPage();
  await other.setViewportSize(PHONE);
  await other.goto('/');
  await button(other, 'Tiếp tục').click();
  await settle(other);
  await primary(other).click();
  await expect(skip(other)).toBeVisible();

  // One step behind. The turn of the other tab is shown as it is, with the reason.
  const shown = (await beatsShown(page)).length;
  await primary(page).click();
  await expect(page.getByRole('alert')).toContainText('Bản lưu trên máy vừa thay đổi.');
  await expect(caption(page)).toHaveCount(0);
  expect((await beatsShown(page)).length).toBe(shown);
  await other.close();

  // Paused in the last turn, then the effects go off, and the pause button with them.
  for (let turns = 0; !(await caption(page).filter({ hasText: 'Thắng rồi!' }).count()); turns += 1) {
    expect(turns).toBeLessThan(6);
    await settle(page);
    await primary(page).click();
    await expect(skip(page)).toBeVisible();
    await expect(
      caption(page).filter({ hasText: 'Thắng rồi!' }).or(button(page, /^Đánh lượt/)).first(),
    ).toBeVisible({ timeout: 15_000 });
  }
  await button(page, 'Tạm dừng').click();
  await button(page, 'Hiệu ứng ×1').click();
  await button(page, 'Hiệu ứng ×2').click();
  await expect(button(page, 'Tạm dừng')).toHaveCount(0);
  await button(page, 'Tự đi').click();
  await expect(page.getByRole('status')).toHaveText('Đang tự đi.');
  // Only choices are tapped from here, so nothing but the end of the battle can have cleared it.
  await expect(async () => {
    const choice = page.locator('.choice').first();
    if ((await choice.count()) > 0) {
      await choice.click({ timeout: 1000 });
    }
    await expect(page.locator('.battle-status')).toContainText('Chuông reo', { timeout: 500 });
  }).toPass({ timeout: 60_000 });
  await expect(button(page, 'Tạm dừng')).toHaveAttribute('aria-pressed', 'false');

  // A pause the player still wants survives a look at the map.
  await button(page, 'Tạm dừng').click();
  await button(page, 'Bản đồ').click();
  await button(page, /^Vào ngày/).click();
  await expect(button(page, 'Tạm dừng')).toHaveAttribute('aria-pressed', 'true');
});

test('T09 the picture changes when a blow lands, and a short pause does not skip ahead', async ({ page }) => {
  await page.goto(DEV_URL);
  await expect(page.locator('[data-scene]')).toHaveAttribute('data-scene', 'ready');
  // The dev server serves the modules themselves, so no test hook ships in the game.
  const seen = await page.evaluate(async () => {
    interface Thing {
      visible: boolean;
      alpha: number;
      scaleX: number;
      texture: { key: string };
      list: Thing[];
    }
    const paths = ['/src/phaser/battle-scene.ts', '/src/phaser/create-game.ts'] as const;
    const { BattleScene } = (await import(paths[0])) as { BattleScene: { prototype: { create: () => void } } };
    const { createGame } = (await import(paths[1])) as {
      createGame: (host: HTMLElement, events: Record<string, () => void>) => {
        showBattle: (stage: unknown) => void;
        destroy: () => void;
      };
    };
    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    let things: Thing[] = [];
    const create = BattleScene.prototype.create;
    BattleScene.prototype.create = function (this: { children: { list: Thing[] } }) {
      create.call(this);
      things = this.children.list;
    };
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;';
    document.body.append(box);
    const game = await new Promise<ReturnType<typeof createGame>>((resolve) => {
      const made = createGame(box, {
        onReady: () => {
          setTimeout(() => {
            resolve(made);
          }, 50);
        },
        onFailed: () => undefined,
        onMinhTapped: () => undefined,
      });
    });
    const view = (patch: object) => ({
      hp: 50,
      battle: { enemyId: 'enemy.two_sided_exam', turn: 1, turnLimit: 12, enemyHp: 300, enemyPhase: 1, shield: 0, armorBreakHits: 0, ...patch },
    });
    const stage = (key: string, event: object, before: object, after: object, durationMs: number) => ({
      key,
      view: view(after),
      beat: { key, event, before: view(before), after: view(after), durationMs },
      rate: 1,
      isHeld: false,
    });
    // Order in which the scene creates them: page, Minh, enemy; then shadow, enemy, burst.
    const enemy = () => things[2]?.list[1] as Thing;
    const paper = () => enemy().list[0] as Thing;
    const shield = () => enemy().list[2] as Thing;

    const hit = { type: 'enemy_damaged', by: 'main_hit', damage: 50, absorbed: 12, critical: false, brokeArmor: false, enemyHp: 0 };
    game.showBattle(stage('hit', hit, { shield: 12, enemyHp: 38 }, { enemyHp: 0 }, 2000));
    await wait(150);
    const before = { shield: shield().visible, alpha: enemy().alpha };
    await wait(700);
    const after = { shield: shield().visible, alpha: enemy().alpha };

    const flip = stage('flip', { type: 'enemy_phase_changed', armor: 7 }, {}, { enemyPhase: 2 }, 3200);
    game.showBattle(flip);
    await wait(400);
    game.showBattle({ ...flip, isHeld: true });
    await wait(50);
    const held = enemy().scaleX;
    await wait(400);
    const stillHeld = enemy().scaleX;
    game.showBattle(flip);
    await wait(60);
    const resumed = { scaleX: enemy().scaleX, page: paper().texture.key };
    await wait(1200);
    const done = paper().texture.key;
    game.destroy();
    box.remove();
    return { before, after, held, stillHeld, resumed, done };
  });
  expect(seen.before).toEqual({ shield: true, alpha: 1 });
  expect(seen.after.shield).toBe(false);
  expect(seen.after.alpha).toBeLessThan(1);
  expect(seen.stillHeld).toBe(seen.held);
  // Half of the turn takes 960 ms. A jump over the 450 ms of the pause would be almost through it.
  expect(seen.resumed.page).toBe('exam-front');
  expect(seen.held - seen.resumed.scaleX).toBeLessThan(0.3);
  expect(seen.done).toBe('exam-back');
});

test('T09 the turn waits while the window is in the background', async ({ page }) => {
  await startRun(page);
  await playUntil(page, async () => (await button(page, 'Đánh lượt 1').count()) > 0);
  await settle(page);
  await primary(page).click();
  await expect(caption(page)).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  const held = await caption(page).innerText();
  await page.waitForTimeout(2500);
  await expect(caption(page)).toHaveText(held);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(button(page, 'Đánh lượt 2')).toBeVisible({ timeout: 15_000 });
});

test('T09 reduced motion still shows every step, without movement', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startRun(page);
  await playUntil(page, async () => (await button(page, 'Đánh lượt 1').count()) > 0);
  const picture = () => page.locator('canvas').screenshot();
  await page.waitForTimeout(300);
  const still = await picture();
  await page.waitForTimeout(700);
  expect((await picture()).equals(still)).toBe(true);
  const before = (await beatsShown(page)).length;
  await primary(page).click();
  await expect(button(page, 'Đánh lượt 2')).toBeVisible({ timeout: 15_000 });
  expect((await beatsShown(page)).length).toBe(before + 2);
});

for (const [name, size, scale] of [
  ['320x568', { width: 320, height: 568 }, 100],
  ['320x568 with 200% text', { width: 320, height: 568 }, 200],
  ['390x844', PHONE, 100],
  ['844x390', { width: 844, height: 390 }, 100],
  ['1280x720', { width: 1280, height: 720 }, 100],
] as const) {
  test(`T09 the boss fits on ${name} and works by keyboard`, async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await startRun(page);
    await playUntil(page, isAtBoss(page));
    await page.setViewportSize(size);
    await page.addStyleTag({ content: `html { font-size: ${String(scale)}%; }` });
    await settle(page);
    await primary(page).focus();
    await page.keyboard.press('Enter');
    await expect(skip(page)).toBeFocused();
    await page.screenshot({ path: testInfo.outputPath('playing.png') });
    await expect(button(page, 'Đánh lượt 2')).toBeFocused({ timeout: 15_000 });
    await expect(page.locator('.battle-status').getByText(/^HP /)).toBeInViewport({ ratio: 0.99 });
    if (scale === 100) {
      await expect(page.locator('.battle-latest li', { hasText: 'Lượt 1: gây' })).toBeInViewport({ ratio: 0.99 });
    }
    await page.screenshot({ path: testInfo.outputPath('waiting.png') });
    for (const opened of ['', 'Nhật ký', 'Kỹ năng']) {
      if (opened) {
        await button(page, opened).click();
      }
      const overflow = await page.evaluate(() =>
        [document.documentElement, ...document.querySelectorAll('main, main *:not(canvas, svg, path, .hp-bar)')]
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
    }
    await page.screenshot({ path: testInfo.outputPath('opened.png') });
  });
}
