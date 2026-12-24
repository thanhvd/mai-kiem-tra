import { applyProfileCommand } from '@mkt/core';
import type { EnglishLevel, ProfileState, RunAction, RunState } from '@mkt/core';
import { encodeSnapshot } from '@mkt/platform';
import { describe, expect, it } from 'vitest';
import { autoStep } from '../../apps/game/src/journey/auto-walk.ts';
import { CHAPTER_ID, nodeOf, runContextOf } from '../../apps/game/src/journey/chapter.ts';
import { diaryOf } from '../../apps/game/src/journey/diary.ts';
import type { JourneySession } from '../../apps/game/src/journey/journey-session.ts';
import { movesOf } from '../../apps/game/src/journey/moves.ts';
import type { Move } from '../../apps/game/src/journey/moves.ts';
import { askedQuestionOf, lastAnswerOf } from '../../apps/game/src/journey/question.ts';
import { CONTENT, eventsOf, journeyOn, memoryStore, play, runOf, startedJourney, step } from './support.ts';
import type { MemoryStore } from './support.ts';

/** Wins with Nam. Same as in the T08 tests. */
const WINNING_SEED = 2;
const PLAYER = { day8: 'rest' } as const;
const LEVELS = ['A1', 'A2'] as const;
const OPPORTUNITIES = CONTENT.chapters.flatMap(({ days }) =>
  days.flatMap(({ nodes }) =>
    nodes.flatMap((node) => ('opportunity' in node && node.opportunity ? [node.opportunity.id] : [])),
  ),
);

type Answering = 'pass' | 'open_and_skip' | 'right' | 'wrong';

const hasOffer = (run: RunState) => movesOf(CONTENT, run).offer !== null;
const profileOf = (journey: JourneySession) => {
  const { profile } = journey.getState();
  if (!profile) {
    throw new Error('No profile');
  }
  return profile;
};

async function take(journey: JourneySession, move: Pick<Move, 'action'> | null | undefined): Promise<RunState> {
  const run = runOf(journey);
  if (!move) {
    throw new Error(`No such move in ${run.phase.kind}`);
  }
  await journey.act(move.action, run.revision);
  expect(journey.getState().problem).toBeNull();
  expect(runOf(journey).revision).toBe(run.revision + 1);
  return runOf(journey);
}

const open = (journey: JourneySession, level: EnglishLevel) =>
  take(journey, movesOf(CONTENT, runOf(journey)).offer?.moves.find(({ id }) => id === `open.${level}`));

function choiceOf(run: RunState, right: boolean): Move | undefined {
  const asked = askedQuestionOf(CONTENT, run);
  return movesOf(CONTENT, run).choices.find(({ id }) => asked?.question.correct.includes(id) === right);
}

/** The whole chapter, treating every prompt the same way. */
async function playAll(seed: number, level: EnglishLevel, answering: Answering) {
  const journey = await startedJourney(seed);
  const states = [runOf(journey)];
  while (runOf(journey).phase.kind !== 'finished') {
    if (hasOffer(runOf(journey)) && answering !== 'pass') {
      const asked = await open(journey, level);
      states.push(asked);
      const { next } = movesOf(CONTENT, asked);
      await take(journey, answering === 'open_and_skip' ? next : choiceOf(asked, answering === 'right'));
    } else {
      await step(journey, PLAYER);
    }
    states.push(runOf(journey));
  }
  return { run: runOf(journey), profile: profileOf(journey), states };
}

describe('T10-A skipping everything', () => {
  it.each(LEVELS.flatMap((level) => (['pass', 'open_and_skip'] as const).map((how) => [level, how] as const)))(
    'T10-A goes through all ten days at level %s with "%s", and nothing counts as wrong',
    async (level, how) => {
      const { run, profile, states } = await playAll(WINNING_SEED, level, how);
      expect(run.phase).toEqual({ kind: 'finished', result: 'won' });
      expect(run.day).toBe(10);
      expect(new Set(states.map(({ day }) => day)).size).toBe(10);
      expect(eventsOf(run).filter(({ type }) => type === 'question_answered')).toEqual([]);
      expect(profile.attempts).toEqual([]);
      expect(diaryOf(CONTENT, run).filter(({ text }) => text.includes('chưa đúng'))).toEqual([]);
      const opened = eventsOf(run).flatMap((event) => (event.type === 'question_opened' ? [event.opportunityId] : []));
      expect(opened).toEqual(how === 'pass' ? [] : OPPORTUNITIES);
    },
  );

  it('T10-A tells the same story whether the questions were opened or not', async () => {
    const story = ({ run }: Awaited<ReturnType<typeof playAll>>) =>
      eventsOf(run).filter(({ type }) => type !== 'question_opened' && type !== 'question_skipped');
    const passed = story(await playAll(WINNING_SEED, 'A1', 'pass'));
    expect(story(await playAll(WINNING_SEED, 'A1', 'open_and_skip'))).toEqual(passed);
    expect(story(await playAll(WINNING_SEED, 'A2', 'open_and_skip'))).toEqual(passed);
  });

  it('T10-A meets all four prompts with a question for both levels', () => {
    expect(OPPORTUNITIES).toHaveLength(4);
  });
});

