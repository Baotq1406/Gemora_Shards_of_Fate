# Design pattern và vòng đời màn chơi Gemora

## Đã triển khai ngày 30/11/2026

- `board/rules.ts` kiểm tra hàng ba quanh hai ô đổi giả định, duy trì thứ tự liệt kê nước. Test đối chiếu 404 bàn với bộ tìm cụm đầy đủ.
- UI tạo một Command cho mỗi thao tác rồi dùng `applyOpeningMove` của core, bao gồm đổi pet tự nguyện và bắt buộc. Log PvE ghi lệnh sau khi core chấp nhận.
- [battle-presenter.ts](../../apps/game-client/src/battle/battle-presenter.ts) phát từng frame, hiển thị payout và điều khiển hiệu ứng. Controller giữ khóa và commit kết quả. Presenter đọc trạng thái Motion và renderer hiện tại để hỗ trợ bỏ qua hiệu ứng và mất WebGL.
- [game-manager.ts](../../apps/game-client/src/app/game-manager.ts) giữ nhận diện màn đã đăng nhập và hàm thu dọn. Refresh phiên giống nhau giữ instance màn. Thay màn hoặc đăng xuất gọi hàm hủy một lần. Các request phiên và lựa chọn route thuộc `main.ts`.
- Danh mục pet, encounter và AI tiếp tục dùng dữ liệu và Strategy hiện có. Việc mở rộng nội dung và thay đổi điều hướng được thực hiện khi có tính năng tương ứng.

Đối chiếu trước và sau trên cả 10 màn Map 1 cho từng policy B/C cho cùng nước chọn và cùng SHA-256 của toàn bộ outcome sau lượt, bao gồm các frame. Phép đo trên Node 26.13.0 lấy trung vị ba lần sau khởi động nóng, mỗi lần dựng và chọn nước cho 10 màn. Policy B giảm từ 58,17 xuống 31,66 ms, policy C giảm từ 133,68 xuống 61,63 ms. Đây là số đo CPU trong môi trường thử nghiệm, cần đo thêm trên thiết bị thật để đánh giá thời gian phản hồi.

## Thứ tự ưu tiên cho Gemora

| Quyết định | Vị trí | Lý do và cách nghiệm thu |
| --- | --- | --- |
| Thống nhất **Command** ở đầu vào trận PvE | [battle-screen.ts](../../apps/game-client/src/battle/battle-screen.ts), [opening.ts](../../packages/game-core/src/campaign/opening.ts) | UI hiện vừa gọi reducer vừa tạo tuple cho replay. Cho UI tạo lệnh một lần và dùng bộ thực thi đang có trong core. Giữ định dạng log cũ. Ghi mỗi lệnh hợp lệ đúng một lần, kể cả đổi pet bắt buộc. So kết quả client và replay cho swap, skill, Ultimate, switch và timeout. |
| Tách phần trình bày trận đấu theo **Separated Presentation** | [battle-screen.ts](../../apps/game-client/src/battle/battle-screen.ts), [battle-controller.ts](../../apps/game-client/src/battle/battle-controller.ts) | Bước đầu chỉ tách phần phát chuỗi frame và hiển thị phần thưởng sang một presenter trong `battle/`. Core tính kết quả, controller giữ khóa lượt, presenter điều khiển DOM/Pixi theo frame. Kiểm tra cascade trước payout, Motion Off giữa lượt, mất WebGL và rời màn. |
| Dùng **Type Object** khi mở rộng nội dung | [catalog.ts](../../packages/game-core/src/pets/catalog.ts), [campaign.ts](../../packages/game-core/src/campaign/campaign.ts), [ai/index.ts](../../packages/game-core/src/ai/index.ts) | Gemora đã có danh mục pet, bảng encounter và Strategy B/C. Thêm pet hoặc quái qua định nghĩa dữ liệu và gắn chiến lược phù hợp. Khi một loài xuất hiện ở nhiều màn, chia sẻ định nghĩa loài và để từng màn ghi đè thông số cần cân bằng. HP hiện tại, mana và khiên thuộc từng cá thể. |
| Giữ **Object Pool** ở renderer, đo trước khi mở rộng **Dirty Flag** cho HUD | [pixi-board.ts](../../apps/game-client/src/battle/rendering/pixi-board.ts), [practice-ui.ts](../../apps/game-client/src/battle/ui/practice-ui.ts) | Pool ngọc đã có phép đo bên dưới. HUD hiện so markup trước khi ghi DOM, nhưng vẫn tạo một số chuỗi trên mỗi lần render. Chỉ thử bỏ qua cả cụm HUD nếu profiler cho thấy chi phí đáng kể. Phép thử phải bao gồm đổi pet, đổi mục tiêu và thời điểm khóa/mở input dù HP và mana giữ nguyên. |

