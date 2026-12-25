/*
 * Second opinion on C3. The walker below reads the JSON itself and shares no code with @mkt/core or
 * exploreChapter, so a mistake in the shared rules cannot hide on both sides of the comparison.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundledFiles, chapterFileSchema, exploreChapter } from '@mkt/content';
import { describe, expect, it } from 'vitest';

interface RawWhen {
  allFlags: string[];
  noneFlags: string[];
}
interface RawEffect {
  type: string;
  flagId?: string;
  amount?: number;
}
interface RawOption {
  id: string;
  when?: RawWhen;
  effects: RawEffect[];
  next?: string;
}
interface RawNode {
  id: string;
  kind: string;
  next?: string;
  poolId?: string;
  enemyId?: string;
  effects?: RawEffect[];
  onCorrect?: RawEffect[];
  options?: RawOption[];
  opportunity?: { id: string; objectives: Record<string, string> };
}
interface RawCard {
  id: string;
  when?: RawWhen;
  options: RawOption[];
}
interface RawChapter {
  requiredFlags: string[];
  pools: { id: string; cards: RawCard[]; fallback: RawCard }[];
  days: { day: number; entry: string; nodes: RawNode[] }[];
}
interface RawCatalog {
  objectives: { id: string; level: string }[];
}

const CLI = fileURLToPath(new URL('../../tools/content/validate.ts', import.meta.url));
const DATA = fileURLToPath(new URL('../../packages/content/data', import.meta.url));
const C3 = 'chapters/c3.json';
const readJson = (file: string): unknown => JSON.parse(readFileSync(join(DATA, file), 'utf8'));
const chapter = readJson(C3) as RawChapter;
const catalog = readJson('catalog.json') as RawCatalog;
const allNodes = chapter.days.flatMap(({ nodes }) => nodes);

interface Walk {
  days: Set<number>;
  ids: Set<string>;
  stuck: string[];
  endings: string[][];
  states: number;
}

/** `avoid` treats one node as a wall, which shows whether any route can go around it. */
function walk(english: 'any' | 'skipped', avoid?: string): Walk {
  const result: Walk = { days: new Set(), ids: new Set(), stuck: [], endings: [], states: 0 };
  const seen = new Set<string>();
  const allows = (when: RawWhen | undefined, flags: string[]) =>
    !when || (when.allFlags.every((f) => flags.includes(f)) && !when.noneFlags.some((f) => flags.includes(f)));
  const plus = (flags: string[], effects: RawEffect[] = []) =>
    [...new Set([...flags, ...effects.flatMap(({ flagId }) => flagId ?? [])])].sort();

  const step = (dayIndex: number, nodeId: string | undefined, flags: string[], recent: string[]): void => {
    const day = chapter.days[dayIndex];
    const node = day?.nodes.find(({ id }) => id === nodeId);
    if (nodeId !== undefined && nodeId === avoid) {
      return;
    }
    if (!day || !node) {
      result.stuck.push(`day ${String(dayIndex + 1)}: no node ${String(nodeId)}`);
      return;
    }
    const key = JSON.stringify([node.id, flags, recent]);
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    result.days.add(day.day);
    result.ids.add(node.id);

    if (node.kind === 'end_chapter') {
      result.endings.push(flags);
    } else if (node.kind === 'end_day') {
      step(dayIndex + 1, chapter.days[dayIndex + 1]?.entry, flags, recent);
    } else if (node.kind === 'choice' || node.kind === 'draw') {
      const pool = chapter.pools.find(({ id }) => id === node.poolId);
      const fresh = pool?.cards.filter((card) => !recent.includes(card.id) && allows(card.when, flags)) ?? [];
      const cards = pool && fresh.length === 0 ? [pool.fallback] : fresh;
      const sources: { id: string; options: RawOption[]; recent: string[] }[] =
        node.kind === 'choice'
          ? [{ id: node.id, options: node.options ?? [], recent }]
          : cards.map(({ id, options }) => ({ id, options, recent: [...recent, id].slice(-2) }));
      if (sources.length === 0) {
        result.stuck.push(node.id);
      }
      for (const source of sources) {
        result.ids.add(source.id);
        const open = source.options.filter(({ when }) => allows(when, flags));
        if (open.length === 0) {
          result.stuck.push(source.id);
        }
        for (const option of open) {
          result.ids.add(option.id);
          step(dayIndex, option.next ?? node.next, plus(flags, option.effects), source.recent);
        }
      }
    } else {
      step(dayIndex, node.next, plus(flags, node.effects), recent);
      if (node.kind === 'english' && english === 'any') {
        step(dayIndex, node.next, plus(flags, node.onCorrect), recent);
      }
    }
  };
  step(0, chapter.days[0]?.entry, [], []);
  result.states = seen.size;
  return result;
}

