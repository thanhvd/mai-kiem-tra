import type {
  EnglishLevel,
  QuestionHelp,
  RewardKind,
  RunCommand,
  RunErrorCode,
  RunEvent,
  RunState,
} from '../run/types.ts';
import type { GearSlot } from './gear.ts';
import type { BodyId, HairId, ShirtId } from './student.ts';

/*
 * What a profile keeps across runs. The whole ProfileState is written as one value, so a run, its
 * journal and its reward can never be saved apart from each other. Plain JSON, like RunState.
 */

/** One grant or one purchase. Each operationId appears at most once per profile. */
export interface LedgerEntry {
  readonly operationId: string;
  readonly kind: RewardKind | 'upgrade' | 'habit';
  /** Coins added, or taken by a purchase. Zero is recorded too: the operation did happen. */
  readonly delta: number;
  /** The item granted or upgraded. */
  readonly itemId: string | null;
  /** The run a grant came from, or the command of a purchase. */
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

export interface StudentLook {
  readonly bodyId: BodyId;
  readonly hairId: HairId;
  readonly shirtId: ShirtId;
}

export interface StudentProfile {
  /** Typed by the player. Stays on the device: not for logs, reports or exports. */
  readonly name: string;
  readonly look: StudentLook;
  /** The level offered first. The answers of both levels are kept whatever it is. */
  readonly level: EnglishLevel;
}

/** The item worn in each slot. Whether it is owned is told by the ledger. */
export type GearSlots = Readonly<Record<GearSlot, string | null>>;

export interface ProfileState {
  readonly profileId: string;
  readonly student: StudentProfile;
  /** Command that last changed the student, to recognise its retry. Null until the first time. */
  readonly lastEditId: string | null;
  readonly equipped: GearSlots;
  /** Null until the habit was paid for. */
  readonly habitId: string | null;
  /** Command that last changed gear or habit, like `lastEditId`. */
  readonly lastGearId: string | null;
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

/** Apart from ProfileCommand, because it belongs to no run and needs no content. */
export interface EditStudentCommand {
  readonly type: 'edit_student';
  readonly commandId: string;
  /** Revision of the profile the edit started from. */
  readonly expectedRevision: number;
  /** All of it, so that a draft is saved whole or not at all. */
  readonly student: StudentProfile;
}

export type GearChange =
  | { readonly type: 'wear'; readonly itemId: string }
  | { readonly type: 'take_off'; readonly slot: GearSlot }
  /** To the next level. */
  | { readonly type: 'upgrade'; readonly itemId: string }
  /** The first one is paid for, any other after it is free. */
  | { readonly type: 'choose_habit'; readonly habitId: string };

/** Belongs to no run, and may be sent during one: the run keeps the stats it started with. */
export interface ChangeGearCommand {
  readonly type: 'change_gear';
  readonly commandId: string;
  /** Revision of the profile whose coins and items the player saw. */
  readonly expectedRevision: number;
  readonly at: number;
  readonly change: GearChange;
}

/** Everything that changes a saved profile. */
export type AnyProfileCommand = ProfileCommand | EditStudentCommand | ChangeGearCommand;

export interface ProfileError {
  readonly code:
    | RunErrorCode
    | 'no_run'
    | 'run_in_progress'
    | 'invalid_name'
    | 'shirt_locked'
    /** Not in the content, or not owned. */
    | 'unknown_gear'
    | 'not_enough_coins'
    | 'max_level';
  /** ID of the record involved, for logs. Not shown to the player. */
  readonly detail: string;
}

export interface ProfileResult {
  readonly profile: ProfileState;
  /** To be animated only after `profile` was saved. Empty for a duplicate. */
  readonly events: readonly RunEvent[];
  readonly duplicate: boolean;
}
