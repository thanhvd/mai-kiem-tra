import { nextRandom } from '@mkt/core';
import type { BattleEvent, BattlePlayer, BattleRules, RngState } from '@mkt/core';
import type { BattleRecord, Step } from './record.ts';

/** Far above any real battle. Only stops a rule that never ends one. */
const TURN_GUARD = 200;

/** Same order as the plan: attack first, then the HP already lost. */
export function drawBossStudent(rng: RngState): { attack: number; hp: number; rng: RngState } {
  const attack = nextRandom(rng);
  const missingHp = nextRandom(attack.rng);
  return { attack: 44 + Math.floor(attack.value * 9), hp: 100 - Math.floor(missingHp.value * 29), rng: missingHp.rng };
}

/** Plays a whole battle with the rules of the game. */
export function fightProduct(
  rules: BattleRules,
  enemyId: string,
  student: BattlePlayer,
  startRng: RngState,
  answeredCorrectly: boolean,
): BattleRecord {
  const start = rules.start(enemyId, student);
  if (!start) {
    throw new Error(`Core không nhận đối thủ, kỹ năng hoặc bạn đồng hành: ${enemyId}, ${student.skillIds.join(', ')}`);
  }
  let battle = answeredCorrectly ? rules.breakArmor(start.battle) : start.battle;
  let hp = start.hp;
  let rng = startRng;
  const steps = toSteps(0, start.events, { enemyHp: battle.enemyHp, hp: student.hp });

  for (let played = 0; played < TURN_GUARD; played += 1) {
    const before = { enemyHp: battle.enemyHp, hp };
    const result = rules.playTurn(battle, { ...student, hp }, rng);
    ({ battle, hp, rng } = result);
    steps.push(...toSteps(battle.turn, result.events, before));
    if (result.outcome !== 'ongoing') {
      return { outcome: result.outcome, turn: battle.turn, enemyHp: battle.enemyHp, hp, draws: rng.step, steps };
    }
  }
  throw new Error(`Trận với ${enemyId} không kết thúc sau ${String(TURN_GUARD)} lượt`);
}

/** An event only carries the HP it changed, so the other one is taken from the step before. */
function toSteps(turn: number, events: readonly BattleEvent[], before: Pick<Step, 'enemyHp' | 'hp'>): Step[] {
  const steps: Step[] = [];
  let { enemyHp, hp } = before;
  for (const event of events) {
    if (event.type === 'student_healed') {
      hp = event.hp;
      steps.push({ turn, kind: 'heal', amount: event.amount, critical: false, brokeArmor: false, enemyHp, hp });
    } else if (event.type === 'student_damaged') {
      hp = event.hp;
      steps.push({ turn, kind: 'enemy_hit', amount: event.damage, critical: false, brokeArmor: false, enemyHp, hp });
    } else if (event.type === 'enemy_damaged') {
      const { by, damage, critical, brokeArmor } = event;
      enemyHp = event.enemyHp;
      steps.push({ turn, kind: by, amount: damage, critical, brokeArmor, enemyHp, hp });
    }
  }
  return steps;
}
