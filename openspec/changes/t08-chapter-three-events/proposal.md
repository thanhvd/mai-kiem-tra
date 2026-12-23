# T08 · Hành trình C3

## Why

Nối bản đồ, nhật ký và sự kiện D1–D10. Hiện tác dụng của ba lựa chọn ngày 8, cho kiểm tra cả chế độ bấm tay và Tự đi.

## What Changes

- Nối D1–D10, bản đồ, nhật ký, bước tay và Tự đi qua cùng lệnh core.
- Đối chiếu T08 tại mục 10 và mục 02,03 của `docs/Mai-Kiem-Tra-Plan.md`.
- Giới hạn trong phạm vi P2 · T08. Không cấp quyền phát hành.

## Capabilities

### New Capabilities

- `chapter-progression` — Hành trình C3
- `skill-system` — Hành trình C3

### Modified Capabilities

Không thay thế yêu cầu có mã khác. Mỗi yêu cầu mới có mã riêng.

## Impact

Đầu mối `mkt-ui`. Phụ thuộc nghiệm thu T04, T05, T07. Đối chiếu QA01, QA08 khi có dữ liệu phù hợp. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.
