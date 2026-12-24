# T04 · Dữ liệu ngày học

## Why

Đặc tả schema, ID, trạng thái và 10 ngày mẫu. Từ chối tham chiếu sai, lựa chọn không hợp lệ và ngõ cụt.

## What Changes

- Dùng schema có phiên bản, kiểm ID và đồ thị sự kiện trong packages/content.
- Đối chiếu T04 tại mục 10 và mục 03,08 của `docs/Mai-Kiem-Tra-Plan.md`.
- Giới hạn trong phạm vi P1 · T04. Không cấp quyền phát hành.

## Capabilities

### New Capabilities

- `chapter-progression` — Dữ liệu ngày học

### Modified Capabilities

Không thay thế yêu cầu có mã khác. Mỗi yêu cầu mới có mã riêng.

## Impact

Đầu mối `mkt-content`. Phụ thuộc nghiệm thu T01. Đối chiếu QA01 khi có dữ liệu phù hợp. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.
