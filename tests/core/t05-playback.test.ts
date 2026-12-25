/*
 * T05-B / QA08 at engine level. SIMULATION: there is no game screen yet, so the effect player, its
 * durations and the tapping student below are FIXTURES driven by fake timers. The real screen (T09)
 * must be checked again when it exists. The battle rules are the real ones, next to a fixture that
 * always wins.
 */
import { applyCommand, createRun } from '@mkt/core';
import type { BattleRules, RunContext, RunEvent, RunState } from '@mkt/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CONTEXT,
  CONTEXTS,
  contextWith,
  dayTenReward,
  DAY8_BRANCHES,
  decide,
  eventsOf,
  fixtureBattleRules,
  newRunOf,
  policy,
  REAL_CONTEXT,
  record,
  resultOf,
  unwrap,
} from './support.ts';
import type { Policy } from './support.ts';

type Speed = 1 | 2 | 'off';
/** double_tap sends the same command twice, stale_tap sends a new ID from the previous screen. */
type Tapping = 'patient' | 'mid_effect' | 'double_tap' | 'stale_tap';

const SPEEDS: readonly Speed[] = [1, 2, 'off'];
const TAPPINGS: readonly Tapping[] = ['patient', 'mid_effect', 'double_tap', 'stale_tap'];
const FIXTURE_EFFECT_MS = 400;
const FIXTURE_TAP_MS = 30;

