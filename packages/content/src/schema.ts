import { GEAR_SLOTS } from '@mkt/core';
import type { ChapterDefinition, CombatData, GearData } from '@mkt/core';
import { z } from 'zod';

export const SCHEMA_VERSION = 4;
export const LOCALES = ['vi', 'en'] as const;
export type LocaleCode = (typeof LOCALES)[number];

const id = z
  .string()
  .regex(/^[a-z][a-z0-9_]*(\.[a-z0-9_]+)*$/, 'ID phải là chữ thường, phân cấp bằng dấu chấm, ví dụ c3.d08.activity');
const count = z.int().nonnegative();
const positive = z.int().positive();
const percent = z.int().min(1).max(100);
const schemaVersion = z.literal(SCHEMA_VERSION);
const contentVersion = z.string().regex(/^\d+\.\d+\.\d+$/, 'contentVersion phải có dạng 0.1.0');

const isUnique = (values: readonly string[]) => new Set(values).size === values.length;
const isAscending = (values: readonly number[]) =>
  values.every((value, index) => index === 0 || value > (values[index - 1] ?? value));
const uniqueIds = z.array(id).refine(isUnique, 'Danh sách có ID lặp lại');

const condition = z.strictObject({ allFlags: z.array(id), noneFlags: z.array(id) });

const effect = z.discriminatedUnion(
  'type',
  [
    z.strictObject({ type: z.literal('set_flag'), flagId: id }),
    z.strictObject({ type: z.literal('add_xp'), amount: count }),
    z.strictObject({ type: z.literal('heal'), amount: count }),
    z.strictObject({ type: z.literal('add_friendship'), companionId: id, amount: count }),
    z.strictObject({ type: z.literal('reveal_hint'), hintId: id }),
  ],
  { error: 'Loại hiệu ứng không được hỗ trợ' },
);
const effects = z.array(effect);

const eventOption = z.strictObject({
  id,
  labelKey: id,
  resultKey: id,
  when: condition.optional(),
  effects,
});

const opportunity = z.strictObject({
  id,
  context: id,
  objectives: z.strictObject({ A1: id, A2: id }),
});

const dayNode = z.discriminatedUnion(
  'kind',
  [
    z.strictObject({
      id,
      kind: z.literal('story'),
      textKey: id,
      variants: z.array(z.strictObject({ when: condition, textKey: id })),
      effects,
      next: id,
    }),
    z.strictObject({
      id,
      kind: z.literal('choice'),
      textKey: id,
      options: z.array(eventOption.extend({ next: id })).min(1),
    }),
    z.strictObject({ id, kind: z.literal('draw'), poolId: id, next: id }),
    z.strictObject({ id, kind: z.literal('english'), textKey: id, opportunity, onCorrect: effects, next: id }),
    z.strictObject({ id, kind: z.literal('battle'), enemyId: id, opportunity: opportunity.optional(), next: id }),
    z.strictObject({ id, kind: z.literal('skill_pick'), textKey: id, skillIds: uniqueIds.min(1), next: id }),
    z.strictObject({ id, kind: z.literal('end_day'), textKey: id }),
    z.strictObject({ id, kind: z.literal('end_chapter'), textKey: id }),
  ],
  { error: 'Loại node không được hỗ trợ' },
);

const day = z.strictObject({
  id,
  day: z.int().positive(),
  titleKey: id,
  locationId: id,
  entry: id,
  nodes: z.array(dayNode).min(1),
});

const eventCard = z.strictObject({
  id,
  locationId: id,
  weight: z.number().positive(),
  when: condition.optional(),
  textKey: id,
  options: z.array(eventOption).min(1),
});

export const chapterFileSchema = z.strictObject({
  schemaVersion,
  contentVersion,
  status: z.enum(['draft', 'approved']),
  id,
  titleKey: id,
  dayCount: z.int().positive(),
  baseStats: z.strictObject({ maxHp: positive, attack: positive, critPercent: percent }),
  flags: z.array(id),
  requiredFlags: uniqueIds,
  xpRules: z.strictObject({
    perDay: count,
    supportCardAt: z.array(z.int().positive()).refine(isAscending, 'Các mốc EXP phải tăng dần'),
    rerollAt: z.int().positive(),
    supportSkillIds: uniqueIds.min(1),
  }),
  rewards: z.strictObject({
    firstClearCoins: count,
    replayCoins: count,
    firstClearItemId: id.optional(),
  }),
  pools: z.array(z.strictObject({ id, cards: z.array(eventCard).min(1), fallback: eventCard })),
  days: z.array(day).min(1),
}) satisfies z.ZodType<ChapterDefinition>;

const combatEffects = z.array(
  z.discriminatedUnion(
    'type',
    [
      z.strictObject({ type: z.literal('extra_hit'), every: positive, powerPercent: percent }),
      z.strictObject({ type: z.literal('reduce_damage'), percent }),
      z.strictObject({ type: z.literal('counter'), every: positive, damage: positive }),
      z.strictObject({ type: z.literal('add_crit'), percent }),
      z.strictObject({ type: z.literal('add_attack'), amount: positive }),
      z.strictObject({ type: z.literal('increase_attack'), percent }),
      z.strictObject({ type: z.literal('heal_at_battle_start'), amount: positive }),
      z.strictObject({ type: z.literal('heal_at_turn_start'), every: positive, amount: positive }),
    ],
    { error: 'Loại hiệu ứng chiến đấu không được hỗ trợ' },
  ),
);

