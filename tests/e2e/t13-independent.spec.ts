import type { ProfileState, StudentProfile } from '@mkt/core';
import { encodeSnapshot } from '@mkt/platform';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { CHAPTER_ID } from '../../apps/game/src/journey/chapter.ts';
import type { JourneySession } from '../../apps/game/src/journey/journey-session.ts';
import { movesOf } from '../../apps/game/src/journey/moves.ts';
import { askedQuestionOf } from '../../apps/game/src/journey/question.ts';
import { CONTENT, journeyOn, memoryStore, play, runOf } from '../journey/support.ts';

/*
 * Independent check of T13 on the shipped bundle in desktop Chromium. Runs are played in Node by the
 * real session with a pinned seed and put into the browser as saves.
 */

type Saves = Record<string, string>;
const PLAYER = { day8: 'study' } as const;
const THAO: StudentProfile = {
  name: 'Phương Thảo',
  look: { bodyId: 'body.girl', hairId: 'hair.bob', shirtId: 'shirt.sport' },
  level: 'A2',
};
const THAO_LOOK = 'body.girl hair.bob shirt.sport';
const DEFAULT_LOOK = 'body.boy hair.spiky shirt.uniform';

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const radio = (page: Page, name: string | RegExp) => page.getByRole('radio', { name });
const nameField = (page: Page) => page.getByRole('textbox', { name: 'Tên' });
const student = (page: Page) => page.getByRole('region', { name: 'Hồ sơ học sinh' });
const scene = (page: Page) => page.locator('.scene-canvas');
const editButton = (page: Page) => button(page, /^(Tạo|Sửa) hồ sơ$/);
/** Taps are dropped for 350 ms after a new step. */
const settle = (page: Page) => page.waitForTimeout(400);

test.beforeEach(({ page }) => page.setViewportSize({ width: 390, height: 844 }));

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

const isSnapshot = (raw: string) => raw.startsWith('mkt-save ');
const bodyOf = (raw: string) => JSON.parse(raw.slice(raw.indexOf('\n') + 1)) as ProfileState;
const sequenceOf = (raw: string) => Number(raw.split(' ')[2]);
/** Text of the newest snapshot in the two slots. */
const newestIn = (all: Saves) =>
  Object.entries(all)
    .filter(([key, raw]) => key.startsWith('save.slot') && isSnapshot(raw))
    .map(([, raw]) => raw)
    .sort((a, b) => sequenceOf(b) - sequenceOf(a))[0] ?? '';
const profileIn = async (page: Page) => bodyOf(newestIn(await saves(page)));

async function journeyAfter(way: (journey: JourneySession) => Promise<unknown>) {
  const store = memoryStore();
  const journey = journeyOn(store, 2);
  await journey.load();
  await journey.start(CHAPTER_ID, 'companion.nam');
  await way(journey);
  return { journey, saved: Object.fromEntries(store.values) };
}

async function answerNext(journey: JourneySession, level: 'A1' | 'A2') {
  await play(journey, PLAYER, (run) => movesOf(CONTENT, run).offer !== null);
  await journey.act({ type: 'open_question', level }, runOf(journey).revision);
  await journey.act(
    { type: 'answer_question', choiceId: askedQuestionOf(CONTENT, runOf(journey))?.question.correct[0] ?? '' },
    runOf(journey).revision,
  );
}

async function openYard(page: Page, replacement: Saves | null = null) {
  await page.goto('/');
  await expect(editButton(page)).toBeVisible();
  if (replacement) {
    await saves(page, replacement);
    await page.reload();
    await expect(editButton(page)).toBeVisible();
  }
  await expect(scene(page)).toHaveAttribute('data-scene', 'ready');
}

async function openStudent(page: Page) {
  await settle(page);
  await editButton(page).click();
  await expect(student(page)).toBeVisible();
  await settle(page);
}

async function dressAsThao(page: Page) {
  await nameField(page).fill(THAO.name);
  await radio(page, 'Nữ sinh').check();
  await radio(page, 'Tóc ngang vai').check();
  await radio(page, 'Áo thể thao').check();
  await radio(page, /^A2/).check();
}

