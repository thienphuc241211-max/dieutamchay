# Diệu Tâm Chay — Website Chính Thức (`dieutamchay.com`)

Website giới thiệu nhà hàng ẩm thực chay thanh tịnh **Diệu Tâm Chay**, triển khai miễn phí qua **GitHub Pages** gắn tên miền riêng `dieutamchay.com`.

## Tính năng nổi bật

- **Giao diện tĩnh thuần HTML/CSS/JS** — tải cực nhanh, tối ưu di động, không cần bước build phức tạp.
- **Một file dữ liệu trung tâm (`data/site-data.js`)** — dễ dàng cập nhật địa chỉ, số Hotline/Zalo, giờ mở cửa, thực đơn, giá món và bản đồ Google Maps.
- **Thực đơn tương tác**: lọc theo nhóm món, tìm kiếm tiếng Việt không dấu, lọc món *Bán chạy* và *Không ngũ tân*.
- **Phiếu Chọn Món & Đặt Bàn qua Zalo**: thực khách chọn món hoặc điền form đặt bàn, tự động định dạng tin nhắn gọn đẹp, sao chép và mở thẳng chat Zalo của quán.
- **Chuẩn SEO & GitHub Pages**: có sẵn `CNAME`, `.nojekyll`, `robots.txt`, `sitemap.xml`, `404.html`, Open Graph và JSON-LD `Restaurant`.

---

## Cấu trúc thư mục

```text
dieutamchay/
├── index.html              # Trang chủ hoàn chỉnh
├── 404.html                # Trang báo lỗi 404 thân thiện
├── CNAME                   # Tên miền GitHub Pages: dieutamchay.com
├── .nojekyll               # Tắt Jekyll để GitHub Pages phục vụ trực tiếp
├── robots.txt              # Cấu hình bot tìm kiếm
├── sitemap.xml             # Sơ đồ trang web
├── data/
│   └── site-data.js        # ★ CHỈNH SỬA THÔNG TIN QUÁN & THỰC ĐƠN TẠI ĐÂY
└── assets/
    ├── css/styles.css      # Giao diện & responsive
    ├── js/app.js           # Xử lý thực đơn, phiếu chọn món, đặt bàn
    └── images/             # Hình ảnh món ăn, không gian & favicon
```

---

## 1. Cách cập nhật thông tin thật của quán

Mở file `data/site-data.js` (trên máy hoặc sửa trực tiếp ngay trên GitHub):

1. Đổi `isSampleData: true` thành `isSampleData: false` (để ẩn dải thông báo dữ liệu mẫu ở đầu trang).
2. Cập nhật mục `contact`:
   - `phoneDisplay`, `phoneRaw`, `zaloNumber`
   - `addressLine`, `addressNote`
   - `googleMapsUrl` và `googleMapsEmbedUrl` (lấy từ Google Maps → **Chia sẻ** → **Nhúng bản đồ**)
   - `hours` (giờ mở cửa ngày thường & ngày Rằm/Mùng 1)
3. Cập nhật danh sách món trong `menuItems` và mâm cỗ trong `combos`.
4. Nếu muốn thay ảnh thật của quán, thay các ảnh tương ứng trong `assets/images/` (khuyến nghị tỷ lệ 4:3, dung lượng dưới 300 KB).

---

## 2. Hướng dẫn bật GitHub Pages

1. Truy cập repo: `https://github.com/thienphuc241211-max/dieutamchay`
2. Vào **Settings** → **Pages** (thanh menu bên trái).
3. Ở mục **Build and deployment**:
   - **Source**: chọn `Deploy from a branch`
   - **Branch**: chọn `main` và thư mục `/ (root)` → bấm **Save**.
4. Ở mục **Custom domain**: GitHub sẽ tự đọc file `CNAME` (`dieutamchay.com`). Sau khi cấu hình DNS bên dưới thành công, tích chọn **Enforce HTTPS**.

---

## 3. Hướng dẫn trỏ DNS tại P.A. Vietnam về GitHub Pages

Đăng nhập trang quản lý tên miền **P.A. Vietnam** (`support.pavietnam.vn` / `dotvn.pavietnam.vn`) cho tên miền `dieutamchay.com`, xóa các bản ghi `A` cũ đang trỏ về `103.169.142.0` (cho `@` và `www`) và thêm đúng **5 bản ghi** sau:

| Tên bản ghi (Host) | Loại (Type) | Giá trị (Value / Points to) |
| :--- | :--- | :--- |
| `@` | `A` | `185.199.108.153` |
| `@` | `A` | `185.199.109.153` |
| `@` | `A` | `185.199.110.153` |
| `@` | `A` | `185.199.111.153` |
| `www` | `CNAME` | `thienphuc241211-max.github.io` |

> **Lưu ý:** Sau khi lưu DNS (thường cập nhật trong 5 – 30 phút), quay lại **GitHub → Settings → Pages**, chờ dấu tích xanh **DNS check successful** rồi bật **Enforce HTTPS** để `https://dieutamchay.com` và `https://www.dieutamchay.com` đều chạy chứng chỉ SSL miễn phí.
