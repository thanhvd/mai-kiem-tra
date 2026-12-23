## Purpose

Bảo toàn tiến độ, phần thưởng và khả năng khôi phục khi bị gián đoạn hoặc mất mạng.

## ADDED Requirements

### Requirement: MKT-T21-A · Cập nhật và nhập bản lưu

Hệ thống SHALL đáp ứng tiêu chí sau khi ngắt tải hoặc hết dung lượng khi chơi — khởi động lạnh vẫn dùng được gói tốt, cả audio và sổ.

#### Scenario: T21-A · Ngắt tải hoặc hết dung lượng khi chơi

- **WHEN** ngắt tải hoặc hết dung lượng khi chơi
- **THEN** khởi động lạnh vẫn dùng được gói tốt, cả audio và sổ.

### Requirement: MKT-T21-B · Cập nhật và nhập bản lưu

Hệ thống SHALL đáp ứng tiêu chí sau khi nhập bản lưu khách bị cắt hoặc có số dư sai — giải thích lỗi, không thay snapshot hoặc nhập quyền mua.

#### Scenario: T21-B · Nhập bản lưu khách bị cắt hoặc có số dư sai

- **WHEN** nhập bản lưu khách bị cắt hoặc có số dư sai
- **THEN** giải thích lỗi, không thay snapshot hoặc nhập quyền mua.
