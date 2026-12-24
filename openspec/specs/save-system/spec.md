# save-system Specification

## Purpose

Bảo toàn tiến độ, phần thưởng và khả năng khôi phục khi bị gián đoạn hoặc mất mạng.

## Requirements

### Requirement: MKT-T07-A · Lưu nguyên tử

Hệ thống SHALL đáp ứng tiêu chí sau khi gửi lại lệnh nhận thưởng 100 lần — số dư chỉ tăng một lần và lệnh mới có revision cũ bị từ chối.

#### Scenario: T07-A · Gửi lại lệnh nhận thưởng 100 lần

- **WHEN** gửi lại lệnh nhận thưởng 100 lần
- **THEN** số dư chỉ tăng một lần và lệnh mới có revision cũ bị từ chối.

### Requirement: MKT-T07-B · Lưu nguyên tử

Hệ thống SHALL đáp ứng tiêu chí sau khi ngắt ghi hoặc nâng schema thất bại — phục hồi bản tốt, thử lại cùng ID và giữ thứ tự đáp án.

#### Scenario: T07-B · Ngắt ghi hoặc nâng schema thất bại

- **WHEN** ngắt ghi hoặc nâng schema thất bại
- **THEN** phục hồi bản tốt, thử lại cùng ID và giữ thứ tự đáp án.
