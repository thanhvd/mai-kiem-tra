import type { ProfileState, RunState } from '@mkt/core';
import { encodeSnapshot, PROFILE_FORMAT } from '@mkt/platform';
import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';
import { CHAPTER_ID } from '../../apps/game/src/journey/chapter.ts';
import type { JourneySession } from '../../apps/game/src/journey/journey-session.ts';
import { movesOf } from '../../apps/game/src/journey/moves.ts';
import { askedQuestionOf, correctText } from '../../apps/game/src/journey/question.ts';
import { CONTENT, journeyOn, memoryStore, runOf, step } from '../journey/support.ts';

/*
 * Independent QA of T11 on the shipped bundle. To keep it short, the way to each moment is played in
 * Node by the real session with a pinned seed, and its save is put into the browser. Everything that
 * is judged here happens in the browser. Only the "fixture" of the blocked run is edited by hand.
 */

type Saves = Record<string, string>;
const PLAYER = { day8: 'study' } as const;
const WINNING = { seed: 2, companionId: 'companion.nam' };
/** Exhausted on turn 11 of the boss, and out of turns after the milk. */
const LATE_MILK = { seed: 5, companionId: 'companion.lan' };
/** How long the page lives after the tap: from before the write to long after it. */
const CLOSE_AFTER_MS = [0, 2, 10, 40, 150];

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const milk = (page: Page) => button(page, /^Uống sữa/);
const stop = (page: Page) => button(page, /^Dừng lượt này/);
const giveUp = (page: Page) => button(page, /^Bỏ lượt$/);
const stopPrompt = (page: Page) => page.getByText('Bạn chắc muốn dừng lượt này?');
/** Taps are dropped for 350 ms after a new step. */
const settle = (page: Page) => page.waitForTimeout(400);

let problems: string[] = [];

