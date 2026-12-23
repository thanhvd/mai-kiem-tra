# T15 · Bạn đồng hành

## Why

Lan và Nam, khóa lựa chọn từ lúc bắt đầu lượt. Duyệt toàn bộ 12 màn ở trạng thái mới, dở dang, hoàn thành và offline.

## What Changes

- Khóa Lan hoặc Nam theo lượt và rà 12 màn ở các trạng thái.
- Đối chiếu T15 tại mục 10 và mục 04,05,07 của `docs/Mai-Kiem-Tra-Plan.md`.
- Giới hạn trong phạm vi P3 · T15. Không cấp quyền phát hành.

## Capabilities

### New Capabilities

- `companion-system` — Bạn đồng hành

### Modified Capabilities

Không thay thế yêu cầu có mã khác. Mỗi yêu cầu mới có mã riêng.

## Impact

Đầu mối `mkt-ui`. Phụ thuộc nghiệm thu T14. Đối chiếu QA06, QA09 khi có dữ liệu phù hợp. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.
