# Kế hoạch rã trang bị hàng loạt tại Forge

Ngày 10/12/2026. Túi Equipment có 60 ô trang bị chưa đeo. Túi Items có 30 ô, mỗi ô chứa một loại vật phẩm. Phần dưới là thiết kế đề xuất cho Forge.

## Thao tác của người chơi

1. Trong **Forge → Dismantle**, thêm nút **Select multiple** ngay trên lưới. Khi mở chế độ này, danh sách chọn bắt đầu trống. Người chơi chạm từng bản trang bị để chọn hoặc bỏ chọn. Dấu tích nằm ở góc trên bên phải, dành góc trái cho cấp nâng và cạnh dưới cho số sao.
2. Hai thao tác **Select 3★ +0** và **Clear** giúp dọn túi sau khi summon. Chọn nhanh chỉ thêm các bản 3★ cấp +0 có thể rã vào lựa chọn hiện tại. Có thể chọn riêng một số bản trùng tên. Đồ pet đang đeo tiếp tục nằm ngoài danh sách rã.
3. Trên desktop, khung chi tiết bên phải chuyển thành tổng kết số món, số đá nhận và mức sử dụng túi sau khi rã. Trên điện thoại, tổng kết và nút **Review** nằm dưới lưới cuộn. Người chơi có thể cuộn tới ô 60 rồi quay lại kiểm tra các món đã tích.
4. **Review** mở danh sách xác nhận, gộp các bản cùng mã và cấp thành một dòng có số lượng. Món 4★, 5★ hoặc đã nâng cấp được ghi rõ sao và cấp. **Back** cho sửa lựa chọn. **Confirm dismantle** gửi một yêu cầu cho cả lượt. Khi thành công, hiển thị số món đã rã, số đá thực nhận và cập nhật số ô cùng số dư đá.

**Ví dụ từ ảnh Forge.** Người chơi có 13 món và 2 Upgrade Stones. Nếu tự chọn 8 Wind Feather 3★ cấp +0, phần xem trước hiển thị 8 món, +8 đá, túi 13/60 → 5/60 và số dư đá 2 → 10. Fang Charm +2 vẫn ở trong túi.

## Quy tắc đề xuất

| Trang bị | Chọn nhanh | Chọn tay | Số đá mỗi bản |
| --- | --- | --- | --- |
| 3★ +0 | Có | Có | 1 |
| 3★ đã nâng |  | Có, hiện cấp ở bước xác nhận | 1 |
| 4★ |  | Có, hiện sao và cấp | 3 |
| 5★ |  | Có, hiện sao và cấp | 9 |
| Pet đang đeo hoặc món chưa có giá trị rã |  |  | 0 |

Mỗi bản dùng giá trị của `salvageYield(itemCode)` như khi rã lẻ. Cấp nâng không hoàn lại đá hay vảy đã tiêu. Chọn nhanh theo điều kiện 3★ +0 giúp dọn đồ thường sau khi quay. Mở chọn nhanh 4★ sẽ bớt thao tác khi túi có nhiều đồ tím, nhưng cũng dễ chọn cả mảnh bộ người chơi định giữ. Đề xuất v1 cho chọn tay đồ 4★, 5★ và đồ đã nâng.

## Triển khai

| Bước | Phần cần làm | Điều kiện hoàn thành |
| --- | --- | --- |
| 1. Giao diện Forge | Bổ sung trạng thái chọn nhiều trong `apps/game-client/src/home/inventory.ts` và bố cục ở `inventory.css`. Theo dõi từng bản bằng ID, giữ vị trí cuộn khi chọn. Thoát chế độ hoặc chuyển tab sẽ xóa lựa chọn. | Chọn hoặc bỏ chọn một trong hai bản trùng tên chỉ thay đổi đúng một bản. Nút Review chỉ bật khi đã chọn ít nhất một món. |
| 2. API và giao dịch | Thêm `POST /api/v1/players/me/economy/forge/dismantle-batch` cạnh API rã lẻ. Client gửi `requestKey` và danh sách 1–60 cặp `itemId, expectedLevel` khác ID. Server khóa hồ sơ, đọc đủ từng bản, kiểm tra chủ sở hữu, trạng thái chưa đeo, cấp đã xem và giá trị rã. | Cộng một lần tổng đá, xóa đúng các bản đã chọn, ghi số lượng trang bị theo mã trong cùng giao dịch. Nếu một điều kiện thất bại, toàn bộ lượt được hoàn tác. |
| 3. Chống ghi lặp | Tái sử dụng `playerAction` và loại giao dịch `DISMANTLE`. Dùng tiền tố `batch/` cho khóa lượt và SHA-256 của danh sách cặp ID/cấp đã sắp xếp cho trường `argument` dài 64 ký tự. | Gửi lại cùng khóa và danh sách nhận cùng biên nhận. Cùng khóa với lựa chọn khác bị từ chối. Hai lượt chứa cùng một bản chỉ có thể tiêu bản đó một lần. |
| 4. Nối tài khoản và demo | Nối `api/players.ts`, `app/player-screen.ts` và kho demo trong `team/pet-equipment.ts`. Demo kiểm tra toàn bộ lựa chọn rồi cập nhật một lần. Khi mất phản hồi, giữ khóa để thử lại. Khi món vừa được đeo hay nâng ở tab khác, tải lại và yêu cầu xem lại lựa chọn. | Tổng đá và số ô khớp sau khi đóng/mở Forge và tải lại trang, kể cả khi bản được chọn ban đầu nằm cuối túi. |

Sổ giao dịch hiện có đã lưu khóa yêu cầu, tham số và biến động vật phẩm. Phương án trên dùng được với schema hiện tại. API rã lẻ tiếp tục phục vụ thao tác một món.

## Kiểm thử nghiệm thu

- Kiểm tra rã 1 món, 8 bản cùng tên, cả 60 món và lô hỗn hợp 3★/4★/5★. So sánh tổng đá hiển thị với biên nhận server.
- Kiểm tra **Select 3★ +0**, bỏ chọn một bản, hủy trước khi gửi và quay lại từ màn xác nhận. Trên mobile 360 px, thử chọn ô đầu và ô cuối, rồi dùng nút xác nhận.
- Kiểm tra danh sách trống, ID lặp, ID ngoài kho và trường hợp có món vừa được đeo hoặc nâng cấp. Mỗi lỗi phải giữ đủ trang bị và số đá ban đầu.
- Khi Items đang 30/30, lô rã vẫn cộng đá nếu có sẵn stack đá dương. Nếu cần mở thêm một ô đá, báo túi Items đầy và giữ toàn bộ lô.
- Gửi lại yêu cầu sau khi mất phản hồi, chạy hai yêu cầu có ID giao nhau và rã lẻ đồng thời với rã lô. Đối chiếu trang bị, số dư đá và sổ giao dịch sau mỗi trường hợp.
