# T14 · Trang bị và thói quen

## Why

Sáu món, ba ô, hai bậc, hai lựa chọn thói quen. Hiển thị chỉ số thay đổi và kiểm thử thiếu tiền, đổi đồ khi đang trong lượt.

## What Changes

- Tách sáu món, ba ô, hai bậc và hai thói quen khỏi snapshot chỉ số của lượt.
- Đối chiếu T14 tại mục 10 và mục 07 của `docs/Mai-Kiem-Tra-Plan.md`.
- Giới hạn trong phạm vi P3 · T14. Không cấp quyền phát hành.

## Capabilities

### New Capabilities

- `equipment-system` — Trang bị và thói quen

### Modified Capabilities

Không thay thế yêu cầu có mã khác. Mỗi yêu cầu mới có mã riêng.

## Impact

Đầu mối `mkt-gameplay`. Phụ thuộc nghiệm thu T13. Đối chiếu QA05 khi có dữ liệu phù hợp. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.
