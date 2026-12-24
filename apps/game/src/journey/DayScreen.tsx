import type { GameContent } from '@mkt/content';
import type { RunState } from '@mkt/core';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { BattleStatus } from '../battle/BattleStatus.tsx';
import { SkillList } from '../battle/SkillList.tsx';
import type { BattlePlayback, BattleSpeed } from '../battle/use-battle-playback.ts';
import { BATTLE, JOURNEY } from '../strings.ts';
import { autoStep } from './auto-walk.ts';
import { dayOf, messageOf, nameOf } from './chapter.ts';
import { diaryOf, latestLines, withoutLastStep } from './diary.ts';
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
  /** Belongs to the app, because the scene shows the same step. */
  readonly playback: BattlePlayback;
  readonly speed: BattleSpeed;
  /** The player stopped the battle. Only counts while there is one. */
  readonly paused: boolean;
  readonly onToggleAuto: () => void;
  readonly onNextSpeed: () => void;
  readonly onPause: (paused: boolean) => void;
  readonly onLeave: () => void;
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
  playback,
  speed,
  paused,
  onToggleAuto,
  onNextSpeed,
  onPause,
  onLeave,
}: DayScreenProps) {
  const promptId = useId();
  const regionRef = useRef<HTMLElement>(null);
  const [isDiaryOpen, setDiaryOpen] = useState(false);
  const [areSkillsOpen, setSkillsOpen] = useState(false);
  const { act, retry } = journey;
  const { phase, revision } = run;
  const { view, skip } = playback;
  /** The result is saved, but the player has not seen it yet, so nothing below may give it away. */
  const isPlaying = playback.beat !== null;
  const isFighting = isPlaying || phase.kind === 'battle';
  const isPaused = paused && isFighting;
  const isBoss =
    view !== null && content.catalog.enemies.find(({ id }) => id === view.battle.enemyId)?.tier === 'boss';
  /** Not while milk is offered: that choice needs the whole story, and has no button to unfold it. */
  const isFolded = isBoss && isFighting && !isDiaryOpen;
  // "Recovered" is only news. Everything else has to be read before the walk goes on.
  const isStopped = !focused || isPaused || (state.problem !== null && state.problem.kind !== 'recovered');
  useAutoWalk(content, run, auto && !isStopped && !isPlaying, act);

  const day = dayOf(content, run);
  const told = useMemo(() => (isPlaying ? withoutLastStep(run) : run), [run, isPlaying]);
  const entries = useMemo(
    () => diaryOf(content, told).filter((entry) => entry.day === told.day),
    [content, told],
  );
  const latest = useMemo(() => (isFolded ? latestLines(content, told) : []), [content, told, isFolded]);
  const { prompt, choices, next } = isPlaying
    ? { prompt: null, choices: [], next: null }
    : movesOf(content, run);
  const isUnsaved = state.problem?.kind === 'save';
  const locked = state.busy || isUnsaved;
  const step = `${String(revision)}.${String(isPlaying)}`;
  const tap = useSettledTap(step);

  useEffect(() => {
    const region = regionRef.current;
    if (!region) {
      return;
    }
    const scrollTo = (target: Element) => {
      region.scrollTop += target.getBoundingClientRect().top - region.getBoundingClientRect().top - 12;
    };
    const latestEntry = region.querySelector('.diary > li:last-child');
    const status = region.querySelector('.battle-status');
    if (isFighting && status) {
      // A battle grows inside one entry, so only its newest line has to stay, and always the HP.
      const newest = region.querySelector('.battle-latest') ?? [...region.querySelectorAll('.diary li')].at(-1);
      const needed = newest && status.getBoundingClientRect().bottom - newest.getBoundingClientRect().top;
      scrollTo(newest && needed !== undefined && needed + 24 <= region.clientHeight ? newest : status);
    } else if (latestEntry && latestEntry !== region.querySelector('.diary > li:first-child')) {
      // Shows what just happened, with the question below it.
      scrollTo(latestEntry);
    } else {
      region.scrollTop = 0;
    }
  }, [step, entries, isFighting, isDiaryOpen]);
  useEffect(() => {
    if (areSkillsOpen) {
      document.getElementById('battle-skills')?.scrollIntoView({ block: 'nearest' });
    }
  }, [areSkillsOpen]);
  useFocusWhenLost(regionRef, step);

  return (
    <div
      className="panel"
      data-layout={isFolded ? 'boss' : undefined}
      onKeyDown={(event) => {
        // A held key would press every button that turns up in that place.
        if (event.key === 'Enter' && event.repeat) {
          event.preventDefault();
        }
      }}
    >
      <p className="stats">
        <span>{JOURNEY.spirit(view?.hp ?? run.hp, run.maxHp)}</span>
        {/* No use in a battle, where a small screen with large type needs the line for the HP. */}
        {!isFighting && <span>{JOURNEY.xp(run.xp)}</span>}
      </p>
      <section className="story" ref={regionRef} aria-label={JOURNEY.diaryRegion} tabIndex={0}>
        <h1>{JOURNEY.day(run.day, day ? messageOf(content, day.titleKey) : '')}</h1>
        {day && <p className="place">{nameOf(content, 'locations', day.locationId)}</p>}
        <div role="log" id="battle-diary">
          {isFolded ? (
            <ul className="gains battle-latest">
              {latest.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : (
            <DiaryList entries={entries} />
          )}
        </div>
        {view && <BattleStatus content={content} view={view} showNext={!isPlaying && phase.kind === 'battle'} />}
        {isFighting && (
          <div className="battle-tools">
            <button type="button" className="secondary-action" onClick={onNextSpeed}>
              {BATTLE.speedLabel[speed]}
            </button>
            <button
              type="button"
              className="secondary-action"
              aria-pressed={paused}
              onClick={() => {
                onPause(!paused);
              }}
            >
              {BATTLE.pause}
            </button>
            {isBoss && (
              <button
                type="button"
                className="secondary-action"
                aria-expanded={isDiaryOpen}
                aria-controls="battle-diary"
                onClick={() => {
                  setDiaryOpen(!isDiaryOpen);
                }}
              >
                {BATTLE.diary}
              </button>
            )}
            <button
              type="button"
              className="secondary-action"
              aria-expanded={areSkillsOpen}
              onClick={() => {
                setSkillsOpen(!areSkillsOpen);
              }}
            >
              {BATTLE.skills}
            </button>
          </div>
        )}
        {isFighting && areSkillsOpen && <SkillList content={content} run={run} />}
        {prompt !== null && (
          <p id={promptId} className="prompt">
            {prompt}
          </p>
        )}
        {!isPlaying && phase.kind === 'english' && <p className="note">{JOURNEY.englishLater}</p>}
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
        {isUnsaved ? '' : isPaused ? BATTLE.paused : auto && !isPlaying ? autoText(content, run, isStopped) : ''}
      </p>
      <div className="actions">
        {(isPlaying || phase.kind !== 'finished') && (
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
        ) : isPlaying ? (
          <button
            type="button"
            className="primary-action"
            onClick={() => {
              tap(() => {
                onPause(false);
                skip();
              });
            }}
          >
            {BATTLE.skip}
          </button>
        ) : next ? (
          <button
            type="button"
            className="primary-action"
            aria-disabled={locked}
            onClick={() => {
              tap(() => {
                onPause(false);
                void act(next.action, revision);
              });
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
