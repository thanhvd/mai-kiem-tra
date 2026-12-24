import { err, ok } from '@mkt/core';
import type { Result } from '@mkt/core';
import type { KeyValueStore, StorageError } from './key-value-store.ts';

const DATABASE = 'mai-kiem-tra';
const VERSION = 1;
const TABLE = 'saves';

function open(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(DATABASE, VERSION);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(TABLE);
    };
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error ?? new Error('IndexedDB open failed'));
    };
  });
}

function failure(error: unknown): Result<never, StorageError> {
  const full = error instanceof Error && error.name === 'QuotaExceededError';
  return err({ code: full ? 'storage_full' : 'storage_failed' });
}

/** Nothing is opened before the first read or write. */
export function createIndexedDbStore(
  getFactory: () => IDBFactory = () => indexedDB,
): KeyValueStore {
  let connection: Promise<IDBDatabase> | undefined;

  const connect = () => {
    if (!connection) {
      const opening = (async () => {
        const database = await open(getFactory());
        const forget = () => {
          connection = undefined;
        };
        // The browser may close it, for example when the player clears site data.
        database.onclose = forget;
        // Lets a newer version of the game in another tab upgrade the database.
        database.onversionchange = () => {
          database.close();
          forget();
        };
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

  /** `action` returns a getter, which is read once the transaction is complete. */
  async function run<T>(
    mode: IDBTransactionMode,
    action: (table: IDBObjectStore) => () => T,
  ): Promise<Result<T, StorageError>> {
    let database: IDBDatabase;
    try {
      database = await connect();
    } catch {
      return err({ code: 'storage_unavailable' });
    }
    try {
      const value = await new Promise<T>((resolve, reject) => {
        // `strict` reports success only after the data was flushed to disk.
        const transaction = database.transaction(TABLE, mode, { durability: 'strict' });
        const result = action(transaction.objectStore(TABLE));
        transaction.oncomplete = () => {
          resolve(result());
        };
        transaction.onabort = () => {
          reject(transaction.error ?? new Error('IndexedDB transaction aborted'));
        };
      });
      return ok(value);
    } catch (error) {
      // The connection itself may be broken, so the next call opens a new one.
      database.close();
      connection = undefined;
      return failure(error);
    }
  }

  return {
    async get(key) {
      const read = await run('readonly', (table) => {
        const request = table.get(key) as IDBRequest<unknown>;
        return () => request.result;
      });
      if (!read.ok) {
        return read;
      }
      if (read.value === undefined) {
        return ok(null);
      }
      return typeof read.value === 'string' ? ok(read.value) : err({ code: 'storage_failed' });
    },
    replace: (key, expected, value) =>
      run('readwrite', (table) => {
        let matches = false;
        const current = table.get(key) as IDBRequest<unknown>;
        current.onsuccess = () => {
          matches = (current.result ?? null) === expected;
          if (matches) {
            table.put(value, key);
          }
        };
        return () => (matches ? 'written' : 'conflict');
      }),
  };
}
