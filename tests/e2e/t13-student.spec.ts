import type { ProfileState, RunState, StudentProfile } from '@mkt/core';
import { decodeSnapshot, encodeSnapshot, PROFILE_FORMAT } from '@mkt/platform';
import { expect, test } from '@playwright/test';
import type { Page, TestInfo } from '@playwright/test';
import { DEV_URL } from '../../playwright.config.ts';
import { CHAPTER_ID } from '../../apps/game/src/journey/chapter.ts';
import type { JourneySession } from '../../apps/game/src/journey/journey-session.ts';
import { movesOf } from '../../apps/game/src/journey/moves.ts';
import { askedQuestionOf } from '../../apps/game/src/journey/question.ts';
import { CONTENT, journeyOn, memoryStore, play, runOf } from '../journey/support.ts';

/*
 * The shipped bundle in desktop Chromium. Where a test needs a run, it is played in Node by the real
 * session with a pinned seed, and its save is put into the browser. The rest happens in the browser.
 */

type Saves = Record<string, string>;
const PHONE = { width: 390, height: 844 };
const SMALL = { width: 320, height: 568 };
const PLAYER = { day8: 'study' } as const;
const DEFAULT_LOOK = 'body.boy hair.spiky shirt.uniform';
const THAO: StudentProfile = {
  name: 'Phương Thảo',
  look: { bodyId: 'body.girl', hairId: 'hair.bob', shirtId: 'shirt.sport' },
  level: 'A2',
};
const THAO_LOOK = 'body.girl hair.bob shirt.sport';
/** As wide as sixteen characters get, without a place to break. */
const WIDE_NAME = 'W'.repeat(16);
/** The shirt for sports, and nothing else in either scene. */
const TEAL = [0x25, 0xb3, 0xa4] as const;

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const radio = (page: Page, name: string | RegExp) => page.getByRole('radio', { name });
const nameField = (page: Page) => page.getByRole('textbox', { name: 'Tên' });
const student = (page: Page) => page.getByRole('region', { name: 'Hồ sơ học sinh' });
const scene = (page: Page) => page.locator('.scene-canvas');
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

const hasOffer = (run: RunState) => movesOf(CONTENT, run).offer !== null;

/** The saves of a run played in Node until the callback is done. */
async function savesAfter(way: (journey: JourneySession) => Promise<unknown>): Promise<Saves> {
  const store = memoryStore();
  const journey = journeyOn(store, 2);
  await journey.load();
  await way(journey);
  return Object.fromEntries(store.values);
}

const startRun = (journey: JourneySession) => journey.start(CHAPTER_ID, 'companion.nam');
const edit = (journey: JourneySession, wanted: StudentProfile) =>
  journey.editStudent(wanted, journey.getState().profile?.revision ?? -1);

async function openYard(page: Page, replacement: Saves | null = null) {
  await page.goto('/');
  await expect(button(page, /^(Tạo|Sửa) hồ sơ$/)).toBeVisible();
  if (replacement) {
    await saves(page, replacement);
    await page.reload();
    await expect(button(page, /^(Tạo|Sửa) hồ sơ$/)).toBeVisible();
  }
  await expect(scene(page)).toHaveAttribute('data-scene', 'ready');
}

async function openStudent(page: Page) {
  await button(page, /^(Tạo|Sửa) hồ sơ$/).click();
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

/** Share of the scene in about this colour, in thousandths. */
async function shareOf(page: Page, colour: readonly [number, number, number]) {
  const png = await page.locator('canvas').screenshot();
  return page.evaluate(
    async ([base64, wanted]) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const context = new OffscreenCanvas(image.width, image.height).getContext('2d');
      if (!context) {
        throw new Error('No 2D context');
      }
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, image.width, image.height);
      let count = 0;
      for (let i = 0; i < data.length; i += 4) {
        count += wanted.every((value, part) => Math.abs(value - (data[i + part] ?? 0)) < 10) ? 1 : 0;
      }
      return (count / (data.length / 4)) * 1000;
    },
    [png.toString('base64'), colour] as const,
  );
}

