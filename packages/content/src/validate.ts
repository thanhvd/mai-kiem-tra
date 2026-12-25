import { err, ok } from '@mkt/core';
import type {
  CardPool,
  DayDefinition,
  DayNode,
  Effect,
  EnglishOpportunity,
  EventCard,
  EventOption,
  FlagCondition,
  Result,
} from '@mkt/core';
import type { z } from 'zod';
import viMessages from 'zod/v4/locales/vi.js';
import { exploreChapter } from './explore.ts';
import { childOf, formatPath, isRecord, recordIdAt } from './issue.ts';
import type { ContentIssue, DataPath, IssueCode } from './issue.ts';
import { catalogFileSchema, chapterFileSchema, localeFileSchema, LOCALES, questionFileSchema } from './schema.ts';
import type { CatalogFile, ChapterFile, LocaleCode, LocaleFile, QuestionContent, QuestionFile } from './schema.ts';

export interface ContentFile {
  /** Relative to the data folder, with forward slashes. The name decides which schema applies. */
  readonly file: string;
  readonly data: unknown;
  /** The file exists but could not be parsed. The caller has already reported why. */
  readonly unreadable?: boolean;
}

export interface ContentBundle {
  readonly catalog: CatalogFile;
  readonly chapters: readonly ChapterFile[];
  readonly questions: readonly QuestionContent[];
  readonly locales: Readonly<Record<LocaleCode, LocaleFile['messages']>>;
  readonly warnings: readonly ContentIssue[];
}

const CATALOG_FILE = 'catalog.json';
const CHAPTER_FILE = /^chapters\/([^/]+)\.json$/;
const LOCALE_FILE = /^locales\/([^/]+)\.json$/;
const QUESTION_FILE = /^questions\/[^/]+\.json$/;
const WARNINGS: ReadonlySet<IssueCode> = new Set<IssueCode>([
  'fallback_used',
  'unused_translation',
  'unused_question',
]);
const { localeError } = viMessages();

/** With any of these the graph is not well defined, so walking it would only add noise. */
const GRAPH_BREAKING: ReadonlySet<IssueCode> = new Set<IssueCode>([
  'duplicate_id',
  'unknown_target',
  'cross_day_target',
  'day_sequence',
  'misplaced_end',
  'cycle',
]);

type Report = (code: IssueCode, path: DataPath, message: string, recordId?: string) => void;

interface Parsed<T> {
  readonly file: string;
  readonly data: unknown;
  readonly value: T;
  readonly report: Report;
}

function createReport(issues: ContentIssue[], file: string, data: unknown): Report {
  return (code, path, message, recordId) => {
    issues.push({
      severity: WARNINGS.has(code) ? 'warning' : 'error',
      code,
      file,
      path: formatPath(path),
      recordId: recordId ?? recordIdAt(data, path),
      message,
    });
  };
}

function isMissingWayOut(data: unknown, path: DataPath): boolean {
  const key = path.at(-1);
  if (key !== 'next' && key !== 'options' && key !== 'skillIds') {
    return false;
  }
  const value = path.reduce<unknown>(childOf, data);
  return value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0);
}

function parseFile<S extends z.ZodType>(
  schema: S,
  { file, data }: ContentFile,
  issues: ContentIssue[],
): Parsed<z.output<S>> | null {
  const report = createReport(issues, file, data);
  const result = schema.safeParse(data, { error: localeError });
  if (result.success) {
    return { file, data, value: result.data, report };
  }
  for (const issue of result.error.issues) {
    const path = issue.path.map((part) => (typeof part === 'number' ? part : String(part)));
    if (issue.code === 'unrecognized_keys') {
      for (const key of issue.keys) {
        report('unknown_key', [...path, key], `Khóa "${key}" không có trong schema`);
      }
    } else if (isMissingWayOut(data, path)) {
      report('dead_end', path, `Ngõ cụt: thiếu "${String(path.at(-1))}" nên không đi tiếp được`);
    } else {
      report('schema', path, issue.message);
    }
  }
  return null;
}

