# game-core Specification

## Purpose

Xử lý lệnh một cách xác định, tách kết quả lượt chơi khỏi tốc độ hiển thị.

## Requirements

### Requirement: MKT-T05-A · Phát lại hành động

Hệ thống SHALL đáp ứng tiêu chí sau khi phát lại cùng seed và chuỗi lệnh 100 lần — trạng thái cuối và nhật ký trùng khớp.

#### Scenario: T05-A · Phát lại cùng seed và chuỗi lệnh 100 lần

- **WHEN** phát lại cùng seed và chuỗi lệnh 100 lần
- **THEN** trạng thái cuối và nhật ký trùng khớp.

### Requirement: MKT-T05-B · Phát lại hành động

Hệ thống SHALL đáp ứng tiêu chí sau khi đổi tốc độ hoặc tắt toàn bộ animation — kết quả và thưởng không thay đổi.

#### Scenario: T05-B · Đổi tốc độ hoặc tắt toàn bộ animation

- **WHEN** đổi tốc độ hoặc tắt toàn bộ animation
- **THEN** kết quả và thưởng không thay đổi.