describe('T10-B closing the game on a question', () => {
  /** A saved game with the question of the given prompt open. */
  async function closedOnQuestion(prompt: number, level: EnglishLevel): Promise<{ store: MemoryStore; run: RunState }> {
    const store = memoryStore();
    const journey = journeyOn(store, WINNING_SEED);
    await journey.load();
    await journey.start(CHAPTER_ID, 'companion.nam');
    for (let passed = 0; passed <= prompt; passed += 1) {
      await play(journey, PLAYER, hasOffer);
      if (passed < prompt) {
        // In the boss battle, going on does not use the prompt up. That one is the last anyway.
        await step(journey, PLAYER);
      }
    }
    return { store, run: await open(journey, level) };
  }
  const reopened = async (store: MemoryStore, tab: string) => {
    const journey = journeyOn(store, WINNING_SEED, tab);
    await journey.load();
    return journey;
  };

  it.each(LEVELS.flatMap((level) => [0, 1, 2, 3].map((prompt) => [level, prompt] as const)))(
    'T10-B level %s, prompt %i: same order, one result, one reward at most',
    async (level, prompt) => {
      const { store, run } = await closedOnQuestion(prompt, level);
      const shown = movesOf(CONTENT, run);
      expect(shown.choices).toHaveLength(3);

      const again = await reopened(store, 'tab-2');
      expect(runOf(again)).toEqual(run);
      expect(movesOf(CONTENT, runOf(again))).toEqual(shown);

      // Both taps leave before the first one is saved, then a third one comes late.
      const right = choiceOf(run, true);
      const wrong = choiceOf(run, false);
      if (!right || !wrong) {
        throw new Error('No answers');
      }
      await Promise.all([again.act(right.action, run.revision), again.act(right.action, run.revision)]);
      const answered = runOf(again);
      expect(answered.revision).toBe(run.revision + 1);
      await again.act(wrong.action, run.revision);
      expect(runOf(again)).toBe(answered);

      const last = await reopened(store, 'tab-3');
      await last.act(right.action, run.revision);
      expect(runOf(last)).toEqual(answered);
      const opportunityId = OPPORTUNITIES[prompt];
      expect(profileOf(last).attempts).toMatchObject([{ opportunityId, level, correct: true, helps: [] }]);
      expect(lastAnswerOf(CONTENT, runOf(last))).toMatchObject({ correct: true, choiceId: right.id });
      expect(hasOffer(runOf(last))).toBe(false);

      const rewards = answered.journal
        .at(-1)
        ?.events.filter(({ type }) => type === 'effect_applied' || type === 'armor_break_gained');
      const node = nodeOf(CONTENT, run);
      expect(rewards).toHaveLength(node?.kind === 'english' ? node.onCorrect.length : 1);
    },
  );

  it('T10-B a wrong answer gives nothing, cannot be repaired, and the story goes on', async () => {
    const { store, run } = await closedOnQuestion(0, 'A1');
    const journey = await reopened(store, 'tab-2');
    const answered = await take(journey, choiceOf(run, false));
    await journey.act({ type: 'answer_question', choiceId: choiceOf(run, true)?.id ?? '' }, answered.revision);
    expect(runOf(journey)).toBe(answered);
    expect(answered.journal.at(-1)?.events.some(({ type }) => type === 'effect_applied')).toBe(false);
    expect(profileOf(journey).attempts).toMatchObject([{ correct: false }]);
    const allWrong = await playAll(WINNING_SEED, 'A1', 'wrong');
    expect(allWrong.run.day).toBe(10);
    expect(allWrong.profile.attempts.map(({ correct }) => correct)).toEqual([false, false, false, false]);
  });
});

