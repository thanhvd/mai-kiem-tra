/*
 * T14 through the journey session, the real save and what the bag shows, without a screen. Storage is
 * a Map, and every new session on it is one more start of the game.
 */
import type { GearChange, ProfileState } from '@mkt/core';
import { createProfileSession, decodeSnapshot, encodeSnapshot, PROFILE_FORMAT } from '@mkt/platform';
import type { KeyValueStore } from '@mkt/platform';
import { describe, expect, it } from 'vitest';
import { bagOf } from '../../apps/game/src/bag/bag.ts';
import { CHAPTER_ID, runContextOf } from '../../apps/game/src/journey/chapter.ts';
import type { JourneySession } from '../../apps/game/src/journey/journey-session.ts';
import { CONTENT, journeyOn, memoryStore, play, runOf } from './support.ts';
import type { MemoryStore } from './support.ts';

const PLAYER = { day8: 'study' } as const;
const PEN = 'item.ballpoint_pen';
const CASE = 'item.rare_pencil_case';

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

const change = (journey: JourneySession, wanted: GearChange) =>
  journey.changeGear(wanted, profileOf(journey).revision);

/** Chapter 3 is cleared: 150 coins and the pencil case. */
async function cleared(store = memoryStore()): Promise<{ store: MemoryStore; journey: JourneySession }> {
  const journey = await opened(store, 'first');
  await journey.start(CHAPTER_ID, 'companion.nam');
  await play(journey, PLAYER);
  expect(profileOf(journey).coins).toBe(150);
  return { store, journey };
}

const itemIn = (profile: ProfileState, id: string) =>
  bagOf(CONTENT, profile)
    .slots.flatMap(({ items }) => items)
    .find((item) => item.id === id);

describe('T14-A comparing, then upgrading', () => {
  it('shows what will change, takes the coins once and is still there after a restart', async () => {
    const { store, journey } = await cleared();
    expect(bagOf(CONTENT, profileOf(journey)).stats).toBe('Kiến thức 44, Chí mạng 10%, Tinh thần 100');
    expect(itemIn(profileOf(journey), CASE)).toEqual({
      id: CASE,
      name: 'Hộp bút hiếm',
      slot: 'tool',
      level: 0,
      worn: false,
      gives: '+8 kiến thức, +5 điểm phần trăm chí mạng',
      ifWorn: 'Nếu mang: Kiến thức 44 → 52, Chí mạng 10% → 15%',
      lockedText: null,
      upgrade: { price: 60, missing: 0, text: 'Nếu nâng và mang: Kiến thức 44 → 53, Chí mạng 10% → 15%' },
    });

    await change(journey, { type: 'wear', itemId: CASE });
    await change(journey, { type: 'upgrade', itemId: CASE });
    const saved = profileOf(await opened(store, 'second'));
    expect(saved).toEqual(profileOf(journey));
    expect(saved.coins).toBe(90);
    expect(bagOf(CONTENT, saved).stats).toBe('Kiến thức 53, Chí mạng 15%, Tinh thần 100');
    expect(itemIn(saved, CASE)).toMatchObject({
      level: 1,
      worn: true,
      ifWorn: null,
      upgrade: { price: 120, missing: 30, text: 'Nếu nâng: Kiến thức 53 → 54' },
    });
  });

  it('counts what is lost with the item that has to make room', async () => {
    const { journey } = await cleared();
    await change(journey, { type: 'wear', itemId: PEN });
    expect(itemIn(profileOf(journey), 'item.mechanical_pencil')).toMatchObject({
      ifWorn: 'Nếu mang: Kiến thức 45 → 44, Chí mạng 10% → 15%',
      upgrade: { text: 'Nếu nâng và mang: Kiến thức 45 → 44, Chí mạng 10% → 16%' },
    });
  });

  it('takes the coins once when the same purchase arrives a hundred times', async () => {
    const { store } = await cleared();
    const session = createProfileSession({
      store,
      contextFor: (chapterId, version) => runContextOf(CONTENT, chapterId, version),
      gear: CONTENT.catalog,
      newProfileId: () => 'unused',
    });
    await session.open();
    const command = {
      type: 'change_gear',
      commandId: 'buy',
      expectedRevision: session.getProfile()?.revision ?? -1,
      at: 5,
      change: { type: 'upgrade', itemId: PEN },
    } as const;
    const results = await Promise.all(Array.from({ length: 100 }, () => session.dispatch(command)));
    expect(results.filter((result) => result.ok && !result.value.duplicate)).toHaveLength(1);
    expect(results.every(({ ok }) => ok)).toBe(true);
    expect(profileOf(await opened(store, 'second'))).toMatchObject({ coins: 90, ledger: [{}, { delta: -60 }] });
  });

  it.each(['before', 'after'] as const)('is paid once when the device fails %s the write', async (when) => {
    const { store, journey } = await cleared();
    const before = profileOf(journey);
    store.failure = { when, code: 'storage_full' };
    await change(journey, { type: 'upgrade', itemId: PEN });
    expect(journey.getState().problem).toEqual({ kind: 'save', code: 'storage_full' });
    expect(profileOf(journey)).toEqual(before);
    // Nothing else gets in between.
    await change(journey, { type: 'upgrade', itemId: CASE });
    store.failure = null;
    await journey.retry();
    expect(journey.getState().problem).toBeNull();
    const saved = profileOf(await opened(store, 'second'));
    expect([saved.coins, saved.revision, saved.ledger.length]).toEqual([90, before.revision + 1, 2]);
  });
});

