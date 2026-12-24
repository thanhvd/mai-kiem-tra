import type { ReactNode } from 'react';
import type { JourneySession } from '../journey/journey-session.ts';
import { createTrialRecorder, readTrialLog } from './trial-log.ts';
import type { PlayState, TrialStorage } from './trial-log.ts';
import { TrialReport } from './TrialReport.tsx';
import './trial.css';

/** Set by vite.config.ts in the trial mode. */
declare const __TRIAL_BUILD__: string;

const KEY = 'mkt.trial';
const storage: TrialStorage = {
  read: () => localStorage.getItem(KEY),
  write: (value) => {
    localStorage.setItem(KEY, value);
  },
};

/** The report at `#trial`, or the game with a recorder next to it. The game looks the same. */
export function startTrial(
  journey: JourneySession,
  render: (page: ReactNode) => void,
  game: (onPlayStateChange: (next: PlayState) => void) => ReactNode,
): void {
  window.addEventListener('hashchange', () => {
    location.reload();
  });
  if (location.hash === '#trial') {
    render(<TrialReport log={readTrialLog(storage)} />);
    return;
  }
  const recorder = createTrialRecorder({ storage, build: __TRIAL_BUILD__, now: () => performance.now() });
  journey.subscribe(() => {
    recorder.record(journey.getState());
  });
  render(game(recorder.setPlayState));
}
