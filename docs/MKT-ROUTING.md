# Phân công Mai Kiểm Tra! · P0–P6

Mỗi dòng chỉ có một đầu mối chịu trách nhiệm. Cột hỗ trợ liệt kê người có thể được gọi theo nhu cầu, không phải danh sách cần chạy đồng thời. Khi QA không phải người thực hiện, giao mkt-qa kiểm tra các tiêu chí có thể chạy. Mọi ticket đều qua mkt-reviewer chỉ đọc và mkt-orchestrator kiểm tra tích hợp. Với tài liệu, thay lệnh build bằng đối chiếu nguồn và tiêu chí thích hợp. Quyền của chủ dự án được giữ nguyên.

| Ticket | Đầu mối | Hỗ trợ theo phần việc | Trọng tâm bàn giao |
|---|---|---|---|
| P0 · T01 | `mkt-orchestrator` | `mkt-platform` | Khóa phiên bản và script. Platform khảo sát công cụ chỉ đọc, báo thiếu SDK. |
| P0 · T02 | `mkt-ui` | `mkt-art-audio`, `mkt-platform` | Dựng một cảnh. Thử chạm, chữ, âm thanh và safe area. |
| P0 · T03 | `mkt-platform` | `mkt-qa` | Build và kiểm tra lưu offline, gửi ma trận bằng chứng từng thiết bị. |
| P1 · T04 | `mkt-content` | `mkt-gameplay` | Duyệt ID, schema, cờ và 10 ngày. Core thử dữ liệu lỗi. |
| P1 · T05 | `mkt-gameplay` | `mkt-qa` | Phát lại chuỗi hành động 100 lần với cùng seed. |
| P1 · T06 | `mkt-gameplay` | `mkt-balance`, `mkt-qa` | Đóng băng hợp đồng trận trước khi Balance so sáu cặp. |
| P1 · T07 | `mkt-platform` | `mkt-gameplay`, `mkt-qa` | Giao dịch nguyên tử và phục hồi, thử gửi lặp 100 lần. |
| P2 · T08 | `mkt-ui` | `mkt-content`, `mkt-gameplay` | Nối sự kiện D1–D10 và hai chế độ chuyển ngày. |
| P2 · T09 | `mkt-ui` | `mkt-art-audio`, `mkt-gameplay` | Nối ba loại trận, lật trang và nhật ký. |
| P2 · T10 | `mkt-content` | `mkt-art-audio`, `mkt-ui`, `mkt-gameplay` | Chuẩn bị 24 câu và 4 audio, rồi nối giao diện với core và kiểm khôi phục. |
| P2 · T11 | `mkt-ui` | `mkt-gameplay`, `mkt-platform` | Thử nhánh hồi, thua, chơi lại và nhận thưởng đúng một lần. |
| P2 · T12 | `mkt-qa` | `mkt-orchestrator` | Chuẩn bị và tổng hợp playtest thật. Người sở hữu cung cấp điều kiện thử. |
| P3 · T13 | `mkt-ui` | `mkt-platform`, `mkt-art-audio` | Hồ sơ, ngoại hình, hủy và lưu. |
| P3 · T14 | `mkt-gameplay` | `mkt-ui` | Trang bị, nâng cấp, thiếu tiền và khóa chỉ số theo lượt. |
| P3 · T15 | `mkt-ui` | `mkt-gameplay`, `mkt-art-audio` | Đồng hành và rà đủ 12 màn với các trạng thái đã chốt. |
| P3 · T16 | `mkt-balance` | `mkt-gameplay` | Phân tích kinh tế, đánh dấu fixture cần chạy lại sau T17–T20. |
| P4 · T17 | `mkt-content` | `mkt-ui`, `mkt-gameplay`, `mkt-art-audio` | Nối C1 đến C3 và hướng dẫn trong game. |
| P4 · T18 | `mkt-content` | `mkt-art-audio`, `mkt-ui` | Hoàn thành tổng 120 câu và 24 audio, báo cáo phân bố. |
| P4 · T19 | `mkt-gameplay` | `mkt-content`, `mkt-ui` | Logic lịch ôn và tương tác sổ tay. |
| P4 · T20 | `mkt-content` | `mkt-release`, `mkt-art-audio`, `mkt-balance` | Rà nguồn và duyệt. Chạy lại T16 với dữ liệu thật sau khi chốt. |
| P5 · T21 | `mkt-platform` | `mkt-qa` | Offline, cập nhật, xuất nhập và quay lui. |
| P5 · T22 | `mkt-qa` | `mkt-platform`, `mkt-ui` | Đo thiết bị, trợ năng, bộ nhớ và phục hồi. |
| P5 · T23 | `mkt-qa` | `mkt-release`, `mkt-orchestrator` | Mẫu thử thật và báo cáo chia nhóm. Chủ dự án kiểm soát việc mời. |
| P5 · T24 | `mkt-orchestrator` | `mkt-qa`, `mkt-release` | Phân lỗi cho đúng chủ module, xác minh bản ứng viên. |
| P6 · T25 | `mkt-release` | `mkt-orchestrator` | Chuẩn bị quyết định về pháp lý, đối tượng, dữ liệu, tài sản và cửa hàng. |
| P6 · T26 | `mkt-platform` | `mkt-ui`, `mkt-qa`, `mkt-release` | Thử liên kết, xung đột và xóa dữ liệu trong môi trường được phép. |
| P6 · T27 | `mkt-platform` | `mkt-release`, `mkt-ui`, `mkt-qa` | Nếu đủ điều kiện, thử trang phục trong sandbox. Nếu hoãn, ghi quyết định và trạng thái tắt. |
| P6 · T28 | `mkt-orchestrator` | `mkt-release`, `mkt-qa`, `mkt-platform` | Tổng hợp quyết định. Mở nhóm bên ngoài chỉ trong phạm vi được cho phép. |

## Cách chia một ticket

- T01. Orchestrator ghi cấu hình gốc, chỉ một lockfile. Platform khảo sát các công cụ sẵn có và báo thiết bị. Không tự cài SDK. Khi chốt công cụ, quản lý cấu hình ở một chỗ.
- T06. Gameplay viết test ranh giới và bộ xử lý trong core. Balance nhận API đã đóng băng, giữ bộ đối chứng ở tools và gửi dữ liệu lệch cho Gameplay. QA thử replay mà không gọi bộ đối chứng vào production. Reviewer đọc patch và bằng chứng cuối.
- T10. Content viết câu và transcript, Art & Audio làm tài sản theo ID. Sau khi thống nhất schema và đường dẫn, Gameplay thực hiện quy tắc thưởng, UI nối lớp tương tác. Làm theo đợt, không giao cả bốn phần ghi cùng lúc.
- T12 và T23. QA thiết kế thử nghiệm, Orchestrator đối chiếu bằng chứng do chủ dự án cung cấp. Không lấy kết quả agent làm số người thật.
- T24. Nếu phát hiện lỗi, giao lại đúng module và mở lại ticket bị ảnh hưởng. Bản ứng viên mới cần kiểm lại bằng chứng liên quan.
- T27 có thể hoãn theo kế hoạch. Ghi rõ phạm vi hoãn, không ghi đã mua thử thành công khi chưa chạy.
