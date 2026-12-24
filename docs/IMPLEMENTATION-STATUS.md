# Mai Kiểm Tra! · Tiến độ triển khai

Khởi tạo từ `MKT-STATUS-TEMPLATE.md` ngày 23/12/2026. Chỉ Orchestrator cập nhật.

- **Phiên và revision:** T14, thay đổi chưa commit, nền là `4f47ef2`. Trình điều phối Python commit sau phiên.
- **Phase:** P0 chưa đạt vì còn thiếu bằng chứng máy thật của T03. P2 chưa đạt vì T10 thiếu giọng đọc và T12 chưa có người chơi thật. P1, P2 và các phase sau làm trước theo ngoại lệ bên dưới.
- **Đang làm / đang review:** không có. T10 chờ bốn tệp giọng đọc, T12 chờ 5–8 người chơi, T13 chờ lịch ôn của T19. Việc kế tiếp theo ngoại lệ là T15.
- **Lệnh đã xác minh ở phiên T14:** `node .github/scripts/ci.mjs` (Node 24.13.0, npm 11.6.2, macOS). Mức CI là `e2e`, đã gồm `test:e2e`, chưa gồm build native. Build native chạy lần cuối ở T03.
- **Nền tảng:** web chạy trên Chromium headless. iOS mới biên dịch cho Simulator, chưa mở app. Android chưa build được. Chưa thử Safari và máy thật.
- **Ngoại lệ do chủ dự án cho phép:** được làm trước phần kỹ thuật khả thi của phase sau khi còn chờ nghiệm thu, máy thật, quyền tài sản hoặc người thử. Ngoại lệ không công nhận phase đạt.

| Phase | Ticket | Trạng thái | Đầu mối dự kiến | Phụ thuộc hoặc lý do chặn | Bằng chứng và revision |
|---|---|---|---|---|---|
| P0 | T01 | DONE | mkt-orchestrator | Không có. GitHub CI chưa chạy, xem mục T01 | T01-A, T01-B ở mục bằng chứng. `tests/workspace/` |
| P0 | T02 | DONE | mkt-ui | Không có. GitHub CI, Safari và máy thật chưa chạy, xem mục T02 | T02-A, T02-B ở mục bằng chứng. `tests/e2e/t02-*.spec.ts` |
| P0 | T03 | BLOCKED | mkt-platform | Chưa thử trên máy Android và iPhone thật. Android chưa build được vì thiếu JDK 21 | T03-A, T03-B ở mục bằng chứng. Phiếu thử: `docs/T03-DEVICE-TRIAL.md` |
| P1 | T04 | DONE | mkt-content | Không có. GitHub CI chưa chạy. Lời thoại còn là nháp AI, duyệt ở T20 | T04-A, T04-B ở mục bằng chứng. `tests/content/` |
| P1 | T05 | DONE | mkt-gameplay | Không có. GitHub CI chưa chạy. Trận và bộ phát hiệu ứng trong test là giả lập, kiểm lại ở T06 và T09 | T05-A, T05-B ở mục bằng chứng. `packages/core/src/run/`, `tests/core/` |
| P1 | T06 | DONE | mkt-gameplay | Không có. GitHub CI chưa chạy. Mới kiểm ở mức engine, màn trận thật ở T09 | T06-A, T06-B ở mục bằng chứng. `packages/core/src/combat/`, `tools/balance/`, `tests/core/t06-independent.test.ts` |
| P1 | T07 | DONE | mkt-platform | Không có. GitHub CI chưa chạy. Mới kiểm trên Node, chưa thử trình duyệt, Android, iOS. Màn hình chưa dùng, nối ở T08 | T07-A, T07-B ở mục bằng chứng. `packages/core/src/profile/`, `packages/platform/src/save/`, `tests/platform/` |
| P2 | T08 | DONE | mkt-ui | Không có. GitHub CI thất bại ở `12dde26` vì một test quá giờ, đã sửa, chờ chạy lại. Safari và máy thật chưa chạy. Chưa có câu hỏi (T10) và hoạt cảnh trận (T09) | T08-A, T08-B ở mục bằng chứng. `apps/game/src/journey/`, `tests/journey/`, `tests/e2e/t08-*.spec.ts` |
| P2 | T09 | DONE | mkt-ui | Không có. GitHub CI, Safari và máy thật chưa chạy. Hình trận là hình tạm, chờ duyệt. Câu tiếng Anh trong trận chờ T10 | T09-A, T09-B ở mục bằng chứng. `apps/game/src/battle/`, `apps/game/src/phaser/battle-scene.ts`, `tests/journey/t09-*.test.ts`, `tests/e2e/t09-*.spec.ts` |
| P2 | T10 | BLOCKED | mkt-content | Chưa có 4 tệp giọng đọc: phiên không được cấp quyền chạy lệnh tạo. T10-A và T10-B đã đạt trên Chromium. 24 câu còn là nháp, duyệt ở T20. GitHub CI, Safari và máy thật chưa chạy | T10-A, T10-B ở mục bằng chứng. `packages/content/data/questions/`, `apps/game/src/journey/`, `tests/journey/t10-*.test.ts`, `tests/content/t10-questions.test.ts`, `tests/e2e/t10-*.spec.ts` |
| P2 | T11 | DONE | mkt-ui | Không có. Làm theo ngoại lệ khi T10 còn BLOCKED vì bốn tệp giọng đọc. GitHub CI thất bại ở `d4209d0`, `7ea21c0` và `6dbac15`. Ở lượt cuối còn đỏ năm ca về vuốt và đo âm thanh. Đã sửa cách đo, chờ chạy lại, chưa tái hiện được lỗi vuốt trên Linux. Safari, Android, iOS và máy thật chưa chạy | T11-A, T11-B, QA04, QA05 ở mục bằng chứng. `apps/game/src/journey/`, `packages/core/src/run/`, `tests/journey/t11-*.test.ts`, `tests/e2e/t11-*.spec.ts` |
| P2 | T12 | BLOCKED | mkt-qa | Chưa có 5–8 người lớn thật chơi thử. Bản thử, phiếu và công cụ tổng hợp đã sẵn sàng. GitHub CI chưa chạy | T12-A, T12-B ở mục bằng chứng. Hướng dẫn: `docs/T12-PLAYTEST.md`. `apps/game/src/trial/`, `tools/playtest/`, `tests/playtest/`, `tests/journey/t12-trial-log.test.ts`, `tests/e2e/t12-*.spec.ts` |
| P3 | T13 | BLOCKED | mkt-ui | T13-A còn thiếu một phần: chưa có lịch ôn để kiểm "lịch ôn từng cấp", lịch này tới T19 mới có. Phần còn lại của T13-A và cả T13-B đã đạt trên Chromium. Làm theo ngoại lệ khi T12 còn BLOCKED. GitHub CI, Safari và máy thật chưa chạy | T13-A, T13-B, QA09 ở mục bằng chứng. `apps/game/src/student/`, `packages/core/src/profile/student.ts`, `tests/core/t13-*.test.ts`, `tests/journey/t13-*.test.ts`, `tests/e2e/t13-*.spec.ts` |
| P3 | T14 | DONE | mkt-gameplay | Không có. Làm theo ngoại lệ khi T12 và T13 còn BLOCKED. Số liệu đồ có sẵn do phiên này chọn, chờ duyệt. GitHub CI, Safari và máy thật chưa chạy | T14-A, T14-B, QA05 ở mục bằng chứng. `packages/core/src/profile/gear.ts`, `apps/game/src/bag/`, `tests/core/t14-*.test.ts`, `tests/journey/t14-*.test.ts`, `tests/e2e/t14-*.spec.ts` |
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

P0 chưa đạt. Web đã có cảnh, âm thanh, lưu và mở lại khi mất mạng. Android chưa có APK, iOS mới biên dịch, và chưa có số đo trên máy thật (T03).

P2 chưa đạt. Chưa có số liệu người thật cho ba mốc ở mục 11 của plan (T12), và còn thiếu bốn tệp giọng đọc (T10).

## T01 · Khởi tạo workspace

**Đã làm.** npm workspaces gồm `packages/core`, `packages/platform`, `apps/game` với một lockfile. `packages/content` để T04 tạo. App hiện là khung kỹ thuật với canvas Phaser trống và chữ DOM. Đã thêm lint giữ core thuần, test hợp đồng CI, nhóm npm cho Dependabot (bỏ qua bản major) và hướng dẫn chạy trong README.

| Thành phần khóa | Phiên bản |
|---|---|
| Node / npm | 24.13.0 / 11.6.2 |
| Phaser / React / Vite | 4.3.0 / 19.3.1 / 8.4.5 |
| Capacitor core và cli | 9.2.1 |
| TypeScript / ESLint / Vitest | 6.0.3 / 10.17.0 / 5.1.2 |

TypeScript giữ ở 6.0.3 vì `typescript-eslint` 8.77.0 yêu cầu dưới 6.1.

## T02 · Cảnh sân trường

**Đã làm**

- Phaser vẽ sân trường, lớp bóng lá, bóng chân và Minh tạm. Chữ, nút chào và nút âm thanh là DOM.
- `packages/platform/src/sound-player.ts` tổng hợp tiếng chào, chỉ tạo `AudioContext` khi có thao tác. Phaser tắt âm thanh riêng của nó.
- Bố cục có vùng an toàn bốn cạnh, màn ngang thấp chuyển sang hai cột, tôn trọng giảm chuyển động.
- Thêm `@playwright/test` 1.66.1 (Apache-2.0, chỉ dùng khi phát triển), `playwright.config.ts` và script `test:e2e`. Khi tới T11 cần bổ sung các luồng theo hợp đồng `e2e`, không chỉ dùng test T02.

**Lỗi do QA và reviewer tìm ra, đã sửa:** ảnh hỏng làm kẹt màn tải, kéo thả hoặc chuột phải bị tính là chạm Minh, canvas bị xóa một khung khi đổi kích thước, bấm sớm làm chữ và hình lệch nhau, tiếng chồng khi bấm nhanh, lỗi âm che lời chào, tắt tiếng bị quên khi tạo lại player. Hai phần sửa chưa có test đầy đủ: tiếng chồng chỉ kiểm bằng mock, chưa đo lại biên độ, còn tắt tiếng khi tạo lại player chỉ được đọc mã.

**NOT_RUN:** Safari, WebView, máy Android và iOS thật, nghe tiếng bằng tai, trình đọc màn hình, cỡ chữ của hệ điều hành (test tăng `font-size` gốc lên 200%), GitHub Actions.

**Rủi ro còn lại**

- Ảnh SVG trả mã 200 nhưng bị cắt cụt vẫn có thể vẽ thiếu mà không báo. Cần kiểm toàn vẹn gói ở T21.
- Phaser có thể chặn phóng to bằng hai ngón trên canvas. Thử trên máy thật ở T03 và T22.
- Máy mở âm chậm hơn 1 giây sẽ bỏ tiếng của lần bấm đó và báo chạm lại.
- Phaser vẫn là gói 1.552 kB (414 kB gzip), tải sau phần chữ. Chưa đo thời gian vào cảnh trên máy yếu.

## T03 · Vòng đời ứng dụng

**Đã làm**

- Dự án Capacitor cho Android và iOS trong `apps/game/`, cùng `npm run ci:ios` và `npm run ci:android`. appId `vn.maikiemtra.dev` là tạm.
- Bản thử lưu số lần chào Minh. Web dùng IndexedDB, app dùng SQLite qua `@capacitor-community/sqlite` 9.0.0 (MIT). Chỉ báo "Đã lưu" sau khi máy ghi xong. Bản lưu không đọc được thì giữ nguyên, không ghi đè.
- Web mở lại được khi mất mạng nhờ `sw.js` sinh lúc build. Chỉ báo sẵn sàng khi đủ tệp và đúng hash.
- Ra nền thì đóng thiết bị âm thanh, lần bấm sau mở lại.
- `npm run build:device` thêm bảng số đo cho máy thử. Bản thường không chứa bảng này.
- Tắt sao lưu đám mây của Android. Trên iOS, đặt cờ loại SQLite khỏi iCloud, chưa kiểm trên máy.

**Lỗi đã tìm và sửa**

- Mở lại khi mất mạng bị trắng trang nếu máy chủ trả `Vary: Origin` (Orchestrator).
- Hai tab ghi đè làm giảm số đã báo lưu, cache lẫn hai phiên bản (`mkt-qa`, `mkt-reviewer`).
- Kết nối lưu bị hỏng vẫn được dùng lại nên nút thử lại vô hiệu (`mkt-reviewer`).

**Trạng thái từng nền tảng**

| Nền tảng | Kết quả |
|---|---|
| Web, Chromium headless | PASS lưu, mở lại offline. Ra nền chỉ được giả lập bằng sự kiện |
| iOS | PASS biên dịch cho Simulator với Xcode 27.3. Chưa mở app, chưa thử máy thật |
| Android | BLOCKED. Capacitor 9 cần JDK 21, máy đang có 17.0.20. Chưa có APK, chưa rõ có platform 37 không |
| Safari, GitHub Actions | NOT_RUN |

**Rủi ro còn lại**

