## Purpose

Xử lý lệnh một cách xác định, tách kết quả lượt chơi khỏi tốc độ hiển thị.

## ADDED Requirements

### Requirement: MKT-T11-A · Thua, hồi và kết chương

Hệ thống SHALL đáp ứng tiêu chí sau khi hết tinh thần ở lượt 11 rồi hồi bằng sữa — chỉ hồi một lần, còn boss sau lượt 12 thì báo hết giờ và cho chơi lại.

#### Scenario: T11-A · Hết tinh thần ở lượt 11 rồi hồi bằng sữa

- **WHEN** hết tinh thần ở lượt 11 rồi hồi bằng sữa
- **THEN** chỉ hồi một lần, còn boss sau lượt 12 thì báo hết giờ và cho chơi lại.

### Requirement: MKT-T11-B · Thua, hồi và kết chương

Hệ thống SHALL đáp ứng tiêu chí sau khi thắng D10 và mở lại màn thưởng — chỉ nhận một hộp bút, mở được sổ và không có nút thắng giả.

#### Scenario: T11-B · Thắng D10 và mở lại màn thưởng

- **WHEN** thắng D10 và mở lại màn thưởng
- **THEN** chỉ nhận một hộp bút, mở được sổ và không có nút thắng giả.
