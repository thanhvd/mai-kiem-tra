import type { CardPool, EventCard, FlagCondition } from './definition.ts';

/** A drawn card stays out of the pool for this many further draws. */
export const RECENT_CARD_LIMIT = 2;

export function isConditionMet(when: FlagCondition | undefined, flags: ReadonlySet<string>): boolean {
  if (!when) {
    return true;
  }
  return when.allFlags.every((flag) => flags.has(flag)) && !when.noneFlags.some((flag) => flags.has(flag));
}

export function availableOptions<T extends { readonly when?: FlagCondition | undefined }>(
  options: readonly T[],
  flags: ReadonlySet<string>,
): T[] {
  return options.filter((option) => isConditionMet(option.when, flags));
}

/** `recentCardIds` is ordered oldest first. Returns only the fallback when no card is eligible. */
export function eligibleCards(
  pool: CardPool,
  flags: ReadonlySet<string>,
  recentCardIds: readonly string[],
): readonly EventCard[] {
  const recent = recentCardIds.slice(-RECENT_CARD_LIMIT);
  const cards = pool.cards.filter((card) => !recent.includes(card.id) && isConditionMet(card.when, flags));
  return cards.length > 0 ? cards : [pool.fallback];
}
