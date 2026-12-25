import { createSoundPlayer, watchAppVisibility } from '@mkt/platform';
import type { SoundCue, SoundError, SoundPlayer } from '@mkt/platform';
import { useCallback, useEffect, useRef, useState } from 'react';

export interface Sound {
  readonly muted: boolean;
  readonly error: SoundError['code'] | null;
  /** Call directly from a user gesture. Never rejects and never blocks play. */
  readonly play: (cue: SoundCue) => void;
  /** Also directly from a user gesture. Its problems are reported here only, not in `error`. */
  readonly playClip: SoundPlayer['playClip'];
  readonly stop: () => void;
  readonly toggleMuted: () => void;
}

export function useSound(): Sound {
  const playerRef = useRef<SoundPlayer | null>(null);
  /** Outlives the player, so a recreated one keeps the player's choice. */
  const mutedRef = useRef(false);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<SoundError['code'] | null>(null);

  // Created on demand, so a StrictMode remount starts with a fresh player.
  const getPlayer = useCallback(() => {
    if (!playerRef.current) {
      playerRef.current = createSoundPlayer();
      playerRef.current.setMuted(mutedRef.current);
    }
    return playerRef.current;
  }, []);

  useEffect(() => {
    // Phones interrupt audio in the background. A closed device is opened
    // afresh by the next press, which is safer than waking an interrupted one.
    const unwatch = watchAppVisibility((visible) => {
      if (!visible) {
        playerRef.current?.dispose();
      }
    });
    return () => {
      unwatch();
      playerRef.current?.dispose();
      playerRef.current = null;
    };
  }, []);

  const play = useCallback(
    (cue: SoundCue) => {
      void getPlayer()
        .play(cue)
        .then((result) => {
          setError(result.ok ? null : result.error.code);
        });
    },
    [getPlayer],
  );

  const playClip = useCallback((url: string) => getPlayer().playClip(url), [getPlayer]);
  const stop = useCallback(() => {
    playerRef.current?.stop();
  }, []);

  const toggleMuted = () => {
    const next = !muted;
    mutedRef.current = next;
    getPlayer().setMuted(next);
    setMuted(next);
    setError(null);
  };

  return { muted, error, play, playClip, stop, toggleMuted };
}
