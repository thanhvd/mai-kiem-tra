import { createIndexedDbStore } from './indexeddb-store.ts';
import type { KeyValueStore } from './key-value-store.ts';
import type { RuntimePlatform } from './runtime-platform.ts';
import { createSqliteStore } from './sqlite-store.ts';

/**
 * SQLite in the apps, because the system may clear the storage of a WebView.
 * IndexedDB in the browser.
 */
export function createSaveStore(platform: RuntimePlatform): KeyValueStore {
  return platform === 'web' ? createIndexedDbStore() : createSqliteStore();
}
