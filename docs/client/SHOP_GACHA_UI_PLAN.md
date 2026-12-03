# UI Shop · Prism Shrine

## Kế hoạch thay bộ ảnh vật phẩm chibi

1. Đối chiếu 58 icon theo tên file. Trong đó có 46 chi tiết thuộc các bộ trang bị, 5 món đang quay, 2 món ở Forge, 3 nguyên liệu và 2 icon trứng/vàng. Các mã vật phẩm, địa chỉ WebP và tỉ lệ rơi hiện tại tiếp tục dùng chung giữa các màn hình.
2. Gom toàn bộ bản cắt PNG đang dùng vào `assets/source/items/chibi/` và xuất lại từ manifest. Đối chiếu ảnh trên nền tối của Shrine và ở cỡ icon nhỏ. Chỉ gỡ bản cắt cũ khi đã kiểm tra cả sheet gốc, PNG chibi và WebP tương ứng.
3. Duyệt một lượt ×1 và một gói ×10 có cả rồng lẫn trang bị. Kiểm tra mở từng trứng, Skip giữa lúc vỏ đang tách, Replay cùng kết quả và tắt Motion giữa hiệu ứng. Đối chiếu Shop, Forge và phần thưởng trên điện thoại lẫn desktop.

## Phương án tiếp theo khi Shop có nguyên liệu nâng cấp

**Phương án B đã triển khai ở chế độ xem thử.** Shop mở quầy Materials. Bộ đếm trứng ở sảnh mở Prism Shrine. Forge dùng ví và kho mẫu chung với Shop để thử mua bù 2 Iron Ore. Bag ở sảnh xem thử cũng hiển thị số nguyên liệu đã mua. Phiên thử bắt đầu với 350 Gold, 80 Memory Shards, 1 Iron Ore và 8 Crystal Shard. Giá mẫu là 20 Gold cho Iron Ore và 35 Gold cho Crystal Shard.

| Phương án | Khi bấm Shop | Điểm mạnh | Đánh đổi |
| --- | --- | --- | --- |
| A. Shop có ba mục như Events | Mở Materials, có thể chuyển sang Shard Exchange hoặc Summon | Một lối vào quen thuộc, người đang thử animation vẫn dễ tìm Summon | Banner rộng phải nhường chỗ cho danh mục. Nếu thu danh mục khi vào Summon thì cần thêm một thao tác quay lại. |
| B. Shop có hai quầy, Summon là màn riêng **(đề xuất)** | Mở thẳng Materials, có Shard Exchange ở cạnh | Người từ Forge vào đúng quầy. Prism Shrine giữ tỷ lệ tranh, vùng chọn pet và thanh nút đã duyệt | Cần chỉ rõ đường tới Summon cho người quen mở Shop để quay. |

### Lối vào và cách quay lại

| Người chơi bắt đầu ở | Hành động | Đích đến và đường về |
| --- | --- | --- |
| Sảnh | Shop | Mở Materials. Chọn Shard Exchange trong cùng khung. Đóng về sảnh. |
| Sảnh | Chạm bộ đếm trứng bảy màu | Mở trực tiếp Prism Shrine. Biến bộ đếm thành nút có tên truy cập “Open Summon”, có dấu mở và vùng chạm tối thiểu 44 px. |
| Pets | Summon ở đầu màn quản lý pet | Vào Prism Shrine. Quay lại đúng màn Pets. |
| Shop | Summon ↗ ở đầu cửa hàng | Lối tắt có chữ rõ cho người đang quen vị trí cũ. Mở banner toàn khung. |
| Forge | Get Iron Ore bên cạnh số lượng thiếu | Mở Materials và chọn sẵn Iron Ore, với số lượng mua ban đầu bằng phần còn thiếu. Sau khi mua mẫu, Back to Forge trả về đúng trang bị đang xem. |
| Summon | Shard Exchange dưới banner | Mở đúng quầy đổi mảnh. Back to Summon trở về pet đang xem. Đổi quầy trong Shop chỉ thay nội dung, không tạo một hộp thoại lồng bên trong. |

