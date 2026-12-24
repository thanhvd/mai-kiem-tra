/*
 * Shared helpers for the T05 checks. The chapter is the real C3 content.
 * Everything named fixture* is made up for testing: it is not a combat rule (T06), not a question
 * bank (T10) and not balance data.
 */
import { loadBundledContent } from '@mkt/content';
import type { ChapterFile } from '@mkt/content';
import { applyCommand, createRun, nextRandom } from '@mkt/core';
import type {
  BattleRules,
  CommandResult,
  EnglishLevel,
  NewRun,
  Question,
  Result,
  RunAction,
  RunCommand,
  RunContext,
  RunError,
  RunEvent,
  RunPhase,
  RunState,
} from '@mkt/core';

export const CHAPTER = loadC3();

function loadC3(): ChapterFile {
  const content = loadBundledContent();
  const chapter = content.ok ? content.value.chapters.find(({ id }) => id === 'c3') : undefined;
  if (!chapter) {
    throw new Error('Bundled content has no valid c3');
  }
  return chapter;
}

/** FIXTURE. "HP" is a countdown from 3, one or two steps per turn. `deadlyEnemyId` wins at once. */
export function fixtureBattleRules(deadlyEnemyId?: string): BattleRules {
  return {
    start: (enemyId) => ({ enemyId, turn: 0, enemyHp: 3 }),
    playTurn: (battle, player, rng) => {
      const turn = battle.turn + 1;
      if (battle.enemyId === deadlyEnemyId) {
        return { battle: { ...battle, turn }, hp: 0, rng, outcome: 'lost' };
      }
      const steps = nextRandom(rng);
      const scratch = nextRandom(steps.rng);
      const enemyHp = Math.max(0, battle.enemyHp - 1 - Math.floor(steps.value * 2));
      return {
        battle: { ...battle, turn, enemyHp },
        hp: player.hp - 1 - Math.floor(scratch.value * 3),
        rng: scratch.rng,
        outcome: enemyHp === 0 ? 'won' : 'ongoing',
      };
    },
  };
}

/** FIXTURE. Two questions per opportunity and level. The choice ending in `.right` is correct. */
const fixtureQuestions: readonly Question[] = CHAPTER.days
  .flatMap(({ nodes }) => nodes)
  .flatMap((node) => (node.kind === 'english' ? [node.opportunity] : []))
  .flatMap(({ context, objectives }) =>
    [objectives.A1, objectives.A2].flatMap((objectiveId) =>
      [1, 2].map((index) => {
        const id = `fixture.${objectiveId}.${String(index)}`;
        return {
          id,
          contexts: [context],
          objectiveId,
          choiceIds: ['right', 'wrong_1', 'wrong_2'].map((choice) => `${id}.${choice}`),
          correctChoiceIds: [`${id}.right`],
        };
      }),
    ),
  );

export function contextWith(battleRules: BattleRules = fixtureBattleRules()): RunContext {
  return { contentVersion: CHAPTER.contentVersion, chapter: CHAPTER, questions: fixtureQuestions, battleRules };
}

/** Real content is frozen, so any write by the engine throws. */
export const CONTEXT: RunContext = deepFreeze(contextWith());

export const DAY8 = {
  study: 'c3.d08.activity.study_lan',
  rest: 'c3.d08.activity.shuttlecock',
  search: 'c3.d08.activity.search_case',
} as const;

export interface Policy {
  readonly day8: keyof typeof DAY8;
  readonly english: 'skip' | 'open_then_skip' | 'right' | 'wrong';
  readonly level: EnglishLevel;
  /** Which entry to take wherever the plan does not care. */
  readonly variant: number;
}

export const DAY8_BRANCHES = ['study', 'rest', 'search'] as const;

export function policy(overrides: Partial<Policy> = {}): Policy {
  return { day8: 'study', english: 'right', level: 'A1', variant: 0, ...overrides };
}

export function newRunOf(seed: number, overrides: Partial<NewRun> = {}): NewRun {
  return {
    runId: `run-${String(seed)}`,
    seed,
    commandId: 'cmd-0',
    at: 1000,
    maxHp: 100,
    companionId: 'companion.lan',
    firstClear: true,
    ...overrides,
  };
}