/** Everything can be reached, nothing sticks out, and the fixed buttons stay on the screen. */
async function checkFit(page: Page, testInfo: TestInfo, label: string) {
  await settle(page);
  await page.screenshot({ path: testInfo.outputPath(`${label}.png`) });
  const overflow = await page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll('main, main *:not(canvas, svg, path, input)')]
      .filter((element) => element.scrollWidth > element.clientWidth + 1 && element.clientWidth > 0)
      .map((element) => element.className || element.tagName),
  );
  expect(overflow, label).toEqual([]);
  for (const control of await page.locator('.actions button').all()) {
    await expect(control).toBeInViewport({ ratio: 0.99 });
  }
  // At least one line of the text above the buttons.
  const story = await page.locator('.story').boundingBox();
  const size = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  expect(story?.height, label).toBeGreaterThanOrEqual(size * 1.75);
  for (const control of await page.locator('main button, main .option, main input').all()) {
    // With large type an option can be taller than the text region, and is read by scrolling.
    if (!(await control.evaluate((element) => element.matches('.option')))) {
      await control.scrollIntoViewIfNeeded();
      await expect(control).toBeInViewport({ ratio: 0.99 });
    }
    // The whole option is the target of its round mark.
    if (!(await control.evaluate((element) => element.matches('[type="radio"]')))) {
      const box = await control.boundingBox();
      expect(Math.min(box?.height ?? 0, box?.width ?? 0)).toBeGreaterThanOrEqual(44);
    }
  }
  await page.locator('.story').evaluate((region) => {
    region.scrollTop = 0;
  });
}