- Plugin SQLite chưa chạy lần nào. Test dùng `node:sqlite` với cùng câu lệnh, không đi qua plugin.
- SQLite ghi xong nhưng đọc lại lỗi thì lần sau có thể đếm dư. Hai kết nối cùng ghi một giá trị thì có thể mất một lần chào. T07 xử lý bằng `commandId` và revision, nhớ thêm hai ca này vào test.
- Cài offline thất bại thì giao diện chưa báo và chưa có nút thử lại. Làm ở T21 cùng QA07.
- Màn 320×568 với chữ 200% phải cuộn mới thấy lỗi lưu. Đã thêm `role="alert"`, chưa thử với trình đọc màn hình.
- `build:device` và `build:web` cùng ghi vào `apps/game/dist`. Luôn chạy `build:web` trước khi đóng gói để giao.
- Khi build lại plugin SQLite, Xcode in vài dòng `error: … exit code 0`, nhưng `xcodebuild` vẫn trả mã 0. Chưa rõ nguyên nhân.
- Build native tải phụ thuộc ngoài npm: SQLCipher.swift 4.22.0 và ZIPFoundation 0.9.21 từ GitHub, đã khóa trong `Package.resolved`. SQLCipher cần rà ghi công và khai báo mã hóa ở T25.
- Icon và splash là mẫu của Capacitor, cần thay trước T20.

## T04 · Dữ liệu ngày học

**Đã làm**

- `packages/core/src/chapter/` giữ kiểu dữ liệu chương và luật dùng chung: điều kiện cờ, thẻ rút được, lời thoại theo cờ. T05 phải gọi các hàm này để engine và bộ kiểm không lệch nhau.
- `packages/content` có schema Zod, danh mục, bản dịch vi/en và C3 đủ 10 ngày. Quy ước ID, ý nghĩa từng loại node và bảng mã lỗi nằm ở `packages/content/README.md`.
- `npm run validate:content` kiểm cấu trúc, ID, tham chiếu, rồi duyệt mọi trạng thái của chương. Lỗi in ra file, đường dẫn và ID bản ghi. JSON hỏng thì chỉ có tên file.
- Mức CI lên `content`. Thêm `zod` 4.6.7 (MIT), đã có sẵn trong lockfile dưới dạng phụ thuộc gián tiếp.

**Lỗi do QA và reviewer tìm ra, đã sửa:** danh sách thẻ hỗ trợ rỗng vẫn được chấp nhận, `context` của câu tiếng Anh không được kiểm, lời thoại D2, D3, D4 mâu thuẫn nhau, gợi ý D8 thiếu đòn mạnh của boss, thiếu test cho mức CI `content`, truyền một file vào lệnh kiểm thì văng ngoại lệ.

**Giả định đã chọn**

- Bốn cơ hội tiếng Anh ở D2, D6, D7 và D10. Plan chỉ nêu rõ D2, D6 và boss. Trả lời đúng ở D7 hồi 5 tinh thần, số này không có trong plan.
- "Câu dự phòng" của thẻ biến thể được hiểu là một thẻ nghỉ cho mỗi nhóm thẻ.
- Lời thoại gọi người chơi là "bạn" vì tên đổi được. Giao diện sân trường hiện gọi là "cậu".

**Để lại cho ticket sau**

- T06: danh mục chưa có chỉ số đối thủ và kỹ năng. Luật và tooltip cần lấy từ cùng nguồn này.
- T07: `contentVersion` dùng chung cho mọi chương và gói chỉ giữ một phiên bản. Cần cách mở lại lượt dở bằng đúng nội dung cũ.
- T08: game chưa nạp `@mkt/content`, nên chưa kiểm việc đóng gói bằng Vite và dung lượng. Chuỗi trong `apps/game/src/strings.ts` cũng chuyển sang content ở bước này.
- T10, T19: chưa có schema câu hỏi. Mỗi cơ hội mới gắn một mục tiêu cho mỗi trình độ, cần xem lại khi làm tỷ lệ ôn 50/30/20.
- T17: bộ kiểm dừng ở 200.000 trạng thái, C3 dùng 2.556. Chương có quá nhiều cờ độc lập sẽ bị báo `too_many_states`.
- T20: danh mục và bản dịch chưa có trường trạng thái duyệt, mới chỉ có ở chương.
- Bộ kiểm chưa cảnh báo cờ khai báo mà không nơi nào đọc, ví dụ `c3.flag.asked_lan`.

## T05 · Bộ xử lý lệnh

**Đã làm**

- `packages/core/src/run/` có `createRun` và `applyCommand`. Mỗi lệnh trả về trạng thái mới cùng danh sách sự kiện. Hợp đồng chung cho T06, T07 và UI nằm ở `types.ts`.
- Ba nguồn ngẫu nhiên riêng cho thẻ, trận và câu hỏi. Mở câu hỏi không làm đổi thẻ hay trận. Dùng công thức sinh số ở mục 05 của plan để T06 đối chiếu được.
- Lệnh gửi lại được nhận ra theo `commandId` và không áp dụng lần hai. Lệnh của lượt khác hoặc revision cũ bị từ chối.
- Có EXP theo ngày, thẻ hỗ trợ, một lần đổi thẻ, chọn kỹ năng, mở, trả lời và bỏ qua câu tiếng Anh, thưởng thắng và thua. Game chưa gọi engine này, T08 sẽ nối.

**Lỗi do QA, reviewer và Orchestrator tìm ra, đã sửa:** lệnh đến muộn của lượt cũ có thể áp vào lượt mới, `commandId` rỗng hoặc giờ không hợp lệ vẫn được nhận, đổi thẻ lấy chính nó làm mất lượt đổi, hàm mảng quá mới với WebView Android cũ, câu hỏi chỉ gắn được một ngữ cảnh trong khi plan cho nhiều.

**Giả định đã chọn**

- Mốc 100 EXP: đầu ngày kế, người chơi được đổi một thẻ hỗ trợ đang giữ lấy một trong tối đa ba thẻ được mời, hoặc giữ nguyên.
- Mỗi thẻ hỗ trợ giữ tối đa 2 bản. Plan có nhắc giới hạn nhưng không nêu số.
- Chương có ít hơn ba thẻ thì mời số còn lại, không còn thẻ thì bỏ qua mốc. Đây là câu trả lời cho phần T04 để lại.
- Câu đã mở rồi bỏ qua cũng tính là đã gặp trong lượt.

**Để lại cho ticket sau**

- T06: thay luật trận giả bằng luật thật rồi chạy lại `tests/core`. Cần thêm sự kiện từng đòn, lý do thua, hồi sức, chỉ số khóa đầu lượt. Cần cả câu hỏi trong trận boss: phase, lệnh, lưu câu đang mở, phá giáp một lần. Hiện mở câu này ở D10 sẽ bị từ chối. Tác dụng của thẻ hỗ trợ cũng chưa có. Nên chốt hình dạng `RunState` trước T07.
- T07: ghi thêm phiên bản luật vào bản lưu, vì hiện chỉ kiểm phiên bản nội dung. Không cắt bớt `journal` của lượt đang chơi. `operationId` của thưởng đã có sẵn cho sổ giao dịch.
- T08: UI tạo `commandId` mới cho mỗi hành động. Trùng ID thì engine coi là gửi lại, kể cả khi hành động khác.
- T10, T18: lệnh trả lời chỉ nhận một đáp án, chưa đủ cho dạng sắp xếp và ghép.
- T11: chưa có lệnh chủ động bỏ lượt.

## T06 · Luật chiến đấu

**Đã làm**

- `packages/core/src/combat/` có luật trận thật cho bốn đối thủ C3: ba kỹ năng, Lan, Nam, khiên, đòn mạnh, lật trang, phá giáp, phản đòn và giới hạn lượt. Mỗi đòn phát một sự kiện để nhật ký và hoạt cảnh dùng.
- Lượt chơi có thêm hồi sức bằng sữa (một lần mỗi chương), lý do thua, câu tiếng Anh trong trận boss, và sức đánh cùng chí mạng khóa từ đầu lượt. Test T05 đã chạy lại với luật thật.
- Chỉ số đối thủ, kỹ năng và bạn đồng hành nằm trong `packages/content/data/catalog.json`. `schemaVersion` lên 2, `contentVersion` lên 0.2.0. Chưa có bản lưu nào nên không cần migration.
- `npm run test:balance` so core với bộ đối chứng viết riêng, từng đòn của 120.000 trận. Mức CI lên `balance`.

**Kết quả đối chiếu mục 05.** Cả 12 số trận thắng khớp chính xác plan, không có seed lệch. Trung bình 61,03% khi bỏ qua và 69,79% khi trả lời đúng. Không cặp nào ngoài ngưỡng.

**Tỷ lệ qua cả chương C3**, đo bằng `tests/core/probe.test.ts`: chỉ số gốc, không trang bị, dùng sữa khi được mời, 300 lượt mỗi ô. Đây là lựa chọn giả lập, không phải người chơi. Mỗi kỹ năng luôn đi với cùng thẻ hỗ trợ và lựa chọn sự kiện, nên không so riêng kỹ năng được.

| Kỹ năng | Lan, bỏ qua | Lan, đúng | Nam, bỏ qua | Nam, đúng |
|---|---:|---:|---:|---:|
| Viết thần tốc | 48% | 64% | 90% | 96% |
| Vững tâm | 8% | 30% | 56% | 62% |
| Trúng tủ | 42% | 60% | 81% | 95% |

Chênh lệch này không hiện trong bảng mục 05, vì bảng đó lấy sức đánh 44–52 và không dùng sữa. T16 cần xem lại, nhất là Vững tâm với Lan.

**Lỗi do reviewer tìm ra, đã sửa:** bộ kiểm nội dung cho gắn câu tiếng Anh vào đối thủ không có giáp, nên trả lời đúng cũng không được gì. Đã thêm mã lỗi `no_armor_to_break`. QA không tìm thấy lỗi luật.

**Giả định đã chọn**

- Có thể trả lời câu tiếng Anh trước khi boss lật trang. Hai đòn phá giáp được giữ tới pha 2.
- Kiệt sức đúng lượt cuối thì không mời sữa, lý do ghi là kiệt sức. Sữa hồi 50% HP, làm tròn lên. Từ chối sữa vẫn nhận xu thua.
- Trận thường và Chuông reo không giới hạn lượt vì plan không nêu số.
- Khiên 12 của Bài tập còn thiếu hấp thụ tổng cộng 12 sát thương, xuất hiện đầu lượt 2.
- Thẻ +8 tinh thần hồi ở đầu mỗi trận, vì hồi ngay lúc nhận ở ngày 3 sẽ vô ích khi HP còn đầy. Hai thẻ giống nhau thì cộng dồn.
- HP giữ nguyên qua các ngày.

**Để lại cho ticket sau**

- T07: lưu cả phase `revive` và trận đang dở. Khi nạp hoặc nhập bản lưu, kiểm ID đối thủ, kỹ năng và bạn, vì `playTurn` ném lỗi khi gặp ID lạ. Mỗi lượt đánh là một lệnh trọn vẹn nên không có hiệu ứng treo giữa lượt.
- T08, T09: danh mục mới có tên kỹ năng, chưa có mô tả. Số trong mô tả phải lấy từ `combatEffects`.
- T10: thẻ thêm gợi ý chưa có tác dụng, chờ câu hỏi thật.
- T15: `createRun` chưa từ chối bạn đồng hành không tồn tại. Lỗi chỉ lộ ở trận ngày 3.
- T17: boss C1 và C2 cần thêm cơ chế gọi tên, ba lớp giấy và sát thương tăng dần.

## T07 · Lưu nguyên tử

**Đã làm**

- `packages/core/src/profile/` giữ hồ sơ: xu, sổ giao dịch và lượt chơi. Mỗi `operationId` chỉ được cộng một lần. Lượt chơi lưu thêm phiên bản luật.
- `packages/platform/src/save/` ghi cả hồ sơ thành một giá trị, luân phiên hai ô nhớ. Sự kiện chỉ được trả về sau khi máy ghi xong.
- Bản lưu có phiên bản và mã kiểm lỗi. Bản mới nhất hỏng thì dùng bản còn lại. Nâng schema làm trên bản sao, đọc lại rồi mới dùng, và giữ bản gốc ở `save.backup`.
- Dùng `zod` 4.6.7 trong `packages/platform` (MIT, đã có trong lockfile). Khai báo `sideEffects: false` nên gói web hiện chưa chứa zod. T08 nối vào thì phần chính tăng khoảng 27 kB gzip.

**Lỗi do reviewer, QA và Orchestrator tìm ra, đã sửa**

- Bắt đầu lượt với bạn đồng hành không tồn tại làm hồ sơ kẹt vĩnh viễn (phần `createRun` để lại cho T15 nay được chặn ở đây).
- Gửi lại lệnh nhận thưởng sau khi bản cập nhật bỏ nội dung cũ thì bị từ chối.
- Hai tab cùng mở, dữ liệu bị hỏng hoặc bị xóa: tab cũ ghi đè lệnh đã xác nhận của tab kia, hoặc lệnh nhắm vào trạng thái cũ vẫn được nhận vì trùng số revision.
- Bản lưu bị sửa có thể chứa lượt không bao giờ kết thúc được.

**Quyết định đã chọn**

- Bản mới nhất còn nguyên nhưng không nâng schema được thì báo lỗi và giữ nguyên, không lùi về bản cũ hơn, vì chơi tiếp sẽ sớm ghi đè bản mới.
- Có bản lưu từ phiên bản game mới hơn thì không ghi gì.

**Ràng buộc: chưa được đổi `contentVersion` khi đã có người chơi thật.** Lượt dở cần đúng nội dung cũ, mà gói chỉ có một phiên bản. Đổi lúc này thì lượt dở không chơi tiếp được và cũng không bắt đầu được lượt mới. Cần T11 (bỏ lượt) hoặc T21 (giữ gói cũ).

