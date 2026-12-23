import { useEffect, useRef } from 'react';

export type CanvasStatus = 'loading' | 'ready' | 'failed';

interface GameCanvasProps {
  /** Must be referentially stable, otherwise the canvas is recreated. */
  readonly onStatusChange: (status: CanvasStatus) => void;
}

export function GameCanvas({ onStatusChange }: GameCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return;
    }
    let cancelled = false;
    let destroy: (() => void) | undefined;

    const start = async () => {
      try {
        // Phaser is large, so the DOM shell renders before it is fetched.
        const { createGame } = await import('./phaser/create-game.ts');
        if (cancelled) {
          return;
        }
        destroy = createGame(host, () => {
          if (!cancelled) {
            onStatusChange('ready');
          }
        });
      } catch {
        if (!cancelled) {
          onStatusChange('failed');
        }
      }
    };
    void start();

    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [onStatusChange]);

  return <div ref={hostRef} className="shell-canvas" aria-hidden="true" />;
}
