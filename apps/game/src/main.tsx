import { loadGameContent } from '@mkt/content';
import { createProfileSession, createSaveStore, detectPlatform } from '@mkt/platform';
import { StrictMode } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { runContextOf } from './journey/chapter.ts';
import { createJourneySession } from './journey/journey-session.ts';
import { newId, newSeed } from './journey/random.ts';
import { createSaveSession } from './save/save-session.ts';
import './styles.css';

const container = document.getElementById('root');
if (!container) {
  throw new Error('Missing #root container');
}
const content = loadGameContent();
if (!content.ok) {
  // `validate:content` refuses such a build long before a player can open it.
  throw new Error(content.error.code);
}
const gameContent = content.value;

const platform = detectPlatform();
const store = createSaveStore(platform.ok ? platform.value : 'web');
const saveSession = createSaveSession(store);
const journey = createJourneySession({
  session: createProfileSession({
    store,
    contextFor: (chapterId, contentVersion) => runContextOf(gameContent, chapterId, contentVersion),
    gear: gameContent.catalog,
    newProfileId: newId,
  }),
  now: Date.now,
  newId,
  newSeed,
});

const root = createRoot(container);
const render = (page: ReactNode) => {
  root.render(<StrictMode>{page}</StrictMode>);
};
const game = { platform, saveSession, content: gameContent, journey };

// Every other build drops this branch, so the shipped game records nothing.
if (import.meta.env.MODE === 'trial') {
  void import('./trial/start-trial.tsx').then(({ startTrial }) => {
    startTrial(journey, render, (onPlayStateChange) => <App {...game} onPlayStateChange={onPlayStateChange} />);
  });
} else {
  render(<App {...game} />);
}