/** Works on raw data so that duplicates are found even in files that fail the schema. */
function checkDuplicateIds(files: readonly ContentFile[], issues: ContentIssue[]): void {
  const firstSeen = new Map<string, string>();
  for (const { file, data } of files) {
    const report = createReport(issues, file, data);
    const add = (value: unknown, path: DataPath) => {
      if (typeof value !== 'string') {
        return;
      }
      const first = firstSeen.get(value);
      if (first === undefined) {
        firstSeen.set(value, `${file} · ${formatPath(path)}`);
      } else {
        report('duplicate_id', path, `ID "${value}" đã dùng ở ${first}`, value);
      }
    };
    const walk = (value: unknown, path: DataPath) => {
      if (Array.isArray(value)) {
        value.forEach((item, index) => {
          walk(item, [...path, index]);
        });
      } else if (isRecord(value)) {
        for (const [key, child] of Object.entries(value)) {
          if (key === 'id') {
            add(child, [...path, key]);
          } else {
            walk(child, [...path, key]);
          }
        }
      }
    };
    walk(data, []);
    const flags = childOf(data, 'flags');
    if (Array.isArray(flags)) {
      flags.forEach((flag, index) => {
        add(flag, ['flags', index]);
      });
    }
  }
}

type TextCheck = (report: Report, key: string, path: DataPath) => void;

function createTextCheck(locales: readonly Parsed<LocaleFile>[], usedKeys: Set<string>): TextCheck {
  return (report, key, path) => {
    usedKeys.add(key);
    for (const { value } of locales) {
      if (!Object.hasOwn(value.messages, key)) {
        report('missing_translation', path, `Thiếu bản dịch ${value.locale} cho khóa "${key}"`);
      }
    }
  };
}

function checkCatalogText({ value, report }: Parsed<CatalogFile>, checkText: TextCheck): void {
  for (const group of ['companions', 'locations', 'enemies', 'skills', 'items', 'habits', 'objectives'] as const) {
    value[group].forEach(({ nameKey }, index) => {
      checkText(report, nameKey, [group, index, 'nameKey']);
    });
  }
  value.hints.forEach(({ textKey }, index) => {
    checkText(report, textKey, ['hints', index, 'textKey']);
  });
}

function checkQuestions({ value, report }: Parsed<QuestionFile>, catalog: CatalogFile | null): void {
  value.questions.forEach((question, index) => {
    const path = ['questions', index];
    const { level, objective, contexts, choices, correct } = question;
    const objectiveLevel = catalog?.objectives.find(({ id }) => id === objective)?.level;
    if (catalog && objectiveLevel === undefined) {
      report('unknown_reference', [...path, 'objective'], `Không có "${objective}" trong objectives của ${CATALOG_FILE}`);
    } else if (objectiveLevel !== undefined && objectiveLevel !== level) {
      report('wrong_level', [...path, 'level'], `Mục tiêu "${objective}" thuộc ${objectiveLevel}, câu này ghi ${level}`);
    }
    contexts.forEach((context, position) => {
      if (catalog && !catalog.contexts.some(({ id }) => id === context)) {
        report('unknown_reference', [...path, 'contexts', position], `Không có "${context}" trong contexts của ${CATALOG_FILE}`);
      }
    });

    const choiceIds = Object.keys(choices);
    const unknown = correct.find((choiceId) => !choiceIds.includes(choiceId));
    if (unknown !== undefined) {
      report('answer_key', [...path, 'correct'], `Đáp án đúng "${unknown}" không có trong choices`);
    }
    if (choiceIds.every((choiceId) => correct.includes(choiceId))) {
      report('answer_key', [...path, 'choices'], 'Cần ít nhất một đáp án sai');
    }
    const wordings = Object.values(choices).map((choice) => choice.toLowerCase());
    if (new Set(wordings).size < wordings.length) {
      report('answer_key', [...path, 'choices'], 'Hai đáp án có cùng nội dung');
    }
    if (question.type === 'picture_choice') {
      const drawn = Object.keys(question.pictures);
      if (drawn.length !== choiceIds.length || drawn.some((choiceId) => !choiceIds.includes(choiceId))) {
        report('answer_key', [...path, 'pictures'], 'Mỗi đáp án cần đúng một bức tranh');
      }
      const scenes = Object.values(question.pictures).map(({ object, place, anchor }) => `${object} ${place} ${anchor}`);
      if (new Set(scenes).size < scenes.length) {
        report('answer_key', [...path, 'pictures'], 'Hai đáp án có cùng bức tranh');
      }
    }
  });
}

