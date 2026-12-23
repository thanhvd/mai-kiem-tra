import { err, ok } from '@mkt/core';
import type { Result } from '@mkt/core';

export type SoundCue = 'greet';

export interface SoundError {
  readonly code: 'audio_unavailable' | 'audio_blocked';
}

export interface SoundPlayer {
  /**
   * Call from a user gesture. The audio context is created on the first
   * unmuted call, never earlier, so nothing can sound before interaction.
   */
  play(cue: SoundCue): Promise<Result<'played' | 'muted', SoundError>>;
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

export function createSoundPlayer(
  createContext: () => AudioContext = () => new AudioContext(),
): SoundPlayer {
  let output: { readonly context: AudioContext; readonly master: GainNode } | undefined;
  let voice: GainNode | undefined;
  let muted = false;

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
      // A new cue replaces the previous one, otherwise fast presses add up and clip.
      voice?.gain.setTargetAtTime(0, opened.context.currentTime, 0.01);
      voice = opened.context.createGain();
      voice.connect(opened.master);
      for (const note of CUES[cue]) {
        schedule(opened.context, voice, note);
      }
      return ok('played');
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
