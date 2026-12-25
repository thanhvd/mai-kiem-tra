# Thử kín

## Context

P5 · T23 · mkt-qa. Mở thử kín mục tiêu 20–30 người phù hợp, ghi nhận tự nguyện. Đo theo mục 11 và phân loại theo nền tảng, A1/A2, nhánh bỏ qua.

## Goals / Non-Goals

Phân nhóm nền tảng, A1/A2 và nhánh bỏ qua, lưu tỷ lệ có mẫu số. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Phân nhóm nền tảng, A1/A2 và nhánh bỏ qua, lưu tỷ lệ có mẫu số.
2. Dùng T23-A để chứng minh hành vi khi đủ 20–30 người tự nguyện. Kết quả quan sát được là đối chiếu 70% qua C1, 30% tự mở cơ hội, 45–80% thắng C3 với ít nhất 30 lượt bỏ qua.
3. Kiểm riêng T23-B khi thiếu lượt hoặc người quay lại trong 1–3 ngày. Yêu cầu báo chưa đủ mẫu, không suy diễn hiệu quả học.
4. Ghi bằng chứng đã lọc vào dòng T23 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T12, T22. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Cần bằng chứng người thật, quyền hoặc quyết định theo plan. Không tự archive.

## Migration Plan

Đối chiếu diff và các ca QA01, QA09, QA11 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
