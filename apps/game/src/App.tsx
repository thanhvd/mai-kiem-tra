import type { GameContent } from '@mkt/content';
import type { Result } from '@mkt/core';
import type { PlatformError, RuntimePlatform } from '@mkt/platform';
import { Suspense, lazy, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { GameCanvas } from './GameCanvas.tsx';
import type { SceneStatus } from './GameCanvas.tsx';
import { DayScreen } from './journey/DayScreen.tsx';
import type { JourneySession } from './journey/journey-session.ts';
import { MapScreen } from './journey/MapScreen.tsx';
import { ProblemLine } from './journey/ProblemLine.tsx';
import { useAppFocus } from './journey/use-auto-walk.ts';
import { useFocusWhenLost } from './journey/use-focus-when-lost.ts';
import { SoundToggle } from './SoundToggle.tsx';
import { SaveLine } from './save/SaveLine.tsx';
import type { SaveSession } from './save/save-session.ts';
import { JOURNEY, PLATFORM_ERROR_TEXT, SOUND_ERROR_TEXT, STRINGS } from './strings.ts';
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

interface AppProps {
  readonly platform: Result<RuntimePlatform, PlatformError>;
  readonly saveSession: SaveSession;
  readonly content: GameContent;
  readonly journey: JourneySession;
}

/** The scene first, then what Minh just did, with a sound problem added to it. */
function statusText(scene: SceneStatus, soundError: Sound['error'], greetings: number): string {
  if (scene === 'failed') {
    return STRINGS.sceneFailed;
  }
  if (scene === 'loading') {
    return STRINGS.sceneLoading;
  }
  if (greetings === 0) {
    return '';
  }
  const greeting = STRINGS.greetings[greetings % 2 === 1 ? 0 : 1];
  return soundError ? `${greeting} ${SOUND_ERROR_TEXT[soundError]}` : greeting;
}

export function App({ platform, saveSession, content, journey }: AppProps) {
  const [scene, setScene] = useState<SceneStatus>('loading');
  const [sceneReadyAt, setSceneReadyAt] = useState(0);
  /** Greetings since the app was opened. The saved total is in `save`. */
  const [greetings, setGreetings] = useState(0);
  const [screen, setScreen] = useState<'yard' | 'map' | 'day'>('yard');
  const [auto, setAuto] = useState(false);
  const focused = useAppFocus();
  const yardRef = useRef<HTMLElement>(null);
  useFocusWhenLost(yardRef, screen, false);
  const { muted, error, play, toggleMuted } = useSound();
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
  const { status, problem, profile } = journeyState;
  const run = profile?.run ?? null;
  const isRunOpen = run !== null && run.phase.kind !== 'finished';

  const yard = (
    <div className="panel">
      {/* Focusable, so the keyboard can scroll it when the text is enlarged. */}
      <section className="story" ref={yardRef} aria-label={STRINGS.storyRegion} tabIndex={0}>
        <h1>{STRINGS.title}</h1>
        <p>{STRINGS.story}</p>
        {!platform.ok && <p>{PLATFORM_ERROR_TEXT[platform.error.code]}</p>}
        <SaveLine save={save} onRetry={() => void saveSession.retry()} />
        {offlineReady && <p className="offline-line">{STRINGS.offlineReady}</p>}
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
      <ProblemLine problem={problem} />
      <p className="status" role="status">
        {statusText(scene, error, greetings)}
      </p>
      <div className="actions">
        <button type="button" className="primary-action greet-action" onClick={greet}>
          {STRINGS.greetButton}
        </button>
        {status === 'open_failed' ? (
          <button type="button" className="primary-action" onClick={() => void journey.retry()}>
            {JOURNEY.reopen}
          </button>
        ) : status === 'loading' ? (
          <button type="button" className="primary-action" aria-disabled="true">
            {JOURNEY.loading}
          </button>
        ) : (
          problem?.kind !== 'run_blocked' && (
            <button
              type="button"
              className="primary-action"
              onClick={() => {
                setScreen(isRunOpen ? 'day' : 'map');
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
          onStatusChange={onSceneChange}
          onMinhTapped={greet}
        />
        {screen === 'day' && isRunOpen && (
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
          onToggleAuto={() => {
            setAuto((on) => !on);
          }}
          onLeave={openYard}
        />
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
