# Bản ứng viên

## Context

P5 · T24 · mkt-orchestrator. Sửa lỗi chặn, khóa bản ứng viên, ghi thay đổi, hướng dẫn hỗ trợ và diễn tập quay lui trên bản lưu đã nâng cấp.

## Goals / Non-Goals

Gắn bằng chứng QA áp dụng với SHA và phiên bản dữ liệu, ghi mục chưa áp dụng. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Gắn bằng chứng QA áp dụng với SHA và phiên bản dữ liệu, ghi mục chưa áp dụng.
2. Dùng T24-A để chứng minh hành vi khi diễn tập quay lui sau nâng schema trên bản sao. Kết quả quan sát được là phục hồi đúng tiến độ và có hướng dẫn hỗ trợ.
3. Kiểm riêng T24-B khi phát hiện mất save, nhân thưởng hoặc chặn hoàn thành. Yêu cầu khóa mở rộng, trả lỗi cho chủ module và kiểm lại bản sửa.
4. Ghi bằng chứng đã lọc vào dòng T24 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T21, T22, T23. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Cần bằng chứng người thật, quyền hoặc quyết định theo plan. Không tự archive.

## Migration Plan

Đối chiếu diff và các ca QA01, QA02, QA03, QA04, QA05, QA06, QA07, QA08, QA09, QA10, QA11, QA12 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
