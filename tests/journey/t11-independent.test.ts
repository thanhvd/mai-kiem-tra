import type { ProfileState, RunAction } from '@mkt/core';
import { describe, expect, it } from 'vitest';
import { CHAPTER_ID } from '../../apps/game/src/journey/chapter.ts';
import type { JourneySession } from '../../apps/game/src/journey/journey-session.ts';
import { movesOf } from '../../apps/game/src/journey/moves.ts';
import { notebookOf } from '../../apps/game/src/journey/notebook.ts';
import { outcomeOf } from '../../apps/game/src/journey/outcome.ts';
import { askedQuestionOf } from '../../apps/game/src/journey/question.ts';
import { CONTENT, eventsOf, journeyOn, memoryStore, play, runOf, startedJourney } from './support.ts';
import type { MemoryStore } from './support.ts';

/** Independent QA of T11. The seeds are pinned: 2 with Nam wins, 5 with Lan needs milk on turn 11. */

const PLAYER = { day8: 'study' } as const;
const COMPANIONS = ['companion.lan', 'companion.nam'] as const;

function profileOf(journey: JourneySession): ProfileState {
  const { profile } = journey.getState();
  if (!profile) {
    throw new Error('No profile');
  }
  return profile;
}

async function openedOn(store: MemoryStore, tab: string, seed = 2) {
  const journey = journeyOn(store, seed, tab);
  await journey.load();
  return journey;
}

const count = (journey: JourneySession, type: string) =>
  eventsOf(runOf(journey)).filter((event) => event.type === type).length;

describe('T11 over many seeds', () => {
  for (const companionId of COMPANIONS) {
    it(`T11-A milk at most once, never on the last turn, every loss explained, with ${companionId}`, async () => {
      const results = new Set<string>();
      for (let seed = 1; seed <= 20; seed += 1) {
        const journey = await startedJourney(seed, companionId);
        const states = await play(journey, PLAYER);
        const run = runOf(journey);
        const label = `seed ${String(seed)}`;
        expect(count(journey, 'student_revived'), label).toBeLessThanOrEqual(1);
        expect(count(journey, 'revive_offered'), label).toBeLessThanOrEqual(1);
        for (const { phase } of states) {
          if (phase.kind === 'revive' && phase.battle.turnLimit !== null) {
            expect(phase.battle.turn, label).toBeLessThan(phase.battle.turnLimit);
          }
        }
        const { ledger, coins } = profileOf(journey);
        expect(ledger, label).toHaveLength(1);
        expect(coins, label).toBe(run.reward?.coins);
        const outcome = outcomeOf(CONTENT, profileOf(journey), run);
        const end = eventsOf(run).findLast((event) => event.type === 'battle_ended');
        results.add(end?.outcome ?? 'none');
        const reason = { won: /^Bạn hạ /, out_of_turns: /^Hết giờ! /, exhausted: /^Bạn hết tinh thần / };
        expect(outcome?.reasons[0], label).toMatch(reason[end?.outcome ?? 'won']);
      }
      expect(results.size).toBeGreaterThan(1);
    });
  }
});

