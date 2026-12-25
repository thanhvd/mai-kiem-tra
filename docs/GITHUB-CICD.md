# Mai Kiểm Tra! · GitHub và GitHub Actions

[Autopilot v4 trên macOS](AUTOPILOT.md) · Dùng `python3 automation/mkt.py check` trước khi khởi động. Không chạy song song CLI cũ.

## Bản tích hợp OpenSpec v3

**Đọc [quy trình hiện hành](OPENSPEC.md) và [ma trận ticket](OPENSPEC-MATRIX.md) trước khi chạy.** Repo `thanhvd/mai-kiem-tra` hiện công khai, đã khởi tạo Git và OpenSpec. Bỏ qua phần tạo repo mới và thiết lập private bên dưới khi làm việc với repo này. Cài OpenSpec CLI 2.4.1 và Python 3.11+ cho kiểm tra cục bộ, bên cạnh Node 24. GitHub Actions cài CLI riêng. Autopilot chạy từ `automation/mkt.py`. Không chạy v2 đồng thời. Mọi PR, mã, log Actions và artifact trên repo public cần phù hợp để công khai.

**Sổ tay vận hành v3 · P0–P6 · T01–T28**
Dành cho một chủ dự án làm việc với Claude Orchestrator và các agent. Kế hoạch chuẩn nằm ở [Mai-Kiem-Tra-Plan.md](Mai-Kiem-Tra-Plan.md). Dùng [MKT-ROUTING.md](MKT-ROUTING.md) để giao việc và [CLAUDE.md](../CLAUDE.md) để xác định quyền. Các liên kết tương đối hoạt động trong repo.

## 1. Lần đầu dùng bộ v3

**Cấu hình đề xuất** dùng GitHub.com, repo private `mai-kiem-tra`, nhánh mặc định `main`, npm workspaces, một lockfile ở gốc và GitHub-hosted runner. Việc dùng công cụ miễn phí hoặc mã nguồn mở không quyết định quyền công khai mã game, học liệu hay hình ảnh. Để repo riêng tư trong thời gian rà quyền.

| Tình huống | Việc xảy ra | Phần chưa được xác nhận |
|---|---|---|
| Push đầu tiên, chưa có mã | CI kiểm tra cấu trúc tài liệu, ticket và agent | Chưa build hay test game |
| PR hướng đến main từ T01 | Cài sạch, chạy các kiểm tra của mức hiện tại | Không upload web từ PR |
| Push lên main từ T01, kiểm tra đạt | Đóng gói web, lưu artifact 3 ngày | Chưa có URL chơi công khai |
| T03 trở đi, bật thủ công | Biên dịch thử Android debug hoặc iOS Simulator | Cần thử máy thật riêng |
| T20 trở đi, đủ điều kiện và chủ dự án chủ động yêu cầu | Tạo GitHub Release **nháp** gắn đúng SHA | Chưa phát hành, chưa ký ứng dụng |
| T28 | Chủ dự án quyết định kênh, nhóm và thời điểm mở | Chưa có workflow production |

### Repo mới

1. Giải nén `Mai-Kiem-Tra-GitHub-v3.zip`. Mở Terminal **trong** `mai-kiem-tra`. Kiểm tra `ls -la` thấy `.github` và `.claude` cạnh `docs`. Cần Node 24 để kiểm tra ban đầu, Git và GitHub CLI nếu dùng các lệnh bên dưới. Kiểm tra `git rev-parse --show-toplevel`. Nếu đang ở trong repo khác, dừng và xác định lại gốc.
2. Chạy các lệnh đầu tiên khi đây là thư mục mới, chưa có Git. Xem danh sách file được stage. Kiểm tra quyền lưu các mockup và HTML vì chúng có thể chứa ảnh nhúng. Có thể bỏ hai HTML khỏi phần stage nếu cần lưu riêng. Không commit ZIP, dữ liệu thật hoặc khóa.
3. Chủ dự án kiểm tra tài khoản và chủ sở hữu đích trước khi chạy nhóm lệnh tạo repo. Dùng `OWNER/mai-kiem-tra` thay tên ngắn nếu đã chọn tổ chức. Nếu đã tạo repo trống trên web, dùng cách kết nối repo có sẵn bên dưới.

