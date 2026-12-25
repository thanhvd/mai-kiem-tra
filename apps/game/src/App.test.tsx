import { loadGameContent } from '@mkt/content';
import { createProfileSession } from '@mkt/platform';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { App } from './App.tsx';
import { runContextOf } from './journey/chapter.ts';
import { createJourneySession } from './journey/journey-session.ts';
import { createSaveSession } from './save/save-session.ts';
import { STRINGS } from './strings.ts';

const saveSession = createSaveSession({
  get: () => Promise.resolve({ ok: true, value: null }),
  replace: () => Promise.resolve({ ok: true, value: 'written' }),
});

const loaded = loadGameContent();
if (!loaded.ok) {
  throw new Error(loaded.error.code);
}
const content = loaded.value;
const journey = createJourneySession({
  session: createProfileSession({
    store: {
      get: () => Promise.resolve({ ok: true, value: null }),
      replace: () => Promise.resolve({ ok: true, value: 'written' }),
    },
    contextFor: (chapterId, version) => runContextOf(content, chapterId, version),
    gear: content.catalog,
    newProfileId: () => 'profile',
  }),
  now: () => 0,
  newId: () => 'id',
  newSeed: () => 1,
});

describe('App', () => {
  const html = renderToStaticMarkup(
    <App
      platform={{ ok: true, value: 'web' }}
      saveSession={saveSession}
      content={content}
      journey={journey}
    />,
  );

  it('renders the title, the whole story and the button before the scene loads', () => {
    expect(html).toContain('<h1>Mai Kiểm Tra!</h1>');
    expect(html).toContain(STRINGS.story('Minh'));
    expect(html).toContain('Chào Minh</button>');
    expect(html).toContain('Đang mở sân trường…');
  });

  it('hides the canvas host from assistive technology and starts with sound on', () => {
    expect(html).toContain('aria-hidden="true" data-scene="loading"');
    expect(html).toContain('aria-label="Âm thanh" aria-pressed="true"');
  });

  it('explains an unsupported platform instead of hiding it', () => {
    const unsupported = renderToStaticMarkup(
      <App
        platform={{ ok: false, error: { code: 'unsupported_platform' } }}
        saveSession={saveSession}
        content={content}
        journey={journey}
      />,
    );
    expect(unsupported).toContain('Nền tảng này chưa được hỗ trợ.');
    expect(html).not.toContain('Nền tảng này chưa được hỗ trợ.');
  });
});
