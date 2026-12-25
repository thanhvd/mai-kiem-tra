import type { EnglishLevel, QuestionHelp, RunResult, RunState } from '@mkt/core';
import type { JourneyState } from '../journey/journey-session.ts';

/*
 * What a play trial records (section 11 of the plan). Only IDs of the content, results and time:
 * no name, no typed text, no profile or device ID, no clock time. It stays in the browser until
 * the participant agrees to hand the file over. Only `vite build --mode trial` contains this.
 */

export const TRIAL_LOG_VERSION = 1;

type TrialFact =
  | { readonly type: 'run_start'; readonly chapterId: string; readonly companionId: string | null }
  | { readonly type: 'day_start' }
  | { readonly type: 'day_choice'; readonly optionId: string }
  | { readonly type: 'skill_pick'; readonly skillId: string }
  | {
      readonly type: 'battle_end';
      readonly enemyId: string;
      readonly outcome: 'won' | 'exhausted' | 'out_of_turns';
      readonly turns: number;
    }
  | { readonly type: 'prompt_shown'; readonly opportunityId: string }
  | {
      readonly type: 'prompt_open';
      readonly opportunityId: string;
      readonly questionId: string;
      readonly level: EnglishLevel;
    }
  | {
      readonly type: 'answer_submit';
      readonly questionId: string;
      readonly level: EnglishLevel;
      readonly correct: boolean;
      readonly helps: readonly QuestionHelp[];
    }
  /** `auto`: the game was walking by itself, so this may not have been a decision. */
  | {
      readonly type: 'prompt_skip';
      readonly opportunityId: string;
      readonly opened: boolean;
      readonly auto: boolean;
    }
  | { readonly type: 'revive' }
  | {
      readonly type: 'run_end';
      readonly result: RunResult;
      readonly reason: 'exhausted' | 'out_of_turns' | null;
    };

/** `run` counts from 1. `at` is the time played so far in milliseconds, without pauses. */
export type TrialEvent =
  | (TrialFact & { readonly run: number; readonly day: number; readonly at: number })
  | { readonly type: 'resume_error'; readonly code: string; readonly at: number };

export interface TrialLog {
  readonly version: typeof TRIAL_LOG_VERSION;
  /** Commit the trial was built from. Several, joined by "+", when the build changed on the way. */
  readonly build: string;
  /** A part was lost, or the saved game went back behind it, so counts may be wrong. */
  readonly incomplete: boolean;
  readonly events: readonly TrialEvent[];
}

interface Cursor {
  /** Never exported. */
  readonly runId: string;
  readonly revision: number;
  /** Opportunities of this run that were already recorded as shown. */
  readonly shown: readonly string[];
}

interface Stored {
  readonly log: TrialLog;
  readonly playedMs: number;
  readonly runCount: number;
  /** Runs before the one of the cursor. Never exported either. */
  readonly pastRunIds: readonly string[];
  readonly cursor: Cursor | null;
}

export interface TrialStorage {
  read(): string | null;
  /** May throw. The game must go on without the record. */
  write(value: string): void;
}

export interface PlayState {
  /** False while paused, in the background or without focus. */
  readonly active: boolean;
  readonly auto: boolean;
}

export interface TrialRecorder {
  record(state: JourneyState): void;
  setPlayState(next: PlayState): void;
}

/** Null when there is nothing, or nothing this build can read. */
export function readTrialLog(storage: TrialStorage): TrialLog | null {
  return parse(readText(storage))?.log ?? null;
}

function readText(storage: TrialStorage): string | null {
  try {
    return storage.read();
  } catch {
    return null;
  }
}

/** Only this module writes the value. The summary tool checks every field of an exported file. */
function parse(text: string | null): Stored | null {
  try {
    const value: unknown = JSON.parse(text ?? 'null');
    return isStored(value) ? value : null;
  } catch {
    return null;
  }
}

function isStored(value: unknown): value is Stored {
  if (typeof value !== 'object' || value === null || !('log' in value) || !('cursor' in value)) {
    return false;
  }
  const { log } = value;
  return (
    'playedMs' in value &&
    Number.isFinite(value.playedMs) &&
    'runCount' in value &&
    Number.isSafeInteger(value.runCount) &&
    'pastRunIds' in value &&
    Array.isArray(value.pastRunIds) &&
    typeof log === 'object' &&
    log !== null &&
    'version' in log &&
    log.version === TRIAL_LOG_VERSION &&
    'events' in log &&
    Array.isArray(log.events)
  );
}

