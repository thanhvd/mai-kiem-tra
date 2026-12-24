import type { PlatformError, SoundError } from '@mkt/platform';
import type { SaveErrorCode } from './save/save-session.ts';

/** Every visible string of the app. T08 moves these into packages/content when it connects the chapter. */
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
  saving: 'Đang lưu…',
  saved: (greetings: number) =>
    `Cậu đã chào Minh ${String(greetings)} lần. Đã lưu trên máy này.`,
  saveRetry: 'Thử lưu lại',
  offlineReady: 'Sẵn sàng chơi khi không có mạng.',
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
};

export const PLATFORM_ERROR_TEXT: Record<PlatformError['code'], string> = {
  unsupported_platform: 'Nền tảng này chưa được hỗ trợ.',
};
