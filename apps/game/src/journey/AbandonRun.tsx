import { useId, useState } from 'react';
import { ABANDON } from '../strings.ts';
import { useSettledTap } from './use-settled-tap.ts';

interface AbandonRunProps {
  readonly day: number;
  /** While a command is on its way or waits to be saved. */
  readonly locked: boolean;
  readonly onAbandon: () => void;
}

/** Gives the run up, after saying what that costs. */
export function AbandonRun({ day, locked, onAbandon }: AbandonRunProps) {
  const [isAsking, setAsking] = useState(false);
  /** The question and its focused button are gone then, so the focus goes back to where it came from. */
  const [wasKept, setKept] = useState(false);
  const promptId = useId();
  const detailId = useId();
  // Scrolling to the question can put the last button right under a finger that taps twice.
  const tap = useSettledTap(isAsking);
  if (!isAsking) {
    return (
      <button
        type="button"
        className="secondary-action"
        autoFocus={wasKept}
        onClick={() => {
          setAsking(true);
        }}
      >
        {ABANDON.ask}
      </button>
    );
  }
  return (
    <div role="group" aria-labelledby={promptId}>
      <p id={promptId} className="prompt">
        {ABANDON.prompt(day)}
      </p>
      <p id={detailId} className="note">
        {ABANDON.detail}
      </p>
      <div className="choices">
        {/* First and focused, so that a second tap or a held key keeps the run. */}
        <button
          type="button"
          className="choice"
          autoFocus
          aria-disabled={locked}
          onClick={() => {
            // Giving up may be on its way to the disk already, and can no longer be taken back.
            if (!locked) {
              tap(() => {
                setAsking(false);
                setKept(true);
              });
            }
          }}
        >
          <strong>{ABANDON.keep}</strong>
        </button>
        <button
          type="button"
          className="choice"
          aria-describedby={detailId}
          aria-disabled={locked}
          onClick={() => {
            tap(onAbandon);
          }}
        >
          <strong>{ABANDON.confirm}</strong>
        </button>
      </div>
    </div>
  );
}
