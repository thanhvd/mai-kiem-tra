# project-foundation Specification

## Purpose

Giữ môi trường phát triển và bản dựng web có thể tái lập từ một lockfile.

## Requirements

### Requirement: MKT-T01-A · Khởi tạo workspace

Hệ thống SHALL đáp ứng tiêu chí sau khi clone sạch và chạy npm ci cùng các script T01 — typecheck, lint, Vitest và build:web thành công, có apps/game/dist/index.html.

#### Scenario: T01-A · Clone sạch và chạy npm ci cùng các script T01

- **WHEN** clone sạch và chạy npm ci cùng các script T01
- **THEN** typecheck, lint, Vitest và build:web thành công, có apps/game/dist/index.html.

### Requirement: MKT-T01-B · Khởi tạo workspace

Hệ thống SHALL đáp ứng tiêu chí sau khi thiếu script bắt buộc hoặc sai phiên bản Node — CI thất bại ở web thay vì bỏ qua bước kiểm tra.

#### Scenario: T01-B · Thiếu script bắt buộc hoặc sai phiên bản Node

- **WHEN** thiếu script bắt buộc hoặc sai phiên bản Node
- **THEN** CI thất bại ở web thay vì bỏ qua bước kiểm tra.
