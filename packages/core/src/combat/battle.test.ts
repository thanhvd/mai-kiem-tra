import { describe, expect, it } from 'vitest';
import type { DayNode } from '../chapter/definition.ts';
import type { Result } from '../result.ts';
import { createRng, nextRandom } from '../run/rng.ts';
import { applyCommand, createRun } from '../run/run.ts';
import type {
  BattleEvent,
  BattlePlayer,
  BattleState,
  CommandResult,
  NewRun,
  RunAction,
  RunCommand,
  RunContext,
  RunError,
  RunState,
} from '../run/types.ts';
import { createBattleRules } from './battle.ts';
import type { CombatData } from './definition.ts';

/* Typed in from plan section 05. Every expected number below was worked out by hand. */
const COMBAT: CombatData = {
  enemies: [
    { id: 'paper', hp: 96, damage: 4, turnLimit: null },
    { id: 'homework', hp: 144, damage: 5, turnLimit: null, shield: { turn: 2, amount: 12 } },
    { id: 'bell', hp: 250, damage: 6, turnLimit: null, heavyHit: { every: 3, bonusDamage: 4 } },
    {
      id: 'boss',
      hp: 600,
      damage: 7,
      turnLimit: 12,
      heavyHit: { every: 3, bonusDamage: 4 },
      secondPhase: { atHp: 300, armor: 7, armorBreakHits: 2 },
    },
  ],
  skills: [
    { id: 'swift', combatEffects: [{ type: 'extra_hit', every: 3, powerPercent: 40 }] },
    {
      id: 'steady',
      combatEffects: [
        { type: 'reduce_damage', percent: 15 },
        { type: 'counter', every: 3, damage: 12 },
      ],
    },
    { id: 'lucky', combatEffects: [{ type: 'add_crit', percent: 25 }] },
    { id: 'breath', combatEffects: [{ type: 'heal_at_battle_start', amount: 8 }] },
    { id: 'review', combatEffects: [{ type: 'add_attack', amount: 2 }] },
  ],
  companions: [
    { id: 'lan', combatEffects: [{ type: 'heal_at_turn_start', every: 3, amount: 5 }] },
    { id: 'nam', combatEffects: [{ type: 'increase_attack', percent: 6 }] },
  ],
};
const rules = createBattleRules(deepFreeze(COMBAT));

/** Never critical unless a test says so, which makes every hit predictable. */
const student = (overrides: Partial<BattlePlayer> = {}): BattlePlayer => ({
  hp: 100,
  maxHp: 100,
  attack: 48,
  critPercent: 0,
  skillIds: [],
  companionId: null,
  ...overrides,
});

const boss = (overrides: Partial<BattleState> = {}): BattleState => ({
  enemyId: 'boss',
  turn: 0,
  turnLimit: 12,
  enemyHp: 600,
  enemyPhase: 1,
  shield: 0,
  armorBreakHits: 0,
  ...overrides,
});
const against = (enemyId: string, enemyHp: number, turn = 0) => boss({ enemyId, enemyHp, turn, turnLimit: null });

const playTurn = (battle: BattleState, player: BattlePlayer, seed = 0) =>
  deepFreeze(rules.playTurn(deepFreeze(battle), deepFreeze(player), deepFreeze(createRng(seed))));

const hits = (events: readonly BattleEvent[]) =>
  events.flatMap((event) => (event.type === 'enemy_damaged' ? [[event.by, event.damage, event.enemyHp]] : []));
const phaseChanges = (events: readonly BattleEvent[]) =>
  events.filter(({ type }) => type === 'enemy_phase_changed').length;

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

/** Plays turns in a row, carrying HP and random state over. */
function playTurns(battle: BattleState, player: BattlePlayer, count: number) {
  let state = { battle, hp: player.hp, rng: createRng(0) };
  const events: BattleEvent[] = [];
  let outcome = 'ongoing';
  for (let i = 0; i < count && outcome === 'ongoing'; i += 1) {
    const result = rules.playTurn(state.battle, { ...player, hp: state.hp }, state.rng);
    state = result;
    ({ outcome } = result);
    events.push(...result.events);
  }
  return { ...state, events, outcome };
}

