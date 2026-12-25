import type { GameContent } from '@mkt/content';
import type { RunState } from '@mkt/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { battleViewOf, beatsBetween, NO_BEATS } from './beats.ts';
import type { Beat, BattleView } from './beats.ts';

/** Effects at normal speed, at double speed, or none at all. */
export type BattleSpeed = 1 | 2 | 'off';

export const NEXT_SPEED: Record<BattleSpeed, BattleSpeed> = { 1: 2, 2: 'off', off: 1 };

export interface BattlePlayback {
  /** What is being shown now. Null when everything has been shown. */
  readonly beat: Beat | null;
  /** Null outside battles. While a beat plays, the battle right after that beat. */
  readonly view: BattleView | null;
  /** Goes straight to the saved state. */
  readonly skip: () => void;
}

interface Shown {
  readonly run: RunState | null;
  readonly beats: readonly Beat[];
  readonly index: number;
}

/**
 * Shows the saved result of a command step by step. It only reads: no command is ever sent from
 * here, so speed, skipping and pausing cannot change the run. `run` is null while another screen is
 * open, which also drops whatever was still playing.
 */
export function useBattlePlayback(
  content: GameContent,
  run: RunState | null,
  speed: BattleSpeed,
  isHeld: boolean,
  /** False when the new state came from another tab. It is then shown as it is. */
  isOwnStep: boolean,
): BattlePlayback {
  const [stored, setShown] = useState<Shown>({ run, beats: NO_BEATS, index: 0 });
  let shown = stored;
  if (stored.run !== run) {
    // During rendering, so that the result never flashes up before its own animation.
    shown = { run, beats: isOwnStep ? beatsBetween(content, stored.run, run) : NO_BEATS, index: 0 };
    setShown(shown);
  }
  const { beats, index } = shown;
  if (speed === 'off' && index < beats.length) {
    // Dropped for good: turning the effects back on must not play an old turn.
    setShown({ run, beats: NO_BEATS, index: 0 });
  }
  const beat = speed === 'off' ? null : (beats[index] ?? null);
  /** What is left of the beat at normal speed, so a pause or a new speed goes on from there. */
  const remaining = useRef<{ beat: Beat | null; ms: number }>({ beat: null, ms: 0 });

  useEffect(() => {
    if (!beat || speed === 'off') {
      return;
    }
    if (remaining.current.beat !== beat) {
      remaining.current = { beat, ms: beat.durationMs };
    }
    if (isHeld) {
      return;
    }
    const left = remaining.current;
    const startedAt = performance.now();
    const timer = setTimeout(() => {
      setShown((now) => (now.beats[now.index] === beat ? { ...now, index: now.index + 1 } : now));
    }, left.ms / speed);
    return () => {
      clearTimeout(timer);
      left.ms = Math.max(0, left.ms - (performance.now() - startedAt) * speed);
    };
  }, [beat, speed, isHeld]);

  const skip = useCallback(() => {
    setShown((now) => ({ ...now, beats: NO_BEATS, index: 0 }));
  }, []);

  const waiting = useMemo(() => run && battleViewOf(run), [run]);
  return { beat, view: beat ? beat.after : waiting, skip };
}
