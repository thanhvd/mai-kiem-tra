# T18 · Ngân hàng câu hỏi

## Why

Hoàn thiện 120 câu, 24 audio, phương án đọc thay thế, ba dạng tương tác bổ sung và công cụ xuất báo cáo thiếu nội dung.

## What Changes

- Quản lý ID, cấp độ, mục tiêu, transcript và phương án thay thế cùng ba dạng bổ sung.
- Đối chiếu T18 tại mục 10 và mục 06,09 của `docs/Mai-Kiem-Tra-Plan.md`.
- Giới hạn trong phạm vi P4 · T18. Không cấp quyền phát hành.

## Capabilities

### New Capabilities

- `english-learning` — Ngân hàng câu hỏi

### Modified Capabilities

Không thay thế yêu cầu có mã khác. Mỗi yêu cầu mới có mã riêng.

## Impact

Đầu mối `mkt-content`. Phụ thuộc nghiệm thu T10, T17. Đối chiếu QA01, QA09 khi có dữ liệu phù hợp. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.
