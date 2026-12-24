import * as Phaser from 'phaser';
import type { Beat, BattleView } from '../battle/beats.ts';

/** Side of every character picture. Feet rest on y=308, as noted in the SVG files. */
const ART_SIZE = 320;
const FEET_ORIGIN = 308 / 320;
const ARM_REST = -20;
const ARM_READY = -165;
const ARM_STRIKE = -60;
const TIRED_ANGLE = -14;
const FALLEN_ANGLE = 12;
const FALLEN_ALPHA = 0.45;
const ARMOR_Y = -84;
const INK = 0x1c2b4a;

interface EnemyArt {
  readonly front: string;
  /** Shown from the second phase on. */
  readonly back?: string;
  readonly scale: number;
}

const DEFAULT_ART: EnemyArt = { front: 'scrap-paper', scale: 0.8 };
const ENEMY_ART: Readonly<Record<string, EnemyArt>> = {
  'enemy.scrap_paper': DEFAULT_ART,
  'enemy.missing_homework': { front: 'missing-homework', scale: 0.95 },
  'enemy.ringing_bell': { front: 'ringing-bell', scale: 1.05 },
  'enemy.two_sided_exam': { front: 'exam-front', back: 'exam-back', scale: 1.2 },
};

/** What the scene has to show. The same `key` twice is shown once. */
export interface BattleStage {
  readonly key: string;
  readonly view: BattleView;
  readonly beat: Beat | null;
  /** 2 for double speed. May change while a beat plays. */
  readonly rate: number;
  /** The beat waits, and so do its movements. */
  readonly isHeld: boolean;
}

interface Actors {
  readonly page: Phaser.GameObjects.Image;
  readonly minhSpot: Phaser.GameObjects.Container;
  readonly minh: Phaser.GameObjects.Container;
  readonly arm: Phaser.GameObjects.Container;
  readonly body: Phaser.GameObjects.Image;
  readonly hand: Phaser.GameObjects.Image;
  readonly enemySpot: Phaser.GameObjects.Container;
  readonly enemy: Phaser.GameObjects.Container;
  readonly paper: Phaser.GameObjects.Image;
  readonly armor: Phaser.GameObjects.Image;
  readonly shield: Phaser.GameObjects.Ellipse;
  readonly burst: Phaser.GameObjects.Star;
}

/**
 * Draws the battle from the events core reported. It holds no totals and answers nothing back
 * except which beat it has shown, so an animation can never decide or repeat anything.
 */
export class BattleScene extends Phaser.Scene {
  readonly #onShown: (beat: Beat) => void;
  #reducedMotion: boolean;
  #stage: BattleStage | null = null;
  #shownKey: string | null = null;
  #actors: Actors | undefined;

  constructor(onShown: (beat: Beat) => void, reducedMotion: boolean) {
    super('battle');
    this.#onShown = onShown;
    this.#reducedMotion = reducedMotion;
  }

