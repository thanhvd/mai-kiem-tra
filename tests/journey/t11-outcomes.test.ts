import { applyCommand, applyProfileCommand, createProfile, DEFAULT_STUDENT } from '@mkt/core';
import type { ProfileState, RunState } from '@mkt/core';
import { createProfileSession, decodeSnapshot, encodeSnapshot, PROFILE_FORMAT } from '@mkt/platform';
import { describe, expect, it } from 'vitest';
import { CHAPTER_ID, runContextOf } from '../../apps/game/src/journey/chapter.ts';
import { createJourneySession } from '../../apps/game/src/journey/journey-session.ts';
import type { JourneySession } from '../../apps/game/src/journey/journey-session.ts';
import { movesOf } from '../../apps/game/src/journey/moves.ts';
import { notebookOf } from '../../apps/game/src/journey/notebook.ts';
import { isRewardNear, outcomeOf } from '../../apps/game/src/journey/outcome.ts';
import { askedQuestionOf } from '../../apps/game/src/journey/question.ts';
import { CONTENT, eventsOf, journeyOn, memoryStore, play, runOf, startedJourney, step } from './support.ts';
import type { MemoryStore } from './support.ts';

/** Wins with Nam. Same as in the T08 tests. */
const WINNING_SEED = 2;
/** With Lan, always taking the first choice: exhausted on turn 11 of the boss, out of turns after the milk. */
const LATE_MILK_SEED = 5;
const PLAYER = { day8: 'study' } as const;

function profileOf(journey: JourneySession): ProfileState {
  const { profile } = journey.getState();
  if (!profile) {
    throw new Error('No profile');
  }
  return profile;
}

function shownOutcome(journey: JourneySession) {
  const outcome = outcomeOf(CONTENT, profileOf(journey), runOf(journey));
  if (!outcome) {
    throw new Error('The run is not over');
  }
  return outcome;
}

async function reopened(store: MemoryStore, tab: string) {
  const journey = journeyOn(store, WINNING_SEED, tab);
  await journey.load();
  return journey;
}

async function startedOn(store: MemoryStore, seed: number, companionId: string) {
  const journey = journeyOn(store, seed);
  await journey.load();
  await journey.start(CHAPTER_ID, companionId);
  return journey;
}

const typesOf = (run: RunState) => eventsOf(run).map(({ type }) => type);
const countOf = (run: RunState, type: string) => typesOf(run).filter((other) => other === type).length;

