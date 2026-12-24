import type { GameContent } from '@mkt/content';
import type { GearChange, ProfileState } from '@mkt/core';
import { useId, useMemo, useRef, useState } from 'react';
import type { JourneySession, JourneyState } from '../journey/journey-session.ts';
import { ProblemLine } from '../journey/ProblemLine.tsx';
import { useFocusWhenLost } from '../journey/use-focus-when-lost.ts';
import { useSettledTap } from '../journey/use-settled-tap.ts';
import { BAG, JOURNEY } from '../strings.ts';
import { bagOf, statsText } from './bag.ts';
import type { BagItem } from './bag.ts';

/** Sends a change. `done` is what to say once it is saved. */
type Send = (change: GearChange, done: (profile: ProfileState) => string) => void;

interface BuyButtonProps {
  readonly label: string;
  /** What it is for, read out after the label. */
  readonly name: string;
  readonly missing: number;
  readonly locked: boolean;
  readonly onBuy: () => void;
}

/** Stays in place when the coins do not reach, and says how many are missing. */
function BuyButton({ label, name, missing, locked, onBuy }: BuyButtonProps) {
  const noteId = useId();
  const isShort = missing > 0;
  return (
    <>
      <button
        type="button"
        className="secondary-action"
        aria-label={`${label}: ${name}`}
        aria-disabled={locked || isShort}
        aria-describedby={isShort ? noteId : undefined}
        data-short={isShort || undefined}
        onClick={() => {
          if (!locked && !isShort) {
            onBuy();
          }
        }}
      >
        {label}
      </button>
      {isShort && (
        <span id={noteId} className="gear-missing">
          {BAG.missing(missing)}
        </span>
      )}
    </>
  );
}

interface GearCardProps {
  readonly item: BagItem;
  readonly maxLevel: number;
  readonly locked: boolean;
  readonly send: Send;
}

function GearCard({ item, maxLevel, locked, send }: GearCardProps) {
  const { id, name, slot, level, worn, gives, ifWorn, lockedText, upgrade } = item;
  const wearLabel = worn ? BAG.takeOff : BAG.wear;
  return (
    <li className="gear" data-gear={id} data-worn={worn || undefined} data-locked={lockedText !== null || undefined}>
      <h3>{name}</h3>
      <p className="note">{[...(worn ? [BAG.worn] : []), BAG.level(level, maxLevel), gives].join(' · ')}</p>
      {lockedText !== null && <p className="note">{lockedText}</p>}
      {ifWorn !== null && <p className="note">{ifWorn}</p>}
      {upgrade && <p className="note">{upgrade.text}</p>}
      {lockedText === null && (
        <div className="gear-actions">
          <button
            type="button"
            className="secondary-action"
            aria-label={`${wearLabel}: ${name}`}
            aria-disabled={locked}
            onClick={() => {
              if (!locked) {
                send(worn ? { type: 'take_off', slot } : { type: 'wear', itemId: id }, () =>
                  worn ? BAG.done.take_off(name) : BAG.done.wear(name),
                );
              }
            }}
          >
            {wearLabel}
          </button>
          {upgrade ? (
            <BuyButton
              label={BAG.upgrade(level + 1, upgrade.price)}
              name={name}
              missing={upgrade.missing}
              locked={locked}
              onBuy={() => {
                send({ type: 'upgrade', itemId: id }, ({ coins }) => BAG.done.upgrade(name, level + 1, coins));
              }}
            />
          ) : (
            <span className="gear-missing">{BAG.maxLevel}</span>
          )}
        </div>
      )}
    </li>
  );
}

interface BagScreenProps {
  readonly content: GameContent;
  readonly journey: JourneySession;
  readonly state: JourneyState;
  readonly profile: ProfileState;
  readonly onLeave: () => void;
}