test('T13-A saves of versions 1 to 3 open as Minh, can be edited and lose nothing', async ({ page }) => {
  test.setTimeout(60_000);
  for (const version of [1, 2, 3]) {
    const { saved } = await journeyAfter(async (journey) => {
      if (version > 1) {
        // Version 1 had no questions.
        await answerNext(journey, 'A1');
        await answerNext(journey, 'A2');
      }
      await play(journey, PLAYER);
    });
    const old = Object.fromEntries(
      Object.entries(saved).map(([key, raw]) => {
        const added = ['student', 'lastEditId', ...(version > 1 ? [] : ['attempts'])];
        const body = Object.fromEntries(Object.entries(bodyOf(raw)).filter(([name]) => !added.includes(name)));
        return [key, encodeSnapshot(version, sequenceOf(raw), body)];
      }),
    );
    await openYard(page, old);
    await expect(button(page, 'Tạo hồ sơ')).toBeVisible();
    await expect(button(page, 'Chào Minh')).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(scene(page)).toHaveAttribute('data-look', DEFAULT_LOOK);
    await openStudent(page);
    await dressAsThao(page);
    // Chapter 3 was cleared in the old save, which has to count.
    await radio(page, /^Áo hoodie$/).check();
    await button(page, 'Lưu thay đổi').click();
    await expect(button(page, 'Sửa hồ sơ')).toBeVisible();
    await page.reload();
    await expect(scene(page)).toHaveAttribute('data-look', 'body.girl hair.bob shirt.hoodie');
    const before = bodyOf(newestIn(saved));
    expect(before.attempts).toHaveLength(version > 1 ? 2 : 0);
    expect(await profileIn(page), `version ${String(version)}`).toEqual({
      ...before,
      revision: before.revision + 1,
      student: { ...THAO, look: { ...THAO.look, shirtId: 'shirt.hoodie' } },
      lastEditId: expect.any(String),
    });
    expect((await saves(page))['save.backup']).toBe(newestIn(old));
  }
});

test('T13-A a page that goes away while it saves leaves the old student or the new one, whole', async ({ context }) => {
  test.setTimeout(90_000);
  let page = await context.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  await openYard(page, (await journeyAfter((journey) => answerNext(journey, 'A1'))).saved);
  for (const moment of ['click', 'before write', 'after write', 'click', 'before write', 'after write'] as const) {
    const before = await profileIn(page);
    const isThao = before.student.name === THAO.name;
    const wanted: StudentProfile = isThao
      ? { name: 'Đức Anh', look: { bodyId: 'body.boy', hairId: 'hair.spiky', shirtId: 'shirt.uniform' }, level: 'A1' }
      : THAO;
    await openStudent(page);
    if (isThao) {
      await nameField(page).fill(wanted.name);
      await radio(page, 'Nam sinh').check();
      await radio(page, 'Tóc ngắn').check();
      await radio(page, 'Đồng phục').check();
      await radio(page, /^A1/).check();
    } else {
      await dressAsThao(page);
    }
    if (moment === 'click') {
      await button(page, 'Lưu thay đổi').click({ noWaitAfter: true });
      await page.close();
      page = await context.newPage();
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/');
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
      await Promise.all([page.waitForEvent('load'), button(page, 'Lưu thay đổi').click({ noWaitAfter: true })]);
    }
    await expect(editButton(page)).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
    const after = await profileIn(page);
    if (after.revision === before.revision) {
      expect(after, moment).toEqual(before);
    } else {
      expect(after, moment).toEqual({
        ...before,
        student: wanted,
        revision: before.revision + 1,
        lastEditId: expect.any(String),
      });
    }
    await expect(button(page, `Chào ${after.student.name}`)).toBeVisible();
    await expect(scene(page)).toHaveAttribute('data-look', Object.values(after.student.look).join(' '));
  }
});

test('T13 QA09 a question open in a battle is the same after changing to A2, and so is its result', async ({ page }) => {
  const { journey, saved } = await journeyAfter(async (twin) => {
    await play(twin, PLAYER, (run) => run.phase.kind === 'battle' && movesOf(CONTENT, run).offer !== null);
    await twin.act({ type: 'open_question', level: 'A1' }, runOf(twin).revision);
  });
  const asked = askedQuestionOf(CONTENT, runOf(journey));
  const choiceId = asked?.question.correct[0] ?? '';
  const index = asked?.choiceIds.indexOf(choiceId) ?? -1;
  expect(index).toBeGreaterThanOrEqual(0);
  await openYard(page, saved);
  await button(page, 'Tiếp tục').click();
  await expect(page.locator('.choice')).toHaveCount(asked?.choiceIds.length ?? 0);
  const shown = await page.locator('.choice').allInnerTexts();
  await button(page, 'Bản đồ').click();
  await button(page, 'Sân trường').click();
  await openStudent(page);
  await dressAsThao(page);
  await button(page, 'Lưu thay đổi').click();
  await expect(button(page, 'Chào Phương Thảo')).toBeVisible();
  expect((await profileIn(page)).run).toEqual(runOf(journey));
  await page.reload();
  await expect(scene(page)).toHaveAttribute('data-look', THAO_LOOK);
  await button(page, 'Tiếp tục').click();
  await expect(page.locator('.choice')).toHaveCount(shown.length);
  expect(await page.locator('.choice').allInnerTexts()).toEqual(shown);
  await settle(page);
  await page.locator('.choice').nth(index).click();
  await expect.poll(async () => (await profileIn(page)).attempts.length).toBe(1);

  // The same game in Node, where nothing was edited.
  await journey.act({ type: 'answer_question', choiceId }, runOf(journey).revision);
  const expected = runOf(journey);
  const { run, attempts } = await profileIn(page);
  expect(attempts).toMatchObject([{ level: 'A1', correct: true, questionId: asked?.question.id }]);
  expect({ phase: run?.phase, rng: run?.rng, hp: run?.hp, revision: run?.revision }).toEqual({
    phase: expected.phase,
    rng: expected.rng,
    hp: expected.hp,
    revision: expected.revision,
  });
});

