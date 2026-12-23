# Mai Kiểm Tra!

Kế hoạch sản phẩm và triển khai v1.0 · 23/12/2026 · Tên làm việc · Việt Nam trước, quốc tế sau

**Quyết định đề xuất.** Làm một chương chơi thật từ đầu đến cuối trên web, kiểm tra ngay trên Android và iOS. Chỉ sản xuất thêm hai chương khi người chơi muốn thử lại với bộ kỹ năng khác và hiểu rằng có thể bỏ qua tiếng Anh. Mọi phần sau bản thử đều có điều kiện để mở rộng hoặc dừng.

## 01. Phạm vi và quyết định

Mỗi ngày, người chơi cùng Minh đi học, gặp một chuyện bất ngờ và quyết định dùng thời gian ra sao. Trước kỳ thi, những lựa chọn ấy hợp thành bộ kỹ năng. Khi Minh tưởng tượng tờ đề hóa quái vật, người chơi được thấy chính xác lựa chọn nào đã giúp mình qua môn. Một câu tiếng Anh đúng lúc có thể lật ngược tình thế.

| Mốc | Sản phẩm có thể cầm lên chơi | Quyết định sau mốc |
|---|---|---|
| P0–P2 · Bản thử chơi | Chương 3 “Bí ẩn hộp bút” gồm 10 ngày, hai hướng xử lý boss, lưu giữa trận | Thử lại vì muốn đổi cách chơi hay vì bị ép cày? |
| P3–P5 · MVP thử kín | Ba chương 5/7/10 ngày, tiếng Anh A1 và A2 tự chọn, sổ tay, nâng cấp, chơi offline, ba nền tảng | Đủ ổn định để thử với người ngoài nhóm phát triển? |
| P6 · Phát hành giới hạn | Đồng bộ tự chọn, dữ liệu và quyền riêng tư đã rà soát, gói trang phục thí điểm nếu đủ điều kiện | Có lý do để chơi lại sau khi hết ba chương? |
| P7+ · Mở rộng | Thêm lớp học, kỹ năng ngôn ngữ, xã hội và nội dung theo mùa | Mỗi hệ thống phải giải quyết một vấn đề đã đo được |

### Đã chốt cùng chủ dự án

- Sản phẩm độc lập cho người chơi casual. Giải trí có lồng ghép English A1–A2, chọn trình độ, có thể phát triển B1–B2. Toàn bộ tuyến truyện chính phải qua được khi bỏ qua câu hỏi.
- Trường Việt Nam đời thường, chiến đấu trong trí tưởng tượng. Nhân vật người chibi nét rõ trên nền màu nước, tùy chỉnh ngoại hình và mở khóa nhân vật có kỹ năng riêng.
- Chương theo câu chuyện, dài dần, sự kiện ngẫu nhiên đan xen hoạt động tự chọn. Tạm dừng và tiếp tục bất kỳ lúc nào. Hồi sinh hữu hạn, sau đó chơi lại chương.
- Web, Android và iOS cùng mã nguồn gameplay. Chơi offline, đồng bộ khi online. Một người phát triển cùng AI, ưu tiên mã nguồn mở và tài sản có quyền sử dụng thương mại rõ ràng.
- Tầm nhìn dài hạn có đủ hệ thống RPG, học thích ứng, ôn cách quãng, cộng đồng và kinh doanh. Không bán lợi thế cạnh tranh. Chưa có hạn phát hành cố định.

### Quyết định thiết kế để bắt đầu thử

| Chủ đề | Phương án v1 | Khi nào đổi |
|---|---|---|
| Tên và nhân vật | Mai Kiểm Tra!, Minh là tên mặc định, Lan và Nam là bạn. Vịt vàng dẫn chuyện, không chiếm ô đồng hành | Kiểm tra tên thương mại trước khi phát hành. Thay nếu người chơi nhầm vịt với một kỹ năng bắt buộc |
| Nhịp đi học | Mặc định bấm Ngày tiếp theo. Từ chương 2 có Tự đi, dừng ở lựa chọn quan trọng. Bản đồ cho xem trước | Nếu người mới chỉ bấm liên tục bỏ hết nhật ký, rút câu chữ rồi thử bật Tự đi sớm hơn |
| Bố cục | Cảnh ở trên, nhật ký ở dưới khi đi học. Vào boss, mở rộng cảnh và thu nhật ký thành ngăn kéo | Thử hai bố cục với cùng một trận. Chọn bản giúp người chơi giải thích nguyên nhân thắng thua tốt hơn |
| Nội dung | Làm sâu nhật ký ngày, trận đánh và tương tác tiếng Anh trước. Tiếng Việt cho hướng dẫn, tiếng Anh cho tình huống | Nếu A1 quá khó, thêm gợi ý hình và giọng đọc trước khi hạ độ khó |
| Thứ tự | Chương 3 làm trước để thử cơ chế khó nhất. Bản giới thiệu cho người mới bắt đầu từ chương 1 | Giữ ID chương ổn định dù thay thứ tự sản xuất |

Các số về thời gian, tài nguyên, phần thưởng và tiêu chí thử nghiệm dưới đây là đề xuất để hiệu chỉnh. Tệp Mai-Kiem-Tra.html hiện có là bản bấm chuyển 12 màn. Không tính đó là engine, hệ thống lưu hay bản chơi thật.

## 02. Một lượt đi học

**Điểm bắt đầu.** Chọn tên, ngoại hình và A1 hoặc A2. Có hai ví dụ để xem độ khó, cho đổi ở sân trường mà vẫn giữ tiến trình. Không buộc đăng nhập. Trong 60 giây đầu tiên, gặp bạn, chọn một việc, thấy kết quả và đi qua trận ngắn đầu tiên.

| Nhịp | Người chơi thấy và làm | Hệ thống xử lý |
|---|---|---|
| Trước chương | Xem gợi ý về boss, chọn đồ và một bạn | Khóa chỉ số khởi đầu, sinh hạt giống ngẫu nhiên, ghi phiên bản nội dung |
| Đầu ngày | Xem địa điểm và tối đa hai câu kể | Chọn sự kiện theo cờ truyện, loại trừ hai sự kiện gần nhất và ghi kết quả trước khi hiển thị |
| Trong ngày | Chọn 2–3 hành động hoặc đi qua sự kiện ngắn | Hiển thị lợi ích chắc chắn, xác suất nếu có, trừ chi phí đúng một lần |
| Sau giờ học | Chọn học, nghỉ, giúp bạn hoặc tìm đồ | Thay tinh thần, EXP, cờ truyện hoặc quan hệ. Mỗi ngày chỉ một hoạt động chính |
| Cuối ngày | Đọc hai dòng kết quả, chọn kỹ năng nếu lên cấp | Ghi nhật ký, lưu, cho chuyển ngày. Dừng Tự đi khi lên cấp, chọn nhánh, nguy hiểm hoặc gặp boss |
| Kết chương | Nhìn lại nguyên nhân, nhận thưởng, mở sổ hoặc chơi lại | Chốt một giao dịch, mở chương mới và trả về sân trường |

**Độ dài dự kiến.** 3–5 phút cho chương 1, 5–8 phút cho chương 2, 8–12 phút cho chương 3 tùy mức tương tác. Đây là ngân sách cho bản thử. Về sau có thể tăng đến 20–40 ngày nếu người chơi thực sự quay lại lượt dở. Không đếm thời gian tạm dừng, không ép chờ theo giờ thực.

### Những thứ được giữ và mất

| Loại | Khi thoát ứng dụng | Khi thua hết lượt hoặc hoàn thành |
|---|---|---|
| Theo lượt chơi | Giữ ngày, hạt giống, tinh thần, kỹ năng, câu hỏi đang mở, trạng thái boss và sữa | Xóa kỹ năng tạm, hiệu ứng, cờ tạm và số lần hồi. Chơi lại nhận hạt giống mới |
| Theo hồ sơ | Giữ ngoại hình, bạn, đồ, xu và cấp thói quen | Giữ toàn bộ. Lần thua vẫn có xu theo ngày hoàn thành |
| Theo việc học | Ghi mỗi lần trả lời ngay khi xác nhận | Không xóa do thua trận. Bỏ qua không tính sai, đổi trình độ không xóa lịch cũ |

**Giới hạn của Tự đi.** Chỉ tự chạy ngày không có lựa chọn hoặc trận thường. Khi xuất hiện cơ hội tiếng Anh, nút sáng lên nhưng không tự mở. Ở tốc độ ×2 vẫn cho đủ thời gian chạm. Tạm dừng khi mất tiêu điểm. Nếu một phần thưởng chưa ghi thành công, nút ngày tiếp theo chưa được mở.

## 03. Thiết kế ba chương

