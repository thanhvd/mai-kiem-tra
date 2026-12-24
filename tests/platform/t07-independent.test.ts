/*
 * Independent QA of T07 (T07-A, T07-B, QA02, QA05, QA12), derived from the spec and plan section 08.
 * The kills are real SIGKILLs of a Node process on a SQLite file. They say nothing about the
 * Capacitor plugin, a browser, a phone, or a power cut.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it } from 'vitest';
import { applyProfileCommand, createProfile, createRng, err, nextRandom, ok } from '@mkt/core';
import type { ProfileCommand, ProfileState, RunAction, RunPhase, RunState } from '@mkt/core';
import {
  createIndexedDbStore,
  createProfileSession,
  createSqliteStore,
  decodeSnapshot,
  encodeSnapshot,
  PROFILE_FORMAT,
} from '@mkt/platform';
import type { KeyValueStore, ProfileSession } from '@mkt/platform';
import { decide, eventsOfType, GEAR, policy, REAL_CONTEXT } from '../core/support.ts';
import type { Policy } from '../core/support.ts';
import { adapterFor, commandIdOf, contextFor, nextCommand, sessionOn } from './t07-play.ts';
import type { Acknowledged, KillMoment, PlayerOptions } from './t07-play.ts';

const PLAYER = fileURLToPath(new URL('t07-player.ts', import.meta.url));
const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    cleanup();
  }
});

function newFile(): string {
  const folder = mkdtempSync(join(tmpdir(), 'mkt-t07-'));
  cleanups.push(() => {
    rmSync(folder, { recursive: true });
  });
  return join(folder, 'save.db');
}

/** Every call is one more start of the app on the same file. */
function openStore(path: string): KeyValueStore {
  return createSqliteStore(() => {
    const database = new DatabaseSync(path);
    cleanups.push(() => {
      database.close();
    });
    return Promise.resolve(adapterFor(database));
  });
}

async function opened(store: KeyValueStore, profileId?: string): Promise<ProfileSession> {
  const session = sessionOn(store, profileId);
  expect(await session.open()).toMatchObject({ ok: true, value: { runProblem: null, recovered: false } });
  return session;
}

function profileOf(session: ProfileSession): ProfileState {
  const profile = session.getProfile();
  if (!profile) {
    throw new Error('The session is not open');
  }
  return profile;
}

function runOf({ run }: ProfileState): RunState {
  if (!run) {
    throw new Error('No run');
  }
  return run;
}

function at<T>(items: readonly T[], index: number): T {
  const item = items.at(index);
  if (item === undefined) {
    throw new Error(`Nothing at ${String(index)}`);
  }
  return item;
}

/** The uninterrupted run, without any storage. Entry i is the profile at revision i. */
function uninterrupted(seed: number, choices: Policy): ProfileState[] {
  const profiles = [createProfile('profile-1')];
  for (;;) {
    const profile = at(profiles, -1);
    const command = nextCommand(profile, seed, choices);
    if (!command) {
      return profiles;
    }
    const applied = applyProfileCommand(REAL_CONTEXT, profile, command, GEAR);
    if (!applied.ok) {
      throw new Error(applied.error.code);
    }
    profiles.push(applied.value.profile);
  }
}

interface Scenario {
  readonly seed: number;
  readonly choices: Policy;
  readonly expected: readonly ProfileState[];
}

const isAsking = (phase: RunPhase) => 'question' in phase && phase.question !== null;

/** Runs with the real battle rules that use the milk and still win, so all points of QA05 occur. */
function findScenarios(count: number): Scenario[] {
  const found: Scenario[] = [];
  for (let seed = 1; found.length < count; seed += 1) {
    if (seed > 5000) {
      throw new Error('Not enough runs with milk and a victory');
    }
    const choices = policy({
      day8: seed % 2 ? 'study' : 'search',
      english: seed % 5 < 2 ? 'right' : 'wrong',
      level: seed % 3 ? 'A1' : 'A2',
    });
    const expected = uninterrupted(seed, choices);
    const { phase, revived } = runOf(at(expected, -1));
    if (revived && phase.kind === 'finished' && phase.result === 'won') {
      found.push({ seed, choices, expected });
    }
  }
  return found;
}

const SCENARIOS = findScenarios(5);