### Bố cục quầy

Desktop dùng một thanh đầu màn hình gồm tên Shop, tài nguyên dùng ở quầy và nút đóng. Bên trái là hai mục **Materials** và **Shard Exchange**, bên phải là lưới hàng. Bắt đầu với hai thẻ có kích thước vừa phải. Tăng số cột khi bổ sung mặt hàng. Mỗi thẻ gồm hình vật phẩm, tên, công dụng ngắn, số đang sở hữu và đơn giá. Chọn thẻ mới mở bảng mua để danh sách dễ quét.

Trên điện thoại, hai mục thành hai tab ngang dưới tiêu đề. Các thẻ hiển thị hai cột khi đủ rộng. Bảng mua trượt từ đáy lên, có số lượng, tổng Gold, số dư sau mua và nút **Buy** trên vùng an toàn. Ở 360 px kiểm tra cả tên dài, mức giá ba chữ số và nút đóng. Giữ nền xanh than, chữ trắng ngà, font Nunito và đường phân cách mảnh của Prism Shrine. Dùng icon Gold cạnh giá bán, icon Memory Shards ở quầy đổi pet. Banner phong cảnh lớn dành cho Summon.

**Ví dụ chạy thử.** Forge yêu cầu 2 Iron Ore, túi mẫu đang có 1. Bấm **Get Iron Ore** mở thẻ và chọn sẵn 1. Nếu tạm đặt đơn giá 20 Gold và ví có 350 Gold thì bảng mua hiện tổng 20, còn 330. Bấm **Buy** làm số lượng trong túi mẫu tăng lên 2. Khi về Forge, yêu cầu Iron Ore hiển thị 2/2 và dòng phí nâng cấp 100 Gold vẫn hiển thị riêng. Giá 20 chỉ là dữ liệu để kiểm tra UI. Nếu thiếu Gold, vẫn cho mở thẻ, hiển thị phần còn thiếu và khóa nút mua.

### Phạm vi và thứ tự dựng thử

1. **Duyệt điều hướng.** Dựng hai khung Shop cho desktop/mobile, gắn lối vào Summon có chữ rõ. Nghiệm thu khi người thử tìm được cả nơi mua nguyên liệu lẫn nơi quay pet từ sảnh.
2. **Dựng quầy Materials.** Hai thẻ Iron Ore và Crystal Shard, bộ chọn số lượng, tổng giá và số dư sau mua. Có trạng thái đủ tiền, thiếu tiền và hủy mua.
3. **Nối các màn bằng dữ liệu trong bộ nhớ.** Kiểm tra Forge → mua bù → về đúng trang bị, Summon → Shard Exchange → về đúng pet. Một phiên thử dùng chung ví và kho mẫu giữa các màn. Nhận vật phẩm có phản hồi ngắn trên thẻ và cập nhật số lượng. Giữ Replay, Skip và chế độ giảm chuyển động cho luồng triệu hồi.
4. **Kiểm tra độc lập với server.** Thử 360 px, 390 px, desktop, cửa sổ thấp, bàn phím và cảm ứng. Gắn kiểm tra để mua, đổi quầy, quay thử và phát lại đều thực hiện tại client. Giá bán và cân bằng kinh tế sẽ chốt sau khi duyệt UI.

### Tham khảo cách chia chức năng

