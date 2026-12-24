import { prepareOffline } from '@mkt/platform';
import type { RuntimePlatform } from '@mkt/platform';
import { useEffect, useState } from 'react';

/** Starts after the scene is shown, so storing files never delays it. */
export function useOfflineReady(platform: RuntimePlatform | null, sceneReady: boolean): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // The dev server has no service worker file.
    if (!import.meta.env.PROD || !platform || !sceneReady) {
      return;
    }
    let cancelled = false;
    void prepareOffline(platform).then((result) => {
      if (!cancelled) {
        setReady(result.ok);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [platform, sceneReady]);

  return ready;
}
