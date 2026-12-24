import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it } from 'vitest';
import { err } from '@mkt/core';
import type { ProfileCommand, ProfileState, RunContext, RunState } from '@mkt/core';
import {
  createIndexedDbStore,
  createProfileSession,
  createSnapshotStore,
  createSqliteStore,
  decodeSnapshot,
  encodeSnapshot,
  PROFILE_FORMAT,
} from '@mkt/platform';
import type { KeyValueStore, ProfileSession, SnapshotFormat, SqliteDatabase } from '@mkt/platform';
import { CONTEXT, GEAR, newRunOf, policy, record } from '../core/support.ts';

/*
 * Saving on a real SQL engine and an in-memory IndexedDB. Killing the real app or browser is not
 * covered here: an interruption is a write that fails, throws, or arrives without an answer.
 */
const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) {
    rmSync(folder, { recursive: true });
  }
});

function newFile(): string {
  const folder = mkdtempSync(join(tmpdir(), 'mkt-save-'));
  folders.push(folder);
  return join(folder, 'save.db');
}

function openFile(path: string, setup = ''): Promise<SqliteDatabase> {
  const database = new DatabaseSync(path);
  database.exec(setup);
  return Promise.resolve({
    execute: (sql) => Promise.resolve(database.exec(sql)),
    run: (sql, values) => Promise.resolve(database.prepare(sql).run(...values)),
    query: (sql, values) => Promise.resolve({ values: database.prepare(sql).all(...values) }),
  });
}

/** Each call of the returned function acts like one more start of the app. */
const devices: Record<string, () => () => KeyValueStore> = {
  IndexedDB: () => {
    const factory = new IDBFactory();
    return () => createIndexedDbStore(() => factory);
  },
  SQLite: () => {
    const path = newFile();
    return () => createSqliteStore(() => openFile(path));
  },
};
const eachDevice = Object.entries(devices);

const FAULTS = ['full', 'fails', 'throws', 'lost_answer'] as const;
type Fault = (typeof FAULTS)[number];
const FAULT_CODES = {
  full: 'storage_full',
  fails: 'storage_failed',
  throws: 'storage_failed',
  // The write did happen, but the caller is told that it failed.
  lost_answer: 'storage_failed',
} as const;

/** Takes one entry of `writes` or `reads` per call. Null, or an empty list, lets the call through. */
function breakable(store: KeyValueStore) {
  const writes: (Fault | null)[] = [];
  const reads: ('fails' | null)[] = [];
  const faulty: KeyValueStore = {
    get: async (key) => (reads.shift() ? err({ code: 'storage_failed' }) : store.get(key)),
    replace: async (key, expected, value) => {
      const fault = writes.shift();
      if (!fault) {
        return store.replace(key, expected, value);
      }
      if (fault === 'throws') {
        throw new Error('The app was interrupted');
      }
      if (fault === 'lost_answer') {
        await store.replace(key, expected, value);
      }
      return err({ code: FAULT_CODES[fault] });
    },
  };
  return { store: faulty, writes, reads };
}

const KEYS = ['save.slot_a', 'save.slot_b', 'save.backup'] as const;

async function textAt(store: KeyValueStore, key: string): Promise<string | null> {
  const read = await store.get(key);
  if (!read.ok) {
    throw new Error(read.error.code);
  }
  return read.value;
}

const everything = (store: KeyValueStore) => Promise.all(KEYS.map((key) => textAt(store, key)));

async function overwrite(store: KeyValueStore, key: string, text: string): Promise<void> {
  expect(await store.replace(key, await textAt(store, key), text)).toEqual({ ok: true, value: 'written' });
}

const failed = (code: string) => ({ ok: false, error: { code } });
const refused = (code: string) => ({ ok: false, error: expect.objectContaining({ code }) as unknown });

const RECORDING = record(newRunOf(3), policy());
/** COMMANDS[i] leads to RECORDING.states[i]. The last one is the command that pays. */
const COMMANDS: readonly ProfileCommand[] = [
  {
    type: 'start_run',
    commandId: 'cmd-0',
    expectedRevision: 0,
    at: 1000,
    runId: 'run-3',
    chapterId: 'c3',
    seed: 3,
    companionId: 'companion.lan',
  },
  ...RECORDING.commands.map((command) => ({ type: 'play', command }) as const),
];
const LAST = commandAt(COMMANDS.length - 1);
const PAID = {
  coins: 150,
  ledger: [
    {
      operationId: 'first_clear:c3',
      kind: 'first_clear',
      delta: 150,
      itemId: 'item.rare_pencil_case',
      sourceId: 'run-3',
      createdAt: 1000 + RECORDING.commands.length - 1,
    },
  ],
};

