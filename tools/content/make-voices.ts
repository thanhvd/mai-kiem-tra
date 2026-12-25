/*
 * Speaks the transcript of every listening question into packages/content/public/audio, for use offline.
 * Run by hand after a transcript changed: node tools/content/make-voices.ts [flite options]
 * Needs `lame` on this machine. CI never runs it. `validate:content` warns about missing files.
 */
import { execFileSync } from 'node:child_process';
import { closeSync, mkdirSync, mkdtempSync, openSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WASI } from 'node:wasi';
import { loadBundledContent } from '@mkt/content';

const FLITE = fileURLToPath(new URL('../../node_modules/@echogarden/flite-wasi/flite.wasm', import.meta.url));
const AUDIO_DIR = fileURLToPath(new URL('../../packages/content/public/audio', import.meta.url));
/** A little slower than normal speech, for learners. */
const SPEECH = ['-voice', 'slt', '--setf', 'duration_stretch=1.15'];

const flite = new WebAssembly.Module(readFileSync(FLITE));
const folder = mkdtempSync(join(tmpdir(), 'mkt-voices-'));

function runFlite(args: readonly string[]): void {
  const log = openSync(join(folder, 'flite.log'), 'w');
  const wasi = new WASI({
    version: 'preview1',
    args: ['flite', ...args],
    preopens: { '/out': folder },
    stdout: log,
    stderr: log,
    returnOnExit: true,
  });
  const code = wasi.start(new WebAssembly.Instance(flite, { wasi_snapshot_preview1: wasi.wasiImport }));
  closeSync(log);
  if (code !== 0) {
    throw new Error(`flite ${args.join(' ')}: ${readFileSync(join(folder, 'flite.log'), 'utf8')}`);
  }
}

const extra = process.argv.slice(2);
if (extra.length > 0) {
  // For looking around, for example `-lv` lists the voices.
  runFlite(extra);
  console.log(readFileSync(join(folder, 'flite.log'), 'utf8'));
  process.exit();
}

const content = loadBundledContent();
if (!content.ok) {
  throw new Error('Nội dung chưa hợp lệ. Chạy npm run validate:content trước.');
}
mkdirSync(AUDIO_DIR, { recursive: true });
for (const question of content.value.questions) {
  if (question.type !== 'listening') {
    continue;
  }
  const { id, transcript } = question.audio;
  runFlite([...SPEECH, '-t', transcript, '-o', '/out/voice.wav']);
  const target = join(AUDIO_DIR, `${id}.mp3`);
  execFileSync('lame', ['--quiet', '-m', 'm', '-b', '48', '--scale', '1.4', join(folder, 'voice.wav'), target]);
  console.log(`${id}.mp3 · ${String(Math.round(statSync(target).size / 1024))} kB · ${transcript}`);
}