describe('T11-A QA04 milk on turn 11', () => {
  it('T11-A revives once with one turn left, then runs out of time and can start again', async () => {
    const store = memoryStore();
    const journey = await startedOn(store, LATE_MILK_SEED, 'companion.lan');
    await play(journey, PLAYER, ({ phase }) => phase.kind === 'revive');
    const exhausted = runOf(journey);
    if (exhausted.phase.kind !== 'revive') {
      throw new Error('No milk was offered');
    }
    const { battle } = exhausted.phase;
    expect(exhausted).toMatchObject({ hp: 0, revived: false });
    expect(battle).toMatchObject({ enemyId: 'enemy.two_sided_exam', turn: 11, turnLimit: 12 });
    const [milk] = movesOf(CONTENT, exhausted).choices;
    expect(milk).toMatchObject({ id: 'revive' });
    expect(milk?.detail).toContain('Còn 1 lượt đánh');

    // Two taps in the same instant, then a late one.
    await Promise.all([
      journey.act({ type: 'revive' }, exhausted.revision),
      journey.act({ type: 'revive' }, exhausted.revision),
    ]);
    await journey.act({ type: 'revive' }, exhausted.revision);
    const revived = runOf(journey);
    expect(revived).toMatchObject({ hp: 50, revived: true, revision: exhausted.revision + 1 });
    expect(revived.phase).toMatchObject({ kind: 'battle', battle });

    await step(journey, PLAYER);
    const final = runOf(journey);
    expect(final.phase).toEqual({ kind: 'finished', result: 'lost' });
    expect(final.hp).toBeGreaterThan(0);
    expect(countOf(final, 'student_revived')).toBe(1);
    expect(countOf(final, 'revive_offered')).toBe(1);
    expect(eventsOf(final)).toContainEqual({
      type: 'battle_ended',
      enemyId: 'enemy.two_sided_exam',
      outcome: 'out_of_turns',
    });

    const { title, reasons, rewards, tips } = shownOutcome(journey);
    const left = eventsOf(final).findLast((event) => event.type === 'battle_turn_played')?.enemyHp;
    expect(title).toBe('Lượt này dừng ở đây');
    expect(reasons[0]).toBe(`Hết giờ! Đã đánh đủ 12 lượt mà Đề thi hai mặt còn ${String(left)} HP.`);
    expect(reasons[1]).toBe('Hộp sữa của chương này đã uống rồi.');
    expect(rewards).toEqual(['+24 xu', 'Bạn đang có 24 xu']);
    // "Viết thần tốc" with Lan wins more often than with Nam, so the pair stays.
    expect(tips).toHaveLength(1);
    expect(tips[0]).not.toContain('Rủ');

    const again = await reopened(store, 'tab-2');
    expect(shownOutcome(again)).toEqual(shownOutcome(journey));
    await again.start(CHAPTER_ID, 'companion.nam');
    expect(again.getState().problem).toBeNull();
    expect(runOf(again)).toMatchObject({
      day: 1,
      hp: 100,
      xp: 0,
      revived: false,
      reward: null,
      flags: [],
      hintIds: [],
      mainSkillIds: [],
      supportSkillIds: [],
    });
    expect(profileOf(again).coins).toBe(24);
  });

  it('T11-A QA05 closing the game at the milk, five times, keeps the same choice', async () => {
    const store = memoryStore();
    const journey = await startedOn(store, LATE_MILK_SEED, 'companion.lan');
    await play(journey, PLAYER, ({ phase }) => phase.kind === 'revive');
    const offered = runOf(journey);
    let latest = journey;
    for (let round = 0; round < 5; round += 1) {
      latest = await reopened(store, `offer-${String(round)}`);
      expect(runOf(latest)).toEqual(offered);
    }
    await latest.act({ type: 'revive' }, offered.revision);
    const revived = runOf(latest);
    for (let round = 0; round < 5; round += 1) {
      latest = await reopened(store, `milk-${String(round)}`);
      expect(runOf(latest)).toEqual(revived);
      await latest.act({ type: 'revive' }, offered.revision);
      expect(runOf(latest)).toEqual(revived);
    }
  });
});

describe('T11 what to try next time', () => {
  /** Wins without English, in percent, from section 05 of the plan. */
  const PLAN = {
    'skill.main.swift_writing': { 'companion.lan': 69.92, 'companion.nam': 55.04 },
    'skill.main.steady_mind': { 'companion.lan': 47.09, 'companion.nam': 73.01 },
    'skill.main.lucky_guess': { 'companion.lan': 66.46, 'companion.nam': 54.65 },
  } as const;
  const COMPANIONS = ['companion.lan', 'companion.nam'] as const;

  it('never sends the player to a weaker pair, for all six pairs and both ways to lose', async () => {
    const journey = await startedJourney(LATE_MILK_SEED, 'companion.lan');
    await play(journey, PLAYER);
    const lost = runOf(journey);
    for (const [skillId, wins] of Object.entries(PLAN)) {
      for (const companionId of COMPANIONS) {
        for (const outcome of ['out_of_turns', 'exhausted'] as const) {
          // Fixture: the real lost run, told as if it had been played with this pair.
          const run: RunState = {
            ...lost,
            companionId,
            mainSkillIds: [skillId],
            supportSkillIds: [],
            journal: lost.journal.map((entry) => ({
              ...entry,
              events: entry.events.map((event) =>
                event.type === 'battle_ended' && event.enemyId === 'enemy.two_sided_exam' ? { ...event, outcome } : event,
              ),
            })),
          };
          const tips = outcomeOf(CONTENT, profileOf(journey), run)?.tips ?? [];
          const other = companionId === 'companion.lan' ? 'companion.nam' : 'companion.lan';
          const isBetter = wins[other] > wins[companionId];
          expect(tips, `${skillId} ${companionId} ${outcome}`).toHaveLength(1);
          expect(tips[0]?.startsWith(other === 'companion.nam' ? 'Rủ Nam' : 'Rủ Lan')).toBe(isBetter);
          if (!isBetter) {
            expect(tips[0]).toContain(outcome === 'out_of_turns' ? '+2 kiến thức' : 'tinh thần');
          }
        }
      }
    }
  });
});

