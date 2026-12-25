# T10 · Cơ hội tiếng Anh

## Why

Nạp 24 câu mẫu. Tích hợp lựa chọn hình, nghe và câu phản công. Thử bỏ qua, trả lời sai, đúng, đóng ứng dụng khi đang chọn.

## What Changes

- Tách nội dung câu và hiệu ứng theo ID, nạp 24 câu có 4 câu nghe.
- Đối chiếu T10 tại mục 10 và mục 05,06 của `docs/Mai-Kiem-Tra-Plan.md`.
- Giới hạn trong phạm vi P2 · T10. Không cấp quyền phát hành.

## Capabilities

### New Capabilities

- `english-learning` — Cơ hội tiếng Anh

### Modified Capabilities

Không thay thế yêu cầu có mã khác. Mỗi yêu cầu mới có mã riêng.

## Impact

Đầu mối `mkt-content`. Phụ thuộc nghiệm thu T07, T09. Đối chiếu QA01, QA02, QA09 khi có dữ liệu phù hợp. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.
