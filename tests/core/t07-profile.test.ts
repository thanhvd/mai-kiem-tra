/*
 * T07 rules of the profile: rewards, the ledger and the checks on a loaded profile. Storage is not
 * involved here, see tests/platform. Questions are labelled fixtures from support.ts.
 */
import { applyProfileCommand, createProfile, findProfileProblem, findRunProblem } from '@mkt/core';
import type { ProfileCommand, ProfileResult, ProfileState, RunContext, RunState } from '@mkt/core';
import { describe, expect, it } from 'vitest';
import { CHAPTER, CONTEXT, contextWith, decide, deepFreeze, fixtureBattleRules, GEAR, policy, REAL_CONTEXT } from './support.ts';
import type { Policy } from './support.ts';

const LOSING = contextWith(fixtureBattleRules('enemy.ringing_bell'));

function send(profile: ProfileState, command: ProfileCommand, context: RunContext = CONTEXT): ProfileResult {
  const result = applyProfileCommand(context, profile, command, GEAR);
  if (!result.ok) {
    throw new Error(`${result.error.code}: ${result.error.detail}`);
  }
  return deepFreeze(result.value);
}

function errorOf(profile: ProfileState, command: ProfileCommand, context: RunContext = CONTEXT): string {
  const result = applyProfileCommand(context, profile, command, GEAR);
  return result.ok ? 'accepted' : result.error.code;
}

function startCommand(profile: ProfileState, runId: string) {
  return {
    type: 'start_run',
    commandId: `${runId}:start`,
    expectedRevision: profile.revision,
    at: 500,
    runId,
    chapterId: 'c3',
    seed: 42,
    companionId: 'companion.lan',
  } as const;
}

function runOf(profile: ProfileState): RunState {
  if (!profile.run) {
    throw new Error('No run');
  }
  return profile.run;
}

function nextCommand(profile: ProfileState, choices: Policy = policy()) {
  const run = runOf(profile);
  return {
    type: 'play',
    command: {
      runId: run.runId,
      commandId: `${run.runId}:${String(run.revision + 1)}`,
      expectedRevision: run.revision,
      at: 1000 + run.revision,
      action: decide(run, choices),
    },
  } as const;
}

/** Every profile of a whole run, and the command that finished it. */
function play(from: ProfileState, runId: string, context: RunContext = CONTEXT, choices: Policy = policy()) {
  let profile = send(from, startCommand(from, runId), context).profile;
  const profiles = [profile];
  let last = nextCommand(profile, choices);
  while (runOf(profile).phase.kind !== 'finished') {
    last = nextCommand(profile, choices);
    profile = send(profile, last, context).profile;
    profiles.push(profile);
  }
  return { profile, profiles, last };
}

const EMPTY = deepFreeze(createProfile('profile-1'));
const WON = play(EMPTY, 'run-1');

describe('T07-A rewards and the ledger', () => {
  it('pays the first clear once and ignores 100 repeats of the last command', () => {
    expect(WON.profile.coins).toBe(150);
    expect(WON.profile.ledger).toEqual([
      {
        operationId: 'first_clear:c3',
        kind: 'first_clear',
        delta: 150,
        itemId: 'item.rare_pencil_case',
        sourceId: 'run-1',
        createdAt: WON.last.command.at,
      },
    ]);
    for (let i = 0; i < 100; i += 1) {
      const again = send(WON.profile, WON.last);
      expect(again.profile).toBe(WON.profile);
      expect(again).toMatchObject({ duplicate: true, events: [] });
    }
  });

  it('pays a replay, a defeat, and never the pencil case twice', () => {
    const replayed = play(WON.profile, 'run-2').profile;
    expect(replayed.coins).toBe(150 + 50);
    const lost = play(replayed, 'run-3', LOSING).profile;
    // Defeated on day 5, so four completed days of 3 coins.
    expect(lost.coins).toBe(150 + 50 + 12);
    expect(lost.ledger.map(({ operationId }) => operationId)).toEqual([
      'first_clear:c3',
      'replay_clear:run-2',
      'defeat:run-3',
    ]);
    expect(lost.ledger.filter(({ itemId }) => itemId !== null)).toHaveLength(1);
  });

  it('still owes the first clear after a defeat', () => {
    const lost = play(EMPTY, 'run-1', LOSING).profile;
    expect(play(lost, 'run-2').profile.coins).toBe(12 + 150);
  });

  it('refuses new commands with an old revision, before and after the run ends', () => {
    const [, second] = WON.profiles;
    if (!second) {
      throw new Error('Run too short');
    }
    const stale = { ...nextCommand(second).command, commandId: 'new', expectedRevision: 0 };
    expect(errorOf(second, { type: 'play', command: stale })).toBe('stale_revision');
    expect(errorOf(WON.profile, { type: 'play', command: stale })).toBe('run_finished');
    expect(errorOf(WON.profile, { ...startCommand(WON.profile, 'run-2'), expectedRevision: 0 })).toBe('stale_revision');
  });
});

