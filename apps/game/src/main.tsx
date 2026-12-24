import { createSaveStore, detectPlatform } from '@mkt/platform';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { createSaveSession } from './save/save-session.ts';
import './styles.css';

const container = document.getElementById('root');
if (!container) {
  throw new Error('Missing #root container');
}

const platform = detectPlatform();
const saveSession = createSaveSession(createSaveStore(platform.ok ? platform.value : 'web'));

createRoot(container).render(
  <StrictMode>
    <App platform={platform} saveSession={saveSession} />
  </StrictMode>,
);
