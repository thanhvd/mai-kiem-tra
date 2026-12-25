import { z } from 'zod';
import type { TrialLog } from '../../apps/game/src/trial/trial-log.ts';

/*
 * The two files of a play trial. Strict on purpose: an unknown field is refused, so nothing
 * personal can slip in under a name of its own.
 */

const participantSchema = z.strictObject({
  code: z.string().regex(/^P[1-8]$/),
  /** Only adults who agreed are written down at all. */
  isAdult: z.literal(true),
  hasAgreed: z.literal(true),
  /** False leaves the person out of the count. */
  isFirstTime: z.boolean(),
  /** Null in every field below: not seen or not asked. */
  englishLevel: z.enum(['low', 'medium', 'high', 'not_told']).nullable(),
  background: z.enum(['rpg_player', 'dislikes_exercises', 'other']).nullable(),
  reachedNextDay: z.boolean().nullable(),
  /** Someone told them what to press before the next day. */
  gotDirectHelp: z.boolean().nullable(),
  /** Someone gave away that questions can be passed by, or how to win, before the talk was over. */
  heardRules: z.boolean().nullable(),
  englishBelief: z.enum(['optional', 'mandatory', 'unsure']).nullable(),
  namedCause: z.boolean().nullable(),
  firstRun: z.enum(['won', 'lost', 'unfinished']).nullable(),
  choseReplay: z.boolean().nullable(),
  /** What they did and why. Never printed. No names here either. */
  notes: z.string(),
});

export const observationsSchema = z.strictObject({
  version: z.literal(1),
  /** `fixture` can never pass the gate. */
  dataKind: z.enum(['real', 'fixture']),
  build: z.string().min(1),
  /** In the order they played. */
  participants: z.array(participantSchema),
});

export type Observations = z.infer<typeof observationsSchema>;
export type Participant = z.infer<typeof participantSchema>;

const id = z.string().regex(/^[a-z0-9_.]+$/);
const at = z.number().int().nonnegative();
const inRun = { run: z.number().int().positive(), day: z.number().int().positive(), at };
const level = z.enum(['A1', 'A2']);

export const trialLogSchema: z.ZodType<TrialLog> = z.strictObject({
  version: z.literal(1),
  build: z.string().min(1),
  incomplete: z.boolean(),
  events: z.array(
    z.discriminatedUnion('type', [
      z.strictObject({ type: z.literal('run_start'), chapterId: id, companionId: id.nullable(), ...inRun }),
      z.strictObject({ type: z.literal('day_start'), ...inRun }),
      z.strictObject({ type: z.literal('day_choice'), optionId: id, ...inRun }),
      z.strictObject({ type: z.literal('skill_pick'), skillId: id, ...inRun }),
      z.strictObject({
        type: z.literal('battle_end'),
        enemyId: id,
        outcome: z.enum(['won', 'exhausted', 'out_of_turns']),
        turns: z.number().int().positive(),
        ...inRun,
      }),
      z.strictObject({ type: z.literal('prompt_shown'), opportunityId: id, ...inRun }),
      z.strictObject({ type: z.literal('prompt_open'), opportunityId: id, questionId: id, level, ...inRun }),
      z.strictObject({
        type: z.literal('answer_submit'),
        questionId: id,
        level,
        correct: z.boolean(),
        helps: z.array(z.enum(['hint', 'transcript'])),
        ...inRun,
      }),
      z.strictObject({
        type: z.literal('prompt_skip'),
        opportunityId: id,
        opened: z.boolean(),
        auto: z.boolean(),
        ...inRun,
      }),
      z.strictObject({ type: z.literal('revive'), ...inRun }),
      z.strictObject({
        type: z.literal('run_end'),
        result: z.enum(['won', 'lost', 'abandoned']),
        reason: z.enum(['exhausted', 'out_of_turns']).nullable(),
        ...inRun,
      }),
      z.strictObject({ type: z.literal('resume_error'), code: id, at }),
    ]),
  ),
});
