# T28 · Mở nhóm giới hạn

## Why

Mở nhóm nhỏ, quan sát lỗi và phản hồi, chỉ tăng phạm vi khi phục hồi dữ liệu đã được xác nhận. Ghi quyết định tiếp tục, sửa hay dừng.

## What Changes

- Ghi quyết định mở, sửa hoặc dừng cùng phạm vi và bản quay lui.
- Đối chiếu T28 tại mục 10 và mục 11,12 của `docs/Mai-Kiem-Tra-Plan.md`.
- Giới hạn trong phạm vi P6 · T28. Không cấp quyền phát hành.

## Capabilities

### New Capabilities

- `release-management` — Mở nhóm giới hạn

### Modified Capabilities

Không thay thế yêu cầu có mã khác. Mỗi yêu cầu mới có mã riêng.

## Impact

Đầu mối `mkt-orchestrator`. Phụ thuộc nghiệm thu T24, T25, T26, T27. Đối chiếu QA05, QA10, QA11 khi có dữ liệu phù hợp. Cần bằng chứng người thật, quyền hoặc quyết định theo plan. Không tự archive.
