import { describe, expect, it } from 'vitest';
import { applyProfileCommand, createProfile, DEFAULT_STUDENT } from '@mkt/core';
import type { ProfileCommand, ProfileState, RunContext, RunState } from '@mkt/core';
import { decodeSnapshot, encodeSnapshot, PROFILE_FORMAT } from '@mkt/platform';
import { CONTEXT, DAY8_BRANCHES, GEAR, newRunOf, policy, REAL_CONTEXT, record } from '../core/support.ts';
import type { Policy } from '../core/support.ts';

/** Every profile a recorded run goes through, from the empty one to the paid one. */
function profilesOf(seed: number, choices: Policy, context: RunContext): ProfileState[] {
  const { commands } = record(newRunOf(seed), choices, context);
  const all: ProfileCommand[] = [
    {
      type: 'start_run',
      commandId: 'cmd-0',
      expectedRevision: 0,
      at: 1000,
      runId: `run-${String(seed)}`,
      chapterId: 'c3',
      seed,
      companionId: 'companion.lan',
    },
    ...commands.map((command) => ({ type: 'play', command }) as const),
  ];
  const profiles = [createProfile('profile-1')];
  for (const command of all) {
    const applied = applyProfileCommand(context, profiles.at(-1) ?? createProfile('unused'), command, GEAR);
    if (!applied.ok) {
      throw new Error(`${applied.error.code}: ${applied.error.detail}`);
    }
    profiles.push(applied.value.profile);
  }
  return profiles;
}

const thirdRun = profilesOf(3, policy(), CONTEXT);

function runIn(profiles: readonly ProfileState[], matches: (run: RunState) => boolean): ProfileState & { run: RunState } {
  for (const profile of profiles) {
    if (profile.run && matches(profile.run)) {
      return { ...profile, run: profile.run };
    }
  }
  throw new Error('The recorded run never gets there');
}

const paid = runIn(thirdRun, ({ phase }) => phase.kind === 'finished');
const asking = runIn(thirdRun, ({ phase }) => 'question' in phase && phase.question !== null);

const throughFile = (profile: unknown) => decodeSnapshot(encodeSnapshot(PROFILE_FORMAT.version, 1, profile), PROFILE_FORMAT);

describe('T07-B save format of a profile', () => {
  it.each([
    // The stand-in combat rules never offer a revive. The real ones go through every phase.
    ['stand-in combat', CONTEXT, []],
    ['real combat', REAL_CONTEXT, ['revive']],
  ])('gives back every state of real runs unchanged, through every kind of phase, %s', (_name, context, onlyHere) => {
    const phases = new Set<string>();
    for (const [index, day8] of DAY8_BRANCHES.entries()) {
      for (const english of ['right', 'wrong', 'skip'] as const) {
        for (const seed of [1, 2, 3]) {
          const choices = policy({ day8, english, level: seed % 2 ? 'A1' : 'A2', variant: index + seed });
          for (const profile of profilesOf(seed, choices, context)) {
            expect(throughFile(profile)).toEqual({ ok: true, value: profile });
            phases.add(profile.run?.phase.kind ?? 'none');
          }
        }
      }
    }
    expect([...phases].sort()).toEqual(
      [
        'battle',
        'card',
        'choice',
        'end_chapter',
        'end_day',
        'english',
        'finished',
        'none',
        'skill_pick',
        'story',
        'support_pick',
        'support_swap',
        ...onlyHere,
      ].sort(),
    );
  });

  it.each<[string, unknown]>([
    ['coins that are not in the ledger', { ...paid, coins: paid.coins + 1 }],
    ['coins without a ledger', { ...paid, ledger: [] }],
    ['a repeated grant', { ...paid, coins: paid.coins * 2, ledger: [...paid.ledger, ...paid.ledger] }],
    ['an unknown field', { ...paid, premium: true }],
    ['a missing field', { ...paid, run: undefined }],
    ['a random state beyond 32 bits', { ...asking, run: { ...asking.run, seed: 2 ** 32 } }],
    ['fractional HP', { ...asking, run: { ...asking.run, hp: 1.5 } }],
    ['an unknown phase', { ...asking, run: { ...asking.run, phase: { kind: 'shop' } } }],
    ['a shortened journal', { ...asking, run: { ...asking.run, journal: asking.run.journal.slice(1) } }],
    ['a list instead of a profile', []],
  ])('refuses %s', (_name, profile) => {
    expect(throughFile(paid).ok && throughFile(asking).ok).toBe(true);
    expect(throughFile(profile)).toEqual({ ok: false, error: { code: 'invalid_data' } });
  });

  it('T10 opens a save of version 1, from before there were questions, without losing anything', () => {
    // Skipping leaves no answers, as in every save the game could write back then.
    const old = runIn(
      profilesOf(3, policy({ english: 'skip' }), CONTEXT),
      ({ phase }) => phase.kind === 'finished',
    );
    const { attempts, student, lastEditId, ...version1 } = old;
    expect([attempts, student, lastEditId]).toEqual([[], DEFAULT_STUDENT, null]);
    expect(decodeSnapshot(encodeSnapshot(1, 5, version1), PROFILE_FORMAT)).toEqual({ ok: true, value: old });
    // The same data under the new number was never written by the game.
    expect(throughFile(version1)).toEqual({ ok: false, error: { code: 'invalid_data' } });
  });

  it('T10 refuses answers that do not belong to the run', () => {
    const [first] = paid.attempts;
    expect(first).toBeDefined();
    for (const attempts of [
      [],
      [...paid.attempts, ...paid.attempts],
      paid.attempts.map((attempt) => ({ ...attempt, choiceId: 'other' })),
      paid.attempts.map((attempt) => ({ ...attempt, questionRev: 0 })),
      paid.attempts.map((attempt) => ({ ...attempt, questionRev: undefined })),
      [...paid.attempts, { ...first, opportunityId: 'c3.opportunity.invented' }],
    ]) {
      expect(throughFile({ ...paid, attempts })).toEqual({ ok: false, error: { code: 'invalid_data' } });
    }
    // Answers of earlier runs stay, whatever the current one did.
    const earlier = { ...paid, attempts: [{ ...first, runId: 'run-before' }, ...paid.attempts] };
    expect(throughFile(earlier)).toEqual({ ok: true, value: earlier });
  });

  it('notices any cut and any changed character', () => {
    const text = encodeSnapshot(PROFILE_FORMAT.version, 12, thirdRun[1]);
    const damaged = { ok: false, error: { code: 'damaged' } };
    expect(decodeSnapshot(text, PROFILE_FORMAT).ok).toBe(true);
    for (let index = 0; index < text.length; index += 1) {
      expect(decodeSnapshot(text.slice(0, index), PROFILE_FORMAT)).toEqual(damaged);
      const other = text[index] === '7' ? '8' : '7';
      expect(decodeSnapshot(text.slice(0, index) + other + text.slice(index + 1), PROFILE_FORMAT)).toEqual(damaged);
    }
    expect(decodeSnapshot(`${text} `, PROFILE_FORMAT)).toEqual(damaged);
  });
});
