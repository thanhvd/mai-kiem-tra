import { watchAppVisibility } from '@mkt/platform';
import { useEffect, useState } from 'react';
import { createFrameMeter } from './frame-meter.ts';
import type { FrameStats } from './frame-meter.ts';

interface DeviceReportProps {
  readonly platform: string;
  /** Milliseconds from opening the page to the scene being shown. */
  readonly sceneReadyAt: number;
  readonly restoredGreetings: number;
  readonly saveStatus: string;
  readonly offlineReady: boolean;
}

interface Measurements {
  readonly frames: FrameStats | null;
  readonly returns: number;
  readonly awayMs: number | null;
  readonly firstFrameMs: number | null;
  readonly framesAfterReturn: FrameStats | null;
  readonly contextsLost: number;
}

const WINDOW_MS = 5000;
const INITIAL: Measurements = {
  frames: null,
  returns: 0,
  awayMs: null,
  firstFrameMs: null,
  framesAfterReturn: null,
  contextsLost: 0,
};

const ms = (value: number | null) => (value === null ? 'chưa có' : `${String(Math.round(value))} ms`);
const rate = (stats: FrameStats | null) =>
  stats
    ? `${stats.fps.toFixed(1)} FPS, khung lâu nhất ${ms(stats.longestFrame)}`
    : 'đang đo (5 giây)';

function useMeasurements(): Measurements {
  const [measurements, setMeasurements] = useState(INITIAL);

  useEffect(() => {
    const meter = createFrameMeter(WINDOW_MS);
    const patch = (change: (old: Measurements) => Partial<Measurements>) => {
      setMeasurements((old) => ({ ...old, ...change(old) }));
    };
    let hiddenAt: number | undefined;
    let returnedAt: number | undefined;
    let measuringReturn = false;
    let request = requestAnimationFrame(function frame(timestamp) {
      if (returnedAt !== undefined) {
        const firstFrameMs = performance.now() - returnedAt;
        returnedAt = undefined;
        patch(() => ({ firstFrameMs }));
      }
      const frames = meter.add(timestamp);
      if (frames) {
        const afterReturn = measuringReturn;
        measuringReturn = false;
        patch(() => (afterReturn ? { frames, framesAfterReturn: frames } : { frames }));
      }
      request = requestAnimationFrame(frame);
    });
    const unwatch = watchAppVisibility((visible) => {
      if (!visible) {
        // The clock of `performance` may stand still while the phone sleeps.
        hiddenAt = Date.now();
        return;
      }
      meter.reset();
      returnedAt = performance.now();
      measuringReturn = true;
      const awayMs = hiddenAt === undefined ? null : Date.now() - hiddenAt;
      patch((old) => ({ returns: old.returns + 1, awayMs, framesAfterReturn: null }));
    });
    const onContextLost = () => {
      patch((old) => ({ contextsLost: old.contextsLost + 1 }));
    };
    // The event does not bubble, but the window still sees it while capturing.
    window.addEventListener('webglcontextlost', onContextLost, true);
    return () => {
      cancelAnimationFrame(request);
      unwatch();
      window.removeEventListener('webglcontextlost', onContextLost, true);
    };
  }, []);

  return measurements;
}

/**
 * Measurements for the device trial of T03. Only `vite build --mode device`
 * contains this panel. It keeps nothing and sends nothing.
 */
export function DeviceReport(props: DeviceReportProps) {
  const measured = useMeasurements();
  const rows: readonly (readonly [string, string])[] = [
    ['Nền tảng', props.platform],
    ['Trình duyệt', navigator.userAgent],
    [
      'Màn hình',
      `${String(window.innerWidth)}×${String(window.innerHeight)}, tỷ lệ ${String(window.devicePixelRatio)}`,
    ],
    ['Từ mở trang đến có cảnh', ms(props.sceneReadyAt)],
    ['5 giây gần nhất', rate(measured.frames)],
    ['Số lần quay lại từ nền', String(measured.returns)],
    ['Thời gian ở nền lần cuối', ms(measured.awayMs)],
    ['Quay lại đến khung đầu tiên', ms(measured.firstFrameMs)],
    ['5 giây đầu sau khi quay lại', measured.returns > 0 ? rate(measured.framesAfterReturn) : 'chưa có'],
    ['Số lần mất ngữ cảnh đồ họa', String(measured.contextsLost)],
    ['Lần chào đọc từ bản lưu', String(props.restoredGreetings)],
    ['Trạng thái lưu', props.saveStatus],
    ['Đủ tệp để chơi không mạng', props.offlineReady ? 'có' : 'chưa'],
  ];
  return (
    <section className="device-report" aria-label="Số đo máy thử">
      <h2>Số đo máy thử</h2>
      <dl>
        {rows.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
