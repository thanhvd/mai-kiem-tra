## Purpose

Duy trì khả năng chơi, lưu và khôi phục trên web, Android và iOS.

## ADDED Requirements

### Requirement: MKT-T03-A · Vòng đời ứng dụng

Hệ thống SHALL đáp ứng tiêu chí sau khi đưa ứng dụng ra nền rồi mở lại trên Android và iOS thật — ghi thiết bị, OS, FPS, thời gian và trạng thái cảnh khôi phục.

#### Scenario: T03-A · Đưa ứng dụng ra nền rồi mở lại trên Android và iOS thật

- **WHEN** đưa ứng dụng ra nền rồi mở lại trên Android và iOS thật
- **THEN** ghi thiết bị, OS, FPS, thời gian và trạng thái cảnh khôi phục.

### Requirement: MKT-T03-B · Vòng đời ứng dụng

Hệ thống SHALL đáp ứng tiêu chí sau khi cắt mạng rồi khởi động lại sau khi lưu — dữ liệu đã ghi còn nguyên, thiếu máy thật được ghi BLOCKED.

#### Scenario: T03-B · Cắt mạng rồi khởi động lại sau khi lưu

- **WHEN** cắt mạng rồi khởi động lại sau khi lưu
- **THEN** dữ liệu đã ghi còn nguyên, thiếu máy thật được ghi BLOCKED.
