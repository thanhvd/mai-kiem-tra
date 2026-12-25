import { expect } from '@playwright/test';
import type { CDPSession } from '@playwright/test';

export interface Reading {
  /** The last line of the story lies completely inside its frame. */
  readonly isLastLineSeen: boolean;
  readonly scrollTop: number;
  readonly scrollMax: number;
  readonly frame: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
}

/** A finger has to move this far before the browser takes it for a scroll. */
const TOUCH_SLOP = 15;
/** Longer than the 40 ms after which a finger counts as resting, so the story does not fly on. */
const REST_MS = 100;

/**
 * One round trip. Waits for two frames first: the browser scrolls by itself and tells the page
 * later, sometimes after the finger is gone, so an immediate answer can be an old one.
 */
export async function readStory(session: CDPSession): Promise<Reading> {
  const { result, exceptionDetails } = await session.send('Runtime.evaluate', {
    expression: `(async () => {
      for (let frames = 0; frames < 2; frames += 1) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      const region = document.querySelector('.panel .story');
      const range = document.createRange();
      range.selectNodeContents(region);
      const line = [...range.getClientRects()].at(-1);
      const frame = region.getBoundingClientRect();
      return {
        isLastLineSeen: line !== undefined && line.top >= frame.top && line.bottom <= frame.bottom + 1,
        scrollTop: Math.round(region.scrollTop),
        scrollMax: region.scrollHeight - region.clientHeight,
        frame: { x: frame.x, y: frame.y, width: frame.width, height: frame.height },
      };
    })()`,
    awaitPromise: true,
    returnByValue: true,
  });
  if (exceptionDetails) {
    throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  }
  return result.value as Reading;
}

/**
 * Swipes the story up once with one finger, by less than a page, so that no line is skipped.
 * The touches take the same way as `tap()` of Playwright. With `Input.synthesizeScrollGesture` a
 * finished round did not reach the last line on GitHub (Linux). On macOS it always did, also at one
 * frame per second, so slowness does not explain it. Why Linux differs is not known. The start has to
 * be answered before the finger moves, or a story with `touch-action: none` might scroll as well.
 */
export async function swipeUp(session: CDPSession, { frame }: Reading): Promise<Reading> {
  const distance = frame.height - 60;
  if (distance <= 0) {
    throw new Error(`Story is only ${String(frame.height)} px high`);
  }
  const x = Math.round(frame.x + frame.width / 2);
  const from = Math.round(frame.y + frame.height - 10);
  const touch = (type: 'touchStart' | 'touchMove', y: number) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x, y: Math.round(y) }] });

  await touch('touchStart', from);
  // The browser guesses where the finger goes next, by up to half of its last step, and keeps that
  // guess when no other step follows. So the last step is a small one, like a finger that stops.
  const way = distance + TOUCH_SLOP;
  const steps = [0.25, 0.5, 0.75, 1].map((part) => (way - 1) * part);
  await Promise.all([...steps, way].map((moved) => touch('touchMove', from - moved)));
  await after(REST_MS, null);
  // Sent together, because on a slow page each answer takes several frames.
  const [, reading] = await Promise.all([
    session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }),
    readStory(session),
  ]);
  return reading;
}

/**
 * Not `expect.poll`: when its time is up, it reports only that the line was not seen. Here a failure
 * says how far the story got, which tells a slow machine from a story that is stuck.
 */
export async function expectReadableByFinger(session: CDPSession, timeoutMs = 20_000): Promise<void> {
  const from = Date.now();
  let swipes = 0;
  let isOver = false;
  const swipeUntilSeen = async () => {
    let reading = await readStory(session);
    while (!reading.isLastLineSeen && !isOver) {
      reading = await swipeUp(session, reading);
      swipes += 1;
    }
    return reading.isLastLineSeen;
  };
  const isSeen = await Promise.race([swipeUntilSeen(), after(timeoutMs, false)]);
  isOver = true;
  if (isSeen) {
    return;
  }
  const elapsed = Date.now() - from;
  // The page may still be busy, so this answer is not waited for without end.
  const last = await Promise.race([readStory(session), after(3000, null)]);
  const place = last ? `${String(last.scrollTop)} of ${String(last.scrollMax)} px` : 'unknown, the page is busy';
  expect(
    isSeen,
    `Last line not reached by finger. Scrolled: ${place}. Finished swipes: ${String(swipes)}. Time: ${String(elapsed)} ms`,
  ).toBe(true);
}

function after<T>(ms: number, value: T): Promise<T> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(value);
    }, ms);
  });
}
