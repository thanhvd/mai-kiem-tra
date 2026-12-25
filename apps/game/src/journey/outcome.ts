import type { GameContent } from '@mkt/content';
import type { CombatEffect, ProfileState, RunEvent, RunState } from '@mkt/core';
import { OUTCOME } from '../strings.ts';
import { chapterOf, nameOf } from './chapter.ts';
import { combatText } from './describe.ts';

type BattleEnd = Extract<RunEvent, { type: 'battle_ended' }>;
type Hit = Extract<RunEvent, { type: 'enemy_damaged' }>;

export interface Outcome {
  readonly title: string;
  /** Why it ended this way. */
  readonly reasons: readonly string[];
  readonly rewards: readonly string[];
  /** What the player brought to the last battle, with what it really did there where that is known. */
  readonly helpers: readonly { readonly id: string; readonly name: string; readonly text: string }[];
  /** What to try next time. Only after losing. */
  readonly tips: readonly string[];
}

const ATTACK: readonly CombatEffect['type'][] = ['extra_hit', 'add_crit', 'add_attack', 'increase_attack'];
const DEFENCE: readonly CombatEffect['type'][] = ['reduce_damage', 'heal_at_battle_start', 'heal_at_turn_start'];

/** From the start of the last battle to the end of the run. */
function lastBattleOf({ journal }: RunState): readonly RunEvent[] {
  const events = journal.flatMap((entry) => entry.events);
  return events.slice(events.map(({ type }) => type).lastIndexOf('battle_started') + 1);
}

/** Damage that reached the enemy: the last hit may be worth more than what was left. */
function dealtBy(battle: readonly RunEvent[], maxHp: number): readonly (Hit & { readonly dealt: number })[] {
  let enemyHp = maxHp;
  return battle.flatMap((event) => {
    if (event.type !== 'enemy_damaged') {
      return [];
    }
    const dealt = enemyHp - event.enemyHp;
    enemyHp = event.enemyHp;
    return [{ ...event, dealt }];
  });
}

function helpersOf(content: GameContent, run: RunState, battle: readonly RunEvent[], enemyHp: number): Outcome['helpers'] {
  const { catalog } = content;
  const hits = dealtBy(battle, enemyHp);
  const sum = (by: Hit['by']) => hits.filter((hit) => hit.by === by).reduce((total, { dealt }) => total + dealt, 0);
  /** Null for effects that leave no trace of their own in the battle. */
  const measured = (effect: CombatEffect, sourceId: string): string | null => {
    switch (effect.type) {
      case 'extra_hit':
        return OUTCOME.extraHits(hits.filter(({ by }) => by === 'extra_hit').length, sum('extra_hit'));
      case 'counter':
        return OUTCOME.counters(sum('counter'));
      case 'add_crit':
        return OUTCOME.criticals(hits.filter(({ critical }) => critical).length);
      case 'heal_at_battle_start':
      case 'heal_at_turn_start':
        return OUTCOME.healed(
          battle.reduce(
            (total, event) =>
              event.type === 'student_healed' && event.sourceId === sourceId ? total + event.amount : total,
            0,
          ),
        );
      case 'reduce_damage':
      case 'add_attack':
      case 'increase_attack':
        return null;
    }
  };
  const held = (['skills', 'companions'] as const).flatMap((group) => {
    const ids = group === 'skills' ? [...run.mainSkillIds, ...run.supportSkillIds] : [run.companionId ?? ''];
    return catalog[group].flatMap(({ id, combatEffects }) => {
      if (!ids.includes(id) || combatEffects.length === 0) {
        return [];
      }
      const numbers = combatEffects.flatMap((effect) => measured(effect, id) ?? []);
      return [{ id, name: nameOf(content, group, id), text: [combatText(content, group, id), ...numbers].join(' ') }];
    });
  });
  const pierced = hits.filter(({ brokeArmor }) => brokeArmor).length;
  const milk = battle.find((event) => event.type === 'student_revived');
  return [
    ...held,
    ...(milk ? [{ id: 'milk', name: OUTCOME.milk, text: OUTCOME.healed(milk.hp) }] : []),
    ...(pierced > 0 ? [{ id: 'english', name: OUTCOME.english, text: OUTCOME.pierced(pierced) }] : []),
  ];
}

interface Helper {
  readonly id: string;
  readonly combatEffects: readonly CombatEffect[];
}

/**
 * One change for the next run. By the table in section 05 of the plan a main skill and a companion
 * do best when one hits harder and the other protects, so a pair of the same kind is told to take the
 * other companion, whatever it lost by. Never both: changing the two at once ends in the same kind again.
 */