function play(
  options: PlayerOptions,
  /** Whether to kill after this line. */
  shouldKill: (line: Acknowledged, count: number) => boolean = () => false,
): Promise<{ acknowledged: Acknowledged[]; signal: string | null; code: number | null; errors: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', PLAYER, JSON.stringify(options)]);
    const acknowledged: Acknowledged[] = [];
    let rest = '';
    let errors = '';
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
      const lines = (rest + chunk).split('\n');
      rest = lines.pop() ?? '';
      for (const text of lines) {
        const line = JSON.parse(text) as Acknowledged;
        acknowledged.push(line);
        if (shouldKill(line, acknowledged.length)) {
          child.kill('SIGKILL');
        }
      }
    });
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => {
      errors += chunk;
    });
    child.on('error', reject);
    child.on('close', (code, signal) => {
      resolve({ acknowledged, signal, code, errors });
    });
  });
}

const POINTS: Record<string, (profiles: readonly ProfileState[]) => number> = {
  'card drawn': (profiles) => profiles.findIndex(({ run }) => run?.phase.kind === 'card'),
  'question open': (profiles) => profiles.findIndex(({ run }) => run !== null && isAsking(run.phase)),
  'revive offered': (profiles) => profiles.findIndex(({ run }) => run?.phase.kind === 'revive'),
  'revive used': (profiles) => profiles.findIndex(({ run }) => run?.revived === true),
  'reward received': (profiles) => profiles.length - 1,
};
const MOMENTS: readonly KillMoment[] = ['before_write', 'in_transaction', 'before_answer', 'idle', 'playing'];

