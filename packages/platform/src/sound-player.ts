import { err, ok } from '@mkt/core';
import type { Result } from '@mkt/core';

export type SoundCue = 'greet';

export interface SoundError {
  /** `clip_unavailable`: the device works, but this recording is missing or cannot be read. */
  readonly code: 'audio_unavailable' | 'audio_blocked' | 'clip_unavailable';
}

export interface SoundPlayer {
  /**
   * Call from a user gesture. The audio context is created on the first
   * unmuted call, never earlier, so nothing can sound before interaction.
   */
  play(cue: SoundCue): Promise<Result<'played' | 'muted', SoundError>>;
  /** A recording, under the same conditions as `play`. `stopped`: something else came in between. */
  playClip(url: string): Promise<Result<'played' | 'muted' | 'stopped', SoundError>>;
  /** Ends what is playing, and keeps a clip that is still loading from starting. */
  stop(): void;
  setMuted(muted: boolean): void;
  /** Releases the audio device. A later `play` opens a new context. */
  dispose(): void;
}

interface Note {
  readonly frequency: number;
  readonly startsAt: number;
  readonly duration: number;
}

/** Synthesised placeholder cues, so no audio file or licence is involved. */
const CUES: Record<SoundCue, readonly Note[]> = {
  greet: [
    { frequency: 659.25, startsAt: 0, duration: 0.12 },
    { frequency: 880, startsAt: 0.1, duration: 0.2 },
  ],
};
const PEAK_GAIN = 0.15;
const RESUME_TIMEOUT_MS = 1000;

/** Browsers leave `resume()` pending, rather than rejecting, when they block audio. */
async function resume(context: AudioContext): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, RESUME_TIMEOUT_MS);
  });
  try {
    await Promise.race([context.resume(), timeout]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
  return context.state === 'running';
}

function schedule(context: AudioContext, output: AudioNode, note: Note): void {
  const start = context.currentTime + note.startsAt;
  const end = start + note.duration;
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(PEAK_GAIN, start + 0.02);
  envelope.gain.exponentialRampToValueAtTime(0.0001, end);
  envelope.connect(output);

  const oscillator = context.createOscillator();
  oscillator.type = 'triangle';
  oscillator.frequency.value = note.frequency;
  oscillator.connect(envelope);
  oscillator.onended = () => {
    envelope.disconnect();
  };
  oscillator.start(start);
  oscillator.stop(end);
}

async function fetchClip(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url}: ${String(response.status)}`);
  }
  return response.arrayBuffer();
}

export function createSoundPlayer(
  createContext: () => AudioContext = () => new AudioContext(),
  loadClip: (url: string) => Promise<ArrayBuffer> = fetchClip,
): SoundPlayer {
  let output: { readonly context: AudioContext; readonly master: GainNode } | undefined;
  let voice: GainNode | undefined;
  let muted = false;
  /** Counts what was asked for, so that a slow clip can tell that it is no longer wanted. */
  let requests = 0;

  /** Something new replaces what is playing, otherwise fast presses add up and clip. */
  const silence = () => {
    if (output) {
      voice?.gain.setTargetAtTime(0, output.context.currentTime, 0.01);
    }
    voice = undefined;
  };
  const newVoice = ({ context, master }: NonNullable<typeof output>) => {
    silence();
    voice = context.createGain();
    voice.connect(master);
    return voice;
  };

  const open = () => {
    if (!output) {
      const context = createContext();
      const master = context.createGain();
      master.connect(context.destination);
      output = { context, master };
    }
    return output;
  };

  return {
    async play(cue) {
      if (muted) {
        return ok('muted');
      }
      requests += 1;
      let opened: ReturnType<typeof open>;
      try {
        opened = open();
      } catch {
        return err({ code: 'audio_unavailable' });
      }
      const running = await resume(opened.context);
      // Mute or dispose may have happened while the device was waking up.
      if (muted || output !== opened) {
        return ok('muted');
      }
      if (!running) {
        return err({ code: 'audio_blocked' });
      }
      const cueVoice = newVoice(opened);
      for (const note of CUES[cue]) {
        schedule(opened.context, cueVoice, note);
      }
      return ok('played');
    },
    async playClip(url) {
      if (muted) {
        return ok('muted');
      }
      requests += 1;
      const request = requests;
      let opened: ReturnType<typeof open>;
      try {
        opened = open();
      } catch {
        return err({ code: 'audio_unavailable' });
      }
      const { context } = opened;
      // Both at once: the device only wakes up while the press is still fresh.
      const [running, clip] = await Promise.all([
        resume(context),
        loadClip(url)
          .then((data) => context.decodeAudioData(data))
          .catch(() => null),
      ]);
      if (muted) {
        return ok('muted');
      }
      if (output !== opened || request !== requests) {
        return ok('stopped');
      }
      if (!running) {
        return err({ code: 'audio_blocked' });
      }
      if (!clip) {
        return err({ code: 'clip_unavailable' });
      }
      const source = context.createBufferSource();
      const clipVoice = newVoice(opened);
      source.buffer = clip;
      source.connect(clipVoice);
      source.onended = () => {
        clipVoice.disconnect();
      };
      source.start();
      return ok('played');
    },
    stop() {
      requests += 1;
      silence();
    },
    setMuted(next) {
      muted = next;
      if (output) {
        output.master.gain.value = next ? 0 : 1;
      }
    },
    dispose() {
      const closing = output?.context;
      output = undefined;
      voice = undefined;
      // Closing can only fail when the context is already closed.
      closing?.close().catch(() => undefined);
    },
  };
}
