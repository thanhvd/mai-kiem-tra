import { loadBundledContent } from '@mkt/content';
import type { RunPhase, RunState } from '@mkt/core';
import { describe, expect, it } from 'vitest';
import { autoStep, PROMPT_MS } from '../../apps/game/src/journey/auto-walk.ts';
import { CHAPTER_ID, chapterOf } from '../../apps/game/src/journey/chapter.ts';
import { diaryOf } from '../../apps/game/src/journey/diary.ts';
import { movesOf } from '../../apps/game/src/journey/moves.ts';
import {
  CONTENT,
  DAY8,
  eventsOf,
  journeyOn,
  memoryStore,
  play,
  runOf,
  startedJourney,
  step,
} from './support.ts';
import type { Day8 } from './support.ts';

/** Wins with Nam on every day 8 branch, after one box of milk. */
const WINNING_SEED = 2;
const CHAPTER = chapterOf(CONTENT, CHAPTER_ID);
const isDay8Choice = ({ phase }: RunState) => phase.kind === 'choice' && phase.nodeId === 'c3.d08.activity';

function last(states: readonly RunState[]): RunState {
  const state = states.at(-1);
  if (!state) {
    throw new Error('No states');
  }
  return state;
}

describe('T08-A the three choices of day 8', () => {
  const choose = async (day8: Day8) => {
    const journey = await startedJourney(WINNING_SEED);
    const before = last(await play(journey, { day8 }, isDay8Choice));
    await step(journey, { day8 });
    const after = runOf(journey);
    const entry = diaryOf(CONTENT, after).findLast(({ choice }) => choice !== null);
    const promises = Object.fromEntries(movesOf(CONTENT, before).choices.map(({ id, detail }) => [id, detail]));
    return { before, after, entry, promises, journey };
  };

  it('T08-A studying with Lan gives exactly 20 EXP and nothing else', async () => {
    const { before, after, entry } = await choose('study');
    expect(after.xp - before.xp).toBe(20);
    expect(after.hp).toBe(before.hp);
    expect(after.hintIds).toEqual(before.hintIds);
    expect(entry).toMatchObject({ day: 8, choice: 'Ôn bài với Lan', gains: ['+20 EXP'] });
  });

  it('T08-A playing shuttlecock gives exactly 15 spirit and nothing else', async () => {
    const { before, after, entry } = await choose('rest');
    expect(before.maxHp - before.hp).toBeGreaterThanOrEqual(15);
    expect(after.hp - before.hp).toBe(15);
    expect(after.xp).toBe(before.xp);
    expect(after.hintIds).toEqual(before.hintIds);
    expect(entry).toMatchObject({ day: 8, choice: 'Ra sân đá cầu', gains: ['+15 tinh thần'] });
  });

  it('T08-A searching gives the clue about the second page and nothing else', async () => {
    const { before, after, entry } = await choose('search');
    expect(after.hintIds).toEqual([...before.hintIds, 'hint.c3.boss_armor']);
    expect(after.flags).toContain('c3.flag.second_page');
    expect([after.xp, after.hp]).toEqual([before.xp, before.hp]);
    expect(entry).toMatchObject({ day: 8, choice: 'Tìm hộp bút' });
    expect(entry?.gains).toEqual([expect.stringContaining('Đề thi có mặt sau')]);
  });

  it('T08-A shows all three effects before choosing, without giving the clue away', async () => {
    const { promises } = await choose('study');
    expect(promises).toEqual({
      [DAY8.study]: '+20 EXP',
      [DAY8.rest]: '+15 tinh thần',
      [DAY8.search]: '+1 manh mối',
    });
  });

  it('T08-A says so when there is not enough room for 15 spirit', async () => {
    const { before } = await choose('rest');
    const promise = (hp: number) =>
      movesOf(CONTENT, { ...before, hp }).choices.find(({ id }) => id === DAY8.rest)?.detail;
    expect(promise(85)).toBe('+15 tinh thần');
    expect(promise(94)).toBe('+15 tinh thần, bạn chỉ còn thiếu 6');
    expect(promise(100)).toBe('+15 tinh thần, nhưng bạn đang đầy');
  });

  it.each(Object.keys(DAY8) as Day8[])('T08-A the %s branch reaches the end of the chapter', async (day8) => {
    const final = last(await play(await startedJourney(WINNING_SEED), { day8 }));
    expect(final.phase).toEqual({ kind: 'finished', result: 'won' });
    expect(final.day).toBe(10);
    // QA01 for this chapter: every prompt was passed by, no wrong answer, no clue missing.
    expect(final.flags).toEqual(expect.arrayContaining([...CHAPTER.requiredFlags]));
    expect(eventsOf(final).filter(({ type }) => type === 'question_skipped')).toHaveLength(3);
    expect(eventsOf(final).filter(({ type }) => type === 'question_answered')).toEqual([]);
  });
});

