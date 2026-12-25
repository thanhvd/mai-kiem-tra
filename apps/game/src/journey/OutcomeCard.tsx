import { NOTEBOOK, OUTCOME } from '../strings.ts';
import type { Outcome } from './outcome.ts';

interface OutcomeCardProps {
  readonly outcome: Outcome;
  readonly onOpenNotebook: () => void;
}

/** The end of a run. Everything on it was saved before, so opening it again gives nothing. */
export function OutcomeCard({ outcome, onOpenNotebook }: OutcomeCardProps) {
  const { title, reasons, rewards, helpers, tips } = outcome;
  return (
    <div className="outcome">
      <h1>{title}</h1>
      {reasons.map((reason) => (
        <p key={reason}>{reason}</p>
      ))}
      <h2>{OUTCOME.rewardsTitle}</h2>
      <ul className="gains">
        {rewards.map((reward) => (
          <li key={reward}>{reward}</li>
        ))}
      </ul>
      {tips.length > 0 && (
        <>
          <h2>{OUTCOME.tipsTitle}</h2>
          <ul className="skills">
            {tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </>
      )}
      {helpers.length > 0 && (
        <>
          <h2>{OUTCOME.helpersTitle}</h2>
          <ul className="skills">
            {helpers.map(({ id, name, text }) => (
              <li key={id}>
                <strong>{name}</strong> {text}
              </li>
            ))}
          </ul>
        </>
      )}
      <button type="button" className="secondary-action" onClick={onOpenNotebook}>
        {NOTEBOOK.open}
      </button>
    </div>
  );
}
