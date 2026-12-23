# Mai Kiểm Tra! · Tiến độ triển khai

Khởi tạo từ `MKT-STATUS-TEMPLATE.md` ngày 23/12/2026. Chỉ Orchestrator cập nhật.

- **Phiên và revision:** T01, thay đổi chưa commit trên nhánh `work/mkt-p0-p6`, gốc `0e62eb2`. Trình điều phối Python commit sau phiên.
- **Phase:** P0, chưa đạt. Còn T02, T03 và bằng chứng máy thật.
- **Đang làm / đang review:** không có. Việc đầu tiên phiên tới là T02.
- **Lệnh đã xác minh:** `node .github/scripts/ci.mjs` (Node 24.13.0, npm 11.6.2, macOS). Mức CI là `web`.
- **Nền tảng:** web build được, chưa mở bằng trình duyệt. Android và iOS chưa build. Chưa có máy thật.
- **Ngoại lệ do chủ dự án cho phép:** được làm trước phần kỹ thuật khả thi của phase sau khi còn chờ nghiệm thu, máy thật, quyền tài sản hoặc người thử. Ngoại lệ không công nhận phase đạt.

| Phase | Ticket | Trạng thái | Đầu mối dự kiến | Phụ thuộc hoặc lý do chặn | Bằng chứng và revision |
|---|---|---|---|---|---|
| P0 | T01 | DONE | mkt-orchestrator | Không có. GitHub CI chưa chạy, xem mục T01 | T01-A, T01-B ở mục bằng chứng. `tests/workspace/` |
| P0 | T02 | TODO | mkt-ui | — | — |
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

P0 chưa đạt. Cần cảnh sân trường (T02), rồi build, lưu và mở lại offline trên từng nền tảng cùng máy thật (T03).

## T01 · Khởi tạo workspace

**Đã làm.** npm workspaces gồm `packages/core`, `packages/platform`, `apps/game` với một lockfile. `packages/content` để T04 tạo. App hiện là khung kỹ thuật với canvas Phaser trống và chữ DOM. Đã thêm lint giữ core thuần, test hợp đồng CI, nhóm npm cho Dependabot (bỏ qua bản major) và hướng dẫn chạy trong README.

| Thành phần khóa | Phiên bản |
|---|---|
| Node / npm | 24.13.0 / 11.6.2 |
| Phaser / React / Vite | 4.3.0 / 19.3.1 / 8.4.5 |
| Capacitor core và cli | 9.2.1 |
| TypeScript / ESLint / Vitest | 6.0.3 / 10.17.0 / 5.1.2 |

TypeScript giữ ở 6.0.3 vì `typescript-eslint` 8.77.0 yêu cầu dưới 6.1.

## T03 · Khảo sát công cụ (chỉ đọc, làm trong phiên T01)

- Có Xcode 27.3 và OpenJDK 17. `adb` và `gradle` không có trong PATH.
- NOT_RUN do chế độ quyền: iOS SDK, simulator runtime, Android SDK, `JAVA_HOME`, CocoaPods và thiết bị đang nối.
- Cần đối chiếu JDK mà Capacitor 9 yêu cầu trước khi build Android.

## Bằng chứng OpenSpec

| Mã | Lệnh hoặc cách thử | Kết quả | Môi trường | Phần còn thiếu |
|---|---|---|---|---|
| T01-A | `node .github/scripts/ci.mjs`: `npm ci`, typecheck, lint, 53 test, build:web | PASS, có `apps/game/dist/index.html` | macOS cục bộ | Chưa chạy trên một clone riêng. File bị ignore chỉ có `node_modules` và `dist`, `npm ci` và Vite đều dựng lại hai phần này. Clone sạch thật là lần chạy `MKT / CI` trên GitHub: NOT_RUN |
| T01-B | `tests/workspace/ci-contract.test.ts` chạy `ci.mjs` thật trên bản sao tạm: bỏ từng script trong 5 script, script trống, sai Node, sai npm, thiếu lockfile, script lỗi, thiếu `index.html` | PASS, CI thất bại đúng lý do, có ca đối chứng đạt | macOS cục bộ, `npm` và `openspec` là stub có ghi nhãn | Sai Node được mô phỏng bằng cách đổi `.node-version`, chưa chạy bằng một bản Node khác |

**Agent đã chạy.** `mkt-platform` khảo sát công cụ. `mkt-qa` chạy lại CI độc lập. `mkt-reviewer` review hai vòng: vòng đầu yêu cầu sửa, vòng hai đồng ý tích hợp phần sửa. Lỗi chính đã sửa là lint cho phép core import tương đối sang package khác. Ca `require` trong file `.js` được Orchestrator vá sau vòng hai và chỉ tự kiểm bằng test.

**NOT_RUN.** Hiển thị và số canvas trên trình duyệt thật, `package_web.py` (để lại `delivery/` mà phiên không có quyền xóa; CI trên GitHub sẽ chạy), GitHub Actions.

**Rủi ro còn lại**

- `npm ci` báo 5 lỗ hổng mức high. `npm audit` bị chế độ quyền từ chối nên chưa biết gói nào và có vào bản web hay không.
- Node 24.13.0 là bản có sẵn trên máy, npm registry đã có 24.24.0. Phiên không được cài Node toàn máy.
- `.npmrc` với `engine-strict` bị từ chối ghi. Sai Node chỉ bị chặn khi chạy qua `ci.mjs`.
- `game.destroy(true)` của Phaser dọn ở frame sau. T02 cần kiểm số canvas khi mount lại.
- Chunk Phaser 1.548 kB (412 kB gzip) gây cảnh báo của Vite. Cần đo thời gian vào cảnh ở T02 và T03.

## Quyết định chờ chủ dự án

1. Chạy `npm audit` và `npm audit --omit=dev`, rồi quyết định cách xử lý 5 cảnh báo. Không chạy `npm audit fix --force`.
2. Có nâng Node lên bản vá 24 mới hơn không. Nếu có, sửa cùng lúc `.node-version`, `engines` và `packageManager`.
3. Có thêm `.npmrc` chứa `engine-strict=true` không.

## Bàn giao phiên

Không có file dở. Kiểm lại bằng `node .github/scripts/ci.mjs`, rồi đối chiếu run `MKT / CI` đúng SHA. Nếu run đó thất bại, mở lại T01. Quay lui bằng cách revert commit T01, gồm cả `.github/ci-stage` và `.node-version`.
