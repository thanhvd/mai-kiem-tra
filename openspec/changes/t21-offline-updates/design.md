# Cập nhật và nhập bản lưu

## Context

P5 · T21 · mkt-platform. Đóng gói offline, cập nhật có quay lui, xuất nhập bản lưu khách. Thử thiếu dung lượng và gián đoạn tải gói.

## Goals / Non-Goals

Tải vào vùng tạm, kiểm phiên bản rồi chuyển nguyên tử, giữ gói đang dùng. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Tải vào vùng tạm, kiểm phiên bản rồi chuyển nguyên tử, giữ gói đang dùng.
2. Dùng T21-A để chứng minh hành vi khi ngắt tải hoặc hết dung lượng khi chơi. Kết quả quan sát được là khởi động lạnh vẫn dùng được gói tốt, cả audio và sổ.
3. Kiểm riêng T21-B khi nhập bản lưu khách bị cắt hoặc có số dư sai. Yêu cầu giải thích lỗi, không thay snapshot hoặc nhập quyền mua.
4. Ghi bằng chứng đã lọc vào dòng T21 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T07, T20. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.

## Migration Plan

Đối chiếu diff và các ca QA05, QA06, QA07, QA12 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
