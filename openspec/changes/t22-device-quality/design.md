# Hiệu năng và trợ năng

## Context

P5 · T22 · mkt-qa. Kiểm thử thiết bị yếu, viền khuyết, tỉ lệ màn, bàn phím, người dùng tắt âm, giảm chuyển động và phục hồi sau cuộc gọi.

## Goals / Non-Goals

Ghi FPS, bộ nhớ, âm thanh, thao tác màn khuyết và bàn phím trên máy mục tiêu. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Ghi FPS, bộ nhớ, âm thanh, thao tác màn khuyết và bàn phím trên máy mục tiêu.
2. Dùng T22-A để chứng minh hành vi khi vào ra trận 20 lần và đo cảnh nặng. Kết quả quan sát được là ghi bộ nhớ và FPS, kiểm ngưỡng 30 FPS trên máy thật.
3. Kiểm riêng T22-B khi ngắt bằng cuộc gọi rồi trở lại với giảm chuyển động. Yêu cầu phục hồi âm thanh và thao tác, không che nút bỏ qua.
4. Ghi bằng chứng đã lọc vào dòng T22 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T03, T21. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Cần bằng chứng người thật, quyền hoặc quyết định theo plan. Không tự archive.

## Migration Plan

Đối chiếu diff và các ca QA05, QA06, QA09 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
