import { afterEach, describe, expect, it, vi } from 'vitest';
import { prepareOffline } from './offline.ts';

/** A stand-in for the browser. The real service worker is covered by tests/e2e/t03-*.spec.ts. */
function stubWorker({ installed, update }: { installed: boolean; update: () => Promise<unknown> }) {
  const worker = {
    state: 'activated',
    addEventListener: () => undefined,
    postMessage: (_: unknown, [port]: MessagePort[]) => port?.postMessage(true),
  };
  const registration = {
    active: installed ? worker : null,
    installing: installed ? null : worker,
    waiting: null,
    update: vi.fn(update),
  };
  vi.stubGlobal('navigator', { serviceWorker: { register: () => Promise.resolve(registration) } });
  return registration;
}

describe('prepareOffline', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('looks for a new version itself, without waiting for the answer', async () => {
    const registration = stubWorker({ installed: true, update: () => new Promise(() => undefined) });
    expect(await prepareOffline('web')).toEqual({ ok: true, value: undefined });
    expect(registration.update).toHaveBeenCalledTimes(1);
  });

  it('stays ready when looking for a new version fails without a network', async () => {
    stubWorker({ installed: true, update: () => Promise.reject(new TypeError('offline')) });
    expect(await prepareOffline('web')).toEqual({ ok: true, value: undefined });
  });

  it('does not look for a newer version right after the first install', async () => {
    const registration = stubWorker({ installed: false, update: () => Promise.resolve() });
    expect(await prepareOffline('web')).toEqual({ ok: true, value: undefined });
    expect(registration.update).not.toHaveBeenCalled();
  });
});
