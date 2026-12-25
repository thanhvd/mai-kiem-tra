# Mở nhóm giới hạn

## Context

P6 · T28 · mkt-orchestrator. Mở nhóm nhỏ, quan sát lỗi và phản hồi, chỉ tăng phạm vi khi phục hồi dữ liệu đã được xác nhận. Ghi quyết định tiếp tục, sửa hay dừng.

## Goals / Non-Goals

Ghi quyết định mở, sửa hoặc dừng cùng phạm vi và bản quay lui. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Ghi quyết định mở, sửa hoặc dừng cùng phạm vi và bản quay lui.
2. Dùng T28-A để chứng minh hành vi khi chủ dự án duyệt mở nhóm nhỏ và phục hồi đã được kiểm chứng. Kết quả quan sát được là chỉ mở trong phạm vi được duyệt và theo dõi lỗi.
3. Kiểm riêng T28-B khi thiếu quyền mở hoặc có lỗi dữ liệu. Yêu cầu giữ đóng, ghi bằng chứng thiếu và phương án hồi phục.
4. Ghi bằng chứng đã lọc vào dòng T28 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T24, T25, T26, T27. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Cần bằng chứng người thật, quyền hoặc quyết định theo plan. Không tự archive.

## Migration Plan

Đối chiếu diff và các ca QA05, QA10, QA11 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
