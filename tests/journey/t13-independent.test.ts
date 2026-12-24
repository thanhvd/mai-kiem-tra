/*
 * Independent check of T13, derived from the acceptance criteria and sections 02 and 11 (QA09) of the
 * plan. Real content, core, journey session and save, on a Map. Everything random has a fixed seed.
 */
import { cleanName, createRng, DEFAULT_STUDENT, nextRandom } from '@mkt/core';
import type { ProfileState, RunAction, RunState, StudentProfile } from '@mkt/core';
import { createProfileSession, decodeSnapshot, encodeSnapshot, PROFILE_FORMAT } from '@mkt/platform';
import type { KeyValueStore } from '@mkt/platform';
import { describe, expect, it } from 'vitest';
import { CHAPTER_ID, runContextOf } from '../../apps/game/src/journey/chapter.ts';
import { createJourneySession } from '../../apps/game/src/journey/journey-session.ts';
import type { JourneySession } from '../../apps/game/src/journey/journey-session.ts';
import { movesOf } from '../../apps/game/src/journey/moves.ts';
import { createTrialRecorder, readTrialLog } from '../../apps/game/src/trial/trial-log.ts';
import type { TrialStorage } from '../../apps/game/src/trial/trial-log.ts';
import { CONTENT, journeyOn, memoryStore, play, runOf } from './support.ts';

const PLAYER = { day8: 'study' } as const;
const THAO: StudentProfile = {
  name: 'Phương Thảo',
  look: { bodyId: 'body.girl', hairId: 'hair.bob', shirtId: 'shirt.sport' },
  level: 'A2',
};
const STUDENTS: readonly StudentProfile[] = [
  THAO,
  { ...THAO, level: 'A1' },
  { ...DEFAULT_STUDENT, name: 'Đức Anh', level: 'A2' },
];

function profileOf(journey: JourneySession): ProfileState {
  const { profile } = journey.getState();
  if (!profile) {
    throw new Error('Not open');
  }
  return profile;
}

async function opened(store: KeyValueStore, tab: string, seed = 2): Promise<JourneySession> {
  const journey = journeyOn(store, seed, tab);
  await journey.load();
  return journey;
}

const save = (journey: JourneySession, student: StudentProfile) =>
  journey.editStudent(student, profileOf(journey).revision);

/** Whole numbers from 0 up to, not including, the limit. */
function dice(seed: number): (limit: number) => number {
  let rng = createRng(seed);
  return (limit) => {
    const draw = nextRandom(rng);
    rng = draw.rng;
    return Math.floor(draw.value * limit);
  };
}

/** Anything a player could tap, prompts of both levels and helps included. */
function anyAction(run: RunState, roll: (limit: number) => number): RunAction {
  const { choices, next, offer, helps } = movesOf(CONTENT, run);
  const ways = [...choices, ...helps, ...(offer?.moves ?? []), ...(next ? [next] : [])];
  const way = ways[roll(ways.length)];
  if (!way) {
    throw new Error(`No way on from ${run.phase.kind}`);
  }
  return way.action;
}

/** Without the IDs and times that differ between any two games. */
function essence({ run, attempts, ledger, coins }: ProfileState) {
  const text = JSON.stringify({ run, attempts, ledger, coins }, (key, value: unknown) =>
    ['commandId', 'startedAt', 'updatedAt', 'answeredAt', 'createdAt'].includes(key) ? undefined : value,
  );
  return JSON.parse(text.replaceAll(run?.runId ?? '-', 'RUN')) as unknown;
}

