import type { PlatformError, SoundError } from '@mkt/platform';

/** Every visible string of the app. T04 moves these into packages/content. */
export const STRINGS = {
  title: 'Mai Kiểm Tra!',
  storyRegion: 'Câu chuyện',
  story:
    'Nắng sớm rải vàng khắp sân trường, hoa phượng đỏ rực trước dãy lớp học. Minh khoác balo, hít một hơi thật sâu rồi tự nhủ: “Mai kiểm tra rồi, mình phải tìm lại hộp bút cho bằng được!”',
  greetButton: 'Chào Minh',
  soundToggle: 'Âm thanh',
  sceneLoading: 'Đang mở sân trường…',
  sceneFailed: 'Chưa mở được khung cảnh. Hãy tải lại trang.',
  /** Alternates so that screen readers announce every greeting. */
  greetings: ['Minh: “Chào cậu!”', 'Minh: “Tớ đây!”'],
} as const;

export const SOUND_ERROR_TEXT: Record<SoundError['code'], string> = {
  // Kept short: shown after the greeting, also on a small screen with large type.
  audio_unavailable: 'Máy chưa phát được tiếng.',
  audio_blocked: 'Chưa có tiếng, chạm lại nhé.',
};

export const PLATFORM_ERROR_TEXT: Record<PlatformError['code'], string> = {
  unsupported_platform: 'Nền tảng này chưa được hỗ trợ.',
};
