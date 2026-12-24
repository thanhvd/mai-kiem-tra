import { SAVE_ERROR_TEXT, STRINGS } from '../strings.ts';
import type { SaveState } from './save-session.ts';

interface SaveLineProps {
  readonly save: SaveState;
  /** Of the student who was greeted. */
  readonly name: string;
  readonly onRetry: () => void;
}

/** Says "saved" only after the device has confirmed the write. */
export function SaveLine({ save, name, onRetry }: SaveLineProps) {
  if (save.error) {
    return (
      <div className="save-line" data-save={save.status}>
        <p role="alert">{SAVE_ERROR_TEXT[save.error]}</p>
        <button type="button" className="secondary-action" onClick={onRetry}>
          {STRINGS.saveRetry}
        </button>
      </div>
    );
  }
  return (
    <p className="save-line" data-save={save.status}>
      {save.status === 'saved' && STRINGS.saved(name, save.greetings)}
      {save.status === 'saving' && STRINGS.saving}
    </p>
  );
}
