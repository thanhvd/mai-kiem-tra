import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSoundPlayer } from './sound-player.ts';

/** Labelled fake: records calls only, it does not prove that a device makes sound. */
function fakeContext(resume: (self: { state: string }) => Promise<void>) {
  const starts = vi.fn();
  const fades = vi.fn();
  const masterGain = { value: 1 };
  let gains = 0;
  const clips = vi.fn();
  const context = {
    decodeAudioData: (data: ArrayBuffer) =>
      data.byteLength > 0 ? Promise.resolve({}) : Promise.reject(new Error('not audio')),
    createBufferSource: () => ({ buffer: null, connect: vi.fn(), start: clips, onended: null }),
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
  return { context, starts, clips, fades, masterGain, audio: context as unknown as AudioContext };
}

const wakes = (self: { state: string }) => {
  self.state = 'running';
  return Promise.resolve();
};

afterEach(() => {
  vi.useRealTimers();
});

describe('T10 recordings', () => {
  const sound = () => Promise.resolve(new ArrayBuffer(8));

  it('plays a clip, and again as often as wanted', async () => {
    const fake = fakeContext(wakes);
    const player = createSoundPlayer(() => fake.audio, sound);
    expect(await player.playClip('a.mp3')).toEqual({ ok: true, value: 'played' });
    expect(await player.playClip('a.mp3')).toEqual({ ok: true, value: 'played' });
    expect(fake.clips).toHaveBeenCalledTimes(2);
    // The second one replaces the first.
    expect(fake.fades).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['is missing', () => Promise.reject(new Error('404'))],
    ['is not a recording', () => Promise.resolve(new ArrayBuffer(0))],
  ])('says so when the clip %s', async (_name, load) => {
    const fake = fakeContext(wakes);
    const player = createSoundPlayer(() => fake.audio, load);
    expect(await player.playClip('a.mp3')).toEqual({ ok: false, error: { code: 'clip_unavailable' } });
    expect(fake.clips).not.toHaveBeenCalled();
  });

  it('plays only the last clip asked for, and none after stop', async () => {
    const fake = fakeContext(wakes);
    const waiting: ((data: ArrayBuffer) => void)[] = [];
    const player = createSoundPlayer(
      () => fake.audio,
      () => new Promise((resolve) => waiting.push(resolve)),
    );
    const [first, second] = [player.playClip('a.mp3'), player.playClip('b.mp3')];
    waiting.toReversed().forEach((arrive) => {
      arrive(new ArrayBuffer(8));
    });
    expect(await first).toEqual({ ok: true, value: 'stopped' });
    expect(await second).toEqual({ ok: true, value: 'played' });
    const third = player.playClip('c.mp3');
    player.stop();
    waiting.at(-1)?.(new ArrayBuffer(8));
    expect(await third).toEqual({ ok: true, value: 'stopped' });
    expect(fake.clips).toHaveBeenCalledTimes(1);
  });

  it('respects mute, also when it comes while loading', async () => {
    const fake = fakeContext(wakes);
    const player = createSoundPlayer(() => fake.audio, sound);
    const pending = player.playClip('a.mp3');
    player.setMuted(true);
    expect(await pending).toEqual({ ok: true, value: 'muted' });
    expect(await player.playClip('a.mp3')).toEqual({ ok: true, value: 'muted' });
    expect(fake.clips).not.toHaveBeenCalled();
  });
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
