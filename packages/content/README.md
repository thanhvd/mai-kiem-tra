# @mkt/content

Nội dung game dạng JSON, schema Zod và bộ kiểm. Kiểu dữ liệu chương do `@mkt/core` định nghĩa. Package này không cấp thưởng và không đổi trạng thái lượt chơi.

```sh
npm run validate:content                     # kiểm packages/content/data
node tools/content/validate.ts <thư-mục>     # kiểm một bản sao
```

Trong code, gọi `loadBundledContent()`. Hàm trả `Result`: nội dung đã kiểm kèm cảnh báo, hoặc danh sách lỗi.

## ID và phiên bản

- ID viết chữ thường, phân cấp bằng dấu chấm, ví dụ `c3.d08.activity.study_lan`. Mọi ID là duy nhất trên toàn bộ dữ liệu, kể cả cờ.
- ID node bắt đầu bằng ID ngày chứa nó. Không đổi hoặc dùng lại ID đã phát hành vì bản lưu và lịch học tham chiếu tới ID.
- `schemaVersion` tăng khi cấu trúc file đổi. `contentVersion` tăng khi nội dung đổi, và phải giống nhau giữa `catalog.json` và các chương.
- `status` là `draft` cho tới khi có người duyệt. Lệnh kiểm chỉ nhắc, chưa chặn bản nháp.

## Node và trạng thái chơi

| `kind` | Lượt chơi đang chờ gì | Đi tiếp |
|---|---|---|
| `story` | Đọc xong lời kể. `variants` khớp đầu tiên thay `textKey`, xét theo cờ trước khi áp dụng `effects` của node | `next` |
| `choice` | Chọn một trong các lựa chọn hợp lệ | `next` của lựa chọn |
| `draw` | Rút một thẻ, ghi lại thẻ đã rút, rồi chọn trong thẻ. Hết thẻ hợp lệ thì dùng `fallback` | `next` |
| `english` | Mở câu hỏi hoặc bỏ qua. Chỉ trả lời đúng mới nhận `onCorrect` | `next`, giống nhau cho mọi kết quả |
| `battle` | Trận đấu. `opportunity` là cơ hội tiếng Anh trong trận | `next` khi thắng |
| `skill_pick` | Chọn một kỹ năng chính | `next` |
| `end_day` | Kết ngày, cộng `xpRules.perDay` | `entry` của ngày sau |
| `end_chapter` | Kết chương, nhận thưởng | Hết chương |

Thẻ hỗ trợ theo mốc EXP không nằm trong đồ thị. Core tự chèn theo `xpRules`.

Engine phải dùng `availableOptions`, `eligibleCards`, `storyTextKey`, `flagsAfter` và `rememberCard` của `@mkt/core`. Bộ kiểm duyệt chương bằng chính các hàm này, nên hai bên không lệch luật.

## Câu hỏi tiếng Anh

`data/questions/<tên>.json` chứa câu hỏi, không chứa thưởng. Thưởng nằm ở node (`onCorrect`, hoặc đòn xuyên giáp của đối thủ). Một cơ hội hỏi được mọi câu có cùng `context` và đúng mục tiêu của trình độ đang chọn.

- `type` là `picture_choice`, `single_choice` hoặc `listening`. Dạng sắp xếp, điền chỗ trống và đọc ngắn để T18 bổ sung.
- `choices` dùng ID `v1`, `v2`… Bản lưu giữ ID và thứ tự đã xáo, nên không thêm, bớt hay đổi nghĩa ID đáp án của một câu đã phát hành, hãy tạo câu mới. Khi sửa chữ, tăng `rev`. Lịch sử trả lời lưu kèm `rev`.
- Tranh ghép từ `object`, `place`, `anchor` và vẽ bằng SVG trong `apps/game/src/journey/PictureChoice.tsx`. Lời ở `choices` là tên tranh cho trình đọc màn hình.
- Câu nghe không có `text`. Lời thoại nằm ở `audio.transcript`, tiếng ở `public/audio/<audio.id>.mp3`. Tạo tiếng bằng `node tools/content/make-voices.ts` (Flite, cần `lame`), rồi nghe lại từng tệp. Khi thiếu tệp, lệnh kiểm chỉ cảnh báo và game mời đọc lời thoại.
- `hintVi` không được chứa đáp án. Chỉ hiện khi người chơi có thẻ hỗ trợ mang `givesHint`.
- `contentVersion` giữ 0.2.0 khi thêm ngân hàng câu, vì các chương không đổi. Tăng số này sẽ làm lượt đang chơi không mở được cho tới khi có cách bỏ lượt (T11).

## Số liệu trận đấu

`data/catalog.json` là nguồn duy nhất cho chỉ số đối thủ, kỹ năng và bạn đồng hành. `baseStats` trong file chương là chỉ số học sinh đầu chương, chưa tính đồ. Core đọc các số này để tính trận, giao diện cũng phải lấy số trong mô tả từ đây.