/** FIXTURE. Shows effects one after another with timers. It receives events and can answer nothing. */
function fixtureEffectPlayer(speed: Speed) {
  const shown: RunEvent[] = [];
  const waiting: RunEvent[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;
  const showNext = () => {
    timer = null;
    const event = waiting.shift();
    if (!event) {
      return;
    }
    shown.push(event);
    if (speed === 'off') {
      showNext();
    } else {
      timer = setTimeout(showNext, FIXTURE_EFFECT_MS / speed);
    }
  };
  return {
    shown,
    isBusy: () => timer !== null,
    play: (events: readonly RunEvent[]) => {
      waiting.push(...events);
      if (timer === null) {
        showNext();
      }
    },
  };
}

interface Session {
  readonly state: RunState;
  readonly shown: readonly RunEvent[];
  readonly elapsed: number;
  readonly tapsDuringEffects: number;
  readonly duplicates: number;
  readonly staleRefusals: number;
}

function playSession(
  seed: number,
  choices: Policy,
  speed: Speed,
  tapping: Tapping,
  context: RunContext = CONTEXT,
): Session {
  const startedAt = Date.now();
  const effects = fixtureEffectPlayer(speed);
  const first = unwrap(createRun(context, newRunOf(seed, { at: startedAt })));
  effects.play(first.events);
  let { state } = first;
  let tapsDuringEffects = 0;
  let duplicates = 0;
  let staleRefusals = 0;

  while (state.phase.kind !== 'finished') {
    vi.advanceTimersByTime(FIXTURE_TAP_MS);
    if (tapping === 'patient' && effects.isBusy()) {
      continue;
    }
    tapsDuringEffects += effects.isBusy() ? 1 : 0;
    const command = {
      runId: state.runId,
      commandId: `cmd-${String(state.revision + 1)}`,
      expectedRevision: state.revision,
      at: Date.now(),
      action: decide(state, choices),
    };
    const result = unwrap(applyCommand(context, state, command));
    state = result.state;
    effects.play(result.events);

    if (tapping === 'double_tap') {
      vi.advanceTimersByTime(FIXTURE_TAP_MS);
      const again = unwrap(applyCommand(context, state, { ...command, at: Date.now() }));
      duplicates += again.duplicate ? 1 : 0;
      state = again.state;
      effects.play(again.events);
    }
    if (tapping === 'stale_tap' && state.phase.kind !== 'finished') {
      const stale = applyCommand(context, state, { ...command, commandId: `${command.commandId}-again` });
      staleRefusals += !stale.ok && stale.error.code === 'stale_revision' ? 1 : 0;
    }
  }
  vi.runAllTimers();
  return { state, shown: effects.shown, elapsed: Date.now() - startedAt, tapsDuringEffects, duplicates, staleRefusals };
}

/** Times are recorded, not played: they are the only fields allowed to differ. */
const withoutTimes = (state: RunState) => ({ ...state, startedAt: null, updatedAt: null });

describe('T05-B simulated playback at x1, x2 and without animation', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: 5_000_000 });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const cases = CONTEXTS.flatMap(({ rules, context }) =>
    [3, 42, 777].flatMap((seed) => DAY8_BRANCHES.map((day8) => ({ rules, context, seed, day8 }))),
  );

  it.each(cases)('$rules rules, seed $seed, day 8 $day8: same state, reward and journal however it is watched', ({
    rules,
    context,
    seed,
    day8,
  }) => {
    for (const english of ['skip', 'right'] as const) {
      const choices = policy({ day8, english });
      const expected = record(newRunOf(seed), choices, context).final;
      if (rules === 'fixture') {
        expect(resultOf(expected)).toBe('won');
      }
      for (const speed of SPEEDS) {
        for (const tapping of TAPPINGS) {
          const session = playSession(seed, choices, speed, tapping, context);
          expect(session.state.reward).toEqual(dayTenReward(expected));
          expect(session.state.journal).toStrictEqual(expected.journal);
          expect(withoutTimes(session.state)).toStrictEqual(withoutTimes(expected));
          // Every event is shown once and in order, so a repeat never shows a second reward.
          expect(session.shown).toStrictEqual(eventsOf(expected));

          // The session really did what its name says.
          const taps = expected.revision;
          expect(session.duplicates).toBe(tapping === 'double_tap' ? taps : 0);
          expect(session.staleRefusals).toBe(tapping === 'stale_tap' ? taps - 1 : 0);
          if (tapping === 'patient' || speed === 'off') {
            expect(session.tapsDuringEffects).toBe(0);
          } else {
            expect(session.tapsDuringEffects).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it('the real runs above include a win, a defeat and the milk', () => {
    const finals = [3, 42].map((seed) => record(newRunOf(seed), policy({ english: 'skip' }), REAL_CONTEXT).final);
    expect(finals.map(resultOf)).toEqual(['lost', 'won']);
    expect(finals.map(({ revived }) => revived)).toEqual([false, true]);
  });

  it('gives the same defeat and coins at every speed', () => {
    const context = contextWith(fixtureBattleRules('enemy.ringing_bell'));
    const expected = record(newRunOf(42), policy(), context).final;
    expect(expected.reward).toMatchObject({ kind: 'defeat', coins: 12 });
    for (const speed of SPEEDS) {
      for (const tapping of TAPPINGS) {
        const { state } = playSession(42, policy(), speed, tapping, context);
        expect(withoutTimes(state)).toStrictEqual(withoutTimes(expected));
      }
    }
  });

  it('control: the speeds take different time, and a rule that reads the clock is caught', () => {
    const [slow, fast, off] = SPEEDS.map((speed) => playSession(42, policy(), speed, 'patient').elapsed);
    expect(slow).toBeGreaterThan(fast ?? Infinity);
    expect(fast).toBeGreaterThan(off ?? Infinity);

    const pure = fixtureBattleRules();
    const clockRules: BattleRules = {
      ...pure,
      playTurn: (...args) => {
        const result = pure.playTurn(...args);
        return { ...result, hp: result.hp - (Math.floor(Date.now() / FIXTURE_TAP_MS) % 3) };
      },
    };
    const context = contextWith(clockRules);
    const journals = SPEEDS.map((speed) => {
      vi.setSystemTime(5_000_000);
      return JSON.stringify(playSession(42, policy(), speed, 'patient', context).state.journal);
    });
    expect(new Set(journals).size).toBeGreaterThan(1);
  });
});
