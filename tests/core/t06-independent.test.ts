/*
 * Independent check of the T06 combat rules, through the run engine and on the real C3 content.
 * `expectedTurn` below was written from sections 05 and 07 of the plan, with numbers typed in by
 * hand. Never change it just to agree with core. Simulated choices are not playtests.
 */
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { loadBundledContent } from '@mkt/content';
import { applyCommand, createRun } from '@mkt/core';
import type { NewRun, RunAction, RunCommand, RunEvent, RunPhase, RunState } from '@mkt/core';
import { describe, expect, it } from 'vitest';
import { CHAPTER, decide, eventsOfType, newRunOf, policy, REAL_CONTEXT, replay, throughJson, unwrap } from './support.ts';

const SWIFT = 'skill.main.swift_writing';
const STEADY = 'skill.main.steady_mind';
const LUCKY = 'skill.main.lucky_guess';
const BREATH = 'skill.support.deep_breath';
const REVIEW = 'skill.support.quick_review';
const LAN = 'companion.lan';
const NAM = 'companion.nam';
const BOSS = 'enemy.two_sided_exam';

interface PlanEnemy {
  readonly hp: number;
  readonly damage: number;
  readonly thirdTurnBonus: number;
  readonly shieldOnTurn2: number;
  readonly lastTurn: number;
}

/** Table of section 05. */
const PLAN_ENEMIES: Readonly<Record<string, PlanEnemy>> = {
  'enemy.scrap_paper': { hp: 96, damage: 4, thirdTurnBonus: 0, shieldOnTurn2: 0, lastTurn: Infinity },
  'enemy.missing_homework': { hp: 144, damage: 5, thirdTurnBonus: 0, shieldOnTurn2: 12, lastTurn: Infinity },
  'enemy.ringing_bell': { hp: 250, damage: 6, thirdTurnBonus: 4, shieldOnTurn2: 0, lastTurn: Infinity },
  [BOSS]: { hp: 600, damage: 7, thirdTurnBonus: 4, shieldOnTurn2: 0, lastTurn: 12 },
};

type PhaseOf<K extends RunPhase['kind']> = Extract<RunPhase, { kind: K }>;
type StateIn<K extends RunPhase['kind']> = RunState & { readonly phase: PhaseOf<K> };
type Battle = PhaseOf<'battle'>['battle'];

function isIn<K extends RunPhase['kind']>(state: RunState, kind: K): state is StateIn<K> {
  return state.phase.kind === kind;
}

function mustBeIn<K extends RunPhase['kind']>(state: RunState | undefined, kind: K): StateIn<K> {
  if (!state || !isIn(state, kind)) {
    throw new Error(`Expected ${kind}, got ${state?.phase.kind ?? 'nothing'}`);
  }
  return state;
}

function count<T>(items: readonly T[], item: T): number {
  return items.filter((candidate) => candidate === item).length;
}

function planEnemy(enemyId: string): PlanEnemy {
  const enemy = PLAN_ENEMIES[enemyId];
  if (!enemy) {
    throw new Error(`The plan has no ${enemyId}`);
  }
  return enemy;
}

type Outcome = 'ongoing' | 'won' | 'exhausted' | 'out_of_turns';

