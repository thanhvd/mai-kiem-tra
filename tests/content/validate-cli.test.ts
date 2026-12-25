import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundledFiles, questionFileSchema } from '@mkt/content';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { at, editContent, nodeOf } from './support.ts';
import type { Draft } from './support.ts';

const CLI = fileURLToPath(new URL('../../tools/content/validate.ts', import.meta.url));
const VOICES = fileURLToPath(new URL('../../packages/content/public/audio', import.meta.url));
const { questions: QUESTIONS } = questionFileSchema.parse(
  bundledFiles.find(({ file }) => file === 'questions/c3.json')?.data,
);
const C3 = join('chapters', 'c3.json');
let dir = '';

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'mkt-content-'));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function writeContent(edit?: (draft: Draft) => void): void {
  for (const { file, data } of editContent(edit)) {
    const target = join(dir, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, JSON.stringify(data, null, 2));
  }
}

function runCli(...args: string[]) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });
  return { status, stdout, stderr };
}

/** The single reported error, split into its location line and message. */
function expectOneError(code: string, file: string, path: string, recordId: string): void {
  const { status, stdout, stderr } = runCli(dir);
  expect(stderr.match(/^LỖI/gm)).toHaveLength(1);
  const location = stderr.split('\n')[0] ?? '';
  expect(location).toContain(`LỖI [${code}]`);
  expect(location).toContain(`${file} · ${path} · ID ${recordId}`);
  expect(stdout).toContain('1 lỗi');
  expect(status).toBe(1);
}

describe('T04-B validate:content command', () => {
  it('T04-A accepts the shipped data and says it is a draft', () => {
    const { status, stdout, stderr } = runCli();
    // Voices are made by hand, so the command names the missing ones without failing.
    expect(stderr.match(/^(LỖI|CẢNH BÁO) \[(?!missing_audio\])/gm)).toBeNull();
    const missing = QUESTIONS.flatMap((question) =>
      question.type === 'listening' && !existsSync(join(VOICES, `${question.audio.id}.mp3`)) ? [question.audio.id] : [],
    );
    expect(stderr.match(/^CẢNH BÁO \[missing_audio\]/gm) ?? []).toHaveLength(missing.length);
    missing.forEach((id) => {
      expect(stderr).toContain(`${id}.mp3`);
    });
    expect(stdout).toContain('24 câu, A1 12, A2 12, nghe 4, bản nháp 24');
    expect(stdout).toContain('10/10 ngày');
    expect(stdout).toContain('bản nháp (draft)');
    expect(status).toBe(0);
  });

  it('T04-B control: accepts an unchanged copy', () => {
    writeContent();
    expect(runCli(dir)).toMatchObject({ status: 0, stderr: '' });
  });

  it('T04-B rejects a duplicate ID', () => {
    writeContent(({ catalog }) => {
      const hint = at(catalog.hints, 1);
      catalog.hints.push({ ...hint });
    });
    expectOneError('duplicate_id', 'catalog.json', 'hints[5].id', 'hint.c3.torn_note');
  });

  it('T04-B rejects a target that does not exist', () => {
    writeContent(({ c3 }) => {
      at(nodeOf(c3, 'c3.d08.activity', 'choice').options, 2).next = 'c3.d08.nowhere';
    });
    expectOneError('unknown_target', C3, 'days[7].nodes[1].options[2].next', 'c3.d08.activity.search_case');
  });

  it('T04-B rejects a branch with nowhere to go', () => {
    writeContent(({ c3 }) => {
      Reflect.deleteProperty(nodeOf(c3, 'c3.d06.meet', 'story'), 'next');
    });
    expectOneError('dead_end', C3, 'days[5].nodes[2].next', 'c3.d06.meet');
  });

  it('T04-B rejects a repeated key inside one JSON object', () => {
    writeContent();
    const file = join(dir, C3);
    const text = readFileSync(file, 'utf8');
    writeFileSync(file, text.replace('"day": 3,', '"day": 3, "day": 3,'));
    expectOneError('duplicate_key', C3, 'days[2].day', 'c3.d03');
  });

  it('T04-B rejects broken JSON without blaming other files', () => {
    writeContent();
    writeFileSync(join(dir, 'catalog.json'), '{ "schemaVersion": 1, ');
    const { status, stderr } = runCli(dir);
    expect(stderr.match(/^LỖI/gm)).toHaveLength(1);
    expect(stderr).toMatch(/LỖI \[invalid_json\] .*catalog\.json/);
    expect(status).toBe(1);
  });

  it('T04-B rejects a folder without content', () => {
    writeContent();
    for (const target of ['nowhere', C3]) {
      const { status, stderr } = runCli(join(dir, target));
      expect(stderr).toContain('Không có chương nào');
      expect(status).toBe(1);
    }
  });
});
