import type { Page } from '@playwright/test';

/**
 * Scrolls to each control in turn and measures it there, all in one round trip. Asking for each
 * control on its own took several frames per question. A frame is slow on GitHub, which draws
 * without a graphics card, so a screen full of buttons used up the time of the whole test.
 */
export function scrollToEach(page: Page, selector: string) {
  return page.locator(selector).evaluateAll((controls) =>
    controls.map((control) => {
      control.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const box = control.getBoundingClientRect();
      const seen = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
      const cut = (by: DOMRect) => {
        seen.left = Math.max(seen.left, by.left);
        seen.top = Math.max(seen.top, by.top);
        seen.right = Math.min(seen.right, by.right);
        seen.bottom = Math.min(seen.bottom, by.bottom);
      };
      cut(box);
      for (let parent = control.parentElement; parent; parent = parent.parentElement) {
        if (getComputedStyle(parent).overflow !== 'visible') {
          cut(parent.getBoundingClientRect());
        }
      }
      const area = box.width * box.height;
      const seenArea = Math.max(0, seen.right - seen.left) * Math.max(0, seen.bottom - seen.top);
      return {
        name: control.getAttribute('aria-label') ?? (control.textContent || control.getAttribute('value') || control.tagName),
        height: box.height,
        shortSide: Math.min(box.width, box.height),
        /** The part that can be seen, from 0 to 1. */
        visible: area > 0 ? seenArea / area : 0,
      };
    }),
  );
}