/** One turn of any C3 battle, worked out from the plan alone. */
function expectedTurn(state: StateIn<'battle'>) {
  const { battle } = state.phase;
  const enemy = planEnemy(battle.enemyId);
  const isBoss = battle.enemyId === BOSS;
  const has = (skillId: string) => state.mainSkillIds.includes(skillId);
  const turn = battle.turn + 1;
  const third = turn % 3 === 0;
  const events: RunEvent[] = [{ type: 'battle_turn_started', turn }];
  let { hp } = state;
  let { enemyHp, shield, armorBreakHits } = battle;
  let luck = BigInt(state.rng.battle.state);
  let draws = 0;
  const finish = (outcome: Outcome) => {
    events.push({ type: 'battle_turn_played', turn, enemyHp, hp });
    return { outcome, events, hp, luck: Number(luck), draws, enemyHp, shield, armorBreakHits, turn };
  };

  if (state.companionId === LAN && third && hp < state.maxHp) {
    const amount = Math.min(5, state.maxHp - hp);
    hp += amount;
    events.push({ type: 'student_healed', sourceId: LAN, amount, hp });
  }
  if (turn === 2 && enemy.shieldOnTurn2 > 0) {
    shield = enemy.shieldOnTurn2;
    events.push({ type: 'enemy_shielded', shield });
  }

  const hurtEnemy = (
    by: 'main_hit' | 'extra_hit' | 'counter',
    damage: number,
    critical = false,
    brokeArmor = false,
  ) => {
    const absorbed = Math.min(shield, damage);
    const before = enemyHp;
    shield -= absorbed;
    enemyHp = Math.max(0, enemyHp - damage + absorbed);
    events.push({ type: 'enemy_damaged', by, damage, absorbed, critical, brokeArmor, enemyHp });
    if (isBoss && before > 300 && enemyHp <= 300) {
      events.push({ type: 'enemy_phase_changed', armor: 7 });
    }
  };

  const knowledge = state.attack + 2 * count(state.supportSkillIds, REVIEW);
  const attack = state.companionId === NAM ? Math.round(knowledge * 1.06) : knowledge;
  const critChance = (state.critPercent + (has(LUCKY) ? 25 : 0)) / 100;
  for (const by of has(SWIFT) && third ? (['main_hit', 'extra_hit'] as const) : (['main_hit'] as const)) {
    luck = (1664525n * luck + 1013904223n) % 4294967296n;
    draws += 1;
    const critical = Number(luck) / 4294967296 < critChance;
    const armored = isBoss && enemyHp <= 300;
    const brokeArmor = armored && armorBreakHits > 0;
    armorBreakHits -= brokeArmor ? 1 : 0;
    const power = armored && !brokeArmor ? attack - 7 : attack;
    const damage = Math.max(1, Math.round(power * (critical ? 1.5 : 1) * (by === 'extra_hit' ? 0.4 : 1)));
    hurtEnemy(by, damage, critical, brokeArmor);
    if (enemyHp === 0) {
      return finish('won');
    }
  }

  const damage = Math.round((enemy.damage + (third ? enemy.thirdTurnBonus : 0)) * (has(STEADY) ? 0.85 : 1));
  hp = Math.max(0, hp - damage);
  events.push({ type: 'student_damaged', damage, heavy: third && enemy.thirdTurnBonus > 0, hp });
  if (hp === 0) {
    return finish('exhausted');
  }
  if (turn === enemy.lastTurn) {
    return finish('out_of_turns');
  }
  if (has(STEADY) && third) {
    hurtEnemy('counter', 12);
  }
  return finish(enemyHp === 0 ? 'won' : 'ongoing');
}

function mustEqual(actual: unknown, expected: unknown, state: RunState): void {
  if (!isDeepStrictEqual(actual, expected)) {
    const { runId, revision, day, companionId, mainSkillIds } = state;
    expect(actual, JSON.stringify({ runId, revision, day, companionId, mainSkillIds })).toEqual(expected);
  }
}

