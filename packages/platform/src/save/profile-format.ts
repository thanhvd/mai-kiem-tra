import { BODY_IDS, findProfileProblem, HAIR_IDS, SHIRT_IDS } from '@mkt/core';
import type { ProfileState } from '@mkt/core';
import { z } from 'zod';
import type { SnapshotFormat } from './snapshot-store.ts';

/*
 * The saved shape of a profile. Any change here needs a new version and a migration.
 * Only shape and ranges: what the values mean to each other is checked by core.
 */

const id = z.string().min(1);
const ids = z.array(id);
const integer = z.int();
const count = z.int().nonnegative();
const positive = z.int().positive();
const time = z.number();
const rng = z.strictObject({ state: z.uint32(), step: count });
const level = z.enum(['A1', 'A2']);
const runResult = z.enum(['won', 'lost', 'abandoned']);

const effect = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('set_flag'), flagId: id }),
  z.strictObject({ type: z.literal('add_xp'), amount: count }),
  z.strictObject({ type: z.literal('heal'), amount: count }),
  z.strictObject({ type: z.literal('add_friendship'), companionId: id, amount: count }),
  z.strictObject({ type: z.literal('reveal_hint'), hintId: id }),
]);

const grant = z.strictObject({
  operationId: id,
  kind: z.enum(['first_clear', 'replay_clear', 'defeat']),
  coins: count,
  itemId: id.nullable(),
});

const help = z.enum(['hint', 'transcript']);
const question = z.strictObject({ questionId: id, level, choiceOrder: ids.min(1), helps: z.array(help) });

const battle = z.strictObject({
  enemyId: id,
  turn: count,
  turnLimit: positive.nullable(),
  enemyHp: count,
  enemyPhase: z.literal([1, 2]),
  shield: count,
  armorBreakHits: count,
});

const phase = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('support_pick'), threshold: count, offeredSkillIds: ids }),
  z.strictObject({ kind: z.literal('support_swap'), offeredSkillIds: ids }),
  z.strictObject({ kind: z.literal('story'), nodeId: id, textKey: id }),
  z.strictObject({ kind: z.literal('choice'), nodeId: id }),
  z.strictObject({ kind: z.literal('card'), nodeId: id, poolId: id, cardId: id }),
  z.strictObject({ kind: z.literal('english'), nodeId: id, opportunityId: id, question: question.nullable() }),
  z.strictObject({
    kind: z.literal('battle'),
    nodeId: id,
    battle,
    opportunityId: id.nullable(),
    question: question.nullable(),
  }),
  z.strictObject({ kind: z.literal('revive'), nodeId: id, battle, opportunityId: id.nullable() }),
  z.strictObject({ kind: z.literal('skill_pick'), nodeId: id, offeredSkillIds: ids }),
  z.strictObject({ kind: z.literal('end_day'), nodeId: id }),
  z.strictObject({ kind: z.literal('end_chapter'), nodeId: id }),
  z.strictObject({ kind: z.literal('finished'), result: runResult }),
]);

const action = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('continue') }),
  z.strictObject({ type: z.literal('choose_option'), optionId: id }),
  z.strictObject({ type: z.literal('open_question'), level }),
  z.strictObject({ type: z.literal('answer_question'), choiceId: id }),
  z.strictObject({ type: z.literal('open_help'), help }),
  z.strictObject({ type: z.literal('skip_question') }),
  z.strictObject({ type: z.literal('play_battle_turn') }),
  z.strictObject({ type: z.literal('revive') }),
  z.strictObject({ type: z.literal('accept_defeat') }),
  z.strictObject({ type: z.literal('abandon_run') }),
  z.strictObject({ type: z.literal('pick_skill'), skillId: id }),
  z.strictObject({ type: z.literal('swap_support'), removeSkillId: id, addSkillId: id }),
  z.strictObject({ type: z.literal('keep_support') }),
]);

const event = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('run_started'), chapterId: id }),
  z.strictObject({ type: z.literal('day_started'), day: positive }),
  z.strictObject({ type: z.literal('story_shown'), nodeId: id, textKey: id }),
  z.strictObject({ type: z.literal('card_drawn'), cardId: id, isFallback: z.boolean() }),
  z.strictObject({ type: z.literal('option_chosen'), optionId: id, resultKey: id }),
  z.strictObject({ type: z.literal('effect_applied'), effect }),
  z.strictObject({ type: z.literal('question_opened'), opportunityId: id, questionId: id }),
  z.strictObject({ type: z.literal('question_help_opened'), questionId: id, help }),
  z.strictObject({ type: z.literal('question_answered'),questionId: id, choiceId: id, correct: z.boolean() }),
  z.strictObject({ type: z.literal('question_skipped'), opportunityId: id }),
  z.strictObject({ type: z.literal('battle_started'), enemyId: id }),
  z.strictObject({ type: z.literal('battle_turn_started'), turn: positive }),
  z.strictObject({ type: z.literal('student_healed'), sourceId: id, amount: count, hp: count }),
  z.strictObject({ type: z.literal('enemy_shielded'), shield: count }),
  z.strictObject({
    type: z.literal('enemy_damaged'),
    by: z.enum(['main_hit', 'extra_hit', 'counter']),
    damage: count,
    absorbed: count,
    critical: z.boolean(),
    brokeArmor: z.boolean(),
    enemyHp: count,
  }),
  z.strictObject({ type: z.literal('enemy_phase_changed'), armor: count }),
  z.strictObject({ type: z.literal('student_damaged'), damage: count, heavy: z.boolean(), hp: count }),
  z.strictObject({ type: z.literal('battle_turn_played'), turn: positive, enemyHp: count, hp: count }),
  z.strictObject({ type: z.literal('armor_break_gained'), hits: count }),
  z.strictObject({ type: z.literal('revive_offered') }),
  z.strictObject({ type: z.literal('student_revived'), hp: count }),
  z.strictObject({
    type: z.literal('battle_ended'),
    enemyId: id,
    outcome: z.enum(['won', 'exhausted', 'out_of_turns']),
  }),
  z.strictObject({ type: z.literal('skills_offered'), skillIds: ids }),
  z.strictObject({ type: z.literal('skill_gained'), skillId: id }),
  z.strictObject({ type: z.literal('skill_removed'), skillId: id }),
  z.strictObject({ type: z.literal('day_ended'), day: positive, xpGained: count }),
  z.strictObject({ type: z.literal('reward_granted'), grant }),
  z.strictObject({ type: z.literal('run_finished'), result: runResult }),
]);

