import { exploreChapter, loadBundledContent } from '@mkt/content';
import type { ContentBundle } from '@mkt/content';
import { describe, expect, it } from 'vitest';

function load(): ContentBundle {
  const result = loadBundledContent();
  if (!result.ok) {
    throw new Error(JSON.stringify(result.error, null, 2));
  }
  return result.value;
}

const content = load();
const c3 = content.chapters.find(({ id }) => id === 'c3');
if (!c3) {
  throw new Error('Chapter c3 is missing');
}
const nodes = c3.days.flatMap((day) => day.nodes.map((node) => ({ day: day.day, node })));
const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

describe('T04-A C3 sample chapter', () => {
  it('T04-A is valid without warnings and still a draft', () => {
    expect(content.warnings).toEqual([]);
    expect(c3.status).toBe('draft');
  });

  it.each(['any', 'skipped'] as const)('T04-A every route reaches D10 and ends (english: %s)', (english) => {
    const result = exploreChapter(c3, { english });
    expect(result.issues).toEqual([]);
    expect(result.daysReached).toEqual(ALL_DAYS);
    expect(result.endingCount).toBeGreaterThan(0);
  });

  it('T04-A offers all three D8 activities with their planned effects', () => {
    const { reachedIds } = exploreChapter(c3);
    const activity = nodes.find(({ node }) => node.id === 'c3.d08.activity')?.node;
    const options = activity?.kind === 'choice' ? activity.options : [];
    expect(options.map(({ effects }) => effects)).toEqual([
      [{ type: 'add_xp', amount: 20 }],
      [{ type: 'heal', amount: 15 }],
      [
        { type: 'set_flag', flagId: 'c3.flag.second_page' },
        { type: 'reveal_hint', hintId: 'hint.c3.boss_armor' },
      ],
    ]);
    expect(options.every(({ id, when }) => reachedIds.has(id) && when === undefined)).toBe(true);
  });

  it('T04-A always offers the three main skills on D9', () => {
    const picks = nodes.flatMap(({ day, node }) => (node.kind === 'skill_pick' ? [{ day, ids: node.skillIds }] : []));
    expect(picks).toEqual([
      { day: 9, ids: ['skill.main.swift_writing', 'skill.main.steady_mind', 'skill.main.lucky_guess'] },
    ]);
  });

  it('T04-A has exactly four English opportunities', () => {
    const days = nodes.flatMap(({ day, node }) => ('opportunity' in node && node.opportunity ? [day] : []));
    expect(days).toEqual([2, 6, 7, 10]);
  });

  it('T04-A has six variant cards, and D4 cards change the D8 dialogue', () => {
    const { reachedTextKeys } = exploreChapter(c3);
    expect(c3.pools.map(({ cards }) => cards.length)).toEqual([3, 3]);
    expect([...reachedTextKeys].filter((key) => key.startsWith('c3.d08.intro.')).sort()).toEqual([
      'c3.d08.intro.lent_umbrella',
      'c3.d08.intro.played_with_nam',
      'c3.d08.intro.shared_snack',
      'c3.d08.intro.text',
    ]);
  });

  it('T04-A keeps EXP at 90, or 110 after studying with Lan', () => {
    const effects = [
      ...nodes.flatMap(({ node }) => {
        if (node.kind === 'choice') {
          return node.options.flatMap((option) => option.effects);
        }
        return node.kind === 'story' ? node.effects : node.kind === 'english' ? node.onCorrect : [];
      }),
      ...c3.pools.flatMap(({ cards, fallback }) =>
        [...cards, fallback].flatMap(({ options }) => options.flatMap((option) => option.effects)),
      ),
    ];
    expect(effects.filter(({ type }) => type === 'add_xp')).toEqual([{ type: 'add_xp', amount: 20 }]);
    expect(c3.xpRules.perDay * (c3.dayCount - 1)).toBe(90);
  });

  it('T04-A keeps the planned rewards and EXP milestones', () => {
    expect(c3.rewards).toEqual({
      firstClearCoins: 150,
      replayCoins: 50,
      firstClearItemId: 'item.rare_pencil_case',
    });
    expect(c3.xpRules).toMatchObject({ supportCardAt: [20, 60], rerollAt: 100 });
    expect(c3.xpRules.supportSkillIds).toHaveLength(3);
  });

  it.each(['vi', 'en'] as const)('T04-A keeps every %s text within two sentences', (locale) => {
    const tooLong = Object.entries(content.locales[locale]).filter(
      ([, text]) => (text.match(/[.!?…]+[”"]?(?=\s|$)/g) ?? []).length > 2,
    );
    expect(tooLong).toEqual([]);
  });
});
