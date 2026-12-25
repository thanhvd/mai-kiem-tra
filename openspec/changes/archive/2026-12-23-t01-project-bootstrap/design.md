# Khởi tạo workspace

## Context

P0 · T01 · mkt-orchestrator. Khởi tạo repo, khóa phiên bản Node, trình quản lý gói, Phaser, React, Vite và Capacitor. Một lệnh dựng web sạch từ lockfile.

## Goals / Non-Goals

Khóa Node, npm và thư viện bằng một lockfile, tách core khỏi React và Phaser. Giữ nguyên các hành vi đã xác nhận của những ticket khác.

## Decisions

1. Khóa Node, npm và thư viện bằng một lockfile, tách core khỏi React và Phaser.
2. Dùng T01-A để chứng minh hành vi khi clone sạch và chạy npm ci cùng các script T01. Kết quả quan sát được là typecheck, lint, Vitest và build:web thành công, có apps/game/dist/index.html.
3. Kiểm riêng T01-B khi thiếu script bắt buộc hoặc sai phiên bản Node. Yêu cầu CI thất bại ở web thay vì bỏ qua bước kiểm tra.
4. Ghi bằng chứng đã lọc vào dòng T01 của `docs/IMPLEMENTATION-STATUS.md`. Tách kết quả local, GitHub và xác nhận thủ công.

## Risks / Trade-offs

Phụ thuộc nghiệm thu —. Có thể triển khai phần kỹ thuật độc lập với fixture có nhãn khi thiếu đầu vào. Không lấy fixture thay bằng chứng thật. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.

## Migration Plan

Đối chiếu diff và các ca — trước khi tích hợp. Nếu lỗi, giữ change mở, trở lại bản ổn định trên môi trường thử và kiểm tra tính tương thích dữ liệu trước khi phục hồi.
