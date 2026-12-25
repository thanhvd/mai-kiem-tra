import type { GameContent } from '@mkt/content';
import type { EnglishLevel } from '@mkt/core';
import { questionOf } from '../journey/question.ts';

export const LEVELS = ['A1', 'A2'] as const satisfies readonly EnglishLevel[];

/** Both are about where a bag is, so that only the difficulty differs. */
export const EXAMPLE_QUESTION_ID: Readonly<Record<EnglishLevel, string>> = {
  A1: 'question.a1.place_prepositions.001',
  A2: 'question.a2.identify_by_position.003',
};

/** A sentence shown after such a question, not the question itself. Null when it is gone from the content. */
export function levelExample(content: GameContent, level: EnglishLevel): string | null {
  return questionOf(content, EXAMPLE_QUESTION_ID[level])?.reviewExample ?? null;
}
