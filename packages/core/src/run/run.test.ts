import { describe, expect, it } from 'vitest';
import type { CardPool, ChapterDefinition, DayNode, Effect, EnglishOpportunity, EventCard } from '../chapter/definition.ts';
import type { Result } from '../result.ts';
import { nextRandom } from './rng.ts';
import { applyCommand, createRun } from './run.ts';
import type {
  BattleRules,
  CommandResult,
  NewRun,
  Question,
  RunAction,
  RunContext,
  RunError,
  RunState,
} from './types.ts';

/*
 * TEST FIXTURE, not game rules. Two hits beat any enemy, each hit costs the student 1 to 5 HP.
 * 'enemy.deadly' wins on its only turn, 'enemy.tiring' brings the student to 0 HP on turn 1.
 * The real rules are tested in ../combat/battle.test.ts.
 */
const fixtureBattleRules: BattleRules = {
  start: (enemyId, { hp }) =>
    enemyId === 'enemy.unknown'
      ? null
      : {
          battle: {
            enemyId,
            turn: 0,
            turnLimit: enemyId === 'enemy.deadly' ? 1 : null,
            enemyHp: 2,
            enemyPhase: 1,
            shield: 0,
            armorBreakHits: 0,
          },
          hp,
          events: [],
        },
  playTurn: (battle, player, rng) => {
    const next = { ...battle, turn: battle.turn + 1 };
    if (battle.enemyId === 'enemy.deadly') {
      return { battle: next, hp: 0, rng, events: [], outcome: 'exhausted' };
    }
    const draw = nextRandom(rng);
    const enemyHp = battle.enemyHp - 1;
    if (battle.enemyId === 'enemy.tiring' && next.turn === 1) {
      return { battle: { ...next, enemyHp }, hp: 0, rng: draw.rng, events: [], outcome: 'exhausted' };
    }
    return {
      battle: { ...next, enemyHp },
      hp: player.hp - 1 - Math.floor(draw.value * 5),
      rng: draw.rng,
      events: [],
      outcome: enemyHp === 0 ? 'won' : 'ongoing',
    };
  },
  breakArmor: (battle) => ({ ...battle, armorBreakHits: 2 }),
};

const story = (id: string, next: string, effects: readonly Effect[] = []): DayNode => ({
  id,
  kind: 'story',
  textKey: `${id}.text`,
  variants: [],
  effects,
  next,
});
const draw = (id: string, next: string): DayNode => ({ id, kind: 'draw', poolId: 'pool', next });
const english = (id: string, next: string, onCorrect: readonly Effect[] = []): DayNode => ({
  id,
  kind: 'english',
  textKey: `${id}.text`,
  opportunity: { id: `${id}.opportunity`, context: 'school', objectives: { A1: 'obj.a1', A2: 'obj.a2' } },
  onCorrect,
  next,
});
const battle = (id: string, next: string, enemyId = 'enemy.paper', opportunity?: EnglishOpportunity): DayNode => ({
  id,
  kind: 'battle',
  enemyId,
  opportunity,
  next,
});
const bossOpportunity: EnglishOpportunity = {
  id: 'boss.opportunity',
  context: 'library',
  objectives: { A1: 'obj.a1', A2: 'obj.a2' },
};
const endDay: DayNode = { id: 'end', kind: 'end_day', textKey: 'end.text' };
const endChapter: DayNode = { id: 'end', kind: 'end_chapter', textKey: 'end.text' };

const card = (id: string): EventCard => ({
  id,
  locationId: 'yard',
  weight: 1,
  textKey: `${id}.text`,
  options: [
    { id: `${id}.help`, labelKey: 'l', resultKey: `${id}.help.result`, effects: [{ type: 'set_flag', flagId: 'helped' }] },
    { id: `${id}.rest`, labelKey: 'l', resultKey: `${id}.rest.result`, effects: [{ type: 'heal', amount: 8 }] },
  ],
});
const pool: CardPool = { id: 'pool', cards: ['a', 'b', 'c', 'd'].map(card), fallback: card('free') };

const question = (id: string, objectiveId: string, context = 'school'): Question => ({
  id,
  rev: 1,
  contexts: ['anywhere', context],
  objectiveId,
  choiceIds: ['v1', 'v2', 'v3', 'v4'],
  correctChoiceIds: ['v2'],
});
const questions = [
  question('q1', 'obj.a1'),
  question('q2', 'obj.a1'),
  question('q3', 'obj.a2'),
  question('q4', 'obj.a1', 'library'),
];

