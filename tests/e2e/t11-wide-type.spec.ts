import { expect, test } from '@playwright/test';
import type { Page, TestInfo } from '@playwright/test';

/**
 * The game uses the font of the system, and some of them are much wider than the one of macOS.
 * Verdana (macOS, Windows) and DejaVu Sans (Linux) are about equally wide, so this checks much the
 * same on every machine. The large-type tests of the other files use whatever font the machine has.
 */
const WIDE = 'Verdana, "DejaVu Sans"';

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
/** Taps are dropped for 350 ms after a new step. */
const settle = (page: Page) => page.waitForTimeout(400);

async function openWithWideType(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size);
  await page.goto('/');
  await useWideType(page);
}

async function useWideType(page: Page) {
  await page.addStyleTag({ content: `:root { font-family: ${WIDE}, monospace; font-size: 200%; }` });
  // Without either font this test would prove nothing.
  const width = await page.evaluate((family) => {
    const context = document.createElement('canvas').getContext('2d');
    if (!context) {
      throw new Error('No 2D context');
    }
    const measure = (fonts: string) => {
      context.font = `100px ${fonts}`;
      return context.measureText('Vào ngày').width;
    };
    return { wide: measure(`${family}, monospace`), missing: measure('monospace') };
  }, WIDE);
  expect(width.wide).not.toBe(width.missing);
}

/** The bottom row is on the screen as a whole, every button can be scrolled into view, no word sticks out. */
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
  for (const control of await page.locator('main button').all()) {
    await control.scrollIntoViewIfNeeded();
    await expect(control).toBeInViewport({ ratio: 0.99 });
    const box = await control.boundingBox();
    expect(Math.min(box?.height ?? 0, box?.width ?? 0)).toBeGreaterThanOrEqual(44);
  }
}

test('T11 a failed save at the boss is readable on 320x568 with 200% text in a wide font', async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  // Seed 2 with Nam reaches the boss, as in t11-outcomes.spec.ts.
  await page.addInitScript(() => {
    const original = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = <T extends ArrayBufferView | null>(array: T): T => {
      if (array instanceof Uint32Array && array.length === 1) {
        array[0] = 2;
        return array;
      }
      return original(array as never) as T;
    };
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await button(page, 'Đi học').click();
  await button(page, /^Đi cùng Nam/).click();
  const boss = page.locator('.panel[data-layout="boss"]');
  for (let taps = 0; (await boss.count()) === 0; taps += 1) {
    expect(taps).toBeLessThan(150);
    await settle(page);
    // Without effects, only to get there sooner.
    const speed = button(page, /^Hiệu ứng ×/);
    if ((await speed.count()) > 0) {
      await speed.click();
      continue;
    }
    const before = await page.locator('.panel').innerText();
    const choices = page.locator('.choice');
    await ((await choices.count()) > 0 ? choices.first() : page.locator('.actions .primary-action')).click();
    await expect.poll(() => page.locator('.panel').innerText()).not.toBe(before);
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await useWideType(page);
  await settle(page);

  // Simulated: the database refuses every write as a full device would.
  await page.evaluate(() => {
    const put = Reflect.get(IDBObjectStore.prototype, 'put') as IDBObjectStore['put'];
    IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore['put']>) {
      const request = put.apply(this, args);
      this.transaction.abort();
      return request;
    };
  });
  await button(page, 'Đánh lượt 1').click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(boss).toHaveCount(1);
  await page.screenshot({ path: testInfo.outputPath('boss-failed-save.png') });
  await expect(page.getByRole('alert')).toBeInViewport({ ratio: 0.99 });
  await expect(button(page, 'Lưu lại')).toBeInViewport({ ratio: 0.99 });
  const { story, line, scene } = await page.evaluate(() => {
    const heightOf = (selector: string) => document.querySelector(selector)?.getBoundingClientRect().height ?? 0;
    return {
      story: heightOf('.panel .story'),
      line: parseFloat(getComputedStyle(document.documentElement).fontSize) * 1.5,
      scene: heightOf('.scene') / window.innerHeight,
    };
  });
  // At least one line of the story, next to its 24 px of padding.
  expect(story).toBeGreaterThanOrEqual(line + 24);
  // The message takes its room from the scene, also from the one of a boss.
  expect(scene).toBeLessThanOrEqual(0.21);
});

for (const size of [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
]) {
  test(`T11 ${size.width}x${size.height} with 200% text in a wide font keeps every button in reach`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(60_000);
    await openWithWideType(page, size);
    await checkFit(page, testInfo, 'yard');
    await button(page, 'Đi học').click();
    await checkFit(page, testInfo, 'companions');
    await button(page, /^Đi cùng Nam/).click();
    await checkFit(page, testInfo, 'day');
    await button(page, 'Đi tiếp').click();
    await expect(page.locator('.choice')).toHaveCount(2);
    await checkFit(page, testInfo, 'choice');
    await button(page, 'Bản đồ').click();
    await checkFit(page, testInfo, 'map');
    await button(page, 'Bỏ lượt này…').click();
    await expect(button(page, 'Không, giữ lượt này')).toBeVisible();
    await checkFit(page, testInfo, 'give-up');
  });
}