**Cơ hội giảm CPU trước khi thêm pattern.** Trong [board/rules.ts](../../packages/game-core/src/board/rules.ts), `playableSwaps` thử tối đa 84 cặp kề nhau trên bàn 7×7. Với cặp ngọc thường, nó sao chép mảng và tìm mọi cụm trên bàn để biết một trong hai ô có tạo hàng ba. Một prototype chỉ kiểm tra các hàng ba đi qua hai đầu sau phép đổi giả định, xử lý riêng ô trống và Prism. Phần giải thưởng T/L, 4 và 5+ vẫn cần thuật toán tìm cụm đầy đủ.

Prototype trả đúng cùng danh sách nước và thứ tự cho 200 bàn Practice seed 1–200, 200 biến thể có ô trống, Prism và hàng đã ghép, cùng 4 bàn bài tập. Trên Node 26.13.0, sau khởi động nóng, trung vị của 9 lượt liệt kê nước cho 200 bàn Practice là **29,10 ms** với hàm hiện tại và **2,08 ms** với prototype. Đây là số đo của hàm liệt kê nước. Trước khi đưa vào game, cần giữ phép đối chiếu với bộ tìm cụm, kiểm tra thác rơi và bảo đảm chọn cùng nước, cùng kết quả replay trên Map 1. Đo tiếp thời gian toàn lượt chọn nước của cả B và C để biết lợi ích người chơi nhận được.

**Quyết định về quản lý màn.** Manager mô tả bên dưới là phương án khi bắt đầu thay đổi điều hướng. Ưu tiên hiện tại là tìm nước và đồng nhất lệnh PvE, sau đó tách phần phát frame. ECS và bus sự kiện toàn game sẽ thêm cơ chế phối hợp trong khi core, controller và renderer hiện đã có đường truyền kết quả rõ ràng. Giữ chuỗi frame theo thứ tự để kiểm soát cascade, payout và mở lượt tiếp theo.

