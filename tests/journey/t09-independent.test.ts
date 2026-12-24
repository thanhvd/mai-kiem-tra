import type { RunEvent, RunState } from '@mkt/core';
import { describe, expect, it } from 'vitest';
import { battleViewOf, beatsBetween } from '../../apps/game/src/battle/beats.ts';
import type { Beat } from '../../apps/game/src/battle/beats.ts';
import { captionOf } from '../../apps/game/src/battle/caption.ts';
import { CHAPTER_ID } from '../../apps/game/src/journey/chapter.ts';
import { latestLines } from '../../apps/game/src/journey/diary.ts';
import type { JourneySession } from '../../apps/game/src/journey/journey-session.ts';
import { movesOf } from '../../apps/game/src/journey/moves.ts';
import { CONTENT, eventsOf, journeyOn, memoryStore, runOf, startedJourney } from './support.ts';

/*
 * Independent QA of T09. The numbers on screen are read back from the texts and compared with the
 * states core saved, not with the code that made the texts.
 */

const SEEDS = Array.from({ length: 12 }, (_, index) => ((index + 1) * 2654435761) >>> 0);
const MAIN_SKILLS = ['skill.main.swift_writing', 'skill.main.steady_mind', 'skill.main.lucky_guess'] as const;

interface Policy {
  readonly mainSkill?: string;
  readonly revive?: boolean;
}

/** One accepted step, always skipping English. */
async function advance(journey: JourneySession, { mainSkill, revive = true }: Policy) {
  const run = runOf(journey);
  const { choices, next } = movesOf(CONTENT, run);
  const wanted = run.phase.kind === 'revive' ? (revive ? 'revive' : 'accept_defeat') : mainSkill;
  const action = next?.action ?? (choices.find(({ id }) => id === wanted) ?? choices[0])?.action;
  if (!action) {
    throw new Error(`No way on from ${run.phase.kind}`);
  }
  await journey.act(action, run.revision);
}

async function playAll(journey: JourneySession, policy: Policy): Promise<readonly RunState[]> {
  const states = [runOf(journey)];
  while (runOf(journey).phase.kind !== 'finished') {
    expect(states.length).toBeLessThan(200);
    await advance(journey, policy);
    states.push(runOf(journey));
  }
  return states;
}

function stepsOf(states: readonly RunState[]) {
  return states.slice(1).map((after, index) => {
    const before = states[index];
    if (!before) {
      throw new Error('No state before');
    }
    return { before, after, beats: beatsBetween(CONTENT, before, after), events: after.journal.at(-1)?.events ?? [] };
  });
}

const numberIn = (text: string, pattern: RegExp) => Number(pattern.exec(text)?.[1] ?? 0);
const sumOf = (texts: readonly string[], pattern: RegExp) =>
  texts.reduce((total, text) => total + numberIn(text, pattern), 0);
const isType = (type: RunEvent['type']) => (event: RunEvent) => event.type === type;

/** Checks every battle turn and returns how many there were. */
function checkTurns(states: readonly RunState[]): number {
  let turns = 0;
  for (const { before, after, beats, events } of stepsOf(states)) {
    const view = battleViewOf(before);
    const played = events.find((event) => event.type === 'battle_turn_played');
    if (!view || played?.type !== 'battle_turn_played') {
      continue;
    }
    turns += 1;
    const lines = latestLines(CONTENT, after).filter((line) => line.startsWith(`Lượt ${String(played.turn)}:`));
    const totals = lines[0] ?? '';
    const captions = beats.map((beat) => captionOf(CONTENT, beat));
    const dealt = view.battle.enemyHp - played.enemyHp;
    expect(numberIn(totals, /gây (\d+)/)).toBe(dealt);
    expect(view.hp + numberIn(totals, /hồi (\d+)/) - numberIn(totals, /mất (\d+)/)).toBe(played.hp);
    expect(sumOf(captions, /Gây (\d+)/)).toBe(dealt);
    expect(sumOf(captions, /Mất (\d+)/)).toBe(numberIn(totals, /mất (\d+)/));
    expect(sumOf(captions, /^\+(\d+) tinh thần/)).toBe(numberIn(totals, /hồi (\d+)/));
    expect(sumOf(captions, /khiên đỡ (\d+)/)).toBe(numberIn(totals, /khiên đỡ (\d+)/));
    // Each note appears exactly as often as the event behind it.
    const notes = lines.slice(1).join(' ');
    expect(notes.split('phản đòn gây').length - 1).toBe(
      events.filter((event) => event.type === 'enemy_damaged' && event.by === 'counter').length,
    );
    expect(notes.split('có chí mạng').length - 1).toBe(
      events.filter((event) => event.type === 'enemy_damaged' && event.critical).length,
    );
    expect(notes.includes('chịu đòn mạnh')).toBe(events.some((event) => event.type === 'student_damaged' && event.heavy));
    // Every number on the status stays possible in every beat.
    for (const { after: shown } of beats) {
      expect(shown.battle.turn).toBe(played.turn);
      expect(Math.min(shown.battle.shield, shown.battle.enemyHp, shown.hp, shown.battle.armorBreakHits)).toBeGreaterThanOrEqual(0);
      expect(shown.hp).toBeLessThanOrEqual(after.maxHp);
    }
  }
  return turns;
}