describe('T06-A page turn and armor', () => {
  // The main hit of turn 3 takes 48, the extra hit 40% of the attack.
  it.each([
    { before: 301, armorBreakHits: 0, extra: 19, left: 282, breaksLeft: 0, order: ['main', 'extra', 'phase'] },
    { before: 300, armorBreakHits: 0, extra: 16, left: 284, breaksLeft: 0, order: ['main', 'phase', 'extra'] },
    { before: 299, armorBreakHits: 0, extra: 16, left: 283, breaksLeft: 0, order: ['main', 'phase', 'extra'] },
    { before: 301, armorBreakHits: 2, extra: 19, left: 282, breaksLeft: 2, order: ['main', 'extra', 'phase'] },
    { before: 300, armorBreakHits: 2, extra: 19, left: 281, breaksLeft: 1, order: ['main', 'phase', 'extra'] },
    { before: 299, armorBreakHits: 2, extra: 19, left: 280, breaksLeft: 1, order: ['main', 'phase', 'extra'] },
  ])(
    'T06-A boss at $before HP before the extra hit, $armorBreakHits armor breaks',
    ({ before, armorBreakHits, extra, left, breaksLeft, order }) => {
      const { battle, events } = playTurn(
        boss({ turn: 2, enemyHp: before + 48, armorBreakHits }),
        student({ skillIds: ['swift'] }),
      );
      expect(hits(events)).toEqual([
        ['main_hit', 48, before],
        ['extra_hit', extra, left],
      ]);
      const names: Partial<Record<BattleEvent['type'], string>> = { enemy_phase_changed: 'phase' };
      const seen = events.flatMap((event) =>
        event.type === 'enemy_damaged' ? [event.by.replace('_hit', '')] : (names[event.type] ?? []),
      );
      expect(seen).toEqual(order);
      expect(events).toContainEqual({ type: 'enemy_phase_changed', armor: 7 });
      expect(battle).toMatchObject({ enemyHp: left, enemyPhase: 2, armorBreakHits: breaksLeft });
    },
  );

  it('T06-A turns the page at 300 HP after a hit of 1, so the extra hit meets armor', () => {
    const { battle, events } = playTurn(
      boss({ turn: 2, enemyHp: 301 }),
      student({ attack: 1, skillIds: ['swift'] }),
    );
    expect(hits(events)).toEqual([
      ['main_hit', 1, 300],
      ['extra_hit', 1, 299],
    ]);
    expect(events[2]).toEqual({ type: 'enemy_phase_changed', armor: 7 });
    expect(battle.enemyPhase).toBe(2);
  });

  it('T06-A spends the armor break on exactly two hits of phase 2, none in phase 1', () => {
    const { events, battle } = playTurns(
      boss({ turn: 2, enemyHp: 349, armorBreakHits: 2 }),
      student({ skillIds: ['swift'] }),
      4,
    );
    const seen = events.flatMap((event) =>
      event.type === 'enemy_damaged' ? [[event.by, event.damage, event.brokeArmor]] : [],
    );
    expect(seen).toEqual([
      ['main_hit', 48, false],
      ['extra_hit', 19, false],
      ['main_hit', 48, true],
      ['main_hit', 48, true],
      ['main_hit', 41, false],
      ['extra_hit', 16, false],
    ]);
    expect(battle).toMatchObject({ turn: 6, enemyHp: 129, armorBreakHits: 0 });
    expect(phaseChanges(events)).toBe(1);
  });

  it('T06-A counts the main and the extra hit of one turn as two', () => {
    const start = boss({ turn: 5, enemyHp: 250, enemyPhase: 2, armorBreakHits: 2 });
    const { events, battle } = playTurns(start, student({ skillIds: ['swift'] }), 2);
    expect(hits(events)).toEqual([
      ['main_hit', 48, 202],
      ['extra_hit', 19, 183],
      ['main_hit', 41, 142],
    ]);
    expect(battle.armorBreakHits).toBe(0);
  });

  it('T06-A counter ignores armor, spends no break and can turn the page', () => {
    const player = student({ skillIds: ['steady'] });
    const turning = playTurn(boss({ turn: 2, enemyHp: 349, armorBreakHits: 2 }), player);
    expect(hits(turning.events)).toEqual([
      ['main_hit', 48, 301],
      ['counter', 12, 289],
    ]);
    expect(turning.battle).toMatchObject({ enemyPhase: 2, armorBreakHits: 2 });
    expect(phaseChanges(turning.events)).toBe(1);

    const later = playTurn(boss({ turn: 5, enemyHp: 200, enemyPhase: 2, armorBreakHits: 2 }), player);
    expect(hits(later.events)).toEqual([
      ['main_hit', 48, 152],
      ['counter', 12, 140],
    ]);
    expect(later.battle.armorBreakHits).toBe(1);
  });

  it('T06-A whole boss battle with swift writing and Lan matches the hand calculation', () => {
    const { events, battle, hp, outcome, rng } = playTurns(
      boss(),
      student({ skillIds: ['swift'], companionId: 'lan' }),
      12,
    );
    expect(hits(events).map(([, , enemyHp]) => enemyHp)).toEqual([
      552, 504, 456, 437, 389, 341, 293, 277, 236, 195, 154, 138, 97, 56, 15, 0,
    ]);
    expect(events.flatMap((event) => (event.type === 'student_damaged' ? [event.hp] : []))).toEqual([
      93, 86, 80, 73, 66, 60, 53, 46, 40, 33, 26,
    ]);
    expect([battle.turn, hp, outcome, rng.step]).toEqual([12, 31, 'won', 16]);
    expect(phaseChanges(events)).toBe(1);
  });
});