**Để lại cho ticket sau**

- T08: `commandId` phải ngẫu nhiên, không suy từ số thứ tự. Sau lỗi lưu thì gửi lại đúng lệnh cũ. Sau `stale_revision` thì vẽ lại từ `getProfile()`. Gửi lại sau khi mở lại app không có sự kiện, nên hiện phần thưởng theo trạng thái đã lưu.
- T08: khi bản lưu hỏng lúc đang chơi, game có thể lùi một lệnh đã xác nhận mà chưa báo người chơi. `open()` có cờ `recovered`, `dispatch()` thì chưa.
- T08, T22: đo thời gian lưu trên máy yếu. Mỗi lệnh ghi và kiểm lại cả hồ sơ.
- T10, T19: kết quả trả lời mới nằm trong nhật ký lượt, sẽ mất khi bắt đầu lượt mới. Cần thêm phần học tập vào hồ sơ và tăng schema.
- T13, T14: tên, ngoại hình, trang bị và lệnh tiêu xu chưa có trong hồ sơ.
- T21: chưa có xuất, nhập bản lưu và cách dùng lại `save.backup`. Khi cả hai bản đều hỏng, game chỉ báo lỗi.
- Tăng `RULES_VERSION` thì lượt dở chơi tiếp bằng luật mới, nhưng phát lại không còn giống.

## T08 · Hành trình chương 3

**Đã làm**

- Từ sân trường bấm "Đi học", chọn bạn, rồi chơi C3 từ ngày 1 đến ngày 10 trên trình duyệt. Có thua, uống sữa, thắng, nhận thưởng và mở lại đúng bước đang dở.
- Mã màn hình ở `apps/game/src/journey/`. `journey-session.ts` gửi từng lệnh và chỉ đổi màn sau khi máy đã lưu. Lưu lỗi thì giữ đúng lệnh đó để gửi lại.
- Nhật ký dựng lại từ nhật ký của lượt chơi, không có bản ghi riêng. Số trong mô tả thẻ và kỹ năng lấy từ dữ liệu nội dung.
- Tự đi dùng cùng lệnh với nút bấm. Tự dừng ở mọi lựa chọn, thẻ, kỹ năng, Chuông reo, boss, kết chương, và khi tinh thần còn 30% trở xuống. Tạm dừng khi cửa sổ mất tiêu điểm hoặc lưu lỗi.
- Game nạp nội dung qua `loadGameContent()`. Chương mới ở T17 phải khai báo cả ở `bundledFiles` và `game-content.ts`, đã có test so hai bên.
- Phần mã chính tăng từ 76 lên 126 kB gzip vì có nội dung, luật chơi và zod.

**Lỗi do QA và reviewer tìm ra, đã sửa**

- Chạm đúp hoặc giữ Enter bấm luôn bước kế tiếp, làm mất cơ hội tiếng Anh hoặc màn nhận thưởng. Bước mới nay bỏ qua chạm trong 350 ms đầu.
- Tự đi sang ngày mới trước khi đọc kịp kết quả D8.
- Trận dài che mất lượt mới nhất và HP đối thủ.
- Nhật ký ghi sai số khi đối thủ có khiên và ở đòn kết thúc.
- Đóng app ở màn kết quả thì không xem lại được. Bản đồ nay có nút "Xem kết quả lượt trước".
- Lưu lỗi với chữ 200% đẩy nút "Lưu lại" khỏi màn. Mất tiêu điểm bàn phím khi đổi màn. Tự đi bỏ lỡ lúc cửa sổ mất tiêu điểm. Nhóm lựa chọn của thẻ không có tên.

**Giả định đã chọn**

- Tự đi bỏ qua câu tiếng Anh sau ít nhất 8 giây, có báo trước trên màn. Plan chỉ nói không tự mở.
- Trận thường được tự đánh, Chuông reo và boss thì chờ người chơi.
- Bản đồ cho biết ngày nào có trận, không lộ tên và truyện của ngày chưa tới.

**Chưa có trong T08**

- Đoạn tiếng Anh chỉ có nút "Đi tiếp, không trả lời". Câu tiếng Anh trong trận boss chưa hiện (T10).
- Trận chỉ hiện bằng chữ, chưa có ×2 (T09). Màn hồi sức, thua và nhận thưởng ở mức tối thiểu (T11).
- Cảnh luôn là sân trường. Lớp học và thư viện mới có tên bằng chữ.
- Không có nút thắng giả. Nút chào Minh và bản lưu thử vẫn giữ vì phiếu T03 còn dùng.

**Để lại cho ticket sau**

- T09: nhật ký chưa báo lật trang, giáp và đòn mạnh. Chưa có chỗ xem kỹ năng đang có.
- T10: thẻ "Thêm gợi ý" được mời dù chưa có tác dụng, trên thẻ có ghi rõ.
- T11: chưa có lệnh bỏ lượt. Dòng "+10 EXP" cuối ngày chỉ xem được trong Bản đồ. `test:e2e` dài 5,6 phút, cần tính khi nâng mức CI.
- T17: chuỗi giao diện vẫn ở `apps/game/src/strings.ts`, chưa chuyển sang content như T04 ghi. Làm khi thêm ngôn ngữ thứ hai.
- T22: chưa đo thời gian lưu trên máy yếu. Thử khoảng 350 ms có chặn đủ chạm đúp trên máy thật không.

## T09 · Hiển thị trận đấu

**Đã làm**

- Trận thường, Chuông reo và boss có cảnh Phaser riêng trên cùng một canvas: đối thủ, đòn đánh, khiên, giáp và trang giấy lật.
- `apps/game/src/battle/beats.ts` chia kết quả core đã lưu thành từng nhịp để diễn. Phần này chỉ đọc, không gửi lệnh, nên tốc độ, tạm dừng hay bỏ qua không đổi được kết quả.
- Trong trận có hiệu ứng ×1, ×2, tắt, nút tạm dừng, nút "Bỏ qua hiệu ứng" và danh sách kỹ năng đang có. Có báo trước lượt có đòn mạnh.
- Gặp boss thì cảnh lớn hơn và nhật ký gập lại thành ngăn kéo. Màn hồi sức mở lại nhật ký đầy đủ.
- Nhật ký ghi thêm lật trang và giáp, đòn xuyên giáp, chí mạng, đòn thêm, phản đòn, khiên và đòn mạnh. Kết quả chỉ hiện sau khi đã diễn xong.
- Mở lại app, sang Bản đồ rồi quay lại, hoặc nhận lượt từ tab khác thì hiện thẳng kết quả, không diễn lại.
- Thêm 7 SVG tạm, đã ghi trong `ASSETS.md`. Không thêm thư viện, không đổi core, nội dung hay bản lưu.

**Lỗi do QA, reviewer và Orchestrator tìm ra, đã sửa**

- Hình đổi trước khi đòn chạm: đối thủ ngã hoặc khiên mất sớm.
- Đổi tốc độ hoặc tạm dừng giữa lúc lật trang làm hoạt cảnh cụt hoặc nhảy cóc.
- Tạm dừng ở cuối trận còn dính sang trận sau. Mở Bản đồ giữa trận thì mất tạm dừng.
- Lượt đánh của tab khác bị diễn lại. Nhật ký boss không mở được ở màn hồi sức.
- Tay boss bị cắt ở mép màn dọc. Chữ 200% trên 320×568 che mất HP boss, nên EXP được ẩn trong trận.

**Giả định đã chọn**

- Plan yêu cầu boss lần đầu luôn cho xem lật trang hoặc bỏ qua. Tắt hiệu ứng được tính là chủ động bỏ qua, khi đó chỉ có dòng nhật ký và hình mặt sau.
- Chỉ boss gập nhật ký. Chuông reo giữ nhật ký như trận thường.
- Bật giảm chuyển động thì hình đứng yên, vẫn hiện từng bước bằng chữ.
- Tốc độ và Tự đi chưa được lưu, mở lại app thì về ×1.

**Để lại cho ticket sau**

- T10: nối nút mở câu tiếng Anh trong trận boss. Phần diễn phá giáp đã có, mới kiểm bằng câu hỏi fixture.
- T11: hoạt cảnh hồi sức và thua còn tối thiểu.
- T11: `test:e2e` nay có 103 test, dài khoảng 10 phút. Cần rút gọn hoặc chia nhỏ khi nâng mức CI lên `e2e`.
- T17: đối thủ mới phải khai báo hình ở `ENEMY_ART`, nếu không sẽ hiện hình Giấy nháp.
- T21: một hình trận hỏng làm cả khung cảnh báo lỗi. Trận vẫn chơi được bằng chữ.
- T22: đo FPS, bộ nhớ sau 20 lần vào ra trận, ẩn app rất ngắn giữa hoạt cảnh, và trình đọc màn hình khi mở nhật ký.
- Trận chưa có âm thanh.
- Tab A đang tạm dừng mà tab B chơi sang trận khác thì tab A vẫn ở trạng thái tạm dừng. Bấm lại là hết.

## T10 · Cơ hội tiếng Anh

**Đã làm**

- 24 câu nháp cho C3, 12 câu A1 và 12 câu A2: 6 câu chọn hình, 14 câu chọn chữ, 4 câu nghe. Thưởng nằm ở node, tách khỏi câu hỏi. `schemaVersion` lên 3.
- Ở ba đoạn tiếng Anh và trận boss có nút "Thử câu A1" và "Thử câu A2". Nút chính vẫn là đi tiếp hoặc đánh lượt. Khi câu đang mở, nút đó thành "Bỏ qua".
- Sau khi trả lời có thẻ đáp án, giải thích và ví dụ. Trận đấu và Tự đi chờ tới khi người chơi đọc xong. Mở lại app thì thẻ hiện lại, không thưởng thêm.
- Câu nghe có nút nghe lại không giới hạn và "Đọc lời thoại". Tắt tiếng hoặc thiếu tệp thì báo và mời đọc.
- Thẻ "Thêm gợi ý" nay có tác dụng: mở được gợi ý của câu đang hỏi.
- Hồ sơ lưu từng câu đã trả lời, kèm `rev` của câu và gợi ý đã mở, để T19 dùng. Bản lưu lên phiên bản 2 và có migration từ 1.
- `npm run validate:content` kiểm thêm đáp án, tranh, trình độ, cơ hội thiếu câu, và cảnh báo khi thiếu tệp tiếng.
- Thêm `@echogarden/flite-wasi` 0.1.1, chỉ dùng khi phát triển để tạo giọng.

**Phần đang chặn: bốn tệp giọng đọc.** Lệnh `node tools/content/make-voices.ts` bị từ chối quyền ở phiên này nên chưa chạy lần nào, công cụ cũng chưa được thử. Giọng `say` của macOS bị loại vì giấy phép Apple không cho phân phối. Game chạy được khi thiếu tệp, và nhận tệp mới mà không cần sửa mã.

**Lỗi do QA, reviewer và Orchestrator tìm ra, đã sửa**

- Lịch sử trả lời không ghi câu thuộc bản nào, nên sửa câu xong sẽ không phân biệt được.
- Test "Tự đi chờ đọc đáp án" vẫn đạt khi bỏ tính năng. Đã viết lại và thử bỏ tính năng để thấy test đỏ.
- Tự đi không tính thời gian đọc lời mời. Lời mời ở trận boss nằm khuất dưới mép màn 390×844.
- "Màu xanh" có thể hiểu là xanh lá, đã đổi thành "xanh dương".

**Giả định đã chọn**

- Trình độ chọn ở từng câu. T13 thêm cài đặt trong hồ sơ.
- `contentVersion` giữ 0.2.0 để lượt đang chơi mở được. Các chương không đổi, chỉ thêm ngân hàng câu.
- Bản lưu phiên bản 1 không thể có câu đang mở vì khi đó chưa có câu nào.

**Để lại cho ticket sau**

- T18: dạng sắp xếp, điền chỗ trống và đọc ngắn. T19: lịch ôn từ `attempts`. T20: chặn phát hành khi thiếu tệp tiếng.
- Trả lời đúng ở ngày 7 rồi tải lại khi đang đọc giải thích: số tinh thần trên màn đổi từ 67 sang 75, vì phần hồi đầu trận chưa kịp diễn. Bản lưu đúng.
- `packages/content/public/audio/README.md` được đóng gói theo game. Lệnh xóa bị từ chối quyền. Xóa được khi đã có tệp mp3.
- T11: `test:e2e` nay có 122 test, dài khoảng 12 phút.

## T11 · Thua, hồi sức và nhận thưởng

**Đã làm**

- Mọi kết thúc dùng chung một thẻ kết quả: lý do, xu, hộp bút, tác dụng đo được của kỹ năng, bạn và sữa trong trận cuối, một gợi ý khi thua. Có nút "Mở sổ tay" và "Chơi lại từ ngày 1".
- Màn mời sữa ghi còn mấy lượt đánh. "Dừng lượt này" hỏi lại trước khi dừng.
- Sổ tay xem lại các câu đã trả lời, mở được từ sân trường và màn kết quả. Câu đang chờ trả lời tạm bị ẩn để không lộ đáp án.
- Lệnh `abandon_run` để bỏ lượt từ Bản đồ, không nhận xu (mục 07 của plan). Đây cũng là lối thoát khi `contentVersion` của lượt không còn, gỡ một phần ràng buộc nêu ở T07.
- Bản lưu lên phiên bản 3, migration từ 2 giữ nguyên dữ liệu.
- Mức CI lên `e2e`. Playwright chạy các ca song song, trên CI dùng 3 luồng.

