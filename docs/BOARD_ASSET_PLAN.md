# Kế hoạch asset bàn cờ v2 — Ấn Chiến Gemora

Ngày kế hoạch: 16/11/2026. Cập nhật triển khai: 17/11/2026.

**Đã hoàn thành bộ asset và bản luyện tập tương tác tại `/practice`.** Luật,
đường dẫn và số đo thực tế nằm trong [BOARD_ASSETS.md](BOARD_ASSETS.md).
Các phần dưới lưu ý đồ thiết kế ban đầu; khi khác với bản triển khai, dùng tài
liệu hiện hành. Chưa nối trận với API, campaign, phần thưởng hoặc lưu tiến trình.

Điều chỉnh khi triển khai: khung/ô/selected/hint vẽ bằng CSS co giãn; không cần
hai bitmap frame/cell hoặc nine-slice. Master thực tế 1254×1254, runtime 160×160.
Renderer luyện tập dùng DOM; luật game nằm riêng ở `@gemora/game-core`.
Special mới không kích hoạt trong wave tạo nó; có thể kích hoạt ở cascade sau.

## 1. Quyết định thiết kế

**Mỗi loại quân thể hiện một hành động chiến đấu rõ ràng:** kiếm để đánh, tim để hồi HP, khiên để nhận giáp hấp thụ, sét để nạp mana. Đề xuất thêm một loại Cuồng nộ để chuẩn bị đòn kiếm mạnh hơn; loại này có thể tắt trong bài tutorial đầu.

Bản v2 thay thế hướng “năm quân nguyên tố” của kế hoạch trước. Giữ bàn 7×7 làm kích thước prototype và đội ba nhân vật. Năm hệ Fire/Water/Nature/Light/Dark tiếp tục thuộc nhân vật, kỹ năng và quan hệ khắc chế; loại quân trên bàn chuyển sang chức năng.

Đây là thay đổi thiết kế gameplay kèm asset, không chỉ thay skin. GDD/PRD/ARCHITECTURE đã có ghi chú ưu tiên luật mới và ranh giới triển khai. Các chương thiết kế cũ được giữ làm lịch sử; không áp chồng energy theo hệ, Resonance hoặc basic attack tự động vào bàn luyện tập.

## 2. Tham khảo và giới hạn bằng chứng

Đã tra cứu ngày 16/11/2026. Tách rõ thông tin nguồn và lựa chọn riêng cho Gemora.

| Tham khảo | Điều đã xác minh | Điều rút ra cho Gemora |
| --- | --- | --- |
| Ảnh Pokiwar người dùng gửi | Có các hình kiếm, tim, khiên, sét, lửa và âm dương; ảnh tĩnh không chứng minh toàn bộ công thức tác dụng | Dấu chức năng phải lớn, đọc nhanh; không suy đoán tác dụng của hai biểu tượng còn lại chỉ từ ảnh |
| Poki Mobile, được bài viết liên hệ với Pokiwar | Bài 2Game mô tả ghép ngọc để pet tấn công, phòng thủ, xuất chiêu hoặc hồi sinh lực; tích nộ có thể triệu hồi pet cấp cao hơn | Một nước ghép là lựa chọn chiến đấu; không mặc định đưa cơ chế triệu hồi vào Gemora |
| Puzzle Quest: Challenge of the Warlords | Manual gốc phân biệt skull gây sát thương và mana gem cấp mana, cùng các quân kinh nghiệm/vàng | Tách tài nguyên kỹ năng khỏi đòn đánh tức thời |
| You Must Build a Boat | Trang Steam của nhà phát triển ghi kiếm dùng để đánh và chìa khóa để mở rương; trang hướng dẫn Mightier ghi khiên bảo vệ trước quái vật | Vật thể trên quân phải trực tiếp gợi công dụng; Gemora không cần quân chìa khóa/vàng khi trận đấu chưa có cơ chế tương ứng |

Nguồn:

