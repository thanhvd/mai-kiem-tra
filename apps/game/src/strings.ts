import type { BaseStats, BodyId, GearSlot, HairId, ShirtId } from '@mkt/core';
import type { PlatformError, SoundError } from '@mkt/platform';
import type { SaveErrorCode } from './save/save-session.ts';

/*
 * Text of the interface itself: buttons, labels and messages. Story, names and numbers come from
 * packages/content. All of it lives in this file, ready to move there when a second language starts.
 */

export const STRINGS = {
  title: 'Mai Kiểm Tra!',
  storyRegion: 'Câu chuyện',
  story: (name: string) =>
    `Nắng sớm rải vàng khắp sân trường, hoa phượng đỏ rực trước dãy lớp học. ${name} khoác balo, hít một hơi thật sâu rồi tự nhủ: “Mai kiểm tra rồi, mình phải tìm lại hộp bút cho bằng được!”`,
  greetButton: (name: string) => `Chào ${name}`,
  soundToggle: 'Âm thanh',
  sceneLoading: 'Đang mở sân trường…',
  sceneFailed: 'Chưa mở được khung cảnh. Hãy tải lại trang.',
  /** Alternates so that screen readers announce every greeting. */
  greetings: [(name: string) => `${name}: “Chào cậu!”`, (name: string) => `${name}: “Tớ đây!”`],
  saving: 'Đang lưu…',
  saved: (name: string, greetings: number) =>
    `Cậu đã chào ${name} ${String(greetings)} lần. Đã lưu trên máy này.`,
  saveRetry: 'Thử lưu lại',
  offlineReady: 'Sẵn sàng chơi khi không có mạng.',
} as const;