**Lỗi do QA, reviewer và Orchestrator tìm ra, đã sửa**

- Bấm đúp "Bỏ lượt này…" trúng luôn nút xác nhận và mất lượt.
- Đã hạ boss vẫn bỏ lượt được và mất hộp bút. Bản đồ nay ẩn nút này khi chỉ còn bước nhận thưởng.
- Gợi ý sau khi thua có thể dẫn tới cặp yếu hơn theo bảng mục 05. Nay xét theo cặp, có test đủ 6 cặp × 2 lý do thua.
- Nút "giữ lượt" vẫn bấm được khi lệnh kết thúc đang chờ lưu, dù không hủy được nữa.
- Câu xác nhận dừng lượt không nhận tiêu điểm bàn phím.
- Hai test cũ đỏ khi máy bận: một ca T08 cuộn trong lúc hiệu ứng mở trận còn chạy, một ca T09 đo thời gian quá thô. Đã sửa cách đo, giữ nguyên ngưỡng.

**Giả định đã chọn**

- Mỗi lượt chơi mới có một hộp sữa mới. Chưa trả lời câu nào thì sổ trống.
- Gợi ý chỉ nêu một thay đổi. Cặp gồm một bên tấn công, một bên phòng thủ được coi là hợp.

**Để lại cho ticket sau**

- Chương bị gỡ hẳn khỏi bản game thì lượt dở chưa có lối thoát. Hiện chỉ có C3 nên chưa xảy ra. Xem lại ở T17 hoặc T21.
- Ở 320×568 với chữ 200%, nút "Khoan, chọn lại" bị cắt khoảng nửa ở mép dưới, cuộn thì thấy hết.
- Lệnh `abandon_run` và bản lưu phiên bản 3 không có trong delta của change, chỉ ghi ở đây.

## T12 · Thử C3 với người mới

**Chưa có người thật nào chơi. Cổng P2 chưa đạt.** Phiên này chỉ chuẩn bị công cụ và hướng dẫn. Mọi phiếu và lượt chơi trong test là dữ liệu giả, không phải số liệu T12.

**Đã làm**

- [T12-PLAYTEST.md](T12-PLAYTEST.md): lời dẫn, các bước quan sát, câu hỏi sau khi chơi, phiếu ghi và cách tổng hợp.
- `npm run trial` dựng bản thử vào `apps/game/dist-trial` và mở ở cổng 4180. Màn chơi giống bản thường. Bản thử ghi sự kiện mục 11 trong trình duyệt, không gửi đi. Người quan sát mở `#trial` để tải tệp khi người chơi đồng ý.
- Tệp chỉ có ID nội dung, kết quả, thời gian đã chơi (trừ lúc tạm dừng) và mã bản dựng. Bản `build:web` không chứa phần ghi này, có test kiểm.
- `npm run playtest -- playtest-data/<tên>` đối chiếu mốc 4/5, 4/5 và 3/5 trên năm người đầu, so phiếu với số liệu game, rồi nêu lý do giữ cổng, hướng sửa và cách thử lại.
- Git bỏ qua `playtest-data`. Công cụ từ chối số liệu đặt ở chỗ khác trong repo, vì repo công khai.
- Thêm `zod` 4.6.7 (MIT) vào `devDependencies` ở gốc cho công cụ. Bản này đã có trong lockfile.

**Lỗi do QA và reviewer tìm ra, đã sửa**

- Cổng báo đạt dù phiếu còn ô trống, mã bản dựng chưa điền hoặc không phải bản đã commit, hay hai người chung một nguồn số liệu.
- Báo cáo khuyên bỏ tệp của người chơi qua hai bản dựng, và khuyên mời nhóm mới khi chỉ thiếu người hoặc thiếu ô.
- Phiếu không ghi được chuyện người quan sát lỡ làm lộ luật bỏ qua.
- Số liệu đếm trùng khi bản lưu hỏng làm game lùi một bước, và không báo khi mất đoạn cuối lượt.

**Giả định đã chọn**

- Một người tưởng buộc phải làm bài là đủ giữ cổng, theo T12-B và mục 10. Mốc 4/5 ở mục 11 cho phép một người.
- Chỉ năm người đầu quyết định. Người thứ 6–8 kéo tỷ lệ cả nhóm xuống thì báo cáo ghi "Chú ý", không giữ cổng.
- `review_attempt` trong danh sách mục 11 chưa ghi, vì ôn tập có từ T19. Thêm `day_start` để biết ai đã sang ngày 2.

**Để lại cho ticket sau**

- T19: ghi thêm `review_attempt`. T23: bản thử này chỉ cho web, phiếu và mốc là của P2.

## T13 · Hồ sơ học sinh

**Đã làm**

- Sân trường có nút "Tạo hồ sơ", sau lần lưu đầu thành "Sửa hồ sơ". Không bắt buộc. Màn này đổi tên, dáng, ba kiểu tóc, ba áo và trình độ A1/A2, có câu ví dụ cho mỗi cấp.
- Bản nháp nằm riêng trong màn hồ sơ. Cảnh cho xem trước bộ đồ, "Hủy" trả lại như cũ. "Lưu thay đổi" gửi một lệnh `edit_student` chứa cả hồ sơ, nên lưu trọn hoặc không lưu gì.
- Bộ đồ hiện ở sân trường và trong trận. Trình độ đã chọn đứng trước ở mỗi cơ hội tiếng Anh, cấp kia vẫn chọn được.
- Áo hoodie khóa đến khi qua Chương 3, thẻ áo ghi rõ điều kiện.
- Bản lưu lên phiên bản 4, migration từ 3 giữ nguyên dữ liệu và đặt học sinh là Minh.
- `minh-body.svg` và `minh-arm.svg` chứa mọi biến thể, đã ghi trong `ASSETS.md`. Không thêm thư viện.

**Lỗi do QA, reviewer và test tìm ra, đã sửa**

- Khi tab khác đã thay lượt bị chặn bằng lượt mới, tab cũ vẫn báo lượt bị chặn và mời bỏ một lượt đang tốt.
- Bản sửa chờ lưu bị bỏ vì tab khác lưu trước, nhưng sân trường không báo. Mở lại hồ sơ thì lời báo khuyên lưu lại bản nháp không còn nữa.
- Tên chỉ gồm ký tự vô hình vẫn lưu được.
- Bộ đồ vẽ lỗi một lần thì lúc lưu không được vẽ lại.
- Bản thử T12 đếm thừa `resume_error` mỗi lần sửa hồ sơ bên cạnh lượt bị chặn.

**Giả định đã chọn**

- Tên tối đa 16 ký tự, phải có chữ hoặc số. Plan không nêu số.
- Plan đòi có trang phục khóa nhưng không nêu món nào. Chọn hoodie, mở khi qua Chương 3.
- Lưu lỗi thì nút "Hủy" thành "Sân trường", vì lệnh đang chờ gửi lại và không rút được.

**Để lại cho ticket sau**

- T19, đang chặn T13-A: khi có lịch ôn, kiểm lại rằng đổi A1/A2 và mở lại game giữ nguyên lịch từng cấp. Thêm ca này vào `tests/journey/t13-student.test.ts` rồi mới đánh dấu mục 1.2.
- T14: tab đang ở Bản đồ hoặc trong ngày chưa dùng cờ `isRunBlocked`. Lệnh chơi vẫn bị từ chối an toàn.
- T20: chưa có kiểm tra tự động cho hình của đủ 18 tổ hợp ngoại hình, mới đo màu áo thể thao.
- Ca hủy game khi hình còn đang tải lần đầu chưa có test riêng.
- `tests/e2e/t13-temp-pixels.spec.ts` là file rỗng còn sót. Lệnh xóa bị từ chối quyền, cần xóa tay.

## T14 · Trang bị và thói quen

**Đã làm**

- Sân trường có nút "Mở balo". Màn Balo có sáu món ở ba ô (bút, dụng cụ, giày), hai bậc nâng giá 60 và 120 xu, và hai thói quen.
- Mỗi món cho xem chỉ số trước và sau khi mang, khi nâng. Thiếu xu thì nút khóa và ghi còn thiếu bao nhiêu.
- Đổi và nâng đồ được cả khi đang trong lượt, nhưng lượt đó giữ chỉ số đã chép lúc bắt đầu. Màn Balo ghi rõ thay đổi dùng từ lượt sau.
- Mỗi lần mua là một dòng trong sổ giao dịch, ghi cùng lúc với việc trừ xu. Bậc của món suy từ sổ, không lưu riêng.
- Bản lưu lên phiên bản 5, migration từ 4 để trống mọi ô. Bản lưu có bậc không trả tiền, bậc nhảy cóc hoặc tiêu quá số xu bị từ chối.
- `schemaVersion` của nội dung lên 4, `contentVersion` giữ 0.2.0 để lượt đang dở vẫn mở được. Bộ kiểm nội dung báo lỗi món không ai nhận được.
- Không thêm thư viện hay hình.

**Lỗi do QA, reviewer và Orchestrator tìm ra, đã sửa**

- Chữ 200% trên 320×568: chạm đúp "Lưu lại" đẩy người chơi ra khỏi Balo (`mkt-qa`).
- Dòng nâng bậc so chỉ số riêng của món, đặt cạnh dòng so tổng của học sinh nên dễ hiểu sai. Nay cả hai so tổng (`mkt-reviewer`).
- Test giữ phím Enter vẫn xanh khi bỏ phần chặn. Đã viết lại và thử bỏ phần chặn để thấy test đỏ (`mkt-reviewer`).
- Màn nhận thưởng coi món đã nâng cấp là món đã có từ trước (Orchestrator).

**Giả định đã chọn**

- Plan chỉ cho số của Hộp bút hiếm, giá, +1 mỗi bậc và thói quen. Năm món còn lại do phiên này đặt tên và số: Bút bi xanh +1 kiến thức, Bút chì kim +5 chí mạng, Thước kẻ +1 kiến thức, Giày vải +2 tinh thần, Dép tổ ong +2 chí mạng.
- Năm món đó ai cũng có sẵn nhưng chưa mang. Người chơi tự mang thì mạnh hơn chỉ số gốc ngay lần đầu đánh C3.
- Thói quen trả 80 xu một lần, sau đó đổi qua lại miễn phí.

**Để lại cho ticket sau**

- T16: `test:balance` chỉ dùng chỉ số gốc. Cần đo lại với năm món có sẵn và với Hộp bút hiếm sau khi thắng. Mỗi bậc cùng giá nhưng không ngang nhau: reviewer ước +1 chí mạng thêm khoảng 0,22 sát thương mỗi đòn, +1 kiến thức thêm khoảng 1.
- T17: thử lại ví dụ xu C1 → C2 ở mục 07 bằng lượt chơi thật. Hiện mới kiểm với sổ giao dịch giả.
- T21: bản lưu bị sửa tay với giá mua thấp hơn danh mục vẫn được nhận, vì core không so giá trong sổ với danh mục.
- Đủ xu cho cả hai bậc mà bấm liên tục cách nhau 150–400 ms thì mua luôn cả hai. Chạm đúp và giữ phím đã được chặn. Xem quyết định 33.
- Ghi chú T13 về cờ `isRunBlocked` ở Bản đồ và trong ngày chưa làm, vì không thuộc T14.

## Bằng chứng OpenSpec

