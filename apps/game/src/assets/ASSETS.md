# Bảng kê tài sản tạm · T02, T09, T10, T13

Tất cả là hình tạm để thử kỹ thuật, sẽ được thay khi có mỹ thuật chính thức. Mockup trong `docs/mockups` chỉ dùng tham khảo phong cách, không trích ảnh.

| assetId | Tệp | Loại | Công cụ / tác giả | Nguồn và ngày | Bằng chứng | Thay đổi | Giấy phép | Nơi dùng | Người duyệt |
|---|---|---|---|---|---|---|---|---|---|
| char.minh.body.tmp | minh-body.svg | Sprite SVG có biến thể | Claude Code viết tay mã SVG | Tạo trong repo, 2026-12-24 | Lịch sử Git của tệp | T13, 2026-12-25: thêm biến thể mẫu học sinh, tóc, áo | Chờ chủ dự án xác nhận | Sân trường, trận đấu | Chờ chủ dự án |
| char.minh.arm.tmp | minh-arm.svg | Sprite SVG có biến thể | Claude Code viết tay mã SVG | Tạo trong repo, 2026-12-24 | Lịch sử Git của tệp | T13, 2026-12-25: thêm biến thể tay áo | Chờ chủ dự án xác nhận | Sân trường, trận đấu | Chờ chủ dự án |
| bg.schoolyard.sunny.tmp | schoolyard.svg | Nền SVG | Claude Code viết tay mã SVG | Tạo trong repo, 2026-12-24 | Lịch sử Git của tệp | Bản đầu | Chờ chủ dự án xác nhận | Sân trường | Chờ chủ dự án |
| fx.leaf-shade.tmp | leaf-shade.svg | Lớp bóng lá SVG | Claude Code viết tay mã SVG | Tạo trong repo, 2026-12-24 | Lịch sử Git của tệp | Bản đầu | Chờ chủ dự án xác nhận | Sân trường | Chờ chủ dự án |
| fg.phoenix-branch.tmp | phoenix-branch.svg | Lớp trước SVG | Claude Code viết tay mã SVG | Tạo trong repo, 2026-12-24 | Lịch sử Git của tệp | Bản đầu | Chờ chủ dự án xác nhận | Sân trường | Chờ chủ dự án |
| bg.dream-page.tmp | dream-page.svg | Nền SVG | Claude Code viết tay mã SVG | Tạo trong repo (T09), 2026-12-24 | Lịch sử Git của tệp | Bản đầu | Chờ chủ dự án xác nhận | Trận đấu | Chờ chủ dự án |
| enemy.scrap-paper.tmp | scrap-paper.svg | Sprite SVG | Claude Code viết tay mã SVG | Tạo trong repo (T09), 2026-12-24 | Lịch sử Git của tệp | Bản đầu | Chờ chủ dự án xác nhận | Trận ngày 3 | Chờ chủ dự án |
| enemy.missing-homework.tmp | missing-homework.svg | Sprite SVG | Claude Code viết tay mã SVG | Tạo trong repo (T09), 2026-12-24 | Lịch sử Git của tệp | Bản đầu | Chờ chủ dự án xác nhận | Trận ngày 7 | Chờ chủ dự án |
| enemy.ringing-bell.tmp | ringing-bell.svg | Sprite SVG | Claude Code viết tay mã SVG | Tạo trong repo (T09), 2026-12-24 | Lịch sử Git của tệp | Bản đầu | Chờ chủ dự án xác nhận | Trận ngày 5 | Chờ chủ dự án |
| enemy.exam-front.tmp | exam-front.svg | Sprite SVG | Claude Code viết tay mã SVG | Tạo trong repo (T09), 2026-12-24 | Lịch sử Git của tệp | Bản đầu | Chờ chủ dự án xác nhận | Boss ngày 10, trang một | Chờ chủ dự án |
| enemy.exam-back.tmp | exam-back.svg | Sprite SVG | Claude Code viết tay mã SVG | Tạo trong repo (T09), 2026-12-24 | Lịch sử Git của tệp | Bản đầu | Chờ chủ dự án xác nhận | Boss ngày 10, trang hai | Chờ chủ dự án |
| fx.armor-plate.tmp | armor-plate.svg | Lớp giáp SVG | Claude Code viết tay mã SVG | Tạo trong repo (T09), 2026-12-24 | Lịch sử Git của tệp | Bản đầu | Chờ chủ dự án xác nhận | Boss ngày 10 | Chờ chủ dự án |
| ui.question-pictures.tmp | ../journey/PictureChoice.tsx | Tranh lựa chọn SVG, ghép từ 4 đồ vật, 4 vị trí, 4 điểm tựa | Claude Code viết tay mã SVG | Tạo trong repo (T10), 2026-12-24 | Lịch sử Git của tệp | Bản đầu | Chờ chủ dự án xác nhận | Câu chọn hình | Chờ chủ dự án |
| voice.a1.school_places.003, voice.a2.changed_time.003, voice.a1.class_instructions.003, voice.a2.message_requests.003 | packages/content/public/audio/&lt;id&gt;.mp3 | Giọng đọc, **chưa có tệp** | Dự kiến Flite, giọng `slt`, qua `@echogarden/flite-wasi` 0.1.1 | Chưa tạo | `tools/content/make-voices.ts` | — | npm ghi `BSD-4-Clause`. Tệp `COPYING` trong gói là giấy phép CMU, kèm vài phần của bên khác. Chờ chủ dự án xác nhận | Câu nghe | Chờ chủ dự án |

## Biến thể học sinh

`minh-body.svg` và `minh-arm.svg` chứa sẵn mọi biến thể. Phần tử có `data-when="<id> <id>…"` được giữ khi một trong các ID đó đang được chọn. Phần tử không có thuộc tính này luôn được giữ. Khi lồng nhau, cả nhóm ngoài và phần bên trong đều phải khớp. Tệp chưa lọc sẽ vẽ chồng mọi biến thể, nên không dùng trực tiếp.

| ID | Mô tả | Tệp có phần riêng |
|---|---|---|
| body.boy (mặc định) | Quần dài đồng phục | minh-body.svg |
| body.girl | Chân váy đồng phục qua gối, lông mi | minh-body.svg |
| hair.spiky (mặc định) | Tóc ngắn dựng | minh-body.svg |
| hair.bob | Tóc ngang vai, mái lệch | minh-body.svg |
| hair.ponytail | Tóc đuôi ngựa lệch trái, dây buộc vàng | minh-body.svg |
| shirt.uniform (mặc định) | Sơ mi trắng, khăn quàng đỏ | cả hai tệp |
| shirt.sport | Áo thể thao xanh ngọc phối trắng | cả hai tệp |
| shirt.hoodie | Hoodie vàng, tay dài | cả hai tệp |

Mọi biến thể giữ bàn chân ở y=308, vai phải ở (196,212) và điểm xoay tay ở (64,24).

Trong trận, khiên, tia va chạm, cây bút của Minh và bóng chân vẽ bằng Phaser. Hình Minh dùng lại hai tệp của sân trường. Bóng dưới chân Minh là hình elip vẽ bằng Phaser. Biểu tượng loa là SVG trong `SoundToggle.tsx`. Tiếng chào do `packages/platform` tổng hợp, không có tệp âm thanh. Chữ dùng font hệ thống.
