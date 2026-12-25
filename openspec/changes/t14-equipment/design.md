# Trang bị và thói quen

## Context

P3 · T14 · mkt-gameplay. Sáu món, ba ô, hai bậc, hai lựa chọn thói quen. Hiển thị chỉ số thay đổi và kiểm thử thiếu tiền, đổi đồ khi đang trong lượt.

## Goals / Non-Goals

Tách sáu món, ba ô, hai bậc và hai thói quen khỏi snapshot chỉ số của lượt. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Tách sáu món, ba ô, hai bậc và hai thói quen khỏi snapshot chỉ số của lượt.
2. Dùng T14-A để chứng minh hành vi khi so sánh rồi nâng cấp một món đủ xu. Kết quả quan sát được là hiện chênh lệch và trừ xu đúng một lần.
3. Kiểm riêng T14-B khi thiếu tiền hoặc đổi đồ giữa lượt. Yêu cầu chặn giao dịch sai và giữ nguyên chỉ số lượt đang chạy.
4. Ghi bằng chứng đã lọc vào dòng T14 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T13. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.

## Migration Plan

Đối chiếu diff và các ca QA05 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
