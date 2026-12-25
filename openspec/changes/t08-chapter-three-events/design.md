# Hành trình C3

## Context

P2 · T08 · mkt-ui. Nối bản đồ, nhật ký và sự kiện D1–D10. Hiện tác dụng của ba lựa chọn ngày 8, cho kiểm tra cả chế độ bấm tay và Tự đi.

## Goals / Non-Goals

Nối D1–D10, bản đồ, nhật ký, bước tay và Tự đi qua cùng lệnh core. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Nối D1–D10, bản đồ, nhật ký, bước tay và Tự đi qua cùng lệnh core.
2. Dùng T08-A để chứng minh hành vi khi chọn lần lượt ba phương án D8 trong các lượt độc lập. Kết quả quan sát được là nhận đúng 20 EXP, 15 tinh thần hoặc manh mối trang hai.
3. Kiểm riêng T08-B khi đi D9 dù chưa đạt mốc EXP cao. Yêu cầu vẫn có lượt chọn kỹ năng và đường tới D10.
4. Ghi bằng chứng đã lọc vào dòng T08 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T04, T05, T07. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.

## Migration Plan

Đối chiếu diff và các ca QA01, QA08 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