function commandAt(index: number): ProfileCommand {
  const command = COMMANDS[index];
  if (!command) {
    throw new Error(`No command ${String(index)}`);
  }
  return command;
}

/** The same move as a player who does not know that it was already made. */
function asNewCommand(command: ProfileCommand): ProfileCommand {
  return command.type === 'play'
    ? { type: 'play', command: { ...command.command, commandId: 'another-id' } }
    : { ...command, commandId: 'another-id' };
}

/** An open question whose choices are not in the order of the question bank, where the right one is first. */
const isAskingShuffled = ({ phase }: RunState) =>
  'question' in phase && phase.question?.choiceOrder[0]?.endsWith('.right') === false;
const ASKING = RECORDING.states.findIndex(isAskingShuffled);

const bundled = (chapterId: string, version: string | null): RunContext | null =>
  chapterId === 'c3' && (version === null || version === CONTEXT.contentVersion) ? CONTEXT : null;

function sessionOn(store: KeyValueStore, contextFor = bundled, profileId = 'profile-1'): ProfileSession {
  return createProfileSession({ store, contextFor, gear: GEAR, newProfileId: () => profileId });
}

async function openedOn(store: KeyValueStore): Promise<ProfileSession> {
  const session = sessionOn(store);
  expect(await session.open()).toMatchObject({ ok: true, value: { runProblem: null } });
  return session;
}

async function play(session: ProfileSession, from: number, to: number): Promise<void> {
  for (const command of COMMANDS.slice(from, to)) {
    expect(await session.dispatch(command)).toMatchObject({ ok: true, value: { duplicate: false } });
  }
}

describe.each(eachDevice)('T07-A one reward on %s', (_name, createDevice) => {
  it('pays once for 100 concurrent, 100 later and 100 reopened sends of the last command', async () => {
    const start = createDevice();
    const session = await openedOn(start());
    await play(session, 0, COMMANDS.length - 1);
    expect(session.getProfile()).toMatchObject({ coins: 0, ledger: [] });

    const sends = Array.from({ length: 100 }, () => LAST);
    const results = await Promise.all(sends.map((command) => session.dispatch(command)));
    const saved = await everything(start());
    for (const command of sends) {
      results.push(await session.dispatch(command));
    }
    const reopened = await openedOn(start());
    for (const command of sends) {
      results.push(await reopened.dispatch(command));
    }

    expect(results).toHaveLength(300);
    expect(results[0]).toMatchObject({ ok: true, value: { duplicate: false } });
    for (const result of results.slice(1)) {
      expect(result).toMatchObject({ ok: true, value: { duplicate: true, events: [], profile: PAID } });
    }
    expect(session.getProfile()).toMatchObject(PAID);
    expect(reopened.getProfile()).toEqual(session.getProfile());
    expect(reopened.getProfile()?.run).toEqual(RECORDING.final);
    expect(await everything(start())).toEqual(saved);
  });

  it('refuses a new command with an old revision and leaves the device alone', async () => {
    const start = createDevice();
    const session = await openedOn(start());
    await play(session, 0, 6);
    const [saved, profile] = [await everything(start()), session.getProfile()];
    expect(await session.dispatch(asNewCommand(commandAt(5)))).toEqual(refused('stale_revision'));
    expect(await session.dispatch(asNewCommand(commandAt(0)))).toEqual(refused('stale_revision'));
    expect(session.getProfile()).toBe(profile);
    expect(await everything(start())).toEqual(saved);
  });

  it.each(FAULTS)('pays once when the write of the reward ends with "%s"', async (fault) => {
    const start = createDevice();
    const device = breakable(start());
    const session = await openedOn(device.store);
    await play(session, 0, COMMANDS.length - 1);
    device.writes.push(fault, fault);
    for (const command of [LAST, LAST]) {
      expect(await session.dispatch(command)).toEqual(failed(FAULT_CODES[fault]));
      expect(session.getProfile()).toMatchObject({ coins: 0, ledger: [] });
    }
    for (const duplicate of [false, true]) {
      expect(await session.dispatch(LAST)).toMatchObject({ ok: true, value: { duplicate, profile: PAID } });
    }
    expect((await openedOn(start())).getProfile()).toMatchObject(PAID);
  });

  it('lets two tabs send the paying command together', async () => {
    const start = createDevice();
    const first = await openedOn(start());
    await play(first, 0, COMMANDS.length - 1);
    const second = await openedOn(start());
    const results = await Promise.all([first.dispatch(LAST), second.dispatch(LAST)]);
    // Both compute the same text, so the slower one cannot tell it from a write of its own.
    for (const result of results) {
      expect(result).toMatchObject({ ok: true, value: { profile: PAID } });
    }
    expect(first.getProfile()).toMatchObject(PAID);
    expect(second.getProfile()).toEqual(first.getProfile());
  });
});

