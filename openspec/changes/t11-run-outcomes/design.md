# Thua, hồi và kết chương

## Context

P2 · T11 · mkt-ui. Nối thua, sữa, chơi lại, nhận hộp bút và xem câu trong sổ. Không có nút thắng giả lập trong bản người chơi.

## Goals / Non-Goals

Dùng trạng thái kết thúc, sữa, hộp bút và mục sổ chung cho mọi nhánh. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Dùng trạng thái kết thúc, sữa, hộp bút và mục sổ chung cho mọi nhánh.
2. Dùng T11-A để chứng minh hành vi khi hết tinh thần ở lượt 11 rồi hồi bằng sữa. Kết quả quan sát được là chỉ hồi một lần, còn boss sau lượt 12 thì báo hết giờ và cho chơi lại.
3. Kiểm riêng T11-B khi thắng D10 và mở lại màn thưởng. Yêu cầu chỉ nhận một hộp bút, mở được sổ và không có nút thắng giả.
4. Ghi bằng chứng đã lọc vào dòng T11 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T09, T10. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.

## Migration Plan

Đối chiếu diff và các ca QA02, QA04, QA05 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