function contextOf(days: readonly (readonly DayNode[])[], overrides: Partial<ChapterDefinition> = {}): RunContext {
  return deepFreeze({
    contentVersion: '1.0.0',
    chapter: {
      id: 'c9',
      titleKey: 'c9.title',
      dayCount: days.length,
      baseStats: { maxHp: 100, attack: 44, critPercent: 10 },
      flags: [],
      requiredFlags: [],
      xpRules: { perDay: 10, supportCardAt: [], rerollAt: 1000, supportSkillIds: ['s1', 's2', 's3', 's4'] },
      rewards: { firstClearCoins: 150, replayCoins: 50, firstClearItemId: 'item.case' },
      pools: [pool],
      days: days.map((nodes, index) => ({
        id: `d${index + 1}`,
        day: index + 1,
        titleKey: 'title',
        locationId: 'yard',
        entry: nodes[0]?.id ?? 'missing',
        nodes,
      })),
      ...overrides,
    },
    questions,
    battleRules: fixtureBattleRules,
  });
}

const newRun: NewRun = {
  runId: 'run-1',
  seed: 42,
  commandId: 'start',
  at: 1000,
  maxHp: 100,
  attack: 44,
  critPercent: 10,
  companionId: null,
  firstClear: true,
};

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

function unwrap(result: Result<CommandResult, RunError>): CommandResult {
  if (!result.ok) {
    throw new Error(`${result.error.code}: ${result.error.detail}`);
  }
  return deepFreeze(result.value);
}

const start = (context: RunContext, overrides: Partial<NewRun> = {}): RunState =>
  unwrap(createRun(context, deepFreeze({ ...newRun, ...overrides }))).state;

/** Sends one action as a fresh command. */
const send = (context: RunContext, state: RunState, action: RunAction) =>
  applyCommand(
    context,
    state,
    deepFreeze({
      runId: state.runId,
      commandId: `cmd-${state.revision + 1}`,
      expectedRevision: state.revision,
      at: 2000,
      action,
    }),
  );

const play = (context: RunContext, state: RunState, ...actions: readonly RunAction[]): RunState =>
  actions.reduce((current, action) => unwrap(send(context, current, action)).state, state);

const go: RunAction = { type: 'continue' };
const hit: RunAction = { type: 'play_battle_turn' };
const revive: RunAction = { type: 'revive' };
const giveUp: RunAction = { type: 'accept_defeat' };
const skip: RunAction = { type: 'skip_question' };
const open: RunAction = { type: 'open_question', level: 'A1' };
const answer = (choiceId: string): RunAction => ({ type: 'answer_question', choiceId });
const choose = (optionId: string): RunAction => ({ type: 'choose_option', optionId });
const pick = (skillId: string): RunAction => ({ type: 'pick_skill', skillId });
const error = (code: string) => ({ ok: false, error: { code } });

/** Picks a legal action for any phase. `variant` changes which one. */
function autoAction(context: RunContext, { phase, supportSkillIds }: RunState, variant: number): RunAction {
  const at = (items: readonly string[]) => items[variant % items.length] ?? '';
  switch (phase.kind) {
    case 'support_pick':
    case 'skill_pick':
      return pick(at(phase.offeredSkillIds));
    case 'support_swap': {
      const removeSkillId = at(supportSkillIds);
      const addSkillId = at(phase.offeredSkillIds.filter((id) => id !== removeSkillId));
      return { type: 'swap_support', removeSkillId, addSkillId };
    }
    case 'choice': {
      const node = context.chapter.days.flatMap(({ nodes }) => nodes).find(({ id }) => id === phase.nodeId);
      return choose(node?.kind === 'choice' ? at(node.options.map(({ id }) => id)) : '');
    }
    case 'card':
      return choose(`${phase.cardId}.${at(['help', 'rest'])}`);
    case 'english':
      return phase.question ? answer(at(phase.question.choiceOrder)) : open;
    case 'battle':
      if (phase.question) {
        return answer(at(phase.question.choiceOrder));
      }
      return phase.opportunityId === null ? hit : open;
    case 'revive':
      return revive;
    default:
      return go;
  }
}

/** Uses every kind of node, both support thresholds, the swap, the milk and a question in battle. */
const fullContext = contextOf(
  [
    [
      story('intro', 'choice', [{ type: 'reveal_hint', hintId: 'hint' }]),
      {
        id: 'choice',
        kind: 'choice',
        textKey: 'choice.text',
        options: [
          { id: 'study', labelKey: 'l', resultKey: 'r', effects: [{ type: 'add_xp', amount: 20 }], next: 'draw' },
          { id: 'talk', labelKey: 'l', resultKey: 'r', effects: [{ type: 'add_xp', amount: 10 }], next: 'draw' },
        ],
      },
      draw('draw', 'english'),
      english('english', 'end', [{ type: 'add_friendship', companionId: 'lan', amount: 1 }]),
      endDay,
    ],
    [battle('battle', 'draw', 'enemy.tiring'), draw('draw', 'end'), endDay],
    [
      { id: 'skill', kind: 'skill_pick', textKey: 't', skillIds: ['m1', 'm2', 'm3'], next: 'english' },
      english('english', 'battle'),
      battle('battle', 'end', 'enemy.paper', bossOpportunity),
      endChapter,
    ],
  ],
  { xpRules: { perDay: 10, supportCardAt: [20, 30], rerollAt: 30, supportSkillIds: ['s1', 's2', 's3', 's4'] } },
);

