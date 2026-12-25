import type { GameContent, QuestionPicture } from '@mkt/content';
import { canOpenHelp } from '@mkt/core';
import type { EnglishLevel, RunAction, RunState } from '@mkt/core';
import { JOURNEY, QUESTION } from '../strings.ts';
import { currentOptions, messageOf, nameOf, nodeOf, runContextOf } from './chapter.ts';
import { combatText, promiseText } from './describe.ts';
import { askedQuestionOf } from './question.ts';

export interface Move {
  readonly id: string;
  readonly label: string;
  /** What it gives or costs, in numbers where there are any. */
  readonly detail: string;
  readonly action: RunAction;
  /** Set when the label is not Vietnamese. */
  readonly lang?: 'en';
  /** Drawn instead of the label, which then only names it. */
  readonly picture?: QuestionPicture;
  /** Ends the run, so it is asked again, in these words. */
  readonly confirm?: string;
}

/** An English prompt that is still waiting. It never has to be taken. */
export interface EnglishOffer {
  readonly text: string;
  /** One for each level. */
  readonly moves: readonly Move[];
}

export interface Moves {
  /** What is being asked. Null when the diary already says it. */
  readonly prompt: string | null;
  readonly choices: readonly Move[];
  /** The one obvious way on, on the fixed button. Null when the player has to choose. */
  readonly next: { readonly label: string; readonly action: RunAction } | null;
  readonly offer: EnglishOffer | null;
  /** Ways to look something up before answering. */
  readonly helps: readonly Move[];
}

/** The level of the player first, and never without the other one. */
const LEVEL_ORDER = { A1: ['A1', 'A2'], A2: ['A2', 'A1'] } as const;

function offerOf(content: GameContent, run: RunState, first: EnglishLevel): EnglishOffer | null {
  const { phase } = run;
  const node = nodeOf(content, run);
  if (
    (phase.kind !== 'english' && phase.kind !== 'battle') ||
    phase.opportunityId === null ||
    phase.question ||
    (node?.kind !== 'english' && node?.kind !== 'battle') ||
    !node.opportunity
  ) {
    return null;
  }
  const { objectives } = node.opportunity;
  const enemy = node.kind === 'battle' ? content.catalog.enemies.find(({ id }) => id === node.enemyId) : undefined;
  return {
    text:
      node.kind === 'english'
        ? QUESTION.offer(promiseText(content, node.onCorrect, run))
        : QUESTION.battleOffer(enemy?.secondPhase?.armorBreakHits ?? 0),
    moves: LEVEL_ORDER[first].map((level) => ({
      id: `open.${level}`,
      label: QUESTION.open(level),
      // A battle has no room for it.
      detail: node.kind === 'english' ? nameOf(content, 'objectives', objectives[level]) : '',
      action: { type: 'open_question', level },
    })),
  };
}

/** While a question is open, in the story and in a battle alike. */
function questionMoves(content: GameContent, run: RunState): Moves | null {
  const asked = askedQuestionOf(content, run);
  const context = runContextOf(content, run.chapterId, run.contentVersion);
  if (!asked || !context) {
    return null;
  }
  const { question, choiceIds } = asked;
  return {
    prompt: question.askVi,
    choices: choiceIds.map((choiceId) => {
      const picture = question.type === 'picture_choice' ? question.pictures[choiceId] : undefined;
      return {
        id: choiceId,
        label: question.choices[choiceId] ?? choiceId,
        detail: '',
        action: { type: 'answer_question', choiceId },
        ...(question.choicesLang === 'en' ? { lang: 'en' } : {}),
        ...(picture ? { picture } : {}),
      };
    }),
    next: { label: QUESTION.skip, action: { type: 'skip_question' } },
    offer: null,
    helps: (['transcript', 'hint'] as const)
      .filter((help) => canOpenHelp(context, run, help))
      .map((help) => ({ id: help, label: QUESTION.help[help], detail: '', action: { type: 'open_help', help } })),
  };
}

/**
 * Everything the player can do now. Core still decides whether an action is accepted. `level` is
 * offered first and changes nothing else, least of all a question that is open.
 */
export function movesOf(content: GameContent, run: RunState, level: EnglishLevel = 'A1'): Moves {
  const { phase, supportSkillIds } = run;
  const node = nodeOf(content, run);
  const prompt = node && 'textKey' in node && node.kind !== 'story' ? messageOf(content, node.textKey) : null;
  const moves = (
    asked: string | null,
    choices: readonly Move[],
    next: Moves['next'],
    offer: Moves['offer'] = null,
  ): Moves => ({ prompt: asked, choices, next, offer, helps: [] });
  const goOn = (label: string): Moves => moves(prompt, [], { label, action: { type: 'continue' } });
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

  const question = questionMoves(content, run);
  if (question) {
    return question;
  }
  switch (phase.kind) {
    case 'story':
      return goOn(JOURNEY.next);
    case 'end_day':
      return goOn(JOURNEY.nextDay);
    case 'end_chapter':
      return goOn(JOURNEY.endChapter);
    case 'choice':
    case 'card':
      return moves(
        prompt,
        currentOptions(content, run).map(({ id, labelKey, effects }) => ({
          id,
          label: messageOf(content, labelKey),
          detail: promiseText(content, effects, run),
          action: { type: 'choose_option', optionId: id },
        })),
        null,
      );
    case 'english':
      return moves(
        prompt,
        [],
        { label: JOURNEY.passEnglish, action: { type: 'skip_question' } },
        offerOf(content, run, level),
      );
    case 'battle':
      return moves(
        null,
        [],
        { label: JOURNEY.battleTurnButton(phase.battle.turn + 1), action: { type: 'play_battle_turn' } },
        offerOf(content, run, level),
      );
    case 'revive': {
      const { turn, turnLimit } = phase.battle;
      return moves(
        JOURNEY.revivePrompt,
        [
          {
            id: 'revive',
            label: JOURNEY.revive,
            detail: JOURNEY.reviveDetail(turnLimit === null ? null : turnLimit - turn),
            action: { type: 'revive' },
          },
          {
            id: 'accept_defeat',
            label: JOURNEY.acceptDefeat,
            detail: JOURNEY.acceptDefeatDetail,
            action: { type: 'accept_defeat' },
            confirm: JOURNEY.acceptDefeatConfirm,
          },
        ],
        null,
      );
    }
    case 'support_pick':
      return moves(JOURNEY.supportPrompt(phase.threshold), phase.offeredSkillIds.map(pickSkill), null);
    case 'skill_pick':
      return moves(prompt, phase.offeredSkillIds.map(pickSkill), null);
    case 'support_swap':
      return moves(
        JOURNEY.swapPrompt,
        [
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
        null,
      );
    case 'finished':
      return moves(null, [], null);
  }
}
