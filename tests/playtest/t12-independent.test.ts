import type { RunAction, RunState } from '@mkt/core';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CHAPTER_ID } from '../../apps/game/src/journey/chapter.ts';
import type { JourneySession } from '../../apps/game/src/journey/journey-session.ts';
import { movesOf } from '../../apps/game/src/journey/moves.ts';
import { createTrialRecorder, readTrialLog } from '../../apps/game/src/trial/trial-log.ts';
import type { TrialLog, TrialStorage } from '../../apps/game/src/trial/trial-log.ts';
import { evaluate } from '../../tools/playtest/evaluate.ts';
import { trialLogSchema } from '../../tools/playtest/schema.ts';
import type { Observations, Participant } from '../../tools/playtest/schema.ts';
import { CONTENT, journeyOn, memoryStore, play, runOf } from '../journey/support.ts';

/*
 * Independent check of T12. A seeded machine plays and every sheet is MADE UP: none of it is
 * evidence about players. `dataKind: 'real'` only appears because a fixture can never pass.
 */

/** Looks like a clean commit. */
const BUILD = '0123456789ab';

interface Fact {
  readonly type: string;
  readonly run: number;
  readonly day: number;
  readonly [field: string]: unknown;
}

/** Small generator for the machine player, apart from the one of the game. */
function dice(seed: number): (sides: number) => number {
  let state = seed >>> 0;
  return (sides) => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return Math.floor((state / 2 ** 32) * sides);
  };
}

/** Expected facts from the command and the states around it. Never looks at the journal. */
function factsOfStep(prev: RunState, action: RunAction, next: RunState, run: number, auto: boolean): readonly Fact[] {
  const facts: Fact[] = [];
  const { phase } = prev;
  const add = (type: string, fields: Record<string, unknown> = {}, day = prev.day) => {
    facts.push({ type, run, day, ...fields });
  };
  const opportunityId = 'opportunityId' in phase ? phase.opportunityId : null;
  const asked = 'question' in phase ? phase.question : null;
  switch (action.type) {
    case 'choose_option':
      add('day_choice', { optionId: action.optionId });
      break;
    case 'pick_skill':
      add('skill_pick', { skillId: action.skillId });
      break;
    case 'swap_support':
      add('skill_pick', { skillId: action.addSkillId });
      break;
    case 'open_question': {
      const opened = 'question' in next.phase ? next.phase.question : null;
      add('prompt_open', { opportunityId, questionId: opened?.questionId, level: action.level });
      break;
    }
    case 'answer_question': {
      const question = CONTENT.questions.find(({ id }) => id === asked?.questionId);
      add('answer_submit', {
        questionId: asked?.questionId,
        level: asked?.level,
        correct: question?.correct.includes(action.choiceId),
        helps: asked?.helps,
      });
      break;
    }
    case 'skip_question':
      add('prompt_skip', { opportunityId, opened: asked !== null, auto });
      break;
    case 'revive':
      add('revive');
      break;
    default:
      break;
  }
  const result = next.phase.kind === 'finished' ? next.phase.result : null;
  let reason: string | null = null;
  if (action.type === 'play_battle_turn' && phase.kind === 'battle' && !['battle', 'revive'].includes(next.phase.kind)) {
    const outcome = result !== 'lost' ? 'won' : next.hp <= 0 ? 'exhausted' : 'out_of_turns';
    reason = result === 'lost' ? outcome : null;
    add('battle_end', { enemyId: phase.battle.enemyId, outcome, turns: phase.battle.turn + 1 });
  }
  if (action.type === 'accept_defeat' && phase.kind === 'revive') {
    reason = 'exhausted';
    add('battle_end', { enemyId: phase.battle.enemyId, outcome: reason, turns: phase.battle.turn });
  }
  if (result !== null) {
    add('run_end', { result, reason });
  }
  if (next.day !== prev.day) {
    add('day_start', {}, next.day);
  }
  return facts;
}

type Mode = 'normal' | 'unwatched' | 'broken_storage';

interface Machine {
  readonly log: TrialLog | null;
  readonly expected: readonly Fact[];
  readonly profile: string;
  readonly seen: ReadonlySet<string>;
}

