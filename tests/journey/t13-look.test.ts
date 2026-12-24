/*
 * What the screens of T13 rely on and Node can check: the variants in the two pictures, the examples
 * of both levels, and which level is offered first. Drawing itself is in tests/e2e/t13-student.spec.ts.
 */
import { readFileSync } from 'node:fs';
import { BODY_IDS, DEFAULT_STUDENT, HAIR_IDS, SHIRT_IDS } from '@mkt/core';
import { describe, expect, it } from 'vitest';
import { movesOf } from '../../apps/game/src/journey/moves.ts';
import { questionOf } from '../../apps/game/src/journey/question.ts';
import { EXAMPLE_QUESTION_ID, levelExample, LEVELS } from '../../apps/game/src/student/level-example.ts';
import { isWorn, lookKey } from '../../apps/game/src/student/look.ts';
import { CONTENT, play, runOf, startedJourney } from './support.ts';

const ALL_IDS: readonly string[] = [...BODY_IDS, ...HAIR_IDS, ...SHIRT_IDS];

function idsIn(file: string): readonly string[] {
  const svg = readFileSync(new URL(`../../apps/game/src/assets/${file}`, import.meta.url), 'utf8');
  return [...svg.matchAll(/<[^!][^>]*\sdata-when="([^"]*)"/g)].flatMap(([, when = '']) => when.split(/\s+/));
}

describe('T13 the variants of the pictures', () => {
  const body = idsIn('minh-body.svg');
  const arm = idsIn('minh-arm.svg');

  it('only name looks that exist', () => {
    expect([...body, ...arm].filter((id) => !ALL_IDS.includes(id))).toEqual([]);
  });

  it('show every look, and every shirt on the arm too', () => {
    expect(ALL_IDS.filter((id) => !body.includes(id))).toEqual([]);
    expect(SHIRT_IDS.filter((id) => !arm.includes(id))).toEqual([]);
  });

  it('keep a part while any of its IDs is worn', () => {
    const { look } = DEFAULT_STUDENT;
    expect(lookKey(look)).toBe('body.boy hair.spiky shirt.uniform');
    expect(isWorn('hair.bob hair.spiky', look)).toBe(true);
    expect(isWorn('hair.bob hair.ponytail', look)).toBe(false);
    // Not a part of a longer ID, and nothing at all for an empty attribute.
    expect(isWorn('shirt', look)).toBe(false);
    expect(isWorn('', look)).toBe(false);
  });
});

describe('T13 the level', () => {
  it.each(LEVELS)('%s has an example from a question of that level', (level) => {
    expect(questionOf(CONTENT, EXAMPLE_QUESTION_ID[level])?.level).toBe(level);
    expect(levelExample(CONTENT, level)).toMatch(/\w/);
  });

  it('comes first, with the other one still there', async () => {
    const journey = await startedJourney(2);
    await play(journey, { day8: 'study' }, (run) => movesOf(CONTENT, run).offer !== null);
    const run = runOf(journey);
    const offered = (level?: 'A1' | 'A2') => movesOf(CONTENT, run, level).offer?.moves.map(({ id }) => id);
    expect(offered()).toEqual(['open.A1', 'open.A2']);
    expect(offered('A1')).toEqual(offered());
    expect(offered('A2')).toEqual(['open.A2', 'open.A1']);

    // An open question is the same whatever the profile says now.
    await journey.act({ type: 'open_question', level: 'A1' }, run.revision);
    const asked = runOf(journey);
    expect(movesOf(CONTENT, asked, 'A2')).toEqual(movesOf(CONTENT, asked, 'A1'));
  });
});