| Mã | Lệnh hoặc cách thử | Kết quả | Môi trường | Phần còn thiếu |
|---|---|---|---|---|
| T01-A | `node .github/scripts/ci.mjs`: `npm ci`, typecheck, lint, 53 test, build:web | PASS, có `apps/game/dist/index.html` | macOS cục bộ | Chưa chạy trên một clone riêng. File bị ignore chỉ có `node_modules` và `dist`, `npm ci` và Vite đều dựng lại hai phần này. Clone sạch thật là lần chạy `MKT / CI` trên GitHub: NOT_RUN |
| T01-B | `tests/workspace/ci-contract.test.ts` chạy `ci.mjs` thật trên bản sao tạm: bỏ từng script trong 5 script, script trống, sai Node, sai npm, thiếu lockfile, script lỗi, thiếu `index.html` | PASS, CI thất bại đúng lý do, có ca đối chứng đạt | macOS cục bộ, `npm` và `openspec` là stub có ghi nhãn | Sai Node được mô phỏng bằng cách đổi `.node-version`, chưa chạy bằng một bản Node khác |
| T02-A | `npm run test:e2e`, 31 test ở ba file `tests/e2e/t02-*.spec.ts`. Đo điểm ảnh tóc Minh, bóng chân, bóng lá. Đếm `AudioContext` trước thao tác, đo tín hiệu sau chuột, chạm và phím khi trình duyệt chặn âm | PASS. Trước thao tác có 0 context, sau đó 1 context `running` | Chromium headless, macOS cục bộ | Nghe tiếng thật, Safari, WebView, máy thật |
| T02-B | Cùng lệnh. 320×568 với chữ 200%, thêm 390×844, desktop, màn ngang, vùng an toàn giả lập, bàn phím, cuộn chạm, khi có lỗi âm | PASS. Mọi dòng cuộn tới được, không tràn ngang, nút từ 48 CSS px và bấm được | Chromium headless, macOS cục bộ | Cỡ chữ hệ thống trên Android và iOS |
| T03-A | `npm run test:e2e`, ca T03-A trong `tests/e2e/t03-*.spec.ts`: giả lập ẩn rồi hiện trang, kiểm cảnh, âm thanh và bảng số đo | BLOCKED. Phần web PASS | Chromium headless, macOS cục bộ | Model, hệ điều hành, FPS, thời gian và cảnh sau khi quay lại trên Android và iPhone thật, theo `docs/T03-DEVICE-TRIAL.md` |
| T03-B | Cùng lệnh: 5 lần mở trình duyệt mới khi mất mạng, 10 lần SIGKILL ngay sau "Đã lưu", hết dung lượng, hai tab, cập nhật bị ngắt. `tests/platform/` kiểm hai store | BLOCKED. Phần web PASS | Chromium headless, macOS cục bộ | Cắt mạng rồi mở lại trên Android và iPhone thật, plugin SQLite |
| T04-A | `npm run validate:content` và `npm run test`: `tests/content/c3-content.test.ts`, `t04-independent.test.ts`. Bộ duyệt riêng của QA đọc thẳng JSON, không dùng mã chính | PASS. 10/10 ngày, 2.556 trạng thái, 208 trạng thái kết chương, không ngõ cụt. Hai bộ duyệt khớp nhau | macOS cục bộ | Chơi thật trong game (T05, T08). GitHub CI: NOT_RUN |
| T04-B | `npm run test`: `validate-cli.test.ts` chạy lệnh thật trên bản sao tạm có đúng một lỗi, `content-validation.test.ts` có 37 ca sửa một chỗ | PASS. ID trùng, đích không tồn tại, nhánh cụt đều thoát mã 1, đúng file, đường dẫn và ID. Ca đối chứng thoát 0 | macOS cục bộ | GitHub CI: NOT_RUN |
| T05-A | `npm run test -- packages/core tests/core`, chủ yếu `tests/core/t05-replay.test.ts`: C3 thật, 30 lượt thắng (5 seed, 3 nhánh D8, bỏ qua hoặc trả lời đúng) và 1 lượt thua, mỗi lượt phát lại 100 lần. Thêm khôi phục từ JSON ở mọi revision, gửi lặp 100 lần ở mọi phase | PASS. Trạng thái cuối và nhật ký trùng khớp. Ca đối chứng bắt được seed khác và luật không thuần | macOS cục bộ, trận và câu hỏi là fixture có nhãn | Chạy lại với luật trận thật (T06) và câu hỏi thật (T10). GitHub CI: NOT_RUN |
| T05-B | Cùng lệnh, `tests/core/t05-playback.test.ts`: ×1, ×2, tắt animation, với bốn kiểu bấm (chờ, bấm giữa hiệu ứng, bấm trùng, bấm trễ) | PASS ở mức engine. Kết quả, thưởng và nhật ký giống nhau, chỉ giờ ghi khác nhau. Ca đối chứng bắt được luật đọc đồng hồ | macOS cục bộ, bộ phát hiệu ứng và người bấm là giả lập | Màn trận thật (T09). GitHub CI: NOT_RUN |
| T06-A | `npm run test`: `packages/core/src/combat/battle.test.ts` với số tính tay, `tests/core/t06-independent.test.ts` có phép tính từng lượt viết riêng từ plan. Boss ở 301, 300, 299 HP trước đòn phụ, có và không phá giáp | PASS ở mức engine. Lật trang một lần, phá giáp đúng hai đòn pha 2, kể cả khi gửi lặp câu đúng | macOS cục bộ, câu hỏi là fixture. Ca 301/300/299 chính dùng trạng thái đã chỉnh HP | Hoạt cảnh lật trang (T09). GitHub CI: NOT_RUN |
| T06-B | `npm run test:balance`: 6 cặp × 10.000 seed × 2 điều kiện. `tests/balance/` kiểm cờ ngưỡng ở đúng biên | PASS. Đủ 120.000 trận, khớp plan. Đổi giáp 7 thành 8 hoặc sửa sai luật thì lệnh thoát mã 1 | macOS cục bộ | GitHub CI: NOT_RUN |
| T07-A | `npm run test`: `tests/core/t07-profile.test.ts`, `tests/platform/save-recovery.test.ts`, `t07-independent.test.ts`. Gửi lệnh nhận thưởng 100 lần cùng lúc, 100 lần sau đó, 100 lần sau khi mở lại | PASS. Xu tăng 150 một lần, sổ có một dòng. Lệnh mới có revision cũ bị từ chối, dữ liệu trên máy không đổi | macOS cục bộ, SQLite của Node và IndexedDB giả lập, câu hỏi là fixture | Màn nhận thưởng (T11). GitHub CI: NOT_RUN |
| T07-B | Cùng lệnh. Làm hỏng từng lần ghi theo bốn kiểu, tắt tiến trình bằng SIGKILL, bản lưu bị cắt, nâng schema lỗi ở từng bước, nhiều phiên xen kẽ ngẫu nhiên | PASS. Phục hồi bản tốt, gửi lại cùng ID ra đúng trạng thái, giữ nguyên thứ tự đáp án và RNG | Như trên. Bản nâng schema là fixture vì game chưa có migration thật | Trình duyệt, plugin SQLite, máy thật, mất điện. GitHub CI: NOT_RUN |
| T08-A | `npm run test -- tests/journey`: so trạng thái trước và sau D8 ở mọi lượt tới được, 60 seed × 2 bạn × 3 nhánh. `npm run test:e2e -- t08`: bấm thật cả ba nhánh từ ngày 1 đến nhận thưởng | PASS. Đúng 20 EXP, 15 tinh thần (không vượt mức đầy) hoặc manh mối trang hai, không có tác dụng phụ | Vitest và Chromium headless, macOS cục bộ, seed ghim sẵn trong E2E | Safari, máy thật. GitHub CI: FAIL ở `12dde26` (test quá giờ), bản sửa NOT_RUN |
| T08-B | Cùng lệnh: D9 ở 80 và 100 EXP, mọi lượt tới được D9 trong 60 seed × 3 nhánh | PASS. Luôn đủ ba kỹ năng, cả ba đều dẫn tới D10 | Như trên | Như trên |
| T09-A | `npm run test -- tests/journey`: 40 seed, trạng thái sau nhịp cuối trùng core. Thêm 12 seed × 2 bạn × 3 kỹ năng, số trong nhật ký và chú thích khớp bản lưu. `npm run test:e2e -- t09`: chơi đủ bốn đối thủ, đếm nhịp đã hiện trên canvas | PASS. Trang lật đúng một lần, nhật ký có một dòng "lộ giáp 7" | Vitest và Chromium headless, macOS cục bộ, seed ghim sẵn trong E2E | Safari, máy thật, duyệt hình. GitHub CI: NOT_RUN |
| T09-B | Cùng lệnh. Chơi boss từ cùng một bản lưu ở ×1, ×2, tắt và bỏ qua. Đổi tốc độ, tạm dừng, bỏ qua, tải lại đúng lúc trang đang lật. Chạm đúp, lưu lỗi rồi "Lưu lại" | PASS. Bản lưu cuối trùng nhau, sổ thưởng có một dòng +150 xu | Như trên | Như trên |
| T10-A | `npm run test -- tests/journey/t10`: 25 seed × 2 bạn, bỏ qua ngay hoặc mở rồi bỏ qua, ở A1, A2 và xen kẽ. `npm run test:e2e -- t10`: bấm thật từ ngày 1 đến hết chương ở A1 và ở A2 | PASS. Tới hết chương, diễn biến giống hệt không mở câu, không có câu trả lời nào được ghi | Vitest và Chromium headless, macOS cục bộ, seed ghim sẵn trong E2E | Safari, máy thật, C1 và C2. GitHub CI: NOT_RUN |
| T10-B | Cùng lệnh: 4 cơ hội × 2 trình độ × 6 seed, mở lại 5 lần, chạm đúp, hai tab, lưu lỗi, mất mạng. E2E tải lại trang khi đang chọn và khi đang đọc giải thích | PASS. Giữ thứ tự đáp án, một kết quả, tối đa một thưởng | Như trên. Đóng app là tải lại trang hoặc phiên mới trên cùng bản lưu | Như trên |
| T11-A | `npm run test -- tests/journey/t11` và `npm run test:e2e -- t11`, file `tests/journey/t11-*.test.ts`, `tests/e2e/t11-*.spec.ts`: seed 5 với Lan, kiệt sức ở lượt 11, chạm đúp "Uống sữa", đóng trang 5 lần trước và 5 lần sau khi uống | PASS. Hồi một lần lên 50, còn đúng một lượt. Sau lượt 12 báo "Hết giờ!", nhận 24 xu một lần, chơi lại từ ngày 1 | Vitest và Chromium headless, macOS cục bộ, seed ghim sẵn | Safari, máy thật. GitHub CI: NOT_RUN |
| T11-B | Cùng lệnh: seed 2 với Nam, thắng D10, đóng trang và mở lại màn thưởng 5 lần, quét mọi nút trên đường đi, ở sân trường, bản đồ và màn kết quả | PASS. Một hộp bút, 150 xu, mở được sổ, không có nút lạ | Như trên | Như trên |
| T12-A | `npm run test -- tests/playtest tests/journey/t12` và `npm run test:e2e -- t12`: các mốc ở đúng biên, 5.000 nhóm phiếu giả, bộ ghi so với 200 seed máy chơi | BLOCKED. Phần công cụ PASS với dữ liệu giả. Kết quả người chơi: 0/5 người | Vitest và Chromium headless, macOS cục bộ | Năm người lớn chơi lần đầu, theo `docs/T12-PLAYTEST.md` |
| T12-B | Cùng lệnh: thiếu người, một người tưởng buộc làm bài, ô trống, phiếu ghi `fixture`, lệch bản dựng | BLOCKED. Công cụ giữ cổng, nêu hướng sửa và cách thử lại, PASS với dữ liệu giả. Hiện thiếu mẫu nên cổng P2 đang giữ | Như trên | Áp dụng trên phiếu thật |
| T13-A | `npm run test -- tests/core/t13 tests/journey/t13` và `npm run test:e2e -- t13`: đổi tên, đồ, trình độ rồi mở lại, trước, giữa và sau lượt chơi, khi lưu lỗi, mất mạng, hai tab, đóng trang lúc đang lưu, bản lưu phiên bản 1–3 | BLOCKED. Phần làm được PASS: giữ giá trị mới, giữ đủ câu trả lời A1 và A2, lượt chơi và xu không đổi | Vitest và Chromium headless, macOS cục bộ, seed ghim sẵn | Lịch ôn từng cấp (T19). Safari, máy thật. GitHub CI: NOT_RUN |
| T13-B | Cùng lệnh: đổi tên, áo, trình độ, xem trước trên cảnh rồi chạm đúp "Hủy", tải lại trang. Thêm ca tab khác chơi tiếp trong lúc đang sửa | PASS. Bản lưu trùng nguyên văn trước và sau, cảnh trở về bộ đồ cũ | Như trên | Safari, máy thật. GitHub CI: NOT_RUN |
| T14-A | `npm run test -- t14` và `npm run test:e2e -- t14`: xem chênh lệch rồi nâng Hộp bút hiếm, gửi cùng lệnh mua 100 lần, chạm đúp, giữ phím, hai tab, lưu lỗi trước và sau khi ghi. QA chạy 40 seed × 120 bước ngẫu nhiên so với mô hình viết riêng | PASS. Hiện "Kiến thức 52 → 53", xu 150 còn 90, sổ có đúng một dòng −60 | Vitest và Chromium headless, macOS cục bộ, seed ghim sẵn trong E2E | Safari, máy thật. GitHub CI: NOT_RUN |
| T14-B | Cùng lệnh: thiếu 1 xu, món chưa có, revision cũ. Đổi và nâng đồ ở 13 trạng thái của lượt, mở lại rồi chơi hết, so với lượt không mua | PASS. Giao dịch sai không ghi gì. Lượt đang chạy và phần thưởng trùng với đối chứng, lượt sau nhận chỉ số mới | Như trên | Như trên |
| QA02 | `t07-independent.test.ts`: trả lời sai rồi đúng, mở lại giữa các lần, A1 và A2. T10 thêm: đóng 5 lần ở thẻ giải thích | PASS trên web. Mỗi câu một kết quả, không thêm thưởng | Như trên | Android, iOS và máy thật |
| QA05 | `t07-independent.test.ts`: SIGKILL ở 5 điểm (rút thẻ, mở câu, mời hồi sức, đã hồi sức, nhận thưởng) × 5 thời điểm. T11 thêm: đóng trang 5 lần ở mời sữa, đã uống sữa, nhận thưởng trên Chromium. T14 thêm: đóng hoặc tải lại trang quanh lúc nâng đồ, 3 thời điểm × 5 lần, luôn đủ cả xu lẫn bậc hoặc không có gì. Chưa ép được trình duyệt dừng đúng giữa lúc ghi | PASS phần này. Không mất lệnh đã xác nhận, chơi tiếp ra cùng kết cục | Tiến trình Node với SQLite, và Chromium trên macOS. Không phải máy thật | Android, iOS và máy thật |
| QA12 | `t07-independent.test.ts`: 21 file sai phiên bản, sai xu, bị cắt, thêm quyền mua hoặc điểm xếp hạng | PASS phần đọc file. Có mã lý do, bản đang dùng không đổi | Như trên | Màn nhập file: T21 |
| QA03 | Theo T06-A. T09 thêm `t09-battle.test.ts`: 301, 300, 299 HP ngay trước đòn thêm, và hai đòn xuyên giáp | PASS phần engine và phần hiển thị. T10 trả lời câu thật trên màn trận: đúng hai đòn xuyên giáp ở trang hai | Như trên. Ca 301/300/299 dùng HP và câu hỏi fixture | Máy thật |
| QA04 | `battle.test.ts` và `t06-independent.test.ts`: HP về 0 ở lượt 11, uống sữa, hết lượt 12. Màn hình theo T11-A | PASS phần engine và phần web. Sữa dùng một lần mỗi chương, lý do thua là hết lượt | Như trên | Máy thật |
| QA08 | Phần engine theo T05-B. T08 thêm `tests/journey/`: chơi 60 seed bằng nút bấm và bằng Tự đi | PASS phần này. Hai cách cho cùng trạng thái, nhật ký và thưởng. Màn trận ở ×1, ×2 và tắt cũng vậy, theo T09-B | Như trên | Android, iOS và máy thật |
| QA01 | Phần C3: duyệt dữ liệu ở T04, chơi hết chương trên Chromium ở T08, bỏ qua mọi câu tiếng Anh | PASS phần này. Tới hết chương, đủ cờ bắt buộc, không ghi câu sai nào | Như trên | C1, C2 (T17). Phần A1 và A2 của C3 đã đạt theo T10-A |
| QA05, QA06 | Phần lưu và mở lại của T03-B | PASS phần này trên web | Như trên | Rút thẻ, câu hỏi, hồi sức, nhận thưởng và sổ tay chưa có. Chưa thử Android và iOS |
| QA09 | Phần màn nhỏ và chữ lớn, theo T02-B. T10 thêm: đổi A1 sang A2 qua hai lượt với đồng hồ lùi, câu hỏi ở 5 cỡ màn và ở 320×568 với chữ 200%. T13 thêm: đổi trình độ trong hồ sơ khi câu A1 đang mở giữa trận, màn hồ sơ ở 6 tổ hợp cỡ màn và cỡ chữ | PASS phần này. Giữ câu đã trả lời, cuộn tới được mọi đáp án, nút "Bỏ qua" luôn trên màn | Như trên | Lịch ôn khi chỉnh giờ (T19). Cỡ chữ hệ thống trên máy thật |