describe('T07-B QA05 SIGKILL of a Node process on a SQLite file', () => {
  for (const [point, find] of Object.entries(POINTS)) {
    it.each(MOMENTS.map((moment, index) => ({ moment, ...at(SCENARIOS, index) })))(
      `${point}, killed at "$moment" (seed $seed)`,
      { timeout: 60_000 },
      async ({ moment, seed, choices, expected }) => {
        const target = find(expected);
        expect(target).toBeGreaterThan(1);
        const path = newFile();
        const options: PlayerOptions = { path, seed, choices, journalMode: 'DELETE', kill: { moment, revision: target } };
        const life = await play(options, ({ revision }) => revision === target);
        expect(life.errors).toBe('');
        expect(life.signal).toBe('SIGKILL');
        if (moment === 'in_transaction') {
          // Left behind by the open transaction. SQLite has to roll it back on the next start.
          expect(statSync(`${path}-journal`).size).toBeGreaterThan(0);
        }

        const acknowledged = Math.max(...life.acknowledged.map(({ revision }) => revision));
        const session = await opened(openStore(path));
        const saved = profileOf(session);
        if (moment === 'before_write' || moment === 'in_transaction') {
          expect([acknowledged, saved.revision]).toEqual([target - 1, target - 1]);
        } else if (moment === 'before_answer') {
          expect([acknowledged, saved.revision]).toEqual([target - 1, target]);
        } else if (moment === 'idle') {
          expect([acknowledged, saved.revision]).toEqual([target, target]);
        } else {
          expect(acknowledged).toBeGreaterThanOrEqual(target);
          // At most the one command that was on its way.
          expect(saved.revision - acknowledged).toBeGreaterThanOrEqual(0);
          expect(saved.revision - acknowledged).toBeLessThanOrEqual(1);
        }
        // Choices, turn, random state, choice order, journal, coins and ledger, all at once.
        expect(saved).toEqual(at(expected, saved.revision));

        // The app does not know whether the interrupted command arrived. It sends the same ID again.
        const retry = nextCommand(at(expected, target - 1), seed, choices);
        if (!retry) {
          throw new Error('Nothing to retry');
        }
        expect(await session.dispatch(retry)).toMatchObject({ ok: true, value: { duplicate: saved.revision >= target } });
        expect(profileOf(session)).toEqual(at(expected, Math.max(saved.revision, target)));

        const rest = await play({ ...options, kill: null });
        expect(rest).toMatchObject({ code: 0, signal: null, errors: '' });
        const final = profileOf(await opened(openStore(path)));
        expect(final).toEqual(expected.at(-1));
        expect([final.coins, final.ledger.length]).toEqual([150, 1]);
      },
    );
  }

  it.each(['DELETE', 'WAL'] as const)(
    'reaches the same end when killed again and again, journal mode %s',
    { timeout: 60_000 },
    async (journalMode) => {
      let kills = 0;
      for (const [index, { seed, choices, expected }] of SCENARIOS.slice(0, 3).entries()) {
        const path = newFile();
        const end = expected.length - 1;
        let known = 0;
        for (let life = 0; known < end; life += 1) {
          expect(life).toBeLessThan(expected.length);
          // Killed while playing, after one to five acknowledged commands.
          const after = 1 + ((life * 7 + index) % 5);
          const { acknowledged, signal, errors } = await play(
            { path, seed, choices, journalMode, kill: { moment: 'playing', revision: 0 } },
            (_line, count) => count === after,
          );
          expect([errors, signal]).toEqual(['', 'SIGKILL']);
          kills += 1;
          known = Math.max(known, ...acknowledged.map(({ revision }) => revision));
          const saved = profileOf(await opened(openStore(path)));
          expect(saved.revision).toBeGreaterThanOrEqual(known);
          expect(saved.revision).toBeLessThanOrEqual(known + 1);
          expect(saved).toEqual(at(expected, saved.revision));
          known = saved.revision;
        }
        expect(known).toBe(end);
      }
      expect(kills).toBeGreaterThanOrEqual(9);
    },
  );

  it('T07-A pays once for 100 restarts that each send the reward command again', { timeout: 60_000 }, async () => {
    const { seed, choices, expected } = at(SCENARIOS, 0);
    const path = newFile();
    const target = expected.length - 1;
    await play({ path, seed, choices, journalMode: 'DELETE', kill: { moment: 'before_answer', revision: target } });
    expect(existsSync(path)).toBe(true);
    const reward = nextCommand(at(expected, target - 1), seed, choices);
    if (reward?.type !== 'play') {
      throw new Error('The reward command is a play command');
    }
    for (let sent = 0; sent < 100; sent += 1) {
      const session = await opened(openStore(path));
      expect(await session.dispatch(reward)).toMatchObject({ ok: true, value: { duplicate: true, events: [] } });
      expect(profileOf(session)).toEqual(expected.at(-1));
    }
    const session = await opened(openStore(path));
    const start = { type: 'start_run', commandId: 'start-2', at: 9000, runId: 'second', chapterId: 'c3', seed: 5, companionId: null } as const;
    expect(await session.dispatch({ ...start, expectedRevision: target - 1 })).toMatchObject({
      ok: false,
      error: { code: 'stale_revision' },
    });
    // The late answer to an old screen arrives after the next run has started.
    expect(await session.dispatch({ ...start, expectedRevision: target })).toMatchObject({ ok: true });
    expect(await session.dispatch(reward)).toMatchObject({ ok: false, error: { code: 'wrong_run' } });
    const { coins, ledger } = profileOf(await opened(openStore(path)));
    expect([coins, ledger.length]).toEqual([150, 1]);
  });
});

const isStorageError = (code: string) => code.startsWith('storage_') || code === 'conflict';

/** Steps through faults. The write either never arrives, or arrives without an answer. */
function withFault(store: KeyValueStore) {
  let next: 'lost' | 'lost_answer' | null = null;
  const faulty: KeyValueStore = {
    get: (key) => store.get(key),
    replace: async (key, expected, value) => {
      const fault = next;
      next = null;
      if (fault === 'lost') {
        return err({ code: 'storage_failed' });
      }
      const result = await store.replace(key, expected, value);
      return fault === 'lost_answer' ? err({ code: 'storage_failed' }) : result;
    },
  };
  return {
    store: faulty,
    failNext: (fault: 'lost' | 'lost_answer') => {
      next = fault;
    },
  };
}

