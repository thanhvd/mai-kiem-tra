# chapter-progression Specification

## Purpose

Bảo đảm mọi nhánh lựa chọn hợp lệ đều có thể dẫn đến ngày kế và kết chương.

## Requirements

### Requirement: MKT-T04-A · Dữ liệu ngày học

Hệ thống SHALL đáp ứng tiêu chí sau khi nạp bộ mẫu C3 mười ngày — mọi nhánh hợp lệ đi được tới D10.

#### Scenario: T04-A · Nạp bộ mẫu C3 mười ngày

- **WHEN** nạp bộ mẫu C3 mười ngày
- **THEN** mọi nhánh hợp lệ đi được tới D10.

### Requirement: MKT-T04-B · Dữ liệu ngày học

Hệ thống SHALL đáp ứng tiêu chí sau khi tạo ID trùng, đích không tồn tại hoặc nhánh cụt — validate:content trả lỗi chỉ rõ bản ghi.

#### Scenario: T04-B · Tạo ID trùng, đích không tồn tại hoặc nhánh cụt

- **WHEN** tạo ID trùng, đích không tồn tại hoặc nhánh cụt
- **THEN** validate:content trả lỗi chỉ rõ bản ghi.
