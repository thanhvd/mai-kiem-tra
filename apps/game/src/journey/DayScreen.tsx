import type { GameContent } from '@mkt/content';
import type { BattleState, RunState } from '@mkt/core';
import { useEffect, useId, useMemo, useRef } from 'react';
import { JOURNEY } from '../strings.ts';
import { autoStep } from './auto-walk.ts';
import { dayOf, messageOf, nameOf } from './chapter.ts';
import { diaryOf } from './diary.ts';
import { DiaryList } from './DiaryList.tsx';
import type { JourneySession, JourneyState } from './journey-session.ts';
import { movesOf } from './moves.ts';
import { ProblemLine } from './ProblemLine.tsx';
import { useAutoWalk } from './use-auto-walk.ts';
import { useFocusWhenLost } from './use-focus-when-lost.ts';
import { useSettledTap } from './use-settled-tap.ts';

interface DayScreenProps {
  readonly content: GameContent;
  readonly journey: JourneySession;
  readonly state: JourneyState;
  readonly run: RunState;
  /** The player's wish. It stays on while the walk waits for a decision. */
  readonly auto: boolean;
  /** False while the player looks at something else. Watched by the app, so no change is missed. */
  readonly focused: boolean;
  readonly onToggleAuto: () => void;
  readonly onLeave: () => void;
}

function BattleStatus({ content, battle }: { readonly content: GameContent; readonly battle: BattleState }) {
  const { enemyId, enemyHp, shield, turn, turnLimit } = battle;
  const maxHp = content.catalog.enemies.find(({ id }) => id === enemyId)?.hp ?? enemyHp;
  return (
    <div className="battle-status">
      <strong>{nameOf(content, 'enemies', enemyId)}</strong>
      <span>{JOURNEY.enemyHp(enemyHp, maxHp)}</span>
      {shield > 0 && <span>{JOURNEY.shield(shield)}</span>}
      <span>{JOURNEY.turnsPlayed(turn, turnLimit)}</span>
    </div>
  );
}

function autoText(content: GameContent, run: RunState, isPaused: boolean): string {
  if (run.phase.kind === 'finished') {
    return '';
  }
  if (isPaused) {
    return JOURNEY.autoPaused;
  }
  if (!autoStep(content, run)) {
    return JOURNEY.autoWaiting;
  }
  return run.phase.kind === 'english' ? JOURNEY.autoEnglish : JOURNEY.autoWalking;
}

export function DayScreen({
  content,
  journey,
  state,
  run,
  auto,
  focused,
  onToggleAuto,
  onLeave,
}: DayScreenProps) {
  const promptId = useId();
  const regionRef = useRef<HTMLElement>(null);
  const { act, retry } = journey;
  const { phase, revision } = run;
  // "Recovered" is only news. Everything else has to be read before the walk goes on.
  const isStopped = !focused || (state.problem !== null && state.problem.kind !== 'recovered');
  useAutoWalk(content, run, auto && !isStopped, act);

  const day = dayOf(content, run);
  const entries = useMemo(
    () => diaryOf(content, run).filter((entry) => entry.day === run.day),
    [content, run],
  );
  const { prompt, choices, next } = movesOf(content, run);
  const isUnsaved = state.problem?.kind === 'save';
  const locked = state.busy || isUnsaved;
  const isMidBattle = phase.kind === 'battle' && phase.battle.turn > 0;
  const tap = useSettledTap(revision);

  useEffect(() => {
    const region = regionRef.current;
    if (!region) {
      return;
    }
    // Shows what just happened, with the question below it.
    const latest = region.querySelector<HTMLElement>('.diary > li:last-child');
    region.scrollTop = isMidBattle
      ? region.scrollHeight // A battle grows inside one entry. Its newest turn and HP are at the end.
      : entries.length > 1 && latest
        ? region.scrollTop + latest.getBoundingClientRect().top - region.getBoundingClientRect().top - 12
        : 0;
  }, [revision, entries, isMidBattle]);
  useFocusWhenLost(regionRef, revision);

  return (
    <div
      className="panel"
      onKeyDown={(event) => {
        // A held key would press every button that turns up in that place.
        if (event.key === 'Enter' && event.repeat) {
          event.preventDefault();
        }
      }}
    >
      <p className="stats">
        <span>{JOURNEY.spirit(run.hp, run.maxHp)}</span>
        <span>{JOURNEY.xp(run.xp)}</span>
      </p>
      <section className="story" ref={regionRef} aria-label={JOURNEY.diaryRegion} tabIndex={0}>
        <h1>{JOURNEY.day(run.day, day ? messageOf(content, day.titleKey) : '')}</h1>
        {day && <p className="place">{nameOf(content, 'locations', day.locationId)}</p>}
        <div role="log">
          <DiaryList entries={entries} />
        </div>
        {phase.kind === 'battle' && <BattleStatus content={content} battle={phase.battle} />}
        {prompt !== null && (
          <p id={promptId} className="prompt">
            {prompt}
          </p>
        )}
        {phase.kind === 'english' && <p className="note">{JOURNEY.englishLater}</p>}
        {choices.length > 0 && (
          <div
            className="choices"
            role="group"
            {...(prompt === null ? { 'aria-label': JOURNEY.choices } : { 'aria-labelledby': promptId })}
          >
            {choices.map(({ id, label, detail, action }) => (
              <button
                key={id}
                type="button"
                className="choice"
                aria-disabled={locked}
                onClick={() => {
                  tap(() => void act(action, revision));
                }}
              >
                <strong>{label}</strong>
                {detail !== '' && <span>{detail}</span>}
              </button>
            ))}
          </div>
        )}
      </section>
      <ProblemLine problem={state.problem} />
      <p className="status" role="status">
        {/* Room is short with large type, and the problem above already says why it stopped. */}
        {auto && !isUnsaved ? autoText(content, run, isStopped) : ''}
      </p>
      <div className="actions">
        {phase.kind !== 'finished' && (
          <button type="button" className="secondary-action" aria-pressed={auto} onClick={onToggleAuto}>
            {JOURNEY.auto}
          </button>
        )}
        {isUnsaved ? (
          <button
            type="button"
            className="primary-action"
            aria-disabled={state.busy}
            onClick={() => void retry()}
          >
            {JOURNEY.saveRetry}
          </button>
        ) : next ? (
          <button
            type="button"
            className="primary-action"
            aria-disabled={locked}
            onClick={() => {
              tap(() => void act(next.action, revision));
            }}
          >
            {next.label}
          </button>
        ) : (
          phase.kind === 'finished' && (
            <button
              type="button"
              className="primary-action"
              onClick={() => {
                tap(onLeave);
              }}
            >
              {JOURNEY.backToYard}
            </button>
          )
        )}
      </div>
    </div>
  );
}
