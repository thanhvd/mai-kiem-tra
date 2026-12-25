export type IssueCode =
  | 'invalid_json'
  | 'duplicate_key'
  | 'missing_file'
  | 'unexpected_file'
  | 'file_name_mismatch'
  | 'content_version_mismatch'
  | 'schema'
  | 'unknown_key'
  | 'duplicate_id'
  | 'id_prefix'
  | 'unknown_reference'
  | 'unknown_target'
  | 'cross_day_target'
  | 'wrong_skill_slot'
  | 'wrong_level'
  | 'no_armor_to_break'
  | 'no_question'
  | 'unused_question'
  | 'answer_key'
  | 'missing_audio'
  | 'missing_translation'
  | 'unused_translation'
  | 'day_sequence'
  | 'misplaced_end'
  | 'cycle'
  | 'fallback_conditional'
  | 'fallback_used'
  | 'dead_end'
  | 'unreachable'
  | 'missing_required_flag'
  | 'too_many_states';

export interface ContentIssue {
  readonly severity: 'error' | 'warning';
  readonly code: IssueCode;
  /** Relative to the data folder, for example `chapters/c3.json`. */
  readonly file: string;
  /** For example `days[3].nodes[1].next`. Empty when the issue is about the whole file. */
  readonly path: string;
  /** Closest record that has an ID, or the message key in a locale file. */
  readonly recordId: string | null;
  readonly message: string;
}

export type DataPath = readonly (string | number)[];

export function formatPath(path: DataPath): string {
  return path.reduce<string>((text, part) => {
    if (typeof part === 'number') {
      return `${text}[${String(part)}]`;
    }
    if (!/^\w+$/.test(part)) {
      return `${text}[${JSON.stringify(part)}]`;
    }
    return text === '' ? part : `${text}.${part}`;
  }, '');
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function childOf(value: unknown, key: string | number): unknown {
  if (Array.isArray(value)) {
    const items: readonly unknown[] = value;
    return typeof key === 'number' ? items[key] : undefined;
  }
  return isRecord(value) && Object.hasOwn(value, key) ? value[key] : undefined;
}

export function recordIdAt(data: unknown, path: DataPath): string | null {
  if (path[0] === 'messages' && path[1] !== undefined) {
    return String(path[1]);
  }
  let current = data;
  let found: string | null = null;
  for (const key of [null, ...path]) {
    current = key === null ? current : childOf(current, key);
    const candidate = childOf(current, 'id');
    if (typeof candidate === 'string') {
      found = candidate;
    }
  }
  return found;
}
