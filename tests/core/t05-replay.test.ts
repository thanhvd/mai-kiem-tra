/*
 * T05-A on the real C3 content, with the real combat rules and with fixture rules that always win.
 * Questions are labelled fixtures from support.ts.
 */
import { applyCommand, nextRandom } from '@mkt/core';
import type { BattleRules, RunAction, RunCommand, RunContext, RunState } from '@mkt/core';
import { describe, expect, it } from 'vitest';
import {
  CHAPTER,
  CONTEXT,
  CONTEXTS,
  contextWith,
  DAY8,
  DAY8_BRANCHES,
  eventsOf,
  eventsOfType,
  fixtureBattleRules,
  newRunOf,
  policy,
  REAL_CONTEXT,
  record,
  replay,
  resultOf,
  throughJson,
  unwrap,
} from './support.ts';
import type { Policy } from './support.ts';

const SEEDS = [0, 7, 42, 20260, 2 ** 32 - 1];
const REPEATS = 100;

const cases = SEEDS.flatMap((seed) =>
  DAY8_BRANCHES.flatMap((day8) =>
    (['skip', 'right'] as const).map((english, variant): [number, Policy] => [
      seed,
      policy({ day8, english, variant, level: seed % 2 === 0 ? 'A1' : 'A2' }),
    ]),
  ),
);

