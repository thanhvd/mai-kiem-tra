import { describe, expect, it } from 'vitest';
import { CHAPTER_ID } from '../../apps/game/src/journey/chapter.ts';
import type { JourneySession } from '../../apps/game/src/journey/journey-session.ts';
import { askedQuestionOf } from '../../apps/game/src/journey/question.ts';
import { movesOf } from '../../apps/game/src/journey/moves.ts';
import { createTrialRecorder, readTrialLog } from '../../apps/game/src/trial/trial-log.ts';
import type { TrialEvent, TrialLog, TrialStorage } from '../../apps/game/src/trial/trial-log.ts';
import { trialLogSchema } from '../../tools/playtest/schema.ts';
import { CONTENT, eventsOf, journeyOn, memoryStore, play, runOf } from './support.ts';

/** The same seeds as in the T11 tests. */
const WINNING_SEED = 2;
const LATE_MILK_SEED = 5;
const PLAYER = { day8: 'study' } as const;

interface Cell extends TrialStorage {
  value: string | null;
  isFull: boolean;
}

function cell(value: string | null = null): Cell {
  const storage: Cell = {
    value,
    isFull: false,
    read: () => storage.value,
    write: (next) => {
      if (storage.isFull) {
        throw new Error('QuotaExceededError');
      }
      storage.value = next;
    },
  };
  return storage;
}

function watch(journey: JourneySession, storage: TrialStorage, clock = { time: 0 }, build = 'build-1') {
  const recorder = createTrialRecorder({ storage, build, now: () => clock.time });
  journey.subscribe(() => {
    recorder.record(journey.getState());
  });
  return recorder;
}

function logOf(storage: TrialStorage): TrialLog {
  const log = readTrialLog(storage);
  if (!log) {
    throw new Error('Nothing was recorded');
  }
  return log;
}

const ofType = <T extends TrialEvent['type']>({ events }: TrialLog, type: T) =>
  events.filter((event): event is Extract<TrialEvent, { type: T }> => event.type === type);

async function recorded(seed: number, companionId: string) {
  const storage = cell();
  const store = memoryStore();
  const journey = journeyOn(store, seed);
  watch(journey, storage);
  await journey.load();
  await journey.start(CHAPTER_ID, companionId);
  return { journey, storage, store };
}

