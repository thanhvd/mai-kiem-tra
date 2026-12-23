# Ngân hàng câu hỏi

## Context

P4 · T18 · mkt-content. Hoàn thiện 120 câu, 24 audio, phương án đọc thay thế, ba dạng tương tác bổ sung và công cụ xuất báo cáo thiếu nội dung.

## Goals / Non-Goals

Quản lý ID, cấp độ, mục tiêu, transcript và phương án thay thế cùng ba dạng bổ sung. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Quản lý ID, cấp độ, mục tiêu, transcript và phương án thay thế cùng ba dạng bổ sung.
2. Dùng T18-A để chứng minh hành vi khi kiểm kê gói hoàn chỉnh. Kết quả quan sát được là có 120 câu bao gồm 24 câu nghe, không cộng trùng mẫu C3.
3. Kiểm riêng T18-B khi thiếu audio hoặc transcript. Yêu cầu báo đúng ID lỗi, có phương án đọc và không tự duyệt.
4. Ghi bằng chứng đã lọc vào dòng T18 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T10, T17. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.

## Migration Plan

Đối chiếu diff và các ca QA01, QA09 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
