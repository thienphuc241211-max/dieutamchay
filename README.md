# Diệu Tâm Chay — Website Chính Thức (`dieutamchay.com`)

Website giới thiệu nhà hàng ẩm thực chay thanh tịnh **Diệu Tâm Chay**, triển khai miễn phí qua **GitHub Pages** gắn tên miền riêng `dieutamchay.com` và **quản trị nội dung trực tiếp bằng Google Sheets**.

## Tính năng nổi bật

- **Quản trị trực tiếp bằng Google Sheets (`ThongTinQuan`, `ThucDon`, `MamCo`, `DanhGia`)**: sửa giá, thêm/ẩn món, gạt trạng thái **Tạm hết hôm nay (`TAM_HET`)**, bật dải thông báo ngày Rằm/Mùng 1 ngay trên điện thoại hoặc máy tính — website cập nhật trong vài giây, có cache và dữ liệu dự phòng trên GitHub nên không bao giờ gián đoạn.
- **Trang kiểm tra & hướng dẫn quản trị (`quan-tri.html`)**: tải file Excel mẫu, dán link Google Sheet để kiểm tra dữ liệu 4 tab và xem thử trực tiếp trước khi lưu.
- **Tự động chuyển đổi link ảnh Google Drive**: chỉ cần dán link chia sẻ ảnh Google Drive vào cột `hinh_anh` trên Sheets.
- **Thực đơn tương tác**: lọc theo danh mục (tự sinh thêm nếu bạn thêm nhóm mới trên Sheets), tìm kiếm tiếng Việt không dấu, lọc món *Bán chạy* và *Không ngũ tân*.
- **Phiếu Chọn Món & Đặt Bàn qua Zalo**: tự tạo tin nhắn gọn đẹp để sao chép và mở thẳng chat Zalo của quán.
- **Chuẩn SEO & GitHub Pages**: có sẵn `CNAME`, `.nojekyll`, `robots.txt`, `sitemap.xml`, `404.html`, Open Graph và JSON-LD `Restaurant`.

---

## Cấu trúc thư mục

```text
dieutamchay/
├── index.html                    # Trang chủ hoàn chỉnh
├── quan-tri.html                 # Trang hướng dẫn & kiểm tra kết nối Google Sheets (noindex)
├── 404.html                      # Trang báo lỗi 404 thân thiện
├── CNAME                         # Tên miền GitHub Pages: dieutamchay.com
├── .nojekyll                     # Tắt Jekyll để GitHub Pages phục vụ trực tiếp
├── robots.txt                    # Cấu hình bot tìm kiếm
├── sitemap.xml                   # Sơ đồ trang web
├── data/
│   └── site-data.js              # ★ Dán googleSheets.sheetId & dữ liệu dự phòng tại đây
└── assets/
    ├── css/styles.css            # Giao diện & responsive
    ├── js/sheets-sync.js         # Bộ đọc CSV Google Sheets, cache & chuyển link ảnh Drive
    ├── js/app.js                 # Xử lý thực đơn, phiếu chọn món, đặt bàn, trạng thái hết món
    ├── downloads/
    │   └── DieuTamChay_QuanTri_GoogleSheets_Mau.xlsx   # File mẫu 5 tab nhập lên Google Sheets
    └── images/                   # Hình ảnh món ăn, không gian & favicon
```

---

## 1. Quản trị nội dung bằng Google Sheets (4 bước làm 1 lần)

1. Tải file mẫu [`assets/downloads/DieuTamChay_QuanTri_GoogleSheets_Mau.xlsx`](assets/downloads/DieuTamChay_QuanTri_GoogleSheets_Mau.xlsx) lên Google Drive → chuột phải chọn **Mở bằng Google Trang tính** → vào **Tệp → Lưu dưới dạng Google Trang tính**.
2. Bấm nút **Chia sẻ (Share)** → Quyền truy cập chung chọn **Bất kỳ ai có đường liên kết** → vai trò **Người xem (Viewer)**.
3. Mở trang `https://dieutamchay.com/quan-tri.html`, dán link Google Sheets để kiểm tra cả 4 tab (`ThongTinQuan`, `ThucDon`, `MamCo`, `DanhGia`) và bấm **Xem thử website với Sheet này**.
4. Dán `sheetId` vào mục `googleSheets.sheetId` trong file `data/site-data.js` trên GitHub và bấm **Commit changes**.

Từ đó về sau, bạn chỉ cần sửa nội dung trực tiếp trên Google Sheets (cả trên app điện thoại):
- Cột `trang_thai` trong tab `ThucDon`: `CON_MON` (còn bán), `TAM_HET` (hiện nhãn *Tạm hết hôm nay* & khóa nút chọn món), `AN` (ẩn khỏi web).
- Dòng `thong_bao_dau_trang` trong tab `ThongTinQuan`: điền thông báo lịch Rằm / Mùng 1 / nghỉ lễ (xóa trắng để ẩn).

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

Đăng nhập trang quản lý tên miền **P.A. Vietnam** cho tên miền `dieutamchay.com`, xóa các bản ghi `A` cũ đang trỏ về `103.169.142.0` (cho `@` và `www`) và thêm đúng **5 bản ghi** sau:

| Tên bản ghi (Host) | Loại (Type) | Giá trị (Value / Points to) |
| :--- | :--- | :--- |
| `@` | `A` | `185.199.108.153` |
| `@` | `A` | `185.199.109.153` |
| `@` | `A` | `185.199.110.153` |
| `@` | `A` | `185.199.111.153` |
| `www` | `CNAME` | `thienphuc241211-max.github.io` |

Sau khi lưu DNS (5–30 phút), quay lại **GitHub → Settings → Pages**, chờ **DNS check successful** rồi bật **Enforce HTTPS**.
