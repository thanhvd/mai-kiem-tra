import { JOURNEY } from '../strings.ts';
import type { JourneyProblem } from './journey-session.ts';

function problemText(problem: JourneyProblem): string {
  switch (problem.kind) {
    case 'open':
    case 'save':
      if (problem.code === 'newer_version') {
        return JOURNEY.newerSave;
      }
      return problem.kind === 'open'
        ? JOURNEY.notOpened
        : problem.code === 'storage_full'
          ? JOURNEY.storageFull
          : JOURNEY.notSaved;
    case 'moved':
      return JOURNEY.moved;
    case 'recovered':
      return JOURNEY.recovered;
    case 'run_blocked':
      return JOURNEY.runBlocked;
    case 'refused':
      return JOURNEY.refused;
  }
}

/** Stays outside the scrolling text, so that it is seen on the smallest screen too. */
export function ProblemLine({
  problem,
  text,
}: {
  readonly problem: JourneyProblem | null;
  /** Instead of the usual words, where a screen can say more exactly what it means there. */
  readonly text?: string | undefined;
}) {
  return problem ? (
    <p className="problem-line" role="alert">
      {text ?? problemText(problem)}
    </p>
  ) : null;
}
