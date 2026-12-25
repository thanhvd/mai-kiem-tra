import { err, ok } from '@mkt/core';
import type { Result } from '@mkt/core';
import type { KeyValueStore, StorageError } from '../key-value-store.ts';

export interface SnapshotFormat<T> {
  /** Raise it, and add a migration from the previous version, whenever the saved shape changes. */
  readonly version: number;
  /** Null when the data, already at `version`, is not valid. */
  parse(data: unknown): T | null;
  /** migrations[n] turns data of version n into data of version n + 1. */
  readonly migrations: Readonly<Record<number, (data: unknown) => unknown>>;
}

export interface DecodeError {
  /**
   * `damaged`: cut off or altered after it was written.
   * `newer_version`: written by a newer version of the game.
   * `migration_failed`: an older save that could not be brought to this version.
   * `invalid_data`: intact and of this version, but its content is refused.
   */
  readonly code: 'damaged' | 'newer_version' | 'migration_failed' | 'invalid_data';
}

export interface SaveError {
  /** `conflict`: someone else wrote first, or nothing was loaded yet. Load before writing again. */
  readonly code: StorageError['code'] | DecodeError['code'] | 'conflict';
}

export interface LoadedSnapshot<T> {
  readonly data: T;
  /** The other snapshot was damaged. If that was the newer one, the last command is lost. */
  readonly recovered: boolean;
}

/** Callers wait for one call to finish before the next. */
export interface SnapshotStore<T> {
  /** Null when the device holds no save. After an error nothing can be written. */
  load(): Promise<Result<LoadedSnapshot<T> | null, SaveError>>;
  /** After a storage error, writing the same data again is safe even if it did arrive. */
  write(data: T): Promise<Result<null, SaveError>>;
}

interface Envelope {
  readonly version: number;
  readonly sequence: number;
  readonly body: string;
}

interface Slot {
  readonly key: string;
  /** Text last seen on the device. */
  readonly raw: string | null;
}

const SLOT_A = 'save.slot_a';
const SLOT_B = 'save.slot_b';
/** The save as it was before the last upgrade, for going back to an older version of the game. */
const BACKUP = 'save.backup';

/** Every future version must keep this line, or it would take a newer save for a damaged one. */
const HEADER = /^mkt-save (\d{1,15}) (\d{1,15}) ([0-9a-f]{8})$/;