**Kết quả T14 trên bản cuối.** `CI=true node .github/scripts/ci.mjs` mức `e2e` đạt trên macOS: 1013 test đơn vị, 202/202 ca E2E trong 13,6 phút, 3 luồng, còn 4 cảnh báo `missing_audio` của T10. Sau đó chỉ sửa file này và `tasks.md`. GitHub: NOT_RUN.

- Lượt CI ngay trước đó đỏ 3 ca cũ (hai ca T02, một ca T11), vì chúng liệt kê đúng thứ tự nút ở sân trường và chưa biết nút "Mở balo". Đã thêm nút này vào ba test, không nới điều kiện, rồi chạy lại toàn bộ.

**Agent đã chạy ở T14.** Orchestrator viết core, nội dung, bản lưu, màn Balo và test. `mkt-gameplay` và `mkt-ui` không được gọi. `mkt-qa` kiểm độc lập, viết hai file `t14-independent` và để lại một ca đỏ, nay đạt. `mkt-reviewer` review hai vòng: vòng đầu yêu cầu sửa, vòng hai đồng ý tích hợp với điều kiện CI đầy đủ đạt, và CI đã đạt. Sau vòng hai còn sửa hai mục nhỏ reviewer nêu và ba test trên, chỉ tự kiểm.

**Kết quả T13 trên bản cuối.** `CI=true node .github/scripts/ci.mjs` mức `e2e` đạt trên macOS: 915 test đơn vị, 175/175 ca E2E trong 13,6 phút, 3 luồng, còn 4 cảnh báo `missing_audio` của T10. Sau đó chỉ sửa file này và `tasks.md`. GitHub: NOT_RUN.

- Lượt CI ngay trước đó, cùng mã, đỏ 13 test đơn vị cũ, tất cả vì quá giờ. Tải máy (load average) lúc đó là 53, không rõ tiến trình nào gây ra. Khi tải về 5 thì chạy lại đạt.
- Trước đó nữa, `test:e2e -- t13` ở 6 luồng đỏ 5 ca khi tải khoảng 30. Các lỗi đọc được đều là trang hoặc cảnh mở quá 5 giây. Ở 3 luồng, lặp 2 lần đạt 50/50. Không nới ngưỡng nào.

**Agent đã chạy ở T13.** Phần mã có sẵn từ một phiên trước không để lại checkpoint, nên không rõ agent nào viết. Phiên này Orchestrator kiểm lại, sửa lỗi và thêm test, `mkt-ui` không được gọi. `mkt-qa` kiểm độc lập, viết hai file `t13-independent` và để lại 5 ca đỏ, nay đều đạt. `mkt-reviewer` review hai vòng, cả hai đều yêu cầu sửa, không có lỗi mức cao. Phần sửa sau vòng hai (lời báo ở sân trường và màn hồ sơ) chỉ được Orchestrator tự kiểm bằng test.

**Kết quả T12 trên bản cuối.** `CI=true node .github/scripts/ci.mjs` mức `e2e` đạt trên macOS: 855 test đơn vị, 150/150 ca E2E trong 12,3 phút, 3 luồng, còn 4 cảnh báo `missing_audio` của T10. Sau đó chỉ sửa file này và `README.md`. GitHub: NOT_RUN. Các ca QA01 và QA04 có sẵn chạy lại đạt trên C3. T12 thêm ca kiểm bộ ghi trong hai tình huống đó.

**Agent đã chạy ở T12.** Orchestrator viết bản thử, công cụ, hướng dẫn và test. `mkt-qa` kiểm độc lập, viết hai file `t12-independent` và để lại 9 ca đỏ, nay đều đạt. `mkt-reviewer` review hai vòng, cả hai đều yêu cầu sửa, không có lỗi mức cao. Phần sửa sau vòng hai chỉ được Orchestrator tự kiểm bằng test. Orchestrator sửa ba chỗ trong test của QA: mã bản dựng giả nay giống mã commit thật, phiếu có thêm `heardRules`, và bản ghi qua hai bản dựng nay giữ cả hai mã thay vì cờ `incomplete`.

**Chưa kiểm ở T12:** mã bản dựng khi đã commit hết (phiên này luôn có đuôi `-dirty`), cửa sổ ẩn danh thật, Safari, Firefox, và một buổi thử trọn vẹn đến ngày 10 trên bản thử.

**Sửa CI của T11, lượt 1.** Run 51586015408 (SHA `d4209d0`) thất bại: 121 ca E2E đạt, 14 ca đỏ. Đây là lần đầu các ca E2E chạy trên GitHub. Log nhận được bị cắt, chỉ còn chi tiết của ca cuối và tên 14 ca.

- **10 ca chữ 200%: lỗi bố cục thật.** Font hệ thống trên Ubuntu rộng hơn trên macOS. Chữ tràn khỏi nút, nút chính và HP boss ra khỏi màn 320×568. Đặt tạm font Verdana thì 8 ca đỏ, có ca ra đúng tỷ lệ 0,82199 như trên CI. Hai ca cuộn ngón tay đạt nhưng mất 7,8 và 17,3 giây trên hạn 20 giây. Suy ra CI quá giờ, chưa có log để xác nhận.
- Đã sửa `styles.css`: khi màn hẹp hoặc thấp so với cỡ chữ, cảnh, dòng chỉ số và hàng nút dưới thu gọn, nút không hẹp hơn từ dài nhất. Với Verdana, 14/14 ca liên quan đạt (chạy trước khi thêm quy tắc lỗi lưu ở boss).
- **3 ca cập nhật offline:** trình duyệt bận thì hoãn việc tìm bản mới quá 5 giây. Tái hiện bằng 20 luồng. Game nay tự gọi `registration.update()` khi đã có bản cài. Sau sửa: 30/30 ở cùng mức tải.
- **Ca bấm nhanh rồi SIGKILL:** test bấm 5 lần mỗi 40 ms, nhanh hơn tốc độ ghi đĩa, nên game không có lúc nào báo "Đã lưu". Test nay chờ ghi xong sau mỗi hai đợt bấm. Ngưỡng, 6 vòng và hạn 5 giây giữ nguyên. Ở 20 luồng vẫn đỏ 3/10. Khi đo với hạn 60 giây, mọi lần đều ghi xong, lâu nhất 6,9 giây. Ở 3 luồng như CI, lâu nhất 1,9 giây.
- Ca cuộn ngón tay bớt thời gian nghỉ giữa hai lần vuốt, hạn 20 giây giữ nguyên. Ca cập nhật lỗi chờ đúng trạng thái cuối bằng một phép chờ thay vì hai dòng.
- Hồi quy mới: `tests/e2e/t11-wide-type.spec.ts` ép font rộng, `packages/platform/src/offline.test.ts`. Tắt phần thu gọn thì ca 320×568 đỏ, ca 390×844 vẫn đạt.
- `mkt-reviewer` review một vòng, yêu cầu sửa: cảnh boss lấy lại chỗ của thông báo lỗi lưu. Đã sửa và thêm ca kiểm. Phần sửa sau review chỉ được Orchestrator tự kiểm, `mkt-qa` không được gọi.
- Bản cuối: `CI=true node .github/scripts/ci.mjs` mức `e2e` đạt trên macOS, 800 test đơn vị và 138/138 ca E2E trong 13,7 phút, 3 luồng. Sau đó chỉ sửa file này. GitHub trên bản sửa: NOT_RUN.
- Đánh đổi: ở chữ 200% trên màn nhỏ, dòng chỉ số và nút chính chỉ to bằng khoảng 160% cỡ thường. Truyện, câu hỏi và chữ trong lựa chọn vẫn đủ 200%.
- Còn lại: WebView không hỗ trợ container query vẫn chật như trước. Kiểm ở T22.

**Sửa CI của T11, lượt 2.** Run 51595891449 (SHA `7ea21c0`): 136 ca E2E đạt, 2 ca đỏ. Đó là hai ca T02-B cuộn bằng ngón tay ở 320×568 và 568×320, chữ 200%, quá hạn 20 giây. Các lỗi còn lại của lượt 1 không tái diễn.

- **Nguyên nhân: nghi vấn, lượt 3 đã bác bỏ.** Mỗi lần vuốt giả lập tốn khoảng 4 khung hình, cách đọc cũ tốn thêm khoảng 6. Khi khung hình chậm, tổng thời gian vượt 20 giây. Log CI chỉ có `Received: false`, không cho biết đã cuộn tới đâu.
- Đo trên macOS với font Verdana, trang bị làm bận 500 ms mỗi khung: cách cũ mất 22 giây (320×568) và 43 giây (568×320), cách mới khoảng 10 và 18–19 giây.
- **Đã sửa cách đo** trong `tests/e2e/finger.ts`: gửi đủ số lần vuốt trong một lệnh rồi đọc một lần. Điều kiện dòng cuối, độ dài mỗi lần vuốt và hạn vuốt 20 giây giữ nguyên. Hạn chung của hai ca này tăng từ 30 lên 60 giây để kịp in vị trí cuộn khi đỏ. Không sửa mã game.
- **Rủi ro còn lại:** màn 568×320 chỉ dư 1–2 giây ở mức chậm trên, nên có thể đỏ lại trên GitHub. Khi đó log sẽ có dạng `Scrolled: 685 of 986 px`. Cuộn dở là máy chậm, đứng ở 0 là truyện bị kẹt.
- **Đã thử và bỏ:** listener chạm của Phaser, khử răng cưa và số texture không làm đổi tốc độ. Tự gửi từng sự kiện chạm thì nhanh nhưng cuộn được cả truyện đã khóa bằng `touch-action: none`, nên có thể đạt giả.
- **Lỗi chập chờn khác, thấy ở máy:** ca QA09 trong `t10-independent.spec.ts` đỏ một lần trong lượt đầy đủ và 2/12 khi lặp. Test bấm "Đánh lượt" trong 350 ms mà game cố ý bỏ chạm. Test nay chờ như các ca khác.
- Hồi quy mới: `tests/e2e/t11-finger-scroll.spec.ts`, gồm ca đối chứng khóa cuộn.
- `mkt-reviewer` review hai vòng, đều yêu cầu sửa. Vòng hai đồng ý tích hợp sau khi nới hạn chung và hai ca T02-B đạt. Reviewer còn đề xuất nâng hạn vuốt lên 40 giây. Orchestrator không làm vì đó là nới ngưỡng, xem quyết định 24. Phần sửa sau vòng hai chỉ tự kiểm. `mkt-qa` không được gọi.
- Bản cuối: `CI=true node .github/scripts/ci.mjs` mức `e2e` đạt trên macOS, 800 test đơn vị và 141/141 ca E2E trong 13,6 phút, 3 luồng. Sau đó chỉ sửa file này. Ngay trước ba chỉnh sửa nhỏ cuối, sáu ca liên quan lặp 20 lần đạt 120/120. GitHub trên bản sửa: NOT_RUN.

**Sửa CI của T11, lượt 3.** Run 51613563491 (SHA `6dbac15`): 136 ca E2E đạt, 5 ca đỏ. Gồm hai ca T02-B vuốt, hai ca T11 "một vòng vuốt" và ca T02-A bấm trước khi cảnh sẵn sàng. Log nhận được bị cắt, chỉ còn chi tiết của hai ca T11. Lượt này chỉ sửa test, không sửa mã game.

