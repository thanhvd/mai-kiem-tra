# Mai Kiểm Tra! · Quy trình OpenSpec và Autopilot v3

[Plan](Mai-Kiem-Tra-Plan.md) xác định sản phẩm. [Ma trận](OPENSPEC-MATRIX.md) ánh xạ T01–T28 với 18 nhóm chức năng và 56 scenario. [Routing](MKT-ROUTING.md) chỉ định đầu mối. Đây là đợt chuyển đổi tài liệu trước triển khai. Việc có đủ change chưa chứng minh game đã hoàn thành.

## Khi làm một ticket

1. Tìm ID trong `openspec/mkt-map.json`. Đọc đúng `openspec/changes/<tên>/proposal.md`, `design.md`, `tasks.md` và `specs/<capability>/spec.md`. Đọc yêu cầu hiện hành ở `openspec/specs` nếu có. Khi đã archive, hồ sơ nằm ở `openspec/changes/archive/<ngày>-<tên>`.
2. Lập test theo hai mã scenario, đối chiếu mục trong plan và QA liên quan. Dùng đúng ID trong tên test hoặc biên bản. Ghi rõ từng ca bị chặn. Chỉ đánh dấu task sau khi có bằng chứng. Vẫn giữ nguyên bản chụp và tên trong plan.
3. Ghi kết quả vào `docs/IMPLEMENTATION-STATUS.md`. Ghi cụ thể lệnh hoặc thao tác và kết quả từng mã. Giữ riêng bằng chứng chưa phù hợp công khai. Dùng dữ liệu giả cho test. Không đăng thông tin học sinh, giọng nói, khóa hay log thô.
4. Chạy các lệnh sau ở gốc dự án. Lệnh cuối chạy cả OpenSpec và CI có hiệu lực tại mức hiện tại.

~~~sh
openspec status --change t01-project-bootstrap
openspec validate --all --strict --no-interactive
python3 .github/scripts/check_specs.py
node .github/scripts/ci.mjs
~~~

Kiểm tra tự động xác nhận cấu trúc, mã và liên kết. Reviewer đối chiếu hành vi thực tế với điều kiện THEN. Không tự tích ô khi chỉ có kết quả kiểm tra cú pháp.

## Chạy tự động

Yêu cầu Git, gh, Claude Code đã đăng nhập, Python 3.11+, Node 24 và OpenSpec 2.4.1. Dùng bản làm việc sạch và riêng. Giữ thư mục này cho tiến trình, vì nó stage toàn bộ thay đổi không bị bỏ qua. Chỉ dùng nhánh xuất phát đã kiểm tra. Không chạy trên thay đổi từ fork lạ. Không truyền token qua dòng lệnh. Repo public cần xác nhận đúng tên bằng tham số. Script sẽ đẩy mã và tài liệu công khai, không tự merge hoặc phát hành.

~~~sh
python3 automation/mkt-auto.py --public-repo thanhvd/mai-kiem-tra --start-ref chore/openspec-autopilot-v3 --check
python3 automation/mkt-auto.py --public-repo thanhvd/mai-kiem-tra --start-ref chore/openspec-autopilot-v3
~~~

Khi PR tích hợp chưa merge, bắt đầu từ nhánh làm việc riêng có HEAD trùng nhánh tích hợp đã push. PR tính năng chứa cả phần tích hợp, so với main để chạy workflow hiện có. Sau khi đã merge tích hợp, bỏ `--start-ref` nếu tạo đợt mới từ main. Không chạy hai bản cùng lúc. Mỗi ticket tạo PR tích lũy, PR cuối là nơi review tổng thể. Không merge các PR giữa chừng. Có thể chọn `--single-pr` ngay từ đầu và giữ tùy chọn đó khi chạy lại.

## Kiểm soát chất lượng và lưu trữ

- Python xác minh SHA, branch, PR và job MKT / CI. Tối đa ba lần sửa mặc định. Không có bản sửa mới thì ghi nhận kết quả hiện tại. Mốc có lỗi cần được kiểm lại khi tổng hợp.
- Chỉ đổi trạng thái DONE sau khi đã đối chiếu hai mã, hoàn thành từng task, kiểm thử và review. Agent chỉ được ghi tasks của change đang làm. Bộ điều phối có thể archive tự động một change kỹ thuật khi đủ điều kiện, CI đúng SHA thành công và toàn bộ phụ thuộc đã lưu trữ. Commit đồng bộ được kiểm lại trên cùng PR.
- Nếu phải sửa CI, thiếu phụ thuộc, thiếu quyền hoặc thiếu người thật, ưu tiên giữ change mở để rà lại. Các ticket T03, T12, T20, T22–T28 cần bằng chứng thủ công. T27 có thể ghi nhận quyết định hoãn và giữ cửa hàng tắt.
- Khi đã có quyết định, trên nhánh tích hợp sạch kiểm tra bằng chứng, đánh dấu các task đạt, chạy `openspec archive <tên-change> --yes` cho từng change đủ điều kiện theo thứ tự, kiểm lại `python3 .github/scripts/check_specs.py` và diff, cập nhật mục Purpose rồi tạo PR. Không dùng `--skip-specs` hoặc `--no-validate`.
- Một thay đổi đã sync vào spec trên nhánh chỉ có hiệu lực trên main sau khi merge. Khi quay lui, đối chiếu cả spec, delta, trạng thái và mã trên cùng revision. Không tự thay đổi schema save hoặc dữ liệu production.

## Tiếp tục và nghiệm thu

Theo dõi `.git/mkt-auto/progress.log` và `.git/mkt-auto/github-v3.json` trong bản làm việc đang chạy. Dùng lại cùng lệnh nếu mất kết nối, hết hạn mức, máy khởi động lại hoặc CI quá thời gian. Không sửa tay checkpoint. Sau đợt, đọc `docs/FINAL-REVIEW.md`, bảng tiến độ và PR cuối. Dùng `--retry-blocked` để kiểm lại mục chưa đạt. Kiểm chứng riêng những mục có thay đổi sau khi review. Không bật mobile, draft hay phát hành chỉ vì CI đạt.
