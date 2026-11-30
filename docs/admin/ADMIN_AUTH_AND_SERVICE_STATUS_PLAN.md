# Gemora · Kế hoạch ngày 1 cho dashboard quản trị

## Kết quả bàn giao

Quản trị viên đăng nhập bằng email tại dashboard, mở trang **Tình trạng dịch vụ**, tải lại trang vẫn giữ phiên và đăng xuất được. Trên cùng một API quản trị, phiên ADMIN nhận `200`, phiên PLAYER đang hoạt động nhận `403`, khách nhận `401`. Trang hiển thị hai kết quả độc lập lấy từ game-server cho Game API và PostgreSQL.

Đây là phần kết nối và xác thực của [kế hoạch quản trị 4–5 ngày](ADMIN_OPERATIONS_PLAN.md). Ước lượng một ngày cho một người, với PostgreSQL đã áp dụng migration của dự án và luồng đăng nhập game đang hoạt động. Danh sách người chơi, phiếu phản ánh và số liệu tổng quan thuộc các ngày sau.

## Điểm xuất phát và hợp đồng HTTP

Dashboard React đang mở trực tiếp giao diện mẫu từ `App.tsx`. Game client đã có Vite proxy ở cổng 8080, còn Vite admin ở cổng 8081 chưa có proxy. Backend đã có cookie HttpOnly `gemora_session`, `SessionGuard` và hai vai trò trong Prisma. `AuthSecurity` chỉ nhận lệnh ghi JSON từ `APP_ORIGIN`. Google callback cũng dùng origin này. Hai endpoint health đã hoạt động độc lập với phiên đăng nhập theo thiết kế trong mã.

Các đường dẫn dưới đây cùng có tiền tố `/api/v1`.

| Phương thức và đường dẫn | Hiện trạng | Dashboard sử dụng |
| --- | --- | --- |
| `POST /auth/login` | Đã có | Gửi email/mật khẩu dưới dạng JSON. Server trả `200` và đặt cookie. Tiếp tục gọi `/admin/me` để xác nhận quyền. |
| `GET /admin/me` | Đề xuất thêm | Dùng sau đăng nhập và khi tải lại. `200` trả `{ admin: { id, email, role: "ADMIN" } }`. `401` cho phiên thiếu/hết hạn/bị thu hồi hoặc tài khoản bị khóa. `403` cho phiên PLAYER hợp lệ. |
| `POST /auth/logout` | Đã có | Gửi JSON `{}`. Khi nhận `204`, xóa trạng thái dashboard và trở về form đăng nhập. Nếu lỗi mạng, cho thử lại. |
| `GET /health` | Đã có, công khai | `200 { "status": "ok" }` xác nhận game-server trả lời. |
| `GET /health/ready` | Đã có, công khai | `200 { "status": "ok", "database": "ready" }` xác nhận PostgreSQL và các bảng được kiểm tra đã sẵn sàng. Lỗi readiness của Gemora trả `503`. |

**Lựa chọn kiến trúc đề xuất.** Tái sử dụng phiên game giúp giữ một cơ chế tạo, hết hạn, thu hồi và khóa phiên. Đổi lại, trên localhost, game và admin cùng tên cookie và hostname nên hai tab khác cổng có thể ảnh hưởng đến tài khoản đang đăng nhập. Phiên admin riêng phù hợp nếu cần dùng đồng thời hai vai trò trong cùng hồ sơ trình duyệt, nhưng cần thêm vòng đời cookie và kiểm thử đăng xuất. Với mục tiêu ngày 1, chọn phiên hiện có và demo bằng hai browser context độc lập. Việc cấp quyền trên mọi request thuộc trách nhiệm của server. [Hướng dẫn phân quyền của OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)

## Thứ tự triển khai