/** Two or three runs with random moves, double taps, reloads and lost last writes. */
async function machinePlays(seed: number, mode: Mode = 'normal'): Promise<Machine> {
  const roll = dice(seed);
  const store = memoryStore();
  let text: string | null = null;
  let beforeLastStep: string | null;
  const storage: TrialStorage = {
    read: () => {
      if (mode === 'broken_storage') {
        throw new Error('SecurityError');
      }
      return text;
    },
    write: (value) => {
      if (mode === 'broken_storage') {
        throw new Error('QuotaExceededError');
      }
      text = value;
    },
  };
  let tab = 0;
  let auto = false;
  let time = 0;
  const recorders: ReturnType<typeof createTrialRecorder>[] = [];
  const open =async (): Promise<JourneySession> => {
    tab += 1;
    time = 0;
    auto = false;
    const journey = journeyOn(store, seed * 100 + tab, `tab-${String(tab)}`);
    if (mode !== 'unwatched') {
      const watching = createTrialRecorder({ storage, build: BUILD, now: () => (time += 7) });
      recorders.push(watching);
      journey.subscribe(() => {
        watching.record(journey.getState());
      });
    }
    await journey.load();
    return journey;
  };

  const expected: Fact[] = [];
  const seen = new Set<string>();
  let shown = new Set<string>();
  const note = (facts: readonly Fact[], run: number) => {
    expected.push(...facts);
    facts.forEach((fact) => seen.add(fact.type === 'run_end' ? `run_end.${String(fact['result'])}` : fact.type));
    const { phase, day } = runOf(journey);
    const offered = phase.kind === 'english' || phase.kind === 'battle' ? phase.opportunityId : null;
    if (offered !== null && !shown.has(offered)) {
      shown.add(offered);
      expected.push({ type: 'prompt_shown', run, day, opportunityId: offered });
    }
  };

  let journey = await open();
  for (let run = 1; run <= 2 + (seed % 2); run += 1) {
    const companionId = seed % 2 === run % 2 ? 'companion.nam' : 'companion.lan';
    shown = new Set();
    beforeLastStep = text;
    await Promise.all([journey.start(CHAPTER_ID, companionId), journey.start(CHAPTER_ID, companionId)]);
    note(
      [
        { type: 'run_start', run, day: 1, chapterId: CHAPTER_ID, companionId },
        { type: 'day_start', run, day: 1 },
      ],
      run,
    );
    while (runOf(journey).phase.kind !== 'finished') {
      if (roll(12) === 0) {
        // Every other time the browser died after the game was saved, but before the record was.
        if (roll(2) === 0 && beforeLastStep !== null && !auto) {
          text = beforeLastStep;
        }
        journey = await open();
      }
      if (roll(10) === 0) {
        auto = !auto;
        // Rolled in every mode, so that the machine plays the same way in all of them.
        const active = roll(2) === 0;
        recorders.at(-1)?.setPlayState({ active, auto });
      }
      const prev = runOf(journey);
      const { choices, next, offer, helps } = movesOf(CONTENT, prev);
      const actions = [...choices, ...(next ? [next] : []), ...(offer?.moves ?? []), ...helps].map(({ action }) => action);
      const action = roll(150) === 0 ? ({ type: 'abandon_run' } as const) : actions[roll(actions.length)];
      if (!action) {
        throw new Error(`Stuck in ${prev.phase.kind}`);
      }
      beforeLastStep = text;
      await Promise.all([journey.act(action, prev.revision), journey.act(action, prev.revision)]);
      const after = runOf(journey);
      expect(after.revision).toBe(prev.revision + 1);
      note(factsOfStep(prev, action, after, run, auto), run);
    }
  }
  const profile = JSON.stringify(journey.getState().profile);
  return { log: mode === 'normal' ? readTrialLog(storage) : null, expected, profile, seen };
}

const withoutTime = ({ events }: TrialLog) => events.map((event) => ({ ...event, at: undefined }));

