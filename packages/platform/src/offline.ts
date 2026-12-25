import { err, ok } from '@mkt/core';
import type { Result } from '@mkt/core';
import type { RuntimePlatform } from './runtime-platform.ts';

export interface OfflineError {
  readonly code: 'offline_unsupported' | 'offline_incomplete';
}

const WORKER_URL = './sw.js';
const VERIFY_TIMEOUT_MS = 30_000;

/** Resolves once the worker runs. Rejects when its download was incomplete. */
function activated(worker: ServiceWorker): Promise<ServiceWorker> {
  return new Promise((resolve, reject) => {
    const check = () => {
      if (worker.state === 'activated') {
        resolve(worker);
      } else if (worker.state === 'redundant') {
        reject(new Error('Service worker install failed'));
      }
    };
    worker.addEventListener('statechange', check);
    check();
  });
}

/** Asks the worker whether every file is really in its cache. */
function hasEveryFile(worker: ServiceWorker): Promise<boolean> {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const finish = (complete: boolean) => {
      clearTimeout(timer);
      channel.port1.close();
      resolve(complete);
    };
    const timer = setTimeout(finish, VERIFY_TIMEOUT_MS, false);
    channel.port1.onmessage = (event: MessageEvent<unknown>) => {
      finish(event.data === true);
    };
    worker.postMessage('verify', [channel.port2]);
  });
}

/**
 * Succeeds only when the game can start again without a network. The apps carry
 * their files, the browser needs a service worker that has stored all of them.
 */
export async function prepareOffline(
  platform: RuntimePlatform,
): Promise<Result<void, OfflineError>> {
  if (platform !== 'web') {
    return ok(undefined);
  }
  // Missing outside https and localhost, and in some private windows.
  if (!('serviceWorker' in navigator)) {
    return err({ code: 'offline_unsupported' });
  }
  try {
    const registration = await navigator.serviceWorker.register(WORKER_URL);
    if (registration.active) {
      // Left alone, a busy browser puts off looking for a new version. Without a network this
      // fails, which is no problem: the active version stays playable.
      registration.update().catch(() => undefined);
    }
    // An update may wait in the background. The active version stays playable.
    const worker = registration.active ?? registration.installing ?? registration.waiting;
    const complete = worker !== null && (await hasEveryFile(await activated(worker)));
    return complete ? ok(undefined) : err({ code: 'offline_incomplete' });
  } catch {
    return err({ code: 'offline_incomplete' });
  }
}