describe.each(eachDevice)('T07-B interrupted commands on %s', (_name, createDevice) => {
  it.each(FAULTS)('replays the recorded run exactly when every write first ends with "%s"', async (fault) => {
    const start = createDevice();
    const device = breakable(start());
    let session = await openedOn(device.store);
    for (const [index, command] of COMMANDS.entries()) {
      const before = session.getProfile();
      device.writes.push(fault);
      expect(await session.dispatch(command)).toEqual(failed(FAULT_CODES[fault]));
      expect(session.getProfile()).toBe(before);
      // Every other time the app is closed before the retry.
      const reopened = index % 2 === 1;
      if (reopened) {
        session = await openedOn(device.store);
        expect(session.getProfile()?.run).toEqual(RECORDING.states[fault === 'lost_answer' ? index : index - 1]);
      }
      const retried = await session.dispatch(command);
      expect(retried).toMatchObject({ ok: true, value: { duplicate: reopened && fault === 'lost_answer' } });
      expect(session.getProfile()?.run).toEqual(RECORDING.states[index]);
    }
    expect((await openedOn(start())).getProfile()).toMatchObject({ ...PAID, run: RECORDING.final });
  });

  it('keeps the open question, its choice order and the random state', async () => {
    const start = createDevice();
    const device = breakable(start());
    const session = await openedOn(device.store);
    await play(session, 0, ASKING + 1);
    const asked = RECORDING.states[ASKING];
    for (const fault of ['full', 'fails', 'throws'] as const) {
      device.writes.push(fault);
      expect(await session.dispatch(commandAt(ASKING + 1))).toEqual(failed(FAULT_CODES[fault]));
      const { run } = (await openedOn(start())).getProfile() ?? {};
      expect(run?.phase).toEqual(asked?.phase);
      expect(run?.rng).toEqual(asked?.rng);
      expect(run).toEqual(asked);
    }
  });

  it('shows the newest progress when another command follows a lost answer', async () => {
    const device = breakable(createDevice()());
    const session = await openedOn(device.store);
    await play(session, 0, 3);
    device.writes.push('lost_answer');
    await session.dispatch(commandAt(3));
    expect(await session.dispatch(asNewCommand(commandAt(3)))).toEqual(refused('stale_revision'));
    expect(session.getProfile()?.run).toEqual(RECORDING.states[3]);
  });
});

describe.each(eachDevice)('T07-B two sessions on one %s device', (_name, createDevice) => {
  it('never lets the one that fell behind overwrite the other', async () => {
    for (const lead of [1, 2, 3, 4]) {
      const start = createDevice();
      const first = await openedOn(start());
      await play(first, 0, 2);
      const second = await openedOn(start());
      expect(await second.dispatch(commandAt(1))).toMatchObject({ ok: true, value: { duplicate: true } });
      await play(first, 2, 2 + lead);
      const saved = await everything(start());
      expect(await second.dispatch(asNewCommand(commandAt(2)))).toEqual(refused('stale_revision'));
      expect(second.getProfile()).toEqual(first.getProfile());
      expect(await everything(start())).toEqual(saved);
      await play(second, 2 + lead, 3 + lead);
      expect(second.getProfile()?.run).toEqual(RECORDING.states[2 + lead]);
    }
  });

  it('keeps one profile when both start on an empty device', async () => {
    const start = createDevice();
    const [first, second] = [sessionOn(start(), bundled, 'one'), sessionOn(start(), bundled, 'two')];
    await Promise.all([first.open(), second.open()]);
    const results = await Promise.all([first.dispatch(commandAt(0)), second.dispatch(asNewCommand(commandAt(0)))]);
    expect(results.filter(({ ok }) => ok)).toHaveLength(1);
    expect(second.getProfile()).toEqual(first.getProfile());
  });

  it('writes nothing over the save of a newer game in another tab', async () => {
    const start = createDevice();
    const session = await openedOn(start());
    await play(session, 0, 3);
    await overwrite(start(), 'save.slot_b', encodeSnapshot(PROFILE_FORMAT.version + 1, 4, {}));
    const saved = await everything(start());
    expect(await session.dispatch(commandAt(3))).toEqual(failed('newer_version'));
    expect(await session.dispatch(commandAt(3))).toEqual(failed('newer_version'));
    expect(await sessionOn(start()).open()).toEqual(failed('newer_version'));
    expect(await everything(start())).toEqual(saved);
  });
});