/** Both directions: a prompt that nothing answers, and a question that no prompt can ask. */
function checkQuestionSupply(chapters: readonly Parsed<ChapterFile>[], files: readonly Parsed<QuestionFile>[]): void {
  const questions = files.flatMap(({ value }) => value.questions);
  const asked = new Set<string>();
  for (const { value: chapter, report } of chapters) {
    chapter.days.forEach((day, dayIndex) => {
      day.nodes.forEach((node, index) => {
        if ((node.kind !== 'english' && node.kind !== 'battle') || !node.opportunity) {
          return;
        }
        const { context, objectives } = node.opportunity;
        for (const level of ['A1', 'A2'] as const) {
          const matching = questions.filter(
            (question) => question.objective === objectives[level] && question.contexts.includes(context),
          );
          matching.forEach(({ id }) => asked.add(id));
          if (matching.length === 0) {
            report(
              'no_question',
              ['days', dayIndex, 'nodes', index, 'opportunity', 'objectives', level],
              `Không có câu hỏi nào cho "${objectives[level]}" trong "${context}"`,
            );
          }
        }
      });
    });
  }
  for (const { value, report } of files) {
    value.questions.forEach(({ id }, index) => {
      if (!asked.has(id)) {
        report('unused_question', ['questions', index], 'Không cơ hội nào hỏi tới câu này');
      }
    });
  }
}

function checkItemSources({ value, report }: Parsed<CatalogFile>, chapters: readonly Parsed<ChapterFile>[]): void {
  const granted = new Set(chapters.map(({ value: { rewards } }) => rewards.firstClearItemId));
  value.items.forEach(({ id, isStarter }, index) => {
    if (!isStarter && !granted.has(id)) {
      report('unreachable', ['items', index], 'Món không có sẵn và không chương nào trao');
    }
  });
}

