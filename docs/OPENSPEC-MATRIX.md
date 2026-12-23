# Từ yêu cầu đến bằng chứng · Mai Kiểm Tra!

Mỗi hàng dẫn tới một thay đổi. Hai scenario tương ứng hai mã kiểm thử. Mã chỉ định ca cần chạy, không xác nhận đã đạt. Khi change đã lưu trữ, tra tên trong `openspec/changes/archive` và mã MKT trong `openspec/specs`.

| Ticket | Change | Capability | Chủ việc | Cần trước | Kiểm thử | QA bổ sung | Duyệt tay |
|---|---|---|---|---|---|---|---|
| P0 · T01 | `t01-project-bootstrap` | project-foundation | mkt-orchestrator | — | T01-A, T01-B | — | Theo CI |
| P0 · T02 | `t02-schoolyard-scene` | ui-ux | mkt-ui | T01 | T02-A, T02-B | QA09 | Theo CI |
| P0 · T03 | `t03-mobile-platform-spike` | cross-platform | mkt-platform | T02 | T03-A, T03-B | QA05, QA06 | Có |
| P1 · T04 | `t04-content-schema` | chapter-progression | mkt-content | T01 | T04-A, T04-B | QA01 | Theo CI |
| P1 · T05 | `t05-deterministic-game-engine` | game-core | mkt-gameplay | T04 | T05-A, T05-B | QA08 | Theo CI |
| P1 · T06 | `t06-combat-system` | combat-system, game-balance | mkt-gameplay | T05 | T06-A, T06-B | QA03, QA04, QA08 | Theo CI |
| P1 · T07 | `t07-save-recovery` | save-system | mkt-platform | T05 | T07-A, T07-B | QA02, QA05, QA12 | Theo CI |
| P2 · T08 | `t08-chapter-three-events` | chapter-progression, skill-system | mkt-ui | T04, T05, T07 | T08-A, T08-B | QA01, QA08 | Theo CI |
| P2 · T09 | `t09-battle-presentation` | ui-ux | mkt-ui | T06, T08 | T09-A, T09-B | QA03, QA08 | Theo CI |
| P2 · T10 | `t10-english-learning` | english-learning | mkt-content | T07, T09 | T10-A, T10-B | QA01, QA02, QA09 | Theo CI |
| P2 · T11 | `t11-run-outcomes` | game-core | mkt-ui | T09, T10 | T11-A, T11-B | QA02, QA04, QA05 | Theo CI |
| P2 · T12 | `t12-vertical-playtest` | release-management | mkt-qa | T11 | T12-A, T12-B | QA01, QA04 | Có |
| P3 · T13 | `t13-player-profile` | character-system | mkt-ui | T07, T12 | T13-A, T13-B | QA09 | Theo CI |
| P3 · T14 | `t14-equipment` | equipment-system | mkt-gameplay | T13 | T14-A, T14-B | QA05 | Theo CI |
| P3 · T15 | `t15-companions` | companion-system | mkt-ui | T14 | T15-A, T15-B | QA06, QA09 | Theo CI |
| P3 · T16 | `t16-economy-simulation` | game-economy | mkt-balance | T14, T15 | T16-A, T16-B | QA01, QA11 | Theo CI |
| P4 · T17 | `t17-early-chapters` | chapter-progression | mkt-content | T08, T15, T16 | T17-A, T17-B | QA01, QA08 | Theo CI |
| P4 · T18 | `t18-question-bank` | english-learning | mkt-content | T10, T17 | T18-A, T18-B | QA01, QA09 | Theo CI |
| P4 · T19 | `t19-review-scheduler` | learning-review | mkt-gameplay | T13, T18 | T19-A, T19-B | QA02, QA09 | Theo CI |
| P4 · T20 | `t20-content-approval` | asset-pipeline | mkt-content | T16, T17, T18, T19 | T20-A, T20-B | QA01, QA06 | Có |
| P5 · T21 | `t21-offline-updates` | save-system | mkt-platform | T07, T20 | T21-A, T21-B | QA05, QA06, QA07, QA12 | Theo CI |
| P5 · T22 | `t22-device-quality` | cross-platform | mkt-qa | T03, T21 | T22-A, T22-B | QA05, QA06, QA09 | Có |
| P5 · T23 | `t23-closed-playtest` | release-management | mkt-qa | T12, T22 | T23-A, T23-B | QA01, QA09, QA11 | Có |
| P5 · T24 | `t24-release-candidate` | release-management | mkt-orchestrator | T21, T22, T23 | T24-A, T24-B | QA01, QA02, QA03, QA04, QA05, QA06, QA07, QA08, QA09, QA10, QA11, QA12 | Có |
| P6 · T25 | `t25-privacy-review` | release-management | mkt-release | T24 | T25-A, T25-B | QA11 | Có |
| P6 · T26 | `t26-cloud-sync` | cloud-sync | mkt-platform | T07, T21, T25 | T26-A, T26-B | QA10, QA12 | Có |
| P6 · T27 | `t27-cosmetic-entitlements` | game-economy | mkt-platform | T25, T26 | T27-A, T27-B | QA10, QA11 | Có |
| P6 · T28 | `t28-limited-rollout` | release-management | mkt-orchestrator | T24, T25, T26, T27 | T28-A, T28-B | QA05, QA10, QA11 | Có |

## Bộ hồi quy mục 11

| Mã | Cách thử | Điều kiện đạt |
|---|---|---|
| QA01 | Bỏ qua 100% câu ở cả hai trình độ | Một đường đi hợp lệ qua cả ba chương, không thiếu cờ bắt buộc, không ghi câu sai |
| QA02 | Trả lời sai, nhấn lại đúng, đóng ứng dụng khi hiện giải thích | Chỉ một lần ghi kết quả và không cộng thưởng lại |
| QA03 | Boss ở 301, 300 và 299 HP ngay trước đòn phụ | Giáp và hiệu ứng phá giáp đúng hai đòn. Chỉ một hoạt cảnh lật trang |
| QA04 | HP về 0 lượt 11, hồi sức rồi hết lượt 12 | Sữa chỉ dùng một lần. Không hồi vô hạn. Hết giờ có lý do rõ |
| QA05 | Tắt ứng dụng lúc rút thẻ, mở câu, hồi sức, nhận thưởng | Lựa chọn, lượt và số dư khớp. Mỗi điểm thử ít nhất 5 lần trên từng nền tảng |
| QA06 | Tắt mạng sau khi tải gói, mở lại lạnh | Chơi được toàn bộ gói đã báo sẵn sàng, kể cả audio và sổ tay |
| QA07 | Tải thiếu hoặc cập nhật giữa lượt, hết dung lượng | Giữ bản dùng được. Báo lỗi có đường phục hồi, không ghi đè bản tốt |
| QA08 | Cùng seed và lựa chọn ở ×1, ×2, không animation | Nhật ký hành động và phần thưởng trùng nhau |
| QA09 | Đổi A1 sang A2, chỉnh giờ máy, dùng màn hình nhỏ và cỡ chữ lớn | Giữ lịch cũ, không thưởng trùng, không che đáp án hay nút bỏ qua |
| QA10 | Hai máy cùng tiến từ một bản lưu, gửi lại thao tác | P6 cho chọn lượt giữ, bảo toàn bản còn lại, không nhân xu |
| QA11 | Tắt mic, tắt quảng cáo hoặc từ chối mua | Tuyến truyện và quyền ôn tập không đổi khi tính năng được bật |
| QA12 | Nhập file sai phiên bản, sai số dư hoặc bị cắt | Hiện lý do, giữ bản hiện tại, không nhập quyền mua hay điểm xếp hạng |
