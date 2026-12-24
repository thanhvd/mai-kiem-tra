import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createIndexedDbStore, createSqliteStore } from '@mkt/platform';
import type { KeyValueStore, SqliteDatabase } from '@mkt/platform';

/**
 * Checks the stores against a real SQL engine and an in-memory IndexedDB. The
 * Capacitor plugin itself only runs inside the apps, so it is not covered here.
 */
const folders: string[] = [];
const written = { ok: true, value: 'written' };

afterEach(() => {
  for (const folder of folders.splice(0)) {
    rmSync(folder, { recursive: true });
  }
});

function openFile(path: string): Promise<SqliteDatabase> {
  const database = new DatabaseSync(path);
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
    const folder = mkdtempSync(join(tmpdir(), 'mkt-save-'));
    folders.push(folder);
    return () => createSqliteStore(() => openFile(join(folder, 'save.db')));
  },
};

describe.each(Object.entries(devices))('T03-B %s store', (_name, createDevice) => {
  it('keeps the last value of each key across restarts', async () => {
    const start = createDevice();
    const first = start();
    expect(await first.get('run')).toEqual({ ok: true, value: null });
    expect(await first.replace('run', null, 'one')).toEqual(written);
    expect(await first.replace('run', 'one', 'hai “mặt” 🦆')).toEqual(written);
    expect(await first.replace('other', null, "it's")).toEqual(written);

    const second = start();
    expect(await second.get('run')).toEqual({ ok: true, value: 'hai “mặt” 🦆' });
    expect(await second.get('other')).toEqual({ ok: true, value: "it's" });
  });

  it('refuses to replace a value that someone else has changed', async () => {
    const start = createDevice();
    const [first, second] = [start(), start()];
    await first.replace('run', null, 'one');
    const conflict = { ok: true, value: 'conflict' };
    expect(await second.replace('run', null, 'two')).toEqual(conflict);
    expect(await second.replace('run', 'zero', 'two')).toEqual(conflict);
    expect(await second.replace('missing', 'zero', 'two')).toEqual(conflict);
    expect(await first.get('run')).toEqual({ ok: true, value: 'one' });
    expect(await first.get('missing')).toEqual({ ok: true, value: null });
  });
});

describe('T03-B failing devices', () => {
  const unavailable = { ok: false, error: { code: 'storage_unavailable' } };

  it('reports a database that does not open and tries again later', async () => {
    const database = await openFile(':memory:');
    const open = vi
      .fn<() => Promise<SqliteDatabase>>()
      .mockRejectedValueOnce(new Error('locked'))
      .mockResolvedValue(database);
    const store = createSqliteStore(open);
    expect(await store.get('run')).toEqual(unavailable);
    expect(await store.replace('run', null, 'one')).toEqual(written);
    expect(await store.get('run')).toEqual({ ok: true, value: 'one' });
    expect(open).toHaveBeenCalledTimes(2);

    const blocked = createIndexedDbStore(() => {
      throw new Error('denied');
    });
    expect(await blocked.replace('run', null, 'one')).toEqual(unavailable);
  });

  it.each([
    ['database or disk is full', 'storage_full'],
    ['disk I/O error', 'storage_failed'],
  ])('maps "%s" to %s and leaves the broken connection behind', async (message, code) => {
    const database = await openFile(':memory:');
    const open = vi
      .fn<() => Promise<SqliteDatabase>>()
      .mockResolvedValueOnce({ ...database, run: () => Promise.reject(new Error(message)) })
      .mockResolvedValue(database);
    const store = createSqliteStore(open);
    expect(await store.replace('run', null, 'one')).toEqual({ ok: false, error: { code } });
    expect(await store.replace('run', null, 'one')).toEqual(written);
    expect(open).toHaveBeenCalledTimes(2);
  });
});
