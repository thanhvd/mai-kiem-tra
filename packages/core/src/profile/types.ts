import type {
  EnglishLevel,
  QuestionHelp,
  RewardKind,
  RunCommand,
  RunErrorCode,
  RunEvent,
  RunState,
} from '../run/types.ts';

/*
 * What a profile keeps across runs. The whole ProfileState is written as one value, so a run, its
 * journal and its reward can never be saved apart from each other. Plain JSON, like RunState.
 */

/** One grant. Each operationId appears at most once per profile. */
export interface LedgerEntry {
  readonly operationId: string;
  readonly kind: RewardKind;
  /** Coins added. Zero is recorded too: the operation did happen. */
  readonly delta: number;
  readonly itemId: string | null;
  /** The run it came from. */
  readonly sourceId: string;
  /** Epoch milliseconds. Never used to decide anything. */
  readonly createdAt: number;
}

/**
 * One answered question, kept when the run is long gone. A prompt gives at most one per run, and
 * passing it by gives none. The review schedule (T19) is worked out from these.
 */
export interface LearningAttempt {
  readonly runId: string;
  readonly opportunityId: string;
  readonly questionId: string;
  /** Tells an answer to an older wording apart after the question was corrected. */
  readonly questionRev: number;
  readonly objectiveId: string;
  readonly level: EnglishLevel;
  readonly choiceId: string;
  readonly correct: boolean;
  /** With `transcript`, a listening question was read. */
  readonly helps: readonly QuestionHelp[];
  /** Epoch milliseconds from the command. */
  readonly answeredAt: number;
}

export interface ProfileState {
  readonly profileId: string;
  /** Starts at 0 and grows by one per accepted command, also across runs. */
  readonly revision: number;
  /** Always the sum of the ledger. Stored so that a save edited in one place is noticed. */
  readonly coins: number;
  readonly ledger: readonly LedgerEntry[];
  /** Oldest first. Never removed by losing or by changing level. */
  readonly attempts: readonly LearningAttempt[];
  /** Kept after it has finished, until the next one starts, so late retries are still recognised. */
  readonly run: RunState | null;
}

export type ProfileCommand =
  | {
      readonly type: 'start_run';
      /** New for every action, like the one of a RunCommand. */
      readonly commandId: string;
      /** Revision of the profile, because there is no run yet. */
      readonly expectedRevision: number;
      readonly at: number;
      /** Never used before by this profile. Rewards are recorded under it. */
      readonly runId: string;
      readonly chapterId: string;
      readonly seed: number;
      readonly companionId: string | null;
    }
  | {
      readonly type: 'play';
      /** Its expectedRevision is the revision of the run. */
      readonly command: RunCommand;
    };

export interface ProfileError {
  readonly code: RunErrorCode | 'no_run' | 'run_in_progress';
  /** ID of the record involved, for logs. Not shown to the player. */
  readonly detail: string;
}

export interface ProfileResult {
  readonly profile: ProfileState;
  /** To be animated only after `profile` was saved. Empty for a duplicate. */
  readonly events: readonly RunEvent[];
  readonly duplicate: boolean;
}
