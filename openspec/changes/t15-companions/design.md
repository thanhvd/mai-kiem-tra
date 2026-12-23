# Bạn đồng hành

## Context

P3 · T15 · mkt-ui. Lan và Nam, khóa lựa chọn từ lúc bắt đầu lượt. Duyệt toàn bộ 12 màn ở trạng thái mới, dở dang, hoàn thành và offline.

## Goals / Non-Goals

Khóa Lan hoặc Nam theo lượt và rà 12 màn ở các trạng thái. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Khóa Lan hoặc Nam theo lượt và rà 12 màn ở các trạng thái.
2. Dùng T15-A để chứng minh hành vi khi chọn bạn trước khi vào lượt rồi mở lại. Kết quả quan sát được là đúng bạn và hiệu ứng vẫn áp dụng.
3. Kiểm riêng T15-B khi đổi bạn giữa lượt hoặc mở màn khi offline. Yêu cầu lượt cũ không đổi, ghi tình trạng từng màn mới, dở, xong và offline.
4. Ghi bằng chứng đã lọc vào dòng T15 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T14. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.

## Migration Plan

Đối chiếu diff và các ca QA06, QA09 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
