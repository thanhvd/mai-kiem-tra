/*
 * Independent QA of T08. Expected numbers come from the plan and from the JSON data, not from the
 * helpers of the screens.
 */
import type { RunState } from '@mkt/core';
import { describe, expect, it } from 'vitest';
import catalog from '../../packages/content/data/catalog.json' with { type: 'json' };
import c3 from '../../packages/content/data/chapters/c3.json' with { type: 'json' };
import { autoStep } from '../../apps/game/src/journey/auto-walk.ts';
import { diaryOf } from '../../apps/game/src/journey/diary.ts';
import type { JourneySession } from '../../apps/game/src/journey/journey-session.ts';
import { movesOf } from '../../apps/game/src/journey/moves.ts';
import { CONTENT, DAY8, eventsOf, journeyOn, memoryStore, play, runOf, startedJourney } from './support.ts';
import type { Day8 } from './support.ts';

const SEEDS = Array.from({ length: 60 }, (_, index) => (index * 2654435761) >>> 0);
const COMPANIONS = catalog.companions.map(({ id }) => id);
const BRANCHES = Object.keys(DAY8) as Day8[];

/** Small generator for the choices and faults of the tests, unrelated to the one of the game. */
function dice(seed: number) {
  let state = seed + 1;
  return (sides: number) => {
    state = (Math.imul(state, 48271) >>> 0) % 2147483647;
    return state % sides;
  };
}

/** Everything the player keeps, without the IDs and times that differ between two sessions. */
function outcomeOf(journey: JourneySession) {
  const { runId, startedAt, updatedAt, journal, reward, ...run } = runOf(journey);
  const profile = journey.getState().profile;
  return {
    ids: [runId, startedAt, updatedAt].length,
    run,
    journal: journal.map(({ revision, day, action, events }) => ({
      revision,
      day,
      action,
      events: events.filter(({ type }) => type !== 'reward_granted'),
    })),
    coins: reward?.coins,
    ledger: profile?.ledger.length,
  };
}

function nextAction(run: RunState, pick: number, auto: boolean) {
  const { choices, next } = movesOf(CONTENT, run);
  const automatic = auto ? autoStep(CONTENT, run)?.action : undefined;
  const action = automatic ?? next?.action ?? choices[pick % choices.length]?.action;
  if (!action) {
    throw new Error(`Stuck in ${run.phase.kind}`);
  }
  return action;
}

describe('T08-A in data and in many runs', () => {
  it('T08-A has the effects of the plan in the data', () => {
    const options = c3.days
      .find(({ day }) => day === 8)
      ?.nodes.flatMap((node) => ('options' in node && node.options ? node.options : []));
    const effects = Object.fromEntries((options ?? []).map(({ id, effects: list }) => [id, list]));
    expect(effects[DAY8.study]).toEqual([{ type: 'add_xp', amount: 20 }]);
    expect(effects[DAY8.rest]).toEqual([{ type: 'heal', amount: 15 }]);
    expect(effects[DAY8.search]).toContainEqual({ type: 'reveal_hint', hintId: 'hint.c3.boss_armor' });
  });

  // One test per companion and branch: all 360 runs in one test took over 5 seconds on the CI machine.
  it.each(COMPANIONS.flatMap((companionId) => BRANCHES.map((branch) => ({ companionId, branch }))))(
    'T08-A gives what the plan says on every run that reaches day 8, $companionId, $branch',
    async ({ companionId, branch }) => {
      let reached = 0;
      for (const seed of SEEDS) {
        const journey = await startedJourney(seed, companionId);
        const isChoice = ({ phase }: RunState) => phase.kind === 'choice' && phase.nodeId === 'c3.d08.activity';
        const before = (await play(journey, { day8: branch }, isChoice)).at(-1);
        if (!before || !isChoice(before)) {
          continue;
        }
        reached += 1;
        await journey.act({ type: 'choose_option', optionId: DAY8[branch] }, before.revision);
        const after = runOf(journey);
        expect(after.xp - before.xp).toBe(branch === 'study' ? 20 : 0);
        expect(after.hp - before.hp).toBe(branch === 'rest' ? Math.min(15, before.maxHp - before.hp) : 0);
        expect(after.hintIds.filter((id) => !before.hintIds.includes(id))).toEqual(
          branch === 'search' ? ['hint.c3.boss_armor'] : [],
        );
      }
      // Six tests with more than 17 each: more than the 100 runs asked for in total.
      expect(reached).toBeGreaterThan(17);
    },
  );
});

describe('T08-B and QA08 in many runs', () => {
  it.each(BRANCHES)('T08-B offers the three skills on day 9 to everyone who gets there, then day 10, %s', async (branch) => {
    const skills = c3.days
      .find(({ day }) => day === 9)
      ?.nodes.flatMap((node) => ('skillIds' in node && node.skillIds ? node.skillIds : []));
    let reached = 0;
    let belowSwap = 0;
    for (const seed of SEEDS) {
      const states = await play(await startedJourney(seed), { day8: branch });
      const nine = states.filter(({ day }) => day === 9);
      if (nine.length === 0) {
        continue;
      }
      reached += 1;
      const pick = nine.find(({ phase }) => phase.kind === 'skill_pick');
      expect(pick && movesOf(CONTENT, pick).choices.map(({ id }) => id)).toEqual(skills);
      expect(states.at(-1)?.day).toBe(10);
      belowSwap += (pick?.xp ?? 0) < c3.xpRules.rerollAt ? 1 : 0;
    }
    expect(reached).toBeGreaterThan(15);
    // Only studying reaches the EXP of the swap. The other two add up to more than 30 runs below it.
    expect(belowSwap).toBe(branch === 'study' ? 0 : reached);
  });

  it.each([0, 1, 2])('QA08 random choices by hand and by itself end the same, seeds %i of 3', async (part) => {
    for (const seed of SEEDS.filter((_, index) => index % 3 === part)) {
      const journeys = [await startedJourney(seed), await startedJourney(seed)];
      for (const [index, journey] of journeys.entries()) {
        const roll = dice(seed % 9973);
        for (let run = runOf(journey); run.phase.kind !== 'finished'; run = runOf(journey)) {
          await journey.act(nextAction(run, roll(12), index === 1), run.revision);
          expect(runOf(journey).revision).toBe(run.revision + 1);
        }
      }
      const [byHand, byItself] = journeys;
      expect(byItself && runOf(byItself)).toEqual(byHand && runOf(byHand));
    }
  });
});