describe('T12 the record against an independent account', () => {
  it('T12 matches command by command over 200 seeds with reloads, crashes, double taps and replays', async () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 200; seed += 1) {
      const machine = await machinePlays(seed);
      if (!machine.log) {
        throw new Error('Nothing was recorded');
      }
      expect(withoutTime(machine.log), `seed ${String(seed)}`).toEqual(machine.expected);
      expect(machine.log.incomplete).toBe(false);
      expect(trialLogSchema.safeParse(machine.log).success).toBe(true);
      const times = machine.log.events.map(({ at }) => at);
      expect(times).toEqual(times.toSorted((a, b) => a - b));
      machine.seen.forEach((type) => seen.add(type));
    }
    // Otherwise the comparison would prove less than its name says.
    expect([...seen]).toEqual(
      expect.arrayContaining(['revive', 'answer_submit', 'prompt_skip', 'run_end.won', 'run_end.lost', 'run_end.abandoned']),
    );
  }, 60_000);

  it('T12 leaves the saved game the same with a recorder, without one and with a broken storage', async () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const { profile } = await machinePlays(seed, 'unwatched');
      // As booleans: a saved game is too long to print.
      expect((await machinePlays(seed)).profile === profile, `seed ${String(seed)}`).toBe(true);
      expect((await machinePlays(seed, 'broken_storage')).profile === profile, `seed ${String(seed)}`).toBe(true);
    }
  }, 60_000);

  function device() {
    let text: string | null = null;
    let isFull = false;
    const storage: TrialStorage = {
      read: () => text,
      write: (value) => {
        if (isFull) {
          throw new Error('QuotaExceededError');
        }
        text = value;
      },
    };
    const store = memoryStore();
    const openTab = async (tab: string, build = BUILD) => {
      const journey = journeyOn(store, 2, tab);
      const recorder = createTrialRecorder({ storage, build, now: () => 0 });
      journey.subscribe(() => {
        recorder.record(journey.getState());
      });
      await journey.load();
      return journey;
    };
    const setFull = (next: boolean) => {
      isFull = next;
    };
    return { storage, store, openTab, setFull };
  }

  it('T12 says that the record is incomplete when the end of a run never reached the storage', async () => {
    const { storage, openTab, setFull } = device();
    const first = await openTab('tab-1');
    await first.start(CHAPTER_ID, 'companion.nam');
    setFull(true);
    await play(first, { day8: 'study' });
    await first.start(CHAPTER_ID, 'companion.lan');
    setFull(false);
    await openTab('tab-2');
    const log = readTrialLog(storage);
    expect(log?.events.filter(({ type }) => type === 'run_start')).toHaveLength(2);
    expect(log?.events.filter(({ type }) => type === 'run_end')).toEqual([]);
    expect(log?.incomplete).toBe(true);
  });

  it('T12-B a record made on two builds does not pass as one of the last build', async () => {
    const { storage, openTab } = device();
    const first = await openTab('tab-1', 'build-0');
    await first.start(CHAPTER_ID, 'companion.nam');
    await play(first, { day8: 'study' }, ({ day }) => day === 5);
    const second = await openTab('tab-2', BUILD);
    await play(second, { day8: 'study' });
    const log = readTrialLog(storage);
    expect(log?.build).toBe(`build-0+${BUILD}`);
    const people = sheet([{ firstRun: 'won' }, {}, {}, {}, {}]);
    expect(passes(people, new Map(log ? [['P1', log]] : []))).toBe(false);
  });

  it('T12 does not count a step twice when a damaged save sends the game one step back', async () => {
    const { storage, store, openTab } = device();
    const first = await openTab('tab-1');
    await first.start(CHAPTER_ID, 'companion.nam');
    await play(first, { day8: 'study' }, ({ phase }) => phase.kind === 'end_day');
    const before = new Map(store.values);
    await play(first, { day8: 'study' }, ({ day }) => day === 2);
    const newest = [...store.values].find(([key, value]) => before.get(key) !== value)?.[0] ?? '';
    store.values.set(newest, '{ damaged');

    const second = await openTab('tab-2');
    expect(second.getState().problem).toEqual({ kind: 'recovered' });
    expect(runOf(second).day).toBe(1);
    await play(second, { day8: 'study' }, ({ day }) => day === 2);
    const days = readTrialLog(storage)?.events.flatMap((event) => (event.type === 'day_start' ? [event.day] : []));
    expect(days).toEqual([1, 2]);
  });
});

const GOOD: Participant = {
  code: 'P1',
  isAdult: true,
  hasAgreed: true,
  isFirstTime: true,
  englishLevel: 'medium',
  background: 'other',
  reachedNextDay: true,
  gotDirectHelp: false,
  heardRules: false,
  englishBelief: 'optional',
  namedCause: true,
  firstRun: 'lost',
  choseReplay: true,
  notes: 'MADE UP to test the tool',
};

const sheet = (participants: readonly Partial<Participant>[]): Observations => ({
  version: 1,
  dataKind: 'real',
  build: BUILD,
  participants: participants.map((change, index) => ({ ...GOOD, ...change, code: `P${String(index + 1)}` })),
});

