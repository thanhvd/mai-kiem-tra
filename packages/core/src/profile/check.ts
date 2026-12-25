import type { DayNode } from '../chapter/definition.ts';
import { battlePlayer, findDay, firstClearId } from '../run/flow.ts';
import type { RunContext, RunError, RunPhase, RunState } from '../run/types.ts';
import { gearLevel, HABIT_ID, isPurchase, upgradeId } from './gear.ts';
import { cleanName } from './student.ts';
import type { ProfileState } from './types.ts';

/*
 * Checks for a profile that comes from outside core, after its shape was validated.
 * A profile made by applyProfileCommand, editStudent or changeGear passes all of them.
 */

/** What contradicts itself in the profile, for logs. Null when it is consistent. */
export function findProfileProblem(profile: ProfileState): string | null {
  const { revision, student, lastEditId, habitId, lastGearId, coins, ledger, attempts, run } = profile;
  if (cleanName(student.name) !== student.name) {
    return 'student: a name that core would not save';
  }
  if (lastEditId !== null && revision === 0) {
    return 'student: edited before the first command';
  }
  if (!areUnique(attempts.map(({ runId, opportunityId }) => JSON.stringify([runId, opportunityId])))) {
    return 'attempts: prompt answered twice in one run';
  }
  if (!areUnique(ledger.map(({ operationId }) => operationId))) {
    return 'ledger: repeated operationId';
  }
  const wrongEntry = findLedgerProblem(ledger);
  if (wrongEntry !== null) {
    return wrongEntry;
  }
  if (coins !== ledger.reduce((sum, { delta }) => sum + delta, 0)) {
    return 'coins: not the sum of the ledger';
  }
  if (lastGearId !== null && revision === 0) {
    return 'gear: changed before the first command';
  }
  if ((habitId !== null) !== ledger.some(({ kind }) => kind === 'habit')) {
    return 'habit: does not match the ledger';
  }
  if (!run) {
    return null;
  }
  const { journal, reward, phase } = run;
  if (run.revision >= revision) {
    return 'run: newer than the profile';
  }
  if (journal.length !== run.revision + 1 || journal.some((entry, index) => entry.revision !== index)) {
    return 'journal: missing or extra entries';
  }
  if (!areUnique(journal.map(({ commandId }) => commandId))) {
    return 'journal: repeated commandId';
  }
  const answers = journal
    .flatMap(({ events }) => events)
    .flatMap((event) => (event.type === 'question_answered' ? [`${event.questionId} ${event.choiceId}`] : []));
  const kept = attempts.filter(({ runId }) => runId === run.runId);
  if (answers.join('\n') !== kept.map(({ questionId, choiceId }) => `${questionId} ${choiceId}`).join('\n')) {
    return 'attempts: not the answers of the run';
  }
  if (run.hp > run.maxHp) {
    return 'run: hp above maxHp';
  }
  const isClearPaid = ledger.some(({ operationId }) => operationId === firstClearId(run.chapterId));
  if (phase.kind !== 'finished' && run.firstClear && isClearPaid) {
    return 'run: first clear was already paid';
  }
  if ((phase.kind === 'finished' && phase.result !== 'abandoned') !== (reward !== null)) {
    return 'run: reward does not match the phase';
  }
  const paid = ledger.find((entry) => entry.sourceId === run.runId && !isPurchase(entry));
  if (paid?.operationId !== reward?.operationId || paid?.delta !== reward?.coins || paid?.itemId !== reward?.itemId) {
    return 'run: reward does not match the ledger';
  }
  return null;
}

/** In the order it was written, because coins are only spent after they were earned. */
function findLedgerProblem(ledger: ProfileState['ledger']): string | null {
  let balance = 0;
  for (const [index, entry] of ledger.entries()) {
    const { kind, delta, itemId, operationId } = entry;
    if (isPurchase(entry) ? delta >= 0 : delta < 0) {
      return isPurchase(entry) ? 'ledger: purchase without a price' : 'ledger: negative delta';
    }
    balance += delta;
    if (balance < 0) {
      return 'ledger: more spent than earned';
    }
    if (kind === 'habit' && (operationId !== HABIT_ID || itemId !== null)) {
      return 'ledger: habit under another operationId';
    }
    if (
      kind === 'upgrade' &&
      (itemId === null || operationId !== upgradeId(itemId, gearLevel(ledger.slice(0, index), itemId) + 1))
    ) {
      return 'ledger: upgrade out of order';
    }
  }
  return null;
}

/** Why this run cannot go on with this content. Null when it can. */
export function findRunProblem(context: RunContext, run: RunState): RunError | null {
  const { chapter, contentVersion, questions, battleRules } = context;
  if (run.chapterId !== chapter.id || run.contentVersion !== contentVersion) {
    return { code: 'content_mismatch', detail: `${run.chapterId}@${run.contentVersion}` };
  }
  const { phase } = run;
  if (phase.kind === 'finished') {
    return null;
  }
  const broken = (detail: string): RunError => ({ code: 'broken_content', detail });
  const day = findDay(context, run.day);
  if (!day) {
    return broken(`${chapter.id} day ${String(run.day)}`);
  }
  const kind = nodeKind(phase);
  if ('nodeId' in phase && !day.nodes.some((node) => node.id === phase.nodeId && node.kind === kind)) {
    return broken(phase.nodeId);
  }
  if (phase.kind === 'card') {
    const pool = chapter.pools.find(({ id }) => id === phase.poolId);
    if (!pool || ![...pool.cards, pool.fallback].some(({ id }) => id === phase.cardId)) {
      return broken(phase.cardId);
    }
  }
  const question = 'question' in phase ? phase.question : null;
  if (question && !questions.some(({ id }) => id === question.questionId)) {
    return broken(question.questionId);
  }
  // Starting a battle is also how the rules tell whether they know every skill and the companion.
  const enemyIds =
    'battle' in phase
      ? [phase.battle.enemyId]
      : chapter.days.flatMap(({ nodes }) => nodes).flatMap((node) => (node.kind === 'battle' ? [node.enemyId] : []));
  const unknown = enemyIds.find((enemyId) => battleRules.start(enemyId, battlePlayer(run)) === null);
  return unknown === undefined ? null : broken(`battle against ${unknown}`);
}

/** The kind of node a phase waits in. Null for the phases before the day's first node. */
function nodeKind({ kind }: RunPhase): DayNode['kind'] | null {
  switch (kind) {
    case 'card':
      return 'draw';
    case 'revive':
      return 'battle';
    case 'support_pick':
    case 'support_swap':
    case 'finished':
      return null;
    default:
      return kind;
  }
}

function areUnique(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}