| Bước | Thời lượng | Công việc và tệp chính | Mốc kiểm tra để chuyển bước |
| --- | --- | --- | --- |
| 1. Nối dashboard với server | 45 phút | Thêm proxy `/api` tới `http://127.0.0.1:3000` và `strictPort: true` trong `apps/admin-dashboard/vite.config.ts`. Gọi URL tương đối cùng origin. | Mở `http://localhost:8081/api/v1/health` qua Vite nhận JSON của Gemora. |
| 2. Cho phép đăng nhập từ dashboard | 60 phút | Thêm `ADMIN_ORIGIN` vào `auth.settings.ts` và `.env.example` của game-server. Dùng giá trị dev `http://localhost:8081`. Trong `auth.security.ts`, cho origin này gửi JSON tới hai thao tác login/logout dùng chung. Giữ kiểm tra origin chính xác, kiểu JSON, giới hạn tần suất và chính sách hiện có của các lệnh game. Google callback tiếp tục dựa vào `APP_ORIGIN`. | Đăng nhập từ 8081 thành công với tài khoản thử. Origin lạ bị từ chối. Đăng nhập game từ 8080 vẫn thành công. |
| 3. Cấp tài khoản và bảo vệ API | 90 phút | Thêm lệnh CLI nội bộ trong `apps/game-server/scripts/` để tạo tài khoản ADMIN chuyên dụng. Tạo `AdminModule`, `AdminController`, `AdminGuard` dưới `src/admin/`. Import `AuthModule` và đăng ký module tại `app.module.ts`. Khai báo hợp đồng API, xác thực cookie và mã lỗi trong OpenAPI. | Gọi trực tiếp cùng `GET /admin/me`, đối chiếu lần lượt ADMIN `200`, PLAYER `403`, khách `401`. |
| 4. Dựng đăng nhập và khôi phục phiên | 75 phút | Tại `apps/admin-dashboard/src/`, thêm lớp gọi API mỏng và form đăng nhập. Đặt bước kiểm tra phiên trước khi render khung quản trị trong `App.tsx`. Thay “Admin demo” bằng email server trả về. | Admin chưa có nhân vật vẫn vào được, tải lại vẫn thấy đúng tài khoản. Đăng xuất xong, tải lại trở về form. |
| 5. Dựng trang Tình trạng dịch vụ | 75 phút | Thêm trang vào điều hướng, chọn làm trang mở đầu của đợt này. Gọi hai health endpoint ngay khi mở trang. Mỗi dòng có tên dịch vụ, kết quả bằng chữ, thời điểm kiểm tra và thời gian phản hồi HTTP đo từ trình duyệt. Dữ liệu mẫu và bộ chọn Preview không chi phối trang này. | Hai dòng khớp riêng với từng response trong Network. Nút **Kiểm tra lại** chạy ngay khi dịch vụ phục hồi. |
| 6. Nghiệm thu | 105 phút | Bổ sung ca phân quyền vào test tích hợp, cập nhật danh sách route trong test OpenAPI và kiểm thử trình duyệt tại origin 8081. Chạy build và các ca bên dưới. | Có kết quả HTTP từ server cho cả ba vai trò, kết quả health thật khi hệ thống tốt và kiểm thử được các trạng thái lỗi. |

Tổng 7 giờ 30 phút, có thể dành 30 phút cuối ngày cho lỗi môi trường.

### Chi tiết cấp tài khoản và kiểm tra quyền

- CLI nhận email của tài khoản quản trị mới và đọc mật khẩu qua nhập ẩn hoặc nguồn bí mật của môi trường chạy. Dùng quy tắc chuẩn hóa email, kiểm tra mật khẩu và băm Argon2id của dự án. Nếu email đã thuộc PLAYER, kết thúc với thông báo trùng tài khoản. Nếu đã là ADMIN, báo trạng thái hiện tại, giữ mật khẩu và trạng thái khóa. Public register tiếp tục tạo PLAYER. Schema hiện tại đủ cho bước này.
- Gắn `@UseGuards(AuthSecurity, SessionGuard, AdminGuard)` ở cấp controller quản trị. `SessionGuard` dùng cookie để nạp lại user từ DB. `AdminGuard` đọc đúng `req.auth.user.role`, chỉ cho `ADMIN` qua. Mọi controller quản trị bổ sung sau này phải áp dụng cùng chính sách. DTO chỉ trả ba trường đã mô tả.
- Khi dashboard mở hoặc tải lại, chờ `/admin/me` trước khi hiện nội dung. `401` mở form, `403` hiện “Tài khoản này không có quyền quản trị” cùng nút đổi tài khoản. Lỗi mạng hoặc `5xx` hiện nút thử lại. Nếu một thao tác quản trị sau đó trả `401/403`, thu giao diện quản trị đang mở ngay. Hai health endpoint luôn có thể trả lời độc lập với vai trò.

### Quy tắc hiển thị tình trạng dịch vụ

| Phản hồi trong cùng lần kiểm tra | Game API | PostgreSQL |
| --- | --- | --- |
| Health `200/ok`, ready `200/ready` | Hoạt động | Sẵn sàng |
| Health `200/ok`, ready trả lỗi readiness `503` đúng định dạng của Gemora | Hoạt động | Chưa sẵn sàng |
| Health `200/ok`, ready hết thời gian chờ, lỗi proxy hoặc dữ liệu sai định dạng | Hoạt động | Chưa xác định |
| Trình duyệt mất kết nối hoặc proxy không nhận được phản hồi Gemora ở cả hai đường dẫn | Không kết nối được | Chưa xác định |
| Health bị lỗi riêng nhưng ready trả `200/ready` | Kiểm tra API gặp lỗi | Sẵn sàng |

