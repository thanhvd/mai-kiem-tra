import type { GameContent } from '@mkt/content';
import type { EnemyDefinition } from '@mkt/core';
import { nameOf } from '../journey/chapter.ts';
import { BATTLE, JOURNEY } from '../strings.ts';
import type { BattleView } from './beats.ts';

interface BattleStatusProps {
  readonly content: GameContent;
  readonly view: BattleView;
  /** False while a turn is still playing: what comes next would only distract from it. */
  readonly showNext: boolean;
}

/** Heavy hits come on fixed turns, so the next one can be announced without knowing the rules. */
function HeavyHit({ enemy, turn }: { readonly enemy: EnemyDefinition; readonly turn: number }) {
  if (!enemy.heavyHit) {
    return null;
  }
  const { every, bonusDamage } = enemy.heavyHit;
  const heavyTurn = (Math.floor(turn / every) + 1) * every;
  return heavyTurn === turn + 1 ? (
    <span className="battle-warning">
      <span aria-hidden="true">⚠ </span>
      {BATTLE.heavyNext(bonusDamage)}
    </span>
  ) : (
    <span>{BATTLE.heavyAt(heavyTurn)}</span>
  );
}

export function BattleStatus({ content, view: { battle }, showNext }: BattleStatusProps) {
  const { enemyId, enemyHp, enemyPhase, shield, armorBreakHits, turn, turnLimit } = battle;
  const enemy = content.catalog.enemies.find(({ id }) => id === enemyId);
  const maxHp = enemy?.hp ?? enemyHp;
  const share = (hp: number) => `${String((hp / Math.max(1, maxHp)) * 100)}%`;
  return (
    <div className="battle-status">
      <strong>{nameOf(content, 'enemies', enemyId)}</strong>
      <span>{JOURNEY.enemyHp(enemyHp, maxHp)}</span>
      <span className="hp-bar" aria-hidden="true">
        <span style={{ width: share(enemyHp) }} />
        {enemy?.secondPhase && <i style={{ left: share(enemy.secondPhase.atHp) }} />}
      </span>
      {shield > 0 && <span>{JOURNEY.shield(shield)}</span>}
      {enemyPhase === 2 && enemy?.secondPhase && <span>{BATTLE.armor(enemy.secondPhase.armor)}</span>}
      {armorBreakHits > 0 && <span>{BATTLE.armorBreak(armorBreakHits)}</span>}
      <span>{JOURNEY.turnsPlayed(turn, turnLimit)}</span>
      {showNext && enemy && <HeavyHit enemy={enemy} turn={turn} />}
    </div>
  );
}
