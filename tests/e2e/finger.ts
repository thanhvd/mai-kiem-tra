import { expect } from '@playwright/test';
import type { CDPSession } from '@playwright/test';

export interface Reading {
  /** The last line of the story lies completely inside its frame. */
  readonly isLastLineSeen: boolean;
  readonly scrollTop: number;
  readonly scrollMax: number;
  readonly frame: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
}

/** One round trip. A locator needs several, and each of them waits for a slow frame. */
export async function readStory(session: CDPSession): Promise<Reading> {
  const { result, exceptionDetails } = await session.send('Runtime.evaluate', {
    expression: `(() => {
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
    returnByValue: true,
  });
  if (exceptionDetails) {
    throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  }
  return result.value as Reading;
}

/**
 * Swipes the story up with one finger, as often as its length needs, and reads where it got to.
 * The browser paces the finger by the frames of the page, about four for each swipe, so nothing else
 * should wait for frames in between. Do not send the touches by hand with `Input.dispatchTouchEvent`
 * to save time: without waiting for each start they also scrolled a story with `touch-action: none`,
 * and with waiting they were slower than this.
 */
export async function swipeToEnd(session: CDPSession): Promise<Reading> {
  const { frame, scrollTop, scrollMax } = await readStory(session);
  // Less than one page, so that no line is skipped while reading.
  const distance = frame.height - 60;
  if (distance <= 0) {
    throw new Error(`Story is only ${String(frame.height)} px high`);
  }
  const swipes = Math.max(1, Math.ceil((scrollMax - scrollTop) / distance));
  await session.send('Input.synthesizeScrollGesture', {
    x: frame.x + frame.width / 2,
    y: frame.y + frame.height - 10,
    yDistance: -distance,
    gestureSourceType: 'touch',
    repeatCount: swipes - 1,
    repeatDelayMs: 0,
  });
  return readStory(session);
}

/**
 * Not `expect.poll`: when its time is up during the first round, it reports nothing about it. Here a
 * failure says how far the story got, which tells a slow machine from a story that is stuck.
 */
export async function expectReadableByFinger(session: CDPSession, timeoutMs = 20_000): Promise<void> {
  const from = Date.now();
  let rounds = 0;
  let isOver = false;
  const swipeUntilSeen = async () => {
    // Text that arrives late makes the story longer, so a second round may be needed.
    while (!isOver) {
      const { isLastLineSeen } = await swipeToEnd(session);
      rounds += 1;
      if (isLastLineSeen) {
        return true;
      }
    }
    return false;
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
    `Last line not reached by finger. Scrolled: ${place}. Finished rounds: ${String(rounds)}. Time: ${String(elapsed)} ms`,
  ).toBe(true);
}

function after<T>(ms: number, value: T): Promise<T> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(value);
    }, ms);
  });
}