describe('T08 saving under faults', () => {
  it('QA05 lost writes, lost answers, restarts and repeated taps never lose or repeat a step', async () => {
    for (const seed of SEEDS.slice(0, 30)) {
      const clean = await startedJourney(seed);
      const roll = dice(seed % 9973);
      for (let run = runOf(clean); run.phase.kind !== 'finished'; run = runOf(clean)) {
        await clean.act(nextAction(run, run.revision, false), run.revision);
      }

      const store = memoryStore();
      let sessions = 0;
      const open = async () => {
        const opened = journeyOn(store, seed, `session-${String((sessions += 1))}`);
        await opened.load();
        return opened;
      };
      let journey = await open();
      await journey.start('c3', 'companion.nam');
      for (let rounds = 0; runOf(journey).phase.kind !== 'finished'; rounds += 1) {
        expect(rounds).toBeLessThan(600);
        const run = runOf(journey);
        const action = nextAction(run, run.revision, roll(2) === 0);
        const fault = roll(4);
        store.failure = fault === 1 || fault === 2 ? { when: fault === 1 ? 'before' : 'after', code: 'storage_failed' } : null;
        await Promise.all([journey.act(action, run.revision), journey.act(action, run.revision)]);
        if (store.failure) {
          expect(runOf(journey)).toBe(run);
          expect(journey.getState().problem?.kind).toBe('save');
        }
        store.failure = null;
        if (roll(3) === 0) {
          journey = await open();
          expect(journey.getState()).toMatchObject({ status: 'ready', problem: null });
        } else if (journey.getState().problem) {
          await Promise.all([journey.retry(), journey.retry()]);
          expect(journey.getState().problem).toBeNull();
          expect(runOf(journey).revision).toBe(run.revision + 1);
        }
      }
      expect(outcomeOf(journey)).toEqual(outcomeOf(clean));
      expect(journey.getState().profile?.ledger).toHaveLength(1);
    }
  });

  it('QA05 two tabs that take turns share one run and one reward', async () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const store = memoryStore();
      const tabs = [journeyOn(store, seed, 'left'), journeyOn(store, seed, 'right')] as const;
      await Promise.all(tabs.map((tab) => tab.load()));
      await Promise.all(tabs.map((tab) => tab.start('c3', 'companion.nam')));
      expect(new Set(tabs.map((tab) => runOf(tab).runId)).size).toBe(1);
      for (let rounds = 0; tabs.some((tab) => runOf(tab).phase.kind !== 'finished'); rounds += 1) {
        expect(rounds).toBeLessThan(400);
        await Promise.all(
          tabs.map((tab) => {
            const run = runOf(tab);
            return run.phase.kind === 'finished' ? null : tab.act(nextAction(run, 0, false), run.revision);
          }),
        );
      }
      expect(runOf(tabs[0])).toEqual(runOf(tabs[1]));
      expect(tabs[0].getState().profile?.ledger).toHaveLength(1);
      const revisions = runOf(tabs[0]).journal.map(({ revision }) => revision);
      expect(revisions).toEqual(revisions.map((_, index) => index));
    }
  });
});

describe('T08 diary numbers', () => {
  it('says how much spirit a battle turn really took', async () => {
    const wrong = new Set<string>();
    for (const seed of SEEDS) {
      const run = (await play(await startedJourney(seed), { day8: 'rest' })).at(-1);
      if (!run) {
        throw new Error('No states');
      }
      // Loss worked out from the spirit before and after each turn, plus what was healed in it.
      const expected: string[] = [];
      let hp = c3.baseStats.maxHp;
      let healed = 0;
      for (const event of eventsOf(run)) {
        if (event.type === 'effect_applied' && event.effect.type === 'heal') {
          hp += event.effect.amount;
        } else if (event.type === 'student_revived') {
          hp = event.hp;
        } else if (event.type === 'student_healed') {
          healed += event.amount;
        } else if (event.type === 'battle_turn_played') {
          expected.push(`Lượt ${String(event.turn)}: mất ${String(hp + healed - event.hp)}`);
          hp = event.hp;
          healed = 0;
        }
      }
      const shown = diaryOf(CONTENT, run)
        .flatMap(({ gains }) => gains)
        .flatMap((gain) => {
          const [, turn, lost] = /^Lượt (\d+): gây \d+(?:, khiên đỡ \d+)?, mất (\d+)/.exec(gain) ?? [];
          return turn && lost ? [`Lượt ${turn}: mất ${lost}`] : [];
        });
      expect(shown).toHaveLength(expected.length);
      shown.forEach((text, index) => {
        if (text !== expected[index]) {
          wrong.add(`seed ${String(seed)}: "${text}", really "${String(expected[index])}"`);
        }
      });
    }
    expect([...wrong]).toEqual([]);
  });
});
