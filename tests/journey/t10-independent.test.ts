import type { EnglishLevel, ProfileState, RunEvent, RunState } from '@mkt/core';
import { createProfileSession } from '@mkt/platform';
import { describe, expect, it } from 'vitest';
import { CHAPTER_ID, chapterOf, runContextOf } from '../../apps/game/src/journey/chapter.ts';
import { createJourneySession } from '../../apps/game/src/journey/journey-session.ts';
import type { JourneySession } from '../../apps/game/src/journey/journey-session.ts';
import { movesOf } from '../../apps/game/src/journey/moves.ts';
import { askedQuestionOf, lastAnswerOf } from '../../apps/game/src/journey/question.ts';
import { CONTENT, eventsOf, journeyOn, memoryStore, play, runOf, startedJourney, step } from './support.ts';

/** Independent QA of T10 from the spec and sections 05, 06 and 11 of the plan. */

const PLAYER = { day8: 'rest' } as const;
const CHAPTER = chapterOf(CONTENT, CHAPTER_ID);
const PROMPTS = ['find_object', 'message', 'board_note', 'boss'].map((name) => `c3.opportunity.${name}`);
/** What only a right answer gives, per prompt outside the battle. */
const REWARD_FLAGS = ['c3.flag.early_clue', 'c3.flag.read_message'];
const seedsUpTo = (count: number) => Array.from({ length: count }, (_, index) => index + 1);

const hasOffer = (run: RunState) => movesOf(CONTENT, run).offer !== null;

function profileOf(journey: JourneySession): ProfileState {
  const { profile } = journey.getState();
  if (!profile) {
    throw new Error('No profile');
  }
  return profile;
}

async function open(journey: JourneySession, level: EnglishLevel): Promise<RunState> {
  const run = runOf(journey);
  await journey.act({ type: 'open_question', level }, run.revision);
  expect(journey.getState().problem).toBeNull();
  expect(askedQuestionOf(CONTENT, runOf(journey))).not.toBeNull();
  return runOf(journey);
}

function answerFor(run: RunState, right: boolean) {
  const asked = askedQuestionOf(CONTENT, run);
  const choiceId = asked?.choiceIds.find((id) => asked.question.correct.includes(id) === right);
  if (choiceId === undefined) {
    throw new Error('No such answer');
  }
  return { type: 'answer_question', choiceId } as const;
}

type Plan = 'pass' | 'skip' | 'right' | 'wrong';

/** Plays to the end. `levels` go in turns. `when` delays the boss question. */
async function playChapter(
  seed: number,
  plan: Plan,
  levels: readonly EnglishLevel[],
  companionId = 'companion.nam',
  when: (run: RunState) => boolean = () => true,
) {
  const journey = await startedJourney(seed, companionId);
  let opened = 0;
  for (let steps = 0; runOf(journey).phase.kind !== 'finished'; steps += 1) {
    expect(steps).toBeLessThan(250);
    const now = runOf(journey);
    if (plan === 'pass' || !hasOffer(now) || !when(now)) {
      await step(journey, PLAYER);
      continue;
    }
    const run = await open(journey, levels[opened % levels.length] ?? 'A1');
    opened += 1;
    await journey.act(plan === 'skip' ? { type: 'skip_question' } : answerFor(run, plan === 'right'), run.revision);
    expect(runOf(journey).revision).toBe(run.revision + 1);
  }
  return { run: runOf(journey), profile: profileOf(journey) };
}

const outcomeOf = ({ run, profile }: Awaited<ReturnType<typeof playChapter>>) => ({
  phase: run.phase,
  day: run.day,
  hp: run.hp,
  flags: run.flags,
  hints: run.hintIds,
  xp: run.xp,
  battle: run.rng.battle,
  events: run.rng.events,
  coins: profile.coins,
});

