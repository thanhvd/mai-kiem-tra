import type { DayNode, EnglishOpportunity, EventOption } from '../chapter/definition.ts';
import { availableOptions } from '../chapter/eligibility.ts';
import { ok } from '../result.ts';
import type { Result } from '../result.ts';
import {
  abandonRun,
  advance,
  applyEffects,
  battlePlayer,
  continueMorning,
  enterNode,
  fail,
  findDay,
  finishRun,
  startDay,
} from './flow.ts';
import type { Progress, Step } from './flow.ts';
import { deriveStreams, pickOne, shuffle } from './rng.ts';
import type {
  CommandResult,
  DefeatReason,
  EnglishLevel,
  NewRun,
  OpenQuestion,
  QuestionHelp,
  RunAction,
  RunCommand,
  RunContext,
  RunError,
  RunPhase,
  RunState,
} from './types.ts';

/** Raise it when the same content, seed and commands would give another result. */
export const RULES_VERSION = 1;

type PhaseOf<K extends RunPhase['kind']> = Extract<RunPhase, { kind: K }>;
type QuestionPhase = PhaseOf<'english' | 'battle'>;
type NodeOf<K extends DayNode['kind']> = Extract<DayNode, { kind: K }>;

export function createRun(context: RunContext, newRun: NewRun): Result<CommandResult, RunError> {
  const invalid = invalidField(newRun);
  if (invalid) {
    return fail('invalid_new_run', invalid);
  }
  const { runId, seed, commandId, at, maxHp, attack, critPercent, companionId, firstClear } = newRun;
  const state: RunState = {
    runId,
    chapterId: context.chapter.id,
    contentVersion: context.contentVersion,
    rulesVersion: RULES_VERSION,
    seed,
    firstClear,
    companionId,
    revision: 0,
    rng: deriveStreams(seed),
    day: 1,
    // Placeholder: startDay always replaces it or fails.
    phase: { kind: 'story', nodeId: '', textKey: '' },
    hp: maxHp,
    maxHp,
    attack,
    critPercent,
    revived: false,
    xp: 0,
    flags: [],
    hintIds: [],
    friendship: {},
    recentCardIds: [],
    mainSkillIds: [],
    supportSkillIds: [],
    claimedSupportThresholds: [],
    supportSwapUsed: false,
    reward: null,
    journal: [],
    startedAt: at,
    updatedAt: at,
  };
  const started: Progress = { state, events: [{ type: 'run_started', chapterId: context.chapter.id }] };
  const step = startDay(context, started, 1);
  if (!step.ok) {
    return step;
  }
  const { events } = step.value;
  return ok({
    state: { ...step.value.state, journal: [{ revision: 0, commandId, day: 1, action: null, events }] },
    events,
    duplicate: false,
  });
}

/** Name of the first bad field, if any. */
function invalidField(newRun: NewRun): keyof NewRun | null {
  const { runId, seed, commandId, at, maxHp, attack, critPercent, companionId } = newRun;
  if (runId === '') {
    return 'runId';
  }
  if (commandId === '') {
    return 'commandId';
  }
  if (companionId === '') {
    return 'companionId';
  }
  if (!Object.is(seed >>> 0, seed)) {
    return 'seed';
  }
  if (!Number.isSafeInteger(maxHp) || maxHp <= 0) {
    return 'maxHp';
  }
  if (!Number.isSafeInteger(attack) || attack <= 0) {
    return 'attack';
  }
  if (!Number.isInteger(critPercent) || critPercent < 0 || critPercent > 100) {
    return 'critPercent';
  }
  // NaN and Infinity would turn into null in a save.
  return Number.isFinite(at) ? null : 'at';
}

export function applyCommand(
  context: RunContext,
  state: RunState,
  command: RunCommand,
): Result<CommandResult, RunError> {
  const { runId, commandId, expectedRevision, at, action } = command;
  if (runId !== state.runId) {
    return fail('wrong_run', runId);
  }
  // Before the other checks: a retry must succeed even when it is stale or the run is over.
  if (state.journal.some((entry) => entry.commandId === commandId)) {
    return ok({ state, events: [], duplicate: true });
  }
  if (commandId === '' || !Number.isFinite(at)) {
    return fail('invalid_command', commandId === '' ? 'commandId' : 'at');
  }
  const isAbandoned = action.type === 'abandon_run';
  if (!isAbandoned && (state.chapterId !== context.chapter.id || state.contentVersion !== context.contentVersion)) {
    return fail('content_mismatch', `${state.chapterId}@${state.contentVersion}`);
  }
  if (state.phase.kind === 'finished') {
    return fail('run_finished', state.runId);
  }
  if (state.revision !== expectedRevision) {
    return fail('stale_revision', commandId);
  }
  const progress: Progress = { state, events: [] };
  const step = isAbandoned ? ok(abandonRun(progress)) : runAction(context, progress, action);
  if (!step.ok) {
    return step;
  }
  const { state: next, events } = step.value;
  const revision = state.revision + 1;
  return ok({
    state: {
      ...next,
      revision,
      journal: [...state.journal, { revision, commandId, day: state.day, action: { ...action }, events }],
      updatedAt: at,
    },
    events,
    duplicate: false,
  });
}

