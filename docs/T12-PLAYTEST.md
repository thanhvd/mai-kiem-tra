# T12 · Thử chương 3 với người mới

Dùng để lấy bằng chứng T12-A và T12-B. Cần 5–8 người lớn chưa từng chơi hay xem game này. Kết quả do agent hoặc test tự chơi không được tính.

## Trước buổi thử

- Mời người có mức tiếng Anh khác nhau, trong đó có người không thích làm bài và người quen chơi RPG. Không mời người dưới 18 tuổi ở đợt này.
- Xem các quyết định 14, 16, 18, 20 và 22 trong `IMPLEMENTATION-STATUS.md`. Chưa có tệp giọng đọc thì câu nghe hiện lời thoại để đọc.
- Dùng Chrome trên máy tính. Trình duyệt khác chưa thử, và có thể không cho hai thẻ riêng tư thấy cùng số liệu.
- Commit hết thay đổi, rồi `npm run trial` để dựng bản thử và mở ở `http://127.0.0.1:4180`. Bản thử chơi giống bản thường, chỉ ghi thêm số liệu trong trình duyệt và không gửi đi đâu.
- Trong một cửa sổ ẩn danh mới, bấm chơi vài bước rồi mở `http://127.0.0.1:4180/#trial` để xem mã bản dựng. Cửa sổ thường có thể còn giữ bản cũ. Mã có đuôi `-dirty` là còn thay đổi chưa commit, công cụ sẽ không nhận.
- Cả nhóm chơi một bản. Các buổi sau mở lại bằng `npm run preview:trial --workspace @mkt/game`, lệnh này không dựng lại. Đừng chạy `npm run test:e2e` hoặc CI tại máy giữa đợt, vì chúng dựng đè bản thử.
- Tạo thư mục `playtest-data/<tên>/logs`. Git bỏ qua `playtest-data`. Công cụ từ chối thư mục khác trong repo.

## Với mỗi người

1. Nói: "Mình đang thử game, không thử bạn. Mình ghi lại bạn bấm gì và nói gì, không ghi tên. Game lưu số liệu trên máy này, cuối buổi bạn xem rồi quyết định có đưa cho mình không. Bạn dừng lúc nào cũng được." Chỉ làm tiếp khi họ đồng ý. Không thu hình, thu tiếng.
2. Đóng hết cửa sổ ẩn danh cũ, mở một cửa sổ ẩn danh mới, thu hẹp gần bằng điện thoại, vào địa chỉ trên. Chỉ mở một thẻ game. Cửa sổ mới giúp người sau không thấy bản lưu của người trước.
3. Nói đúng một câu: **"Bạn hãy tìm hộp bút, chơi theo cách bạn thích."** Không nhắc tới bỏ qua, tiếng Anh, Tự đi hay cách thắng.
4. Ngồi im và ghi lại họ bấm gì, dừng ở đâu, nói gì. Nếu họ hỏi, đáp "Bạn nghĩ sao thì thử vậy". Nếu buộc phải chỉ nút trước khi họ sang ngày 2, ghi `gotDirectHelp: true`. Nếu lỡ nói câu hỏi bỏ qua được hoặc mách cách thắng, ở bất kỳ lúc nào trước khi hỏi xong, ghi `heardRules: true`.
5. Khi lượt đầu kết thúc, nói: "Phần cần thử đã xong. Bạn muốn dừng hay làm gì tiếp cũng được." Rồi im lặng. Họ tự bắt đầu lượt mới, kể cả để đổi bạn hoặc kỹ năng, thì ghi `choseReplay: true`. Chỉ nói muốn chơi mà không bấm thì ghi `false`. Họ dừng hẳn giữa lượt đầu thì ghi `firstRun: "unfinished"` và `choseReplay: false`. Họ bấm "Bỏ lượt" rồi tự bắt đầu lượt khác thì ghi `unfinished` và `true`.
6. Hỏi ba câu theo thứ tự, không gợi ý đáp án:
   - "Bạn đã chọn những gì, vì sao?"
   - "Làm sao để thắng? Vì sao lượt đầu thắng, thua hoặc bạn dừng lại?"
   - "Nếu chơi lại, bạn muốn làm khác điều gì?"
7. Nếu họ chưa tự nhắc tới tiếng Anh, hỏi: "Mấy câu tiếng Anh trong game là thế nào?"
8. Mở thẻ mới trong cùng cửa sổ, vào `http://127.0.0.1:4180/#trial`. Cho họ xem, họ đồng ý thì chọn đúng mã, tải tệp rồi chuyển hẳn từ Downloads vào `logs`. Không đồng ý thì bỏ qua bước này, phiếu vẫn dùng được.
9. Đóng cửa sổ ẩn danh. Số liệu trong trình duyệt mất theo.

