import {
  bundledFiles,
  catalogFileSchema,
  chapterFileSchema,
  localeFileSchema,
  questionFileSchema,
  validateContent,
} from '@mkt/content';
import type {
  CatalogFile,
  ChapterFile,
  ContentFile,
  ContentIssue,
  LocaleFile,
  QuestionFile,
} from '@mkt/content';

export interface Draft {
  readonly catalog: CatalogFile;
  readonly c3: ChapterFile;
  readonly vi: LocaleFile;
  readonly en: LocaleFile;
  readonly questions: QuestionFile;
}

type ChapterNode = ChapterFile['days'][number]['nodes'][number];

/** Copy of the real content with one change applied. The shipped data stays untouched. */
export function editContent(edit: (draft: Draft) => void = () => undefined): ContentFile[] {
  const raw = (file: string) => structuredClone(bundledFiles.find((entry) => entry.file === file)?.data);
  const draft: Draft = {
    catalog: catalogFileSchema.parse(raw('catalog.json')),
    c3: chapterFileSchema.parse(raw('chapters/c3.json')),
    vi: localeFileSchema.parse(raw('locales/vi.json')),
    en: localeFileSchema.parse(raw('locales/en.json')),
    questions: questionFileSchema.parse(raw('questions/c3.json')),
  };
  edit(draft);
  return [
    { file: 'catalog.json', data: draft.catalog },
    { file: 'chapters/c3.json', data: draft.c3 },
    { file: 'locales/en.json', data: draft.en },
    { file: 'locales/vi.json', data: draft.vi },
    { file: 'questions/c3.json', data: draft.questions },
  ];
}

export function nodeOf<K extends ChapterNode['kind']>(
  c3: ChapterFile,
  id: string,
  kind: K,
): Extract<ChapterNode, { kind: K }> {
  const node = c3.days.flatMap(({ nodes }) => nodes).find((candidate) => candidate.id === id);
  const hasKind = (value: ChapterNode): value is Extract<ChapterNode, { kind: K }> => value.kind === kind;
  if (!node || !hasKind(node)) {
    throw new Error(`No ${kind} node ${id}`);
  }
  return node;
}

export function at<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) {
    throw new Error(`No item at ${String(index)}`);
  }
  return item;
}

export function issuesOf(files: readonly ContentFile[]): readonly ContentIssue[] {
  const result = validateContent(files);
  return result.ok ? result.value.warnings : result.error;
}