/** Each button is one command, and the screen only shows what the device has confirmed. */
export function BagScreen({ content, journey, state, profile, onLeave }: BagScreenProps) {
  const { problem, busy } = state;
  const { run, coins, revision } = profile;
  const regionRef = useRef<HTMLElement>(null);
  const [message, setMessage] = useState('');
  /** For the change that waits to be sent again. */
  const doneRef = useRef<((profile: ProfileState) => string) | null>(null);
  const bag = useMemo(() => bagOf(content, profile), [content, profile]);
  const isUnsaved = problem?.kind === 'save';
  const locked = busy || isUnsaved;
  // The next level takes the place of the one just bought.
  const tap = useSettledTap(revision);
  // With large type the way out takes the place of "Lưu lại" once that is gone.
  const tapToLeave = useSettledTap(isUnsaved);
  useFocusWhenLost(regionRef, revision);

  const settle = async (sending: Promise<void>) => {
    await sending;
    const { profile: latest, problem: failure } = journey.getState();
    const isSaved = failure === null || failure.kind === 'run_blocked';
    if (isSaved && latest && latest.lastGearId !== profile.lastGearId) {
      setMessage(doneRef.current?.(latest) ?? '');
    }
  };
  const send: Send = (change, done) => {
    tap(() => {
      doneRef.current = done;
      setMessage('');
      void settle(journey.changeGear(change, revision));
    });
  };

  const { habitPurchase } = bag;
  return (
    <div
      className="panel"
      onKeyDown={(event) => {
        // A held key would go on buying.
        if (event.key === 'Enter' && event.repeat) {
          event.preventDefault();
        }
      }}
    >
      <section className="story bag" ref={regionRef} aria-label={BAG.region} tabIndex={0}>
        <h1>{BAG.title}</h1>
        <p data-coins={coins}>{BAG.coins(coins)}</p>
        <p className="note">
          <strong>{BAG.nextRun}:</strong> <span data-stats="next">{bag.stats}</span>.
        </p>
        {run && run.phase.kind !== 'finished' && (
          <p className="note" data-stats="run">
            {BAG.thisRun(statsText(run))}
          </p>
        )}
        {bag.slots.map(({ slot, items }) => (
          <div key={slot}>
            <h2>{BAG.slots[slot]}</h2>
            <ul className="gear-list">
              {items.map((item) => (
                <GearCard key={item.id} item={item} maxLevel={bag.maxLevel} locked={locked} send={send} />
              ))}
            </ul>
          </div>
        ))}
        <h2>{BAG.habitTitle}</h2>
        <p className="note">{habitPurchase ? BAG.habitNote(habitPurchase.price) : BAG.habitOwned}</p>
        <ul className="gear-list">
          {bag.habits.map(({ id, name, practised, gives, ifChosen }) => (
            <li key={id} className="gear" data-gear={id} data-worn={practised || undefined}>
              <h3>{name}</h3>
              <p className="note">{[...(practised ? [BAG.practised] : []), gives].join(' · ')}</p>
              {ifChosen !== null && (
                <>
                  <p className="note">{BAG.ifChosen(ifChosen)}</p>
                  <div className="gear-actions">
                    <BuyButton
                      label={habitPurchase ? BAG.buyHabit(habitPurchase.price) : BAG.changeHabit}
                      name={name}
                      missing={habitPurchase?.missing ?? 0}
                      locked={locked}
                      onBuy={() => {
                        send({ type: 'choose_habit', habitId: id }, (latest) =>
                          BAG.done.choose_habit(name, latest.coins),
                        );
                      }}
                    />
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>
      <ProblemLine problem={problem} />
      <p className="status bag-status" role="status">
        {problem === null || problem.kind === 'run_blocked' ? message : ''}
      </p>
      <div className="actions">
        <button
          type="button"
          className="secondary-action"
          onClick={() => {
            tapToLeave(onLeave);
          }}
        >
          {JOURNEY.yard}
        </button>
        {isUnsaved && (
          <button
            type="button"
            className="primary-action"
            aria-disabled={busy}
            onClick={() => {
              if (!busy) {
                void settle(journey.retry());
              }
            }}
          >
            {JOURNEY.saveRetry}
          </button>
        )}
      </div>
    </div>
  );
}