Nguồn tham khảo cho các lựa chọn trên gồm [Command của Robert Nystrom](https://gameprogrammingpatterns.com/sample.pdf), [Type Object](https://gameprogrammingpatterns.com/type-object.html), [nhóm pattern tối ưu](https://gameprogrammingpatterns.com/optimization-patterns.html) và [Presentation Domain Separation của Martin Fowler](https://martinfowler.com/bliki/PresentationDomainSeparation.html).

## Các pattern đang chạy

| Phạm vi | Cách Gemora sử dụng | Điểm vào mã nguồn |
| --- | --- | --- |
| Strategy | AI chọn chiến lược greedy hoặc tactical theo policy B/C. Cả hai dùng cùng mô phỏng và hàm đánh giá do bên gọi cung cấp. | [ai/index.ts](../../packages/game-core/src/ai/index.ts) |
| Giao diện renderer và hàm khởi tạo | Màn trận đấu gọi cùng một giao diện cho DOM và PixiJS. Khi mất WebGL, bản DOM nhận snapshot đang chơi. | [board-renderer.ts](../../apps/game-client/src/battle/rendering/board-renderer.ts), [battle-screen.ts](../../apps/game-client/src/battle/battle-screen.ts) |
| Object Pool | Mỗi bàn PixiJS giữ các bộ hiển thị ngọc và dùng lại sprite hạt vỡ. ID ngọc thuộc game-core. Bộ hiển thị có thể nhận ID khác sau khi ngọc cũ rời bàn. | [pixi-board.ts](../../apps/game-client/src/battle/rendering/pixi-board.ts) |
| Trạng thái hoạt động của trận | Mỗi trận có một controller. Nó khóa input trong lúc phát animation, đổi pet hoặc lưu. Tắt Motion kết thúc phần chờ hiển thị và vẫn áp dụng kết quả lượt đã tính. Kết quả thắng/thua thuộc trạng thái game-core. | [battle-controller.ts](../../apps/game-client/src/battle/battle-controller.ts), [battle/types.ts](../../packages/game-core/src/battle/types.ts) |
| Command và replay | Trận PvE ghi thao tác đổi ô, đổi pet, dùng kỹ năng, Ultimate và hết giờ dưới dạng dữ liệu để core có thể phát lại. | [opening.ts](../../packages/game-core/src/campaign/opening.ts) |
| Dependency Injection trên server | AuthModule đăng ký và xuất PrismaService để các phần cần database dùng chung provider trong ứng dụng Nest. Mỗi trận phía client có controller và renderer riêng. | [auth.module.ts](../../apps/game-server/src/auth/auth.module.ts) |

## Kết quả đo Object Pool

Trong Edge headless ở viewport 390 × 844, mở `/practice?seed=1&renderer=pixi` và đổi ô có chỉ số 31 với 32. Đếm lần khởi tạo bộ hiển thị ngọc trong renderer, đợi hết bốn đợt rơi rồi so ID từng ô với kết quả game-core.

| Số bộ hiển thị được tạo | Trước | Sau |
| --- | ---: | ---: |
| Khi dựng bàn | 49 | 49 |
| Tạo thêm trong lượt | 17 | 0 |

Mỗi bộ gồm một Container và hai Sprite. Pool thu lại bộ cũ trước khi gán ngọc mới, đặt lại kích thước hiển thị, thứ tự lớp và hình ngọc. Mỗi lần thu hồi tăng số phiên để callback animation cũ không thể sửa ngọc tiếp theo. Khi renderer bị hủy, PixiJS giải phóng cả các bộ đang ẩn cùng layer. Phép đo này chỉ đếm đối tượng hiển thị ngọc. Muốn đánh giá độ mượt trên điện thoại cần đo thời gian khung hình trên thiết bị thật.

## Đề xuất Game Manager

Hiện `bootstrap.ts` chọn điểm vào theo URL. `main.ts` quyết định dựng lại màn theo phiên đăng nhập và thông tin người chơi. `app/player-screen.ts` chuyển giữa tạo nhân vật, sảnh và bản đồ, đồng thời thu dọn listener và hiệu ứng. Phòng tập và trận PvE được khởi động riêng qua URL.

**Phương án đề xuất** là thêm `apps/game-client/src/app/game-manager.ts` để sở hữu vòng đời của màn đang gắn vào trang. Tạo một instance tại điểm khởi tạo cần dùng và truyền trực tiếp cho nơi điều phối màn. Cách này gom được các quyết định về dựng và hủy màn, đồng thời cho phép mỗi test tạo một instance độc lập. Chi phí chính là phải chuyển quyền sở hữu từng bước để tránh hai nơi cùng hủy màn.

| Bước | Phạm vi | Điều kiện nghiệm thu |
| --- | --- | --- |
| 1 | Bắt đầu ở luồng đã đăng nhập. Chuyển việc giữ khóa nhận diện màn và hàm thu dọn từ `main.ts` sang manager. Khi thay hoặc đóng màn, gọi hàm thu dọn của màn cũ đúng một lần. | Refresh phiên cùng người chơi giữ form, trạng thái sảnh và vị trí cuộn. Đổi tài khoản hoặc đăng xuất hủy màn cũ. |
| 2 | Nếu chuyển việc tải màn bất đồng bộ vào manager, dùng AbortSignal hoặc số phiên để loại kết quả tải cũ. Giữ một nguồn quyết định route và hỗ trợ Back/Forward. | Thoát màn khi đang tải rồi quay lại chỉ dựng màn hiện tại. Popup và listener không nhân đôi. |
| 3 | Nếu các màn trận sau này chuyển trong cùng trang, cho manager nhận hàm thu dọn của màn trận. BattleController vẫn khóa lượt, renderer vẫn quản lý pool và texture. | Kiểm tra Practice, PvE, Retry, Next, Back, mất WebGL và rời màn trong lúc phát hiệu ứng. |

**Phương án ít thay đổi hơn** là tiếp tục để mỗi điểm vào quản lý vòng đời hiện tại. Chi phí chuyển đổi thấp và phù hợp khi luồng màn hình còn ổn định. Đổi lại, mỗi luồng mới phải kiểm tra lại việc hủy listener và xử lý request về muộn ở nhiều file.

**State machine cho trận** nên là một quyết định riêng. Nếu thêm nhiều hành động chen giữa lượt, có thể khai báo bảng chuyển pha trong `BattleController` và test các chuyển pha bị cấm. Cần phân biệt trạng thái hoạt động của UI với trạng thái chiến đấu dùng để replay trên server. Việc này chủ yếu giúp kiểm soát luồng, còn lợi ích hiệu năng cần được đo riêng.
