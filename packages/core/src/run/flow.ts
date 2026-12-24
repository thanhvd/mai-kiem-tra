import type { DayDefinition, DayNode, Effect } from '../chapter/definition.ts';
import { eligibleCards } from '../chapter/eligibility.ts';
import { flagsAfter, rememberCard, storyTextKey } from '../chapter/progress.ts';
import { err, ok } from '../result.ts';
import type { Result } from '../result.ts';
import { pickWeighted, shuffle } from './rng.ts';
import type { Draw } from './rng.ts';
import type {
  BattlePlayer,
  RewardGrant,
  RunContext,
  RunError,
  RunErrorCode,
  RunEvent,
  RunState,
} from './types.ts';

/*
 * How a run moves: entering nodes, starting days, applying effects, finishing.
 * Every node waits for a command, so entering one never leads straight into another and
 * a cycle in the data cannot hang the engine.
 */

/** Copies of the same support card a student can hold. */
export const SUPPORT_CARD_LIMIT = 2;
const OFFER_SIZE = 3;
const DEFEAT_COINS_PER_DAY = 3;
const DEFEAT_COINS_MAX = 24;

/** State being built by one command, with the events so far. */
export interface Progress {
  readonly state: RunState;
  readonly events: readonly RunEvent[];
}

export type Step = Result<Progress, RunError>;

export function fail(code: RunErrorCode, detail: string): Result<never, RunError> {
  return err({ code, detail });
}

export function advance(
  progress: Progress,
  changes: Partial<RunState>,
  ...events: readonly RunEvent[]
): Progress {
  return { state: { ...progress.state, ...changes }, events: [...progress.events, ...events] };
}

export function findDay(context: RunContext, day: number): DayDefinition | undefined {
  return context.chapter.days.find((candidate) => candidate.day === day);
}

export function battlePlayer(state: RunState): BattlePlayer {
  const { hp, maxHp, attack, critPercent, mainSkillIds, supportSkillIds, companionId } = state;
  return { hp, maxHp, attack, critPercent, skillIds: [...mainSkillIds, ...supportSkillIds], companionId };
}

export function enterNode(context: RunContext, progress: Progress, nodeId: string): Step {
  const { state } = progress;
  const node = findDay(context, state.day)?.nodes.find(({ id }) => id === nodeId);
  if (!node) {
    return fail('broken_content', nodeId);
  }
  switch (node.kind) {
    case 'story': {
      const textKey = storyTextKey(node, new Set(state.flags));
      return ok(
        advance(
          progress,
          { phase: { kind: 'story', nodeId, textKey } },
          { type: 'story_shown', nodeId, textKey },
        ),
      );
    }
    case 'draw':
      return drawCard(context, progress, node);
    case 'english':
      return ok(
        advance(progress, {
          phase: { kind: 'english', nodeId, opportunityId: node.opportunity.id, question: null },
        }),
      );
    case 'battle': {
      const started = context.battleRules.start(node.enemyId, battlePlayer(state));
      if (!started) {
        return fail('broken_content', node.enemyId);
      }
      const { battle, hp, events } = started;
      const opportunityId = node.opportunity?.id ?? null;
      return ok(
        advance(
          progress,
          { phase: { kind: 'battle', nodeId, battle, opportunityId, question: null }, hp },
          { type: 'battle_started', enemyId: node.enemyId },
          ...events,
        ),
      );
    }
    case 'skill_pick':
      return ok(
        advance(
          progress,
          { phase: { kind: 'skill_pick', nodeId, offeredSkillIds: node.skillIds } },
          { type: 'skills_offered', skillIds: node.skillIds },
        ),
      );
    case 'choice':
    case 'end_day':
    case 'end_chapter':
      return ok(advance(progress, { phase: { kind: node.kind, nodeId } }));
  }
}

function drawCard(
  context: RunContext,
  progress: Progress,
  node: Extract<DayNode, { kind: 'draw' }>,
): Step {
  const { state } = progress;
  const pool = context.chapter.pools.find(({ id }) => id === node.poolId);
  if (!pool) {
    return fail('broken_content', node.poolId);
  }
  const cards = eligibleCards(pool, new Set(state.flags), state.recentCardIds);
  const drawn = pickWeighted(state.rng.events, cards);
  if (!drawn.value) {
    return fail('broken_content', node.poolId);
  }
  const cardId = drawn.value.id;
  return ok(
    advance(
      progress,
      {
        phase: { kind: 'card', nodeId: node.id, poolId: pool.id, cardId },
        rng: { ...state.rng, events: drawn.rng },
        recentCardIds: rememberCard(state.recentCardIds, cardId),
      },
      { type: 'card_drawn', cardId, isFallback: cardId === pool.fallback.id },
    ),
  );
}

export function startDay(context: RunContext, progress: Progress, day: number): Step {
  return continueMorning(context, advance(progress, { day }, { type: 'day_started', day }));
}

