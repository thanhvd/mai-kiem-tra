import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

interface Manifest {
  packageManager?: string;
  engines?: Record<string, string>;
  workspaces?: string[];
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (path: string) => JSON.parse(readFileSync(join(root, path), 'utf8')) as Manifest;
const rootManifest = read('package.json');
const workspaces = rootManifest.workspaces ?? [];

describe('pinned toolchain', () => {
  it('uses the same exact Node and npm everywhere', () => {
    const node = readFileSync(join(root, '.node-version'), 'utf8').trim();
    expect(node).toMatch(/^\d+\.\d+\.\d+$/);
    expect(rootManifest.engines?.['node']).toBe(node);
    expect(rootManifest.packageManager).toBe(`npm@${rootManifest.engines?.['npm'] ?? ''}`);
  });

  it.each(['.', ...workspaces])('pins exact dependency versions in %s', (workspace) => {
    const manifest = read(join(workspace, 'package.json'));
    const versions = Object.entries({ ...manifest.dependencies, ...manifest.devDependencies });
    expect(versions.filter(([, version]) => !/^\d+\.\d+\.\d+$/.test(version))).toEqual([]);
  });

  it('keeps a single lockfile at the root', () => {
    expect(existsSync(join(root, 'package-lock.json'))).toBe(true);
    expect(workspaces.filter((path) => existsSync(join(root, path, 'package-lock.json')))).toEqual([]);
  });

  it('locks the engine, UI, bundler and native shell chosen in the plan', () => {
    const game = read('apps/game/package.json');
    const platform = read('packages/platform/package.json');
    expect(Object.keys({ ...game.dependencies, ...game.devDependencies })).toEqual(
      expect.arrayContaining(['phaser', 'react', 'react-dom', 'vite', '@capacitor/cli']),
    );
    expect(platform.dependencies?.['@capacitor/core']).toBe(game.devDependencies?.['@capacitor/cli']);
  });
});