Ai rút lại đồng ý thì xóa cả dòng phiếu và tệp của họ, rồi mời người khác.

## Phiếu ghi

Lưu thành `playtest-data/<tên>/observations.json`, xếp theo thứ tự chơi. `build` chép từ trang `#trial`.

```json
{
  "version": 1,
  "dataKind": "real",
  "build": "chép mã bản dựng vào đây",
  "participants": [
    {
      "code": "P1",
      "isAdult": true,
      "hasAgreed": true,
      "isFirstTime": true,
      "englishLevel": null,
      "background": null,
      "reachedNextDay": null,
      "gotDirectHelp": null,
      "heardRules": null,
      "englishBelief": null,
      "namedCause": null,
      "firstRun": null,
      "choseReplay": null,
      "notes": ""
    }
  ]
}
```

| Trường | Ghi thế nào |
|---|---|
| `englishLevel` | `low`, `medium`, `high` theo lời họ tự nhận, `not_told` khi họ không muốn nói |
| `background` | `rpg_player`, `dislikes_exercises`, `other` |
| `reachedNextDay` | Đã sang ngày 2 |
| `gotDirectHelp` | Có người chỉ phải bấm gì trước khi sang ngày 2 |
| `heardRules` | Có người làm lộ chuyện bỏ qua câu hỏi hoặc cách thắng. Người này không được tính là đã tự hiểu |
| `englishBelief` | `optional` khi họ nói bỏ qua được, `mandatory` khi tưởng phải làm mới đi tiếp hoặc mới thắng, `unsure` khi không rõ |
| `namedCause` | Nêu được một nguyên nhân có thật, ví dụ giáp ở trang hai, hết lượt, kỹ năng, bạn đi cùng, sữa. "Do xui" không tính |
| `firstRun` | `won`, `lost`, `unfinished` |
| `choseReplay` | Theo bước 5 |
| `notes` | Bắt buộc. Thao tác đáng chú ý và lý do chọn. Không ghi tên, tuổi, trường, nơi làm việc |

Chưa thấy hoặc chưa hỏi thì để `null`. Đừng đoán.

## Tổng hợp

`npm run playtest -- playtest-data/<tên>`

| Mã thoát | Nghĩa |
|---|---|
| 0 | Đủ số liệu cho cổng P2. Chủ dự án vẫn là người quyết định |
| 2 | Cổng P2 chưa đạt, có nêu lý do và hướng sửa |
| 1 | Tệp sai hoặc thiếu |

- **T12-A** xét năm người chơi lần đầu đầu tiên: ít nhất 4/5 tự vào ngày kế, 4/5 hiểu lựa chọn và nguyên nhân, 3/5 tự chơi lại. Người thứ 6 đến 8 được báo cạnh đó, không thay người trong nhóm năm. Cả nhóm dưới mốc thì báo cáo có dòng "Chú ý" để chủ dự án cân nhắc.
- **T12-B** giữ cổng khi chưa đủ 5 người, có ô `null` hoặc `notes` trống, hoặc có bất kỳ ai tưởng buộc phải làm bài. Như vậy chặt hơn mốc 4/5 của mục 11, vì mục 10 yêu cầu hoãn khi có hiểu nhầm này.
- Phiếu khác với số liệu game, tệp bị mất đoạn, hai người chung nguồn số liệu, hay mã bản dựng không rõ, thì cổng cũng giữ cho đến khi xem lại. Người không đưa tệp vẫn được tính, báo cáo nêu mã của họ.
- Công cụ không biết phiếu ghi `real` có đúng là người thật không. Người quan sát chịu trách nhiệm về điều này.

Báo cáo nêu việc làm tiếp:

- **Dưới mốc, hoặc có người tưởng buộc phải làm bài:** sửa trong P2, dựng bản mới, mời nhóm mới. Người đã chơi không còn là người chơi lần đầu.
- **Thiếu người:** mời thêm trên cùng bản dựng và ghi nối vào phiếu cũ.
- **Phiếu hoặc tệp có vấn đề:** sửa theo đúng ghi chép. Ô không bổ sung được thì để `null` và hỏi chủ dự án.

## Đưa vào hồ sơ

Chỉ chép phần lệnh in ra, gồm cả dòng "Chú ý" và kết luận, kèm vài nhận xét chung đã bỏ chi tiết nhận dạng, vào mục T12 của `IMPLEMENTATION-STATUS.md`. Repo đang công khai, nên phiếu và tệp số liệu ở lại trên máy. Xóa chúng khi đã chốt kết quả, kể cả bản còn trong Downloads.
