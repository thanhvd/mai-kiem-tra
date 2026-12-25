# Hai chương mở đầu

## Context

P4 · T17 · mkt-content. Dựng chương 1 và 2 cùng hướng dẫn bằng thao tác. Tắt mọi tính năng còn khóa khỏi luồng bắt đầu.

## Goals / Non-Goals

Dựng C1 năm ngày và C2 bảy ngày, gắn mở khóa qua hành động. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Dựng C1 năm ngày và C2 bảy ngày, gắn mở khóa qua hành động.
2. Dùng T17-A để chứng minh hành vi khi thắng Sổ điểm rồi Hóa đơn cuộn. Kết quả quan sát được là mở Lan và C2, sau đó Nam và C3, đủ 22 ngày.
3. Kiểm riêng T17-B khi tạo lượt mới và bỏ qua mọi câu. Yêu cầu không hiện tính năng chưa mở trong hướng dẫn và không có ngõ cụt.
4. Ghi bằng chứng đã lọc vào dòng T17 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T08, T15, T16. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.

## Migration Plan

Đối chiếu diff và các ca QA01, QA08 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
