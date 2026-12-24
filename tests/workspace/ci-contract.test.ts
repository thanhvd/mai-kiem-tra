import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/*
 * T01-B. Runs the real .github/scripts/ci.mjs against a throwaway copy of the repo.
 * `openspec` and `npm` are labelled stubs on PATH, so the test needs no network and
 * can observe whether CI goes on to install or run scripts. T01-A is proven separately
 * by running ci.mjs on the real workspace.
 */
const root = fileURLToPath(new URL('../../', import.meta.url));
let repo = '';
let bin = '';

interface RootManifest {
  packageManager: string;
  scripts: Record<string, string>;
}

const rootManifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as RootManifest;
const npmVersion = rootManifest.packageManager.replace('npm@', '');

function stub(name: string, body: string): void {
  const file = join(bin, name);
  writeFileSync(file, `#!/bin/sh\n${body}\n`);
  chmodSync(file, 0o755);
}

function stubNpm(failingScript = ''): void {
  stub(
    'npm',
    `if [ "$1" = "--version" ]; then echo ${npmVersion}; exit 0; fi
echo "STUB npm $*"
if [ "$1" = "run" ] && [ "$2" = "${failingScript}" ]; then exit 1; fi
if [ "$1" = "run" ] && [ "$2" = "build:web" ] && [ -z "$STUB_NO_INDEX" ]; then
  mkdir -p apps/game/dist && echo ok > apps/game/dist/index.html
fi`,
  );
}

function editManifest(edit: (manifest: RootManifest) => void): void {
  const file = join(repo, 'package.json');
  const manifest = JSON.parse(readFileSync(file, 'utf8')) as RootManifest;
  edit(manifest);
  writeFileSync(file, JSON.stringify(manifest));
}

function runCi(extraEnv: Record<string, string> = {}) {
  const env: NodeJS.ProcessEnv = { ...process.env, ...extraEnv, PATH: `${bin}:${process.env['PATH'] ?? ''}` };
  // The copy has no Git history, so the pull request comparison does not apply here.
  delete env['GITHUB_EVENT_NAME'];
  delete env['GITHUB_ACTIONS'];
  const result = spawnSync(process.execPath, ['.github/scripts/ci.mjs'], { cwd: repo, env, encoding: 'utf8' });
  return { status: result.status, output: result.stdout + result.stderr };
}

beforeEach(() => {
  const temp = mkdtempSync(join(tmpdir(), 'mkt-ci-'));
  repo = join(temp, 'repo');
  bin = join(temp, 'bin');
  mkdirSync(join(repo, 'docs'), { recursive: true });
  mkdirSync(bin);
  for (const path of ['.github', '.claude/agents', 'openspec', 'CLAUDE.md', '.node-version', 'package.json', 'package-lock.json']) {
    cpSync(join(root, path), join(repo, path), { recursive: true });
  }
  for (const name of readdirSync(join(root, 'docs')).filter((file) => file.endsWith('.md'))) {
    cpSync(join(root, 'docs', name), join(repo, 'docs', name));
  }
  writeFileSync(join(repo, '.github/ci-stage'), 'web\n');
  stub('openspec', 'exit 0');
  stubNpm();
});

afterEach(() => {
  rmSync(join(repo, '..'), { recursive: true, force: true });
});

describe('T01-B CI contract at stage web', () => {
  it('control: an intact workspace installs and runs every required script', () => {
    const { status, output } = runCi();
    expect(output).toContain('PASS web typecheck, lint, test, build:web');
    expect(output).toContain('STUB npm ci');
    expect(status).toBe(0);
  });

  it.each(['dev', 'typecheck', 'lint', 'test', 'build:web'])('fails before installing when %s is missing', (name) => {
    editManifest((manifest) => {
      manifest.scripts = Object.fromEntries(Object.entries(manifest.scripts).filter(([key]) => key !== name));
    });
    const { status, output } = runCi();
    expect(status).not.toBe(0);
    expect(output).toContain(`Thiếu script ${name}`);
    expect(output).not.toContain('STUB npm');
  });

  it('fails when a required script is blank', () => {
    editManifest((manifest) => {
      manifest.scripts['test'] = '  ';
    });
    const { status, output } = runCi();
    expect(status).not.toBe(0);
    expect(output).toContain('Thiếu script test');
  });

  it.each(['24', '0.0.0'])('fails when .node-version is %s', (version) => {
    writeFileSync(join(repo, '.node-version'), `${version}\n`);
    const { status, output } = runCi();
    expect(status).not.toBe(0);
    expect(output).toContain('Cần Node chính xác theo .node-version');
    expect(output).not.toContain('STUB npm');
  });

  it('fails when packageManager does not match npm', () => {
    editManifest((manifest) => {
      manifest.packageManager = 'npm@0.0.0';
    });
    const { status, output } = runCi();
    expect(status).not.toBe(0);
    expect(output).toContain('Khớp packageManager');
  });

  it('fails without the root lockfile', () => {
    rmSync(join(repo, 'package-lock.json'));
    const { status, output } = runCi();
    expect(status).not.toBe(0);
    expect(output).toContain('Cần một package-lock.json ở gốc');
  });

  it.each(['typecheck', 'lint', 'test', 'build:web'])('stops when %s exits with an error', (name) => {
    stubNpm(name);
    const { status, output } = runCi();
    expect(status).not.toBe(0);
    expect(output).toContain(`STUB npm run ${name}`);
    expect(output).not.toContain('PASS web');
  });

  it('fails when the build does not produce index.html', () => {
    const { status, output } = runCi({ STUB_NO_INDEX: '1' });
    expect(output).toContain('STUB npm run build:web');
    expect(output).toContain('ENOENT');
    expect(output).not.toContain('PASS web');
    expect(existsSync(join(repo, 'apps/game/dist/index.html'))).toBe(false);
    expect(status).not.toBe(0);
  });
});

describe.each([
  ['T04-B', 'content', 'validate:content'],
  ['T06-B', 'balance', 'test:balance'],
  ['T11', 'e2e', 'test:e2e'],
])('%s CI contract at stage %s', (_, stage, script) => {
  beforeEach(() => {
    writeFileSync(join(repo, '.github/ci-stage'), `${stage}\n`);
  });

  it(`control: also runs ${script}`, () => {
    const { status, output } = runCi();
    expect(output).toContain(`STUB npm run ${script}`);
    expect(output).toContain(`PASS ${stage}`);
    expect(status).toBe(0);
  });

  it(`fails when ${script} is missing`, () => {
    editManifest((manifest) => {
      manifest.scripts[script] = '';
    });
    const { status, output } = runCi();
    expect(output).toContain(`Thiếu script ${script}`);
    expect(status).not.toBe(0);
  });

  it(`stops when ${script} exits with an error`, () => {
    stubNpm(script);
    const { status, output } = runCi();
    expect(output).toContain(`STUB npm run ${script}`);
    expect(output).not.toContain(`PASS ${stage}`);
    expect(status).not.toBe(0);
  });
});
