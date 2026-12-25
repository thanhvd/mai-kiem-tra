import { createRng } from '@mkt/core';
import type { BattleRules } from '@mkt/core';
import { drawBossStudent, fightProduct } from './product.ts';
import type { BattleOutcome, BattleRecord } from './record.ts';
import { fightReference, seedOf } from './reference.ts';
import type { ReferenceCompanion, ReferenceRecord, ReferenceSkill } from './reference.ts';

export const CONDITIONS = ['skip', 'correct'] as const;
export type Condition = (typeof CONDITIONS)[number];

export interface Pair {
  readonly label: string;
  readonly skillId: string;
  readonly companionId: string;
  readonly reference: readonly [ReferenceSkill, ReferenceCompanion];
}

const SWIFT = 'skill.main.swift_writing';
const STEADY = 'skill.main.steady_mind';
const LUCKY = 'skill.main.lucky_guess';
const LAN = 'companion.lan';
const NAM = 'companion.nam';

export const PAIRS: readonly Pair[] = [
  { label: 'Viết thần tốc + Lan', skillId: SWIFT, companionId: LAN, reference: ['swift', 'lan'] },
  { label: 'Viết thần tốc + Nam', skillId: SWIFT, companionId: NAM, reference: ['swift', 'nam'] },
  { label: 'Vững tâm + Lan', skillId: STEADY, companionId: LAN, reference: ['steady', 'lan'] },
  { label: 'Vững tâm + Nam', skillId: STEADY, companionId: NAM, reference: ['steady', 'nam'] },
  { label: 'Trúng tủ + Lan', skillId: LUCKY, companionId: LAN, reference: ['lucky', 'lan'] },
  { label: 'Trúng tủ + Nam', skillId: LUCKY, companionId: NAM, reference: ['lucky', 'nam'] },
];

export interface Mismatch {
  readonly seedIndex: number;
  readonly seed: number;
  readonly difference: string;
  readonly reference: ReferenceRecord;
  readonly product: BattleRecord;
}

export interface Tally {
  /** Battles really played and compared. */
  readonly total: number;
  /** Counted from the product, not from the reference. */
  readonly outcomes: Readonly<Record<BattleOutcome, number>>;
  readonly mismatchCount: number;
  readonly firstMismatch: Mismatch | null;
}

export interface PairResult {
  readonly pair: Pair;
  readonly skip: Tally;
  readonly correct: Tally;
}

/** Plays every pair and condition on the same seeds, with the product and with the reference. */
export function comparePairs(rules: BattleRules, seedCount: number): PairResult[] {
  return PAIRS.map((pair) => ({
    pair,
    skip: compareCell(rules, pair, 'skip', seedCount),
    correct: compareCell(rules, pair, 'correct', seedCount),
  }));
}

function compareCell(rules: BattleRules, pair: Pair, condition: Condition, seedCount: number): Tally {
  const outcomes = { won: 0, exhausted: 0, out_of_turns: 0 };
  let total = 0;
  let mismatchCount = 0;
  let firstMismatch: Mismatch | null = null;
  for (let seedIndex = 1; seedIndex <= seedCount; seedIndex += 1) {
    const seed = seedOf(seedIndex);
    const reference = fightReference(seed, ...pair.reference, condition === 'correct');
    const product = fightBoss(rules, seed, pair, condition);
    const difference = findDifference(reference, product);
    total += 1;
    outcomes[product.outcome] += 1;
    if (difference !== null) {
      mismatchCount += 1;
      firstMismatch ??= { seedIndex, seed, difference, reference, product };
    }
  }
  return { total, outcomes, mismatchCount, firstMismatch };
}

function fightBoss(rules: BattleRules, seed: number, pair: Pair, condition: Condition): BattleRecord {
  const { attack, hp, rng } = drawBossStudent(createRng(seed));
  const { skillId, companionId } = pair;
  const student = { hp, maxHp: 100, attack, critPercent: 10, skillIds: [skillId], companionId };
  return fightProduct(rules, 'enemy.two_sided_exam', student, rng, condition === 'correct');
}

const STEP_FIELDS = ['turn', 'kind', 'amount', 'critical', 'brokeArmor', 'enemyHp', 'hp'] as const;
const TOTAL_FIELDS = ['outcome', 'turn', 'enemyHp', 'hp', 'draws'] as const;

/** Earliest difference in the battle, or null when the two agree on everything. */
export function findDifference(reference: BattleRecord, product: BattleRecord): string | null {
  const stepCount = Math.max(reference.steps.length, product.steps.length);
  for (let index = 0; index < stepCount; index += 1) {
    const expected = reference.steps[index];
    const actual = product.steps[index];
    if (!expected || !actual) {
      return `bước ${String(index + 1)}: chỉ có ở ${expected ? 'đối chứng' : 'core'}`;
    }
    for (const field of STEP_FIELDS) {
      if (expected[field] !== actual[field]) {
        const place = `bước ${String(index + 1)} (lượt ${String(expected.turn)})`;
        return `${place}: ${field} đối chứng ${String(expected[field])}, core ${String(actual[field])}`;
      }
    }
  }
  for (const field of TOTAL_FIELDS) {
    if (reference[field] !== product[field]) {
      return `cuối trận: ${field} đối chứng ${String(reference[field])}, core ${String(product[field])}`;
    }
  }
  return null;
}
