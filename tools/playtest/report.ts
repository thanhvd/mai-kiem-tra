import type { Criterion, Evaluation, Hold } from './evaluate.ts';

/** `fix` is what section 11 of the plan says to do when the target is missed. */
const CRITERION_TEXT: Record<Criterion['id'], { readonly name: string; readonly fix: string }> = {
  start: {
    name: 'Tự vào được ngày kế, không ai chỉ',
    fix: 'Bỏ bớt nút ở sân trường, cho chơi trước khi giới thiệu balo.',
  },
  understand: {
    name: 'Hiểu tiếng Anh là tùy chọn và nêu được một nguyên nhân thắng thua',
    fix: 'Chỉnh nhãn nút, phản hồi giáp và nhật ký.',
  },
  replay: {
    name: 'Tự chọn chơi lại hoặc đổi bộ kỹ năng khi được quyền dừng',
    fix: 'Thử hai diễn biến khác nhau ở ngày 8–10 trước khi làm thêm chương.',
  },
};

function holdText(hold: Hold): string {
  switch (hold.code) {
    case 'fixture_data':
      return 'Đây là dữ liệu giả để thử công cụ, không phải người chơi thật.';
    case 'too_few':
      return `Mới có ${String(hold.count)} người chơi lần đầu, cần ít nhất 5. Mời thêm người chưa từng chơi.`;
    case 'below_target':
      return `Chưa đạt "${CRITERION_TEXT[hold.criterion].name}". Hướng sửa: ${CRITERION_TEXT[hold.criterion].fix}`;
    case 'thought_mandatory':
      return `${hold.codes.join(', ')} tưởng buộc phải làm bài. Hướng sửa: ${CRITERION_TEXT.understand.fix}`;
    case 'not_observed':
      return `${hold.participant} còn thiếu: ${hold.fields.join(', ')}. Không suy đoán để điền.`;
    case 'log_conflict':
      return `${hold.participant}: ${hold.field} trong phiếu khác với số liệu game ghi. Xem lại ghi chép.`;
    case 'incomplete_log':
      return `${hold.participant}: số liệu game bị mất đoạn. Đối chiếu phiếu với phần còn lại, khớp thì bỏ tệp này khỏi logs.`;
    case 'same_log':
      return `${hold.participant} và ${hold.other} có số liệu chung một nguồn: nhầm mã, hoặc người sau chơi tiếp cửa sổ của người trước.`;
    case 'other_build':
      return `${hold.participant} chơi bản dựng khác với phiếu, hoặc qua nhiều bản. Người này không tính được, bỏ tệp đi cũng vậy.`;
    case 'unknown_build':
      return 'Mã bản dựng chưa điền, hoặc bản thử dựng khi còn thay đổi chưa commit. Không biết mọi người có chơi cùng một bản không.';
  }
}

/** Only a result that needs a change in the game asks for a new group: first-time players are used up. */
function nextSteps(holds: readonly Hold[]): readonly string[] {
  const has = (...codes: readonly Hold['code'][]) => holds.some(({ code }) => codes.includes(code));
  if (has('fixture_data')) {
    return [];
  }
  if (has('below_target', 'thought_mandatory')) {
    return ['Thử lại: sửa trong P2, dựng bản mới, mời ít nhất 5 người chưa từng chơi và dùng thư mục mới.'];
  }
  return [
    ...(has('too_few') ? ['Làm tiếp: mời thêm người trên cùng bản dựng, ghi nối vào thư mục này.'] : []),
    ...(has('not_observed', 'log_conflict', 'incomplete_log', 'same_log', 'other_build', 'unknown_build')
      ? [
          'Làm tiếp: sửa phiếu hoặc tệp theo đúng ghi chép rồi chạy lại. Phần không bổ sung được thì giữ nguyên, chủ dự án quyết định có mời thêm người không.',
        ]
      : []),
  ];
}

const listed = (counts: Readonly<Record<string, number>>) =>
  Object.entries(counts)
    .map(([name, count]) => `${name} ${String(count)}`)
    .join(', ') || 'chưa có';

const share = (part: number, whole: number) => (whole === 0 ? 'chưa có' : `${String(part)}/${String(whole)}`);

export function formatReport(evaluation: Evaluation, build: string): string {
  const { counted, notFirstTime, withoutLog, englishLevels, backgrounds, criteria, holds, figures } = evaluation;
  const minutes = figures.firstRunMinutes.map((value) => value.toFixed(1));
  // The plan only judges the first five, so this is for the owner to weigh.
  const lowOverall = criteria.filter(({ needed, metByAll }) => metByAll * 5 < needed * counted);
  const lines = [
    '# T12 · Kết quả thử C3',
    '',
    `Bản dựng ${build}. Tính ${String(counted)} người chơi lần đầu.`,
    ...(notFirstTime.length > 0 ? [`Không tính vì đã chơi trước đó: ${notFirstTime.join(', ')}.`] : []),
    '',
    '| Tiêu chí | Cần | Năm người đầu | Tất cả |',
    '|---|---|---|---|',
    ...criteria.map(
      ({ id, needed, met, judged, metByAll }) =>
        `| ${CRITERION_TEXT[id].name} | ${String(needed)}/5 | ${share(met, judged)} | ${share(metByAll, counted)} |`,
    ),
    '',
    ...(counted > 5 && lowOverall.length > 0
      ? [`**Chú ý:** tính cả nhóm thì dưới mốc ở: ${lowOverall.map(({ id }) => CRITERION_TEXT[id].name).join('; ')}.`, '']
      : []),
    `Trình độ tiếng Anh tự nhận: ${listed(englishLevels)}. Thói quen: ${listed(backgrounds)}.`,
    '',
    `Số liệu game từ ${String(figures.logs)}/${String(counted)} người. Chỉ để tham khảo.` +
      (withoutLog.length > 0 ? ` Không có tệp nên chưa đối chiếu được phiếu và bản dựng: ${withoutLog.join(', ')}.` : ''),
    '',
    `- Cơ hội tiếng Anh được mở: ${share(figures.promptsOpened, figures.promptsShown)}. ` +
      `Bỏ qua trong lúc Tự đi: ${String(figures.promptsSkippedByAuto)}.`,
    `- Thắng khi không mở câu nào: ${share(figures.winsWithoutEnglish, figures.runsWithoutEnglish)} lượt. ` +
      'Mẫu nhỏ, chưa dùng để chỉnh cân bằng.',
    `- Thời gian lượt đầu đã xong, tính bằng phút: ${minutes.length > 0 ? minutes.join(', ') : 'chưa có'}.`,
    `- Lỗi khi mở lại: ${String(figures.resumeErrors)}.`,
    '',
  ];
  if (holds.length === 0) {
    lines.push('**Đủ số liệu cho cổng P2.** Chủ dự án xem lại rồi mới quyết định sang P3.');
  } else {
    lines.push(
      '**Cổng P2 chưa đạt.**',
      '',
      ...holds.map((hold) => `- ${holdText(hold)}`),
      '',
      ...nextSteps(holds),
    );
  }
  return lines.join('\n');
}
