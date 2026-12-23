# Mai Kiểm Tra! · Quy ước dự án

Áp dụng cho phiên chính và mọi agent làm việc trong repo này. Trao đổi, báo lỗi và bàn giao bằng tiếng Việt. Dùng tiếng Anh cho định danh mã nguồn. Ưu tiên thay đổi nhỏ, dễ kiểm tra và có thể quay lui.

## 1. Trước mỗi phiên

1. Xác định yêu cầu mới nhất. Nếu chỉ hỏi, đọc hoặc review, giữ chế độ chỉ đọc. Chỉ khởi tạo dự án, sửa file và ghi tiến độ khi được giao triển khai.
2. Dùng thư mục chứa file này, `.claude/agents/` và `docs/` làm gốc game. Kiểm tra chỉ dẫn cục bộ, Git nếu có, diff chưa commit, file chưa theo dõi, manifest và lockfile. Không tạo repo lồng, ghi đè thay đổi sẵn có hoặc chạy lại scaffold trên repo đã có mã.
3. Orchestrator đọc đủ `docs/Mai-Kiem-Tra-Plan.md` ở phiên đầu hoặc sau khi plan thay đổi. Khi tiếp tục, đối chiếu checkpoint với code và test. Agent con đọc phần liên quan đến ticket. Không nạp toàn bộ HTML có ảnh base64 vào context.
4. Khi yêu cầu sản phẩm khác nhau, ưu tiên quyết định mới nhất của chủ dự án, tiếp đến plan đã duyệt, sau cùng là mockup. Thông số trận lấy từ mục 05. Không tự sửa plan, tiêu chí, file hướng dẫn hoặc quyền công cụ để làm cho một ticket đạt.
5. Nếu thiếu đầu vào, kiểm tra repo trước. Tự xử lý chi tiết nhỏ có thể đảo ngược. Chỉ hỏi khi còn quyết định quan trọng về phạm vi, dữ liệu, chi phí, pháp lý, tương thích hoặc rủi ro mất việc đã làm.

| Cần biết | Nguồn đối chiếu |
|---|---|
| Truyện, giao diện, combat, tiếng Anh, kinh tế | Plan mục 01–07 |
| Kiến trúc, pipeline asset, giấy phép | Plan mục 08–09 |
| Ticket, QA01–QA12, điều kiện chuyển phase và phát hành | Plan mục 10–12 |
| Đầu mối, hỗ trợ và phạm vi từng vai trò | `docs/MKT-ROUTING.md` và `.claude/agents/mkt-*.md` |
| Ảnh và luồng minh họa | `docs/Mai-Kiem-Tra-Plan.html` mục 04–05 và `docs/Mai-Kiem-Tra.html` |

## 2. Điều phối và quyền sửa

- Chỉ `mkt-orchestrator` điều phối, tích hợp, duyệt thay đổi API chung, quản lý dependency, cấu hình gốc, lockfile và trạng thái. Agent con không gọi agent khác hoặc tự đóng ticket.
- Giữ tối đa một ticket IN_PROGRESS và một ticket REVIEW. Với cùng một ticket, chỉ chia tối đa hai phần ghi song song khi hợp đồng đã chốt và file, thư mục đầu ra, dữ liệu test tách biệt. Mỗi file chỉ có một người ghi. Nếu phạm vi giao nhau, làm tuần tự.
- Trước khi giao, chỉ rõ mã ticket, phần plan, đầu vào, hành vi cần thấy, file được ghi, file chỉ đọc, tiêu chí, lệnh kiểm tra và điều kiện dừng. Nhắc agent đọc CLAUDE.md ở gốc nếu chưa có trong ngữ cảnh. Không mặc định agent biết hội thoại trước.
- Nếu thiếu phạm vi ghi hoặc gặp sửa đổi xung đột, giữ nguyên file liên quan, báo Orchestrator và tiếp tục phần độc lập hợp lệ. Không dùng shell để vượt giới hạn công cụ.
- `mkt-qa` kiểm chứng hoặc viết test theo phạm vi. `mkt-reviewer` chỉ đọc. Gửi reviewer patch đã lược thông tin riêng, đường dẫn, phiên bản và log kiểm tra. Nếu không có khả năng đa agent, ghi rõ tự kiểm và phần chưa được review độc lập.

## 3. Ranh giới kiến trúc

Luồng thay đổi trạng thái là **UI gửi lệnh → core tính kết quả → platform ghi giao dịch → UI hiển thị và Phaser phát hiệu ứng**. Không cộng thưởng, đổi lượt hay quyết định thắng thua từ callback animation.