/** Compares every battle step between neighbouring states with the plan. Returns the turns checked. */
function checkBattles(states: readonly RunState[]): number {
  let turns = 0;
  states.forEach((after, index) => {
    const before = states[index - 1];
    const entry = after.journal.at(-1);
    if (!before || !entry) {
      return;
    }
    const { events, action } = entry;
    if (events.some(({ type }) => type === 'battle_started')) {
      const { battle } = mustBeIn(after, 'battle').phase;
      const { hp, lastTurn } = planEnemy(battle.enemyId);
      const turnLimit = lastTurn === Infinity ? null : lastTurn;
      const fresh: Battle = {
        enemyId: battle.enemyId,
        turn: 0,
        turnLimit,
        enemyHp: hp,
        enemyPhase: 1,
        shield: 0,
        armorBreakHits: 0,
      };
      mustEqual(battle, fresh, after);
      const healed = events.reduce(
        (sum, event) =>
          sum + (event.type === 'effect_applied' && event.effect.type === 'heal' ? event.effect.amount : 0),
        0,
      );
      const deepBreaths = 8 * count(after.supportSkillIds, BREATH);
      mustEqual(after.hp, Math.min(after.maxHp, before.hp + healed + deepBreaths), after);
    }
    if (action?.type !== 'play_battle_turn' || !isIn(before, 'battle')) {
      return;
    }
    turns += 1;
    const { enemyId, turnLimit } = before.phase.battle;
    const expected = expectedTurn(before);
    const { outcome, turn, enemyHp, shield, armorBreakHits } = expected;
    mustEqual(events.slice(0, expected.events.length), expected.events, before);
    mustEqual([after.hp, after.rng.battle], [
      expected.hp,
      { state: expected.luck, step: before.rng.battle.step + expected.draws },
    ], before);
    expect(after.hp).toBeGreaterThanOrEqual(0);
    expect(after.hp).toBeLessThanOrEqual(after.maxHp);
    expect(enemyHp).toBeLessThanOrEqual(before.phase.battle.enemyHp);
    expect(turn).toBeLessThanOrEqual(turnLimit ?? Infinity);

    const rest = events.slice(expected.events.length);
    const battle: Battle = {
      enemyId,
      turn,
      turnLimit,
      enemyHp,
      enemyPhase: enemyId === BOSS && enemyHp <= 300 ? 2 : 1,
      shield,
      armorBreakHits,
    };
    const { opportunityId, nodeId } = before.phase;
    if (outcome === 'ongoing') {
      mustEqual([rest, after.phase], [[], { ...before.phase, battle }], before);
    } else if (outcome === 'won') {
      mustEqual(rest[0], { type: 'battle_ended', enemyId, outcome }, before);
      const leftovers = rest.slice(1).filter(({ type }) => type !== 'story_shown');
      mustEqual([leftovers, ['story', 'end_day'].includes(after.phase.kind)], [[], true], before);
    } else if (outcome === 'exhausted' && !before.revived && turn !== turnLimit) {
      mustEqual([rest, after.phase], [
        [{ type: 'revive_offered' }],
        { kind: 'revive', nodeId, battle, opportunityId },
      ], before);
    } else {
      mustEqual(rest[0], { type: 'battle_ended', enemyId, outcome }, before);
      mustEqual(rest.slice(1).map(({ type }) => type), ['reward_granted', 'run_finished'], before);
      mustEqual(after.phase, { kind: 'finished', result: 'lost' }, before);
    }
  });
  return turns;
}

interface Played {
  readonly commands: readonly RunCommand[];
  readonly states: readonly RunState[];
  readonly final: RunState;
}

function commandFor(state: RunState, action: RunAction, suffix = ''): RunCommand {
  return {
    runId: state.runId,
    commandId: `cmd-${String(state.revision + 1)}${suffix}`,
    expectedRevision: state.revision,
    at: 1000 + state.revision,
    action,
  };
}

const send = (state: RunState, action: RunAction): RunState =>
  unwrap(applyCommand(REAL_CONTEXT, state, commandFor(state, action))).state;

/** Plays until `stop` holds or the run is over. */
function play(
  start: RunState,
  choose: (state: RunState) => RunAction,
  stop?: (state: RunState) => boolean,
): Played {
  let state = start;
  const states = [state];
  const commands: RunCommand[] = [];
  while (state.phase.kind !== 'finished' && !stop?.(state)) {
    if (commands.length > 400) {
      throw new Error(`${state.runId} does not end`);
    }
    const command = commandFor(state, choose(state));
    state = unwrap(applyCommand(REAL_CONTEXT, state, command)).state;
    commands.push(command);
    states.push(state);
  }
  return { commands, states, final: state };
}

const begin = (newRun: NewRun): RunState => unwrap(createRun(REAL_CONTEXT, newRun)).state;

const TIMINGS = ['never', 'start', 'mid', 'page', 'last', 'revived'] as const;
type Timing = (typeof TIMINGS)[number];

/** Skips English outside battles. In the boss battle, answers at the given moment, else ignores the prompt. */
function student(timing: Timing, variant = 0, answer: 'right' | 'wrong' = 'right') {
  const isDue = ({ revived }: RunState, { turn, enemyHp, enemyPhase }: Battle): boolean =>
    ({
      never: false,
      start: turn === 0,
      mid: enemyHp <= 450 && enemyPhase === 1,
      page: enemyPhase === 2,
      last: turn === 11,
      revived,
    })[timing];
  return (state: RunState): RunAction => {
    const { phase } = state;
    if (phase.kind !== 'battle') {
      return decide(state, policy({ english: 'skip', variant }));
    }
    return phase.question || (phase.opportunityId !== null && isDue(state, phase.battle))
      ? decide(state, policy({ english: answer }))
      : { type: 'play_battle_turn' };
  };
}

