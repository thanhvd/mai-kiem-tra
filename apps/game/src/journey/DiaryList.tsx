import type { DiaryEntry } from './diary.ts';

export function DiaryList({ entries }: { readonly entries: readonly DiaryEntry[] }) {
  return (
    <ol className="diary">
      {entries.map(({ id, choice, text, gains }) => (
        <li key={id}>
          {choice !== null && <p className="diary-choice">{choice}</p>}
          <p>{text}</p>
          {gains.length > 0 && (
            <ul className="gains">
              {gains.map((gain, index) => (
                <li key={index}>{gain}</li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}