describe('T08-B the main skill on day 9', () => {
  const isSkillPick = ({ phase }: RunState) => phase.kind === 'skill_pick';

  it.each([
    ['rest', 80, 0],
    ['search', 80, 0],
    ['study', 100, 1],
  ] as const)('T08-B after %s, with %i EXP, day 9 offers three skills', async (day8, xp, swaps) => {
    const journey = await startedJourney(WINNING_SEED);
    const states = await play(journey, { day8 }, isSkillPick);
    const run = last(states);
    expect([run.day, run.xp]).toEqual([9, xp]);
    expect(states.filter(({ phase }) => phase.kind === 'support_swap')).toHaveLength(swaps);
    const { choices, next } = movesOf(CONTENT, run);
    expect(choices.map(({ label }) => label)).toEqual(['Viết thần tốc', 'Vững tâm', 'Trúng tủ']);
    expect(next).toBeNull();
    expect(autoStep(CONTENT, run)).toBeNull();

    const boss = last(await play(journey, { day8 }, ({ day, phase }) => day === 10 && phase.kind === 'battle'));
    expect(boss.mainSkillIds).toHaveLength(1);
    expect(boss.phase).toMatchObject({ kind: 'battle', battle: { enemyId: 'enemy.two_sided_exam' } });
  });

  it('T08-B every skill can be taken to day 10', async () => {
    for (const index of [0, 1, 2]) {
      const journey = await startedJourney(WINNING_SEED);
      const run = last(await play(journey, { day8: 'rest' }, isSkillPick));
      const move = movesOf(CONTENT, run).choices[index];
      if (!move) {
        throw new Error('Skill is missing');
      }
      await journey.act(move.action, run.revision);
      const morning = last(await play(journey, { day8: 'rest' }, ({ day }) => day === 10));
      expect(morning.mainSkillIds).toEqual([move.id]);
    }
  });

  it('T08-B describes the skills with the numbers of the combat data', async () => {
    const run = last(await play(await startedJourney(WINNING_SEED), { day8: 'rest' }, isSkillPick));
    expect(movesOf(CONTENT, run).choices.map(({ detail }) => detail)).toEqual([
      'Cứ 3 lượt đánh thêm một đòn bằng 40% sức.',
      'Giảm 15% sát thương nhận vào. Cứ 3 lượt phản lại 12 sát thương, xuyên giáp.',
      'Thêm 25 điểm phần trăm chí mạng.',
    ]);
  });
});