~~~sh
node .github/scripts/ci.mjs
git init -b main
git add .github .claude/agents .gitignore .node-version CLAUDE.md README.md docs
git diff --cached --stat
git status --short
~~~

Chỉ sau khi rà soát và đồng ý đưa nội dung lên GitHub, chủ dự án chạy nhóm lệnh sau. `gh auth status` phải hiển thị đúng tài khoản.

~~~sh
gh auth status
git commit -m "chore(repo): prepare project and GitHub Actions"
gh repo create mai-kiem-tra --private --source=. --remote=origin --push
gh run list --workflow ci.yml --limit 3
~~~

Nếu đã tạo **repo trống** từ trước, thay riêng dòng `gh repo create` bằng `git remote add origin https://github.com/OWNER/mai-kiem-tra.git` rồi `git push -u origin main`. Thay `OWNER` bằng tên thật. Nếu remote hoặc lịch sử đã tồn tại, kiểm tra `git remote -v` và dùng nhánh tích hợp, tránh force-push.

### Đã dùng v2 hoặc có code

Nếu có bản v2 nguyên gốc, có thể dùng bản vá riêng. Đặt file bên ngoài repo, ngay thư mục cha. Đọc bản vá và chạy từng dòng tại gốc repo trên nhánh tích hợp. Chỉ chạy dòng cuối khi dòng kiểm tra thành công và đã rà soát phạm vi. Nếu có xung đột, bỏ qua dòng cuối và ghép thủ công theo danh sách dưới. Chọn một trong hai cách, tránh áp dụng cả ZIP và bản vá.

~~~sh
git apply --stat ../Mai-Kiem-Tra-v2-to-v3.patch
git apply --check ../Mai-Kiem-Tra-v2-to-v3.patch
git apply ../Mai-Kiem-Tra-v2-to-v3.patch
~~~

- Làm trên nhánh riêng từ trạng thái đã lưu an toàn. Giải nén v3 ở thư mục khác. So sánh và ghép `.github/`, `.gitignore`, `.node-version`, `docs/GITHUB-CICD.md`. Ghép **mục 9** của CLAUDE.md và phần GitHub cuối README. Giữ checkpoint, prompt, plan và mã đã sửa. Nếu repo đã có workflow hoặc mẫu PR, hợp nhất theo chức năng để tránh chạy hai lần.
- Nếu đã có code, áp dụng ngay mức phù hợp với ticket và lệnh thật. Đối chiếu Node, trình quản lý gói, lockfile, đường dẫn web và script trước khi chạy. Với repo đã chọn công cụ khác, sửa đồng bộ cả hai workflow, script kiểm tra và tài liệu. Không tạo lockfile thứ hai.
- Nếu nhánh chính có tên khác, điều chỉnh bộ lọc, các biểu thức kiểm tra ref và quy tắc nhánh cùng lúc. Chạy CI trên PR tích hợp rồi mới yêu cầu check bắt buộc.

## 2. Cấu hình GitHub một lần

