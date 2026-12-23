# Mai Kiểm Tra! · Tiến độ triển khai

Khởi tạo từ `MKT-STATUS-TEMPLATE.md` ngày 23/12/2026. Chỉ Orchestrator cập nhật.

- **Phiên và revision:** T02, thay đổi chưa commit trên nhánh `work/mkt-p0-p6`, gốc `479e722`. Trình điều phối Python commit sau phiên.
- **Phase:** P0, chưa đạt. Còn T03 và bằng chứng máy thật.
- **Đang làm / đang review:** không có. Việc đầu tiên phiên tới là T03.
- **Lệnh đã xác minh:** `node .github/scripts/ci.mjs` và `npm run test:e2e` (Node 24.13.0, npm 11.6.2, macOS). Mức CI là `web`, chưa gồm `test:e2e`.
- **Nền tảng:** web chạy trên Chromium headless. Safari chưa thử. Android và iOS chưa build. Chưa có máy thật.
- **Ngoại lệ do chủ dự án cho phép:** được làm trước phần kỹ thuật khả thi của phase sau khi còn chờ nghiệm thu, máy thật, quyền tài sản hoặc người thử. Ngoại lệ không công nhận phase đạt.

| Phase | Ticket | Trạng thái | Đầu mối dự kiến | Phụ thuộc hoặc lý do chặn | Bằng chứng và revision |
|---|---|---|---|---|---|
| P0 | T01 | DONE | mkt-orchestrator | Không có. GitHub CI chưa chạy, xem mục T01 | T01-A, T01-B ở mục bằng chứng. `tests/workspace/` |
| P0 | T02 | DONE | mkt-ui | Không có. GitHub CI, Safari và máy thật chưa chạy, xem mục T02 | T02-A, T02-B ở mục bằng chứng. `tests/e2e/t02-*.spec.ts` |
| P0 | T03 | TODO | mkt-platform | — | Khảo sát công cụ ở mục T03 bên dưới |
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

P0 chưa đạt. Cảnh sân trường (T02) đã có trên web. Còn build, lưu và mở lại offline trên từng nền tảng cùng máy thật (T03).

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

## T03 · Khảo sát công cụ (chỉ đọc, làm trong phiên T01)

- Có Xcode 27.3 và OpenJDK 17. `adb` và `gradle` không có trong PATH.
- NOT_RUN do chế độ quyền: iOS SDK, simulator runtime, Android SDK, `JAVA_HOME`, CocoaPods và thiết bị đang nối.
- Cần đối chiếu JDK mà Capacitor 9 yêu cầu trước khi build Android.

## Bằng chứng OpenSpec

| Mã | Lệnh hoặc cách thử | Kết quả | Môi trường | Phần còn thiếu |
|---|---|---|---|---|
| T01-A | `node .github/scripts/ci.mjs`: `npm ci`, typecheck, lint, 53 test, build:web | PASS, có `apps/game/dist/index.html` | macOS cục bộ | Chưa chạy trên một clone riêng. File bị ignore chỉ có `node_modules` và `dist`, `npm ci` và Vite đều dựng lại hai phần này. Clone sạch thật là lần chạy `MKT / CI` trên GitHub: NOT_RUN |
| T01-B | `tests/workspace/ci-contract.test.ts` chạy `ci.mjs` thật trên bản sao tạm: bỏ từng script trong 5 script, script trống, sai Node, sai npm, thiếu lockfile, script lỗi, thiếu `index.html` | PASS, CI thất bại đúng lý do, có ca đối chứng đạt | macOS cục bộ, `npm` và `openspec` là stub có ghi nhãn | Sai Node được mô phỏng bằng cách đổi `.node-version`, chưa chạy bằng một bản Node khác |
| T02-A | `npm run test:e2e`, 31 test ở ba file `tests/e2e/t02-*.spec.ts`. Đo điểm ảnh tóc Minh, bóng chân, bóng lá. Đếm `AudioContext` trước thao tác, đo tín hiệu sau chuột, chạm và phím khi trình duyệt chặn âm | PASS. Trước thao tác có 0 context, sau đó 1 context `running` | Chromium headless, macOS cục bộ | Nghe tiếng thật, Safari, WebView, máy thật |
| T02-B | Cùng lệnh. 320×568 với chữ 200%, thêm 390×844, desktop, màn ngang, vùng an toàn giả lập, bàn phím, cuộn chạm, khi có lỗi âm | PASS. Mọi dòng cuộn tới được, không tràn ngang, nút từ 48 CSS px và bấm được | Chromium headless, macOS cục bộ | Cỡ chữ hệ thống trên Android và iOS |
| QA09 | Phần màn nhỏ và chữ lớn, theo T02-B | PASS phần này | Như trên | Đổi A1/A2, chỉnh giờ máy, đáp án và nút bỏ qua chưa có tính năng để thử |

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
4. Duyệt nguồn và giấy phép 5 SVG tạm trong `apps/game/src/assets/ASSETS.md`, hoặc thay bằng mỹ thuật chính thức trước T20.
5. Mở bản web, nghe tiếng chào và xem hình Minh có đúng hướng mỹ thuật không.

## Bàn giao phiên

Không có file dở. Kiểm lại T02 bằng `node .github/scripts/ci.mjs` rồi `npm run test:e2e`, ảnh chụp nằm ở `test-results/` (không đưa vào Git). Xem trực tiếp bằng `npm run dev`. Đối chiếu run `MKT / CI` đúng SHA, nếu thất bại thì mở lại ticket liên quan. Quay lui T02 bằng cách revert commit T02, chưa có dữ liệu lưu nên không cần migration.