test('T13-A QA09 name, look and level are saved, and still there after a restart with every answer', async ({
  page,
}, testInfo) => {
  const played = await savesAfter(async (journey) => {
    await startRun(journey);
    await play(journey, PLAYER, hasOffer);
    await journey.act({ type: 'open_question', level: 'A1' }, runOf(journey).revision);
    const choiceId = askedQuestionOf(CONTENT, runOf(journey))?.question.correct[0] ?? '';
    await journey.act({ type: 'answer_question', choiceId }, runOf(journey).revision);
    await play(journey, PLAYER, hasOffer);
  });
  await openYard(page, played);
  const before = await profileIn(page);
  expect(before).toMatchObject({ attempts: [{ level: 'A1' }], lastEditId: null });
  await expect(scene(page)).toHaveAttribute('data-look', DEFAULT_LOOK);
  await button(page, 'Tiếp tục').click();
  await expect(button(page, /^Thử câu/).first()).toContainText('Thử câu A1');
  await button(page, 'Bản đồ').click();
  await button(page, 'Sân trường').click();

  await openStudent(page);
  await expect(student(page)).toContainText('The bag is under the chair.');
  await expect(student(page)).toContainText('I put the bag under the chair.');
  expect(await student(page).locator('[lang="en"]').count()).toBe(2);
  await dressAsThao(page);
  // Seen at once, and saved only later.
  await expect(scene(page)).toHaveAttribute('data-look', THAO_LOOK);
  expect(await profileIn(page)).toEqual(before);
  await page.screenshot({ path: testInfo.outputPath('draft.png') });
  await button(page, 'Lưu thay đổi').click();

  const checkYard = async () => {
    await expect(button(page, 'Chào Phương Thảo')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Câu chuyện' })).toContainText('Phương Thảo khoác balo');
    await expect(button(page, 'Sửa hồ sơ')).toBeVisible();
    await expect(scene(page)).toHaveAttribute('data-look', THAO_LOOK);
    expect(await profileIn(page)).toEqual({
      ...before,
      student: THAO,
      revision: (before?.revision ?? 0) + 1,
      lastEditId: expect.any(String),
    });
  };
  await checkYard();
  await page.reload();
  await checkYard();
  await button(page, 'Chào Phương Thảo').click();
  await expect(page.getByRole('status')).toHaveText('Phương Thảo: “Chào cậu!”');
  await expect(page.locator('[data-save]')).toHaveText('Cậu đã chào Phương Thảo 1 lần. Đã lưu trên máy này.');

  await openStudent(page);
  await expect(nameField(page)).toHaveValue('Phương Thảo');
  for (const chosen of ['Nữ sinh', 'Tóc ngang vai', 'Áo thể thao', /^A2/]) {
    await expect(radio(page, chosen)).toBeChecked();
  }
  await button(page, 'Hủy').click();
  await button(page, 'Mở sổ tay').click();
  await expect(page.locator('details')).toHaveCount(1);
  await expect(page.locator('summary')).toContainText('A1 · Đúng');
  await button(page, 'Đóng sổ').click();
  await settle(page);
  await button(page, 'Tiếp tục').click();
  await expect(button(page, /^Thử câu/)).toHaveCount(2);
  await expect(button(page, /^Thử câu/).first()).toContainText('Thử câu A2');
});

test('T13-B a changed look that is cancelled leaves the profile and the scene as they were', async ({ page }) => {
  await openYard(page, await savesAfter((journey) => edit(journey, THAO)));
  await expect(scene(page)).toHaveAttribute('data-look', THAO_LOOK);
  const before = await saves(page);
  await openStudent(page);
  await nameField(page).fill('Ai đó');
  await radio(page, /^Đồng phục/).check();
  await radio(page, /^A1/).check();
  await expect(scene(page)).toHaveAttribute('data-look', 'body.girl hair.bob shirt.uniform');
  await button(page, 'Hủy').dblclick();

  await expect(scene(page)).toHaveAttribute('data-look', THAO_LOOK);
  await expect(button(page, 'Chào Phương Thảo')).toBeVisible();
  // The second click of the two fell on the greeting, and was not meant for it.
  await settle(page);
  await expect(scene(page)).not.toHaveAttribute('data-reaction');
  expect(await saves(page)).toEqual(before);
  await openStudent(page);
  await expect(nameField(page)).toHaveValue('Phương Thảo');
  await expect(radio(page, 'Áo thể thao')).toBeChecked();
  await expect(radio(page, /^A2/)).toBeChecked();
  await page.reload();
  await expect(scene(page)).toHaveAttribute('data-look', THAO_LOOK);
  expect(await saves(page)).toEqual(before);
});

test('T13 the hoodie says what opens it, and can be worn once chapter 3 is cleared', async ({ page }) => {
  await openYard(page);
  await openStudent(page);
  const hoodie = radio(page, 'Áo hoodie Mở khi qua Chương 3: Bí ẩn hộp bút');
  await expect(hoodie).toBeDisabled();
  await page.locator('.option', { has: hoodie }).click({ force: true });
  await expect(hoodie).not.toBeChecked();
  await expect(radio(page, 'Đồng phục')).toBeChecked();
  await expect(scene(page)).toHaveAttribute('data-look', DEFAULT_LOOK);

  await openYard(
    page,
    await savesAfter(async (journey) => {
      await startRun(journey);
      await play(journey, PLAYER);
    }),
  );
  await openStudent(page);
  await radio(page, /^Áo hoodie$/).check();
  await button(page, 'Lưu thay đổi').click();
  await expect(button(page, 'Sửa hồ sơ')).toBeVisible();
  await page.reload();
  await expect(scene(page)).toHaveAttribute('data-look', 'body.boy hair.spiky shirt.hoodie');
});

test('T13 a name that cannot be used is explained at the field and not sent', async ({ page }, testInfo) => {
  await openYard(page);
  const before = await saves(page);
  await openStudent(page);
  for (const wrong of ['   ', '!!!', 'Mười bảy ký tự nhé']) {
    await nameField(page).fill(wrong);
    await expect(nameField(page)).toHaveAttribute('aria-invalid', 'false');
    await button(page, 'Lưu thay đổi').click();
    await expect(nameField(page)).toHaveAttribute('aria-invalid', 'true');
    await expect(nameField(page)).toBeFocused();
    await expect(nameField(page)).toHaveAccessibleDescription(/^Tên cần có chữ hoặc số/);
    await expect(nameField(page)).toBeInViewport();
  }
  await page.screenshot({ path: testInfo.outputPath('wrong-name.png') });
  expect(await saves(page)).toEqual(before);

  // The Enter that ends a word in an input method is not the one that saves.
  await nameField(page).fill('  Đức   Anh ');
  await nameField(page).evaluate((field) => {
    for (const init of [{ isComposing: true }, { keyCode: 229 }]) {
      field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...init }));
    }
  });
  await settle(page);
  await expect(student(page)).toBeVisible();
  expect(await saves(page)).toEqual(before);
  await nameField(page).press('Enter');
  await expect(button(page, 'Chào Đức Anh')).toBeVisible();
  expect((await profileIn(page))?.student.name).toBe('Đức Anh');
});