const atBoss = (state: RunState) => isIn(state, 'battle') && state.phase.battle.enemyId === BOSS;
const lastEvents = (state: RunState): readonly RunEvent[] => state.journal.at(-1)?.events ?? [];
const code = (state: RunState, action: RunAction): string => {
  const result = applyCommand(REAL_CONTEXT, state, commandFor(state, action, '-new'));
  return result.ok ? 'accepted' : result.error.code;
};

/** Enemy HP right before each extra hit against the boss. */
function hpBeforeExtraHits(state: RunState): number[] {
  const hits = eventsOfType(state, 'enemy_damaged');
  return hits.flatMap(({ by }, index) => (by === 'extra_hit' ? [hits[index - 1]?.enemyHp ?? 0] : []));
}

describe('T06 catalog against the plan', () => {
  it('has the enemies, skills, companions and base stats of sections 05 and 07', () => {
    const content = loadBundledContent();
    if (!content.ok) {
      throw new Error('Bundled content is not valid');
    }
    const { enemies, skills, companions } = content.value.catalog;
    const seen = enemies.map(({ id, hp, damage, turnLimit, heavyHit, shield, secondPhase }) => [
      id,
      { hp, damage, turnLimit, heavyHit, shield, secondPhase },
    ]);
    const heavyHit = { every: 3, bonusDamage: 4 };
    const none = { heavyHit: undefined, shield: undefined, secondPhase: undefined };
    expect(Object.fromEntries(seen)).toEqual({
      'enemy.scrap_paper': { ...none, hp: 96, damage: 4, turnLimit: null },
      'enemy.missing_homework': { ...none, hp: 144, damage: 5, turnLimit: null, shield: { turn: 2, amount: 12 } },
      'enemy.ringing_bell': { ...none, hp: 250, damage: 6, turnLimit: null, heavyHit },
      [BOSS]: {
        ...none,
        hp: 600,
        damage: 7,
        turnLimit: 12,
        heavyHit,
        secondPhase: { atHp: 300, armor: 7, armorBreakHits: 2 },
      },
    });
    const effects = [...skills, ...companions].map(({ id, combatEffects }) => [id, combatEffects]);
    expect(Object.fromEntries(effects)).toEqual({
      [SWIFT]: [{ type: 'extra_hit', every: 3, powerPercent: 40 }],
      [STEADY]: [
        { type: 'reduce_damage', percent: 15 },
        { type: 'counter', every: 3, damage: 12 },
      ],
      [LUCKY]: [{ type: 'add_crit', percent: 25 }],
      [BREATH]: [{ type: 'heal_at_battle_start', amount: 8 }],
      'skill.support.extra_hint': [],
      [REVIEW]: [{ type: 'add_attack', amount: 2 }],
      [LAN]: [{ type: 'heal_at_turn_start', every: 3, amount: 5 }],
      [NAM]: [{ type: 'increase_attack', percent: 6 }],
    });
    expect(CHAPTER.baseStats).toEqual({ maxHp: 100, attack: 44, critPercent: 10 });
  });
});