describe('T10-A and QA01 without a single answer', () => {
  it.each(['companion.nam', 'companion.lan'])(
    'T10-A 25 seeds with %s: skipping at A1, at A2 or both is the same run as never opening',
    async (companionId) => {
      let wins = 0;
      for (const seed of seedsUpTo(25)) {
        const passed = await playChapter(seed, 'pass', [], companionId);
        for (const levels of [['A1'], ['A2'], ['A1', 'A2']] as const) {
          const skipped = await playChapter(seed, 'skip', levels, companionId);
          expect(outcomeOf(skipped), `seed ${String(seed)} ${levels.join()}`).toEqual(outcomeOf(passed));
          expect(skipped.profile.attempts).toEqual([]);
          expect(eventsOf(skipped.run).some(({ type }) => type === 'question_answered')).toBe(false);
        }
        if (passed.run.phase.kind === 'finished' && passed.run.phase.result === 'won') {
          wins += 1;
          expect(passed.run.flags).toEqual(expect.arrayContaining([...CHAPTER.requiredFlags]));
          expect(passed.run.flags.filter((flag) => REWARD_FLAGS.includes(flag))).toEqual([]);
        }
      }
      expect(wins).toBeGreaterThan(0);
    },
    60_000,
  );

  it('T10 wrong answers cost nothing compared with skipping', async () => {
    for (const seed of seedsUpTo(15)) {
      const wrong = await playChapter(seed, 'wrong', ['A2', 'A1']);
      expect(outcomeOf(wrong)).toEqual(outcomeOf(await playChapter(seed, 'pass', [])));
      expect(wrong.profile.attempts.length).toBeGreaterThanOrEqual(3);
      expect(wrong.profile.attempts.every(({ correct }) => !correct)).toBe(true);
    }
  }, 60_000);
});

describe('T10-B and QA02 one result for one prompt', () => {
  async function savedOnQuestion(seed: number, prompt: number, level: EnglishLevel) {
    const store = memoryStore();
    const journey = journeyOn(store, seed);
    await journey.load();
    await journey.start(CHAPTER_ID, 'companion.nam');
    const wanted = PROMPTS[prompt];
    await play(
      journey,
      PLAYER,
      (run) => hasOffer(run) && 'opportunityId' in run.phase && run.phase.opportunityId === wanted,
    );
    // Some seeds lose before the boss.
    return runOf(journey).phase.kind === 'finished' ? null : { store, journey, run: await open(journey, level) };
  }
  async function opened(store: ReturnType<typeof memoryStore>, tab: string) {
    const journey = journeyOn(store, 1, tab);
    await journey.load();
    return journey;
  }

  it('T10-B 6 seeds, both levels, all prompts: reopened five times, then right and wrong at once', async () => {
    let checked = 0;
    for (const seed of seedsUpTo(6)) {
      for (const level of ['A1', 'A2'] as const) {
        for (const prompt of PROMPTS.keys()) {
          const saved = await savedOnQuestion(seed, prompt, level);
          if (!saved) {
            continue;
          }
          const { store, run } = saved;
          for (let round = 0; round < 5; round += 1) {
            const again = await opened(store, `again-${String(round)}`);
            expect(runOf(again)).toEqual(run);
            expect(profileOf(again).attempts).toEqual([]);
          }
          const journey = await opened(store, 'last');
          const [first, second] = seed % 2 === 0 ? [true, false] : [false, true];
          await Promise.all([
            journey.act(answerFor(run, first), run.revision),
            journey.act(answerFor(run, second), run.revision),
          ]);
          // Again after the result is on the screen, and with the new revision.
          await journey.act(answerFor(run, true), runOf(journey).revision);
          const after = await opened(store, 'after');
          expect(profileOf(after).attempts).toMatchObject([
            { opportunityId: PROMPTS[prompt], level, correct: first },
          ]);
          expect(runOf(after).revision).toBe(run.revision + 1);
          const rewards = (runOf(after).journal.at(-1)?.events ?? []).filter(
            ({ type }) => type === 'effect_applied' || type === 'armor_break_gained',
          );
          expect(rewards.length > 0).toBe(first);
          expect(lastAnswerOf(CONTENT, runOf(after))?.correct).toBe(first);
          checked += 1;
        }
      }
    }
    expect(checked).toBeGreaterThanOrEqual(36);
  }, 60_000);

  it.each([0, 1, 2, 3])('QA02 prompt %i: an answer whose save fails counts once after "Lưu lại"', async (prompt) => {
    for (const when of ['before', 'after'] as const) {
      const saved = await savedOnQuestion(2, prompt, 'A1');
      if (!saved) {
        throw new Error('Seed 2 reaches the boss');
      }
      const { store, journey, run } = saved;
      store.failure = { when, code: 'storage_failed' };
      await journey.act(answerFor(run, true), run.revision);
      expect(journey.getState().problem?.kind).toBe('save');
      // The result must not show before it is saved, and no other answer may replace it.
      expect(runOf(journey)).toEqual(run);
      await journey.act(answerFor(run, false), run.revision);
      expect(runOf(journey)).toEqual(run);
      if (when === 'before') {
        // Still no room. In the other case a retry finds the answer already there, which is right.
        await journey.retry();
        expect(runOf(journey)).toEqual(run);
      }

      // Closed instead of pressing "Lưu lại": either still open, or answered, never both.
      const closed = await opened(memoryStore(new Map(store.values)), 'closed');
      expect(profileOf(closed).attempts).toHaveLength(when === 'before' ? 0 : 1);
      if (when === 'before') {
        expect(runOf(closed)).toEqual(run);
      }

      store.failure = null;
      await Promise.all([journey.retry(), journey.retry()]);
      expect(journey.getState().problem).toBeNull();
      expect(runOf(journey).revision).toBe(run.revision + 1);
      expect(profileOf(journey).attempts).toMatchObject([{ correct: true }]);
      expect(profileOf(await opened(store, 'reopened'))).toEqual(profileOf(journey));
    }
  });

  it('T10-B two tabs answer the same question: the first one counts, the other shows it', async () => {
    for (const prompt of PROMPTS.keys()) {
      for (const isTogether of [true, false]) {
        const saved = await savedOnQuestion(2, prompt, 'A2');
        if (!saved) {
          throw new Error('Seed 2 reaches the boss');
        }
        const { store, run } = saved;
        const [a, b] = [await opened(store, 'a'), await opened(store, 'b')];
        const sendA = () => a.act(answerFor(run, false), run.revision);
        const sendB = () => b.act(answerFor(run, true), run.revision);
        if (isTogether) {
          await Promise.all([sendA(), sendB()]);
        } else {
          await sendA();
          await sendB();
        }
        const final = profileOf(await opened(store, 'c'));
        expect(final.attempts).toHaveLength(1);
        const problems = [a, b].map((tab) => tab.getState().problem?.kind);
        expect(problems.filter((kind) => kind === 'moved')).toHaveLength(1);
        for (const tab of [a, b]) {
          expect(profileOf(tab)).toEqual(final);
        }
      }
    }
  });
});

