import type { StudentLook } from '@mkt/core';
import * as Phaser from 'phaser';
import armorPlateUrl from '../assets/armor-plate.svg?no-inline';
import dreamPageUrl from '../assets/dream-page.svg?no-inline';
import examBackUrl from '../assets/exam-back.svg?no-inline';
import examFrontUrl from '../assets/exam-front.svg?no-inline';
import leafShadeUrl from '../assets/leaf-shade.svg?no-inline';
import minhArmUrl from '../assets/minh-arm.svg?no-inline';
import minhBodyUrl from '../assets/minh-body.svg?no-inline';
import missingHomeworkUrl from '../assets/missing-homework.svg?no-inline';
import phoenixBranchUrl from '../assets/phoenix-branch.svg?no-inline';
import ringingBellUrl from '../assets/ringing-bell.svg?no-inline';
import schoolyardUrl from '../assets/schoolyard.svg?no-inline';
import scrapPaperUrl from '../assets/scrap-paper.svg?no-inline';
import { dressSvg, lookKey, pictureOf } from '../student/look.ts';

/** Loaded as text, because the picture depends on the look. Sizes are powers of two for mipmaps. */
const MINH_FILES = [
  { key: 'minh-body', url: minhBodyUrl, size: 1024 },
  { key: 'minh-arm', url: minhArmUrl, size: 512 },
] as const;

const ENEMY_FILES = [
  ['scrap-paper', scrapPaperUrl],
  ['missing-homework', missingHomeworkUrl],
  ['ringing-bell', ringingBellUrl],
  ['exam-front', examFrontUrl],
  ['exam-back', examBackUrl],
] as const;

/** Units of schoolyard.svg. Everything standing in the yard is placed in them. */
const WORLD = { width: 1024, height: 512 };
const FEET = { x: 512, y: 464 };
const MINH_SCALE = 1.1;
const JUMP_HEIGHT = 46;
const SHADE_ALPHA = 0.24;
const ARM_REST = -12;
const ARM_UP = -132;
const ARM_WAVE = -104;

export interface SchoolyardEvents {
  readonly onReady: () => void;
  readonly onFailed: () => void;
  readonly onMinhTapped: () => void;
  /** The textures `minh-body` and `minh-arm` were replaced. Whoever else shows them has to fetch them again. */
  readonly onDressed: (look: StudentLook) => void;
}

interface Actors {
  readonly world: Phaser.GameObjects.Container;
  readonly shade: Phaser.GameObjects.Image;
  readonly shadow: Phaser.GameObjects.Ellipse;
  readonly minh: Phaser.GameObjects.Container;
  readonly body: Phaser.GameObjects.Image;
  readonly arm: Phaser.GameObjects.Image;
  readonly branch: Phaser.GameObjects.Image;
}

export class SchoolyardScene extends Phaser.Scene {
  readonly #events: SchoolyardEvents;
  #reducedMotion: boolean;
  #actors: Actors | undefined;
  #armTimer: Phaser.Time.TimerEvent | undefined;
  /** The one asked for last. It may still be on its way to the screen. */
  #look: StudentLook;
  /** It could not be drawn. Asking for the same one again is then worth a try. */
  #hasFailed = false;
  #isLoaded = false;
  #isDisposed = false;
  /** Grows with every change of look, so that a picture finished late is recognised. */
  #dressing = 0;

  constructor(events: SchoolyardEvents, look: StudentLook, reducedMotion: boolean) {
    super('schoolyard');
    this.#events = events;
    this.#look = look;
    this.#reducedMotion = reducedMotion;
  }

