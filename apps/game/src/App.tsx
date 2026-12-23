import type { Result } from '@mkt/core';
import type { PlatformError, RuntimePlatform } from '@mkt/platform';
import { useCallback, useState } from 'react';
import { GameCanvas } from './GameCanvas.tsx';
import type { SceneStatus } from './GameCanvas.tsx';
import { SoundToggle } from './SoundToggle.tsx';
import { PLATFORM_ERROR_TEXT, SOUND_ERROR_TEXT, STRINGS } from './strings.ts';
import { useSound } from './use-sound.ts';
import type { Sound } from './use-sound.ts';

interface AppProps {
  readonly platform: Result<RuntimePlatform, PlatformError>;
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

export function App({ platform }: AppProps) {
  const [scene, setScene] = useState<SceneStatus>('loading');
  const [greetings, setGreetings] = useState(0);
  const { muted, error, play, toggleMuted } = useSound();

  // Runs inside the click or tap itself, which is what lets audio start.
  const greet = useCallback(() => {
    play('greet');
    setGreetings((count) => count + 1);
  }, [play]);

  return (
    <main className="schoolyard">
      <div className="scene">
        <GameCanvas
          status={scene}
          greetings={greetings}
          onStatusChange={setScene}
          onMinhTapped={greet}
        />
        <SoundToggle muted={muted} onToggle={toggleMuted} />
      </div>
      <div className="panel">
        {/* Focusable, so the keyboard can scroll it when the text is enlarged. */}
        <section className="story" aria-label={STRINGS.storyRegion} tabIndex={0}>
          <h1>{STRINGS.title}</h1>
          <p>{STRINGS.story}</p>
          {!platform.ok && <p>{PLATFORM_ERROR_TEXT[platform.error.code]}</p>}
        </section>
        <p className="status" role="status">
          {statusText(scene, error, greetings)}
        </p>
        <button type="button" className="primary-action" onClick={greet}>
          {STRINGS.greetButton}
        </button>
      </div>
    </main>
  );
}
