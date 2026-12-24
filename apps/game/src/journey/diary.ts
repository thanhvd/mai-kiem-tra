import type { GameContent } from '@mkt/content';
import type { RunEvent, RunState } from '@mkt/core';
import { BATTLE, JOURNEY, QUESTION } from '../strings.ts';
import { cardText, messageOf, nameOf, optionLabel } from './chapter.ts';
import { combatText, gainText } from './describe.ts';
import { correctText, questionOf } from './question.ts';

export interface DiaryEntry {
  readonly id: string;
  /** Of the command that wrote it. */
  readonly revision: number;
  readonly day: number;
  /** What the player chose, when the entry is the result of a choice. */
  readonly choice: string | null;
  readonly text: string;
  /** What it changed, in the numbers core really applied. */
  readonly gains: readonly string[];
}

/**
 * The diary is only another view of the saved journal, so reopening the app, walking by hand and
 * walking by itself cannot tell different stories.
 */
export function diaryOf(content: GameContent, run: RunState): readonly DiaryEntry[] {
  const { chapterId, journal } = run;
  const entries: DiaryEntry[] = [];
  let day = 1;
  /** Totals of the battle turn being read. Null between turns. */
  let turn: {
    dealt: number;
    absorbed: number;
    taken: number;
    healed: number;
    /** What made the totals what they are, in the order it happened. */
    readonly notes: string[];
    /** The page that was turned, with the armor behind it. */
    flipped: string | null;
  } | null = null;
  let turnsPlayed = 0;
  let enemyName = '';
  let armorBreakHits = 0;
  /** Followed through the journal, because the last hit may be worth more than what was left. */
  let hp = run.maxHp;
  let enemyHp = 0;

  const read = (event: RunEvent, revision: number, id: string) => {
    const write = (text: string, gains: readonly string[] = [], choice: string | null = null) => {
      entries.push({ id, revision, day, choice, text, gains });
    };
    const addGain = (gain: string | null) => {
      const last = entries.pop();
      if (last) {
        entries.push(gain === null ? last : { ...last, gains: [...last.gains, gain] });
      }
    };
    switch (event.type) {
      case 'day_started':
        day = event.day;
        break;
      case 'story_shown':
        write(messageOf(content, event.textKey));
        break;
      case 'card_drawn':
        write(cardText(content, chapterId, event.cardId));
        break;
      case 'option_chosen':
        write(messageOf(content, event.resultKey), [], optionLabel(content, chapterId, event.optionId));
        break;
      case 'effect_applied':
        if (event.effect.type === 'heal') {
          hp += event.effect.amount;
        }
        addGain(gainText(content, event.effect));
        break;
      case 'question_answered': {
        const question = questionOf(content, event.questionId);
        write(
          [
            event.correct ? JOURNEY.answeredRight : JOURNEY.answeredWrong,
            ...(question ? [`${QUESTION.answer} ${correctText(question)}.`, question.explainVi] : []),
          ].join(' '),
        );
        break;
      }
      case 'question_skipped':
        write(JOURNEY.questionSkipped);
        break;
      case 'battle_started':
        turnsPlayed = 0;
        enemyHp = content.catalog.enemies.find((enemy) => enemy.id === event.enemyId)?.hp ?? 0;
        enemyName = nameOf(content, 'enemies', event.enemyId);
        armorBreakHits = 0;
        write(JOURNEY.battleStarted(enemyName));
        break;
      case 'battle_turn_started':
        turn = { dealt: 0, absorbed: 0, taken: 0, healed: 0, notes: [], flipped: null };
        break;
      case 'enemy_shielded':
        turn?.notes.push(BATTLE.noteShield(event.shield));
        break;
      case 'enemy_phase_changed':
        if (turn) {
          turn.flipped = BATTLE.flipped(enemyName, event.armor);
        }
        break;
      case 'student_healed':
        hp = event.hp;
        if (turn) {
          turn.healed += event.amount;
        } else {
          addGain(JOURNEY.spiritGain(event.amount));
        }
        break;
      case 'enemy_damaged':
        if (event.brokeArmor) {
          armorBreakHits -= 1;
        }
        if (turn) {
          const dealt = enemyHp - event.enemyHp;
          turn.dealt += dealt;
          turn.absorbed += event.absorbed;
          turn.notes.push(
            ...(event.by === 'extra_hit' ? [BATTLE.noteExtraHit(dealt)] : []),
            ...(event.by === 'counter' ? [BATTLE.noteCounter(dealt)] : []),
            ...(event.critical ? [BATTLE.noteCritical] : []),
            ...(event.brokeArmor ? [BATTLE.notePierced(armorBreakHits)] : []),
          );
        }
        enemyHp = event.enemyHp;
        break;
      case 'student_damaged':
        if (turn) {
          turn.taken += hp - event.hp;
          if (event.heavy) {
            turn.notes.push(BATTLE.noteHeavy);
          }
        }
        hp = event.hp;
        break;
      case 'battle_turn_played':
        turnsPlayed = event.turn;
        if (turn) {
          addGain(JOURNEY.battleTurn(event.turn, turn));
          if (turn.notes.length > 0) {
            addGain(BATTLE.turnNotes(event.turn, turn.notes));
          }
          addGain(turn.flipped);
        }
        turn = null;
        break;
      case 'armor_break_gained':
        armorBreakHits = event.hits;
        addGain(BATTLE.armorBreak(event.hits));
        break;
      case 'revive_offered':
        write(JOURNEY.exhausted);
        break;
      case 'student_revived':
        hp = event.hp;
        write(JOURNEY.revived(event.hp));
        break;
      case 'battle_ended': {
        const enemy = nameOf(content, 'enemies', event.enemyId);
        write(event.outcome === 'won' ? JOURNEY.battleWon(enemy, turnsPlayed) : JOURNEY.defeat[event.outcome](enemy));
        break;
      }
      case 'skill_gained':
        write(JOURNEY.skillGained(nameOf(content, 'skills', event.skillId)), [
          combatText(content, 'skills', event.skillId),
        ]);
        break;
      case 'skill_removed':
        write(JOURNEY.skillRemoved(nameOf(content, 'skills', event.skillId)));
        break;
      case 'day_ended':
        write(JOURNEY.dayEnded(event.day), [JOURNEY.xpGain(event.xpGained)]);
        break;
      case 'reward_granted': {
        const { coins, itemId } = event.grant;
        write(JOURNEY.rewarded, [
          JOURNEY.coins(coins),
          ...(itemId === null ? [] : [nameOf(content, 'items', itemId)]),
        ]);
        break;
      }
      case 'run_started':
      case 'question_opened':
      case 'question_help_opened':
      case 'skills_offered':
      case 'run_finished':
        break;
    }
  };

  for (const { revision, events } of journal) {
    events.forEach((event, index) => {
      read(event, revision, `${String(revision)}.${String(index)}`);
    });
  }
  return entries;
}

/** The run as it was told before the last command. Keeps a result out of sight while it plays. */
export function withoutLastStep(run: RunState): RunState {
  return { ...run, journal: run.journal.slice(0, -1) };
}

/** Only what the last command added, for a place that has no room for the whole diary. */
export function latestLines(content: GameContent, run: RunState): readonly string[] {
  const told = new Map(diaryOf(content, withoutLastStep(run)).map((entry) => [entry.id, entry]));
  return diaryOf(content, run).flatMap(({ id, text, gains }) => {
    const before = told.get(id);
    return before ? gains.slice(before.gains.length) : [text, ...gains];
  });
}
