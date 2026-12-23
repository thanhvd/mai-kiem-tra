import { describe, expect, it } from 'vitest';
import { detectPlatform, parsePlatform } from './runtime-platform.ts';

describe('runtime platform', () => {
  it.each(['web', 'android', 'ios'] as const)('accepts %s', (name) => {
    expect(parsePlatform(name)).toEqual({ ok: true, value: name });
  });

  it.each(['electron', '', undefined, null, 1])('rejects %s with a typed code', (value) => {
    expect(parsePlatform(value)).toEqual({ ok: false, error: { code: 'unsupported_platform' } });
  });

  it('reports web when no native bridge is present', () => {
    expect(detectPlatform()).toEqual({ ok: true, value: 'web' });
  });
});
