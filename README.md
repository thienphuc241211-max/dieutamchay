# Diệu Tâm Chay — Cổng Cộng Đồng Quán Chay & Thiện Nguyện (`dieutamchay.com`)

Nền tảng cộng đồng phi lợi nhuận chia sẻ **địa điểm quán chay bình dân, quán chay 0 đồng / tùy tâm, lịch bếp cơm miễn phí** và **các hoạt động thiện nguyện minh bạch** dành cho người dân — vận hành **0 đồng/tháng** bằng **GitHub Pages + Google Sheets + Bản đồ OpenStreetMap (Leaflet)**.

## Tính năng chính

- **Danh bạ & Bản đồ Quán Chay tương tác (Leaflet + OpenStreetMap)**: lọc theo Tỉnh/Thành, Quận/Huyện, Loại hình, Mức giá, *Không ngũ tân*, *Có phát cơm từ thiện*, tìm tiếng Việt không dấu và định vị GPS **Tìm quán gần tôi nhất**.
- **Lịch Bếp Cơm Chay 0 Đồng & Điểm Phát Miễn Phí**: lọc theo khu vực, xem trên bản đồ, 1 chạm chỉ đường Google Maps và sao chép gửi Zalo cho người cần.
- **Lịch Ngày Rằm & Mùng 1 Âm Lịch tự động** (`assets/js/lunar.js`): tính chính xác ngày Âm lịch Việt Nam (`UTC+7`) và đếm ngược ngày chay sắp tới.
- **Hoạt Động Thiện Nguyện & Công Khai Minh Bạch**: phân loại *Sắp diễn ra / Đang thực hiện / Đã hoàn thành*, đọc nhật ký chi tiết, chia sẻ deep-link (`?quan=...`, `?hd=...`, `?bai=...`) và bảng công khai tiếp nhận hiện vật.
- **Menu Header & Chuyên Mục Nội Dung Động (Zero-Code)**: bật/tắt, đổi tên, sắp xếp lại menu trên Header và tạo thêm chuyên mục mới (như *Link thiện nguyện* chia sẻ liên kết Facebook, TikTok, YouTube, Báo chí kèm lọc theo nền tảng và khung lưu ý an toàn) hoàn toàn trên Google Sheets mà không cần sửa mã nguồn.
- **Quản trị nội bộ bảo mật 2 lớp (Google OAuth 2.0 + Google Sheets API v4)**: màn hình quản trị khóa tuyệt đối, chỉ tài khoản Google được phân quyền (hỗ trợ mã băm SHA-256) và có quyền *Editor* trên Google Sheets mới đăng nhập và ghi dữ liệu.

## Liên kết

- **Website chính thức**: https://dieutamchay.com
