import type { ChapterDefinition, Effect } from '../chapter/definition.ts';
import type { RngState } from './rng.ts';

/*
 * Contract of the run engine. Everything in RunState is plain JSON so it can be saved as is.
 * Playback speed and animation do not appear here on purpose: core must not know about them.
 */

export type EnglishLevel = 'A1' | 'A2';

/** The part of a question the rules need. The question bank in packages/content adds texts and audio. */
export interface Question {
  readonly id: string;
  /** Grows with every change of the wording or the answers. */
  readonly rev: number;
  readonly contexts: readonly string[];
  readonly objectiveId: string;
  readonly choiceIds: readonly string[];
  readonly correctChoiceIds: readonly string[];
  /** Heard, not read, so its transcript can be opened instead. */
  readonly isListening?: boolean;
}

/**
 * What the player looked at before answering. Neither costs anything, but an answer after a hint
 * or after reading what was meant to be heard says less about what the player knows.
 */
export type QuestionHelp = 'hint' | 'transcript';

/** A turn is resolved as a whole, so there is never a half-played turn to save. */
export interface BattleState {
  readonly enemyId: string;
  /** Turns already played. */
  readonly turn: number;
  /** Copied from the enemy. Milk is not offered on the last turn, and the screen shows a countdown. */
  readonly turnLimit: number | null;
  readonly enemyHp: number;
  readonly enemyPhase: 1 | 2;
  /** Damage the shield can still absorb. */
  readonly shield: number;
  /** Hits left that ignore armor. Only hits in phase 2 use them up. */
  readonly armorBreakHits: number;
}

/** What a battle may read about the student. */
export interface BattlePlayer {
  readonly hp: number;
  readonly maxHp: number;
  /** Before support cards and companion. */
  readonly attack: number;
  /** Whole percentage points, before skills. */
  readonly critPercent: number;
  /** A support card held twice appears twice, and counts twice. */
  readonly skillIds: readonly string[];
  readonly companionId: string | null;
}

/** Every hit and heal in the order it happened. HP values are those right after the step. */
export type BattleEvent =
  | { readonly type: 'battle_turn_started'; readonly turn: number }
  /** `sourceId` is a companion or skill. Not sent when nothing was gained. */
  | { readonly type: 'student_healed'; readonly sourceId: string; readonly amount: number; readonly hp: number }
  | { readonly type: 'enemy_shielded'; readonly shield: number }
  | {
      readonly type: 'enemy_damaged';
      readonly by: 'main_hit' | 'extra_hit' | 'counter';
      /** What the hit was worth, including the part the shield took. */
      readonly damage: number;
      readonly absorbed: number;
      readonly critical: boolean;
      /** True when this hit used up one armor break. */
      readonly brokeArmor: boolean;
      readonly enemyHp: number;
    }
  /** At most once per battle, right after the hit that caused it. Not sent when that hit won. */
  | { readonly type: 'enemy_phase_changed'; readonly armor: number }
  | { readonly type: 'student_damaged'; readonly damage: number; readonly heavy: boolean; readonly hp: number };

export interface BattleStart {
  readonly battle: BattleState;
  readonly hp: number;
  readonly events: readonly BattleEvent[];
}

export type DefeatReason = 'exhausted' | 'out_of_turns';

export interface BattleTurnResult {
  readonly battle: BattleState;
  readonly hp: number;
  readonly rng: RngState;
  readonly events: readonly BattleEvent[];
  /** `exhausted` wins over `out_of_turns` when both happen on the last turn. */
  readonly outcome: 'ongoing' | 'won' | DefeatReason;
}

/** Must be pure and draw only from the given stream. */
export interface BattleRules {
  /** Null when the enemy, a skill or the companion is unknown. */
  start(enemyId: string, player: BattlePlayer): BattleStart | null;
  playTurn(battle: BattleState, player: BattlePlayer, rng: RngState): BattleTurnResult;
  /** Reward for a correct answer. May come before phase 2: the hits then wait for it. */
  breakArmor(battle: BattleState): BattleState;
}

/** Read-only data and rules for one run. Must match the versions stored in the run. */
export interface RunContext {
  readonly contentVersion: string;
  readonly chapter: ChapterDefinition;
  readonly questions: readonly Question[];
  /** Support cards that let their holder open the hint of a question. */
  readonly hintSkillIds?: readonly string[];
  readonly battleRules: BattleRules;
}

