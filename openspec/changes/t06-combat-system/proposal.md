# T06 · Thứ tự chiến đấu

## Why

Dựng thứ tự chiến đấu, ba kỹ năng, hai bạn, lượt giới hạn, chuyển pha, phá giáp và hồi sinh. Đối chiếu sáu cặp trong mục 05.

## What Changes

- Xử lý hồi, đòn chính, đòn phụ, phản công và kết thúc trong core, chạy mô phỏng độc lập.
- Đối chiếu T06 tại mục 10 và mục 05 của `docs/Mai-Kiem-Tra-Plan.md`.
- Giới hạn trong phạm vi P1 · T06. Không cấp quyền phát hành.

## Capabilities

### New Capabilities

- `combat-system` — Thứ tự chiến đấu
- `game-balance` — Đối chiếu xác suất và ngưỡng

### Modified Capabilities

Không thay thế yêu cầu có mã khác. Mỗi yêu cầu mới có mã riêng.

## Impact

Đầu mối `mkt-gameplay`. Phụ thuộc nghiệm thu T05. Đối chiếu QA03, QA04, QA08 khi có dữ liệu phù hợp. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.