/** FNV-1a. Notices accidents only: anyone who edits a save can also compute it. */
function checksum(text: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function checksumOf({ version, sequence, body }: Envelope): string {
  return checksum(`${String(version)} ${String(sequence)}\n${body}`);
}

function openEnvelope(raw: string): Envelope | null {
  const end = raw.indexOf('\n');
  const [, version, sequence, sum] = HEADER.exec(raw.slice(0, Math.max(end, 0))) ?? [];
  const envelope = { version: Number(version), sequence: Number(sequence), body: raw.slice(end + 1) };
  return sum !== undefined && sum === checksumOf(envelope) ? envelope : null;
}

function readEnvelope<T>({ version, body }: Envelope, format: SnapshotFormat<T>): Result<T, DecodeError> {
  if (version > format.version) {
    return err({ code: 'newer_version' });
  }
  const refused = err({ code: version < format.version ? 'migration_failed' : 'invalid_data' } as const);
  try {
    // Migrations get a copy of their own, so whatever they do cannot reach the device.
    let data: unknown = JSON.parse(body);
    for (let from = version; from < format.version; from += 1) {
      const migrate = format.migrations[from];
      if (!migrate) {
        return refused;
      }
      data = migrate(data);
    }
    const parsed = format.parse(data);
    return parsed === null ? refused : ok(parsed);
  } catch {
    return refused;
  }
}

export function encodeSnapshot(version: number, sequence: number, data: unknown): string {
  const envelope = { version, sequence, body: JSON.stringify(data) };
  return `mkt-save ${String(version)} ${String(sequence)} ${checksumOf(envelope)}\n${envelope.body}`;
}

/** Brings older data to the current version. Works on the text alone and never writes. */
export function decodeSnapshot<T>(raw: string, format: SnapshotFormat<T>): Result<T, DecodeError> {
  const envelope = openEnvelope(raw);
  return envelope ? readEnvelope(envelope, format) : err({ code: 'damaged' });
}

/**
 * Keeps the last two snapshots. A write replaces the older one, and only while it still is the text
 * seen last. So the newest good snapshot is never overwritten, and a tab that fell behind gets a
 * conflict: whoever wrote since then has changed the slot it aims at.
 *
 * Damaged or cleared data breaks that rule, because another tab then starts again from the slot this
 * one takes for the newest. So that slot is compared too. This is a read of its own: only then, and
 * only when both tabs write in the same instant, can one of the two commands still be lost.
 */
export function createSnapshotStore<T>(store: KeyValueStore, format: SnapshotFormat<T>): SnapshotStore<T> {
  /** Null until a load succeeds, which keeps every other state of the device read-only. */
  let position: { readonly newest: Slot; readonly target: Slot; readonly sequence: number } | null = null;

  async function read(key: string): Promise<Result<string | null, StorageError>> {
    try {
      return await store.get(key);
    } catch {
      return err({ code: 'storage_failed' });
    }
  }

  async function put({ key, raw }: Slot, text: string): Promise<Result<null, SaveError>> {
    try {
      const replaced = await store.replace(key, raw, text);
      if (!replaced.ok) {
        return replaced;
      }
      if (replaced.value === 'written') {
        return ok(null);
      }
    } catch {
      return err({ code: 'storage_failed' });
    }
    // An earlier attempt may have reached the device although it was reported as failed.
    const current = await read(key);
    if (!current.ok) {
      return current;
    }
    return current.value === text ? ok(null) : err({ code: 'conflict' });
  }

  /** Text that is known to be readable again. */
  function seal(sequence: number, data: T): Result<string, DecodeError> {
    const text = encodeSnapshot(format.version, sequence, data);
    const decoded = decodeSnapshot(text, format);
    return decoded.ok ? ok(text) : decoded;
  }

  async function write(data: T): Promise<Result<null, SaveError>> {
    if (!position) {
      return err({ code: 'conflict' });
    }
    const { newest, target, sequence } = position;
    const sealed = seal(sequence, data);
    if (!sealed.ok) {
      return sealed;
    }
    const current = await read(newest.key);
    if (!current.ok) {
      return current;
    }
    const written: Result<null, SaveError> =
      current.value === newest.raw ? await put(target, sealed.value) : err({ code: 'conflict' });
    if (written.ok) {
      position = { newest: { key: target.key, raw: sealed.value }, target: newest, sequence: sequence + 1 };
    } else if (written.error.code === 'conflict') {
      position = null;
    }
    return written;
  }

  /** Stores the migrated data of `original`, which stays on the device next to it. */
  async function storeUpgrade(original: string, data: T): Promise<Result<null, SaveError>> {
    const backup = await read(BACKUP);
    if (!backup.ok) {
      return backup;
    }
    if (backup.value !== original) {
      const kept = await put({ key: BACKUP, raw: backup.value }, original);
      if (!kept.ok) {
        return kept;
      }
    }
    const written = await write(data);
    if (!written.ok || !position) {
      return written;
    }
    const { key, raw } = position.newest;
    const stored = await read(key);
    if (!stored.ok) {
      return stored;
    }
    // `seal` has decoded this very text, so finding it unchanged proves the stored copy is readable.
    return stored.value === raw ? ok(null) : err({ code: 'storage_failed' });
  }

  return {
    write,
    async load() {
      position = null;
      const [rawA, rawB] = [await read(SLOT_A), await read(SLOT_B)];
      if (!rawA.ok) {
        return rawA;
      }
      if (!rawB.ok) {
        return rawB;
      }
      const a = { key: SLOT_A, raw: rawA.value, envelope: rawA.value === null ? null : openEnvelope(rawA.value) };
      const b = { key: SLOT_B, raw: rawB.value, envelope: rawB.value === null ? null : openEnvelope(rawB.value) };
      if ([a, b].some(({ envelope }) => envelope && envelope.version > format.version)) {
        return err({ code: 'newer_version' });
      }
      const [newest, target] = (b.envelope?.sequence ?? -1) > (a.envelope?.sequence ?? -1) ? [b, a] : [a, b];
      if (newest.raw === null && target.raw === null) {
        position = { newest: b, target: a, sequence: 1 };
        return ok(null);
      }
      if (newest.raw === null || !newest.envelope) {
        return err({ code: 'damaged' });
      }
      // No falling back when this fails: the snapshot is intact, so a fixed game can still read it,
      // while going on from the older one would soon overwrite it.
      const decoded = readEnvelope(newest.envelope, format);
      if (!decoded.ok) {
        return decoded;
      }
      position = { newest, target, sequence: newest.envelope.sequence + 1 };
      if (newest.envelope.version < format.version) {
        const upgraded = await storeUpgrade(newest.raw, decoded.value);
        if (!upgraded.ok) {
          position = null;
          return upgraded;
        }
      }
      return ok({ data: decoded.value, recovered: target.raw !== null && !target.envelope });
    },
  };
}