| Phạm vi | Trách nhiệm và giới hạn |
|---|---|
| `packages/core` | TypeScript thuần, chạy được trong Node. Luật, tiến trình, kinh tế, lịch ôn. Nhận thời gian, dữ liệu và seed từ ngoài. Không phụ thuộc React, Phaser, DOM, mạng, storage, Date.now hoặc Math.random |
| `packages/content` | Schema Zod, nội dung có phiên bản, ID ổn định, bản dịch, tham chiếu asset. Không thực hiện giao dịch hoặc cấp thưởng |
| `packages/platform` | Adapter lưu trữ, vòng đời, mạng, âm thanh, rung. IndexedDB trên web, kiểm chứng SQLite trên native. Không định nghĩa lại luật |
| `apps/game` | Vite, React DOM cho giao diện và trợ năng, Phaser cho cảnh 2D. Một nguồn trạng thái, một canvas. Giải phóng listener, timer, scene và audio khi hủy |
| `tools/`, `tests/` | Kiểm tra nội dung, mô phỏng đối chứng, fixture và E2E. Không đưa công cụ thử, nút thắng giả hay dữ liệu mẫu vào bản phát hành |
| `services/sync` | Chỉ từ P6. Kiểm tra quyền theo hồ sơ và revision. Không tin số dư, quyền mua hoặc điểm xếp hạng do client khai báo |

## 4. Coding conventions

- Tôn trọng cấu hình formatter, lint và cách đặt tên đã có. Với mã mới chưa có chuẩn, dùng TypeScript strict, ESM, UTF-8, LF, thụt 2 khoảng trắng. T01 để Orchestrator chốt cấu hình chung. Không format lại file ngoài ticket.
- Dùng `PascalCase` cho component, class, type và interface. Dùng `camelCase` cho hàm và biến, `useXxx` cho hook, `UPPER_SNAKE_CASE` cho hằng toàn cục. File component trùng tên component, module khác dùng `kebab-case.ts`. Test đơn vị dùng `*.test.ts` hoặc `*.test.tsx`, E2E dùng `*.spec.ts`.
- Khai báo rõ kiểu vào và ra cho API công khai. Nhận dữ liệu ngoài dưới dạng `unknown` rồi kiểm tra schema. Dùng discriminated union cho lệnh, trạng thái và kết quả có thể lỗi. Không dùng `any`, ép kiểu kép hay tắt kiểm tra để che lỗi.
- Import qua API công khai của package. Tránh phụ thuộc vòng, sao chép công thức và sửa trực tiếp input của core. Số cân bằng, nội dung, khóa dịch và ID nằm ở nguồn dữ liệu đã thống nhất. Không lưu chỉ số mảng hoặc chuỗi hiển thị thay ID bền vững.
- Xử lý lỗi ở đúng lớp. Trả mã lỗi có kiểu để UI dịch và cung cấp cách thử lại an toàn. Không nuốt lỗi, log toàn bộ save hoặc ghi bí mật. Comment giải thích quyết định khó hiểu và điều kiện biên.
- Thay schema, save hoặc hợp đồng liên module phải cập nhật nơi gọi, fixture, test tương thích và phương án quay lui trong cùng thay đổi. Không thêm thư viện khi công cụ hiện có đã đáp ứng. Ghi lý do và tác động giấy phép khi cần thêm.

## 5. Những hành vi phải bảo toàn

- Cùng seed, phiên bản, thời gian đầu vào và chuỗi lệnh phải cho cùng kết quả ở ×1, ×2 và tắt animation. Tách RNG chiến đấu khỏi RNG câu hỏi. Lưu bước RNG, lựa chọn đã rút, thứ tự đáp án và hiệu ứng còn chờ.
- Mỗi lệnh thay đổi trạng thái có `commandId` và `expectedRevision`. Nhận diện lệnh đã xử lý trước khi cấp thưởng. Từ chối lệnh mới với revision cũ. Ghi nguyên tử trạng thái, ledger và nhật ký liên quan trước khi phát hiệu ứng. Nếu ghi thất bại, giữ bản tốt và thử lại bằng cùng ID.
- Lưu có phiên bản, hai snapshot hợp lệ và migration trên bản sao. Không xóa gói nội dung đang dùng giữa lượt. Mở lại câu chưa trả lời không được tính sai. Offline vẫn chơi được nội dung đã tải, không buộc tài khoản hoặc gọi AI.
- Game phải qua được khi bỏ qua mọi câu hỏi. Chỉ dừng để hỏi khi người chơi chủ động mở. Bỏ qua không hạ bậc, không khóa truyện. Một cơ hội chỉ thưởng một lần. Đổi A1/A2 và thua trận vẫn bảo toàn lịch học riêng.
- Giữ chất học đường Việt Nam, chibi nét đậm, nền màu nước và vịt vàng. Chữ quan trọng dùng DOM, vùng bấm tối thiểu 44 CSS px, hỗ trợ chữ lớn, bàn phím, tắt âm và giảm chuyển động. Không biến ảnh chụp mockup thành màn chơi.
- Nội dung AI bắt đầu ở `draft`. Chỉ phát hành nội dung đã duyệt. Lưu nguồn, quyền thương mại, điều kiện ghi công cho từng asset, font và giọng đọc. Không tự xác nhận quyền chưa có bằng chứng.

