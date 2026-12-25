import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../', import.meta.url));
const eslint = new ESLint({ cwd: root });

async function lintCore(code: string, file = 'probe.ts'): Promise<string[]> {
  const results = await eslint.lintText(code, { filePath: `${root}packages/core/src/${file}` });
  return results.flatMap((result) => result.messages.map((message) => message.ruleId ?? 'fatal'));
}

describe('core purity', () => {
  it.each([
    ["import { useState } from 'react';\nexport const x = useState;", 'mkt/core-imports'],
    ["import * as Phaser from 'phaser';\nexport const x = Phaser;", 'mkt/core-imports'],
    ["import { readFileSync } from 'node:fs';\nexport const x = readFileSync;", 'mkt/core-imports'],
    ["export const x = import('react');", 'mkt/core-imports'],
    ["export { detectPlatform } from '../../platform/src/index.ts';", 'mkt/core-imports'],
    ["export * from '../../../node_modules/react/index.js';", 'mkt/core-imports'],
    ["export type X = import('react').ReactNode;", 'mkt/core-imports'],
    ['export const x = Math.random();', 'no-restricted-properties'],
    ['export const x = Date.now();', 'no-restricted-properties'],
    ['export const x = new Date();', 'no-restricted-syntax'],
    ["export const x = fetch('/save');", 'no-restricted-globals'],
    ['export const x = document.title;', 'no-restricted-globals'],
  ])('rejects %j', async (code, rule) => {
    expect(await lintCore(code)).toContain(rule);
  });

  it.each(['probe.tsx', 'probe.js', 'probe.mts'])('covers %s files too', async (file) => {
    expect(await lintCore("export * from 'react';", file)).toContain('mkt/core-imports');
  });

  it('rejects require in plain JavaScript', async () => {
    expect(await lintCore("export const x = require('react');", 'probe.js')).toContain('no-restricted-globals');
  });

  it('allows parent imports that stay inside core', async () => {
    expect(await lintCore("export { ok } from '../result.ts';", 'combat/probe.ts')).toEqual([]);
  });

  it('accepts relative imports and explicit timestamps', async () => {
    const code = "import { ok } from './result.ts';\nexport const at = (ms: number) => ok(new Date(ms));";
    expect(await lintCore(code)).toEqual([]);
  });

  it('declares no dependencies in the core manifest', () => {
    const manifest: unknown = JSON.parse(readFileSync(`${root}packages/core/package.json`, 'utf8'));
    for (const field of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
      expect(manifest).not.toHaveProperty(field);
    }
  });
});
