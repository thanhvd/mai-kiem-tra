import type { Result } from '@mkt/core';

export interface StorageError {
  /**
   * `storage_unavailable`: the database cannot be opened.
   * `storage_full`: the device has no room left. The previous value is intact.
   * `storage_failed`: any other failed read or write.
   */
  readonly code: 'storage_unavailable' | 'storage_full' | 'storage_failed';
}

/** Text values by key. A value reported as written survives an app restart. */
export interface KeyValueStore {
  get(key: string): Promise<Result<string | null, StorageError>>;
  /**
   * Writes `value` only while the device still holds `expected`, null meaning
   * nothing. A conflict means someone else, such as a second tab, wrote first.
   * Check and write are atomic, and a failure keeps the previous value.
   */
  replace(
    key: string,
    expected: string | null,
    value: string,
  ): Promise<Result<'written' | 'conflict', StorageError>>;
}
