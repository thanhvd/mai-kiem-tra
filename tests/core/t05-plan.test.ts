/*
 * The engine against the plan (sections 02, 03 and 07) on the real C3 content. Expected numbers are
 * typed in from the plan on purpose, not read from the content or from core.
 */
import { exploreChapter } from '@mkt/content';
import { SUPPORT_CARD_LIMIT } from '@mkt/core';
import type { RunState } from '@mkt/core';
import { describe, expect, it } from 'vitest';
import {
  CHAPTER,
  contextWith,
  DAY8_BRANCHES,
  eventsOfType,
  fixtureBattleRules,
  newRunOf,
  phasesOf,
  policy,
  record,
} from './support.ts';
import type { Recording } from './support.ts';

const ENGLISH = ['skip', 'open_then_skip', 'right', 'wrong'] as const;
const SEED_COUNT = 40;

function forEachRun(check: (recording: Recording, day8: (typeof DAY8_BRANCHES)[number]) => void): void {
  for (let seed = 0; seed < SEED_COUNT; seed += 1) {
    for (const day8 of DAY8_BRANCHES) {
      for (const english of ENGLISH) {
        const level = seed % 2 === 0 ? 'A1' : 'A2';
        check(record(newRunOf(seed), policy({ day8, english, level, variant: seed % 6 })), day8);
      }
    }
  }
}

const isMorning = ({ journal }: RunState) => journal.at(-1)?.events.some(({ type }) => type === 'day_started');

describe('EXP and support cards of C3', () => {
  it('ends at 90 EXP, or 110 after studying with Lan, with 10 per day before the boss', () => {
    forEachRun(({ states, final }, day8) => {
      expect(final.xp).toBe(day8 === 'study' ? 110 : 90);
      const mornings = states.filter(isMorning).map(({ day, xp }) => [day, xp]);
      const bonus = day8 === 'study' ? 20 : 0;
      expect(mornings).toEqual([
        [1, 0],
        [2, 10],
        [3, 20],
        [4, 30],
        [5, 40],
        [6, 50],
        [7, 60],
        [8, 70],
        [9, 80 + bonus],
        [10, 90 + bonus],
      ]);
    });
  });

  it('offers support cards first thing on days 3 and 7, never above the limit', () => {
    forEachRun((recording) => {
      const picks = phasesOf(recording, 'support_pick');
      expect(picks.map(({ state, phase }) => [state.day, phase.threshold, isMorning(state)])).toEqual([
        [3, 20, true],
        [7, 60, true],
      ]);
      for (const { phase } of picks) {
        expect(new Set(phase.offeredSkillIds).size).toBe(3);
      }
      const { supportSkillIds } = recording.final;
      expect(supportSkillIds).toHaveLength(2);
      for (const skillId of supportSkillIds) {
        expect(supportSkillIds.filter((held) => held === skillId).length).toBeLessThanOrEqual(SUPPORT_CARD_LIMIT);
      }
    });
  });

  it('offers one swap on the morning of day 9 at 100 EXP, and the main skill on every route', () => {
    forEachRun((recording, day8) => {
      const swaps = phasesOf(recording, 'support_swap').map(({ state }) => [state.day, state.xp, isMorning(state)]);
      expect(swaps).toEqual(day8 === 'study' ? [[9, 100, true]] : []);
      const [skill, ...others] = phasesOf(recording, 'skill_pick');
      expect(others).toEqual([]);
      expect(skill?.state.day).toBe(9);
      expect(skill?.phase.offeredSkillIds).toHaveLength(3);
      expect(recording.final.mainSkillIds).toHaveLength(1);
    });
  });
});

