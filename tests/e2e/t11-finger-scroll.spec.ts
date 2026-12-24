import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectReadableByFinger, readStory, swipeUp } from './finger.ts';

/** Checks the helper behind the finger tests of t02-independent.spec.ts. */
test.use({ hasTouch: true });

async function openWithLargeType(page: Page, size: { width: number; height: number }) {
  // Generous, because these tests are not about speed.
  test.setTimeout(90_000);
  await page.setViewportSize(size);
  await page.goto('/');
  await expect(page.locator('[data-scene="ready"]')).toBeAttached({ timeout: 15_000 });
  // Both arrive late and make the story longer.
  await expect(page.locator('.offline-line')).toBeAttached({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Mở sổ tay' })).toBeAttached({ timeout: 15_000 });
  await page.addStyleTag({ content: 'html { font-size: 200%; }' });
  return page.context().newCDPSession(page);
}

/** Makes every frame of the page take this long, like a much slower machine. */
async function slowDown(page: Page, busyMs: number) {
  if (busyMs === 0) {
    return;
  }
  await page.evaluate((ms) => {
    const spin = () => {
      const until = performance.now() + ms;
      while (performance.now() < until) {
        // Nothing else runs meanwhile.
      }
      requestAnimationFrame(spin);
    };
    requestAnimationFrame(spin);
  }, busyMs);
}

const tallestLine = (page: Page) =>
  page.evaluate(() =>
    Math.max(
      ...[...document.querySelectorAll('.story h1, .story p')].map((text) => parseFloat(getComputedStyle(text).lineHeight)),
    ),
  );

for (const busyMs of [0, 300]) {
  for (const size of [
    { width: 320, height: 568 },
    { width: 568, height: 320 },
  ]) {
    test(`T11 ${size.width}x${size.height} swipes reach the last line without skipping any, frames of ${busyMs} ms`, async ({
      page,
    }) => {
      const session = await openWithLargeType(page, size);
      const line = await tallestLine(page);
      expect(line).toBeGreaterThan(0);
      await slowDown(page, busyMs);
      let reading = await readStory(session);
      expect(reading).toMatchObject({ isLastLineSeen: false, scrollTop: 0 });
      const path = [0];
      while (!reading.isLastLineSeen) {
        const next = await swipeUp(session, reading);
        path.push(next.scrollTop);
        const story = `Story of ${String(next.scrollMax)} px in a frame of ${String(reading.frame.height)} px, at ${path.join(', ')}`;
        expect(next.scrollTop, story).toBeGreaterThan(reading.scrollTop);
        // A line cut off at the bottom is whole after the swipe.
        expect(next.scrollTop - reading.scrollTop, story).toBeLessThanOrEqual(reading.frame.height - line);
        reading = next;
      }
    });
  }

  test(`T11 a story that ignores the finger is noticed, and the failure says where it stopped, frames of ${busyMs} ms`, async ({
    page,
  }) => {
    const session = await openWithLargeType(page, { width: 320, height: 568 });
    await page.addStyleTag({ content: '.story { touch-action: none; }' });
    await page.waitForTimeout(500);
    await slowDown(page, busyMs);
    // At least one swipe, or it would only show that nobody swiped yet.
    await expect(expectReadableByFinger(session, 10_000)).rejects.toThrow(
      /Scrolled: 0 of [1-9]\d* px\. Finished swipes: [1-9]/,
    );
  });
}
