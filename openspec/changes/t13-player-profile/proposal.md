# T13 · Hồ sơ học sinh

## Why

Tạo hồ sơ, chọn trình độ, thay trang phục và tên. Lưu, hủy và khôi phục chính xác sau khi khởi động lại.

## What Changes

- Tách bản nháp chỉnh sửa khỏi profile đang lưu.
- Đối chiếu T13 tại mục 10 và mục 04,07 của `docs/Mai-Kiem-Tra-Plan.md`.
- Giới hạn trong phạm vi P3 · T13. Không cấp quyền phát hành.

## Capabilities

### New Capabilities

- `character-system` — Hồ sơ học sinh

### Modified Capabilities

Không thay thế yêu cầu có mã khác. Mỗi yêu cầu mới có mã riêng.

## Impact

Đầu mối `mkt-ui`. Phụ thuộc nghiệm thu T07, T12. Đối chiếu QA09 khi có dữ liệu phù hợp. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.
