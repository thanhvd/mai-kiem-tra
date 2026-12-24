import type { GameContent } from '@mkt/content';
import type { RunEvent, RunState } from '@mkt/core';
import { JOURNEY } from '../strings.ts';
import { cardText, messageOf, nameOf, optionLabel } from './chapter.ts';
import { combatText, gainText } from './describe.ts';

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
  let turn: { dealt: number; absorbed: number; taken: number; healed: number } | null = null;
  let turnsPlayed = 0;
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
      case 'question_answered':
        write(event.correct ? JOURNEY.answeredRight : JOURNEY.answeredWrong);
        break;
      case 'question_skipped':
        write(JOURNEY.questionSkipped);
        break;
      case 'battle_started':
        turnsPlayed = 0;
        enemyHp = content.catalog.enemies.find((enemy) => enemy.id === event.enemyId)?.hp ?? 0;
        write(JOURNEY.battleStarted(nameOf(content, 'enemies', event.enemyId)));
        break;
      case 'battle_turn_started':
        turn = { dealt: 0, absorbed: 0, taken: 0, healed: 0 };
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
        if (turn) {
          turn.dealt += enemyHp - event.enemyHp;
          turn.absorbed += event.absorbed;
        }
        enemyHp = event.enemyHp;
        break;
      case 'student_damaged':
        if (turn) {
          turn.taken += hp - event.hp;
        }
        hp = event.hp;
        break;
      case 'battle_turn_played':
        turnsPlayed = event.turn;
        if (turn) {
          addGain(JOURNEY.battleTurn(event.turn, turn));
        }
        turn = null;
        break;
      case 'armor_break_gained':
        addGain(JOURNEY.armorBreak(event.hits));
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
      case 'enemy_shielded':
      case 'enemy_phase_changed':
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