/** The simulated student. Looks only at the state, never at a clock or at an animation. */
export function decide(state: RunState, { day8, english, level, variant }: Policy): RunAction {
  const { phase } = state;
  const pick = (ids: readonly string[], index = variant): string => {
    const id = ids[index % ids.length];
    if (id === undefined) {
      throw new Error(`Nothing to pick in ${phase.kind}`);
    }
    return id;
  };
  switch (phase.kind) {
    case 'support_pick':
    case 'skill_pick':
      return { type: 'pick_skill', skillId: pick(phase.offeredSkillIds) };
    case 'support_swap': {
      const removeSkillId = pick(state.supportSkillIds);
      const others = phase.offeredSkillIds.filter((id) => id !== removeSkillId);
      return variant % 2 === 0
        ? { type: 'swap_support', removeSkillId, addSkillId: pick(others) }
        : { type: 'keep_support' };
    }
    case 'choice': {
      const node = CHAPTER.days.flatMap(({ nodes }) => nodes).find(({ id }) => id === phase.nodeId);
      const optionIds = node?.kind === 'choice' ? node.options.map(({ id }) => id) : [];
      return { type: 'choose_option', optionId: optionIds.includes(DAY8[day8]) ? DAY8[day8] : pick(optionIds) };
    }
    case 'card': {
      const card = CHAPTER.pools
        .flatMap(({ cards, fallback }) => [...cards, fallback])
        .find(({ id }) => id === phase.cardId);
      // The second card uses another bit of the variant, so all pairs of card choices occur.
      const index = state.day <= 4 ? variant : Math.floor(variant / 2);
      return { type: 'choose_option', optionId: pick(card?.options.map(({ id }) => id) ?? [], index) };
    }
    case 'english': {
      if (english === 'skip' || (english === 'open_then_skip' && phase.question)) {
        return { type: 'skip_question' };
      }
      if (!phase.question) {
        return { type: 'open_question', level };
      }
      const right = `${phase.question.questionId}.right`;
      const wrong = phase.question.choiceOrder.filter((id) => id !== right);
      return { type: 'answer_question', choiceId: english === 'right' ? right : pick(wrong) };
    }
    case 'battle':
      return { type: 'play_battle_turn' };
    case 'story':
    case 'end_day':
    case 'end_chapter':
    case 'finished':
      return { type: 'continue' };
  }
}

export function unwrap(result: Result<CommandResult, RunError>): CommandResult {
  if (!result.ok) {
    throw new Error(`${result.error.code}: ${result.error.detail}`);
  }
  return result.value;
}

export interface Recording {
  readonly newRun: NewRun;
  readonly commands: readonly RunCommand[];
  /** states[i] is the state at revision i. */
  readonly states: readonly RunState[];
  readonly final: RunState;
}

/** Plays to the end with every input and every returned state frozen. */
export function record(newRun: NewRun, choices: Policy, context: RunContext = CONTEXT): Recording {
  deepFreeze(newRun);
  let state = deepFreeze(unwrap(createRun(context, newRun))).state;
  const states = [state];
  const commands: RunCommand[] = [];
  while (state.phase.kind !== 'finished') {
    if (commands.length > 200) {
      throw new Error('The run does not end');
    }
    const command = deepFreeze({
      runId: state.runId,
      commandId: `cmd-${String(state.revision + 1)}`,
      expectedRevision: state.revision,
      at: 1000 + state.revision,
      action: decide(state, choices),
    });
    state = deepFreeze(unwrap(applyCommand(context, state, command))).state;
    commands.push(command);
    states.push(state);
  }
  return { newRun, commands, states, final: state };
}

/** Sends a recorded list of commands. `between` can swap the state, for example for a restored one. */
export function replay(
  { newRun, commands }: Pick<Recording, 'newRun' | 'commands'>,
  { context = CONTEXT, between = (state: RunState) => state } = {},
): RunState {
  return commands.reduce(
    (state, command) => unwrap(applyCommand(context, between(state), command)).state,
    unwrap(createRun(context, newRun)).state,
  );
}

export function throughJson(state: RunState): RunState {
  return JSON.parse(JSON.stringify(state)) as RunState;
}

export function eventsOf({ journal }: RunState): readonly RunEvent[] {
  return journal.flatMap(({ events }) => events);
}

export function eventsOfType<T extends RunEvent['type']>(state: RunState, type: T): Extract<RunEvent, { type: T }>[] {
  return eventsOf(state).filter((event): event is Extract<RunEvent, { type: T }> => event.type === type);
}

export function phasesOf<K extends RunPhase['kind']>(
  { states }: Recording,
  kind: K,
): { state: RunState; phase: Extract<RunPhase, { kind: K }> }[] {
  const hasKind = (phase: RunPhase): phase is Extract<RunPhase, { kind: K }> => phase.kind === kind;
  return states.flatMap((state) => (hasKind(state.phase) ? [{ state, phase: state.phase }] : []));
}

export function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}