describe('T11 what to try next time, special cases', () => {
  it('goes by the reason before day 9, and does not offer a card the player had', async () => {
    const journey = await startedJourney(LATE_MILK_SEED, 'companion.lan');
    await play(journey, PLAYER);
    const lost = runOf(journey);
    const tipFor = (changes: Partial<RunState>) =>
      outcomeOf(CONTENT, profileOf(journey), { ...lost, ...changes })?.tips;
    // Fixture: the same loss, out of turns, without a main skill.
    expect(tipFor({ mainSkillIds: [], supportSkillIds: [] })).toEqual(['Rủ Nam đi cùng: Tăng 6% sức đánh.']);
    expect(tipFor({ supportSkillIds: ['skill.support.quick_review'] })).toEqual([
      'Chọn hoạt động khác sau giờ học, hoặc đổi thẻ khác.',
    ]);
  });
});

describe('T11-B the pencil case', () => {
  it('T11-B is not offered to be given up once the boss is beaten', async () => {
    const states = await play(await startedJourney(WINNING_SEED), PLAYER);
    const near = states.filter((run) => run.phase.kind !== 'finished' && isRewardNear(CONTENT, run));
    expect(near.length).toBeGreaterThan(0);
    expect(near.every(({ day }) => day === 10)).toBe(true);
    expect(near.map(({ phase }) => phase.kind)).toContain('end_chapter');
    expect(states.filter((run) => run.phase.kind === 'battle').some((run) => isRewardNear(CONTENT, run))).toBe(false);
  });

  it('T11-B is given once, however often the reward is opened and the chapter is cleared', async () => {
    const store = memoryStore();
    const journey = await startedOn(store, WINNING_SEED, 'companion.nam');
    await play(journey, PLAYER);
    const won = shownOutcome(journey);
    expect(won.title).toBe('Bạn đã qua chương!');
    expect(won.rewards).toEqual(['+150 xu', 'Hộp bút hiếm, chỉ nhận một lần', 'Bạn đang có 150 xu']);
    expect(won.reasons[1]).toBe('Bạn qua chương mà không cần câu tiếng Anh nào.');
    expect(won.tips).toEqual([]);
    const paid = profileOf(journey);

    for (let round = 0; round < 5; round += 1) {
      const latest = await reopened(store, `reward-${String(round)}`);
      expect(shownOutcome(latest)).toEqual(won);
      await latest.act({ type: 'continue' }, runOf(latest).revision - 1);
      await latest.act({ type: 'continue' }, runOf(latest).revision);
      expect(profileOf(latest)).toEqual(paid);
    }

    const again = await reopened(store, 'second');
    await again.start(CHAPTER_ID, 'companion.nam');
    await play(again, PLAYER);
    expect(shownOutcome(again).rewards).toEqual([
      '+50 xu',
      'Bạn đã có Hộp bút hiếm từ lần qua chương trước',
      'Bạn đang có 200 xu',
    ]);
    const { ledger, coins } = profileOf(again);
    expect(coins).toBe(200);
    expect(ledger.filter(({ itemId }) => itemId === 'item.rare_pencil_case')).toHaveLength(1);
  });

  it('T11-B tells what each helper did in the last battle, in the numbers of the journal', async () => {
    for (const companion of ['companion.lan', 'companion.nam']) {
      for (let seed = 1; seed <= 12; seed += 1) {
        const journey = await startedJourney(seed, companion);
        await play(journey, PLAYER);
        const run = runOf(journey);
        const { helpers, reasons, tips } = shownOutcome(journey);
        const events = eventsOf(run).slice(typesOf(run).lastIndexOf('battle_started'));
        const turns = events.filter((event) => event.type === 'battle_turn_played');
        expect(reasons[0]).toMatch(new RegExp(`(ở lượt ${String(turns.length)}\\b|đủ ${String(turns.length)} lượt)`));
        const swift = helpers.find(({ id }) => id === 'skill.main.swift_writing');
        if (swift) {
          const extra = events.filter((event) => event.type === 'enemy_damaged' && event.by === 'extra_hit');
          expect(swift.text).toContain(`${String(extra.length)} đòn thêm`);
        }
        const lan = helpers.find(({ id }) => id === 'companion.lan');
        expect(lan !== undefined).toBe(companion === 'companion.lan');
        if (lan) {
          const healed = events.flatMap((event) =>
            event.type === 'student_healed' && event.sourceId === 'companion.lan' ? [event.amount] : [],
          );
          expect(lan.text).toContain(`hồi ${String(healed.reduce((sum, amount) => sum + amount, 0))} tinh thần`);
        }
        const hasLost = run.phase.kind === 'finished' && run.phase.result === 'lost';
        expect(tips.length > 0).toBe(hasLost);
        // No ID or key of the data may reach the screen.
        const texts = [...helpers.flatMap(({ name, text }) => [name, text]), ...reasons, ...tips].join(' ');
        expect(texts).not.toMatch(/[a-z0-9_]+\.[a-z0-9_]+/);
      }
    }
  });
});

