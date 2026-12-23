# Ôn theo mục tiêu

## Context

P4 · T19 · mkt-gameplay. Xây sổ theo mục tiêu, chọn câu ưu tiên, lịch ôn, đổi trình độ. Dùng đồng hồ giả lập để kiểm tra mốc 1/3/7/14 ngày.

## Goals / Non-Goals

Chọn câu ưu tiên bằng đồng hồ truyền vào và lịch riêng từng trình độ. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Chọn câu ưu tiên bằng đồng hồ truyền vào và lịch riêng từng trình độ.
2. Dùng T19-A để chứng minh hành vi khi đưa đồng hồ giả qua các mốc 1, 3, 7, 14 ngày. Kết quả quan sát được là các mục đến hạn xuất hiện đúng quy tắc mục 06.
3. Kiểm riêng T19-B khi đổi A1 sang A2 rồi chỉnh giờ và quay lại. Yêu cầu giữ lịch trước, không nhận thưởng trùng.
4. Ghi bằng chứng đã lọc vào dòng T19 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T13, T18. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.

## Migration Plan

Đối chiếu diff và các ca QA02, QA09 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