function playFull(seed: number, variant: number): readonly RunState[] {
  const states = [start(fullContext, { seed })];
  for (let state = states[0]; state && state.phase.kind !== 'finished'; state = states.at(-1)) {
    states.push(play(fullContext, state, autoAction(fullContext, state, variant)));
    expect(states.length).toBeLessThan(100);
  }
  return states;
}

describe('T05-A replay', () => {
  it('gives the same state and journal 100 times', () => {
    const expected = playFull(42, 1).at(-1);
    expect(expected?.phase).toEqual({ kind: 'finished', result: 'won' });
    for (let i = 0; i < 100; i += 1) {
      expect(playFull(42, 1).at(-1)).toEqual(expected);
    }
  });

  it('gives different draws for different seeds', () => {
    const journals = [1, 2, 3, 4, 5].map((seed) => JSON.stringify(playFull(seed, 0).at(-1)?.journal));
    expect(new Set(journals).size).toBeGreaterThan(1);
  });

  it('survives JSON after every command and continues the same way', () => {
    const states = playFull(42, 1);
    states.forEach((state, index) => {
      const restored = JSON.parse(JSON.stringify(state)) as RunState;
      expect(restored).toStrictEqual(state);
      const next = states[index + 1];
      if (next) {
        expect(play(fullContext, restored, autoAction(fullContext, restored, 1))).toEqual(next);
      }
    });
  });
});

describe('T05-B playback pace', () => {
  it('never lets the clock change outcome, reward or journal, even when it runs backwards', () => {
    const run = (clock: (step: number) => number) => {
      let state = start(fullContext, { at: clock(0) });
      while (state.phase.kind !== 'finished') {
        state = unwrap(
          applyCommand(fullContext, state, {
            runId: state.runId,
            commandId: `cmd-${state.revision + 1}`,
            expectedRevision: state.revision,
            at: clock(state.revision + 1),
            action: autoAction(fullContext, state, 0),
          }),
        ).state;
      }
      return state;
    };
    const normal = run((step) => step * 1000);
    for (const other of [run((step) => step * 500), run(() => 0), run((step) => -step * 1000)]) {
      expect({ ...other, startedAt: 0, updatedAt: 0 }).toEqual({ ...normal, startedAt: 0, updatedAt: 0 });
    }
  });
});

describe('createRun', () => {
  it('starts on day 1 with one journal entry', () => {
    const context = contextOf([[story('intro', 'end'), endDay]]);
    const { state, events, duplicate } = unwrap(createRun(context, newRun));
    expect(state).toMatchObject({ revision: 0, day: 1, hp: 100, startedAt: 1000, updatedAt: 1000 });
    expect(state.phase).toEqual({ kind: 'story', nodeId: 'intro', textKey: 'intro.text' });
    expect(events.map(({ type }) => type)).toEqual(['run_started', 'day_started', 'story_shown']);
    expect(state.journal).toEqual([{ revision: 0, commandId: 'start', day: 1, action: null, events }]);
    expect(duplicate).toBe(false);
  });

  it.each<Partial<NewRun>>([
    { seed: -1 },
    { seed: 1.5 },
    { seed: 2 ** 32 },
    { seed: Number.NaN },
    { maxHp: 0 },
    { maxHp: 99.5 },
    { attack: 0 },
    { attack: 44.5 },
    { critPercent: -1 },
    { critPercent: 101 },
    { critPercent: 10.5 },
    { runId: '' },
    { commandId: '' },
    { companionId: '' },
    { at: Number.NaN },
  ])('rejects %j', (overrides) => {
    expect(createRun(fullContext, { ...newRun, ...overrides })).toEqual({
      ok: false,
      error: { code: 'invalid_new_run', detail: Object.keys(overrides)[0] },
    });
  });

  it('accepts the smallest and largest seed', () => {
    expect(createRun(fullContext, { ...newRun, seed: 0 }).ok).toBe(true);
    expect(createRun(fullContext, { ...newRun, seed: 2 ** 32 - 1 }).ok).toBe(true);
  });

  it('reports a chapter without day 1', () => {
    expect(createRun(contextOf([]), newRun)).toMatchObject(error('broken_content'));
  });
});