| Chương | Nhiệm vụ và cao trào | English A1 | English A2 |
|---|---|---|---|
| 01 • Bạn cùng bàn · 5 ngày | Làm quen Lan, tìm chỗ ngồi, chống lại Sổ điểm biết gọi tên | Chào hỏi, tên, đồ dùng | Giới thiệu người khác, hỏi nhờ và xác nhận |
| 02 • Hàng dài căn tin · 7 ngày | Cùng Nam mua đủ bữa cho nhóm trước chuông reo, gặp Hóa đơn cuộn | Món ăn, số đếm, giá | Đổi món, số lượng, lời đề nghị lịch sự |
| 03 • Bí ẩn hộp bút · 10 ngày | Lần theo manh mối của Lan, nhận lại hộp bút sau Đề thi hai mặt | Địa điểm, giới từ, thói quen | Tin nhắn, thời gian thay đổi, kể lại việc vừa xảy ra |

**Sườn chương 1.** D1 gặp Lan và chọn cách chào. D2 tìm vở dưới bàn và đấu Cục tẩy. D3 học cùng bạn hoặc đi đá cầu, nhận kỹ năng đầu. D4 thử thách gọi tên và hướng dẫn sữa. D5 đánh Sổ điểm. Thắng mở Lan, chương 2 và quyền xem lại nhật ký. Lần đầu không có lựa chọn gây mất lượt vĩnh viễn.

**Sườn chương 2.** D1 nhận danh sách mua đồ. D2 nghe bạn gọi món. D3 qua Hàng người nối đuôi. D4 chọn xếp hàng giúp Nam hoặc tranh thủ nghỉ. D5 miniboss Tiền lẻ có hai lớp khiên. D6 đổi món khi hết bánh. D7 Hóa đơn cuộn tích áp lực mỗi lượt, kỹ năng đánh thêm giúp xé từng lớp. Thắng mở Nam. Không trừ tiền thật hay lấy xu vĩnh viễn khi người chơi mua món trong truyện.

### Chương 3 dùng để làm bản thử đầu tiên

| Ngày | Cảnh và hành động | Hệ quả kiểm thử được |
|---|---|---|
| 1 | Hộp bút biến mất sau giờ Anh. Chọn hỏi Lan hoặc xem ngăn bàn | Ghi hướng điều tra. Nhận gợi ý về thư viện hoặc mảnh giấy |
| 2 | Tìm đồ trong tranh theo “Look under the desk.” | Đúng nhận manh mối sớm. Bỏ qua vẫn nhìn thấy dấu bút chì dẫn đường |
| 3 | Trận thường với Giấy nháp vo tròn | Đầu ngày chọn thẻ hỗ trợ từ 20 EXP đã tích lũy, sau đó xem trận và nhật ký |
| 4 | Một thẻ từ nhóm sân trường. Ví dụ mưa bất chợt, cho bạn mượn ô hoặc chạy về lớp | Thân thiết +1 hoặc hồi 8 tinh thần. Cất cờ để đổi lời thoại ngày 8 |
| 5 | Miniboss Chuông reo có đòn mạnh mỗi lượt 3 | Báo trước đòn, kiểm tra giảm sát thương và màn hồi sức nếu kiệt sức |
| 6 | Tin nhắn về cuộc hẹn, có thể nghe lại hoặc đọc | A1 chọn phòng. A2 nhận ra giờ hẹn đã đổi. Thưởng một gợi ý từ vựng |
| 7 | Rút một sự kiện lớp học, sau đó đấu Bài tập còn thiếu | Chuẩn bị EXP trước đoạn cuối. Không rút lại sự kiện D4 |
| 8 | Ở thư viện, ôn với Lan, đá cầu hoặc tìm hộp bút | +20 EXP, +15 tinh thần hoặc phát hiện trang thứ hai. Manh mối cho xem trước giáp và bố cục kỹ năng boss |
| 9 | Nhận một trong ba kỹ năng chiến đấu, chuẩn bị cho kỳ thi | Luôn có lần chọn này. Nếu đạt mốc EXP cao, thêm một lần đổi ba lựa chọn hỗ trợ |
| 10 | Đề thi hai mặt. Giấy lật khi còn 50%, bộc lộ giáp và điểm yếu | Thắng nhận hộp bút do Lan tìm thấy ở quầy trả sách. Hộp bút chỉ trao một lần, mọi nhánh đều có kết truyện |

**Một đoạn hội thoại mẫu.** Lan hỏi “Cậu đã xem mặt sau chưa?”. Minh lật tờ giấy và thở phào vì mặt sau trắng tinh. Một giây sau, chữ bắt đầu hiện lên. Dấu hỏi đỏ nhảy ra và thanh giáp xuất hiện. Trong thực tế, Minh chỉ đang lật tờ đề trên bàn.

**Quy tắc tạo biến thể.** Mỗi thẻ có nơi, nhóm, trọng số, cờ bắt buộc, cờ loại trừ, kết quả, câu dự phòng và mã bản dịch. Cột mốc truyện có quyền ưu tiên. Nếu không còn thẻ hợp lệ, dùng thẻ nghỉ miễn phí, ghi cảnh báo cho người thiết kế. Không để câu trả lời sai khóa manh mối bắt buộc.

## 04. Màn hình và tương tác

| Màn | Hành động chính | Trạng thái cần thiết kế thêm |
|---|---|---|
| 01 · Sân trường | Tiếp tục, chọn hồ sơ, vào bốn mục chính | Người mới, còn lượt dở, ngoại tuyến, lỗi lưu |
| 02 · Bản đồ | Chạm mốc hiện tại, xem thưởng và gợi ý boss | Ngày qua, hiện tại, khóa. Không cho nhảy thẳng vào boss như mockup |
| 03 · Sau giờ học | Đọc sự kiện và chọn một lợi ích | Tinh thần đầy, thiếu điều kiện, hành động đã nhận |
| 04 · Lên cấp | Chọn một trong ba thẻ có mô tả định lượng | Đổi một lần, xem kỹ năng hiện có, không ra thẻ vô dụng |
| 05 · Trận đấu | Xem lượt, HP, cảnh báo đòn, tốc độ, tạm dừng | Bật nhật ký, lật trang, số lượt còn lại, giảm chuyển động |
| 06 · Phản công | Mở câu tùy chọn, trả lời, nghe hoặc bỏ qua | Đúng, sai kèm giải thích, mất tiếng, quay lại sau khi đóng ứng dụng |
| 07 · Hết tinh thần | Dùng sữa hoặc chơi lại | Hết sữa, hết lượt đánh, xác nhận bỏ lượt |
| 08 · Qua môn | Xem nguyên nhân thắng, thưởng và chương kế | Thưởng lần đầu, chơi lại, chưa trả lời câu nào |
| 09 · Sổ tay | Nghe lại, xem ví dụ, ôn câu khác | Trống, đến hạn, đã nhớ, đổi A1/A2 |
| 10 · Học sinh | Đổi tên, tóc, áo, xem trước | Hủy chỉnh sửa, trang phục khóa, tên chỉ lưu cục bộ |
| 11 · Balo | So sánh đồ, trang bị và nâng cấp | Thiếu xu, đạt cấp tối đa, thay đổi áp dụng từ lượt sau |
| 12 · Bạn bè | Chọn Lan hoặc Nam, đọc hiệu ứng | Chưa mở khóa, đã chọn, không đổi khi đang đấu |

### Ba nhóm giao diện cần bổ sung trước khi nhân rộng

- **A · Nhật ký từng ngày.** Trên khung 390 × 844, dành khoảng 45% cho cảnh, 10% cho chỉ số, phần còn lại cho hai mục nhật ký và nút cố định. Ví dụ “Ngày 8 · Thư viện” → “Lan phát hiện một góc giấy gấp.” → “Đã biết boss có trang thứ hai.” Chạm một dòng để xem hiệu ứng. Trên máy thấp cho cuộn phần chữ.
- **B · Ba cấp độ trận.** Mục tiêu cho trận thường là 3–5 lượt, miniboss 6–9 lượt, boss tối đa 12 lượt trong chương 3. Đòn báo trước có biểu tượng và chữ. Khi lật trang chỉ thêm giáp, không âm thầm hồi HP. Trận thường có thể tua, boss lần đầu luôn cho xem hiệu ứng chuyển pha hoặc bỏ qua hoạt cảnh.
- **C · English.** Lớp câu hỏi chỉ mở khi chạm nút. Chọn hình trong cảnh, ghép thẻ từ, sắp xếp từ bằng chạm, nghe lại, điền từ hoặc đọc tin nhắn. Giữ nút bỏ qua trong tầm ngón cái. Speaking có nút ghi rõ trạng thái mic và đường thay thế bằng văn bản khi ra mắt sau MVP.

**Chuẩn hiển thị.** Tỷ lệ dọc, khung thiết kế 390 × 844, kiểm thử từ 320 × 568 đến tablet. Vùng bấm tối thiểu 44 × 44 CSS px, ưu tiên 48. Tôn trọng vùng an toàn và bàn phím ảo. Trên desktop giữ cảnh ở giữa, bảng phụ có thể hiện lịch sử. Không dùng màu làm tín hiệu duy nhất. Cho tắt rung, âm thanh, hiệu ứng chớp. Mọi chữ quan trọng là lớp văn bản thật có thể phóng to, dịch và đọc bằng công cụ hỗ trợ.


