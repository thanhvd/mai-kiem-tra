import type { GameContent } from '@mkt/content';
import { nameOf } from '../journey/chapter.ts';
import { BATTLE } from '../strings.ts';
import type { Beat } from './beats.ts';

/** One short line for the beat on the scene. Numbers are what really changed, as in the diary. */
export function captionOf(content: GameContent, { event, before, after }: Beat): string {
  switch (event.type) {
    case 'battle_started':
      return nameOf(content, 'enemies', event.enemyId);
    case 'student_healed':
    case 'student_revived':
      return BATTLE.captionHeal(after.hp - before.hp);
    case 'enemy_shielded':
      return BATTLE.captionShield(event.shield);
    case 'enemy_damaged':
      return BATTLE.captionHit(event, before.battle.enemyHp - after.battle.enemyHp);
    case 'enemy_phase_changed':
      return BATTLE.captionFlip(event.armor);
    case 'student_damaged':
      return BATTLE.captionStrike(event.heavy, before.hp - after.hp);
    case 'armor_break_gained':
      return BATTLE.armorBreak(event.hits);
    case 'battle_ended':
      return BATTLE.captionEnd[event.outcome];
  }
}
