## Purpose

Bảo vệ dữ liệu từng hồ sơ khi liên kết tài khoản và giải quyết xung đột giữa hai thiết bị.

## ADDED Requirements

### Requirement: MKT-T26-A · Liên kết và xung đột

Hệ thống SHALL đáp ứng tiêu chí sau khi hai máy tiến từ một snapshot rồi kết nối lại — cho chọn lượt giữ, bảo toàn bản còn lại và không nhân xu.

#### Scenario: T26-A · Hai máy tiến từ một snapshot rồi kết nối lại

- **WHEN** hai máy tiến từ một snapshot rồi kết nối lại
- **THEN** cho chọn lượt giữ, bảo toàn bản còn lại và không nhân xu.

### Requirement: MKT-T26-B · Liên kết và xung đột

Hệ thống SHALL đáp ứng tiêu chí sau khi hủy liên kết, xóa hoặc đọc chéo hai tài khoản thử — không rò dữ liệu, ghi kết quả xóa và giữ quyền theo hồ sơ.

#### Scenario: T26-B · Hủy liên kết, xóa hoặc đọc chéo hai tài khoản thử

- **WHEN** hủy liên kết, xóa hoặc đọc chéo hai tài khoản thử
- **THEN** không rò dữ liệu, ghi kết quả xóa và giữ quyền theo hồ sơ.