describe('command checks', () => {
  const context = contextOf([[story('intro', 'end'), endChapter]]);
  const command = { runId: 'run-1', commandId: 'x', expectedRevision: 0, at: 5, action: go };

  it('refuses a late command from another run at the same revision, even if its ID is known here', () => {
    const other = start(context, { runId: 'run-2' });
    expect(applyCommand(context, other, command)).toMatchObject(error('wrong_run'));
    expect(applyCommand(context, other, { ...command, commandId: 'start' })).toMatchObject(error('wrong_run'));
  });

  it('records an accepted command once', () => {
    const { state, events } = unwrap(applyCommand(context, start(context), command));
    expect(state).toMatchObject({ revision: 1, updatedAt: 5, startedAt: 1000 });
    expect(state.journal).toHaveLength(2);
    expect(state.journal[1]).toEqual({ revision: 1, commandId: 'x', day: 1, action: go, events });
  });

  it('T05-A returns the same state for 100 repeats, also after the run ended', () => {
    const once = play(context, start(context), go);
    const done = play(context, once, go);
    for (let i = 0; i < 100; i += 1) {
      const result = unwrap(applyCommand(context, done, { ...command, commandId: 'cmd-1' }));
      expect(result.state).toBe(done);
      expect(result).toMatchObject({ events: [], duplicate: true });
    }
    expect(unwrap(applyCommand(context, once, { ...command, commandId: 'start' })).duplicate).toBe(true);
  });

  it('checks duplicate, content, finished, revision, then the action', () => {
    const state = start(context);
    const done = play(context, state, go, go);
    const newer: RunContext = { ...context, contentVersion: '2.0.0' };
    const otherChapter: RunContext = { ...context, chapter: { ...context.chapter, id: 'c8' } };
    expect(applyCommand(newer, done, { ...command, commandId: 'cmd-1' })).toMatchObject({ ok: true });
    expect(applyCommand(newer, done, command)).toMatchObject(error('content_mismatch'));
    expect(applyCommand(otherChapter, state, command)).toMatchObject(error('content_mismatch'));
    expect(applyCommand(context, done, command)).toMatchObject(error('run_finished'));
    expect(applyCommand(context, state, { ...command, expectedRevision: 1, action: hit })).toMatchObject(
      error('stale_revision'),
    );
    expect(applyCommand(context, state, { ...command, action: hit })).toMatchObject(error('action_not_allowed'));
  });

  it.each([
    [{ commandId: '' }, 'commandId'],
    [{ at: Number.NaN }, 'at'],
    [{ at: Number.POSITIVE_INFINITY }, 'at'],
  ])('rejects a malformed command %j', (overrides, detail) => {
    expect(applyCommand(context, start(context), { ...command, ...overrides })).toEqual({
      ok: false,
      error: { code: 'invalid_command', detail },
    });
  });

  it('T05-A accepts only the actions of the current phase', () => {
    const actions: RunAction[] = [
      go,
      choose('x'),
      open,
      answer('v1'),
      skip,
      hit,
      revive,
      giveUp,
      pick('x'),
      { type: 'swap_support', removeSkillId: 'x', addSkillId: 'y' },
      { type: 'keep_support' },
    ];
    const allowed: Record<string, readonly string[]> = {
      support_pick: ['pick_skill'],
      support_swap: ['swap_support', 'keep_support'],
      story: ['continue'],
      choice: ['choose_option'],
      card: ['choose_option'],
      battle: ['play_battle_turn'],
      revive: ['revive', 'accept_defeat'],
      skill_pick: ['pick_skill'],
      end_day: ['continue'],
      end_chapter: ['continue'],
    };
    const seen = new Set<string>();
    const questionsInBattle = new Set<boolean>();
    for (const state of playFull(42, 0)) {
      const { phase } = state;
      if (phase.kind === 'finished') {
        continue;
      }
      seen.add(phase.kind);
      const expected = [...(allowed[phase.kind] ?? [])];
      if (phase.kind === 'english' || (phase.kind === 'battle' && phase.opportunityId !== null)) {
        expected.push('skip_question', phase.question ? 'answer_question' : 'open_question');
      }
      if (phase.kind === 'battle' && phase.opportunityId !== null) {
        questionsInBattle.add(phase.question !== null);
      }
      if (phase.kind === 'battle' && phase.question) {
        // The battle is paused.
        expected.splice(expected.indexOf('play_battle_turn'), 1);
      }
      for (const action of actions) {
        const result = send(fullContext, state, action);
        const refused = !result.ok && result.error.code === 'action_not_allowed';
        expect([phase.kind, action.type, refused]).toEqual([phase.kind, action.type, !expected.includes(action.type)]);
      }
    }
    expect([...seen].sort()).toEqual([...Object.keys(allowed), 'english'].sort());
    expect(questionsInBattle.size).toBe(2);
  });
});

