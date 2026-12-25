import type { TrialEvent, TrialLog } from '../../apps/game/src/trial/trial-log.ts';
import type { Observations, Participant } from './schema.ts';

/** Section 11 of the plan: the first five players decide, and the others are reported next to them. */
const JUDGED = 5;

type CriterionId = 'start' | 'understand' | 'replay';

export interface Criterion {
  readonly id: CriterionId;
  readonly needed: number;
  /** Among the first five. */
  readonly met: number;
  readonly judged: number;
  /** Among everybody who counts. */
  readonly metByAll: number;
}

export type Hold =
  | { readonly code: 'fixture_data' }
  | { readonly code: 'too_few'; readonly count: number }
  | { readonly code: 'below_target'; readonly criterion: CriterionId }
  /** One is enough: T12-B asks to stop when somebody thinks the exercises are compulsory. */
  | { readonly code: 'thought_mandatory'; readonly codes: readonly string[] }
  | { readonly code: 'not_observed'; readonly participant: string; readonly fields: readonly string[] }
  | { readonly code: 'log_conflict'; readonly participant: string; readonly field: string }
  | { readonly code: 'incomplete_log'; readonly participant: string }
  | { readonly code: 'same_log'; readonly participant: string; readonly other: string }
  | { readonly code: 'other_build'; readonly participant: string }
  /** Not a clean commit, so two versions could hide behind one name. */
  | { readonly code: 'unknown_build' };

/** From the logs, for reading only. Nothing here decides about the gate. */
export interface PlayFigures {
  readonly logs: number;
  readonly promptsShown: number;
  readonly promptsOpened: number;
  /** Passed by while the game walked by itself. */
  readonly promptsSkippedByAuto: number;
  /** Won or lost runs in which no question was opened. */
  readonly runsWithoutEnglish: number;
  readonly winsWithoutEnglish: number;
  readonly resumeErrors: number;
  /** Minutes of each finished first run, shortest first. */
  readonly firstRunMinutes: readonly number[];
}

export interface Evaluation {
  readonly counted: number;
  readonly notFirstTime: readonly string[];
  readonly withoutLog: readonly string[];
  /** How many people gave each answer, to see whether the group is mixed. */
  readonly englishLevels: Readonly<Record<string, number>>;
  readonly backgrounds: Readonly<Record<string, number>>;
  readonly criteria: readonly Criterion[];
  /** Empty means that the numbers are there. The owner still decides. */
  readonly holds: readonly Hold[];
  readonly figures: PlayFigures;
}

const CRITERIA: readonly {
  readonly id: CriterionId;
  readonly needed: number;
  readonly isMet: (participant: Participant) => boolean;
}[] = [
  { id: 'start', needed: 4, isMet: (p) => p.reachedNextDay === true && p.gotDirectHelp === false },
  {
    id: 'understand',
    needed: 4,
    isMet: (p) => p.englishBelief === 'optional' && p.namedCause === true && p.heardRules === false,
  },
  { id: 'replay', needed: 3, isMet: (p) => p.choseReplay === true },
];

/** As written by vite.config.ts for a build without uncommitted changes. */
const CLEAN_BUILD = /^[0-9a-f]{12,40}$/;

function openFields(participant: Participant): readonly string[] {
  return Object.entries(participant).flatMap(([field, value]) =>
    value === null || (typeof value === 'string' && value.trim() === '') ? [field] : [],
  );
}

function tally(values: readonly (string | null)[]): Readonly<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const value of values) {
    if (value !== null) {
      counts[value] = (counts[value] ?? 0) + 1;
    }
  }
  return counts;
}