describe('T07-B session limits', () => {
  it('recovers from a disk that is really full', async () => {
    const path = newFile();
    let opened = 0;
    // About 48 kB, less than two snapshots near the end of a run. Later connections have room again.
    const store = createSqliteStore(() => openFile(path, (opened += 1) === 1 ? 'PRAGMA max_page_count = 12;' : ''));
    const session = await openedOn(store);
    let full = 0;
    for (const [index, command] of COMMANDS.entries()) {
      const result = await session.dispatch(command);
      if (!result.ok) {
        full += 1;
        expect(result).toEqual(failed('storage_full'));
        const other = await openedOn(createSqliteStore(() => openFile(path)));
        expect(other.getProfile()?.run).toEqual(RECORDING.states[index - 1]);
        expect(await session.dispatch(command)).toMatchObject({ ok: true, value: { duplicate: false } });
      }
    }
    expect(full).toBe(1);
    expect(session.getProfile()).toMatchObject({ ...PAID, run: RECORDING.final });
  });

  it('gives up after a few conflicts in a row', async () => {
    let writes = 0;
    const session = await openedOn({
      get: () => Promise.resolve({ ok: true, value: null }),
      replace: () => {
        writes += 1;
        return Promise.resolve({ ok: true, value: 'conflict' });
      },
    });
    expect(await session.dispatch(commandAt(0))).toEqual(failed('conflict'));
    expect(writes).toBe(3);
  });

  it('saves again when the device was cleared during play', async () => {
    let factory = new IDBFactory();
    let current = createIndexedDbStore(() => factory);
    const session = await openedOn({
      get: (key) => current.get(key),
      replace: (key, expected, value) => current.replace(key, expected, value),
    });
    await play(session, 0, 5);
    factory = new IDBFactory();
    current = createIndexedDbStore(() => factory);
    await play(session, 5, 7);
    expect((await openedOn(current)).getProfile()?.run).toEqual(RECORDING.states[6]);
  });

  it('keeps a run whose content is missing and refuses to play it', async () => {
    const factory = new IDBFactory();
    const store = createIndexedDbStore(() => factory);
    await play(await openedOn(store), 0, 4);
    const saved = await everything(store);
    const mismatch = { code: 'content_mismatch', detail: `c3@${CONTEXT.contentVersion}` };
    const changed = { ...CONTEXT, contentVersion: '9.0.0' };
    for (const contextFor of [() => null, () => changed]) {
      const session = sessionOn(store, contextFor);
      expect(await session.open()).toMatchObject({ ok: true, value: { runProblem: mismatch } });
      expect(await session.dispatch(commandAt(4))).toEqual({ ok: false, error: mismatch });
      expect(session.getProfile()?.run).toEqual(RECORDING.states[3]);
    }
    expect(await everything(store)).toEqual(saved);
    await play(await openedOn(store), 4, 5);
  });

  it('can start the next run after an update that dropped the content of a finished one', async () => {
    const factory = new IDBFactory();
    const store = createIndexedDbStore(() => factory);
    await play(await openedOn(store), 0, COMMANDS.length);
    const updated = { ...CONTEXT, contentVersion: '9.0.0' };
    const session = sessionOn(store, (_chapterId, version) => (version === null ? updated : null));
    expect(await session.open()).toMatchObject({ ok: true, value: { runProblem: null, profile: PAID } });
    // The answer to the paying command may have been lost before the update.
    expect(await session.dispatch(LAST)).toMatchObject({ ok: true, value: { duplicate: true, events: [], profile: PAID } });
    const next = { ...commandAt(0), commandId: 'next', runId: 'run-4', expectedRevision: COMMANDS.length };
    expect(await session.dispatch(next as ProfileCommand)).toMatchObject({
      ok: true,
      value: { profile: { ...PAID, run: { contentVersion: '9.0.0', firstClear: false } } },
    });
  });

  it('answers commands that come too early', async () => {
    const session = sessionOn(createIndexedDbStore(() => new IDBFactory()), () => null);
    expect(await session.dispatch(commandAt(0))).toEqual(failed('not_open'));
    expect(session.getProfile()).toBeNull();
    await session.open();
    expect(await session.dispatch(commandAt(1))).toEqual(refused('no_run'));
    expect(await session.dispatch(commandAt(0))).toEqual(refused('content_mismatch'));
  });
});

