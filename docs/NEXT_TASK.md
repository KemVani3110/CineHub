# Việc tiếp theo của CineHub

- [x] Kiểm tra độ nét ảnh nền Hero trên điện thoại. Người dùng đã xác nhận ảnh ổn.
- [ ] **Kiểm tra Hero mobile trên điện thoại thật.** Vuốt ngang để đổi một slide và xác nhận tiêu đề cũ biến mất ngay. Skeleton hiện ở lần tải đầu và được ẩn khi đổi phim. Kiểm tra lại tự chuyển slide khi để yên.
- Mặc định áp dụng các yêu cầu chỉnh giao diện cho bản `/mobile`. Chỉ sửa giao diện web khi người dùng yêu cầu rõ.
- [x] Thêm loading skeleton cho `/mobile`, gồm các trang người dùng, màn xem phim và tập phim, Admin và Moderation.
- [x] **Xử lý cảnh báo `node-domexception@1.0.0`.** Gói tương thích nội bộ chuyển import của `fetch-blob` sang `DOMException` có sẵn trong Node.js. Đã kiểm tra bằng `npm ci` và build production.
- [x] **Sửa ảnh nền chồng lớp ở trang chi tiết responsive.** `DetailParallaxHero` dùng một backdrop. Đã kiểm tra ảnh thật và poster riêng của *Avengers: Doomsday* ở khung 620 px và 667 px.
