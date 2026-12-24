import { applyCommand } from '@mkt/core';
import type { Question, RunAction, RunContext, RunState } from '@mkt/core';
import { describe, expect, it } from 'vitest';
import { battleViewOf, beatsBetween } from '../../apps/game/src/battle/beats.ts';
import type { Beat } from '../../apps/game/src/battle/beats.ts';
import { captionOf } from '../../apps/game/src/battle/caption.ts';
import { CHAPTER_ID, runContextOf } from '../../apps/game/src/journey/chapter.ts';
import { diaryOf, latestLines, withoutLastStep } from '../../apps/game/src/journey/diary.ts';
import { CONTENT, eventsOf, play, startedJourney } from './support.ts';

/** Wins with Nam, after one box of milk. Same as in the T08 tests. */
const WINNING_SEED = 2;
const SEEDS = Array.from({ length: 40 }, (_, index) => (index * 2654435761) >>> 0);
const FLIP = 'Đề thi hai mặt lật sang trang hai, lộ giáp 7. Sức mỗi đòn của bạn giảm 7.';

const isBoss = ({ day, phase }: RunState) => day === 10 && phase.kind === 'battle';

/** Every beat of a run, with the states around it. */
function beatsOf(states: readonly RunState[]): Beat[] {
  return states.flatMap((state, index) => beatsBetween(CONTENT, states[index - 1] ?? null, state));
}

function last(states: readonly RunState[]): RunState {
  const state = states.at(-1);
  if (!state) {
    throw new Error('No states');
  }
  return state;
}

/** Fixture, so that the test does not depend on the wording of the real questions. */
const QUESTION: Question = {
  id: 'fixture.boss',
  rev: 1,
  contexts: ['context.boss'],
  objectiveId: 'objective.a1.daily_routines',
  choiceIds: ['right', 'wrong'],
  correctChoiceIds: ['right'],
};

function contextWithQuestion(): RunContext {
  const context = runContextOf(CONTENT, CHAPTER_ID, null);
  if (!context) {
    throw new Error('No chapter');
  }
  const boss = context.chapter.days
    .flatMap(({ nodes }) => nodes)
    .find((node) => node.kind === 'battle' && node.opportunity !== undefined);
  if (boss?.kind !== 'battle' || !boss.opportunity) {
    throw new Error('No prompt in the boss battle');
  }
  const { context: name, objectives } = boss.opportunity;
  return { ...context, questions: [{ ...QUESTION, contexts: [name], objectiveId: objectives.A1 }] };
}

function apply(context: RunContext, run: RunState, action: RunAction): RunState {
  const result = applyCommand(context, run, {
    runId: run.runId,
    commandId: `fixture-${String(run.revision)}`,
    expectedRevision: run.revision,
    at: 1,
    action,
  });
  if (!result.ok) {
    throw new Error(result.error.code);
  }
  return result.value.state;
}

