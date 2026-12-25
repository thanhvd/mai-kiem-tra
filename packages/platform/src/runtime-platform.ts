import { Capacitor } from '@capacitor/core';
import { err, ok } from '@mkt/core';
import type { Result } from '@mkt/core';

export type RuntimePlatform = 'web' | 'android' | 'ios';

export interface PlatformError {
  readonly code: 'unsupported_platform';
}

export function parsePlatform(value: unknown): Result<RuntimePlatform, PlatformError> {
  if (value === 'web' || value === 'android' || value === 'ios') {
    return ok(value);
  }
  return err({ code: 'unsupported_platform' });
}

export function detectPlatform(): Result<RuntimePlatform, PlatformError> {
  return parsePlatform(Capacitor.getPlatform());
}
