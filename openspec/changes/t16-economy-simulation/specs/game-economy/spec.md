## Purpose

Bảo đảm người chơi có đường tiến triển miễn phí và các giao dịch không bị nhân đôi.

## ADDED Requirements

### Requirement: MKT-T16-A · Thu chi xuyên chương

Hệ thống SHALL đáp ứng tiêu chí sau khi chạy ba hồ sơ không cày, thua ba lần và tối đa — báo thu chi từng chặng, không cần trả tiền để đi tiếp.

#### Scenario: T16-A · Chạy ba hồ sơ không cày, thua ba lần và tối đa

- **WHEN** chạy ba hồ sơ không cày, thua ba lần và tối đa
- **THEN** báo thu chi từng chặng, không cần trả tiền để đi tiếp.

### Requirement: MKT-T16-B · Thu chi xuyên chương

Hệ thống SHALL đáp ứng tiêu chí sau khi thay fixture bằng dữ liệu cuối T20 — chạy lại và giải thích chênh lệch, không cấp bù tự động.

#### Scenario: T16-B · Thay fixture bằng dữ liệu cuối T20

- **WHEN** thay fixture bằng dữ liệu cuối T20
- **THEN** chạy lại và giải thích chênh lệch, không cấp bù tự động.
