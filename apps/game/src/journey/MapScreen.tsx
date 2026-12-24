import type { GameContent } from '@mkt/content';
import { firstClearId } from '@mkt/core';
import type { DayDefinition, RunState } from '@mkt/core';
import { useEffect, useMemo, useRef } from 'react';
import { JOURNEY } from '../strings.ts';
import { AbandonRun } from './AbandonRun.tsx';
import { CHAPTER_ID, chapterOf, hintText, messageOf, nameOf, runContextOf } from './chapter.ts';
import { combatText } from './describe.ts';
import { diaryOf } from './diary.ts';
import type { DiaryEntry } from './diary.ts';
import { DiaryList } from './DiaryList.tsx';
import type { JourneySession, JourneyState } from './journey-session.ts';
import { isRewardNear } from './outcome.ts';
import { ProblemLine }from './ProblemLine.tsx';
import { useFocusWhenLost } from './use-focus-when-lost.ts';

interface MapScreenProps {
  readonly content: GameContent;
  readonly journey: JourneySession;
  readonly state: JourneyState;
  readonly onEnterDay: () => void;
  readonly onLeave: () => void;
}

const NO_ENTRIES: readonly DiaryEntry[] = [];

/** The fight of a day is announced, its title and story are not. */
function fightText(content: GameContent, { nodes }: DayDefinition): string | null {
  const node = nodes.find(({ kind }) => kind === 'battle');
  const enemy =
    node?.kind === 'battle' ? content.catalog.enemies.find(({ id }) => id === node.enemyId) : undefined;
  return enemy ? JOURNEY.fight[enemy.tier] : null;
}

function DayItem({
  content,
  day,
  run,
  entries,
  onEnterDay,
}: {
  readonly content: GameContent;
  readonly day: DayDefinition;
  readonly run: RunState | null;
  readonly entries: readonly DiaryEntry[];
  readonly onEnterDay: () => void;
}) {
  const status = run === null || day.day > run.day ? 'locked' : day.day === run.day ? 'current' : 'past';
  const title = JOURNEY.day(
    day.day,
    status === 'locked' ? nameOf(content, 'locations', day.locationId) : messageOf(content, day.titleKey),
  );
  const fight = fightText(content, day);
  const note = [JOURNEY.dayStatus[status], ...(fight === null ? [] : [fight])].join(' · ');
  return (
    <li data-day={status} aria-current={status === 'current' ? 'step' : undefined}>
      {status === 'past' ? (
        <details>
          <summary>
            <strong>{title}</strong>
            <span>{note}</span>
          </summary>
          <DiaryList entries={entries.filter((entry) => entry.day === day.day)} />
        </details>
      ) : status === 'current' ? (
        <button type="button" className="choice" onClick={onEnterDay}>
          <strong>{title}</strong>
          <span>{note}</span>
        </button>
      ) : (
        <p>
          <strong>{title}</strong>
          <span>{note}</span>
        </p>
      )}
    </li>
  );
}

/**
 * Also where a run starts. A finished run leaves the map, but its result can be opened again: the
 * app may have been closed before anybody saw it.
 */
export function MapScreen({ content, journey, state, onEnterDay, onLeave }: MapScreenProps) {
  const { profile, problem, busy } = state;
  const chapter = chapterOf(content, CHAPTER_ID);
  const saved = profile?.run ?? null;
  const run = saved?.phase.kind === 'finished' ? null : saved;
  // The texts of an older version may be gone.
  const hasResult =
    saved?.phase.kind === 'finished' &&
    saved.phase.result !== 'abandoned' &&
    runContextOf(content, saved.chapterId, saved.contentVersion) !== null;
  const entries = useMemo(() => (run ? diaryOf(content, run) : NO_ENTRIES), [content, run]);
  const isUnsaved = problem?.kind === 'save';
  const regionRef = useRef<HTMLElement>(null);
  useFocusWhenLost(regionRef, run?.runId);
  useEffect(() => {
    // A run is given up at the bottom of the map, and the next one starts at the top.
    regionRef.current?.scrollTo(0, 0);
  }, [run?.runId]);

  const start = async (companionId: string) => {
    await journey.start(chapter.id, companionId);
    const { problem: failure, profile: latest } = journey.getState();
    if (!failure && latest?.run && latest.run.phase.kind !== 'finished') {
      onEnterDay();
    }
  };

  const isCleared = profile?.ledger.some(({ operationId }) => operationId === firstClearId(chapter.id)) ?? false;
  const { firstClearCoins, firstClearItemId, replayCoins } = chapter.rewards;
  const reward = isCleared
    ? JOURNEY.reward(replayCoins, null)
    : JOURNEY.reward(
        firstClearCoins,
        firstClearItemId === undefined ? null : nameOf(content, 'items', firstClearItemId),
      );

  return (
    <div className="panel">
      <section className="story" ref={regionRef} aria-label={JOURNEY.mapRegion} tabIndex={0}>
        <h1>{messageOf(content, chapter.titleKey)}</h1>
        <p>{reward}</p>
        {isCleared && firstClearItemId !== undefined && (
          <p>{JOURNEY.owned(nameOf(content, 'items', firstClearItemId), profile?.coins ?? 0)}</p>
        )}
        {run ? (
          <>
            <h2>{JOURNEY.hintsTitle}</h2>
            {run.hintIds.length === 0 ? (
              <p>{JOURNEY.noHints}</p>
            ) : (
              <ul className="hints">
                {run.hintIds.map((hintId) => (
                  <li key={hintId}>{hintText(content, hintId)}</li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <>
            {hasResult && (
              <button type="button" className="secondary-action" onClick={onEnterDay}>
                {JOURNEY.lastResult}
              </button>
            )}
            <p id="companion-prompt" className="prompt">
              {JOURNEY.chooseCompanion}
            </p>
            <div className="choices" role="group" aria-labelledby="companion-prompt">
              {content.catalog.companions.map(({ id }) => (
                <button
                  key={id}
                  type="button"
                  className="choice"
                  aria-disabled={busy || isUnsaved}
                  onClick={() => void start(id)}
                >
                  <strong>{JOURNEY.goWith(nameOf(content, 'companions', id))}</strong>
                  <span>{combatText(content, 'companions', id)}</span>
                </button>
              ))}
            </div>
          </>
        )}
        <h2>{JOURNEY.daysTitle}</h2>
        <ol className="days">
          {chapter.days.map((day) => (
            <DayItem
              key={day.id}
              content={content}
              day={day}
              run={run}
              entries={entries}
              onEnterDay={onEnterDay}
            />
          ))}
        </ol>
        {run && !isRewardNear(content, run) && (
          <AbandonRun
            // Another run starts without the question of this one.
            key={run.runId}
            day={run.day}
            locked={busy || isUnsaved}
            onAbandon={() => void journey.act({ type: 'abandon_run' }, run.revision)}
          />
        )}
      </section>
      <ProblemLine problem={problem} />
      <div className="actions">
        <button type="button" className="secondary-action" onClick={onLeave}>
          {JOURNEY.yard}
        </button>
        {isUnsaved ? (
          <button
            type="button"
            className="primary-action"
            aria-disabled={busy}
            onClick={() => void journey.retry()}
          >
            {JOURNEY.saveRetry}
          </button>
        ) : (
          run && (
            <button type="button" className="primary-action" onClick={onEnterDay}>
              {JOURNEY.enterDay(run.day)}
            </button>
          )
        )}
      </div>
    </div>
  );
}
