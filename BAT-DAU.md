# Mai Kiểm Tra! · Bộ tài liệu hoàn chỉnh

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