function runAction(context: RunContext, progress: Progress, action: RunAction): Step {
  const { state } = progress;
  const { phase } = state;
  switch (phase.kind) {
    case 'support_pick':
      return action.type === 'pick_skill'
        ? pickSupport(context, progress, phase, action.skillId)
        : notAllowed(phase, action);
    case 'support_swap':
      if (action.type === 'keep_support') {
        return continueMorning(context, advance(progress, { supportSwapUsed: true }));
      }
      return action.type === 'swap_support'
        ? swapSupport(context, progress, phase, action.removeSkillId, action.addSkillId)
        : notAllowed(phase, action);
    case 'story': {
      if (action.type !== 'continue') {
        return notAllowed(phase, action);
      }
      const node = findNode(context, state, phase.nodeId, 'story');
      return node
        ? enterNode(context, applyEffects(progress, node.effects), node.next)
        : fail('broken_content', phase.nodeId);
    }
    case 'choice': {
      if (action.type !== 'choose_option') {
        return notAllowed(phase, action);
      }
      const node = findNode(context, state, phase.nodeId, 'choice');
      if (!node) {
        return fail('broken_content', phase.nodeId);
      }
      const option = findOption(state, node.options, action.optionId);
      return option
        ? enterNode(context, chooseOption(progress, option), option.next)
        : fail('unknown_option', action.optionId);
    }
    case 'card':
      return action.type === 'choose_option'
        ? playCard(context, progress, phase, action.optionId)
        : notAllowed(phase, action);
    case 'english':
      return runEnglishAction(context, progress, phase, action);
    case 'battle':
      return runBattleAction(context, progress, phase, action);
    case 'revive':
      return runReviveAction(context, progress, phase, action);
    case 'skill_pick':
      return action.type === 'pick_skill'
        ? pickMainSkill(context, progress, phase, action.skillId)
        : notAllowed(phase, action);
    case 'end_day': {
      if (action.type !== 'continue') {
        return notAllowed(phase, action);
      }
      const { day, xp } = state;
      const xpGained = context.chapter.xpRules.perDay;
      const ended = advance(progress, { xp: xp + xpGained }, { type: 'day_ended', day, xpGained });
      return startDay(context, ended, day + 1);
    }
    case 'end_chapter':
      return action.type === 'continue'
        ? ok(finishRun(context, progress, 'won'))
        : notAllowed(phase, action);
    case 'finished':
      return fail('run_finished', state.runId);
  }
}

function notAllowed(phase: RunPhase, action: RunAction): Step {
  return fail('action_not_allowed', `${action.type} in ${phase.kind}`);
}

function findNode<K extends DayNode['kind']>(
  context: RunContext,
  state: RunState,
  nodeId: string,
  kind: K,
): NodeOf<K> | undefined {
  return findDay(context, state.day)?.nodes.find(
    (node): node is NodeOf<K> => node.id === nodeId && node.kind === kind,
  );
}

/** An option whose condition fails is treated like one that does not exist. */
function findOption<T extends EventOption>(
  state: RunState,
  options: readonly T[],
  optionId: string,
): T | undefined {
  return availableOptions(options, new Set(state.flags)).find(({ id }) => id === optionId);
}

function chooseOption(progress: Progress, { id, resultKey, effects }: EventOption): Progress {
  return applyEffects(advance(progress, {}, { type: 'option_chosen', optionId: id, resultKey }), effects);
}

function playCard(context: RunContext, progress: Progress, phase: PhaseOf<'card'>, optionId: string): Step {
  const node = findNode(context, progress.state, phase.nodeId, 'draw');
  const pool = context.chapter.pools.find(({ id }) => id === phase.poolId);
  const card = pool && [...pool.cards, pool.fallback].find(({ id }) => id === phase.cardId);
  if (!node || !card) {
    return fail('broken_content', phase.cardId);
  }
  const option = findOption(progress.state, card.options, optionId);
  return option
    ? enterNode(context, chooseOption(progress, option), node.next)
    : fail('unknown_option', optionId);
}