/** A question on screen. Order is saved so reopening the app shows the same choices. */
export interface OpenQuestion {
  readonly questionId: string;
  readonly level: EnglishLevel;
  readonly choiceOrder: readonly string[];
  /** In the order they were opened, without repeats. */
  readonly helps: readonly QuestionHelp[];
}

/** What the run is waiting for. Only the matching actions are accepted. */
export type RunPhase =
  | { readonly kind: 'support_pick'; readonly threshold: number; readonly offeredSkillIds: readonly string[] }
  | { readonly kind: 'support_swap'; readonly offeredSkillIds: readonly string[] }
  | { readonly kind: 'story'; readonly nodeId: string; readonly textKey: string }
  | { readonly kind: 'choice'; readonly nodeId: string }
  | { readonly kind: 'card'; readonly nodeId: string; readonly poolId: string; readonly cardId: string }
  | {
      readonly kind: 'english';
      readonly nodeId: string;
      readonly opportunityId: string;
      readonly question: OpenQuestion | null;
    }
  | {
      readonly kind: 'battle';
      readonly nodeId: string;
      readonly battle: BattleState;
      /** The one English prompt of this battle. Null when there is none, or once answered or skipped. */
      readonly opportunityId: string | null;
      /** While a question is open the battle is paused. */
      readonly question: OpenQuestion | null;
    }
  /** Exhausted before the last turn with milk left. */
  | {
      readonly kind: 'revive';
      readonly nodeId: string;
      readonly battle: BattleState;
      readonly opportunityId: string | null;
    }
  | { readonly kind: 'skill_pick'; readonly nodeId: string; readonly offeredSkillIds: readonly string[] }
  | { readonly kind: 'end_day'; readonly nodeId: string }
  | { readonly kind: 'end_chapter'; readonly nodeId: string }
  | { readonly kind: 'finished'; readonly result: RunResult };

/** `abandoned` is the player's own wish, and the only one without a reward. */
export type RunResult = 'won' | 'lost' | 'abandoned';

export type RunAction =
  /** Moves on from story, end_day and end_chapter. */
  | { readonly type: 'continue' }
  /** Picks an option of a choice node or of a drawn card. */
  | { readonly type: 'choose_option'; readonly optionId: string }
  | { readonly type: 'open_question'; readonly level: EnglishLevel }
  | { readonly type: 'answer_question'; readonly choiceId: string }
  /** Once each. A hint needs one of the `hintSkillIds`, a transcript a listening question. */
  | { readonly type: 'open_help'; readonly help: QuestionHelp }
  /** Allowed before and after opening. Never counts as a wrong answer. */
  | { readonly type: 'skip_question' }
  | { readonly type: 'play_battle_turn' }
  /** Uses the free milk of this chapter. */
  | { readonly type: 'revive' }
  | { readonly type: 'accept_defeat' }
  /** Allowed until the run is finished, also with another version of its chapter. Pays nothing. */
  | { readonly type: 'abandon_run' }
  /** Support card at the start of a day, or the main skill of a skill_pick node. */
  | { readonly type: 'pick_skill'; readonly skillId: string }
  | { readonly type: 'swap_support'; readonly removeSkillId: string; readonly addSkillId: string }
  | { readonly type: 'keep_support' };

export interface RunCommand {
  /** Revisions restart at 0 in every run, so a late command must name the run it was meant for. */
  readonly runId: string;
  /** New for every action. A known ID is taken as a retry, whatever its action says. */
  readonly commandId: string;
  readonly expectedRevision: number;
  /** Epoch milliseconds from the caller. Recorded, never used to decide an outcome. */
  readonly at: number;
  readonly action: RunAction;
}

export type RewardKind = 'first_clear' | 'replay_clear' | 'defeat';

/** Handed to the ledger, which applies each operationId at most once per profile (T07). */
export interface RewardGrant {
  readonly operationId: string;
  readonly kind: RewardKind;
  readonly coins: number;
  readonly itemId: string | null;
}

