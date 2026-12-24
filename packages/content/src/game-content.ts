import { err, ok } from '@mkt/core';
import type { Result } from '@mkt/core';
import catalog from '../data/catalog.json' with { type: 'json' };
import c3 from '../data/chapters/c3.json' with { type: 'json' };
import vi from '../data/locales/vi.json' with { type: 'json' };
import { catalogFileSchema, chapterFileSchema, localeFileSchema } from './schema.ts';
import type { CatalogFile, ChapterFile, LocaleFile } from './schema.ts';

export interface GameContent {
  readonly catalog: CatalogFile;
  readonly chapters: readonly ChapterFile[];
  readonly messages: LocaleFile['messages'];
}

/**
 * What the running game needs. Checks the shape of each file only: walking every route takes too
 * long at start-up, and `npm run validate:content` has already done it for the same files.
 */
export function loadGameContent(): Result<GameContent, { readonly code: 'invalid_content' }> {
  const parsedCatalog = catalogFileSchema.safeParse(catalog);
  const chapter = chapterFileSchema.safeParse(c3);
  const locale = localeFileSchema.safeParse(vi);
  if (!parsedCatalog.success || !chapter.success || !locale.success) {
    return err({ code: 'invalid_content' });
  }
  return ok({ catalog: parsedCatalog.data, chapters: [chapter.data], messages: locale.data.messages });
}
