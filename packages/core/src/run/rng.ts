const MODULUS = 2 ** 32;
const MULTIPLIER = 1664525;
const INCREMENT = 1013904223;

export interface RngState {
  /** Unsigned 32-bit integer. */
  readonly state: number;
  /** Numbers drawn so far. */
  readonly step: number;
}

/** A drawn value together with the generator to use for the next draw. */
export interface Draw<T> {
  readonly value: T;
  readonly rng: RngState;
}

/** Starts from a raw state, exactly as the balance simulation of the plan does. */
export function createRng(state: number): RngState {
  return { state: state >>> 0, step: 0 };
}

/** Uniform in [0, 1). The product stays below 2^53, so plain numbers are exact. */
export function nextRandom(rng: RngState): Draw<number> {
  const state = (MULTIPLIER * rng.state + INCREMENT) % MODULUS;
  return { value: state / MODULUS, rng: { state, step: rng.step + 1 } };
}

/** Undefined, without drawing, when there is nothing to pick from. */
export function pickWeighted<T extends { readonly weight: number }>(
  rng: RngState,
  items: readonly T[],
): Draw<T | undefined> {
  if (items.length === 0) {
    return { value: undefined, rng };
  }
  const total = items.reduce((sum, { weight }) => sum + weight, 0);
  const draw = nextRandom(rng);
  let remaining = draw.value * total;
  for (const item of items) {
    remaining -= item.weight;
    if (remaining < 0) {
      return { value: item, rng: draw.rng };
    }
  }
  // Only reachable through rounding of fractional weights.
  return { value: items.at(-1), rng: draw.rng };
}

/** Undefined, without drawing, when there is nothing to pick from. */
export function pickOne<T>(rng: RngState, items: readonly T[]): Draw<T | undefined> {
  if (items.length === 0) {
    return { value: undefined, rng };
  }
  const draw = nextRandom(rng);
  return { value: items[Math.floor(draw.value * items.length)], rng: draw.rng };
}

/** Draws without replacement from a copy. */
export function shuffle<T>(rng: RngState, items: readonly T[]): Draw<T[]> {
  const pool = [...items];
  const shuffled: T[] = [];
  let current = rng;
  while (pool.length > 1) {
    const draw = nextRandom(current);
    current = draw.rng;
    shuffled.push(...pool.splice(Math.floor(draw.value * pool.length), 1));
  }
  return { value: [...shuffled, ...pool], rng: current };
}

/** Frozen: changing a label changes the outcome of every existing seed. */
const STREAM_LABELS = { events: 0x45564e54, battle: 0x4241544c, question: 0x51554553 } as const;

/** Splits one run seed into unrelated streams, also for seeds that are close together. */
export function deriveStreams(seed: number): Record<keyof typeof STREAM_LABELS, RngState> {
  const stream = (label: number) => createRng(mixBits(mixBits(seed + 1) ^ label));
  return {
    events: stream(STREAM_LABELS.events),
    battle: stream(STREAM_LABELS.battle),
    question: stream(STREAM_LABELS.question),
  };
}

/** Finalizer of MurmurHash3: flipping one input bit flips about half of the output bits. */
function mixBits(value: number): number {
  let mixed = value >>> 0;
  mixed = Math.imul(mixed ^ (mixed >>> 16), 0x85ebca6b);
  mixed = Math.imul(mixed ^ (mixed >>> 13), 0xc2b2ae35);
  return (mixed ^ (mixed >>> 16)) >>> 0;
}