## 05. Chiến đấu và cân bằng

**Quy tắc chung.** Đầu lượt xử lý hồi phục, sau đó là đòn chính và đòn phụ. Kiểm tra thắng sau mỗi đòn. Nếu còn sống, đối thủ phản công. Kiểm tra kiệt sức rồi xử lý phản đòn của người chơi nếu hợp lệ. Hết giới hạn lượt mà boss còn HP thì xử thua do hết giờ. Thứ tự không phụ thuộc tốc độ hoạt ảnh.

| Đối thủ thử | HP | Sát thương | Đặc điểm và cách đối phó |
|---|---:|---:|---|
| Giấy nháp | 96 | 4 | Cho thấy sát thương và lợi ích của bút |
| Bài tập còn thiếu | 144 | 5 | Lượt 2 nhận khiên 12, đánh nhiều lần giúp phá |
| Chuông reo | 250 | 6 | Thêm 4 vào lượt chia hết cho 3. Dùng Lan hoặc giữ tinh thần cao |
| Sổ điểm · C1 | 240 | 5 | Báo trước khi gọi tên ở lượt 4, giới hạn 10 lượt |
| Hóa đơn · C2 | 360 | 5 | Ba lớp giấy chặn 4 sát thương mỗi lớp, mỗi đòn bóc một lớp. Tăng 1 sát thương mỗi ba lượt, giới hạn 12 lượt |
| Đề thi hai mặt · C3 | 600 | 7 | Thêm 4 mỗi lượt thứ ba. Còn 300 HP trở xuống, giáp giảm 7 mỗi đòn. Giới hạn 12 lượt |

**Hồi sức.** Một hộp sữa miễn phí mỗi chương. Khi HP về 0 trước lượt cuối, dừng và hỏi. Dùng sữa phục hồi 50% HP tối đa, giữ HP đối thủ và chuyển lượt, không cho thêm lượt đánh. Hết giờ không bán hay đề nghị hồi sức. Nếu không dùng hoặc đã hết sữa, hiển thị lý do thua, số xu giữ lại, gợi ý điều chỉnh và nút chơi lại từ ngày 1. Mọi tình huống có thể tạm dừng. Thoát ứng dụng không phải là bỏ cuộc.

### Công thức mẫu cho Đề thi hai mặt

- HP tối đa 100. Trước khi vào trận, sức đánh đã gồm trang bị và kỹ năng hỗ trợ. Nam nhân sức đánh với 1,06 rồi làm tròn. Lan hồi 5 HP ở đầu mỗi lượt chia hết cho 3, tối đa 100.
- Sát thương = tối đa giữa 1 và số làm tròn của (sức đánh trừ giáp) × hệ số chí mạng × hệ số đòn. Chí mạng cơ bản 10%, gây 1,5 lần. Mỗi đòn kiểm tra độc lập. Dùng quy tắc Math.round với số dương.
- **Viết thần tốc** cho thêm một đòn 40% vào lượt 3, 6, 9 và 12. Không tự kích hoạt đòn phụ khác. **Vững tâm** giảm 15% sát thương nhận vào, làm tròn từng lần. Nếu còn sống sau đòn mạnh ở lượt 3, 6, 9 thì phản 12 sát thương xuyên giáp. **Trúng tủ** cộng 25 điểm phần trăm, đưa xác suất chí mạng lên 35%.
- Sau đòn làm boss còn tối đa 300 HP, chuyển pha trước đòn kế tiếp, kể cả đòn phụ. Trả lời đúng bỏ qua giáp của hai đòn tấn công tiếp theo ở pha 2. Phản đòn không tiêu lượt phá giáp. Bỏ qua hoặc sai giữ nguyên sức mạnh cơ bản. Mỗi trận boss chỉ một lần nhận lợi thế này. Không tính điểm lại khi mở sổ.
- Ví dụ sức đánh 48, pha 2 chưa phá giáp gây 41. Nếu đúng, hai đòn chính thường gây 48 thay vì 41, thêm tối đa 14 cho cặp đòn thường đó. Phản hồi trên màn hình phải cho thấy giáp vỡ và số đòn còn lại.
- **Khác mockup.** Bản vẽ cũ ghi Nam +10%, Trúng tủ +20% và không nói rõ lực đòn phụ. Bản thử dùng bộ số trong mục này. Chỉnh cả tooltip, nội dung và kiểm thử từ chung một nguồn dữ liệu.

### Kết quả đã chạy thử

Mô phỏng riêng boss cuối với 10.000 hạt giống cho mỗi cặp kỹ năng và bạn đồng hành, chạy lại chính các hạt giống đó với hai điều kiện. Tổng cộng 120.000 trận. Sức đánh đầu vào là số nguyên phân bố đều 44–52, HP đầu trận 72–100. Mỗi trận có một kỹ năng chính, một bạn, không sữa và không hiệu ứng khác. Cột đúng giả sử người chơi phá giáp ngay khi vào pha 2. Mỗi tổ hợp có cùng trọng số.

| Kỹ năng và bạn | Bỏ qua | Đúng | Chênh lệch điểm % |
|---|---:|---:|---:|
| Viết thần tốc + Lan | 69,92% | 78,02% | +8,10 |
| Viết thần tốc + Nam | 55,04% | 59,36% | +4,32 |
| Vững tâm + Lan | 47,09% | 59,20% | +12,11 |
| Vững tâm + Nam | 73,01% | 81,80% | +8,79 |
| Trúng tủ + Lan | 66,46% | 77,38% | +10,92 |
| Trúng tủ + Nam | 54,65% | 62,96% | +8,31 |
| Trung bình | 61,03% | 69,79% | +8,76 |

**Đọc kết quả.** Vững tâm + Lan có hai nguồn phòng thủ nhưng dễ hết giờ. Vững tâm + Nam khắc phục điểm đó. Cho xem trước gợi ý này khi người chơi vừa thua do hết giờ. Thiết kế cần kiểm tra lại nếu một cặp dưới 40% khi bỏ qua, một cặp trên 85% khi bỏ qua hoặc chênh trung bình giữa hai nhánh vượt 12 điểm phần trăm. Khi đó ưu tiên chỉnh giáp và thời hạn trước khi cộng chỉ số vĩnh viễn.

Đây là phép thử cấu hình, chưa đo cả hành trình, khả năng học hay hành vi thực. Trước P5, chạy thêm các kịch bản người mới không trang bị, dùng sữa đúng lúc, trang bị tối đa, chuỗi sự kiện xấu và người luôn bỏ qua. Đo tỷ lệ qua chương, số lần chơi lại và nguyên nhân thua. Nếu mọi đường đi đều dẫn tới một lựa chọn kỹ năng, thiết kế lại sự kiện trước boss.

Tái lập trong bản HTML bằng cách đặt lại mặc định. Máy sinh số thử dùng hạt giống i × 2654435761 theo modulo 2^32, i từ 1 đến 10.000. Mỗi bước lấy (1664525 × s + 1013904223) theo modulo 2^32 rồi chia cho 2^32. Rút sức đánh trước, tiếp theo là lượng HP thiếu từ 0 đến 28, sau đó một lần cho mỗi đòn của học sinh.

## 06. Tiếng Anh gắn với hành động

**Mục tiêu.** Mỗi cơ hội dùng tiếng Anh phải giúp làm một việc có thể nhìn thấy trong truyện. A1 ưu tiên chỉ dẫn và thông tin cụ thể. A2 có thêm hai dữ kiện hoặc một thay đổi cần nhận ra. Đây là cách dùng mô tả CEFR để biên soạn, không cấp chứng nhận hay tự suy ra trình độ của người chơi.

| Tình huống | A1 | A2 | Tác dụng |
|---|---|---|---|
| Tìm đồ | “The pencil is under the desk.” Chạm vào bút dưới bàn | “My old case is on the desk. The one I need is beside the bag.” Chọn đúng hộp | Hiện dấu chân đến điểm tiếp theo |
| Căn tin | Nghe “A sandwich and some water, please.” | Nghe “Two sandwiches, please. Actually, make that one sandwich and two bottles of water.” | Thêm hồi phục nhỏ, không trừ xu khi sai |
| Hẹn bạn | Ghép “Meet me at three.” | Đọc “We planned to meet at three, but I'll be half an hour late.” Chọn 3:30 | Mở đoạn thoại bổ sung |
| Boss | “She ___ to school every day.” Chọn goes | “Yesterday Lan ___ her pencil case at home.” Chọn left trong leave / left / leaves | Phá giáp. Không có phần thưởng mang sang bảng xếp hạng |
| Sổ tay | “He ___ to the library on Fridays.” | Kể lại việc Nam tìm thấy hộp bút qua đoạn đọc ngắn | Kiểm tra khả năng vận dụng ở ngữ cảnh mới |

