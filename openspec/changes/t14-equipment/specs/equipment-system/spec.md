## Purpose

Kiểm soát trang bị, thói quen và chỉ số đã khóa trong một lượt.

## ADDED Requirements

### Requirement: MKT-T14-A · Trang bị và thói quen

Hệ thống SHALL đáp ứng tiêu chí sau khi so sánh rồi nâng cấp một món đủ xu — hiện chênh lệch và trừ xu đúng một lần.

#### Scenario: T14-A · So sánh rồi nâng cấp một món đủ xu

- **WHEN** so sánh rồi nâng cấp một món đủ xu
- **THEN** hiện chênh lệch và trừ xu đúng một lần.

### Requirement: MKT-T14-B · Trang bị và thói quen

Hệ thống SHALL đáp ứng tiêu chí sau khi thiếu tiền hoặc đổi đồ giữa lượt — chặn giao dịch sai và giữ nguyên chỉ số lượt đang chạy.

#### Scenario: T14-B · Thiếu tiền hoặc đổi đồ giữa lượt

- **WHEN** thiếu tiền hoặc đổi đồ giữa lượt
- **THEN** chặn giao dịch sai và giữ nguyên chỉ số lượt đang chạy.
