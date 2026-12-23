# T03 · Vòng đời ứng dụng

## Why

Đóng gói thử Android/iOS. Ghi model máy, hệ điều hành, thời gian vào cảnh, FPS, chế độ tiết kiệm pin và lỗi khi đổi ứng dụng. Xác nhận bước lưu mở lại kể cả mất mạng.

## What Changes

- Tách adapter lưu và audio của Capacitor, đo riêng từng nền tảng.
- Đối chiếu T03 tại mục 10 và mục 08,11 của `docs/Mai-Kiem-Tra-Plan.md`.
- Giới hạn trong phạm vi P0 · T03. Không cấp quyền phát hành.

## Capabilities

### New Capabilities

- `cross-platform` — Vòng đời ứng dụng

### Modified Capabilities

Không thay thế yêu cầu có mã khác. Mỗi yêu cầu mới có mã riêng.

## Impact

Đầu mối `mkt-platform`. Phụ thuộc nghiệm thu T02. Đối chiếu QA05, QA06 khi có dữ liệu phù hợp. Cần bằng chứng người thật, quyền hoặc quyết định theo plan. Không tự archive.