describe('T13 editing between the steps of a run', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])('changes nothing but the student, seed %i', async (seed) => {
    const plain = await opened(memoryStore(), 'plain', seed);
    const store = memoryStore();
    let edited = await opened(store, 'edited-0', seed);
    for (const journey of [plain, edited]) {
      await journey.start(CHAPTER_ID, 'companion.nam');
    }
    const [plainRoll, editedRoll, chance] = [dice(seed), dice(seed), dice(seed + 100)];
    let student = DEFAULT_STUDENT;
    let edits = 0;
    for (let steps = 0; runOf(plain).phase.kind !== 'finished'; steps += 1) {
      expect(steps).toBeLessThan(400);
      if (chance(2) === 0) {
        const wanted = STUDENTS[chance(STUDENTS.length)] ?? THAO;
        const way = chance(4);
        store.failure = way < 2 ? { when: way === 0 ? 'before' : 'after', code: 'storage_failed' } : null;
        await save(edited, wanted);
        store.failure = null;
        if (way < 2) {
          expect(profileOf(edited).student).toEqual(student);
          await edited.retry();
        }
        student = wanted;
        edits += 1;
      }
      if (chance(4) === 0) {
        edited = await opened(store, `edited-${String(steps + 1)}`, seed);
      }
      await plain.act(anyAction(runOf(plain), plainRoll), runOf(plain).revision);
      await edited.act(anyAction(runOf(edited), editedRoll), runOf(edited).revision);
      expect(edited.getState().problem).toBeNull();
      expect(essence(profileOf(edited))).toEqual(essence(profileOf(plain)));
      expect(profileOf(edited).student).toEqual(student);
      expect(profileOf(edited).revision).toBe(profileOf(plain).revision + edits);
    }
    expect(edits).toBeGreaterThan(10);
    expect(profileOf(await opened(store, 'last'))).toEqual(profileOf(edited));
  });

  it('keeps answers of both levels, coins and the student through a second run', async () => {
    const store = memoryStore();
    const journey = await opened(store, 'one');
    for (let round = 0; round < 2; round += 1) {
      await journey.start(CHAPTER_ID, 'companion.lan');
      for (const level of ['A1', 'A2'] as const) {
        await play(journey, PLAYER, (run) => movesOf(CONTENT, run).offer !== null);
        await journey.act({ type: 'open_question', level }, runOf(journey).revision);
        const choiceId = movesOf(CONTENT, runOf(journey)).choices[0]?.id ?? '';
        await journey.act({ type: 'answer_question', choiceId }, runOf(journey).revision);
      }
      await play(journey, PLAYER);
      const before = profileOf(journey);
      expect(before.attempts.map(({ level }) => level)).toEqual(
        round === 0 ? ['A1', 'A2'] : ['A1', 'A2', 'A1', 'A2'],
      );
      await save(journey, { ...THAO, level: round === 0 ? 'A2' : 'A1' });
      const { attempts, coins, ledger, run } = profileOf(await opened(store, `check-${String(round)}`));
      expect({ attempts, coins, ledger, run }).toEqual({
        attempts: before.attempts,
        coins: before.coins,
        ledger: before.ledger,
        run: before.run,
      });
      expect(ledger).toHaveLength(round + 1);
    }
  });
});

describe('T13 two tabs', () => {
  it.each([11, 12, 13, 14])('never lose or repeat an accepted command, seed %i', async (seed) => {
    const store = memoryStore();
    const tabs = [await opened(store, 'one'), await opened(store, 'two')];
    await tabs[0]?.start(CHAPTER_ID, 'companion.nam');
    const roll = dice(seed);
    let truth = tabs[0] ? profileOf(tabs[0]) : null;
    let refused = 0;
    for (let turn = 0; turn < 150 && truth?.run?.phase.kind !== 'finished'; turn += 1) {
      const tab = tabs[roll(2)];
      if (!tab || !truth) {
        throw new Error('No tab');
      }
      const before = truth;
      const seen = profileOf(tab);
      const isEdit = roll(3) === 0;
      const wanted = { ...(STUDENTS[roll(STUDENTS.length)] ?? THAO), name: `Bạn ${String(turn)}` };
      if (isEdit) {
        await save(tab, wanted);
      } else {
        await tab.act(seen.run ? anyAction(seen.run, roll) : { type: 'continue' }, seen.run?.revision ?? 0);
      }
      truth = profileOf(await opened(store, `look-${String(turn)}`));
      // A tab that fell behind is told so, shows the newest state, and has changed nothing.
      expect(profileOf(tab)).toEqual(truth);
      if (seen.revision !== before.revision) {
        refused += 1;
        expect(tab.getState().problem).toEqual({ kind: 'moved' });
        expect(truth).toEqual(before);
      } else {
        expect(truth.revision).toBe(before.revision + 1);
        expect(truth.student).toEqual(isEdit ? wanted : before.student);
        expect(isEdit ? truth.run : null).toEqual(isEdit ? before.run : null);
      }
    }
    expect(refused).toBeGreaterThan(5);
  });

  it('a retry of an edit that did arrive neither repeats it nor undoes what came after', async () => {
    for (const later of ['play', 'edit'] as const) {
      const store = memoryStore();
      const one = await opened(store, 'one');
      await one.start(CHAPTER_ID, 'companion.nam');
      store.failure = { when: 'after', code: 'storage_failed' };
      await save(one, THAO);
      store.failure = null;
      expect(one.getState().problem).toMatchObject({ kind: 'save' });
      const two = await opened(store, 'two');
      expect(profileOf(two).student).toEqual(THAO);
      await (later === 'edit'
        ? save(two, { ...THAO, name: 'Nam' })
        : two.act({ type: 'continue' }, runOf(two).revision));
      const newest = profileOf(two);
      await one.retry();
      expect(one.getState().problem).toEqual(later === 'edit' ? { kind: 'moved' } : null);
      expect(profileOf(one)).toEqual(newest);
      expect(profileOf(await opened(store, 'three'))).toEqual(newest);
    }
  });
});