it('T10 a run saved before there were questions goes on, and keeps its original as a backup', async () => {
  const store = memoryStore();
  const before = journeyOn(store, WINNING_SEED);
  await before.load();
  await before.start(CHAPTER_ID, 'companion.nam');
  await play(before, PLAYER, hasOffer);
  // Version 1 is version 2 without the answers, written here by hand since that game is gone.
  const { attempts, ...version1 } = profileOf(before);
  expect(attempts).toEqual([]);
  const old = encodeSnapshot(1, 1, version1);
  store.values.clear();
  store.values.set('save.slot_a', old);

  const journey = journeyOn(store, WINNING_SEED, 'tab-2');
  await journey.load();
  expect(journey.getState().problem).toBeNull();
  expect(profileOf(journey)).toEqual(profileOf(before));
  expect(store.values.get('save.backup')).toBe(old);
  const asked = await open(journey, 'A2');
  await take(journey, choiceOf(asked, true));
  await play(journey, PLAYER);
  expect(profileOf(journey).attempts).toMatchObject([{ level: 'A2', correct: true }]);
  const reopened = journeyOn(store, WINNING_SEED, 'tab-3');
  await reopened.load();
  expect(profileOf(reopened)).toEqual(profileOf(journey));
});

describe('T10 help with a question', () => {
  /** The second prompt asks a listening question at level A1. Also used in t10-english.spec.ts. */
  const LISTENING_SEED = 4;
  async function listening() {
    const journey = await startedJourney(LISTENING_SEED);
    await play(journey, PLAYER, hasOffer);
    await step(journey, PLAYER);
    await play(journey, PLAYER, hasOffer);
    const run = await open(journey, 'A1');
    expect(askedQuestionOf(CONTENT, run)?.question.type).toBe('listening');
    return journey;
  }

  it('opens a transcript once, keeps the question as it is and remembers it with the answer', async () => {
    const journey = await listening();
    const before = runOf(journey);
    const { helps, choices } = movesOf(CONTENT, before);
    const transcript = helps.find(({ id }) => id === 'transcript');
    const after = await take(journey, transcript);
    expect(movesOf(CONTENT, after).choices).toEqual(choices);
    expect(movesOf(CONTENT, after).helps.map(({ id }) => id)).not.toContain('transcript');
    expect(after.rng).toEqual(before.rng);
    await take(journey, choiceOf(after, true));
    expect(profileOf(journey).attempts).toMatchObject([{ helps: ['transcript'], correct: true }]);
  });

  it('offers a hint only to who holds the card, and no transcript for what is already text', async () => {
    const journey = await startedJourney(WINNING_SEED);
    await play(journey, PLAYER, hasOffer);
    const run = await open(journey, 'A1');
    expect(movesOf(CONTENT, run).helps).toEqual([]);
    const holder = { ...run, supportSkillIds: ['skill.support.extra_hint'] };
    expect(movesOf(CONTENT, holder).helps.map(({ id }) => id)).toEqual(['hint']);
  });

  it('gives a hint once to who holds the card, refuses it to others, and remembers it', async () => {
    const real = runContextOf(CONTENT, CHAPTER_ID, null);
    // Fixture: as if every question had been corrected twice.
    const context = real && { ...real, questions: real.questions.map((question) => ({ ...question, rev: 3 })) };
    const journey = await startedJourney(WINNING_SEED);
    await play(journey, PLAYER, hasOffer);
    await open(journey, 'A1');
    let profile = profileOf(journey);
    const { run } = profile;
    if (!context || !run) {
      throw new Error('No run');
    }
    const send = (state: ProfileState, action: RunAction) => {
      const { runId, revision } = state.run ?? run;
      const command = { runId, commandId: `hint-${String(revision)}`, expectedRevision: revision, at: 1, action };
      return applyProfileCommand(context, state, { type: 'play', command }, CONTENT.catalog);
    };
    const hint = { type: 'open_help', help: 'hint' } as const;
    expect(send(profile, hint)).toMatchObject({ ok: false, error: { code: 'action_not_allowed' } });

    // Fixture: only the card is given, everything else is played.
    profile = { ...profile, run: { ...run, supportSkillIds: ['skill.support.extra_hint'] } };
    const shown = send(profile, hint);
    if (!shown.ok) {
      throw new Error(shown.error.code);
    }
    expect(send(shown.value.profile, hint)).toMatchObject({ ok: false, error: { code: 'action_not_allowed' } });
    const answered = send(shown.value.profile, { type: 'answer_question', choiceId: choiceOf(run, true)?.id ?? '' });
    expect(answered).toMatchObject({
      ok: true,
      value: { profile: { attempts: [{ helps: ['hint'], questionRev: 3, correct: true }] } },
    });
  });

  it('never opens a question or answers one by itself', async () => {
    const journey = await startedJourney(WINNING_SEED);
    for (let steps = 0; runOf(journey).phase.kind !== 'finished' && steps < 200; steps += 1) {
      const automatic = autoStep(CONTENT, runOf(journey));
      expect(['open_question', 'answer_question', 'open_help']).not.toContain(automatic?.action.type);
      await step(journey, { ...PLAYER, auto: true });
    }
    expect(profileOf(journey).attempts).toEqual([]);
  });
});