/** The chapter. The storyteller says "bạn", like the story texts of packages/content. */
export const JOURNEY = {
  start: 'Đi học',
  resume: 'Tiếp tục',
  loading: 'Đang mở…',
  reopen: 'Mở lại bản lưu',

  map: 'Bản đồ',
  mapRegion: 'Bản đồ chương',
  backToYard: 'Về sân trường',
  /** Shorter, for the narrow button of the map. */
  yard: 'Sân trường',
  enterDay: (day: number) => `Vào ngày ${String(day)}`,
  reward: (coins: number, item: string | null) =>
    `Qua chương nhận ${String(coins)} xu${item === null ? '' : ` và ${item}`}.`,
  owned: (item: string, coins: number) => `Bạn đã có ${item} và ${String(coins)} xu.`,
  chooseCompanion: 'Bạn rủ ai đi cùng? Không đổi được giữa chương.',
  goWith: (name: string) => `Đi cùng ${name}`,
  hintsTitle: 'Manh mối đã có',
  noHints: 'Chưa có manh mối nào.',
  lastResult: 'Xem kết quả lượt trước',
  daysTitle: 'Các ngày',
  day: (day: number, title: string) => `Ngày ${String(day)} · ${title}`,
  dayStatus: { past: 'Đã qua', current: 'Hôm nay', locked: 'Chưa tới' },
  fight: { normal: 'Có trận đấu', miniboss: 'Có đối thủ mạnh', boss: 'Trận cuối chương' },

  diaryRegion: 'Nhật ký hôm nay',
  /** Name of the group of answers when the diary above holds the question. */
  choices: 'Các lựa chọn',
  spirit: (hp: number, maxHp: number) => `Tinh thần ${String(hp)}/${String(maxHp)}`,
  xp: (xp: number) => `EXP ${String(xp)}`,
  next: 'Đi tiếp',
  nextDay: 'Ngày tiếp theo',
  endChapter: 'Kết chương',
  passEnglish: 'Đi tiếp, không trả lời',
  battleTurnButton: (turn: number) => `Đánh lượt ${String(turn)}`,
  enemyHp: (hp: number, maxHp: number) => `HP ${String(hp)}/${String(maxHp)}`,
  shield: (shield: number) => `Khiên ${String(shield)}`,
  turnsPlayed: (turn: number, limit: number | null) =>
    limit === null ? `Đã đánh ${String(turn)} lượt` : `Đã đánh ${String(turn)}/${String(limit)} lượt`,

  auto: 'Tự đi',
  autoWaiting: 'Tự đi đang chờ bạn quyết định.',
  autoPaused: 'Tự đi tạm dừng.',
  autoEnglish: 'Tự đi sẽ bỏ qua phần tiếng Anh sau vài giây.',
  autoWalking: 'Đang tự đi.',

  supportPrompt: (xp: number) => `Bạn đã đạt ${String(xp)} EXP. Chọn một thẻ hỗ trợ.`,
  swapPrompt: 'Bạn được đổi một thẻ hỗ trợ, chỉ một lần trong chương.',
  swap: (from: string, to: string) => `Đổi ${from} lấy ${to}`,
  keepSupport: 'Giữ nguyên thẻ đang có',
  alreadyHeld: 'Bạn đang có một thẻ này.',
  revivePrompt: 'Bạn kiệt sức. Uống sữa để đánh tiếp?',
  revive: 'Uống sữa',
  reviveDetail: (turnsLeft: number | null) =>
    [
      'Hồi một nửa tinh thần. Mỗi chương chỉ có một hộp.',
      ...(turnsLeft === null ? [] : [`Còn ${String(turnsLeft)} lượt đánh, không thêm lượt.`]),
    ].join(' '),
  acceptDefeat: 'Dừng lượt này',
  acceptDefeatConfirm: 'Bạn chắc muốn dừng lượt này?',
  acceptDefeatBack: 'Khoan, chọn lại',
  acceptDefeatDetail: 'Lần sau chơi lại từ ngày 1. Bạn vẫn nhận xu theo số ngày đã qua.',

  xpGain: (amount: number) => `+${String(amount)} EXP`,
  spiritGain: (amount: number) => `+${String(amount)} tinh thần`,
  spiritFull: 'Tinh thần đã đầy',
  spiritPromiseCapped: (amount: number, missing: number) =>
    missing === 0
      ? `+${String(amount)} tinh thần, nhưng bạn đang đầy`
      : `+${String(amount)} tinh thần, bạn chỉ còn thiếu ${String(missing)}`,
  friendshipGain: (amount: number, name: string) => `+${String(amount)} thân thiết với ${name}`,
  hintPromise: '+1 manh mối',
  hintGain: (text: string) => `Manh mối: ${text}`,
  coins: (amount: number) => `+${String(amount)} xu`,

  answeredRight: 'Bạn trả lời đúng câu tiếng Anh.',
  answeredWrong: 'Bạn trả lời chưa đúng câu tiếng Anh. Truyện vẫn đi tiếp.',
  questionSkipped: 'Bạn bỏ qua phần tiếng Anh.',
  battleStarted: (enemy: string) => `Trong đầu bạn, trận đấu với ${enemy} bắt đầu.`,
  battleTurn: (
    turn: number,
    { dealt, absorbed, taken, healed }: Record<'dealt' | 'absorbed' | 'taken' | 'healed', number>,
  ) =>
    [
      `Lượt ${String(turn)}: gây ${String(dealt)}`,
      ...(absorbed > 0 ? [`khiên đỡ ${String(absorbed)}`] : []),
      `mất ${String(taken)}`,
      ...(healed > 0 ? [`hồi ${String(healed)}`] : []),
    ].join(', '),
  battleWon: (enemy: string, turns: number) => `Bạn thắng ${enemy} sau ${String(turns)} lượt.`,
  defeat: {
    exhausted: (enemy: string) => `Bạn thua ${enemy} vì hết tinh thần.`,
    out_of_turns: (enemy: string) => `Bạn thua ${enemy} vì hết lượt đánh.`,
  },
  exhausted: 'Bạn hết sạch tinh thần.',
  revived: (hp: number) => `Bạn uống sữa, tinh thần về ${String(hp)}.`,
  skillGained: (name: string) => `Bạn nhận “${name}”.`,
  skillRemoved: (name: string) => `Bạn cất thẻ “${name}”.`,
  dayEnded: (day: number) => `Hết ngày ${String(day)}.`,
  rewarded: 'Bạn nhận phần thưởng.',

  combatEffects: {
    none: 'Không có tác dụng trong trận.',
    extraHit: (every: number, percent: number) =>
      `Cứ ${String(every)} lượt đánh thêm một đòn bằng ${String(percent)}% sức.`,
    reduceDamage: (percent: number) => `Giảm ${String(percent)}% sát thương nhận vào.`,
    counter: (every: number, damage: number) =>
      `Cứ ${String(every)} lượt phản lại ${String(damage)} sát thương, xuyên giáp.`,
    addCrit: (percent: number) => `Thêm ${String(percent)} điểm phần trăm chí mạng.`,
    addAttack: (amount: number) => `+${String(amount)} kiến thức.`,
    increaseAttack: (percent: number) => `Tăng ${String(percent)}% sức đánh.`,
    healAtBattleStart: (amount: number) => `Hồi ${String(amount)} tinh thần đầu mỗi trận.`,
    healAtTurnStart: (every: number, amount: number) =>
      `Cứ ${String(every)} lượt hồi ${String(amount)} tinh thần.`,
  },

  saveRetry: 'Lưu lại',
  /** Short, because the story has to stay readable above it on a small screen with large type. */
  notSaved: 'Chưa lưu được lựa chọn vừa rồi.',
  storageFull: 'Máy hết chỗ trống nên chưa lưu được.',
  notOpened: 'Chưa mở được bản lưu. Trò chơi giữ nguyên dữ liệu trên máy.',
  newerSave: 'Bản lưu này thuộc phiên bản mới hơn của trò chơi. Hãy cập nhật rồi mở lại.',
  moved: 'Bản lưu trên máy vừa thay đổi. Đây là tiến trình mới nhất.',
  recovered: 'Bản lưu gần nhất bị hỏng nên trò chơi dùng bản ngay trước đó.',
  runBlocked: 'Lượt đang dở thuộc phiên bản khác nên chưa chơi tiếp được. Trò chơi giữ nguyên lượt đó.',
  refused: 'Lựa chọn này chưa dùng được. Tiến trình của bạn không đổi.',
} as const;