function runEnglishAction(
  context: RunContext,
  progress: Progress,
  phase: PhaseOf<'english'>,
  action: RunAction,
): Step {
  const node = findNode(context, progress.state, phase.nodeId, 'english');
  if (!node) {
    return fail('broken_content', phase.nodeId);
  }
  return runQuestionAction(context, progress, phase, node.opportunity, action, (closed, correct) =>
    enterNode(context, correct ? applyEffects(closed, node.onCorrect) : closed, node.next),
  );
}

/** Shared by english nodes and battles. `close` decides what follows once the opportunity is used. */
function runQuestionAction(
  context: RunContext,
  progress: Progress,
  phase: QuestionPhase,
  opportunity: EnglishOpportunity,
  action: RunAction,
  close: (closed: Progress, correct: boolean) => Step,
): Step {
  if (action.type === 'skip_question') {
    return close(advance(progress, {}, { type: 'question_skipped', opportunityId: opportunity.id }), false);
  }
  if (action.type === 'open_question' && !phase.question) {
    return openQuestion(context, progress, phase, opportunity, action.level);
  }
  if (action.type === 'open_help' && phase.question) {
    return openHelp(context, progress, phase, phase.question, action.help);
  }
  if (action.type === 'answer_question' && phase.question) {
    const { questionId, choiceOrder } = phase.question;
    const { choiceId } = action;
    const question = context.questions.find(({ id }) => id === questionId);
    if (!question) {
      return fail('broken_content', questionId);
    }
    if (!choiceOrder.includes(choiceId)) {
      return fail('unknown_option', choiceId);
    }
    const correct = question.correctChoiceIds.includes(choiceId);
    return close(advance(progress, {}, { type: 'question_answered', questionId, choiceId, correct }), correct);
  }
  return notAllowed(phase, action);
}

function openQuestion(
  context: RunContext,
  progress: Progress,
  phase: QuestionPhase,
  opportunity: EnglishOpportunity,
  level: EnglishLevel,
): Step {
  const { rng, journal } = progress.state;
  // The same question never appears twice in one run, even if it was skipped.
  const seen = new Set(
    journal
      .flatMap(({ events }) => events)
      .flatMap((event) => (event.type === 'question_opened' ? [event.questionId] : [])),
  );
  const candidates = context.questions.filter(
    (question) =>
      question.contexts.includes(opportunity.context) &&
      question.objectiveId === opportunity.objectives[level] &&
      !seen.has(question.id),
  );
  const picked = pickOne(rng.question, candidates);
  if (!picked.value) {
    return fail('no_question_available', opportunity.id);
  }
  const { id: questionId, choiceIds } = picked.value;
  const order = shuffle(picked.rng, choiceIds);
  return ok(
    advance(
      progress,
      {
        phase: { ...phase, question: { questionId, level, choiceOrder: order.value, helps: [] } },
        rng: { ...rng, question: order.rng },
      },
      { type: 'question_opened', opportunityId: opportunity.id, questionId },
    ),
  );
}

/** Whether this help can be opened now. The screen offers it by the same rule. */
export function canOpenHelp(context: RunContext, state: RunState, help: QuestionHelp): boolean {
  const question = 'question' in state.phase ? state.phase.question : null;
  if (!question || question.helps.includes(help)) {
    return false;
  }
  return help === 'hint'
    ? state.supportSkillIds.some((skillId) => context.hintSkillIds?.includes(skillId))
    : context.questions.find(({ id }) => id === question.questionId)?.isListening === true;
}

function openHelp(
  context: RunContext,
  progress: Progress,
  phase: QuestionPhase,
  question: OpenQuestion,
  help: QuestionHelp,
): Step {
  if (!canOpenHelp(context, progress.state, help)) {
    return fail('action_not_allowed', `${help} of ${question.questionId}`);
  }
  return ok(
    advance(
      progress,
      { phase: { ...phase, question: { ...question, helps: [...question.helps, help] } } },
      { type: 'question_help_opened', questionId: question.questionId, help },
    ),
  );
}

function runBattleAction(
  context: RunContext,
  progress: Progress,
  phase: PhaseOf<'battle'>,
  action: RunAction,
): Step {
  const node = findNode(context, progress.state, phase.nodeId, 'battle');
  if (!node) {
    return fail('broken_content', phase.nodeId);
  }
  if (action.type === 'play_battle_turn' && !phase.question) {
    return playBattleTurn(context, progress, phase, node);
  }
  if (phase.opportunityId === null) {
    return notAllowed(phase, action);
  }
  if (!node.opportunity) {
    return fail('broken_content', phase.opportunityId);
  }
  return runQuestionAction(context, progress, phase, node.opportunity, action, (closed, correct) => {
    const used = { ...phase, opportunityId: null, question: null };
    if (!correct) {
      return ok(advance(closed, { phase: used }));
    }
    const battle = context.battleRules.breakArmor(phase.battle);
    return ok(
      advance(closed, { phase: { ...used, battle } }, { type: 'armor_break_gained', hits: battle.armorBreakHits }),
    );
  });
}