describe('T08 walking by itself', () => {
  it.each(Object.keys(DAY8) as Day8[])('QA08 gives the same journal as the buttons on the %s branch', async (day8) => {
    for (const seed of [WINNING_SEED, 4, 35]) {
      const byHand = last(await play(await startedJourney(seed), { day8 }));
      const byItself = last(await play(await startedJourney(seed), { day8, auto: true }));
      // Both sessions count their IDs from 1, so the whole state must match, reward included.
      expect(byItself).toEqual(byHand);
    }
  });

  it('stops for every decision and for every strong enemy, and only for those', async () => {
    const waits = new Set<string>();
    const walks = new Set<string>();
    const nameOf = (phase: RunPhase) => (phase.kind === 'battle' ? phase.battle.enemyId : phase.kind);
    for (const day8 of Object.keys(DAY8) as Day8[]) {
      for (const run of await play(await startedJourney(WINNING_SEED), { day8 })) {
        (autoStep(CONTENT, run) ? walks : waits).add(nameOf(run.phase));
      }
    }
    expect([...walks].sort()).toEqual(
      ['end_day', 'enemy.missing_homework', 'enemy.scrap_paper', 'english', 'story'].sort(),
    );
    expect([...waits].sort()).toEqual(
      [
        'card',
        'choice',
        'end_chapter',
        'enemy.ringing_bell',
        'enemy.two_sided_exam',
        'finished',
        'revive',
        'skill_pick',
        'support_pick',
        'support_swap',
      ].sort(),
    );
  });

  it('stops a normal battle when the spirit runs low', async () => {
    const run = last(
      await play(await startedJourney(WINNING_SEED), { day8: 'rest' }, ({ phase }) => phase.kind === 'battle'),
    );
    expect(autoStep(CONTENT, { ...run, hp: 31 })).not.toBeNull();
    expect(autoStep(CONTENT, { ...run, hp: 30 })).toBeNull();
  });

  it('passes an English prompt by only after a long wait, and never an open question', async () => {
    const run = last(
      await play(await startedJourney(WINNING_SEED), { day8: 'rest' }, ({ phase }) => phase.kind === 'english'),
    );
    const automatic = autoStep(CONTENT, run);
    expect(automatic?.action).toEqual({ type: 'skip_question' });
    // Longer when there is more to read.
    const { prompt, offer } = movesOf(CONTENT, run);
    const read = [prompt, offer?.text, ...(offer?.moves ?? []).flatMap(({ label, detail }) => [label, detail])].join('');
    expect(read).toContain('Thử câu A2');
    expect(automatic?.delayMs).toBeGreaterThan(PROMPT_MS);
    expect(automatic?.delayMs).toBeGreaterThanOrEqual(read.length * 40);
    if (run.phase.kind !== 'english') {
      throw new Error('No prompt');
    }
    const question = { questionId: 'fixture', level: 'A1', choiceOrder: ['a', 'b'], helps: [] } as const;
    expect(autoStep(CONTENT, { ...run, phase: { ...run.phase, question } })).toBeNull();
  });
});

describe('T08 reading time while walking by itself', () => {
  it.each(Object.keys(DAY8) as Day8[])('leaves time for the result of %s as well as the closing line', async (day8) => {
    const journey = await startedJourney(WINNING_SEED);
    await play(journey, { day8 }, isDay8Choice);
    await step(journey, { day8 });
    const run = runOf(journey);
    // Studying opens the card swap first, which waits for the player anyway.
    if (run.phase.kind !== 'end_day') {
      expect(autoStep(CONTENT, run)).toBeNull();
      return;
    }
    const entry = diaryOf(CONTENT, run).at(-1);
    const shown = [entry?.choice, entry?.text, ...(entry?.gains ?? []), movesOf(CONTENT, run).prompt].join('');
    expect(shown.length).toBeGreaterThan(100);
    expect(autoStep(CONTENT, run)?.delayMs).toBeGreaterThanOrEqual(shown.length * 40);
  });
});

