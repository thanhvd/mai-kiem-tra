import { nextRandom } from '../run/rng.ts';
import type { RngState } from '../run/rng.ts';
import type {
  BattleEvent,
  BattlePlayer,
  BattleRules,
  BattleStart,
  BattleState,
  BattleTurnResult,
} from '../run/types.ts';
import type { CombatData, CombatEffect, CombatEffectSource, EnemyDefinition } from './definition.ts';

type EffectOf<T extends CombatEffect['type']> = Extract<CombatEffect, { type: T }>;
/** An effect together with the skill or companion that gives it. */
type Held<T extends CombatEffect = CombatEffect> = T & { readonly sourceId: string };

const FULL_POWER = 100;
const NORMAL_HIT = 100;
const CRITICAL_HIT = 150;

export function createBattleRules(data: CombatData): BattleRules {
  const enemyOf = (enemyId: string) => data.enemies.find(({ id }) => id === enemyId);
  return {
    start: (enemyId, player) => {
      const enemy = enemyOf(enemyId);
      const effects = heldEffects(data, player);
      return enemy && effects ? startBattle(enemy, effects, player) : null;
    },
    playTurn: (battle, player, rng) => {
      const enemy = enemyOf(battle.enemyId);
      const effects = heldEffects(data, player);
      if (!enemy || !effects) {
        // `start` refused these, and a run never changes its content version.
        throw new Error(`Battle against ${battle.enemyId} does not match the combat data`);
      }
      return playTurn(enemy, effects, battle, player, rng);
    },
    breakArmor: (battle) => ({
      ...battle,
      armorBreakHits: enemyOf(battle.enemyId)?.secondPhase?.armorBreakHits ?? 0,
    }),
  };
}

/** Null when a skill or the companion is unknown. */
function heldEffects(data: CombatData, { skillIds, companionId }: BattlePlayer): Held[] | null {
  const sources: (CombatEffectSource | undefined)[] = skillIds.map((skillId) =>
    data.skills.find(({ id }) => id === skillId),
  );
  if (companionId !== null) {
    sources.push(data.companions.find(({ id }) => id === companionId));
  }
  const held: Held[] = [];
  for (const source of sources) {
    if (!source) {
      return null;
    }
    held.push(...source.combatEffects.map((effect) => ({ ...effect, sourceId: source.id })));
  }
  return held;
}