describe('damage', () => {
  const firstHit = (player: Partial<BattlePlayer>, battle = boss()) =>
    hits(playTurn(battle, student(player)).events)[0]?.[1];

  it('takes 48 in phase 1, 41 through armor, and rounds a half up', () => {
    const phase2 = boss({ enemyHp: 300, enemyPhase: 2 });
    expect(firstHit({})).toBe(48);
    expect(firstHit({}, phase2)).toBe(41);
    expect(firstHit({ critPercent: 100 })).toBe(72);
    // 41 × 1.5 = 61.5 and 45 × 1.5 = 67.5
    expect(firstHit({ critPercent: 100 }, phase2)).toBe(62);
    expect(firstHit({ critPercent: 100, attack: 45 })).toBe(68);
  });

  it('multiplies critical and extra hit before rounding once', () => {
    // 48 × 1.5 × 0.4 = 28.8
    const { events } = playTurn(boss({ turn: 2 }), student({ critPercent: 100, skillIds: ['swift'] }));
    expect(hits(events).map(([, damage]) => damage)).toEqual([72, 29]);
  });

  it.each([1, 3, 7, 8])('is at least 1 with %i attack against armor', (attack) => {
    expect(firstHit({ attack }, boss({ enemyHp: 300, enemyPhase: 2 }))).toBe(1);
  });

  it.each([
    [44, [], 47],
    [48, [], 51],
    [52, [], 55],
    // 25 × 1.06 = 26.5
    [25, [], 27],
    // (40 + 2) × 1.06 = 44.52. Rounding before the card would give 44.
    [40, ['review'], 45],
    [44, ['review', 'review'], 51],
  ])('Nam: %i attack with %j gives %i', (attack, skillIds, expected) => {
    expect(firstHit({ attack, skillIds, companionId: 'nam' })).toBe(expected);
  });

  it('adds 25 points of critical chance with lucky guess', () => {
    // The first number after state 0 is 1013904223 / 2^32 = 0.236.
    const critical = (skillIds: string[]) => playTurn(boss(), student({ critPercent: 10, skillIds })).events[1];
    expect(critical([])).toMatchObject({ damage: 48, critical: false });
    expect(critical(['lucky'])).toMatchObject({ damage: 72, critical: true });
  });

  it('draws once per hit of the student and never for anything else', () => {
    const steps = (turn: number, skillId: string) =>
      playTurn(boss({ turn }), student({ skillIds: [skillId], companionId: 'lan' })).rng;
    const first = nextRandom(createRng(0)).rng;
    expect(steps(2, 'swift')).toEqual(nextRandom(first).rng);
    expect(steps(1, 'swift')).toEqual(first);
    expect(steps(2, 'steady')).toEqual(first);
  });
});

