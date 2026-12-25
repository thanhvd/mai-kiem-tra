import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import type { Plugin } from 'vite';

const WORKER = 'sw.js';

/**
 * Source of the service worker. It keeps one complete copy of a build:
 * installing is all or nothing, and a new version waits until no page uses the
 * old one. It never calls `skipWaiting`, so files cannot change during a run.
 */
function workerSource(version: string, files: Readonly<Record<string, string>>): string {
  return `const PREFIX = 'mai-kiem-tra-';
const CACHE = PREFIX + ${JSON.stringify(version)};
const HASHES = ${JSON.stringify(files)};
const FILES = Object.keys(HASHES);

// The hashes refuse a file of another build, for example while a host updates.
const download = async (files) => {
  const cache = await caches.open(CACHE);
  await cache.addAll(
    files.map((file) => new Request(file, { cache: 'reload', integrity: HASHES[file] })),
  );
};

self.addEventListener('install', (event) => {
  event.waitUntil(download(FILES));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = request.mode === 'navigate' ? './' : request;
    // Hosts often send "Vary: Origin", which would hide a stored script from the
    // page that asks for it. A built file is the same for every request.
    return (await cache.match(key, { ignoreVary: true })) ?? fetch(request);
  })());
});

// Answers true when every file is stored, after fetching any the browser dropped.
self.addEventListener('message', (event) => {
  const port = event.ports[0];
  if (event.data !== 'verify' || !port) return;
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      const found = await Promise.all(FILES.map((file) => cache.match(file)));
      const missing = FILES.filter((_, index) => !found[index]);
      if (missing.length > 0) await download(missing);
      port.postMessage(true);
    } catch {
      port.postMessage(false);
    }
  })());
});
`;
}

/** Writes `sw.js` next to the finished build, listing every file in it. */
export function offlineWorker(): Plugin {
  return {
    name: 'mkt-offline-worker',
    apply: 'build',
    writeBundle({ dir }) {
      if (!dir) {
        throw new Error('The offline worker needs an output directory');
      }
      const files = readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => join(entry.parentPath, entry.name).slice(dir.length + 1))
        .map((path) => path.split(sep).join('/'))
        .filter((path) => path !== WORKER)
        .sort();
      if (!files.includes('index.html')) {
        throw new Error('The offline worker ran before index.html was written');
      }
      const hashes = Object.fromEntries(
        files.map((file) => {
          const hash = createHash('sha256').update(readFileSync(join(dir, file)));
          // Stored as "./", because some hosts redirect "index.html" there.
          return [file === 'index.html' ? './' : `./${file}`, `sha256-${hash.digest('base64')}`];
        }),
      );
      const version = createHash('sha256').update(JSON.stringify(hashes)).digest('hex');
      writeFileSync(join(dir, WORKER), workerSource(version.slice(0, 16), hashes));
    },
  };
}