/** The end of a run, won or lost. */
export const OUTCOME = {
  title: { won: 'Bạn đã qua chương!', lost: 'Lượt này dừng ở đây', abandoned: 'Bạn đã bỏ lượt này' },
  replay: 'Chơi lại từ ngày 1',

  won: (enemy: string, turns: number, hp: number) =>
    `Bạn hạ ${enemy} ở lượt ${String(turns)}, còn ${String(hp)} tinh thần.`,
  noEnglish: 'Bạn qua chương mà không cần câu tiếng Anh nào.',
  answered: (right: number, all: number) => `Bạn trả lời đúng ${String(right)}/${String(all)} câu tiếng Anh.`,
  exhausted: (turn: number, enemy: string, left: number) =>
    `Bạn hết tinh thần ở lượt ${String(turn)}, khi ${enemy} còn ${String(left)} HP.`,
  outOfTurns: (turns: number, enemy: string, left: number) =>
    `Hết giờ! Đã đánh đủ ${String(turns)} lượt mà ${enemy} còn ${String(left)} HP.`,
  milkUsed: 'Hộp sữa của chương này đã uống rồi.',
  milkTooLate: 'Đây là lượt đánh cuối nên uống sữa cũng không kịp.',
  abandoned: (day: number) => `Bạn dừng ở ngày ${String(day)}. Bỏ lượt thì không nhận xu.`,

  rewardsTitle: 'Phần thưởng',
  coins: (amount: number) => `+${String(amount)} xu`,
  itemOnce: (item: string) => `${item}, chỉ nhận một lần`,
  itemOwned: (item: string) => `Bạn đã có ${item} từ lần qua chương trước`,
  coinsNow: (coins: number) => `Bạn đang có ${String(coins)} xu`,

  helpersTitle: 'Trong trận cuối, bạn có',
  extraHits: (count: number, damage: number) =>
    `Trận này: ${String(count)} đòn thêm, gây ${String(damage)} sát thương.`,
  counters: (damage: number) => `Trận này: phản lại ${String(damage)} sát thương.`,
  criticals: (count: number) => `Trận này: ${String(count)} đòn chí mạng.`,
  healed: (amount: number) => `Trận này: hồi ${String(amount)} tinh thần.`,
  milk: 'Hộp sữa',
  english: 'Câu tiếng Anh',
  pierced: (hits: number) => `Trận này: ${String(hits)} đòn xuyên giáp.`,

  tipsTitle: 'Lần sau thử xem',
  tryCompanion: (name: string, effect: string) => `Rủ ${name} đi cùng: ${effect}`,
  trySkill: (name: string, effect: string) => `Chọn “${name}”: ${effect}`,
  tryOther: 'Chọn hoạt động khác sau giờ học, hoặc đổi thẻ khác.',
} as const;

