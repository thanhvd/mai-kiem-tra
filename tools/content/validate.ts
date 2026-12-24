import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exploreChapter, formatPath, recordIdAt, validateContent } from '@mkt/content';
import type { ContentFile, ContentIssue, QuestionContent } from '@mkt/content';
import { findDuplicateKeys } from './duplicate-keys.ts';

const DEFAULT_DIR = fileURLToPath(new URL('../../packages/content/data', import.meta.url));

function readContent(dir: string): { files: ContentFile[]; issues: ContentIssue[] } {
  const files: ContentFile[] = [];
  const issues: ContentIssue[] = [];
  const isFolder = statSync(dir, { throwIfNoEntry: false })?.isDirectory() ?? false;
  const names = isFolder ? readdirSync(dir, { recursive: true, encoding: 'utf8' }) : [];

  for (const name of names.filter((entry) => entry.endsWith('.json')).sort()) {
    const file = name.split(sep).join('/');
    try {
      const text = readFileSync(join(dir, name), 'utf8');
      const data: unknown = JSON.parse(text);
      files.push({ file, data });
      for (const path of findDuplicateKeys(text)) {
        issues.push({
          severity: 'error',
          code: 'duplicate_key',
          file,
          path: formatPath(path),
          recordId: recordIdAt(data, path),
          message: `Khóa "${String(path.at(-1))}" xuất hiện hai lần trong cùng một object`,
        });
      }
    } catch (error) {
      files.push({ file, data: null, unreadable: true });
      const reason = error instanceof Error ? error.message : String(error);
      issues.push({
        severity: 'error',
        code: 'invalid_json',
        file,
        path: '',
        recordId: null,
        message: `Không đọc được JSON: ${reason}`,
      });
    }
  }
  return { files, issues };
}

function formatIssue(dir: string, { severity, code, file, path, recordId, message }: ContentIssue): string {
  const label = severity === 'error' ? 'LỖI' : 'CẢNH BÁO';
  const location = [relative(process.cwd(), join(dir, file)) || file, path, recordId === null ? '' : `ID ${recordId}`];
  return `${label} [${code}] ${location.filter((part) => part !== '').join(' · ')}\n  ${message}`;
}

const dir = resolve(process.argv[2] ?? DEFAULT_DIR);
const { files, issues: readIssues } = readContent(dir);
const result = validateContent(files);
const issues = [...readIssues, ...(result.ok ? result.value.warnings : result.error)];
if (result.ok && dir === resolve(DEFAULT_DIR)) {
  // Only a warning until the release check of T20: the game shows the transcript when there is no sound.
  for (const question of result.value.questions) {
    if (question.type === 'listening' && !existsSync(join(dir, '../public/audio', `${question.audio.id}.mp3`))) {
      issues.push({
        severity: 'warning',
        code: 'missing_audio',
        file: 'questions',
        path: '',
        recordId: question.id,
        message: `Chưa có public/audio/${question.audio.id}.mp3. Tạo bằng node tools/content/make-voices.ts`,
      });
    }
  }
}
const errorCount = issues.filter(({ severity }) => severity === 'error').length;

for (const issue of issues) {
  const print = issue.severity === 'error' ? console.error : console.warn;
  print(formatIssue(dir, issue));
}
if (result.ok) {
  for (const chapter of result.value.chapters) {
    const { daysReached, stateCount, endingCount } = exploreChapter(chapter);
    console.log(
      `Chương ${chapter.id}: đi được ${String(daysReached.length)}/${String(chapter.dayCount)} ngày, ` +
        `${String(stateCount)} trạng thái, ${String(endingCount)} trạng thái kết chương.`,
    );
    if (chapter.status === 'draft') {
      console.log(`Chương ${chapter.id} còn là bản nháp (draft), chưa được duyệt để phát hành.`);
    }
  }
  const { questions } = result.value;
  const count = (isCounted: (question: QuestionContent) => boolean) => String(questions.filter(isCounted).length);
  console.log(
    `Câu hỏi: ${String(questions.length)} câu, A1 ${count(({ level }) => level === 'A1')}, ` +
      `A2 ${count(({ level }) => level === 'A2')}, nghe ${count(({ type }) => type === 'listening')}, ` +
      `bản nháp ${count(({ status }) => status === 'draft')}.`,
  );
}
console.log(
  `Đã kiểm ${String(files.length)} file: ${String(errorCount)} lỗi, ${String(issues.length - errorCount)} cảnh báo.`,
);
process.exitCode = errorCount > 0 ? 1 : 0;