- [Poki Mobile — 2Game, 24/07/2019](https://2game.vn/poki-mobile-se-la-phien-ban-game-di-dong-an-khach-cua-webgame-pokiwar-post229913.html) — nguồn báo game thứ cấp về Poki Mobile, không phải hướng dẫn gốc của mọi phiên bản Pokiwar.
- [Puzzle Quest — manual, mục The Battle Grid, trang 4](https://www.mogelpower.de/manuals/Puzzle_Quest_Manual_Englisch.pdf) — tài liệu game gốc được lưu trên website bên thứ ba.
- [You Must Build a Boat — Steam](https://store.steampowered.com/app/290890/You_Must_Build_A_Boat/) — mô tả do nhà phát triển/nhà phát hành cung cấp.
- [You Must Build a Boat — Mightier](https://www.mightier.com/game-directory/you-must-build-a-boat/) — hướng dẫn trên nền tảng có cung cấp game.

Chưa tìm được hướng dẫn gốc đủ rõ để khẳng định từng icon trong ảnh Pokiwar có công thức nào. Ánh xạ kiếm/tim/khiên/sét dưới đây thực hiện đúng yêu cầu người dùng; Cuồng nộ và các con số là đề xuất riêng cho Gemora. Không dùng website tự mang tên Pokiwar/POKIWORLD làm bằng chứng về luật của bản Pokiwar trong ảnh.

## 3. Bộ quân chức năng đề xuất

Tên art có thể đổi; `actionType` phải ổn định và không gắn vào màu/hệ.

| Loại | Tác dụng khi ghép | Hình asset đặc trưng | Màu và dáng chính |
| --- | --- | --- | --- |
| `attack` / Long Kiếm | Nhân vật đang chọn thực hiện một đòn lên mục tiêu địch đang focus | Một kiếm ngắn bản rộng, lưỡi ngà sáng, chuôi tinh thể, chắn tay gợi hai cánh rồng; đặt chéo khoảng 30 độ | Vàng mật ong; thân ấn hình thoi bo đầu, kiếm là chi tiết lớn nhất |
| `heal` / Sinh Tâm | Hồi HP cho nhân vật đang chọn, tối đa MaxHP | Trái tim hồng san hô dày, hai mặt cắt lớn; một mầm lá rất nhỏ ở chân tạo nét Gemora | Hồng san hô; thân ấn có hai thùy tim rõ, không để lá lấn át tim |
| `guard` / Long Thuẫn | Cộng một lượng giáp hấp thụ sát thương cho nhân vật đang chọn | Khiên rộng, hai vai cong, mép kim loại ngà; một vảy tinh thể lớn giữa khiên | Xanh lá ngọc; thân ấn ngũ giác bo, mũi dưới ngắn |
| `mana` / Điện Tinh | Cộng mana cho nhân vật đang chọn để dùng kỹ năng | Tia sét ngà sáng, nét dày, đúng một nét gãy lớn nổi trên tinh thể xanh | Xanh lam/cyan; thân ấn lục giác thấp, không giống giọt nước |
| `rage` / Long Nộ | Tích thanh Nộ chung; khi đủ, đòn Long Kiếm kế tiếp mạnh hơn | Nắm vuốt rồng ba ngón bọc trong ngọn lửa cam đơn giản; hình nắm vuốt phải rõ trước họa tiết lửa | Cam hổ phách; thân ấn tròn bầu có ba đỉnh lửa thấp |

Bốn loại đầu là yêu cầu cốt lõi. Long Nộ là loại thứ năm đề xuất cho bảng chính: khác kiếm ở chỗ đầu tư cho đòn tương lai, khác mana ở chỗ chỉ cường hóa đòn kiếm. Nếu thử nghiệm cho thấy thanh Nộ làm rối HUD, có thể thử biến thể bốn loại trước; không tự động thay bằng một loại trang trí vô nghĩa.

**Prism / Lõi Định Mệnh** là quân đặc biệt do ghép năm tạo ra, không phải loại thứ sáu xuất hiện ngẫu nhiên. Dùng lăng kính tím ngọc trai với lõi sáng, có tác dụng xóa mọi quân cùng `actionType` với quân được swap cùng.

## 4. Luật tối thiểu để asset truyền đạt đúng công dụng

### 4.1. Ai đánh, ai được hồi và ai nhận mana?

- Người chơi chọn một nhân vật còn sống trước khi swap; portrait có viền và nhãn “Đang chọn”. Mặc định chọn nhân vật sống ở slot đầu, giữ lựa chọn đến khi đổi hoặc nhân vật bị hạ.
- Long Kiếm dùng ATK của nhân vật đó để đánh kẻ địch đang focus. Tim, khiên và sét cũng tác động lên nhân vật đó. Nộ thuộc đội.
- Chọn nhân vật và focus địch không tốn lượt; lựa chọn được khóa trong lúc resolve swap/cascade. Nhờ vậy chỉ có một lựa chọn đồng minh cho cả lượt, không phát sinh popup chọn lại sau mỗi match.
- Cùng một loại quân có cùng công dụng với mọi hệ. Ví dụ nhân vật hệ Lửa vẫn nhận mana từ viên sét; sét biểu thị nạp năng lượng, không áp hệ Điện lên kỹ năng.
- Ghép kiếm có thể dùng hệ của nhân vật để tính khắc chế; màu vàng của quân kiếm không biến đòn đánh thành hệ Ánh sáng.
- Khi focus địch bị hạ giữa chuỗi, chuyển sang địch sống ở slot thấp nhất. Khi chiến thắng/thua được chốt, dừng các hiệu ứng gameplay còn lại theo luật terminal.

### 4.2. Giáp là lượng hấp thụ có số cụ thể

- Nhãn hiển thị: “Giáp +X” cùng biểu tượng khiên; đây là một pool hấp thụ tạm thời, không tăng chỉ số DEF vĩnh viễn.
- Sát thương đã tính DEF/khắc chế/giảm sát thương đi vào giáp trước, phần dư mới trừ HP.
- Giáp được cộng dồn đến cap, tồn tại qua pha địch ngay sau swap và phần dư hết hạn khi pha địch đó kết thúc.
- Hiển thị lượng giáp trên portrait/thanh HP và dấu thời hạn; không chỉ vẽ bong bóng bảo vệ mà giấu con số.
- Nếu kỹ năng GUARD giảm phần trăm sát thương của thiết kế cũ được giữ, phải tách tên/status với giáp hấp thụ và chốt thứ tự tính; không dùng cùng một biến cho hai cơ chế.

### 4.3. Bộ số khởi điểm để playtest

Các số dưới đây chỉ để dựng prototype minh họa, chưa cân bằng với stat/enemy thực tế.

| Ghép ba quân | Kết quả thử nghiệm |
| --- | --- |
| 3 Long Kiếm | Một đòn có power 1.0 × ATK nhân vật được chọn, sau đó qua công thức phòng thủ/khắc chế |
| 3 Sinh Tâm | Hồi 6% MaxHP nhân vật được chọn; không vượt MaxHP |
| 3 Long Thuẫn | Cộng giáp bằng 9% MaxHP; cap giáp 30% MaxHP |
| 3 Điện Tinh | +18 mana; cap 100, dùng thang energy hiện có |
| 3 Long Nộ | +24 Nộ chung; cap 100 |

Thu n quân cùng loại dùng hệ số n/3 cho tác dụng cơ bản; n chỉ đếm các ô thực sự được thu, không tính ô biến thành special còn nằm trên bàn. Số nguyên làm tròn ở bước quy định trong engine; mỗi ô được tính đúng một lần. Mana/heal/giáp/Nộ không nhân thêm hệ số cascade ở bản thử đầu.

Khi Nộ đủ 100: giữ trạng thái “Đòn kiếm kế tiếp ×1.5”; đòn kiếm tiếp theo tiêu 100 Nộ, tăng power trước khi tính phòng thủ. Không tự động tung ultimate, không nạp thay mana, không cộng dồn nhiều tầng buff. Xử lý cụm match theo cascade index rồi hàng/cột cố định; chỉ đòn kiếm xảy ra sau thời điểm đầy Nộ được hưởng buff. HUD phải cho thấy nộ đầy và tiêu đi.

Khi HP/mana/giáp/Nộ chạm cap, quân vẫn được ghép để thay đổi bàn; hiện nhãn “Đầy” khi phù hợp, không âm thầm đổi lượng thừa thành tài nguyên khác. Không tự đổi tỉ lệ spawn để tạo thuận lợi khi ít máu.

### 4.4. Nhịp lượt đề xuất

1. Chọn nhân vật/focus, dùng các skill đang đủ mana theo giới hạn skill của lượt.
2. Swap hợp lệ một lần.
3. Resolve các chức năng của quân, special và cascade.
4. Nếu địch còn sống, chạy pha địch; kết thúc thời hạn giáp, status và kiểm tra kết quả.
5. Sang lượt người chơi; mana vừa kiếm được có thể dùng cho skill lúc này.

**Bỏ Resonance tự gây damage cho mọi match và chuỗi basic attack tự động của cả đội sau mọi swap.** Chọn tim/khiên phải thực sự là quyết định ưu tiên hồi phục/phòng thủ; chỉ các cụm kiếm trong chuỗi và kỹ năng tấn công tạo damage. Đây là thay đổi quan trọng phải đồng bộ trong GDD/PRD, UI và engine khi triển khai.

Healer/Tank vẫn có vai trò qua skill mạnh hơn hành động cơ bản: heal nhiều mục tiêu, giải hiệu ứng, bảo vệ đồng đội. Cần playtest ba nhân vật để tránh việc mọi lượt đều chọn một người mạnh nhất; chưa khẳng định các số minh họa đã giải quyết được điều này.

## 5. Ngôn ngữ hình ảnh: Ấn Chiến Gemora

- Một bộ bùa tinh thể chiến đấu, cùng độ dày, ánh sáng từ trên trái, cạnh bo và viền nâu ấm theo pet/Home hiện tại.
- Mỗi quân có **dấu chức năng chiếm khoảng 60–70% thân ấn**, lớp tinh thể phía sau đơn giản. Tên “Long...” chỉ dùng trong mô tả; không viết chữ lên quân nhỏ.
- Hình lớn và công dụng phải đọc trước: kiếm, tim, khiên, sét, nắm vuốt/lửa. Chi tiết rồng chỉ ở chuôi kiếm, vảy khiên và đường cắt; không để trang trí làm biểu tượng biến dạng khó hiểu.
- Mỗi loại có màu và đường bao khác nhau. Phân biệt tốt cả khi xem thang xám; màu không phải tín hiệu duy nhất.
- Bề mặt hoạt hình sạch, ít mặt cắt lớn, highlight mềm; không dùng độ bóng kim loại thực, glow rộng, hoa văn rune nhỏ hoặc viền vàng dày quanh mọi quân.
- Dáng kiếm ngắn, khiên bầu, tim tròn phù hợp thế giới rồng chibi. Không đặt mặt/mắt trên cả 49 quân.
- Tên màu đề xuất: kiếm `#EDC45E`, tim `#EF7892`, khiên `#75BA71`, sét `#4CB8EA`, nộ `#EF8B45`. Phải thử màu thực trên nền và đối chiếu thiếu sắc trước khi chốt.

### Khung bàn

Khung đá kem viền gỗ/vàng mật ong, tinh thể nhỏ ở góc ngoài. Lòng bàn xanh teal xám trầm `#244C52`; ô có hõm nông, khe mục tiêu 2–4 CSS px. Quân chiếm 78–84% ô, vùng nhận thao tác chiếm toàn ô. Khung, lòng bàn, ô, quân và VFX là các lớp độc lập.

## 6. Special phải giữ được chức năng gốc

| Loại | Hình ảnh | Cách hiểu gameplay |
| --- | --- | --- |
| Match 4 → Charge ngang/dọc | Giữ icon kiếm/tim/khiên/sét/nộ, thêm hai mấu đầu trục rõ | Khi kích hoạt, xóa hàng/cột; từng quân bị xóa cấp tác dụng của chính nó |
| L/T → Burst | Giữ icon gốc, thêm vòng ấn bốn mấu | Khi kích hoạt, xóa 3×3; không biến mọi quân bị xóa thành damage |
| Match 5 → Prism | Lõi tím ngọc trai đa diện, hình khác hẳn các quân thường | Swap cùng kiếm để thu toàn bộ kiếm; swap cùng tim để thu toàn bộ tim, tương tự các loại khác |

Charge/Burst giữ `actionType`; Prism là special không có `actionType`. Special được tạo thay một ô và để lại trên bàn: tác dụng của ô để lại không được tính ngay, chỉ tính khi nó thực sự bị thu/kích hoạt. Các ô khác trong cụm được thu theo chức năng. Không ghi vừa “thu n ô” vừa cấp n phần thưởng và để lại một ô mà không nêu rõ quy tắc.

Mỗi ô bị xóa chỉ thưởng một lần, kể cả vùng Burst và Charge chồng nhau. Với một effect xóa nhiều ô, gom số quân theo chức năng, giải quyết theo thứ tự ổn định và hiển thị số nhận thực tế sau cap. Không cấp thêm lượt ở prototype đầu; special là phần thưởng cho match lớn.

## 7. Phản hồi hình ảnh gắn với công dụng

| Quân | VFX chính | UI phải thay đổi |
| --- | --- | --- |
| Kiếm | Vệt chém ngắn đi về địch đang focus | Số damage, giáp/HP địch giảm |
| Tim | Hạt sáng hình tim bay về portrait đang chọn | HP tăng, số +HP rõ |
| Khiên | Mảnh vảy ghép thành khiên nhỏ quanh portrait | Số giáp tăng, có chỉ báo thời hạn |
| Sét | Tia năng lượng ngắn bay vào thanh mana | Mana tăng; skill đủ điều kiện sáng lên |
| Nộ | Lửa cam đi vào thanh Nộ chung | Nộ tăng; đầy thì biểu tượng kiếm ×1.5 xuất hiện |

Dùng chung icon giữa quân, tooltip, thanh chỉ số và log hiệu ứng. Đừng dùng hình giọt nước cho thanh mana trong khi quân nạp mana là sét nếu không có nhãn giải thích.

Selected dùng viền kem sáng quanh ô và nhấc nhẹ; hint chỉ chuyển động hai quân cần swap. Quân thường đứng yên khi người chơi đọc bàn. Reduced motion vẫn phải cho thấy tác dụng bằng icon, số và thay đổi thanh chỉ số.

## 8. Danh sách asset cần tạo

Các đường dẫn dưới đây là danh sách kế hoạch gốc. Quân, icon và modifier đã có;
khung và ô dùng CSS như ghi chú triển khai ở đầu tài liệu.

| Nhóm | Đầu ra |
| --- | --- |
| Năm quân thường | `art/board/tile-{attack,heal,guard,mana,rage}-v1.webp` |
| Prism | `art/board/tile-prism-v1.webp` |
| Năm icon HUD/tooltip | `art/board/icons/{attack,heal,guard,mana,rage}.svg` |
| Modifier dùng chung | `art/board/charge-h.svg`, `charge-v.svg`, `burst.svg` |
| Khung và ô | `art/board/frame-v1.webp`, `cell-v1.webp`, metadata nine-slice |
| Chọn và gợi ý | Một overlay vector hoặc renderer dùng lại |
| VFX | Các mảnh/vệt dùng chung được tint, bổ sung sprite riêng chỉ khi cần |

Không xuất riêng năm bộ ảnh cho mọi trạng thái. Metadata gồm canvas, pivot, bounds, `actionType`, overlay, frame/insets và version. Dùng tên action trong đường dẫn để tránh nhầm với nguyên tố nhân vật.

## 9. Các bước thực hiện

1. **Chốt bảng công dụng bằng prototype tối giản:** năm icon rõ và các thanh HP/giáp/mana/Nộ; kiểm tra chọn nhân vật, target và số thực nhận. Dùng số minh họa ở trên, không cần artwork đẹp để kiểm luật.
2. **Concept art:** dựng năm silhouette + màu, đặt lên bảng 7×7. Hoàn thiện Kiếm và Tim trước để khóa chất liệu/nét; tiếp theo Khiên, Sét, Nộ. Đối chiếu asset rồng/Home đang có.
3. **Bộ đầy đủ:** vẽ Prism, khung, ô, icon HUD và modifier; xem mọi loại dưới Charge/Burst và kiểm ở kích thước thật.
4. **Export:** giữ master, xuất WebP và đăng ký manifest; metadata cố định pivot và kích thước. Thử layout/DPR trước khi chọn runtime size.
5. **Preview tương tác:** chọn nhân vật, swap, match, cascade; hiển thị HP/giáp/mana/Nộ tương ứng, gồm cap và reduced motion.
6. **Tích hợp theo thiết kế mới:** đồng bộ GDD/PRD, enum/types, reducer/events, HUD, skill/balance config và tests; loại bỏ luật auto damage/energy nguyên tố bị thay thế.

Không cần thêm hệ Triệu hồi, vàng, kinh nghiệm hoặc âm dương làm quân thường trong đợt này. Một loại quân mới chỉ nên được thêm khi có quyết định chiến đấu và chỉ báo UI rõ cho nó.

## 10. Pipeline asset bắt buộc

- Master PNG RGBA đề xuất 512×512 mỗi quân, nền trong suốt thật; lưu dưới `assets/source/board/`.
- Giữ đồng nhất canvas/pivot `(0.5, 0.5)`, cân tâm thị giác; không cắt mép sét/kiếm hoặc đổi tỉ lệ.
- Raster runtime là WebP dưới `apps/game-client/public/art/board/`; SVG giữ vector.
- Dùng `npm run assets:add -- --input <source-file> --output art/board/<name>.webp --quality 0.88`. Chỉ thêm `--width` sau khi đo display size và DPR. Với asset đã đăng ký, sửa `assets/webp-assets.json` rồi chạy `npm run assets:build`.
- 128 px là ứng viên khi hình tối đa 64 CSS px ở DPR 2. Nếu layout cần lớn hơn, chọn kích thước theo số đo. Không mặc định đẩy master 512 vào runtime.
- Atlas phải dựng từ master gốc, giữ anchor/offset và thêm padding/extrusion. Không nén lại từ WebP lossy cũ.
- Cập nhật mọi đường dẫn TS/CSS/HTML/JSON và path động khi tích hợp. Chỉ xóa public bản cũ sau khi xác minh master và replacement.
- Exporter hiện là lossy WebP có alpha, không gọi là lossless. WebP giảm file bytes; giữ nguyên số pixel không giảm decoded RGBA/texture memory. Sáu ảnh 128×128 RGBA có 384 KiB pixel danh nghĩa, chưa tính overhead/mipmap/bản sao.

## 11. Kiểm tra và nghiệm thu khi triển khai

- Người xem chưa đọc tên vẫn phân biệt được đánh, hồi máu, phòng thủ, mana; tutorial giải thích Nộ riêng. Thử hiểu icon trước khi cho đọc tooltip.
- Soát ở 32/40/48/64 CSS px, viewport 360–390 px và desktop 1280×720 trở lên; thêm grayscale và mô phỏng thiếu sắc đỏ/xanh.
- Không nhầm mana với đòn sét, Nộ với đòn lửa, giáp hấp thụ với DEF, hay màu quân với hệ nhân vật.
- Trên bảng 49 quân, vệt sáng và chi tiết phụ không che dấu chính. Bảng tĩnh vẫn nhận rõ mọi special.
- Tim/khiên/sét đi đúng nhân vật được chọn; kiếm đúng địch; các cap, giáp hết hạn và Nộ tiêu hao có phản hồi UI.
- Thu từng loại thông qua special cho đúng tác dụng; vùng xóa giao nhau không thưởng hai lần; quân special để lại chưa nhận phần thưởng sớm.
- Viền alpha không có fringe trên nền sáng/tối; pivot không nhảy khi swap/scale.
- Chạy `npm run assets:check`, `npm run build -w @gemora/game-client`, browser tests liên quan và test engine cho luật mới. Quan sát animation desktop/mobile.
- Báo riêng file bytes, kích thước pixel, bộ nhớ RGBA ước tính và số đo chơi thử. Trận đấu không được kéo dài vô hạn do hồi máu/giáp; kiểm xem vai trò Tank/Healer và lựa chọn ba nhân vật còn có ý nghĩa.

## 12. Prompt nền cho artwork chức năng

Khi tạo ảnh, tham chiếu pet/Home hiện có đã xem; một quân mỗi ảnh, không sinh cả bảng rồi cắt lại.

> Create one original functional match-3 combat token for Gemora: Shards of Fate, matching the supplied current game art: cheerful fantasy cartoon, baby-dragon world, rounded chunky forms, warm dark outlines, broad simple crystal facets and soft cream highlights from the upper left. This token means [COMBAT FUNCTION]. The unmistakable main symbol is [SWORD / HEART / SHIELD / LIGHTNING BOLT / DRAGON FIST WITH FLAME], taking 60 to 70 percent of the token body. Use [OUTER SHAPE] and [PALETTE]. Add only one restrained dragon-world detail: [DETAIL]. Near-front orthographic view, shallow thickness along the lower edge. One centered object, consistent square canvas and padding, whole silhouette visible, readable at 40 pixels. Genuine transparent background. No text, letters, character face, scenery, UI screenshot, surrounding particles, broad glow, cast shadow or checkerboard. Prioritize the functional symbol over ornament.

Bật nền trong suốt ở công cụ; giữ master và xuất theo pipeline phía trên. Prompt này tạo asset gốc mới, không dùng để đổi định dạng artwork hiện có.
