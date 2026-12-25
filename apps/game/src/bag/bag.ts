import type { GameContent } from '@mkt/content';
import { GEAR_SLOTS, gearLevel, itemStats, ownsItem, statsWithGear, upgradePrice } from '@mkt/core';
import type { BaseStats, GearItem, GearSlot, LedgerEntry, ProfileState } from '@mkt/core';
import { CHAPTER_ID, chapterOf, messageOf, nameOf } from '../journey/chapter.ts';
import { BAG } from '../strings.ts';

/* What the bag shows. Every number is worked out by the rules core uses to start a run. */

const STATS = Object.keys(BAG.stats) as (keyof BaseStats)[];

const valueText = (stat: keyof BaseStats, value: number) => `${String(value)}${BAG.value[stat]}`;

/** "Kiến thức 44, Chí mạng 10%, Tinh thần 100". */
export function statsText(stats: BaseStats): string {
  return STATS.map((stat) => `${BAG.stats[stat]} ${valueText(stat, stats[stat])}`).join(', ');
}

/** "+8 kiến thức, +5 điểm phần trăm chí mạng". Leaves out what is not given. */
function bonusText(bonus: BaseStats): string {
  return STATS.filter((stat) => bonus[stat] !== 0)
    .map((stat) => BAG.bonus[stat](bonus[stat]))
    .join(', ');
}

/** "Kiến thức 44 → 45". Only what is different. */
function changeText(before: BaseStats, after: BaseStats): string {
  const changes = STATS.filter((stat) => before[stat] !== after[stat]).map(
    (stat) => `${BAG.stats[stat]} ${valueText(stat, before[stat])} → ${valueText(stat, after[stat])}`,
  );
  return changes.length === 0 ? BAG.sameStats : changes.join(', ');
}

export interface Purchase {
  readonly price: number;
  /** Coins still needed. Zero when it can be bought. */
  readonly missing: number;
}

export interface BagItem {
  readonly id: string;
  readonly name: string;
  readonly slot: GearSlot;
  readonly level: number;
  readonly worn: boolean;
  readonly gives: string;
  /** Null when it is worn already. */
  readonly ifWorn: string | null;
  /** Where it comes from. Null when it is owned. */
  readonly lockedText: string | null;
  /** Null at the last level, or when it is not owned. `text` compares the student, as `ifWorn` does. */
  readonly upgrade: (Purchase & { readonly text: string }) | null;
}

export interface BagHabit {
  readonly id: string;
  readonly name: string;
  readonly practised: boolean;
  readonly gives: string;
  readonly ifChosen: string | null;
}

export interface Bag {
  /** With what is worn now, at the start of the next run. */
  readonly stats: string;
  readonly maxLevel: number;
  readonly slots: readonly { readonly slot: GearSlot; readonly items: readonly BagItem[] }[];
  readonly habits: readonly BagHabit[];
  /** Null once a habit was paid for. */
  readonly habitPurchase: Purchase | null;
}

function sourceText(content: GameContent, itemId: string): string {
  const chapter = content.chapters.find(({ rewards }) => rewards.firstClearItemId === itemId);
  // Chapter IDs are "c" and the number.
  return chapter ? BAG.locked(chapter.id.slice(1), messageOf(content, chapter.titleKey)) : '';
}

export function bagOf(content: GameContent, profile: ProfileState): Bag {
  const { catalog } = content;
  const { coins, ledger, equipped, habitId } = profile;
  const { baseStats } = chapterOf(content, CHAPTER_ID);
  const statsOf = (changes: Partial<ProfileState>) => statsWithGear(catalog, baseStats, { ...profile, ...changes });
  const now = statsOf({});
  const purchase = (price: number): Purchase => ({ price, missing: Math.max(0, price - coins) });

  const bagItem = (item: GearItem): BagItem => {
    const { id, slot } = item;
    const level = gearLevel(ledger, id);
    const owned = ownsItem(ledger, item);
    const worn = owned && equipped[slot] === id;
    const price = owned ? upgradePrice(catalog, level) : null;
    const wearing = { equipped: { ...equipped, [slot]: id } };
    const nextLevel: LedgerEntry = {
      operationId: '',
      kind: 'upgrade',
      delta: 0,
      itemId: id,
      sourceId: '',
      createdAt: 0,
    };
    const upgraded = changeText(now, statsOf({ ...wearing, ledger: [...ledger, nextLevel] }));
    return {
      id,
      name: nameOf(content, 'items', id),
      slot,
      level,
      worn,
      gives: bonusText(itemStats(item, level)),
      ifWorn: owned && !worn ? BAG.ifWorn(changeText(now, statsOf(wearing))) : null,
      lockedText: owned ? null : sourceText(content, id),
      upgrade:
        price === null
          ? null
          : { ...purchase(price), text: worn ? BAG.ifUpgraded(upgraded) : BAG.ifUpgradedAndWorn(upgraded) },
    };
  };

  return {
    stats: statsText(now),
    maxLevel: catalog.upgradePrices.length,
    slots: GEAR_SLOTS.map((slot) => ({
      slot,
      items: catalog.items.filter((item) => item.slot === slot).map(bagItem),
    })),
    habits: catalog.habits.map(({ id, bonus }) => ({
      id,
      name: nameOf(content, 'habits', id),
      practised: habitId === id,
      gives: bonusText(itemStats({ bonus, bonusPerLevel: {} }, 0)),
      ifChosen: habitId === id ? null : changeText(now, statsOf({ habitId: id })),
    })),
    habitPurchase: habitId === null ? purchase(catalog.habitPrice) : null,
  };
}