/** `catalog` is null when that file is broken. Its references are then left unchecked. */
function checkReferences(
  { value: chapter, report }: Parsed<ChapterFile>,
  catalog: CatalogFile | null,
  checkText: TextCheck,
): void {
  const flags = new Set(chapter.flags);
  const pools = new Set(chapter.pools.map(({ id }) => id));

  const checkFlag = (flagId: string, path: DataPath) => {
    if (!flags.has(flagId)) {
      report('unknown_reference', path, `Cờ "${flagId}" chưa khai báo trong flags`);
    }
  };
  const checkRecord = (
    group: 'companions' | 'locations' | 'enemies' | 'items' | 'hints' | 'contexts',
    id: string,
    path: DataPath,
  ) => {
    if (catalog && !catalog[group].some((record) => record.id === id)) {
      report('unknown_reference', path, `Không có "${id}" trong ${group} của ${CATALOG_FILE}`);
    }
  };
  const checkSkill = (id: string, slot: 'main' | 'support', path: DataPath) => {
    if (!catalog) {
      return;
    }
    const skill = catalog.skills.find((record) => record.id === id);
    if (!skill) {
      report('unknown_reference', path, `Không có "${id}" trong skills của ${CATALOG_FILE}`);
    } else if (skill.slot !== slot) {
      report('wrong_skill_slot', path, `Kỹ năng "${id}" thuộc ô ${skill.slot}, chỗ này cần ${slot}`);
    }
  };
  const checkCondition = (when: FlagCondition | undefined, path: DataPath) => {
    when?.allFlags.forEach((flag, index) => {
      checkFlag(flag, [...path, 'allFlags', index]);
    });
    when?.noneFlags.forEach((flag, index) => {
      checkFlag(flag, [...path, 'noneFlags', index]);
    });
  };
  const checkEffects = (effects: readonly Effect[], path: DataPath) => {
    effects.forEach((effect, index) => {
      const at = [...path, index];
      if (effect.type === 'set_flag') {
        checkFlag(effect.flagId, [...at, 'flagId']);
      } else if (effect.type === 'add_friendship') {
        checkRecord('companions', effect.companionId, [...at, 'companionId']);
      } else if (effect.type === 'reveal_hint') {
        checkRecord('hints', effect.hintId, [...at, 'hintId']);
      }
    });
  };
  const checkOptions = (options: readonly EventOption[], path: DataPath) => {
    options.forEach((option, index) => {
      const at = [...path, index];
      checkText(report, option.labelKey, [...at, 'labelKey']);
      checkText(report, option.resultKey, [...at, 'resultKey']);
      checkCondition(option.when, [...at, 'when']);
      checkEffects(option.effects, [...at, 'effects']);
    });
  };
  const checkOpportunity = ({ context, objectives }: EnglishOpportunity, path: DataPath) => {
    checkRecord('contexts', context, [...path, 'context']);
    for (const level of ['A1', 'A2'] as const) {
      const id = objectives[level];
      const at = [...path, 'objectives', level];
      const objective = catalog?.objectives.find((record) => record.id === id);
      if (catalog && !objective) {
        report('unknown_reference', at, `Không có "${id}" trong objectives của ${CATALOG_FILE}`);
      } else if (objective && objective.level !== level) {
        report('wrong_level', at, `Mục tiêu "${id}" thuộc ${objective.level}, chỗ này cần ${level}`);
      }
    }
  };
  const checkCard = (card: EventCard, path: DataPath) => {
    checkRecord('locations', card.locationId, [...path, 'locationId']);
    checkCondition(card.when, [...path, 'when']);
    checkText(report, card.textKey, [...path, 'textKey']);
    checkOptions(card.options, [...path, 'options']);
  };
  const checkNode = (node: DayNode, path: DataPath) => {
    if (node.kind !== 'draw' && node.kind !== 'battle') {
      checkText(report, node.textKey, [...path, 'textKey']);
    }
    switch (node.kind) {
      case 'story':
        node.variants.forEach((variant, index) => {
          checkCondition(variant.when, [...path, 'variants', index, 'when']);
          checkText(report, variant.textKey, [...path, 'variants', index, 'textKey']);
        });
        checkEffects(node.effects, [...path, 'effects']);
        break;
      case 'choice':
        checkOptions(node.options, [...path, 'options']);
        break;
      case 'draw':
        if (!pools.has(node.poolId)) {
          report('unknown_target', [...path, 'poolId'], `Không có nhóm thẻ "${node.poolId}"`);
        }
        break;
      case 'english':
        checkOpportunity(node.opportunity, [...path, 'opportunity']);
        checkEffects(node.onCorrect, [...path, 'onCorrect']);
        break;
      case 'battle':
        checkRecord('enemies', node.enemyId, [...path, 'enemyId']);
        if (node.opportunity) {
          checkOpportunity(node.opportunity, [...path, 'opportunity']);
          const enemy = catalog?.enemies.find(({ id }) => id === node.enemyId);
          if (enemy && !enemy.secondPhase) {
            report('no_armor_to_break', [...path, 'opportunity'], `"${enemy.id}" không có giáp nên trả lời đúng không được gì`);
          }
        }
        break;
      case 'skill_pick':
        node.skillIds.forEach((id, index) => {
          checkSkill(id, 'main', [...path, 'skillIds', index]);
        });
        break;
      case 'end_day':
      case 'end_chapter':
        break;
    }
  };

  checkText(report, chapter.titleKey, ['titleKey']);
  chapter.requiredFlags.forEach((flag, index) => {
    checkFlag(flag, ['requiredFlags', index]);
  });
  chapter.xpRules.supportSkillIds.forEach((id, index) => {
    checkSkill(id, 'support', ['xpRules', 'supportSkillIds', index]);
  });
  if (chapter.rewards.firstClearItemId !== undefined) {
    checkRecord('items', chapter.rewards.firstClearItemId, ['rewards', 'firstClearItemId']);
  }
  chapter.pools.forEach((pool, poolIndex) => {
    pool.cards.forEach((card, index) => {
      checkCard(card, ['pools', poolIndex, 'cards', index]);
    });
    checkCard(pool.fallback, ['pools', poolIndex, 'fallback']);
    checkFallback(pool, poolIndex, report);
  });
  chapter.days.forEach((day, dayIndex) => {
    checkText(report, day.titleKey, ['days', dayIndex, 'titleKey']);
    checkRecord('locations', day.locationId, ['days', dayIndex, 'locationId']);
    day.nodes.forEach((node, index) => {
      checkNode(node, ['days', dayIndex, 'nodes', index]);
    });
  });
}

