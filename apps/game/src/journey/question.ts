import type { GameContent, QuestionContent } from '@mkt/content';
import type { QuestionHelp, RunState } from '@mkt/core';

export interface AskedQuestion {
  readonly question: QuestionContent;
  /** The saved order, so that reopening the game does not move the answers. */
  readonly choiceIds: readonly string[];
  readonly helps: readonly QuestionHelp[];
}

export interface GivenAnswer {
  readonly question: QuestionContent;
  readonly choiceId: string;
  readonly correct: boolean;
}

export function questionOf({ questions }: GameContent, questionId: string): QuestionContent | undefined {
  return questions.find(({ id }) => id === questionId);
}

export function askedQuestionOf(content: GameContent, { phase }: RunState): AskedQuestion | null {
  const open = 'question' in phase ? phase.question : null;
  const question = open ? questionOf(content, open.questionId) : undefined;
  return open && question ? { question, choiceIds: open.choiceOrder, helps: open.helps } : null;
}

/**
 * The answer the last command gave. Read from the saved journal, so its explanation is still there
 * after closing the game on it, while the answer itself was recorded once and for all.
 */
export function lastAnswerOf(content: GameContent, { journal }: RunState): GivenAnswer | null {
  const answer = journal[journal.length - 1]?.events.find((event) => event.type === 'question_answered');
  const question = answer ? questionOf(content, answer.questionId) : undefined;
  return answer && question ? { question, choiceId: answer.choiceId, correct: answer.correct } : null;
}

export function correctText({ choices, correct }: QuestionContent): string {
  return correct.map((choiceId) => choices[choiceId] ?? choiceId).join(' / ');
}

/** The English of the question, heard or read. */
export function englishOf(question: QuestionContent): string {
  return question.type === 'listening' ? question.audio.transcript : question.text;
}