describe('QA02 a wrong answer cannot be turned into a right one', () => {
  it.each([
    { level: 'A1', seed: 11 },
    { level: 'A2', seed: 12 },
  ] as const)('keeps one result per question through restarts ($level)', async ({ level, seed }) => {
    const choices = policy({ english: 'wrong', level, day8: 'study' });
    const expected = uninterrupted(seed, choices);
    const path = newFile();
    let session = await opened(openStore(path));
    const kinds = new Set<string>();

    for (let command = nextCommand(profileOf(session), seed, choices); command; command = nextCommand(profileOf(session), seed, choices)) {
      const before = profileOf(session);
      expect(await session.dispatch(command)).toMatchObject({ ok: true, value: { duplicate: false } });
      const phase = before.run?.phase;
      if (command.type !== 'play' || !phase || !('question' in phase) || !phase.question) {
        continue;
      }
      kinds.add(phase.kind);
      const { questionId, choiceOrder } = phase.question;
      const right: RunAction = { type: 'answer_question', choiceId: `${questionId}.right` };
      expect(choiceOrder).toContain(right.choiceId);
      const answered = profileOf(session);
      const play = command.command;
      const attempts = [
        // The same tap again, the same ID with another answer, and new taps with the old or new revision.
        { command: play, answer: { ok: true, value: { duplicate: true, events: [] } } },
        { command: { ...play, action: right }, answer: { ok: true, value: { duplicate: true, events: [] } } },
        { command: { ...play, commandId: 'late', action: right }, answer: { ok: false, error: { code: 'stale_revision' } } },
        {
          command: { ...play, commandId: 'again', expectedRevision: runOf(answered).revision, action: right },
          answer: { ok: false, error: { code: 'action_not_allowed' } },
        },
        {
          command: { ...play, commandId: 'reopen', expectedRevision: runOf(answered).revision, action: { type: 'open_question', level } as const },
          answer: { ok: false, error: { code: 'action_not_allowed' } },
        },
      ];
      for (const attempt of attempts) {
        session = await opened(openStore(path));
        expect(profileOf(session)).toEqual(answered);
        expect(await session.dispatch({ type: 'play', command: attempt.command })).toMatchObject(attempt.answer);
        expect(profileOf(session)).toEqual(answered);
      }
      const results = eventsOfType(runOf(answered), 'question_answered').filter((event) => event.questionId === questionId);
      expect(results).toEqual([expect.objectContaining({ correct: false })]);
      expect(eventsOfType(runOf(answered), 'armor_break_gained')).toEqual([]);
      expect(answered.coins).toBe(0);
    }
    expect([...kinds].sort()).toEqual(['battle', 'english']);
    expect(profileOf(session)).toEqual(expected.at(-1));
    expect(profileOf(session).ledger).toHaveLength(1);
  });

  it.each(['english', 'battle'] as const)('counts the first answer that was really saved (%s)', async (kind) => {
    const seed = 11;
    const choices = policy({ english: 'wrong' });
    const expected = uninterrupted(seed, choices);
    const asking = at(
      expected.filter(({ run }) => run?.phase.kind === kind && isAsking(run.phase)),
      0,
    );
    const wrong = nextCommand(asking, seed, choices);
    const right = nextCommand(asking, seed, policy({ english: 'right' }));
    if (wrong?.type !== 'play' || right?.type !== 'play') {
      throw new Error('Expected answers');
    }
    const rightTap: ProfileCommand = { type: 'play', command: { ...right.command, commandId: 'right-tap' } };
    for (const fault of ['lost', 'lost_answer'] as const) {
      for (const restart of [false, true]) {
        const path = newFile();
        const device = withFault(openStore(path));
        let session = await opened(device.store);
        while (profileOf(session).revision < asking.revision) {
          const command = nextCommand(profileOf(session), seed, choices);
          expect(command && (await session.dispatch(command))).toMatchObject({ ok: true });
        }
        device.failNext(fault);
        expect(await session.dispatch(wrong)).toEqual({ ok: false, error: { code: 'storage_failed' } });
        if (restart) {
          session = await opened(openStore(path));
        }
        const result = await session.dispatch(rightTap);
        expect(result.ok).toBe(fault === 'lost');
        // The old tap wakes up last and must not add anything.
        const before = profileOf(session);
        await session.dispatch(wrong);
        expect(profileOf(session)).toEqual(before);
        const saved = profileOf(await opened(openStore(path)));
        expect(saved).toEqual(before);
        const { question } = asking.run?.phase as { question: { questionId: string } };
        const answers = eventsOfType(runOf(saved), 'question_answered').filter(({ questionId }) => questionId === question.questionId);
        expect(answers.map(({ correct }) => correct)).toEqual([fault === 'lost']);
        expect(saved.revision).toBe(asking.revision + 1);
      }
    }
  });
});

