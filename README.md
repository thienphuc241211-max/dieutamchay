# Diệu Tâm Chay — Cổng Cộng Đồng Quán Chay & Thiện Nguyện (`dieutamchay.com`)

Nền tảng cộng đồng phi lợi nhuận chia sẻ **địa điểm quán chay bình dân, quán chay 0 đồng / tùy tâm, lịch bếp cơm miễn phí** và **các hoạt động thiện nguyện minh bạch** dành cho người dân — vận hành **0 đồng/tháng** bằng **GitHub Pages + Google Sheets + Bản đồ OpenStreetMap (Leaflet)**.

## Tính năng chính

- **Danh bạ & Bản đồ Quán Chay tương tác (Leaflet + OpenStreetMap)**: lọc theo Tỉnh/Thành, Quận/Huyện, Loại hình, Mức giá, *Không ngũ tân*, *Có phát cơm từ thiện*, tìm tiếng Việt không dấu và định vị GPS **Tìm quán gần tôi nhất**.
- **Lịch Bếp Cơm Chay 0 Đồng & Điểm Phát Miễn Phí**: lọc theo khu vực, xem trên bản đồ, 1 chạm chỉ đường Google Maps và sao chép gửi Zalo cho người cần.
- **Lịch Ngày Rằm & Mùng 1 Âm Lịch tự động** (`assets/js/lunar.js`): tính chính xác ngày Âm lịch Việt Nam (`UTC+7`) và đếm ngược ngày chay sắp tới.
- **Hoạt Động Thiện Nguyện & Công Khai Minh Bạch**: phân loại *Sắp diễn ra / Đang thực hiện / Đã hoàn thành*, đọc nhật ký chi tiết, chia sẻ deep-link (`?quan=...`, `?hd=...`) và bảng công khai tiếp nhận hiện vật (tự ẩn nếu không có dòng hiển thị).
- **Quản trị cộng đồng qua Google Sheets 6 tab**: `CaiDatChung`, `QuanChay`, `BepCom0Dong`, `ThienNguyen`, `CongKhaiMinhBach`, `CauChuyen` — tự bóc tọa độ `@lat,lng` từ link Google Maps và tự chuyển link ảnh Google Drive.
- **Cổng kiểm duyệt an toàn**: mọi đề xuất quán mới, điểm phát cơm 0đ hoặc đăng ký Tình nguyện viên do cộng đồng gửi đều qua Ban điều phối xác minh trước khi chuyển trạng thái `DA_DUYET` trên Google Sheets.

## Cấu trúc dự án

```text
dieutamchay/
├── index.html                  # Trang chủ Cổng Cộng Đồng Quán Chay & Thiện Nguyện
├── quan-tri.html               # Trang kiểm tra đồng bộ 6 tab Google Sheets (noindex)
├── 404.html                    # Trang báo lỗi 404
├── CNAME                       # dieutamchay.com
├── .nojekyll                   # Phục vụ trực tiếp trên GitHub Pages
├── data/
│   └── site-data.js            # Cấu hình Sheet ID & dữ liệu dự phòng
└── assets/
    ├── css/styles.css          # Giao diện Thiền vị ấm áp (responsive 360px–1440px+)
    ├── js/lunar.js             # Tính Lịch Âm Việt Nam (UTC+7)
    ├── js/sheets-sync.js       # Bộ đọc 6 tab Google Sheets CSV (&headers=1)
    ├── js/app.js               # Bộ lọc, GPS, bản đồ Leaflet, modal & form đóng góp
    ├── downloads/
    │   └── DieuTamChay_QuanTri_CongDong_Mau.xlsx
    └── images/                 # Ảnh quán chay, bếp 0đ, thiện nguyện & favicon
```

## Liên kết quản trị nhanh

- **Website chính thức**: https://dieutamchay.com
- **Trang kiểm tra Google Sheets**: https://dieutamchay.com/quan-tri.html
- **Bảng Google Sheets đang gắn**: `1buNlmQp899kxtYEocQwemvrBCmKsbQBXm86ec86-wfU`
