import { CONDITIONS } from './compare.ts';
import type { Condition, Mismatch, PairResult, Tally } from './compare.ts';
import type { BattleRecord } from './record.ts';
import type { ReferenceRecord } from './reference.ts';

const REQUIRED_BATTLES = 120_000;

/** Wins per 10,000 seeds in section 05 of the plan, in the order of PAIRS. Only ever compared with. */
const PLAN_WINS: readonly Readonly<Record<Condition, number>>[] = [
  { skip: 6992, correct: 7802 },
  { skip: 5504, correct: 5936 },
  { skip: 4709, correct: 5920 },
  { skip: 7301, correct: 8180 },
  { skip: 6646, correct: 7738 },
  { skip: 5465, correct: 6296 },
];

const CONDITION_LABELS: Readonly<Record<Condition, string>> = { skip: 'bỏ qua', correct: 'đúng' };

const winPercent = ({ outcomes, total }: Tally): number => (outcomes.won * 100) / total;
const average = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;
const decimal = (value: number): string => value.toFixed(2).replace('.', ',');
const signed = (value: number): string => (value < 0 ? '' : '+') + decimal(value);

export function countBattles(results: readonly PairResult[]): number {
  return results.reduce((sum, { skip, correct }) => sum + skip.total + correct.total, 0);
}

/** Reasons to fail the command. A threshold on its own is not one of them. */
export function findErrors(results: readonly PairResult[]): string[] {
  const errors: string[] = [];
  const battles = countBattles(results);
  if (battles !== REQUIRED_BATTLES) {
    errors.push(`Đã chạy ${String(battles)} trận, cần đúng ${String(REQUIRED_BATTLES)}.`);
  }
  results.forEach((result, index) => {
    for (const condition of CONDITIONS) {
      const { firstMismatch, mismatchCount, outcomes } = result[condition];
      const cell = `${result.pair.label}, ${CONDITION_LABELS[condition]}`;
      if (firstMismatch) {
        errors.push(`${cell}: ${String(mismatchCount)} trận lệch đối chứng.\n${formatMismatch(firstMismatch)}`);
      }
      const planned = PLAN_WINS[index]?.[condition];
      if (outcomes.won !== planned) {
        errors.push(
          `${cell}: thắng ${String(outcomes.won)}, plan mục 05 ghi ${String(planned)}. ` +
            'Số này khóa hồi quy cho bộ số nội dung hiện tại. Nếu chủ ý đổi cân bằng, cần duyệt lại plan ' +
            'và bộ đối chứng, không chỉ sửa số ở đây.',
        );
      }
    }
  });
  return errors;
}

/** Compares whole counts, so exactly 40%, 85% or 12 points is still inside. */
export function findThresholdWarnings(results: readonly PairResult[]): string[] {
  const warnings: string[] = [];
  for (const { pair, skip } of results) {
    const scaledWins = skip.outcomes.won * 100;
    if (scaledWins < 40 * skip.total) {
      warnings.push(`${pair.label}: ${decimal(winPercent(skip))}% khi bỏ qua, dưới 40%.`);
    } else if (scaledWins > 85 * skip.total) {
      warnings.push(`${pair.label}: ${decimal(winPercent(skip))}% khi bỏ qua, trên 85%.`);
    }
  }
  const extraWins = results.reduce((sum, { skip, correct }) => sum + correct.outcomes.won - skip.outcomes.won, 0);
  const seeds = results.reduce((sum, { skip }) => sum + skip.total, 0);
  if (extraWins * 100 > 12 * seeds) {
    warnings.push(`Chênh trung bình ${signed((extraWins * 100) / seeds)} điểm, trên 12 điểm.`);
  }
  return warnings;
}

export function formatPairTable(results: readonly PairResult[]): string {
  const wins = ({ outcomes, total }: Tally): string => `${String(outcomes.won)}/${String(total)}`;
  const losses = ({ outcomes }: Tally): string => `${String(outcomes.exhausted)} / ${String(outcomes.out_of_turns)}`;
  const skipAverage = average(results.map(({ skip }) => winPercent(skip)));
  const correctAverage = average(results.map(({ correct }) => winPercent(correct)));
  return formatTable([
    ['Kỹ năng và bạn', 'Bỏ qua', 'Đúng', 'Chênh điểm %', 'Thua khi bỏ qua (kiệt sức / hết lượt)', 'Thua khi đúng'],
    ...results.map(({ pair, skip, correct }) => [
      pair.label,
      wins(skip),
      wins(correct),
      signed(winPercent(correct) - winPercent(skip)),
      losses(skip),
      losses(correct),
    ]),
    ['Trung bình', `${decimal(skipAverage)}%`, `${decimal(correctAverage)}%`, signed(correctAverage - skipAverage)],
  ]);
}

export interface EnemyRecords {
  readonly name: string;
  readonly records: readonly BattleRecord[];
}

export function formatEnemyTable(enemies: readonly EnemyRecords[]): string {
  return formatTable([
    ['Đối thủ', 'Lượt trung bình', 'Ít nhất', 'Nhiều nhất', 'Thắng'],
    ...enemies.map(({ name, records }) => {
      const turns = records.map(({ turn }) => turn);
      const won = records.filter(({ outcome }) => outcome === 'won').length;
      return [
        name,
        decimal(average(turns)),
        String(Math.min(...turns)),
        String(Math.max(...turns)),
        `${decimal((won * 100) / records.length)}%`,
      ];
    }),
  ]);
}

function formatTable(rows: readonly (readonly string[])[]): string {
  const widths = (rows[0] ?? []).map((_, column) => Math.max(...rows.map((row) => row[column]?.length ?? 0)));
  const formatRow = (row: readonly string[]): string =>
    row
      .map((cell, column) => cell.padEnd(widths[column] ?? 0))
      .join('  ')
      .trimEnd();
  return rows.map(formatRow).join('\n');
}

function formatMismatch({ seedIndex, seed, difference, reference, product }: Mismatch): string {
  return [
    `  Seed đầu tiên bị lệch: i = ${String(seedIndex)}, trạng thái ${String(seed)}. Khác ở ${difference}`,
    `  Đối chứng (sức đánh rút được ${String(reference.startAttack)}, HP đầu ${String(reference.startHp)})`,
    ...formatTrace(reference),
    '  Core',
    ...formatTrace(product),
  ].join('\n');
}

function formatTrace(record: ReferenceRecord | BattleRecord): string[] {
  const steps = record.steps.map((step) => {
    const parts = [
      `    lượt ${String(step.turn)} ${step.kind} ${String(step.amount)}`,
      `HP đối thủ ${String(step.enemyHp)}`,
      `HP học sinh ${String(step.hp)}`,
    ];
    if (step.critical) {
      parts.push('chí mạng');
    }
    if (step.brokeArmor) {
      parts.push('phá giáp');
    }
    if ('attack' in step && step.attack !== null) {
      parts.push(`sức đánh ${String(step.attack)}`, `giáp ${String(step.armor)}`, `đã rút ${String(step.draws)}`);
    }
    return parts.join(', ');
  });
  const { outcome, turn, draws } = record;
  return [...steps, `    kết quả ${outcome}, lượt ${String(turn)}, đã rút ${String(draws)} số`];
}