describe('QA12 a bad file at the level of decodeSnapshot (there is no import screen yet)', () => {
  const { expected } = at(SCENARIOS, 0);
  const paid = at(expected, -1);
  const { version: current } = PROFILE_FORMAT;
  const good = encodeSnapshot(current, 7, paid);
  const sealed = (data: unknown, version = current) => encodeSnapshot(version, 7, data);
  const [entry] = paid.ledger;

  it.each<[string, string, string]>([
    ['a newer version', sealed(paid, current + 1), 'newer_version'],
    ['a much newer version', sealed({ anything: true }, 999), 'newer_version'],
    ['version 0, which never existed', sealed(paid, 0), 'migration_failed'],
    ['a version edited by hand', good.replace(/^mkt-save \d+ /, `mkt-save ${String(current + 1)} `), 'damaged'],
    ['a sequence edited by hand', good.replace(' 7 ', ' 8 '), 'damaged'],
    ['coins edited by hand', good.replace('"coins":150', '"coins":999'), 'damaged'],
    ['coins edited with a new checksum', sealed({ ...paid, coins: 999 }), 'invalid_data'],
    ['coins and ledger edited together', sealed({ ...paid, coins: 999, ledger: [{ ...entry, delta: 999 }] }), 'invalid_data'],
    ['coins as text', sealed({ ...paid, coins: '150' }), 'invalid_data'],
    ['coins beyond exact numbers', sealed({ ...paid, coins: 2 ** 53, ledger: [{ ...entry, delta: 2 ** 53 }] }), 'invalid_data'],
    ['a purchase', sealed({ ...paid, purchases: ['chapter_4'] }), 'invalid_data'],
    ['a ranking score', sealed({ ...paid, run: { ...runOf(paid), rankScore: 5 } }), 'invalid_data'],
    ['a purchase in the ledger', sealed({ ...paid, coins: 151, ledger: [...paid.ledger, { ...entry, operationId: 'buy', sourceId: 'shop', kind: 'purchase', delta: 1 }] }), 'invalid_data'],
    ['only the header', good.slice(0, good.indexOf('\n')), 'damaged'],
    ['a cut inside the last bracket', good.slice(0, -1), 'damaged'],
    ['a line end added by an editor', `${good}\n`, 'damaged'],
    ['Windows line ends', good.replace('\n', '\r\n'), 'damaged'],
    ['a byte order mark', `\uFEFF${good}`, 'damaged'],
    ['bare JSON', JSON.stringify(paid), 'damaged'],
    ['nothing', '', 'damaged'],
    ['a sealed cut body', sealed(undefined), 'invalid_data'],
  ])('refuses %s with a reason and leaves the current save alone', async (_name, file, code) => {
    expect(file).not.toBe(good);
    const path = newFile();
    const { seed, choices } = at(SCENARIOS, 1);
    const session = await opened(openStore(path));
    for (let sent = 0; sent < 5; sent += 1) {
      const command = nextCommand(profileOf(session), seed, choices);
      expect(command && (await session.dispatch(command))).toMatchObject({ ok: true });
    }
    const before = profileOf(session);
    expect(decodeSnapshot(file, PROFILE_FORMAT)).toEqual({ ok: false, error: { code } });
    expect(profileOf(session)).toBe(before);
    expect(profileOf(await opened(openStore(path)))).toEqual(before);
    expect(decodeSnapshot(good, PROFILE_FORMAT)).toEqual({ ok: true, value: paid });
  });
});

/** Reproducible choices: the same seed gives the same interleaving. */
function chanceOf(seed: number) {
  let rng = createRng(Math.imul(seed, 0x9e3779b1));
  const below = (limit: number): number => {
    const draw = nextRandom(rng);
    rng = draw.rng;
    return Math.floor(draw.value * limit);
  };
  return { below, percent: (share: number) => below(100) < share };
}
type Chance = ReturnType<typeof chanceOf>;

