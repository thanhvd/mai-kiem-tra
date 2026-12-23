# Dữ liệu ngày học

## Context

P1 · T04 · mkt-content. Đặc tả schema, ID, trạng thái và 10 ngày mẫu. Từ chối tham chiếu sai, lựa chọn không hợp lệ và ngõ cụt.

## Goals / Non-Goals

Dùng schema có phiên bản, kiểm ID và đồ thị sự kiện trong packages/content. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Dùng schema có phiên bản, kiểm ID và đồ thị sự kiện trong packages/content.
2. Dùng T04-A để chứng minh hành vi khi nạp bộ mẫu C3 mười ngày. Kết quả quan sát được là mọi nhánh hợp lệ đi được tới D10.
3. Kiểm riêng T04-B khi tạo ID trùng, đích không tồn tại hoặc nhánh cụt. Yêu cầu validate:content trả lỗi chỉ rõ bản ghi.
4. Ghi bằng chứng đã lọc vào dòng T04 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T01. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.

## Migration Plan

Đối chiếu diff và các ca QA01 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
