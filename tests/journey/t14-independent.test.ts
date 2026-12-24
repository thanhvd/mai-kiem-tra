/*
 * Independent check of T14. Expected numbers are typed in from plan section 07 and the catalog, and
 * the model below shares no code with core. Real content, real rules, real save format, Map storage.
 */
import { changeGear, createProfile, findProfileProblem } from '@mkt/core';
import type { ChangeGearCommand, GearChange, ProfileCommand, ProfileState, RunState } from '@mkt/core';
import { createProfileSession, decodeSnapshot, encodeSnapshot, PROFILE_FORMAT } from '@mkt/platform';
import type { KeyValueStore, ProfileSession } from '@mkt/platform';
import { describe, expect, it } from 'vitest';
import { bagOf } from '../../apps/game/src/bag/bag.ts';
import { CHAPTER_ID, runContextOf } from '../../apps/game/src/journey/chapter.ts';
import type { JourneySession } from '../../apps/game/src/journey/journey-session.ts';
import { outcomeOf } from '../../apps/game/src/journey/outcome.ts';
import { decide, policy } from '../core/support.ts';
import type { Policy } from '../core/support.ts';
import { CONTENT, journeyOn, memoryStore, play, runOf } from './support.ts';
import type { MemoryStore } from './support.ts';

type Triple = readonly [attack: number, crit: number, hp: number];
type SlotName = 'pen' | 'tool' | 'shoes';

const CASE = 'item.rare_pencil_case';
const PEN = 'item.ballpoint_pen';
const BASE: Triple = [44, 10, 100];
const ITEMS: Record<string, { slot: SlotName; base: Triple; step: Triple }> = {
  [PEN]: { slot: 'pen', base: [1, 0, 0], step: [1, 0, 0] },
  'item.mechanical_pencil': { slot: 'pen', base: [0, 5, 0], step: [0, 1, 0] },
  'item.ruler': { slot: 'tool', base: [1, 0, 0], step: [1, 0, 0] },
  [CASE]: { slot: 'tool', base: [8, 5, 0], step: [1, 0, 0] },
  'item.canvas_shoes': { slot: 'shoes', base: [0, 0, 2], step: [0, 0, 1] },
  'item.plastic_sandals': { slot: 'shoes', base: [0, 2, 0], step: [0, 1, 0] },
};
const HABITS: Record<string, Triple> = {
  'habit.early_sleep': [0, 0, 2],
  'habit.nightly_review': [1, 0, 0],
};
const PRICES = [60, 120];
const HABIT_PRICE = 80;

const add = (a: Triple, b: Triple, times = 1): Triple => [
  a[0] + b[0] * times,
  a[1] + b[1] * times,
  a[2] + b[2] * times,
];
const statsOfRun = ({ attack, critPercent, maxHp }: RunState): Triple => [attack, critPercent, maxHp];
const shown = ([attack, crit, hp]: Triple) =>
  `Kiến thức ${String(attack)}, Chí mạng ${String(crit)}%, Tinh thần ${String(hp)}`;

function present<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) {
    throw new Error('Missing');
  }
  return value;
}

const profileOf = (journey: JourneySession): ProfileState => present(journey.getState().profile);

async function opened(store: KeyValueStore, tab: string, seed = 2): Promise<JourneySession> {
  const journey = journeyOn(store, seed, tab);
  await journey.load();
  return journey;
}

const change = (journey: JourneySession, wanted: GearChange) =>
  journey.changeGear(wanted, profileOf(journey).revision);

/** Storage after the first clear of chapter 3: 150 coins and the pencil case. */
async function clearedStore(): Promise<MemoryStore> {
  const store = memoryStore();
  const journey = await opened(store, 'clear');
  await journey.start(CHAPTER_ID, 'companion.nam');
  await play(journey, { day8: 'study' });
  expect(profileOf(journey).coins).toBe(150);
  return store;
}

const copyOf = ({ values }: MemoryStore) => memoryStore(new Map(values));

/** What the rules decided, without the IDs and times that differ between two sessions. */
const factsOf = (run: RunState): RunState => ({
  ...run,
  startedAt: 0,
  updatedAt: 0,
  journal: run.journal.map((entry) => ({ ...entry, commandId: '' })),
});