| Vị trí trong repo | Cấu hình đề xuất |
|---|---|
| Settings → General | Bật Issues, dùng squash merge. Chọn xóa nhánh sau merge nếu phù hợp. |
| Settings → Actions → General | Cho phép các action do GitHub phát hành được dùng trong YAML. Chọn quyền token chỉ đọc mặc định. Không cần quyền để Actions tạo hoặc duyệt PR. Không cấp secret hay quyền ghi cho PR từ fork. |
| Settings → Secrets and variables → Actions → Variables | Ban đầu để trống. `MKT_ENABLE_MOBILE` và `MKT_ENABLE_DRAFT` là biến repo dạng chuỗi, giá trị bật là `true`. Chưa cần PAT, khóa ký hay secret dịch vụ. |
| Actions → MKT CI and delivery | Mở run đầu tiên, kiểm tra SHA, job `MKT / CI` và phần Summary báo `docs`. Job Draft được bỏ qua là đúng. |
| Settings → Branches hoặc Rules → Rulesets nếu hỗ trợ | Sau lần chạy đầu, yêu cầu PR và chọn đúng check `MKT / CI` do GitHub Actions báo. Chặn force push và xóa main. Không yêu cầu job Draft, Mobile hoặc người duyệt thứ hai khi làm một mình. |
| Billing & licensing của tài khoản sở hữu | Theo dõi phút runner và dung lượng. Kiểm tra giới hạn, cảnh báo và chính sách dừng chi trước khi chạy macOS. |
| Dependabot | `.github/dependabot.yml` gom cập nhật GitHub Actions hàng tuần. Kiểm tra commit SHA và thay đổi quyền trước merge. Thêm ecosystem npm tại `/` sau khi T01 có manifest và lockfile. |

**GitHub Free với repo private** có thể dùng quy trình PR và tự kiểm kết quả. GitHub giới hạn tính năng bảo vệ nhánh theo gói và loại repo. Khi thiếu tính năng này, chủ dự án tự đối chiếu SHA, CI và review trước merge. Không chuyển repo sang public chỉ để bật một tùy chọn. Biến repo và việc nhập SHA giúp hạn chế thao tác nhầm. Người có quyền sửa workflow vẫn có thể thay đổi logic, vì vậy chỉ cấp quyền ghi cho người tin cậy.

## 3. Một ticket đi từ plan đến main

1. **Chủ dự án** tạo issue theo mẫu Ticket hoặc Bug nếu muốn theo dõi trên GitHub. Dùng tiêu đề như `[T06] Kiểm tra chuyển pha boss khi chạm ngưỡng HP`. Số issue GitHub có thể khác số ticket. Có thể tạo milestone P0–P6, không cần đặt ngày.
2. **Orchestrator** đối chiếu plan, bảng routing và `docs/IMPLEMENTATION-STATUS.md`. Khi bắt đầu triển khai mới tạo checkpoint từ mẫu nếu chưa có. Giữ tối đa một IN_PROGRESS và một REVIEW. Đề xuất nhánh `feat/t06-boss-phase` hoặc `fix/t07-reward-retry`. Chỉ thao tác Git trong phạm vi được giao.
3. **Agent phụ trách** sửa trong phạm vi và trả diff, test, bằng chứng. **QA** đối chiếu hồi quy. **Reviewer** chỉ đọc. **Orchestrator** tích hợp và chạy lại. Khi được phép commit, dùng ví dụ `fix(core): T07 prevent duplicate rewards`.
4. **PR** dùng mẫu có sẵn, ghi `Refs #42` khi còn thiếu máy, người thử hoặc quyết định. Chỉ dùng `Closes #42` khi merge thực sự đủ để đóng issue. PR kỹ thuật có thể được tích hợp trong phase mà ticket vẫn còn BLOCKED. Không chuyển phase sớm.
5. **Chủ dự án** kiểm tra diff, đặc biệt `.github/`, dependency, token và thay đổi mức CI. So SHA của PR mới nhất với run tương ứng. GitHub có thể chạy trên commit merge tạm. Sau squash, ghi riêng SHA trên main và run mới. Nếu code thay đổi, kiểm lại bằng chứng bị ảnh hưởng.
6. **Orchestrator** ghi kết quả và quyết định vào checkpoint. Dùng PASS, FAIL, NOT_RUN hoặc BLOCKED kèm lý do. Chỉ cập nhật DONE khi đủ tiêu chí. Không tự đăng issue, push, merge hoặc phát hành.