describe('order inside a turn', () => {
  it('heals, hits, takes the heavy hit, then counters', () => {
    const { events, hp, outcome } = playTurn(
      boss({ turn: 2 }),
      student({ hp: 50, skillIds: ['steady'], companionId: 'lan' }),
    );
    expect(events).toEqual([
      { type: 'battle_turn_started', turn: 3 },
      { type: 'student_healed', sourceId: 'lan', amount: 5, hp: 55 },
      { type: 'enemy_damaged', by: 'main_hit', damage: 48, absorbed: 0, critical: false, brokeArmor: false, enemyHp: 552 },
      { type: 'student_damaged', damage: 9, heavy: true, hp: 46 },
      { type: 'enemy_damaged', by: 'counter', damage: 12, absorbed: 0, critical: false, brokeArmor: false, enemyHp: 540 },
    ]);
    expect([hp, outcome]).toEqual([46, 'ongoing']);
  });

  it('caps the healing of Lan and stays silent when nothing is gained', () => {
    const lan = (hp: number, turn = 2) => playTurn(boss({ turn }), student({ hp, companionId: 'lan' }));
    expect(lan(97).events[1]).toEqual({ type: 'student_healed', sourceId: 'lan', amount: 3, hp: 100 });
    expect(lan(97).hp).toBe(89);
    expect(lan(100).events.map(({ type }) => type)).not.toContain('student_healed');
    expect(lan(50, 3).events.map(({ type }) => type)).not.toContain('student_healed');
  });

  it.each([
    [1, [], 7],
    [3, [], 11],
    [1, ['steady'], 6],
    [3, ['steady'], 9],
  ])('boss damage on turn %i with %j is %i', (turn, skillIds, damage) => {
    const { hp } = playTurn(boss({ turn: turn - 1 }), student({ skillIds }));
    expect(hp).toBe(100 - damage);
  });

  it('stops as soon as a hit wins, before the extra hit, the enemy and any page turn', () => {
    const player = student({ hp: 1, skillIds: ['swift'] });
    const { events, hp, outcome, rng } = playTurn(boss({ turn: 2, enemyHp: 40 }), player);
    expect(events.map(({ type }) => type)).toEqual(['battle_turn_started', 'enemy_damaged']);
    expect([hp, outcome, rng.step]).toEqual([1, 'won', 1]);

    // The main hit turns the page at 16 HP, so the extra hit is worth 16.
    const byExtra = playTurn(boss({ turn: 2, enemyHp: 64 }), player);
    expect([byExtra.hp, byExtra.outcome, byExtra.rng.step]).toEqual([1, 'won', 2]);
  });

  it('can win with the counter', () => {
    const { events, outcome } = playTurn(
      boss({ turn: 2, enemyHp: 53, enemyPhase: 2 }),
      student({ skillIds: ['steady'] }),
    );
    expect(hits(events)).toEqual([
      ['main_hit', 41, 12],
      ['counter', 12, 0],
    ]);
    expect(outcome).toBe('won');
  });

  it.each([9, 5])('at 0 HP the student does not counter, from %i HP', (hp) => {
    const { events, ...result } = playTurn(boss({ turn: 2 }), student({ hp, skillIds: ['steady'] }));
    expect(result).toMatchObject({ hp: 0, outcome: 'exhausted' });
    expect(events.at(-1)).toEqual({ type: 'student_damaged', damage: 9, heavy: true, hp: 0 });
  });

  it('ends on turn 12 without a counter', () => {
    const last = (player: Partial<BattlePlayer>, enemyHp = 200) =>
      playTurn(boss({ turn: 11, enemyHp, enemyPhase: 2 }), student({ skillIds: ['steady'], ...player }));
    const { events, hp, outcome } = last({});
    expect(hits(events)).toEqual([['main_hit', 41, 159]]);
    expect([hp, outcome]).toEqual([91, 'out_of_turns']);
    expect(last({ hp: 9 }).outcome).toBe('exhausted');
    expect(last({}, 41).outcome).toBe('won');
  });
});

describe('shield and battle start', () => {
  it('raises the shield on turn 2 and absorbs before HP', () => {
    const { events, battle } = playTurns(against('homework', 144), student({ attack: 44 }), 2);
    expect(events).toContainEqual({ type: 'enemy_shielded', shield: 12 });
    expect(hits(events)).toEqual([
      ['main_hit', 44, 100],
      ['main_hit', 44, 68],
    ]);
    expect(events).toContainEqual(expect.objectContaining({ damage: 44, absorbed: 12, enemyHp: 68 }));
    expect(battle.shield).toBe(0);
  });

  it('keeps what is left of the shield for the next hits', () => {
    const { events } = playTurns(against('homework', 144, 1), student({ attack: 5 }), 3);
    const seen = events.flatMap((event) =>
      event.type === 'enemy_damaged' ? [[event.absorbed, event.enemyHp]] : [],
    );
    expect(seen).toEqual([
      [5, 144],
      [5, 144],
      [2, 141],
    ]);
  });

  it('starts fresh and heals once per copy of deep breath', () => {
    expect(rules.start('boss', student({ hp: 90, skillIds: ['breath', 'breath'] }))).toEqual({
      battle: boss(),
      hp: 100,
      events: [
        { type: 'student_healed', sourceId: 'breath', amount: 8, hp: 98 },
        { type: 'student_healed', sourceId: 'breath', amount: 2, hp: 100 },
      ],
    });
  });

  it('refuses unknown enemies, skills and companions', () => {
    expect(rules.start('nobody', student())).toBeNull();
    expect(rules.start('boss', student({ skillIds: ['nothing'] }))).toBeNull();
    expect(rules.start('boss', student({ companionId: 'nobody' }))).toBeNull();
  });
});

