# Mai Kiểm Tra! · Autopilot v4 trên macOS

Chạy từ Terminal trên máy cá nhân. Chỉ chạy một bản sao dự án. Lệnh `start` hoặc `run` dùng hạn mức Claude, commit mã, push các nhánh riêng và mở PR công khai ở `thanhvd/mai-kiem-tra`. Không tự merge, deploy hoặc ký ứng dụng. `check` chỉ kiểm tra môi trường, không khởi động mô hình.

## Lần đầu từ nhánh tích hợp

Dùng bản clone riêng để LaunchAgent có thể đọc thư mục khi không mở Terminal. Không đặt nó trong Downloads hoặc Documents nếu macOS chặn quyền truy cập nền. Đoạn sau chỉ dành cho thư mục đích chưa tồn tại. Phiên v3 cũ chưa có commit T01 có thể bắt đầu lại từ T01. Giữ nguyên bản làm việc cũ. Không chuyển checkpoint giữa các clone.

~~~sh
mkdir -p "$HOME/Projects" &&
git clone --branch chore/openspec-autopilot-v3 https://github.com/thanhvd/mai-kiem-tra.git "$HOME/Projects/mai-kiem-tra-auto" &&
cd "$HOME/Projects/mai-kiem-tra-auto" &&
git config --local credential.https://github.com.helper '!gh auth git-credential' &&
python3 automation/mkt.py check
~~~

Cần Python 3.11+, Git có tên và email tác giả, Node 24, npm, OpenSpec 2.4.1, GitHub CLI và Claude Code. Nên dùng email noreply cho commit public. Khi cần, đăng nhập bằng `gh auth login` và `claude auth login`. Kiểm tra lại bằng `gh auth status` và `claude auth status --text`. Nếu đã tích hợp vào main, dùng `--start-ref main` với cả check và start lần đầu khi clone từ main.

## Khởi động và theo dõi

Ở mỗi cửa sổ Terminal mới, vào `cd "$HOME/Projects/mai-kiem-tra-auto"` trước.

| Lệnh | Tác dụng |
|---|---|
| `python3 automation/mkt.py check` | Kiểm Git, auth, quyền đọc repo, workflow, OpenSpec và kết nối npm. Cần kết nối mạng. |
| `python3 automation/mkt.py start` | Đăng ký LaunchAgent người dùng rồi chạy nền. Có thể đóng Terminal. |
| `python3 automation/mkt.py run` | Chạy trong Terminal thay cho start. Ctrl+C dừng có chủ đích. |
| `python3 automation/mkt.py status` | Đọc heartbeat, khóa hệ điều hành, ticket, bước, lần thử kế và PR cuối nếu có. |
| `python3 automation/mkt.py logs` | Xem thao tác Claude và log giám sát theo thời gian thực. Ctrl+C chỉ thoát lệnh xem log. |
| `python3 automation/mkt.py stop` | Dừng v4 và giữ tiến độ. Chờ status xác nhận worker đã nhả khóa trước khi chuyển nhánh. |
| `python3 automation/mkt.py start --retry-blocked` | Sau khi đợt trước kết thúc, xử lý lại các ticket còn chặn hoặc CI thất bại. |
| `python3 automation/mkt.py uninstall` | Dừng và gỡ LaunchAgent của bản clone này. Giữ repo, log và checkpoint. |

Mặc định có PR tích lũy theo ticket, 3 lượt sửa CI, thời gian chờ CI 50 phút mỗi lượt. Muốn dùng chung một PR, chọn `start --single-pr` từ đầu. Không sửa code thủ công ở thư mục này khi worker đang chạy. Dùng `start` để chạy tiếp sau stop. Không chạy song song worker v3, lệnh nohup cũ hoặc một bản clone khác.

## Cách phân biệt đang chạy và bị gián đoạn

