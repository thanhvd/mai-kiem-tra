import type { GameContent } from '@mkt/content';
import type { EnglishLevel, LearningAttempt } from '@mkt/core';
import type { GivenAnswer } from './question.ts';
import { questionOf } from './question.ts';

export interface NotebookEntry {
  /** The newest answer to this question. */
  readonly answer: GivenAnswer;
  readonly level: EnglishLevel;
  readonly times: number;
}

/**
 * Every question the player ever answered, the last one first. Only a view of the saved answers:
 * passing a question by leaves no answer, and looking here changes nothing. Questions this version
 * of the game no longer has are left out. T19 adds the review schedule.
 */
export function notebookOf(
  content: GameContent,
  attempts: readonly LearningAttempt[],
  /** Waits for an answer right now, so its page would give that away. */
  openQuestionId: string | null = null,
): readonly NotebookEntry[] {
  const entries = new Map<string, NotebookEntry>();
  for (const { questionId, choiceId, correct, level } of attempts) {
    const question = questionOf(content, questionId);
    if (question && questionId !== openQuestionId) {
      const times = (entries.get(questionId)?.times ?? 0) + 1;
      // Taken out first, so that it moves to the end.
      entries.delete(questionId);
      entries.set(questionId, { answer: { question, choiceId, correct }, level, times });
    }
  }
  return [...entries.values()].reverse();
}
