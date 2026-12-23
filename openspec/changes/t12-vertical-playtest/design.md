# Thử C3 với người mới

## Context

P2 · T12 · mkt-qa. Quan sát 5–8 người lớn chơi lần đầu, ghi lại thao tác và lý do chọn. Hoãn mở rộng nếu họ tưởng buộc phải làm bài hay không hiểu vì sao thua.

## Goals / Non-Goals

Ghi số liệu tự nguyện đã ẩn danh của 5–8 người lớn, tách từng tiêu chí. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Ghi số liệu tự nguyện đã ẩn danh của 5–8 người lớn, tách từng tiêu chí.
2. Dùng T12-A để chứng minh hành vi khi năm người đầu chơi không có chỉ dẫn trực tiếp. Kết quả quan sát được là đối chiếu mốc 4/5 tự đi tiếp, 4/5 hiểu lựa chọn và lý do, 3/5 tự chơi lại.
3. Kiểm riêng T12-B khi thiếu mẫu hoặc người thử hiểu nhầm bắt buộc làm bài. Yêu cầu giữ cổng P2 mở, nêu hướng sửa và cách thử lại.
4. Ghi bằng chứng đã lọc vào dòng T12 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T11. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Cần bằng chứng người thật, quyền hoặc quyết định theo plan. Không tự archive.

## Migration Plan

Đối chiếu diff và các ca QA01, QA04 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
