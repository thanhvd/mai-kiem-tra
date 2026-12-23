# Cảnh sân trường

## Context

P0 · T02 · mkt-ui. Dựng sân trường với một sprite tạm, nền có lớp bóng, nút DOM và câu tiếng Việt dài. Kiểm tra con trỏ, âm thanh sau thao tác đầu tiên và vùng an toàn.

## Goals / Non-Goals

Dùng canvas cho hình ảnh và DOM cho chữ, nút và vùng an toàn. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Dùng canvas cho hình ảnh và DOM cho chữ, nút và vùng an toàn.
2. Dùng T02-A để chứng minh hành vi khi chạm lần đầu trên sân trường. Kết quả quan sát được là sprite và bóng hiển thị, âm thanh chỉ mở sau tương tác.
3. Kiểm riêng T02-B khi đặt khung 320×568 và tăng cỡ chữ. Yêu cầu câu tiếng Việt đọc được và nút tối thiểu 44 CSS px vẫn thao tác được.
4. Ghi bằng chứng đã lọc vào dòng T02 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T01. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.

## Migration Plan

Đối chiếu diff và các ca QA09 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
