# Mai Kiểm Tra! · Bộ tài liệu hoàn chỉnh

[Autopilot v4 trên macOS](docs/AUTOPILOT.md) · Dùng `python3 automation/mkt.py check` trước khi khởi động. Không chạy song song CLI cũ.

## Bản tích hợp OpenSpec v3

**Đọc [quy trình hiện hành](docs/OPENSPEC.md) và [ma trận ticket](docs/OPENSPEC-MATRIX.md) trước khi chạy.** Repo `thanhvd/mai-kiem-tra` hiện công khai, đã khởi tạo Git và OpenSpec. Bỏ qua phần tạo repo mới và thiết lập private bên dưới khi làm việc với repo này. Cài OpenSpec CLI 2.4.1 và Python 3.11+ cho kiểm tra cục bộ, bên cạnh Node 24. GitHub Actions cài CLI riêng. Autopilot chạy từ `automation/mkt.py`. Không chạy v2 đồng thời. Mọi PR, mã, log Actions và artifact trên repo public cần phù hợp để công khai.

Mở thư mục `mai-kiem-tra` làm gốc dự án. Giữ hai thư mục ẩn `.claude` và `.github` khi sao chép.

| Mục đích | Mở tài liệu |
|---|---|
| Thử luồng 12 màn hình | [Prototype tương tác](docs/Mai-Kiem-Tra.html) bằng trình duyệt |
| Đọc thiết kế và các phase | [Bản minh họa HTML](docs/Mai-Kiem-Tra-Plan.html) hoặc [kế hoạch chuẩn Markdown](docs/Mai-Kiem-Tra-Plan.md) |
| Xem ảnh riêng | [4 ảnh PNG, mỗi ảnh gồm 3 màn hình](docs/mockups/) |
| Khởi động Claude Code | [README](README.md) và [quy ước dự án](CLAUDE.md) |
| Xem prompt | [Orchestrator](docs/Claude-Orchestrator-Mai-Kiem-Tra.md) và [tổng hợp 10 vai trò](docs/Mai-Kiem-Tra-Claude-Prompts.md) |
| Điều phối T01–T28 | [Phân công](docs/MKT-ROUTING.md) và [mẫu tiến độ](docs/MKT-STATUS-TEMPLATE.md) |
| Thiết lập repo và GitHub Actions | [Hướng dẫn CI/CD](docs/GITHUB-CICD.md) |

Bộ này đã tích hợp v3. Dùng trực tiếp định nghĩa trong `.claude/agents/` khi triển khai. Hai bản prompt trong `docs/` dành cho đọc và sao chép. Trước T01, lệnh `node .github/scripts/ci.mjs` kiểm tra cấu trúc bộ tài liệu. Mã game sẽ được triển khai theo kế hoạch.
