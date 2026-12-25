import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { TrialLog } from '../../apps/game/src/trial/trial-log.ts';
import { evaluate } from '../../tools/playtest/evaluate.ts';
import { formatReport } from '../../tools/playtest/report.ts';
import { observationsSchema } from '../../tools/playtest/schema.ts';
import type { Observations, Participant } from '../../tools/playtest/schema.ts';

/*
 * Everything here is made up to test the tool. `dataKind: 'real'` only appears because a fixture
 * can never pass. None of it is evidence for T12.
 */

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const CLI = join(ROOT, 'tools/playtest/run.ts');
const BUILD = '0123456789ab';

const GOOD: Participant = {
  code: 'P1',
  isAdult: true,
  hasAgreed: true,
  isFirstTime: true,
  englishLevel: 'medium',
  background: 'other',
  reachedNextDay: true,
  gotDirectHelp: false,
  heardRules: false,
  englishBelief: 'optional',
  namedCause: true,
  firstRun: 'lost',
  choseReplay: true,
  notes: 'MADE UP',
};

/** One entry per person, in order, with what is different about them. */
function group(...changes: readonly Partial<Participant>[]): Observations {
  return {
    version: 1,
    dataKind: 'real',
    build: BUILD,
    participants: changes.map((change, index) => ({ ...GOOD, code: `P${String(index + 1)}`, ...change })),
  };
}

const NO_LOGS = new Map<string, TrialLog>();
const holdsOf = (observations: Observations, logs = NO_LOGS) => evaluate(observations, logs).holds;
const metOf = (observations: Observations) =>
  Object.fromEntries(evaluate(observations, NO_LOGS).criteria.map(({ id, met }) => [id, met]));

describe('T12-A the first five players', () => {
  it('T12-A passes at exactly 4/5, 4/5 and 3/5', () => {
    const people = group({ reachedNextDay: false }, { namedCause: false }, { choseReplay: false }, { choseReplay: false }, {});
    expect(metOf(people)).toEqual({ start: 4, understand: 4, replay: 3 });
    expect(holdsOf(people)).toEqual([]);
  });

  it.each([
    ['start', group({ reachedNextDay: false }, { gotDirectHelp: true }, {}, {}, {})],
    ['understand', group({ namedCause: false }, { englishBelief: 'unsure' }, {}, {}, {})],
    ['replay', group({ choseReplay: false }, { choseReplay: false }, { choseReplay: false }, {}, {})],
  ] as const)('T12-A one below the target of "%s" holds the gate', (criterion, people) => {
    expect(holdsOf(people)).toEqual([{ code: 'below_target', criterion }]);
  });

  it('T12-A counts reaching the next day with help as not reached', () => {
    expect(metOf(group({ gotDirectHelp: true }, {}, {}, {}, {}))).toMatchObject({ start: 4 });
  });

  it('T12-A does not count understanding that somebody gave away', () => {
    expect(metOf(group({ heardRules: true }, {}, {}, {}, {}))).toEqual({ start: 5, understand: 4, replay: 5 });
  });

  it('T12-A later players who did not understand are pointed out', () => {
    const lost = { namedCause: false };
    const mixed = evaluate(group({}, {}, {}, {}, {}, lost, lost, lost), NO_LOGS);
    expect(mixed.holds).toEqual([]);
    expect(formatReport(mixed, BUILD)).toContain('tính cả nhóm thì dưới mốc ở: Hiểu tiếng Anh');
    expect(formatReport(evaluate(group({}, {}, {}, {}, {}, lost), NO_LOGS), BUILD)).not.toContain('dưới mốc');
  });

  it('T12-A later players are shown, but do not replace one of the first five', () => {
    const { criteria, holds } = evaluate(
      group({ reachedNextDay: false }, { reachedNextDay: false }, {}, {}, {}, {}, {}, {}),
      NO_LOGS,
    );
    expect(criteria[0]).toMatchObject({ met: 3, judged: 5, metByAll: 6 });
    expect(holds).toEqual([{ code: 'below_target', criterion: 'start' }]);
  });
});