/** Mulberry32, apart from the generator of the game. */
function randomOf(seed: number) {
  let state = seed;
  return (below: number): number => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return Math.floor((((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32) * below);
  };
}

/** A second opinion on every rule of plan section 07 that touches coins or gear. */
class Model {
  coins = 0;
  hasCase = false;
  habit: string | null = null;
  readonly levels = new Map<string, number>();
  readonly worn: Record<SlotName, string | null> = { pen: null, tool: null, shoes: null };
  runStats: Triple | null = null;

  level(id: string): number {
    return this.levels.get(id) ?? 0;
  }

  next(): Triple {
    let total = this.habit === null ? BASE : add(BASE, present(HABITS[this.habit]));
    for (const id of Object.values(this.worn)) {
      if (id !== null) {
        const { base, step } = present(ITEMS[id]);
        total = add(add(total, base), step, this.level(id));
      }
    }
    return total;
  }

  /** The error code, or null when it was done. */
  change(wanted: GearChange): string | null {
    if (wanted.type === 'take_off') {
      this.worn[wanted.slot] = null;
      return null;
    }
    if (wanted.type === 'choose_habit') {
      if (!(wanted.habitId in HABITS)) {
        return 'unknown_gear';
      }
      const price = this.habit === null ? HABIT_PRICE : 0;
      if (this.coins < price) {
        return 'not_enough_coins';
      }
      this.coins -= price;
      this.habit = wanted.habitId;
      return null;
    }
    const item = ITEMS[wanted.itemId];
    if (!item || (wanted.itemId === CASE && !this.hasCase)) {
      return 'unknown_gear';
    }
    if (wanted.type === 'wear') {
      this.worn[item.slot] = wanted.itemId;
      return null;
    }
    const price = PRICES[this.level(wanted.itemId)];
    if (price === undefined) {
      return 'max_level';
    }
    if (this.coins < price) {
      return 'not_enough_coins';
    }
    this.coins -= price;
    this.levels.set(wanted.itemId, this.level(wanted.itemId) + 1);
    return null;
  }

  finish({ phase, day }: RunState): void {
    if (phase.kind !== 'finished') {
      return;
    }
    if (phase.result === 'won') {
      this.coins += this.hasCase ? 50 : 150;
      this.hasCase = true;
    } else if (phase.result === 'lost') {
      this.coins += Math.min(24, 3 * (day - 1));
    }
  }
}

function sessionOn(store: KeyValueStore): ProfileSession {
  return createProfileSession({
    store,
    contextFor: (chapterId, version) => runContextOf(CONTENT, chapterId, version),
    gear: CONTENT.catalog,
    newProfileId: () => 'profile',
  });
}

function anyChange(random: (below: number) => number): GearChange {
  const itemIds = [...Object.keys(ITEMS), 'item.unknown'];
  const habitIds = [...Object.keys(HABITS), 'habit.unknown'];
  const kind = random(10);
  if (kind < 4) {
    return { type: 'upgrade', itemId: present(itemIds[random(itemIds.length)]) };
  }
  if (kind < 7) {
    return { type: 'wear', itemId: present(itemIds[random(itemIds.length)]) };
  }
  return kind < 9
    ? { type: 'choose_habit', habitId: present(habitIds[random(habitIds.length)]) }
    : { type: 'take_off', slot: present((['pen', 'tool', 'shoes'] as const)[random(3)]) };
}

describe('T14 random play against a separate model', () => {
  const seen = new Map<string, number>();
  const count = (what: string) => seen.set(what, (seen.get(what) ?? 0) + 1);

  it.each(Array.from({ length: 40 }, (_, index) => index + 1))('seed %i', async (seed) => {
    const random = randomOf(seed);
    const model = new Model();
    const store = memoryStore();
    let session = sessionOn(store);
    await session.open();
    const profile = () => present(session.getProfile());
    let ids = 0;
    const newId = () => `s${String(seed)}-${String((ids += 1))}`;
    const purchases: ChangeGearCommand[] = [];
    const choices: Policy = policy({ english: seed % 2 === 0 ? 'skip' : 'open_then_skip', variant: seed });

    const check = (label: string) => {
      const now = profile();
      expect(findProfileProblem(now), label).toBeNull();
      expect([now.coins, now.habitId, now.equipped], label).toEqual([model.coins, model.habit, model.worn]);
      expect(now.coins, label).toBeGreaterThanOrEqual(0);
      expect(now.ledger.filter(({ kind }) => kind === 'habit').length, label).toBe(model.habit === null ? 0 : 1);
      const bag = bagOf(CONTENT, now);
      expect(bag.stats, label).toBe(shown(model.next()));
      for (const item of bag.slots.flatMap(({ items }) => items)) {
        const isOwned = item.id !== CASE || model.hasCase;
        const price = isOwned ? PRICES[model.level(item.id)] : undefined;
        expect([item.level, item.lockedText === null], label).toEqual([model.level(item.id), isOwned]);
        expect(item.upgrade && [item.upgrade.price, item.upgrade.missing], label).toEqual(
          price === undefined ? null : [price, Math.max(0, price - model.coins)],
        );
      }
      if (now.run) {
        expect(statsOfRun(now.run), label).toEqual(model.runStats);
      }
      expect(decodeSnapshot(encodeSnapshot(PROFILE_FORMAT.version, 1, now), PROFILE_FORMAT), label).toEqual({
        ok: true,
        value: now,
      });
    };

    const reopen = async () => {
      const before = profile();
      session = sessionOn(store);
      expect(await session.open()).toMatchObject({ ok: true, value: { recovered: false, runProblem: null } });
      expect(profile()).toEqual(before);
    };

    const isRunning = () => {
      const { run } = profile();
      return run !== null && run.phase.kind !== 'finished';
    };

    const playOn = async (steps: number) => {
      if (!isRunning()) {
        const command: ProfileCommand = {
          type: 'start_run',
          commandId: newId(),
          expectedRevision: profile().revision,
          at: ids,
          runId: newId(),
          chapterId: CHAPTER_ID,
          seed: random(2 ** 32),
          companionId: random(2) === 0 ? 'companion.nam' : 'companion.lan',
        };
        model.runStats = model.next();
        expect(await session.dispatch(command)).toMatchObject({ ok: true });
        count('run');
      }
      for (let left = steps; left > 0 && isRunning(); left -= 1) {
        const run = present(profile().run);
        const isLeaving = random(400) === 0;
        const played = await session.dispatch({
          type: 'play',
          command: {
            runId: run.runId,
            commandId: newId(),
            expectedRevision: run.revision,
            at: ids,
            action: isLeaving ? { type: 'abandon_run' } : decide(run, choices),
          },
        });
        expect(played).toMatchObject({ ok: true });
        const after = present(profile().run);
        model.finish(after);
        if (after.phase.kind === 'finished') {
          count(after.phase.result);
        }
      }
    };

    for (let index = 0; index < 120; index += 1) {
      const kind = random(20);
      const label = `seed ${String(seed)}, step ${String(index)}, kind ${String(kind)}`;
      const before = profile();
      if (kind < 5) {
        await playOn(1 + random(60));
      } else if (kind < 7) {
        await reopen();
      } else if (kind < 9 && purchases.length > 0) {
        // Any purchase ever accepted can arrive again.
        const old = present(purchases[random(purchases.length)]);
        expect(await session.dispatch(old), label).toMatchObject({ ok: true, value: { duplicate: true } });
        expect(profile(), label).toEqual(before);
        count('late retry');
      } else if (kind === 9 && before.revision > 0) {
        const refused = await session.dispatch({
          type: 'change_gear',
          commandId: newId(),
          expectedRevision: before.revision - 1,
          at: ids,
          change: anyChange(random),
        });
        expect(refused, label).toMatchObject({ ok: false, error: { code: 'stale_revision' } });
        expect(profile(), label).toEqual(before);
      } else {
        const command: ChangeGearCommand = {
          type: 'change_gear',
          commandId: newId(),
          expectedRevision: before.revision,
          at: ids,
          change: anyChange(random),
        };
        const isPaid = command.change.type === 'upgrade' || (command.change.type === 'choose_habit' && !before.habitId);
        const failure = (['before', 'after', null, null] as const)[random(4)] ?? null;
        store.failure = failure && { when: failure, code: 'storage_failed' };
        const isInRun = isRunning();
        const result = await session.dispatch(command);
        store.failure = null;
        // Nothing is written for a refused change, so the broken storage is not noticed.
        const refusal = !result.ok && result.error.code !== 'storage_failed' ? result.error.code : null;
        if (refusal !== null) {
          expect(refusal, label).toBe(model.change(command.change));
          expect(profile(), label).toEqual(before);
          count(refusal);
        } else if (failure === null) {
          expect(model.change(command.change), label).toBeNull();
        } else {
          expect(profile(), label).toEqual(before);
          const isClosed = random(2) === 0;
          if (isClosed) {
            session = sessionOn(store);
            await session.open();
          }
          if (isClosed && failure === 'before') {
            expect(profile(), label).toEqual(before);
            count('lost with the app');
            check(label);
            continue;
          }
          expect(await session.dispatch(command), label).toMatchObject({ ok: true });
          expect(model.change(command.change), label).toBeNull();
          count(`saved ${failure}`);
        }
        if (refusal === null) {
          expect(profile().revision, label).toBe(before.revision + 1);
          expect(profile().run, label).toEqual(before.run);
          if (isPaid) {
            purchases.push(command);
            count(isInRun ? 'bought in a run' : 'bought between runs');
          }
        }
      }
      check(label);
    }
  });

  it('has met every kind of result above', () => {
    for (const what of [
      'won',
      'lost',
      'abandoned',
      'late retry',
      'not_enough_coins',
      'unknown_gear',
      'max_level',
      'saved before',
      'saved after',
      'lost with the app',
      'bought in a run',
      'bought between runs',
    ]) {
      expect(seen.get(what) ?? 0, what).toBeGreaterThan(0);
    }
  });
});

describe('T14-B buying in every phase of a run', () => {
  const PHASES = [
    'battle',
    'battle?',
    'card',
    'choice',
    'end_chapter',
    'end_day',
    'english',
    'english?',
    'revive',
    'skill_pick',
    'story',
    'support_pick',
    'support_swap',
  ];
  const nameOfPhase = ({ phase }: RunState) =>
    `${phase.kind}${'question' in phase && phase.question !== null ? '?' : ''}`;

  async function playOn(journey: JourneySession, choices: Policy, onState: (run: RunState) => void = () => undefined) {
    for (let run = runOf(journey); run.phase.kind !== 'finished'; run = runOf(journey)) {
      onState(run);
      await journey.act(decide(run, choices), run.revision);
      expect(journey.getState().problem).toBeNull();
      expect(runOf(journey).revision).toBe(run.revision + 1);
    }
  }

  it('leaves the run, its end and its reward as they would have been', async () => {
    const start = await clearedStore();
    const covered = new Set<string>();
    for (let seed = 1; covered.size < PHASES.length && seed <= 80; seed += 1) {
      const choices = policy({ english: 'open_then_skip', variant: seed });
      const store = copyOf(start);
      const plain = await opened(store, 'plain', seed);
      await plain.start(CHAPTER_ID, 'companion.lan');
      const moments: { name: string; store: MemoryStore; run: RunState }[] = [];
      await playOn(plain, choices, (run) => {
        const name = nameOfPhase(run);
        if (!covered.has(name)) {
          covered.add(name);
          moments.push({ name, store: copyOf(store), run });
        }
      });
      for (const { name, store: paused, run } of moments) {
        const buyer = await opened(paused, 'buyer', seed);
        for (const wanted of [
          { type: 'wear', itemId: CASE },
          { type: 'wear', itemId: PEN },
          { type: 'upgrade', itemId: PEN },
          { type: 'choose_habit', habitId: 'habit.nightly_review' },
        ] as const) {
          await change(buyer, wanted);
          expect(buyer.getState().problem, name).toBeNull();
          expect(runOf(buyer), name).toEqual(run);
        }
        expect(profileOf(buyer).coins, name).toBe(10);
        const back = await opened(paused, 'back', seed);
        await playOn(back, choices);
        expect(factsOf(runOf(back)), name).toEqual(factsOf(runOf(plain)));
        expect(profileOf(back).coins, name).toBe(profileOf(plain).coins - 140);
        await back.start(CHAPTER_ID, 'companion.lan');
        expect(statsOfRun(runOf(back)), name).toEqual([55, 15, 100]);
      }
    }
    expect([...covered].sort()).toEqual(PHASES);
  });
});

describe('T14-A one payment for one upgrade', () => {
  it('follows the example of plan section 07, on a fixture ledger because C1 and C2 come later', () => {
    const grant = (profile: ProfileState, chapter: string, coins: number): ProfileState => ({
      ...profile,
      revision: profile.revision + 1,
      coins: profile.coins + coins,
      ledger: [
        ...profile.ledger,
        {
          operationId: `first_clear:${chapter}`,
          kind: 'first_clear',
          delta: coins,
          itemId: null,
          sourceId: `run-${chapter}`,
          createdAt: 1,
        },
      ],
    });
    const buy = (profile: ProfileState, commandId: string, wanted: GearChange): ProfileState => {
      const bought = changeGear(CONTENT.catalog, profile, {
        type: 'change_gear',
        commandId,
        expectedRevision: profile.revision,
        at: 1,
        change: wanted,
      });
      if (!bought.ok) {
        throw new Error(bought.error.code);
      }
      expect(findProfileProblem(bought.value.profile)).toBeNull();
      return bought.value.profile;
    };
    const afterC1 = buy(grant(createProfile('profile'), 'c1', 80), 'one', { type: 'upgrade', itemId: PEN });
    expect(afterC1.coins).toBe(20);
    const afterC2 = grant(afterC1, 'c2', 110);
    expect(afterC2.coins).toBe(130);
    expect(buy(afterC2, 'two', { type: 'upgrade', itemId: PEN }).coins).toBe(10);
    expect(buy(afterC2, 'two', { type: 'choose_habit', habitId: 'habit.early_sleep' }).coins).toBe(50);
  });

  it('ignores a second tap that is sent before the first is saved', async () => {
    const store = await clearedStore();
    const journey = await opened(store, 'tap');
    const { revision } = profileOf(journey);
    await Promise.all(
      [PEN, PEN, CASE].map((itemId) => journey.changeGear({ type: 'upgrade', itemId }, revision)),
    );
    expect(profileOf(await opened(store, 'again'))).toMatchObject({ coins: 90, revision: revision + 1 });
  });

  it('is paid once when two tabs buy at the same moment, whatever they buy', async () => {
    for (const other of [
      { type: 'upgrade', itemId: PEN },
      { type: 'upgrade', itemId: CASE },
      { type: 'choose_habit', habitId: 'habit.early_sleep' },
    ] as const) {
      const store = await clearedStore();
      const tabs = [await opened(store, 'left'), await opened(store, 'right')] as const;
      await Promise.all([change(tabs[0], { type: 'upgrade', itemId: PEN }), change(tabs[1], other)]);
      const problems = tabs.map((tab) => tab.getState().problem?.kind ?? null);
      expect([...problems].sort()).toEqual(['moved', null].sort());
      const saved = profileOf(await opened(store, 'again'));
      expect(saved.ledger).toHaveLength(2);
      expect(saved.coins).toBe(problems[1] === null && other.type === 'choose_habit' ? 70 : 90);
      expect(tabs.map(profileOf)).toEqual([saved, saved]);
    }
  });

  it('a purchase that did arrive is known again after another tab has played on', async () => {
    const store = await clearedStore();
    const journey = await opened(store, 'left');
    store.failure = { when: 'after', code: 'storage_failed' };
    await change(journey, { type: 'upgrade', itemId: PEN });
    store.failure = null;
    expect(journey.getState().problem).toMatchObject({ kind: 'save' });
    const other = await opened(store, 'right');
    await change(other, { type: 'wear', itemId: PEN });
    await other.start(CHAPTER_ID, 'companion.nam');
    expect(statsOfRun(runOf(other))).toEqual([46, 10, 100]);
    await journey.retry();
    expect(journey.getState().problem).toBeNull();
    expect(profileOf(journey)).toEqual(profileOf(other));
    expect(profileOf(journey).coins).toBe(90);
  });

  it('a purchase that did not arrive is dropped when the other tab has spent the coins', async () => {
    const store = await clearedStore();
    const journey = await opened(store, 'left');
    store.failure = { when: 'before', code: 'storage_full' };
    await change(journey, { type: 'upgrade', itemId: PEN });
    store.failure = null;
    const other = await opened(store, 'right');
    await change(other, { type: 'upgrade', itemId: CASE });
    await journey.retry();
    expect(journey.getState().problem).toEqual({ kind: 'moved' });
    expect(profileOf(journey)).toEqual(profileOf(other));
    expect(profileOf(journey).coins).toBe(90);
  });
});

describe('T14 QA05 closing the game around a purchase', () => {
  const CHANGES = [
    [{ type: 'upgrade', itemId: CASE }, 90],
    [{ type: 'choose_habit', habitId: 'habit.early_sleep' }, 70],
    [{ type: 'wear', itemId: CASE }, 150],
  ] as const;

  it.each(['before', 'after'] as const)('five times each, when the write fails %s it reached the device', async (when) => {
    const start = await clearedStore();
    for (const [wanted, coinsAfter] of CHANGES) {
      for (let round = 1; round <= 5; round += 1) {
        const store = copyOf(start);
        const journey = await opened(store, `first${String(round)}`);
        const before = profileOf(journey);
        store.failure = { when, code: 'storage_failed' };
        await change(journey, wanted);
        expect(profileOf(journey)).toEqual(before);
        store.failure = null;
        const again = await opened(store, `second${String(round)}`);
        expect(again.getState().problem).toBeNull();
        expect(profileOf(again).coins).toBe(when === 'before' ? 150 : coinsAfter);
        expect(profileOf(again).revision).toBe(before.revision + (when === 'before' ? 0 : 1));
        if (when === 'before') {
          expect(profileOf(again)).toEqual(before);
          await change(again, wanted);
          expect(profileOf(again).coins).toBe(coinsAfter);
        }
      }
    }
  });

  it('losing the newest save takes back the coins and the level together', async () => {
    const store = await clearedStore();
    const journey = await opened(store, 'first');
    const before = profileOf(journey);
    const saves = new Map(store.values);
    await change(journey, { type: 'upgrade', itemId: CASE });
    const [key, raw] = present([...store.values].find(([name, text]) => saves.get(name) !== text));
    store.values.set(key, raw.slice(0, -20));
    const again = await opened(store, 'second');
    expect(again.getState().problem).toEqual({ kind: 'recovered' });
    expect(profileOf(again)).toEqual(before);
    await change(again, { type: 'upgrade', itemId: CASE });
    expect(profileOf(await opened(store, 'third')).coins).toBe(90);
  });
});

describe('T14 around the end of a run', () => {
  it('pays a replay in better gear 50 coins, and gives the pencil case only once', async () => {
    const store = await clearedStore();
    const first = await opened(store, 'gear');
    await change(first, { type: 'wear', itemId: CASE });
    await change(first, { type: 'upgrade', itemId: CASE });
    let wins = 0;
    for (let seed = 1; seed <= 12; seed += 1) {
      const journey = await opened(store, `run${String(seed)}`, seed);
      const { coins } = profileOf(journey);
      await journey.start(CHAPTER_ID, 'companion.nam');
      expect(statsOfRun(runOf(journey))).toEqual([53, 15, 100]);
      await play(journey, { day8: 'study' });
      const { phase, reward } = runOf(journey);
      const isWon = phase.kind === 'finished' && phase.result === 'won';
      wins += isWon ? 1 : 0;
      expect(reward).toMatchObject(isWon ? { kind: 'replay_clear', coins: 50, itemId: null } : { kind: 'defeat' });
      expect(profileOf(journey).coins).toBe(coins + (reward?.coins ?? 0));
    }
    expect(wins).toBeGreaterThan(0);
    const { ledger, equipped } = profileOf(await opened(store, 'last'));
    expect(ledger.filter(({ itemId, kind }) => itemId === CASE && kind !== 'upgrade')).toHaveLength(1);
    expect(equipped.tool).toBe(CASE);
  });

  it('grants the first clear in starter gear, and buying at once changes only the coins shown', async () => {
    const store = memoryStore();
    const journey = await opened(store, 'first');
    await change(journey, { type: 'wear', itemId: PEN });
    await change(journey, { type: 'wear', itemId: 'item.canvas_shoes' });
    await journey.start(CHAPTER_ID, 'companion.nam');
    expect(statsOfRun(runOf(journey))).toEqual([45, 10, 102]);
    await play(journey, { day8: 'study' });
    const run = runOf(journey);
    expect(run.reward).toMatchObject({ kind: 'first_clear', coins: 150, itemId: CASE });
    const before = present(outcomeOf(CONTENT, profileOf(journey), run));
    await change(journey, { type: 'upgrade', itemId: CASE });
    expect(runOf(journey)).toEqual(run);
    const after = present(outcomeOf(CONTENT, profileOf(journey), run));
    expect({ ...after, rewards: after.rewards.slice(0, -1) }).toEqual({ ...before, rewards: before.rewards.slice(0, -1) });
    expect(profileOf(await opened(store, 'second'))).toEqual(profileOf(journey));
  });

  it('a late retry of the last step of the run does not pay it again after a purchase', async () => {
    const store = await clearedStore();
    const journey = await opened(store, 'first');
    await change(journey, { type: 'upgrade', itemId: PEN });
    const { run } = profileOf(journey);
    const { runId, journal } = present(run);
    const last = present(journal.at(-1));
    const session = sessionOn(store);
    await session.open();
    const again = await session.dispatch({
      type: 'play',
      command: {
        runId,
        commandId: last.commandId,
        expectedRevision: last.revision - 1,
        at: 1,
        action: present(last.action),
      },
    });
    expect(again).toMatchObject({ ok: true, value: { duplicate: true, profile: { coins: 90 } } });
  });
});

describe('T14 saves of every older version', () => {
  const ADDED: Record<number, readonly (keyof ProfileState)[]> = {
    1: ['attempts', 'student', 'lastEditId', 'equipped', 'habitId', 'lastGearId'],
    2: ['student', 'lastEditId', 'equipped', 'habitId', 'lastGearId'],
    3: ['student', 'lastEditId', 'equipped', 'habitId', 'lastGearId'],
    4: ['equipped', 'habitId', 'lastGearId'],
  };

  it.each([1, 2, 3, 4])('version %i keeps its run, coins and pencil case, and can buy', async (version) => {
    const store = await clearedStore();
    const journey = await opened(store, 'old');
    await journey.start(CHAPTER_ID, 'companion.lan');
    await play(journey, { day8: 'study' }, ({ phase }) => phase.kind === 'battle' && phase.battle.turn === 1);
    const before = profileOf(journey);
    for (const [key, raw] of store.values) {
      const body = JSON.parse(raw.slice(raw.indexOf('\n') + 1)) as Record<string, unknown>;
      const old = Object.fromEntries(
        Object.entries(body).filter(([name]) => !present(ADDED[version]).some((added) => added === name)),
      );
      store.values.set(key, encodeSnapshot(version, Number(raw.split(' ')[2]), old));
    }
    const originals = [...store.values.values()];
    const updated = await opened(store, 'new');
    expect(updated.getState()).toMatchObject({ status: 'ready', problem: null });
    expect(profileOf(updated)).toEqual(before);
    expect(originals).toContain(store.values.get('save.backup'));
    await change(updated, { type: 'wear', itemId: CASE });
    await change(updated, { type: 'upgrade', itemId: CASE });
    expect(runOf(updated)).toEqual(before.run);
    const again = await opened(store, 'again');
    expect(profileOf(again)).toMatchObject({ coins: 90, equipped: { pen: null, tool: CASE, shoes: null } });
    expect(bagOf(CONTENT, profileOf(again)).stats).toBe(shown([53, 15, 100]));
  });
});
