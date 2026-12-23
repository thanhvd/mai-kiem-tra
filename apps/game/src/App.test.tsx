import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { App } from './App.tsx';
import { STRINGS } from './strings.ts';

describe('App', () => {
  const html = renderToStaticMarkup(<App platform={{ ok: true, value: 'web' }} />);

  it('renders the title, the whole story and the button before the scene loads', () => {
    expect(html).toContain('<h1>Mai Kiểm Tra!</h1>');
    expect(html).toContain(STRINGS.story);
    expect(html).toContain('Chào Minh</button>');
    expect(html).toContain('Đang mở sân trường…');
  });

  it('hides the canvas host from assistive technology and starts with sound on', () => {
    expect(html).toContain('aria-hidden="true" data-scene="loading"');
    expect(html).toContain('aria-label="Âm thanh" aria-pressed="true"');
  });

  it('explains an unsupported platform instead of hiding it', () => {
    const unsupported = renderToStaticMarkup(
      <App platform={{ ok: false, error: { code: 'unsupported_platform' } }} />,
    );
    expect(unsupported).toContain('Nền tảng này chưa được hỗ trợ.');
    expect(html).not.toContain('Nền tảng này chưa được hỗ trợ.');
  });
});