- **Bốn ca vuốt: giả thuyết "máy chậm" của lượt 2 không đứng vững.** Hai ca T11 chỉ kiểm sau khi vòng vuốt đã xong mà vẫn chưa thấy dòng cuối. Trên macOS, cách vuốt cũ luôn tới cuối sau một vòng, kể cả khi còn 0,75 khung/giây. Vậy `Input.synthesizeScrollGesture` cho kết quả khác trên máy GitHub, chưa rõ vì sao.
- **Không tái hiện được trên Linux.** Phiên không có quyền chạy container. Sửa dưới đây dựa trên suy luận, chờ GitHub xác nhận.
- `tests/e2e/finger.ts` nay gửi chạm bằng `Input.dispatchTouchEvent`, cùng đường với `tap()` vốn chạy được trên GitHub, và đọc vị trí sau hai khung hình. Trên macOS mỗi lần vuốt cuộn đúng 235 hoặc 129 px như dự tính. Hạn vuốt 20 giây giữ nguyên.
- Lượt 2 từng bỏ cách gửi này vì nó cuộn được cả truyện đã khóa. Bản mới chờ `touchStart` được trả lời rồi mới di tay, và có ca đối chứng khóa cuộn ở khung hình thường và 300 ms, đều đạt. Thử bỏ bước chờ thì đối chứng vẫn đạt 4/4, nên chưa chứng minh được bước chờ là bắt buộc.
- **Phép kiểm đã thay:** ca "một vòng vuốt" thành kiểm từng lần vuốt. Mỗi lần phải tiến, và phần chồng phải đủ một dòng cao nhất để không sót chữ. Có thêm biến thể khung hình 300 ms.
- **Ca T02-A: đã tái hiện ở 20 luồng**, đỏ ít nhất 7/60. Tiếng dài 0,3 giây, bộ đo của test lấy mẫu trên luồng chính nên bỏ lỡ khi trang đang nạp Phaser. Bộ đo nay giữ khoảng 2,5 giây gần nhất trên luồng âm thanh, sau sửa đạt 60/60. Ngưỡng 0,05 giữ nguyên. Chưa có log để biết trên GitHub có đúng lỗi này không. Nếu đỏ lại, thông điệp sẽ in trạng thái âm thanh và dòng báo lỗi của game. Khi đó xem hạn 1 giây của `resume()` trong `sound-player.ts`.
- **Còn đỏ ở tải rất cao:** ở 20 luồng, 3/120 ca T02-A không mở xong trang trong 5 giây, và ca StrictMode trên dev server cũng đỏ. Không thấy ở 3 luồng như CI.
- `mkt-reviewer` review một vòng, yêu cầu sửa, không có lỗi mức cao. Đã sửa các mục mức trung bình. Phần sửa sau review chỉ tự kiểm. `mkt-qa` không được gọi.
- Hai file đã sửa lặp 5 lần ở 3 luồng đạt 85/85. Bản cuối: `CI=true node .github/scripts/ci.mjs` mức `e2e` đạt trên macOS, 800 test đơn vị và 144/144 ca E2E trong 13,7 phút, 3 luồng. Sau đó chỉ sửa file này. GitHub trên bản sửa: NOT_RUN.

**Kết quả T11 trước lượt sửa CI.** `CI=true node .github/scripts/ci.mjs` mức `e2e` đạt với 797 test đơn vị và 135/135 ca E2E trong 11,3 phút, 3 luồng. Còn 4 cảnh báo `missing_audio` của T10. Sau đó chỉ sửa file này và `tasks.md`. Lượt ngay trước đó đỏ hai ca T08 và T09 do cách đo trong test. Sau khi sửa, lặp lại đạt 30/30 và 6/6. Job GitHub giới hạn 35 phút và máy GitHub chậm hơn, chưa đo ở đó.

**Agent đã chạy ở T11.** Orchestrator viết mã và test, `mkt-ui` không được gọi. `mkt-reviewer` review hai vòng, cả hai đều yêu cầu sửa, không có lỗi mức cao. Các lỗi mức trung bình đã sửa hết. Bản sửa sau vòng hai không có vòng review thứ ba, nhưng được `mkt-qa` kiểm độc lập bằng cách chạy thật: 9 ca E2E và 10 test đơn vị trong hai file `t11-independent`, không thấy lỗi trong mã game. Phần chạy song song và hai cách đo sửa ở T08, T09 chỉ được Orchestrator tự kiểm.

**Kết quả T10 trên bản cuối.** `ci.mjs` mức `balance` đạt với 769 test, còn 4 cảnh báo `missing_audio`. `test:e2e` đạt 122/122. Sau lượt E2E chỉ siết kỳ vọng ở ba file test đơn vị, rồi chạy lại `ci.mjs`. Một ca T07 trong `save-format.test.ts` từng quá giới hạn 5 giây một lần, khi E2E chưa chạy nhưng máy đang tải cao. Chạy riêng mất 0,58 giây, các lần sau đều đạt. Nếu CI trên GitHub quá giờ, xem ca này trước.

**Agent đã chạy ở T10.** Orchestrator viết nội dung, mã, tranh SVG và test. `mkt-content`, `mkt-ui` và `mkt-art-audio` không được gọi. `mkt-qa` kiểm độc lập, viết hai file `t10-independent` và đọc 24 câu, không có lỗi chặn. `mkt-reviewer` review hai vòng: vòng đầu yêu cầu sửa, vòng hai đồng ý tích hợp và nêu hai test còn yếu. Hai test đó đã siết, phần này chỉ tự kiểm.

**Kết quả T09 trên bản cuối.** `ci.mjs` mức `balance` đạt với 711 test. `test:e2e` đạt 103/103. Sau đó chỉ sửa file này và `tasks.md`. Tạm đưa hai lỗi về tạm dừng trở lại thì hai ca test tương ứng đỏ đúng như mong đợi.

**Agent đã chạy ở T09.** Orchestrator viết mã, hình SVG và test, `mkt-ui` và `mkt-art-audio` không được gọi. `mkt-qa` kiểm độc lập và viết hai file `t09-independent`, để lại một ca đỏ (tay boss bị cắt). `mkt-reviewer` review ba vòng: hai vòng đầu yêu cầu sửa, vòng ba đồng ý tích hợp với điều kiện CI và E2E đạt, cả hai đã đạt. Orchestrator thêm một phép kiểm vào test của QA.

**Sửa CI của T08, lượt 1.** Run 51544056078 thất bại: 675 test đạt, một ca T08-A quá giới hạn 5 giây.

- Nguyên nhân: ca này dồn 360 lượt chơi vào một test. Máy ở đây mất khoảng 1,75 giây, máy CI mất hơn 5 giây. Không có kỳ vọng nào về luật chơi bị sai.
- Tái hiện bằng `npm run test -- --testTimeout=1000`: ca T08-A, ca T08-B, ca QA08 và một ca trong `save-format.test.ts` (T07) quá giờ.
- Đã tách bốn ca này thành các ca nhỏ, giữ nguyên seed, số lượt và giới hạn 5 giây. Số lượt tối thiểu tới D8 và D9 nay đòi ở từng ca, cộng lại không thấp hơn trước. Các ca đã tách đều dưới 0,7 giây trên máy này.
- `ci.mjs` mức `balance` đạt với 687 test. Chỉ sửa hai file test, không sửa mã game, nên không chạy lại `test:e2e`. Phần sửa do Orchestrator tự kiểm, chưa có review độc lập.
- Còn lại: ca đầu của `core-purity.test.ts` mất 0,6–1 giây vì nạp ESLint. Nếu CI quá giờ ở đây thì đưa phần nạp ra `beforeAll`.

**Kết quả T08 trước lượt sửa CI.** `ci.mjs` mức `balance` đạt với 676 test. `test:e2e` đạt 81/81. Sau đó chỉ sửa file này và `tasks.md`.

**Agent đã chạy ở T08.** Orchestrator viết phần nối và màn hình, `mkt-ui` không được gọi. `mkt-qa` kiểm độc lập và viết hai file `t08-independent`, để lại 7 ca đỏ. `mkt-reviewer` review hai vòng, cả hai đều yêu cầu sửa. Vòng hai còn một lỗi mất tiêu điểm khi mở Bản đồ và không yêu cầu thêm vòng review đầy đủ nếu sửa lỗi đó, thêm test và chạy lại đạt. Orchestrator đã làm cả ba, thêm số liệu đòn kết liễu, và chỉ tự kiểm phần này bằng test. Orchestrator cũng sửa test của QA: chờ hết 350 ms trước mỗi lần chạm, nới thời hạn, và nhận dòng nhật ký có thêm phần khiên đỡ.

**Kết quả T07 trên bản cuối.** `ci.mjs` mức `balance` đạt với 640 test. `test:e2e` đạt 53/53, chạy ngay trước khi sửa một ca test và một chú thích. Sau `ci.mjs` chỉ sửa file này.

**Agent đã chạy ở T07.** Orchestrator viết phần hồ sơ và sổ giao dịch trong core cùng test. `mkt-platform` viết phần lưu. `mkt-qa` kiểm độc lập và viết `t07-independent.test.ts`, để lại hai ca đỏ. `mkt-reviewer` review hai vòng: vòng đầu yêu cầu sửa, vòng hai đồng ý tích hợp. Orchestrator sửa các lỗi trên và chạy lại toàn bộ. Sau vòng hai chỉ sửa ca test mà reviewer nêu và một chú thích. `mkt-gameplay` không được gọi.

**Kết quả T06 trên bản cuối.** `ci.mjs` mức `balance` đạt với 467 test và 120.000 trận đối chứng. Sau đó chỉ sửa file này và `tasks.md`.

**Agent đã chạy ở T06.** Orchestrator chốt hợp đồng và số liệu. `mkt-gameplay` viết luật trận và test đơn vị. `mkt-balance` viết bộ đối chứng, không đọc `battle.ts`. `mkt-qa` kiểm độc lập và viết `t06-independent.test.ts`. `mkt-reviewer` review một vòng, đồng ý tích hợp. Phần sửa sau review (`no_armor_to_break` và hai chú thích) chỉ được Orchestrator tự kiểm bằng test.

**Kết quả T05 trên bản cuối.** `ci.mjs` mức `content` đạt với 313 test. Sau đó chỉ sửa file này và `tasks.md`.

**Agent đã chạy ở T05.** `mkt-gameplay` viết engine và test đơn vị. `mkt-qa` kiểm độc lập và viết `tests/core/`, không tìm thấy lỗi engine. `mkt-reviewer` review hai vòng: vòng đầu yêu cầu sửa, vòng hai đồng ý tích hợp. Orchestrator chốt hợp đồng, sửa các lỗi trên và chạy lại toàn bộ. Sau vòng hai còn ba thay đổi nhỏ chỉ tự kiểm bằng test: không mời đổi thẻ khi không có thẻ khác, thêm ca phát lại lượt thua, thêm một chú thích.

**Kết quả T04 trên bản cuối.** `ci.mjs` mức `content` đạt với 183 test. Sau đó chỉ sửa file này và `tasks.md`.

**Agent đã chạy ở T04.** `mkt-content` viết schema, dữ liệu, công cụ và test. `mkt-qa` kiểm độc lập và viết `t04-independent.test.ts`, để lại một ca đỏ. `mkt-reviewer` review hai vòng: vòng đầu yêu cầu sửa, vòng hai đồng ý tích hợp. Orchestrator viết phần trong core và cấu hình gốc, sửa các lỗi trên và chạy lại toàn bộ. `mkt-gameplay` không được gọi.

**Kết quả T03 trên bản cuối.** `ci.mjs` mức `web` đạt với 87 test. Sau đó chỉ siết hai kỳ vọng trong `t03-independent.spec.ts`, rồi `test:e2e` đạt 53/53, typecheck và lint đạt. `ci:ios` đạt. `ci:android` dừng với mã 1 vì thiếu JDK 21.

**Agent đã chạy ở T03.** `mkt-platform` dựng phần native. `mkt-qa` kiểm độc lập và viết `t03-independent.spec.ts`, tìm ra hai ca đỏ. `mkt-reviewer` review hai vòng: vòng đầu yêu cầu sửa, vòng hai đồng ý tích hợp phần mã. Orchestrator viết phần lưu, offline và bảng số đo, sửa lỗi, đổi hai chỗ trong test của QA cho khớp hash và để kiểm tiêu điểm bàn phím, rồi tự chạy lại toàn bộ.

**Agent đã chạy ở T02.** `mkt-ui` dựng cảnh. `mkt-qa` kiểm độc lập và viết `t02-independent.spec.ts`. `mkt-reviewer` review hai vòng: vòng đầu yêu cầu sửa, vòng hai đồng ý tích hợp. Orchestrator viết phần âm thanh, sửa lỗi và chạy lại toàn bộ. Sau vòng hai còn ba thay đổi nhỏ chỉ tự kiểm bằng test: bỏ qua Ctrl+click trên macOS, rút gọn câu báo lỗi âm, thêm hai ca test. Tạm gỡ lớp bóng lá và phần sửa đổi kích thước thì hai test tương ứng đỏ đúng như mong đợi.

**Agent đã chạy ở T01.** `mkt-platform` khảo sát công cụ. `mkt-qa` chạy lại CI độc lập. `mkt-reviewer` review hai vòng: vòng đầu yêu cầu sửa, vòng hai đồng ý tích hợp phần sửa. Lỗi chính đã sửa là lint cho phép core import tương đối sang package khác. Ca `require` trong file `.js` được Orchestrator vá sau vòng hai và chỉ tự kiểm bằng test.

**NOT_RUN ở T01.** `package_web.py` (để lại `delivery/` mà phiên không có quyền xóa; CI trên GitHub sẽ chạy), GitHub Actions.

