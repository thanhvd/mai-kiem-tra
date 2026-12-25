# Hồ sơ học sinh

## Context

P3 · T13 · mkt-ui. Tạo hồ sơ, chọn trình độ, thay trang phục và tên. Lưu, hủy và khôi phục chính xác sau khi khởi động lại.

## Goals / Non-Goals

Tách bản nháp chỉnh sửa khỏi profile đang lưu. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Tách bản nháp chỉnh sửa khỏi profile đang lưu.
2. Dùng T13-A để chứng minh hành vi khi đổi tên, trang phục và trình độ rồi chọn lưu. Kết quả quan sát được là sau mở lại vẫn giữ giá trị mới và lịch ôn từng cấp.
3. Kiểm riêng T13-B khi thay trang phục rồi hủy. Yêu cầu profile và bộ đồ đang dùng không bị đổi.
4. Ghi bằng chứng đã lọc vào dòng T13 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T07, T12. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.

## Migration Plan

Đối chiếu diff và các ca QA09 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
