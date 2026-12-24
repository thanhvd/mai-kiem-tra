import { err, ok } from '../result.ts';
import type { Result } from '../result.ts';
import { firstClearId } from '../run/flow.ts';
import { applyCommand, createRun } from '../run/run.ts';
import type { RewardGrant, RunContext, RunEvent, RunState } from '../run/types.ts';
import { findRunProblem } from './check.ts';
import type {
  EditStudentCommand,
  LearningAttempt,
  ProfileCommand,
  ProfileError,
  ProfileResult,
  ProfileState,
  StudentProfile,
} from './types.ts';

type StartRun = Extract<ProfileCommand, { type: 'start_run' }>;

export const DEFAULT_STUDENT: StudentProfile = {
  name: 'Minh',
  look: { bodyId: 'body.boy', hairId: 'hair.spiky', shirtId: 'shirt.uniform' },
  level: 'A1',
};

export function createProfile(profileId: string): ProfileState {
  return {
    profileId,
    student: DEFAULT_STUDENT,
    lastEditId: null,
    revision: 0,
    coins: 0,
    ledger: [],
    attempts: [],
    run: null,
  };
}

/**
 * A retry of a command of the current run, or of the last edit of the student. Needs no content,
 * which an update may have removed since.
 */
export function isKnownCommand(
  { run, lastEditId }: ProfileState,
  command: ProfileCommand | EditStudentCommand,
): boolean {
  if (command.type === 'edit_student') {
    return lastEditId === command.commandId;
  }
  const { runId, commandId } = command.type === 'play' ? command.command : command;
  return run?.runId === runId && run.journal.some((entry) => entry.commandId === commandId);
}

/** The only way to change a profile, besides `editStudent`. `context` must belong to the run being started or played. */
export function applyProfileCommand(
  context: RunContext,
  profile: ProfileState,
  command: ProfileCommand,
): Result<ProfileResult, ProfileError> {
  // Before the other checks, as in applyCommand: a retry succeeds even when it is stale by now.
  if (isKnownCommand(profile, command)) {
    return ok({ profile, events: [], duplicate: true });
  }
  if (command.type === 'start_run') {
    return startRun(context, profile, command);
  }
  if (!profile.run) {
    return err({ code: 'no_run', detail: command.command.runId });
  }
  const applied = applyCommand(context, profile.run, command.command);
  if (!applied.ok) {
    return applied;
  }
  const { state: run, events, duplicate } = applied.value;
  const attempt = attemptOf(context, profile.run, events, command.command.at);
  const attempts = attempt ? [...profile.attempts, attempt] : profile.attempts;
  const next = { ...profile, revision: profile.revision + 1, attempts, run };
  return ok({
    profile: run.reward ? addReward(next, run.reward, run.runId, command.command.at) : next,
    events,
    duplicate,
  });
}

/** `before` still has the question open that `events` say was answered. Null when none was. */
function attemptOf(
  { questions }: RunContext,
  { runId, phase }: RunState,
  events: readonly RunEvent[],
  answeredAt: number,
): LearningAttempt | null {
  const answer = events.find((event) => event.type === 'question_answered');
  const question = questions.find(({ id }) => id === answer?.questionId);
  if (!answer || !question || !('question' in phase) || !phase.question || phase.opportunityId === null) {
    return null;
  }
  const { rev: questionRev, objectiveId } = question;
  const { questionId, choiceId, correct } = answer;
  const { level, helps } = phase.question;
  const { opportunityId } = phase;
  return {
    runId,
    opportunityId,
    questionId,
    questionRev,
    objectiveId,
    level,
    choiceId,
    correct,
    helps,
    answeredAt,
  };
}

function startRun(
  context: RunContext,
  profile: ProfileState,
  { commandId, expectedRevision, at, runId, chapterId, seed, companionId }: StartRun,
): Result<ProfileResult, ProfileError> {
  if (profile.revision !== expectedRevision) {
    return err({ code: 'stale_revision', detail: commandId });
  }
  if (profile.run && profile.run.phase.kind !== 'finished') {
    return err({ code: 'run_in_progress', detail: profile.run.runId });
  }
  if (context.chapter.id !== chapterId) {
    return err({ code: 'content_mismatch', detail: chapterId });
  }
  // A used ID would make the ledger take the reward of this run for a repeat.
  if (profile.ledger.some(({ sourceId }) => sourceId === runId)) {
    return err({ code: 'invalid_new_run', detail: 'runId' });
  }
  const created = createRun(context, {
    ...context.chapter.baseStats,
    runId,
    seed,
    commandId,
    at,
    companionId,
    firstClear: !profile.ledger.some(({ operationId }) => operationId === firstClearId(chapterId)),
  });
  if (!created.ok) {
    return created;
  }
  const { state: run, events } = created.value;
  // Once saved, a run that cannot be played would block every other run.
  const problem = findRunProblem(context, run);
  if (problem) {
    return err(problem);
  }
  return ok({ profile: { ...profile, revision: profile.revision + 1, run }, events, duplicate: false });
}

function addReward(profile: ProfileState, grant: RewardGrant, sourceId: string, createdAt: number): ProfileState {
  const { operationId, kind, coins, itemId } = grant;
  if (profile.ledger.some((entry) => entry.operationId === operationId)) {
    return profile;
  }
  return {
    ...profile,
    coins: profile.coins + coins,
    ledger: [...profile.ledger, { operationId, kind, delta: coins, itemId, sourceId, createdAt }],
  };
}
