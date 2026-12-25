## Purpose

Xác định bằng chứng nghiệm thu, điều kiện phát hành và ngưỡng dừng theo từng mốc.

## ADDED Requirements

### Requirement: MKT-T28-A · Mở nhóm giới hạn

Hệ thống SHALL đáp ứng tiêu chí sau khi chủ dự án duyệt mở nhóm nhỏ và phục hồi đã được kiểm chứng — chỉ mở trong phạm vi được duyệt và theo dõi lỗi.

#### Scenario: T28-A · Chủ dự án duyệt mở nhóm nhỏ và phục hồi đã được kiểm chứng

- **WHEN** chủ dự án duyệt mở nhóm nhỏ và phục hồi đã được kiểm chứng
- **THEN** chỉ mở trong phạm vi được duyệt và theo dõi lỗi.

### Requirement: MKT-T28-B · Mở nhóm giới hạn

Hệ thống SHALL đáp ứng tiêu chí sau khi thiếu quyền mở hoặc có lỗi dữ liệu — giữ đóng, ghi bằng chứng thiếu và phương án hồi phục.

#### Scenario: T28-B · Thiếu quyền mở hoặc có lỗi dữ liệu

- **WHEN** thiếu quyền mở hoặc có lỗi dữ liệu
- **THEN** giữ đóng, ghi bằng chứng thiếu và phương án hồi phục.
