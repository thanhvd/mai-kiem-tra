import type { GameContent } from '@mkt/content';
import type { CombatEffect, Effect } from '@mkt/core';
import { JOURNEY, QUESTION } from '../strings.ts';
import { hintText, nameOf } from './chapter.ts';

/** Every number comes from the content data that core plays with. */
function combatEffectText(effect: CombatEffect): string {
  const text = JOURNEY.combatEffects;
  switch (effect.type) {
    case 'extra_hit':
      return text.extraHit(effect.every, effect.powerPercent);
    case 'reduce_damage':
      return text.reduceDamage(effect.percent);
    case 'counter':
      return text.counter(effect.every, effect.damage);
    case 'add_crit':
      return text.addCrit(effect.percent);
    case 'add_attack':
      return text.addAttack(effect.amount);
    case 'increase_attack':
      return text.increaseAttack(effect.percent);
    case 'heal_at_battle_start':
      return text.healAtBattleStart(effect.amount);
    case 'heal_at_turn_start':
      return text.healAtTurnStart(effect.every, effect.amount);
  }
}

export function combatText({ catalog }: GameContent, group: 'skills' | 'companions', id: string): string {
  const effects = catalog[group].find((record) => record.id === id)?.combatEffects ?? [];
  const givesHint = group === 'skills' && catalog.skills.find((skill) => skill.id === id)?.givesHint === true;
  const texts = [...effects.map(combatEffectText), ...(givesHint ? [QUESTION.hintCard] : [])];
  return texts.length === 0 ? JOURNEY.combatEffects.none : texts.join(' ');
}

/** What an effect gave. Null for flags, which only the story notices. */
export function gainText(content: GameContent, effect: Effect): string | null {
  switch (effect.type) {
    case 'set_flag':
      return null;
    case 'add_xp':
      return JOURNEY.xpGain(effect.amount);
    case 'heal':
      return effect.amount === 0 ? JOURNEY.spiritFull : JOURNEY.spiritGain(effect.amount);
    case 'add_friendship':
      return JOURNEY.friendshipGain(effect.amount, nameOf(content, 'companions', effect.companionId));
    case 'reveal_hint':
      return JOURNEY.hintGain(hintText(content, effect.hintId));
  }
}

/** What a choice will give, shown before choosing. A hint is announced without giving it away. */
export function promiseText(
  content: GameContent,
  effects: readonly Effect[],
  { hp, maxHp }: { readonly hp: number; readonly maxHp: number },
): string {
  const missing = maxHp - hp;
  return effects
    .flatMap((effect) => {
      if (effect.type === 'reveal_hint') {
        return [JOURNEY.hintPromise];
      }
      if (effect.type === 'heal' && effect.amount > missing) {
        return [JOURNEY.spiritPromiseCapped(effect.amount, missing)];
      }
      return gainText(content, effect) ?? [];
    })
    .join(' · ');
}