const enemy = z
  .strictObject({
    id,
    nameKey: id,
    tier: z.enum(['normal', 'miniboss', 'boss']),
    hp: positive,
    damage: positive,
    turnLimit: positive.nullable(),
    heavyHit: z.strictObject({ every: positive, bonusDamage: positive }).optional(),
    shield: z.strictObject({ turn: positive, amount: positive }).optional(),
    secondPhase: z.strictObject({ atHp: positive, armor: positive, armorBreakHits: positive }).optional(),
  })
  .refine(({ hp, secondPhase }) => !secondPhase || secondPhase.atHp < hp, {
    path: ['secondPhase', 'atHp'],
    error: 'Mốc chuyển pha phải nhỏ hơn HP của đối thủ',
  });

const statBonus = z
  .strictObject({ maxHp: positive.optional(), attack: positive.optional(), critPercent: percent.optional() })
  .refine((bonus) => Object.keys(bonus).length > 0, 'Cần ít nhất một chỉ số');

export const catalogFileSchema = z.strictObject({
  schemaVersion,
  contentVersion,
  companions: z.array(z.strictObject({ id, nameKey: id, combatEffects })),
  locations: z.array(z.strictObject({ id, nameKey: id })),
  enemies: z.array(enemy),
  skills: z.array(
    z.strictObject({
      id,
      nameKey: id,
      slot: z.enum(['main', 'support']),
      combatEffects,
      /** Lets its holder open the hint of an English question. */
      givesHint: z.literal(true).optional(),
    }),
  ),
  items: z.array(
    z.strictObject({
      id,
      nameKey: id,
      slot: z.enum(GEAR_SLOTS),
      isStarter: z.boolean(),
      bonus: statBonus,
      bonusPerLevel: statBonus,
    }),
  ),
  upgradePrices: z.array(positive),
  habitPrice: positive,
  habits: z.array(z.strictObject({ id, nameKey: id, bonus: statBonus })),
  hints: z.array(z.strictObject({ id, textKey: id })),
  /** Situations that match English prompts to questions. Never shown to the player. */
  contexts: z.array(z.strictObject({ id })),
  objectives: z.array(z.strictObject({ id, nameKey: id, level: z.enum(['A1', 'A2']) })),
}) satisfies z.ZodType<CombatData & GearData>;

const text = z.string().trim().min(1);
/** Keys are the IDs that are saved, so they stay when the wording or the order changes. */
const choiceId = z.string().regex(/^v\d+$/, 'ID đáp án phải có dạng v1, v2');

const picture = z.strictObject({
  object: z.enum(['pencil', 'ruler', 'book', 'pencil_case']),
  place: z.enum(['on', 'under', 'in', 'beside']),
  anchor: z.enum(['desk', 'chair', 'bag', 'box']),
});

/** Teaching content only. What a right answer gives is set by the chapter, never here. */
const questionBase = z.strictObject({
  id,
  /** Raise it with every change of wording, so that answers to the old one can be told apart. */
  rev: positive,
  level: z.enum(['A1', 'A2']),
  objective: id,
  contexts: uniqueIds.min(1),
  /** What to do or to find out. Vietnamese, like every instruction. */
  askVi: text,
  /** Pictures keep a wording too, for screen readers and for the explanation. */
  choices: z.record(choiceId, text),
  choicesLang: z.enum(['vi', 'en']),
  correct: z.array(choiceId).min(1),
  hintVi: text,
  explainVi: text,
  reviewExample: text,
  source: z.literal('original'),
  status: z.enum(['draft', 'approved']),
});

const question = z.discriminatedUnion(
  'type',
  [
    questionBase.extend({ type: z.literal('single_choice'), text }),
    questionBase.extend({ type: z.literal('picture_choice'), text, pictures: z.record(choiceId, picture) }),
    /** Played from `public/audio/<audio.id>.mp3`. The transcript replaces it when there is no sound. */
    questionBase.extend({ type: z.literal('listening'), audio: z.strictObject({ id, transcript: text }) }),
  ],
  { error: 'Dạng câu hỏi không được hỗ trợ' },
);

export const questionFileSchema = z.strictObject({
  schemaVersion,
  contentVersion,
  questions: z.array(question).min(1),
});

export const localeFileSchema =z.strictObject({
  schemaVersion,
  locale: z.enum(LOCALES),
  messages: z.record(id, z.string().trim().min(1)),
});

export type ChapterFile = z.infer<typeof chapterFileSchema>;
export type CatalogFile = z.infer<typeof catalogFileSchema>;
export type QuestionFile = z.infer<typeof questionFileSchema>;
export type QuestionContent = QuestionFile['questions'][number];
export type QuestionPicture = z.infer<typeof picture>;
export type LocaleFile =z.infer<typeof localeFileSchema>;
