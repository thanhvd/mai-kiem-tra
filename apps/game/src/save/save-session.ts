import { err, ok } from '@mkt/core';
import type { Result } from '@mkt/core';
import type { KeyValueStore, StorageError } from '@mkt/platform';

export type SaveErrorCode = StorageError['code'] | 'save_unreadable';

export interface SaveState {
  readonly status: 'loading' | 'empty' | 'saving' | 'saved' | 'load_failed' | 'save_failed';
  readonly error: SaveErrorCode | null;
  /** All greetings on this device, including the ones not written yet. */
  readonly greetings: number;
  /** What was read back from the device when the app started. */
  readonly restored: number;
}

export interface SaveSession {
  getState(): SaveState;
  subscribe(listener: () => void): () => void;
  /** Safe to call again: a finished or running load is not repeated. */
  load(): Promise<void>;
  recordGreeting(): void;
  /** Repeats whatever failed last, reading or writing. */
  retry(): Promise<void>;
}

const KEY = 'schoolyard';
const VERSION = 1;

function parseSave(text: string | null): Result<number, { readonly code: 'save_unreadable' }> {
  if (text === null) {
    return ok(0);
  }
  try {
    const save: unknown = JSON.parse(text);
    if (
      typeof save === 'object' &&
      save !== null &&
      'version' in save &&
      save.version === VERSION &&
      'greetings' in save &&
      typeof save.greetings === 'number' &&
      Number.isSafeInteger(save.greetings) &&
      save.greetings >= 0
    ) {
      return ok(save.greetings);
    }
  } catch {
    // Not JSON. Reported below like any other unknown content.
  }
  return err({ code: 'save_unreadable' });
}

/**
 * Technical trial for T03: proves that one small record survives a restart on
 * every platform. The chapter is saved elsewhere, by the profile session of
 * @mkt/platform. Remove this once the device trial of T03 is done.
 */
export function createSaveSession(store: KeyValueStore): SaveSession {
  const listeners = new Set<() => void>();
  let state: SaveState = { status: 'loading', error: null, greetings: 0, restored: 0 };
  /** Nothing is written before the old save was read, so it cannot be lost. */
  let loaded = false;
  let busy = false;
  /** The save on the device as last seen here, and the greetings it holds. */
  let stored: string | null = null;
  let total = 0;

  const update = (patch: Partial<SaveState>) => {
    state = { ...state, ...patch };
    for (const listener of listeners) {
      listener();
    }
  };

  /** Writes the total once, or picks up what another tab has written meanwhile. */
  async function saveOnce(): Promise<Result<void, { readonly code: SaveErrorCode }>> {
    const greetings = state.greetings;
    const text = JSON.stringify({ version: VERSION, greetings });
    const written = await store.replace(KEY, stored, text);
    if (!written.ok) {
      return written;
    }
    if (written.value === 'written') {
      stored = text;
      total = greetings;
      return ok(undefined);
    }
    const read = await store.get(KEY);
    const saved = read.ok ? parseSave(read.value) : read;
    if (!read.ok || !saved.ok) {
      return saved.ok ? ok(undefined) : saved;
    }
    stored = read.value;
    // A save that was deleted is written again in full, one that changed gets
    // only the greetings made here.
    if (stored !== null) {
      update({ greetings: saved.value + state.greetings - total });
      total = saved.value;
    }
    return ok(undefined);
  }

  /** One write at a time. Greetings made meanwhile share the next write. */
  async function save() {
    if (!loaded || busy) {
      return;
    }
    busy = true;
    // An earlier error stays visible until a write succeeds.
    update({ status: 'saving' });
    let result: Awaited<ReturnType<typeof saveOnce>>;
    do {
      result = await saveOnce();
    } while (result.ok && (stored === null || total !== state.greetings));
    busy = false;
    update(
      result.ok
        ? { status: 'saved', error: null }
        : { status: 'save_failed', error: result.error.code },
    );
  }

  async function load() {
    if (loaded || busy) {
      return;
    }
    busy = true;
    update({ status: 'loading' });
    const read = await store.get(KEY);
    const saved = read.ok ? parseSave(read.value) : read;
    busy = false;
    if (!read.ok || !saved.ok) {
      update({ status: 'load_failed', error: saved.ok ? null : saved.error.code });
      return;
    }
    loaded = true;
    stored = read.value;
    total = saved.value;
    const early = state.greetings;
    update({
      status: stored === null ? 'empty' : 'saved',
      error: null,
      greetings: saved.value + early,
      restored: saved.value,
    });
    if (early > 0) {
      await save();
    }
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    load,
    recordGreeting() {
      update({ greetings: state.greetings + 1 });
      void save();
    },
    retry: () => (loaded ? save() : load()),
  };
}
