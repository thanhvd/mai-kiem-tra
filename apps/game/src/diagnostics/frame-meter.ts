export interface FrameStats {
  readonly fps: number;
  /** Longest gap between two frames in the window, in milliseconds. */
  readonly longestFrame: number;
}

export interface FrameMeter {
  /** Returns the result each time a window is full, otherwise null. */
  add(timestamp: number): FrameStats | null;
  /** Call after a pause, so the pause does not count as one long frame. */
  reset(): void;
}

export function createFrameMeter(windowMs: number): FrameMeter {
  let start: number | undefined;
  let previous = 0;
  let frames = 0;
  let longest = 0;

  return {
    add(timestamp) {
      if (start === undefined) {
        start = timestamp;
        previous = timestamp;
        return null;
      }
      frames += 1;
      longest = Math.max(longest, timestamp - previous);
      previous = timestamp;
      const elapsed = timestamp - start;
      if (elapsed < windowMs) {
        return null;
      }
      const stats = { fps: (frames * 1000) / elapsed, longestFrame: longest };
      start = timestamp;
      frames = 0;
      longest = 0;
      return stats;
    },
    reset() {
      start = undefined;
      frames = 0;
      longest = 0;
    },
  };
}
