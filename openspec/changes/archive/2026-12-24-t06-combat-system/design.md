# Thứ tự chiến đấu

## Context

P1 · T06 · mkt-gameplay. Dựng thứ tự chiến đấu, ba kỹ năng, hai bạn, lượt giới hạn, chuyển pha, phá giáp và hồi sinh. Đối chiếu sáu cặp trong mục 05.

## Goals / Non-Goals

Xử lý hồi, đòn chính, đòn phụ, phản công và kết thúc trong core, chạy mô phỏng độc lập. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Xử lý hồi, đòn chính, đòn phụ, phản công và kết thúc trong core, chạy mô phỏng độc lập.
2. Dùng T06-A để chứng minh hành vi khi boss ở 301, 300 hoặc 299 HP trước đòn phụ. Kết quả quan sát được là đổi pha một lần và tính hiệu lực phá giáp đúng hai đòn.
3. Kiểm riêng T06-B khi chạy 6 cặp × 10.000 seed × hai điều kiện. Yêu cầu báo đủ 120.000 trận và đánh dấu ngưỡng ngoài 40–85% khi bỏ qua hoặc chênh trung bình trên 12 điểm phần trăm.
4. Ghi bằng chứng đã lọc vào dòng T06 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T05. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.

## Migration Plan

Đối chiếu diff và các ca QA03, QA04, QA08 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
