# T09 · Hiển thị trận đấu

## Why

Tạo ba loại trận, hoạt cảnh lật trang và ngăn nhật ký. Hiệu ứng chậm, tua ×2 hoặc tắt đều dẫn tới cùng kết quả.

## What Changes

- Phaser đọc sự kiện, DOM hiển thị nhật ký và kỹ năng, core quyết định kết quả.
- Đối chiếu T09 tại mục 10 và mục 04,05 của `docs/Mai-Kiem-Tra-Plan.md`.
- Giới hạn trong phạm vi P2 · T09. Không cấp quyền phát hành.

## Capabilities

### New Capabilities

- `ui-ux` — Hiển thị trận đấu

### Modified Capabilities

Không thay thế yêu cầu có mã khác. Mỗi yêu cầu mới có mã riêng.

## Impact

Đầu mối `mkt-ui`. Phụ thuộc nghiệm thu T06, T08. Đối chiếu QA03, QA08 khi có dữ liệu phù hợp. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.