### Ngân hàng nội dung

| Hạng mục | P2 · Chương mẫu | P4 · Tổng cho ba chương |
|---|---:|---:|
| Mục tiêu học mỗi trình độ | 4 | 12 |
| Biến thể mỗi mục tiêu | 3 | 5 |
| Tổng câu của A1 và A2 | 24 | 120 |
| Câu có audio dựng sẵn, nằm trong tổng trên | 4 | 24 |
| Cơ hội tùy chọn trong một lượt | 4 | 2 / 3 / 4 theo chương |

Phân bổ 120 câu thành 24 chọn đáp án, 18 chọn ảnh, 18 sắp xếp hoặc ghép, 18 điền từ, 24 nghe và 18 đọc ngắn. Mỗi câu có đúng một dạng chính, có thể có nhiều nhãn phụ. Mỗi chương có 4 mục tiêu × 5 biến thể × 2 trình độ. Mỗi mục tiêu giữ lại ít nhất một câu cho lần ôn mới. Không lặp nguyên văn trong cùng một lượt. Mục tiêu ở đây là thử cơ chế học, chưa bao phủ toàn bộ A1–A2.

### Thuật toán ôn phiên bản đầu

1. Lưu trạng thái theo hồ sơ, trình độ và mã mục tiêu. Mỗi mục tiêu có bậc 0–4, số lần đúng độc lập, lỗi gần nhất, ngày ôn và danh sách câu vừa gặp. Khởi tạo bậc 0.
2. Khi có cơ hội, ưu tiên đúng ngữ cảnh. Trong số câu hợp lệ, dành khoảng 50% cho mục đến hạn, 30% cho mục mới và 20% cho lỗi gần đây. Nếu nhóm trống, dùng nhóm hợp lệ khác. Nếu không có câu phù hợp, bỏ cơ hội và duy trì truyện.
3. Đúng lần đầu không gợi ý thì tăng một bậc, tối đa 4. Lịch sau bậc 1–4 là 1, 3, 7, 14 ngày. Trả lời đúng nhờ gợi ý thì giữ bậc và ôn hôm sau. Sai hạ một bậc, hiện giải thích và đưa biến thể khác vào sổ sau ít nhất hai tình huống hoặc phiên sau.
4. Bỏ qua giữ nguyên năng lực và bỏ khỏi hàng đợi trong phiên. Trả lời lại cùng một cơ hội không tăng bậc, không cấp thêm thưởng. Khi đổi múi giờ hoặc đồng hồ lùi, không trừ bậc hay cấp thưởng lặp.
5. Cho phép chỉnh A1/A2 từ sân trường. Bộ chọn gợi ý thay đổi sau 20 câu độc lập nếu tỷ lệ đúng dưới 45% hoặc trên 85%, không tự đổi trình độ. Ôn tự nguyện ngoài chương tối đa 5 câu một đợt, dừng bất kỳ lúc nào.

**Chuẩn dữ liệu câu hỏi mẫu.** Tách nội dung dạy học khỏi hiệu ứng trận đấu. Dùng ID đáp án, xáo trộn vị trí khi tạo cơ hội rồi lưu thứ tự đó.

~~~json
{
  "id": "a1.routine.003",
  "rev": 1,
  "level": "A1",
  "objective": "present_simple.third_person",
  "type": "single_choice",
  "contexts": ["school", "boss"],
  "prompt": "She ___ to school every day.",
  "choices": {"v1": "go", "v2": "goes", "v3": "going"},
  "correct": ["v2"],
  "explainVi": "Với she ở hiện tại đơn, go đổi thành goes.",
  "reviewExample": "He goes to the library on Fridays.",
  "source": "original",
  "status": "draft"
}
~~~

**Kiểm duyệt.** AI tạo nháp theo danh sách mục tiêu, người phát triển kiểm tra từng câu và nhờ người có chuyên môn rà các trường hợp khó. Chỉ xuất bản trạng thái approved. Kiểm thử ID, đáp án, khả năng có nhiều đáp án đúng, âm thanh, bản dịch, quyền dùng và chữ bị cắt. Điền từ chuẩn hóa khoảng trắng, kiểu chữ và dấu câu theo từng câu. Đối chiếu các phương án hợp lệ trước khi chấm sai.

**Nghe và nói.** MVP dùng audio có sẵn trong gói, được phép phân phối, nghe lại không trừ điểm. Hết âm thanh có lời thoại thay thế và ghi nhận riêng dạng đọc. Sau MVP thử Speaking tự nguyện với câu ngắn, phát mẫu, ghi và nghe lại cục bộ. So khớp từ được nhận diện chỉ để gợi ý, không gọi đó là điểm phát âm. Kiểm tra nhiều giọng Việt, máy yếu và tiếng ồn trước khi thử mô hình chạy trên thiết bị. Không lưu giọng mặc định. Từ chối mic vẫn chơi đủ nội dung.

## 07. Tiến trình, trang bị và kinh tế

**Tách tiền và năng lực học.** Một loại xu dùng lâu dài, một thanh EXP đặt lại mỗi lượt, một thanh tinh thần. Không bán câu trả lời, lượt ôn, điểm nhận biết hay quyền bỏ qua. Không có năng lượng chặn chơi trong MVP.

| Luật | Giá trị thử | Rào chắn |
|---|---|---|
| EXP | Mỗi ngày hoàn thành trước boss +10, ôn với Lan +20. Mốc 20 và 60 nhận thẻ hỗ trợ. Mốc 100 cho thêm một lượt đổi | C3 đạt 90 nếu đi bình thường, 110 nếu ôn. Kỹ năng chính trước boss luôn có |
| Xu thắng lần đầu | C1 +80, C2 +110, C3 +150 | Mã thưởng theo hồ sơ và chương. Tổng tuyến đầu 340 xu |
| Xu chơi lại | 30, 40, 50 khi thắng từng chương | Dùng một mã theo lượt. Không cộng chồng thưởng lần đầu |
| Thua | 3 xu mỗi ngày đã hoàn tất, tối đa 24 xu | Không cộng khi chủ động bỏ lượt. Không nhận xu từ đóng mở ứng dụng |
| Nâng một món | Bậc 1 giá 60, bậc 2 giá 120. Mỗi bậc thêm 1 chỉ số theo món | Hiện chỉ số trước và sau, không hạ cấp khi thua |
| Thói quen | Lần đầu giá 80 xu, chọn +2 HP tối đa hoặc +1 kiến thức | MVP chỉ một bậc. Thử đổi miễn phí ở sân trường |
| Hộp bút hiếm | Nhận khi qua C3, +8 kiến thức, +5 điểm phần trăm chí mạng | Không tính món này khi cân bằng lần đầu đánh C3. Chạy lại kiểm thử có trang bị sau thắng |

Ví dụ, sau C1 có 80 xu, nâng bút một lần còn 20. Qua C2 có 130, chọn nâng lần hai còn 10 hoặc mua thói quen còn 50. Cho xem hai phương án. Không yêu cầu cày lại để mở chương.

**Khởi tạo để thử đủ tuyến.** C1 bắt đầu với 100 tinh thần, sức đánh 36, chí mạng 10% và không có bạn trợ chiến. Khi mở C2, sức đánh nền là 40, mở C3 là 44. Mỗi chương hồi đầy đầu lượt chơi. Cộng chỉ số trang bị và thẻ trước khi nhân hiệu ứng Nam. Nhận thẻ hỗ trợ khi bắt đầu ngày sau khi chạm mốc EXP. Chọn kỹ năng chính ở ngày 4, 6 hoặc 9 tương ứng. Bản thử độc lập C3 tạm mở cả hai bạn. Dữ liệu cân bằng mục 05 lấy mẫu nhiều trạng thái đầu vào, không ép thông số thực tế của người chơi vào khoảng mẫu.

**Ngân sách MVP.** Hai mẫu học sinh nam/nữ dùng chung chuyển động, ba kiểu tóc, ba áo, một vịt, hai bạn đồng hành. Sáu món trang bị chia ba ô bút, dụng cụ, giày. Sữa là vật phẩm tiêu hao tách riêng. Ba kỹ năng chính và chín thẻ hỗ trợ. Thẻ hỗ trợ gồm ba thẻ hồi phục, ba thẻ hỗ trợ tìm đồ, ba thẻ tấn công. Trong P2 thử trước ba thẻ +8 tinh thần, thêm gợi ý và +2 kiến thức. Không rút trùng thẻ đạt giới hạn.

**Sau MVP.** Tách ngoại hình khỏi chỉ số. Thêm hợp nhất đồ trùng, cây tài năng, bạn có câu chuyện riêng, pet sưu tập và phòng học trang trí sau khi đã đo vòng quay tiền. Thưởng offline chỉ gồm tài nguyên thường có giới hạn, thử mốc 8 giờ, không tự tăng năng lực tiếng Anh. Xe đạp và xe buýt là ngoại hình di chuyển trước khi cân nhắc chỉ số.


