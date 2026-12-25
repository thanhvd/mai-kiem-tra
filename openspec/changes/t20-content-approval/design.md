# Duyệt gói nội dung

## Context

P4 · T20 · mkt-content. Duyệt nội dung và quyền dùng, sửa lỗi chính tả, lặp câu, âm lượng và nhánh hội thoại. Không có draft trong bản phát hành.

## Goals / Non-Goals

Đối soát transcript, âm lượng, hội thoại, nguồn, quyền thương mại, ghi công và chạy lại T16. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Đối soát transcript, âm lượng, hội thoại, nguồn, quyền thương mại, ghi công và chạy lại T16.
2. Dùng T20-A để chứng minh hành vi khi kiểm bản ứng viên đã duyệt. Kết quả quan sát được là đủ 22 ngày, 120 câu gồm 24 câu nghe và báo cáo kinh tế dữ liệu thật.
3. Kiểm riêng T20-B khi thiếu nguồn, bằng chứng quyền hoặc còn draft. Yêu cầu verify:release từ chối đóng gói phát hành và liệt kê ID.
4. Ghi bằng chứng đã lọc vào dòng T20 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T16, T17, T18, T19. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Cần bằng chứng người thật, quyền hoặc quyết định theo plan. Không tự archive.

## Migration Plan

Đối chiếu diff và các ca QA01, QA06 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
