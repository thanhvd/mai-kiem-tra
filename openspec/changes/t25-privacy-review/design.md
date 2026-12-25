# Rà quyền và dữ liệu

## Context

P6 · T25 · mkt-release. Hoàn tất đánh giá phân loại dịch vụ, đối tượng sử dụng, dữ liệu, quyền tài sản, nội dung cửa hàng và phương án hỗ trợ tại mục 12.

## Goals / Non-Goals

Lập hồ sơ đối tượng, phân loại, quyền, luồng dữ liệu và hỗ trợ theo kênh. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Lập hồ sơ đối tượng, phân loại, quyền, luồng dữ liệu và hỗ trợ theo kênh.
2. Dùng T25-A để chứng minh hành vi khi chuẩn bị phát hành từng nền tảng. Kết quả quan sát được là ghi người quyết định và bằng chứng từng hạng mục.
3. Kiểm riêng T25-B khi thiếu quyết định pháp lý, quyền hoặc thông tin cửa hàng. Yêu cầu giữ trạng thái chờ, không tự phát hành.
4. Ghi bằng chứng đã lọc vào dòng T25 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu T24. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Cần bằng chứng người thật, quyền hoặc quyết định theo plan. Không tự archive.

## Migration Plan

Đối chiếu diff và các ca QA11 trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
