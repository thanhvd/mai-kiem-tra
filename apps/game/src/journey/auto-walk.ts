import type { GameContent } from '@mkt/content';
import type { RunAction, RunState } from '@mkt/core';
import { diaryOf } from './diary.ts';
import { movesOf } from './moves.ts';

export interface AutoStep {
  readonly action: RunAction;
  readonly delayMs: number;
}

/** Long enough to notice the English prompt and reach for it. Must not shrink at higher speeds. */
export const PROMPT_MS = 8000;
const BATTLE_TURN_MS = 1500;
const READ_MIN_MS = 2500;
const READ_MS_PER_CHARACTER = 45;
/** Share of the full spirit at which a battle counts as dangerous. */
const DANGER = 0.3;

/** For everything the last step put on the screen, since the next one may take it away. */
function readingTime(content: GameContent, run: RunState): number {
  const news = diaryOf(content, run)
    .filter(({ day, revision }) => day === run.day && revision === run.revision)
    .flatMap(({ choice, text, gains }) => [choice ?? '', text, ...gains]);
  const { prompt, offer } = movesOf(content, run);
  const offered = offer ? [offer.text, ...offer.moves.flatMap(({ label, detail }) => [label, detail])] : [];
  return [...news, prompt ?? '', ...offered].join('').length * READ_MS_PER_CHARACTER;
}

/**
 * What walking by itself does next, or null when the player has to decide: any choice, a new
 * skill, danger, minibosses, bosses and the end of the chapter. It sends the same commands as the
 * buttons do. An English prompt is never opened, and after a while the walk passes it by.
 */
export function autoStep(content: GameContent, run: RunState): AutoStep | null {
  const { phase } = run;
  switch (phase.kind) {
    case 'story':
    case 'end_day':
      return {
        action: { type: 'continue' },
        delayMs: Math.max(READ_MIN_MS, readingTime(content, run)),
      };
    case 'english':
      return phase.question
        ? null
        : { action: { type: 'skip_question' }, delayMs: Math.max(PROMPT_MS, readingTime(content, run)) };
    case 'battle': {
      const enemy = content.catalog.enemies.find(({ id }) => id === phase.battle.enemyId);
      const isSafe = enemy?.tier === 'normal' && run.hp > run.maxHp * DANGER;
      return isSafe && !phase.question
        ? {
            action: { type: 'play_battle_turn' },
            delayMs: Math.max(BATTLE_TURN_MS, readingTime(content, run)),
          }
        : null;
    }
    case 'support_pick':
    case 'support_swap':
    case 'choice':
    case 'card':
    case 'revive':
    case 'skill_pick':
    case 'end_chapter':
    case 'finished':
      return null;
  }
}
