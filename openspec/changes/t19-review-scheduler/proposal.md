# T19 · Ôn theo mục tiêu

## Why

Xây sổ theo mục tiêu, chọn câu ưu tiên, lịch ôn, đổi trình độ. Dùng đồng hồ giả lập để kiểm tra mốc 1/3/7/14 ngày.

## What Changes

- Chọn câu ưu tiên bằng đồng hồ truyền vào và lịch riêng từng trình độ.
- Đối chiếu T19 tại mục 10 và mục 06,07 của `docs/Mai-Kiem-Tra-Plan.md`.
- Giới hạn trong phạm vi P4 · T19. Không cấp quyền phát hành.

## Capabilities

### New Capabilities

- `learning-review` — Ôn theo mục tiêu

### Modified Capabilities

Không thay thế yêu cầu có mã khác. Mỗi yêu cầu mới có mã riêng.

## Impact

Đầu mối `mkt-gameplay`. Phụ thuộc nghiệm thu T13, T18. Đối chiếu QA02, QA09 khi có dữ liệu phù hợp. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.
