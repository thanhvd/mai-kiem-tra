# combat-system Specification

## Purpose

Quy định thứ tự đòn đánh, chuyển pha và các điều kiện kết thúc trận.

## Requirements

### Requirement: MKT-T06-A · Thứ tự chiến đấu

Hệ thống SHALL đáp ứng tiêu chí sau khi boss ở 301, 300 hoặc 299 HP trước đòn phụ — đổi pha một lần và tính hiệu lực phá giáp đúng hai đòn.

#### Scenario: T06-A · Boss ở 301, 300 hoặc 299 HP trước đòn phụ

- **WHEN** boss ở 301, 300 hoặc 299 HP trước đòn phụ
- **THEN** đổi pha một lần và tính hiệu lực phá giáp đúng hai đòn.
