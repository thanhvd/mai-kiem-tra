import type { Result } from '@mkt/core';
import catalog from '../data/catalog.json' with { type: 'json' };
import c3 from '../data/chapters/c3.json' with { type: 'json' };
import en from '../data/locales/en.json' with { type: 'json' };
import vi from '../data/locales/vi.json' with { type: 'json' };
import c3Questions from '../data/questions/c3.json' with { type: 'json' };
import type { ContentIssue } from './issue.ts';
import { validateContent } from './validate.ts';
import type { ContentBundle, ContentFile } from './validate.ts';

export { exploreChapter } from './explore.ts';
export type { ChapterExploration, ExploreIssue, ExploreOptions } from './explore.ts';
export { loadGameContent } from './game-content.ts';
export type { GameContent } from './game-content.ts';
export { formatPath, recordIdAt } from './issue.ts';
export type { ContentIssue, DataPath, IssueCode } from './issue.ts';
export {
  catalogFileSchema,
  chapterFileSchema,
  LOCALES,
  localeFileSchema,
  questionFileSchema,
  SCHEMA_VERSION,
} from './schema.ts';
export type {
  CatalogFile,
  ChapterFile,
  LocaleCode,
  LocaleFile,
  QuestionContent,
  QuestionFile,
  QuestionPicture,
} from './schema.ts';
export { validateContent } from './validate.ts';
export type { ContentBundle, ContentFile } from './validate.ts';

/** Raw files shipped with the game. Unchecked until they go through `loadBundledContent`. */
export const bundledFiles: readonly ContentFile[] = [
  { file: 'catalog.json', data: catalog },
  { file: 'chapters/c3.json', data: c3 },
  { file: 'locales/en.json', data: en },
  { file: 'locales/vi.json', data: vi },
  { file: 'questions/c3.json', data: c3Questions },
];

export function loadBundledContent(): Result<ContentBundle, readonly ContentIssue[]> {
  return validateContent(bundledFiles);
}
