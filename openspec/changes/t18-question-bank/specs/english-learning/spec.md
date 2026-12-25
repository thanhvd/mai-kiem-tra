## Purpose

Cung cấp cơ hội luyện A1 và A2 tự chọn mà không chặn tiến trình chơi.

## ADDED Requirements

### Requirement: MKT-T18-A · Ngân hàng câu hỏi

Hệ thống SHALL đáp ứng tiêu chí sau khi kiểm kê gói hoàn chỉnh — có 120 câu bao gồm 24 câu nghe, không cộng trùng mẫu C3.

#### Scenario: T18-A · Kiểm kê gói hoàn chỉnh

- **WHEN** kiểm kê gói hoàn chỉnh
- **THEN** có 120 câu bao gồm 24 câu nghe, không cộng trùng mẫu C3.

### Requirement: MKT-T18-B · Ngân hàng câu hỏi

Hệ thống SHALL đáp ứng tiêu chí sau khi thiếu audio hoặc transcript — báo đúng ID lỗi, có phương án đọc và không tự duyệt.

#### Scenario: T18-B · Thiếu audio hoặc transcript

- **WHEN** thiếu audio hoặc transcript
- **THEN** báo đúng ID lỗi, có phương án đọc và không tự duyệt.