describe('T06-A QA03 inside a run', () => {
  /** A real arrival at the boss with swift writing, 48 attack, no criticals and no support attack. */
  function arrive(): StateIn<'battle'> {
    for (let seed = 0; seed < 50; seed += 1) {
      const newRun = newRunOf(seed, { attack: 48, critPercent: 0, companionId: null });
      const { final } = play(begin(newRun), student('never'), atBoss);
      if (!final.supportSkillIds.includes(REVIEW)) {
        expect(final.mainSkillIds).toEqual([SWIFT]);
        return mustBeIn(final, 'battle');
      }
    }
    throw new Error('Every seed picked quick review');
  }
  const arrival = arrive();

  // 40% of 48 is 19.2, 40% of 41 is 16.4.
  it.each([
    { before: 301, answered: false, extra: 19 },
    { before: 300, answered: false, extra: 16 },
    { before: 299, answered: false, extra: 16 },
    { before: 301, answered: true, extra: 19 },
    { before: 300, answered: true, extra: 19 },
    { before: 299, answered: true, extra: 19 },
  ])('T06-A boss at $before HP before the extra hit, answered $answered', ({ before, answered, extra }) => {
    const { phase } = arrival;
    for (const turn of [2, 5]) {
      // Edited save: only the boss HP and the turn, so the main hit of 48 lands exactly on `before`.
      const start: RunState = {
        ...arrival,
        hp: 100,
        phase: { ...phase, battle: { ...phase.battle, turn, enemyHp: before + 48 } },
      };
      const answer = () => {
        const opened = send(start, { type: 'open_question', level: 'A1' });
        return send(opened, decide(opened, policy()));
      };
      const { states } = play(answered ? answer() : start, student('never'));
      expect(checkBattles(states)).toBeGreaterThanOrEqual(4);

      const played = states.flatMap((state, index) => (index === 0 ? [] : lastEvents(state)));
      const hits = played.flatMap((event) => (event.type === 'enemy_damaged' ? [event] : []));
      expect(hits.slice(0, 2)).toMatchObject([
        { by: 'main_hit', damage: 48, brokeArmor: false, enemyHp: before },
        { by: 'extra_hit', damage: extra, brokeArmor: answered && before <= 300, enemyHp: before - extra },
      ]);
      const pageTurn = played.findIndex(({ type }) => type === 'enemy_phase_changed');
      expect(played[pageTurn - 1]).toBe(hits[before === 301 ? 1 : 0]);
      expect(played.filter(({ type }) => type === 'enemy_phase_changed')).toHaveLength(1);
      expect(hits.filter(({ brokeArmor }) => brokeArmor)).toHaveLength(answered ? 2 : 0);
    }
  });
});

