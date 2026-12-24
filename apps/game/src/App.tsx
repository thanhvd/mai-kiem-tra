import type { GameContent } from '@mkt/content';
import { DEFAULT_STUDENT } from '@mkt/core';
import type { LearningAttempt, Result, StudentLook } from '@mkt/core';
import type { PlatformError, RuntimePlatform } from '@mkt/platform';
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { BagScreen } from './bag/BagScreen.tsx';
import { captionOf } from './battle/caption.ts';
import { NEXT_SPEED, useBattlePlayback } from './battle/use-battle-playback.ts';
import type { BattleSpeed } from './battle/use-battle-playback.ts';
import { GameCanvas } from './GameCanvas.tsx';
import type { SceneStatus } from './GameCanvas.tsx';
import { AbandonRun } from './journey/AbandonRun.tsx';
import { DayScreen } from './journey/DayScreen.tsx';
import type { JourneySession } from './journey/journey-session.ts';
import { MapScreen } from './journey/MapScreen.tsx';
import { NotebookScreen } from './journey/NotebookScreen.tsx';
import { ProblemLine } from './journey/ProblemLine.tsx';
import { askedQuestionOf, lastAnswerOf } from './journey/question.ts';
import { useAppFocus } from './journey/use-auto-walk.ts';
import { useFocusWhenLost } from './journey/use-focus-when-lost.ts';
import { useSettledTap } from './journey/use-settled-tap.ts';
import { SoundToggle } from './SoundToggle.tsx';
import { SaveLine } from './save/SaveLine.tsx';
import type { SaveSession } from './save/save-session.ts';
import { BAG, JOURNEY, NOTEBOOK, PLATFORM_ERROR_TEXT, SOUND_ERROR_TEXT, STRINGS, STUDENT } from './strings.ts';
import { StudentScreen } from './student/StudentScreen.tsx';
import { useOfflineReady } from './use-offline-ready.ts';
import { useSound } from './use-sound.ts';
import type { Sound } from './use-sound.ts';

/** Null in every other build, so the shipped game does not contain the panel. */
const DeviceReport =
  import.meta.env.MODE === 'device'
    ? lazy(async () => ({
        default: (await import('./diagnostics/DeviceReport.tsx')).DeviceReport,
      }))
    : null;

const NO_ATTEMPTS: readonly LearningAttempt[] = [];

type Screen = 'yard' | 'map' | 'day' | 'notebook' | 'student' | 'bag';

interface AppProps {
  readonly platform: Result<RuntimePlatform, PlatformError>;
  readonly saveSession: SaveSession;
  readonly content: GameContent;
  readonly journey: JourneySession;
  /** Only the trial build listens, to leave pauses out of the time played. */
  readonly onPlayStateChange?: (next: { readonly active: boolean; readonly auto: boolean }) => void;
}

/** The scene first, then what the student just did, with a sound problem added to it. */
function statusText(scene: SceneStatus, soundError: Sound['error'], greetings: number, name: string): string {
  if (scene === 'failed') {
    return STRINGS.sceneFailed;
  }
  if (scene === 'loading') {
    return STRINGS.sceneLoading;
  }
  if (greetings === 0) {
    return '';
  }
  const greeting = STRINGS.greetings[greetings % 2 === 1 ? 0 : 1](name);
  return soundError ? `${greeting} ${SOUND_ERROR_TEXT[soundError]}` : greeting;
}

