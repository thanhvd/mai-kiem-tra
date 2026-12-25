import { describe, expect, it } from 'vitest';
import type { KeyValueStore, StorageError } from '@mkt/platform';
import { createSaveSession } from './save-session.ts';

/** Labelled fake: a device whose reads and writes can be made to fail. */
function fakeStore(initial: string | null = null) {
  const device = {
    value: initial,
    writes: [] as string[],
    readError: null as StorageError['code'] | null,
    writeError: null as StorageError['code'] | null,
  };
  const store: KeyValueStore = {
    get: () =>
      Promise.resolve(
        device.readError
          ? { ok: false, error: { code: device.readError } }
          : { ok: true, value: device.value },
      ),
    replace: (_key, expected, value) => {
      if (device.writeError) {
        return Promise.resolve({ ok: false, error: { code: device.writeError } });
      }
      if (device.value !== expected) {
        return Promise.resolve({ ok: true, value: 'conflict' });
      }
      device.value = value;
      device.writes.push(value);
      return Promise.resolve({ ok: true, value: 'written' });
    },
  };
  return { device, store };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const record = (greetings: number) => JSON.stringify({ version: 1, greetings });

describe('T03-B save session', () => {
  it('starts empty and writes nothing until the player acts', async () => {
    const { device, store } = fakeStore();
    const session = createSaveSession(store);
    await session.load();
    expect(session.getState()).toMatchObject({ status: 'empty', greetings: 0 });
    expect(device.writes).toEqual([]);
  });

  it('continues from the value a previous start has saved', async () => {
    const { device, store } = fakeStore();
    const first = createSaveSession(store);
    await first.load();
    first.recordGreeting();
    first.recordGreeting();
    await settle();
    expect(first.getState()).toMatchObject({ status: 'saved', greetings: 2 });

    const second = createSaveSession(store);
    await Promise.all([second.load(), second.load()]);
    expect(second.getState()).toMatchObject({ status: 'saved', greetings: 2, restored: 2 });
    second.recordGreeting();
    await settle();
    expect(device.value).toBe(record(3));
  });

  it('adds greetings made before the old save was read', async () => {
    const { device, store } = fakeStore(record(5));
    const session = createSaveSession(store);
    const loading = session.load();
    session.recordGreeting();
    expect(device.writes).toEqual([]);
    await loading;
    expect(device.writes).toEqual([record(6)]);
    expect(session.getState()).toMatchObject({ status: 'saved', greetings: 6, restored: 5 });
  });

  it('reports a failed write, keeps the old save and can retry', async () => {
    const { device, store } = fakeStore(record(1));
    const session = createSaveSession(store);
    await session.load();
    device.writeError = 'storage_full';
    session.recordGreeting();
    await settle();
    expect(session.getState()).toMatchObject({ status: 'save_failed', error: 'storage_full' });
    expect(device.value).toBe(record(1));

    device.writeError = null;
    await session.retry();
    expect(session.getState()).toMatchObject({ status: 'saved', error: null, greetings: 2 });
    expect(device.value).toBe(record(2));
  });

  it('adds up the greetings of two open tabs', async () => {
    const { device, store } = fakeStore(record(5));
    const tabs = [createSaveSession(store), createSaveSession(store)] as const;
    await Promise.all(tabs.map((tab) => tab.load()));
    for (let i = 0; i < 4; i += 1) {
      tabs[0].recordGreeting();
      tabs[1].recordGreeting();
      await settle();
    }
    expect(device.value).toBe(record(13));
    // The tab that wrote last knows the total, the other learns it with its next save.
    const shown = tabs.map((tab) => tab.getState().greetings);
    expect(Math.max(...shown)).toBe(13);
  });

  it('writes the whole total again after the save was deleted', async () => {
    const { device, store } = fakeStore(record(5));
    const session = createSaveSession(store);
    await session.load();
    device.value = null;
    session.recordGreeting();
    await settle();
    expect(device.value).toBe(record(6));
  });

  it('stops when another version of the game has changed the save', async () => {
    const { device, store } = fakeStore(record(5));
    const session = createSaveSession(store);
    await session.load();
    device.value = '{"version":2}';
    session.recordGreeting();
    await settle();
    expect(session.getState()).toMatchObject({ status: 'save_failed', error: 'save_unreadable' });
    expect(device.value).toBe('{"version":2}');
  });

  it('never writes over a save it could not read', async () => {
    const { device, store } = fakeStore(record(4));
    device.readError = 'storage_failed';
    const session = createSaveSession(store);
    await session.load();
    session.recordGreeting();
    await settle();
    expect(session.getState()).toMatchObject({ status: 'load_failed', error: 'storage_failed' });
    expect(device.writes).toEqual([]);

    device.readError = null;
    await session.retry();
    expect(device.value).toBe(record(5));
  });

  it.each(['{"version":1,"gree', '{"version":2,"greetings":3}', '{"version":1,"greetings":-1}', 'null'])(
    'keeps unknown content %s untouched',
    async (content) => {
      const { device, store } = fakeStore(content);
      const session = createSaveSession(store);
      await session.load();
      session.recordGreeting();
      await settle();
      expect(session.getState().error).toBe('save_unreadable');
      expect(device.value).toBe(content);
    },
  );
});
