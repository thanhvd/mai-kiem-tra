# T27 · Quyền trang phục

## Why

Chỉ thử một gói trang phục khi đủ điều kiện. Kiểm tra hủy mua, mất mạng, gửi trùng, hoàn tiền và khôi phục quyền sở hữu trên sandbox. Có thể phát hành giới hạn với cửa hàng tắt.

## What Changes

- Chỉ dùng sandbox khi được phép, tách giao dịch khỏi save khách.
- Đối chiếu T27 tại mục 10 và mục 07,12 của `docs/Mai-Kiem-Tra-Plan.md`.
- Giới hạn trong phạm vi P6 · T27. Không cấp quyền phát hành.

## Capabilities

### New Capabilities

- `game-economy` — Quyền trang phục

### Modified Capabilities

Không thay thế yêu cầu có mã khác. Mỗi yêu cầu mới có mã riêng.

## Impact

Đầu mối `mkt-platform`. Phụ thuộc nghiệm thu T25, T26. Đối chiếu QA10, QA11 khi có dữ liệu phù hợp. Cần bằng chứng người thật, quyền hoặc quyết định theo plan. Không tự archive.
