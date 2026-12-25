import type { GameContent } from '@mkt/content';
import type { RunAction, RunState } from '@mkt/core';
import { watchAppVisibility } from '@mkt/platform';
import { useEffect, useState } from 'react';
import { autoStep } from './auto-walk.ts';

/** False while the game is in the background or another window has the focus. */
export function useAppFocus(): boolean {
  const [visible, setVisible] = useState(true);
  const [focused, setFocused] = useState(true);

  useEffect(() => {
    const onFocus = () => {
      setFocused(true);
    };
    const onBlur = () => {
      setFocused(false);
    };
    const unwatch = watchAppVisibility(setVisible);
    window.addEventListener('focus', onFocus);
    window.addEventListener('blur', onBlur);
    return () => {
      unwatch();
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  return visible && focused;
}

/**
 * Takes the next automatic step after its delay. Every saved step starts a new wait, and so does
 * coming back from a pause, so nothing runs past the player while they were away.
 */
export function useAutoWalk(
  content: GameContent,
  run: RunState,
  enabled: boolean,
  act: (action: RunAction, revision: number) => Promise<void>,
): void {
  useEffect(() => {
    const step = enabled ? autoStep(content, run) : null;
    if (!step) {
      return;
    }
    const timer = setTimeout(() => void act(step.action, run.revision), step.delayMs);
    return () => {
      clearTimeout(timer);
    };
  }, [content, run, enabled, act]);
}