export function createTrialRecorder(options: {
  readonly storage: TrialStorage;
  readonly build: string;
  /** Milliseconds that only grow. */
  now(): number;
}): TrialRecorder {
  const { storage, build, now } = options;
  const text = readText(storage);
  const found = parse(text);
  let stored: Stored = found ?? {
    log: { version: TRIAL_LOG_VERSION, build, incomplete: text !== null, events: [] },
    playedMs: 0,
    runCount: 0,
    pastRunIds: [],
    cursor: null,
  };
  if (stored.log.build.split('+').at(-1) !== build) {
    // Both names stay, so that the record never passes for one of a single build.
    stored = { ...stored, log: { ...stored.log, build: `${stored.log.build}+${build}` } };
  }
  let play: PlayState = { active: true, auto: false };
  let countedUntil = now();
  let lastResumeProblem: JourneyState['problem'] = null;

  const countTime = () => {
    const time = now();
    if (play.active) {
      stored = { ...stored, playedMs: stored.playedMs + Math.max(0, time - countedUntil) };
    }
    countedUntil = time;
    return Math.round(stored.playedMs);
  };

  const add = (events: readonly TrialEvent[]) => {
    stored = { ...stored, log: { ...stored.log, events: [...stored.log.events, ...events] } };
  };

  const markIncomplete = () => {
    stored = { ...stored, log: { ...stored.log, incomplete: true } };
  };

  const save = () => {
    try {
      storage.write(JSON.stringify(stored));
    } catch {
      // Everything is written again with the next event. If that one fits, nothing was lost.
    }
  };

  return {
    record({ profile, problem }) {
      const at = countTime();
      if (problem?.kind === 'open' || problem?.kind === 'recovered' || problem?.kind === 'run_blocked') {
        // A blocked run is shown again after other problems, and is still the same one.
        if (problem !== lastResumeProblem) {
          lastResumeProblem = problem;
          add([{ type: 'resume_error', code: problem.kind === 'open' ? problem.code : problem.kind, at }]);
          save();
        }
      }
      const run = profile?.run;
      const { cursor } = stored;
      if (!run || (cursor?.runId === run.runId && cursor.revision === run.revision)) {
        return;
      }
      const isNewRun = cursor?.runId !== run.runId;
      if (isNewRun ? stored.pastRunIds.includes(run.runId) : run.revision < cursor.revision) {
        // A damaged save sent the game back. The steps done again must not be counted again.
        markIncomplete();
        save();
        return;
      }
      if (isNewRun && cursor) {
        if (!stored.log.events.some((event) => event.type === 'run_end' && event.run === stored.runCount)) {
          // A run is only replaced once it is over, so its end was never written.
          markIncomplete();
        }
        stored = { ...stored, pastRunIds: [...stored.pastRunIds, cursor.runId] };
      }
      const runCount = stored.runCount + (isNewRun ? 1 : 0);
      const { facts, shown } = newFacts(run, isNewRun ? null : cursor, play.auto);
      stored = { ...stored, runCount, cursor: { runId: run.runId, revision: run.revision, shown } };
      add(facts.map(({ day, fact }) => ({ ...fact, run: runCount, day, at })));
      save();
    },
    setPlayState(next) {
      countTime();
      play = next;
      save();
    },
  };
}

interface DatedFact {
  readonly day: number;
  readonly fact: TrialFact;
}

/** Reads the journal after the cursor, so steps saved just before a crash are not missed. */
function newFacts(
  run: RunState,
  cursor: Cursor | null,
  auto: boolean,
): { readonly facts: readonly DatedFact[]; readonly shown: readonly string[] } {
  const facts: DatedFact[] = [];
  const shown = new Set(cursor?.shown);
  let day = 1;
  let turns = 0;
  let defeat: 'exhausted' | 'out_of_turns' | null = null;
  let level: EnglishLevel = 'A1';
  let isOpen = false;
  let helps: QuestionHelp[] = [];

  for (const { revision, action, events, ...entry } of run.journal) {
    day = entry.day;
    const add = (fact: TrialFact) => {
      if (revision > (cursor?.revision ?? -1)) {
        facts.push({ day, fact });
      }
    };
    const show = (opportunityId: string) => {
      if (!shown.has(opportunityId)) {
        shown.add(opportunityId);
        add({ type: 'prompt_shown', opportunityId });
      }
    };
    if (action?.type === 'open_question') {
      ({ level } = action);
    }
    for (const event of events) {
      switch (event.type) {
        case 'run_started':
          add({ type: 'run_start', chapterId: event.chapterId, companionId: run.companionId });
          break;
        case 'day_started':
          ({ day } = event);
          add({ type: 'day_start' });
          break;
        case 'option_chosen':
          add({ type: 'day_choice', optionId: event.optionId });
          break;
        case 'skill_gained':
          add({ type: 'skill_pick', skillId: event.skillId });
          break;
        case 'battle_started':
          turns = 0;
          break;
        case 'battle_turn_played':
          turns += 1;
          break;
        case 'battle_ended':
          defeat = event.outcome === 'won' ? null : event.outcome;
          add({ type: 'battle_end', enemyId: event.enemyId, outcome: event.outcome, turns });
          break;
        case 'question_opened':
          show(event.opportunityId);
          isOpen = true;
          helps = [];
          add({ type: 'prompt_open', opportunityId: event.opportunityId, questionId: event.questionId, level });
          break;
        case 'question_help_opened':
          helps = [...helps, event.help];
          break;
        case 'question_answered':
          isOpen = false;
          add({ type: 'answer_submit', questionId: event.questionId, level, correct: event.correct, helps });
          break;
        case 'question_skipped':
          show(event.opportunityId);
          add({ type: 'prompt_skip', opportunityId: event.opportunityId, opened: isOpen, auto });
          isOpen = false;
          break;
        case 'student_revived':
          add({ type: 'revive' });
          break;
        case 'run_finished':
          add({ type: 'run_end', result: event.result, reason: event.result === 'lost' ? defeat : null });
          break;
        default:
          break;
      }
    }
  }

  const { phase } = run;
  const offered = phase.kind === 'english' || phase.kind === 'battle' ? phase.opportunityId : null;
  if (offered !== null && !shown.has(offered)) {
    shown.add(offered);
    facts.push({ day: run.day, fact: { type: 'prompt_shown', opportunityId: offered } });
  }
  return { facts, shown: [...shown] };
}