const run = z.strictObject({
  runId: id,
  chapterId: id,
  contentVersion: id,
  rulesVersion: positive,
  seed: z.uint32(),
  firstClear: z.boolean(),
  companionId: id.nullable(),
  revision: count,
  rng: z.strictObject({ events: rng, battle: rng, question: rng }),
  day: positive,
  phase,
  hp: count,
  maxHp: positive,
  attack: positive,
  critPercent: z.int().min(0).max(100),
  revived: z.boolean(),
  xp: count,
  flags: ids,
  hintIds: ids,
  friendship: z.record(id, count),
  recentCardIds: ids,
  mainSkillIds: ids,
  supportSkillIds: ids,
  claimedSupportThresholds: z.array(count),
  supportSwapUsed: z.boolean(),
  reward: grant.nullable(),
  journal: z.array(
    z.strictObject({
      revision: count,
      commandId: id,
      day: positive,
      action: action.nullable(),
      events: z.array(event),
    }),
  ),
  startedAt: time,
  updatedAt: time,
});

const student = z.strictObject({
  name: id,
  look: z.strictObject({ bodyId: z.enum(BODY_IDS), hairId: z.enum(HAIR_IDS), shirtId: z.enum(SHIRT_IDS) }),
  level,
});

const profileSchema = z.strictObject({
  profileId: id,
  student,
  lastEditId: id.nullable(),
  equipped: z.strictObject({ pen: id.nullable(), tool: id.nullable(), shoes: id.nullable() }),
  habitId: id.nullable(),
  lastGearId: id.nullable(),
  revision: count,
  coins: count,
  ledger: z.array(
    z.strictObject({
      operationId: id,
      kind: z.enum([...grant.shape.kind.options, 'upgrade', 'habit']),
      delta: integer,
      itemId: id.nullable(),
      sourceId: id,
      createdAt: time,
    }),
  ),
  attempts: z.array(
    z.strictObject({
      runId: id,
      opportunityId: id,
      questionId: id,
      questionRev: integer.min(1),
      objectiveId: id,
      level,
      choiceId: id,
      correct: z.boolean(),
      helps: z.array(help),
      answeredAt: time,
    }),
  ),
  run: run.nullable(),
}) satisfies z.ZodType<ProfileState>;

type Mutable<T> = { -readonly [K in keyof T]: Mutable<T[K]> };
type Covered<Saved, State extends Saved> = State;
/**
 * The other half of `satisfies` above: does not compile when core can produce something, such as a
 * new event, action, phase or required field, that the schema would refuse. It misses new optional
 * fields and number ranges.
 */
export type SavedProfile = Covered<z.infer<typeof profileSchema>, Mutable<ProfileState>>;

export const PROFILE_FORMAT: SnapshotFormat<ProfileState> = {
  version: 5,
  migrations: {
    /** T10 adds the answered questions. Version 1 had no question bank, so there is nothing to carry over. */
    1: (data) => ({ ...(data as object), attempts: [] }),
    /**
     * T11 adds abandoned runs. Nothing changes in an older save. The number keeps the older game from
     * taking a new save for a broken one and going on from the snapshot before it.
     */
    2: (data) => data,
    /**
     * T13 adds the student. Until then everybody played as Minh. Written out here, because the
     * default of new profiles may change and what older saves looked like may not.
     */
    3: (data) => ({
      ...(data as object),
      student: {
        name: 'Minh',
        look: { bodyId: 'body.boy', hairId: 'hair.spiky', shirtId: 'shirt.uniform' },
        level: 'A1',
      },
      lastEditId: null,
    }),
    /** T14 adds gear. Nothing is worn at first, also not a pencil case won before, so stats stay the same. */
    4: (data) => ({
      ...(data as object),
      equipped: { pen: null, tool: null, shoes: null },
      habitId: null,
      lastGearId: null,
    }),
  },
  parse(data) {
    const parsed = profileSchema.safeParse(data);
    return parsed.success && findProfileProblem(parsed.data) === null ? parsed.data : null;
  },
};
