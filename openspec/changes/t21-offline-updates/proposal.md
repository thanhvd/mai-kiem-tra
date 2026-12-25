# T21 · Cập nhật và nhập bản lưu

## Why

Đóng gói offline, cập nhật có quay lui, xuất nhập bản lưu khách. Thử thiếu dung lượng và gián đoạn tải gói.

## What Changes

- Tải vào vùng tạm, kiểm phiên bản rồi chuyển nguyên tử, giữ gói đang dùng.
- Đối chiếu T21 tại mục 10 và mục 08 của `docs/Mai-Kiem-Tra-Plan.md`.
- Giới hạn trong phạm vi P5 · T21. Không cấp quyền phát hành.

## Capabilities

### New Capabilities

- `save-system` — Cập nhật và nhập bản lưu

### Modified Capabilities

Không thay thế yêu cầu có mã khác. Mỗi yêu cầu mới có mã riêng.

## Impact

Đầu mối `mkt-platform`. Phụ thuộc nghiệm thu T07, T20. Đối chiếu QA05, QA06, QA07, QA12 khi có dữ liệu phù hợp. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.
