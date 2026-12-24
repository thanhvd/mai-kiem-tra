# T03 · Thử trên máy thật

Dùng để lấy bằng chứng T03-A và T03-B. Simulator, máy ảo và Chromium không thay được máy thật. Cần ít nhất một máy Android và một iPhone.

## Chuẩn bị

`npm run build:device` tạo bản web có thêm bảng **Số đo máy thử** ở cuối phần chữ. Bảng này không lưu và không gửi gì. Bản từ `npm run build:web` không chứa bảng.

| Nền tảng | Cần có | Cài lên máy |
|---|---|---|
| Android | JDK 21, Android SDK có platform 37, máy bật gỡ lỗi USB | `npm run build:device`, rồi `JAVA_HOME=<JDK 21> ANDROID_HOME=<SDK> npm run ci:android`. APK nằm ở `apps/game/android/app/build/outputs/apk/debug/app-debug.apk`, cài bằng `adb install -r` |
| iOS | Xcode, iPhone từ iOS 16, tài khoản Apple để ký | `npm run build:device`, `npm run cap -- sync ios`, mở `apps/game/ios/App/App.xcodeproj`, chọn Team rồi Run. Không commit Team ID |
| Simulator iOS | Xcode | `npm run build:device`, `npm run ci:ios`, kéo `apps/game/ios/DerivedData/Build/Products/Debug-iphonesimulator/App.app` vào Simulator |

## Các bước

Làm hết một lượt, sau đó bật tiết kiệm pin và làm lại bước 1 đến 3.

1. Tắt hẳn app rồi mở lại. Bấm giờ từ lúc chạm biểu tượng đến khi thấy Minh. Dòng "Từ mở trang đến có cảnh" không gồm thời gian khởi động app.
2. Chờ 10 giây, ghi dòng "5 giây gần nhất".
3. **T03-A.** Chào Minh 3 lần, sang app khác 30 giây rồi quay lại. Chờ 5 giây, ghi các dòng về quay lại từ nền. Xem Minh, lớp bóng và nút còn đúng không, chào lần nữa và nghe tiếng.
4. Lặp bước 3 với khóa màn hình, một cuộc gọi đến và 5 phút ở nền.
5. **T03-B.** Chào Minh đến khi thấy "Đã lưu trên máy này" và nhớ con số. Bật chế độ máy bay, tắt hẳn app, mở lại. Số lần chào phải giữ nguyên, cảnh và tiếng vẫn chạy. Làm 5 lần.
6. Chào một lần rồi tắt hẳn app thật nhanh, làm 5 lần. Con số nào đã hiện "Đã lưu" thì phải còn.
7. Trên iPhone, thử chụm hai ngón trên cảnh và trên phần chữ, ghi lại phần nào phóng to được.

## Phiếu ghi

Không ghi tên người thử, số máy hoặc số sê-ri.

| Mục | Android | iPhone |
|---|---|---|
| Commit và ngày thử | | |
| Model và phiên bản hệ điều hành | | |
| Mở app đến khi thấy Minh, bấm giờ | | |
| Từ mở trang đến có cảnh (ms) | | |
| FPS và khung lâu nhất, pin thường | | |
| FPS và khung lâu nhất, tiết kiệm pin | | |
| Quay lại đến khung đầu tiên (ms) | | |
| FPS trong 5 giây đầu sau khi quay lại | | |
| Số lần mất ngữ cảnh đồ họa | | |
| Cảnh sau khi quay lại: đúng, đen, đứng hình | | |
| Tiếng sau khi quay lại và sau cuộc gọi | | |
| Mở lại khi mất mạng, số lần đúng trên 5 | | |
| Tắt nhanh sau khi lưu, số lần đúng trên 5 | | |
| Phóng to bằng hai ngón | | |
| Lỗi khác | | |

## Đánh giá

- **T03-A đạt** khi cả hai nền tảng có đủ model, hệ điều hành, FPS, thời gian và trạng thái cảnh sau khi quay lại.
- **T03-B đạt** khi cả hai nền tảng giữ đúng dữ liệu đã báo lưu ở mọi lần.
- **FPS dưới 30** thì tối ưu theo mục 08 của plan trước, sau đó mới xét phương án Godot.
- **SQLite lỗi** thì dùng phương án lưu bằng tệp native ở mục 08.
