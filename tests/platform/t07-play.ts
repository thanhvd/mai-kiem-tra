/*
 * Shared by the T07 process kill checks and the child process they kill (t07-player.ts).
 * Node with node:sqlite only. This is neither the Capacitor plugin nor a device.
 */
import { DatabaseSync } from 'node:sqlite';
import type { ProfileCommand, ProfileState, RunContext } from '@mkt/core';
import { createProfileSession } from '@mkt/platform';
import type { KeyValueStore, ProfileSession, SqliteDatabase } from '@mkt/platform';
import { decide, GEAR, REAL_CONTEXT } from '../core/support.ts';
import type { Policy } from '../core/support.ts';

export type KillMoment =
  /** Nothing of the command has reached SQLite. */
  | 'before_write'
  /** The new value sits in an uncommitted transaction that already spilled into the file. */
  | 'in_transaction'
  /** Committed, but the game never heard about it. */
  | 'before_answer'
  /** Acknowledged, and the player does nothing more. */
  | 'idle'
  /** Acknowledged, and the player goes on, so the kill lands wherever it lands. */
  | 'playing';

export interface PlayerOptions {
  readonly path: string;
  readonly seed: number;
  readonly choices: Policy;
  readonly journalMode: 'DELETE' | 'WAL';
  /** Null plays to the end and exits. */
  readonly kill: { readonly moment: KillMoment; readonly revision: number } | null;
}

/** One line of the child, written after the command was acknowledged. */
export interface Acknowledged {
  readonly revision: number;
  readonly commandId: string;
  readonly coins: number;
}

export const contextFor = (chapterId: string, version: string | null): RunContext | null =>
  chapterId === 'c3' && (version === null || version === REAL_CONTEXT.contentVersion) ? REAL_CONTEXT : null;

export function sessionOn(store: KeyValueStore, profileId = 'profile-1'): ProfileSession {
  return createProfileSession({ store, contextFor, gear: GEAR, newProfileId: () => profileId });
}

/** The next move. The same profile always gives the same command with the same ID. Null at the end. */
export function nextCommand({ revision, run }: ProfileState, seed: number, choices: Policy): ProfileCommand | null {
  if (!run) {
    return {
      type: 'start_run',
      commandId: 'start',
      expectedRevision: revision,
      at: 1000,
      runId: `run-${String(seed)}`,
      chapterId: 'c3',
      seed,
      companionId: 'companion.lan',
    };
  }
  if (run.phase.kind === 'finished') {
    return null;
  }
  return {
    type: 'play',
    command: {
      runId: run.runId,
      commandId: `move-${String(run.revision + 1)}`,
      expectedRevision: run.revision,
      at: 1001 + run.revision,
      action: decide(run, choices),
    },
  };
}

export function commandIdOf(command: ProfileCommand): string {
  return command.type === 'play' ? command.command.commandId : command.commandId;
}

export function adapterFor(database: DatabaseSync): SqliteDatabase {
  return {
    execute: (sql) => Promise.resolve(database.exec(sql)),
    run: (sql, values) => Promise.resolve(database.prepare(sql).run(...values)),
    query: (sql, values) => Promise.resolve({ values: database.prepare(sql).all(...values) }),
  };
}