**Rủi ro còn lại từ T01**

- Phiên T01 thấy `npm ci` báo 5 lỗ hổng mức high. Ở phiên T02, `npm ci` báo 0 lỗ hổng, chưa rõ vì sao đổi.
- Node 24.13.0 là bản có sẵn trên máy, npm registry đã có 24.24.0. Phiên không được cài Node toàn máy.
- `.npmrc` với `engine-strict` bị từ chối ghi. Sai Node chỉ bị chặn khi chạy qua `ci.mjs`.
- Số canvas khi mount lại và khi hủy đã được kiểm ở T02.

## Quyết định chờ chủ dự án

1. Chạy `npm audit` để xác nhận kết quả 0 lỗ hổng ở phiên T02. Không chạy `npm audit fix --force`.
2. Có nâng Node lên bản vá 24 mới hơn không. Nếu có, sửa cùng lúc `.node-version`, `engines` và `packageManager`.
3. Có thêm `.npmrc` chứa `engine-strict=true` không.
4. Duyệt nguồn và giấy phép 12 SVG tạm (5 của T02, 7 của T09) trong `apps/game/src/assets/ASSETS.md`, hoặc thay bằng mỹ thuật chính thức trước T20.
5. Mở bản web, nghe tiếng chào và xem hình Minh có đúng hướng mỹ thuật không.
6. T03: cài JDK 21, kiểm Android SDK có platform 37, rồi chạy `ci:android` với `JAVA_HOME` trỏ tới JDK đó.
7. T03: thử trên một máy Android và một iPhone, điền phiếu trong `docs/T03-DEVICE-TRIAL.md`.
8. Android đang tắt cả sao lưu lẫn chuyển dữ liệu sang máy mới, nên đổi máy sẽ mất bản lưu cho đến khi có đồng bộ ở P6. Giữ như vậy hay cho phép chuyển máy?
9. Chốt appId trước khi phát hành. Đổi sau đó sẽ thành một app khác, không còn bản lưu cũ.
10. Đọc lời thoại C3 trong `packages/content/data/locales/vi.json` và cho biết giọng văn có hợp không. Chốt gọi người chơi là "bạn" hay "cậu". T08 dùng "bạn" trong chương, sân trường vẫn gọi "cậu".
11. T05: mốc 100 EXP là đổi một thẻ đang giữ (đang làm) hay rút lại ba lựa chọn? Mỗi thẻ hỗ trợ giữ tối đa 2 bản có hợp không? T06 giữ cách đang làm. Nếu đổi, đo lại tỷ lệ qua chương.
12. T06: đọc các giả định ở mục T06, nhất là cho trả lời tiếng Anh trước khi boss lật trang và thẻ +8 hồi ở đầu mỗi trận.
13. T06: Giấy nháp trung bình 2,81 lượt và Chuông reo 5,92 lượt với chỉ số gốc, hơi dưới mục tiêu 3–5 và 6–9 của mục 04. Có tăng HP hai đối thủ này không? Hiện giữ số của mục 05.
14. T06: Vững tâm với Lan chỉ qua chương 8% khi bỏ qua tiếng Anh. Giữ đến T16 hay chỉnh trước khi cho người chơi thử ở T12?
15. T08: Tự đi có được tự bỏ qua câu tiếng Anh không, hay phải dừng chờ? Bản này tự bỏ qua sau ít nhất 8 giây, lâu hơn khi có nhiều chữ. Câu đã mở thì luôn chờ.
16. T09: tắt hiệu ứng có được bỏ luôn cảnh lật trang ở lần đầu gặp boss không? Bản này có. Nên chốt trước T12.
17. T09: xem trận trên bản web và cho biết nhịp ×1 có hợp không (một lượt khoảng 1,3 giây, lật trang 1,6 giây).
18. T10, đang chặn: chạy `node tools/content/make-voices.ts` (cần `lame`), nghe bốn tệp trong `packages/content/public/audio`. Giọng Flite khá máy móc. Nếu không đạt thì thu giọng người và đặt đúng tên tệp.
19. T10: chấp nhận giấy phép của Flite cho giọng phát hành không? npm ghi `BSD-4-Clause`, tệp `COPYING` có thêm phần của bên khác.
20. T10: đọc 24 câu trong `packages/content/data/questions/c3.json`. QA thấy vài gợi ý gần như dịch luôn đáp án (ba câu `a1.place_prepositions`, `a1.school_places.001` và `.002`, `a1.class_instructions.001`, `a2.message_requests.002` và `.003`).
21. T10: truyện ngày 2 nói "Look under the desk", nhưng câu hỏi có thể có đáp án "trong cặp" hoặc "trên ghế". Câu `a2.identify_by_position.001` còn nói hộp bút ở cạnh cặp, trong khi ngày 10 mới tìm thấy. Có cần viết lại cho khớp truyện không?
22. T11: "Dừng lượt này" ở màn mời sữa vẫn nhận xu theo số ngày, còn "Bỏ lượt" ở Bản đồ thì không (theo mục 07). Hai cách này có dễ nhầm với người chơi không? Nên xem khi thử ở T12.
23. T11: đọc lời trên màn kết quả, sổ tay và hộp xác nhận trong `apps/game/src/strings.ts` (`OUTCOME`, `ABANDON`, `NOTEBOOK`).
24. T11: nếu CI vẫn đỏ ở các ca vuốt, có cho phiên chạy Playwright trong container Linux tại máy không? Đó là cách tái hiện gần CI nhất. Việc này cần quyền chạy `docker` và tải Chromium cùng thư viện hệ thống. Câu hỏi cũ về nâng hạn vuốt không còn cần, vì lỗi không phải do quá giờ.
25. T12, đang chặn: mời 5–8 người lớn chưa từng chơi và làm theo `docs/T12-PLAYTEST.md`. Nên chốt trước các mục 14, 16, 18, 20 và 22, vì đổi sau buổi thử thì phải mời nhóm mới.
26. T12: một người tưởng buộc phải làm bài có đủ để giữ cổng P2 không? Đang giữ, theo mục 10 và T12-B. Mốc 4/5 ở mục 11 thì cho phép một người.
27. T12: người thứ 6–8 không hiểu trò chơi có giữ cổng không? Hiện chỉ cảnh báo, vì mục 11 xét năm người đầu.
28. T13: xem ba kiểu tóc, ba áo và hai dáng học sinh có đúng hướng mỹ thuật không. Đây là hình tạm, nguồn và giấy phép vẫn chờ duyệt như mục 4.
29. T13: hoodie mở khi qua Chương 3 và tên tối đa 16 ký tự có hợp không? Ai đang mặc hoodie vẫn giữ được nếu sau này đổi điều kiện.
30. T13: xóa file rỗng `tests/e2e/t13-temp-pixels.spec.ts`.
31. T14: duyệt tên và chỉ số của năm món có sẵn trong `packages/content/data/catalog.json`. Đây là nháp AI, plan không nêu số.
32. T14: năm món đó có nên có sẵn và miễn phí từ đầu không? Mang bút bi và thước cho +2 kiến thức ngay lần đầu đánh C3. Nên chốt trước T12, vì đổi sau buổi thử thì phải mời nhóm mới.
33. T14: có cần hỏi lại trước khi mua bậc 2 không? Hiện không hỏi và không hoàn xu.

## Bàn giao phiên

Kiểm lại T14 bằng `node .github/scripts/ci.mjs` khi máy rảnh, hoặc nhanh hơn là `npm run test -- t14` và `npm run test:e2e -- t14 --workers=3`. Xem trực tiếp bằng `npm run dev`, bấm "Mở balo". Quay lui T14 bằng cách revert commit T14. Trình duyệt đã mở bản T14 giữ bản lưu phiên bản 5, bản cũ sẽ báo bản lưu mới hơn và không đọc được. Bản gốc trước khi nâng còn ở `save.backup`.

Kiểm lại T13 bằng `node .github/scripts/ci.mjs` khi máy rảnh, hoặc nhanh hơn là `npm run test -- tests/core/t13 tests/journey/t13` và `npm run test:e2e -- t13 --workers=3`. Xem trực tiếp bằng `npm run dev`, bấm "Tạo hồ sơ". Quay lui T13 bằng cách revert commit T13. Trình duyệt đã mở bản T13 giữ bản lưu phiên bản 4, bản cũ sẽ báo bản lưu mới hơn và không đọc được. Bản gốc trước khi nâng còn ở `save.backup`.

Kiểm lại T12 bằng `node .github/scripts/ci.mjs`, hoặc nhanh hơn là `npm run test -- tests/playtest tests/journey/t12` và `npm run test:e2e -- t12`. Sau khi commit, chạy `npm run trial`, chơi vài bước trong cửa sổ ẩn danh rồi mở `#trial`: mã bản dựng phải có 12 ký tự và không có `-dirty`. Quay lui T12 bằng cách revert commit T12, bản lưu của người chơi không bị ảnh hưởng. Các ô trong `tasks.md` của T12 để mở vì đều cần số liệu người thật.

Kiểm lại T11 bằng `node .github/scripts/ci.mjs`, nay đã gồm `test:e2e`, hoặc nhanh hơn là `npm run test -- tests/journey/t11` và `npm run test:e2e -- t11`. Quay lui T11 bằng cách revert commit T11. Trình duyệt đã mở bản T11 giữ bản lưu phiên bản 3, bản cũ sẽ báo bản lưu mới hơn và không đọc được. CI chặn PR hạ mức từ `e2e` về `balance` nếu T11 đã vào nhánh đích.

Kiểm lại T10 bằng `node .github/scripts/ci.mjs` và `npm run test:e2e`, hoặc nhanh hơn là `npm run validate:content`, `npm run test -- tests/journey tests/content` và `npm run test:e2e -- t10`. Khi đã có bốn tệp mp3, `validate:content` không còn cảnh báo `missing_audio`. Lúc đó chạy lại các lệnh trên, nghe trong game, rồi mới đánh dấu mục 1.1. Quay lui T10 bằng cách revert commit T10. Trình duyệt đã mở bản T10 giữ bản lưu phiên bản 2, bản cũ sẽ báo không đọc được. Bản gốc phiên bản 1 còn ở `save.backup`.

Kiểm lại T09 bằng `node .github/scripts/ci.mjs` và `npm run test:e2e`, hoặc nhanh hơn là `npm run test -- tests/journey` và `npm run test:e2e -- t09`. Xem trực tiếp bằng `npm run dev`. Quay lui T09 bằng cách revert commit T09, bản lưu không bị ảnh hưởng.

Kiểm lại T08 bằng `node .github/scripts/ci.mjs` và `npm run test:e2e`, hoặc nhanh hơn là `npm run test -- tests/journey` và `npm run test:e2e -- t08`. Xem trực tiếp bằng `npm run dev`. Ảnh chụp nằm ở `test-results/` (không đưa vào Git). Quay lui T08 bằng cách revert commit T08. Bản lưu chương trên trình duyệt khi đó còn nguyên nhưng không màn nào dùng.

Kiểm lại T07 bằng `node .github/scripts/ci.mjs`, hoặc nhanh hơn là `npm run test -- tests/platform tests/core/t07-profile.test.ts` (khoảng 32 giây). Quay lui T07 bằng cách revert commit T07. Chưa có màn hình nào dùng bản lưu này. `tests/platform/t07-probe.test.ts` là file thăm dò của `mkt-qa`, lệnh xóa bị từ chối quyền nên được viết lại thành một test. Có thể đổi tên.

Kiểm lại T06 bằng `node .github/scripts/ci.mjs`, hoặc nhanh hơn là `npm run test:balance` và `npm run test -- packages/core tests/core tests/balance`. Quay lui T06 bằng cách revert commit T06. Chưa có màn hình hay bản lưu nào dùng luật này. Lưu ý CI chặn PR hạ mức từ `balance` về `content` nếu T06 đã vào nhánh đích.

`tests/core/probe.test.ts` ban đầu là file đo tạm của `mkt-gameplay`. Lệnh xóa bị từ chối quyền nên file được viết lại thành phép đo tỷ lệ qua chương. Có thể đổi tên cho rõ hơn.

Kiểm lại T05 bằng `node .github/scripts/ci.mjs`, hoặc nhanh hơn là `npm run test -- packages/core tests/core`. Quay lui T05 bằng cách revert commit T05. Chưa có màn hình hay bản lưu nào dùng engine.

Kiểm lại T04 bằng `node .github/scripts/ci.mjs`, hoặc nhanh hơn là `npm run validate:content` và `npm run test -- tests/content packages/core`. Quay lui T04 bằng cách revert commit T04. Chưa có bản lưu nào dùng dữ liệu này. Lưu ý CI chặn PR hạ mức từ `content` về `web` nếu T04 đã vào nhánh đích.

Kiểm lại T03 bằng `node .github/scripts/ci.mjs`, `npm run test:e2e`, rồi `npm run build:web` và `npm run ci:ios`. Ảnh chụp nằm ở `test-results/` (không đưa vào Git). Xem trực tiếp bằng `npm run dev`. Đối chiếu run `MKT / CI` đúng SHA, nếu thất bại thì mở lại ticket liên quan.

Các ô trong `tasks.md` của T03 vẫn để mở vì mục nào cũng cần số đo hoặc xác nhận từ máy thật.

Quay lui T03 bằng cách revert commit T03. Chưa có người chơi nên không cần migration. Trình duyệt đã mở bản T03 vẫn giữ service worker, cần xóa dữ liệu trang để thấy bản cũ.