describe('T07-A starting runs', () => {
  it('starts with the stats of the chapter and recognises a repeated start', () => {
    const command = startCommand(EMPTY, 'run-1');
    const { profile } = send(EMPTY, command);
    expect(runOf(profile)).toMatchObject({ ...CHAPTER.baseStats, firstClear: true, rulesVersion: 1 });
    expect(send(profile, command)).toEqual({ profile, events: [], duplicate: true });
  });

  it('refuses a run that could never be played, because it would block the profile', () => {
    const command = { ...startCommand(EMPTY, 'run-1'), companionId: 'companion.nope' };
    expect(errorOf(EMPTY, command, REAL_CONTEXT)).toBe('broken_content');
    expect(errorOf(EMPTY, { ...command, companionId: 'companion.nam' }, REAL_CONTEXT)).toBe('accepted');
  });

  it('refuses what would lose a run or a reward', () => {
    const { profile } = send(EMPTY, startCommand(EMPTY, 'run-1'));
    expect(errorOf(EMPTY, nextCommand(profile))).toBe('no_run');
    expect(errorOf(profile, startCommand(profile, 'run-2'))).toBe('run_in_progress');
    expect(errorOf(WON.profile, { ...startCommand(WON.profile, 'run-1'), commandId: 'new' })).toBe('invalid_new_run');
    expect(errorOf(EMPTY, { ...startCommand(EMPTY, 'run-1'), chapterId: 'c1' })).toBe('content_mismatch');
    const next = send(WON.profile, startCommand(WON.profile, 'run-2')).profile;
    expect(errorOf(next, { type: 'play', command: { ...WON.last.command, commandId: 'late' } })).toBe('wrong_run');
  });
});

describe('T07-B checks on a loaded profile', () => {
  it('accepts every profile the rules can make', () => {
    for (const choices of [policy(), policy({ english: 'open_then_skip', variant: 1 }), policy({ day8: 'rest' })]) {
      const { profiles } = play(WON.profile, 'run-2', REAL_CONTEXT, choices);
      for (const profile of profiles) {
        expect(findProfileProblem(profile)).toBeNull();
        expect(findRunProblem(REAL_CONTEXT, runOf(profile))).toBeNull();
      }
    }
    expect(findProfileProblem(EMPTY)).toBeNull();
  });

  const run = runOf(WON.profile);
  const [entry] = WON.profile.ledger;
  const active = WON.profiles[5] ?? EMPTY;
  it.each<[string, ProfileState]>([
    ['coins: not the sum', { ...WON.profile, coins: 9999 }],
    ['ledger: repeated', { ...WON.profile, coins: 300, ledger: entry ? [entry, entry] : [] }],
    ['ledger: negative', { ...WON.profile, coins: -150, ledger: entry ? [{ ...entry, delta: -150 }] : [] }],
    ['reward does not match the ledger', { ...WON.profile, coins: 0, ledger: [] }],
    ['reward does not match the ledger', { ...WON.profile, coins: 151, ledger: entry ? [{ ...entry, delta: 151 }] : [] }],
    ['reward does not match the phase', { ...WON.profile, run: { ...run, reward: null } }],
    ['newer than the profile', { ...WON.profile, revision: 3 }],
    ['missing or extra', { ...WON.profile, run: { ...run, journal: run.journal.slice(1) } }],
    ['repeated commandId', { ...active, run: { ...runOf(active), journal: runOf(active).journal.map((item) => ({ ...item, commandId: 'x' })) } }],
    [
      'first clear was already paid',
      { ...active, revision: 999, coins: WON.profile.coins, ledger: WON.profile.ledger, run: { ...runOf(active), runId: 'run-2' } },
    ],
    ['hp above', { ...active, run: { ...runOf(active), hp: 101 } }],
  ])('finds "%s"', (problem, profile) => {
    expect(findProfileProblem(profile)).toContain(problem);
  });

  it('finds runs that this content cannot continue', () => {
    const problem = (state: RunState, context = REAL_CONTEXT) => findRunProblem(context, state)?.code ?? null;
    const profiles = play(EMPTY, 'run-1', REAL_CONTEXT).profiles.map(runOf);
    const inPhase = (kind: string) => {
      const found = profiles.find(({ phase }) => phase.kind === kind);
      if (!found) {
        throw new Error(`No ${kind}`);
      }
      return found;
    };
    const story = inPhase('story');
    const battle = inPhase('battle');
    const card = inPhase('card');
    const asked = profiles.find(({ phase }) => phase.kind === 'english' && phase.question);
    if (battle.phase.kind !== 'battle' || card.phase.kind !== 'card' || !asked) {
      throw new Error('Unexpected phases');
    }
    expect(problem(story, { ...REAL_CONTEXT, contentVersion: '9.9.9' })).toBe('content_mismatch');
    expect(problem({ ...story, day: 99 })).toBe('broken_content');
    expect(problem({ ...story, phase: { kind: 'choice', nodeId: 'nope' } })).toBe('broken_content');
    expect(problem({ ...story, companionId: 'companion.nope' })).toBe('broken_content');
    expect(problem({ ...story, supportSkillIds: ['skill.nope'] })).toBe('broken_content');
    expect(problem({ ...card, phase: { ...card.phase, cardId: 'nope' } })).toBe('broken_content');
    expect(problem({ ...battle, phase: { ...battle.phase, battle: { ...battle.phase.battle, enemyId: 'nope' } } })).toBe(
      'broken_content',
    );
    expect(problem(asked, { ...REAL_CONTEXT, questions: [] })).toBe('broken_content');
  });
});
