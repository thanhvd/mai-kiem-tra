/* T07-B: the check of the newest snapshot that comes before every write. */
import { createProfile, err, ok } from '@mkt/core';
import { createSnapshotStore, PROFILE_FORMAT } from '@mkt/platform';
import type { KeyValueStore } from '@mkt/platform';
import { expect, it } from 'vitest';

it('T07-B writes nothing when the newest snapshot cannot be read, and the same write works later', async () => {
  const values = new Map<string, string>();
  let broken = false;
  const store: KeyValueStore = {
    get: (key) => Promise.resolve(broken ? err({ code: 'storage_failed' }) : ok(values.get(key) ?? null)),
    replace: (key, expected, value) => {
      if ((values.get(key) ?? null) !== expected) {
        return Promise.resolve(ok('conflict'));
      }
      values.set(key, value);
      return Promise.resolve(ok('written'));
    },
  };
  const snapshots = createSnapshotStore(store, PROFILE_FORMAT);
  await snapshots.load();
  const profile = createProfile('profile-1');
  expect(await snapshots.write(profile)).toEqual(ok(null));

  const saved = new Map(values);
  broken = true;
  const next = { ...profile, revision: 1 };
  expect(await snapshots.write(next)).toEqual(err({ code: 'storage_failed' }));
  expect(values).toEqual(saved);
  broken = false;
  expect(await snapshots.write(next)).toEqual(ok(null));
  expect(await createSnapshotStore(store, PROFILE_FORMAT).load()).toEqual(ok({ data: next, recovered: false }));
});