describe.each(CONTEXTS)('T05-A replay of whole C3 runs with $rules rules', ({ rules, context }) => {
  it.each(cases)('seed %i with %j ends the same 100 times', (seed, choices) => {
    const recording = record(newRunOf(seed), choices, context);
    const { final } = recording;
    expect(final).toMatchObject({ day: 10, phase: { kind: 'finished' } });
    if (rules === 'fixture') {
      expect(resultOf(final)).toBe('won');
    }
    expect(eventsOfType(final, 'day_started').map(({ day }) => day)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(eventsOfType(final, 'option_chosen').map(({ optionId }) => optionId)).toContain(DAY8[choices.day8]);
    expect(final.journal).toHaveLength(recording.commands.length + 1);
    expect(replay(recording, { context })).toStrictEqual(final);

    // The state is plain JSON (checked below), so equal text means equal state and journal.
    const expected = JSON.stringify(final);
    let equal = 0;
    for (let i = 0; i < REPEATS; i += 1) {
      equal += JSON.stringify(replay(recording, { context })) === expected ? 1 : 0;
    }
    expect(equal).toBe(REPEATS);
  });

  it.each(DAY8_BRANCHES)('resumes from JSON at every revision, day 8 %s', (day8) => {
    for (const seed of SEEDS) {
      const recording = record(newRunOf(seed), policy({ day8, level: 'A2' }), context);
      const { newRun, commands, states, final } = recording;
      states.forEach((state, revision) => {
        const restored = throughJson(state);
        expect(restored).toStrictEqual(state);
        const resumed = commands
          .slice(revision)
          .reduce((current, command) => unwrap(applyCommand(context, current, command)).state, restored);
        expect(JSON.stringify(resumed)).toBe(JSON.stringify(final));
      });
      expect(replay({ newRun, commands }, { context, between: throughJson })).toStrictEqual(final);
    }
  });

  it('control: another seed gives another journal', () => {
    const journals = SEEDS.map((seed) => JSON.stringify(record(newRunOf(seed), policy(), context).final.journal));
    expect(new Set(journals).size).toBe(SEEDS.length);
  });
});

describe('T05-A replay of forced endings', () => {
  it('the real runs above include wins and defeats', () => {
    const results = cases.map(([seed, choices]) => resultOf(record(newRunOf(seed), choices, REAL_CONTEXT).final));
    expect([...new Set(results)].sort()).toEqual(['lost', 'won']);
  });

  it('ends a lost run the same 100 times', () => {
    const context = contextWith(fixtureBattleRules('enemy.ringing_bell'));
    const recording = record(newRunOf(42), policy({ english: 'wrong' }), context);
    expect(recording.final).toMatchObject({ day: 5, phase: { kind: 'finished', result: 'lost' } });
    for (let i = 0; i < REPEATS; i += 1) {
      expect(replay(recording, { context })).toStrictEqual(recording.final);
    }
  });

  it('control: an impure battle rule is caught', () => {
    let calls = 0;
    const pure = fixtureBattleRules();
    const impure: BattleRules = {
      ...pure,
      playTurn: (...args) => {
        calls += 1;
        const result = pure.playTurn(...args);
        return { ...result, hp: result.hp - (calls % 7 === 0 ? 1 : 0) };
      },
    };
    const context = contextWith(impure);
    const recording = record(newRunOf(42), policy(), context);
    const replays = Array.from({ length: 10 }, () => JSON.stringify(replay(recording, { context })));
    expect(new Set([JSON.stringify(recording.final), ...replays]).size).toBeGreaterThan(1);
  });
});

describe('T05-A separate random streams', () => {
  const drawn = (state: RunState) => eventsOfType(state, 'card_drawn').map(({ cardId }) => cardId);
  const offers = (state: RunState) => eventsOfType(state, 'skills_offered');
  const turns = (state: RunState) => eventsOfType(state, 'battle_turn_played').map(({ enemyHp }) => enemyHp);

  it('does not let English use change cards, offers or battles', () => {
    for (let seed = 0; seed < 100; seed += 1) {
      const skipped = record(newRunOf(seed), policy({ english: 'skip' })).final;
      expect(skipped.rng.question.step).toBe(0);
      for (const level of ['A1', 'A2'] as const) {
        for (const english of ['open_then_skip', 'wrong', 'right'] as const) {
          const used = record(newRunOf(seed), policy({ english, level })).final;
          expect(used.rng.question.step).toBeGreaterThan(0);
          expect({ ...used.rng, question: null }).toEqual({ ...skipped.rng, question: null });
          expect([drawn(used), offers(used), turns(used)]).toEqual([drawn(skipped), offers(skipped), turns(skipped)]);
          if (english !== 'right') {
            const { flags, hintIds, hp, xp, friendship, reward } = used;
            expect({ flags, hintIds, hp, xp, friendship, reward }).toEqual({
              flags: skipped.flags,
              hintIds: skipped.hintIds,
              hp: skipped.hp,
              xp: skipped.xp,
              friendship: skipped.friendship,
              reward: skipped.reward,
            });
          }
        }
      }
    }
  });

  it('with the real rules English changes the boss only through armor, never the cards or the luck', () => {
    const criticals = (state: RunState) =>
      eventsOfType(state, 'enemy_damaged').flatMap(({ by, critical }) => (by === 'counter' ? [] : [critical]));
    let changedBosses = 0;
    for (let seed = 0; seed < 100; seed += 1) {
      const play = (english: Policy['english']) =>
        record(newRunOf(seed), policy({ english, variant: seed % 6 }), REAL_CONTEXT).final;
      const skipped = play('skip');
      for (const english of ['open_then_skip', 'wrong'] as const) {
        const used = play(english);
        expect({ ...used.rng, question: null }).toEqual({ ...skipped.rng, question: null });
        expect([drawn(used), offers(used), turns(used), used.hp, used.reward]).toEqual([
          drawn(skipped),
          offers(skipped),
          turns(skipped),
          skipped.hp,
          skipped.reward,
        ]);
      }
      const right = play('right');
      expect(right.rng.events).toEqual(skipped.rng.events);
      expect([drawn(right), offers(right)]).toEqual([drawn(skipped), offers(skipped)]);
      // The battle may end sooner or later, but hit number n has the same luck.
      const shared = Math.min(criticals(right).length, criticals(skipped).length);
      expect(criticals(right).slice(0, shared)).toEqual(criticals(skipped).slice(0, shared));
      changedBosses += JSON.stringify(turns(right)) === JSON.stringify(turns(skipped)) ? 0 : 1;
    }
    expect(changedBosses).toBeGreaterThan(0);
  });

  it('does not let battle draws change cards or questions, nor extra offers change battles', () => {
    const pure = fixtureBattleRules();
    const greedy: BattleRules = {
      ...pure,
      playTurn: (battle, player, rng) => {
        let current = rng;
        for (let i = 0; i < 9; i += 1) {
          current = nextRandom(current).rng;
        }
        return pure.playTurn(battle, player, current);
      },
    };
    for (let seed = 0; seed < 100; seed += 1) {
      const normal = record(newRunOf(seed), policy()).final;
      const shifted = record(newRunOf(seed), policy(), contextWith(greedy)).final;
      expect(shifted.rng.battle).not.toEqual(normal.rng.battle);
      expect([shifted.rng.events, shifted.rng.question]).toEqual([normal.rng.events, normal.rng.question]);
      expect([drawn(shifted), offers(shifted)]).toEqual([drawn(normal), offers(normal)]);

      // Studying adds the day 9 swap offer, so only the events stream may differ.
      const resting = record(newRunOf(seed), policy({ day8: 'rest' })).final;
      expect(resting.rng.events.step).toBeLessThan(normal.rng.events.step);
      expect([resting.rng.battle, turns(resting)]).toEqual([normal.rng.battle, turns(normal)]);
    }
  });

  it('matches an independent calculation of both card draws', () => {
    /** Written again from the plan's generator with BigInt. Shares no code with core. */
    const nextState = (state: number) => Number((1664525n * BigInt(state) + 1013904223n) % 4294967296n);
    const checked = new Set<string>();
    let draws = 0;
    for (let seed = 0; seed < 200; seed += 1) {
      const { states } = record(newRunOf(seed), policy({ variant: seed % 2 }));
      states.forEach((state, index) => {
        const before = states[index - 1];
        if (state.phase.kind !== 'card' || !before) {
          return;
        }
        const { poolId, cardId } = state.phase;
        const allowed = (CHAPTER.pools.find(({ id }) => id === poolId)?.cards ?? []).filter(({ when }) =>
          (when?.allFlags ?? []).every((flag) => before.flags.includes(flag)),
        );
        const tickets = allowed.flatMap(({ id, weight }) => Array.from({ length: weight }, () => id));
        const value = nextState(before.rng.events.state) / 2 ** 32;
        expect(cardId).toBe(tickets[Math.floor(value * tickets.length)]);
        draws += 1;
        checked.add(cardId);
      });
    }
    // Two draws per run, and all six real cards came up.
    expect([draws, checked.size]).toEqual([400, 6]);
  });

  it('starts the three streams apart, also for neighbouring seeds', () => {
    const starts = new Set<number>();
    for (let seed = 0; seed < 1000; seed += 1) {
      const { rng } = record(newRunOf(seed), policy({ english: 'skip' })).states[0] ?? {};
      if (rng) {
        // The first morning draws nothing, so these are the untouched starting points.
        expect([rng.events.step, rng.battle.step, rng.question.step]).toEqual([0, 0, 0]);
        [rng.events.state, rng.battle.state, rng.question.state].forEach((state) => starts.add(state));
      }
    }
    expect(starts.size).toBe(3000);
  });
});

/** Runs that together wait in every phase, including an open question, the swap and the milk. */
const recordings = CONTEXTS.flatMap(({ context }) =>
  [policy(), policy({ english: 'skip' }), policy({ day8: 'search', english: 'open_then_skip', variant: 1 })].map(
    (choices) => ({ ...record(newRunOf(42), choices, context), context }),
  ),
);
const ALL_PHASES = [
  'battle',
  'card',
  'choice',
  'end_chapter',
  'end_day',
  'english',
  'finished',
  'revive',
  'skill_pick',
  'story',
  'support_pick',
  'support_swap',
];

describe('T05-A repeated and refused commands', () => {
  it('ignores 100 repeats in every phase, even malformed or with another action', () => {
    const phases = new Set<string>();
    for (const { commands, states, context } of recordings) {
      states.forEach((state, revision) => {
        phases.add(state.phase.kind);
        const before = JSON.stringify(state);
        const last = commands[revision - 1];
        const repeats: RunCommand[] = [
          { runId: state.runId, commandId: 'cmd-0', expectedRevision: 0, at: 1000, action: { type: 'continue' } },
          ...(last ? [last, { ...last, expectedRevision: 999, at: Number.NaN }] : []),
          ...(last ? [{ ...last, expectedRevision: state.revision, action: { type: 'play_battle_turn' } as const }] : []),
        ];
        for (const command of repeats) {
          for (let i = 0; i < REPEATS; i += 1) {
            const result = unwrap(applyCommand(context, state, command));
            if (result.state !== state || !result.duplicate || result.events.length > 0) {
              expect.fail(`Repeat ${String(i)} of ${command.commandId} was applied in ${state.phase.kind}`);
            }
          }
        }
        expect(JSON.stringify(state)).toBe(before);
      });
    }
    expect([...phases].sort()).toEqual(ALL_PHASES);
  });

  it('leaves the state alone after refused commands and still reaches the same end', () => {
    const wrongActions: RunAction[] = [
      { type: 'choose_option', optionId: 'nope' },
      { type: 'pick_skill', skillId: 'nope' },
      { type: 'swap_support', removeSkillId: 'nope', addSkillId: 'nope' },
      { type: 'answer_question', choiceId: 'nope' },
    ];
    const codes = new Set<string>();
    for (const { commands, states, final, context } of recordings) {
      let state = states[0];
      for (const command of commands) {
        if (!state) {
          throw new Error('Missing first state');
        }
        const before = JSON.stringify(state);
        const fresh = { ...command, commandId: 'refused' };
        const refused = [
          { ...fresh, commandId: '' },
          { ...fresh, at: Number.NaN },
          { ...fresh, expectedRevision: state.revision - 1 },
          { ...fresh, expectedRevision: state.revision + 1 },
          ...wrongActions.map((action) => ({ ...fresh, action })),
        ];
        for (const bad of refused) {
          const result = applyCommand(context, state, bad);
          expect(result).not.toHaveProperty('value');
          codes.add(result.ok ? 'accepted' : result.error.code);
        }
        expect(JSON.stringify(state)).toBe(before);
        // A refused ID is not used up: the same ID works once the command is right.
        expect(applyCommand(context, state, fresh).ok).toBe(true);
        state = unwrap(applyCommand(context, state, command)).state;
      }
      expect(state).toStrictEqual(final);
    }
    expect([...codes].sort()).toEqual(['action_not_allowed', 'invalid_command', 'stale_revision', 'unknown_option']);
  });

  it('reports the first problem in a fixed order', () => {
    const [{ states, final }] = recordings as [(typeof recordings)[0]];
    const code = (context: RunContext, state: RunState | undefined, command: RunCommand) => {
      if (!state) {
        throw new Error('Missing state');
      }
      const result = applyCommand(context, state, command);
      return result.ok ? (result.value.duplicate ? 'duplicate' : 'ok') : result.error.code;
    };
    const updated: RunContext = { ...CONTEXT, contentVersion: '9.9.9' };
    const allWrong: RunCommand = {
      runId: final.runId,
      commandId: 'x',
      expectedRevision: -1,
      at: Number.NaN,
      action: { type: 'play_battle_turn' },
    };
    const goodTime = { ...allWrong, at: 0 };
    expect(code(updated, final, { ...allWrong, runId: 'run-other', commandId: 'cmd-1' })).toBe('wrong_run');
    expect(code(updated, final, { ...allWrong, commandId: 'cmd-1' })).toBe('duplicate');
    expect(code(updated, final, allWrong)).toBe('invalid_command');
    expect(code(updated, final, goodTime)).toBe('content_mismatch');
    expect(code(CONTEXT, final, goodTime)).toBe('run_finished');
    expect(code(CONTEXT, states[0], goodTime)).toBe('stale_revision');
    expect(code(CONTEXT, states[0], { ...goodTime, expectedRevision: 0 })).toBe('action_not_allowed');
    expect(code(CONTEXT, states[0], { ...goodTime, expectedRevision: 0, action: { type: 'continue' } })).toBe('ok');
  });

  it('journals exactly the accepted commands, in order', () => {
    for (const { newRun, commands, final } of recordings) {
      expect(final.journal.map(({ commandId, action }) => ({ commandId, action }))).toEqual([
        { commandId: newRun.commandId, action: null },
        ...commands.map(({ commandId, action }) => ({ commandId, action })),
      ]);
      expect(final.journal.map(({ revision }) => revision)).toEqual(final.journal.map((_, index) => index));
      expect(eventsOf(final).filter(({ type }) => type === 'reward_granted')).toHaveLength(1);
    }
  });
});
