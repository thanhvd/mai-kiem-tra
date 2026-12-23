# T01 · Khởi tạo workspace

## Why

Khởi tạo repo, khóa phiên bản Node, trình quản lý gói, Phaser, React, Vite và Capacitor. Một lệnh dựng web sạch từ lockfile.

## What Changes

- Khóa Node, npm và thư viện bằng một lockfile, tách core khỏi React và Phaser.
- Đối chiếu T01 tại mục 10 và mục 08 của `docs/Mai-Kiem-Tra-Plan.md`.
- Giới hạn trong phạm vi P0 · T01. Không cấp quyền phát hành.

## Capabilities

### New Capabilities

- `project-foundation` — Khởi tạo workspace

### Modified Capabilities

Không thay thế yêu cầu có mã khác. Mỗi yêu cầu mới có mã riêng.

## Impact

Đầu mối `mkt-orchestrator`. Phụ thuộc nghiệm thu —. Đối chiếu — khi có dữ liệu phù hợp. Chỉ tự archive khi đủ bằng chứng, phụ thuộc đã nghiệm thu và CI đúng SHA đạt.