/** Runs the real command on a temporary copy with one value replaced. */
function runCliWith(file: string, path: readonly (string | number)[], value: unknown) {
  const dir = mkdtempSync(join(tmpdir(), 'mkt-t04-qa-'));
  try {
    cpSync(DATA, dir, { recursive: true });
    const data = readJson(file);
    const parent = path.slice(0, -1).reduce<unknown>((target, key) => Reflect.get(Object(target), key), data);
    Reflect.set(Object(parent), path.at(-1) ?? '', value);
    writeFileSync(join(dir, file), JSON.stringify(data));
    const { status, stderr } = spawnSync(process.execPath, [CLI, dir], { encoding: 'utf8' });
    return { status, stderr };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('T04-A independent walk of C3', () => {
  it.each(['any', 'skipped'] as const)('T04-A agrees with exploreChapter (english: %s)', (english) => {
    const own = walk(english);
    const main = exploreChapter(chapterFileSchema.parse(readJson(C3)), { english });
    expect(own.stuck).toEqual([]);
    expect([...own.days]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(own.endings.length).toBeGreaterThan(0);
    expect({ days: [...own.days], endings: own.endings.length, states: own.states, ids: [...own.ids].sort() }).toEqual({
      days: main.daysReached,
      endings: main.endingCount,
      states: main.stateCount,
      ids: [...main.reachedIds].sort(),
    });
  });

  it.each(['A1', 'A2'])('T04-A QA01 skipping every English prompt at %s keeps all required flags', (level) => {
    const { endings, ids } = walk('skipped');
    expect(endings.filter((flags) => !chapter.requiredFlags.every((flag) => flags.includes(flag)))).toEqual([]);

    const prompts = allNodes.flatMap((node) => (node.opportunity ? [{ node, opportunity: node.opportunity }] : []));
    expect(prompts).toHaveLength(4);
    for (const { node, opportunity } of prompts) {
      expect(ids).toContain(node.id);
      const objective = catalog.objectives.find(({ id }) => id === opportunity.objectives[level]);
      expect(objective?.level).toBe(level);
    }
  });

  it('T04-A skipping English hides no card, option or node', () => {
    expect([...walk('skipped').ids].sort()).toEqual([...walk('any').ids].sort());
  });

  it('T04-A no route goes around the D9 skill pick or any planned fight', () => {
    const milestones = allNodes.filter(({ kind }) => kind === 'battle' || kind === 'skill_pick');
    expect(milestones.map(({ id, enemyId }) => [id, enemyId])).toEqual([
      ['c3.d03.battle', 'enemy.scrap_paper'],
      ['c3.d05.battle', 'enemy.ringing_bell'],
      ['c3.d07.battle', 'enemy.missing_homework'],
      ['c3.d09.main_skill', undefined],
      ['c3.d10.battle', 'enemy.two_sided_exam'],
    ]);
    for (const { id } of milestones) {
      expect(walk('any', id).endings).toEqual([]);
    }
  });

  it('T04-A every D4 card offers friendship +1 with a saved flag, or 8 spirit', () => {
    const poolId = chapter.days[3]?.nodes.find(({ kind }) => kind === 'draw')?.poolId;
    const cards = chapter.pools.find(({ id }) => id === poolId)?.cards ?? [];
    expect(cards).toHaveLength(3);
    for (const { options } of cards) {
      expect(options.map(({ effects }) => effects.map(({ type, amount }) => [type, amount]))).toEqual([
        [
          ['add_friendship', 1],
          ['set_flag', undefined],
        ],
        [['heal', 8]],
      ]);
    }
  });

  it('T04-A the game bundles every content file that the command checks', () => {
    const onDisk = readdirSync(DATA, { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.json'));
    expect(bundledFiles.map(({ file }) => file).sort()).toEqual(onDisk.map((name) => name.split(sep).join('/')).sort());
  });
});

describe('T04-B independent broken data', () => {
  const onlyAfter = (flag: string) => ({ allFlags: [flag], noneFlags: [] });

  it('T04-B finds a dead end that needs one combination of three flags', () => {
    const options = allNodes.find(({ id }) => id === 'c3.d08.activity')?.options ?? [];
    const gates = ['c3.flag.asked_lan', 'c3.flag.early_clue', 'c3.flag.lent_umbrella'];
    const gated = options.map((option, index) => ({ ...option, when: onlyAfter(gates[index] ?? '') }));
    const { status, stderr } = runCliWith(C3, ['days', 7, 'nodes', 1, 'options'], gated);
    expect(stderr).toMatch(/LỖI \[dead_end\] .*days\[7\]\.nodes\[1\] · ID c3\.d08\.activity\n.*check_desk/);
    expect(status).toBe(1);
  });

  it.each([
    ['null option', ['days', 7, 'nodes', 1, 'options', 1], null, 'ID c3.d08.activity'],
    ['text instead of options', ['days', 7, 'nodes', 1, 'options'], 'abc', 'ID c3.d08.activity'],
    ['null card', ['pools', 0, 'cards', 1], null, 'ID c3.pool.schoolyard'],
    ['list instead of a condition', ['pools', 1, 'cards', 2, 'when'], [], 'ID c3.card.umbrella_back'],
    ['flag named like a node', ['flags', 11], 'c3.d01.intro', 'ID c3.d01.intro'],
  ] as const)('T04-B names the record for: %s', (_name, path, value, record) => {
    const { status, stderr } = runCliWith(C3, path, value);
    expect(stderr.match(/^LỖI/gm)).toHaveLength(1);
    expect(stderr.split('\n')[0]).toContain(record);
    expect(status).toBe(1);
  });

  // xpRules hands out a support card at 20 and 60 EXP, so an empty list leaves that pick with no option.
  it('T04-B rejects EXP support picks that have no skill to offer', () => {
    const { status, stderr } = runCliWith(C3, ['xpRules', 'supportSkillIds'], []);
    expect(stderr).toContain('xpRules.supportSkillIds');
    expect(status).toBe(1);
  });
});