export function evaluate(observations: Observations, logs: ReadonlyMap<string, TrialLog>): Evaluation {
  const counted = observations.participants.filter(({ isFirstTime }) => isFirstTime);
  const judged = counted.slice(0, JUDGED);
  const criteria = CRITERIA.map(({ id, needed, isMet }) => ({
    id,
    needed,
    met: judged.filter(isMet).length,
    judged: judged.length,
    metByAll: counted.filter(isMet).length,
  }));

  const holds: Hold[] = [];
  if (observations.dataKind === 'fixture') {
    holds.push({ code: 'fixture_data' });
  }
  if (counted.length < JUDGED) {
    holds.push({ code: 'too_few', count: counted.length });
  }
  // Out of reach, whoever plays next. Missing people and open fields hold the gate on their own.
  const complete = judged.filter((participant) => openFields(participant).length === 0);
  for (const { id, needed, isMet } of CRITERIA) {
    if (complete.filter((participant) => !isMet(participant)).length > JUDGED - needed) {
      holds.push({ code: 'below_target', criterion: id });
    }
  }
  const mistaken = counted.filter(({ englishBelief }) => englishBelief === 'mandatory').map(({ code }) => code);
  if (mistaken.length > 0) {
    holds.push({ code: 'thought_mandatory', codes: mistaken });
  }
  if (!CLEAN_BUILD.test(observations.build)) {
    holds.push({ code: 'unknown_build' });
  }
  const earlier: { readonly code: string; readonly log: TrialLog }[] = [];
  for (const participant of counted) {
    const { code } = participant;
    const fields = openFields(participant);
    if (fields.length > 0) {
      holds.push({ code: 'not_observed', participant: code, fields });
    }
    const log = logs.get(code);
    if (!log) {
      continue;
    }
    const other = earlier.find((one) => shareStart(one.log, log));
    earlier.push({ code, log });
    if (other) {
      holds.push({ code: 'same_log', participant: code, other: other.code });
    }
    if (log.build !== observations.build) {
      holds.push({ code: 'other_build', participant: code });
    }
    if (log.incomplete) {
      holds.push({ code: 'incomplete_log', participant: code });
      continue;
    }
    for (const field of conflicts(participant, log)) {
      holds.push({ code: 'log_conflict', participant: code, field });
    }
  }

  const countedLogs = counted.flatMap(({ code }) => logs.get(code) ?? []);
  return {
    counted: counted.length,
    notFirstTime: observations.participants.filter(({ isFirstTime }) => !isFirstTime).map(({ code }) => code),
    withoutLog: counted.filter(({ code }) => !logs.has(code)).map(({ code }) => code),
    englishLevels: tally(counted.map(({ englishLevel }) => englishLevel)),
    backgrounds: tally(counted.map(({ background }) => background)),
    criteria,
    holds,
    figures: figuresOf(countedLogs),
  };
}

type RunEvent = Exclude<TrialEvent, { type: 'resume_error' }>;

const inRuns = ({ events }: TrialLog): readonly RunEvent[] =>
  events.filter((event): event is RunEvent => event.type !== 'resume_error');

const endOf = (events: readonly RunEvent[], run: number) =>
  events.find((event) => event.run === run && event.type === 'run_end');

/**
 * The same file twice, or a player who went on in the window of the one before. Times are in
 * milliseconds, so two people never leave the same events by chance.
 */
function shareStart(a: TrialLog, b: TrialLog): boolean {
  const length = Math.min(a.events.length, b.events.length);
  return length > 0 && JSON.stringify(a.events.slice(0, length)) === JSON.stringify(b.events.slice(0, length));
}

/** What the observer wrote but the record contradicts. */
function conflicts(participant: Participant, log: TrialLog): readonly string[] {
  const events = inRuns(log);
  const found: string[] = [];
  if (participant.reachedNextDay !== null && participant.reachedNextDay !== events.some(({ day }) => day >= 2)) {
    found.push('reachedNextDay');
  }
  // The other way round is fine: a second run may have been asked for.
  if (participant.choseReplay && !events.some(({ run }) => run >= 2)) {
    found.push('choseReplay');
  }
  if (participant.firstRun !== null) {
    const end = endOf(events, 1);
    const result = end?.type === 'run_end' && end.result !== 'abandoned' ? end.result : 'unfinished';
    if (result !== participant.firstRun) {
      found.push('firstRun');
    }
  }
  return found;
}

function figuresOf(logs: readonly TrialLog[]): PlayFigures {
  const all = logs.map(inRuns);
  const count = (type: RunEvent['type']) => all.flat().filter((event) => event.type === type).length;
  const finishedWithoutEnglish = all.flatMap((events) =>
    events.flatMap((event) =>
      event.type === 'run_end' &&
      event.result !== 'abandoned' &&
      !events.some((other) => other.run === event.run && other.type === 'prompt_open')
        ? [event.result]
        : [],
    ),
  );
  const firstRunMinutes = all.flatMap((events) => {
    const start = events.find(({ run, type }) => run === 1 && type === 'run_start');
    const end = endOf(events, 1);
    return start && end?.type === 'run_end' && end.result !== 'abandoned' ? [(end.at - start.at) / 60_000] : [];
  });
  return {
    logs: logs.length,
    promptsShown: count('prompt_shown'),
    promptsOpened: count('prompt_open'),
    promptsSkippedByAuto: all.flat().filter((event) => event.type === 'prompt_skip' && event.auto).length,
    runsWithoutEnglish: finishedWithoutEnglish.length,
    winsWithoutEnglish: finishedWithoutEnglish.filter((result) => result === 'won').length,
    resumeErrors: logs.flatMap(({ events }) => events).filter(({ type }) => type === 'resume_error').length,
    firstRunMinutes: firstRunMinutes.toSorted((a, b) => a - b),
  };
}
