/*
 * Shape of the chapter data that core plays. packages/content owns the JSON and checks it
 * against a schema whose output must be assignable to these types. Core never imports content.
 */

/** Flags are only ever set during a run, never cleared, so conditions stay easy to verify. */
export interface FlagCondition {
  readonly allFlags: readonly string[];
  readonly noneFlags: readonly string[];
}

export type Effect =
  | { readonly type: 'set_flag'; readonly flagId: string }
  | { readonly type: 'add_xp'; readonly amount: number }
  | { readonly type: 'heal'; readonly amount: number }
  | { readonly type: 'add_friendship'; readonly companionId: string; readonly amount: number }
  | { readonly type: 'reveal_hint'; readonly hintId: string };

export interface EventOption {
  readonly id: string;
  readonly labelKey: string;
  readonly resultKey: string;
  readonly when?: FlagCondition | undefined;
  readonly effects: readonly Effect[];
}

export interface ChoiceOption extends EventOption {
  readonly next: string;
}

/** Optional English prompt. Skipping or failing never changes where the story goes. */
export interface EnglishOpportunity {
  readonly id: string;
  readonly context: string;
  readonly objectives: { readonly A1: string; readonly A2: string };
}

interface NodeBase {
  readonly id: string;
}

export interface StoryNode extends NodeBase {
  readonly kind: 'story';
  readonly textKey: string;
  /** First matching variant replaces textKey. */
  readonly variants: readonly { readonly when: FlagCondition; readonly textKey: string }[];
  readonly effects: readonly Effect[];
  readonly next: string;
}

export interface ChoiceNode extends NodeBase {
  readonly kind: 'choice';
  readonly textKey: string;
  readonly options: readonly ChoiceOption[];
  // No `next`: every option names its own target.
}

/** Draws one card from a pool, resolves it, then continues at `next`. */
export interface DrawNode extends NodeBase {
  readonly kind: 'draw';
  readonly poolId: string;
  readonly next: string;
}

/** `onCorrect` is a bonus only. All outcomes continue at the same `next`. */
export interface EnglishNode extends NodeBase {
  readonly kind: 'english';
  readonly textKey: string;
  readonly opportunity: EnglishOpportunity;
  readonly onCorrect: readonly Effect[];
  readonly next: string;
}

/** `next` is the victory path. Defeat is handled by revive or by restarting the chapter. */
export interface BattleNode extends NodeBase {
  readonly kind: 'battle';
  readonly enemyId: string;
  readonly opportunity?: EnglishOpportunity | undefined;
  readonly next: string;
}

/** Offers the main combat skill. Support cards come from `xpRules`, not from the graph. */
export interface SkillPickNode extends NodeBase {
  readonly kind: 'skill_pick';
  readonly textKey: string;
  readonly skillIds: readonly string[];
  readonly next: string;
}

export interface EndDayNode extends NodeBase {
  readonly kind: 'end_day';
  readonly textKey: string;
}

export interface EndChapterNode extends NodeBase {
  readonly kind: 'end_chapter';
  readonly textKey: string;
}

export type DayNode =
  | StoryNode
  | ChoiceNode
  | DrawNode
  | EnglishNode
  | BattleNode
  | SkillPickNode
  | EndDayNode
  | EndChapterNode;

export interface DayDefinition {
  readonly id: string;
  readonly day: number;
  readonly titleKey: string;
  readonly locationId: string;
  readonly entry: string;
  readonly nodes: readonly DayNode[];
}

export interface EventCard {
  readonly id: string;
  readonly locationId: string;
  readonly weight: number;
  readonly when?: FlagCondition | undefined;
  readonly textKey: string;
  readonly options: readonly EventOption[];
}

export interface CardPool {
  readonly id: string;
  readonly cards: readonly EventCard[];
  /** Free rest card used when nothing in `cards` is eligible. */
  readonly fallback: EventCard;
}

export interface XpRules {
  readonly perDay: number;
  readonly supportCardAt: readonly number[];
  readonly rerollAt: number;
  readonly supportSkillIds: readonly string[];
}

/** The student at the start of the chapter, before gear. */
export interface BaseStats {
  readonly maxHp: number;
  readonly attack: number;
  /** Whole percentage points. */
  readonly critPercent: number;
}

export interface ChapterDefinition {
  readonly id: string;
  readonly titleKey: string;
  readonly dayCount: number;
  readonly baseStats: BaseStats;
  readonly flags: readonly string[];
  /** Flags every route must have set by the end of the chapter. */
  readonly requiredFlags: readonly string[];
  readonly xpRules: XpRules;
  readonly rewards: {
    readonly firstClearCoins: number;
    readonly replayCoins: number;
    readonly firstClearItemId?: string | undefined;
  };
  readonly pools: readonly CardPool[];
  readonly days: readonly DayDefinition[];
}