  create(): void {
    const page = this.add.image(0, 0, 'dream-page').setOrigin(0.5);

    const shadow = () => this.add.ellipse(0, 0, 190, 30, 0x2a1d45, 0.35);
    const body = this.add.image(0, 0, 'minh-body').setOrigin(0.5, FEET_ORIGIN);
    body.setDisplaySize(ART_SIZE, ART_SIZE);
    const hand = this.add.image(0, 0, 'minh-arm').setOrigin(0.5, 24 / 128);
    hand.setDisplaySize(128, 128);
    const pen = this.add.rectangle(0, 76, 13, 78, 0xffc531).setStrokeStyle(5, INK);
    const arm = this.add.container(36, -96, [pen, hand]);
    const minh = this.add.container(0, 0, [body, arm]);
    const minhSpot = this.add.container(0, 0, [shadow(), minh]);

    const paper = this.add.image(0, 0, DEFAULT_ART.front).setOrigin(0.5, FEET_ORIGIN);
    paper.setDisplaySize(ART_SIZE, ART_SIZE);
    const armor = this.add.image(0, ARMOR_Y, 'armor-plate').setDisplaySize(190, 95);
    const shield = this.add.ellipse(0, -140, 300, 310, 0x9fd4ff, 0.28).setStrokeStyle(8, 0x2f63b5);
    const enemy = this.add.container(0, 0, [paper, armor, shield]);
    const burst = this.add.star(-60, -150, 9, 34, 78, 0xffe27a).setStrokeStyle(6, INK);
    const enemySpot = this.add.container(0, 0, [shadow(), enemy, burst]);

    this.#actors = { page, minhSpot, minh, arm, body, hand, enemySpot, enemy, paper, armor, shield, burst };
    this.scale.on(Phaser.Scale.Events.RESIZE, this.#layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.#layout, this);
      this.#actors = undefined;
      this.#shownKey = null;
    });
    this.#draw();
  }

  /** May be called before the scene has started. It then begins with the latest stage. */
  show(stage: BattleStage): void {
    this.#stage = stage;
    this.#draw();
  }

  /** After the yard has replaced both textures. A battle that starts later finds the new ones. */
  redress(): void {
    this.#actors?.body.setTexture('minh-body');
    this.#actors?.hand.setTexture('minh-arm');
  }

  setReducedMotion(reduced: boolean): void {
    this.#reducedMotion = reduced;
    if (this.#actors && this.#stage) {
      this.#rest(this.#actors, this.#stage.view);
    }
  }

  #draw(): void {
    const actors = this.#actors;
    const stage = this.#stage;
    if (!actors || !stage) {
      return;
    }
    if (stage.key !== this.#shownKey) {
      this.#shownKey = stage.key;
      const { beat, view } = stage;
      const isMoving = beat !== null && !this.#reducedMotion;
      const isBlow = beat?.event.type === 'enemy_damaged' || beat?.event.type === 'student_damaged';
      // A blow changes the picture when it lands, not before.
      this.#rest(actors, isMoving && isBlow ? beat.before : view);
      this.#layout();
      if (isMoving) {
        this.#animate(actors, beat);
      }
      if (beat) {
        this.#onShown(beat);
      }
    }
    // Not `pauseAll`: after a short pause Phaser would catch up on the time that went by.
    this.tweens.timeScale = stage.isHeld ? 0 : stage.rate;
  }

  /** Everything where the view says it is, whatever was moving before. */
  #rest(actors: Actors, { battle, hp }: BattleView): void {
    const { minh, arm, enemy, paper, armor, shield, burst } = actors;
    this.tweens.killAll();
    minh.setPosition(0, 0).setAngle(hp === 0 ? TIRED_ANGLE : 0).setScale(1);
    arm.setAngle(ARM_REST);
    enemy.setPosition(0, 0).setAngle(0).setScale(1).setAlpha(1);
    const art = ENEMY_ART[battle.enemyId] ?? DEFAULT_ART;
    paper.setTexture(battle.enemyPhase === 2 && art.back ? art.back : art.front);
    // Off while hits go through it, so the picture agrees with the numbers.
    armor.setVisible(battle.enemyPhase === 2 && battle.armorBreakHits === 0).setAlpha(1);
    armor.setPosition(0, ARMOR_Y).setAngle(0).setDisplaySize(190, 95);
    shield.setVisible(battle.shield > 0).setScale(1).setAlpha(1);
    burst.setVisible(false);
    if (battle.enemyHp === 0) {
      enemy.setAlpha(FALLEN_ALPHA).setAngle(FALLEN_ANGLE);
    }
    if (!this.#reducedMotion && battle.enemyHp > 0) {
      const sway = { ease: 'Sine.easeInOut', yoyo: true, repeat: -1 };
      this.tweens.add({ ...sway, targets: paper, angle: { from: -1.5, to: 1.5 }, duration: 1100 });
    } else {
      paper.setAngle(0);
    }
  }

  #animate(actors: Actors, { event, after, durationMs }: Beat): void {
    const { minh, arm, enemy, paper, armor, shield, burst } = actors;
    const part = (share: number) => durationMs * share;
    // A tween and not a timer, so that it follows the speed and the pause as well.
    const at = (share: number, run: () => void) => {
      this.tweens.addCounter({ from: 0, to: 1, duration: part(share), onComplete: run });
    };
    const hop = (target: Phaser.GameObjects.Container) => {
      this.tweens.add({ targets: target, y: -34, duration: part(0.3), ease: 'Quad.easeOut', yoyo: true });
    };

    switch (event.type) {
      case 'battle_started':
        enemy.setPosition(260, 0);
        this.tweens.add({ targets: enemy, x: 0, duration: part(0.6), ease: 'Back.easeOut' });
        break;
      case 'student_healed':
      case 'student_revived':
        hop(minh);
        break;
      case 'enemy_shielded':
        shield.setScale(0.3).setAlpha(0);
        this.tweens.add({ targets: shield, scale: 1, alpha: 1, duration: part(0.5), ease: 'Back.easeOut' });
        break;
      case 'enemy_damaged':
        // The plate only comes back with the next beat, once the blow that went through is over.
        at(0.2, () => {
          shield.setVisible(after.battle.shield > 0);
          if (after.battle.enemyHp === 0) {
            enemy.setAlpha(FALLEN_ALPHA).setAngle(FALLEN_ANGLE);
          }
        });
        arm.setAngle(ARM_READY);
        this.tweens.add({ targets: minh, x: event.by === 'extra_hit' ? 90 : 60, duration: part(0.2), yoyo: true });
        this.tweens.add({ targets: arm, angle: ARM_STRIKE, duration: part(0.2), ease: 'Quad.easeIn' });
        this.tweens.add({ targets: arm, angle: ARM_REST, delay: part(0.5), duration: part(0.3) });
        this.tweens.add({
          targets: enemy,
          x: event.critical ? 46 : 26,
          delay: part(0.2),
          duration: part(0.12),
          yoyo: true,
          repeat: 1,
        });
        burst.setVisible(true).setScale(0).setAlpha(1);
        this.tweens.add({
          targets: burst,
          scale: event.critical ? 1.5 : 1,
          alpha: { from: 1, to: 0 },
          delay: part(0.2),
          duration: part(0.5),
        });
        break;
      case 'enemy_phase_changed': {
        const art = ENEMY_ART[after.battle.enemyId] ?? DEFAULT_ART;
        paper.setTexture(art.front);
        const plateScale = { x: armor.scaleX, y: armor.scaleY };
        armor.setAlpha(0).setScale(plateScale.x * 1.8, plateScale.y * 1.8);
        this.tweens.add({
          targets: enemy,
          scaleX: 0,
          y: -40,
          duration: part(0.3),
          ease: 'Quad.easeIn',
          onComplete: () => {
            paper.setTexture(art.back ?? art.front);
            this.tweens.add({ targets: enemy, scaleX: 1, y: 0, duration: part(0.3), ease: 'Back.easeOut' });
          },
        });
        this.tweens.add({
          targets: armor,
          alpha: 1,
          scaleX: plateScale.x,
          scaleY: plateScale.y,
          delay: part(0.62),
          duration: part(0.2),
          ease: 'Quad.easeIn',
        });
        break;
      }
      case 'student_damaged':
        at(0.22, () => {
          minh.setAngle(after.hp === 0 ? TIRED_ANGLE : 0);
        });
        this.tweens.add({
          targets: enemy,
          x: event.heavy ? -110 : -60,
          angle: event.heavy ? -12 : -6,
          duration: part(0.22),
          yoyo: true,
        });
        this.tweens.add({
          targets: minh,
          x: event.heavy ? -40 : -20,
          delay: part(0.22),
          duration: part(0.12),
          yoyo: true,
          repeat: 1,
        });
        break;
      case 'armor_break_gained':
        // Before the second page there is no plate to break yet.
        if (after.battle.enemyPhase === 2) {
          armor.setVisible(true);
          this.tweens.add({ targets: armor, y: '+=70', angle: 35, alpha: 0, duration: part(0.6), ease: 'Quad.easeIn' });
        }
        hop(minh);
        break;
      case 'battle_ended':
        if (event.outcome === 'won') {
          this.tweens.add({ targets: enemy, alpha: 0, angle: 70, duration: part(0.6), ease: 'Quad.easeIn' });
          hop(minh);
        } else {
          this.tweens.add({ targets: enemy, scale: 1.12, duration: part(0.5), ease: 'Quad.easeOut' });
        }
        break;
    }
  }

  /** Both fighters always fit, from a low phone scene to the tall one of a boss. */
  #layout(): void {
    if (!this.#actors) {
      return;
    }
    const { page, minhSpot, enemySpot } = this.#actors;
    const { width, height } = this.scale;
    page.setPosition(width / 2, height / 2).setScale(Math.max(width / page.width, height / page.height));
    const ground = height * 0.84;
    // Leaves room for the raised arms of the boss, the widest picture, on an upright phone.
    const unit = Math.min((width * 0.45) / ART_SIZE, (height * 0.68) / ART_SIZE);
    const scale = (ENEMY_ART[this.#stage?.view.battle.enemyId ?? ''] ?? DEFAULT_ART).scale;
    // Kept near each other on wide screens, or the blows would not reach.
    const reach = Math.min(width * 0.22, unit * ART_SIZE * 0.62);
    minhSpot.setPosition(width / 2 - reach, ground).setScale(unit * 0.85);
    enemySpot.setPosition(width / 2 + reach, ground).setScale(unit * scale);
  }
}
