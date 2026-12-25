import type { Effect, StoryNode } from './definition.ts';
import { isConditionMet, RECENT_CARD_LIMIT } from './eligibility.ts';

/*
 * How a run's flags and card history move forward. The content validator walks chapters with
 * these same functions, so a chapter it accepts cannot behave differently in the game.
 */

/** Judged on the flags held on arrival, before the node's own effects apply. */
export function storyTextKey(node: StoryNode, flags: ReadonlySet<string>): string {
  return node.variants.find(({ when }) => isConditionMet(when, flags))?.textKey ?? node.textKey;
}

export function flagsAfter(flags: ReadonlySet<string>, effects: readonly Effect[]): ReadonlySet<string> {
  const added = effects.flatMap((effect) => (effect.type === 'set_flag' ? [effect.flagId] : []));
  return added.length === 0 ? flags : new Set([...flags, ...added]);
}

/** A drawn fallback card counts as recent too. */
export function rememberCard(recentCardIds: readonly string[], cardId: string): string[] {
  return [...recentCardIds, cardId].slice(-RECENT_CARD_LIMIT);
}
