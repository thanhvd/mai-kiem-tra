import { useEffect, useRef } from 'react';
import type { BattleStage } from './phaser/battle-scene.ts';
import type { GameHandle } from './phaser/create-game.ts';

export type SceneStatus = 'loading' | 'ready' | 'failed';

interface GameCanvasProps {
  readonly status: SceneStatus;
  /** Number of greetings so far. Each increase plays the reaction once. */
  readonly greetings: number;
  /** Null while there is no battle on screen. */
  readonly battle: BattleStage | null;
  /** Must be referentially stable, otherwise the canvas is recreated. */
  readonly onStatusChange: (status: SceneStatus) => void;
  /** Must be referentially stable, otherwise the canvas is recreated. */
  readonly onMinhTapped: () => void;
}

/**
 * Hosts the Phaser canvas. It is decorative for assistive technology, since the
 * same action exists as a DOM button. `data-reaction` is the last greeting that
 * the scene really showed, and `data-beat` the last step of a battle.
 */
export function GameCanvas({ status, greetings, battle, onStatusChange, onMinhTapped }: GameCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<GameHandle | null>(null);
  const shownRef = useRef(0);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return;
    }
    let cancelled = false;
    const report = (next: SceneStatus) => {
      if (!cancelled) {
        onStatusChange(next);
      }
    };

    const start = async () => {
      try {
        // Phaser is large, so the DOM panel renders before it is fetched.
        const { createGame } = await import('./phaser/create-game.ts');
        if (cancelled) {
          return;
        }
        gameRef.current = createGame(host, {
          onReady: () => {
            report('ready');
          },
          onFailed: () => {
            report('failed');
          },
          onMinhTapped,
          onBeatShown: ({ key, event }) => {
            host.dataset['beat'] = `${key} ${event.type}`;
          },
        });
      } catch {
        report('failed');
      }
    };
    void start();

    return () => {
      cancelled = true;
      gameRef.current?.destroy();
      gameRef.current = null;
    };
  }, [onStatusChange, onMinhTapped]);

  // Also runs when the scene becomes ready, so an early press is still answered.
  useEffect(() => {
    if (greetings > shownRef.current && gameRef.current?.greet() && hostRef.current) {
      shownRef.current = greetings;
      hostRef.current.dataset['reaction'] = String(greetings);
    }
  }, [greetings, status]);

  useEffect(() => {
    if (status === 'ready') {
      gameRef.current?.showBattle(battle);
    }
  }, [battle, status]);

  return <div ref={hostRef} className="scene-canvas" aria-hidden="true" data-scene={status} />;
}