describe('T10 armor break in the last battle, section 05', () => {
  type Hit = Extract<RunEvent, { type: 'enemy_damaged' }>;

  function bossHits(run: RunState): { hits: { hit: Hit; onSecondPage: boolean; armed: boolean }[] } {
    const events = eventsOf(run);
    const start = events.findIndex((event) => event.type === 'battle_started' && event.enemyId === 'enemy.two_sided_exam');
    const hits: { hit: Hit; onSecondPage: boolean; armed: boolean }[] = [];
    let onSecondPage = false;
    let armed = false;
    for (const event of start === -1 ? [] : events.slice(start)) {
      if (event.type === 'enemy_phase_changed') {
        onSecondPage = true;
      } else if (event.type === 'armor_break_gained') {
        armed = true;
      } else if (event.type === 'enemy_damaged') {
        hits.push({ hit: event, onSecondPage, armed });
      }
    }
    return { hits };
  }

  it.each([
    ['at once', () => true],
    ['after three turns', (run: RunState) => run.phase.kind !== 'battle' || run.phase.battle.turn >= 3],
    ['on the second page', (run: RunState) => run.phase.kind !== 'battle' || run.phase.battle.enemyPhase === 2],
  ] as const)('T10 answered %s: exactly the next two attacks on page two ignore the armor', async (_, when) => {
    let used = 0;
    for (const seed of seedsUpTo(30)) {
      const { run } = await playChapter(seed, 'right', ['A1', 'A2'], 'companion.nam', when);
      const { hits } = bossHits(run);
      const attacks = hits.filter(({ hit }) => hit.by !== 'counter');
      const expected = attacks.filter(({ onSecondPage, armed }) => onSecondPage && armed).slice(0, 2);
      expect(hits.filter(({ hit }) => hit.brokeArmor), `seed ${String(seed)}`).toEqual(expected);
      const plain = attacks.filter(({ hit }) => hit.by === 'main_hit' && !hit.critical);
      const full = plain.find(({ onSecondPage }) => !onSecondPage)?.hit.damage;
      if (full !== undefined) {
        for (const { hit, onSecondPage } of plain) {
          expect(hit.damage).toBe(onSecondPage && !hit.brokeArmor ? full - 7 : full);
        }
      }
      used += expected.length === 2 ? 1 : 0;
      expect(eventsOf(run).filter(({ type }) => type === 'armor_break_gained').length).toBeLessThanOrEqual(1);
    }
    expect(used).toBeGreaterThan(5);
  }, 60_000);
});

