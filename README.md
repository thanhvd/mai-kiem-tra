# Mai Kiểm Tra! · Bộ prompt cho Claude Code

[Autopilot v4 trên macOS](docs/AUTOPILOT.md) · Dùng `python3 automation/mkt.py check` trước khi khởi động. Không chạy song song CLI cũ.

## Bản tích hợp OpenSpec v3

**Đọc [quy trình hiện hành](docs/OPENSPEC.md) và [ma trận ticket](docs/OPENSPEC-MATRIX.md) trước khi chạy.** Repo `thanhvd/mai-kiem-tra` hiện công khai, đã khởi tạo Git và OpenSpec. Bỏ qua phần tạo repo mới và thiết lập private bên dưới khi làm việc với repo này. Cài OpenSpec CLI 2.4.1 và Python 3.11+ cho kiểm tra cục bộ, bên cạnh Node 24.13.0. GitHub Actions cài CLI riêng. Autopilot chạy từ `automation/mkt.py`. Không chạy v2 đồng thời. Mọi PR, mã, log Actions và artifact trên repo public cần phù hợp để công khai.

Gồm một Orchestrator chạy trong phiên chính và chín agent chuyên trách theo dự án. Mỗi agent có mô tả, phạm vi, đầu vào, test, điều kiện dừng và cách báo cáo. Hệ thống gọi vai trò theo ticket để giảm chi phí và xung đột. Không cần khởi chạy mười cửa sổ.

## Chạy mã game (từ T01)

Cần đúng Node `24.13.0` (`.node-version`) và npm `11.6.2` (`packageManager`). Mọi phiên bản thư viện được ghim chính xác, chỉ có một `package-lock.json` ở gốc. Riêng `ci.mjs` cần thêm Python 3.11+ và OpenSpec CLI 2.4.1.

| Lệnh ở gốc repo | Tác dụng |
|---|---|
| `npm ci` | Cài sạch từ lockfile |
| `npm run dev` | Mở bản phát triển tại `127.0.0.1` |
| `npm run typecheck` · `npm run lint` · `npm test` | Kiểm kiểu, lint và Vitest |
| `npm run validate:content` | Kiểm schema, ID, tham chiếu và mọi đường đi của nội dung |
| `npm run build:web` | Xuất web vào `apps/game/dist` |
| `npm run test:e2e` | Playwright trên Chromium, tự build và mở server. Lần đầu chạy `./node_modules/.bin/playwright install chromium`. CI chạy lệnh này từ T11, với 3 luồng. Thêm `-- t11` để chỉ chạy một ticket |
| `npm run ci:ios` · `npm run ci:android` | Build thử bản native sau `build:web`. iOS cần Xcode, Android cần JDK 21 và Android SDK. Không ký để phát hành |
| `npm run build:device` | Bản web có bảng số đo cho [thử máy thật](docs/T03-DEVICE-TRIAL.md) |
| `npm run trial` · `npm run playtest -- playtest-data/<tên>` | Bản thử có ghi số liệu tại máy, và tổng hợp phiếu cho [buổi thử với người chơi](docs/T12-PLAYTEST.md) |
| `node .github/scripts/ci.mjs` | Cài sạch rồi chạy toàn bộ kiểm tra của mức CI hiện tại |

`packages/core` là TypeScript thuần, lint chặn React, Phaser, DOM, đồng hồ và số ngẫu nhiên. `packages/platform` bọc Capacitor. `apps/game` chứa React và Phaser. `packages/content` chứa dữ liệu chương, bản dịch và bộ kiểm, xem [README riêng](packages/content/README.md).

## Dùng từ thư mục mới

1. Giải nén. Mở Terminal ở thư mục `mai-kiem-tra` vừa giải nén. Xác nhận thư mục ẩn `.claude/agents` và `docs` nằm cạnh nhau bằng `ls -la`. Đây là gốc dự án, không phải thư mục cha.
2. Đọc mô tả quyền phía dưới. Nếu muốn bắt đầu triển khai, chạy lệnh sau trong thư mục này.

~~~sh
claude --agent mkt-orchestrator "Đọc docs/MKT-ROUTING.md và plan. Kiểm tra tiến độ rồi triển khai từ ticket hợp lệ đầu tiên. Điều phối agent đúng phạm vi và tiếp tục đến khi gặp điều kiện cần người thật hoặc quyền còn thiếu."
~~~

3. Để chỉ kiểm tra cấu hình trước, dùng lệnh sau thay cho lệnh triển khai. Lệnh bắt đầu phiên Claude, có thể tiêu tốn hạn mức. Đây là kiểm tra có chủ đích, không phải một lần triển khai.

~~~sh
claude --agent mkt-orchestrator "Chỉ kiểm tra đọc. Gọi mkt-reviewer rà ma trận T01–T28 và mkt-platform khảo sát công cụ cục bộ. Không tạo hay sửa file, không cài phụ thuộc, không bắt đầu T01. Báo vai trò thật sự đã chạy và điều chưa xác minh."
~~~