/** Support cards earned by EXP come first, then the one-time swap, then the day's entry node. */
export function continueMorning(context: RunContext, progress: Progress): Step {
  const day = findDay(context, progress.state.day);
  if (!day) {
    return fail('broken_content', `${context.chapter.id} day ${progress.state.day}`);
  }
  const { supportCardAt, rerollAt } = context.chapter.xpRules;
  let current = progress;

  // The content schema keeps the thresholds in ascending order.
  for (const threshold of supportCardAt) {
    const { state } = current;
    if (state.xp < threshold || state.claimedSupportThresholds.includes(threshold)) {
      continue;
    }
    const offer = offerSupportCards(context, state);
    if (offer.value.length > 0) {
      return ok(
        advance(
          current,
          {
            phase: { kind: 'support_pick', threshold, offeredSkillIds: offer.value },
            rng: { ...state.rng, events: offer.rng },
          },
          { type: 'skills_offered', skillIds: offer.value },
        ),
      );
    }
    current = advance(current, {
      claimedSupportThresholds: [...state.claimedSupportThresholds, threshold],
    });
  }

  const { state } = current;
  if (state.xp >= rerollAt && !state.supportSwapUsed && state.supportSkillIds.length > 0) {
    const offer = offerSupportCards(context, state);
    const canSwap = offer.value.some((offered) => state.supportSkillIds.some((held) => held !== offered));
    if (canSwap) {
      return ok(
        advance(
          current,
          {
            phase: { kind: 'support_swap', offeredSkillIds: offer.value },
            rng: { ...state.rng, events: offer.rng },
          },
          { type: 'skills_offered', skillIds: offer.value },
        ),
      );
    }
    current = advance(current, { supportSwapUsed: true });
  }

  return enterNode(context, current, day.entry);
}

function offerSupportCards(context: RunContext, state: RunState): Draw<string[]> {
  const available = context.chapter.xpRules.supportSkillIds.filter(
    (skillId) => state.supportSkillIds.filter((held) => held === skillId).length < SUPPORT_CARD_LIMIT,
  );
  const shuffled = shuffle(state.rng.events, available);
  return { value: shuffled.value.slice(0, OFFER_SIZE), rng: shuffled.rng };
}

export function applyEffects(progress: Progress, effects: readonly Effect[]): Progress {
  const flags = [...flagsAfter(new Set(progress.state.flags), effects)];
  return effects.reduce(applyEffect, advance(progress, { flags }));
}

function applyEffect(progress: Progress, effect: Effect): Progress {
  const { hp, maxHp, xp, friendship, hintIds } = progress.state;
  switch (effect.type) {
    case 'set_flag':
      // applyEffects already merged the flags.
      return advance(progress, {}, { type: 'effect_applied', effect });
    case 'add_xp':
      return advance(progress, { xp: xp + effect.amount }, { type: 'effect_applied', effect });
    case 'heal': {
      const amount = Math.min(effect.amount, maxHp - hp);
      return advance(
        progress,
        { hp: hp + amount },
        { type: 'effect_applied', effect: { type: 'heal', amount } },
      );
    }
    case 'add_friendship': {
      const points = (friendship[effect.companionId] ?? 0) + effect.amount;
      return advance(
        progress,
        { friendship: { ...friendship, [effect.companionId]: points } },
        { type: 'effect_applied', effect },
      );
    }
    case 'reveal_hint':
      return advance(
        progress,
        { hintIds: hintIds.includes(effect.hintId) ? hintIds : [...hintIds, effect.hintId] },
        { type: 'effect_applied', effect },
      );
  }
}

export function finishRun(context: RunContext, progress: Progress, result: 'won' | 'lost'): Progress {
  const reward = result === 'won' ? victoryReward(context, progress.state) : defeatReward(progress.state);
  return advance(
    progress,
    { phase: { kind: 'finished', result }, reward },
    { type: 'reward_granted', grant: reward },
    { type: 'run_finished', result },
  );
}

/** Needs no content, so that a run whose chapter was updated away can still be left. */
export function abandonRun(progress: Progress): Progress {
  const result = 'abandoned';
  return advance(progress, { phase: { kind: 'finished', result } }, { type: 'run_finished', result });
}

/** Same for every run, so the ledger can only accept it once. */
export function firstClearId(chapterId: string): string {
  return `first_clear:${chapterId}`;
}

function victoryReward({ chapter }: RunContext, { runId, firstClear }: RunState): RewardGrant {
  const { firstClearCoins, firstClearItemId, replayCoins } = chapter.rewards;
  if (firstClear) {
    return {
      operationId: firstClearId(chapter.id),
      kind: 'first_clear',
      coins: firstClearCoins,
      itemId: firstClearItemId ?? null,
    };
  }
  return { operationId: `replay_clear:${runId}`, kind: 'replay_clear', coins: replayCoins, itemId: null };
}

function defeatReward({ runId, day }: RunState): RewardGrant {
  const completedDays = day - 1;
  return {
    operationId: `defeat:${runId}`,
    kind: 'defeat',
    coins: Math.min(DEFEAT_COINS_PER_DAY * completedDays, DEFEAT_COINS_MAX),
    itemId: null,
  };
}
