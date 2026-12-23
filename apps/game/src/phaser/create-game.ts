import * as Phaser from 'phaser';
import { SchoolyardScene } from './schoolyard-scene.ts';
import type { SchoolyardEvents } from './schoolyard-scene.ts';

/** Sharper than this costs fill rate without a visible gain on phones. */
const MAX_PIXEL_RATIO = 2;
/** The art is about 14 kB. A slower load still replaces the error once it is ready. */
const LOAD_TIMEOUT_MS = 10_000;

export interface GameHandle {
  /** Plays the greeting. Returns false when the scene cannot show it yet. */
  greet(): boolean;
  destroy(): void;
}

/** Starts the single game canvas inside `host`. CSS stretches it over the host. */
export function createGame(host: HTMLElement, events: SchoolyardEvents): GameHandle {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const measure = () => {
    const ratio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
    return {
      width: Math.max(1, Math.round(host.clientWidth * ratio)),
      height: Math.max(1, Math.round(host.clientHeight * ratio)),
    };
  };
  let resized = true;
  // Resizing clears the canvas, so it waits for the frame that also redraws it.
  // Until then CSS stretches the previous picture instead of showing black.
  const fit = () => {
    if (!resized) {
      return;
    }
    resized = false;
    const { width, height } = measure();
    if (game.scale.width !== width || game.scale.height !== height) {
      game.scale.resize(width, height);
    }
  };

  // Some broken files make Phaser's loader stop without reporting an error.
  const loadTimer = setTimeout(events.onFailed, LOAD_TIMEOUT_MS);
  const scene = new SchoolyardScene(
    {
      ...events,
      onReady: () => {
        clearTimeout(loadTimer);
        events.onReady();
      },
    },
    motion.matches,
  );
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: host,
    backgroundColor: '#fbe7b2',
    banner: false,
    // Sound belongs to @mkt/platform, which waits for a user gesture.
    audio: { noAudio: true },
    // Leaves Ctrl + wheel zoom to the browser.
    input: { keyboard: false, mouse: { preventDefaultWheel: false } },
    render: { mipmapFilter: 'LINEAR_MIPMAP_LINEAR' },
    scale: { mode: Phaser.Scale.NONE, ...measure() },
    scene,
  });

  game.events.on(Phaser.Core.Events.PRE_STEP, fit);
  const observer = new ResizeObserver(() => {
    resized = true;
  });
  observer.observe(host);
  const onMotionChange = () => {
    scene.setReducedMotion(motion.matches);
  };
  motion.addEventListener('change', onMotionChange);

  return {
    greet: () => scene.greet(),
    destroy() {
      clearTimeout(loadTimer);
      observer.disconnect();
      motion.removeEventListener('change', onMotionChange);
      // Phaser tears down on its next frame, which a hidden tab may never run.
      const canvas: HTMLCanvasElement | null = game.canvas;
      game.destroy(true);
      canvas?.remove();
    },
  };
}