describe('T06-A many runs against the plan', () => {
  it('T06-A QA08 every turn, page turn, armor break and ending matches, whenever the answer comes', () => {
    let turns = 0;
    const fullBreaks = new Map<Timing, number>();
    const seen = new Set<string>();

    for (let seed = 0; seed < 36; seed += 1) {
      for (const companionId of [LAN, NAM, null]) {
        // The variant picks the main skill and the support cards.
        for (const variant of [0, 1, 2]) {
          const newRun = newRunOf(seed, { companionId, attack: 44 + (seed % 9), maxHp: 60 + ((seed * 7) % 61) });
          const way = play(begin(newRun), student('never', variant), atBoss);
          turns += checkBattles(way.states);
          if (!atBoss(way.final)) {
            seen.add('lost before the boss');
            continue;
          }
          const ignored = play(way.final, student('never', variant)).final;
          for (const timing of TIMINGS) {
            const { states, commands, final } = play(way.final, student(timing, variant));
            turns += checkBattles(states);
            const events = states.flatMap((state, index) => (index === 0 ? [] : lastEvents(state)));
            const answeredAt = events.findIndex(({ type }) => type === 'armor_break_gained');
            const broken = events.filter((event) => event.type === 'enemy_damaged' && event.brokeArmor);

            const turned = events.findIndex(({ type }) => type === 'enemy_phase_changed');
            const pageTurns = events.filter(({ type }) => type === 'enemy_phase_changed');
            expect(pageTurns.length).toBeLessThanOrEqual(1);
            const hitsAfter = events
              .slice(Math.max(turned, answeredAt))
              .filter((event) => event.type === 'enemy_damaged' && event.by !== 'counter');
            const possible = turned >= 0 && answeredAt >= 0 ? Math.min(2, hitsAfter.length) : 0;
            expect(broken).toHaveLength(possible);
            if (answeredAt >= 0) {
              expect(events[answeredAt]).toEqual({ type: 'armor_break_gained', hits: 2 });
            }
            if (broken.length === 2) {
              fullBreaks.set(timing, (fullBreaks.get(timing) ?? 0) + 1);
            }

            const milk = eventsOfType(final, 'student_revived').length;
            expect(milk).toBeLessThanOrEqual(1);
            expect(eventsOfType(final, 'revive_offered')).toHaveLength(milk);
            expect(eventsOfType(final, 'reward_granted')).toHaveLength(1);
            for (const { outcome } of eventsOfType(final, 'battle_ended')) {
              seen.add(outcome);
            }

            // Same luck, so breaking armor never leaves the boss with more HP on the same turn.
            const totals = eventsOfType(ignored, 'battle_turn_played');
            eventsOfType(final, 'battle_turn_played').forEach(({ turn, enemyHp }, index) => {
              const other = totals[index];
              if (other?.turn === turn) {
                expect(enemyHp).toBeLessThanOrEqual(other.enemyHp);
              }
            });

            if (seed < 4) {
              // Every command sent twice, with the save written and read in between.
              const doubled = commands.flatMap((command) => [command, command]);
              const again = replay(
                { newRun, commands: [...way.commands, ...doubled] },
                { context: REAL_CONTEXT, between: throughJson },
              );
              expect(again.journal).toStrictEqual(final.journal);
              expect(again).toStrictEqual(final);
            }
          }
        }
      }
    }
    expect(turns).toBeGreaterThan(10_000);
    expect([...seen]).toEqual(expect.arrayContaining(['won', 'exhausted', 'out_of_turns']));
    // One hit is left on turn 12 (two with swift writing), so `last` is not always full.
    for (const timing of ['start', 'mid', 'page', 'last', 'revived'] as const) {
      expect([timing, fullBreaks.get(timing) ?? 0]).not.toEqual([timing, 0]);
    }
  }, 30_000);

  it('T06-A QA03 301, 300 and 299 HP before the extra hit also come up without an edited save', () => {
    const missing = new Set([301, 300, 299]);
    for (let seed = 0; seed < 6000 && missing.size > 0; seed += 1) {
      // Wider than the 44 to 52 of the plan, where 3000 seeds never gave 301 or 300. For example 299
      // damage takes 26 attack, 3 critical main hits and 1 critical extra hit: 6×26 + 3×39 + 10 + 16.
      const newRun = newRunOf(seed, { attack: 20 + (seed % 81), critPercent: 30, maxHp: 200 });
      const { states, final } = play(begin(newRun), student('start'));
      const reached = hpBeforeExtraHits(final).filter((hp) => missing.delete(hp));
      if (reached.length > 0) {
        checkBattles(states);
        expect(eventsOfType(final, 'enemy_phase_changed')).toHaveLength(1);
        expect(eventsOfType(final, 'enemy_damaged').filter(({ brokeArmor }) => brokeArmor)).toHaveLength(2);
      }
    }
    expect([...missing]).toEqual([]);
  }, 30_000);

  it('T06-A a wrong or skipped answer mid-battle changes nothing in the battle', () => {
    for (let seed = 0; seed < 20; seed += 1) {
      const { final: arrived } = play(begin(newRunOf(seed)), student('never', seed % 3), atBoss);
      const battleEvents = (state: RunState) =>
        state.journal.slice(arrived.journal.length).flatMap(({ action, events }) =>
          action?.type === 'play_battle_turn' ? events : [],
        );
      const ignored = battleEvents(play(arrived, student('never')).final);
      expect(battleEvents(play(arrived, student('page', 0, 'wrong')).final)).toEqual(ignored);
      const skips = (state: RunState): RunAction =>
        isIn(state, 'battle') && state.phase.opportunityId !== null && state.phase.battle.enemyPhase === 2
          ? { type: 'skip_question' }
          : student('never')(state);
      expect(battleEvents(play(arrived, skips).final)).toEqual(ignored);
    }
  });
});

