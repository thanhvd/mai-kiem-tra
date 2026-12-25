export type BattleOutcome = 'won' | 'exhausted' | 'out_of_turns';

/** One change of HP, in the order it happened. HP values are those right after it. */
export interface Step {
  readonly turn: number;
  readonly kind: 'heal' | 'main_hit' | 'extra_hit' | 'counter' | 'enemy_hit';
  readonly amount: number;
  readonly critical: boolean;
  readonly brokeArmor: boolean;
  readonly enemyHp: number;
  readonly hp: number;
}

export interface BattleRecord {
  readonly outcome: BattleOutcome;
  readonly turn: number;
  readonly enemyHp: number;
  readonly hp: number;
  /** Random numbers used, including the two that set up the student. */
  readonly draws: number;
  readonly steps: readonly Step[];
}
