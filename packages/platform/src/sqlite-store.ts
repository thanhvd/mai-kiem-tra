import { err, ok } from '@mkt/core';
import type { Result } from '@mkt/core';
import type { KeyValueStore, StorageError } from './key-value-store.ts';

/** The part of a SQLite connection the store needs. */
export interface SqliteDatabase {
  execute(sql: string): Promise<unknown>;
  /** Runs one statement in a transaction of its own. */
  run(sql: string, values: string[]): Promise<unknown>;
  query(sql: string, values: string[]): Promise<{ values?: unknown[] }>;
}

const DATABASE = 'mai-kiem-tra';
const CREATE_TABLE = 'CREATE TABLE IF NOT EXISTS saves (id TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);';
const READ = 'SELECT value FROM saves WHERE id = ?;';
const INSERT = 'INSERT INTO saves (id, value) VALUES (?, ?) ON CONFLICT(id) DO NOTHING;';
const UPDATE = 'UPDATE saves SET value = ? WHERE id = ? AND value = ?;';

/** Opens the database of the native app through the Capacitor plugin. */
export async function openNativeDatabase(): Promise<SqliteDatabase> {
  // Loaded on demand, so the web build never downloads it.
  const { CapacitorSQLite, SQLiteConnection } = await import('@capacitor-community/sqlite');
  const sqlite = new SQLiteConnection(CapacitorSQLite);
  // The system can reload the web page while the native side keeps its
  // connection open. This closes such a leftover before opening a new one.
  await sqlite.checkConnectionsConsistency();
  const database = await sqlite.createConnection(DATABASE, false, 'no-encryption', 1, false);
  await database.open();
  return database;
}

function firstValue(row: unknown): unknown {
  return typeof row === 'object' && row !== null && 'value' in row ? row.value : undefined;
}

/** Nothing is opened before the first read or write. */
export function createSqliteStore(
  openDatabase: () => Promise<SqliteDatabase> = openNativeDatabase,
): KeyValueStore {
  let connection: Promise<SqliteDatabase> | undefined;

  const connect = () => {
    if (!connection) {
      const opening = (async () => {
        const database = await openDatabase();
        await database.execute(CREATE_TABLE);
        return database;
      })();
      connection = opening;
      // A later call may succeed, so a failure is not remembered.
      opening.catch(() => {
        connection = undefined;
      });
    }
    return connection;
  };

  async function run<T>(
    action: (database: SqliteDatabase) => Promise<T>,
  ): Promise<Result<T, StorageError>> {
    let database: SqliteDatabase;
    try {
      database = await connect();
    } catch {
      return err({ code: 'storage_unavailable' });
    }
    try {
      return ok(await action(database));
    } catch (error) {
      // On iOS the plugin leaves a failed transaction open, which would fail
      // every later write. Opening again closes the old connection first.
      connection = undefined;
      // The plugin only passes on SQLite's message, not its result code.
      const full = /database or disk is full/i.test(String(error));
      return err({ code: full ? 'storage_full' : 'storage_failed' });
    }
  }

  async function read(database: SqliteDatabase, key: string): Promise<string | null> {
    const rows = (await database.query(READ, [key])).values ?? [];
    if (rows.length === 0) {
      return null;
    }
    const value = firstValue(rows[0]);
    if (typeof value !== 'string') {
      throw new Error('Unexpected row');
    }
    return value;
  }

  return {
    get: (key) => run((database) => read(database, key)),
    replace: (key, expected, value) =>
      run(async (database) => {
        await (expected === null
          ? database.run(INSERT, [key, value])
          : database.run(UPDATE, [value, key, expected]));
        // Reading back proves the write without relying on the plugin's row count.
        return (await read(database, key)) === value ? 'written' : 'conflict';
      }),
  };
}
