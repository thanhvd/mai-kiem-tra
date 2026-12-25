import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { DEV_URL } from '../../playwright.config.ts';

/** Each test keeps a defect found in the T02 review from coming back. */

const FAILED_TEXT = 'Chưa mở được khung cảnh. Hãy tải lại trang.';
const host = (page: Page) => page.locator('[data-scene]');

test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

async function openYard(page: Page) {
  await page.goto('/');
  await expect(host(page)).toHaveAttribute('data-scene', 'ready');
}

/** Page position of a point given in the 1024 x 512 units of schoolyard.svg. */
async function yardPoint(page: Page, x: number, y: number) {
  const box = await page.locator('canvas').boundingBox();
  if (!box) {
    throw new Error('Canvas has no box');
  }
  const scale = Math.max(box.width / 1024, box.height / 512);
  return {
    x: box.x + box.width / 2 + (x - 512) * scale,
    y: box.y + box.height - (512 - y) * scale,
  };
}

for (const [name, body] of [
  ['a captive portal page', '<html><body>captive portal</body></html>'],
  ['text that is not an image', 'not an image'],
] as const) {
  test(`T02-A art replaced by ${name} is reported`, async ({ page }) => {
    await page.route(/minh-body[^/]*\.svg/, (route) =>
      route.fulfill({ status: 200, contentType: 'image/svg+xml', body }),
    );
    await page.goto('/');
    await expect(page.getByRole('status')).toHaveText(FAILED_TEXT, { timeout: 20_000 });
    await expect(page.getByRole('button', { name: 'Chào Minh' })).toBeEnabled();
  });
}

test('T02-A only a complete press on Minh counts', async ({ page }) => {
  await openYard(page);
  const minh = await yardPoint(page, 512, 300);
  const story = await page.locator('.story').boundingBox();
  if (!story) {
    throw new Error('Story has no box');
  }

  await page.mouse.click(minh.x, minh.y, { button: 'right' });

  await page.mouse.move(story.x + 40, story.y + 60);
  await page.mouse.down();
  await page.mouse.move(minh.x, minh.y, { steps: 5 });
  await page.mouse.up();

  // Pressed on Minh, released on the story, then the opposite way round.
  await page.mouse.down();
  await page.mouse.move(story.x + 40, story.y + 60, { steps: 5 });
  await page.mouse.up();
  await page.mouse.down();
  await page.mouse.move(minh.x, minh.y, { steps: 5 });
  await page.mouse.up();

  const session = await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [minh] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });

  await page.waitForTimeout(300);
  await expect(host(page)).not.toHaveAttribute('data-reaction');

  await page.mouse.click(minh.x, minh.y);
  await expect(host(page)).toHaveAttribute('data-reaction', '1');
});

test.describe('T02-A on macOS', () => {
  // Phaser reads the system from here. Elsewhere Ctrl + click is a normal click.
  test.use({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/140 Safari/537.36' });

  test('T02-A Ctrl + click opens a menu and is not a press', async ({ page }) => {
    await openYard(page);
    const minh = await yardPoint(page, 512, 300);
    await page.keyboard.down('Control');
    await page.mouse.click(minh.x, minh.y);
    await page.keyboard.up('Control');
    await page.waitForTimeout(300);
    await expect(host(page)).not.toHaveAttribute('data-reaction');
    await page.mouse.click(minh.x, minh.y);
    await expect(host(page)).toHaveAttribute('data-reaction', '1');
  });
});

test('T02-A the yard has a layer of leaf shade',async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openYard(page);
  const brightness = async (x: number, y: number) => {
    const point = await yardPoint(page, x, y);
    const png = await page.screenshot({
      clip: { x: Math.round(point.x) - 6, y: Math.round(point.y) - 3, width: 12, height: 6 },
    });
    return page.evaluate(async (base64) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const context = new OffscreenCanvas(image.width, image.height).getContext('2d');
      context?.drawImage(image, 0, 0);
      const data = [...(context?.getImageData(0, 0, image.width, image.height).data ?? [])];
      const sum = data.reduce((total, value, i) => (i % 4 === 3 ? total : total + value), 0);
      return sum / (data.length * 0.75);
    }, png.toString('base64'));
  };
  // The middle of one leaf cluster, and a gap between clusters just beside it.
  expect(await brightness(316, 442)).toBeLessThan((await brightness(360, 412)) - 10);
});

test('T02-B resizing never shows a cleared canvas', async ({ page }) => {
  await openYard(page);
  // Resizing the buffer clears it. An observer runs right before painting, so
  // the buffer must still have its old size there and change in a later frame.
  const heights = await page.evaluate(async () => {
    const canvas = document.querySelector('canvas');
    const scene = document.querySelector<HTMLElement>('.scene');
    const sceneHost = document.querySelector<HTMLElement>('[data-scene]');
    if (!canvas || !scene || !sceneHost) {
      throw new Error('No scene');
    }
    const before = canvas.height;
    const atPaint = await new Promise<number>((resolve) => {
      // Same element as the game observes, but registered later, so it runs after it.
      new ResizeObserver(() => {
        if (sceneHost.clientHeight < 250) {
          resolve(canvas.height);
        }
      }).observe(sceneHost);
      // From a task of its own, so the resize and this check share one frame.
      setTimeout(() => {
        scene.style.flexBasis = '200px';
      }, 100);
    });
    return { before, atPaint };
  });
  expect(heights.atPaint).toBe(heights.before);
  await expect
    .poll(() => page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => canvas.height))
    .toBeLessThan(heights.before);
});

test('T02-A destroying a running game removes its canvas and stops its events', async ({
  page,
}) => {
  await page.goto(DEV_URL);
  await expect(host(page)).toHaveAttribute('data-scene', 'ready');
  // The dev server serves the module itself, so no test hook ships in the game.
  const result = await page.evaluate(async () => {
    const path = '/src/phaser/create-game.ts';
    const { createGame } = (await import(path)) as {
      createGame: (
        host: HTMLElement,
        events: Record<'onReady' | 'onFailed' | 'onMinhTapped', () => void>,
      ) => { greet: () => boolean; destroy: () => void };
    };
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;';
    document.body.append(box);
    const counts: number[] = [];
    let failures = 0;
    for (let i = 0; i < 3; i += 1) {
      await new Promise<void>((resolve) => {
        const game = createGame(box, {
          onReady: () => {
            // Leaves Phaser's own create step before tearing down.
            setTimeout(() => {
              game.greet();
              counts.push(box.querySelectorAll('canvas').length);
              game.destroy();
              counts.push(box.querySelectorAll('canvas').length);
              resolve();
            }, 50);
          },
          onFailed: () => {
            failures += 1;
          },
          onMinhTapped: () => undefined,
        });
      });
    }
    // Longer than the load timeout, which destroy must have cancelled.
    await new Promise((resolve) => setTimeout(resolve, 10_500));
    box.remove();
    return { counts, failures };
  });
  expect(result).toEqual({ counts: [1, 0, 1, 0, 1, 0], failures: 0 });
  await expect(page.locator('canvas')).toHaveCount(1);
});
