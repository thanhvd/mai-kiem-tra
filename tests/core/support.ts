/*
 * Shared helpers for the T05 checks. The chapter is the real C3 content, played with the real combat
 * rules (REAL_CONTEXT) and with fixture rules that always win (CONTEXT).
 * Everything named fixture* is made up for testing: it is not a combat rule, not a question
 * bank (T10) and not balance data.
 */
import { loadBundledContent } from '@mkt/content';
import type { ContentBundle } from '@mkt/content';
import { applyCommand, createBattleRules, createRun, nextRandom } from '@mkt/core';
import type {
  BattleRules,
  CommandResult,
  EnglishLevel,
  GearData,
  NewRun,
  Question,
  Result,
  RewardGrant,
  RunAction,
  RunCommand,
  RunContext,
  RunError,
  RunEvent,
  RunPhase,
  RunResult,
  RunState,
} from '@mkt/core';

const CONTENT = loadContent();
export const CHAPTER = loadC3();
/** Items, habits and prices of the game. */
export const GEAR: GearData = CONTENT.catalog;

function loadContent(): ContentBundle {
  const content = loadBundledContent();
  if (!content.ok) {
    throw new Error('Bundled content is not valid');
  }
  return content.value;
}

function loadC3() {
  const chapter = CONTENT.chapters.find(({ id }) => id === 'c3');
  if (!chapter) {
    throw new Error('Bundled content has no c3');
  }
  return chapter;
}

/**
 * FIXTURE. "HP" is a countdown from 3, one or two steps per turn. `deadlyEnemyId` wins on its first
 * and only turn, so no milk is offered. Armor breaks are counted but change nothing.
 */
export function fixtureBattleRules(deadlyEnemyId?: string): BattleRules {
  return {
    start: (enemyId, { hp }) => ({
      battle: {
        enemyId,
        turn: 0,
        turnLimit: enemyId === deadlyEnemyId ? 1 : null,
        enemyHp: 3,
        enemyPhase: 1,
        shield: 0,
        armorBreakHits: 0,
      },
      hp,
      events: [],
    }),
    breakArmor: (battle) => ({ ...battle, armorBreakHits: 2 }),
    playTurn: (battle, player, rng) => {
      const turn = battle.turn + 1;
      if (battle.enemyId === deadlyEnemyId) {
        return { battle: { ...battle, turn }, hp: 0, rng, events: [], outcome: 'exhausted' };
      }
      const steps = nextRandom(rng);
      const scratch = nextRandom(steps.rng);
      const enemyHp = Math.max(0, battle.enemyHp - 1 - Math.floor(steps.value * 2));
      return {
        battle: { ...battle, turn, enemyHp },
        hp: player.hp - 1 - Math.floor(scratch.value * 3),
        rng: scratch.rng,
        events: [],
        outcome: enemyHp === 0 ? 'won' : 'ongoing',
      };
    },
  };
}

/** FIXTURE. Two questions per opportunity and level. The choice ending in `.right` is correct. */
const fixtureQuestions: readonly Question[] = CHAPTER.days
  .flatMap(({ nodes }) => nodes)
  .flatMap((node) =>
    (node.kind === 'english' || node.kind === 'battle') && node.opportunity ? [node.opportunity] : [],
  )
  .flatMap(({ context, objectives }) =>
    [objectives.A1, objectives.A2].flatMap((objectiveId) =>
      [1, 2].map((index) => {
        const id = `fixture.${objectiveId}.${String(index)}`;
        return {
          id,
          rev: 1,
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

/** The combat rules and numbers of the game. The student can lose, almost always to the boss. */
export const REAL_CONTEXT: RunContext = deepFreeze(contextWith(createBattleRules(CONTENT.catalog)));

export const CONTEXTS = [
  { rules: 'fixture', context: CONTEXT },
  { rules: 'real', context: REAL_CONTEXT },
] as const;

/** The reward of a first run that ends on day 10, typed in from plan section 07. */
export function dayTenReward(final: RunState): RewardGrant {
  return resultOf(final) === 'won'
    ? { operationId: 'first_clear:c3', kind: 'first_clear', coins: 150, itemId: 'item.rare_pencil_case' }
    : { operationId: `defeat:${final.runId}`, kind: 'defeat', coins: 24, itemId: null };
}

export function resultOf({ phase }: RunState): RunResult {
  if (phase.kind !== 'finished') {
    throw new Error(`The run is still in ${phase.kind}`);
  }
  return phase.result;
}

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
    ...CHAPTER.baseStats,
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
    case 'battle':
    case 'english': {
      if (phase.opportunityId === null) {
        return { type: 'play_battle_turn' };
      }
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
    case 'revive':
      return { type: 'revive' };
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
