import { describe, expect, it } from 'vitest';
import { createRng, deriveStreams, nextRandom, pickOne, pickWeighted, shuffle } from './rng.ts';
import type { RngState } from './rng.ts';

const MODULUS = 2 ** 32;

function sample(rng: RngState, count: number): number[] {
  const values: number[] = [];
  let current = rng;
  for (let i = 0; i < count; i += 1) {
    const draw = nextRandom(current);
    values.push(draw.value);
    current = draw.rng;
  }
  return values;
}

function correlation(a: readonly number[], b: readonly number[]): number {
  const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const [meanA, meanB] = [mean(a), mean(b)];
  const covariance = mean(a.map((value, i) => (value - meanA) * ((b[i] ?? 0) - meanB)));
  const deviation = (values: readonly number[], center: number) =>
    Math.sqrt(mean(values.map((value) => (value - center) ** 2)));
  return covariance / (deviation(a, meanA) * deviation(b, meanB));
}

describe('nextRandom', () => {
  // Worked out by hand from next = (1664525 * s + 1013904223) mod 2^32.
  it.each([
    [0, 1013904223],
    [1, 1015568748],
    [1013904223, 1196435762],
    [4294967295, 1012239698],
  ])('T05-A follows the generator of the plan from state %i', (state, next) => {
    expect(nextRandom(createRng(state))).toEqual({ value: next / MODULUS, rng: { state: next, step: 1 } });
  });

  it('T05-A stays exact against big integers', () => {
    let rng = createRng(2654435761);
    let expected = 2654435761n;
    for (let i = 0; i < 1000; i += 1) {
      rng = nextRandom(rng).rng;
      expected = (1664525n * expected + 1013904223n) % 4294967296n;
      expect(rng.state).toBe(Number(expected));
    }
    expect(rng.step).toBe(1000);
  });
});

describe('deriveStreams', () => {
  it('T05-A is stable for a saved seed and gives three different streams', () => {
    // Pinned on purpose. If these change, every saved seed plays out differently.
    expect(deriveStreams(42)).toMatchInlineSnapshot(`
      {
        "battle": {
          "state": 3831245668,
          "step": 0,
        },
        "events": {
          "state": 3713579482,
          "step": 0,
        },
        "question": {
          "state": 1230645771,
          "step": 0,
        },
      }
    `);
    expect(new Set(Object.values(deriveStreams(0)).map(({ state }) => state)).size).toBe(3);
  });

  it('gives unrelated first draws for neighbouring seeds and between streams', () => {
    const seeds = Array.from({ length: 5000 }, (_, i) => i);
    const first = (name: 'events' | 'battle' | 'question', offset = 0) =>
      seeds.map((seed) => nextRandom(deriveStreams(seed + offset)[name]).value);
    expect(Math.abs(correlation(first('events'), first('events', 1)))).toBeLessThan(0.05);
    expect(Math.abs(correlation(first('events'), first('battle')))).toBeLessThan(0.05);
    expect(Math.abs(correlation(first('battle'), first('question')))).toBeLessThan(0.05);
  });
});

describe('picking', () => {
  it('picks by weight', () => {
    const items = [
      { id: 'never', weight: 0 },
      { id: 'light', weight: 1 },
      { id: 'heavy', weight: 3 },
    ];
    const counts = { never: 0, light: 0, heavy: 0 };
    let rng = createRng(7);
    for (let i = 0; i < 10_000; i += 1) {
      const draw = pickWeighted(rng, items);
      rng = draw.rng;
      counts[draw.value?.id as keyof typeof counts] += 1;
    }
    expect(counts.never).toBe(0);
    expect(counts.heavy / counts.light).toBeGreaterThan(2.7);
    expect(counts.heavy / counts.light).toBeLessThan(3.3);
  });

  it('does not draw from an empty list', () => {
    const rng = createRng(7);
    expect(pickOne(rng, [])).toEqual({ value: undefined, rng });
    expect(pickWeighted(rng, [])).toEqual({ value: undefined, rng });
  });

  it('shuffles a copy, reaches every order and keeps all items', () => {
    const items = Object.freeze(['a', 'b', 'c']);
    const orders = new Set<string>();
    let rng = createRng(7);
    for (let i = 0; i < 200; i += 1) {
      const draw = shuffle(rng, items);
      rng = draw.rng;
      expect([...draw.value].sort()).toEqual(items);
      orders.add(draw.value.join(''));
    }
    expect(orders.size).toBe(6);
  });

  it('draws one number per pick', () => {
    const rng = createRng(7);
    const [value] = sample(rng, 1);
    expect(pickOne(rng, ['a', 'b', 'c', 'd'])).toEqual({
      value: ['a', 'b', 'c', 'd'][Math.floor((value ?? 0) * 4)],
      rng: nextRandom(rng).rng,
    });
  });
});
