/*
 * npm run playtest -- <folder>
 * Reads <folder>/observations.json and <folder>/logs/P1.json … P8.json, prints the summary of T12.
 * Exit code: 0 the numbers of gate P2 are there, 2 the gate stays closed, 1 the files are not usable.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import type { TrialLog } from '../../apps/game/src/trial/trial-log.ts';
import { evaluate } from './evaluate.ts';
import { formatReport } from './report.ts';
import { observationsSchema, trialLogSchema } from './schema.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

function isIn(path: string, folder: string): boolean {
  const way = relative(folder, path);
  return way !== '..' && !way.startsWith(`..${sep}`) && !isAbsolute(way);
}

/** Names the field but never prints the file, which may hold notes. */
function read<T>(path: string, schema: z.ZodType<T>): T {
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    throw new Error(`${path}: không đọc được tệp JSON`);
  }
  const result = schema.safeParse(data);
  if (!result.success) {
    const issues = result.error.issues.map(({ path: field, code }) => `${field.join('.') || 'gốc'} (${code})`);
    throw new Error(`${path}: sai ở ${issues.join(', ')}`);
  }
  return result.data;
}

function main(folder: string | undefined): number {
  if (folder === undefined) {
    throw new Error('Cần thư mục số liệu: npm run playtest -- playtest-data/<tên>');
  }
  const dir = resolve(folder);
  if (isIn(dir, ROOT) && !isIn(dir, join(ROOT, 'playtest-data'))) {
    // Anything else in the repository may be committed, and the repository is public.
    throw new Error('Số liệu người chơi phải nằm trong playtest-data hoặc ngoài repo. Hãy chuyển thư mục này đi.');
  }
  const observations = read(join(dir, 'observations.json'), observationsSchema);
  const codes = observations.participants.map(({ code }) => code);
  const repeated = codes.filter((code, index) => codes.indexOf(code) !== index);
  if (repeated.length > 0) {
    throw new Error(`Mã người thử bị lặp: ${repeated.join(', ')}`);
  }
  const logDir = join(dir, 'logs');
  const names = existsSync(logDir) ? readdirSync(logDir).filter((name) => name.endsWith('.json')) : [];
  const logs = new Map<string, TrialLog>();
  for (const name of names) {
    const code = name.slice(0, -'.json'.length);
    if (!codes.includes(code)) {
      throw new Error(`logs/${name} không ứng với ai trong observations.json`);
    }
    logs.set(code, read(join(logDir, name), trialLogSchema));
  }
  const evaluation = evaluate(observations, logs);
  console.log(formatReport(evaluation, observations.build));
  return evaluation.holds.length === 0 ? 0 : 2;
}

try {
  process.exitCode = main(process.argv[2]);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
