# Liên kết và xung đột

## Context

P6 · T26 · mkt-platform. Thử liên kết hồ sơ khách, xung đột hai thiết bị, đồng bộ lại khi offline, hủy liên kết và xóa dữ liệu. Thử quyền truy cập bằng hai tài khoản thử riêng.

## Goals / Non-Goals

Tách dữ liệu khách và tài khoản, thử hai hồ sơ trên môi trường được phép. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Tách dữ liệu khách và tài khoản, thử hai hồ sơ trên môi trường được phép.
2. Dùng T26-A để chứng minh hành vi khi hai máy tiến từ một snapshot rồi kết nối lại. Kết quả quan sát được là cho chọn lượt giữ, bảo toàn bản còn lại và không nhân xu.
3. Kiểm riêng T26-B khi hủy liên kết, xóa hoặc đọc chéo hai tài khoản thử. Yêu cầu không rò dữ liệu, ghi kết quả xóa và giữ quyền theo hồ sơ.
4. Ghi bằng chứng đã lọc vào dòng T26 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T07, T21, T25. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Cần bằng chứng người thật, quyền hoặc quyết định theo plan. Không tự archive.

## Migration Plan

Đối chiếu diff và các ca QA10, QA12 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
