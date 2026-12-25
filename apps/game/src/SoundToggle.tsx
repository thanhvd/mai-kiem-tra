import { STRINGS } from './strings.ts';

interface SoundToggleProps {
  readonly muted: boolean;
  readonly onToggle: () => void;
}

/** The icon changes shape, not only colour, between on and off. */
export function SoundToggle({ muted, onToggle }: SoundToggleProps) {
  return (
    <button
      type="button"
      className="sound-toggle"
      aria-label={STRINGS.soundToggle}
      aria-pressed={!muted}
      onClick={onToggle}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path className="sound-toggle-speaker" d="M3 9.500v5h4l5 4v-13l-5 4z" />
        <path d={muted ? 'M15.500 9l6 6m0-6l-6 6' : 'M15.500 9q2 3 0 6m3-9q4 6 0 12'} />
      </svg>
    </button>
  );
}