function checkFallback({ fallback }: CardPool, poolIndex: number, report: Report): void {
  const isFree = (when: FlagCondition | undefined) =>
    !when || (when.allFlags.length === 0 && when.noneFlags.length === 0);
  const path = ['pools', poolIndex, 'fallback'];
  if (!isFree(fallback.when)) {
    report('fallback_conditional', [...path, 'when'], 'Thẻ dự phòng không được có điều kiện');
  }
  if (!fallback.options.some(({ when }) => isFree(when))) {
    report('fallback_conditional', [...path, 'options'], 'Thẻ dự phòng cần ít nhất một lựa chọn không điều kiện');
  }
}

/** Every jump out of a node, with the path of the field that names it. */
function jumpsOf(node: DayNode): { readonly next: string; readonly path: DataPath }[] {
  if (node.kind === 'choice') {
    return node.options.map(({ next }, index) => ({ next, path: ['options', index, 'next'] }));
  }
  return node.kind === 'end_day' || node.kind === 'end_chapter' ? [] : [{ next: node.next, path: ['next'] }];
}

function checkGraph({ value: chapter, report }: Parsed<ChapterFile>): void {
  const dayOfNode = new Map(chapter.days.flatMap((day) => day.nodes.map((node) => [node.id, day.id] as const)));

  if (chapter.days.length !== chapter.dayCount) {
    report('day_sequence', ['dayCount'], `dayCount là ${String(chapter.dayCount)} nhưng có ${String(chapter.days.length)} ngày`);
  }
  chapter.days.forEach((day, dayIndex) => {
    const dayPath = ['days', dayIndex];
    const checkTarget = (target: string, path: DataPath) => {
      const owner = dayOfNode.get(target);
      if (owner === undefined) {
        report('unknown_target', path, `Đích "${target}" không tồn tại`);
      } else if (owner !== day.id) {
        report('cross_day_target', path, `Đích "${target}" nằm ở ngày khác (${owner}). Sang ngày bằng end_day`);
      }
    };

    if (day.day !== dayIndex + 1) {
      report('day_sequence', [...dayPath, 'day'], `Ngày phải liên tục từ 1, chỗ này cần ${String(dayIndex + 1)}`);
    }
    checkTarget(day.entry, [...dayPath, 'entry']);
    const isLastDay = dayIndex === chapter.days.length - 1;
    day.nodes.forEach((node, index) => {
      const nodePath = [...dayPath, 'nodes', index];
      if (!node.id.startsWith(`${day.id}.`)) {
        report('id_prefix', [...nodePath, 'id'], `ID node phải bắt đầu bằng "${day.id}."`);
      }
      if (node.kind === 'end_day' && isLastDay) {
        report('misplaced_end', [...nodePath, 'kind'], 'Ngày cuối phải kết bằng end_chapter');
      }
      if (node.kind === 'end_chapter' && !isLastDay) {
        report('misplaced_end', [...nodePath, 'kind'], 'end_chapter chỉ được đặt ở ngày cuối');
      }
      for (const { next, path } of jumpsOf(node)) {
        checkTarget(next, [...nodePath, ...path]);
      }
    });
    checkCycles(day, dayPath, report);
  });
}

