import {
  applyProfileCommand,
  changeGear,
  createProfile,
  editStudent,
  err,
  findRunProblem,
  isKnownCommand,
  ok,
} from '@mkt/core';
import type {
  AnyProfileCommand,
  GearData,
  ProfileCommand,
  ProfileError,
  ProfileResult,
  ProfileState,
  Result,
  RunContext,
  RunError,
  RunState,
} from '@mkt/core';
import type { KeyValueStore } from '../key-value-store.ts';
import { PROFILE_FORMAT } from './profile-format.ts';
import { createSnapshotStore } from './snapshot-store.ts';
import type { SaveError } from './snapshot-store.ts';

export interface OpenedProfile {
  readonly profile: ProfileState;
  /** One of the two snapshots was damaged. The last command before that may be missing. */
  readonly recovered: boolean;
  /** Why the saved run cannot go on. The save is kept, and play commands are refused with this. */
  readonly runProblem: RunError | null;
}

export type SessionError = SaveError | ProfileError | { readonly code: 'not_open' };

export interface ProfileSessionOptions {
  readonly store: KeyValueStore;
  /** `contentVersion` null asks for the latest one. Null when this game does not have the content. */
  contextFor(chapterId: string, contentVersion: string | null): RunContext | null;
  /** Items, habits and prices of this game. A run only needs them when it starts. */
  readonly gear: GearData;
  newProfileId(): string;
}

export interface ProfileSession {
  /** Can be called again after an error. */
  open(): Promise<Result<OpenedProfile, SaveError>>;
  /**
   * Resolves once the result is on the device, so its events may be shown right away.
   * After a save error the profile is unchanged. Send the very same command again to retry.
   */
  dispatch(command: AnyProfileCommand): Promise<Result<ProfileResult, SessionError>>;
  /** As last saved. After a refused command it may hold the progress of another tab. Null until opened. */
  getProfile(): ProfileState | null;
  /** Why the run in `getProfile()` cannot go on. Another tab may have changed that since `open`. */
  getRunProblem(): RunError | null;
}

/** Another tab has to win every one of these races before a command is given up. */
const MAX_ATTEMPTS = 3;

/** Command IDs are never reused, so the same last commands mean the same commands before them. */
function isSameHistory(a: ProfileState, b: ProfileState): boolean {
  const lastCommand = ({ run }: ProfileState) => run?.journal[run.journal.length - 1]?.commandId;
  return (
    a.profileId === b.profileId &&
    a.revision === b.revision &&
    a.lastEditId === b.lastEditId &&
    a.lastGearId === b.lastGearId &&
    lastCommand(a) === lastCommand(b)
  );
}

export function createProfileSession({
  store,
  contextFor,
  gear,
  newProfileId,
}: ProfileSessionOptions): ProfileSession {
  const snapshots = createSnapshotStore(store, PROFILE_FORMAT);
  let profile: ProfileState | null = null;
  let queue: Promise<unknown> = Promise.resolve();

  /** One at a time: each command must see the result of the one before it. */
  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = queue.then(task);
    queue = result.catch(() => undefined);
    return result;
  }

  function contextOf(run: RunState): Result<RunContext, RunError> {
    const context = contextFor(run.chapterId, run.contentVersion);
    if (!context) {
      return err({ code: 'content_mismatch', detail: `${run.chapterId}@${run.contentVersion}` });
    }
    const problem = findRunProblem(context, run);
    return problem ? err(problem) : ok(context);
  }

  function contextForCommand({ run }: ProfileState, command: ProfileCommand): Result<RunContext, ProfileError> {
    if (command.type === 'play') {
      if (!run) {
        return err({ code: 'no_run', detail: command.command.runId });
      }
      // Leaving a run reads no content. It is the way out when the run cannot go on.
      return command.command.action.type === 'abandon_run' ? latestContext(run.chapterId) : contextOf(run);
    }
    return latestContext(command.chapterId);
  }

  function apply(current: ProfileState, command: AnyProfileCommand): Result<ProfileResult, ProfileError> {
    if (command.type === 'edit_student') {
      return editStudent(current, command);
    }
    if (command.type === 'change_gear') {
      return changeGear(gear, current, command);
    }
    const context = contextForCommand(current, command);
    return context.ok ? applyProfileCommand(context.value, current, command, gear) : context;
  }

  function latestContext(chapterId: string): Result<RunContext, RunError> {
    const context = contextFor(chapterId, null);
    return context ? ok(context) : err({ code: 'content_mismatch', detail: chapterId });
  }

  function getRunProblem(): RunError | null {
    const run = profile?.run;
    // A finished run needs its content no more, so a content update must not raise a problem for it.
    if (!run || run.phase.kind === 'finished') {
      return null;
    }
    const context = contextOf(run);
    return context.ok ? null : context.error;
  }

  async function open(): Promise<Result<OpenedProfile, SaveError>> {
    const loaded = await snapshots.load();
    if (!loaded.ok) {
      return loaded;
    }
    profile = loaded.value?.data ?? profile ?? createProfile(newProfileId());
    return ok({
      profile,
      recovered: loaded.value?.recovered ?? false,
      runProblem: getRunProblem(),
    });
  }

  async function dispatch(command: AnyProfileCommand): Promise<Result<ProfileResult, SessionError>> {
    if (!profile) {
      return err({ code: 'not_open' });
    }
    for (let attempt = 1; ; attempt += 1) {
      if (isKnownCommand(profile, command)) {
        return ok({ profile, events: [], duplicate: true });
      }
      const applied = apply(profile, command);
      if (!applied.ok) {
        return applied;
      }
      const written = await snapshots.write(applied.value.profile);
      if (written.ok) {
        profile = applied.value.profile;
        return applied;
      }
      if (written.error.code !== 'conflict') {
        return written;
      }
      const reloaded = await snapshots.load();
      if (!reloaded.ok) {
        return reloaded;
      }
      // Null when the browser data was cleared meanwhile. Memory then holds the only copy left.
      const aimedAt = profile;
      profile = reloaded.value?.data ?? profile;
      // After damaged or cleared data the other history can have the same revision number as ours.
      if (!isSameHistory(profile, aimedAt) && !isKnownCommand(profile, command)) {
        return err({ code: 'stale_revision', detail: aimedAt.profileId });
      }
      if (attempt === MAX_ATTEMPTS) {
        return written;
      }
    }
  }

  return {
    open: () => enqueue(open),
    dispatch: (command) => enqueue(() => dispatch(command)),
    getProfile: () => profile,
    getRunProblem,
  };
}
