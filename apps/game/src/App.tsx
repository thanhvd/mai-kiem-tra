import type { Result } from '@mkt/core';
import type { PlatformError, RuntimePlatform } from '@mkt/platform';
import { useState } from 'react';
import { GameCanvas } from './GameCanvas.tsx';
import type { CanvasStatus } from './GameCanvas.tsx';

const STATUS_TEXT: Record<CanvasStatus, string> = {
  loading: 'Đang mở khung cảnh…',
  ready: 'Khung cảnh đã sẵn sàng.',
  failed: 'Chưa mở được khung cảnh. Hãy tải lại trang.',
};

interface AppProps {
  readonly platform: Result<RuntimePlatform, PlatformError>;
}

/** Technical shell for T01. The schoolyard scene arrives in T02. */
export function App({ platform }: AppProps) {
  const [status, setStatus] = useState<CanvasStatus>('loading');

  return (
    <main className="shell">
      <GameCanvas onStatusChange={setStatus} />
      <section className="shell-panel">
        <h1>Mai Kiểm Tra!</h1>
        <p role="status">{STATUS_TEXT[status]}</p>
        <p>
          {platform.ok
            ? `Bản dựng kỹ thuật · ${platform.value}`
            : 'Nền tảng này chưa được hỗ trợ.'}
        </p>
      </section>
    </main>
  );
}
