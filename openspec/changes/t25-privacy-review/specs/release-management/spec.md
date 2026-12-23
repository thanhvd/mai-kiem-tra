## Purpose

Xác định bằng chứng nghiệm thu, điều kiện phát hành và ngưỡng dừng theo từng mốc.

## ADDED Requirements

### Requirement: MKT-T25-A · Rà quyền và dữ liệu

Hệ thống SHALL đáp ứng tiêu chí sau khi chuẩn bị phát hành từng nền tảng — ghi người quyết định và bằng chứng từng hạng mục.

#### Scenario: T25-A · Chuẩn bị phát hành từng nền tảng

- **WHEN** chuẩn bị phát hành từng nền tảng
- **THEN** ghi người quyết định và bằng chứng từng hạng mục.

### Requirement: MKT-T25-B · Rà quyền và dữ liệu

Hệ thống SHALL đáp ứng tiêu chí sau khi thiếu quyết định pháp lý, quyền hoặc thông tin cửa hàng — giữ trạng thái chờ, không tự phát hành.

#### Scenario: T25-B · Thiếu quyết định pháp lý, quyền hoặc thông tin cửa hàng

- **WHEN** thiếu quyết định pháp lý, quyền hoặc thông tin cửa hàng
- **THEN** giữ trạng thái chờ, không tự phát hành.