describe('T11 notebook', () => {
  async function answerFirst(journey: JourneySession, right: boolean) {
    await play(journey, PLAYER, (run) => movesOf(CONTENT, run).offer !== null);
    await journey.act({ type: 'open_question', level: 'A1' }, runOf(journey).revision);
    const asked = askedQuestionOf(CONTENT, runOf(journey));
    const choiceId = asked?.choiceIds.find((id) => asked.question.correct.includes(id) === right) ?? '';
    await journey.act({ type: 'answer_question', choiceId }, runOf(journey).revision);
    expect(journey.getState().problem).toBeNull();
    return { questionId: asked?.question.id, choiceId };
  }

  it('is empty after passing everything by, and keeps an answer after losing and starting again', async () => {
    const passed = await startedJourney(WINNING_SEED);
    await play(passed, PLAYER);
    expect(notebookOf(CONTENT, profileOf(passed).attempts)).toEqual([]);

    const store = memoryStore();
    const journey = await startedOn(store, LATE_MILK_SEED, 'companion.lan');
    const { questionId, choiceId } = await answerFirst(journey, false);
    const page = notebookOf(CONTENT, profileOf(journey).attempts);
    expect(page).toMatchObject([
      { answer: { question: { id: questionId }, choiceId, correct: false }, level: 'A1', times: 1 },
    ]);
    await play(journey, PLAYER);
    const again = await reopened(store, 'tab-2');
    await again.start(CHAPTER_ID, 'companion.nam');
    expect(notebookOf(CONTENT, profileOf(again).attempts)).toEqual(page);
  });

  it('shows a question once, with the newest answer first, and leaves out questions that are gone', () => {
    const [first, second] = CONTENT.questions;
    if (!first || !second) {
      throw new Error('No questions');
    }
    const attempt = (runId: string, questionId: string, correct: boolean) => ({
      runId,
      opportunityId: 'fixture',
      questionId,
      questionRev: 1,
      objectiveId: 'fixture',
      level: 'A1' as const,
      choiceId: 'fixture',
      correct,
      helps: [],
      answeredAt: 1,
    });
    const page = notebookOf(CONTENT, [
      attempt('run-1', first.id, false),
      attempt('run-1', second.id, true),
      attempt('run-1', 'removed.question', true),
      attempt('run-2', first.id, true),
    ]);
    expect(page.map(({ answer, times }) => [answer.question.id, answer.correct, times])).toEqual([
      [first.id, true, 2],
      [second.id, true, 1],
    ]);
    // Asked again right now: its page would show the answer.
    const attempts = [attempt('run-1', first.id, true), attempt('run-1', second.id, true)];
    expect(notebookOf(CONTENT, attempts, first.id).map(({ answer }) => answer.question.id)).toEqual([second.id]);
  });
});

