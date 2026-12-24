import { describe, expect, it } from 'vitest';
import type { StoryNode } from './definition.ts';
import { flagsAfter, rememberCard, storyTextKey } from './progress.ts';

const story: StoryNode = {
  id: 'story',
  kind: 'story',
  textKey: 'default',
  variants: [
    { when: { allFlags: ['a'], noneFlags: [] }, textKey: 'after_a' },
    { when: { allFlags: ['b'], noneFlags: [] }, textKey: 'after_b' },
  ],
  effects: [],
  next: 'end',
};

describe('chapter progress', () => {
  it.each([
    [[], 'default'],
    [['b'], 'after_b'],
    [['a', 'b'], 'after_a'],
  ])('shows the first matching text for flags %j', (flags, expected) => {
    expect(storyTextKey(story, new Set(flags))).toBe(expected);
  });

  it('adds flags without changing the input, and ignores other effects', () => {
    const before = new Set(['a']);
    const after = flagsAfter(before, [
      { type: 'heal', amount: 8 },
      { type: 'set_flag', flagId: 'b' },
    ]);
    expect([...after]).toEqual(['a', 'b']);
    expect([...before]).toEqual(['a']);
  });

  it('remembers only the two latest cards', () => {
    expect(rememberCard(['x', 'y'], 'z')).toEqual(['y', 'z']);
  });
});