describe('rewards of C3', () => {
  it('gives 150 coins and the pencil case first, then 50 coins without it', () => {
    const first = record(newRunOf(1), policy()).final;
    const again = record(newRunOf(1, { runId: 'run-again', firstClear: false }), policy()).final;
    const other = record(newRunOf(1, { runId: 'run-other', firstClear: false }), policy()).final;
    expect(first.reward).toMatchObject({ kind: 'first_clear', coins: 150, itemId: 'item.rare_pencil_case' });
    expect(again.reward).toMatchObject({ kind: 'replay_clear', coins: 50, itemId: null });
    // First clear is one operation per profile and chapter, a replay is one per run.
    expect(record(newRunOf(2), policy()).final.reward?.operationId).toBe(first.reward?.operationId);
    expect(other.reward?.operationId).not.toBe(again.reward?.operationId);
  });

  it.each([
    ['enemy.scrap_paper', 3, 6],
    ['enemy.ringing_bell', 5, 12],
    ['enemy.missing_homework', 7, 18],
    ['enemy.two_sided_exam', 10, 24],
  ])('losing to %s on day %i gives %i coins', (enemyId, day, coins) => {
    const { final } = record(newRunOf(5), policy(), contextWith(fixtureBattleRules(enemyId)));
    expect(final).toMatchObject({
      day,
      phase: { kind: 'finished', result: 'lost' },
      reward: { kind: 'defeat', coins, itemId: null },
    });
    expect(eventsOfType(final, 'reward_granted')).toHaveLength(1);
  });
});

describe('routes of C3', () => {
  const visited = ({ states, commands }: Recording) => [
    ...states.flatMap(({ phase }) => ('nodeId' in phase ? [phase.nodeId] : [])),
    ...states.flatMap(({ phase }) => (phase.kind === 'card' ? [phase.cardId] : [])),
    ...commands.flatMap(({ action }) => (action.type === 'choose_option' ? [action.optionId] : [])),
  ];

  it('sets every required flag and stays inside what exploreChapter reached', () => {
    const any = exploreChapter(CHAPTER);
    const skipped = exploreChapter(CHAPTER, { english: 'skipped' });
    const seen = new Set<string>();
    forEachRun((recording) => {
      const { final } = recording;
      expect(final.phase).toEqual({ kind: 'finished', result: 'won' });
      expect(final.flags).toEqual(
        expect.arrayContaining(['c3.flag.pencil_trail', 'c3.flag.library_clue', 'c3.flag.case_returned']),
      );
      const neverRight = !eventsOfType(final, 'question_answered').some(({ correct }) => correct);
      const { reachedIds, reachedTextKeys } = neverRight ? skipped : any;
      const ids = visited(recording);
      expect(ids.filter((id) => !reachedIds.has(id))).toEqual([]);
      expect(
        eventsOfType(final, 'story_shown').filter(({ textKey }) => !reachedTextKeys.has(textKey)),
      ).toEqual([]);
      ids.forEach((id) => seen.add(id));
    });
    // Draw nodes are shown as their card, whose phase keeps the node ID. Nothing may be left out.
    expect([...any.reachedIds].filter((id) => !seen.has(id))).toEqual([]);
  });

  it('can be won without English at all, with no question and no wrong answer on record', () => {
    for (const day8 of DAY8_BRANCHES) {
      const { final } = record(newRunOf(9), policy({ day8, english: 'skip' }));
      expect(final.reward?.coins).toBe(150);
      expect(eventsOfType(final, 'question_opened')).toEqual([]);
      expect(eventsOfType(final, 'question_answered')).toEqual([]);
      // Days 2, 6 and 7. The fourth opportunity of C3 is inside the boss battle and comes with T06.
      expect(eventsOfType(final, 'question_skipped')).toHaveLength(3);
    }
  });

  it('gives each day 8 activity its own effect, with healing capped at full HP', () => {
    for (let seed = 0; seed < SEED_COUNT; seed += 1) {
      const [study, rest, search] = DAY8_BRANCHES.map((day8) => {
        const { states } = record(newRunOf(seed), policy({ day8, english: 'skip' }));
        const index = states.findIndex(({ phase }) => phase.kind === 'choice' && phase.nodeId === 'c3.d08.activity');
        return { before: states[index], after: states[index + 1] };
      });
      expect(study?.after?.xp).toBe((study?.before?.xp ?? 0) + 20);
      expect(rest?.after?.hp).toBe(Math.min(100, (rest?.before?.hp ?? 0) + 15));
      expect(rest?.before?.hp).toBeLessThan(100);
      expect(search?.after?.flags).toContain('c3.flag.second_page');
      expect(search?.after?.hintIds).toContain('hint.c3.boss_armor');
      expect(study?.after?.flags).not.toContain('c3.flag.second_page');
    }
  });
});