function ofType<T extends CombatEffect['type']>(effects: readonly Held[], type: T): Held<EffectOf<T>>[] {
  return effects.filter((effect): effect is Held<EffectOf<T>> => effect.type === type);
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function startBattle(enemy: EnemyDefinition, effects: readonly Held[], player: BattlePlayer): BattleStart {
  const { hp, events } = heal(player.hp, player.maxHp, ofType(effects, 'heal_at_battle_start'));
  return {
    battle: {
      enemyId: enemy.id,
      turn: 0,
      turnLimit: enemy.turnLimit,
      enemyHp: enemy.hp,
      enemyPhase: 1,
      shield: 0,
      armorBreakHits: 0,
    },
    hp,
    events,
  };
}

function heal(
  startHp: number,
  maxHp: number,
  heals: readonly { readonly sourceId: string; readonly amount: number }[],
): { hp: number; events: BattleEvent[] } {
  let hp = startHp;
  const events: BattleEvent[] = [];
  for (const { sourceId, amount } of heals) {
    const gained = Math.min(amount, maxHp - hp);
    if (gained > 0) {
      hp += gained;
      events.push({ type: 'student_healed', sourceId, amount: gained, hp });
    }
  }
  return { hp, events };
}

function playTurn(
  enemy: EnemyDefinition,
  effects: readonly Held[],
  previous: BattleState,
  player: BattlePlayer,
  startRng: RngState,
): BattleTurnResult {
  const turn = previous.turn + 1;
  const isDue = ({ every }: { readonly every: number }) => turn % every === 0;
  const isLastTurn = turn === enemy.turnLimit;
  const events: BattleEvent[] = [{ type: 'battle_turn_started', turn }];
  let battle: BattleState = { ...previous, turn };
  let rng = startRng;

  const healed = heal(player.hp, player.maxHp, ofType(effects, 'heal_at_turn_start').filter(isDue));
  let { hp } = healed;
  events.push(...healed.events);
  if (enemy.shield?.turn === turn) {
    battle = { ...battle, shield: enemy.shield.amount };
    events.push({ type: 'enemy_shielded', shield: battle.shield });
  }

  const end = (outcome: BattleTurnResult['outcome']): BattleTurnResult => ({ battle, hp, rng, events, outcome });

  /** Returns true when the hit wins the battle. */
  const damageEnemy = (
    by: 'main_hit' | 'extra_hit' | 'counter',
    damage: number,
    { critical, brokeArmor }: { critical: boolean; brokeArmor: boolean },
  ): boolean => {
    const absorbed = Math.min(battle.shield, damage);
    const enemyHp = Math.max(0, battle.enemyHp - (damage - absorbed));
    battle = {
      ...battle,
      enemyHp,
      shield: battle.shield - absorbed,
      armorBreakHits: battle.armorBreakHits - (brokeArmor ? 1 : 0),
    };
    events.push({ type: 'enemy_damaged', by, damage, absorbed, critical, brokeArmor, enemyHp });
    if (enemyHp > 0 && battle.enemyPhase === 1 && enemy.secondPhase && enemyHp <= enemy.secondPhase.atHp) {
      battle = { ...battle, enemyPhase: 2 };
      events.push({ type: 'enemy_phase_changed', armor: enemy.secondPhase.armor });
    }
    return enemyHp === 0;
  };

  const attack = attackOf(player, effects);
  const critPercent = player.critPercent + sum(ofType(effects, 'add_crit').map(({ percent }) => percent));
  const extraHits = ofType(effects, 'extra_hit').filter(isDue);
  const hits = [
    { by: 'main_hit' as const, powerPercent: FULL_POWER },
    ...extraHits.map(({ powerPercent }) => ({ by: 'extra_hit' as const, powerPercent })),
  ];
  for (const { by, powerPercent } of hits) {
    const draw = nextRandom(rng);
    rng = draw.rng;
    const critical = draw.value * 100 < critPercent;
    const brokeArmor = battle.enemyPhase === 2 && battle.armorBreakHits > 0;
    const armor = battle.enemyPhase === 2 && !brokeArmor ? (enemy.secondPhase?.armor ?? 0) : 0;
    if (damageEnemy(by, hitDamage(attack - armor, critical, powerPercent), { critical, brokeArmor })) {
      return end('won');
    }
  }

  const { heavyHit } = enemy;
  const heavy = heavyHit !== undefined && isDue(heavyHit);
  const reducePercent = sum(ofType(effects, 'reduce_damage').map(({ percent }) => percent));
  const fullDamage = enemy.damage + (heavy ? heavyHit.bonusDamage : 0);
  const damage = Math.round((fullDamage * (100 - reducePercent)) / 100);
  hp = Math.max(0, hp - damage);
  events.push({ type: 'student_damaged', damage, heavy, hp });
  if (hp === 0) {
    return end('exhausted');
  }

  if (isLastTurn) {
    return end('out_of_turns');
  }
  for (const counter of ofType(effects, 'counter').filter(isDue)) {
    if (damageEnemy('counter', counter.damage, { critical: false, brokeArmor: false })) {
      return end('won');
    }
  }
  return end('ongoing');
}

function attackOf(player: BattlePlayer, effects: readonly Held[]): number {
  const added = sum(ofType(effects, 'add_attack').map(({ amount }) => amount));
  const increase = sum(ofType(effects, 'increase_attack').map(({ percent }) => percent));
  return Math.round(((player.attack + added) * (100 + increase)) / 100);
}

/** One division at the very end, so a half is exactly a half when it is rounded. */
function hitDamage(power: number, critical: boolean, powerPercent: number): number {
  return Math.max(1, Math.round((power * (critical ? CRITICAL_HIT : NORMAL_HIT) * powerPercent) / 10_000));
}