describe('story, choice and effects', () => {
  it('fixes the story text on arrival and applies effects on continue', () => {
    const context = contextOf([
      [
        {
          id: 'intro',
          kind: 'story',
          textKey: 'plain',
          variants: [{ when: { allFlags: ['met'], noneFlags: [] }, textKey: 'after_met' }],
          effects: [{ type: 'set_flag', flagId: 'met' }],
          next: 'intro',
        },
      ],
    ]);
    const first = start(context);
    expect(first.phase).toMatchObject({ textKey: 'plain' });
    expect(first.flags).toEqual([]);
    // The node points at itself: each visit still waits for its own command.
    const second = play(context, first, go);
    expect(second.phase).toMatchObject({ textKey: 'after_met' });
    expect(play(context, second, go).flags).toEqual(['met']);
  });

  it('applies each effect, caps healing and keeps hints unique', () => {
    const effects: Effect[] = [
      { type: 'add_xp', amount: 5 },
      { type: 'heal', amount: 50 },
      { type: 'reveal_hint', hintId: 'h' },
      { type: 'reveal_hint', hintId: 'h' },
      { type: 'add_friendship', companionId: 'lan', amount: 1 },
      { type: 'add_friendship', companionId: 'lan', amount: 2 },
    ];
    const context = contextOf([[battle('battle', 'intro'), story('intro', 'end', effects), endDay]]);
    const hurt = play(context, start(context), hit, hit);
    expect(hurt.hp).toBeLessThan(100);
    const { state, events } = unwrap(send(context, hurt, go));
    expect(state).toMatchObject({ xp: 5, hp: 100, hintIds: ['h'], friendship: { lan: 3 } });
    expect(events).toContainEqual({ type: 'effect_applied', effect: { type: 'heal', amount: 100 - hurt.hp } });
    expect(events).toHaveLength(effects.length);
  });

  it('follows the chosen option and refuses hidden or unknown ones', () => {
    const option = (id: string, next: string) => ({ id, labelKey: 'l', resultKey: `${id}.result`, effects: [], next });
    const context = contextOf([
      [
        {
          id: 'choice',
          kind: 'choice',
          textKey: 't',
          options: [
            option('left', 'end'),
            { ...option('gated', 'end'), when: { allFlags: ['met'], noneFlags: [] } },
            option('broken', 'nowhere'),
          ],
        },
        endDay,
      ],
    ]);
    const state = start(context);
    expect(unwrap(send(context, state, choose('left')))).toMatchObject({
      state: { phase: { kind: 'end_day' } },
      events: [{ type: 'option_chosen', optionId: 'left', resultKey: 'left.result' }],
    });
    expect(send(context, state, choose('gated'))).toMatchObject(error('unknown_option'));
    expect(send(context, state, choose('nope'))).toMatchObject(error('unknown_option'));
    expect(send(context, state, choose('broken'))).toMatchObject(error('broken_content'));
  });
});

describe('event cards', () => {
  it('draws on arrival, remembers two cards and never repeats them', () => {
    const context = contextOf([[draw('one', 'two'), draw('two', 'three'), draw('three', 'end'), endDay]]);
    for (let seed = 0; seed < 50; seed += 1) {
      const drawn: string[] = [];
      let state = start(context, { seed });
      while (state.phase.kind === 'card') {
        drawn.push(state.phase.cardId);
        expect(state.recentCardIds).toEqual(drawn.slice(-2));
        state = play(context, state, choose(`${state.phase.cardId}.help`));
      }
      expect(new Set(drawn).size).toBe(3);
      expect(state.rng.events.step).toBe(3);
      expect(state.flags).toEqual(['helped']);
    }
  });

  it('uses the fallback card and marks it', () => {
    const context = contextOf([[draw('one', 'end'), endDay]], { pools: [{ ...pool, cards: [] }] });
    const { state, events } = unwrap(createRun(context, newRun));
    expect(events).toContainEqual({ type: 'card_drawn', cardId: 'free', isFallback: true });
    expect(play(context, state, choose('free.rest')).phase.kind).toBe('end_day');
    expect(send(context, state, choose('a.rest'))).toMatchObject(error('unknown_option'));
  });

  it('reports a missing pool', () => {
    const context = contextOf([[draw('one', 'end'), endDay]], { pools: [] });
    expect(createRun(context, newRun)).toMatchObject(error('broken_content'));
  });
});

