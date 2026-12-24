import { err, ok } from '@mkt/core';
import type { Result } from '@mkt/core';
import catalog from '../data/catalog.json' with { type: 'json' };
import c3 from '../data/chapters/c3.json' with { type: 'json' };
import vi from '../data/locales/vi.json' with { type: 'json' };
import c3Questions from '../data/questions/c3.json' with { type: 'json' };
import { catalogFileSchema, chapterFileSchema, localeFileSchema, questionFileSchema } from './schema.ts';
import type { CatalogFile, ChapterFile, LocaleFile, QuestionContent } from './schema.ts';

export interface GameContent {
  readonly catalog: CatalogFile;
  readonly chapters: readonly ChapterFile[];
  readonly questions: readonly QuestionContent[];
  readonly messages: LocaleFile['messages'];
}

/**
 * What the running game needs. Checks the shape of each file only: walking every route takes too
 * long at start-up, and `npm run validate:content` has already done it for the same files.
 */
export function loadGameContent(): Result<GameContent, { readonly code: 'invalid_content' }> {
  const parsedCatalog = catalogFileSchema.safeParse(catalog);
  const chapter = chapterFileSchema.safeParse(c3);
  const questions = questionFileSchema.safeParse(c3Questions);
  const locale = localeFileSchema.safeParse(vi);
  if (!parsedCatalog.success || !chapter.success || !questions.success || !locale.success) {
    return err({ code: 'invalid_content' });
  }
  return ok({
    catalog: parsedCatalog.data,
    chapters: [chapter.data],
    questions: questions.data.questions,
    messages: locale.data.messages,
  });
}
