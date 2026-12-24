import { exploreChapter, validateContent } from '@mkt/content';
import type { IssueCode } from '@mkt/content';
import { describe, expect, it } from 'vitest';
import { findDuplicateKeys } from '../../tools/content/duplicate-keys.ts';
import { at, editContent, issuesOf, nodeOf } from './support.ts';
import type { Draft } from './support.ts';

const C3 = 'chapters/c3.json';
const CATALOG = 'catalog.json';

interface Case {
  readonly name: string;
  readonly code: IssueCode;
  readonly file?: string;
  readonly path: string;
  readonly recordId: string | null;
  readonly edit: (draft: Draft) => void;
}

/** Each edit must produce exactly this one issue, so knock-on noise also fails the test. */
const CASES: readonly Case[] = [
  {
    name: 'duplicate ID across files',
    code: 'duplicate_id',
    path: 'days[7].nodes[1].options[0].id',
    recordId: 'enemy.scrap_paper',
    edit: ({ c3 }) => (at(nodeOf(c3, 'c3.d08.activity', 'choice').options, 0).id = 'enemy.scrap_paper'),
  },
  {
    name: 'unknown next',
    code: 'unknown_target',
    path: 'days[2].nodes[0].next',
    recordId: 'c3.d03.intro',
    edit: ({ c3 }) => (nodeOf(c3, 'c3.d03.intro', 'story').next = 'c3.d03.nowhere'),
  },
  {
    name: 'unknown pool',
    code: 'unknown_target',
    path: 'days[3].nodes[1].poolId',
    recordId: 'c3.d04.draw',
    edit: ({ c3 }) => (nodeOf(c3, 'c3.d04.draw', 'draw').poolId = 'c3.pool.nowhere'),
  },
  {
    name: 'next in another day',
    code: 'cross_day_target',
    path: 'days[2].nodes[1].next',
    recordId: 'c3.d03.battle',
    edit: ({ c3 }) => (nodeOf(c3, 'c3.d03.battle', 'battle').next = 'c3.d05.end'),
  },
  {
    name: 'missing next',
    code: 'dead_end',
    path: 'days[2].nodes[0].next',
    recordId: 'c3.d03.intro',
    edit: ({ c3 }) => Reflect.deleteProperty(nodeOf(c3, 'c3.d03.intro', 'story'), 'next'),
  },
  {
    name: 'choice without options',
    code: 'dead_end',
    path: 'days[7].nodes[1].options',
    recordId: 'c3.d08.activity',
    edit: ({ c3 }) => (nodeOf(c3, 'c3.d08.activity', 'choice').options = []),
  },
  {
    name: 'no option left on some route',
    code: 'dead_end',
    path: 'days[7].nodes[1]',
    recordId: 'c3.d08.activity',
    edit: ({ c3 }) => {
      for (const option of nodeOf(c3, 'c3.d08.activity', 'choice').options) {
        option.when = { allFlags: ['c3.flag.early_clue'], noneFlags: [] };
      }
    },
  },
  {
    name: 'card whose options are all gated',
    code: 'dead_end',
    path: 'pools[0].cards[0]',
    recordId: 'c3.card.sudden_rain',
    edit: ({ c3 }) => {
      for (const option of at(at(c3.pools, 0).cards, 0).options) {
        option.when = { allFlags: ['c3.flag.asked_lan'], noneFlags: [] };
      }
    },
  },
  {
    name: 'loop inside a day',
    code: 'cycle',
    path: 'days[7].nodes[1].options[0].next',
    recordId: 'c3.d08.activity.study_lan',
    edit: ({ c3 }) => (at(nodeOf(c3, 'c3.d08.activity', 'choice').options, 0).next = 'c3.d08.intro'),
  },
  {
    name: 'required clue behind an English answer',
    code: 'missing_required_flag',
    path: 'requiredFlags[0]',
    recordId: 'c3.flag.pencil_trail',
    edit: ({ c3 }) => {
      nodeOf(c3, 'c3.d02.trail', 'story').effects = [];
      nodeOf(c3, 'c3.d02.find_object', 'english').onCorrect.push({ type: 'set_flag', flagId: 'c3.flag.pencil_trail' });
    },
  },
  {
    name: 'unreachable node',
    code: 'unreachable',
    path: 'days[2].nodes[3]',
    recordId: 'c3.d03.orphan',
    edit: ({ c3 }) => at(c3.days, 2).nodes.push({ id: 'c3.d03.orphan', kind: 'end_day', textKey: 'c3.d03.end.text' }),
  },
  {
    name: 'unreachable card',
    code: 'unreachable',
    path: 'pools[1].cards[1]',
    recordId: 'c3.card.paper_plane',
    edit: ({ c3 }) =>
      (at(at(c3.pools, 1).cards, 1).when = { allFlags: ['c3.flag.asked_lan', 'c3.flag.checked_desk'], noneFlags: [] }),
  },
  {
    name: 'unreachable option',
    code: 'unreachable',
    path: 'days[7].nodes[1].options[0]',
    recordId: 'c3.d08.activity.study_lan',
    edit: ({ c3 }) =>
      (at(nodeOf(c3, 'c3.d08.activity', 'choice').options, 0).when = {
        allFlags: ['c3.flag.case_returned'],
        noneFlags: [],
      }),
  },
  {
    name: 'story variant that never shows',
    code: 'unreachable',
    path: 'days[9].nodes[0].variants[0]',
    recordId: 'c3.d10.intro',
    edit: ({ c3 }) =>
      at(nodeOf(c3, 'c3.d10.intro', 'story').variants, 0).when.noneFlags.push('c3.flag.pencil_trail'),
  },
  {
    name: 'gap in day numbers',
    code: 'day_sequence',
    path: 'days[4].day',
    recordId: 'c3.d05',
    edit: ({ c3 }) => (at(c3.days, 4).day = 6),
  },
  {
    name: 'wrong dayCount',
    code: 'day_sequence',
    path: 'dayCount',
    recordId: 'c3',
    edit: ({ c3 }) => (c3.dayCount = 9),
  },
  {
    name: 'chapter ends too early',
    code: 'misplaced_end',
    path: 'days[2].nodes[2].kind',
    recordId: 'c3.d03.end',
    edit: ({ c3 }) =>
      (at(c3.days, 2).nodes[2] = { id: 'c3.d03.end', kind: 'end_chapter', textKey: 'c3.d03.end.text' }),
  },
  {
    name: 'last day without chapter end',
    code: 'misplaced_end',
    path: 'days[9].nodes[3].kind',
    recordId: 'c3.d10.end',
    edit: ({ c3 }) => (at(c3.days, 9).nodes[3] = { id: 'c3.d10.end', kind: 'end_day', textKey: 'c3.d10.end.text' }),
  },
  {
    name: 'node ID outside its day',
    code: 'id_prefix',
    path: 'days[2].nodes[2].id',
    recordId: 'c3.d99.end',
    edit: ({ c3 }) => {
      nodeOf(c3, 'c3.d03.end', 'end_day').id = 'c3.d99.end';
      nodeOf(c3, 'c3.d03.battle', 'battle').next = 'c3.d99.end';
    },
  },
  {
    name: 'conditional fallback card',
    code: 'fallback_conditional',
    path: 'pools[1].fallback.when',
    recordId: 'c3.card.classroom_rest',
    edit: ({ c3 }) => (at(c3.pools, 1).fallback.when = { allFlags: ['c3.flag.asked_lan'], noneFlags: [] }),
  },
  {
    name: 'fallback card without a free option',
    code: 'fallback_conditional',
    path: 'pools[1].fallback.options',
    recordId: 'c3.card.classroom_rest',
    edit: ({ c3 }) =>
      (at(at(c3.pools, 1).fallback.options, 0).when = { allFlags: [], noneFlags: ['c3.flag.asked_lan'] }),
  },
  {
    name: 'unknown enemy',
    code: 'unknown_reference',
    path: 'days[2].nodes[1].enemyId',
    recordId: 'c3.d03.battle',
    edit: ({ c3 }) => (nodeOf(c3, 'c3.d03.battle', 'battle').enemyId = 'enemy.ghost'),
  },
  {
    name: 'unknown location',
    code: 'unknown_reference',
    path: 'days[0].locationId',
    recordId: 'c3.d01',
    edit: ({ c3 }) => (at(c3.days, 0).locationId = 'location.moon'),
  },
  {
    name: 'unknown item',
    code: 'unknown_reference',
    path: 'rewards.firstClearItemId',
    recordId: 'c3',
    edit: ({ c3 }) => (c3.rewards.firstClearItemId = 'item.ghost'),
  },
  {
    name: 'item that no chapter gives',
    code: 'unreachable',
    file: 'catalog.json',
    path: 'items[3]',
    recordId: 'item.rare_pencil_case',
    edit: ({ c3 }) => (c3.rewards.firstClearItemId = 'item.ruler'),
  },
  {
    name: 'unknown companion in an effect',
    code: 'unknown_reference',
    path: 'pools[0].cards[0].options[1].effects[1].companionId',
    recordId: 'c3.card.sudden_rain.run_inside',
    edit: ({ c3 }) =>
      at(at(at(c3.pools, 0).cards, 0).options, 1).effects.push({
        type: 'add_friendship',
        companionId: 'companion.ghost',
        amount: 1,
      }),
  },
  {
    name: 'unknown hint in an effect',
    code: 'unknown_reference',
    path: 'days[2].nodes[0].effects[0].hintId',
    recordId: 'c3.d03.intro',
    edit: ({ c3 }) => nodeOf(c3, 'c3.d03.intro', 'story').effects.push({ type: 'reveal_hint', hintId: 'hint.ghost' }),
  },
  {
    name: 'unknown context of an English prompt',
    code: 'unknown_reference',
    path: 'days[9].nodes[1].opportunity.context',
    recordId: 'c3.opportunity.boss',
    edit: ({ c3 }) => {
      const { opportunity } = nodeOf(c3, 'c3.d10.battle', 'battle');
      if (opportunity) {
        opportunity.context = 'context.bos';
      }
    },
  },
  {
    name: 'English prompt against an enemy without armor',
    code: 'no_armor_to_break',
    path: 'days[9].nodes[1].opportunity',
    recordId: 'c3.opportunity.boss',
    edit: ({ c3 }) => (nodeOf(c3, 'c3.d10.battle', 'battle').enemyId = 'enemy.ringing_bell'),
  },
  {
    name: 'undeclared flag in an effect',
    code: 'unknown_reference',
    path: 'days[2].nodes[0].effects[0].flagId',
    recordId: 'c3.d03.intro',
    edit: ({ c3 }) =>
      nodeOf(c3, 'c3.d03.intro', 'story').effects.push({ type: 'set_flag', flagId: 'c3.flag.ghost' }),
  },
  {
    name: 'undeclared flag in a condition',
    code: 'unknown_reference',
    path: 'pools[0].cards[0].when.noneFlags[0]',
    recordId: 'c3.card.sudden_rain',
    edit: ({ c3 }) => (at(at(c3.pools, 0).cards, 0).when = { allFlags: [], noneFlags: ['c3.flag.ghost'] }),
  },
  {
    name: 'support skill offered as a main skill',
    code: 'wrong_skill_slot',
    path: 'days[8].nodes[1].skillIds[0]',
    recordId: 'c3.d09.main_skill',
    edit: ({ c3 }) => (nodeOf(c3, 'c3.d09.main_skill', 'skill_pick').skillIds[0] = 'skill.support.deep_breath'),
  },
  {
    name: 'objective of the other level',
    code: 'wrong_level',
    path: 'days[1].nodes[1].opportunity.objectives.A1',
    recordId: 'c3.opportunity.find_object',
    edit: ({ c3 }) =>
      (nodeOf(c3, 'c3.d02.find_object', 'english').opportunity.objectives.A1 = 'objective.a2.past_events'),
  },
  {
    name: 'missing translation',
    code: 'missing_translation',
    path: 'days[0].titleKey',
    recordId: 'c3.d01',
    edit: ({ en }) => Reflect.deleteProperty(en.messages, 'c3.d01.title'),
  },
  {
    name: 'unused translation',
    code: 'unused_translation',
    file: 'locales/vi.json',
    path: 'messages["c3.leftover"]',
    recordId: 'c3.leftover',
    edit: ({ vi }) => (vi.messages['c3.leftover'] = 'Thừa'),
  },
  {
    name: 'unknown key',
    code: 'unknown_key',
    file: CATALOG,
    path: 'enemies[0].mana',
    recordId: 'enemy.scrap_paper',
    edit: ({ catalog }) => Reflect.set(at(catalog.enemies, 0), 'mana', 96),
  },
  {
    name: 'phase change above full HP',
    code: 'schema',
    file: CATALOG,
    path: 'enemies[3].secondPhase.atHp',
    recordId: 'enemy.two_sided_exam',
    edit: ({ catalog }) => (at(catalog.enemies, 3).hp = 300),
  },
  {
    name: 'unknown combat effect',
    code: 'schema',
    file: CATALOG,
    path: 'skills[0].combatEffects[0].type',
    recordId: 'skill.main.swift_writing',
    edit: ({ catalog }) => Reflect.set(at(at(catalog.skills, 0).combatEffects, 0), 'type', 'instant_win'),
  },
  {
    name: 'fractional percentage',
    code: 'schema',
    file: CATALOG,
    path: 'companions[1].combatEffects[0].percent',
    recordId: 'companion.nam',
    edit: ({ catalog }) => Reflect.set(at(at(catalog.companions, 1).combatEffects, 0), 'percent', 1.06),
  },
  {
    name: 'zero weight',
    code: 'schema',
    path: 'pools[0].cards[0].weight',
    recordId: 'c3.card.sudden_rain',
    edit: ({ c3 }) => (at(at(c3.pools, 0).cards, 0).weight = 0),
  },
  {
    name: 'negative reward',
    code: 'schema',
    path: 'rewards.replayCoins',
    recordId: 'c3',
    edit: ({ c3 }) => (c3.rewards.replayCoins = -1),
  },
  {
    name: 'different content version',
    code: 'content_version_mismatch',
    path: 'contentVersion',
    recordId: 'c3',
    edit: ({ c3 }) => (c3.contentVersion = '9.9.9'),
  },
];

