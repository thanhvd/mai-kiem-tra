/*
 * Shape of the combat data. packages/content owns the numbers, so rules and tooltips read the same
 * source. Percentages are whole numbers: 140 / 100 is exact where 1.4 is not.
 */

/** An effect that returns on turns `every`, 2 × `every`, and so on. */
interface Recurring {
  readonly every: number;
}

export interface EnemyDefinition {
  readonly id: string;
  readonly hp: number;
  readonly damage: number;
  /** The student loses after this many turns. Null when the battle has no limit. */
  readonly turnLimit: number | null;
  readonly heavyHit?: (Recurring & { readonly bonusDamage: number }) | undefined;
  /** Appears at the start of that turn and absorbs this much damage in total. */
  readonly shield?: { readonly turn: number; readonly amount: number } | undefined;
  readonly secondPhase?:
    | {
        /** Entered as soon as a hit leaves this many HP or fewer. */
        readonly atHp: number;
        /** Subtracted from attack on every hit of the student in this phase. */
        readonly armor: number;
        /** Hits in this phase that ignore armor after a correct answer. */
        readonly armorBreakHits: number;
      }
    | undefined;
}

export type CombatEffect =
  /** One more hit after the main one. It never triggers another extra hit. */
  | ({ readonly type: 'extra_hit'; readonly powerPercent: number } & Recurring)
  | { readonly type: 'reduce_damage'; readonly percent: number }
  /** After surviving the enemy's hit, except on the last turn. Ignores armor and uses up no armor break. */
  | ({ readonly type: 'counter'; readonly damage: number } & Recurring)
  /** Added to the critical chance, in percentage points. */
  | { readonly type: 'add_crit'; readonly percent: number }
  | { readonly type: 'add_attack'; readonly amount: number }
  /** Applied after every `add_attack`, then rounded. */
  | { readonly type: 'increase_attack'; readonly percent: number }
  | { readonly type: 'heal_at_battle_start'; readonly amount: number }
  | ({ readonly type: 'heal_at_turn_start'; readonly amount: number } & Recurring);

/** A skill or a companion. An empty list means it does nothing in battle. */
export interface CombatEffectSource {
  readonly id: string;
  readonly combatEffects: readonly CombatEffect[];
}

/** The content catalog fits this shape. */
export interface CombatData {
  readonly enemies: readonly EnemyDefinition[];
  readonly skills: readonly CombatEffectSource[];
  readonly companions: readonly CombatEffectSource[];
}
