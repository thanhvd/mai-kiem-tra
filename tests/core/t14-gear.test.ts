/* T14 with the real catalog. The prices and bonuses expected here are typed in, not read from it. */
import {
  applyProfileCommand,
  changeGear,
  createProfile,
  findProfileProblem,
  gearLevel,
  statsWithGear,
} from '@mkt/core';
import type { ChangeGearCommand, GearChange, LedgerEntry, ProfileError, ProfileState } from '@mkt/core';
import { describe, expect, it } from 'vitest';
import { CHAPTER, deepFreeze, GEAR, REAL_CONTEXT } from './support.ts';

const BASE = { maxHp: 100, attack: 44, critPercent: 10 };
const PEN = 'item.ballpoint_pen';
const RULER = 'item.ruler';
const CASE = 'item.rare_pencil_case';
const SHOES = 'item.canvas_shoes';

/** Cleared chapters that paid this much. Only the first one gives the pencil case. */
function withCoins(...rewards: readonly number[]): ProfileState {
  const ledger = rewards.map(
    (delta, index): LedgerEntry => ({
      operationId: index === 0 ? 'first_clear:c3' : `replay_clear:run-${String(index)}`,
      kind: index === 0 ? 'first_clear' : 'replay_clear',
      delta,
      itemId: index === 0 ? CASE : null,
      sourceId: `run-${String(index)}`,
      createdAt: 1,
    }),
  );
  const coins = rewards.reduce((sum, delta) => sum + delta, 0);
  return deepFreeze({ ...createProfile('profile'), revision: 9, coins, ledger });
}

const commandOf = (profile: ProfileState, change: GearChange): ChangeGearCommand => ({
  type: 'change_gear',
  commandId: `gear-${String(profile.revision)}`,
  expectedRevision: profile.revision,
  at: 77,
  change,
});

/** The profile after the changes. Every one of them must be accepted, and be able to go into a save. */
function after(start: ProfileState, ...changes: readonly GearChange[]): ProfileState {
  return changes.reduce((profile, change) => {
    const result = changeGear(GEAR, profile, commandOf(profile, change));
    if (!result.ok) {
      throw new Error(`${change.type}: ${result.error.code}`);
    }
    expect(result.value.duplicate).toBe(false);
    expect(result.value.profile.revision).toBe(profile.revision + 1);
    expect(findProfileProblem(result.value.profile)).toBeNull();
    return deepFreeze(result.value.profile);
  }, start);
}

const refusal = (profile: ProfileState, change: GearChange): ProfileError['code'] | 'accepted' => {
  const result = changeGear(GEAR, profile, commandOf(profile, change));
  return result.ok ? 'accepted' : result.error.code;
};

const upgrade = (itemId: string): GearChange => ({ type: 'upgrade', itemId });
const wear = (itemId: string): GearChange => ({ type: 'wear', itemId });
const habit = (habitId: string): GearChange => ({ type: 'choose_habit', habitId });
const statsOf = (profile: ProfileState) => statsWithGear(GEAR, BASE, profile);

describe('T14 the data', () => {
  it('has six items, two for each slot, two levels and two habits at the prices of plan section 07', () => {
    expect(GEAR.items.map(({ slot }) => slot).sort()).toEqual(['pen', 'pen', 'shoes', 'shoes', 'tool', 'tool']);
    expect(GEAR.upgradePrices).toEqual([60, 120]);
    expect([GEAR.habitPrice, GEAR.habits.length]).toEqual([80, 2]);
    expect(CHAPTER.baseStats).toEqual(BASE);
  });

  it('gives every item that is not there from the start in a chapter', () => {
    expect(GEAR.items.filter(({ isStarter }) => !isStarter).map(({ id }) => id)).toEqual([
      CHAPTER.rewards.firstClearItemId,
    ]);
  });
});

