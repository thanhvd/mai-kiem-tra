/*
 * Plays C3 the way the screens do: only through the moves they offer, the journey session and the
 * real profile session. Content and combat rules are the real ones. Storage is a Map.
 */
import { loadGameContent } from '@mkt/content';
import type { GameContent } from '@mkt/content';
import type { Result, RunEvent, RunState } from '@mkt/core';
import { createProfileSession } from '@mkt/platform';
import type { KeyValueStore, StorageError } from '@mkt/platform';
import { autoStep } from '../../apps/game/src/journey/auto-walk.ts';
import { CHAPTER_ID, runContextOf } from '../../apps/game/src/journey/chapter.ts';
import { createJourneySession } from '../../apps/game/src/journey/journey-session.ts';
import type { JourneySession } from '../../apps/game/src/journey/journey-session.ts';
import { movesOf } from '../../apps/game/src/journey/moves.ts';

export const CONTENT = loadContent();

function loadContent(): GameContent {
  const content = loadGameContent();
  if (!content.ok) {
    throw new Error(content.error.code);
  }
  return content.value;
}

export interface MemoryStore extends KeyValueStore {
  readonly values: Map<string, string>;
  /** `before`: nothing arrives. `after`: it arrives, but the game is told it failed. */
  failure: { readonly when: 'before' | 'after'; readonly code: StorageError['code'] } | null;
}

export function memoryStore(values = new Map<string, string>()): MemoryStore {
  const failed = (code: StorageError['code']): Result<never, StorageError> => ({ ok: false, error: { code } });
  const store: MemoryStore = {
    values,
    failure: null,
    get: (key) => Promise.resolve({ ok: true, value: values.get(key) ?? null }),
    replace: (key, expected, value) => {
      const { failure } = store;
      if (failure?.when === 'before') {
        return Promise.resolve(failed(failure.code));
      }
      if ((values.get(key) ?? null) !== expected) {
        return Promise.resolve({ ok: true, value: 'conflict' });
      }
      values.set(key, value);
      return Promise.resolve(failure ? failed(failure.code) : { ok: true, value: 'written' });
    },
  };
  return store;
}

/** `tab` keeps the IDs of two sessions on one store apart, as the random ones of the game are. */
export function journeyOn(store: KeyValueStore, seed = 1, tab = 'tab-1'): JourneySession {
  let idCount = 0;
  const newId = () => `${tab}-${String((idCount += 1))}`;
  return createJourneySession({
    session: createProfileSession({
      store,
      contextFor: (chapterId, version) => runContextOf(CONTENT, chapterId, version),
      gear: CONTENT.catalog,
      newProfileId: newId,
    }),
    now: () => 1000 + idCount,
    newId,
    newSeed: () => seed,
  });
}

export function runOf(journey: JourneySession): RunState {
  const run = journey.getState().profile?.run;
  if (!run) {
    throw new Error('No run');
  }
  return run;
}

export async function startedJourney(seed: number, companionId = 'companion.nam'): Promise<JourneySession> {
  const journey = journeyOn(memoryStore(), seed);
  await journey.load();
  await journey.start(CHAPTER_ID, companionId);
  return journey;
}

export const DAY8 = {
  study: 'c3.d08.activity.study_lan',
  rest: 'c3.d08.activity.shuttlecock',
  search: 'c3.d08.activity.search_case',
} as const;
export type Day8 = keyof typeof DAY8;

export interface Player {
  readonly day8: Day8;
  /** Lets the game walk by itself wherever it offers to. */
  readonly auto?: boolean;
}

/** One step: the fixed button, or the wanted choice, or the first one. */
export async function step(journey: JourneySession, { day8, auto = false }: Player): Promise<void> {
  const run = runOf(journey);
  const automatic = auto ? autoStep(CONTENT, run) : null;
  const { choices, next } = movesOf(CONTENT, run);
  const action =
    automatic?.action ?? next?.action ?? (choices.find(({ id }) => id === DAY8[day8]) ?? choices[0])?.action;
  if (!action) {
    throw new Error(`No way on from ${run.phase.kind}`);
  }
  await journey.act(action, run.revision);
  const { problem } = journey.getState();
  if (problem || runOf(journey).revision !== run.revision + 1) {
    throw new Error(`${action.type} in ${run.phase.kind} was not accepted: ${JSON.stringify(problem)}`);
  }
}

/** Every state from the start to the end, or to the first one that `until` accepts. */
export async function play(
  journey: JourneySession,
  player: Player,
  until: (run: RunState) => boolean = () => false,
): Promise<readonly RunState[]> {
  const states = [runOf(journey)];
  for (let run = runOf(journey); run.phase.kind !== 'finished' && !until(run); run = runOf(journey)) {
    if (states.length > 200) {
      throw new Error('The run does not end');
    }
    await step(journey, player);
    states.push(runOf(journey));
  }
  return states;
}

export function eventsOf({ journal }: RunState): readonly RunEvent[] {
  return journal.flatMap(({ events }) => events);
}