test.beforeEach(async ({ context }) => {
  problems = [];
  context.on('weberror', (error) => problems.push(error.error().message));
  await context.addInitScript(() => {
    const original = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = <T extends ArrayBufferView | null>(array: T): T => {
      if (array instanceof Uint32Array && array.length === 1) {
        array[0] = 2;
        return array;
      }
      return original(array as never) as T;
    };
  });
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

// The way there, in Node.

async function walk(journey: JourneySession, until: (run: RunState) => boolean) {
  for (let steps = 0; !until(runOf(journey)); steps += 1) {
    if (steps > 200) {
      throw new Error('Never got there');
    }
    await step(journey, PLAYER);
  }
}

async function started({ seed, companionId }: typeof WINNING) {
  const store = memoryStore();
  const journey = journeyOn(store, seed);
  await journey.load();
  await journey.start(CHAPTER_ID, companionId);
  return { journey, savesNow: (): Saves => Object.fromEntries(store.values) };
}

async function savesAt(run: typeof WINNING, until: (run: RunState) => boolean): Promise<Saves> {
  const { journey, savesNow } = await started(run);
  await walk(journey, until);
  return savesNow();
}

const atMilk = () => savesAt(LATE_MILK, ({ phase }) => phase.kind === 'revive');
const atFirstBattle = () => savesAt(WINNING, ({ phase }) => phase.kind === 'battle');
const hasOffer = (run: RunState) => movesOf(CONTENT, run).offer !== null;

async function answerNext(journey: JourneySession) {
  await walk(journey, hasOffer);
  await journey.act({ type: 'open_question', level: 'A1' }, runOf(journey).revision);
  const asked = askedQuestionOf(CONTENT, runOf(journey));
  if (!asked) {
    throw new Error('No question');
  }
  await journey.act({ type: 'answer_question', choiceId: asked.question.correct[0] ?? '' }, runOf(journey).revision);
  return asked.question;
}

// The browser.

function newestOf(saves: Saves): ProfileState {
  const [newest] = Object.values(saves)
    .filter((raw) => raw.startsWith('mkt-save '))
    .map((raw) => JSON.parse(raw.slice(raw.indexOf('\n') + 1)) as ProfileState)
    .sort((a, b) => b.revision - a.revision);
  if (!newest) {
    throw new Error('No save');
  }
  return newest;
}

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

const profileIn = async (page: Page) => newestOf(await saves(page));
const eventsIn = ({ run }: ProfileState, type: string) =>
  (run?.journal ?? []).flatMap(({ events }) => events).filter((event) => event.type === type).length;

async function opened(context: BrowserContext, size = { width: 390, height: 844 }) {
  const page = await context.newPage();
  await page.setViewportSize(size);
  await page.goto('/');
  await expect(button(page, /^(Đi học|Tiếp tục|Bỏ lượt này…)$/)).toBeVisible();
  return page;
}

async function restore(page: Page, replacement: Saves) {
  await saves(page, replacement);
  await page.reload();
  await expect(button(page, /^(Đi học|Tiếp tục|Bỏ lượt này…)$/)).toBeVisible();
}

async function resume(page: Page) {
  await button(page, 'Tiếp tục').click();
  await settle(page);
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

/** A failed write, a keep button that does nothing, a failed retry, and then two taps on a good one. */
async function failThenSave(page: Page, keepName: string, prompt: string) {
  const before = await profileIn(page);
  const isWaiting = async () => {
    await expect(button(page, 'Lưu lại')).toHaveAttribute('aria-disabled', 'false');
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByText(prompt)).toBeVisible();
    await expect(button(page, keepName)).toHaveAttribute('aria-disabled', 'true');
    expect(await profileIn(page)).toEqual(before);
  };
  await isWaiting();
  await settle(page);
  await button(page, keepName).click({ force: true });
  await settle(page);
  await isWaiting();
  await button(page, 'Lưu lại').click();
  await isWaiting();
  await page.evaluate(() => Object.assign(window, { full: false }));
  await button(page, 'Lưu lại').dblclick();
  await expect(page.getByRole('alert')).toHaveCount(0);
  const after = await profileIn(page);
  expect(after.revision).toBe(before.revision + 1);
  expect(eventsIn(after, 'run_finished')).toBe(1);
  return { before, after };
}

test('T11-A QA04 QA05 closing the game around the milk never gives a second one, nor another turn', async ({
  context,
}) => {
  test.setTimeout(90_000);
  const beforeLastBlow = await savesAt(
    LATE_MILK,
    ({ day, phase }) => day === 10 && phase.kind === 'battle' && phase.battle.turn === 10,
  );
  let page = await opened(context);
  const offers = new Set<string>();
  let offered: Saves = {};
  for (const delay of CLOSE_AFTER_MS) {
    await restore(page, beforeLastBlow);
    await resume(page);
    await button(page, 'Đánh lượt 11').click();
    await page.waitForTimeout(delay);
    await page.close();
    page = await opened(context);
    await resume(page);
    if ((await milk(page).count()) === 0) {
      await button(page, 'Đánh lượt 11').click();
    }
    await expect(milk(page)).toBeVisible({ timeout: 15_000 });
    offered = await saves(page);
    const profile = newestOf(offered);
    expect(eventsIn(profile, 'revive_offered')).toBe(1);
    offers.add(JSON.stringify([profile.revision, profile.run?.hp, profile.run?.phase, profile.run?.rng]));
  }
  expect(offers.size).toBe(1);

  for (const delay of CLOSE_AFTER_MS) {
    await restore(page, offered);
    await resume(page);
    await milk(page).click();
    await page.waitForTimeout(delay);
    await page.close();
    page = await opened(context);
    await resume(page);
    if ((await milk(page).count()) > 0) {
      await milk(page).click();
    }
    await expect(button(page, 'Đánh lượt 12')).toBeVisible({ timeout: 15_000 });
    const { run } = await profileIn(page);
    expect(run).toMatchObject({ hp: 50, revived: true, phase: { kind: 'battle', battle: { turn: 11 } } });
    expect(run?.revision).toBe((newestOf(offered).run?.revision ?? 0) + 1);
  }

  await settle(page);
  await button(page, 'Đánh lượt 12').click();
  await expect(page.locator('.outcome')).toContainText('Hết giờ!', { timeout: 15_000 });
  await expect(milk(page)).toHaveCount(0);
  const lost = await profileIn(page);
  expect(eventsIn(lost, 'student_revived')).toBe(1);
  expect(lost).toMatchObject({ coins: 24, ledger: [{ delta: 24 }], run: { phase: { kind: 'finished', result: 'lost' } } });
  await settle(page);
  await button(page, 'Chơi lại từ ngày 1').click();
  await button(page, /^Đi cùng Nam/).click();
  await expect(page.getByRole('heading', { name: /^Ngày 1 / })).toBeVisible();
  expect((await profileIn(page)).run).toMatchObject({ day: 1, hp: 100, revived: false });
});

test('T11-B QA05 closing the game while the reward is given: one pencil case, and the notebook', async ({
  context,
}) => {
  test.setTimeout(60_000);
  const { journey, savesNow } = await started(WINNING);
  const answer = correctText(await answerNext(journey));
  await walk(journey, ({ phase }) => phase.kind === 'end_chapter');
  const atEnd = savesNow();
  let page = await opened(context);
  for (const delay of CLOSE_AFTER_MS) {
    await restore(page, atEnd);
    await resume(page);
    await button(page, 'Kết chương').click();
    await page.waitForTimeout(delay);
    await page.close();
    page = await opened(context);
    if ((await button(page, 'Tiếp tục').count()) > 0) {
      await resume(page);
      await button(page, 'Kết chương').click();
    } else {
      await button(page, 'Đi học').click();
      await button(page, 'Xem kết quả lượt trước').click();
    }
    await expect(page.locator('.outcome')).toContainText('Hộp bút hiếm, chỉ nhận một lần');
    await expect(page.locator('.outcome')).toContainText('Bạn đang có 150 xu');
    expect(await profileIn(page)).toMatchObject({
      revision: newestOf(atEnd).revision + 1,
      coins: 150,
      ledger: [{ delta: 150, itemId: 'item.rare_pencil_case' }],
    });
  }
  const names = (await page.locator('button').allInnerTexts()).map((name) => name.trim());
  expect(names).toEqual(['', 'Mở sổ tay', 'Về sân trường', 'Chơi lại từ ngày 1']);
  await button(page, 'Mở sổ tay').click();
  await page.locator('summary').click();
  await expect(page.locator('details')).toContainText(answer);
});

test('T11 a failed save while stopping at the milk ends the run once, with 24 coins once', async ({ context }) => {
  const page = await opened(context);
  await restore(page, await atMilk());
  await resume(page);
  await stop(page).click();
  await settle(page);
  await breakSaving(page);
  await stop(page).click();
  const { after } = await failThenSave(page, 'Khoan, chọn lại', 'Bạn chắc muốn dừng lượt này?');
  expect(after).toMatchObject({ coins: 24, ledger: [{ delta: 24 }] });
  expect(eventsIn(after, 'student_revived')).toBe(0);
  await expect(page.locator('.outcome')).toContainText('Bạn đang có 24 xu', { timeout: 15_000 });
});

test('T11 giving up from the map during a paused effect, with a failed save, leaves nothing behind', async ({
  context,
}) => {
  test.setTimeout(60_000);
  const page = await opened(context);
  await restore(page, await atFirstBattle());
  await resume(page);
  await button(page, 'Đánh lượt 1').click();
  await expect(button(page, 'Bỏ qua hiệu ứng')).toBeVisible();
  await button(page, 'Tạm dừng').click();
  await expect(page.locator('.battle-caption')).toBeVisible();
  await button(page, 'Bản đồ').click();
  await button(page, 'Bỏ lượt này…').click();
  await settle(page);
  await breakSaving(page);
  await giveUp(page).click();
  const { after } = await failThenSave(page, 'Không, giữ lượt này', 'Bỏ lượt đang ở ngày');
  expect(after).toMatchObject({ coins: 0, ledger: [], run: { reward: null, phase: { result: 'abandoned' } } });

  await button(page, /^Đi cùng Nam/).click();
  await expect(page.getByRole('heading', { name: /^Ngày 1 / })).toBeVisible();
  await expect(page.locator('.battle-caption, .battle-status, .outcome')).toHaveCount(0);
  // The pause of the old battle must not hold the first one of the new run.
  for (let taps = 0; (await button(page, 'Đánh lượt 1').count()) === 0; taps += 1) {
    expect(taps).toBeLessThan(40);
    await settle(page);
    const choices = page.locator('.choice');
    await ((await choices.count()) > 0 ? choices.first() : page.locator('.actions .primary-action')).click();
    await page.waitForTimeout(50);
  }
  await settle(page);
  await button(page, 'Đánh lượt 1').click();
  await expect(button(page, 'Đánh lượt 2')).toBeVisible({ timeout: 15_000 });
});

test('T11 with the keyboard alone, pressing on at "Dừng lượt này" keeps the run', async ({ context }) => {
  const page = await opened(context);
  await restore(page, await atMilk());
  await resume(page);
  const before = await profileIn(page);
  for (let presses = 0; !(await stop(page).evaluate((element) => element === document.activeElement)); presses += 1) {
    expect(presses).toBeLessThan(20);
    await page.keyboard.press('Tab');
  }
  // Held down for a second: the first press asks, the repeated ones do nothing.
  for (let repeat = 0; repeat < 20; repeat += 1) {
    await page.keyboard.down('Enter');
    await page.waitForTimeout(50);
  }
  await page.keyboard.up('Enter');
  await expect(stopPrompt(page)).toBeVisible();
  await expect(button(page, 'Khoan, chọn lại')).toBeFocused();
  await settle(page);
  await page.keyboard.press('Enter');
  await expect(stopPrompt(page)).toHaveCount(0);
  await expect(milk(page)).toBeVisible();
  await settle(page);
  expect(await profileIn(page)).toEqual(before);
  // The focus is not lost either: the next Tab stays in the game.
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(false);
});

test('T11 the question to stop is in sight at once, on 320x568 with text at 200%', async ({ context }, testInfo) => {
  const page = await opened(context, { width: 320, height: 568 });
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      document.documentElement.style.fontSize = '200%';
    });
  });
  await restore(page, await atMilk());
  await resume(page);
  await stop(page).click();
  // Measured once, two frames after the tap, against the part of the diary that can be seen.
  const seen = await page.evaluate(async () => {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const prompt = document.querySelector('.prompt')?.getBoundingClientRect();
    const region = document.querySelector('.story')?.getBoundingClientRect();
    return prompt && region
      ? { above: prompt.top - region.top, below: Math.min(region.bottom, window.innerHeight) - prompt.bottom }
      : null;
  });
  await page.screenshot({ path: testInfo.outputPath('stop-small.png') });
  await expect(stopPrompt(page)).toHaveText('Bạn chắc muốn dừng lượt này?');
  expect(seen?.above).toBeGreaterThanOrEqual(0);
  expect(seen?.below).toBeGreaterThanOrEqual(0);
});