/** What happened, in order. Feeds both the diary and the animations. */
export type RunEvent =
  | { readonly type: 'run_started'; readonly chapterId: string }
  | { readonly type: 'day_started'; readonly day: number }
  | { readonly type: 'story_shown'; readonly nodeId: string; readonly textKey: string }
  | { readonly type: 'card_drawn'; readonly cardId: string; readonly isFallback: boolean }
  | { readonly type: 'option_chosen'; readonly optionId: string; readonly resultKey: string }
  /** `amount` of a heal is what was really gained after the cap. */
  | { readonly type: 'effect_applied'; readonly effect: Effect }
  | { readonly type: 'question_opened'; readonly opportunityId: string; readonly questionId: string }
  | { readonly type: 'question_help_opened'; readonly questionId: string; readonly help: QuestionHelp }
  | { readonly type: 'question_answered'; readonly questionId: string; readonly choiceId: string; readonly correct: boolean }
  | { readonly type: 'question_skipped'; readonly opportunityId: string }
  | { readonly type: 'battle_started'; readonly enemyId: string }
  | BattleEvent
  /** Closes the events of a turn with the totals the next turn starts from. */
  | { readonly type: 'battle_turn_played'; readonly turn: number; readonly enemyHp: number; readonly hp: number }
  /** A correct answer in battle. */
  | { readonly type: 'armor_break_gained'; readonly hits: number }
  | { readonly type: 'revive_offered' }
  | { readonly type: 'student_revived'; readonly hp: number }
  | { readonly type: 'battle_ended'; readonly enemyId: string; readonly outcome: 'won' | DefeatReason }
  | { readonly type: 'skills_offered'; readonly skillIds: readonly string[] }
  | { readonly type: 'skill_gained'; readonly skillId: string }
  | { readonly type: 'skill_removed'; readonly skillId: string }
  | { readonly type: 'day_ended'; readonly day: number; readonly xpGained: number }
  | { readonly type: 'reward_granted'; readonly grant: RewardGrant }
  | { readonly type: 'run_finished'; readonly result: RunResult };

/** One accepted command. No timestamp, so the same choices always give the same journal. */
export interface JournalEntry {
  readonly revision: number;
  readonly commandId: string;
  readonly day: number;
  /** Null for the entry that starts the run. */
  readonly action: RunAction | null;
  readonly events: readonly RunEvent[];
}

export interface RunState {
  readonly runId: string;
  readonly chapterId: string;
  readonly contentVersion: string;
  /** Rules the run started with. It may go on under newer rules, but then no longer replays the same. */
  readonly rulesVersion: number;
  readonly seed: number;
  readonly firstClear: boolean;
  readonly companionId: string | null;
  /** Starts at 0 and grows by one per accepted command. */
  readonly revision: number;
  /** Separate streams: opening a question can never change a card draw or a battle. */
  readonly rng: { readonly events: RngState; readonly battle: RngState; readonly question: RngState };
  readonly day: number;
  readonly phase: RunPhase;
  readonly hp: number;
  readonly maxHp: number;
  /** Fixed for the whole run, so gear changed meanwhile only counts from the next one. */
  readonly attack: number;
  readonly critPercent: number;
  /** The one milk of the chapter has been used. */
  readonly revived: boolean;
  readonly xp: number;
  /** In the order they were set, without repeats. */
  readonly flags: readonly string[];
  readonly hintIds: readonly string[];
  readonly friendship: Readonly<Record<string, number>>;
  readonly recentCardIds: readonly string[];
  readonly mainSkillIds: readonly string[];
  /** A support card may be held more than once, up to SUPPORT_CARD_LIMIT. */
  readonly supportSkillIds: readonly string[];
  readonly claimedSupportThresholds: readonly number[];
  readonly supportSwapUsed: boolean;
  /** Null until the run has finished, and after abandoning it. */
  readonly reward: RewardGrant | null;
  /** Rules read this to spot retries and used questions. Never trim it while the run is active. */
  readonly journal: readonly JournalEntry[];
  readonly startedAt: number;
  readonly updatedAt: number;
}

export interface NewRun {
  readonly runId: string;
  /** Unsigned 32-bit integer. */
  readonly seed: number;
  readonly commandId: string;
  readonly at: number;
  /** These three are the chapter's `baseStats` plus gear. */
  readonly maxHp: number;
  readonly attack: number;
  readonly critPercent: number;
  readonly companionId: string | null;
  /** True while the profile has never cleared this chapter. */
  readonly firstClear: boolean;
}

export type RunErrorCode =
  | 'invalid_new_run'
  | 'invalid_command'
  | 'wrong_run'
  | 'stale_revision'
  | 'content_mismatch'
  | 'run_finished'
  | 'action_not_allowed'
  | 'unknown_option'
  | 'no_question_available'
  /** The chapter data points at something that does not exist. The validator should catch it first. */
  | 'broken_content';

export interface RunError {
  readonly code: RunErrorCode;
  /** ID of the record involved, for logs. Not shown to the player. */
  readonly detail: string;
}

export interface CommandResult {
  readonly state: RunState;
  /** Empty for a duplicate, so nothing is animated twice. */
  readonly events: readonly RunEvent[];
  readonly duplicate: boolean;
}