- `RUNNING` có heartbeat mỗi 60 giây. Dòng này xác nhận supervisor hoạt động. Xem thêm thao tác worker trong logs. Các bước đọc, sửa, gọi agent và một số nhóm lệnh được ghi tên, không ghi nguyên prompt hay tham số. Khi Claude im lặng 45 phút hoặc một phiên vượt 3 giờ, supervisor có thể thử lại tối đa 2 lần.
- `WAIT` là đang chờ. Với lỗi mạng tạm thời, thử tối đa 8 lượt từ 30 giây đến 15 phút mỗi lần. Với giới hạn Claude, nếu có mốc reset hợp lệ thì chờ đến sau mốc đó 90 giây, nếu thiếu thì chờ 30–60 phút, tối đa 8 lượt. Worker chết do tín hiệu có tối đa 3 lượt phục hồi. Nếu hết thời gian chờ CI có tối đa 2 lượt kiểm tra tiếp. Giới hạn được tính theo ticket, bước, SHA và loại lỗi.
- `PAUSED` là cần kiểm tra, chẳng hạn lỗi xác thực, Git khác checkpoint, CI bất thường, thiếu quyền hoặc đã hết lượt thử. Xem `.git/mkt-auto/runner.log`, `last-error.log` nếu có và `service.log`. Sau khi xử lý nguyên nhân, chạy `start`. Không công khai các file log này.
- `INTERRUPTED` là phiên trước không còn giữ khóa dù heartbeat cũ ghi đang chạy. `WORKER_ONLY` nghĩa là worker đang chạy riêng. Tránh khởi động thêm. `DONE` xác nhận đã kết thúc đợt, vẫn phải đối chiếu mục BLOCKED, kết quả CI và `docs/FINAL-REVIEW.md` trước nghiệm thu.

## Hoạt động nền và giới hạn

`start` tạo một plist có tiền tố `com.thanhvd.mkt.` trong `~/Library/LaunchAgents`. Dịch vụ dùng đường dẫn công cụ trên máy lúc đăng ký, không sao chép token hoặc biến proxy từ Terminal vào plist. LaunchAgent có thể chạy lại khi đăng nhập nếu đợt trước bị gián đoạn. Việc dừng chủ động, kết thúc hoặc tạm dừng vì lỗi cần xử lý sẽ tắt tự chạy. Sau khi đổi phiên bản Node hoặc Python, dùng `uninstall` rồi `start` để cập nhật đường dẫn.

Khi phụ thuộc vào VPN, proxy riêng hoặc biến môi trường xác thực chỉ có ở Terminal, dùng `run`. Mã 403 cần rà quyền, registry và proxy. Không suy diễn rằng mọi lỗi 403 là mất mạng. Không tự tắt proxy hoặc thay cấu hình toàn máy. Giữ máy mở và có mạng. Caffeinate hỗ trợ chống ngủ khi nhàn rỗi, không đảm bảo chạy khi gập nắp, tắt máy hoặc đăng xuất.

Checkpoint vẫn dùng `.git/mkt-auto/github-v3.json` để tương thích cùng clone, branch và HEAD. Việc phục hồi có thể chạy lại phần dở của một ticket và tiêu tốn thêm hạn mức. Không sửa tay SHA hoặc xóa checkpoint để ép chạy. Xem [quy trình OpenSpec](OPENSPEC.md) về điều kiện đồng bộ, lưu trữ và quyền của từng agent.

## Cập nhật bộ chạy khi đang có checkpoint

Nếu một đợt đã dừng sau push và trước khi ghi kết quả CI, giữ nguyên nhánh và HEAD. Khi PR có SHA cũ, bản vá này đối chiếu nhánh trên origin và đọc lại đúng số PR trong tối đa 59 giây chờ cộng thời gian mạng. PR đóng, sai repo, thiếu dấu nhận diện hoặc nhánh remote có thay đổi khác sẽ bị chặn.

Chờ status báo cả hai khóa đều rảnh. Chạy ở gốc bản clone có checkpoint. Dùng thư mục .git riêng của clone thường, không dùng chuỗi dưới cho linked worktree. Kiểm tra nguồn cập nhật trước khi chạy script, không đưa file điều khiển vào commit game.

~~~sh
git fetch origin chore/openspec-autopilot-v3 &&
mkdir -p .git/mkt-auto/runner &&
git archive FETCH_HEAD automation | tar -xf - -C .git/mkt-auto/runner
python3 .git/mkt-auto/runner/automation/mkt.py check
python3 .git/mkt-auto/runner/automation/mkt.py start
~~~

Dùng cùng đường dẫn bộ chạy đã cập nhật cho mọi lệnh tiếp theo. Không đổi nhánh game, không xóa checkpoint và không chạy lại từ T01 khi đã có PR.
