# Cơ hội tiếng Anh

## Context

P2 · T10 · mkt-content. Nạp 24 câu mẫu. Tích hợp lựa chọn hình, nghe và câu phản công. Thử bỏ qua, trả lời sai, đúng, đóng ứng dụng khi đang chọn.

## Goals / Non-Goals

Tách nội dung câu và hiệu ứng theo ID, nạp 24 câu có 4 câu nghe. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Tách nội dung câu và hiệu ứng theo ID, nạp 24 câu có 4 câu nghe.
2. Dùng T10-A để chứng minh hành vi khi người chơi A1 hoặc A2 bỏ qua toàn bộ cơ hội. Kết quả quan sát được là truyện tiếp tục và không ghi câu sai.
3. Kiểm riêng T10-B khi đóng khi chọn rồi mở lại và nhấn trả lời hai lần. Yêu cầu giữ thứ tự đáp án, một kết quả và tối đa một thưởng.
4. Ghi bằng chứng đã lọc vào dòng T10 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T07, T09. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.

## Migration Plan

Đối chiếu diff và các ca QA01, QA02, QA09 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
