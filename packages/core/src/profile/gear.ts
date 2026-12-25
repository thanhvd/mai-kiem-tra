import type { BaseStats } from '../chapter/definition.ts';
import { err, ok } from '../result.ts';
import type { Result } from '../result.ts';
import type { ChangeGearCommand, GearSlots, LedgerEntry, ProfileError, ProfileResult, ProfileState } from './types.ts';

/*
 * What the student wears and has practised. A run copies the resulting stats when it starts, so
 * nothing here reaches a run that is already going. What was paid for is read from the ledger, never
 * stored a second time.
 */

/** Slot IDs are saved. Never rename one. */
export const GEAR_SLOTS = ['pen', 'tool', 'shoes'] as const;
export type GearSlot = (typeof GEAR_SLOTS)[number];

/** Whole numbers. A stat that is missing is not changed. */
export type StatBonus = { readonly [Stat in keyof BaseStats]?: number | undefined };

export interface GearItem {
  readonly id: string;
  readonly slot: GearSlot;
  /** Everybody has it from the start. Any other item has to be granted by a chapter. */
  readonly isStarter: boolean;
  readonly bonus: StatBonus;
  readonly bonusPerLevel: StatBonus;
}

/** The content catalog fits this shape. */
export interface GearData {
  readonly items: readonly GearItem[];
  /** Price of level 1, level 2, and so on. The same for every item. */
  readonly upgradePrices: readonly number[];
  /** Paid once. Changing to another habit afterwards is free. */
  readonly habitPrice: number;
  readonly habits: readonly { readonly id: string; readonly bonus: StatBonus }[];
}

/** One for each level of each item, so the ledger can never charge a level twice. */
export function upgradeId(itemId: string, level: number): string {
  return `upgrade:${itemId}:${String(level)}`;
}

export const HABIT_ID = 'habit';

export function isPurchase({ kind }: LedgerEntry): boolean {
  return kind === 'upgrade' || kind === 'habit';
}

export function gearLevel(ledger: readonly LedgerEntry[], itemId: string): number {
  return ledger.filter((entry) => entry.kind === 'upgrade' && entry.itemId === itemId).length;
}

export function ownsItem(ledger: readonly LedgerEntry[], { id, isStarter }: GearItem): boolean {
  return isStarter || ledger.some((entry) => entry.itemId === id && !isPurchase(entry));
}

/** Null when the item cannot get any better. */
export function upgradePrice({ upgradePrices }: GearData, level: number): number | null {
  return upgradePrices[level] ?? null;
}

function plus(stats: BaseStats, bonus: StatBonus, times = 1): BaseStats {
  return {
    maxHp: stats.maxHp + (bonus.maxHp ?? 0) * times,
    attack: stats.attack + (bonus.attack ?? 0) * times,
    critPercent: stats.critPercent + (bonus.critPercent ?? 0) * times,
  };
}

const NOTHING: BaseStats = { maxHp: 0, attack: 0, critPercent: 0 };

/** What the item gives at that level. */
export function itemStats(
  { bonus, bonusPerLevel }: Pick<GearItem, 'bonus' | 'bonusPerLevel'>,
  level: number,
): BaseStats {
  return plus(plus(NOTHING, bonus), bonusPerLevel, level);
}

/**
 * The stats a run would start with. An item that is unknown, not owned or in the wrong slot counts
 * for nothing, so an old or edited save can still start a run.
 */
export function statsWithGear(
  { items, habits }: GearData,
  base: BaseStats,
  { ledger, equipped, habitId }: Pick<ProfileState, 'ledger' | 'equipped' | 'habitId'>,
): BaseStats {
  const worn = GEAR_SLOTS.flatMap((slot) =>
    items.filter((item) => item.id === equipped[slot] && item.slot === slot && ownsItem(ledger, item)),
  );
  const habit = habits.find(({ id }) => id === habitId);
  const total = worn.reduce(
    (stats, item) => plus(stats, itemStats(item, gearLevel(ledger, item.id))),
    plus(base, habit?.bonus ?? {}),
  );
  return { ...total, critPercent: Math.min(100, total.critPercent) };
}

/** Wears, upgrades or practises. A price is taken in the same step as what it pays for. */
export function changeGear(
  data: GearData,
  profile: ProfileState,
  command: ChangeGearCommand,
): Result<ProfileResult, ProfileError> {
  const { commandId, expectedRevision, at, change } = command;
  if (isKnownGearCommand(profile, commandId)) {
    return ok({ profile, events: [], duplicate: true });
  }
  if (commandId === '' || !Number.isFinite(at)) {
    return err({ code: 'invalid_command', detail: commandId === '' ? 'commandId' : 'at' });
  }
  if (profile.revision !== expectedRevision) {
    return err({ code: 'stale_revision', detail: commandId });
  }
  const { ledger, equipped, habitId } = profile;
  const accept = (changes: Partial<ProfileState>): Result<ProfileResult, ProfileError> =>
    ok({
      profile: { ...profile, ...changes, revision: profile.revision + 1, lastGearId: commandId },
      events: [],
      duplicate: false,
    });
  const buy = (
    price: number,
    entry: Pick<LedgerEntry, 'operationId' | 'kind' | 'itemId'>,
    changes: Partial<ProfileState> = {},
  ) => {
    if (profile.coins < price) {
      return err({ code: 'not_enough_coins', detail: entry.operationId } as const);
    }
    return accept({
      ...changes,
      coins: profile.coins - price,
      ledger: [...ledger, { ...entry, delta: -price, sourceId: commandId, createdAt: at }],
    });
  };

  if (change.type === 'choose_habit') {
    if (!data.habits.some(({ id }) => id === change.habitId)) {
      return err({ code: 'unknown_gear', detail: change.habitId });
    }
    return habitId === null
      ? buy(data.habitPrice, { operationId: HABIT_ID, kind: 'habit', itemId: null }, { habitId: change.habitId })
      : accept({ habitId: change.habitId });
  }
  if (change.type === 'take_off') {
    return accept({ equipped: { ...equipped, [change.slot]: null } satisfies GearSlots });
  }
  const item = data.items.find(({ id }) => id === change.itemId);
  if (!item || !ownsItem(ledger, item)) {
    return err({ code: 'unknown_gear', detail: change.itemId });
  }
  if (change.type === 'wear') {
    return accept({ equipped: { ...equipped, [item.slot]: item.id } satisfies GearSlots });
  }
  const level = gearLevel(ledger, item.id);
  const price = upgradePrice(data, level);
  return price === null
    ? err({ code: 'max_level', detail: item.id })
    : buy(price, { operationId: upgradeId(item.id, level + 1), kind: 'upgrade', itemId: item.id });
}

/** The last change, or any purchase ever made: that one is known by its ledger entry. */
export function isKnownGearCommand({ lastGearId, ledger }: ProfileState, commandId: string): boolean {
  return (
    lastGearId === commandId ||
    ledger.some((entry) => isPurchase(entry) && entry.sourceId === commandId)
  );
}
