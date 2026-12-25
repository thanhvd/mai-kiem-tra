import { useState } from 'react';
import type { TrialLog } from './trial-log.ts';

const CODES = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8'] as const;

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/** For the person who runs the trial, at `#trial`. The player never comes here. */
export function TrialReport({ log }: { readonly log: TrialLog | null }) {
  const [code, setCode] = useState<string>(CODES[0]);
  if (!log) {
    return (
      <main className="trial-report">
        <h1>Số liệu buổi thử</h1>
        <p>Chưa có số liệu trong cửa sổ này.</p>
      </main>
    );
  }
  const text = JSON.stringify(log, null, 2);
  const runs = log.events.filter(({ type }) => type === 'run_start').length;
  return (
    <main className="trial-report">
      <h1>Số liệu buổi thử</h1>
      <p>
        Ghi trên máy này, không gửi đi đâu. Có {runs} lượt chơi, {log.events.length} sự kiện, bản dựng {log.build}.
        Đóng cửa sổ riêng tư là xóa hết.
      </p>
      {log.incomplete && <p role="alert">Số liệu này bị mất đoạn. Phiếu ghi tay là chính.</p>}
      <p>Người thử đọc nội dung bên dưới và đồng ý thì mới tải.</p>
      <label>
        Mã người thử{' '}
        <select
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
          }}
        >
          {CODES.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className="primary-action"
        onClick={() => {
          download(`${code}.json`, text);
        }}
      >
        Tải {code}.json
      </button>
      <pre>{text}</pre>
    </main>
  );
}
