## Purpose

Xác định bằng chứng nghiệm thu, điều kiện phát hành và ngưỡng dừng theo từng mốc.

## ADDED Requirements

### Requirement: MKT-T12-A · Thử C3 với người mới

Hệ thống SHALL đáp ứng tiêu chí sau khi năm người đầu chơi không có chỉ dẫn trực tiếp — đối chiếu mốc 4/5 tự đi tiếp, 4/5 hiểu lựa chọn và lý do, 3/5 tự chơi lại.

#### Scenario: T12-A · Năm người đầu chơi không có chỉ dẫn trực tiếp

- **WHEN** năm người đầu chơi không có chỉ dẫn trực tiếp
- **THEN** đối chiếu mốc 4/5 tự đi tiếp, 4/5 hiểu lựa chọn và lý do, 3/5 tự chơi lại.

### Requirement: MKT-T12-B · Thử C3 với người mới

Hệ thống SHALL đáp ứng tiêu chí sau khi thiếu mẫu hoặc người thử hiểu nhầm bắt buộc làm bài — giữ cổng P2 mở, nêu hướng sửa và cách thử lại.

#### Scenario: T12-B · Thiếu mẫu hoặc người thử hiểu nhầm bắt buộc làm bài

- **WHEN** thiếu mẫu hoặc người thử hiểu nhầm bắt buộc làm bài
- **THEN** giữ cổng P2 mở, nêu hướng sửa và cách thử lại.