/** Watches every value that reaches the device and fails if the history is not one straight line. */
function createAudit() {
  let last: ProfileState | null = null;
  const commandIds = new Set<string>();
  let finished = 0;
  return {
    commandIds,
    last: () => last,
    finished: () => finished,
    add(text: string) {
      const decoded = decodeSnapshot(text, PROFILE_FORMAT);
      if (!decoded.ok) {
        throw new Error(`Unreadable save: ${decoded.error.code}`);
      }
      const next = decoded.value;
      const run = runOf(next);
      expect(next.revision).toBe((last?.revision ?? 0) + 1);
      expect(next.coins).toBe(next.ledger.reduce((sum, { delta }) => sum + delta, 0));
      expect(new Set(next.ledger.map(({ operationId }) => operationId)).size).toBe(next.ledger.length);
      if (last) {
        expect(next.profileId).toBe(last.profileId);
        expect(next.ledger.slice(0, last.ledger.length)).toEqual(last.ledger);
        if (last.run?.runId === run.runId) {
          expect(run.journal.slice(0, -1)).toEqual(last.run.journal);
        } else {
          expect(last.run?.phase.kind).toBe('finished');
          expect(run.journal).toHaveLength(1);
        }
      }
      finished += run.phase.kind === 'finished' ? 1 : 0;
      expect(next.ledger).toHaveLength(finished);
      const { commandId } = at(run.journal, -1);
      expect(commandIds.has(commandId)).toBe(false);
      commandIds.add(commandId);
      last = next;
    },
  };
}
type Audit = ReturnType<typeof createAudit>;

function chaoticStore(inner: KeyValueStore, audit: Audit, chance: Chance, faults: { percent: number }): KeyValueStore {
  const pause = async () => {
    for (let ticks = chance.below(8); ticks > 0; ticks -= 1) {
      await Promise.resolve();
    }
  };
  const fail = () => {
    if (chance.percent(50)) {
      throw new Error('Injected');
    }
    return err({ code: chance.percent(50) ? 'storage_full' : 'storage_failed' } as const);
  };
  return {
    get: async (key) => {
      await pause();
      if (chance.percent(faults.percent)) {
        return fail();
      }
      const result = await inner.get(key);
      await pause();
      return result;
    },
    replace: async (key, expected, value) => {
      await pause();
      if (chance.percent(faults.percent)) {
        return fail();
      }
      const result = await inner.replace(key, expected, value);
      if (result.ok && result.value === 'written') {
        audit.add(value);
      }
      await pause();
      return chance.percent(faults.percent) ? fail() : result;
    },
  };
}

function memoryStore(): KeyValueStore {
  const values = new Map<string, string>();
  return {
    get: (key) => Promise.resolve(ok(values.get(key) ?? null)),
    replace: (key, expected, value) => {
      if ((values.get(key) ?? null) !== expected) {
        return Promise.resolve(ok('conflict'));
      }
      values.set(key, value);
      return Promise.resolve(ok('written'));
    },
  };
}

interface Tally {
  acknowledged: number;
  duplicates: number;
  refused: number;
  failed: number;
  restarts: number;
  runs: number;
}