/* FIXTURE. An invented next version that wraps the profile, to try upgrades that go wrong. */
const { version: CURRENT } = PROFILE_FORMAT;
interface FixtureNext {
  readonly wrapped: ProfileState;
}
const isWrapper = (data: unknown): data is { wrapped: unknown } =>
  typeof data === 'object' && data !== null && 'wrapped' in data;
const fixtureNext = (migrate?: (data: unknown) => unknown): SnapshotFormat<FixtureNext> => ({
  version: CURRENT + 1,
  migrations: migrate ? { [CURRENT]: migrate } : {},
  parse: (data) => {
    const wrapped = isWrapper(data) ? PROFILE_FORMAT.parse(data.wrapped) : null;
    return wrapped && { wrapped };
  },
});
const goodMigration = (data: unknown) => ({ wrapped: data });

describe.each(eachDevice)('T07-B snapshots on %s', (_name, createDevice) => {
  /** Leaves an open question as the newest snapshot, and tells which slot holds it. */
  async function savedQuestion() {
    const start = createDevice();
    const session = await openedOn(start());
    await play(session, 0, ASKING + 1);
    // The first write goes to slot A.
    const [newest, older] = ASKING % 2 === 0 ? (['save.slot_a', 'save.slot_b'] as const) : (['save.slot_b', 'save.slot_a'] as const);
    const profile = session.getProfile();
    expect(decodeSnapshot((await textAt(start(), newest)) ?? '', PROFILE_FORMAT)).toEqual({ ok: true, value: profile });
    if (!profile) {
      throw new Error('The session is not open');
    }
    return { start, newest, older, profile };
  }

  it.each<[string, (text: string) => string]>([
    ['cut in half', (text) => text.slice(0, text.length / 2)],
    ['emptied', () => ''],
    ['altered', (text) => text.replace('"revived":false', '"revived":true')],
  ])('goes back one command when the newest snapshot is %s', async (_damage, damage) => {
    const { start, newest } = await savedQuestion();
    await overwrite(start(), newest, damage((await textAt(start(), newest)) ?? ''));
    const session = sessionOn(start());
    expect(await session.open()).toMatchObject({ ok: true, value: { recovered: true } });
    expect(session.getProfile()?.run).toEqual(RECORDING.states[ASKING - 1]);
    // The lost command gives the same question in the same order.
    await play(session, ASKING, ASKING + 1);
    expect(session.getProfile()?.run).toEqual(RECORDING.states[ASKING]);
    expect(await sessionOn(start()).open()).toMatchObject({ ok: true, value: { recovered: false } });
  });

  it('loses nothing when the older snapshot is damaged', async () => {
    const { start, older, profile } = await savedQuestion();
    await overwrite(start(), older, 'x');
    expect(await sessionOn(start()).open()).toEqual({ ok: true, value: { profile, recovered: true, runProblem: null } });
  });

  it('writes nothing while no snapshot is readable', async () => {
    const { start, newest, older, profile: last } = await savedQuestion();
    const [good, goodOlder] = [(await textAt(start(), newest)) ?? '', (await textAt(start(), older)) ?? ''];
    for (const [first, second, code] of [
      ['x', 'y', 'damaged'],
      [encodeSnapshot(CURRENT + 1, 99, {}), goodOlder, 'newer_version'],
      [good, encodeSnapshot(CURRENT + 1, 1, {}), 'newer_version'],
      ['x', encodeSnapshot(CURRENT + 1, 1, {}), 'newer_version'],
      [encodeSnapshot(CURRENT, 99, { ...last, coins: 5 }), goodOlder, 'invalid_data'],
    ] as const) {
      await overwrite(start(), newest, first);
      await overwrite(start(), older, second);
      const saved = await everything(start());
      const session = sessionOn(start());
      expect(await session.open()).toEqual(failed(code));
      expect(await session.dispatch(commandAt(0))).toEqual(failed('not_open'));
      const snapshots = createSnapshotStore(start(), PROFILE_FORMAT);
      expect(await snapshots.write(last)).toEqual(failed('conflict'));
      expect(await snapshots.load()).toEqual(failed(code));
      expect(await snapshots.write(last)).toEqual(failed('conflict'));
      expect(await everything(start())).toEqual(saved);
    }
  });

  it('does not take a failed read for a damaged or missing save', async () => {
    const { start, profile } = await savedQuestion();
    for (const reads of [['fails'], [null, 'fails']] as const) {
      const device = breakable(start());
      const session = sessionOn(device.store);
      device.reads.push(...reads);
      expect(await session.open()).toEqual(failed('storage_failed'));
      expect(await session.open()).toMatchObject({ ok: true, value: { profile, recovered: false } });
    }
  });

  it('refuses to store a profile it could not read again', async () => {
    const { start, profile } = await savedQuestion();
    const snapshots = createSnapshotStore(start(), PROFILE_FORMAT);
    await snapshots.load();
    const saved = await everything(start());
    expect(await snapshots.write({ ...profile, coins: 5 })).toEqual(failed('invalid_data'));
    expect(await everything(start())).toEqual(saved);
    expect(await snapshots.write(profile)).toEqual({ ok: true, value: null });
  });

  it.each<[string, ((data: unknown) => unknown) | undefined]>([
    [
      'throws after changing its input',
      (data) => {
        Object.assign(data as object, { coins: 999 });
        throw new Error('fixture');
      },
    ],
    ['returns bad data', () => ({ wrapped: { coins: 1 } })],
    ['is missing', undefined],
  ])('keeps the old save when the fixture migration %s', async (_problem, migrate) => {
    const { start, profile } = await savedQuestion();
    const saved = await everything(start());
    expect(await createSnapshotStore(start(), fixtureNext(migrate)).load()).toEqual(failed('migration_failed'));
    expect(await everything(start())).toEqual(saved);
    // The old game still works, and so does a repaired one.
    expect(await sessionOn(start()).open()).toMatchObject({ ok: true, value: { profile } });
    expect(await createSnapshotStore(start(), fixtureNext(goodMigration)).load()).toEqual({
      ok: true,
      value: { data: { wrapped: profile }, recovered: false },
    });
  });

  it.each([
    ...FAULTS.map((fault) => ({ step: 'backup', fault, writes: [fault], reads: [] })),
    ...FAULTS.map((fault) => ({ step: 'snapshot', fault, writes: [null, fault], reads: [] })),
    // Read before it: two slots, the backup, and the newest slot again just before the write.
    { step: 'last look', fault: 'fails' as const, writes: [], reads: [null, null, null, 'fails' as const] },
    { step: 'final check', fault: 'fails' as const, writes: [], reads: [null, null, null, null, 'fails' as const] },
  ])('finishes a fixture upgrade whose $step first ends with "$fault"', async ({ fault, writes, reads }) => {
    const { start, newest, profile } = await savedQuestion();
    const original = await textAt(start(), newest);
    const device = breakable(start());
    device.writes.push(...writes);
    device.reads.push(...reads);
    const snapshots = createSnapshotStore(device.store, fixtureNext(goodMigration));
    expect(await snapshots.load()).toEqual(failed(FAULT_CODES[fault]));
    expect([device.writes, device.reads]).toEqual([[], []]);
    expect(await textAt(start(), newest)).toBe(original);
    const loaded = { ok: true, value: { data: { wrapped: profile }, recovered: false } };
    expect(await snapshots.load()).toEqual(loaded);

    // The original outlives the next writes, so going back to the older game stays possible.
    expect(await snapshots.write({ wrapped: profile })).toEqual({ ok: true, value: null });
    expect(await snapshots.write({ wrapped: profile })).toEqual({ ok: true, value: null });
    expect(await textAt(start(), 'save.backup')).toBe(original);
    expect(decodeSnapshot(original ?? '', PROFILE_FORMAT)).toEqual({ ok: true, value: profile });
    expect(await createSnapshotStore(start(), fixtureNext(goodMigration)).load()).toEqual(loaded);
  });

  it('does not use an upgraded copy that was stored wrongly', async () => {
    const { start, newest, older, profile } = await savedQuestion();
    const original = await textAt(start(), newest);
    const inner = start();
    const lying: KeyValueStore = {
      get: (key) => inner.get(key),
      replace: (key, expected, value) => inner.replace(key, expected, key === older ? value.slice(0, -9) : value),
    };
    expect(await createSnapshotStore(lying, fixtureNext(goodMigration)).load()).toEqual(failed('storage_failed'));
    expect(await textAt(start(), newest)).toBe(original);
    expect(await createSnapshotStore(start(), fixtureNext(goodMigration)).load()).toMatchObject({
      ok: true,
      value: { data: { wrapped: profile } },
    });
  });
});