test('T11 clicks on "Bỏ lượt" within 350 ms after it appears do not end the run', async ({ context }) => {
  const page = await opened(context);
  await restore(page, await atFirstBattle());
  await resume(page);
  await button(page, 'Bản đồ').click();
  const before = await profileIn(page);
  const clicks = await page.evaluate(async () => {
    const find = (name: string) =>
      [...document.querySelectorAll('button')].find((element) => element.innerText.trim() === name);
    const times: number[] = [];
    let shownAt = 0;
    const press = () => {
      find('Bỏ lượt')?.click();
      times.push(performance.now() - shownAt);
    };
    const appeared = new Promise<void>((resolve) => {
      const observer = new MutationObserver(() => {
        if (find('Bỏ lượt')) {
          observer.disconnect();
          shownAt = performance.now();
          press();
          resolve();
        }
      });
      observer.observe(document.body, { subtree: true, childList: true });
    });
    find('Bỏ lượt này…')?.click();
    await appeared;
    // Timers may be late, so the clock decides. A click after 350 ms would rightly count.
    while (performance.now() - shownAt < 280) {
      press();
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    return times;
  });
  expect(clicks.length).toBeGreaterThan(1);
  expect(Math.max(...clicks)).toBeLessThan(340);
  await settle(page);
  await expect(page.getByText('Bỏ lượt đang ở ngày')).toBeVisible();
  expect(await profileIn(page)).toEqual(before);
  // The same click counts once the button has been there long enough.
  await giveUp(page).evaluate((element: HTMLElement) => {
    element.click();
  });
  await expect(button(page, /^Đi cùng Lan/)).toBeVisible();
  expect((await profileIn(page)).run?.phase).toEqual({ kind: 'finished', result: 'abandoned' });
});

test('T11 the notebook keeps the answer back while the same question is asked again', async ({ context }) => {
  // The same seed asks the same question in both runs.
  const { journey, savesNow } = await started(WINNING);
  const question = await answerNext(journey);
  await journey.act({ type: 'abandon_run' }, runOf(journey).revision);
  await journey.start(CHAPTER_ID, WINNING.companionId);
  await walk(journey, hasOffer);
  await journey.act({ type: 'open_question', level: 'A1' }, runOf(journey).revision);
  expect(askedQuestionOf(CONTENT, runOf(journey))?.question.id).toBe(question.id);

  const page = await opened(context);
  await restore(page, savesNow());
  const notebook = page.getByRole('region', { name: 'Sổ tay tiếng Anh' });
  await button(page, 'Mở sổ tay').click();
  await expect(notebook).toContainText('Câu đang chờ bạn trả lời tạm chưa hiện ở đây.');
  await expect(notebook.locator('details')).toHaveCount(0);
  expect(await page.locator('main').innerHTML()).not.toContain(correctText(question));
  await button(page, 'Đóng sổ').click();

  await resume(page);
  await page.locator('.choice').first().click();
  await expect(page.locator('.question[data-correct]')).toBeVisible();
  await button(page, 'Bản đồ').click();
  await button(page, 'Sân trường').click();
  await button(page, 'Mở sổ tay').click();
  await expect(notebook.locator('details')).toHaveCount(1);
  await expect(notebook.locator('summary')).toContainText('đã trả lời 2 lần');
});

test('T11 a blocked run can be given up in the yard, also after a failed save', async ({ context }) => {
  // A won run first, so that there is something to lose.
  const { journey, savesNow } = await started(WINNING);
  await walk(journey, ({ phase }) => phase.kind === 'finished');
  await journey.start(CHAPTER_ID, WINNING.companionId);
  await walk(journey, ({ day }) => day === 3);
  const profile = newestOf(savesNow());
  // Fixture: edited by hand, as if this run had been started in another version of the game.
  const blocked = { ...profile, run: { ...runOf(journey), contentVersion: '9.9.9' } };
  const page = await opened(context);
  await restore(page, { 'save.slot_a': encodeSnapshot(PROFILE_FORMAT.version, 900, blocked) });
  await expect(page.getByRole('alert')).toContainText('Lượt đang dở thuộc phiên bản khác');
  await expect(button(page, /^(Tiếp tục|Đi học)$/)).toHaveCount(0);

  await button(page, 'Bỏ lượt này…').click();
  await settle(page);
  await button(page, 'Không, giữ lượt này').click();
  expect(await profileIn(page)).toEqual(blocked);
  await button(page, 'Bỏ lượt này…').click();
  await settle(page);
  await breakSaving(page);
  await giveUp(page).click();
  await expect(button(page, 'Lưu lại')).toBeVisible();
  expect(await profileIn(page)).toEqual(blocked);
  await page.evaluate(() => Object.assign(window, { full: false }));
  await button(page, 'Lưu lại').click();
  await expect(button(page, 'Đi học')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  const left = await profileIn(page);
  expect([left.coins, left.ledger]).toEqual([150, profile.ledger]);

  await page.reload();
  await button(page, 'Đi học').click();
  await expect(button(page, 'Xem kết quả lượt trước')).toHaveCount(0);
  await button(page, /^Đi cùng Nam/).click();
  await expect(page.getByRole('heading', { name: /^Ngày 1 / })).toBeVisible();
  expect((await profileIn(page)).run?.contentVersion).not.toBe('9.9.9');
});