describe('T08 diary', () => {
  it('counts what a shield took apart from what the enemy lost', async () => {
    const final = last(await play(await startedJourney(WINNING_SEED), { day8: 'rest' }));
    let isHomework = false;
    let enemyHp = CONTENT.catalog.enemies.find(({ id }) => id === 'enemy.missing_homework')?.hp ?? 0;
    const expected: string[] = [];
    let absorbed = 0;
    for (const event of eventsOf(final)) {
      if (event.type === 'battle_started') {
        isHomework = event.enemyId === 'enemy.missing_homework';
      } else if (isHomework && event.type === 'enemy_damaged') {
        absorbed += event.absorbed;
      } else if (isHomework && event.type === 'battle_turn_played') {
        const shield = absorbed > 0 ? `, khiên đỡ ${String(absorbed)}` : '';
        expected.push(`Lượt ${String(event.turn)}: gây ${String(enemyHp - event.enemyHp)}${shield}, mất`);
        enemyHp = event.enemyHp;
        absorbed = 0;
      }
    }
    expect(expected.some((text) => text.includes('khiên đỡ'))).toBe(true);
    const gains = diaryOf(CONTENT, final)
      .filter(({ day }) => day === 7)
      .flatMap((entry) => entry.gains);
    for (const text of expected) {
      expect(gains.some((gain) => gain.startsWith(text))).toBe(true);
    }
  });

  it('covers all ten days in order and shows no raw IDs', async () => {
    for (const day8 of Object.keys(DAY8) as Day8[]) {
      const states = await play(await startedJourney(WINNING_SEED), { day8 });
      const entries = diaryOf(CONTENT, last(states));
      expect([...new Set(entries.map(({ day }) => day))]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
      expect(new Set(entries.map(({ id }) => id)).size).toBe(entries.length);
      const texts = [
        ...entries.flatMap(({ choice, text, gains }) => [choice ?? '', text, ...gains]),
        ...states.flatMap((run) => {
          const { prompt, choices } = movesOf(CONTENT, run);
          return [prompt ?? '', ...choices.flatMap(({ label, detail }) => [label, detail])];
        }),
      ];
      expect(texts.filter((text) => /[a-z0-9_]+\.[a-z0-9_]+/.test(text))).toEqual([]);
    }
  });

  it('adds up each battle turn from the hits core reported', async () => {
    const final = last(await play(await startedJourney(WINNING_SEED), { day8: 'rest' }));
    const first = diaryOf(CONTENT, final).find(({ text }) => text.includes('trận đấu với Giấy nháp vo tròn'));
    const turnOne = eventsOf(final).find((event) => event.type === 'battle_turn_played');
    if (turnOne?.type !== 'battle_turn_played') {
      throw new Error('No turn');
    }
    // The first enemy has 96 HP and the student arrives with full spirit.
    expect(first?.gains).toContain(`Lượt 1: gây ${String(96 - turnOne.enemyHp)}, mất ${String(100 - turnOne.hp)}`);
  });
});

describe('T08 saving', () => {
  it('sends the very same command again after a failed save, and only then goes on', async () => {
    for (const when of ['before', 'after'] as const) {
      const store = memoryStore();
      const journey = journeyOn(store, WINNING_SEED);
      await journey.load();
      await journey.start(CHAPTER_ID, 'companion.nam');
      const before = runOf(journey);
      store.failure = { when, code: 'storage_full' };
      await journey.act({ type: 'continue' }, before.revision);
      expect(journey.getState().problem).toEqual({ kind: 'save', code: 'storage_full' });
      expect(runOf(journey)).toBe(before);

      // Nothing else gets through while the choice is not saved, not even with a working device.
      store.failure = null;
      const saved = [...store.values.values()];
      await journey.act({ type: 'continue' }, before.revision);
      expect([...store.values.values()]).toEqual(saved);
      expect(runOf(journey)).toBe(before);

      await journey.retry();
      expect(journey.getState().problem).toBeNull();
      expect(runOf(journey).revision).toBe(1);

      const reopened = journeyOn(memoryStore(store.values));
      await reopened.load();
      expect(runOf(reopened)).toEqual(runOf(journey));
    }
  });

  it('ignores a second tap that was meant for the screen before', async () => {
    const journey = await startedJourney(WINNING_SEED);
    const taps = [1, 2, 3].map(() => journey.act({ type: 'continue' }, 0));
    await Promise.all(taps);
    await journey.act({ type: 'continue' }, 0);
    expect(runOf(journey).revision).toBe(1);
  });

  it('takes over the progress of another tab and says so', async () => {
    const store = memoryStore();
    const first = journeyOn(store, WINNING_SEED);
    await first.load();
    await first.start(CHAPTER_ID, 'companion.nam');
    const second = journeyOn(store, WINNING_SEED, 'tab-2');
    await second.load();
    await step(second, { day8: 'rest' });
    await step(second, { day8: 'rest' });

    await first.act({ type: 'continue' }, 0);
    expect(first.getState().problem).toEqual({ kind: 'moved' });
    expect(runOf(first)).toEqual(runOf(second));
    await step(first, { day8: 'rest' });
    expect(first.getState().problem).toBeNull();
  });

  it('keeps an unreadable save and can open it again later', async () => {
    const store = memoryStore(new Map([['save.slot_a', 'broken']]));
    const journey = journeyOn(store);
    await journey.load();
    expect(journey.getState()).toMatchObject({ status: 'open_failed', problem: { kind: 'open', code: 'damaged' } });
    await journey.start(CHAPTER_ID, 'companion.nam');
    expect([...store.values]).toEqual([['save.slot_a', 'broken']]);
    store.values.clear();
    await journey.retry();
    expect(journey.getState()).toMatchObject({ status: 'ready', problem: null });
  });
});

it('the game loads the same content as the validator accepted', () => {
  const bundled = loadBundledContent();
  if (!bundled.ok) {
    throw new Error('Bundled content is not valid');
  }
  const { catalog, chapters, questions, locales } = bundled.value;
  expect(CONTENT).toEqual({ catalog, chapters, questions, messages: locales.vi });
});