describe('English opportunities', () => {
  const context = contextOf([
    [
      english('one', 'two', [{ type: 'set_flag', flagId: 'clue' }]),
      english('two', 'three'),
      english('three', 'end'),
      endDay,
    ],
  ]);

  it('opens a matching question, saves the choice order and does not open it twice', () => {
    const state = play(context, start(context), open);
    if (state.phase.kind !== 'english' || !state.phase.question) {
      throw new Error('expected an open question');
    }
    const { questionId, level, choiceOrder } = state.phase.question;
    expect(['q1', 'q2']).toContain(questionId);
    expect(level).toBe('A1');
    expect([...choiceOrder].sort()).toEqual(['v1', 'v2', 'v3', 'v4']);
    expect(send(context, state, open)).toMatchObject(error('action_not_allowed'));
    expect(send(context, state, answer('v9'))).toMatchObject(error('unknown_option'));
    expect(play(context, start(context), { type: 'open_question', level: 'A2' }).phase).toMatchObject({
      question: { questionId: 'q3', level: 'A2' },
    });
  });

  it('rewards only a correct answer and goes to the same node every time', () => {
    const opened = play(context, start(context), open);
    const right = play(context, opened, answer('v2'));
    const wrong = play(context, opened, answer('v1'));
    const skippedOpen = play(context, opened, skip);
    const skipped = play(context, start(context), skip);
    expect(right.flags).toEqual(['clue']);
    for (const state of [right, wrong, skippedOpen, skipped]) {
      expect(state.phase).toMatchObject({ kind: 'english', nodeId: 'two', question: null });
    }
    for (const state of [wrong, skippedOpen, skipped]) {
      expect(state.flags).toEqual([]);
    }
    expect(skippedOpen.journal.flatMap(({ events }) => events)).not.toContainEqual(
      expect.objectContaining({ type: 'question_answered' }),
    );
  });

  it('never repeats a question in a run, and lets the player skip when none is left', () => {
    const state = play(context, start(context), open, skip, open, answer('v1'));
    const opened = state.journal
      .flatMap(({ events }) => events)
      .flatMap((event) => (event.type === 'question_opened' ? [event.questionId] : []));
    expect(opened.sort()).toEqual(['q1', 'q2']);
    expect(send(context, state, open)).toMatchObject(error('no_question_available'));
    expect(play(context, state, skip).phase.kind).toBe('end_day');
  });

  it('T05-A does not change later cards or battles', () => {
    const later = contextOf([[english('one', 'draw'), draw('draw', 'fight'), battle('fight', 'end'), endDay]]);
    for (let seed = 0; seed < 30; seed += 1) {
      const finish = (state: RunState) => {
        const cardId = state.phase.kind === 'card' ? state.phase.cardId : '';
        const { hp, rng } = play(later, state, choose(`${cardId}.help`), hit, hit);
        return { cardId, hp, events: rng.events, battle: rng.battle };
      };
      const begin = start(later, { seed });
      expect(finish(play(later, begin, open, answer('v2')))).toEqual(finish(play(later, begin, skip)));
    }
  });
});

describe('battles', () => {
  it('plays turn by turn on the battle stream and continues after a win', () => {
    const context = contextOf([[battle('fight', 'end'), endDay]]);
    const begin = start(context);
    expect(begin.phase).toMatchObject({ kind: 'battle', battle: { turn: 0 } });
    const first = play(context, begin, hit);
    expect(first.phase).toMatchObject({ kind: 'battle', battle: { turn: 1 } });
    expect(first.rng).toEqual({ ...begin.rng, battle: nextRandom(begin.rng.battle).rng });
    const { state, events } = unwrap(send(context, first, hit));
    expect(state.phase.kind).toBe('end_day');
    expect(events).toEqual([
      { type: 'battle_turn_played', turn: 2, enemyHp: 0, hp: state.hp },
      { type: 'battle_ended', enemyId: 'enemy.paper', outcome: 'won' },
    ]);
  });

  it.each([
    [1, 0],
    [4, 9],
    [9, 24],
    [12, 24],
  ])('gives defeat coins for completed days when losing on day %i', (day, coins) => {
    const days = Array.from({ length: day - 1 }, () => [endDay]);
    const context = contextOf([...days, [battle('fight', 'end', 'enemy.deadly'), endChapter]]);
    const { state, events } = unwrap(send(context, play(context, start(context), ...days.map(() => go)), hit));
    const grant = { operationId: 'defeat:run-1', kind: 'defeat', coins, itemId: null };
    expect(state).toMatchObject({ phase: { kind: 'finished', result: 'lost' }, reward: grant, hp: 0 });
    expect(events.slice(1)).toEqual([
      { type: 'battle_ended', enemyId: 'enemy.deadly', outcome: 'exhausted' },
      { type: 'reward_granted', grant },
      { type: 'run_finished', result: 'lost' },
    ]);
  });

  it('offers the milk once per chapter and continues the same battle', () => {
    const context = contextOf([
      [battle('one', 'two', 'enemy.tiring', bossOpportunity), battle('two', 'end', 'enemy.tiring'), endDay],
    ]);
    const { state: tired, events } = unwrap(send(context, start(context, { maxHp: 101 }), hit));
    expect(events).toEqual([
      { type: 'battle_turn_played', turn: 1, enemyHp: 1, hp: 0 },
      { type: 'revive_offered' },
    ]);
    expect(tired.phase).toMatchObject({ kind: 'revive', nodeId: 'one', opportunityId: 'boss.opportunity' });

    const revived = unwrap(send(context, tired, revive));
    expect(revived.events).toEqual([{ type: 'student_revived', hp: 51 }]);
    expect(revived.state).toMatchObject({ hp: 51, revived: true });
    expect(revived.state.phase).toEqual({
      ...tired.phase,
      kind: 'battle',
      question: null,
    });

    const second = play(context, revived.state, hit);
    expect(second.phase).toMatchObject({ kind: 'battle', nodeId: 'two' });
    const lost = unwrap(send(context, second, hit));
    expect(lost.state.phase).toEqual({ kind: 'finished', result: 'lost' });
    expect(lost.events.map(({ type }) => type)).toEqual([
      'battle_turn_played',
      'battle_ended',
      'reward_granted',
      'run_finished',
    ]);
  });

  it('ends the run when the milk is refused', () => {
    const context = contextOf([[battle('one', 'end', 'enemy.tiring'), endDay]]);
    const { state, events } = unwrap(send(context, play(context, start(context), hit), giveUp));
    expect(state).toMatchObject({ phase: { kind: 'finished', result: 'lost' }, hp: 0, revived: false });
    expect(events[0]).toEqual({ type: 'battle_ended', enemyId: 'enemy.tiring', outcome: 'exhausted' });
  });

  it('uses the one question of a battle for armor only, whatever the answer', () => {
    const context = contextOf([[battle('one', 'end', 'enemy.paper', bossOpportunity), endDay]]);
    const begin = start(context);
    const opened = play(context, begin, open);
    expect(opened.phase).toMatchObject({ kind: 'battle', question: { questionId: 'q4' } });
    expect(send(context, opened, hit)).toMatchObject(error('action_not_allowed'));
    const right = unwrap(send(context, opened, answer('v2')));
    expect(right.events).toEqual([
      { type: 'question_answered', questionId: 'q4', choiceId: 'v2', correct: true },
      { type: 'armor_break_gained', hits: 2 },
    ]);
    const ends: [RunState, number][] = [
      [right.state, 2],
      [play(context, opened, answer('v1')), 0],
      [play(context, opened, skip), 0],
      [play(context, begin, skip), 0],
    ];
    for (const [state, armorBreakHits] of ends) {
      expect(state.phase).toMatchObject({
        kind: 'battle',
        opportunityId: null,
        question: null,
        battle: { turn: 0, armorBreakHits },
      });
      expect(state.rng.battle).toEqual(begin.rng.battle);
      for (const action of [open, skip, answer('v2')]) {
        expect(send(context, state, action)).toMatchObject(error('action_not_allowed'));
      }
    }
  });

  it('reports an unknown enemy', () => {
    const context = contextOf([[battle('fight', 'end', 'enemy.unknown'), endDay]]);
    expect(createRun(context, newRun)).toMatchObject(error('broken_content'));
  });
});

