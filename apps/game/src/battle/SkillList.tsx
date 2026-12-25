import type { GameContent } from '@mkt/content';
import type { RunState } from '@mkt/core';
import { nameOf } from '../journey/chapter.ts';
import { combatText } from '../journey/describe.ts';
import { BATTLE } from '../strings.ts';

/** Everything that helps in this battle, the companion included. */
export function SkillList({ content, run }: { readonly content: GameContent; readonly run: RunState }) {
  const { mainSkillIds, supportSkillIds, companionId } = run;
  const held = [...mainSkillIds, ...supportSkillIds];
  const items = [
    ...[...new Set(held)].map((id) => ({
      id,
      name: BATTLE.held(nameOf(content, 'skills', id), held.filter((other) => other === id).length),
      text: combatText(content, 'skills', id),
    })),
    ...(companionId === null
      ? []
      : [
          {
            id: companionId,
            name: nameOf(content, 'companions', companionId),
            text: combatText(content, 'companions', companionId),
          },
        ]),
  ];
  return (
    <div id="battle-skills" role="group" aria-label={BATTLE.skillsTitle}>
      <h2>{BATTLE.skillsTitle}</h2>
      {items.length === 0 ? (
        <p>{BATTLE.noSkills}</p>
      ) : (
        <ul className="skills">
          {items.map(({ id, name, text }) => (
            <li key={id}>
              <strong>{name}</strong> {text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