describe('T11 giving a run up', () => {
  it('gives no coins, keeps the profile, happens once and lets a new run start', async () => {
    const store = memoryStore();
    const first = await startedOn(store, WINNING_SEED, 'companion.nam');
    await play(first, PLAYER);
    const journey = await reopened(store, 'tab-2');
    await journey.start(CHAPTER_ID, 'companion.nam');
    await play(journey, PLAYER, ({ day }) => day === 5);
    const before = profileOf(journey);
    const { revision } = runOf(journey);
    await Promise.all([
      journey.act({ type: 'abandon_run' }, revision),
      journey.act({ type: 'abandon_run' }, revision),
    ]);
    const after = profileOf(journey);
    expect(after.run).toMatchObject({ phase: { kind: 'finished', result: 'abandoned' }, reward: null, revision: revision + 1 });
    expect([after.coins, after.ledger, after.attempts]).toEqual([before.coins, before.ledger, before.attempts]);
    expect(shownOutcome(journey)).toMatchObject({ title: 'Bạn đã bỏ lượt này', rewards: ['Bạn đang có 150 xu'] });

    const again = await reopened(store, 'tab-3');
    expect(profileOf(again)).toEqual(after);
    await again.start(CHAPTER_ID, 'companion.lan');
    expect(runOf(again)).toMatchObject({ day: 1, firstClear: false });
  });

  it('is possible in every phase, and never pays', async () => {
    const context = runContextOf(CONTENT, CHAPTER_ID, null);
    if (!context) {
      throw new Error('No content');
    }
    const states = await play(await startedJourney(WINNING_SEED), PLAYER);
    const phases = new Set<string>();
    for (const run of states) {
      const left = applyCommand(context, run, {
        runId: run.runId,
        commandId: 'leave',
        expectedRevision: run.revision,
        at: 1,
        action: { type: 'abandon_run' },
      });
      if (run.phase.kind === 'finished') {
        expect(left).toMatchObject({ ok: false, error: { code: 'run_finished' } });
      } else {
        expect(left).toMatchObject({ ok: true, value: { state: { reward: null }, events: [{ type: 'run_finished' }] } });
        phases.add(run.phase.kind);
      }
    }
    expect(phases.size).toBeGreaterThanOrEqual(9);
  });

  it('is the way out of a run whose content is gone', async () => {
    const store = memoryStore();
    const old = await startedOn(store, WINNING_SEED, 'companion.nam');
    await play(old, PLAYER, ({ day }) => day === 3);
    let ids = 0;
    // Fixture: the next version of the game only holds a newer version of the chapter.
    const journey = createJourneySession({
      session: createProfileSession({
        store,
        contextFor: (chapterId, version) => {
          const context = version === null || version === '9.9.9' ? runContextOf(CONTENT, chapterId, null) : null;
          return context && { ...context, contentVersion: '9.9.9' };
        },
        gear: CONTENT.catalog,
        newProfileId: () => 'unused',
      }),
      now: () => 1,
      newId: () => `new-${String((ids += 1))}`,
      newSeed: () => 7,
    });
    await journey.load();
    expect(journey.getState().problem).toEqual({ kind: 'run_blocked' });
    await journey.act({ type: 'abandon_run' }, runOf(journey).revision);
    expect(journey.getState().problem).toBeNull();
    await journey.start(CHAPTER_ID, 'companion.nam');
    expect(journey.getState().problem).toBeNull();
    expect(runOf(journey)).toMatchObject({ day: 1, contentVersion: '9.9.9' });
  });

  it('opens saves of version 2 as they are, and refuses a reward on an abandoned run', async () => {
    const journey = await startedJourney(WINNING_SEED);
    await play(journey, PLAYER);
    const paid = profileOf(journey);
    // The student came with version 4. `paid` was played with the one older saves are given.
    const { student, lastEditId, ...version2 } = paid;
    expect([student, lastEditId]).toEqual([DEFAULT_STUDENT, null]);
    expect(decodeSnapshot(encodeSnapshot(2, 4, version2), PROFILE_FORMAT)).toEqual({ ok: true, value: paid });
    const forged = { ...paid, run: { ...runOf(journey), phase: { kind: 'finished', result: 'abandoned' } } };
    expect(decodeSnapshot(encodeSnapshot(PROFILE_FORMAT.version, 4, forged), PROFILE_FORMAT)).toEqual({
      ok: false,
      error: { code: 'invalid_data' },
    });
  });

  it('is refused when there is no run', () => {
    const context = runContextOf(CONTENT, CHAPTER_ID, null);
    if (!context) {
      throw new Error('No content');
    }
    const command = { runId: 'run', commandId: 'leave', expectedRevision: 0, at: 1, action: { type: 'abandon_run' } } as const;
    expect(applyProfileCommand(context, createProfile('profile'), { type: 'play', command }, CONTENT.catalog)).toMatchObject({
      ok: false,
      error: { code: 'no_run' },
    });
  });
});