/** One player who taps, retries, repeats old taps, and restarts the app, all at random. */
async function playChaotically(name: string, steps: number, store: KeyValueStore, audit: Audit, chance: Chance, tally: Tally) {
  const accepted: ProfileCommand[] = [];
  let ids = 0;
  let known = 0;
  let pending: ProfileCommand | null = null;

  async function start(): Promise<ProfileSession> {
    const session = sessionOn(store, `profile-${name}`);
    const saved = audit.last()?.revision ?? 0;
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const result = await session.open();
      if (result.ok) {
        expect(result.value).toMatchObject({ recovered: false, runProblem: null });
        expect(result.value.profile.revision).toBeGreaterThanOrEqual(saved);
        return session;
      }
      expect(isStorageError(result.error.code)).toBe(true);
    }
    throw new Error('Never opened');
  }

  function invent({ revision, run }: ProfileState): ProfileCommand {
    ids += 1;
    const commandId = `${name}-${String(ids)}`;
    if (!run || run.phase.kind === 'finished') {
      return {
        type: 'start_run',
        commandId,
        expectedRevision: revision,
        at: ids,
        runId: `run-${commandId}`,
        chapterId: 'c3',
        seed: chance.below(1000),
        companionId: 'companion.lan',
      };
    }
    const english = (['skip', 'right', 'wrong', 'open_then_skip'] as const)[chance.below(4)] ?? 'skip';
    const action = decide(run, policy({ english, variant: chance.below(4) }));
    // Now and then a tap on a screen that is out of date.
    const expectedRevision = Math.max(0, run.revision - (chance.percent(5) ? 1 : 0));
    return { type: 'play', command: { runId: run.runId, commandId, expectedRevision, at: ids, action } };
  }

  let session = await start();
  for (let step = 0; step < steps; step += 1) {
    if (chance.percent(6)) {
      session = await start();
      tally.restarts += 1;
    }
    const profile = profileOf(session);
    expect(profile.revision).toBeGreaterThanOrEqual(known);
    known = profile.revision;
    const repeated = chance.percent(10) ? accepted[chance.below(accepted.length)] : undefined;
    const command: ProfileCommand = repeated ?? pending ?? invent(profile);
    const id = commandIdOf(command);
    const result = await session.dispatch(command);
    if (result.ok) {
      // Acknowledged, so it must already be on the device. The audit keeps it there.
      expect(audit.commandIds.has(id)).toBe(true);
      // Not the other way round: moving on to a choice has no events either.
      expect(result.value.duplicate && result.value.events.length > 0).toBe(false);
      accepted.push(command);
      tally[result.value.duplicate ? 'duplicates' : 'acknowledged'] += 1;
    } else if (isStorageError(result.error.code)) {
      tally.failed += 1;
    } else {
      tally.refused += 1;
      if (audit.commandIds.has(id)) {
        // Saved earlier, refused now. Only acceptable when its run is history.
        const runId = command.type === 'play' ? command.command.runId : command.runId;
        expect(audit.last()?.run?.runId).not.toBe(runId);
      }
    }
    if (command === pending || !repeated) {
      pending = !result.ok && isStorageError(result.error.code) && chance.percent(80) ? command : null;
    }
  }
  return accepted;
}

async function explore(seed: number, players: number, steps: number, inner: () => KeyValueStore, tally: Tally): Promise<void> {
  const chance = chanceOf(seed);
  const audit = createAudit();
  const faults = { percent: seed % 4 === 0 ? 0 : 8 };
  const accepted = await Promise.all(
    Array.from({ length: players }, (_, index) =>
      playChaotically(`s${String(index)}`, steps, chaoticStore(inner(), audit, chance, faults), audit, chance, tally),
    ),
  );
  const final = profileOf(await opened(inner()));
  expect(final).toEqual(audit.last());
  expect(audit.commandIds.size).toBe(final.revision);
  expect(final.ledger).toHaveLength(audit.finished());
  for (const command of accepted.flat()) {
    expect(audit.commandIds.has(commandIdOf(command))).toBe(true);
  }
  tally.runs += audit.finished();
}

describe('T07 random interleavings of sessions on one device, with injected faults', () => {
  it.each([
    { device: 'memory', seeds: 40, players: 2, steps: 130 },
    { device: 'memory', seeds: 15, players: 3, steps: 100 },
    { device: 'fake IndexedDB', seeds: 6, players: 2, steps: 110 },
  ])('$players sessions on $device, $seeds seeds', { timeout: 120_000 }, async ({ device, seeds, players, steps }) => {
    const tally: Tally = { acknowledged: 0, duplicates: 0, refused: 0, failed: 0, restarts: 0, runs: 0 };
    for (let seed = 1; seed <= seeds; seed += 1) {
      const shared = memoryStore();
      const factory = new IDBFactory();
      const inner = device === 'memory' ? () => shared : () => createIndexedDbStore(() => factory);
      try {
        await explore(seed, players, steps, inner, tally);
      } catch (error) {
        throw new Error(`Seed ${String(seed)} with ${String(players)} sessions on ${device}`, { cause: error });
      }
    }
    console.info(`T07 interleavings, ${String(players)} sessions on ${device}: ${JSON.stringify(tally)}`);
    // Otherwise the search did not reach what it is meant to check.
    for (const count of Object.values(tally)) {
      expect(count).toBeGreaterThan(0);
    }
  });
});