- Genshin Impact gom vật phẩm cầu nguyện và nguyên liệu trong các mục đổi của Paimon's Bargains. Gemora có thể học cách nhóm mặt hàng theo tài nguyên chi trả. [Paimon's Bargains](https://genshin-impact.fandom.com/wiki/Paimon%27s_Bargains)
- Wuthering Waves có Item Exchange trong Store và dùng Coral nhận từ Convene để đổi vật phẩm. Đây là cơ sở cho lối tắt từ Summon tới quầy Memory Shards. [Thông báo của Kuro Games](https://wutheringwaves.kurogames.com/en/main/news/detail/996) · [Danh mục Item Exchange](https://wutheringwaves.fandom.com/wiki/Item_Exchange)
- Honkai: Star Rail đặt Embers Exchange trong Store, với vé Warp và vật liệu ở cùng quầy dùng Undying Embers. Gemora chỉ cần hiển thị loại tiền liên quan đến quầy đang mở. [Embers Exchange](https://honkai-star-rail.fandom.com/wiki/Embers_Exchange)

## Bản Prism Shrine đã dựng để thử hiệu ứng

**Đề xuất cho bản demo Gemora.** Bấm **Shop** ở sảnh để mở banner triệu hồi **Prism Shrine**. Pet chiếm tâm điểm của tranh, còn trứng bảy màu cho biết tài nguyên đang có và giá mỗi kiểu quay. Người chơi có thể chạm vào chân dung Leafwing, Coralfin hoặc Emberhorn để xem hình, hệ và độ hiếm. Ba chân dung là ví dụ trong danh sách 10 loài của cùng một đền. Giao diện trong game dùng tiếng Anh như Events.

[Mở bản phác thảo tương tác](../previews/shop-prism-shrine.html) · [Xem ảnh desktop](../previews/shop-prism-shrine-desktop.png) · [Xem ảnh điện thoại](../previews/shop-prism-shrine-mobile.png)

Bản hiện tại dành để duyệt animation. Từ sảnh, chạm bộ đếm trứng hoặc chọn **Summon ↗** trong Shop, chọn pet rồi bấm **Summon ×1** hoặc **Summon ×10**. **Replay** phát lại cùng kết quả, **Skip** chuyển thẳng tới các thẻ. Ví và kết quả dùng dữ liệu mẫu tại client. Lịch sử thử theo phiên mở Prism Shrine, kể cả khi ghé Shard Exchange rồi trở lại.

## Chọn cách mở Shop

| Phương án | Điểm mạnh | Đánh đổi |
| --- | --- | --- |
| Mở thẳng Prism Shrine trong hộp thoại rộng của sảnh **(đề xuất)** | Một lần bấm là có thể quay. Dùng lại ví và cách đóng của sảnh, dành toàn bộ thân hộp thoại cho tranh. | Khi có danh mục Shop thứ hai, cần bổ sung điều hướng. |
| Mở danh mục rồi chọn Gacha, tương tự mục chọn sự kiện | Dễ mở rộng sang nhiều quầy hàng độc lập. | Hiện chỉ có một hoạt động chính nên người chơi phải thêm một lần bấm. Thanh danh mục cũng chiếm diện tích trên điện thoại. |

Phiên bản đầu của bản xem thử mở **Prism Shrine** từ nút Shop. Bản hiện tại mở quầy **Materials** từ nút Shop và đặt **Summon ↗** trên đầu khung. **Shard Exchange** nằm ở hàng tiện ích dưới banner và trong danh mục của Shop.

## Tham khảo giao diện

| Game | Chi tiết quan sát được | Ứng dụng vào Gemora |
| --- | --- | --- |
| Genshin Impact · Wish | Banner Wanderlust Invocation đặt tựa ở vùng trái và nhân vật thành cụm lớn bên phải. | Dùng tiêu đề serif lớn trong khoảng trống của tranh. Cho pet đứng đủ lớn để nhìn rõ mắt, tai và dáng cánh. [Ảnh màn Wish, hình 2](https://academicinspired.com/jised/article/download/1598/1598#page=5) |
| Wuthering Waves · Convene | Banner Prevail the Lasting Night lấy màu xanh ngọc và tạo hình Jiyan làm chủ đạo. Thanh thao tác nằm ngoài vùng minh họa chính. | Tạo ba phối màu theo hệ pet. Nền rừng, nước và lửa dùng tranh của Gemora. Thu phần trang trí về một vòng sáng mảnh sau nhân vật. [Ảnh màn Convene](https://cdn.prydwen.gg/images/wuthering-waves/generic/reroll_4.webp) |
| Honkai: Star Rail · Warp | Ảnh màn Warp đặt ví và nút đóng ở trên, các lệnh phụ ở mé trái phía dưới, hai nút Warp ở phải. | Gom bảo đảm và thao tác quay vào một thanh cố định về bố cục. Cho người dùng đổi tranh pet mà vị trí các nút và giá vẫn ổn định. [Ảnh màn Warp, hình 3](https://www.theseus.fi/bitstream/10024/908918/2/Halonen_Juho.pdf#page=13) |

## Bố cục và hình ảnh

| Vùng | Desktop | Điện thoại |
| --- | --- | --- |
| Thanh trên | **Shop** bên trái, ví trứng và vàng ở bên phải, sau cùng là nút đóng. Dùng cùng icon và thứ tự tài nguyên với sảnh. | Một hàng, thu khoảng đệm trước khi thu chữ hoặc biểu tượng. Chừa vùng bấm riêng cho nút đóng. |
| Cảnh đền | Tranh phủ trọn bề rộng. Tựa ở vùng tối bên trái, ba chân dung bên dưới. Pet xuất hiện trong quầng sáng bên phải, tên, hệ và sao ở góc dưới tranh. | Đặt tựa ở góc trên trái, dịch pet về bên phải và dành mép dưới cho chân dung cùng tên pet. Khi xoay ngang, thu chiều cao tranh. |
| Thông tin và hành động | Dưới tranh, hiển thị hai mốc bảo đảm bên trái. Đặt **Summon ×1** và **Summon ×10** bên phải, ghi giá 10 và 100 kèm icon trứng. **Rates**, **History** và **Shard Exchange** cùng nằm trên hàng tiện ích. | Hai nút quay chia đều chiều ngang. Giữ nút và giá đủ lớn để đọc ở 360 px. Mục tra cứu nằm dưới cùng. Với màn hình thấp cần cuộn, bản tích hợp sẽ ghim cụm nút vào đáy hộp thoại. |
| Đổi mảnh | **Shard Exchange** mở danh sách đổi pet, số mảnh và giá đổi. | Mở bảng chi tiết và trở lại đúng pet đang xem trên banner. |

Tên đền dùng serif nét thanh với chữ *Shrine* nghiêng. Nunito của Gemora dùng cho toàn bộ thông tin và giá. Nền xanh than, chữ trắng ngà, đường ngăn mảnh. Sắc lục, lam và hổ phách lần lượt đi với Nature, Water và Fire. Giữ nguyên màu gốc của sprite, icon trứng và vàng. Chuyển chân dung chỉ đổi tranh minh họa. Các loài trong cùng hạng có cơ hội ngang nhau. Với pet chưa có tranh riêng, thẻ kết quả có thể dùng tên, hệ và sao.

## Luồng dự kiến cho giai đoạn nối tài khoản sau khi duyệt hiệu ứng

| Tình huống | Phản hồi |
| --- | --- |
| Đang tải hoặc xem thử khi chưa đăng nhập | Khi đang tải, dùng dấu gạch cho số dư và chờ dữ liệu trước khi mở nút. Khách được xem đền và Rates, có **Sign in to summon**. |
| Có 12 trứng | ×1 dùng được. ×10 ghi cần thêm 88 trứng. Chỉ hiện **Go to Check-in** khi còn quà để nhận. Đưa người chơi trở lại Shop và làm mới ví sau khi nhận. |
| Đủ trứng | ×1 quay ngay. ×10 xác nhận tổng giá và số dư sau giao dịch. Ví dụ có 120 trứng thì xác nhận chi 100 và còn 20. |
| Bảo đảm sắp tới | Hiện số lượt tối đa còn lại. Sau 9 lượt chưa đạt 4★+, hiển thị **Next pull: 4★ or higher**. Sau 49 lượt chưa đạt 5★, ưu tiên **Next pull: 5★**. |
| Đang gửi hoặc mất mạng | Khóa cả hai nút khi gửi. Nếu chưa rõ kết quả, thử lại với cùng mã yêu cầu để nhận đúng giao dịch. Chỉ mở trứng sau khi nhận kết quả từ server. |
| Kết quả ×1 | Chọn **Hatch egg** để trứng rung, tách vỏ và lộ rồng. Chọn **Open chest** để mở rương gỗ lấy trang bị. Ánh sáng theo độ hiếm dùng xanh dương cho 3★, tím cho 4★ và vàng cho 5★. Rương 3★ mở trực tiếp, rương 4★ rung nhẹ và rương 5★ rung mạnh. |
| Kết quả ×10 | Mỗi kết quả giữ vị trí ban đầu. Người chơi chọn từng rương hoặc trứng để mở. **Skip** hiện ngay toàn bộ, **Replay** phát lại cùng gói và **Done** về đền. Khi tắt Motion hoặc bật giảm chuyển động hệ thống, nhấn từng ô để xem ngay. |
| Rates và History | **Rates** liệt kê 10 loài, tên, hệ, sao, tỷ lệ cơ bản và quy tắc bảo đảm. **History** chỉ hiện giao dịch triệu hồi, nhóm theo gói và cho xem từng kết quả theo đúng thứ tự. |

Tỷ lệ cơ bản hiện tại là 70% cho 3★, 27% cho 4★ và 3% cho 5★. Ở lượt bảo đảm 4★+, tỷ lệ là 90% cho 4★ và 10% cho 5★, trừ khi đến lượt bảo đảm 5★. Pet trùng lần lượt cấp 5, 15 hoặc 50 mảnh. Khi triển khai, danh sách và tỷ lệ hiển thị phải dùng chung cấu hình có phiên bản với server.

## Các bước triển khai sau khi duyệt bố cục

| Bước | Công việc | Điều kiện nghiệm thu |
| --- | --- | --- |
| 1. Dựng đền và nối lối vào | Dùng khung sảnh, ví có sẵn và asset của Events/Campaign. Nối Shop cho cả tài khoản thật và bản xem trước. Giữ đường vào Shard Exchange. | Đọc hết giá và thấy cả hai nút ở 360 và 390 px, tablet, desktop và cửa sổ thấp. Thu phóng hoặc xoay màn hình vẫn truy cập được nút đóng và các hành động. |
| 2. Nối dữ liệu quay | Bổ sung phương thức client cho summon và lịch sử. Dùng cấu hình chung cho Rates, số trứng từ kho và bộ đếm bảo đảm của hồ sơ. Giữ mã giao dịch cho tới khi biết kết quả. | Kiểm tra số dư 0, 9, 10, 99, 100. Bấm nhanh, thử lại khi mất phản hồi và mở lại Shop cho đúng số trứng, pet và mảnh. |
| 3. Dựng kết quả và các màn phụ | Làm thẻ ×1, lưới ×10, Rates, History và lối quay lại sau đổi mảnh hoặc điểm danh. | Phân biệt pet mới, pet trùng, loài thiếu chân dung và hai lượt cùng loài trong một gói. History khớp kết quả sau khi tải lại trang. |
| 4. Hoàn thiện hiệu ứng | Tạo chuyển động trứng, quầng sáng và hiệu ứng lộ thẻ bằng CSS hoặc Web Animations. Tăng ánh sáng ở lượt hiếm, cho bỏ qua từ đầu. | Giảm chuyển động, Skip, đóng hộp thoại và quay lại sảnh đều đúng. Kiểm tra bằng bàn phím và cảm ứng, chạy build client và các bài test browser liên quan. |

[Luật kinh tế trong dự án](../gameplay/SUMMON_ECONOMY_UI_PLAN.md) · [Luật quay đang chạy trên server](../../apps/game-server/src/players/economy.ts) · [Ví tài nguyên dùng ở sảnh và Events](../../apps/game-client/src/home/reward-wallet.ts)
