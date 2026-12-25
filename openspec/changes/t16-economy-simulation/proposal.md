# T16 · Thu chi xuyên chương

## Why

Kiểm tra thu chi cả tuyến. Chạy hồ sơ không cày, hồ sơ thua ba lần, hồ sơ tối đa và kiểm tra không có nhu cầu trả tiền để đi tiếp.

## What Changes

- Mô phỏng sổ thu chi theo profile và phân biệt fixture với nội dung thật.
- Đối chiếu T16 tại mục 10 và mục 07 của `docs/Mai-Kiem-Tra-Plan.md`.
- Giới hạn trong phạm vi P3 · T16. Không cấp quyền phát hành.

## Capabilities

### New Capabilities

- `game-economy` — Thu chi xuyên chương

### Modified Capabilities

Không thay thế yêu cầu có mã khác. Mỗi yêu cầu mới có mã riêng.

## Impact

Đầu mối `mkt-balance`. Phụ thuộc nghiệm thu T14, T15. Đối chiếu QA01, QA11 khi có dữ liệu phù hợp. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.
