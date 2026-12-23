# T05 · Phát lại hành động

## Why

Viết bộ xử lý hành động có seed, sự kiện và nhật ký. Kiểm tra lặp 100 lượt với cùng đầu vào và so toàn bộ trạng thái cuối.

## What Changes

- Dùng bộ xử lý thuần với đồng hồ đầu vào và RNG tách cho trận và câu hỏi.
- Đối chiếu T05 tại mục 10 và mục 02,08 của `docs/Mai-Kiem-Tra-Plan.md`.
- Giới hạn trong phạm vi P1 · T05. Không cấp quyền phát hành.

## Capabilities

### New Capabilities

- `game-core` — Phát lại hành động

### Modified Capabilities

Không thay thế yêu cầu có mã khác. Mỗi yêu cầu mới có mã riêng.

## Impact

Đầu mối `mkt-gameplay`. Phụ thuộc nghiệm thu T04. Đối chiếu QA08 khi có dữ liệu phù hợp. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.
