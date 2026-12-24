import type { AnyProfileCommand, GearChange, ProfileState, RunAction, StudentProfile } from '@mkt/core';
import type { ProfileSession, SessionError } from '@mkt/platform';

export type JourneyProblem =
  /** The save could not be read. Nothing can be played until `retry` succeeds. */
  | { readonly kind: 'open'; readonly code: SessionError['code'] }
  /** The last command is not on the device yet. Only `retry` is accepted, which sends it again. */
  | { readonly kind: 'save'; readonly code: SessionError['code'] }
  /** Another tab played on, or an older save had to be used. The state is now the saved one. */
  | { readonly kind: 'moved' }
  /** Damaged data was found when opening, and the save before it is used. */
  | { readonly kind: 'recovered' }
  /** The saved run does not fit this version of the game. It is kept as it is. */
  | { readonly kind: 'run_blocked' }
  | { readonly kind: 'refused'; readonly code: SessionError['code'] };

export interface JourneyState {
  readonly status: 'loading' | 'ready' | 'open_failed';
  /** A command is on its way to the device. */
  readonly busy: boolean;
  /** Always what the device has confirmed. */
  readonly profile: ProfileState | null;
  readonly problem: JourneyProblem | null;
  /** The run in `profile` does not fit this version of the game, also while another problem is shown. */
  readonly isRunBlocked: boolean;
  /** `problem` is `moved`, and what it dropped was an edit of the student. */
  readonly isEditDropped: boolean;
}

export interface JourneySession {
  getState(): JourneyState;
  subscribe(listener: () => void): () => void;
  /** Safe to call again: a finished or running load is not repeated. */
  load(): Promise<void>;
  start(chapterId: string, companionId: string): Promise<void>;
  /** `revision` is that of the run on screen. A tap meant for an earlier screen does nothing. */
  act(action: RunAction, revision: number): Promise<void>;
  /**
   * Saves the whole draft. `revision` is that of the profile the draft was made from, so a change
   * from another tab is never overwritten unseen.
   */
  editStudent(student: StudentProfile, revision: number): Promise<void>;
  /** `revision` is that of the profile on screen, so nothing is bought with coins the player did not see. */
  changeGear(change: GearChange, revision: number): Promise<void>;
  /** Repeats whatever failed last, reading or writing. */
  retry(): Promise<void>;
}

export interface JourneySessionOptions {
  readonly session: ProfileSession;
  now(): number;
  /** Must never repeat, also not after a restart. Core takes a known command ID for a retry. */
  newId(): string;
  /** Unsigned 32-bit integer. */
  newSeed(): number;
}

const PROBLEM_KIND: Record<SessionError['code'], 'save' | 'moved' | 'refused'> = {
  storage_unavailable: 'save',
  storage_full: 'save',
  storage_failed: 'save',
  damaged: 'save',
  newer_version: 'save',
  migration_failed: 'save',
  invalid_data: 'save',
  conflict: 'save',
  not_open: 'save',
  stale_revision: 'moved',
  wrong_run: 'moved',
  no_run: 'moved',
  run_in_progress: 'moved',
  run_finished: 'moved',
  action_not_allowed: 'refused',
  unknown_option: 'refused',
  no_question_available: 'refused',
  invalid_new_run: 'refused',
  invalid_command: 'refused',
  invalid_name: 'refused',
  shirt_locked: 'refused',
  unknown_gear: 'refused',
  not_enough_coins: 'refused',
  max_level: 'refused',
  content_mismatch: 'refused',
  broken_content: 'refused',
};

/** One object, because the trial log takes another one for a new problem. */
const RUN_BLOCKED: JourneyProblem = { kind: 'run_blocked' };

/** Between the screens and the saved profile: one command at a time, shown only once it is saved. */
export function createJourneySession({
  session,
  now,
  newId,
  newSeed,
}: JourneySessionOptions): JourneySession {
  const listeners = new Set<() => void>();
  let state: JourneyState = {
    status: 'loading',
    busy: false,
    profile: null,
    problem: null,
    isRunBlocked: false,
    isEditDropped: false,
  };
  /** Sent but not confirmed. Kept whole, so that a retry has the same ID. */
  let unsaved: AnyProfileCommand | null = null;

  const update = (patch: Partial<JourneyState>) => {
    state = { ...state, ...patch };
    for (const listener of listeners) {
      listener();
    }
  };

  async function load() {
    if (state.busy || state.status === 'ready') {
      return;
    }
    update({ status: 'loading', busy: true });
    const opened = await session.open();
    if (!opened.ok) {
      update({ status: 'open_failed', busy: false, problem: { kind: 'open', code: opened.error.code } });
      return;
    }
    const { profile, recovered, runProblem } = opened.value;
    const isRunBlocked = runProblem !== null;
    update({
      status: 'ready',
      busy: false,
      profile,
      problem: isRunBlocked ? RUN_BLOCKED : recovered ? { kind: 'recovered' } : null,
      isRunBlocked,
    });
  }

  async function send(command: AnyProfileCommand) {
    unsaved = command;
    update({ busy: true });
    const result = await session.dispatch(command);
    if (result.ok) {
      unsaved = null;
      const isRunBlocked = session.getRunProblem() !== null;
      update({
        busy: false,
        profile: result.value.profile,
        problem: isRunBlocked ? RUN_BLOCKED : null,
        isRunBlocked,
        isEditDropped: false,
      });
      return;
    }
    const { code } = result.error;
    const kind = PROBLEM_KIND[code];
    if (kind === 'save') {
      update({ busy: false, problem: { kind, code }, isEditDropped: false });
      return;
    }
    unsaved = null;
    update({
      busy: false,
      profile: session.getProfile(),
      problem: kind === 'moved' ? { kind } : { kind, code },
      isRunBlocked: session.getRunProblem() !== null,
      isEditDropped: kind === 'moved' && command.type === 'edit_student',
    });
  }

  const canSend = () => state.status === 'ready' && !state.busy && !unsaved;

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    load,
    async start(chapterId, companionId) {
      const { profile } = state;
      if (!canSend() || !profile) {
        return;
      }
      await send({
        type: 'start_run',
        commandId: newId(),
        expectedRevision: profile.revision,
        at: now(),
        runId: newId(),
        chapterId,
        seed: newSeed(),
        companionId,
      });
    },
    async act(action, revision) {
      const run = state.profile?.run;
      if (!canSend() || !run || run.revision !== revision) {
        return;
      }
      await send({
        type: 'play',
        command: { runId: run.runId, commandId: newId(), expectedRevision: revision, at: now(), action },
      });
    },
    async editStudent(student, revision) {
      if (!canSend()) {
        return;
      }
      await send({ type: 'edit_student', commandId: newId(), expectedRevision: revision, student });
    },
    async changeGear(change, revision) {
      if (!canSend()) {
        return;
      }
      await send({ type: 'change_gear', commandId: newId(), expectedRevision: revision, at: now(), change });
    },
    async retry() {
      if (state.busy) {
        return;
      }
      await (unsaved ? send(unsaved) : load());
    },
  };
}
