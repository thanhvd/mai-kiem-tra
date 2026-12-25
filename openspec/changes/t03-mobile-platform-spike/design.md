# Vòng đời ứng dụng

## Context

P0 · T03 · mkt-platform. Đóng gói thử Android/iOS. Ghi model máy, hệ điều hành, thời gian vào cảnh, FPS, chế độ tiết kiệm pin và lỗi khi đổi ứng dụng. Xác nhận bước lưu mở lại kể cả mất mạng.

## Goals / Non-Goals

Tách adapter lưu và audio của Capacitor, đo riêng từng nền tảng. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Tách adapter lưu và audio của Capacitor, đo riêng từng nền tảng.
2. Dùng T03-A để chứng minh hành vi khi đưa ứng dụng ra nền rồi mở lại trên Android và iOS thật. Kết quả quan sát được là ghi thiết bị, OS, FPS, thời gian và trạng thái cảnh khôi phục.
3. Kiểm riêng T03-B khi cắt mạng rồi khởi động lại sau khi lưu. Yêu cầu dữ liệu đã ghi còn nguyên, thiếu máy thật được ghi BLOCKED.
4. Ghi bằng chứng đã lọc vào dòng T03 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T02. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Cần bằng chứng người thật, quyền hoặc quyết định theo plan. Không tự archive.

## Migration Plan

Đối chiếu diff và các ca QA05, QA06 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
