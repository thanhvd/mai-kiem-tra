## Purpose

Lập lịch ôn tập độc lập theo mục tiêu và cấp độ, giữ lại lịch học khi đổi giữa A1 và A2.

## ADDED Requirements

### Requirement: MKT-T19-A · Ôn theo mục tiêu

Hệ thống SHALL đáp ứng tiêu chí sau khi đưa đồng hồ giả qua các mốc 1, 3, 7, 14 ngày — các mục đến hạn xuất hiện đúng quy tắc mục 06.

#### Scenario: T19-A · Đưa đồng hồ giả qua các mốc 1, 3, 7, 14 ngày

- **WHEN** đưa đồng hồ giả qua các mốc 1, 3, 7, 14 ngày
- **THEN** các mục đến hạn xuất hiện đúng quy tắc mục 06.

### Requirement: MKT-T19-B · Ôn theo mục tiêu

Hệ thống SHALL đáp ứng tiêu chí sau khi đổi A1 sang A2 rồi chỉnh giờ và quay lại — giữ lịch trước, không nhận thưởng trùng.

#### Scenario: T19-B · Đổi A1 sang A2 rồi chỉnh giờ và quay lại

- **WHEN** đổi A1 sang A2 rồi chỉnh giờ và quay lại
- **THEN** giữ lịch trước, không nhận thưởng trùng.
