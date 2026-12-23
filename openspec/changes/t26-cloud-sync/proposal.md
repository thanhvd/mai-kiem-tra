# T26 · Liên kết và xung đột

## Why

Thử liên kết hồ sơ khách, xung đột hai thiết bị, đồng bộ lại khi offline, hủy liên kết và xóa dữ liệu. Thử quyền truy cập bằng hai tài khoản thử riêng.

## What Changes

- Tách dữ liệu khách và tài khoản, thử hai hồ sơ trên môi trường được phép.
- Đối chiếu T26 tại mục 10 và mục 08,12 của `docs/Mai-Kiem-Tra-Plan.md`.
- Giới hạn trong phạm vi P6 · T26. Không cấp quyền phát hành.

## Capabilities

### New Capabilities

- `cloud-sync` — Liên kết và xung đột

### Modified Capabilities

Không thay thế yêu cầu có mã khác. Mỗi yêu cầu mới có mã riêng.

## Impact

Đầu mối `mkt-platform`. Phụ thuộc nghiệm thu T07, T21, T25. Đối chiếu QA10, QA12 khi có dữ liệu phù hợp. Cần bằng chứng người thật, quyền hoặc quyết định theo plan. Không tự archive.
