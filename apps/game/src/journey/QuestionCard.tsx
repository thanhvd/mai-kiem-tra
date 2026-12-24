import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { QUESTION } from '../strings.ts';
import type { Sound } from '../use-sound.ts';
import type { AskedQuestion, GivenAnswer } from './question.ts';
import { correctText, englishOf } from './question.ts';

type Voice = Pick<Sound, 'playClip' | 'stop' | 'muted'>;

interface VoiceToolsProps {
  /** Null when there is nothing to hear. */
  readonly audioId: string | null;
  readonly voice: Voice;
  /** More buttons for the same row. */
  readonly children?: ReactNode;
}

/** Hearing it is free and never sent anywhere, however often. */
function VoiceTools({ audioId, voice, children }: VoiceToolsProps) {
  const { playClip, stop, muted } = voice;
  const [wasHeard, setHeard] = useState(false);
  const [problem, setProblem] = useState<'muted' | keyof typeof QUESTION.noSound | null>(null);
  // Turning the sound back on solves this one.
  const shown = problem === 'muted' && !muted ? null : problem;

  useEffect(() => stop, [stop]);

  const listen = async (id: string) => {
    const result = await playClip(`${import.meta.env.BASE_URL}audio/${id}.mp3`);
    if (!result.ok) {
      setProblem(result.error.code);
    } else if (result.value === 'muted') {
      setProblem('muted');
    } else if (result.value === 'played') {
      setProblem(null);
      setHeard(true);
    }
  };

  return (
    <>
      <div className="question-tools">
        {audioId !== null && (
          <button type="button" className="secondary-action" onClick={() => void listen(audioId)}>
            <span aria-hidden="true">▶ </span>
            {wasHeard ? QUESTION.listenAgain : QUESTION.listen}
          </button>
        )}
        {children}
      </div>
      {audioId !== null && (
        <p className="note" role="status">
          {shown === null ? '' : shown === 'muted' ? QUESTION.muted : QUESTION.noSound[shown]}
        </p>
      )}
    </>
  );
}

interface QuestionCardProps {
  readonly asked: AskedQuestion;
  readonly promptId: string;
  readonly voice: Voice;
  /** Buttons that look something up. */
  readonly children: ReactNode;
}

/** What is asked. The answers follow it as ordinary choices. */
export function QuestionCard({ asked: { question, helps }, promptId, voice, children }: QuestionCardProps) {
  const isListening = question.type === 'listening';
  return (
    <div className="question">
      <p id={promptId} className="prompt">
        {question.askVi}
      </p>
      {(!isListening || helps.includes('transcript')) && (
        <p className="english" lang="en">
          {englishOf(question)}
        </p>
      )}
      <VoiceTools key={question.id} audioId={isListening ? question.audio.id : null} voice={voice}>
        {children}
      </VoiceTools>
      {helps.includes('hint') && <p className="note">{QUESTION.hint(question.hintVi)}</p>}
    </div>
  );
}

interface AnswerCardProps {
  readonly answer: GivenAnswer;
  readonly voice: Voice;
}

/** Stays until the player goes on, right or wrong. */
export function AnswerCard({ answer: { question, choiceId, correct }, voice }: AnswerCardProps) {
  const lang = question.choicesLang === 'en' ? 'en' : undefined;
  return (
    <div className="question" data-correct={correct}>
      <p className="english" lang="en">
        {englishOf(question)}
      </p>
      {/* Unknown when the notebook shows an answer from before the question was rewritten. */}
      {!correct && question.choices[choiceId] !== undefined && (
        <p>
          {QUESTION.chosen} <span lang={lang}>{question.choices[choiceId]}</span>
        </p>
      )}
      <p>
        <strong>
          {QUESTION.answer} <span lang={lang}>{correctText(question)}</span>
        </strong>
      </p>
      <p>{question.explainVi}</p>
      <p>
        {QUESTION.example} <span lang="en">{question.reviewExample}</span>
      </p>
      <VoiceTools
        key={question.id}
        audioId={question.type === 'listening' ? question.audio.id : null}
        voice={voice}
      />
    </div>
  );
}
