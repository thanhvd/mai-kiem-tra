import { loadBundledContent } from '@mkt/content';
import type { CatalogFile } from '@mkt/content';
import { createBattleRules } from '@mkt/core';
import type { BattleRules } from '@mkt/core';
import { describe, expect, it } from 'vitest';
import { comparePairs, CONDITIONS, PAIRS } from '../../tools/balance/compare.ts';
import type { PairResult, Tally } from '../../tools/balance/compare.ts';
import { fightReference, seedOf } from '../../tools/balance/reference.ts';
import { findErrors, findThresholdWarnings } from '../../tools/balance/report.ts';

const SMALL_RUN = 200;

function loadCatalog(): CatalogFile {
  const content = loadBundledContent();
  if (!content.ok) {
    throw new Error('Bundled content is not valid');
  }
  return content.value.catalog;
}

const catalog = loadCatalog();
const rules = createBattleRules(catalog);

function tallies(results: readonly PairResult[]): Tally[] {
  return results.flatMap((result) => CONDITIONS.map((condition) => result[condition]));
}

function rulesWithArmor(armor: number): BattleRules {
  return createBattleRules({
    ...catalog,
    enemies: catalog.enemies.map((enemy) =>
      enemy.secondPhase ? { ...enemy, secondPhase: { ...enemy.secondPhase, armor } } : enemy,
    ),
  });
}

describe('T06-B reference on its own', () => {
  it.each([
    [0, 'skip', 6992],
    [0, 'correct', 7802],
    [1, 'skip', 5504],
    [1, 'correct', 5936],
    [2, 'skip', 4709],
    [2, 'correct', 5920],
    [3, 'skip', 7301],
    [3, 'correct', 8180],
    [4, 'skip', 6646],
    [4, 'correct', 7738],
    [5, 'skip', 5465],
    [5, 'correct', 6296],
  ] as const)('gives the plan result for pair %i, %s: %i wins', (index, condition, wins) => {
    const pair = PAIRS[index];
    let won = 0;
    for (let seedIndex = 1; pair && seedIndex <= 10_000; seedIndex += 1) {
      const battle = fightReference(seedOf(seedIndex), ...pair.reference, condition === 'correct');
      won += battle.outcome === 'won' ? 1 : 0;
    }
    expect(won).toBe(wins);
  });
});

describe('T06-B comparison', () => {
  it('finds no difference with the real rules, and the same result twice', () => {
    const results = comparePairs(rules, SMALL_RUN);
    expect(tallies(results).map(({ total, mismatchCount }) => [total, mismatchCount])).toEqual(
      Array.from({ length: 12 }, () => [SMALL_RUN, 0]),
    );
    expect(comparePairs(createBattleRules(catalog), SMALL_RUN)).toEqual(results);
  });

  it('catches armor 8 instead of 7 in every pair', () => {
    for (const { mismatchCount, firstMismatch } of tallies(comparePairs(rulesWithArmor(8), SMALL_RUN))) {
      expect(mismatchCount).toBeGreaterThan(0);
      expect(firstMismatch?.difference).toContain('amount');
    }
  });

  it('catches a third armor-breaking hit, only where the answer was correct', () => {
    const threeHits: BattleRules = {
      ...rules,
      breakArmor: (battle) => ({ ...rules.breakArmor(battle), armorBreakHits: 3 }),
    };
    for (const { skip, correct } of comparePairs(threeHits, SMALL_RUN)) {
      expect(skip.mismatchCount).toBe(0);
      const { reference, product } = correct.firstMismatch ?? {};
      expect(reference?.steps.filter(({ brokeArmor }) => brokeArmor)).toHaveLength(2);
      expect(product?.steps.filter(({ brokeArmor }) => brokeArmor)).toHaveLength(3);
    }
  });

  it('catches one extra random number although every hit is the same', () => {
    const extraDraw: BattleRules = {
      ...rules,
      playTurn: (battle, player, rng) => {
        const result = rules.playTurn(battle, player, rng);
        return result.outcome === 'ongoing'
          ? result
          : { ...result, rng: { ...result.rng, step: result.rng.step + 1 } };
      },
    };
    for (const { firstMismatch } of tallies(comparePairs(extraDraw, 1))) {
      expect(firstMismatch?.difference).toContain('draws');
    }
  });

  it('names the first differing seed in the error', () => {
    // Wrong only for students who start with 52 attack, so the first bad seed is known beforehand.
    const wrongRules = rulesWithArmor(8);
    const wrongFor52: BattleRules = {
      ...rules,
      playTurn: (battle, player, rng) => (player.attack === 52 ? wrongRules : rules).playTurn(battle, player, rng),
    };
    const seedIndexes = Array.from({ length: SMALL_RUN }, (_, index) => index + 1);
    const expected = seedIndexes.find((index) => {
      const { startAttack, steps } = fightReference(seedOf(index), 'swift', 'lan', false);
      return startAttack === 52 && steps.some(({ armor }) => armor === 7);
    });
    expect(expected).toBeGreaterThan(1);

    const results = comparePairs(wrongFor52, SMALL_RUN);
    expect(results[0]?.skip.firstMismatch?.seedIndex).toBe(expected);
    expect(findErrors(results).join('\n')).toContain(`Seed đầu tiên bị lệch: i = ${String(expected)},`);
  });
});

/** Made-up counts. Only the totals and the wins matter to the checks below. */
function resultsWith(skipWins: number, correctWins: number, total = 10_000): PairResult[] {
  const tally = (won: number): Tally => ({
    total,
    outcomes: { won, exhausted: total - won, out_of_turns: 0 },
    mismatchCount: 0,
    firstMismatch: null,
  });
  return PAIRS.map((pair) => ({ pair, skip: tally(skipWins), correct: tally(correctWins) }));
}

describe('T06-B report', () => {
  it.each([
    ['40% exactly', 4000, 4000, 0],
    ['just under 40%', 3999, 3999, 6],
    ['85% exactly', 8500, 8500, 0],
    ['just over 85%', 8501, 8501, 6],
    ['12 points exactly', 6000, 7200, 0],
    ['just over 12 points', 6000, 7201, 1],
  ])('flags %s correctly', (_, skipWins, correctWins, warningCount) => {
    expect(findThresholdWarnings(resultsWith(skipWins, correctWins))).toHaveLength(warningCount);
  });

  it('judges the average difference, not that of one pair', () => {
    const [first, ...others] = resultsWith(6000, 6000);
    const [wide] = resultsWith(6000, 8000);
    if (!first || !wide) {
      throw new Error('No pair');
    }
    expect(findThresholdWarnings([wide, ...others])).toEqual([]);
  });

  it('fails when the number of battles is not 120,000', () => {
    const isCountError = (error: string) => error.includes('cần đúng 120000');
    expect(findErrors(resultsWith(6000, 6000)).filter(isCountError)).toEqual([]);
    expect(findErrors(resultsWith(6000, 6000, 9999)).filter(isCountError)).toHaveLength(1);
    expect(findErrors(resultsWith(6000, 6000).slice(1)).filter(isCountError)).toHaveLength(1);
  });

  it('fails when a win count differs from the plan, and says it is a regression lock', () => {
    const errors = findErrors(resultsWith(6992, 7802));
    expect(errors).toHaveLength(10);
    expect(errors.every((error) => error.includes('khóa hồi quy'))).toBe(true);
  });
});