export const ABANDON = {
  ask: 'Bỏ lượt này…',
  prompt: (day: number) => `Bỏ lượt đang ở ngày ${String(day)}?`,
  keep: 'Không, giữ lượt này',
  confirm: 'Bỏ lượt',
  detail: 'Lần sau chơi lại từ ngày 1, lượt này không nhận xu. Xu, đồ và sổ tay đã có vẫn còn.',
} as const;

export const NOTEBOOK = {
  open: 'Mở sổ tay',
  region: 'Sổ tay tiếng Anh',
  title: 'Sổ tay',
  intro: 'Các câu bạn đã trả lời. Xem lại không tính điểm.',
  empty: 'Sổ còn trống. Câu tiếng Anh bạn trả lời sẽ nằm ở đây. Không trả lời câu nào vẫn qua chương được.',
  note: (level: 'A1' | 'A2', correct: boolean, times: number) =>
    [level, correct ? 'Đúng' : 'Chưa đúng', ...(times > 1 ? [`đã trả lời ${String(times)} lần`] : [])].join(' · '),
  openQuestion: 'Câu đang chờ bạn trả lời tạm chưa hiện ở đây.',
  close: 'Đóng sổ',
} as const;

/** Name, looks and level of the student. */
export const STUDENT = {
  create: 'Tạo hồ sơ',
  createNote: 'Hồ sơ có tên, dáng vẻ và trình độ tiếng Anh. Để sau cũng được.',
  edit: 'Sửa hồ sơ',

  region: 'Hồ sơ học sinh',
  title: 'Học sinh',
  name: 'Tên',
  nameNote: (max: number) => `Tối đa ${String(max)} ký tự. Tên chỉ lưu trên máy này.`,
  nameInvalid: (max: number) => `Tên cần có chữ hoặc số, và không quá ${String(max)} ký tự.`,

  bodyTitle: 'Dáng',
  bodies: { 'body.boy': 'Nam sinh', 'body.girl': 'Nữ sinh' } satisfies Record<BodyId, string>,
  hairTitle: 'Tóc',
  hairs: {
    'hair.spiky': 'Tóc ngắn',
    'hair.bob': 'Tóc ngang vai',
    'hair.ponytail': 'Tóc đuôi ngựa',
  } satisfies Record<HairId, string>,
  shirtTitle: 'Áo',
  shirts: {
    'shirt.uniform': 'Đồng phục',
    'shirt.sport': 'Áo thể thao',
    'shirt.hoodie': 'Áo hoodie',
  } satisfies Record<ShirtId, string>,
  shirtLocked: (chapter: string, title: string) => `Mở khi qua Chương ${chapter}: ${title}`,

  levelTitle: 'Trình độ tiếng Anh',
  levels: { A1: 'A1 · Dễ hơn', A2: 'A2 · Khó hơn' },
  levelNote:
    'Cấp bạn chọn đứng trước trong mỗi câu, và câu nào bạn cũng chọn được cấp kia. Đổi trình độ không làm mất câu đã học.',
  example: 'Ví dụ:',

  cancel: 'Hủy',
  save: 'Lưu thay đổi',
  /** Short, because both stay on the screen with large type. */
  notSaved: 'Chưa lưu được hồ sơ. Bấm “Lưu lại” ở đây hoặc ngoài sân trường.',
  storageFull: 'Máy hết chỗ trống nên chưa lưu được hồ sơ. Bấm “Lưu lại” ở đây hoặc ngoài sân trường.',
  moved: 'Bản lưu trên máy vừa thay đổi nên hồ sơ này chưa lưu. Bấm “Lưu thay đổi” lần nữa nếu vẫn muốn dùng.',
  dropped: 'Bản lưu trên máy vừa thay đổi nên phần bạn sửa trong hồ sơ không được lưu.',
} as const;

