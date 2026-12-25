import { execFileSync } from 'node:child_process';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { offlineWorker } from './vite/offline-worker.ts';

/** Commit of a trial build, so records of two versions are never added up. New files count as changes too. */
function commit(): string {
  const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  try {
    return git('rev-parse', '--short=12', 'HEAD') + (git('status', '--porcelain') === '' ? '' : '-dirty');
  } catch {
    return 'unknown';
  }
}

export default defineConfig(({ mode }) => ({
  // Relative URLs work for static hosting and inside the Capacitor WebView.
  base: './',
  // Voices of the listening questions, copied as they are and kept offline with the rest.
  publicDir: '../../packages/content/public',
  plugins: [react(), offlineWorker()],
  ...(mode === 'trial' ? { define: { __TRIAL_BUILD__: JSON.stringify(commit()) } } : {}),
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  build: {
    // A trial never lands in the folder that is packaged and shipped.
    outDir: mode === 'trial' ? 'dist-trial' : 'dist',
    emptyOutDir: true,
    // package_web.py refuses source maps in the shipped package.
    sourcemap: false,
  },
}));