describe('T09-A beats of a battle', () => {
  it('T09-A goes through the three kinds of battle and turns the page once', async () => {
    const states = await play(await startedJourney(WINNING_SEED), { day8: 'rest' });
    const beats = beatsOf(states);
    const started = beats.flatMap(({ event }) => (event.type === 'battle_started' ? [event.enemyId] : []));
    expect(started).toEqual([
      'enemy.scrap_paper',
      'enemy.ringing_bell',
      'enemy.missing_homework',
      'enemy.two_sided_exam',
    ]);
    const flips = beats.filter(({ event }) => event.type === 'enemy_phase_changed');
    expect(flips).toHaveLength(1);
    expect(flips[0]?.before.battle).toMatchObject({ enemyId: 'enemy.two_sided_exam', enemyPhase: 1 });
    expect(flips[0]?.after.battle.enemyPhase).toBe(2);
    expect(flips[0]?.after.battle.enemyHp).toBeLessThanOrEqual(300);
    expect(diaryOf(CONTENT, last(states)).flatMap(({ gains }) => gains).filter((line) => line === FLIP)).toHaveLength(1);
  });

  it.each([0, 1])('T09-A always ends each step exactly where core did, seeds %i of 2', async (part) => {
    let battles = 0;
    for (const seed of SEEDS.filter((_, index) => index % 2 === part)) {
      const states = await play(await startedJourney(seed, seed % 3 === 0 ? 'companion.lan' : 'companion.nam'), {
        day8: 'study',
      });
      states.forEach((state, index) => {
        const beats = beatsBetween(CONTENT, states[index - 1] ?? null, state);
        beats.forEach((beat, position) => {
          const before = beats[position - 1]?.after;
          if (before) {
            expect(beat.before.battle.enemyHp).toBe(before.battle.enemyHp);
            expect(beat.before.hp).toBe(before.hp);
          }
        });
        const view = battleViewOf(state);
        if (view && beats.length > 0) {
          battles += 1;
          expect(beats.at(-1)?.after).toEqual(view);
        }
        const end = beats.at(-1);
        const totals = state.journal.at(-1)?.events.find((event) => event.type === 'battle_turn_played');
        if (end?.event.type === 'battle_ended' && totals?.type === 'battle_turn_played') {
          expect([end.after.battle.enemyHp, end.after.hp]).toEqual([totals.enemyHp, totals.hp]);
        }
      });
      const flips = beatsOf(states).filter(({ event }) => event.type === 'enemy_phase_changed').length;
      expect(flips).toBe(eventsOf(last(states)).filter(({ type }) => type === 'enemy_phase_changed').length);
      expect(flips).toBeLessThanOrEqual(1);
    }
    expect(battles).toBeGreaterThan(100);
  });

  it.each([301, 300, 299])('QA03 with %i HP before the turn the page turns once', async (enemyHp) => {
    const context = contextWithQuestion();
    const boss = last(await play(await startedJourney(WINNING_SEED), { day8: 'rest' }, isBoss));
    if (boss.phase.kind !== 'battle') {
      throw new Error('No battle');
    }
    // Fixture: only the HP is changed, everything else is played.
    let run: RunState = { ...boss, phase: { ...boss.phase, battle: { ...boss.phase.battle, enemyHp } } };
    const states = [run];
    const go = (action: RunAction) => {
      run = apply(context, run, action);
      states.push(run);
    };
    go({ type: 'open_question', level: 'A1' });
    go({ type: 'answer_question', choiceId: 'right' });
    expect(latestLines(CONTENT, run)).toContain('Bạn trả lời đúng câu tiếng Anh.');
    while (run.phase.kind === 'battle' && run.phase.battle.turn < 5) {
      go({ type: 'play_battle_turn' });
    }
    const beats = beatsOf(states);
    expect(beats.filter(({ event }) => event.type === 'enemy_phase_changed')).toHaveLength(1);
    const gains = beats.find(({ event }) => event.type === 'armor_break_gained');
    expect(gains && captionOf(CONTENT, gains)).toBe('2 đòn tới xuyên giáp');
    const piercing = beats.filter(({ event }) => event.type === 'enemy_damaged' && event.brokeArmor);
    expect(piercing.map(({ after }) => after.battle.armorBreakHits)).toEqual([1, 0]);
    expect(piercing.every((beat) => captionOf(CONTENT, beat).includes('Xuyên giáp!'))).toBe(true);
    const lines = diaryOf(CONTENT, run).flatMap(({ gains: list }) => list);
    expect(lines.filter((line) => line === FLIP)).toHaveLength(1);
    expect(lines.filter((line) => line.includes('còn 1 đòn xuyên giáp'))).toHaveLength(1);
    expect(lines.filter((line) => line.includes('còn 0 đòn xuyên giáp'))).toHaveLength(1);
  });

  it.each([301, 300, 299])('QA03 with %i HP right before the extra hit of turn 3', async (left) => {
    const context = contextWithQuestion();
    const boss = last(await play(await startedJourney(WINNING_SEED), { day8: 'rest' }, isBoss));
    if (boss.phase.kind !== 'battle') {
      throw new Error('No battle');
    }
    expect(boss.mainSkillIds).toEqual(['skill.main.swift_writing']);
    // Fixture: turn 3 is next, and its main hit is worth as much whatever HP the boss has.
    const { battle } = boss.phase;
    const atTurnThree = (enemyHp: number): RunState => ({
      ...boss,
      phase: { ...boss.phase, battle: { ...battle, enemyHp, turn: 2 } } as RunState['phase'],
    });
    const turnFrom = (enemyHp: number) => {
      const before = atTurnThree(enemyHp);
      return beatsBetween(CONTENT, before, apply(context, before, { type: 'play_battle_turn' }));
    };
    const [probe] = turnFrom(600);
    if (probe?.event.type !== 'enemy_damaged') {
      throw new Error('No main hit');
    }
    const beats = turnFrom(left + probe.event.damage);
    const steps = beats.map(({ event }) => (event.type === 'enemy_damaged' ? event.by : event.type));
    expect(beats[0]?.after.battle.enemyHp).toBe(left);
    expect(steps).toEqual(
      left > 300
        ? ['main_hit', 'extra_hit', 'enemy_phase_changed', 'student_damaged']
        : ['main_hit', 'enemy_phase_changed', 'extra_hit', 'student_damaged'],
    );
  });

  it('T09-A tells the armor and the heavy hit in the diary', async () => {
    const final = last(await play(await startedJourney(WINNING_SEED), { day8: 'rest' }));
    const boss = diaryOf(CONTENT, final).find(({ text }) => text.includes('trận đấu với Đề thi hai mặt'));
    const flipAt = boss?.gains.indexOf(FLIP) ?? -1;
    expect(flipAt).toBeGreaterThan(0);
    const turn = eventsOf(final)
      .slice(eventsOf(final).findIndex(({ type }) => type === 'enemy_phase_changed'))
      .find((event) => event.type === 'battle_turn_played');
    const turnText = turn?.type === 'battle_turn_played' ? `Lượt ${String(turn.turn)}:` : 'missing';
    expect(boss?.gains[flipAt - 1]).toContain(turnText);
    expect(boss?.gains.filter((line) => /^Lượt (3|6|9|12): .*chịu đòn mạnh/.test(line)).length).toBeGreaterThan(1);
    expect(boss?.gains.some((line) => /^Lượt (1|2|4|5): .*chịu đòn mạnh/.test(line))).toBe(false);
  });

  it('captions have no raw IDs and show the numbers that really changed', async () => {
    for (const beat of beatsOf(await play(await startedJourney(WINNING_SEED), { day8: 'rest' }))) {
      const caption = captionOf(CONTENT, beat);
      expect(caption).not.toMatch(/[a-z0-9_]+\.[a-z0-9_]+|undefined|NaN/);
      if (beat.event.type === 'enemy_damaged') {
        expect(caption).toContain(`Gây ${String(beat.before.battle.enemyHp - beat.after.battle.enemyHp)}`);
      }
      if (beat.event.type === 'student_damaged') {
        expect(caption).toContain(`Mất ${String(beat.before.hp - beat.after.hp)}`);
      }
    }
  });
});