  preload(): void {
    this.load.once(Phaser.Loader.Events.FILE_LOAD_ERROR, this.#events.onFailed);
    // Power-of-two sizes, so that WebGL can mipmap them on small screens.
    this.load.svg('schoolyard', schoolyardUrl, { width: 2048, height: 1024 });
    this.load.svg('leaf-shade', leafShadeUrl, { width: 1024, height: 256 });
    for (const { key, url } of MINH_FILES) {
      this.load.text(key, url);
    }
    this.load.svg('phoenix-branch', phoenixBranchUrl, { width: 1024, height: 1024 });
    // Here and not in the battle scene, so a battle never opens on missing art.
    this.load.svg('dream-page', dreamPageUrl, { width: 2048, height: 1024 });
    this.load.svg('armor-plate', armorPlateUrl, { width: 512, height: 256 });
    for (const [key, url] of ENEMY_FILES) {
      this.load.svg(key, url, { width: 512, height: 512 });
    }
  }

  create(): void {
    const keys = [
      ...['schoolyard', 'leaf-shade', 'phoenix-branch', 'dream-page', 'armor-plate'],
      ...ENEMY_FILES.map(([key]) => key),
    ];
    if (
      !keys.every((key) => this.textures.exists(key)) ||
      !MINH_FILES.every(({ key }) => this.cache.text.exists(key))
    ) {
      // Art that arrives but cannot be decoded raises no FILE_LOAD_ERROR.
      this.#events.onFailed();
      return;
    }
    this.#isLoaded = true;
    void this.#dress();
  }

  /** The old look stays until the new one is finished. */
  setLook(look: StudentLook): void {
    if (lookKey(look) === lookKey(this.#look) && !this.#hasFailed) {
      return;
    }
    this.#look = look;
    if (this.#isLoaded) {
      void this.#dress();
    }
  }

  /** Call before the game is destroyed. A picture that is still being drawn is then thrown away. */
  dispose(): void {
    this.#dressing += 1;
    this.#isDisposed = true;
  }

  async #dress(): Promise<void> {
    if (this.#isDisposed) {
      return;
    }
    this.#hasFailed = false;
    this.#dressing += 1;
    const dressing = this.#dressing;
    const look = this.#look;
    let pictures: { readonly key: string; readonly picture: HTMLImageElement }[];
    try {
      pictures = await Promise.all(
        MINH_FILES.map(async ({ key, size }) => {
          const svg = dressSvg(String(this.cache.text.get(key)), look, size);
          if (svg === null) {
            throw new Error(`${key} is not a picture`);
          }
          return { key, picture: await pictureOf(svg) };
        }),
      );
    } catch {
      // Later on, the look that was drawn before is still there and better than no scene.
      if (dressing === this.#dressing) {
        this.#hasFailed = true;
        if (!this.#actors) {
          this.#events.onFailed();
        }
      }
      return;
    }
    if (dressing !== this.#dressing) {
      return;
    }
    // From here to the end without a pause, so no frame is drawn while a texture is missing.
    for (const { key, picture } of pictures) {
      if (this.textures.exists(key)) {
        this.textures.remove(key);
      }
      this.textures.addImage(key, picture);
    }
    if (this.#actors) {
      this.#actors.body.setTexture('minh-body');
      this.#actors.arm.setTexture('minh-arm');
    } else {
      this.#build();
    }
    this.#events.onDressed(look);
  }

  #build(): void {
    const yard = this.add.image(0, 0, 'schoolyard').setOrigin(0);
    yard.setDisplaySize(WORLD.width, WORLD.height);
    // Wider than the world, so drifting never uncovers an edge.
    const shade = this.add.image(FEET.x, WORLD.height, 'leaf-shade').setOrigin(0.5, 1);
    shade.setDisplaySize(1100, 200).setAlpha(SHADE_ALPHA);
    const shadow = this.add.ellipse(FEET.x, FEET.y - 2, 196, 34, 0x2a1d45, 0.5);

    // Pivots match the coordinates noted in the SVG files.
    const body = this.add.image(0, 0, 'minh-body').setOrigin(0.5, 308 / 320);
    body.setDisplaySize(320, 320);
    const arm = this.add.image(36, -96, 'minh-arm').setOrigin(0.5, 24 / 128);
    arm.setDisplaySize(128, 128).setAngle(ARM_REST);
    const minh = this.add.container(FEET.x, FEET.y, [body, arm]).setScale(MINH_SCALE);

    // A still target is easier to tap than the jumping sprite.
    const target = this.add.zone(FEET.x, FEET.y - 160, 210, 330);
    target.setInteractive({ useHandCursor: true });
    // Only a press that starts and ends on Minh counts, not a drag, a right
    // click or a touch that the system cancelled.
    let pressed = false;
    const release = () => {
      pressed = false;
    };
    target.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      // False for Ctrl + click on macOS as well, unlike `button === 0`.
      pressed = pointer.primaryDown;
    });
    // `pointerup` is a user activation for touch as well, which audio needs.
    target.on(Phaser.Input.Events.POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      if (pressed && !pointer.wasCanceled) {
        this.#events.onMinhTapped();
      }
    });
    // These fire after the handler above, wherever the press ended.
    this.input.on(Phaser.Input.Events.POINTER_UP, release);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, release);

    const world = this.add.container(0, 0, [yard, shade, shadow, minh, target]);
    const branch = this.add.image(0, 0, 'phoenix-branch').setOrigin(0);
    this.#actors = { world, shade, shadow, minh, body, arm, branch };

    this.scale.on(Phaser.Scale.Events.RESIZE, this.#layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.#layout, this);
    });
    this.#layout();
    this.#startAmbient();
    this.#events.onReady();
  }

  /** The yard waits unseen and untouched. Goes through the scene's own queue, as Phaser asks. */
  enterBattle(): void {
    this.scene.launch('battle');
    this.scene.sleep();
  }

  leaveBattle(): void {
    this.scene.stop('battle');
    this.scene.wake();
  }

  setReducedMotion(reduced: boolean): void {
    this.#reducedMotion = reduced;
    this.#resetPose();
    this.#startAmbient();
  }

  /** Purely visual. Returns false while there is nothing on stage to react. */
  greet(): boolean {
    if (!this.#actors) {
      return false;
    }
    this.#resetPose();
    const { minh, shadow, arm } = this.#actors;
    if (this.#reducedMotion) {
      arm.setAngle(ARM_UP);
      this.#armTimer = this.time.delayedCall(1200, () => arm.setAngle(ARM_REST));
      return true;
    }
    const jump = { duration: 190, ease: 'Quad.easeOut', yoyo: true };
    this.tweens.add({ ...jump, targets: minh, y: FEET.y - JUMP_HEIGHT });
    this.tweens.add({ ...jump, targets: shadow, scale: 0.7, alpha: 0.6 });
    this.tweens.add({ targets: arm, angle: ARM_UP, duration: 160, ease: 'Quad.easeOut' });
    this.tweens.add({
      targets: arm,
      angle: { from: ARM_UP, to: ARM_WAVE },
      delay: 160,
      duration: 140,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: 2,
    });
    this.tweens.add({ targets: arm, angle: ARM_REST, delay: 1010, duration: 200 });
    return true;
  }

  #resetPose(): void {
    if (!this.#actors) {
      return;
    }
    const { minh, shadow, arm } = this.#actors;
    this.#armTimer?.remove();
    this.tweens.killTweensOf([minh, shadow, arm]);
    minh.setY(FEET.y);
    shadow.setScale(1).setAlpha(1);
    arm.setAngle(ARM_REST);
  }

  #startAmbient(): void {
    if (!this.#actors) {
      return;
    }
    const { shade, body, branch } = this.#actors;
    this.tweens.killTweensOf([shade, body, branch]);
    shade.setX(FEET.x);
    body.setDisplaySize(320, 320);
    branch.setAngle(0);
    if (this.#reducedMotion) {
      return;
    }
    const sway = { ease: 'Sine.easeInOut', yoyo: true, repeat: -1 };
    this.tweens.add({ ...sway, targets: shade, x: FEET.x + 22, duration: 2600 });
    this.tweens.add({ ...sway, targets: branch, angle: 1.6, duration: 3100 });
    this.tweens.add({ ...sway, targets: body, scaleY: body.scaleY * 1.015, duration: 900 });
  }

  /** Covers the canvas and keeps the ground at the bottom edge. */
  #layout(): void {
    if (!this.#actors) {
      return;
    }
    const { width, height } = this.scale;
    const scale = Math.max(width / WORLD.width, height / WORLD.height);
    this.#actors.world
      .setScale(scale)
      .setPosition(width / 2 - FEET.x * scale, height - WORLD.height * scale);
    // Starts off-canvas, so swaying does not show where the branch is cut.
    const branchSize = Math.min(height * 0.74, width * 0.62);
    this.#actors.branch
      .setPosition(-branchSize * 0.04, -branchSize * 0.06)
      .setDisplaySize(branchSize, branchSize);
  }
}