const passes = (observations: Observations, logs = new Map<string, TrialLog>()) =>
  evaluate(observations, logs).holds.length === 0;

describe('T12 the gate against the plan', () => {
  it('T12-A T12-B agrees with section 11 on 5000 made-up groups', () => {
    const roll = dice(12);
    /** Mostly the good value, so that both answers of the gate come up often. */
    const pick = <T>(good: T, ...others: readonly T[]): T => (roll(10) < 8 ? good : (others[roll(others.length)] ?? good));
    let passed = 0;
    for (let round = 0; round < 5000; round += 1) {
      const people = Array.from({ length: 3 + roll(6) }, () => ({
        isFirstTime: roll(12) !== 0,
        reachedNextDay: pick<boolean>(true, false),
        gotDirectHelp: roll(12) === 0,
        englishBelief: roll(40) === 0 ? ('mandatory' as const) : roll(12) === 0 ? ('unsure' as const) : ('optional' as const),
        namedCause: roll(10) !== 0,
        choseReplay: pick<boolean>(true, false),
      }));
      const fresh = people.filter(({ isFirstTime }) => isFirstTime);
      const five = fresh.slice(0, 5);
      const wanted =
        five.length === 5 &&
        five.filter((p) => p.reachedNextDay && !p.gotDirectHelp).length >= 4 &&
        five.filter((p) => p.englishBelief === 'optional' && p.namedCause).length >= 4 &&
        five.filter((p) => p.choseReplay).length >= 3 &&
        fresh.every((p) => p.englishBelief !== 'mandatory');
      expect(passes(sheet(people)), JSON.stringify(people)).toBe(wanted);
      passed += wanted ? 1 : 0;
    }
    expect(passed).toBeGreaterThan(200);
    expect(passed).toBeLessThan(4800);
  });

  it.each([
    'reachedNextDay',
    'gotDirectHelp',
    'englishBelief',
    'namedCause',
    'choseReplay',
    'firstRun',
    'englishLevel',
    'background',
  ] as const)('T12-B an open "%s" holds the gate, as the guide says of every null', (field) => {
    expect(passes(sheet([{ [field]: null }, {}, {}, {}, {}]))).toBe(false);
  });
});

const at = 60_000;
/** MADE UP. */
const RECORD: TrialLog = {
  version: 1,
  build: BUILD,
  incomplete: false,
  events: [
    { type: 'run_start', chapterId: CHAPTER_ID, companionId: 'companion.lan', run: 1, day: 1, at },
    { type: 'day_start', run: 1, day: 2, at: at * 2 },
    { type: 'run_end', result: 'lost', reason: 'exhausted', run: 1, day: 4, at: at * 5 },
    { type: 'run_start', chapterId: CHAPTER_ID, companionId: 'companion.nam', run: 2, day: 1, at: at * 6 },
  ],
};

describe('T12 the command on files that do not belong together', () => {
  const cli = fileURLToPath(new URL('../../tools/playtest/run.ts', import.meta.url));
  let dir = '';
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'mkt-t12-independent-'));
    mkdirSync(join(dir, 'logs'));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });
  const exitCode = (observations: Observations, logs: Readonly<Record<string, TrialLog>> = {}) => {
    writeFileSync(join(dir, 'observations.json'), JSON.stringify(observations));
    for (const [code, log] of Object.entries(logs)) {
      writeFileSync(join(dir, 'logs', `${code}.json`), JSON.stringify(log));
    }
    return spawnSync(process.execPath, [cli, dir], { encoding: 'utf8' }).status;
  };

  it('T12-B control: one record that agrees ends with 0', () => {
    expect(exitCode(sheet([{}, {}, {}, {}, {}]), { P1: RECORD })).toBe(0);
  });

  it('T12-B one record handed in for two people does not pass', () => {
    expect(exitCode(sheet([{}, {}, {}, {}, {}]), { P1: RECORD, P2: RECORD })).not.toBe(0);
  });

  it('T12-B a sheet that still has the placeholder of the guide as its build does not pass', () => {
    expect(exitCode({ ...sheet([{}, {}, {}, {}, {}]), build: 'chép mã bản dựng vào đây' })).not.toBe(0);
  });

  it('T12-B a build with uncommitted changes does not pass, since two of them share one code', () => {
    const build = '7c9afdc00000-dirty';
    expect(exitCode({ ...sheet([{}, {}, {}, {}, {}]), build }, { P1: { ...RECORD, build } })).not.toBe(0);
  });
});