describe('T14-B purchases and changes that must not happen', () => {
  it('says how much is missing, and a purchase sent anyway writes nothing', async () => {
    const store = memoryStore();
    const journey = await opened(store, 'first');
    expect(itemIn(profileOf(journey), PEN)?.upgrade).toMatchObject({ price: 60, missing: 60 });
    expect(itemIn(profileOf(journey), CASE)).toMatchObject({
      lockedText: 'Nhận khi qua Chương 3: Bí ẩn hộp bút',
      ifWorn: null,
      upgrade: null,
    });
    await change(journey, { type: 'wear', itemId: PEN });
    const saves = new Map(store.values);
    const before = profileOf(journey);
    for (const [wanted, code] of [
      [{ type: 'upgrade', itemId: PEN }, 'not_enough_coins'],
      [{ type: 'choose_habit', habitId: 'habit.early_sleep' }, 'not_enough_coins'],
      [{ type: 'wear', itemId: CASE }, 'unknown_gear'],
    ] as const) {
      await change(journey, wanted);
      expect(journey.getState().problem).toEqual({ kind: 'refused', code });
      expect(profileOf(journey)).toEqual(before);
    }
    expect(store.values).toEqual(saves);
  });

  it('does not spend the same coins in two tabs', async () => {
    const { store, journey } = await cleared();
    const other = await opened(store, 'other');
    await change(journey, { type: 'choose_habit', habitId: 'habit.early_sleep' });
    await change(other, { type: 'upgrade', itemId: PEN });
    expect(other.getState().problem).toEqual({ kind: 'moved' });
    expect(profileOf(other)).toEqual(profileOf(journey));
    expect(profileOf(other)).toMatchObject({ coins: 70, habitId: 'habit.early_sleep' });
    expect(itemIn(profileOf(other), PEN)?.level).toBe(0);
  });

  it('notices another history with the same revision, after damaged data', async () => {
    const { store, journey: one } = await cleared();
    await one.start(CHAPTER_ID, 'companion.nam');
    await change(one, { type: 'wear', itemId: PEN });
    const newest = `"revision":${String(profileOf(one).revision)},`;
    const [slot] = [...store.values].find(([, raw]) => raw.includes(newest)) ?? [''];
    expect(slot).not.toBe('');
    store.values.set(slot, 'damaged');
    const two = await opened(store, 'two');
    expect(two.getState().problem).toEqual({ kind: 'recovered' });
    await change(two, { type: 'wear', itemId: CASE });
    expect(profileOf(two).revision).toBe(profileOf(one).revision);

    // The run is the same in both. Only the gear tells them apart.
    const { revision } = runOf(one);
    await one.act({ type: 'continue' }, revision);
    expect(one.getState().problem).toEqual({ kind: 'moved' });
    expect(profileOf(one)).toEqual(profileOf(two));
  });

  it('changes nothing in the run that is going on, and it ends as it would have', async () => {
    const plain = await cleared();
    const geared = await cleared();
    for (const { journey } of [plain, geared]) {
      await journey.start(CHAPTER_ID, 'companion.lan');
      await play(journey, PLAYER, ({ phase }) => phase.kind === 'battle' && phase.battle.turn === 1);
    }
    const before = runOf(geared.journey);
    await change(geared.journey, { type: 'wear', itemId: CASE });
    await change(geared.journey, { type: 'upgrade', itemId: CASE });
    await change(geared.journey, { type: 'wear', itemId: 'item.canvas_shoes' });
    expect(runOf(geared.journey)).toEqual(before);
    // Also after a restart in the middle of the battle.
    const reopened = await opened(geared.store, 'second');
    expect(runOf(reopened)).toEqual(before);

    const facts = ({ day, hp, maxHp, attack, critPercent, rng, phase }: ReturnType<typeof runOf>) => ({
      day,
      hp,
      maxHp,
      attack,
      critPercent,
      rng,
      phase,
    });
    const expected = await play(plain.journey, PLAYER);
    const actual = await play(reopened, PLAYER);
    expect(actual.map(facts)).toEqual(expected.map(facts));

    await reopened.start(CHAPTER_ID, 'companion.lan');
    expect(runOf(reopened)).toMatchObject({ maxHp: 102, attack: 53, critPercent: 15 });
  });
});

describe('T14 the save format', () => {
  it('opens a save of version 4 with nothing worn and everything that was in it', async () => {
    const { journey } = await cleared();
    const { equipped, habitId, lastGearId, ...version4 } = profileOf(journey);
    expect([equipped, habitId, lastGearId]).toEqual([{ pen: null, tool: null, shoes: null }, null, null]);
    expect(decodeSnapshot(encodeSnapshot(4, 9, version4), PROFILE_FORMAT)).toEqual({
      ok: true,
      value: { ...version4, equipped, habitId, lastGearId },
    });
  });

  it('refuses a level that nobody paid for', async () => {
    const { journey } = await cleared();
    await change(journey, { type: 'upgrade', itemId: PEN });
    const good = profileOf(journey);
    const through = (profile: unknown) => decodeSnapshot(encodeSnapshot(PROFILE_FORMAT.version, 1, profile), PROFILE_FORMAT);
    expect(through(good)).toEqual({ ok: true, value: good });
    const [clear, bought] = good.ledger;
    for (const wrong of [
      { ...good, coins: 150 },
      { ...good, coins: 150, ledger: [clear, { ...bought, delta: 0 }] },
      { ...good, habitId: 'habit.early_sleep' },
      { ...good, equipped: { pen: PEN } },
    ]) {
      expect(through(wrong)).toEqual({ ok: false, error: { code: 'invalid_data' } });
    }
  });
});