## 08. Kiến trúc cho một người phát triển

**Chọn TypeScript + Phaser + Vite + Capacitor.** Phaser dựng cảnh 2D, sprite và hiệu ứng. React với HTML/CSS đảm nhiệm câu hỏi, nhật ký, bảng đồ, sổ tay và phần trợ năng. Capacitor đóng gói cùng bản web cho Android và iOS. Phần đóng gói, quyền thiết bị, lưu trữ và mua hàng cần kiểm tra riêng từng nền tảng. Chốt phiên bản sau khi cùng một bản thử chạy được trên máy thật.

| Lớp | Trách nhiệm | Ràng buộc |
|---|---|---|
| packages/core | Luật ngày, chiến đấu, rút sự kiện, kỹ năng, kinh tế, lịch ôn | TypeScript thuần. Nhận thời điểm và seed từ ngoài. Chạy được trong Node, không phụ thuộc UI |
| packages/content | JSON có phiên bản, schema kiểm bằng Zod, từ điển vi/en, gói audio và atlas | IDs ổn định. Không hardcode tên hoặc câu tiếng Anh trong UI |
| apps/game | Vite, React, Phaser. Một canvas dưới lớp tương tác bằng DOM | Một nguồn trạng thái. Phaser chỉ diễn kết quả, không quyết định thắng thua từ animation |
| packages/platform | Lưu, audio, rung, lifecycle, kết nối | Web dùng IndexedDB. Mobile thử SQLite qua plugin cộng đồng, khóa phiên bản sau phép thử P0 |
| tools | Kiểm tra nội dung, chạy hàng loạt trận, sinh báo cáo quyền tài sản | Lỗi nội dung chặn bản phát hành. Lưu seed tái hiện lỗi |
| services/sync · P6 | Tài khoản tự chọn, snapshot, nhật ký thao tác, hồ sơ đã xác thực | Đề xuất PostgreSQL qua Supabase hoặc API mỏng. Không cần máy chủ để qua chương trong MVP |
| tests | Vitest cho core, Playwright cho trình duyệt, kịch bản thủ công trên máy thật | Chạy lại cùng fixture ở cả ba nền tảng. Không giả định WebView bằng trình duyệt desktop |

**Phương án dự phòng.** Nếu bản dùng WebView trên thiết bị mục tiêu vẫn không đạt 30 FPS sau khi giảm atlas, giới hạn hạt và tách phần vẽ, làm một bài thử tương đương bằng Godot 2D với GDScript trước khi sản xuất nội dung. Chưa duy trì hai engine cùng lúc. Nếu SQLite chưa tương thích, thử lưu snapshot có phiên bản qua hệ thống tệp native với hai bản luân phiên và đối soát sau ghi.

### Trạng thái và dữ liệu

Luồng chính là Sân trường → Chuẩn bị → Mở ngày → Sự kiện → Trận hoặc kết quả → Chọn kỹ năng nếu có → Kết ngày → Ngày kế hoặc chốt chương. Trận có nhánh Dừng, Câu hỏi, Hồi sức. Chỉ nhận hành động tương ứng với trạng thái hiện tại.

| Bản ghi | Trường bắt buộc | Bất biến |
|---|---|---|
| Profile | profileId, localName, avatar, levelChoice, unlocked, equipped, version | Một hồ sơ có tối đa một lượt đang đi |
| Run | runId, seed, rngStep, day, phase, flags, buffs, hp, xp, choices, revived, contentVersion | Khôi phục dùng đúng phiên bản và đúng lựa chọn đã rút |
| Battle | turn, step, bossHp, phase, pendingEffects, bonusHits, opportunityId | Mỗi đòn chỉ được áp dụng một lần |
| Learning | objectiveId, level, stage, dueAt, seenIds, lastAttempt | Không tự động tính sai do thoát giữa câu |
| Ledger | operationId, kind, delta, itemId, sourceId, createdAt | Khóa duy nhất cho một lần cấp hoặc tiêu. Số dư không âm |
| Sync | baseRevision, clientId, pendingOps, serverRevision | Tải lên lại cùng operationId không làm thay đổi kết quả lần hai |

**Giao tiếp.** UI gửi hành động gồm commandId, expectedRevision và payload. Core kiểm tra, sinh trạng thái mới cùng danh sách hiệu ứng. Lưu trạng thái, thưởng và nhật ký trong cùng giao dịch, sau đó mới phát animation. Nếu ghi thất bại, hiển thị Thử lại hoặc Xuất bản lưu. Không chuyển ngày, không tạo mã giao dịch mới. Nếu thoát giữa hoạt cảnh, mở lại ở ranh giới hành động gần nhất và cho xem tóm tắt.

### Offline, cập nhật và xung đột

- Web tải trước giao diện và gói chương đã chọn qua Service Worker và Cache API. Báo kích thước và chỉ hiện “Sẵn sàng offline” khi đã kiểm tra đủ tệp. Lần đầu web cần mạng. Android/iOS đóng gói ba chương cơ bản. Không bắt gọi AI hay máy chủ khi đang chơi.
- Giữ hai snapshot hợp lệ, kèm schemaVersion. Thử nâng bản lưu cũ trên bản sao, chỉ thay khi đọc lại thành công. Không xóa gói cũ khi còn lượt sử dụng. Trình duyệt có thể xóa dữ liệu, vì vậy có xuất và nhập bản lưu khách, báo rõ rủi ro khi xóa dữ liệu máy.
- Khi liên kết thiết bị, đồng bộ theo revision. Nếu hai máy cùng chơi từ một mốc, hiển thị ngày, chương, thời điểm và cho chọn lượt giữ, sao lưu lượt còn lại. Không cộng hai số dư. Hợp nhất lịch học từ lần trả lời khác ID theo thứ tự ổn định. Quyền mua dựa vào hồ sơ giao dịch máy chủ đã xác nhận.
- MVP không có xếp hạng toàn cầu. Khi có PvP, máy chủ xác minh đội hình và kết quả từ luật chung, giới hạn sức mạnh theo mùa. Không nhận điểm xếp hạng hoặc tài nguyên trả phí từ file offline.
- Quản lý code bằng Git. Mỗi thay đổi chạy kiểm kiểu, lint, test core, kiểm nội dung, build web, test luồng chính. Tạo gói Android và iOS trên môi trường phù hợp. Tách build thử và phát hành, đặt cờ tắt tính năng mạng, giữ một bản phát hành ổn định để quay lại.

## 09. Mỹ thuật và sản xuất nội dung

**Mẫu nhận diện.** Nền tường vàng, cửa xanh, hoa phượng, ánh nắng và bóng lá. Nhân vật nét mực xanh đen, tỷ lệ đầu lớn, khối màu phẳng. Vịt vàng xuất hiện ở mở đầu, lúc hồi sức và kết thúc. Sổ ô ly, sticker, băng dính, nút vàng cho hành động chính, xanh cho lựa chọn phụ.

| Gói | Bản thử P2 | Trần MVP dự kiến |
|---|---|---|
| Cảnh | Sân trường, thư viện, lớp | Thêm căn tin, hành lang, cổng trường. Tạo thời tiết bằng lớp phủ |
| Nhân vật | Minh, Lan, Nam, vịt. Dùng hình tạm cho trang phục | Hai thân hình, ba tóc, ba áo. Bạn bè có ba biểu cảm mỗi người |
| Đối thủ | Giấy nháp, Bài tập còn thiếu, Chuông reo, Đề thi hai mặt | Ba boss cốt truyện, hai miniboss, bốn đối thủ thường, tái dùng khung chuyển động |
| Diễn hoạt | Đứng, di chuyển, vung bút, trúng đòn, thắng, mệt và lật trang boss | Thêm thay biểu cảm, hiệu ứng hỗ trợ, phá giáp, hồi máu và giảm chuyển động |
| UI và âm thanh | Bộ nút, chỉ số, 12 icon, nhạc tạm và 4 câu nghe | Khoảng 36 icon, 2 nhạc lặp, 12 SFX và 24 câu nghe có transcript |
| Sự kiện | 10 mốc ngày, 6 thẻ biến thể | 22 mốc, 18 thẻ biến thể, 3 đoạn kết. Mỗi thẻ có nhánh dự phòng |

**Quy trình tài sản.** Lập bảng nét và tỉ lệ từ mockup đã chọn → tạo từng tài sản rời → kiểm tra mặt, tay, đồng phục, ánh sáng và khoảng trống → tách nền, đóng atlas → thử ở đúng kích thước máy → lưu bản gốc và bằng chứng quyền sử dụng. Không dùng ảnh chụp nguyên màn hình làm giao diện sản phẩm. Chỉ lấy cơ chế chung từ game tham khảo. Vẽ mới toàn bộ nhân vật, câu chữ, hiệu ứng và giao diện.

