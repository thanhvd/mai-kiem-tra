# Lưu nguyên tử

## Context

P1 · T07 · mkt-platform. Lưu phiên bản, khôi phục, nâng schema và sổ giao dịch. Gửi lặp hành động nhận thưởng 100 lần, số dư chỉ tăng một lần.

## Goals / Non-Goals

Ghi snapshot, commandId, expectedRevision và ledger trước hiệu ứng. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Ghi snapshot, commandId, expectedRevision và ledger trước hiệu ứng.
2. Dùng T07-A để chứng minh hành vi khi gửi lại lệnh nhận thưởng 100 lần. Kết quả quan sát được là số dư chỉ tăng một lần và lệnh mới có revision cũ bị từ chối.
3. Kiểm riêng T07-B khi ngắt ghi hoặc nâng schema thất bại. Yêu cầu phục hồi bản tốt, thử lại cùng ID và giữ thứ tự đáp án.
4. Ghi bằng chứng đã lọc vào dòng T07 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T05. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.

## Migration Plan

Đối chiếu diff và các ca QA02, QA05, QA12 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
