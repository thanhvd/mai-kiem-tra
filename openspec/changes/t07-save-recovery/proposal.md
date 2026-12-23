# T07 · Lưu nguyên tử

## Why

Lưu phiên bản, khôi phục, nâng schema và sổ giao dịch. Gửi lặp hành động nhận thưởng 100 lần, số dư chỉ tăng một lần.

## What Changes

- Ghi snapshot, commandId, expectedRevision và ledger trước hiệu ứng.
- Đối chiếu T07 tại mục 10 và mục 08 của `docs/Mai-Kiem-Tra-Plan.md`.
- Giới hạn trong phạm vi P1 · T07. Không cấp quyền phát hành.

## Capabilities

### New Capabilities

- `save-system` — Lưu nguyên tử

### Modified Capabilities

Không thay thế yêu cầu có mã khác. Mỗi yêu cầu mới có mã riêng.

## Impact

Đầu mối `mkt-platform`. Phụ thuộc nghiệm thu T05. Đối chiếu QA02, QA05, QA12 khi có dữ liệu phù hợp. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.