test('T13 a failed save keeps the draft and is sent again, from here or from the yard', async ({ page }, testInfo) => {
  await openYard(page);
  await openStudent(page);
  await dressAsThao(page);
  await breakSaving(page);
  await button(page, 'Lưu thay đổi').click();
  const isWaiting = async () => {
    await expect(page.getByRole('alert')).toContainText('Chưa lưu được hồ sơ.');
    await expect(button(page, 'Lưu lại')).toHaveAttribute('aria-disabled', 'false');
    await expect(nameField(page)).toHaveValue('Phương Thảo');
    await expect(nameField(page)).toHaveAttribute('readonly');
    await expect(radio(page, 'Tóc đuôi ngựa')).toBeDisabled();
    // The command cannot be taken back, so nothing here says that it could.
    await expect(button(page, 'Hủy')).toHaveCount(0);
  };
  await isWaiting();
  await page.screenshot({ path: testInfo.outputPath('failed-save.png') });
  await settle(page);
  await button(page, 'Lưu lại').click();
  await isWaiting();
  await button(page, 'Sân trường').click();

  // The yard shows what is saved, and has the same way out.
  await expect(button(page, 'Chào Minh')).toBeVisible();
  await expect(scene(page)).toHaveAttribute('data-look', DEFAULT_LOOK);
  await expect(button(page, 'Tạo hồ sơ')).toHaveAttribute('aria-disabled', 'true');
  await button(page, 'Tạo hồ sơ').click({ force: true });
  await expect(student(page)).toHaveCount(0);
  await repairSaving(page);
  await button(page, 'Lưu lại').click();
  await expect(button(page, 'Chào Phương Thảo')).toBeVisible();
  await expect(scene(page)).toHaveAttribute('data-look', THAO_LOOK);
  const { revision } = (await profileIn(page)) ?? {};

  await settle(page);
  await openStudent(page);
  await radio(page, 'Tóc đuôi ngựa').check();
  await page.evaluate(() => Object.assign(window, { full: true }));
  await button(page, 'Lưu thay đổi').click();
  await expect(button(page, 'Lưu lại')).toHaveAttribute('aria-disabled', 'false');
  await repairSaving(page);
  await settle(page);
  await button(page, 'Lưu lại').click();
  await expect(button(page, 'Sửa hồ sơ')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(await profileIn(page)).toMatchObject({
    revision: (revision ?? 0) + 1,
    student: { ...THAO, look: { ...THAO.look, hairId: 'hair.ponytail' } },
  });
});

test('T13 a draft older than the save of another tab is only used on purpose', async ({ page, context }) => {
  await openYard(page);
  await openStudent(page);
  await dressAsThao(page);
  const other = await context.newPage();
  await openYard(other);
  await openStudent(other);
  await nameField(other).fill('Nam');
  await button(other, 'Lưu thay đổi').click();
  await expect(button(other, 'Chào Nam')).toBeVisible();
  await other.close();

  await button(page, 'Lưu thay đổi').click();
  await expect(page.getByRole('alert')).toContainText('nên hồ sơ này chưa lưu');
  await expect(nameField(page)).toHaveValue('Phương Thảo');
  expect((await profileIn(page))?.student.name).toBe('Nam');
  await settle(page);
  await button(page, 'Lưu thay đổi').click();
  await expect(button(page, 'Chào Phương Thảo')).toBeVisible();
  expect((await profileIn(page))?.student).toEqual(THAO);
});

test('T13 the yard says that a waiting edit was dropped for the save of another tab', async ({ page, context }) => {
  await openYard(page);
  await openStudent(page);
  await dressAsThao(page);
  await breakSaving(page);
  await button(page, 'Lưu thay đổi').click();
  await expect(button(page, 'Lưu lại')).toHaveAttribute('aria-disabled', 'false');
  await settle(page);
  await button(page, 'Sân trường').click();
  const other = await context.newPage();
  await openYard(other);
  await openStudent(other);
  await nameField(other).fill('Nam');
  await button(other, 'Lưu thay đổi').click();
  await expect(button(other, 'Chào Nam')).toBeVisible();
  await other.close();

  await repairSaving(page);
  await button(page, 'Lưu lại').click();
  await expect(page.getByRole('alert')).toContainText('phần bạn sửa trong hồ sơ không được lưu');
  await expect(button(page, 'Chào Nam')).toBeVisible();
  await expect(button(page, 'Đi học')).toBeVisible();

  // The draft is gone, so the screen must not offer to save it once more.
  await openStudent(page);
  await expect(nameField(page)).toHaveValue('Nam');
  await expect(page.getByRole('alert')).toContainText('phần bạn sửa trong hồ sơ không được lưu');
  await expect(page.getByRole('alert')).not.toContainText('lần nữa');
});

test('T13 beside a blocked run the yard goes on saying so after a dropped edit', async ({ page, context }) => {
  // The same run, as if it had been started in a version of the chapter that is gone.
  const old = Object.fromEntries(
    Object.entries(await savesAfter(startRun)).map(([key, raw]) => {
      const saved = decodeSnapshot(raw, PROFILE_FORMAT);
      if (!saved.ok || !saved.value.run) {
        return [key, raw];
      }
      const run = { ...saved.value.run, contentVersion: '0.0.1' };
      return [key, encodeSnapshot(PROFILE_FORMAT.version, Number(raw.split(' ')[2]), { ...saved.value, run })];
    }),
  );
  await openYard(page, old);
  await expect(button(page, 'Tiếp tục')).toHaveCount(0);
  await openStudent(page);
  await dressAsThao(page);
  const other = await context.newPage();
  await openYard(other);
  await openStudent(other);
  await nameField(other).fill('Nam');
  await button(other, 'Lưu thay đổi').click();
  await expect(button(other, 'Chào Nam')).toBeVisible();
  await other.close();

  await button(page, 'Lưu thay đổi').click();
  await expect(page.getByRole('alert')).toContainText('nên hồ sơ này chưa lưu');
  await settle(page);
  await button(page, 'Hủy').click();
  await expect(page.getByRole('alert')).toContainText('phần bạn sửa trong hồ sơ không được lưu');
  await expect(page.getByRole('alert')).toContainText('Lượt đang dở thuộc phiên bản khác');
  await expect(button(page, /^Bỏ lượt này/)).toBeVisible();
  await expect(button(page, 'Tiếp tục')).toHaveCount(0);
});

test('T13 a look that could not be drawn is tried again when it is saved', async ({ page }) => {
  await openYard(page);
  await openStudent(page);
  await page.evaluate(() => {
    const original = window.Image;
    const broken = function () {
      const picture = document.createElement('img');
      Object.defineProperty(picture, 'src', {
        set() {
          queueMicrotask(() => {
            Object.assign(window, { hasFailed: true });
            picture.dispatchEvent(new Event('error'));
          });
        },
      });
      return picture;
    };
    Object.assign(window, { Image: broken, repairImages: () => Object.assign(window, { Image: original }) });
  });
  await radio(page, 'Áo thể thao').check();
  await page.waitForFunction(() => Reflect.get(window, 'hasFailed') === true);
  await expect(scene(page)).toHaveAttribute('data-look', DEFAULT_LOOK);
  await expect(scene(page)).toHaveAttribute('data-scene', 'ready');
  await page.evaluate(() => (Reflect.get(window, 'repairImages') as () => void)());
  await button(page, 'Lưu thay đổi').click();
  await expect(scene(page)).toHaveAttribute('data-look', 'body.boy hair.spiky shirt.sport');
});

for (const [label, size, scale] of [
  ['320x568-text200', SMALL, 200],
  ['390x844', PHONE, 100],
  ['390x844-text200', PHONE, 200],
  ['desktop', { width: 1280, height: 720 }, 100],
  ['landscape', { width: 844, height: 390 }, 100],
  ['568x320-text200', { width: 568, height: 320 }, 200],
] as const) {
  test(`T13 QA09 ${label} keeps everything in reach, also with a wide name and a failed save`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    await page.setViewportSize(size);
    await openYard(page);
    await page.addStyleTag({ content: `html { font-size: ${String(scale)}%; }` });
    await checkFit(page, testInfo, 'yard-new');
    await openStudent(page);
    await checkFit(page, testInfo, 'student');
    await nameField(page).fill('?');
    await button(page, 'Lưu thay đổi').click();
    await expect(nameField(page)).toBeInViewport({ ratio: 0.99 });
    await checkFit(page, testInfo, 'wrong-name');
    await nameField(page).fill(WIDE_NAME);
    await breakSaving(page);
    await button(page, 'Lưu thay đổi').click();
    await expect(page.getByRole('alert')).toBeInViewport();
    await checkFit(page, testInfo, 'failed-save');
    await repairSaving(page);
    await button(page, 'Lưu lại').click();
    await settle(page);
    await button(page, `Chào ${WIDE_NAME}`).click();
    await expect(page.getByRole('status')).toHaveText(`${WIDE_NAME}: “Chào cậu!”`);
    await checkFit(page, testInfo, 'yard-wide-name');
  });
}