describe('T12 record of a trial', () => {
  it('QA01 keeps a whole run without English, in line with the journal', async () => {
    const { journey, storage } = await recorded(WINNING_SEED, 'companion.nam');
    await play(journey, PLAYER);
    const log = logOf(storage);
    const events = eventsOf(runOf(journey));
    const count = (type: string) => events.filter((event) => event.type === type).length;

    expect(ofType(log, 'run_start')).toMatchObject([{ companionId: 'companion.nam', run: 1, day: 1 }]);
    expect(ofType(log, 'day_start').map(({ day }) => day)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(ofType(log, 'day_choice')).toHaveLength(count('option_chosen'));
    expect(ofType(log, 'day_choice').find(({ day }) => day === 8)?.optionId).toBe('c3.d08.activity.study_lan');
    expect(ofType(log, 'skill_pick')).toHaveLength(count('skill_gained'));
    expect(ofType(log, 'battle_end')).toHaveLength(count('battle_ended'));
    expect(ofType(log, 'battle_end').at(-1)).toMatchObject({ enemyId: 'enemy.two_sided_exam', outcome: 'won', day: 10 });
    // Days 2, 6 and 7 and the boss, each once however many turns it stays on the screen.
    expect(ofType(log, 'prompt_shown').map(({ day }) => day)).toEqual([2, 6, 7, 10]);
    expect(ofType(log, 'prompt_open')).toEqual([]);
    expect(ofType(log, 'answer_submit')).toEqual([]);
    expect(ofType(log, 'run_end')).toMatchObject([{ result: 'won', reason: null, day: 10 }]);
    expect(trialLogSchema.safeParse(log).success).toBe(true);
  });

  it('QA04 keeps the milk, the reason of the loss and the next run', async () => {
    const { journey, storage } = await recorded(LATE_MILK_SEED, 'companion.lan');
    await play(journey, PLAYER);
    expect(ofType(logOf(storage), 'revive')).toHaveLength(1);
    expect(ofType(logOf(storage), 'battle_end').at(-1)).toMatchObject({ outcome: 'out_of_turns', turns: 12 });
    expect(ofType(logOf(storage), 'run_end')).toMatchObject([{ result: 'lost', reason: 'out_of_turns' }]);
    await journey.start(CHAPTER_ID, 'companion.nam');
    await journey.act({ type: 'abandon_run' }, runOf(journey).revision);
    expect(ofType(logOf(storage), 'run_start').map(({ run }) => run)).toEqual([1, 2]);
    expect(ofType(logOf(storage), 'run_end').at(-1)).toMatchObject({ run: 2, result: 'abandoned', reason: null });
  });

  it('tells an opened question, its answer and a skip apart', async () => {
    const { journey, storage } = await recorded(WINNING_SEED, 'companion.nam');
    const isOffered = () => movesOf(CONTENT, runOf(journey)).offer !== null;
    await play(journey, PLAYER, isOffered);
    await journey.act({ type: 'open_question', level: 'A2' }, runOf(journey).revision);
    const asked = askedQuestionOf(CONTENT, runOf(journey));
    const wrong = asked?.choiceIds.find((id) => !asked.question.correct.includes(id)) ?? '';
    await journey.act({ type: 'answer_question', choiceId: wrong }, runOf(journey).revision);
    await play(journey, PLAYER, isOffered);
    await journey.act({ type: 'open_question', level: 'A1' }, runOf(journey).revision);
    await journey.act({ type: 'skip_question' }, runOf(journey).revision);
    const log = logOf(storage);
    expect(ofType(log, 'prompt_open').map(({ level }) => level)).toEqual(['A2', 'A1']);
    expect(ofType(log, 'answer_submit')).toMatchObject([
      { questionId: asked?.question.id, level: 'A2', correct: false, helps: [] },
    ]);
    expect(ofType(log, 'prompt_skip')).toMatchObject([{ opened: true, auto: false }]);
    expect(ofType(log, 'prompt_shown')).toHaveLength(2);
    expect(trialLogSchema.safeParse(log).success).toBe(true);
  });

  it('counts nothing twice after reopening, and catches up on steps it did not see', async () => {
    const { journey, storage, store } = await recorded(WINNING_SEED, 'companion.nam');
    await play(journey, PLAYER, ({ day }) => day === 3);
    const early = storage.value;
    await play(journey, PLAYER, ({ day }) => day === 6);
    const seen = logOf(storage);

    const again = journeyOn(store, WINNING_SEED, 'tab-2');
    watch(again, storage);
    await again.load();
    expect(logOf(storage)).toEqual(seen);

    // As if the browser had died right after the game was saved on day 6, but not the record.
    const late = cell(early);
    const third = journeyOn(store, WINNING_SEED, 'tab-3');
    watch(third, late);
    await third.load();
    const plain = ({ events }: TrialLog) => events.map((event) => ({ ...event, at: 0 }));
    expect(plain(logOf(late))).toEqual(plain(seen));
  });

  it('leaves pauses and closed time out, and marks what the game skipped by itself', async () => {
    const clock = { time: 0 };
    const storage = cell();
    const store = memoryStore();
    const journey = journeyOn(store, WINNING_SEED);
    const recorder = watch(journey, storage, clock);
    await journey.load();
    clock.time = 1000;
    await journey.start(CHAPTER_ID, 'companion.nam');
    recorder.setPlayState({ active: false, auto: false });
    clock.time = 61_000;
    recorder.setPlayState({ active: true, auto: true });
    clock.time = 63_000;
    await play(journey, PLAYER, ({ day }) => day === 3);
    const log = logOf(storage);
    expect(ofType(log, 'run_start')[0]?.at).toBe(1000);
    expect(log.events.at(-1)?.at).toBe(3000);
    expect(ofType(log, 'prompt_skip')).toMatchObject([{ auto: true, opened: false }]);

    // The clock of a page starts again with every page.
    const nextClock = { time: 0 };
    const again = journeyOn(store, WINNING_SEED, 'tab-2');
    watch(again, storage, nextClock);
    await again.load();
    nextClock.time = 500;
    await play(again, PLAYER, ({ day }) => day === 4);
    expect(logOf(storage).events.at(-1)?.at).toBe(3500);
  });

  it('never stops the game, and catches up when there is room again', async () => {
    const { journey, storage } = await recorded(WINNING_SEED, 'companion.nam');
    storage.isFull = true;
    await play(journey, PLAYER, ({ day }) => day === 5);
    expect(ofType(logOf(storage), 'day_start')).toHaveLength(1);
    storage.isFull = false;
    await play(journey, PLAYER);
    expect(ofType(logOf(storage), 'day_start')).toHaveLength(10);
    expect(logOf(storage).incomplete).toBe(false);
  });

  it('says so when an earlier record is unreadable or of another build', async () => {
    const { storage: old } = await recorded(WINNING_SEED, 'companion.nam');
    for (const [storage, build, wanted] of [
      [cell('{ broken'), 'build-1', { build: 'build-1', incomplete: true }],
      [old, 'build-2', { build: 'build-1+build-2' }],
      // Opened once more on the same build.
      [old, 'build-2', { build: 'build-1+build-2' }],
    ] as const) {
      // Its own IDs, as real runs never share one.
      const journey = journeyOn(memoryStore(), WINNING_SEED, 'tab-2');
      watch(journey, storage, { time: 0 }, build);
      await journey.load();
      await journey.start(CHAPTER_ID, 'companion.nam');
      expect(logOf(storage)).toMatchObject(wanted);
    }
  });

  it('records why a save could not be opened, once', async () => {
    const storage = cell();
    const journey = journeyOn({
      get: () => Promise.resolve({ ok: false, error: { code: 'storage_failed' } }),
      replace: () => Promise.resolve({ ok: false, error: { code: 'storage_failed' } }),
    });
    watch(journey, storage);
    await journey.load();
    expect(ofType(logOf(storage), 'resume_error')).toEqual([{ type: 'resume_error', code: 'storage_failed', at: 0 }]);
  });

  it('holds no ID of the profile, the run or a command, and no clock time', async () => {
    const { journey, storage } = await recorded(WINNING_SEED, 'companion.nam');
    await play(journey, PLAYER);
    const text = JSON.stringify(logOf(storage));
    const { profile } = journey.getState();
    expect(profile?.profileId).toMatch(/^tab-1-/);
    expect(text).not.toContain('tab-1');
    expect(text).not.toMatch(/seed|commandId|runId|profileId|startedAt/);
  });
});
