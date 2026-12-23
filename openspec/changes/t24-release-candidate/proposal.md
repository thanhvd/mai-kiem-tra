# T24 · Bản ứng viên

## Why

Sửa lỗi chặn, khóa bản ứng viên, ghi thay đổi, hướng dẫn hỗ trợ và diễn tập quay lui trên bản lưu đã nâng cấp.

## What Changes

- Gắn bằng chứng QA áp dụng với SHA và phiên bản dữ liệu, ghi mục chưa áp dụng.
- Đối chiếu T24 tại mục 10 và mục 11 của `docs/Mai-Kiem-Tra-Plan.md`.
- Giới hạn trong phạm vi P5 · T24. Không cấp quyền phát hành.

## Capabilities

### New Capabilities

- `release-management` — Bản ứng viên

### Modified Capabilities

Không thay thế yêu cầu có mã khác. Mỗi yêu cầu mới có mã riêng.

## Impact

Đầu mối `mkt-orchestrator`. Phụ thuộc nghiệm thu T21, T22, T23. Đối chiếu QA01, QA02, QA03, QA04, QA05, QA06, QA07, QA08, QA09, QA10, QA11, QA12 khi có dữ liệu phù hợp. Cần bằng chứng người thật, quyền hoặc quyết định theo plan. Không tự archive.
