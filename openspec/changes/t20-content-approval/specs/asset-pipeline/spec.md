## Purpose

Chỉ đưa vào bản phát hành những nội dung và tài sản có bằng chứng duyệt phù hợp.

## ADDED Requirements

### Requirement: MKT-T20-A · Duyệt gói nội dung

Hệ thống SHALL đáp ứng tiêu chí sau khi kiểm bản ứng viên đã duyệt — đủ 22 ngày, 120 câu gồm 24 câu nghe và báo cáo kinh tế dữ liệu thật.

#### Scenario: T20-A · Kiểm bản ứng viên đã duyệt

- **WHEN** kiểm bản ứng viên đã duyệt
- **THEN** đủ 22 ngày, 120 câu gồm 24 câu nghe và báo cáo kinh tế dữ liệu thật.

### Requirement: MKT-T20-B · Duyệt gói nội dung

Hệ thống SHALL đáp ứng tiêu chí sau khi thiếu nguồn, bằng chứng quyền hoặc còn draft — verify:release từ chối đóng gói phát hành và liệt kê ID.

#### Scenario: T20-B · Thiếu nguồn, bằng chứng quyền hoặc còn draft

- **WHEN** thiếu nguồn, bằng chứng quyền hoặc còn draft
- **THEN** verify:release từ chối đóng gói phát hành và liệt kê ID.