describe('T13 beside a run of another version', () => {
  /** `current` null is the game of today, otherwise a game whose chapter has that version. */
  async function gameOn(store: KeyValueStore, tab: string, current: string | null = null) {
    let ids = 0;
    const newId = () => `${tab}-${String((ids += 1))}`;
    const journey = createJourneySession({
      session: createProfileSession({
        store,
        contextFor: (chapterId, version) => {
          if (current === null) {
            return runContextOf(CONTENT, chapterId, version);
          }
          const context = runContextOf(CONTENT, chapterId, null);
          return context && { ...context, contentVersion: current };
        },
        gear: CONTENT.catalog,
        newProfileId: newId,
      }),
      now: () => 1,
      newId,
      newSeed: () => 2,
    });
    await journey.load();
    return journey;
  }

  it('no longer calls the run blocked after another tab has started a good one', async () => {
    const store = memoryStore();
    const old = await gameOn(store, 'old', 'c3-of-old');
    await old.start(CHAPTER_ID, 'companion.nam');
    const [one, two] = [await gameOn(store, 'one'), await gameOn(store, 'two')];
    expect(one.getState().problem).toEqual({ kind: 'run_blocked' });
    await two.act({ type: 'abandon_run' }, runOf(two).revision);
    await two.start(CHAPTER_ID, 'companion.lan');
    expect(two.getState().problem).toBeNull();

    await save(one, THAO);
    expect(one.getState().problem).toEqual({ kind: 'moved' });
    await save(one, THAO);
    expect(profileOf(one)).toMatchObject({ student: THAO, run: { runId: runOf(two).runId } });
    // With 'run_blocked' the yard hides "Tiếp tục" and only offers to give this good run up.
    expect(one.getState().problem).toBeNull();
  });

  it('is written once into the log of a play trial, however often the student is edited', async () => {
    const store = memoryStore();
    await (await gameOn(store, 'old', 'c3-of-old')).start(CHAPTER_ID, 'companion.nam');
    const journey = await gameOn(store, 'new');
    const { storage, recorder } = trialOf();
    recorder.record(journey.getState());
    journey.subscribe(() => {
      recorder.record(journey.getState());
    });
    await save(journey, THAO);
    await save(journey, { ...THAO, level: 'A1' });
    // Nothing was resumed by editing, so nothing failed to resume either.
    expect(readTrialLog(storage)?.events.filter(({ type }) => type === 'resume_error')).toHaveLength(1);
  });
});

function trialOf() {
  let text: string | null = null;
  const storage: TrialStorage = {
    read: () => text,
    write: (value) => {
      text = value;
    },
  };
  return { storage, recorder: createTrialRecorder({ storage, build: 'test', now: () => 0 }) };
}

describe('T13 the name', () => {
  it('never reaches the log of a play trial, and editing adds nothing to it', async () => {
    const [plain, edited] = [await opened(memoryStore(), 'plain'), await opened(memoryStore(), 'edited')];
    const logs = [];
    for (const journey of [plain, edited]) {
      const { storage, recorder } = trialOf();
      journey.subscribe(() => {
        recorder.record(journey.getState());
      });
      await journey.start(CHAPTER_ID, 'companion.nam');
      for (let day = 2; day <= 4; day += 1) {
        await play(journey, PLAYER, (run) => run.day === day);
        if (journey === edited) {
          await save(journey, { ...THAO, name: `Thảo ${String(day)}` });
        }
      }
      expect(storage.read()).not.toContain('Thảo');
      logs.push(readTrialLog(storage));
    }
    expect(logs[0]?.events.length).toBeGreaterThan(5);
    expect(logs[1]).toEqual(logs[0]);
  });

  // Unicode calls these letters, but they show nothing: "Chào " and an empty field.
  it.each(['\u3164', '\u115F\u1160', '\uFFA0'])('is refused when nothing of it can be seen: %j', (typed) => {
    expect(cleanName(typed)).toBeNull();
  });
});

describe('T13 a save edited by hand', () => {
  it('is refused as a whole and left as it is', async () => {
    const store = memoryStore();
    const journey = await opened(store, 'one');
    await save(journey, THAO);
    await save(journey, { ...THAO, name: 'An' });
    const good = profileOf(journey);
    const key = [...store.values.keys()].find((slot) => store.values.get(slot)?.includes('"An"')) ?? '';
    const raw = store.values.get(key) ?? '';
    expect(decodeSnapshot(raw, PROFILE_FORMAT)).toEqual({ ok: true, value: good });
    const sequence = Number(raw.split(' ')[2]);
    for (const broken of [
      { ...good, student: { ...good.student, look: { ...good.student.look, hairId: 'hair.none' } } },
      { ...good, student: { ...good.student, extra: 1 } },
      { ...good, student: null },
      { ...good, revision: 0 },
      { ...good, lastEditId: '' },
    ]) {
      store.values.set(key, encodeSnapshot(PROFILE_FORMAT.version, sequence, broken));
      const before = new Map(store.values);
      const again = await opened(store, 'again');
      expect(again.getState()).toMatchObject({ status: 'open_failed', profile: null });
      await again.editStudent(THAO, 0);
      expect(store.values).toEqual(before);
    }
  });
});