~~~sh
gh pr checks 42
gh run list --branch main --workflow ci.yml --limit 5
gh run view RUN_ID --log-failed
~~~

Thay `42` bằng số PR và `RUN_ID` bằng ID thực. Không dán log thô hoặc dữ liệu học sinh vào issue.

## 4. Hợp đồng CI theo ticket

`.github/ci-stage` chứa **một từ**. Orchestrator nâng mức cùng PR triển khai tính năng. Mức sau cộng dồn kiểm tra trước. Đây là quy ước triển khai cho v3. Dùng plan và checkpoint để quyết định tiến độ thực tế. CI không tự đọc trạng thái DONE.

| Bắt đầu | Giá trị | Phần cần cung cấp thêm ở gốc repo |
|---|---|---|
| Trước T01 | `docs` | File chuẩn, 10 agent đúng tên, 28 dòng ticket đúng thứ tự và đầu mối hợp lệ. Chặn manifest, lockfile và thư mục mã theo cấu trúc plan. |
| T01 | `web` | Khóa Node và npm. Có `dev`, `typecheck`, `lint`, `test`, `build:web`. Vitest chạy một lần. Web xuất `apps/game/dist/index.html`. |
| T04 | `content` | `validate:content` kiểm schema, trùng ID, tham chiếu sai, nhánh và ngõ cụt. Dùng fixture lỗi để chứng minh có thể thất bại. |
| T06 | `balance` | `test:balance` chạy 6 cặp × 10.000 seed × 2 điều kiện, cùng seed cho hai nhánh. Báo tỷ lệ, chênh lệch và seed tái hiện theo mục 05. |
| T11 | `e2e` | `test:e2e` dùng Playwright Chromium. Tự khởi động web cục bộ, thử bỏ qua tiếng Anh, thua, hồi, mở lại và nhận thưởng một lần. |
| T20 | `candidate` | `verify:release` kiểm đúng gói phát hành, C1–C3, 22 ngày, 120 câu gồm 24 câu nghe, trạng thái duyệt, manifest tài sản và ghi công. Chặn draft, ID sai và quyền còn thiếu. |

**T01.** Chọn bản vá Node 24 tương thích còn được hỗ trợ, ghi chính xác `x.y.z` vào `.node-version` thay giá trị khởi đầu `24`. Ghi `packageManager` dạng `npm@x.y.z` theo npm đi kèm bản Node đó trong `package.json`. Dùng một `package-lock.json` ở gốc và khai báo workspace theo cấu trúc thực. Cấu hình build dọn đầu ra cũ trong phạm vi của nó. Không tạo script rỗng, lệnh luôn thành công hoặc dùng `--if-present` cho kiểm tra bắt buộc.

**Chạy lại tại máy.** Kiểm tra phiên bản bằng `node -v` và `npm -v`. Đọc thay đổi manifest và script trước khi chạy. Từ `web`, lệnh dưới thực hiện `npm ci`, thay cây `node_modules` bằng bản cài sạch và chạy kiểm tra theo bảng, trừ server `dev`. Chạy trên macOS hoặc Linux trong bản làm việc đáng tin cậy. Từ `e2e` cài Chromium tại máy bằng `./node_modules/.bin/playwright install chromium` sau lần cài dependency đầu tiên. Runner Linux tự cài Chromium và thư viện hệ thống.

~~~sh
node .github/scripts/ci.mjs
~~~

**Đóng gói tại máy.** Từ mức web, dùng Python 3.11+ trong bản làm việc sạch. Script chỉ đọc `apps/game/dist` và yêu cầu `delivery/` chưa tồn tại. Nếu có bản cũ cần giữ, chuyển nó sang nơi lưu riêng trước. CI kiểm đóng gói cả trên PR, chỉ upload ở push hoặc lần chạy thủ công trên main.

~~~sh
python3 .github/scripts/package_web.py
(cd delivery && shasum -a 256 -c web.zip.sha256)
~~~