describe('T12-B holding gate P2', () => {
  it('T12-B four players are too few, also when a fifth had played before', () => {
    expect(holdsOf(group({}, {}, {}, {}))).toContainEqual({ code: 'too_few', count: 4 });
    const evaluation = evaluate(group({}, {}, {}, {}, { isFirstTime: false }), NO_LOGS);
    expect(evaluation).toMatchObject({ counted: 4, notFirstTime: ['P5'] });
    expect(evaluation.holds).toEqual([{ code: 'too_few', count: 4 }]);
  });

  it('T12-B one player who thinks the exercises are compulsory is enough, in any place', () => {
    for (const place of [0, 4, 7]) {
      const people = group(...Array.from({ length: 8 }, (_, index) => (index === place ? { englishBelief: 'mandatory' as const } : {})));
      expect(holdsOf(people)).toEqual([{ code: 'thought_mandatory', codes: [`P${String(place + 1)}`] }]);
    }
  });

  it('T12-B an open field is neither a yes nor a no', () => {
    expect(holdsOf(group({ choseReplay: null }, {}, {}, {}, {}))).toEqual([
      { code: 'not_observed', participant: 'P1', fields: ['choseReplay'] },
    ]);
    expect(holdsOf(group({ notes: ' ' }, {}, {}, {}, {}))).toEqual([
      { code: 'not_observed', participant: 'P1', fields: ['notes'] },
    ]);
  });

  it.each(['unknown', `${BUILD}-dirty`, 'chép mã bản dựng vào đây'])('T12-B the build "%s" holds the gate', (build) => {
    expect(holdsOf({ ...group({}, {}, {}, {}, {}), build })).toEqual([{ code: 'unknown_build' }]);
  });

  it('T12-B made-up data never passes', () => {
    expect(holdsOf({ ...group({}, {}, {}, {}, {}), dataKind: 'fixture' })).toEqual([{ code: 'fixture_data' }]);
  });
});

const at = 60_000;
const LOST_ONCE: TrialLog = {
  version: 1,
  build: BUILD,
  incomplete: false,
  events: [
    { type: 'run_start', chapterId: 'chapter.c3', companionId: 'companion.lan', run: 1, day: 1, at },
    { type: 'day_start', run: 1, day: 2, at },
    { type: 'prompt_shown', opportunityId: 'c3.a', run: 1, day: 2, at },
    { type: 'prompt_skip', opportunityId: 'c3.a', opened: false, auto: true, run: 1, day: 2, at },
    { type: 'run_end', result: 'lost', reason: 'out_of_turns', run: 1, day: 10, at: at * 10 },
    { type: 'run_start', chapterId: 'chapter.c3', companionId: 'companion.nam', run: 2, day: 1, at: at * 11 },
    { type: 'prompt_open', opportunityId: 'c3.a', questionId: 'c3.q', level: 'A1', run: 2, day: 2, at: at * 12 },
    { type: 'run_end', result: 'won', reason: null, run: 2, day: 10, at: at * 20 },
  ],
};

describe('T12 comparing the sheet with the record of the game', () => {
  const people = group({}, {}, {}, {}, {});

  it('adds up what agrees', () => {
    const { holds, figures } = evaluate(people, new Map([['P1', LOST_ONCE]]));
    expect(holds).toEqual([]);
    expect(figures).toEqual({
      logs: 1,
      promptsShown: 1,
      promptsOpened: 1,
      promptsSkippedByAuto: 1,
      runsWithoutEnglish: 1,
      winsWithoutEnglish: 0,
      resumeErrors: 0,
      firstRunMinutes: [9],
    });
  });

  it('T12-B holds the gate when they disagree, or when the record cannot be relied on', () => {
    const short: TrialLog = { ...LOST_ONCE, events: LOST_ONCE.events.slice(0, 1) };
    expect(holdsOf(people, new Map([['P1', short]]))).toEqual(
      ['reachedNextDay', 'choseReplay', 'firstRun'].map((field) => ({ code: 'log_conflict', participant: 'P1', field })),
    );
    expect(holdsOf(people, new Map([['P1', { ...short, incomplete: true }]]))).toEqual([
      { code: 'incomplete_log', participant: 'P1' },
    ]);
    expect(holdsOf(people, new Map([['P1', LOST_ONCE], ['P2', LOST_ONCE]]))).toEqual([
      { code: 'same_log', participant: 'P2', other: 'P1' },
    ]);
    // The second player went on in the window of the first, whose run was not over.
    const first: TrialLog = { ...LOST_ONCE, events: LOST_ONCE.events.slice(0, 6) };
    for (const logs of [[first, LOST_ONCE], [LOST_ONCE, first]] as const) {
      expect(holdsOf(people, new Map([['P1', logs[0]], ['P2', logs[1]]]))).toEqual([
        { code: 'same_log', participant: 'P2', other: 'P1' },
      ]);
    }
    expect(holdsOf(people, new Map([['P1', { ...LOST_ONCE, build: 'build-2' }]]))).toEqual([
      { code: 'other_build', participant: 'P1' },
    ]);
  });
});