describe('T14-A an upgrade', () => {
  it('takes its price once and raises the level by one', () => {
    const start = after(withCoins(150, 50), wear(CASE));
    expect(statsOf(start)).toEqual({ maxHp: 100, attack: 52, critPercent: 15 });
    const one = after(start, upgrade(CASE));
    expect([one.coins, gearLevel(one.ledger, CASE), statsOf(one).attack]).toEqual([140, 1, 53]);
    expect(one.ledger.at(-1)).toEqual({
      operationId: 'upgrade:item.rare_pencil_case:1',
      kind: 'upgrade',
      delta: -60,
      itemId: CASE,
      sourceId: 'gear-10',
      createdAt: 77,
    });
    const two = after(one, upgrade(CASE));
    expect([two.coins, gearLevel(two.ledger, CASE), statsOf(two).attack]).toEqual([20, 2, 54]);
    expect(refusal(withCoinsLeft(two, 1000), upgrade(CASE))).toBe('max_level');
  });

  it('is paid once when it is sent a hundred times, also after other changes', () => {
    const start = withCoins(150);
    const command = commandOf(start, upgrade(PEN));
    const once = after(start, upgrade(PEN));
    const later = after(once, wear(PEN), wear(RULER));
    for (const profile of [once, later]) {
      for (let sent = 0; sent < 100; sent += 1) {
        expect(changeGear(GEAR, profile, command)).toEqual({
          ok: true,
          value: { profile, events: [], duplicate: true },
        });
      }
    }
    expect(later.coins).toBe(90);
  });

  it('raises an item that is not worn without a change of the stats', () => {
    const bought = after(withCoins(150), upgrade(SHOES));
    expect(statsOf(bought)).toEqual(BASE);
    expect(statsOf(after(bought, wear(SHOES))).maxHp).toBe(103);
  });
});

describe('T14 slots and habits', () => {
  it('has one item in each slot and adds all three', () => {
    const profile = after(withCoins(150), wear(RULER), wear(CASE), wear(PEN), wear('item.plastic_sandals'));
    expect(profile.equipped).toEqual({ pen: PEN, tool: CASE, shoes: 'item.plastic_sandals' });
    expect(statsOf(profile)).toEqual({ maxHp: 100, attack: 53, critPercent: 17 });
    expect(statsOf(after(profile, { type: 'take_off', slot: 'tool' }))).toEqual({
      maxHp: 100,
      attack: 45,
      critPercent: 12,
    });
    expect(profile.coins).toBe(150);
  });

  it('is paid for the first habit only, and has one at a time', () => {
    const first = after(withCoins(150), habit('habit.early_sleep'));
    expect([first.coins, statsOf(first)]).toEqual([70, { ...BASE, maxHp: 102 }]);
    const second = after(first, habit('habit.nightly_review'));
    expect([second.coins, statsOf(second)]).toEqual([70, { ...BASE, attack: 45 }]);
    expect(second.ledger.filter(({ kind }) => kind === 'habit')).toHaveLength(1);
  });

  it('counts an item that is unknown, not owned or in the wrong slot for nothing', () => {
    const profile = createProfile('profile');
    for (const equipped of [
      { pen: 'item.gone', tool: null, shoes: null },
      { pen: null, tool: CASE, shoes: null },
      { pen: SHOES, tool: null, shoes: null },
    ]) {
      expect(statsOf({ ...profile, equipped, habitId: 'habit.gone' })).toEqual(BASE);
    }
  });

  it('never goes above a chance of 100 percent', () => {
    const profile = after(withCoins(150), wear('item.mechanical_pencil'));
    expect(statsWithGear(GEAR, { ...BASE, critPercent: 98 }, profile).critPercent).toBe(100);
  });
});

/** More money without a history that a save would need. */
const withCoinsLeft = (profile: ProfileState, coins: number): ProfileState => ({ ...profile, coins });

