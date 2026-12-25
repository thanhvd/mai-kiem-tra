import type { GameContent } from '@mkt/content';
import type { LearningAttempt } from '@mkt/core';
import { useMemo, useRef } from 'react';
import { NOTEBOOK } from '../strings.ts';
import type { Sound } from '../use-sound.ts';
import { notebookOf } from './notebook.ts';
import { englishOf } from './question.ts';
import { AnswerCard } from './QuestionCard.tsx';
import { useFocusWhenLost } from './use-focus-when-lost.ts';

interface NotebookScreenProps {
  readonly content: GameContent;
  readonly attempts: readonly LearningAttempt[];
  /** Kept out until it is answered. */
  readonly openQuestionId: string | null;
  readonly sound: Sound;
  readonly onLeave: () => void;
}

export function NotebookScreen({ content, attempts, openQuestionId, sound, onLeave }: NotebookScreenProps) {
  const regionRef = useRef<HTMLElement>(null);
  useFocusWhenLost(regionRef, 'notebook');
  const entries = useMemo(
    () => notebookOf(content, attempts, openQuestionId),
    [content, attempts, openQuestionId],
  );
  const isOneMissing = attempts.some(({ questionId }) => questionId === openQuestionId);
  return (
    <div className="panel">
      <section className="story" ref={regionRef} aria-label={NOTEBOOK.region} tabIndex={0}>
        <h1>{NOTEBOOK.title}</h1>
        {isOneMissing && <p>{NOTEBOOK.openQuestion}</p>}
        {entries.length === 0 ? (
          !isOneMissing && <p>{NOTEBOOK.empty}</p>
        ) : (
          <>
            <p className="note">{NOTEBOOK.intro}</p>
            <ul className="days">
              {entries.map(({ answer, level, times }) => (
                <li key={answer.question.id}>
                  <details>
                    <summary>
                      <strong lang="en">{englishOf(answer.question)}</strong>
                      <span>{NOTEBOOK.note(level, answer.correct, times)}</span>
                    </summary>
                    <AnswerCard answer={answer} voice={sound} />
                  </details>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      <div className="actions">
        <button type="button" className="primary-action" onClick={onLeave}>
          {NOTEBOOK.close}
        </button>
      </div>
    </div>
  );
}
