## Purpose

Bảo đảm người chơi có đường tiến triển miễn phí và các giao dịch không bị nhân đôi.

## ADDED Requirements

### Requirement: MKT-T27-A · Quyền trang phục

Hệ thống SHALL đáp ứng tiêu chí sau khi thử hủy, mất mạng, gửi trùng, hoàn tiền và khôi phục — quyền thay đổi một lần theo giao dịch xác minh.

#### Scenario: T27-A · Thử hủy, mất mạng, gửi trùng, hoàn tiền và khôi phục

- **WHEN** thử hủy, mất mạng, gửi trùng, hoàn tiền và khôi phục
- **THEN** quyền thay đổi một lần theo giao dịch xác minh.

### Requirement: MKT-T27-B · Quyền trang phục

Hệ thống SHALL đáp ứng tiêu chí sau khi thiếu điều kiện hoặc hoãn cửa hàng — ghi hoãn, cửa hàng tắt, cốt truyện và ôn tập không đổi.

#### Scenario: T27-B · Thiếu điều kiện hoặc hoãn cửa hàng

- **WHEN** thiếu điều kiện hoặc hoãn cửa hàng
- **THEN** ghi hoãn, cửa hàng tắt, cốt truyện và ôn tập không đổi.
