# Phát lại hành động

## Context

P1 · T05 · mkt-gameplay. Viết bộ xử lý hành động có seed, sự kiện và nhật ký. Kiểm tra lặp 100 lượt với cùng đầu vào và so toàn bộ trạng thái cuối.

## Goals / Non-Goals

Dùng bộ xử lý thuần với đồng hồ đầu vào và RNG tách cho trận và câu hỏi. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Dùng bộ xử lý thuần với đồng hồ đầu vào và RNG tách cho trận và câu hỏi.
2. Dùng T05-A để chứng minh hành vi khi phát lại cùng seed và chuỗi lệnh 100 lần. Kết quả quan sát được là trạng thái cuối và nhật ký trùng khớp.
3. Kiểm riêng T05-B khi đổi tốc độ hoặc tắt toàn bộ animation. Yêu cầu kết quả và thưởng không thay đổi.
4. Ghi bằng chứng đã lọc vào dòng T05 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T04. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.

## Migration Plan

Đối chiếu diff và các ca QA08 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