export function App({ platform, saveSession, content, journey, onPlayStateChange }: AppProps) {
  const [scene, setScene] = useState<SceneStatus>('loading');
  const [sceneReadyAt, setSceneReadyAt] = useState(0);
  /** Greetings since the app was opened. The saved total is in `save`. */
  const [greetings, setGreetings] = useState(0);
  const [screen, setScreen] = useState<Screen>('yard');
  /** Where closing the notebook leads. */
  const [notebookFrom, setNotebookFrom] = useState<Screen>('yard');
  const [auto, setAuto] = useState(false);
  const [speed, setSpeed] = useState<BattleSpeed>(1);
  const [paused, setPaused] = useState(false);
  /** The step whose answer the player has read. Not saved: reading it twice does no harm. */
  const [answerRead, setAnswerRead] = useState<string | null>(null);
  /** The unsaved look while the student is being edited. */
  const [previewLook, setPreviewLook] = useState<StudentLook | null>(null);
  /** Times the student screen or the bag was left, for the taps below. */
  const [edits, setEdits] = useState(0);
  const settledTap = useSettledTap(edits);
  const focused = useAppFocus();
  const yardRef = useRef<HTMLElement>(null);
  useFocusWhenLost(yardRef, screen, false);
  const sound = useSound();
  const { muted, error, play, toggleMuted } = sound;
  const save = useSyncExternalStore(
    saveSession.subscribe,
    saveSession.getState,
    saveSession.getState,
  );
  const journeyState = useSyncExternalStore(journey.subscribe, journey.getState, journey.getState);
  const offlineReady = useOfflineReady(platform.ok ? platform.value : null, scene === 'ready');

  useEffect(() => {
    void saveSession.load();
    void journey.load();
  }, [saveSession, journey]);

  useEffect(() => {
    onPlayStateChange?.({ active: focused && !paused, auto });
  }, [onPlayStateChange, focused, paused, auto]);

  const onSceneChange = useCallback((next: SceneStatus) => {
    setScene(next);
    setSceneReadyAt(performance.now());
  }, []);

  // Runs inside the click or tap itself, which is what lets audio start.
  const greet = useCallback(() => {
    play('greet');
    setGreetings((count) => count + 1);
    saveSession.recordGreeting();
  }, [play, saveSession]);

  const openYard = () => {
    setScreen('yard');
  };
  const openNotebook = () => {
    setNotebookFrom(screen);
    setScreen('notebook');
  };
  const leaveStudent = () => {
    setPreviewLook(null);
    setEdits((count) => count + 1);
    openYard();
  };
  const leaveBag = () => {
    setEdits((count) => count + 1);
    openYard();
  };
  /** The buttons below "Hủy", "Lưu thay đổi" and "Sân trường" must not take the second half of a double tap on them. */
  const tapInYard = (run: () => void) => {
    if (edits === 0) {
      run();
    } else {
      settledTap(run);
    }
  };
  const { status, problem, profile, isRunBlocked, isEditDropped } = journeyState;
  const yardProblemText =
    problem?.kind === 'moved' && (isEditDropped || isRunBlocked)
      ? [isEditDropped && STUDENT.dropped, isRunBlocked && JOURNEY.runBlocked].filter(Boolean).join(' ')
      : undefined;
  const student = profile?.student ?? DEFAULT_STUDENT;
  const isEditLocked = journeyState.busy || problem?.kind === 'save';
  const run = profile?.run ?? null;
  const isRunOpen = run !== null && run.phase.kind !== 'finished';

  const dayRun = screen === 'day' ? run : null;
  const answerId = run && `${run.runId}.${String(run.revision)}`;
  const answer = useMemo(
    () => (dayRun && answerId !== answerRead ? lastAnswerOf(content, dayRun) : null),
    [content, dayRun, answerId, answerRead],
  );
  const isHeld = paused || !focused || answer !== null;
  const playback = useBattlePlayback(content, dayRun, speed, isHeld, problem?.kind !== 'moved');
  const { beat, view } = playback;
  if (paused && !beat && run?.phase.kind !== 'battle') {
    // The pause button is gone with the battle, so it must not hold the next one.
    setPaused(false);
  }
  const revision = run?.revision ?? 0;
  const battle = useMemo(
    () =>
      view && {
        key: beat?.key ?? `still.${String(revision)}`,
        view,
        beat,
        rate: speed === 'off' ? 1 : speed,
        isHeld,
      },
    [view, beat, revision, speed, isHeld],
  );

  const yard = (
    <div className="panel">
      {/* Focusable, so the keyboard can scroll it when the text is enlarged. */}
      <section className="story" ref={yardRef} aria-label={STRINGS.storyRegion} tabIndex={0}>
        <h1>{STRINGS.title}</h1>
        <p>{STRINGS.story(student.name)}</p>
        {!platform.ok && <p>{PLATFORM_ERROR_TEXT[platform.error.code]}</p>}
        <SaveLine save={save} name={student.name} onRetry={() => void saveSession.retry()} />
        {offlineReady && <p className="offline-line">{STRINGS.offlineReady}</p>}
        {profile && (
          <>
            <div className="yard-links">
              <button type="button" className="secondary-action" onClick={openNotebook}>
                {NOTEBOOK.open}
              </button>
              <button
                type="button"
                className="secondary-action"
                aria-disabled={isEditLocked}
                aria-describedby={profile.lastEditId === null ? 'student-note' : undefined}
                onClick={() => {
                  if (!isEditLocked) {
                    setScreen('student');
                  }
                }}
              >
                {profile.lastEditId === null ? STUDENT.create : STUDENT.edit}
              </button>
              <button
                type="button"
                className="secondary-action"
                aria-disabled={isEditLocked}
                onClick={() => {
                  if (!isEditLocked) {
                    setScreen('bag');
                  }
                }}
              >
                {BAG.open}
              </button>
            </div>
            {profile.lastEditId === null && (
              <p id="student-note" className="note">
                {STUDENT.createNote}
              </p>
            )}
          </>
        )}
        {run && isRunBlocked && problem?.kind !== 'save' && (
          <AbandonRun
            day={run.day}
            locked={journeyState.busy}
            onAbandon={() => {
              void journey.act({ type: 'abandon_run' }, run.revision).then(() => {
                yardRef.current?.focus({ preventScroll: true });
              });
            }}
          />
        )}
        {DeviceReport && scene === 'ready' && (
          <Suspense>
            <DeviceReport
              platform={platform.ok ? platform.value : platform.error.code}
              sceneReadyAt={sceneReadyAt}
              restoredGreetings={save.restored}
              saveStatus={save.error ? `${save.status} (${save.error})` : save.status}
              offlineReady={offlineReady}
            />
          </Suspense>
        )}
      </section>
      <ProblemLine problem={problem} text={yardProblemText} />
      <p className="status" role="status">
        {statusText(scene, error, greetings, student.name)}
      </p>
      <div className="actions">
        <button
          type="button"
          className="primary-action greet-action"
          onClick={() => {
            tapInYard(greet);
          }}
        >
          {STRINGS.greetButton(student.name)}
        </button>
        {status === 'open_failed' ? (
          <button type="button" className="primary-action" onClick={() => void journey.retry()}>
            {JOURNEY.reopen}
          </button>
        ) : status === 'loading' ? (
          <button type="button" className="primary-action" aria-disabled="true">
            {JOURNEY.loading}
          </button>
        ) : problem?.kind === 'save' ? (
          <button
            type="button"
            className="primary-action"
            aria-disabled={journeyState.busy}
            onClick={() => void journey.retry()}
          >
            {JOURNEY.saveRetry}
          </button>
        ) : (
          !isRunBlocked && (
            <button
              type="button"
              className="primary-action"
              onClick={() => {
                tapInYard(() => {
                  setScreen(isRunOpen ? 'day' : 'map');
                });
              }}
            >
              {isRunOpen ? JOURNEY.resume : JOURNEY.start}
            </button>
          )
        )}
      </div>
    </div>
  );

  return (
    <main className="schoolyard">
      <div className="scene">
        <GameCanvas
          status={scene}
          greetings={greetings}
          battle={battle}
          look={previewLook ?? student.look}
          onStatusChange={onSceneChange}
          onMinhTapped={greet}
        />
        {/* The diary says the same once the turn is over, so it is not announced twice. */}
        {beat && !answer && (
          <p className="battle-caption" aria-hidden="true">
            {captionOf(content, beat)}
          </p>
        )}
        {screen === 'day' && (isRunOpen || beat) && (
          <button
            type="button"
            className="secondary-action map-button"
            onClick={() => {
              setScreen('map');
            }}
          >
            {JOURNEY.map}
          </button>
        )}
        <SoundToggle muted={muted} onToggle={toggleMuted} />
      </div>
      {screen === 'yard' ? (
        yard
      ) : screen === 'day' && run ? (
        <DayScreen
          content={content}
          journey={journey}
          state={journeyState}
          run={run}
          auto={auto}
          focused={focused}
          playback={playback}
          speed={speed}
          paused={paused}
          answer={answer}
          sound={sound}
          onAnswerRead={() => {
            setAnswerRead(answerId);
          }}
          onToggleAuto={() => {
            setAuto((on) => !on);
          }}
          onNextSpeed={() => {
            setSpeed((now) => NEXT_SPEED[now]);
          }}
          onPause={setPaused}
          onLeave={openYard}
          onReplay={() => {
            setScreen('map');
          }}
          onOpenNotebook={openNotebook}
        />
      ) : screen === 'notebook' ? (
        <NotebookScreen
          content={content}
          attempts={profile?.attempts ?? NO_ATTEMPTS}
          openQuestionId={(run && askedQuestionOf(content, run)?.question.id) ?? null}
          sound={sound}
          onLeave={() => {
            setScreen(notebookFrom);
          }}
        />
      ) : screen === 'student' && profile ? (
        <StudentScreen
          content={content}
          journey={journey}
          state={journeyState}
          profile={profile}
          onPreview={setPreviewLook}
          onLeave={leaveStudent}
        />
      ) : screen === 'bag' && profile ? (
        <BagScreen content={content} journey={journey} state={journeyState} profile={profile} onLeave={leaveBag} />
      ) : (
        <MapScreen
          content={content}
          journey={journey}
          state={journeyState}
          onEnterDay={() => {
            setScreen('day');
          }}
          onLeave={openYard}
        />
      )}
    </main>
  );
}