**Giới hạn.** Script chặn một số tên nhạy cảm, file ẩn, symlink và source map. Nó không phát hiện mọi bí mật trong JS, JSON hoặc ảnh. Kiểm tra cả cấu hình Vite, tài sản nhúng, quyền nội bộ và danh sách file trong ZIP. Không đặt secret trong biến gửi xuống trình duyệt. Mức CI chỉ kiểm lệnh thực sự trả về mã thoát phù hợp. Reviewer phải đọc nội dung lệnh và test.

### Nghiệm thu ngoài CI

| Mốc | Bằng chứng bắt buộc cần giữ riêng |
|---|---|
| P0 · T02–T03 | Cảnh thật, âm thanh sau thao tác, lưu và mở lại offline. Tách trình duyệt, giả lập và máy Android/iOS thật. |
| P1 · T05–T07 | Replay 100 lượt, ×1/×2/tắt animation, thử lặp lệnh 100 lần. Đối chiếu bảng mô phỏng với mục 05. |
| P2 · T08–T12 | Chơi đủ C3, ba nhánh D8, D9, boss D10, 24 câu gồm 4 câu nghe. Đánh giá 5–8 người thật trước P3. |
| P3 · T13–T16 | 12 màn, ngoại hình, trang bị, bạn đồng hành và kinh tế. Ghi các fixture phải thử lại sau P4. |
| P4 · T17–T20 | Duyệt học liệu và quyền sử dụng, lịch ôn 1/3/7/14 ngày. Chạy lại T16 với dữ liệu thật của game. |
| P5 · T21–T24 | QA01–QA12, offline, migration, rollback, hiệu năng, trợ năng và thử kín mục tiêu 20–30 người. |
| P6 · T25–T28 | Quyết định dữ liệu và quyền, đồng bộ hai thiết bị, khôi phục, thanh toán sandbox hoặc ghi hoãn. Chủ dự án chốt phạm vi mở. |

## 5. Nhận bản web nội bộ

Sau T01, vào **Actions → MKT CI and delivery → run thành công trên main → Artifacts**. Tải `web-<sha>-<lần chạy>` trong vòng 3 ngày. Giải nén lớp artifact để có `web.zip` và `web.zip.sha256`. Đối chiếu commit và chạy trong thư mục vừa giải nén.

~~~sh
shasum -a 256 -c web.zip.sha256
unzip -l web.zip
unzip web.zip -d web-review
python3 -m http.server 4173 --bind 127.0.0.1 --directory web-review
~~~