function tipOf(content: GameContent, run: RunState, reason: Exclude<BattleEnd['outcome'], 'won'>): string {
  const { companions, skills } = content.catalog;
  const isOf = (kind: typeof ATTACK) => (helper: Helper) => helper.combatEffects.some(({ type }) => kind.includes(type));
  const missing = reason === 'out_of_turns' ? ATTACK : DEFENCE;
  const main = skills.find(({ id }) => run.mainSkillIds.includes(id));
  // Lost before the choice of a main skill, only the reason says what was missing.
  const wanted = main ? (isOf(ATTACK)(main) ? DEFENCE : ATTACK) : missing;
  const current = companions.find(({ id }) => id === run.companionId);
  const companion = current && isOf(wanted)(current) ? undefined : companions.find(isOf(wanted));
  if (companion) {
    return OUTCOME.tryCompanion(
      nameOf(content, 'companions', companion.id),
      combatText(content, 'companions', companion.id),
    );
  }
  const card = skills.find((skill) => skill.slot === 'support' && isOf(missing)(skill));
  return card && !run.supportSkillIds.includes(card.id)
    ? OUTCOME.trySkill(nameOf(content, 'skills', card.id), combatText(content, 'skills', card.id))
    : OUTCOME.tryOther;
}

/**
 * The last battle is won, and only the reward is left to walk to. Giving up now could only be a
 * mistake, so the map does not offer it.
 */
export function isRewardNear(content: GameContent, run: RunState): boolean {
  const lastDay = chapterOf(content, run.chapterId).days.at(-1);
  const end = lastBattleOf(run).find((event) => event.type === 'battle_ended');
  return (
    end?.outcome === 'won' &&
    lastDay?.nodes.some((node) => node.kind === 'battle' && node.enemyId === end.enemyId) === true
  );
}

/** Null while the run goes on. Reads only what was saved, so it is the same whenever it is opened. */
export function outcomeOf(content: GameContent, { coins, ledger }: ProfileState, run: RunState): Outcome | null {
  const { phase, reward, day, revived } = run;
  if (phase.kind !== 'finished') {
    return null;
  }
  const title = OUTCOME.title[phase.result];
  if (phase.result === 'abandoned') {
    return { title, reasons: [OUTCOME.abandoned(day)], rewards: [OUTCOME.coinsNow(coins)], helpers: [], tips: [] };
  }
  const battle = lastBattleOf(run);
  const end = battle.find((event) => event.type === 'battle_ended');
  const enemy = content.catalog.enemies.find(({ id }) => id === end?.enemyId);
  const enemyName = nameOf(content, 'enemies', end?.enemyId ?? '');
  const lastTurn = battle.filter((event) => event.type === 'battle_turn_played').at(-1);
  const turns = lastTurn?.turn ?? 0;
  const left = lastTurn?.enemyHp ?? 0;
  const itemId = reward?.itemId ?? null;
  // An upgrade names an item too, but did not bring it.
  const ownedId = ledger.find(({ kind, sourceId }) => kind === 'first_clear' && sourceId !== run.runId)?.itemId ?? null;
  const rewards = [
    ...(reward ? [OUTCOME.coins(reward.coins)] : []),
    ...(itemId === null ? [] : [OUTCOME.itemOnce(nameOf(content, 'items', itemId))]),
    ...(phase.result === 'won' && ownedId !== null ? [OUTCOME.itemOwned(nameOf(content, 'items', ownedId))] : []),
    OUTCOME.coinsNow(coins),
  ];
  const helpers = helpersOf(content, run, battle, enemy?.hp ?? 0);
  if (!end || end.outcome === 'won') {
    const answers = run.journal
      .flatMap(({ events }) => events)
      .flatMap((event) => (event.type === 'question_answered' ? [event.correct] : []));
    return {
      title,
      reasons: [
        OUTCOME.won(enemyName, turns, run.hp),
        answers.length === 0 ? OUTCOME.noEnglish : OUTCOME.answered(answers.filter(Boolean).length, answers.length),
      ],
      rewards,
      helpers,
      tips: [],
    };
  }
  const isLastTurn = enemy?.turnLimit === turns;
  return {
    title,
    reasons: [
      end.outcome === 'out_of_turns'
        ? OUTCOME.outOfTurns(turns, enemyName, left)
        : OUTCOME.exhausted(turns, enemyName, left),
      ...(revived ? [OUTCOME.milkUsed] : end.outcome === 'exhausted' && isLastTurn ? [OUTCOME.milkTooLate] : []),
    ],
    rewards,
    helpers,
    tips: [tipOf(content, run, end.outcome)],
  };
}