/** Gear and habits. Names, stats and prices come from packages/content. */
export const BAG = {
  open: 'Mở balo',
  region: 'Balo',
  title: 'Balo',
  coins: (coins: number) => `Bạn có ${String(coins)} xu.`,
  slots: { pen: 'Bút', tool: 'Dụng cụ', shoes: 'Giày' } satisfies Record<GearSlot, string>,

  /** Order in every list of stats. */
  stats: { attack: 'Kiến thức', critPercent: 'Chí mạng', maxHp: 'Tinh thần' } satisfies Record<keyof BaseStats, string>,
  value: { attack: '', critPercent: '%', maxHp: '' } satisfies Record<keyof BaseStats, string>,
  /** What an item adds. Not "5%", which could be read as a twentieth of the chance. */
  bonus: {
    attack: (amount: number) => `+${String(amount)} kiến thức`,
    critPercent: (amount: number) => `+${String(amount)} điểm phần trăm chí mạng`,
    maxHp: (amount: number) => `+${String(amount)} tinh thần`,
  } satisfies Record<keyof BaseStats, (amount: number) => string>,
  nextRun: 'Chỉ số khi bắt đầu lượt mới',
  thisRun: (stats: string) => `Lượt đang chơi giữ nguyên: ${stats}. Thay đổi ở đây dùng từ lượt sau.`,

  worn: 'Đang mang',
  level: (level: number, max: number) => `Bậc ${String(level)}/${String(max)}`,
  ifWorn: (changes: string) => `Nếu mang: ${changes}`,
  ifChosen: (changes: string) => `Nếu chọn: ${changes}`,
  sameStats: 'chỉ số không đổi',
  ifUpgraded: (changes: string) => `Nếu nâng: ${changes}`,
  /** An upgrade alone changes nothing while the item is not worn. */
  ifUpgradedAndWorn: (changes: string) => `Nếu nâng và mang: ${changes}`,
  locked: (chapter: string, title: string) => `Nhận khi qua Chương ${chapter}: ${title}`,
  wear: 'Mang',
  takeOff: 'Cất đi',
  upgrade: (level: number, price: number) => `Nâng bậc ${String(level)} · ${String(price)} xu`,
  missing: (coins: number) => `Còn thiếu ${String(coins)} xu.`,
  maxLevel: 'Đã đạt bậc cao nhất.',

  habitTitle: 'Thói quen',
  habitNote: (price: number) => `Chọn một thói quen, giá ${String(price)} xu. Sau đó đổi lúc nào cũng được, không mất xu.`,
  habitOwned: 'Đổi thói quen không mất xu.',
  practised: 'Đang giữ',
  buyHabit: (price: number) => `Tập · ${String(price)} xu`,
  changeHabit: 'Đổi sang',

  /** Said after the change was saved. */
  done: {
    wear: (name: string) => `Đã mang ${name}.`,
    take_off: (name: string) => `Đã cất ${name}.`,
    upgrade: (name: string, level: number, coins: number) =>
      `Đã nâng ${name} lên bậc ${String(level)}. Còn ${String(coins)} xu.`,
    choose_habit: (name: string, coins: number) => `Thói quen: ${name}. Còn ${String(coins)} xu.`,
  },
} as const;

/** English prompts. The questions themselves come from packages/content. */
export const QUESTION = {
  offer: (reward: string) => `Trả lời đúng: ${reward}. Bỏ qua hay trả lời sai đều không mất gì.`,
  battleOffer: (hits: number) => `Trả lời đúng: ${String(hits)} đòn xuyên giáp ở trang hai.`,
  open: (level: 'A1' | 'A2') => `Thử câu ${level}`,
  /** Short, because large type leaves little room for the question above it. */
  skip: 'Bỏ qua',
  help: { transcript: 'Đọc lời thoại', hint: 'Xem gợi ý' },
  hint: (text: string) => `Gợi ý: ${text}`,
  hintCard: 'Cho xem gợi ý ở mỗi câu tiếng Anh.',

  listen: 'Nghe',
  listenAgain: 'Nghe lại',
  muted: 'Âm thanh đang tắt. Bật loa ở góc trên, hoặc đọc lời thoại.',
  noSound: {
    audio_unavailable: 'Máy chưa phát được tiếng. Bạn đọc lời thoại thay nhé.',
    audio_blocked: 'Chưa có tiếng. Chạm lại, hoặc đọc lời thoại.',
    clip_unavailable: 'Câu này chưa có tiếng. Bạn đọc lời thoại thay nhé.',
  },

  right: 'Đúng rồi!',
  wrong: 'Chưa đúng, không sao cả.',
  chosen: 'Bạn chọn:',
  answer: 'Đáp án:',
  example: 'Ví dụ khác:',
  done: 'Đi tiếp',
} as const;