function playBattleTurn(
  context: RunContext,
  progress: Progress,
  phase: PhaseOf<'battle'>,
  node: NodeOf<'battle'>,
): Step {
  const { state } = progress;
  const { battle, hp, rng, events, outcome } = context.battleRules.playTurn(
    phase.battle,
    battlePlayer(state),
    state.rng.battle,
  );
  const played = advance(
    progress,
    { phase: { ...phase, battle }, hp, rng: { ...state.rng, battle: rng } },
    ...events,
    { type: 'battle_turn_played', turn: battle.turn, enemyHp: battle.enemyHp, hp },
  );
  const { turn, turnLimit } = battle;
  switch (outcome) {
    case 'ongoing':
      return ok(played);
    case 'won': {
      const won = advance(played, {}, { type: 'battle_ended', enemyId: node.enemyId, outcome });
      return enterNode(context, won, node.next);
    }
    case 'exhausted':
      if (!state.revived && (turnLimit === null || turn < turnLimit)) {
        const { nodeId, opportunityId } = phase;
        return ok(
          advance(played, { phase: { kind: 'revive', nodeId, battle, opportunityId } }, { type: 'revive_offered' }),
        );
      }
      return loseBattle(context, played, node.enemyId, outcome);
    case 'out_of_turns':
      return loseBattle(context, played, node.enemyId, outcome);
  }
}

function loseBattle(context: RunContext, progress: Progress, enemyId: string, outcome: DefeatReason): Step {
  return ok(finishRun(context, advance(progress, {}, { type: 'battle_ended', enemyId, outcome }), 'lost'));
}

function runReviveAction(
  context: RunContext,
  progress: Progress,
  phase: PhaseOf<'revive'>,
  action: RunAction,
): Step {
  if (action.type === 'accept_defeat') {
    return loseBattle(context, progress, phase.battle.enemyId, 'exhausted');
  }
  if (action.type !== 'revive') {
    return notAllowed(phase, action);
  }
  const { nodeId, battle, opportunityId } = phase;
  const hp = Math.ceil(progress.state.maxHp / 2);
  return ok(
    advance(
      progress,
      { phase: { kind: 'battle', nodeId, battle, opportunityId, question: null }, hp, revived: true },
      { type: 'student_revived', hp },
    ),
  );
}

function pickMainSkill(
  context: RunContext,
  progress: Progress,
  phase: PhaseOf<'skill_pick'>,
  skillId: string,
): Step {
  const node = findNode(context, progress.state, phase.nodeId, 'skill_pick');
  if (!node) {
    return fail('broken_content', phase.nodeId);
  }
  if (!phase.offeredSkillIds.includes(skillId)) {
    return fail('unknown_option', skillId);
  }
  const mainSkillIds = [...new Set([...progress.state.mainSkillIds, skillId])];
  return enterNode(context, advance(progress, { mainSkillIds }, { type: 'skill_gained', skillId }), node.next);
}

function pickSupport(
  context: RunContext,
  progress: Progress,
  { threshold, offeredSkillIds }: PhaseOf<'support_pick'>,
  skillId: string,
): Step {
  if (!offeredSkillIds.includes(skillId)) {
    return fail('unknown_option', skillId);
  }
  const { supportSkillIds, claimedSupportThresholds } = progress.state;
  return continueMorning(
    context,
    advance(
      progress,
      {
        supportSkillIds: [...supportSkillIds, skillId],
        claimedSupportThresholds: [...claimedSupportThresholds, threshold],
      },
      { type: 'skill_gained', skillId },
    ),
  );
}

function swapSupport(
  context: RunContext,
  progress: Progress,
  { offeredSkillIds }: PhaseOf<'support_swap'>,
  removeSkillId: string,
  addSkillId: string,
): Step {
  const { supportSkillIds } = progress.state;
  const index = supportSkillIds.indexOf(removeSkillId);
  if (index === -1) {
    return fail('unknown_option', removeSkillId);
  }
  // Swapping a card for itself would waste the only swap. That is what keep_support is for.
  if (addSkillId === removeSkillId || !offeredSkillIds.includes(addSkillId)) {
    return fail('unknown_option', addSkillId);
  }
  const kept = supportSkillIds.filter((_, position) => position !== index);
  return continueMorning(
    context,
    advance(
      progress,
      { supportSkillIds: [...kept, addSkillId], supportSwapUsed: true },
      { type: 'skill_removed', skillId: removeSkillId },
      { type: 'skill_gained', skillId: addSkillId },
    ),
  );
}
