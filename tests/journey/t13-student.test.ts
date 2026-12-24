/*
 * T13 through the journey session and the real save, without a screen. Storage is a Map, and every
 * new session on it is one more start of the game.
 */
import { DEFAULT_STUDENT } from '@mkt/core';
import type { ProfileState, StudentProfile } from '@mkt/core';
import { createProfileSession, decodeSnapshot, encodeSnapshot, PROFILE_FORMAT } from '@mkt/platform';
import type { KeyValueStore } from '@mkt/platform';
import { describe, expect, it } from 'vitest';
import { CHAPTER_ID } from '../../apps/game/src/journey/chapter.ts';
import { createJourneySession } from '../../apps/game/src/journey/journey-session.ts';
import type { JourneySession } from '../../apps/game/src/journey/journey-session.ts';
import { movesOf } from '../../apps/game/src/journey/moves.ts';
import { askedQuestionOf } from '../../apps/game/src/journey/question.ts';
import { CONTENT, journeyOn, memoryStore, play, runOf } from './support.ts';

const PLAYER = { day8: 'study' } as const;
const THAO: StudentProfile = {
  name: 'Phương Thảo',
  look: { bodyId: 'body.girl', hairId: 'hair.bob', shirtId: 'shirt.sport' },
  level: 'A2',
};

function profileOf(journey: JourneySession): ProfileState {
  const { profile } = journey.getState();
  if (!profile) {
    throw new Error('Not open');
  }
  return profile;
}

async function opened(store: KeyValueStore, tab: string): Promise<JourneySession> {
  const journey = journeyOn(store, 2, tab);
  await journey.load();
  return journey;
}

const save = (journey: JourneySession, student: StudentProfile) =>
  journey.editStudent(student, profileOf(journey).revision);

async function answerNext(journey: JourneySession, level: 'A1' | 'A2') {
  await play(journey, PLAYER, (run) => movesOf(CONTENT, run).offer !== null);
  await journey.act({ type: 'open_question', level }, runOf(journey).revision);
  const choiceId = askedQuestionOf(CONTENT, runOf(journey))?.question.correct[0] ?? '';
  await journey.act({ type: 'answer_question', choiceId }, runOf(journey).revision);
}

describe('T13-A a saved edit is still there after a restart', () => {
  it('keeps name, look and level, and the answers of both levels', async () => {
    const store = memoryStore();
    const first = await opened(store, 'first');
    await first.start(CHAPTER_ID, 'companion.nam');
    await answerNext(first, 'A1');
    await answerNext(first, 'A2');
    const before = profileOf(first);
    expect(before.attempts.map(({ level }) => level)).toEqual(['A1', 'A2']);

    await save(first, THAO);
    const reopened = await opened(store, 'second');
    expect(profileOf(reopened)).toEqual({
      ...before,
      student: THAO,
      revision: before.revision + 1,
      lastEditId: expect.any(String),
    });

    // And back again: neither level loses its answers, and the run goes on.
    await save(reopened, { ...THAO, level: 'A1' });
    const third = await opened(store, 'third');
    expect(profileOf(third)).toMatchObject({ student: { level: 'A1' }, attempts: before.attempts, run: before.run });
    await play(third, PLAYER);
    expect(profileOf(third).ledger).toHaveLength(1);
    expect(profileOf(third).student).toEqual({ ...THAO, level: 'A1' });
  });

  it('works before the first run, and starting one afterwards keeps it', async () => {
    const store = memoryStore();
    await save(await opened(store, 'first'), THAO);
    const journey = await opened(store, 'second');
    await journey.start(CHAPTER_ID, 'companion.lan');
    expect(journey.getState().problem).toBeNull();
    expect(profileOf(await opened(store, 'third'))).toMatchObject({ student: THAO, run: { day: 1 } });
  });

  it('works beside a run whose content is gone', async () => {
    const store = memoryStore();
    const old = await opened(store, 'old');
    await old.start(CHAPTER_ID, 'companion.nam');
    let ids = 0;
    const journey = createJourneySession({
      session: createProfileSession({
        store,
        contextFor: () => null,
        gear: CONTENT.catalog,
        newProfileId: () => 'unused',
      }),
      now: () => 1,
      newId: () => `new-${String((ids += 1))}`,
      newSeed: () => 7,
    });
    await journey.load();
    expect(journey.getState().problem).toEqual({ kind: 'run_blocked' });
    await save(journey, THAO);
    expect(profileOf(journey)).toMatchObject({ student: THAO, run: { runId: runOf(old).runId } });
    // The run is still blocked, and the screens have to go on saying so.
    expect(journey.getState().problem).toEqual({ kind: 'run_blocked' });

    // Also after an edit that another tab was faster with, when the problem shown is another one.
    await save(await opened(store, 'other'), { ...THAO, name: 'Nam' });
    await save(journey, THAO);
    expect(journey.getState()).toMatchObject({
      problem: { kind: 'moved' },
      isRunBlocked: true,
      isEditDropped: true,
    });
  });
});