Chỉ tiếp tục khi checksum đúng và danh sách file hợp lệ. Mở [bản thử cục bộ](http://127.0.0.1:4173/) và dừng bằng Ctrl+C. Trên Linux có thể dùng `sha256sum -c web.zip.sha256`. Server này phục vụ tệp tĩnh để thử nhanh. Dùng môi trường riêng nếu cần HTTPS hoặc xử lý route phía server. Checksum giúp phát hiện hỏng file, không chứng minh nguồn gốc độc lập.

Quyền tải phụ thuộc quyền đọc repo. Nếu định đổi repo sang public, rà lại cả lịch sử Git, run, log và artifact cũ trước khi đổi. Muốn giữ bằng chứng lâu hơn, lưu SHA, ID run, checksum và báo cáo đã lọc trong checkpoint. Giữ bản ứng viên được duyệt ở nơi riêng có kiểm soát truy cập.

## 6. Build mobile theo yêu cầu

Tại T03, `mkt-platform` xác định đường dẫn Capacitor, JDK, SDK, Gradle wrapper, Xcode, workspace và scheme thật. Orchestrator thêm hai script gốc sau khi đã thử ở máy phát triển.

| Lệnh sau `npm run build:web` | Hợp đồng của script |
|---|---|
| `npm run ci:android` | Đồng bộ Capacitor Android, dùng Gradle wrapper build debug, kiểm APK đầu ra. Không dùng khóa production. |
| `npm run ci:ios` | Đồng bộ Capacitor iOS, chạy xcodebuild cho Simulator với ký phân phối tắt, kiểm .app. Không tạo IPA phân phối. |

1. Đối chiếu phiên bản công cụ trên runner `ubuntu-24.04` và `macos-15` với T03. Bổ sung bước cài hoặc chọn phiên bản nếu runner thiếu. Không tự thay SDK toàn máy của chủ dự án.
2. Sau khi chủ dự án đồng ý chi phí, đặt `MKT_ENABLE_MOBILE=true`. Chọn **Actions → MKT mobile smoke → Run workflow → main**, chọn một nền tảng. Kiểm tra SHA, runner và kết quả biên dịch. Tắt biến khi không cần.
3. Bước kiểm tra đầu chạy Linux trước khi cấp runner build. Thiếu biến, nhánh sai hoặc thiếu script sẽ báo lỗi. Workflow chỉ ghi kết quả biên dịch, không tải APK/IPA lên store và không lưu gói native. Ghi thử máy thật vào checkpoint riêng.

## 7. Tạo bản nháp có kiểm soát

Mặc định chỉ có artifact. Khi chủ dự án cần giữ một bản ứng viên web từ T20, dùng cùng workflow với CI.

1. Xác nhận `candidate`, kiểm tra commit trên main, quyền tài sản, kết quả `verify:release` và phạm vi lưu nội bộ. Sao chép đủ 40 ký tự SHA của commit đã rà soát. Chủ dự án bật `MKT_ENABLE_DRAFT=true`.
2. Chọn **Actions → MKT CI and delivery → Run workflow → main**. Để trống `draft_sha` để chỉ chạy CI và tạo artifact. Muốn tạo nháp, nhập chính xác SHA trên. Chọn sai nhánh, sai SHA, thiếu biến hoặc sai mức sẽ làm yêu cầu tạo nháp thất bại.
3. CI chạy lại, build và đóng gói. Job `MKT / Draft only` lấy artifact cùng run, kiểm digest và checksum. Job này không checkout hay chạy mã dự án. Nó dùng `contents: write` để gọi `gh release create --draft` với tên `mkt-rc-<run_id>-<attempt>`. Các job còn lại dùng `contents: read`.
4. Mở **Releases**, xác nhận trạng thái Draft, SHA, hai file đính kèm và run. Tắt biến. Nếu upload gián đoạn, kiểm tra bản nháp dở trước khi chạy lại. Không bấm Publish để thử. Việc chạy lại toàn bộ có thể tạo một nháp mới.
5. Ghi kết quả kiểm thử, quyết định và người cho phép. Tại T28 mới chốt môi trường đích, quyền truy cập, cách ký, kênh thử, tỷ lệ mở và phương án phục hồi. Bổ sung workflow deploy riêng sau khi chọn hạ tầng. Không cấp quyền production cho job build hiện tại.

**Điểm kiểm soát.** Trước mỗi lần phân phối, ghi rõ SHA, checksum, phiên bản gói nội dung và schema save, nhóm được nhận, QA còn thiếu, người quyết định, bản tốt gần nhất và điều kiện dừng. Giữ bản nháp ở trạng thái nội bộ khi còn thiếu bằng chứng.

## 8. Khi CI lỗi hoặc cần quay lui

| Dấu hiệu | Xử lý |
|---|---|
| Không thấy workflow | Kiểm tra `.github/workflows` nằm ở gốc, nhánh mặc định, quyền Actions và chính sách tổ chức. Nút chạy tay cần workflow đã có trên nhánh mặc định. |
| PR đợi check mãi | Kiểm tra đúng nhánh đích, tên job, workflow được bật và lần chạy mới nhất. Không đặt job thủ công làm bắt buộc. |
| `docs` từ chối mã nguồn | Hoàn thành hợp đồng T01 và đổi sang `web` trong cùng PR. |
| `npm ci` lỗi | So phiên bản Node/npm và diff manifest, lockfile. Sửa nguồn lệch trong nhánh, cài sạch lại. Không xóa lockfile để né lỗi. |
| PR báo hạ mức CI | So `.github/ci-stage` với main. Khi cần thay thế một bước, rà rủi ro và bổ sung kiểm tra tương đương trước. |
| Build đúng ở máy nhưng lỗi trên runner | So chữ hoa/thường của đường dẫn, phiên bản Node/SDK, quyền thực thi Gradle wrapper và log bước lỗi đầu tiên. |
| Artifact mất hoặc hết hạn | Xem SHA và run. Chạy lại CI có kiểm soát trên bản tin cậy. Ghi checksum mới và kiểm lại trước khi dùng. |
| Lỗi draft hoặc mobile | Kiểm biến repo, ref, SHA, script và chính sách token. Không tăng quyền toàn repo hay dán PAT vào YAML. |
| Lộ khóa hoặc dữ liệu thật | Ngừng phân phối, thu hồi và xoay khóa nếu có. Giới hạn truy cập, báo riêng chủ dự án, kiểm log, artifact và lịch sử. Thống nhất cách làm sạch trước khi sửa lịch sử. |

**Quay lui.** Ngừng gửi bản lỗi. Ghi SHA ảnh hưởng, phiên bản nội dung và save. Tạo nhánh sửa từ main. Với squash commit, đề xuất `git revert <sha>` trên nhánh đó sau khi được giao quyền. Dùng PR và chạy lại CI, QA bị ảnh hưởng. Nếu schema mới đã ghi dữ liệu, thử khôi phục trên bản sao và xác nhận phiên bản cũ đọc được. Nếu không tương thích, tạo bản sửa tương thích và giữ nguyên schema hiện tại. Giữ hai snapshot tốt, không xóa gói đang phục vụ một lượt chơi. Ghi SHA thay thế, kiểm tra và quyết định mở lại.

## 9. Prompt bàn giao cho Orchestrator

~~~text
Đọc CLAUDE.md, docs/GITHUB-CICD.md, routing, plan và checkpoint nếu có.
Đối chiếu repo với ticket hợp lệ đầu tiên. Báo rõ đang ở mức CI nào.
Khi được giao triển khai T01, khóa Node/npm, chuẩn hóa workspace và
lockfile, bổ sung các script thật, đổi mức sang web trong cùng thay đổi.
Chạy kiểm tra cục bộ và kiểm đóng gói trên bản sạch. Đề xuất nội dung PR
theo mẫu, ghi bằng chứng, phần chưa chạy và cách quay lui. Tách kết quả
tại máy khỏi GitHub. Không thay trạng thái ticket dựa riêng vào CI.
Không tự tạo repo từ xa, commit, push, mở PR, merge, đổi Settings,
bật biến, chạy workflow từ xa, tạo release hoặc triển khai.
~~~

## 10. Tài liệu chính thức

- [Bảo vệ nhánh theo gói GitHub](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches) và [quy tắc môi trường triển khai](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)
- [Quyền token và an toàn workflow](https://docs.github.com/en/actions/reference/security/secure-use) và [chạy workflow thủ công](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)
- [Hạn mức và chi phí GitHub Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions) và [tạo bản nháp bằng GitHub CLI](https://cli.github.com/manual/gh_release_create)
- [checkout](https://github.com/actions/checkout), [setup-node](https://github.com/actions/setup-node), [upload-artifact](https://github.com/actions/upload-artifact) và [download-artifact](https://github.com/actions/download-artifact)

Khi đổi workflow, kiểm lại đầu vào từng action tại đúng SHA, chạy `actionlint .github/workflows/*.yml` nếu có công cụ và xem kết quả thật trên GitHub. Tài liệu này mô tả cấu hình đi kèm. Tình trạng đã chạy trên repo phải được xác minh qua từng run.