test('T13-B a draft loses to the play of another tab, and cancelling it then changes nothing', async ({ page, context }) => {
  const { saved } = await journeyAfter(async (journey) => {
    await journey.editStudent(THAO, journey.getState().profile?.revision ?? -1);
  });
  await openYard(page, saved);
  await openStudent(page);
  await nameField(page).fill('Ai đó');
  await radio(page, 'Đồng phục').check();
  await expect(scene(page)).toHaveAttribute('data-look', 'body.girl hair.bob shirt.uniform');

  const other = await context.newPage();
  await openYard(other);
  const start = await profileIn(other);
  await button(other, 'Tiếp tục').click();
  await settle(other);
  await other.locator('.actions .primary-action').last().click();
  await expect.poll(async () => (await profileIn(other)).revision).toBe(start.revision + 1);
  const played = await saves(other);

  await button(page, 'Lưu thay đổi').click();
  await expect(page.getByRole('alert')).toContainText('nên hồ sơ này chưa lưu');
  await expect(nameField(page)).toHaveValue('Ai đó');
  expect(await saves(page)).toEqual(played);
  await settle(page);
  await button(page, 'Hủy').click();
  await expect(button(page, 'Chào Phương Thảo')).toBeVisible();
  await expect(scene(page)).toHaveAttribute('data-look', THAO_LOOK);
  expect(await saves(page)).toEqual(played);

  // From the newest state the edit works, and keeps the step of the other tab.
  await openStudent(page);
  await expect(nameField(page)).toHaveValue(THAO.name);
  await nameField(page).fill('Lan');
  await button(page, 'Lưu thay đổi').click();
  await expect(button(page, 'Chào Lan')).toBeVisible();
  const before = bodyOf(newestIn(played));
  expect(await profileIn(page)).toMatchObject({ student: { ...THAO, name: 'Lan' }, run: before.run });
});

test('T13-A works without a network, and the name leaves the device in no request', async ({ page, context }) => {
  const sent: string[] = [];
  context.on('request', (request) => sent.push(`${decodeURIComponent(request.url())} ${request.postData() ?? ''}`));
  const logged: string[] = [];
  page.on('console', (message) => logged.push(message.text()));
  await openYard(page);
  await expect(page.getByText('Sẵn sàng chơi khi không có mạng.')).toBeVisible({ timeout: 20_000 });
  await context.setOffline(true);
  await page.reload();
  await expect(scene(page)).toHaveAttribute('data-look', DEFAULT_LOOK);
  await openStudent(page);
  await dressAsThao(page);
  await expect(scene(page)).toHaveAttribute('data-look', THAO_LOOK);
  await button(page, 'Lưu thay đổi').click();
  await expect(button(page, 'Chào Phương Thảo')).toBeVisible();
  await page.reload();
  await expect(button(page, 'Chào Phương Thảo')).toBeVisible();
  await expect(scene(page)).toHaveAttribute('data-look', THAO_LOOK);
  expect((await profileIn(page)).student).toEqual(THAO);
  await context.setOffline(false);
  expect(sent.length).toBeGreaterThan(0);
  expect([...sent, ...logged].filter((text) => /Thảo/.test(text.normalize('NFC')))).toEqual([]);
  expect(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]))).not.toContain('Thảo');
});

test('T13 a save edited by hand is not replaced by a new student', async ({ page }) => {
  await openYard(page);
  await openStudent(page);
  await dressAsThao(page);
  await button(page, 'Lưu thay đổi').click();
  await expect(button(page, 'Sửa hồ sơ')).toBeVisible();
  const good = await saves(page);
  const newest = newestIn(good);
  const body = bodyOf(newest);
  const version = Number(newest.split(' ')[1]);
  const broken = encodeSnapshot(version, sequenceOf(newest), {
    ...body,
    student: { ...body.student, look: { ...body.student.look, shirtId: 'shirt.gold' } },
  });
  const tampered = Object.fromEntries(Object.entries(good).map(([key, raw]) => [key, raw === newest ? broken : raw]));
  await saves(page, tampered);
  await page.reload();
  await expect(button(page, 'Mở lại bản lưu')).toBeVisible();
  await expect(page.getByRole('alert')).toBeVisible();
  // Nothing to edit, so nothing that could be written over it.
  await expect(editButton(page)).toHaveCount(0);
  await expect(scene(page)).toHaveAttribute('data-look', DEFAULT_LOOK);
  expect(await saves(page)).toEqual(tampered);
  await saves(page, good);
  await button(page, 'Mở lại bản lưu').click();
  await expect(button(page, 'Chào Phương Thảo')).toBeVisible();
  await expect(scene(page)).toHaveAttribute('data-look', THAO_LOOK);
});
