import { describe, expect, it } from 'vitest';
import {
  chapterToUnlock,
  cleanName,
  createProfile,
  createRng,
  DEFAULT_STUDENT,
  editStudent,
  findProfileProblem,
  firstClearId,
  MAX_NAME_LENGTH,
  nextRandom,
} from '@mkt/core';
import type { EditStudentCommand, ProfileState, StudentProfile } from '@mkt/core';

const LAN: StudentProfile = {
  name: 'Phương Thảo',
  look: { bodyId: 'body.girl', hairId: 'hair.ponytail', shirtId: 'shirt.sport' },
  level: 'A2',
};

const edit = (student: StudentProfile, expectedRevision = 0, commandId = 'edit-1'): EditStudentCommand => ({
  type: 'edit_student',
  commandId,
  expectedRevision,
  student,
});

function edited(profile: ProfileState, command: EditStudentCommand): ProfileState {
  const result = editStudent(profile, command);
  if (!result.ok) {
    throw new Error(result.error.code);
  }
  return result.value.profile;
}

const withClear = (profile: ProfileState): ProfileState => ({
  ...profile,
  revision: 5,
  coins: 150,
  ledger: [
    {
      operationId: firstClearId('c3'),
      kind: 'first_clear',
      delta: 150,
      itemId: null,
      sourceId: 'run-1',
      createdAt: 1,
    },
  ],
});

describe('T13 editing the student', () => {
  it('T13-A replaces name, look and level in one step and touches nothing else', () => {
    const before = createProfile('profile-1');
    const after = edited(before, edit(LAN));
    expect(after).toEqual({ ...before, student: LAN, lastEditId: 'edit-1', revision: 1 });
    expect(before.student).toEqual(DEFAULT_STUDENT);
    expect(findProfileProblem(after)).toBeNull();
  });

  it('counts a repeated command once, and refuses a draft made from an older profile', () => {
    const once = edited(createProfile('profile-1'), edit(LAN));
    for (let sent = 0; sent < 100; sent += 1) {
      expect(editStudent(once, edit(LAN))).toEqual({ ok: true, value: { profile: once, events: [], duplicate: true } });
    }
    expect(editStudent(once, edit(DEFAULT_STUDENT, 0, 'edit-2'))).toMatchObject({
      ok: false,
      error: { code: 'stale_revision' },
    });
    // A tap that wakes up after a later edit must not bring the old look back.
    const twice = edited(once, edit({ ...LAN, name: 'An' }, 1, 'edit-2'));
    expect(editStudent(twice, edit(LAN))).toMatchObject({ ok: false, error: { code: 'stale_revision' } });
  });

  it('keeps the hoodie locked until chapter 3 was cleared once', () => {
    const hoodie = { ...LAN, look: { ...LAN.look, shirtId: 'shirt.hoodie' } } as const;
    const fresh = createProfile('profile-1');
    expect(chapterToUnlock(fresh.ledger, 'shirt.hoodie')).toBe('c3');
    expect(chapterToUnlock(fresh.ledger, 'shirt.sport')).toBeNull();
    expect(editStudent(fresh, edit(hoodie))).toEqual({
      ok: false,
      error: { code: 'shirt_locked', detail: 'shirt.hoodie' },
    });
    const cleared = withClear(fresh);
    expect(chapterToUnlock(cleared.ledger, 'shirt.hoodie')).toBeNull();
    expect(edited(cleared, edit(hoodie, 5)).student).toEqual(hoodie);
    // Worn before the condition changed: the name can still be edited.
    const worn = { ...fresh, student: hoodie };
    expect(edited(worn, edit({ ...hoodie, name: 'An' })).student.name).toBe('An');
  });
});

describe('T13 names', () => {
  it.each([
    ['Minh', 'Minh'],
    ['  Lê   Thị\tHoa \n', 'Lê Thị Hoa'],
    // Typed as letters with separate accents, as macOS and some keyboards do.
    ['Nguye\u0302\u0303n', 'Nguyễn'],
    ['Na\u200Bm', 'Nam'],
    ['a \u200B b', 'a b'],
    ['\u202Eabc', 'abc'],
    ['Bi 7', 'Bi 7'],
    ['<b>An</b>', '<b>An</b>'],
    ['A'.repeat(MAX_NAME_LENGTH), 'A'.repeat(MAX_NAME_LENGTH)],
  ])('saves %j as %j', (typed, saved) => {
    expect(cleanName(typed)).toBe(saved);
  });

  it.each(['', '   ', '\u200B', '!!!', '🙂', 'A'.repeat(MAX_NAME_LENGTH + 1)])('refuses %j', (typed) => {
    expect(cleanName(typed)).toBeNull();
    expect(editStudent(createProfile('profile-1'), edit({ ...LAN, name: typed }))).toMatchObject({
      ok: false,
      error: { code: 'invalid_name' },
    });
  });

  it('leaves a clean name alone, or the save of it would be refused when opened', () => {
    const pieces = ['a', 'Đ', 'ễ', 'e', '\u0302', '\u0303', ' ', '\u00A0', '\u2003', '\n', '\u200B', '\u200D', '\u202E', '\uD800', '🙂', '7', '-'];
    let rng = createRng(13);
    const below = (limit: number) => {
      const draw = nextRandom(rng);
      rng = draw.rng;
      return Math.floor(draw.value * limit);
    };
    let usable = 0;
    for (let round = 0; round < 20_000; round += 1) {
      const typed = Array.from({ length: below(12) }, () => pieces[below(pieces.length)]).join('');
      const name = cleanName(typed);
      if (name !== null) {
        usable += 1;
        expect(cleanName(name)).toBe(name);
      }
    }
    expect(usable).toBeGreaterThan(10_000);
  });
});
