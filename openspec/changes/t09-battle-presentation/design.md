# Hiển thị trận đấu

## Context

P2 · T09 · mkt-ui. Tạo ba loại trận, hoạt cảnh lật trang và ngăn nhật ký. Hiệu ứng chậm, tua ×2 hoặc tắt đều dẫn tới cùng kết quả.

## Goals / Non-Goals

Phaser đọc sự kiện, DOM hiển thị nhật ký và kỹ năng, core quyết định kết quả. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Phaser đọc sự kiện, DOM hiển thị nhật ký và kỹ năng, core quyết định kết quả.
2. Dùng T09-A để chứng minh hành vi khi đi qua ba loại trận và chạm mốc 50% boss D10. Kết quả quan sát được là trang lật một lần và nhật ký hiện đúng giáp.
3. Kiểm riêng T09-B khi tua ×2 hoặc bỏ hiệu ứng khi chuyển pha. Yêu cầu không gây sát thương hay nhận thưởng lần hai.
4. Ghi bằng chứng đã lọc vào dòng T09 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T06, T08. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.

## Migration Plan

Đối chiếu diff và các ca QA03, QA08 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
