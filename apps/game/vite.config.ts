import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { offlineWorker } from './vite/offline-worker.ts';

export default defineConfig({
  // Relative URLs work for static hosting and inside the Capacitor WebView.
  base: './',
  // Voices of the listening questions, copied as they are and kept offline with the rest.
  publicDir: '../../packages/content/public',
  plugins: [react(), offlineWorker()],
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // package_web.py refuses source maps in the shipped package.
    sourcemap: false,
  },
});
