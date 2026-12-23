# Thu chi xuyên chương

## Context

P3 · T16 · mkt-balance. Kiểm tra thu chi cả tuyến. Chạy hồ sơ không cày, hồ sơ thua ba lần, hồ sơ tối đa và kiểm tra không có nhu cầu trả tiền để đi tiếp.

## Goals / Non-Goals

Mô phỏng sổ thu chi theo profile và phân biệt fixture với nội dung thật. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Mô phỏng sổ thu chi theo profile và phân biệt fixture với nội dung thật.
2. Dùng T16-A để chứng minh hành vi khi chạy ba hồ sơ không cày, thua ba lần và tối đa. Kết quả quan sát được là báo thu chi từng chặng, không cần trả tiền để đi tiếp.
3. Kiểm riêng T16-B khi thay fixture bằng dữ liệu cuối T20. Yêu cầu chạy lại và giải thích chênh lệch, không cấp bù tự động.
4. Ghi bằng chứng đã lọc vào dòng T16 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T14, T15. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.

## Migration Plan

Đối chiếu diff và các ca QA01, QA11 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