describe('battles inside a run', () => {
  const fight = (id: string, enemyId: string, next: string): DayNode => ({
    id,
    kind: 'battle',
    enemyId,
    opportunity:
      enemyId === 'boss'
        ? { id: 'boss.question', context: 'boss', objectives: { A1: 'a1', A2: 'a2' } }
        : undefined,
    next,
  });
  const contextOf = (...nodes: DayNode[]): RunContext =>
    deepFreeze({
      contentVersion: '1.0.0',
      chapter: {
        id: 'c9',
        titleKey: 't',
        dayCount: 1,
        baseStats: { maxHp: 100, attack: 44, critPercent: 10 },
        flags: [],
        requiredFlags: [],
        xpRules: { perDay: 10, supportCardAt: [], rerollAt: 1000, supportSkillIds: [] },
        rewards: { firstClearCoins: 150, replayCoins: 50 },
        pools: [],
        days: [
          {
            id: 'd1',
            day: 1,
            titleKey: 't',
            locationId: 'l',
            entry: nodes[0]?.id ?? '',
            nodes: [...nodes, { id: 'end', kind: 'end_chapter', textKey: 't' }],
          },
        ],
      },
      questions: [
        { id: 'q1', rev: 1, contexts: ['boss'], objectiveId: 'a1', choiceIds: ['yes', 'no'], correctChoiceIds: ['yes'] },
      ],
      battleRules: rules,
    });
  const bossContext = contextOf(fight('fight', 'boss', 'end'));

  const unwrap = (result: Result<CommandResult, RunError>): CommandResult => {
    if (!result.ok) {
      throw new Error(`${result.error.code}: ${result.error.detail}`);
    }
    return deepFreeze(result.value);
  };
  const begin = (context: RunContext, overrides: Partial<NewRun> = {}): RunState =>
    unwrap(
      createRun(context, {
        runId: 'run',
        seed: 7,
        commandId: 'cmd-0',
        at: 0,
        maxHp: 100,
        attack: 10,
        critPercent: 0,
        companionId: null,
        firstClear: true,
        ...overrides,
      }),
    ).state;
  const commandFor = (state: RunState, action: RunAction): RunCommand => ({
    runId: 'run',
    commandId: `cmd-${state.revision + 1}`,
    expectedRevision: state.revision,
    at: 0,
    action,
  });
  const send = (context: RunContext, state: RunState, action: RunAction) =>
    applyCommand(context, state, commandFor(state, action));
  const hit: RunAction = { type: 'play_battle_turn' };
  const playUntilStopped = (context: RunContext, start: RunState): RunState => {
    let state = start;
    while (state.phase.kind === 'battle') {
      state = unwrap(send(context, state, hit)).state;
    }
    return state;
  };
  const eventTypes = (state: RunState) => state.journal.flatMap(({ events }) => events.map(({ type }) => type));

  it('T06-A gives two armor breaks once when the same answer is sent twice', () => {
    const opened = unwrap(send(bossContext, begin(bossContext), { type: 'open_question', level: 'A1' })).state;
    const command = commandFor(opened, { type: 'answer_question', choiceId: 'yes' });
    const once = unwrap(applyCommand(bossContext, opened, command));
    expect(once.events.at(-1)).toEqual({ type: 'armor_break_gained', hits: 2 });
    const twice = unwrap(applyCommand(bossContext, once.state, command));
    expect(twice).toEqual({ state: once.state, events: [], duplicate: true });
    expect(twice.state.phase).toMatchObject({ battle: { armorBreakHits: 2 }, opportunityId: null });
    const asNew = { ...command, commandId: 'other' };
    expect(applyCommand(bossContext, once.state, asNew)).toMatchObject({ error: { code: 'stale_revision' } });
    expect(send(bossContext, once.state, command.action)).toMatchObject({ error: { code: 'action_not_allowed' } });
  });

  it('QA04 revives at 0 HP on turn 11, then runs out of turns on turn 12', () => {
    // The boss deals 82 in ten turns and 89 in eleven.
    const tired = playUntilStopped(bossContext, begin(bossContext, { maxHp: 85 }));
    expect(tired).toMatchObject({ hp: 0, phase: { kind: 'revive', battle: { turn: 11, enemyHp: 490 } } });
    const revived = unwrap(send(bossContext, tired, { type: 'revive' })).state;
    expect(revived).toMatchObject({ hp: 43, revived: true, phase: { kind: 'battle', battle: { turn: 11, enemyHp: 490 } } });
    const { state, events } = unwrap(send(bossContext, revived, hit));
    expect(state).toMatchObject({ hp: 32, phase: { kind: 'finished', result: 'lost' } });
    expect(events.map(({ type }) => type)).toEqual([
      'battle_turn_started',
      'enemy_damaged',
      'student_damaged',
      'battle_turn_played',
      'battle_ended',
      'reward_granted',
      'run_finished',
    ]);
    expect(events).toContainEqual({ type: 'battle_ended', enemyId: 'boss', outcome: 'out_of_turns' });
  });

  it.each([
    [101, 'out_of_turns'],
    [100, 'exhausted'],
  ])('T06-A never offers milk on turn 12, with %i HP the reason is %s', (maxHp, outcome) => {
    const state = playUntilStopped(bossContext, begin(bossContext, { maxHp }));
    expect(state).toMatchObject({ revived: false, phase: { kind: 'finished', result: 'lost' } });
    expect(state.journal.at(-1)?.events).toContainEqual({ type: 'battle_ended', enemyId: 'boss', outcome });
    expect(eventTypes(state)).not.toContain('revive_offered');
  });

  it('gives one milk per chapter, not one per battle', () => {
    const context = contextOf(fight('one', 'paper', 'two'), fight('two', 'paper', 'end'));
    const tired = playUntilStopped(context, begin(context, { maxHp: 4, attack: 50 }));
    expect(tired.phase).toMatchObject({ kind: 'revive', nodeId: 'one' });
    const second = unwrap(send(context, unwrap(send(context, tired, { type: 'revive' })).state, hit)).state;
    expect(second).toMatchObject({ hp: 2, phase: { kind: 'battle', nodeId: 'two' } });
    const lost = playUntilStopped(context, second);
    expect(lost.phase).toEqual({ kind: 'finished', result: 'lost' });
    expect(eventTypes(lost).filter((type) => type === 'revive_offered')).toHaveLength(1);
  });

  it('survives JSON at every revision of a boss battle and continues the same way', () => {
    const context = contextOf(
      { id: 'skill', kind: 'skill_pick', textKey: 't', skillIds: ['swift', 'steady', 'lucky'], next: 'fight' },
      fight('fight', 'boss', 'end'),
    );
    const decide = ({ phase }: RunState, skillId: string): RunAction => {
      switch (phase.kind) {
        case 'skill_pick':
          return { type: 'pick_skill', skillId };
        case 'revive':
          return { type: 'revive' };
        case 'battle':
          if (phase.question) {
            return { type: 'answer_question', choiceId: 'yes' };
          }
          return phase.battle.enemyPhase === 2 && phase.opportunityId !== null
            ? { type: 'open_question', level: 'A1' }
            : hit;
        default:
          return { type: 'continue' };
      }
    };
    for (const skillId of ['swift', 'steady', 'lucky']) {
      const states = [begin(context, { maxHp: 50, attack: 46, critPercent: 10, companionId: 'lan' })];
      const commands: RunCommand[] = [];
      for (let state = states[0]; state && state.phase.kind !== 'finished'; state = states.at(-1)) {
        const command = commandFor(state, decide(state, skillId));
        commands.push(command);
        states.push(unwrap(applyCommand(context, state, command)).state);
      }
      const final = states.at(-1);
      expect(final && eventTypes(final)).toEqual(
        expect.arrayContaining(['armor_break_gained', 'enemy_phase_changed', 'revive_offered']),
      );
      states.forEach((state, revision) => {
        const restored = JSON.parse(JSON.stringify(state)) as RunState;
        expect(restored).toStrictEqual(state);
        const resumed = commands
          .slice(revision)
          .reduce((current, command) => unwrap(applyCommand(context, current, command)).state, restored);
        expect(resumed).toStrictEqual(final);
      });
    }
  });
});
