import type { GameContent } from '@mkt/content';
import type { BattleState, RunEvent, RunState } from '@mkt/core';

/** The events of core that are worth showing one by one. */
export type BeatEvent = Extract<
  RunEvent,
  {
    type:
      | 'battle_started'
      | 'student_healed'
      | 'enemy_shielded'
      | 'enemy_damaged'
      | 'enemy_phase_changed'
      | 'student_damaged'
      | 'armor_break_gained'
      | 'student_revived'
      | 'battle_ended';
  }
>;

/** What a battle looks like at one moment. */
export interface BattleView {
  readonly battle: BattleState;
  readonly hp: number;
}

export interface Beat {
  /** Unique within a run, and the same on every device. */
  readonly key: string;
  readonly event: BeatEvent;
  readonly before: BattleView;
  readonly after: BattleView;
  /** At normal speed. */
  readonly durationMs: number;
}

export const NO_BEATS: readonly Beat[] = [];

const DURATION_MS: Record<BeatEvent['type'], number> = {
  battle_started: 900,
  student_healed: 500,
  enemy_shielded: 600,
  enemy_damaged: 650,
  enemy_phase_changed: 1600,
  student_damaged: 650,
  armor_break_gained: 800,
  student_revived: 700,
  battle_ended: 1000,
};

function isBeat(event: RunEvent): event is BeatEvent {
  return event.type in DURATION_MS;
}

/** The battle the run waits in, also while milk is offered. */
export function battleViewOf({ phase, hp }: RunState): BattleView | null {
  return phase.kind === 'battle' || phase.kind === 'revive' ? { battle: phase.battle, hp } : null;
}

function startOf(content: GameContent, enemyId: string, hp: number): BattleView | null {
  const enemy = content.catalog.enemies.find(({ id }) => id === enemyId);
  return enemy
    ? {
        hp,
        battle: {
          enemyId,
          turn: 0,
          turnLimit: enemy.turnLimit,
          enemyHp: enemy.hp,
          enemyPhase: 1,
          shield: 0,
          armorBreakHits: 0,
        },
      }
    : null;
}

/** Copies the totals out of the event. No rule is worked out again here. */
function follow({ battle, hp }: BattleView, event: RunEvent): BattleView {
  switch (event.type) {
    case 'battle_turn_started':
      return { hp, battle: { ...battle, turn: event.turn } };
    case 'enemy_shielded':
      return { hp, battle: { ...battle, shield: event.shield } };
    case 'enemy_damaged':
      return {
        hp,
        battle: {
          ...battle,
          enemyHp: event.enemyHp,
          shield: battle.shield - event.absorbed,
          armorBreakHits: battle.armorBreakHits - (event.brokeArmor ? 1 : 0),
        },
      };
    case 'enemy_phase_changed':
      return { hp, battle: { ...battle, enemyPhase: 2 } };
    case 'armor_break_gained':
      return { hp, battle: { ...battle, armorBreakHits: event.hits } };
    case 'student_healed':
    case 'student_damaged':
    case 'student_revived':
      return { battle, hp: event.hp };
    default:
      return { battle, hp };
  }
}

/**
 * What to play when the screen goes from `previous` to `next`. Empty unless `next` is exactly one
 * saved command later, so a reopened game has nothing left to play. Whether that command came from
 * this screen or from another tab is for the caller to know.
 * The outcome is already saved by then, so a beat that is cut short or never shown changes nothing.
 */
export function beatsBetween(
  content: GameContent,
  previous: RunState | null,
  next: RunState | null,
): readonly Beat[] {
  if (!previous || !next || next.runId !== previous.runId || next.revision !== previous.revision + 1) {
    return NO_BEATS;
  }
  const events = next.journal.at(-1)?.events ?? [];
  const beats: Beat[] = [];
  let view = battleViewOf(previous);
  let { hp } = previous;
  events.forEach((event, index) => {
    if (event.type === 'effect_applied' && event.effect.type === 'heal') {
      hp += event.effect.amount;
    }
    if (event.type === 'battle_started') {
      view = startOf(content, event.enemyId, hp);
    }
    if (!view) {
      return;
    }
    const before = view;
    view = follow(before, event);
    if (isBeat(event)) {
      beats.push({
        key: `${String(next.revision)}.${String(index)}`,
        event,
        before,
        after: view,
        durationMs: DURATION_MS[event.type],
      });
    }
    if (event.type === 'battle_ended') {
      ({ hp } = view);
      view = null;
    }
  });
  return beats;
}
