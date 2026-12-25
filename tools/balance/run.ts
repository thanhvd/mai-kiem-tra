import { loadBundledContent } from '@mkt/content';
import type { ContentBundle } from '@mkt/content';
import { createBattleRules, createRng } from '@mkt/core';
import type { BattleRules } from '@mkt/core';
import { comparePairs } from './compare.ts';
import { fightProduct } from './product.ts';
import { seedOf } from './reference.ts';
import { countBattles, findErrors, findThresholdWarnings, formatEnemyTable, formatPairTable } from './report.ts';

const SEED_COUNT = 10_000;

/** Every enemy of C3 against a student with base stats only: full HP, no skill, no companion. */
function describeC3Enemies({ catalog, chapters, locales }: ContentBundle, rules: BattleRules): string {
  const chapter = chapters.find(({ id }) => id === 'c3');
  if (!chapter) {
    throw new Error('Không có chương c3');
  }
  const { maxHp, attack, critPercent } = chapter.baseStats;
  const student = { hp: maxHp, maxHp, attack, critPercent, skillIds: [], companionId: null };
  const enemyIds = new Set(
    chapter.days.flatMap(({ nodes }) => nodes).flatMap((node) => (node.kind === 'battle' ? [node.enemyId] : [])),
  );
  const enemies = catalog.enemies
    .filter(({ id }) => enemyIds.has(id))
    .map(({ id, nameKey }) => ({
      name: locales.vi[nameKey] ?? id,
      records: Array.from({ length: SEED_COUNT }, (_, index) =>
        fightProduct(rules, id, student, createRng(seedOf(index + 1)), false),
      ),
    }));
  return (
    `Thông tin thêm, không đối chiếu với plan: sức đánh ${String(attack)}, ${String(maxHp)} HP, ` +
    `không kỹ năng, không bạn, ${String(SEED_COUNT)} seed\n${formatEnemyTable(enemies)}`
  );
}

const startedAt = performance.now();
const content = loadBundledContent();
if (!content.ok) {
  throw new Error('Nội dung không hợp lệ, chạy npm run validate:content để xem lỗi');
}
const { catalog } = content.value;
const rules = createBattleRules(catalog);
const results = comparePairs(rules, SEED_COUNT);
const errors = findErrors(results);
const warnings = findThresholdWarnings(results);
const battles = String(countBattles(results));

console.log(`Đề thi hai mặt, nội dung ${catalog.contentVersion}, ${battles} trận\n`);
console.log(formatPairTable(results));
console.log(
  warnings.length === 0
    ? '\nTrong ngưỡng mục 05: mỗi cặp 40–85% khi bỏ qua, chênh trung bình không quá 12 điểm.'
    : `\nNGOÀI NGƯỠNG mục 05, cần xem lại thiết kế:\n${warnings.map((warning) => `- ${warning}`).join('\n')}`,
);
console.log(`\n${describeC3Enemies(content.value, rules)}\n`);
for (const error of errors) {
  console.error(`LỖI ${error}`);
}
const seconds = ((performance.now() - startedAt) / 1000).toFixed(1);
console.log(
  errors.length === 0
    ? `Core khớp bộ đối chứng độc lập ở cả ${battles} trận (${seconds} giây).`
    : `Có ${String(errors.length)} lỗi (${seconds} giây).`,
);
process.exitCode = errors.length > 0 ? 1 : 0;
