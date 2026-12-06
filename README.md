# Diệu Tâm Chay — Cổng Cộng Đồng Quán Chay & Thiện Nguyện (`dieutamchay.com`)

Nền tảng cộng đồng phi lợi nhuận chia sẻ **địa điểm quán chay bình dân, quán chay 0 đồng / tùy tâm, lịch bếp cơm miễn phí** và **các hoạt động thiện nguyện minh bạch** dành cho người dân — vận hành **0 đồng/tháng** bằng **GitHub Pages + Google Sheets + Bản đồ OpenStreetMap (Leaflet)**.

## Tính năng chính

- **Danh bạ & Bản đồ Quán Chay tương tác (Leaflet + OpenStreetMap)**: lọc theo Tỉnh/Thành, Quận/Huyện, Loại hình, Mức giá, *Không ngũ tân*, *Có phát cơm từ thiện*, tìm tiếng Việt không dấu và định vị GPS **Tìm quán gần tôi nhất**.
- **Lịch Bếp Cơm Chay 0 Đồng & Điểm Phát Miễn Phí**: lọc theo khu vực, xem trên bản đồ, 1 chạm chỉ đường Google Maps và sao chép gửi Zalo cho người cần.
- **Lịch Ngày Rằm & Mùng 1 Âm Lịch tự động** (`assets/js/lunar.js`): tính chính xác ngày Âm lịch Việt Nam (`UTC+7`) và đếm ngược ngày chay sắp tới.
- **Hoạt Động Thiện Nguyện & Công Khai Minh Bạch**: phân loại *Sắp diễn ra / Đang thực hiện / Đã hoàn thành*, đọc nhật ký chi tiết, chia sẻ deep-link (`?quan=...`, `?hd=...`) và bảng công khai tiếp nhận hiện vật (tự ẩn nếu không có dòng hiển thị).
- **Quản trị cộng đồng qua Google Sheets 7 tab dữ liệu**: `CaiDatChung`, `QuanChay`, `BepCom0Dong`, `ThienNguyen`, `CongKhaiMinhBach`, `CauChuyen` và **`PhanQuyenAdmin`** — tự bóc tọa độ `@lat,lng` từ link Google Maps và tự chuyển link ảnh Google Drive.
- **Bảo mật trang quản trị (`quan-tri.html`) bằng tài khoản Google (OAuth 2.0)**:
  - Khóa hoàn toàn màn hình quản trị, chỉ cho phép tài khoản Google nằm trong tab **`PhanQuyenAdmin`** (`HOAT_DONG`) đăng nhập (hỗ trợ cả email thường lẫn mã băm SHA-256).
  - Phân quyền `SUPER_ADMIN` (toàn quyền 5 tab) và `KIEM_DUYET` (3 tab duyệt quán chay, bếp 0đ, thiện nguyện).
  - Ghi trực tiếp lên **Google Sheets API v4** bằng OAuth Token của chính Admin (máy chủ Google tự kiểm tra quyền **Người chỉnh sửa / Editor** thật).

## Thiết lập Google OAuth 2.0 Client ID cho `quan-tri.html` (1 lần, miễn phí)

1. Mở https://console.cloud.google.com/ (tài khoản `thienphuc241211@gmail.com`) → tạo Project mới (vd `DieuTamChay`) và bật **Google Sheets API**.
2. Vào **OAuth consent screen / Audience** → chọn **External** → thêm `thienphuc241211@gmail.com` (và các email quản trị khác) vào **Test users**.
3. Vào **Credentials → Create OAuth Client ID (Web application)** → **Authorized JavaScript origins** thêm `https://dieutamchay.com` và `https://www.dieutamchay.com`.
4. Dán **Client ID** vừa tạo vào dòng `google_oauth_client_id` trong tab **`CaiDatChung`** của Google Sheets (`1buNlmQp899kxtYEocQwemvrBCmKsbQBXm86ec86-wfU`).

## Liên kết quản trị nhanh

- **Website chính thức**: https://dieutamchay.com
- **Cổng quản trị Admin (chỉ đăng nhập Google)**: https://dieutamchay.com/quan-tri.html
- **Bảng Google Sheets đang gắn**: https://docs.google.com/spreadsheets/d/1buNlmQp899kxtYEocQwemvrBCmKsbQBXm86ec86-wfU/edit