- Ưu tiên tự làm, AI có điều khoản cho mục tiêu thương mại, tài sản CC0 hoặc giấy phép rõ. Có thể tìm hiệu ứng trên Kenney hoặc OpenGameArt rồi kiểm tra riêng từng gói. Với CC BY, lưu tác giả, liên kết, phiên bản, ghi công và thay đổi. Loại tài sản chỉ cho mục đích phi thương mại hoặc không rõ nguồn khỏi gói phát hành.
- Bảng kê gồm assetId, loại, tác giả hoặc công cụ, URL, ngày lấy, giấy phép, bằng chứng tại thời điểm lấy, thay đổi, nơi sử dụng và người duyệt. Kiểm tra riêng font hỗ trợ tiếng Việt, âm nhạc và quyền phân phối giọng tổng hợp. Không đưa ảnh hay giọng học sinh thật vào nguồn tạo mẫu.
- Dùng Krita hoặc Inkscape để chỉnh tài sản, Audacity xử lý âm thanh. Đặt tên theo nội dung, không theo vị trí màn hình. Ví dụ char.minh.attack.01, bg.library.sunny, voice.a2.meeting.02. Mỗi thay đổi atlas có ảnh xem trước để so lệch khớp.

## 10. Kế hoạch triển khai và backlog

**Đơn vị ước lượng.** Một ngày công ở đây là 5 giờ tập trung của một người, gồm đọc kết quả AI và kiểm thử. Đây là dự trù công sức, không phải cam kết lịch. Ước lượng lại sau P2 bằng số giờ thực, nhất là thời gian tạo animation, duyệt câu, chơi thử và sửa lỗi thiết bị.

| Giai đoạn | Phụ thuộc | Ngày công | Bằng chứng để chuyển bước |
|---|---|---:|---|
| P0 · Thử công nghệ | Mockup và plan | 3–5 | Một cảnh có nút, chữ Việt, âm thanh, lưu và mở lại trên cả ba nền tảng |
| P1 · Luật và lưu | P0 | 6–9 | Chơi hết kịch bản bằng lệnh, lặp đúng kết quả theo seed |
| P2 · Một chương chơi thật | P1 | 9–14 | 10 ngày, có lật trang, qua được khi bỏ qua, có dữ liệu thử với người chơi |
| P3 · Tiến trình và giao diện | P2 đạt | 7–11 | 12 màn nối nhau bằng dữ liệu thật, các nhánh thua và thắng hoạt động |
| P4 · Nội dung và ôn tập | P3, danh sách mục tiêu | 10–16 | Ba chương hoàn chỉnh, 120 câu được duyệt, có 24 câu nghe, đổi A1/A2 được |
| P5 · QA và thử kín | P4 | 7–12 | Gói thử kín ba nền tảng, không có lỗi chặn, báo cáo quyết định |
| P6 · Đồng bộ và mở giới hạn | P5 và rà soát thị trường | 10–18 | Kiểm tra xung đột hai máy, quyền riêng tư, khôi phục giao dịch nếu bật, bản dự phòng |

**Tổng.** P0–P2 cần 18–28 ngày công. P0–P5 cần 42–67 ngày, tương đương 210–335 giờ. Thêm 25% dự phòng thành khoảng 263–419 giờ, xấp xỉ 18–28 tuần ở 15 giờ/tuần. P0–P6 là 52–85 ngày công trước dự phòng. Không tính thời gian chờ cửa hàng, thủ tục, tuyển người thử, mua thiết bị hoặc sản xuất thêm ngoài danh mục. Chi phí thời gian lớn nhất cần kiểm chứng là số asset và tốc độ duyệt nội dung của một người.

### P0 · Chạy thử rủi ro lớn trước

- [ ] T01 · Khởi tạo repo, khóa phiên bản Node, trình quản lý gói, Phaser, React, Vite và Capacitor. Một lệnh dựng web sạch từ lockfile.
- [ ] T02 · Dựng sân trường với một sprite tạm, nền có lớp bóng, nút DOM và câu tiếng Việt dài. Kiểm tra con trỏ, âm thanh sau thao tác đầu tiên và vùng an toàn.
- [ ] T03 · Đóng gói thử Android/iOS. Ghi model máy, hệ điều hành, thời gian vào cảnh, FPS, chế độ tiết kiệm pin và lỗi khi đổi ứng dụng. Xác nhận bước lưu mở lại kể cả mất mạng.

### P1 · Viết luật trước hiệu ứng

- [ ] T04 · Đặc tả schema, ID, trạng thái và 10 ngày mẫu. Từ chối tham chiếu sai, lựa chọn không hợp lệ và ngõ cụt.
- [ ] T05 · Viết bộ xử lý hành động có seed, sự kiện và nhật ký. Kiểm tra lặp 100 lượt với cùng đầu vào và so toàn bộ trạng thái cuối.
- [ ] T06 · Dựng thứ tự chiến đấu, ba kỹ năng, hai bạn, lượt giới hạn, chuyển pha, phá giáp và hồi sinh. Đối chiếu sáu cặp trong mục 05.
- [ ] T07 · Lưu phiên bản, khôi phục, nâng schema và sổ giao dịch. Gửi lặp hành động nhận thưởng 100 lần, số dư chỉ tăng một lần.

### P2 · Hoàn thành chương Bí ẩn hộp bút

- [ ] T08 · Nối bản đồ, nhật ký và sự kiện D1–D10. Hiện tác dụng của ba lựa chọn ngày 8, cho kiểm tra cả chế độ bấm tay và Tự đi.
- [ ] T09 · Tạo ba loại trận, hoạt cảnh lật trang và ngăn nhật ký. Hiệu ứng chậm, tua ×2 hoặc tắt đều dẫn tới cùng kết quả.
- [ ] T10 · Nạp 24 câu mẫu. Tích hợp lựa chọn hình, nghe và câu phản công. Thử bỏ qua, trả lời sai, đúng, đóng ứng dụng khi đang chọn.
- [ ] T11 · Nối thua, sữa, chơi lại, nhận hộp bút và xem câu trong sổ. Không có nút thắng giả lập trong bản người chơi.
- [ ] T12 · Quan sát 5–8 người lớn chơi lần đầu, ghi lại thao tác và lý do chọn. Hoãn mở rộng nếu họ tưởng buộc phải làm bài hay không hiểu vì sao thua.

### P3 · Nhân vật và vòng chơi lại

- [ ] T13 · Tạo hồ sơ, chọn trình độ, thay trang phục và tên. Lưu, hủy và khôi phục chính xác sau khi khởi động lại.
- [ ] T14 · Sáu món, ba ô, hai bậc, hai lựa chọn thói quen. Hiển thị chỉ số thay đổi và kiểm thử thiếu tiền, đổi đồ khi đang trong lượt.
- [ ] T15 · Lan và Nam, khóa lựa chọn từ lúc bắt đầu lượt. Duyệt toàn bộ 12 màn ở trạng thái mới, dở dang, hoàn thành và offline.
- [ ] T16 · Kiểm tra thu chi cả tuyến. Chạy hồ sơ không cày, hồ sơ thua ba lần, hồ sơ tối đa và kiểm tra không có nhu cầu trả tiền để đi tiếp.

### P4 · Bổ sung tuyến truyện và nội dung tiếng Anh

- [ ] T17 · Dựng chương 1 và 2 cùng hướng dẫn bằng thao tác. Tắt mọi tính năng còn khóa khỏi luồng bắt đầu.
- [ ] T18 · Hoàn thiện 120 câu, 24 audio, phương án đọc thay thế, ba dạng tương tác bổ sung và công cụ xuất báo cáo thiếu nội dung.
- [ ] T19 · Xây sổ theo mục tiêu, chọn câu ưu tiên, lịch ôn, đổi trình độ. Dùng đồng hồ giả lập để kiểm tra mốc 1/3/7/14 ngày.
- [ ] T20 · Duyệt nội dung và quyền dùng, sửa lỗi chính tả, lặp câu, âm lượng và nhánh hội thoại. Không có draft trong bản phát hành.

### P5 · Thử kín ba nền tảng

- [ ] T21 · Đóng gói offline, cập nhật có quay lui, xuất nhập bản lưu khách. Thử thiếu dung lượng và gián đoạn tải gói.
- [ ] T22 · Kiểm thử thiết bị yếu, viền khuyết, tỉ lệ màn, bàn phím, người dùng tắt âm, giảm chuyển động và phục hồi sau cuộc gọi.
- [ ] T23 · Mở thử kín mục tiêu 20–30 người phù hợp, ghi nhận tự nguyện. Đo theo mục 11 và phân loại theo nền tảng, A1/A2, nhánh bỏ qua.
- [ ] T24 · Sửa lỗi chặn, khóa bản ứng viên, ghi thay đổi, hướng dẫn hỗ trợ và diễn tập quay lui trên bản lưu đã nâng cấp.

### P6 · Phát hành giới hạn tại Việt Nam

