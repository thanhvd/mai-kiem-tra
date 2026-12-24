import type { GameContent } from '@mkt/content';
import type { RunAction, RunState } from '@mkt/core';
import { JOURNEY } from '../strings.ts';
import { currentOptions, messageOf, nameOf, nodeOf } from './chapter.ts';
import { combatText, promiseText } from './describe.ts';

export interface Move {
  readonly id: string;
  readonly label: string;
  /** What it gives or costs, in numbers where there are any. */
  readonly detail: string;
  readonly action: RunAction;
}

export interface Moves {
  /** What is being asked. Null when the diary already says it. */
  readonly prompt: string | null;
  readonly choices: readonly Move[];
  /** The one obvious way on, on the fixed button. Null when the player has to choose. */
  readonly next: { readonly label: string; readonly action: RunAction } | null;
}

/** Everything the player can do now. Core still decides whether an action is accepted. */
export function movesOf(content: GameContent, run: RunState): Moves {
  const { phase, supportSkillIds } = run;
  const node = nodeOf(content, run);
  const prompt = node && 'textKey' in node && node.kind !== 'story' ? messageOf(content, node.textKey) : null;
  const skillName = (skillId: string) => nameOf(content, 'skills', skillId);
  const pickSkill = (skillId: string): Move => ({
    id: skillId,
    label: skillName(skillId),
    detail: [
      combatText(content, 'skills', skillId),
      ...(supportSkillIds.includes(skillId) ? [JOURNEY.alreadyHeld] : []),
    ].join(' '),
    action: { type: 'pick_skill', skillId },
  });
  const goOn = (label: string): Moves => ({
    prompt,
    choices: [],
    next: { label, action: { type: 'continue' } },
  });

  switch (phase.kind) {
    case 'story':
      return goOn(JOURNEY.next);
    case 'end_day':
      return goOn(JOURNEY.nextDay);
    case 'end_chapter':
      return goOn(JOURNEY.endChapter);
    case 'choice':
    case 'card':
      return {
        prompt,
        choices: currentOptions(content, run).map(({ id, labelKey, effects }) => ({
          id,
          label: messageOf(content, labelKey),
          detail: promiseText(content, effects, run),
          action: { type: 'choose_option', optionId: id },
        })),
        next: null,
      };
    case 'english':
      return {
        prompt,
        choices: [],
        next: { label: JOURNEY.passEnglish, action: { type: 'skip_question' } },
      };
    case 'battle':
      return {
        prompt: null,
        choices: [],
        next: {
          label: JOURNEY.battleTurnButton(phase.battle.turn + 1),
          action: { type: 'play_battle_turn' },
        },
      };
    case 'revive':
      return {
        prompt: JOURNEY.revivePrompt,
        choices: [
          { id: 'revive', label: JOURNEY.revive, detail: JOURNEY.reviveDetail, action: { type: 'revive' } },
          {
            id: 'accept_defeat',
            label: JOURNEY.acceptDefeat,
            detail: JOURNEY.acceptDefeatDetail,
            action: { type: 'accept_defeat' },
          },
        ],
        next: null,
      };
    case 'support_pick':
      return {
        prompt: JOURNEY.supportPrompt(phase.threshold),
        choices: phase.offeredSkillIds.map(pickSkill),
        next: null,
      };
    case 'skill_pick':
      return { prompt, choices: phase.offeredSkillIds.map(pickSkill), next: null };
    case 'support_swap':
      return {
        prompt: JOURNEY.swapPrompt,
        choices: [
          ...[...new Set(supportSkillIds)].flatMap((removeSkillId) =>
            phase.offeredSkillIds
              .filter((addSkillId) => addSkillId !== removeSkillId)
              .map((addSkillId): Move => ({
                id: `${removeSkillId}>${addSkillId}`,
                label: JOURNEY.swap(skillName(removeSkillId), skillName(addSkillId)),
                detail: combatText(content, 'skills', addSkillId),
                action: { type: 'swap_support', removeSkillId, addSkillId },
              })),
          ),
          { id: 'keep', label: JOURNEY.keepSupport, detail: '', action: { type: 'keep_support' } },
        ],
        next: null,
      };
    case 'finished':
      return { prompt: JOURNEY.finished[phase.result], choices: [], next: null };
  }
}