describe('T13 saving an edit that does not go well', () => {
  it.each(['before', 'after'] as const)('is kept once when the device fails %s the write', async (when) => {
    const store = memoryStore();
    const journey = await opened(store, 'first');
    store.failure = { when, code: 'storage_full' };
    await save(journey, THAO);
    expect(journey.getState().problem).toEqual({ kind: 'save', code: 'storage_full' });
    expect(profileOf(journey).student).toEqual(DEFAULT_STUDENT);
    store.failure = null;
    await journey.retry();
    expect(journey.getState().problem).toBeNull();
    expect(profileOf(await opened(store, 'second'))).toMatchObject({ student: THAO, revision: 1 });
  });

  it('does not overwrite what another tab saved', async () => {
    const store = memoryStore();
    const [one, two] = [await opened(store, 'one'), await opened(store, 'two')];
    await save(one, THAO);
    await save(two, { ...DEFAULT_STUDENT, name: 'Nam' });
    expect(two.getState().problem).toEqual({ kind: 'moved' });
    expect(profileOf(two).student).toEqual(THAO);
    // Sent again knowingly, from the newest state.
    await save(two, { ...DEFAULT_STUDENT, name: 'Nam' });
    expect(profileOf(await opened(store, 'three')).student.name).toBe('Nam');
  });

  it('notices another history with the same revision, after damaged data', async () => {
    const store = memoryStore();
    const one = await opened(store, 'one');
    await save(one, THAO);
    await save(one, { ...THAO, name: 'An' });
    const [slot] = [...store.values].find(([, raw]) => raw.includes('"An"')) ?? [''];
    store.values.set(slot, 'damaged');
    const two = await opened(store, 'two');
    expect(two.getState().problem).toEqual({ kind: 'recovered' });
    await save(two, { ...THAO, name: 'Nam' });
    expect(profileOf(two).revision).toBe(profileOf(one).revision);

    await save(one, { ...THAO, name: 'Lan' });
    expect(one.getState().problem).toEqual({ kind: 'moved' });
    expect(profileOf(one).student.name).toBe('Nam');
  });
});

describe('T13 the save format', () => {
  it('opens a save of version 3 with Minh and everything that was in it', async () => {
    const store = memoryStore();
    const journey = await opened(store, 'first');
    await journey.start(CHAPTER_ID, 'companion.nam');
    await answerNext(journey, 'A2');
    const { student, lastEditId, ...version3 } = profileOf(journey);
    expect([student, lastEditId]).toEqual([DEFAULT_STUDENT, null]);
    expect(decodeSnapshot(encodeSnapshot(3, 9, version3), PROFILE_FORMAT)).toEqual({
      ok: true,
      value: { ...version3, student: DEFAULT_STUDENT, lastEditId: null },
    });
  });

  it.each<[string, unknown]>([
    ['an unknown shirt', { ...THAO, look: { ...THAO.look, shirtId: 'shirt.gold' } }],
    ['an unknown level', { ...THAO, level: 'B1' }],
    ['a name that is too long', { ...THAO, name: 'A'.repeat(17) }],
    ['an empty name', { ...THAO, name: '' }],
    ['a name with invisible characters', { ...THAO, name: 'An\u202E' }],
    ['no look', { name: 'An', level: 'A1' }],
  ])('refuses %s', async (_name, student) => {
    const journey = await opened(memoryStore(), 'first');
    await save(journey, THAO);
    const good = profileOf(journey);
    const through = (profile: unknown) => decodeSnapshot(encodeSnapshot(PROFILE_FORMAT.version, 1, profile), PROFILE_FORMAT);
    expect(through(good)).toEqual({ ok: true, value: good });
    expect(through({ ...good, student })).toEqual({ ok: false, error: { code: 'invalid_data' } });
  });
});