4. Phiên sau mở lại ở cùng thư mục, dùng lệnh sau.

~~~sh
claude --agent mkt-orchestrator "Tiếp tục Mai Kiểm Tra! Đọc checkpoint nếu có, đối chiếu mã và test, tiếp tục ticket chưa đạt đầu tiên hợp lệ. Giữ nguyên giới hạn và bằng chứng của các phiên trước."
~~~

## Khi đã có project hoặc Orchestrator

Chỉ sao chép những file `mkt-*.md` chưa có vào `.claude/agents/` của repo và bổ sung tài liệu còn thiếu ở `docs/`. So sánh trước khi thay file trùng. Không ghi đè kế hoạch mới hơn, CLAUDE.md, settings hoặc tiến độ hiện có. Hiện tên file ẩn trong Finder bằng ⌘⇧. nếu cần. Không phải cài agent toàn máy.

Nếu đang dùng prompt Orchestrator cũ trong phiên Claude Code thông thường, giữ phiên đó làm điều phối chính và gửi đoạn sau. Không gọi Orchestrator thứ hai.

~~~text
Dùng docs/MKT-ROUTING.md làm bảng định tuyến cho T01–T28.
Bạn là điều phối chính. Giao việc bằng tên mkt-* trong bảng.
Mỗi file chỉ có một người ghi. Dùng mkt-qa để xác minh và
mkt-reviewer để đánh giá độc lập trước khi bạn tích hợp.
Không tạo mkt-orchestrator làm agent con. Bắt đầu từ checkpoint.
~~~

Nếu chỉ muốn làm một ticket, yêu cầu “Chỉ xử lý T06 nếu đã đủ phụ thuộc. Dừng sau khi tích hợp, chạy lại mô phỏng và ghi bằng chứng.” Nếu môi trường không có tính năng subagent, dùng bản Markdown tổng hợp làm các prompt riêng và ghi rõ phần tự kiểm.

## Thành phần và giới hạn

- `.claude/agents/` có 10 định nghĩa. `mkt-orchestrator` là phiên chính khởi động bằng `--agent`. Chín agent con không được cấp công cụ Agent. `model: inherit` dùng model phiên hiện hành. Không có hook tự chạy hoặc quyền bỏ qua xác nhận.
- `docs/MKT-ROUTING.md` chỉ định đầu mối cho từng ticket. `docs/MKT-STATUS-TEMPLATE.md` là mẫu trống. Chỉ tạo bảng tiến độ thật sau khi đối chiếu tình trạng repo.
- `docs/Mai-Kiem-Tra-Plan.md` là kế hoạch chuẩn. `docs/Mai-Kiem-Tra-Plan.html` và `docs/Mai-Kiem-Tra.html` là tài liệu trực quan và prototype, không phải game đã lập trình. Không chạy hai HTML này như mã nguồn trong shell. Khi dùng project cũ, HTML có thể bỏ qua nếu đã có.
- Agent reviewer chỉ có Read, Glob, Grep. Agent release có thể soạn tài liệu và tra nguồn khi được phép. Các agent kỹ thuật có Bash để chạy công cụ, vì vậy giới hạn thư mục ghi trong prompt là quy tắc làm việc, không phải sandbox. Giữ cơ chế xét quyền của Claude Code. Không có cấu hình MCP hoặc API bắt buộc kèm theo.
- Không gửi dữ liệu người chơi cho agent. Mốc thiết bị thật, playtest, phê duyệt nội dung, quyền sử dụng tài sản và quyền phát hành cần bằng chứng tương ứng. Có thể chuẩn bị các bước kỹ thuật độc lập trong giới hạn phase.
- Tài liệu tham khảo của Anthropic về [định nghĩa subagent và --agent](https://code.claude.com/docs/en/sub-agents). Khi công cụ bị vô hiệu theo phiên bản hoặc chính sách của môi trường, kiểm tra `claude --version` và `claude --help` tại máy chạy.

## GitHub · bộ v3

Đọc [hướng dẫn GitHub và CI/CD](docs/GITHUB-CICD.md) trước khi tạo repo hoặc tích hợp bộ v2. Giữ `.github`, `.claude`, `.node-version`, `CLAUDE.md` và `docs` ở gốc. Từ thư mục này, chạy `node .github/scripts/ci.mjs` bằng Node 24.13.0. Lệnh này kiểm cấu trúc, cài sạch dependency rồi chạy các script của dự án.

PR vào `main` chạy CI. Sau T01, push vào `main` tạo gói web nội bộ khi kiểm tra đạt. Build mobile và GitHub Release nháp cần bật riêng. Mã game hiện mới có cảnh sân trường thử của T02, chưa có nội dung chơi.
