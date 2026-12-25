# Mai Kiểm Tra! · Tiến độ triển khai

Mẫu khởi tạo. Chỉ sao chép sang IMPLEMENTATION-STATUS.md nếu dự án chưa có bảng tiến độ. Orchestrator đối chiếu mã và test rồi ghi đúng trạng thái. Không dùng mẫu trắng để thay tiến độ cũ.

- Phiên cập nhật và revision được kiểm tra
- Phase hiện tại và điều kiện còn thiếu
- Ticket đang thực hiện, ticket đang review và phạm vi đã giao
- Cách chạy web, test và build đã xác minh
- Trạng thái web / Android / iOS và thiết bị thực
- Quyết định, giả định, quyền cần có và việc đầu tiên phiên tới

| Phase | Ticket | Trạng thái | Đầu mối dự kiến | Phụ thuộc hoặc lý do chặn | Bằng chứng và revision |
|---|---|---|---|---|---|
| P0 | T01 | TODO | mkt-orchestrator | — | — |
| P0 | T02 | TODO | mkt-ui | — | — |
| P0 | T03 | TODO | mkt-platform | — | — |
| P1 | T04 | TODO | mkt-content | — | — |
| P1 | T05 | TODO | mkt-gameplay | — | — |
| P1 | T06 | TODO | mkt-gameplay | — | — |
| P1 | T07 | TODO | mkt-platform | — | — |
| P2 | T08 | TODO | mkt-ui | — | — |
| P2 | T09 | TODO | mkt-ui | — | — |
| P2 | T10 | TODO | mkt-content | — | — |
| P2 | T11 | TODO | mkt-ui | — | — |
| P2 | T12 | TODO | mkt-qa | — | — |
| P3 | T13 | TODO | mkt-ui | — | — |
| P3 | T14 | TODO | mkt-gameplay | — | — |
| P3 | T15 | TODO | mkt-ui | — | — |
| P3 | T16 | TODO | mkt-balance | — | — |
| P4 | T17 | TODO | mkt-content | — | — |
| P4 | T18 | TODO | mkt-content | — | — |
| P4 | T19 | TODO | mkt-gameplay | — | — |
| P4 | T20 | TODO | mkt-content | — | — |
| P5 | T21 | TODO | mkt-platform | — | — |
| P5 | T22 | TODO | mkt-qa | — | — |
| P5 | T23 | TODO | mkt-qa | — | — |
| P5 | T24 | TODO | mkt-orchestrator | — | — |
| P6 | T25 | TODO | mkt-release | — | — |
| P6 | T26 | TODO | mkt-platform | — | — |
| P6 | T27 | TODO | mkt-platform | — | — |
| P6 | T28 | TODO | mkt-orchestrator | — | — |

## Kiểm tra điều kiện chuyển phase

Theo mục 10 và 11. Đính kèm đúng bằng chứng, phạm vi chưa đo và quyết định từng phase. Trạng thái ticket dùng TODO, IN_PROGRESS, REVIEW, BLOCKED hoặc DONE. Chỉ Orchestrator cập nhật.

## Bàn giao phiên

Ghi file dở, kết quả gần nhất, test chưa chạy, cách tái hiện, việc tiếp theo và giới hạn người dùng đã đặt. Không ghi khóa, tên người thử, giọng nói hoặc dữ liệu nhận dạng.

## Bằng chứng OpenSpec

Ghi theo ticket và mã scenario Txx-A, Txx-B. Mỗi dòng gồm lệnh hoặc cách thử, kết quả, môi trường, tham chiếu bằng chứng đã lọc và phần còn thiếu. Không dùng mã mẫu làm bằng chứng. Ghi chủ thể xác nhận các bước duyệt tay. Không đăng dữ liệu cá nhân.
