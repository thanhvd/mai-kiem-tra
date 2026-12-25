/*
 * Measures how often whole C3 runs are won with the real combat rules: base stats, no gear, milk used
 * when offered. It prints the rates without judging them. That only the boss defeats this student holds
 * for the current numbers and may change with them. Each skill always comes with the same cards and
 * options, so the rates do not compare skills alone. Simulated choices never replace a playtest.
 * To see the table: npm run test -- tests/core/probe.test.ts --reporter=default --silent=false
 */
import { describe, expect, it } from 'vitest';
import { DAY8_BRANCHES, newRunOf, policy, REAL_CONTEXT, record, resultOf } from './support.ts';
import type { Policy } from './support.ts';

const SEED_COUNT = 100;
const COMPANIONS = ['companion.lan', 'companion.nam'];
/** Same order as the offer on day 9. The variant also decides cards and support skills. */
const SKILLS = ['swift_writing', 'steady_mind', 'lucky_guess'];

function measure(companionId: string, variant: number, english: Policy['english']) {
  let wins = 0;
  const lossDays = new Set<number>();
  for (let seed = 0; seed < SEED_COUNT; seed += 1) {
    for (const day8 of DAY8_BRANCHES) {
      const { final } = record(newRunOf(seed, { companionId }), policy({ day8, english, variant }), REAL_CONTEXT);
      expect(final.mainSkillIds).toEqual([`skill.main.${SKILLS[variant] ?? ''}`]);
      if (resultOf(final) === 'won') {
        wins += 1;
      } else {
        lossDays.add(final.day);
      }
    }
  }
  return { wins, lossDays };
}

describe('measurement: whole C3 runs with base stats', () => {
  it('reports win rates, loses only to the boss, and correct answers never lower a rate', () => {
    const runs = SEED_COUNT * DAY8_BRANCHES.length;
    const lines = COMPANIONS.flatMap((companionId) =>
      SKILLS.map((skill, variant) => {
        const skipped = measure(companionId, variant, 'skip');
        const right = measure(companionId, variant, 'right');
        expect([...skipped.lossDays, ...right.lossDays].filter((day) => day !== 10)).toEqual([]);
        expect(right.wins).toBeGreaterThanOrEqual(skipped.wins);
        return `${companionId} + ${skill}: skip ${String(skipped.wins)}/${String(runs)}, right ${String(right.wins)}/${String(runs)}`;
      }),
    );
    console.log(lines.join('\n'));
  }, 30_000);
});