function checkCycles(day: DayDefinition, dayPath: DataPath, report: Report): void {
  const indexes = new Map(day.nodes.map((node, index) => [node.id, index]));
  const done = new Set<string>();
  const trail: string[] = [];

  const walk = (nodeId: string) => {
    const index = indexes.get(nodeId);
    const node = index === undefined ? undefined : day.nodes[index];
    if (index === undefined || !node || done.has(nodeId)) {
      return;
    }
    trail.push(nodeId);
    for (const { next, path } of jumpsOf(node)) {
      const start = trail.indexOf(next);
      if (start >= 0) {
        const loop = [...trail.slice(start), next].join(' → ');
        report('cycle', [...dayPath, 'nodes', index, ...path], `Vòng lặp trong ngày: ${loop}`);
      } else {
        walk(next);
      }
    }
    trail.pop();
    done.add(nodeId);
  };
  for (const { id } of day.nodes) {
    walk(id);
  }
}

function checkRoutes({ value: chapter, report }: Parsed<ChapterFile>): void {
  const exploration = exploreChapter(chapter);
  const { reachedIds, reachedTextKeys } = exploration;
  const paths = new Map<string, DataPath>([[chapter.id, []]]);
  chapter.requiredFlags.forEach((flag, index) => paths.set(flag, ['requiredFlags', index]));
  const unreachable: (() => void)[] = [];

  /** Returns whether the record is reached, so that callers do not also report its children. */
  const visit = (id: string, path: DataPath, label: string): boolean => {
    paths.set(id, path);
    if (reachedIds.has(id)) {
      return true;
    }
    unreachable.push(() => {
      report('unreachable', path, `${label} không bao giờ tới được`, id);
    });
    return false;
  };
  const visitOptions = (options: readonly EventOption[], path: DataPath) => {
    options.forEach((option, index) => visit(option.id, [...path, index], 'Lựa chọn'));
  };

  chapter.days.forEach((day, dayIndex) => {
    day.nodes.forEach((node, index) => {
      const path = ['days', dayIndex, 'nodes', index];
      if (!visit(node.id, path, 'Node')) {
        return;
      }
      if (node.kind === 'choice') {
        visitOptions(node.options, [...path, 'options']);
      } else if (node.kind === 'story') {
        node.variants.forEach(({ textKey }, variantIndex) => {
          if (!reachedTextKeys.has(textKey)) {
            unreachable.push(() => {
              report('unreachable', [...path, 'variants', variantIndex], `Lời thoại "${textKey}" không bao giờ hiện`);
            });
          }
        });
      }
    });
  });
  chapter.pools.forEach((pool, poolIndex) => {
    pool.cards.forEach((card, index) => {
      const path = ['pools', poolIndex, 'cards', index];
      if (visit(card.id, path, 'Thẻ')) {
        visitOptions(card.options, [...path, 'options']);
      }
    });
    // A fallback that is never needed is the healthy case.
    paths.set(pool.fallback.id, ['pools', poolIndex, 'fallback']);
  });

  for (const { code, recordId, message } of exploration.issues) {
    report(code, paths.get(recordId) ?? [], message, recordId);
  }
  // After a dead end or an aborted walk, "unreachable" would only repeat the same cause.
  if (!exploration.issues.some(({ code }) => code === 'dead_end' || code === 'too_many_states')) {
    for (const send of unreachable) {
      send();
    }
  }
}

function checkFileSet(files: readonly ContentFile[], issues: ContentIssue[]): void {
  const names = new Set(files.map(({ file }) => file));
  const requireFile = (file: string, isPresent: boolean, message: string) => {
    if (!isPresent) {
      createReport(issues, file, null)('missing_file', [], message);
    }
  };
  requireFile(CATALOG_FILE, names.has(CATALOG_FILE), 'Thiếu file danh mục');
  for (const locale of LOCALES) {
    const file = `locales/${locale}.json`;
    requireFile(file, names.has(file), `Thiếu file bản dịch ${locale}`);
  }
  requireFile('chapters', [...names].some((name) => CHAPTER_FILE.test(name)), 'Không có chương nào');
}

