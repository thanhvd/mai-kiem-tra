import { DEFAULT_STUDENT } from '@mkt/core';
import type { StudentLook } from '@mkt/core';
import * as Phaser from 'phaser';
import type { Beat } from '../battle/beats.ts';
import { BattleScene } from './battle-scene.ts';
import type { BattleStage } from './battle-scene.ts';
import { SchoolyardScene } from './schoolyard-scene.ts';
import type { SchoolyardEvents } from './schoolyard-scene.ts';

/** Sharper than this costs fill rate without a visible gain on phones. */
const MAX_PIXEL_RATIO = 2;
/** The art is about 25 kB. A slower load still replaces the error once it is ready. */
const LOAD_TIMEOUT_MS = 10_000;

export interface GameHandle {
  /** Plays the greeting. Returns false when the scene cannot show it yet. */
  greet(): boolean;
  /** Shows the battle instead of the yard, or the yard again for null. Call once the game is ready. */
  showBattle(stage: BattleStage | null): void;
  /** Changes what Minh wears, in the yard and in a battle. May be called at any time. */
  setLook(look: StudentLook): void;
  destroy(): void;
}

export interface GameEvents extends Omit<SchoolyardEvents, 'onDressed'> {
  /** Each beat of a battle once, when it is on the canvas. */
  readonly onBeatShown?: (beat: Beat) => void;
  /** After the first frame drawn with this look. */
  readonly onLookShown?: (look: StudentLook) => void;
}

/** Starts the single game canvas inside `host`. CSS stretches it over the host. */
export function createGame(
  host: HTMLElement,
  events: GameEvents,
  firstLook: StudentLook = DEFAULT_STUDENT.look,
): GameHandle {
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
      onDressed: (look) => {
        battle.redress();
        game.events.once(Phaser.Core.Events.POST_RENDER, () => {
          events.onLookShown?.(look);
        });
      },
    },
    firstLook,
    motion.matches,
  );
  const battle = new BattleScene((beat) => events.onBeatShown?.(beat), motion.matches);
  let isInBattle = false;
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
    // Only the first one starts by itself.
    scene: [scene, battle],
  });

  game.events.on(Phaser.Core.Events.PRE_STEP, fit);
  const observer = new ResizeObserver(() => {
    resized = true;
  });
  observer.observe(host);
  const onMotionChange = () => {
    scene.setReducedMotion(motion.matches);
    battle.setReducedMotion(motion.matches);
  };
  motion.addEventListener('change', onMotionChange);

  return {
    greet: () => scene.greet(),
    showBattle(stage) {
      if (stage) {
        battle.show(stage);
      }
      if ((stage !== null) !== isInBattle) {
        isInBattle = stage !== null;
        if (isInBattle) {
          scene.enterBattle();
        } else {
          scene.leaveBattle();
        }
      }
    },
    setLook(look) {
      scene.setLook(look);
    },
    destroy() {
      clearTimeout(loadTimer);
      scene.dispose();
      observer.disconnect();
      motion.removeEventListener('change', onMotionChange);
      // Phaser tears down on its next frame, which a hidden tab may never run.
      const canvas: HTMLCanvasElement | null = game.canvas;
      game.destroy(true);
      canvas?.remove();
    },
  };
}