describe('T09-A numbers on screen against the saved states', () => {
  for (const companion of ['companion.lan', 'companion.nam']) {
    it.each(MAIN_SKILLS)(`T09-A ${companion} with %s`, async (mainSkill) => {
      let turns = 0;
      let countersOrHeals = 0;
      for (const seed of SEEDS) {
        const states = await playAll(await startedJourney(seed, companion), { mainSkill });
        turns += checkTurns(states);
        countersOrHeals += states
          .flatMap((state) => state.journal.at(-1)?.events ?? [])
          .filter((event) => event.type === 'student_healed' || (event.type === 'enemy_damaged' && event.by === 'counter')).length;
        const final = states.at(-1);
        expect(final && (final.mainSkillIds.length === 0 || final.mainSkillIds.includes(mainSkill))).toBe(true);
      }
      expect(turns).toBeGreaterThan(100);
      if (companion === 'companion.lan' || mainSkill === 'skill.main.steady_mind') {
        expect(countersOrHeals).toBeGreaterThan(0);
      }
    });
  }
});

describe('T09 losing and reviving', () => {
  it('shows the reason core gave, once, for every way to lose', async () => {
    const reasons = new Set<string>();
    for (const seed of SEEDS) {
      for (const [companion, revive] of [['companion.lan', true], ['companion.nam', false]] as const) {
        const states = await playAll(await startedJourney(seed, companion), { mainSkill: 'skill.main.steady_mind', revive });
        const lastStep = stepsOf(states).at(-1);
        const lost = lastStep?.events.find((event) => event.type === 'battle_ended');
        if (!lastStep || lost?.type !== 'battle_ended' || lost.outcome === 'won') {
          continue;
        }
        reasons.add(lost.outcome);
        const ends = lastStep.beats.filter(({ event }) => event.type === 'battle_ended');
        expect(ends).toHaveLength(1);
        const reason = lost.outcome === 'exhausted' ? /[Hh]ết tinh thần/ : /[Hh]ết lượt đánh/;
        expect(captionOf(CONTENT, ends[0] as Beat)).toMatch(reason);
        expect(latestLines(CONTENT, lastStep.after).filter((line) => reason.test(line))).toHaveLength(1);
        expect(eventsOf(lastStep.after).filter(isType('reward_granted'))).toHaveLength(1);
      }
    }
    expect([...reasons].sort()).toEqual(['exhausted', 'out_of_turns']);
  });

  it('milk keeps the enemy and the turn, and shows one beat', async () => {
    const steps = stepsOf(await playAll(await startedJourney(2), {}));
    const revived = steps.filter(({ events }) => events.some(isType('student_revived')));
    expect(revived).toHaveLength(1);
    const [step] = revived;
    expect(step?.beats).toHaveLength(1);
    const beat = step?.beats[0] as Beat;
    expect(beat.before.hp).toBe(0);
    expect(beat.after.battle).toEqual(beat.before.battle);
    expect(captionOf(CONTENT, beat)).toBe(`+${String(step?.after.hp ?? 0)} tinh thần`);
  });
});

describe('T09-B a save that fails in the middle of a battle', () => {
  it.each(['before', 'after'] as const)('shows each turn once when the save fails %s the write', async (when) => {
    const store = memoryStore();
    const journey = journeyOn(store, 2);
    await journey.load();
    await journey.start(CHAPTER_ID, 'companion.nam');
    const expected = await playAll(await startedJourney(2), {});

    // What the screen sees: every change of the session, as React would.
    const shown: string[] = [];
    let previous = runOf(journey);
    journey.subscribe(() => {
      const { problem } = journey.getState();
      const next = runOf(journey);
      if (next !== previous && problem?.kind !== 'moved') {
        shown.push(...beatsBetween(CONTENT, previous, next).map(({ key }) => key));
      }
      previous = next;
    });
    let failures = 0;
    while (runOf(journey).phase.kind !== 'finished') {
      const before = runOf(journey);
      if (before.phase.kind === 'battle' || before.phase.kind === 'revive') {
        failures += 1;
        store.failure = { when, code: 'storage_full' };
        await advance(journey, {});
        expect(journey.getState().problem?.kind).toBe('save');
        expect(runOf(journey)).toEqual(before);
        store.failure = null;
        await journey.retry();
      } else {
        await advance(journey, {});
      }
      expect(journey.getState().problem).toBeNull();
      expect(runOf(journey).revision).toBe(before.revision + 1);
    }
    expect(failures).toBeGreaterThan(10);
    expect(shown).toEqual(stepsOf(expected).flatMap(({ beats }) => beats.map(({ key }) => key)));
    expect(eventsOf(runOf(journey)).filter(({ type }) => type.startsWith('battle') || type.startsWith('enemy'))).toEqual(
      eventsOf(expected.at(-1) as RunState).filter(({ type }) => type.startsWith('battle') || type.startsWith('enemy')),
    );
    expect(journey.getState().profile?.ledger).toHaveLength(1);
  });
});