/** Checks everything it can and returns all problems, not only the first one. */
export function validateContent(files: readonly ContentFile[]): Result<ContentBundle, readonly ContentIssue[]> {
  const issues: ContentIssue[] = [];
  const readable = files.filter(({ unreadable }) => unreadable !== true);
  let catalog: Parsed<CatalogFile> | null = null;
  const chapters: Parsed<ChapterFile>[] = [];
  const locales: Parsed<LocaleFile>[] = [];
  const questions: Parsed<QuestionFile>[] = [];

  checkFileSet(files, issues);
  for (const file of readable) {
    const chapterName = CHAPTER_FILE.exec(file.file)?.[1];
    const localeName = LOCALE_FILE.exec(file.file)?.[1];
    if (file.file === CATALOG_FILE) {
      catalog = parseFile(catalogFileSchema, file, issues);
    } else if (chapterName !== undefined) {
      const chapter = parseFile(chapterFileSchema, file, issues);
      if (chapter) {
        chapters.push(chapter);
        if (chapter.value.id !== chapterName) {
          chapter.report('file_name_mismatch', ['id'], `Tên file phải là ${chapter.value.id}.json`);
        }
      }
    } else if (localeName !== undefined) {
      const locale = parseFile(localeFileSchema, file, issues);
      if (locale) {
        locales.push(locale);
        if (locale.value.locale !== localeName) {
          locale.report('file_name_mismatch', ['locale'], `Tên file phải là ${locale.value.locale}.json`);
        }
      }
    } else if (QUESTION_FILE.test(file.file)) {
      const parsed = parseFile(questionFileSchema, file, issues);
      if (parsed) {
        questions.push(parsed);
      }
    } else {
      createReport(issues, file.file, null)(
        'unexpected_file',
        [],
        'File không thuộc catalog, chapters, questions hoặc locales',
      );
    }
  }
  checkDuplicateIds(
    readable.filter(({ file }) => !LOCALE_FILE.test(file)),
    issues,
  );

  const usedKeys = new Set<string>();
  const checkText = createTextCheck(locales, usedKeys);
  if (catalog) {
    checkCatalogText(catalog, checkText);
  }
  for (const chapter of chapters) {
    if (catalog && chapter.value.contentVersion !== catalog.value.contentVersion) {
      chapter.report('content_version_mismatch', ['contentVersion'], `Khác contentVersion của ${CATALOG_FILE}`);
    }
    checkReferences(chapter, catalog?.value ?? null, checkText);
    checkGraph(chapter);
    if (!issues.some(({ file, code }) => file === chapter.file && GRAPH_BREAKING.has(code))) {
      checkRoutes(chapter);
    }
  }
  for (const file of questions) {
    if (catalog && file.value.contentVersion !== catalog.value.contentVersion) {
      file.report('content_version_mismatch', ['contentVersion'], `Khác contentVersion của ${CATALOG_FILE}`);
    }
    checkQuestions(file, catalog?.value ?? null);
  }
  const wasRead = (name: RegExp, count: number) => files.filter(({ file }) => name.test(file)).length === count;
  // A wrong reference would be reported again for every question that it cuts off.
  const areLinked = !issues.some(({ code }) => code === 'unknown_reference' || code === 'wrong_level');
  if (areLinked && wasRead(QUESTION_FILE, questions.length) && wasRead(CHAPTER_FILE, chapters.length)) {
    checkQuestionSupply(chapters, questions);
  }
  if (catalog && areLinked && chapters.length > 0 && wasRead(CHAPTER_FILE, chapters.length)) {
    checkItemSources(catalog, chapters);
  }
  // Unused keys are only certain once every file that can use them was read.
  if (catalog && wasRead(CHAPTER_FILE, chapters.length)) {
    for (const { value, report } of locales) {
      for (const key of Object.keys(value.messages)) {
        if (!usedKeys.has(key)) {
          report('unused_translation', ['messages', key], 'Không nơi nào dùng khóa dịch này');
        }
      }
    }
  }

  const messagesOf = (code: LocaleCode) => locales.find(({ value }) => value.locale === code)?.value.messages;
  const vi = messagesOf('vi');
  const en = messagesOf('en');
  if (!catalog || !vi || !en || files.some(({ unreadable }) => unreadable) || issues.some(({ severity }) => severity === 'error')) {
    return err(issues);
  }
  return ok({
    catalog: catalog.value,
    chapters: chapters.map(({ value }) => value),
    questions: questions.flatMap(({ value }) => value.questions),
    locales: { vi, en },
    warnings: issues,
  });
}
