import type { GameContent } from '@mkt/content';
import { availableOptions, createBattleRules } from '@mkt/core';
import type {
  ChapterDefinition,
  DayDefinition,
  DayNode,
  EventCard,
  EventOption,
  RunContext,
  RunState,
} from '@mkt/core';

/** The only chapter until T17 adds the first two. */
export const CHAPTER_ID = 'c3';

export function messageOf({ messages }: GameContent, key: string): string {
  return messages[key] ?? key;
}

export function chapterOf({ chapters }: GameContent, chapterId: string): ChapterDefinition {
  const chapter = chapters.find(({ id }) => id === chapterId);
  if (!chapter) {
    throw new Error(`No chapter ${chapterId}`);
  }
  return chapter;
}

/** Null when this build does not hold that version of the chapter. */
export function runContextOf(
  content: GameContent,
  chapterId: string,
  contentVersion: string | null,
): RunContext | null {
  const chapter = content.chapters.find(({ id }) => id === chapterId);
  if (!chapter || (contentVersion !== null && contentVersion !== chapter.contentVersion)) {
    return null;
  }
  return {
    contentVersion: chapter.contentVersion,
    chapter,
    questions: content.questions.map(({ id, rev, contexts, objective, choices, correct, type }) => ({
      id,
      rev,
      contexts,
      objectiveId: objective,
      choiceIds: Object.keys(choices),
      correctChoiceIds: correct,
      isListening: type === 'listening',
    })),
    hintSkillIds: content.catalog.skills.flatMap(({ id, givesHint }) => (givesHint ? [id] : [])),
    battleRules: createBattleRules(content.catalog),
  };
}

export function nameOf(
  { catalog, messages }: GameContent,
  group: 'companions' | 'locations' | 'enemies' | 'skills' | 'items' | 'habits' | 'objectives',
  id: string,
): string {
  const records: readonly { readonly id: string; readonly nameKey: string }[] = catalog[group];
  const key = records.find((record) => record.id === id)?.nameKey ?? id;
  return messages[key] ?? key;
}

export function hintText(content: GameContent, hintId: string): string {
  return messageOf(content, content.catalog.hints.find(({ id }) => id === hintId)?.textKey ?? hintId);
}

export function dayOf(content: GameContent, run: RunState): DayDefinition | undefined {
  return chapterOf(content, run.chapterId).days.find(({ day }) => day === run.day);
}

/** The node the run waits in. Undefined in the phases that have none. */
export function nodeOf(content: GameContent, run: RunState): DayNode | undefined {
  const { phase } = run;
  return 'nodeId' in phase ? dayOf(content, run)?.nodes.find(({ id }) => id === phase.nodeId) : undefined;
}

function cardsOf(content: GameContent, chapterId: string): readonly EventCard[] {
  return chapterOf(content, chapterId).pools.flatMap(({ cards, fallback }) => [...cards, fallback]);
}

export function cardText(content: GameContent, chapterId: string, cardId: string): string {
  return messageOf(content, cardsOf(content, chapterId).find(({ id }) => id === cardId)?.textKey ?? cardId);
}

/** What can be chosen right now, by the same rule core uses to accept the choice. */
export function currentOptions(content: GameContent, run: RunState): readonly EventOption[] {
  const { phase, chapterId, flags } = run;
  const node = nodeOf(content, run);
  const card = phase.kind === 'card' ? cardsOf(content, chapterId).find(({ id }) => id === phase.cardId) : undefined;
  const options = node?.kind === 'choice' ? node.options : card?.options;
  return availableOptions<EventOption>(options ?? [], new Set(flags));
}

export function optionLabel(content: GameContent, chapterId: string, optionId: string): string {
  const options: readonly EventOption[] = [
    ...chapterOf(content, chapterId)
      .days.flatMap(({ nodes }) => nodes)
      .flatMap((node) => (node.kind === 'choice' ? node.options : [])),
    ...cardsOf(content, chapterId).flatMap((card) => card.options),
  ];
  return messageOf(content, options.find(({ id }) => id === optionId)?.labelKey ?? optionId);
}