describe('T06-A QA04 milk', () => {
  /** First run whose milk is offered on the given day. */
  function exhaustedOn(day: number): { state: StateIn<'revive'>; newRun: NewRun; commands: readonly RunCommand[] } {
    for (const attack of [44, 30, 20, 12]) {
      for (let maxHp = 6; maxHp <= 120; maxHp += 2) {
        for (let seed = 0; seed < 3; seed += 1) {
          const newRun = newRunOf(seed, { maxHp, attack, companionId: null });
          const { final, commands } = play(begin(newRun), student('never'), ({ phase }) => phase.kind === 'revive');
          if (final.day === day && isIn(final, 'revive')) {
            return { state: final, newRun, commands };
          }
        }
      }
    }
    throw new Error(`No milk on day ${String(day)}`);
  }

  // 3 coins per finished day, at most 24.
  it.each([
    [3, 6],
    [5, 12],
    [7, 18],
    [10, 24],
  ])('T06-A day %i: one milk, boss and question kept, or defeat with %i coins', (day, coins) => {
    const { state, newRun, commands } = exhaustedOn(day);
    const { battle, nodeId, opportunityId } = state.phase;
    expect(state).toMatchObject({ hp: 0, revived: false });
    expect(battle.enemyHp).toBeGreaterThan(0);
    expect(opportunityId).toBe(day === 10 ? 'c3.opportunity.boss' : null);

    // The app is closed while the milk is offered.
    const reopened = throughJson(state);
    expect(reopened).toStrictEqual(state);
    expect(replay({ newRun, commands }, { context: REAL_CONTEXT, between: throughJson })).toStrictEqual(state);
    const otherActions: RunAction[] = [
      { type: 'continue' },
      { type: 'play_battle_turn' },
      { type: 'open_question', level: 'A1' },
      { type: 'skip_question' },
      { type: 'answer_question', choiceId: 'x' },
    ];
    expect(new Set(otherActions.map((action) => code(reopened, action)))).toEqual(new Set(['action_not_allowed']));

    const command = commandFor(state, { type: 'revive' });
    const revived = unwrap(applyCommand(REAL_CONTEXT, reopened, command));
    const hp = state.maxHp / 2;
    expect(revived.events).toEqual([{ type: 'student_revived', hp }]);
    expect(revived.state).toMatchObject({ hp, revived: true, rng: state.rng });
    expect(revived.state.phase).toEqual({ kind: 'battle', nodeId, battle, opportunityId, question: null });
    let repeated = revived.state;
    for (let i = 0; i < 100; i += 1) {
      const again = unwrap(applyCommand(REAL_CONTEXT, repeated, command));
      expect([again.duplicate, again.events.length]).toEqual([true, 0]);
      repeated = again.state;
    }
    expect(repeated).toStrictEqual(revived.state);
    expect(code(revived.state, { type: 'revive' })).toBe('action_not_allowed');
    expect(code(revived.state, { type: 'accept_defeat' })).toBe('action_not_allowed');

    // The next exhaustion ends the run, in this battle or in a later one.
    const { final, states } = play(revived.state, student('never'));
    checkBattles(states);
    expect(eventsOfType(final, 'revive_offered')).toHaveLength(1);

    const declined = send(state, { type: 'accept_defeat' });
    expect(declined).toMatchObject({
      hp: 0,
      revived: false,
      phase: { kind: 'finished', result: 'lost' },
      reward: { kind: 'defeat', coins, itemId: null },
    });
    expect(lastEvents(declined).map(({ type }) => type)).toEqual(['battle_ended', 'reward_granted', 'run_finished']);
    expect(lastEvents(declined)[0]).toMatchObject({ outcome: 'exhausted' });
    expect(code(declined, { type: 'revive' })).toBe('run_finished');
  });

  it('T06-A QA04 milk on turn 11 gives one last turn, with the question still open for use', () => {
    /** Arrives with 83 to 89 HP: the boss deals 82 in ten turns and 89 in eleven. */
    function exhaustedOnTurn11(): StateIn<'revive'> {
      for (let maxHp = 90; maxHp <= 150; maxHp += 2) {
        for (let seed = 0; seed < 5; seed += 1) {
          const newRun = newRunOf(seed, { maxHp, attack: 40, critPercent: 0, companionId: null });
          // Variant 2 takes lucky guess, which changes neither HP nor damage taken.
          const { final } = play(begin(newRun), student('never', 2), (state) => state.phase.kind === 'revive');
          if (isIn(final, 'revive') && final.day === 10 && final.phase.battle.turn === 11) {
            return final;
          }
        }
      }
      throw new Error('No milk on turn 11');
    }
    const state = exhaustedOnTurn11();
    const half = state.maxHp / 2;
    const revived = send(state, { type: 'revive' });
    const { enemyHp } = state.phase.battle;

    const ignored = send(revived, { type: 'play_battle_turn' });
    expect(ignored).toMatchObject({ hp: half - 11, phase: { kind: 'finished', result: 'lost' } });
    expect(lastEvents(ignored)).toContainEqual({ type: 'battle_ended', enemyId: BOSS, outcome: 'out_of_turns' });

    // Opens the question, closes the app, reopens and answers.
    const opened = send(revived, { type: 'open_question', level: 'A2' });
    const reopened = throughJson(opened);
    expect(reopened).toStrictEqual(opened);
    expect(code(reopened, { type: 'play_battle_turn' })).toBe('action_not_allowed');
    expect(code(reopened, { type: 'open_question', level: 'A1' })).toBe('action_not_allowed');
    const { question } = mustBeIn(reopened, 'battle').phase;
    const answered = send(reopened, { type: 'answer_question', choiceId: `${question?.questionId ?? ''}.right` });
    expect(answered).toMatchObject({ hp: half, phase: { battle: { turn: 11, enemyHp, armorBreakHits: 2 } } });
    const last = send(answered, { type: 'play_battle_turn' });
    expect(checkBattles([answered, last])).toBe(1);
    expect(last.phase.kind).not.toBe('battle');
    expect(eventsOfType(last, 'revive_offered')).toHaveLength(1);
  });

  it('T06-A QA04 exhausted on turn 12 ends the run although the milk is unused', () => {
    const { final } = play(begin(newRunOf(1, { companionId: null })), student('never'), atBoss);
    const { phase } = mustBeIn(final, 'battle');
    // Edited save: the last turn, with less HP than the heavy hit of 11.
    const start: RunState = { ...final, hp: 5, phase: { ...phase, battle: { ...phase.battle, turn: 11 } } };
    const lost = send(start, { type: 'play_battle_turn' });
    expect(checkBattles([start, lost])).toBe(1);
    expect(lost).toMatchObject({ hp: 0, revived: false, phase: { kind: 'finished', result: 'lost' } });
    expect(eventsOfType(lost, 'revive_offered')).toEqual([]);
  });
});

