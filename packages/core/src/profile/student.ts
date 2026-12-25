import { err, ok } from '../result.ts';
import type { Result } from '../result.ts';
import { firstClearId } from '../run/flow.ts';
import type { EditStudentCommand, LedgerEntry, ProfileError, ProfileResult, ProfileState } from './types.ts';

/*
 * How the student looks and is called. Never part of a run: nothing here changes a battle, a
 * question that is open, or an answer already given.
 */

/** IDs are saved. Never rename or reuse one, and only drop one together with a migration. */
export const BODY_IDS = ['body.boy', 'body.girl'] as const;
export const HAIR_IDS = ['hair.spiky', 'hair.bob', 'hair.ponytail'] as const;
export const SHIRT_IDS = ['shirt.uniform', 'shirt.sport', 'shirt.hoodie'] as const;

export type BodyId = (typeof BODY_IDS)[number];
export type HairId = (typeof HAIR_IDS)[number];
export type ShirtId = (typeof SHIRT_IDS)[number];

/** In characters as Unicode counts them, so that a Vietnamese letter is one. */
export const MAX_NAME_LENGTH = 16;

/** The chapter that has to be cleared once before the shirt can be put on. */
const SHIRT_CHAPTER: Partial<Record<ShirtId, string>> = { 'shirt.hoodie': 'c3' };

/** The chapter to clear first. Null when the shirt can be worn. */
export function chapterToUnlock(ledger: readonly LedgerEntry[], shirtId: ShirtId): string | null {
  const chapterId = SHIRT_CHAPTER[shirtId];
  if (chapterId === undefined || ledger.some(({ operationId }) => operationId === firstClearId(chapterId))) {
    return null;
  }
  return chapterId;
}

/**
 * The name as it is saved and shown, or null when it cannot be used. A clean name stays the same
 * when cleaned again: the save check relies on it, so the order of the steps matters.
 */
export function cleanName(typed: string): string | null {
  const name = typed
    .replace(/\s/gu, ' ')
    // Invisible characters, among them those that turn the text after them around, and some that
    // Unicode counts as letters.
    .replace(/[\p{C}\p{Default_Ignorable_Code_Point}]/gu, '')
    .replace(/ +/gu, ' ')
    .trim()
    .normalize('NFC');
  return /[\p{L}\p{N}]/u.test(name) && [...name].length <= MAX_NAME_LENGTH ? name : null;
}

/** Replaces name, look and level in one step. Needs no content, so it also works beside a blocked run. */
export function editStudent(
  profile: ProfileState,
  { commandId, expectedRevision, student }: EditStudentCommand,
): Result<ProfileResult, ProfileError> {
  if (profile.lastEditId === commandId) {
    return ok({ profile, events: [], duplicate: true });
  }
  if (profile.revision !== expectedRevision) {
    return err({ code: 'stale_revision', detail: commandId });
  }
  const name = cleanName(student.name);
  if (name === null) {
    return err({ code: 'invalid_name', detail: commandId });
  }
  const { shirtId } = student.look;
  // What is worn already stays allowed, should the condition ever change.
  if (shirtId !== profile.student.look.shirtId && chapterToUnlock(profile.ledger, shirtId) !== null) {
    return err({ code: 'shirt_locked', detail: shirtId });
  }
  return ok({
    profile: {
      ...profile,
      revision: profile.revision + 1,
      student: { ...student, name },
      lastEditId: commandId,
    },
    events: [],
    duplicate: false,
  });
}
