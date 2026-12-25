import type { GameContent } from '@mkt/content';
import type { RunState } from '@mkt/core';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { BattleStatus } from '../battle/BattleStatus.tsx';
import { SkillList } from '../battle/SkillList.tsx';
import type { BattlePlayback, BattleSpeed } from '../battle/use-battle-playback.ts';
import { BATTLE, JOURNEY, OUTCOME, QUESTION } from '../strings.ts';
import type { Sound } from '../use-sound.ts';
import { autoStep } from './auto-walk.ts';
import { dayOf, messageOf, nameOf } from './chapter.ts';
import { diaryOf, latestLines, withoutLastStep } from './diary.ts';
import { DiaryList } from './DiaryList.tsx';
import type { JourneySession, JourneyState } from './journey-session.ts';
import { movesOf } from './moves.ts';
import type { Move, Moves } from './moves.ts';
import { outcomeOf } from './outcome.ts';
import { OutcomeCard } from './OutcomeCard.tsx';
import { PictureChoice } from './PictureChoice.tsx';
import { ProblemLine } from './ProblemLine.tsx';
import { askedQuestionOf } from './question.ts';
import type { GivenAnswer } from './question.ts';
import { AnswerCard, QuestionCard } from './QuestionCard.tsx';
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
  /** Just given, and not yet read. Everything else waits until it is, also the battle after it. */
  readonly answer: GivenAnswer | null;
  readonly sound: Sound;
  readonly onAnswerRead: () => void;
  readonly onToggleAuto: () => void;
  readonly onNextSpeed: () => void;
  readonly onPause: (paused: boolean) => void;
  readonly onLeave: () => void;
  /** Goes to where the next run starts. */
  readonly onReplay: () => void;
  readonly onOpenNotebook: () => void;
}