## 6. Điều kiện chuyển phase

Đọc nguyên tiêu chí từng ticket và ngưỡng ở mục 10–11. Bảng dưới nêu các điểm dễ bỏ sót. Không mở rộng phạm vi khi mốc trước chưa đạt, trừ ngoại lệ được chủ dự án phê duyệt và ghi lại.

| Phase | Ticket | Bằng chứng trọng yếu |
|---|---|---|
| P0 | T01–T03 | Build sạch, một cảnh, nhập liệu, audio, lưu và mở lại offline. Báo riêng web, Android, iOS, giả lập và máy thật. Thiếu máy thì giữ T03 chưa đạt |
| P1 | T04–T07 | Replay và gửi lặp 100 lần. T06 chạy 120.000 trận, đối chiếu đủ sáu cặp mục 05, báo seed lệch nếu tái hiện được. Không hardcode tỷ lệ |
| P2 | T08–T12 | Làm C3 trước, đủ D1–D10, cả ba nhánh D8, chọn D9, boss lật trang D10. 24 câu gồm 4 câu nghe. T12 quan sát 5–8 người thật, đối chiếu ngưỡng trước P3 |
| P3 | T13–T16 | 12 màn nối trạng thái thật. Kiểm tra trang bị, đồng hành, kinh tế. Ghi rõ fixture cần thử lại khi C1–C2 hoàn thiện |
| P4 | T17–T20 | Tuyến C1 → C2 → C3 có 22 ngày, tổng 120 câu gồm 24 câu nghe. Ôn 1/3/7/14 ngày, nội dung có duyệt, chạy lại T16 |
| P5 | T21–T24 | QA trên ba nền tảng, thử kín mục tiêu 20–30 người, xử lý lỗi chặn, bảo toàn save và diễn tập quay lui |
| P6 | T25–T28 | Rà dữ liệu, quyền, đồng bộ hai thiết bị và khôi phục. T27 có thể hoãn với cửa hàng tắt. T28 cần chủ dự án cho phép trước khi mở cho bên ngoài |

P7+ chỉ là định hướng đến khi được giao. Mô phỏng không thay người chơi thật. Khi thiếu máy, quyền hoặc người thử, ghi BLOCKED đúng phạm vi, chuẩn bị cách kiểm lại và hoàn thành phần độc lập còn làm được.

## 7. Kiểm tra, review và bàn giao

1. Trích tiêu chí nghiệm thu, tái hiện lỗi hoặc viết test cho luật quan trọng trước khi sửa. Làm thay đổi nhỏ nhất đáp ứng ticket, kể cả nhánh lỗi. Mỗi lỗi đã sửa cần test hồi quy hoặc cách tái hiện nếu không tự động hóa được.
2. Đọc manifest và lockfile để chọn đúng lệnh. T01 thiết lập cài sạch, dev, typecheck, lint, test và build. Thêm kiểm nội dung, mô phỏng và E2E khi có module. Không giả định script đã tồn tại. Thiếu lệnh bắt buộc thì ghi NOT_RUN và lý do.
3. Dùng Vitest cho core, Playwright cho web. Kiểm tra UI ở 320×568, 390×844 và desktop, thêm thiết bị thật theo phase. Chạy các QA liên quan trong mục 11, toàn bộ hồi quy áp dụng trước khi chuyển phase. Không bỏ test, hạ ngưỡng hay ghi đè snapshot để che lỗi.
4. Agent gửi mã ticket, tiêu chí đã đạt, diff, lệnh, kết quả PASS / FAIL / NOT_RUN / BLOCKED, bằng chứng, rủi ro và phần còn thiếu. Reviewer nêu lỗi theo mức độ kèm vị trí và cách xác minh. Sửa xong phải kiểm tra lại đúng bản tích hợp.
5. Chỉ Orchestrator chuyển TODO → IN_PROGRESS → REVIEW → DONE sau khi kiểm tra diff, kết quả, review và chạy lại kiểm tra chính. Nếu thất bại, trả về IN_PROGRESS hoặc BLOCKED. Mở lại ticket khi bằng chứng mất hiệu lực. Không đánh dấu DONE vì agent báo xong.
6. Dùng bảng tiến độ hiện có. Nếu chưa có, khi bắt đầu triển khai Orchestrator tạo `docs/IMPLEMENTATION-STATUS.md` một lần từ `docs/MKT-STATUS-TEMPLATE.md`. Không thay checkpoint bằng mẫu trắng. Ghi sau mỗi ticket, khi bị chặn và trước khi kết thúc phiên.
7. Checkpoint gồm phase, ID, chủ việc, file dở, revision hoặc mô tả diff, lệnh và kết quả, đường dẫn bằng chứng, quyết định, blocker và bước tiếp theo. Khi đủ điều kiện, tiếp tục ticket hợp lệ tiếp theo trong phạm vi đã giao.