/** The battle screen. */
export const BATTLE = {
  skip: 'Bỏ qua hiệu ứng',
  pause: 'Tạm dừng',
  paused: 'Trận đấu tạm dừng.',
  speedLabel: { 1: 'Hiệu ứng ×1', 2: 'Hiệu ứng ×2', off: 'Hiệu ứng tắt' },
  diary: 'Nhật ký',
  skills: 'Kỹ năng',
  skillsTitle: 'Kỹ năng đang có',
  noSkills: 'Chưa có kỹ năng nào.',
  held: (name: string, count: number) => (count === 1 ? name : `${name} ×${String(count)}`),

  armor: (armor: number) => `Giáp ${String(armor)}`,
  armorBreak: (hits: number) => `${String(hits)} đòn tới xuyên giáp`,
  heavyNext: (bonus: number) => `Coi chừng: lượt tới có đòn mạnh, thêm ${String(bonus)} sát thương!`,
  heavyAt: (turn: number) => `Đòn mạnh ở lượt ${String(turn)}`,

  captionHeal: (amount: number) => `+${String(amount)} tinh thần`,
  captionShield: (shield: number) => `Dựng khiên ${String(shield)}`,
  captionHit: (
    {
      by,
      critical,
      brokeArmor,
      absorbed,
    }: {
      readonly by: 'main_hit' | 'extra_hit' | 'counter';
      readonly critical: boolean;
      readonly brokeArmor: boolean;
      readonly absorbed: number;
    },
    dealt: number,
  ) =>
    [
      ...(by === 'extra_hit' ? ['Đòn thêm!'] : by === 'counter' ? ['Phản đòn!'] : []),
      ...(critical ? ['Chí mạng!'] : []),
      ...(brokeArmor ? ['Xuyên giáp!'] : []),
      `Gây ${String(dealt)}${absorbed > 0 ? `, khiên đỡ ${String(absorbed)}` : ''}`,
    ].join(' '),
  captionFlip: (armor: number) => `Lật sang trang hai! Giáp ${String(armor)}`,
  captionStrike: (heavy: boolean, lost: number) => `${heavy ? 'Đòn mạnh! ' : ''}Mất ${String(lost)}`,
  captionEnd: { won: 'Thắng rồi!', exhausted: 'Hết tinh thần…', out_of_turns: 'Hết lượt đánh…' },

  /** Diary lines below the totals of a turn. */
  turnNotes: (turn: number, notes: readonly string[]) => `Lượt ${String(turn)}: ${notes.join(', ')}`,
  noteShield: (shield: number) => `đối thủ dựng khiên ${String(shield)}`,
  noteCritical: 'có chí mạng',
  noteExtraHit: (dealt: number) => `đòn thêm gây ${String(dealt)}`,
  noteCounter: (dealt: number) => `phản đòn gây ${String(dealt)}`,
  notePierced: (left: number) => `xuyên giáp, còn ${String(left)} đòn xuyên giáp`,
  noteHeavy: 'chịu đòn mạnh',
  flipped: (enemy: string, armor: number) =>
    `${enemy} lật sang trang hai, lộ giáp ${String(armor)}. Sức mỗi đòn của bạn giảm ${String(armor)}.`,
} as const;

export const SAVE_ERROR_TEXT: Record<SaveErrorCode, string> = {
  storage_unavailable: 'Chưa mở được chỗ lưu trên máy. Cậu vẫn chơi được, nhưng lần này chưa lưu.',
  storage_full: 'Máy hết chỗ trống nên chưa lưu được. Bản lưu trước vẫn còn.',
  storage_failed: 'Chưa lưu hoặc đọc được dữ liệu. Bản lưu trước không bị thay đổi.',
  save_unreadable: 'Không đọc được bản lưu cũ. Trò chơi giữ nguyên bản đó và chưa lưu thêm.',
};

export const SOUND_ERROR_TEXT: Record<SoundError['code'], string> = {
  // Kept short: shown after the greeting, also on a small screen with large type.
  audio_unavailable: 'Máy chưa phát được tiếng.',
  audio_blocked: 'Chưa có tiếng, chạm lại nhé.',
  clip_unavailable: 'Chưa có tệp tiếng.',
};

export const PLATFORM_ERROR_TEXT: Record<PlatformError['code'], string> = {
  unsupported_platform: 'Nền tảng này chưa được hỗ trợ.',
};
