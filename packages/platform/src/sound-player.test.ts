import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSoundPlayer } from './sound-player.ts';

/** Labelled fake: records calls only, it does not prove that a device makes sound. */
function fakeContext(resume: (self: { state: string }) => Promise<void>) {
  const starts = vi.fn();
  const fades = vi.fn();
  const masterGain = { value: 1 };
  let gains = 0;
  const context = {
    state: 'suspended',
    currentTime: 0,
    destination: {},
    resume: () => resume(context),
    close: vi.fn(() => Promise.resolve()),
    createGain: () => ({
      gain:
        gains++ === 0
          ? masterGain
          : {
              setValueAtTime: vi.fn(),
              exponentialRampToValueAtTime: vi.fn(),
              setTargetAtTime: fades,
            },
      connect: vi.fn(),
      disconnect: vi.fn(),
    }),
    createOscillator: () => ({
      frequency: { value: 0 },
      connect: vi.fn(),
      start: starts,
      stop: vi.fn(),
    }),
  };
  return { context, starts, fades, masterGain, audio: context as unknown as AudioContext };
}

const wakes = (self: { state: string }) => {
  self.state = 'running';
  return Promise.resolve();
};

afterEach(() => {
  vi.useRealTimers();
});

describe('T02-A sound player', () => {
  it('opens the audio context on the first play only', async () => {
    const fake = fakeContext(wakes);
    const create = vi.fn(() => fake.audio);
    const player = createSoundPlayer(create);
    expect(create).not.toHaveBeenCalled();

    expect(await player.play('greet')).toEqual({ ok: true, value: 'played' });
    expect(fake.fades).not.toHaveBeenCalled();
    await player.play('greet');
    expect(fake.fades).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledTimes(1);
    expect(fake.starts).toHaveBeenCalledTimes(4);
  });

  it('stays closed while muted and silences a sound already playing', async () => {
    const fake = fakeContext(wakes);
    const create = vi.fn(() => fake.audio);
    const player = createSoundPlayer(create);
    player.setMuted(true);
    expect(await player.play('greet')).toEqual({ ok: true, value: 'muted' });
    expect(create).not.toHaveBeenCalled();

    player.setMuted(false);
    await player.play('greet');
    player.setMuted(true);
    expect(fake.masterGain.value).toBe(0);
  });

  it('does not sound when muted while the device wakes up', async () => {
    const fake = fakeContext(wakes);
    const player = createSoundPlayer(() => fake.audio);
    const pending = player.play('greet');
    player.setMuted(true);
    expect(await pending).toEqual({ ok: true, value: 'muted' });
    expect(fake.starts).not.toHaveBeenCalled();
  });

  it('reports a blocked device instead of waiting forever', async () => {
    vi.useFakeTimers();
    const fake = fakeContext(() => new Promise(() => undefined));
    const pending = createSoundPlayer(() => fake.audio).play('greet');
    await vi.runAllTimersAsync();
    expect(await pending).toEqual({ ok: false, error: { code: 'audio_blocked' } });
    expect(fake.starts).not.toHaveBeenCalled();
  });

  it('reports missing Web Audio support', async () => {
    const player = createSoundPlayer(() => {
      throw new Error('no audio');
    });
    expect(await player.play('greet')).toEqual({
      ok: false,
      error: { code: 'audio_unavailable' },
    });
  });

  it('closes the device on dispose and can open a new one', async () => {
    const fakes = [fakeContext(wakes), fakeContext(wakes)] as const;
    let opened = 0;
    const player = createSoundPlayer(() => (opened++ === 0 ? fakes[0] : fakes[1]).audio);
    await player.play('greet');
    player.dispose();
    expect(fakes[0].context.close).toHaveBeenCalledTimes(1);
    expect(await player.play('greet')).toEqual({ ok: true, value: 'played' });
    expect(opened).toBe(2);
  });
});
