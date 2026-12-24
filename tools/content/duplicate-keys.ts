import type { DataPath } from '@mkt/content';

/**
 * Paths of keys that appear twice in one JSON object. JSON.parse silently keeps only the last one.
 * `text` must already have parsed successfully, which keeps this scanner small.
 */
export function findDuplicateKeys(text: string): DataPath[] {
  const tokens = text.match(/"(?:[^"\\]|\\.)*"|[{}[\]:,]|[^\s{}[\]:,"]+/g) ?? [];
  const duplicates: DataPath[] = [];
  let position = 0;

  const readValue = (path: DataPath) => {
    const token = tokens[position];
    position += 1;
    if (token === '{') {
      readObject(path);
    } else if (token === '[') {
      readArray(path);
    }
  };
  const readObject = (path: DataPath) => {
    const keys = new Set<string>();
    while (position < tokens.length && tokens[position] !== '}') {
      const key = String(JSON.parse(tokens[position] ?? '""'));
      if (keys.has(key)) {
        duplicates.push([...path, key]);
      }
      keys.add(key);
      position += 2; // key and colon
      readValue([...path, key]);
      if (tokens[position] === ',') {
        position += 1;
      }
    }
    position += 1;
  };
  const readArray = (path: DataPath) => {
    for (let index = 0; position < tokens.length && tokens[position] !== ']'; index += 1) {
      readValue([...path, index]);
      if (tokens[position] === ',') {
        position += 1;
      }
    }
    position += 1;
  };

  readValue([]);
  return duplicates;
}