test('T13 with the keyboard alone and reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openYard(page);
  const tabTo = async (target: ReturnType<typeof button>) => {
    for (let presses = 0; !(await target.evaluate((element) => element === document.activeElement)); presses += 1) {
      expect(presses).toBeLessThan(15);
      await page.keyboard.press('Tab');
    }
  };
  await tabTo(button(page, 'Tạo hồ sơ'));
  await page.keyboard.press('Enter');
  await expect(student(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(nameField(page)).toBeFocused();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('Lan Anh');
  await page.keyboard.press('Tab');
  await expect(radio(page, 'Nam sinh')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(radio(page, 'Nữ sinh')).toBeChecked();
  await tabTo(radio(page, 'Đồng phục'));
  // Two steps round the group: past the shirt for sports, over the locked one, back to the start.
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(radio(page, 'Đồng phục')).toBeChecked();
  await page.keyboard.press('ArrowDown');
  await expect(radio(page, 'Áo thể thao')).toBeChecked();
  await expect(scene(page)).toHaveAttribute('data-look', 'body.girl hair.spiky shirt.sport');
  await tabTo(button(page, 'Lưu thay đổi'));
  await settle(page);
  await page.keyboard.press('Enter');
  await expect(button(page, 'Chào Lan Anh')).toBeVisible();
  // The next Tab goes on from the yard and not from the top of the page.
  await expect(page.getByRole('region', { name: 'Câu chuyện' })).toBeFocused();
});

test('T13 the same clothes are worn in the yard and in a battle', async ({ page }, testInfo) => {
  const inBattle = async (journey: JourneySession) => {
    await startRun(journey);
    await play(journey, PLAYER, ({ phase }) => phase.kind === 'battle');
  };
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openYard(page, await savesAfter(inBattle));
  await expect(scene(page)).toHaveAttribute('data-look', DEFAULT_LOOK);
  const uniform = { yard: await shareOf(page, TEAL), battle: 0 };
  await button(page, 'Tiếp tục').click();
  await expect(page.locator('.battle-status')).toBeVisible();
  await settle(page);
  uniform.battle = await shareOf(page, TEAL);

  await button(page, 'Bản đồ').click();
  await button(page, 'Sân trường').click();
  await openStudent(page);
  await radio(page, 'Áo thể thao').check();
  await expect(scene(page)).toHaveAttribute('data-look', 'body.boy hair.spiky shirt.sport');
  await button(page, 'Lưu thay đổi').click();
  await expect(button(page, 'Sửa hồ sơ')).toBeVisible();
  expect(await shareOf(page, TEAL)).toBeGreaterThan(uniform.yard + 1);
  await settle(page);
  await button(page, 'Tiếp tục').click();
  await expect(page.locator('.battle-status')).toBeVisible();
  await settle(page);
  await page.screenshot({ path: testInfo.outputPath('battle.png') });
  expect(await shareOf(page, TEAL)).toBeGreaterThan(uniform.battle + 1);
});

test('T13 quick changes end in the last one, and no frame is without the student', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openYard(page);
  await openStudent(page);
  // The red scarf and the legs change, the shoes and the face do not. Checked in every frame.
  const shown = await page.evaluate(async () => {
    const canvas = document.querySelector('canvas');
    const host = document.querySelector<HTMLElement>('.scene-canvas');
    const inputs = [...document.querySelectorAll<HTMLInputElement>('input[type="radio"]:not(:disabled)')];
    if (!canvas || !host) {
      throw new Error('No scene');
    }
    const probe = new OffscreenCanvas(canvas.width, canvas.height).getContext('2d', { willReadFrequently: true });
    const skin = () => {
      probe?.drawImage(canvas, 0, 0);
      const data = probe?.getImageData(0, 0, canvas.width, canvas.height).data ?? [];
      let count = 0;
      for (let i = 0; i < data.length; i += 4) {
        // #ffe0c2, the face.
        count += data[i] === 0xff && data[i + 1] === 0xe0 && data[i + 2] === 0xc2 ? 1 : 0;
      }
      return count;
    };
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    const faces: number[] = [];
    for (let round = 0; round < 40; round += 1) {
      // Every input in turn, except those of the level at the end.
      inputs[round % (inputs.length - 2)]?.click();
      await frame();
      faces.push(skin());
    }
    const byValue = (value: string) => inputs.find((input) => input.value === value);
    for (const value of ['body.boy', 'hair.bob', 'shirt.uniform', 'hair.spiky', 'body.girl', 'hair.ponytail']) {
      byValue(value)?.click();
    }
    return { smallest: Math.min(...faces), largest: Math.max(...faces) };
  });
  expect(shown.largest).toBeGreaterThan(0);
  expect(shown.smallest).toBeGreaterThan(0);
  await expect(scene(page)).toHaveAttribute('data-look', 'body.girl hair.ponytail shirt.uniform');
  await settle(page);
  await expect(scene(page)).toHaveAttribute('data-look', 'body.girl hair.ponytail shirt.uniform');
});

test('T13 a game destroyed while it changes clothes leaves nothing behind', async ({ page }) => {
  await page.goto(DEV_URL);
  await expect(scene(page)).toHaveAttribute('data-scene', 'ready');
  const result = await page.evaluate(async () => {
    const path = '/src/phaser/create-game.ts';
    const { createGame } = (await import(path)) as {
      createGame: (
        host: HTMLElement,
        events: Record<string, unknown>,
      ) => { setLook: (look: unknown) => void; destroy: () => void };
    };
    const open = new Set<string>();
    const create = URL.createObjectURL.bind(URL);
    const revoke = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = (blob: Blob) => {
      const url = create(blob);
      open.add(url);
      return url;
    };
    URL.revokeObjectURL = (url: string) => {
      open.delete(url);
      revoke(url);
    };
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;';
    document.body.append(box);
    const seen: string[] = [];
    const look = (shirtId: string) => ({ bodyId: 'body.girl', hairId: 'hair.bob', shirtId });
    await new Promise<void>((resolve) => {
      const game = createGame(box, {
        onReady: () => {
          setTimeout(() => {
            game.setLook(look('shirt.sport'));
            game.setLook(look('shirt.hoodie'));
            game.destroy();
            seen.length = 0;
            resolve();
          }, 50);
        },
        onFailed: () => seen.push('failed'),
        onMinhTapped: () => undefined,
        onLookShown: () => seen.push('look'),
      });
    });
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return { seen, urls: open.size, canvases: box.querySelectorAll('canvas').length };
  });
  expect(result).toEqual({ seen: [], urls: 0, canvases: 0 });
});
