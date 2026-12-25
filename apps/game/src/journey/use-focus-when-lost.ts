import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

/** Unlike any `change`, also when that one is undefined. */
const NEVER = Symbol('never checked');

/**
 * A pressed choice disappears together with the focus on it. The keyboard and screen readers then
 * go on from `target` instead of the top of the page. Checked whenever `change` changes, and at the
 * start too unless `atStart` is false, which is right for the first screen of the game.
 */
export function useFocusWhenLost(
  target: RefObject<HTMLElement | null>,
  change: unknown,
  atStart = true,
): void {
  const checked = useRef<unknown>(atStart ? NEVER : change);
  useEffect(() => {
    if (checked.current === change) {
      return;
    }
    checked.current = change;
    if (document.activeElement === document.body) {
      target.current?.focus({ preventScroll: true });
    }
  }, [target, change]);
}
