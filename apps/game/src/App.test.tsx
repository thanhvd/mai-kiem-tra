import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { App } from './App.tsx';

describe('App shell', () => {
  it('renders Vietnamese text and the loading state in the initial markup', () => {
    const html = renderToStaticMarkup(<App platform={{ ok: true, value: 'web' }} />);
    expect(html).toContain('<h1>Mai Kiểm Tra!</h1>');
    expect(html).toContain('Đang mở khung cảnh…');
    expect(html).toContain('Bản dựng kỹ thuật · web');
  });

  it('explains an unsupported platform instead of hiding it', () => {
    const html = renderToStaticMarkup(
      <App platform={{ ok: false, error: { code: 'unsupported_platform' } }} />,
    );
    expect(html).toContain('Nền tảng này chưa được hỗ trợ.');
  });
});
