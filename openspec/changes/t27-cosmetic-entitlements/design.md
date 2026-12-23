# Quyền trang phục

## Context

P6 · T27 · mkt-platform. Chỉ thử một gói trang phục khi đủ điều kiện. Kiểm tra hủy mua, mất mạng, gửi trùng, hoàn tiền và khôi phục quyền sở hữu trên sandbox. Có thể phát hành giới hạn với cửa hàng tắt.

## Goals / Non-Goals

Chỉ dùng sandbox khi được phép, tách giao dịch khỏi save khách. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Chỉ dùng sandbox khi được phép, tách giao dịch khỏi save khách.
2. Dùng T27-A để chứng minh hành vi khi thử hủy, mất mạng, gửi trùng, hoàn tiền và khôi phục. Kết quả quan sát được là quyền thay đổi một lần theo giao dịch xác minh.
3. Kiểm riêng T27-B khi thiếu điều kiện hoặc hoãn cửa hàng. Yêu cầu ghi hoãn, cửa hàng tắt, cốt truyện và ôn tập không đổi.
4. Ghi bằng chứng đã lọc vào dòng T27 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T25, T26. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Cần bằng chứng người thật, quyền hoặc quyết định theo plan. Không tự archive.

## Migration Plan

Đối chiếu diff và các ca QA10, QA11 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
