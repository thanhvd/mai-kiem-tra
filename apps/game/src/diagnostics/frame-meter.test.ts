import { describe, expect, it } from 'vitest';
import { createFrameMeter } from './frame-meter.ts';

describe('T03-A frame meter', () => {
  it('reports the rate and the longest frame of each window', () => {
    const meter = createFrameMeter(1000);
    const results = Array.from({ length: 51 }, (_, i) => meter.add(i * 20)).filter(Boolean);
    expect(results).toEqual([{ fps: 50, longestFrame: 20 }]);

    // The next window starts where the last one ended. One frame takes 520 ms.
    const next = [1020, 1540, 1560, 2000].map((time) => meter.add(time));
    expect(next).toEqual([null, null, null, { fps: 4, longestFrame: 520 }]);
  });

  it('ignores the time spent in the background after a reset', () => {
    const meter = createFrameMeter(100);
    meter.add(0);
    meter.add(50);
    meter.reset();
    expect(meter.add(60_000)).toBeNull();
    expect(meter.add(60_050)).toBeNull();
    expect(meter.add(60_100)).toEqual({ fps: 20, longestFrame: 50 });
  });
});