- [ ] T25 · Hoàn tất đánh giá phân loại dịch vụ, đối tượng sử dụng, dữ liệu, quyền tài sản, nội dung cửa hàng và phương án hỗ trợ tại mục 12.
- [ ] T26 · Thử liên kết hồ sơ khách, xung đột hai thiết bị, đồng bộ lại khi offline, hủy liên kết và xóa dữ liệu. Thử quyền truy cập bằng hai tài khoản thử riêng.
- [ ] T27 · Chỉ thử một gói trang phục khi đủ điều kiện. Kiểm tra hủy mua, mất mạng, gửi trùng, hoàn tiền và khôi phục quyền sở hữu trên sandbox. Có thể phát hành giới hạn với cửa hàng tắt.
- [ ] T28 · Mở nhóm nhỏ, quan sát lỗi và phản hồi, chỉ tăng phạm vi khi phục hồi dữ liệu đã được xác nhận. Ghi quyết định tiếp tục, sửa hay dừng.

### Cách giao cho AI coding agent

Mỗi lần giao một ticket có đầu vào, thư mục được thay đổi, hành vi mong đợi, tình huống biên và lệnh kiểm tra. Yêu cầu trả lại danh sách file, kết quả test, ảnh màn hình nếu thay UI và điều chưa xác minh. Chủ dự án duyệt và chơi thử trước khi gộp. Hạn chế chỉ một ticket đang phát triển và một ticket đang kiểm tra.

**Ví dụ phiếu T06.** Đọc mục 05. Chỉ thay packages/core/combat và bộ test liên quan. Viết test boss 301 HP trúng 1 sát thương để vào pha 2, kiểm tra đòn phụ tiếp theo, phản công khi HP về 0, lượt 12 và câu đúng gửi lại hai lần. Không thêm UI hoặc SDK. Xuất bảng tỷ lệ sáu cặp với cùng seed. Chỉ hoàn tất nếu khác biệt với mô phỏng được giải thích và ghi lại.


## 11. Kiểm thử và quyết định đầu tư

**Thử với người chơi.** Đợt P2 ưu tiên người lớn có mức tiếng Anh khác nhau, gồm người không thích làm bài và người chơi RPG quen thuộc. Nhờ họ “tìm hộp bút, chơi theo cách bạn thích”. Không nói trước cơ chế bỏ qua. Sau khi chơi hỏi họ đã chọn gì, có thể thắng thế nào và muốn làm khác điều gì. Khi thử với người nhỏ tuổi, chuẩn bị quy trình đồng ý và bảo vệ dữ liệu phù hợp trước khi mời.

| Phép thử | Mục tiêu nội bộ | Nếu chưa đạt |
|---|---|---|
| P2 · Tự bắt đầu | Ít nhất 4/5 người đầu vào được ngày kế không cần hướng dẫn trực tiếp | Bỏ bớt nút trên Home, cho chơi trước khi giới thiệu balo |
| P2 · Hiểu lựa chọn | Ít nhất 4/5 hiểu tiếng Anh tùy chọn và nói được một nguyên nhân thắng thua | Chỉnh nhãn nút, phản hồi giáp và nhật ký |
| P2 · Muốn thử lại | Ít nhất 3/5 tự chọn chơi lại hoặc đổi bộ kỹ năng khi được quyền dừng | Thử hai diễn biến khác nhau ở D8–10 trước khi làm thêm chương |
| P5 · Onboarding | Ít nhất 70% người bắt đầu mới qua C1 trong phiên đầu | Phân tách thoát trước trận, do thua hoặc do câu hỏi |
| P5 · Tiếng Anh | Ít nhất 30% cơ hội nhìn thấy được tự nguyện mở. Tỷ lệ thắng C3 bỏ qua mục tiêu 45–80% với tối thiểu 30 lượt loại này | Nếu ít mở, xem lại lợi ích và vị trí. Nếu quá khó, giảm giáp trước khi tăng thưởng câu đúng |
| P5 · Ôn tập | Ghi tỷ lệ đúng lần đầu với câu mới cùng mục tiêu sau 1–3 ngày, kèm số người quay lại | Không suy diễn cải thiện ngoại ngữ từ điểm trận. Nếu thiếu mẫu thì ghi chưa kết luận |
| P5 · Kỹ thuật | 0 lỗi mất save, nhân thưởng, chặn hoàn thành. 30 FPS ở cảnh nặng nhất trên máy mục tiêu, 60 FPS mong muốn | Dừng tăng nhóm thử, sửa và chạy lại kịch bản lỗi |

**Đọc số liệu thận trọng.** Báo cả tử số và mẫu số. Với nhóm nhỏ, kết quả định hướng thiết kế. Tỷ lệ thắng của người tự chọn mở câu hỏi có thiên lệch trình độ. Dùng cùng seed để so cơ chế, phỏng vấn để hiểu động cơ. Theo dõi quay lại D1/D7 theo nhóm đủ thời gian quan sát và tỷ lệ chủ động bắt đầu lượt thứ hai. Chưa đặt chỉ tiêu doanh thu khi chưa biết người chơi có quay lại.

**Sự kiện tối thiểu.** run_start, day_choice, skill_pick, battle_end, prompt_shown, prompt_open, answer_submit, prompt_skip, review_attempt, revive, run_end, resume_error. Chỉ số cần gồm mã bản dựng, chương, ngày, nhóm trình độ, mã kỹ năng, lý do thua, thời lượng đã loại giờ tạm dừng, trạng thái có dùng gợi ý hay không. Tránh tên, văn bản tự nhập, bản thu, định danh quảng cáo và trường thật. P2 ghi cục bộ, cho xuất báo cáo thử tự nguyện. Tắt gửi từ xa đến khi đã xác định cơ sở và phạm vi xử lý phù hợp.

### Bộ kiểm thử bắt buộc trước bản thử kín

| Mã | Kịch bản | Kết quả chấp nhận |
|---|---|---|
| QA01 | Bỏ qua 100% câu ở cả hai trình độ | Một đường đi hợp lệ qua cả ba chương, không thiếu cờ bắt buộc, không ghi câu sai |
| QA02 | Trả lời sai, nhấn lại đúng, đóng ứng dụng khi hiện giải thích | Chỉ một lần ghi kết quả và không cộng thưởng lại |
| QA03 | Boss ở 301, 300 và 299 HP ngay trước đòn phụ | Giáp và hiệu ứng phá giáp đúng hai đòn. Chỉ một hoạt cảnh lật trang |
| QA04 | HP về 0 lượt 11, hồi sức rồi hết lượt 12 | Sữa chỉ dùng một lần. Không hồi vô hạn. Hết giờ có lý do rõ |
| QA05 | Tắt ứng dụng lúc rút thẻ, mở câu, hồi sức, nhận thưởng | Lựa chọn, lượt và số dư khớp. Mỗi điểm thử ít nhất 5 lần trên từng nền tảng |
| QA06 | Tắt mạng sau khi tải gói, mở lại lạnh | Chơi được toàn bộ gói đã báo sẵn sàng, kể cả audio và sổ tay |
| QA07 | Tải thiếu hoặc cập nhật giữa lượt, hết dung lượng | Giữ bản dùng được. Báo lỗi có đường phục hồi, không ghi đè bản tốt |
| QA08 | Cùng seed và lựa chọn ở ×1, ×2, không animation | Nhật ký hành động và phần thưởng trùng nhau |
| QA09 | Đổi A1 sang A2, chỉnh giờ máy, dùng màn hình nhỏ và cỡ chữ lớn | Giữ lịch cũ, không thưởng trùng, không che đáp án hay nút bỏ qua |
| QA10 | Hai máy cùng tiến từ một bản lưu, gửi lại thao tác | P6 cho chọn lượt giữ, bảo toàn bản còn lại, không nhân xu |
| QA11 | Tắt mic, tắt quảng cáo hoặc từ chối mua | Tuyến truyện và quyền ôn tập không đổi khi tính năng được bật |
| QA12 | Nhập file sai phiên bản, sai số dư hoặc bị cắt | Hiện lý do, giữ bản hiện tại, không nhập quyền mua hay điểm xếp hạng |

**Ma trận thiết bị.** Chromium và Safari desktop, Chrome Android trên máy tầm thấp và tầm trung, Safari iPhone và hai bản native trên thiết bị thật. Theo dõi thời gian mở lạnh sau khi có đủ gói, bộ nhớ sau 20 lần vào và thoát trận, pin khi chơi liên tục, phục hồi audio và bàn phím. Ngân sách đề xuất 8 MB tải đầu đã nén cho web, tải riêng từng chương, tối đa 60 MB nội dung MVP offline. Đo thực tế trước khi khóa.

## 12. Phát hành, chi phí và tăng trưởng

### Kiểm soát chi phí cho solo developer