describe('days and support cards', () => {
  const xpContext = (
    startXp: number,
    { rerollAt = 1000, supportSkillIds = ['s1', 's2', 's3', 's4'] }: { rerollAt?: number; supportSkillIds?: string[] } = {},
  ) =>
    contextOf(
      [[story('intro', 'end', [{ type: 'add_xp', amount: startXp }]), endDay], [story('two', 'end'), endDay], [endDay]],
      { xpRules: { perDay: 10, supportCardAt: [20, 60], rerollAt, supportSkillIds } },
    );

  it('adds daily EXP, starts the next day and journals the day the command was sent', () => {
    const context = xpContext(0);
    const { state, events } = unwrap(send(context, play(context, start(context), go), go));
    expect(state).toMatchObject({ day: 2, xp: 10, phase: { kind: 'story', nodeId: 'two' } });
    expect(state.journal.at(-1)?.day).toBe(1);
    expect(events.slice(0, 2)).toEqual([
      { type: 'day_ended', day: 1, xpGained: 10 },
      { type: 'day_started', day: 2 },
    ]);
  });

  it('reports a chapter that ends without end_chapter', () => {
    const context = contextOf([[endDay]]);
    expect(send(context, start(context), go)).toMatchObject(error('broken_content'));
  });

  it.each([
    [9, 'story'],
    [10, 'support_pick'],
  ])('with %i EXP before the day bonus the next morning is %s', (xp, kind) => {
    const context = xpContext(xp);
    expect(play(context, start(context), go, go).phase.kind).toBe(kind);
  });

  it('handles several thresholds in order, then does not offer them again', () => {
    const context = xpContext(50);
    let state = play(context, start(context), go, go);
    for (const threshold of [20, 60]) {
      if (state.phase.kind !== 'support_pick') {
        throw new Error('expected a support pick');
      }
      expect(state.phase.threshold).toBe(threshold);
      expect(new Set(state.phase.offeredSkillIds).size).toBe(3);
      expect(send(context, state, pick('nope'))).toMatchObject(error('unknown_option'));
      state = play(context, state, pick(state.phase.offeredSkillIds[0] ?? ''));
    }
    expect(state.claimedSupportThresholds).toEqual([20, 60]);
    expect(state.supportSkillIds).toHaveLength(2);
    expect(state.phase.kind).toBe('story');
    expect(play(context, state, go, go).phase.kind).toBe('end_day');
  });

  it('stops offering a card that reached its limit, and skips an empty offer', () => {
    const context = contextOf([[story('intro', 'end', [{ type: 'add_xp', amount: 90 }]), endDay], [endDay]], {
      xpRules: { perDay: 10, supportCardAt: [10, 20, 30], rerollAt: 40, supportSkillIds: ['s1'] },
    });
    const state = play(context, start(context), go, go, pick('s1'), pick('s1'));
    expect(state).toMatchObject({
      phase: { kind: 'end_day' },
      supportSkillIds: ['s1', 's1'],
      claimedSupportThresholds: [10, 20, 30],
      supportSwapUsed: true,
    });
  });

  it('allows one swap after the picks, or none if the player keeps the cards', () => {
    const context = xpContext(100, { rerollAt: 100, supportSkillIds: ['s1', 's2', 's3'] });
    const state = play(context, start(context), go, go, pick('s1'), pick('s1'));
    expect(state.phase.kind).toBe('support_swap');
    expect([...(state.phase.kind === 'support_swap' ? state.phase.offeredSkillIds : [])].sort()).toEqual(['s2', 's3']);

    const swap = (removeSkillId: string, addSkillId: string): RunAction => ({
      type: 'swap_support',
      removeSkillId,
      addSkillId,
    });
    expect(send(context, state, swap('s2', 's3'))).toMatchObject(error('unknown_option'));
    expect(send(context, state, swap('s1', 's1'))).toMatchObject(error('unknown_option'));

    // With one copy of each card, both are still offered, but neither can replace itself.
    const mixed = play(context, start(context), go, go, pick('s1'), pick('s2'));
    expect(mixed.phase).toMatchObject({ kind: 'support_swap', offeredSkillIds: expect.arrayContaining(['s1']) });
    expect(send(context, mixed, swap('s1', 's1'))).toMatchObject(error('unknown_option'));

    const swapped = play(context, state, swap('s1', 's2'));
    const kept = play(context, state, { type: 'keep_support' });
    expect(swapped.supportSkillIds).toEqual(['s1', 's2']);
    expect(kept.supportSkillIds).toEqual(['s1', 's1']);
    for (const next of [swapped, kept]) {
      expect(next).toMatchObject({ supportSwapUsed: true, phase: { kind: 'story', nodeId: 'two' } });
      expect(play(context, next, go, go).phase.kind).toBe('end_day');
    }
  });

  it('does not offer a swap when the only card on offer is the one already held', () => {
    const context = contextOf([[endDay], [endDay]], {
      xpRules: { perDay: 10, supportCardAt: [10], rerollAt: 10, supportSkillIds: ['s1'] },
    });
    expect(play(context, start(context), go, pick('s1'))).toMatchObject({
      phase: { kind: 'end_day' },
      supportSkillIds: ['s1'],
      supportSwapUsed: true,
    });
  });

  it('does not use up the swap while no support card is held', () => {
    const context = contextOf([[endDay], [endDay]], {
      xpRules: { perDay: 10, supportCardAt: [], rerollAt: 10, supportSkillIds: ['s1'] },
    });
    expect(play(context, start(context), go)).toMatchObject({ phase: { kind: 'end_day' }, supportSwapUsed: false });
  });
});