- Ý nghĩa từng trường nằm ở `packages/core/src/combat/definition.ts`. Phần trăm luôn là số nguyên, ví dụ Nam tăng 6% ghi `"percent": 6`.
- `turnLimit: null` là trận không giới hạn lượt.
- `combatEffects: []` nghĩa là không có tác dụng trong trận.
- Đổi số nào cũng phải chạy `npm run test:balance`. Lệnh này khóa số trận thắng của Đề thi hai mặt theo mục 05 của plan, nên sẽ báo lỗi cho tới khi mốc được duyệt lại.

## Đồ và thói quen

`items`, `upgradePrices`, `habitPrice` và `habits` trong `data/catalog.json` là nguồn duy nhất cho chỉ số và giá. Luật nằm ở `packages/core/src/profile/gear.ts`.

- `slot` là `pen`, `tool` hoặc `shoes`. `bonusPerLevel` cộng thêm sau mỗi bậc nâng, giá từng bậc lấy theo thứ tự trong `upgradePrices`.
- `isStarter: true` là món ai cũng có sẵn. Món khác phải được một chương trao qua `firstClearItemId`, nếu không lệnh kiểm báo `unreachable`.
- `contentVersion` giữ 0.2.0 khi thêm đồ, vì lượt đang chơi đã chép chỉ số và không đọc phần này.
- Lượt chơi chép chỉ số lúc bắt đầu, nên đổi số ở đây chỉ có tác dụng từ lượt sau. Bản lưu giữ ID món và số bậc đã mua, không đổi ID đã phát hành.

## Thêm nội dung

1. Thêm bản ghi dùng chung vào `data/catalog.json`, chương vào `data/chapters/<id>.json`.
2. Thêm chữ vào cả `data/locales/vi.json` và `en.json`. Mỗi mục tối đa hai câu. Không ghi tên người chơi vì tên đổi được.
3. Đặt manh mối bắt buộc trong `requiredFlags` và đặt cờ đó trên mọi đường, không để sau câu tiếng Anh.
4. Khai báo chương mới trong `bundledFiles` ở `src/index.ts`.
5. Chạy `npm run validate:content` và `npm run test`.

## Mã lỗi

File sai cấu trúc được báo đủ lỗi cấu trúc và ID trùng trước. Tham chiếu và đường đi của file đó chỉ được kiểm sau khi cấu trúc đúng.

| Mã | Ý nghĩa |
|---|---|
| `invalid_json`, `duplicate_key` | JSON hỏng, hoặc một khóa xuất hiện hai lần trong cùng object |
| `missing_file`, `unexpected_file`, `file_name_mismatch` | Thiếu file, file lạ, tên file khác ID chương hoặc mã ngôn ngữ |
| `schema`, `unknown_key` | Sai kiểu hoặc giá trị, khóa không có trong schema |
| `content_version_mismatch` | `contentVersion` của chương khác danh mục |
| `duplicate_id`, `id_prefix` | ID trùng, ID node không thuộc ngày chứa nó |
| `unknown_reference` | Không có bản ghi danh mục hoặc cờ được nhắc tới |
| `unknown_target`, `cross_day_target` | `next`, `entry` hoặc `poolId` không tồn tại, hoặc trỏ sang ngày khác |
| `wrong_skill_slot`, `wrong_level` | Sai ô kỹ năng, sai trình độ A1/A2 |
| `no_armor_to_break` | Trận có câu tiếng Anh nhưng đối thủ không có `secondPhase`, nên trả lời đúng không được gì |
| `no_question`, `unused_question` | Cơ hội không có câu nào cho một trình độ, câu không cơ hội nào hỏi tới (cảnh báo) |
| `answer_key` | Đáp án đúng không có trong lựa chọn, không có đáp án sai, hai lựa chọn hoặc hai tranh giống nhau, thiếu tranh |
| `missing_audio` | Thiếu tệp tiếng của câu nghe (cảnh báo) |
| `missing_translation`, `unused_translation` | Thiếu bản dịch, khóa dịch không ai dùng (cảnh báo) |
| `day_sequence`, `misplaced_end` | Ngày không liên tục, `end_day` hoặc `end_chapter` đặt sai chỗ |
| `cycle` | Vòng lặp trong một ngày |
| `dead_end` | Thiếu đường đi tiếp, hoặc có đường làm hết lựa chọn hợp lệ |
| `unreachable` | Node, lựa chọn, thẻ hoặc lời thoại không bao giờ xuất hiện, món đồ không ai nhận được |
| `missing_required_flag` | Có đường kết chương mà thiếu cờ bắt buộc |
| `fallback_conditional`, `fallback_used` | Thẻ nghỉ có điều kiện, có đường phải dùng thẻ nghỉ (cảnh báo) |
| `too_many_states` | Chương quá nhiều tổ hợp cờ nên chưa duyệt hết |