| Hạng mục | Quyết định đầu | Khoản cần dự trù |
|---|---|---|
| Lập trình và engine | TypeScript, Phaser, Vite, Capacitor, công cụ kiểm thử mã mở | Kiểm tra giấy phép từng thư viện, plugin và font. Không phụ thuộc API AI khi chơi |
| Web | Bản thử nội bộ bằng máy phát triển. Khi phù hợp dùng static hosting có HTTPS | Đặt hạn mức ngân sách vận hành thử, ví dụ 15 USD/tháng, theo dõi băng thông audio. Không giả định gói miễn phí luôn đủ |
| Android | Dựng và thử cục bộ trước | Google Play công bố phí đăng ký 25 USD một lần. Kiểm tra loại tài khoản và điều kiện xét trước production |
| iOS | Dựng thử bằng Xcode trên Mac, xác nhận có thiết bị thật | Apple Developer Program thông thường 99 USD/năm hoặc tương đương theo khu vực |
| Nội dung, hạ tầng và thị trường | Tái sử dụng tài sản đã kiểm tra, chỉ bật backend từ P6 | Tách riêng AI, thiết bị, duyệt tiếng Anh, tư vấn phát hành, thuế, tên miền và nhà cung cấp. Chưa báo giá các khoản này |

Nếu cần đăng ký mới cả hai chương trình theo mức nêu trên, riêng hai phí tài khoản năm đầu là 124 USD, chưa cộng các khoản khác. Nếu áp dụng quy định tài khoản cá nhân Google Play mới tạo sau 13/11/2023, dự trù ít nhất 12 người tham gia liên tục 14 ngày trong đợt thử kín trước khi xin quyền phát hành. Kiểm tra lại Play Console khi nộp. Nhóm thử P2 không tự động đáp ứng bước này.

### Trước khi mở cho công chúng

- Với Việt Nam, kiểm tra loại hình phát hành thực tế, pháp nhân hoặc đối tác phù hợp, phân loại trò chơi, nghĩa vụ nội dung, xác thực và quyền riêng tư theo quy định đang có hiệu lực. Rà lại trước khi mở web công khai, thêm đồng bộ hoặc bật tương tác nhiều người. Không tự kết luận sản phẩm miễn thủ tục chỉ vì có thể chơi offline.
- Xác định đối tượng thực tế theo nội dung, đồ họa, cách quảng bá và người chơi dự kiến. Đối chiếu chính sách Families của Google, Kids Category của Apple nếu áp dụng, khai báo dữ liệu, SDK, quyền mic, giao dịch và liên kết ra ngoài. Dùng cổng phụ huynh khi cần. Tài liệu này là danh sách rà soát, không xác định thay phân loại pháp lý.
- Không chat tự do, không bảng điểm công khai gắn tên thật trong MVP. Lập danh sách dữ liệu gồm mục đích, nơi lưu, bên nhận, thời hạn giữ, quyền xóa và cách hỗ trợ. Giữ chức năng cộng đồng tắt cho tới khi có quy trình báo cáo, chặn và xử lý vi phạm.
- Chuẩn bị ảnh chụp gameplay thật, giới thiệu tiếng Việt, mô tả rõ phần học tự chọn và chi phí, hướng dẫn chơi offline, hỗ trợ, chính sách dữ liệu, cách khôi phục giao dịch và tài khoản kiểm duyệt nếu cần.

### Kiếm tiền theo thứ tự

1. P0–P5 giữ sạch quảng cáo và thanh toán để đo trải nghiệm cốt lõi. Xem người chơi có quan tâm thay áo, balo và trang trí bàn học không.
2. P6 nếu đủ điều kiện, thử một gói ngoại hình giá cố định, cho xem trước toàn bộ. Không bán chỉ số, lượt hồi, gợi ý thi hoặc quyền bỏ qua. Đo số người xem, bỏ mua và yêu cầu hỗ trợ trước khi thêm sản phẩm.
3. Sau P6, thử tiện ích như thêm ô lưu bộ ngoại hình, vé mùa thiên về trang trí hoặc tăng tốc tài nguyên thường có trần riêng trong PvE. Quảng cáo chỉ tự nguyện, chỉ với nhóm phù hợp, không dùng để ép chơi tiếp. Nếu chưa kiểm soát được tuổi, SDK hoặc thị trường, giữ quảng cáo tắt.
4. Không gacha trả tiền trong phương án v1. Tách kinh tế PvP khỏi chi tiêu. Đánh giá khiếu nại, tỷ lệ bỏ game sau cửa hàng và mức chênh trải nghiệm giữa trả phí và miễn phí.

### Lộ trình P7 trở đi theo nhu cầu

| Đợt | Khi nào làm | Đầu ra đầu tiên |
|---|---|---|
| P7A · Câu chuyện và luyện tập | Người chơi đã chơi lại nhưng thiếu chương | Hội thao, hội chợ, dã ngoại. Dungeon ôn riêng, nghe nhiều giọng, phòng học và thành tích. Thêm Speaking thử nghiệm theo mục 06 |
| P7B · Sưu tập và quan hệ | Chỉ số trang bị ổn định, truyện bạn bè được quan tâm | Mở khóa nhân vật có kỹ năng riêng, hợp nhất, pet, phương tiện, trang trí, ngoại khóa và gia đình. Quan hệ tình cảm chỉ là tình huống phù hợp độ tuổi |
| P7C · Cộng đồng | Có đồng bộ tin cậy và năng lực xử lý phản ánh | Bảng xếp hạng bí danh tự chọn, PvP bất đồng bộ chuẩn hóa, thử thách tiếng Anh cùng đề, lớp riêng theo mã mời, raid hợp tác và sự kiện mùa |
| P7D · Quốc tế | Đã kiểm chứng trở lại và chi phí nội dung ở Việt Nam | Tách UI tiếng Anh khỏi trình độ học tiếng Anh. Dịch một chương mẫu, giữ chất Việt, thử B1 rồi mới B2, kiểm tra thị trường mới trước mở rộng |

**Nếu vượt dự toán.** Cắt số ngoại hình và biến thể sự kiện trước, hoãn cửa hàng và cộng đồng. Nếu vẫn thiếu, phát hành bản thử nội bộ một chương với A1/A2, công bố đúng phạm vi. Không cắt chức năng lưu, bỏ qua câu hỏi, kiểm duyệt tiếng Anh hoặc kiểm tra quyền tài sản để kịp mốc.

## 13. Nguồn đối chiếu

Các tài liệu dưới đây dùng để kiểm chứng thể loại, công nghệ và điều kiện phát hành. Nội dung chương, thông số, thuật toán ôn, ngưỡng kiểm thử và dự toán là đề xuất riêng của dự án. Kiểm tra lại phí, điều kiện cửa hàng và văn bản hiện hành vào ngày phát hành.

- [Habby trên App Store](https://apps.apple.com/us/app/capybara-go/id6596787726) và [gameplay của John Carlo](https://www.youtube.com/watch?v=5LhaRdqAfOY&t=76s) · Quan sát vòng ngày, lựa chọn kỹ năng và boss từ 08:07.
- [Cơ chế sự kiện và đánh đổi](https://www.pocketgamer.com/capybara-go/guide/) và [kỹ năng theo lượt chơi](https://www.ldplayer.net/blog/capybara-go-beginner-guide.html) · Dùng để phân tách lựa chọn trong lượt với nâng cấp lâu dài.
- [Chinese Parents](https://store.steampowered.com/app/736190/Chinese_Parents/) · Lịch sinh hoạt và bạn bè. [Backpack Battles](https://store.steampowered.com/app/2427700/Backpack_Battles/) · Chiến thuật trang bị. [Prodigy Math](https://www.prodigygame.com/main-en/prodigy-math) · Câu hỏi trong trận.
- [Council of Europe · CEFR](https://www.coe.int/en/web/common-european-framework-reference-languages/table-1-cefr-3.3-common-reference-levels-global-scale) và [mô tả kỹ năng](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors-search) · Căn cứ chọn tình huống A1 và A2.
- [Phaser](https://phaser.io/oss/docs/) và [giấy phép](https://phaser.io/download/license) · [Capacitor](https://capacitorjs.com/docs) · [Plugin SQLite cộng đồng](https://github.com/capacitor-community/sqlite) · [Godot Web](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html).
- [MDN · Lưu phía thiết bị](https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Client-side_APIs/Client-side_storage) và [Cache API](https://developer.mozilla.org/en-US/docs/Web/API/Cache) · [CC0](https://creativecommons.org/publicdomain/zero/1.0/).
- [Google Play · Đăng ký](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en) · [Thử kín](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) · [Families](https://support.google.com/googleplay/android-developer/answer/9893335?hl=en).
- [Apple · Đăng ký](https://developer.apple.com/help/account/membership/program-enrollment) · [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) · [Trải nghiệm cho trẻ em](https://developer.apple.com/kids/).
- [Nghị định 147/2024/NĐ-CP](https://vanban.chinhphu.vn/?classid=1&docid=211654&pageid=27160&typegroupid=4) và [Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15](https://vanban.chinhphu.vn/?classid=1&docid=214590&pageid=27160&typegroupid=) · Điểm xuất phát cho việc rà soát tại Việt Nam.

