import { useCallback, useLayoutEffect, useRef } from 'react';

/** Covers the second half of a double tap. Short enough not to be felt when tapping on purpose. */
const SETTLE_MS = 350;

/**
 * The next step takes the place of the button just pressed. A tap that lands before the new step
 * could be seen was meant for the old one, so it is dropped. `step` changes with every new step.
 */
export function useSettledTap(step: unknown): (run: () => void) => void {
  const shownAt = useRef(0);
  useLayoutEffect(() => {
    shownAt.current = performance.now();
  }, [step]);
  return useCallback((run) => {
    if (performance.now() - shownAt.current >= SETTLE_MS) {
      run();
    }
  }, []);
}