Gửi hai GET song song, xử lý kết quả từng request. Kiểm tra lại mỗi 30 giây khi trang đang hiển thị. Đặt timeout cho từng request, bỏ kết quả cũ khi đổi trang và tránh hai lượt kiểm tra ghi đè nhau. Trong lúc chờ, hiện “Đang kiểm tra”. Gắn nhãn “Lần thành công gần nhất” nếu giữ kết quả cũ để tham khảo. Thời gian hiển thị là thời gian khứ hồi từ trình duyệt đến endpoint.

Nếu PostgreSQL gặp lỗi sau khi admin đã vào trang, dashboard vẫn có thể nhận kết quả readiness vì hai probe công khai. Nếu tải lại đúng lúc DB lỗi, xác minh phiên cũng có thể lỗi. Khi đó hiển thị “Chưa xác minh được phiên” và cho thử lại. Nếu game-server chưa khởi động được, trình duyệt chỉ kết luận được rằng chưa kết nối tới API.

## Kịch bản nghiệm thu

| Ca | Thao tác | Kết quả đạt |
| --- | --- | --- |
| A1 · ADMIN | Đăng nhập bằng form 8081, mở trang trạng thái rồi nhấn F5. | Login `200`, `/admin/me` trả `200` cả trước và sau F5. Đúng email admin, kể cả khi chưa tạo nhân vật. |
| A2 · PLAYER | Dùng browser context khác đăng nhập game bằng người chơi ACTIVE. Qua session đó, gọi trực tiếp `GET /api/v1/admin/me` vào game-server. Kiểm tra `GET /api/v1/auth/me` bằng cùng cookie. | `/auth/me` trả `200` với role PLAYER và `/admin/me` trả `403`. Không dùng việc ẩn menu làm bằng chứng. |
| A3 · Khách, phiên mất hiệu lực | Gọi route quản trị với context mới. Lặp lại sau logout, với phiên hết hạn và tài khoản đang khóa. | Cùng route trả `401`. Sau logout, nhấn Back hoặc F5 không mở được nội dung quản trị. |
| A4 · Quyền thay đổi | Trong DB test, đổi ADMIN thành PLAYER khi phiên còn hiệu lực và gọi lại route quản trị. | Lần gọi tiếp theo trả `403`. |
| A5 · Origin | Thử login/logout hợp lệ từ origin admin. Chạy lại đăng nhập của game, kiểm tra origin ngoài danh sách và kiểm thử callback Google hiện có. | Game và admin hoạt động đúng origin đã cấu hình. Lệnh ghi từ origin lạ trả `403`. |
| S1 · Hệ thống sẵn sàng | Mở trang với server và DB test đã migrate. Đối chiếu hai request trong Network ở lần mở và lần làm mới. | Health và ready thực sự trả `200`. UI hiện “Hoạt động” và “Sẵn sàng”, cập nhật thời điểm kiểm tra. |
| S2 · DB chưa sẵn sàng | Sau khi có phiên admin, dùng test backend cho truy vấn readiness lỗi để xác nhận `503`. Ở test giao diện, tái hiện đúng phản hồi đó trong khi health vẫn `200`. | API vẫn “Hoạt động”, DB “Chưa sẵn sàng”. Khi ready trở lại `200`, làm mới hiển thị phục hồi. |
| S3 · API không tới được | Khi trang đang mở, mô phỏng mất kết nối cho cả hai request, sau đó bật lại. | API “Không kết nối được”, DB “Chưa xác định”. Không gắn nhãn DB hỏng từ lỗi mạng. |

**Lệnh kiểm tra sau khi triển khai.** Chuẩn bị `TEST_DATABASE_URL` trỏ đến DB riêng có tên kết thúc bằng `_test` và đã migrate. Chạy `npm run test:auth`, `npm run test:db`, `npm run test:docs`, `npm run build:server`, `npm run build -w @gemora/admin-dashboard`. Bổ sung một bài Playwright chạy qua cổng 8081 cho A1, A2 và S1–S3. Giữ kết quả test tích hợp cho `200/403/401` và ảnh hai dòng API/DB làm bằng chứng demo. Các lệnh trên là bước thực hiện của ngày triển khai.
