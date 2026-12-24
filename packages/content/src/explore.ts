import { availableOptions, eligibleCards, flagsAfter, rememberCard, storyTextKey } from '@mkt/core';
import type { ChapterDefinition, DayNode } from '@mkt/core';

const DEFAULT_MAX_STATES = 200_000;

export interface ExploreOptions {
  /** `skipped` follows only the runs in which the player never answers an English prompt. */
  readonly english?: 'any' | 'skipped';
  readonly maxStates?: number;
}

export interface ExploreIssue {
  readonly code: 'dead_end' | 'missing_required_flag' | 'fallback_used' | 'too_many_states';
  readonly recordId: string;
  readonly message: string;
}

export interface ChapterExploration {
  readonly issues: readonly ExploreIssue[];
  readonly daysReached: readonly number[];
  /** IDs of every node, option and card that some run gets to. */
  readonly reachedIds: ReadonlySet<string>;
  /** Story texts that some run shows, after variants are resolved. */
  readonly reachedTextKeys: ReadonlySet<string>;
  readonly stateCount: number;
  /** Distinct states in which the chapter ends. */
  readonly endingCount: number;
}

interface State {
  readonly node: DayNode;
  readonly dayIndex: number;
  readonly flags: ReadonlySet<string>;
  readonly recentCardIds: readonly string[];
  readonly from: State | null;
  /** What the player did to get here, for the example route in messages. */
  readonly step: string;
}

function describeRoute(state: State): string {
  const steps: string[] = [];
  for (let current: State | null = state; current; current = current.from) {
    if (current.step !== '') {
      steps.unshift(current.step);
    }
  }
  return [...steps, state.node.id].join(' → ');
}

/**
 * Walks every state a run can be in. Assumes targets exist; `validateContent` checks that first,
 * and an unknown target is simply not followed here.
 */
export function exploreChapter(chapter: ChapterDefinition, options: ExploreOptions = {}): ChapterExploration {
  const maxStates = options.maxStates ?? DEFAULT_MAX_STATES;
  const nodesByDay = chapter.days.map((day) => new Map(day.nodes.map((node) => [node.id, node])));
  const pools = new Map(chapter.pools.map((pool) => [pool.id, pool]));
  const issues = new Map<string, ExploreIssue>();
  const daysReached = new Set<number>();
  const reachedIds = new Set<string>();
  const reachedTextKeys = new Set<string>();
  const seen = new Set<string>();
  const queue: State[] = [];
  let endingCount = 0;

  const report = (code: ExploreIssue['code'], recordId: string, message: string) => {
    const key = `${code}|${recordId}`;
    if (!issues.has(key)) {
      issues.set(key, { code, recordId, message });
    }
  };

  const enter = (
    dayIndex: number,
    nodeId: string | undefined,
    flags: ReadonlySet<string>,
    recentCardIds: readonly string[],
    from: State | null,
    step: string,
  ) => {
    const node = nodeId === undefined ? undefined : nodesByDay[dayIndex]?.get(nodeId);
    if (!node) {
      return;
    }
    const key = [node.id, [...flags].sort().join(','), recentCardIds.join(',')].join('|');
    if (!seen.has(key)) {
      seen.add(key);
      queue.push({ node, dayIndex, flags, recentCardIds, from, step });
    }
  };

  const visit = (state: State) => {
    const { node, dayIndex, flags, recentCardIds } = state;
    const go = (next: string, step = '', nextFlags = flags, nextRecent = recentCardIds) => {
      enter(dayIndex, next, nextFlags, nextRecent, state, step);
    };

    switch (node.kind) {
      case 'story':
        reachedTextKeys.add(storyTextKey(node, flags));
        go(node.next, '', flagsAfter(flags, node.effects));
        return;
      case 'choice': {
        const available = availableOptions(node.options, flags);
        if (available.length === 0) {
          report('dead_end', node.id, `Không còn lựa chọn nào hợp lệ. Đường đi: ${describeRoute(state)}`);
        }
        for (const option of available) {
          reachedIds.add(option.id);
          go(option.next, option.id, flagsAfter(flags, option.effects));
        }
        return;
      }
      case 'draw': {
        const pool = pools.get(node.poolId);
        if (!pool) {
          return;
        }
        for (const card of eligibleCards(pool, flags, recentCardIds)) {
          reachedIds.add(card.id);
          if (card === pool.fallback) {
            report('fallback_used', card.id, `Hết thẻ hợp lệ, phải dùng thẻ nghỉ. Đường đi: ${describeRoute(state)}`);
          }
          const available = availableOptions(card.options, flags);
          if (available.length === 0) {
            report('dead_end', card.id, `Thẻ không còn lựa chọn nào hợp lệ. Đường đi: ${describeRoute(state)}`);
          }
          const recent = rememberCard(recentCardIds, card.id);
          for (const option of available) {
            reachedIds.add(option.id);
            go(node.next, option.id, flagsAfter(flags, option.effects), recent);
          }
        }
        return;
      }
      case 'english':
        go(node.next);
        if (options.english !== 'skipped') {
          go(node.next, `${node.opportunity.id} (đúng)`, flagsAfter(flags, node.onCorrect));
        }
        return;
      case 'battle':
      case 'skill_pick':
        go(node.next);
        return;
      case 'end_day':
        enter(dayIndex + 1, chapter.days[dayIndex + 1]?.entry, flags, recentCardIds, state, '');
        return;
      case 'end_chapter':
        endingCount += 1;
        for (const flagId of chapter.requiredFlags) {
          if (!flags.has(flagId)) {
            report('missing_required_flag', flagId, `Kết chương khi thiếu cờ bắt buộc. Đường đi: ${describeRoute(state)}`);
          }
        }
    }
  };

  enter(0, chapter.days[0]?.entry, new Set(), [], null, '');
  // The queue grows while it is being read.
  for (const state of queue) {
    if (queue.length > maxStates) {
      report('too_many_states', chapter.id, `Vượt quá ${String(maxStates)} trạng thái, chưa duyệt hết chương`);
      break;
    }
    reachedIds.add(state.node.id);
    const day = chapter.days[state.dayIndex];
    if (day) {
      daysReached.add(day.day);
    }
    visit(state);
  }

  return {
    issues: [...issues.values()],
    daysReached: [...daysReached].sort((a, b) => a - b),
    reachedIds,
    reachedTextKeys,
    stateCount: seen.size,
    endingCount,
  };
}