describe('main skill and chapter end', () => {
  it('adds the main skill and refuses others', () => {
    const context = contextOf([
      [{ id: 'skill', kind: 'skill_pick', textKey: 't', skillIds: ['m1', 'm2'], next: 'end' }, endDay],
    ]);
    const state = start(context);
    expect(send(context, state, pick('m9'))).toMatchObject(error('unknown_option'));
    expect(play(context, state, pick('m2'))).toMatchObject({ mainSkillIds: ['m2'], supportSkillIds: [] });
  });

  it.each([
    [true, { operationId: 'first_clear:c9', kind: 'first_clear', coins: 150, itemId: 'item.case' }],
    [false, { operationId: 'replay_clear:run-1', kind: 'replay_clear', coins: 50, itemId: null }],
  ])('grants the victory reward once, firstClear=%s', (firstClear, grant) => {
    const context = contextOf([[endChapter]]);
    const { state, events } = unwrap(send(context, start(context, { firstClear }), go));
    expect(state).toMatchObject({ phase: { kind: 'finished', result: 'won' }, reward: grant });
    expect(events).toEqual([
      { type: 'reward_granted', grant },
      { type: 'run_finished', result: 'won' },
    ]);
  });

  it('has no item when the chapter gives none', () => {
    const context = contextOf([[endChapter]], { rewards: { firstClearCoins: 80, replayCoins: 30 } });
    expect(play(context, start(context), go).reward?.itemId).toBeNull();
  });
});