describe('T14-B what is refused leaves no trace', () => {
  it.each<[string, ProfileState, GearChange, ProfileError['code']]>([
    ['one coin short of level 1', withCoins(59), upgrade(PEN), 'not_enough_coins'],
    ['one coin short of level 2', after(withCoins(179), upgrade(PEN)), upgrade(PEN), 'not_enough_coins'],
    ['one coin short of a habit', withCoins(79), habit('habit.early_sleep'), 'not_enough_coins'],
    ['no coins at all', createProfile('profile'), upgrade(PEN), 'not_enough_coins'],
    ['an item not received yet', createProfile('profile'), wear(CASE), 'unknown_gear'],
    ['an upgrade of one', withCoinsLeft(createProfile('profile'), 500), upgrade(CASE), 'unknown_gear'],
    ['an unknown item', withCoins(150), wear('item.gone'), 'unknown_gear'],
    ['an unknown habit', withCoins(150), habit('habit.gone'), 'unknown_gear'],
  ])('%s', (_name, profile, change, code) => {
    const before = JSON.stringify(profile);
    expect(refusal(profile, change)).toBe(code);
    expect(JSON.stringify(profile)).toBe(before);
  });

  it('exactly enough coins are enough', () => {
    expect(after(withCoins(60), upgrade(PEN)).coins).toBe(0);
    expect(after(withCoins(80), habit('habit.early_sleep')).coins).toBe(0);
  });

  it('a command for an older state, or without an ID or a time', () => {
    const profile = withCoins(150);
    const command = commandOf(profile, upgrade(PEN));
    for (const [changes, code] of [
      [{ expectedRevision: 8 }, 'stale_revision'],
      [{ commandId: '' }, 'invalid_command'],
      [{ at: Number.NaN }, 'invalid_command'],
    ] as const) {
      expect(changeGear(GEAR, profile, { ...command, ...changes })).toMatchObject({ ok: false, error: { code } });
    }
  });
});

describe('T14-B a run that is going on', () => {
  const start = (profile: ProfileState, id: string): ProfileState => {
    const result = applyProfileCommand(
      REAL_CONTEXT,
      profile,
      {
        type: 'start_run',
        commandId: `start-${id}`,
        expectedRevision: profile.revision,
        at: 1,
        runId: id,
        chapterId: 'c3',
        seed: 1,
        companionId: 'companion.lan',
      },
      GEAR,
    );
    if (!result.ok) {
      throw new Error(result.error.code);
    }
    return result.value.profile;
  };

  it('keeps every number it started with. The next run has the new ones', () => {
    const running = start(after(withCoins(250), wear(PEN)), 'one');
    expect(running.run).toMatchObject({ hp: 100, maxHp: 100, attack: 45, critPercent: 10 });
    const changed = after(
      running,
      wear(CASE),
      upgrade(CASE),
      wear(SHOES),
      { type: 'take_off', slot: 'pen' },
      habit('habit.early_sleep'),
    );
    expect(changed.run).toEqual(running.run);
    expect(changed.coins).toBe(110);

    const abandoned = applyProfileCommand(
      REAL_CONTEXT,
      changed,
      {
        type: 'play',
        command: { runId: 'one', commandId: 'leave', expectedRevision: 0, at: 2, action: { type: 'abandon_run' } },
      },
      GEAR,
    );
    if (!abandoned.ok) {
      throw new Error(abandoned.error.code);
    }
    expect(start(abandoned.value.profile, 'two').run).toMatchObject({
      hp: 104,
      maxHp: 104,
      attack: 53,
      critPercent: 15,
    });
  });
});

describe('T14 a save that was tampered with', () => {
  const good = after(withCoins(250), upgrade(PEN), habit('habit.early_sleep'));
  const last = (changes: Partial<LedgerEntry>, coins = good.coins): ProfileState => ({
    ...good,
    coins,
    ledger: [...good.ledger.slice(0, 2), { ...good.ledger[1], ...changes } as LedgerEntry, ...good.ledger.slice(2)],
  });
  it.each<[string, ProfileState]>([
    ['an upgrade that gave coins', last({ operationId: 'upgrade:item.ruler:1', itemId: RULER, delta: 60 }, 170)],
    ['an upgrade for nothing', last({ operationId: 'upgrade:item.ruler:1', itemId: RULER, delta: 0 })],
    ['the same level twice', last({}, 50)],
    ['a level that was skipped', last({ operationId: `upgrade:${PEN}:3` }, 50)],
    ['a level of another item', last({ operationId: `upgrade:${PEN}:2`, itemId: RULER }, 50)],
    ['a habit that was not paid for', { ...createProfile('profile'), revision: 1, habitId: 'habit.early_sleep' }],
    ['a paid habit that is gone', { ...good, habitId: null }],
    ['a change before the first command', { ...createProfile('profile'), lastGearId: 'gear' }],
    [
      'coins spent before they were earned',
      { ...good, ledger: [...good.ledger.slice(1), ...good.ledger.slice(0, 1)] },
    ],
  ])('%s', (_name, profile) => {
    expect(findProfileProblem(good)).toBeNull();
    expect(findProfileProblem(profile)).not.toBeNull();
  });
});