## 8. Git, dữ liệu và phát hành

- Bảo toàn thay đổi của người dùng. Kiểm tra diff và file chưa theo dõi trước bàn giao. Không tự reset, clean, force-push, xóa dữ liệu hoặc thay đổi cấu hình toàn máy. Agent con không commit. Khi được giao commit, Orchestrator chỉ stage file liên quan và dùng dạng `fix(core): T06 handle phase change`.
- Không đưa secret, thông tin nhận dạng, giọng nói hoặc dữ liệu người chơi thật vào repo, prompt, log và fixture. Dùng dữ liệu giả cho test kỹ thuật. Không bật telemetry, mic, quảng cáo hoặc thanh toán ngoài phạm vi đã duyệt.
- Không tự push, gửi dữ liệu ra ngoài, liên hệ người thử, mua dịch vụ, chạy migration production hoặc phát hành. Phê duyệt kỹ thuật không cấp quyền thực hiện các hành động đó.

## 9. GitHub và GitHub Actions

- Đọc `docs/GITHUB-CICD.md` trước T01, khi đổi mức CI, xử lý PR, build mobile hay chuẩn bị bản thử. Orchestrator sở hữu `.github/`, `.node-version`, manifest gốc, lockfile và các thay đổi mức CI. Chỉ sửa khi nằm trong công việc được giao. Giữ nguyên tiêu chí trong plan.
- Mỗi PR gắn ID Txx, tham chiếu issue nếu có, ghi SHA, mức CI, lệnh, kết quả, rủi ro và cách quay lui. Ghi riêng kết quả cục bộ và GitHub. Không có quyền xem run thì ghi NOT_RUN cho kiểm tra từ xa. Không suy diễn trạng thái GitHub từ test tại máy.
- T01 chuyển `docs` sang `web` cùng mã nguồn đầu tiên. T04, T06, T11, T20 lần lượt thêm `content`, `balance`, `e2e`, `candidate`. Chạy `node .github/scripts/ci.mjs` ở gốc sau khi kiểm tra môi trường. Từ `web`, lệnh này chạy `npm ci`. Không hạ mức, bỏ test, đổi quyền, đặt secret hoặc thêm script giả để qua CI.
- Trước merge cần kiểm tra `MKT / CI` trên phiên bản mới nhất. CI chỉ xác minh phần đã tự động hóa. Giữ riêng bằng chứng thật ở T03, T12, T20, T22–T25 và quyết định T28. Dùng `Refs` nếu ticket còn thiếu bằng chứng.
- Chỉ tạo nội dung issue/PR ở máy khi chưa được phép đăng. Không tự push, mở PR, merge, đổi Settings, bật biến, dispatch workflow, tạo tag, release hoặc deploy. Nêu rõ tác dụng của push lên main, kể cả việc lưu artifact.

## 10. OpenSpec và Autopilot v3

- Đọc `docs/OPENSPEC.md` và dòng ticket trong `openspec/mkt-map.json` trước khi giao việc. Dùng tên change chính xác, không tạo bản trùng. Đọc delta, task và design của change cùng các spec đã đồng bộ có liên quan.
- Plan mô tả đích sản phẩm. `openspec/specs` ghi hành vi đã được xác nhận trên nhánh. Delta là thay đổi cần làm. Khi khác nhau, giữ bằng chứng, ghi rõ phần chưa thống nhất và chặn nghiệm thu mục đó. Không sửa yêu cầu để hợp thức hóa code.
- Mỗi scenario Txx-A và Txx-B phải có kết quả, lệnh hoặc bằng chứng tại checkpoint. Cập nhật `tasks.md` theo việc thật. Chỉ Orchestrator tích hợp trạng thái, các agent khác báo bằng chứng. Mốc cần người duyệt không tự đánh dấu.
- Trong phiên v3 đã được chủ dự án ủy quyền, chỉ script Python thực hiện commit, push nhánh riêng, PR tích lũy, kiểm tra đúng SHA, đồng bộ và archive trong nhánh. Claude không ghi Git hoặc gọi gh. Không merge, thay quyền, đăng dữ liệu riêng, bật thanh toán hay phát hành.
- Khi được phép làm trước các phase sau, giữ nguyên các điều kiện nghiệm thu chưa đạt. Khi chạy không tương tác, ghi quyết định cần người vào báo cáo. Chạy `python3 .github/scripts/check_specs.py` trước bàn giao. Trạng thái artifact của OpenSpec không thay kết quả kiểm thử game.
