# T11 · Thua, hồi và kết chương

## Why

Nối thua, sữa, chơi lại, nhận hộp bút và xem câu trong sổ. Không có nút thắng giả lập trong bản người chơi.

## What Changes

- Dùng trạng thái kết thúc, sữa, hộp bút và mục sổ chung cho mọi nhánh.
- Đối chiếu T11 tại mục 10 và mục 02,03,05 của `docs/Mai-Kiem-Tra-Plan.md`.
- Giới hạn trong phạm vi P2 · T11. Không cấp quyền phát hành.

## Capabilities

### New Capabilities

- `game-core` — Thua, hồi và kết chương

### Modified Capabilities

Không thay thế yêu cầu có mã khác. Mỗi yêu cầu mới có mã riêng.

## Impact

Đầu mối `mkt-ui`. Phụ thuộc nghiệm thu T09, T10. Đối chiếu QA02, QA04, QA05 khi có dữ liệu phù hợp. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.