describe('QA09 changing the level and the clock', () => {
  it('QA09 A1 and A2 in turns with a clock that runs backwards keeps every earlier answer', async () => {
    const store = memoryStore();
    let ids = 0;
    let time = 1_000_000;
    const journey = createJourneySession({
      session: createProfileSession({
        store,
        contextFor: (chapterId, version) => runContextOf(CONTENT, chapterId, version),
        gear: CONTENT.catalog,
        newProfileId: () => 'profile',
      }),
      now: () => (time -= 86_400_000),
      newId: () => `id-${String((ids += 1))}`,
      newSeed: () => 2,
    });
    await journey.load();
    let kept: ProfileState['attempts'] = [];
    for (let round = 0; round < 2; round += 1) {
      await journey.start(CHAPTER_ID, 'companion.nam');
      let prompt = round;
      while (runOf(journey).phase.kind !== 'finished') {
        if (!hasOffer(runOf(journey))) {
          await step(journey, PLAYER);
          continue;
        }
        const level = prompt % 2 === 0 ? 'A1' : 'A2';
        prompt += 1;
        const run = await open(journey, level);
        await journey.act(answerFor(run, true), run.revision);
        const { attempts } = profileOf(journey);
        expect(attempts.slice(0, -1)).toEqual(kept);
        expect(attempts.at(-1)).toMatchObject({ level, correct: true });
        expect(attempts.at(-1)?.objectiveId).toContain(`.${level.toLowerCase()}.`);
        kept = attempts;
      }
    }
    // Four prompts in each of two runs. Both runs are paid once each.
    expect(kept).toHaveLength(8);
    expect(new Set(profileOf(journey).ledger.map(({ operationId }) => operationId)).size).toBe(2);
    const reopened = journeyOn(store, 1, 'later');
    await reopened.load();
    expect(profileOf(reopened)).toEqual(profileOf(journey));
  });
});

describe('T10 the bank as it is met in play', () => {
  it('T10 reaches all 24 questions, never twice in a run, with the right answer in every place', async () => {
    const met = new Set<string>();
    const places = [0, 0, 0];
    for (const seed of seedsUpTo(30)) {
      for (const level of ['A1', 'A2'] as const) {
        const { run } = await playChapter(seed, 'right', [level]);
        const ids = eventsOf(run).flatMap((event) => (event.type === 'question_opened' ? [event.questionId] : []));
        expect(new Set(ids).size).toBe(ids.length);
        for (const id of ids) {
          met.add(id);
        }
      }
      const journey = await startedJourney(seed);
      await play(journey, PLAYER, hasOffer);
      const asked = askedQuestionOf(CONTENT, await open(journey, 'A1'));
      const place = asked?.choiceIds.findIndex((id) => asked.question.correct.includes(id)) ?? -1;
      expect([...(asked?.choiceIds ?? [])].sort()).toEqual(Object.keys(asked?.question.choices ?? {}).sort());
      places[place] = (places[place] ?? 0) + 1;
    }
    expect([...met].sort()).toEqual(CONTENT.questions.map(({ id }) => id).sort());
    expect(met.size).toBe(24);
    expect(CONTENT.questions.filter(({ type }) => type === 'listening')).toHaveLength(4);
    expect(Math.min(...places)).toBeGreaterThan(0);
  }, 60_000);

  /** Seeds used by t10-independent.spec.ts to look at every picture question. */
  it.each([
    ['A1', 'question.a1.place_prepositions'],
    ['A2', 'question.a2.identify_by_position'],
  ] as const)('T10 seeds 1 to 8 show all three picture questions of %s', async (level, prefix) => {
    const met = new Set<string>();
    for (const seed of seedsUpTo(8)) {
      const journey = await startedJourney(seed);
      await play(journey, PLAYER, hasOffer);
      met.add(askedQuestionOf(CONTENT, await open(journey, level))?.question.id ?? '');
    }
    expect([...met].sort()).toEqual(['001', '002', '003'].map((id) => `${prefix}.${id}`));
  });
});