describe('T09-B nothing plays twice', () => {
  it('T09-B plays only the step from one saved revision to the next', async () => {
    const states = await play(await startedJourney(WINNING_SEED), { day8: 'rest' });
    const index = states.findIndex((state) =>
      state.journal.at(-1)?.events.some(({ type }) => type === 'enemy_phase_changed'),
    );
    const [before, after, later] = [states[index - 1], states[index], states[index + 1]];
    if (!before || !after || !later) {
      throw new Error('No flip');
    }
    expect(beatsBetween(CONTENT, before, after).length).toBeGreaterThan(0);
    // Reopened, drawn again, saved again under the same revision, or moved on by another tab.
    expect(beatsBetween(CONTENT, null, after)).toEqual([]);
    expect(beatsBetween(CONTENT, after, after)).toEqual([]);
    expect(beatsBetween(CONTENT, after, { ...after })).toEqual([]);
    expect(beatsBetween(CONTENT, before, later)).toEqual([]);
    expect(beatsBetween(CONTENT, { ...before, runId: 'other' }, after)).toEqual([]);
    expect(beatsBetween(CONTENT, after, null)).toEqual([]);
  });

  it('T09-B leaves the run it reads untouched', async () => {
    const states = await play(await startedJourney(WINNING_SEED), { day8: 'rest' });
    const copy = JSON.stringify(states);
    beatsOf(states);
    states.forEach((state) => latestLines(CONTENT, state));
    expect(JSON.stringify(states)).toBe(copy);
  });

  it('keeps the result of a turn out of the diary until it was shown', async () => {
    const states = await play(await startedJourney(WINNING_SEED), { day8: 'rest' });
    const won = states.find((state) => state.journal.at(-1)?.events.some(({ type }) => type === 'battle_ended'));
    if (!won) {
      throw new Error('No win');
    }
    const texts = (run: RunState) => diaryOf(CONTENT, run).map(({ text }) => text);
    expect(texts(won)).toContainEqual(expect.stringContaining('Bạn thắng'));
    expect(texts(withoutLastStep(won))).not.toContainEqual(expect.stringContaining('Bạn thắng'));
    expect(latestLines(CONTENT, won)).toContainEqual(expect.stringContaining('Bạn thắng'));
  });
});
