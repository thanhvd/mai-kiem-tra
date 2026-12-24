import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectReadableByFinger, readStory, swipeToEnd } from './finger.ts';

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

for (const size of [
  { width: 320, height: 568 },
  { width: 568, height: 320 },
]) {
  test(`T11 ${size.width}x${size.height} one round of swipes reaches the last line`, async ({ page }) => {
    const session = await openWithLargeType(page, size);
    expect(await readStory(session)).toMatchObject({ isLastLineSeen: false, scrollTop: 0 });
    expect(await swipeToEnd(session)).toMatchObject({ isLastLineSeen: true });
  });
}

test('T11 a story that ignores the finger is noticed, and the failure says where it stopped', async ({ page }) => {
  const session = await openWithLargeType(page, { width: 320, height: 568 });
  await page.addStyleTag({ content: '.story { touch-action: none; }' });
  await page.waitForTimeout(500);
  // At least one round, or it would only show that nobody swiped yet.
  await expect(expectReadableByFinger(session, 10_000)).rejects.toThrow(
    /Scrolled: 0 of [1-9]\d* px\. Finished rounds: [1-9]/,
  );
});
