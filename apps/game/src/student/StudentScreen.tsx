import type { GameContent } from '@mkt/content';
import { BODY_IDS, chapterToUnlock, cleanName, HAIR_IDS, MAX_NAME_LENGTH, SHIRT_IDS } from '@mkt/core';
import type { ProfileState, ShirtId, StudentLook, StudentProfile } from '@mkt/core';
import { useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { chapterOf, messageOf } from '../journey/chapter.ts';
import type { JourneyProblem, JourneySession, JourneyState } from '../journey/journey-session.ts';
import { ProblemLine } from '../journey/ProblemLine.tsx';
import { useFocusWhenLost } from '../journey/use-focus-when-lost.ts';
import { useSettledTap } from '../journey/use-settled-tap.ts';
import { JOURNEY, STUDENT } from '../strings.ts';
import { levelExample, LEVELS } from './level-example.ts';

interface OptionGroupProps<Id extends string> {
  readonly title: string;
  readonly ids: readonly Id[];
  readonly chosen: Id;
  readonly disabled: boolean;
  readonly labelOf: (id: Id) => string;
  /** Read out together with the label. */
  readonly detailOf?: (id: Id) => ReactNode;
  readonly isLocked?: (id: Id) => boolean;
  readonly onChoose: (id: Id) => void;
  readonly children?: ReactNode;
}

function OptionGroup<Id extends string>({
  title,
  ids,
  chosen,
  disabled,
  labelOf,
  detailOf,
  isLocked,
  onChoose,
  children,
}: OptionGroupProps<Id>) {
  const group = useId();
  return (
    <fieldset className="options" disabled={disabled}>
      <legend>{title}</legend>
      {children}
      <div className="option-list">
        {ids.map((id) => {
          const detail = detailOf?.(id);
          const locked = isLocked?.(id) ?? false;
          return (
            <label key={id} className="option" data-locked={locked || undefined}>
              <input
                type="radio"
                name={group}
                value={id}
                checked={id === chosen}
                disabled={locked}
                onChange={() => {
                  onChoose(id);
                }}
              />
              <span>
                <strong>{labelOf(id)}</strong>
                {detail && <span className="option-detail">{detail}</span>}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

interface StudentScreenProps {
  readonly content: GameContent;
  readonly journey: JourneySession;
  readonly state: JourneyState;
  readonly profile: ProfileState;
  /** Lets the scene wear the draft. It is not saved, and ends when the screen is left. */
  readonly onPreview: (look: StudentLook) => void;
  readonly onLeave: () => void;
}

/** Holds the draft. The profile only changes through the one command that saves all of it. */
export function StudentScreen({ content, journey, state, profile, onPreview, onLeave }: StudentScreenProps) {
  const regionRef = useRef<HTMLElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const nameId = useId();
  const noteId = useId();
  const errorId = useId();
  const [draft, setDraft] = useState<StudentProfile>(profile.student);
  /** The profile the player knows about. A save from another tab makes it older than the current one. */
  const [baseRevision, setBaseRevision] = useState(profile.revision);
  const [isNameWrong, setNameWrong] = useState(false);
  const { problem, busy, isEditDropped } = state;
  /** Left from before. If it dropped an edit, that draft is gone and cannot be saved again. */
  const [problemAtOpen] = useState(problem);
  /** The command is waiting and cannot be taken back, so the draft has to stay what it says. */
  const isUnsaved = problem?.kind === 'save';
  const locked = busy || isUnsaved;
  const tap = useSettledTap(isUnsaved);
  useFocusWhenLost(regionRef, 'student');

  const change = (patch: Partial<StudentProfile>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    if (patch.look) {
      onPreview(next.look);
    }
  };
  const wear = (patch: Partial<StudentLook>) => {
    change({ look: { ...draft.look, ...patch } });
  };

  const settle = async (sending: Promise<void>) => {
    await sending;
    const { profile: latest, problem: failure } = journey.getState();
    if (failure?.kind === 'moved') {
      setBaseRevision(latest?.revision ?? baseRevision);
    } else if (latest?.lastEditId !== profile.lastEditId) {
      onLeave();
    }
  };
  const save = () => {
    const name = cleanName(draft.name);
    if (name === null) {
      setNameWrong(true);
      nameRef.current?.focus();
      return;
    }
    const student = { ...draft, name };
    // What is shown is what is sent, also while it waits for a second try.
    setDraft(student);
    // A new object, so that the scene tries again if it could not draw this look before.
    onPreview({ ...student.look });
    void settle(journey.editStudent(student, baseRevision));
  };

  const onNameKey = (event: KeyboardEvent) => {
    if (event.key !== 'Enter') {
      return;
    }
    event.preventDefault();
    // Enter also ends a word in the input methods for Vietnamese. Safari says so only by the code 229.
    const isTyping = event.nativeEvent.isComposing || event.keyCode === 229;
    if (!isTyping && !event.repeat && !locked) {
      tap(save);
    }
  };

  const shirtChapter = (shirtId: ShirtId) =>
    // What is worn already may stay, as in core.
    shirtId === profile.student.look.shirtId ? null : chapterToUnlock(profile.ledger, shirtId);
  const problemText = (now: JourneyProblem | null) => {
    if (now?.kind === 'moved' && isEditDropped) {
      return now === problemAtOpen ? STUDENT.dropped : STUDENT.moved;
    }
    if (now?.kind !== 'save' || now.code === 'newer_version') {
      return undefined;
    }
    return now.code === 'storage_full' ? STUDENT.storageFull : STUDENT.notSaved;
  };

  return (
    <div
      className="panel"
      onKeyDown={(event) => {
        // A held key would press the button that comes next in that place.
        if (event.key === 'Enter' && event.repeat) {
          event.preventDefault();
        }
      }}
    >
      <section className="story" ref={regionRef} aria-label={STUDENT.region} tabIndex={0}>
        <h1>{STUDENT.title}</h1>
        <div className="text-field">
          <label htmlFor={nameId}>{STUDENT.name}</label>
          <input
            ref={nameRef}
            id={nameId}
            type="text"
            value={draft.name}
            readOnly={locked}
            autoComplete="off"
            autoCapitalize="words"
            spellCheck={false}
            enterKeyHint="done"
            aria-invalid={isNameWrong}
            aria-describedby={isNameWrong ? `${errorId} ${noteId}` : noteId}
            onChange={(event) => {
              setNameWrong(false);
              change({ name: event.target.value });
            }}
            onKeyDown={onNameKey}
          />
          {isNameWrong && (
            <p id={errorId} className="field-error" role="alert">
              {STUDENT.nameInvalid(MAX_NAME_LENGTH)}
            </p>
          )}
          <p id={noteId} className="note">
            {STUDENT.nameNote(MAX_NAME_LENGTH)}
          </p>
        </div>
        <OptionGroup
          title={STUDENT.bodyTitle}
          ids={BODY_IDS}
          chosen={draft.look.bodyId}
          disabled={locked}
          labelOf={(id) => STUDENT.bodies[id]}
          onChoose={(bodyId) => {
            wear({ bodyId });
          }}
        />
        <OptionGroup
          title={STUDENT.hairTitle}
          ids={HAIR_IDS}
          chosen={draft.look.hairId}
          disabled={locked}
          labelOf={(id) => STUDENT.hairs[id]}
          onChoose={(hairId) => {
            wear({ hairId });
          }}
        />
        <OptionGroup
          title={STUDENT.shirtTitle}
          ids={SHIRT_IDS}
          chosen={draft.look.shirtId}
          disabled={locked}
          labelOf={(id) => STUDENT.shirts[id]}
          isLocked={(id) => shirtChapter(id) !== null}
          detailOf={(id) => {
            const chapterId = shirtChapter(id);
            // Chapter IDs are "c" and the number.
            return (
              chapterId !== null &&
              STUDENT.shirtLocked(chapterId.slice(1), messageOf(content, chapterOf(content, chapterId).titleKey))
            );
          }}
          onChoose={(shirtId) => {
            wear({ shirtId });
          }}
        />
        <OptionGroup
          title={STUDENT.levelTitle}
          ids={LEVELS}
          chosen={draft.level}
          disabled={locked}
          labelOf={(id) => STUDENT.levels[id]}
          detailOf={(id) => {
            const example = levelExample(content, id);
            return (
              example !== null && (
                <>
                  {STUDENT.example} <span lang="en">{example}</span>
                </>
              )
            );
          }}
          onChoose={(level) => {
            change({ level });
          }}
        >
          <p className="note">{STUDENT.levelNote}</p>
        </OptionGroup>
      </section>
      <ProblemLine problem={problem} text={problemText(problem)} />
      <div className="actions">
        <button
          type="button"
          className="secondary-action"
          aria-disabled={busy}
          onClick={() => {
            if (!busy) {
              tap(onLeave);
            }
          }}
        >
          {/* A waiting command goes on waiting in the yard, so leaving is not cancelling. */}
          {isUnsaved ? JOURNEY.yard : STUDENT.cancel}
        </button>
        <button
          type="button"
          className="primary-action"
          aria-disabled={busy}
          onClick={() => {
            if (!busy) {
              tap(
                isUnsaved
                  ? () => {
                      void settle(journey.retry());
                    }
                  : save,
              );
            }
          }}
        >
          {isUnsaved ? JOURNEY.saveRetry : STUDENT.save}
        </button>
      </div>
    </div>
  );
}
