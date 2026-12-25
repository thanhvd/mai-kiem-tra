/*
 * Second opinion on the C3 boss battle, written from section 05 of the plan. It shares no code and
 * no data with the game on purpose: numbers are literal and nothing is imported from @mkt packages.
 * Never change it just to agree with the product.
 */
import type { BattleOutcome, BattleRecord, Step } from './record.ts';

export type ReferenceSkill = 'swift' | 'steady' | 'lucky';
export type ReferenceCompanion = 'lan' | 'nam';

export interface ReferenceStep extends Step {
  /** Attack and armor used by this hit. Null for steps that do not use them. */
  readonly attack: number | null;
  readonly armor: number | null;
  readonly draws: number;
}

export interface ReferenceRecord extends BattleRecord {
  /** Before the companion. */
  readonly startAttack: number;
  readonly startHp: number;
  readonly steps: readonly ReferenceStep[];
}

/** `index` runs from 1 to 10,000. */
export function seedOf(index: number): number {
  return Math.imul(index, 2654435761) >>> 0;
}

export function fightReference(
  seed: number,
  skill: ReferenceSkill,
  companion: ReferenceCompanion,
  answeredCorrectly: boolean,
): ReferenceRecord {
  let s = seed;
  let draws = 0;
  const random = (): number => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    draws += 1;
    return s / 4294967296;
  };

  const startAttack = 44 + Math.floor(random() * 9);
  const startHp = 100 - Math.floor(random() * 29);
  const attack = companion === 'nam' ? Math.round(startAttack * 1.06) : startAttack;
  const critChance = skill === 'lucky' ? 0.35 : 0.1;
  let hp = startHp;
  let enemyHp = 600;
  let breaksLeft = answeredCorrectly ? 2 : 0;
  const steps: ReferenceStep[] = [];
  const note = (step: Pick<ReferenceStep, 'turn' | 'kind' | 'amount'> & Partial<ReferenceStep>): void => {
    steps.push({ critical: false, brokeArmor: false, attack: null, armor: null, ...step, enemyHp, hp, draws });
  };
  const finish = (outcome: BattleOutcome, turn: number): ReferenceRecord => {
    return { outcome, turn, enemyHp, hp, draws, steps, startAttack, startHp };
  };

  for (let turn = 1; turn <= 12; turn += 1) {
    const thirdTurn = turn % 3 === 0;

    if (companion === 'lan' && thirdTurn && hp < 100) {
      const healed = Math.min(5, 100 - hp);
      hp += healed;
      note({ turn, kind: 'heal', amount: healed });
    }

    const hitKinds: readonly ('main_hit' | 'extra_hit')[] =
      skill === 'swift' && thirdTurn ? ['main_hit', 'extra_hit'] : ['main_hit'];
    for (const kind of hitKinds) {
      const pageTurned = enemyHp <= 300;
      const brokeArmor = pageTurned && breaksLeft > 0;
      if (brokeArmor) {
        breaksLeft -= 1;
      }
      const armor = pageTurned && !brokeArmor ? 7 : 0;
      const critical = random() < critChance;
      const power = kind === 'extra_hit' ? 0.4 : 1;
      const damage = Math.max(1, Math.round((attack - armor) * (critical ? 1.5 : 1) * power));
      enemyHp = Math.max(0, enemyHp - damage);
      note({ turn, kind, amount: damage, critical, brokeArmor, attack, armor });
      if (enemyHp === 0) {
        return finish('won', turn);
      }
    }

    const taken = Math.round((thirdTurn ? 11 : 7) * (skill === 'steady' ? 0.85 : 1));
    hp = Math.max(0, hp - taken);
    note({ turn, kind: 'enemy_hit', amount: taken });
    if (hp === 0) {
      return finish('exhausted', turn);
    }

    if (skill === 'steady' && thirdTurn && turn < 12) {
      enemyHp = Math.max(0, enemyHp - 12);
      note({ turn, kind: 'counter', amount: 12 });
      if (enemyHp === 0) {
        return finish('won', turn);
      }
    }
  }
  return finish('out_of_turns', 12);
}