const NO_MOVES: Moves = { prompt: null, choices: [], next: null, offer: null, helps: [] };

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
  answer,
  sound,
  onAnswerRead,
  onToggleAuto,
  onNextSpeed,
  onPause,
  onLeave,
  onReplay,
  onOpenNotebook,
}: DayScreenProps) {
  const promptId = useId();
  const regionRef = useRef<HTMLElement>(null);
  const [isDiaryOpen, setDiaryOpen] = useState(false);
  const [areSkillsOpen, setSkillsOpen] = useState(false);
  /** The step and choice that was tapped once and needs a second, deliberate tap. */
  const [askedAgain, setAskedAgain] = useState<string | null>(null);
  const { act, retry } = journey;
  const { phase, revision } = run;
  const { view, skip } = playback;
  /** The result is saved, but the player has not seen it yet, so nothing below may give it away. */
  const isPlaying = playback.beat !== null && !answer;
  const asked = isPlaying || answer ? null : askedQuestionOf(content, run);
  /** A question needs the room of the battle around it, which stands still meanwhile. */
  const isFighting = !asked && !answer && (isPlaying || phase.kind === 'battle');
  const isPaused = paused && isFighting;
  const isBoss =
    view !== null && content.catalog.enemies.find(({ id }) => id === view.battle.enemyId)?.tier === 'boss';
  /** Not while milk is offered: that choice needs the whole story, and has no button to unfold it. */
  const isFolded = isBoss && isFighting && !isDiaryOpen;
  // "Recovered" is only news. Everything else has to be read before the walk goes on.
  const isStopped = !focused || isPaused || (state.problem !== null && state.problem.kind !== 'recovered');
  useAutoWalk(content, run, auto && !isStopped && !isPlaying && !answer, act);

  const day = dayOf(content, run);
  // The card with the answer says what the last step would add to the diary, and more.
  const isHeldBack = isPlaying || answer !== null;
  const told = useMemo(() => (isHeldBack ? withoutLastStep(run) : run), [run, isHeldBack]);
  const { profile } = state;
  const outcome = useMemo(
    () => (isHeldBack || !profile ? null : outcomeOf(content, profile, run)),
    [content, profile, run, isHeldBack],
  );
  const entries = useMemo(
    () =>
      diaryOf(content, told).filter(
        // The card above the diary lists the reward already.
        (entry) => entry.day === told.day && !(outcome && entry.text === JOURNEY.rewarded),
      ),
    [content, told, outcome],
  );
  const latest = useMemo(() => (isFolded ? latestLines(content, told) : []), [content, told, isFolded]);
  const moves = isHeldBack ? NO_MOVES : movesOf(content, run, profile?.student.level);
  const { next, offer, helps } = moves;
  const confirming = moves.choices.find(
    ({ id, confirm }) => confirm && askedAgain === `${run.runId}.${String(revision)}.${id}`,
  );
  const isConfirming = confirming !== undefined;
  const prompt = confirming?.confirm ?? moves.prompt;
  const choices = confirming ? [confirming] : moves.choices;
  const isUnsaved = state.problem?.kind === 'save';
  const locked = state.busy || isUnsaved;
  const step = `${String(revision)}.${String(isPlaying)}.${String(answer !== null)}.${String(isConfirming)}`;
  const tap = useSettledTap(step);
  const choose = ({ action }: Pick<Move, 'action'>) => {
    tap(() => {
      onPause(false);
      void act(action, revision);
    });
  };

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
    const question = region.querySelector('.question') ?? (isConfirming ? region.querySelector('.prompt') : null);
    if (region.querySelector('.outcome')) {
      region.scrollTop = 0;
    } else if (question) {
      scrollTo(question);
    } else if (isFighting && status) {
      // A battle grows inside one entry, so only its newest line has to stay, and always the HP.
      const newest = region.querySelector('.battle-latest') ?? [...region.querySelectorAll('.diary li')].at(-1);
      const prompt = region.querySelector('.english-offer');
      const fits = (first: Element, last: Element) =>
        last.getBoundingClientRect().bottom - first.getBoundingClientRect().top + 24 <= region.clientHeight;
      scrollTo(newest && fits(newest, status) ? newest : status);
      if (prompt && fits(status, prompt)) {
        // The way to the question has to be seen, even if the start of the news makes room for it.
        const hidden = prompt.getBoundingClientRect().bottom + 12 - region.getBoundingClientRect().bottom;
        region.scrollTop += Math.max(0, hidden);
      }
    } else if (latestEntry && latestEntry !== region.querySelector('.diary > li:first-child')) {
      // Shows what just happened, with the question below it.
      scrollTo(latestEntry);
    } else {
      region.scrollTop = 0;
    }
  }, [step, entries, isFighting, isDiaryOpen, isConfirming]);
  useEffect(() => {
    if (areSkillsOpen) {
      document.getElementById('battle-skills')?.scrollIntoView({ block: 'nearest' });
    }
  }, [areSkillsOpen]);
  useFocusWhenLost(regionRef, step);

  const statusLine = () => {
    if (isUnsaved) {
      // Room is short with large type, and the problem above already says why it stopped.
      return '';
    }
    if (answer) {
      return answer.correct ? QUESTION.right : QUESTION.wrong;
    }
    if (isPaused) {
      return BATTLE.paused;
    }
    return auto && !isPlaying ? autoText(content, run, isStopped) : '';
  };
  const DayTitle = outcome ? 'h2' : 'h1';
  const englishOffer = offer && (
    <div className="english-offer">
      <p className="note">{offer.text}</p>
      {offer.moves.map((move) => (
        <button
          key={move.id}
          type="button"
          className="secondary-action"
          aria-disabled={locked}
          onClick={() => {
            choose(move);
          }}
        >
          {move.label}
          {move.detail !== '' && <span>{move.detail}</span>}
        </button>
      ))}
    </div>
  );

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
      {/* The card says how it ended, and needs the room on a small screen with large type. */}
      {!outcome && (
        <p className="stats">
          <span>{JOURNEY.spirit(view?.hp ?? run.hp, run.maxHp)}</span>
          {/* No use in a battle, where a small screen with large type needs the line for the HP. */}
          {!isFighting && <span>{JOURNEY.xp(run.xp)}</span>}
        </p>
      )}
      <section className="story" ref={regionRef} aria-label={JOURNEY.diaryRegion} tabIndex={0}>
        {outcome && <OutcomeCard outcome={outcome} onOpenNotebook={onOpenNotebook} />}
        <DayTitle>{JOURNEY.day(run.day, day ? messageOf(content, day.titleKey) : '')}</DayTitle>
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
        {view && !asked && !answer && (
          <BattleStatus content={content} view={view} showNext={!isPlaying && phase.kind === 'battle'} />
        )}
        {isFighting && englishOffer}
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
        {answer && <AnswerCard answer={answer} voice={sound} />}
        {asked ? (
          <QuestionCard asked={asked} promptId={promptId} voice={sound}>
            {helps.map((help) => (
              <button
                key={help.id}
                type="button"
                className="secondary-action"
                aria-disabled={locked}
                onClick={() => {
                  choose(help);
                }}
              >
                {help.label}
              </button>
            ))}
          </QuestionCard>
        ) : (
          prompt !== null && (
            <p id={promptId} className="prompt">
              {prompt}
            </p>
          )
        )}
        {!isFighting && englishOffer}
        {choices.length > 0 && (
          <div
            className="choices"
            data-pictures={choices.some(({ picture }) => picture) || undefined}
            role="group"
            {...(prompt === null ? { 'aria-label': JOURNEY.choices } : { 'aria-labelledby': promptId })}
          >
            {confirming && (
              <button
                type="button"
                className="choice"
                // Says that something new is asked, and lets a held key keep the run.
                autoFocus
                aria-describedby={promptId}
                aria-disabled={locked}
                onClick={() => {
                  // The end may be on its way to the disk already, and can no longer be taken back.
                  if (!locked) {
                    tap(() => {
                      setAskedAgain(null);
                    });
                  }
                }}
              >
                <strong>{JOURNEY.acceptDefeatBack}</strong>
              </button>
            )}
            {choices.map(({ id, label, detail, lang, picture, action, confirm }) => (
              <button
                key={id}
                type="button"
                className="choice"
                lang={lang}
                aria-label={picture && label}
                aria-disabled={locked}
                onClick={() => {
                  if (confirm && !confirming) {
                    tap(() => {
                      setAskedAgain(`${run.runId}.${String(revision)}.${id}`);
                    });
                  } else {
                    choose({ action });
                  }
                }}
              >
                {picture ? <PictureChoice picture={picture} /> : <strong>{label}</strong>}
                {detail !== '' && <span>{detail}</span>}
              </button>
            ))}
          </div>
        )}
      </section>
      <ProblemLine problem={state.problem} />
      <p className="status" role="status">
        {statusLine()}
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
        ) : answer ? (
          <button
            type="button"
            className="primary-action"
            onClick={() => {
              tap(onAnswerRead);
            }}
          >
            {QUESTION.done}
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
              choose(next);
            }}
          >
            {next.label}
          </button>
        ) : (
          phase.kind === 'finished' && (
            <>
              <button
                type="button"
                className="secondary-action"
                onClick={() => {
                  tap(onLeave);
                }}
              >
                {JOURNEY.backToYard}
              </button>
              <button
                type="button"
                className="primary-action"
                onClick={() => {
                  tap(onReplay);
                }}
              >
                {OUTCOME.replay}
              </button>
            </>
          )
        )}
      </div>
    </div>
  );
}
