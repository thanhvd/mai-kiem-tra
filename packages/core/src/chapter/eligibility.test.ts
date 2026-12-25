import { describe, expect, it } from 'vitest';
import type { CardPool, EventCard } from './definition.ts';
import { availableOptions, eligibleCards, isConditionMet } from './eligibility.ts';

const card = (id: string, when?: EventCard['when']): EventCard => ({
  id,
  locationId: 'loc',
  weight: 1,
  when,
  textKey: 'text',
  options: [],
});

const pool: CardPool = {
  id: 'pool',
  cards: [card('a'), card('b'), card('c', { allFlags: ['met'], noneFlags: ['left'] })],
  fallback: card('rest'),
};

const ids = (cards: readonly EventCard[]) => cards.map(({ id }) => id);

describe('isConditionMet', () => {
  it.each([
    [[], false],
    [['met'], true],
    [['met', 'left'], false],
    [['left'], false],
  ])('flags %j -> %s', (flags, expected) => {
    expect(isConditionMet({ allFlags: ['met'], noneFlags: ['left'] }, new Set(flags))).toBe(expected);
  });

  it('is met when absent', () => {
    expect(isConditionMet(undefined, new Set())).toBe(true);
  });
});

describe('availableOptions', () => {
  it('drops options whose condition fails', () => {
    const options = [{ id: 'free' }, { id: 'gated', when: { allFlags: ['met'], noneFlags: [] } }];
    expect(availableOptions(options, new Set())).toEqual([{ id: 'free' }]);
  });
});

describe('eligibleCards', () => {
  it('applies conditions and skips the two most recent cards', () => {
    expect(ids(eligibleCards(pool, new Set(['met']), []))).toEqual(['a', 'b', 'c']);
    expect(ids(eligibleCards(pool, new Set(['met']), ['a', 'b']))).toEqual(['c']);
  });

  it('allows a card again once two newer cards were drawn', () => {
    expect(ids(eligibleCards(pool, new Set(), ['a', 'x', 'y']))).toEqual(['a', 'b']);
  });

  it('returns only the fallback when nothing is eligible', () => {
    expect(ids(eligibleCards(pool, new Set(), ['a', 'b']))).toEqual(['rest']);
  });
});