describe('T12-B what the report asks for next', () => {
  const reportOf = (observations: Observations, logs = NO_LOGS) => formatReport(evaluate(observations, logs), BUILD);
  const NEW_GROUP = 'dựng bản mới';

  it('T12-B asks for a new build and new people only when the game has to change', () => {
    expect(reportOf(group({ choseReplay: false }, { choseReplay: false }, { choseReplay: false }, {}, {}))).toContain(NEW_GROUP);
    expect(reportOf(group({ englishBelief: 'mandatory' }, {}, {}))).toContain(NEW_GROUP);
    // Two out of two failed: nobody who plays next can bring this back to 4 of 5.
    expect(holdsOf(group({ namedCause: false }, { namedCause: false }))).toContainEqual({
      code: 'below_target',
      criterion: 'understand',
    });
  });

  it('T12-B keeps good players when some are missing or a sheet is unfinished', () => {
    const few = reportOf(group({}, {}, {}, { reachedNextDay: false }));
    expect(few).toContain('mời thêm người trên cùng bản dựng');
    expect(few).not.toContain(NEW_GROUP);
    const open = reportOf(group({}, {}, {}, {}, {}, { firstRun: null }));
    expect(open).toContain('Cổng P2 chưa đạt');
    expect(open).toContain('chủ dự án quyết định');
    expect(open).not.toContain(NEW_GROUP);
  });

  it('T12-B never advises to drop the record of two builds, and names who has none', () => {
    const mixed: TrialLog = { ...LOST_ONCE, build: `ffffffffffff+${BUILD}` };
    const text = reportOf(group({}, {}, {}, {}, {}), new Map([['P1', mixed]]));
    expect(text).toContain('P1 chơi bản dựng khác');
    expect(text).not.toContain('bỏ tệp này khỏi logs');
    expect(text).toContain('chưa đối chiếu được phiếu và bản dựng: P2, P3, P4, P5.');
  });
});

describe('T12 playtest command', () => {
  let dir = '';
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'mkt-playtest-'));
    mkdirSync(join(dir, 'logs'));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });
  const put = (name: string, value: unknown) => {
    writeFileSync(join(dir, name), JSON.stringify(value));
  };
  const run = (...args: string[]) => {
    const { status, stdout, stderr } = spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });
    return { status, stdout, stderr };
  };

  it('T12-B says what to fix and how to try again, without printing notes', () => {
    put('observations.json', group({ notes: 'SECRET' }, { englishBelief: 'mandatory' }));
    put('logs/P1.json', LOST_ONCE);
    const { status, stdout, stderr } = run(dir);
    expect(status).toBe(2);
    expect(stderr).toBe('');
    expect(stdout).toContain('Cổng P2 chưa đạt.');
    expect(stdout).toContain('Mới có 2 người');
    expect(stdout).toContain('P2 tưởng buộc phải làm bài. Hướng sửa: Chỉnh nhãn nút');
    expect(stdout).toContain('Thử lại:');
    expect(stdout).not.toContain('SECRET');
  });

  it('T12-A control: ends with 0 when every number is there, and leaves the decision to the owner', () => {
    put('observations.json', group({}, {}, {}, {}, {}));
    const { status, stdout } = run(dir);
    expect(status).toBe(0);
    expect(stdout).toContain('| 4/5 | 5/5 | 5/5 |');
    expect(stdout).toContain('Chủ dự án xem lại');
  });

  it.each([
    ['somebody who did not agree', { hasAgreed: false }],
    ['somebody under age', { isAdult: false }],
    ['a field that is not part of the sheet', { fullName: 'SECRET' }],
  ])('refuses %s and does not print the value', (_, change) => {
    const people = group({}, {}, {}, {}, {});
    put('observations.json', { ...people, participants: people.participants.map((one) => ({ ...one, ...change })) });
    const { status, stdout, stderr } = run(dir);
    expect(status).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain('participants.0');
    expect(stderr).not.toContain('SECRET');
  });

  it('refuses a folder that could be committed to the public repository', () => {
    for (const folder of [ROOT, join(ROOT, 'first-group'), join(ROOT, 'playtest-data-2')]) {
      expect(run(folder)).toMatchObject({ status: 1, stdout: '' });
      expect(run(folder).stderr).toContain('phải nằm trong playtest-data');
    }
    // Allowed, so it only fails because nothing is there.
    expect(run(join(ROOT, 'playtest-data/no-such-group')).stderr).toContain('không đọc được');
  });

  it('refuses a missing folder, a repeated code, and a record of nobody', () => {
    expect(run().status).toBe(1);
    expect(run(join(dir, 'nowhere')).status).toBe(1);
    put('observations.json', group({}, { code: 'P1' }));
    expect(run(dir)).toMatchObject({ status: 1, stderr: 'Mã người thử bị lặp: P1\n' });
    put('observations.json', group({}));
    put('logs/P7.json', LOST_ONCE);
    expect(run(dir).stderr).toContain('logs/P7.json');
  });

  it('T12-B the empty sheet in the guide is valid, and holds the gate', () => {
    const guide = readFileSync(join(ROOT, 'docs/T12-PLAYTEST.md'), 'utf8');
    const sheet: unknown = JSON.parse(/```json\n([\s\S]*?)```/.exec(guide)?.[1] ?? '');
    expect(observationsSchema.safeParse(sheet).success).toBe(true);
    put('observations.json', sheet);
    expect(run(dir).status).toBe(2);
  });
});
