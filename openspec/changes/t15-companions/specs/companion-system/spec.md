## Purpose

Duy trì lựa chọn đồng hành và hiệu ứng nhất quán suốt lượt.

## ADDED Requirements

### Requirement: MKT-T15-A · Bạn đồng hành

Hệ thống SHALL đáp ứng tiêu chí sau khi chọn bạn trước khi vào lượt rồi mở lại — đúng bạn và hiệu ứng vẫn áp dụng.

#### Scenario: T15-A · Chọn bạn trước khi vào lượt rồi mở lại

- **WHEN** chọn bạn trước khi vào lượt rồi mở lại
- **THEN** đúng bạn và hiệu ứng vẫn áp dụng.

### Requirement: MKT-T15-B · Bạn đồng hành

Hệ thống SHALL đáp ứng tiêu chí sau khi đổi bạn giữa lượt hoặc mở màn khi offline — lượt cũ không đổi, ghi tình trạng từng màn mới, dở, xong và offline.

#### Scenario: T15-B · Đổi bạn giữa lượt hoặc mở màn khi offline

- **WHEN** đổi bạn giữa lượt hoặc mở màn khi offline
- **THEN** lượt cũ không đổi, ghi tình trạng từng màn mới, dở, xong và offline.