describe('T06-B test:balance command', () => {
  const root = fileURLToPath(new URL('../../', import.meta.url));

  /** Runs the command in a copy outside the repo, after an optional change to one file. */
  async function runCopy(edit?: { file: string; from: string; to: string }) {
    const dir = mkdtempSync(join(tmpdir(), 'mkt-balance-'));
    try {
      for (const path of ['tools/balance', 'packages/core', 'packages/content']) {
        cpSync(join(root, path), join(dir, path), {
          recursive: true,
          filter: (source) => basename(source) !== 'node_modules',
        });
      }
      writeFileSync(join(dir, 'package.json'), '{ "type": "module" }');
      mkdirSync(join(dir, 'node_modules/@mkt'), { recursive: true });
      for (const name of ['core', 'content']) {
        symlinkSync(join(dir, 'packages', name), join(dir, 'node_modules/@mkt', name));
      }
      symlinkSync(join(root, 'node_modules/zod'), join(dir, 'node_modules/zod'));
      if (edit) {
        const file = join(dir, edit.file);
        const text = readFileSync(file, 'utf8');
        expect(text.split(edit.from)).toHaveLength(2);
        writeFileSync(file, text.replace(edit.from, edit.to));
      }
      return await new Promise<{ status: number | null; output: string }>((resolve, reject) => {
        const child = spawn(process.execPath, [join(dir, 'tools/balance/run.ts')], { cwd: dir });
        let output = '';
        const collect = (chunk: Buffer) => {
          output += chunk.toString();
        };
        child.stdout.on('data', collect);
        child.stderr.on('data', collect);
        child.on('error', reject);
        child.on('close', (status) => {
          resolve({ status, output });
        });
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  it('T06-B passes on an intact copy, fails on altered data or a wrong rule', async () => {
    const [intact, data, rule] = await Promise.all([
      runCopy(),
      runCopy({ file: 'packages/content/data/catalog.json', from: '"armor": 7', to: '"armor": 8' }),
      // The armor break is wrongly spent on hits before the page turn.
      runCopy({
        file: 'packages/core/src/combat/battle.ts',
        from: 'battle.enemyPhase === 2 && battle.armorBreakHits > 0',
        to: 'battle.armorBreakHits > 0',
      }),
    ]);
    expect(intact.output).toContain('120000 trận');
    expect(intact.output).not.toContain('LỖI');
    expect(intact.status).toBe(0);
    for (const { status, output } of [data, rule]) {
      expect(output).toContain('trận lệch đối chứng');
      expect(output).toContain('Seed đầu tiên bị lệch');
      expect(status).toBe(1);
    }
  }, 60_000);
});