describe('T11 a save that fails on the way out', () => {
  // `after` is the nasty one: the write arrived, but the game is told that it did not.
  for (const when of ['before', 'after'] as const) {
    for (const [type, coins] of [
      ['accept_defeat', 24],
      ['abandon_run', 0],
      ['revive', 0],
    ] as const) {
      it(`${type}, failure ${when} writing: one result after "Lưu lại"`, async () => {
        const store = memoryStore();
        const journey = await openedOn(store, 'tab-1', 5);
        await journey.start(CHAPTER_ID, 'companion.lan');
        await play(journey, PLAYER, ({ phase }) => phase.kind === 'revive');
        const before = profileOf(journey);
        const { revision } = runOf(journey);
        const action: RunAction = { type };
        store.failure = { when, code: 'storage_failed' };
        await journey.act(action, revision);
        expect(journey.getState().problem).toMatchObject({ kind: 'save' });
        expect(profileOf(journey)).toEqual(before);
        // Another choice cannot take its place.
        await journey.act({ type: type === 'revive' ? 'accept_defeat' : 'revive' }, revision);
        await journey.retry();
        store.failure = null;
        await Promise.all([journey.retry(), journey.retry()]);
        expect(journey.getState().problem).toBeNull();
        const after = profileOf(journey);
        expect(after.revision).toBe(before.revision + 1);
        expect(after.coins).toBe(coins);
        expect(after.ledger).toHaveLength(coins > 0 ? 1 : 0);
        expect(runOf(journey).journal.at(-1)?.action).toEqual(action);
        expect(profileOf(await openedOn(store, 'tab-2'))).toEqual(after);
      });
    }
  }
});

describe('T11 giving up beside other things', () => {
  it('does not use up the first clear', async () => {
    const store = memoryStore();
    const journey = await openedOn(store, 'tab-1');
    await journey.start(CHAPTER_ID, 'companion.nam');
    await play(journey, PLAYER, ({ day }) => day === 9);
    await journey.act({ type: 'abandon_run' }, runOf(journey).revision);
    await journey.start(CHAPTER_ID, 'companion.nam');
    await play(journey, PLAYER);
    expect(profileOf(journey)).toMatchObject({ coins: 150, ledger: [{ itemId: 'item.rare_pencil_case' }] });
  });

  it('in one tab stops the other tab, which cannot play or give up the run again', async () => {
    const store = memoryStore();
    const first = await openedOn(store, 'tab-1');
    await first.start(CHAPTER_ID, 'companion.nam');
    await play(first, PLAYER, ({ phase }) => phase.kind === 'battle');
    const second = await openedOn(store, 'tab-2');
    const { revision } = runOf(second);
    await first.act({ type: 'abandon_run' }, revision);
    const left = profileOf(first);
    await second.act({ type: 'play_battle_turn' }, revision);
    expect(second.getState().problem).toEqual({ kind: 'moved' });
    await second.act({ type: 'abandon_run' }, runOf(second).revision);
    expect(profileOf(second)).toEqual(left);
    expect(profileOf(await openedOn(store, 'tab-3'))).toEqual(left);
  });
});

describe('T11 notebook', () => {
  it('leaves out exactly the question that is asked again, until it is answered or passed by', async () => {
    const store = memoryStore();
    const journey = await openedOn(store, 'tab-1');
    const ask = async () => {
      await play(journey, PLAYER, (run) => movesOf(CONTENT, run).offer !== null);
      await journey.act({ type: 'open_question', level: 'A1' }, runOf(journey).revision);
      const asked = askedQuestionOf(CONTENT, runOf(journey));
      if (!asked) {
        throw new Error('No question');
      }
      return asked.question;
    };
    const listed = () => {
      const openId = askedQuestionOf(CONTENT, runOf(journey))?.question.id ?? null;
      return notebookOf(CONTENT, profileOf(journey).attempts, openId).map(({ answer }) => answer.question.id);
    };
    await journey.start(CHAPTER_ID, 'companion.nam');
    const ids: string[] = [];
    for (let round = 0; round < 2; round += 1) {
      const question = await ask();
      ids.push(question.id);
      await journey.act({ type: 'answer_question', choiceId: question.correct[0] ?? '' }, runOf(journey).revision);
    }
    const [first = '', other = ''] = ids;
    expect(listed()).toEqual([other, first]);

    await journey.act({ type: 'abandon_run' }, runOf(journey).revision);
    await journey.start(CHAPTER_ID, 'companion.nam');
    expect((await ask()).id).toBe(first);
    expect(listed()).toEqual([other]);
    await journey.act({ type: 'skip_question' }, runOf(journey).revision);
    expect(listed()).toEqual([other, first]);
  });
});