it('T07 the interleaving check itself notices a device that ignores the expected value', async () => {
  const values = new Map<string, string>();
  const blind: KeyValueStore = {
    get: (key) => Promise.resolve(ok(values.get(key) ?? null)),
    replace: (key, _expected, value) => {
      values.set(key, value);
      return Promise.resolve(ok('written'));
    },
  };
  const tally: Tally = { acknowledged: 0, duplicates: 0, refused: 0, failed: 0, restarts: 0, runs: 0 };
  await expect(explore(1, 2, 60, () => blind, tally)).rejects.toThrow();
});

/** Plays `count` commands with IDs of its own. Returns the last one. */
async function tap(session: ProfileSession, name: string, count: number): Promise<ProfileCommand> {
  let last: ProfileCommand | null = null;
  for (let sent = 0; sent < count; sent += 1) {
    const command = nextCommand(profileOf(session), 1, policy());
    if (!command) {
      throw new Error('The run is over');
    }
    last =
      command.type === 'play'
        ? { type: 'play', command: { ...command.command, commandId: `${name}-${String(sent)}` } }
        : { ...command, commandId: `${name}-${String(sent)}`, runId: `run-of-${name}` };
    expect(await session.dispatch(last)).toMatchObject({ ok: true, value: { duplicate: false } });
  }
  if (!last) {
    throw new Error('Nothing sent');
  }
  return last;
}

const isSaved = ({ run }: ProfileState, command: ProfileCommand) =>
  run?.journal.some(({ commandId }) => commandId === commandIdOf(command)) ?? false;

describe('T07 counterexamples: "a tab that fell behind always gets a conflict"', () => {
  it('keeps the acknowledged command of a tab that recovered a damaged save while another tab was open', async () => {
    const store = memoryStore();
    const first = await opened(store);
    // Four writes: slot A holds 3, slot B holds 4, which is the newest.
    await tap(first, 'first', 4);
    const newest = await store.get('save.slot_b');
    await store.replace('save.slot_b', newest.ok ? newest.value : null, 'damaged');

    const second = sessionOn(store);
    expect(await second.open()).toMatchObject({ ok: true, value: { recovered: true, profile: { revision: 3 } } });
    const acknowledged = await tap(second, 'second', 1);

    const next = nextCommand(profileOf(first), 1, policy());
    const answer = next && (await first.dispatch(next));
    const saved = profileOf(await opened(store));
    expect({ firstWasAccepted: answer?.ok, secondIsSaved: isSaved(saved, acknowledged) }).toEqual({
      firstWasAccepted: false,
      secondIsSaved: true,
    });
  });

  it('keeps the acknowledged command of a tab that started over after the device was cleared', async () => {
    let device = memoryStore();
    const store: KeyValueStore = {
      get: (key) => device.get(key),
      replace: (key, expected, value) => device.replace(key, expected, value),
    };
    const first = await opened(store, 'old');
    // One write only, so the slot it aims at next is still empty, before and after the clearing.
    await tap(first, 'first', 1);
    device = memoryStore();
    const second = await opened(store, 'new');
    const acknowledged = await tap(second, 'second', 1);

    const next = nextCommand(profileOf(first), 1, policy());
    const answer = next && (await first.dispatch(next));
    const saved = profileOf(await opened(store));
    expect({ firstWasAccepted: answer?.ok, secondIsSaved: isSaved(saved, acknowledged) }).toEqual({
      firstWasAccepted: false,
      secondIsSaved: true,
    });
  });

  it('still recognises the reward command after an update dropped the content of the finished run', async () => {
    const { seed, choices, expected } = at(SCENARIOS, 0);
    const store = memoryStore();
    const session = await opened(store);
    let last: ProfileCommand | null = null;
    for (let command = nextCommand(profileOf(session), seed, choices); command; command = nextCommand(profileOf(session), seed, choices)) {
      expect(await session.dispatch(command)).toMatchObject({ ok: true });
      last = command;
    }
    const updated = createProfileSession({
      store,
      contextFor: (chapterId, version) => (version === null ? contextFor(chapterId, null) : null),
      gear: GEAR,
      newProfileId: () => 'unused',
    });
    expect(await updated.open()).toMatchObject({ ok: true, value: { runProblem: null } });
    expect(last && (await updated.dispatch(last))).toMatchObject({ ok: true, value: { duplicate: true } });
    expect(profileOf(updated)).toEqual(expected.at(-1));
  });
});