describe('T04-B content validation', () => {
  it('T04-B control: an unchanged copy has no issues', () => {
    expect(issuesOf(editContent())).toEqual([]);
  });

  it.each(CASES)('T04-B $name -> $code', ({ code, file = C3, path, recordId, edit }) => {
    const found = issuesOf(editContent((draft) => void edit(draft)));
    expect(found.map((issue) => [issue.code, issue.file, issue.path, issue.recordId])).toEqual([
      [code, file, path, recordId],
    ]);
  });

  it('T04-B warns, but accepts, when a pool falls back to its rest card', () => {
    const result = validateContent(
      editContent(({ c3 }) => {
        for (const card of at(c3.pools, 0).cards) {
          card.when = { allFlags: ['c3.flag.asked_lan'], noneFlags: [] };
        }
      }),
    );
    expect(result.ok && result.value.warnings).toMatchObject([
      { severity: 'warning', code: 'fallback_used', path: 'pools[0].fallback', recordId: 'c3.card.schoolyard_rest' },
    ]);
  });

  it('T04-B reports problems from several files at once', () => {
    const found = issuesOf(
      editContent(({ c3, catalog, en }) => {
        nodeOf(c3, 'c3.d03.intro', 'story').next = 'c3.d03.nowhere';
        nodeOf(c3, 'c3.d05.battle', 'battle').enemyId = 'enemy.ghost';
        at(catalog.hints, 1).id = 'hint.c3.library';
        en.messages['c3.title'] = '';
      }),
    );
    expect(new Set(found.map(({ code }) => code))).toEqual(
      new Set(['unknown_target', 'unknown_reference', 'duplicate_id', 'schema']),
    );
  });

  it('T04-B reports missing, unexpected and misnamed files', () => {
    const codes = (files: Parameters<typeof issuesOf>[0]) => issuesOf(files).map(({ code, file }) => [code, file]);
    expect(codes([])).toEqual([
      ['missing_file', 'catalog.json'],
      ['missing_file', 'locales/vi.json'],
      ['missing_file', 'locales/en.json'],
      ['missing_file', 'chapters'],
    ]);
    expect(codes([...editContent(), { file: 'extra.json', data: {} }])).toEqual([['unexpected_file', 'extra.json']]);
    const renamed = editContent().map((entry) => (entry.file === C3 ? { ...entry, file: 'chapters/c9.json' } : entry));
    expect(codes(renamed)).toEqual([['file_name_mismatch', 'chapters/c9.json']]);
  });

  it('T04-B survives data that is not even an object', () => {
    for (const data of [null, undefined, [], 'text', 1]) {
      const files = editContent().map((entry) => (entry.file === C3 ? { ...entry, data } : entry));
      expect(issuesOf(files)).toMatchObject([{ severity: 'error', code: 'schema', file: C3 }]);
    }
  });

  it('T04-B stops exploring at the state limit instead of hanging', () => {
    const result = validateContent(editContent());
    const c3 = result.ok ? result.value.chapters[0] : undefined;
    expect(c3 && exploreChapter(c3, { maxStates: 10 }).issues.map(({ code }) => code)).toEqual(['too_many_states']);
  });

  it('T04-B finds repeated JSON keys that JSON.parse hides', () => {
    const text = String.raw`{"a": [{"b": 1, "c": "x, \"b\": {", "b": 2}], "d": {"a": 1}, "\u0064": [], "e": {}}`;
    expect(findDuplicateKeys(text)).toEqual([['a', 0, 'b'], ['d']]);
  });
});
