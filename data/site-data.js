/**
 * ============================================================================
 * DIỆU TÂM CHAY — CỔNG CỘNG ĐỒNG QUÁN CHAY & THIỆN NGUYỆN (dieutamchay.com)
 * ============================================================================
 * Dữ liệu được đồng bộ trực tiếp từ Google Sheets (6 tab):
 *   CaiDatChung | QuanChay | BepCom0Dong | ThienNguyen | CongKhaiMinhBach | CauChuyen
 *
 * File này đóng vai trò:
 *   1. Lưu cấu hình Sheet ID để website tự đồng bộ trực tuyến.
 *   2. Dữ liệu dự phòng (fallback) hiển thị tức thì 0ms nếu mạng chậm hoặc chưa mở Sheets.
 * ============================================================================
 */

window.DIEU_TAM_DATA = {
  googleSheets: {
    sheetId: "1buNlmQp899kxtYEocQwemvrBCmKsbQBXm86ec86-wfU",
    // Tùy chọn dự phòng: ưu tiên lấy tự động từ dòng google_oauth_client_id trong tab CaiDatChung trên Google Sheets
    googleOAuthClientId: "",
    tabs: {
      settings: "CaiDatChung",
      eateries: "QuanChay",
      kitchens: "BepCom0Dong",
      activities: "ThienNguyen",
      transparency: "CongKhaiMinhBach",
      stories: "CauChuyen",
      admins: "PhanQuyenAdmin",
      menus: "MenuHeader",
      dynamicContent: "NoiDungDong"
    },
    timeoutMs: 9000
  },

  // Dải thông báo khẩn / ngày Rằm trên cùng (để trống "" để ẩn)
  announcementText: "",

  // Đổi sang false (hoặc ghi KHONG ở dòng hien_thi_du_lieu_mau trên Google Sheets) khi đã nhập dữ liệu thật
  isSampleData: true,
  sampleNoticeText:
    "Đang hiển thị danh sách quán chay & hoạt động thiện nguyện mẫu — Chủ trang có thể cập nhật dữ liệu thật ngay trên Google Sheets.",

  brand: {
    name: "Diệu Tâm Chay",
    tagline: "Cộng Đồng Quán Chay & Thiện Nguyện",
    shortSlogan: "Chia sẻ quán chay lành · Nối nhịp cầu thiện nguyện · Vì cộng đồng an vui",
    domain: "dieutamchay.com",
    heroEyebrow: "Dự án cộng đồng phi lợi nhuận · 100% miễn phí cho người dân",
    heroTitle: "Chia sẻ quán chay lành,\nnối nhịp cầu thiện nguyện",
    heroSubtitle:
      "Cổng tra cứu quán chay bình dân, quán 0 đồng / tùy tâm, lịch bếp cơm thiện nguyện tại bệnh viện và các hoạt động chung tay vì cộng đồng do người dân cùng vun đắp.",
    heroImage: "assets/images/hero-feast.jpg",
    baseMealsShared: 12500
  },

  contact: {
    coordinatorName: "Ban Điều Phối Diệu Tâm Chay",
    phoneDisplay: "0909 000 000",
    phoneRaw: "0909000000",
    zaloNumber: "0909000000",
    email: "lienhe@dieutamchay.com",
    facebookGroupUrl: "https://facebook.com",
    // Tùy chọn: dán link Google Forms vào tab CaiDatChung trên Google Sheets để mở Form trực tiếp
    formSubmitEateryUrl: "",
    formSubmitCharityUrl: "",
    formVolunteerUrl: ""
  },

  commitments: [
    {
      badge: "01",
      title: "Không Thu Phí Đăng Quán",
      desc: "Mọi quán chay bình dân, quán 0 đồng, quán chay gia đình đều được chia sẻ hoàn toàn miễn phí để phục vụ người dân."
    },
    {
      badge: "02",
      title: "Không Quảng Cáo Làm Phiền",
      desc: "Giao diện thanh sạch, cỡ chữ dễ đọc cho cả người lớn tuổi, không pop-up rác hay bài viết quảng bá sai sự thật."
    },
    {
      badge: "03",
      title: "Kiểm Duyệt & Minh Bạch 100%",
      desc: "Tin cộng đồng gửi lên được xác minh trước khi đăng; không đăng QR kêu gọi tiền mặt tự phát, công khai kết quả rõ ràng."
    }
  ],

  // Danh sách Quán Chay mẫu (tự đồng bộ từ tab QuanChay trên Google Sheets)
  eateries: [
    {
      id: "com-chay-tuy-tam-sen-hong",
      name: "Cơm Chay Tùy Tâm Sen Hồng",
      type: "Quán chay 0đ / Tùy tâm",
      province: "TP. Hồ Chí Minh",
      district: "Quận Bình Thạnh",
      address: "48 Nơ Trang Long, Phường 14, Quận Bình Thạnh (Gần BV Ung Bướu)",
      lat: 10.8056,
      lng: 106.6953,
      mapsUrl: "https://maps.google.com/?q=10.8056,106.6953",
      phone: "0909 111 222",
      hours: "10:30 – 13:30 (Thứ 2 – Thứ 7)",
      priceRange: "0đ / Tùy tâm",
      signatureDishes: "Cơm chay 3 món đổi mỗi ngày, canh rau củ, trà đá miễn phí",
      khongNguTan: true,
      phatComTuThien: true,
      image: "assets/images/dish-nam-kho-to.jpg",
      note: "Quán có thùng tùy tâm, miễn phí hoàn toàn cho bệnh nhân, người lao động khó khăn và sinh viên. Cô chủ nấu rất thanh đạm, sạch sẽ.",
      contributor: "Cô Mai (Bình Thạnh)",
      status: "approved"
    },
    {
      id: "com-chay-binh-dan-an-lac",
      name: "Cơm Chay Bình Dân An Lạc",
      type: "Cơm chay bình dân",
      province: "TP. Hồ Chí Minh",
      district: "Quận Phú Nhuận",
      address: "112 Phan Đình Phùng, Phường 2, Quận Phú Nhuận",
      lat: 10.7968,
      lng: 106.6838,
      mapsUrl: "https://maps.google.com/?q=10.7968,106.6838",
      phone: "0908 234 567",
      hours: "06:30 – 20:30 (Mỗi ngày)",
      priceRange: "Dưới 35k",
      signatureDishes: "Cơm phần 25k, nấm kho tiêu xanh, canh chua chay, bì cuốn 8k",
      khongNguTan: true,
      phatComTuThien: true,
      image: "assets/images/dish-com-la-sen.jpg",
      note: "Hơn 20 món mặn kho xào mỗi trưa, giá chỉ 25.000đ – 30.000đ. Ngày Rằm và Mùng 1 quán thường tặng thêm 100 phần cơm treo.",
      contributor: "Anh Hoàng Nam",
      status: "approved"
    },
    {
      id: "pho-chay-thao-moc-tam-an",
      name: "Phở & Bún Huế Chay Tâm An",
      type: "Bún / Phở chay",
      province: "TP. Hồ Chí Minh",
      district: "Quận 3",
      address: "215 Nguyễn Đình Chiểu, Phường 5, Quận 3",
      lat: 10.7735,
      lng: 106.6889,
      mapsUrl: "https://maps.google.com/?q=10.7735,106.6889",
      phone: "0912 345 678",
      hours: "06:00 – 21:00 (Mỗi ngày)",
      priceRange: "35k – 80k",
      signatureDishes: "Phở nấm thảo mộc 45k, Bún Huế chay 42k, Gỏi cuốn ngũ sắc",
      khongNguTan: true,
      phatComTuThien: false,
      image: "assets/images/dish-pho-nam.jpg",
      note: "Nước dùng ninh hoàn toàn từ củ cải trắng, nấm đông cô và thảo mộc, không bột ngọt. Rất đông khách buổi sáng ngày Rằm.",
      contributor: "Chị Thu Hà (Q.3)",
      status: "approved"
    },
    {
      id: "nha-hang-chay-dieu-tam",
      name: "Nhà Hàng Chay Diệu Tâm Garden",
      type: "Nhà hàng chay",
      province: "TP. Hồ Chí Minh",
      district: "Quận 1",
      address: "68 Trần Quang Khải, Phường Tân Định, Quận 1",
      lat: 10.7909,
      lng: 106.6914,
      mapsUrl: "https://maps.google.com/?q=10.7909,106.6914",
      phone: "0909 456 789",
      hours: "09:00 – 21:30 (Mỗi ngày)",
      priceRange: "Trên 80k",
      signatureDishes: "Lẩu nấm sen, Gỏi ngó sen, Cơm hấp lá sen, Trà sen cổ thụ",
      khongNguTan: true,
      phatComTuThien: true,
      image: "assets/images/space-zen.jpg",
      note: "Không gian yên tĩnh ấm cúng, phù hợp đưa gia đình lớn tuổi đi ăn lễ Rằm. Trích một phần doanh thu định kỳ hỗ trợ bếp cơm bệnh viện.",
      contributor: "Cộng đồng Diệu Tâm",
      status: "approved"
    },
    {
      id: "com-chay-sinh-vien-thu-duc",
      name: "Quán Chay Thiện Duyên (Giá Sinh Viên)",
      type: "Cơm chay bình dân",
      province: "TP. Hồ Chí Minh",
      district: "TP. Thủ Đức",
      address: "42 Võ Văn Ngân, Phường Trường Thọ, TP. Thủ Đức",
      lat: 10.8503,
      lng: 106.7621,
      mapsUrl: "https://maps.google.com/?q=10.8503,106.7621",
      phone: "0933 678 910",
      hours: "07:00 – 20:00 (Mỗi ngày)",
      priceRange: "Dưới 35k",
      signatureDishes: "Cơm chay tự chọn 20k – 25k, hủ tiếu nấm 25k, sâm bí đao 10k",
      khongNguTan: false,
      phatComTuThien: true,
      image: "assets/images/dish-goi-ngo-sen.jpg",
      note: "Cơm thêm và canh miễn phí cho sinh viên, tài xế xe công nghệ. Mùng 1 và Rằm có phục vụ chè đậu xanh miễn phí.",
      contributor: "Nhóm SV Tình Nguyện Thủ Đức",
      status: "approved"
    },
    {
      id: "lau-nam-chay-hoan-hy",
      name: "Lẩu Nấm Chay Hoan Hỷ",
      type: "Nhà hàng chay",
      province: "TP. Hồ Chí Minh",
      district: "Quận 5",
      address: "184 Nguyễn Trãi, Phường 3, Quận 5",
      lat: 10.7573,
      lng: 106.6789,
      mapsUrl: "https://maps.google.com/?q=10.7573,106.6789",
      phone: "0907 789 123",
      hours: "10:00 – 21:30 (Mỗi ngày)",
      priceRange: "35k – 80k",
      signatureDishes: "Lẩu nấm tiêu xanh 160k/nồi, Đậu hũ non sốt nấm, Chả giò sen",
      khongNguTan: true,
      phatComTuThien: false,
      image: "assets/images/dish-lau-nam.jpg",
      note: "Gần Bệnh viện Chợ Rẫy và Đại học Y Dược, dễ đi theo nhóm gia đình 3–5 người.",
      contributor: "Anh Quốc Bảo",
      status: "approved"
    },
    {
      id: "bep-chay-0-dong-go-vap",
      name: "Quán Chay 0 Đồng Hạnh Nguyện",
      type: "Quán chay 0đ / Tùy tâm",
      province: "TP. Hồ Chí Minh",
      district: "Quận Gò Vấp",
      address: "290 Lê Đức Thọ, Phường 6, Quận Gò Vấp",
      lat: 10.8421,
      lng: 106.6742,
      mapsUrl: "https://maps.google.com/?q=10.8421,106.6742",
      phone: "0918 555 444",
      hours: "10:30 – 13:00 (Thứ 3, 5, 7 & Rằm, Mùng 1)",
      priceRange: "0đ / Tùy tâm",
      signatureDishes: "Cơm chay 0 đồng đầy đủ dinh dưỡng, nước sâm thảo mộc",
      khongNguTan: true,
      phatComTuThien: true,
      image: "assets/images/dish-tra-sen.jpg",
      note: "Phục vụ 200 – 300 suất cơm nóng miễn phí mỗi buổi mở cửa. Ai có điều kiện có thể góp gạo, rau củ hoặc phụ bếp cùng bà con.",
      contributor: "Chú Tư (Gò Vấp)",
      status: "approved"
    },
    {
      id: "com-chay-an-nhien-da-lat",
      name: "Cơm Chay Rau Sạch An Nhiên",
      type: "Cơm chay bình dân",
      province: "Lâm Đồng",
      district: "TP. Đà Lạt",
      address: "35 Phan Bội Châu, Phường 1, TP. Đà Lạt",
      lat: 11.9432,
      lng: 108.4368,
      mapsUrl: "https://maps.google.com/?q=11.9432,108.4368",
      phone: "0945 222 333",
      hours: "07:00 – 20:00 (Mỗi ngày)",
      priceRange: "Dưới 35k",
      signatureDishes: "Buffet rau củ Đà Lạt 35k, Lẩu nấm mini, Sữa đậu nành nóng",
      khongNguTan: true,
      phatComTuThien: false,
      image: "assets/images/dish-com-la-sen.jpg",
      note: "Rau củ hái tại vườn Đà Lạt mỗi sáng, cực kỳ tươi ngọt, quán nhỏ ấm áp gần chợ Đà Lạt.",
      contributor: "Bạn Minh Khôi",
      status: "approved"
    },
    {
      id: "quan-chay-co-do-hue",
      name: "Quán Chay Liên Hoa Cố Đô",
      type: "Bún / Phở chay",
      province: "Thừa Thiên Huế",
      district: "TP. Huế",
      address: "09 Lê Quý Đôn, Phường Phú Hội, TP. Huế",
      lat: 16.4637,
      lng: 107.5955,
      mapsUrl: "https://maps.google.com/?q=16.4637,107.5955",
      phone: "0935 888 777",
      hours: "06:30 – 20:30 (Mỗi ngày)",
      priceRange: "Dưới 35k",
      signatureDishes: "Bún bò Huế chay 25k, Bánh bèo nậm lọc chay, Chè hạt sen Huế",
      khongNguTan: true,
      phatComTuThien: true,
      image: "assets/images/dish-pho-nam.jpg",
      note: "Chuẩn vị chay truyền thống xứ Huế, giá rất bình dân, phục vụ niềm nở.",
      contributor: "Chị Thảo Vy (Huế)",
      status: "approved"
    }
  ],

  // Lịch Bếp Cơm Chay 0 Đồng & Điểm Phát Miễn Phí (tab BepCom0Dong)
  charityKitchens: [
    {
      id: "bep-ung-buou",
      name: "Bếp Cơm Chay 0 Đồng — Cổng BV Ung Bướu",
      province: "TP. Hồ Chí Minh",
      district: "Quận Bình Thạnh",
      location: "Trước cổng số 2, Bệnh viện Ung Bướu, Nơ Trang Long, Q. Bình Thạnh",
      lat: 10.8063,
      lng: 106.6946,
      schedule: "Thứ 2, Thứ 4, Thứ 6 hằng tuần",
      time: "10:45 – 12:00 (Hoặc đến khi hết suất)",
      portions: "350 suất cơm nóng + canh",
      organizer: "Nhóm Thiện Nguyện Sen Trắng",
      contact: "0909 111 222 (Cô Mai)",
      mapsUrl: "https://maps.google.com/?q=10.8063,106.6946",
      note: "Ưu tiên bệnh nhân và thân nhân nuôi bệnh; có hộp mang đi gọn sạch.",
      status: "active"
    },
    {
      id: "bep-cho-ray",
      name: "Điểm Phát Cháo & Cơm Chay Sáng — BV Chợ Rẫy",
      province: "TP. Hồ Chí Minh",
      district: "Quận 5",
      location: "Cổng Nguyễn Chí Thanh, Bệnh viện Chợ Rẫy, Quận 5",
      lat: 10.7579,
      lng: 106.6596,
      schedule: "Chủ Nhật hằng tuần & Ngày Rằm, Mùng 1",
      time: "06:30 – 08:00",
      portions: "400 suất cháo nấm + bánh mì chay",
      organizer: "Bếp Chay Diệu Tâm & Phật tử Q.5",
      contact: "0907 789 123 (Anh Bảo)",
      mapsUrl: "https://maps.google.com/?q=10.7579,106.6596",
      note: "Cháo nấm hầm củ quả dễ tiêu hóa cho người bệnh.",
      status: "active"
    },
    {
      id: "bep-chua-tu-tam",
      name: "Cơm Chay Miễn Phí Ngày Rằm & Mùng 1 — Chùa Từ Tâm",
      province: "TP. Hồ Chí Minh",
      district: "Quận Phú Nhuận",
      location: "Khuôn viên Chùa Từ Tâm, Phan Xích Long, Q. Phú Nhuận",
      lat: 10.7995,
      lng: 106.6885,
      schedule: "Ngày Mùng 1 & Rằm Âm lịch hằng tháng",
      time: "11:00 – 13:00",
      portions: "500 suất (ăn tại chỗ & mang về)",
      organizer: "Đạo tràng Chùa Từ Tâm",
      contact: "Liên hệ trực tiếp tại cổng chùa",
      mapsUrl: "https://maps.google.com/?q=10.7995,106.6885",
      note: "Mở cửa đón tất cả bà con, người lao động, cô chú bán vé số và sinh viên.",
      status: "active"
    },
    {
      id: "bep-sinh-vien-thu-duc",
      name: "Tủ Cơm Chay Treo & Nước Mát 0 Đồng — Thủ Đức",
      province: "TP. Hồ Chí Minh",
      district: "TP. Thủ Đức",
      location: "42 Võ Văn Ngân, Phường Trường Thọ, TP. Thủ Đức",
      lat: 10.8503,
      lng: 106.7621,
      schedule: "Thứ 2 – Thứ 7 hằng tuần",
      time: "11:00 – 13:30",
      portions: "80 – 100 phần cơm treo mỗi ngày",
      organizer: "Quán Chay Thiện Duyên & Mạnh thường quân",
      contact: "0933 678 910",
      mapsUrl: "https://maps.google.com/?q=10.8503,106.7621",
      note: "Bà con khó khăn chỉ cần đến nhận phiếu cơm treo trên bảng gỗ, không cần ngại ngần.",
      status: "active"
    }
  ],

  // Các Hoạt Động & Chiến Dịch Thiện Nguyện (tab ThienNguyen)
  charityActivities: [
    {
      id: "bep-com-ram-thang-chap",
      title: "Nấu & Trao 500 Suất Cơm Chay Ấm Lòng Dịp Rằm Sắp Tới",
      category: "Nấu & phát cơm chay",
      date: "14 – 15 Âm lịch hằng tháng",
      location: "Bếp cộng đồng Bình Thạnh & 2 điểm bệnh viện TP.HCM",
      summary:
        "Kêu gọi 15 tình nguyện viên cùng nhặt rau, nấu bếp từ 05:30 sáng và trao tận tay 500 phần cơm chay đủ dưỡng chất đến thân nhân bệnh nhân.",
      content:
        "Mỗi dịp Rằm hằng tháng, nhóm tình nguyện Diệu Tâm Chay tổ chức nấu 500 phần cơm chay thuần thực vật gồm cơm dẻo, đậu hũ kho nấm, rau củ xào và canh bí đỏ.\n\n• Thời gian tập trung: 05:30 sáng tại bếp cộng đồng.\n• Thời gian trao cơm: 10:30 – 12:00 tại cổng bệnh viện và các tuyến đường có nhiều cô chú lao động tự do.\n• Hình thức chung tay: Đăng ký góp sức phụ bếp/vận chuyển hoặc góp trực tiếp gạo, dầu ăn thực vật, rau củ sạch tại bếp.",
      goal: "500 suất cơm nóng & 15 tình nguyện viên",
      result: "Đã có 10/15 tình nguyện viên đăng ký",
      needVolunteers: true,
      registerUrl: "",
      transparencyUrl: "#minh-bach",
      image: "assets/images/charity-bep-0-dong.jpg",
      status: "upcoming"
    },
    {
      id: "tui-qua-gao-thuc-pham-chay",
      title: "Trao 120 Phần Quà Gạo & Thực Phẩm Chay Cho Hộ Khó Khăn",
      category: "Quà cho người khó khăn",
      date: "Chủ Nhật cuối tháng",
      location: "Khu nhà trọ công nhân Quận 12 & Bình Tân",
      summary:
        "Mỗi phần quà gồm 10kg gạo thơm, nước tương, dầu ăn thực vật, nấm khô và nhu yếu phẩm thiết yếu gửi tặng các cô chú lớn tuổi neo đơn.",
      content:
        "Chương trình hướng đến các cô chú lớn tuổi sống neo đơn, người bán vé số và công nhân gặp hoàn cảnh khó khăn tại khu vực vùng ven.\n\nNhóm ưu tiên tiếp nhận hiện vật thiết thực (gạo, nước tương, dầu ăn, muối mè, mì chay) và công sức phân loại, trao tận nơi cùng địa phương xác nhận.",
      goal: "120 phần nhu yếu phẩm chay",
      result: "Đang tiếp nhận hiện vật (đạt 85/120 phần)",
      needVolunteers: true,
      registerUrl: "",
      transparencyUrl: "#minh-bach",
      image: "assets/images/charity-qua-cong-dong.jpg",
      status: "ongoing"
    },
    {
      id: "phat-chao-chay-dem-dong",
      title: "Hành Trình Đêm Ấm — Trao 300 Phần Cháo Nấm & Sữa Đậu Nành Nóng",
      category: "Tiếp sức người lao động đêm",
      date: "Đã thực hiện tháng vừa qua",
      location: "Các tuyến đường Quận 1, Quận 5, Quận 10, TP.HCM",
      summary:
        "22 tình nguyện viên đã cùng nhau nấu và trao tận tay 300 phần cháo nấm nóng cùng sữa đậu nành cho cô chú lao công, bảo vệ và người vô gia cư.",
      content:
        "Đêm diễn ra trong không khí ấm áp, trật tự và đầy sự trân trọng. Toàn bộ 300 hộp giấy thân thiện môi trường đựng cháo nấm nóng và 300 chai sữa đậu nành tự nấu đã được trao sạch trong 2 giờ.\n\nCảm ơn các bạn tình nguyện viên, các quán chay đã hỗ trợ mượn nồi lớn và những cô chú góp rau củ sạch cho buổi nấu.",
      goal: "300 phần cháo & sữa nóng",
      result: "Hoàn thành 100% — Đã trao 320 phần thực tế",
      needVolunteers: false,
      registerUrl: "",
      transparencyUrl: "#minh-bach",
      image: "assets/images/dish-pho-nam.jpg",
      status: "completed"
    },
    {
      id: "ban-do-quan-chay-sinh-vien",
      title: "Chiến Dịch Cập Nhật 50 Quán Chay Dưới 30K Quanh Làng Đại Học & Bệnh Viện",
      category: "Lan tỏa lối sống xanh",
      date: "Đang mở xuyên suốt",
      location: "TP.HCM & Các tỉnh thành trên cả nước",
      summary:
        "Mời mỗi người dân giới thiệu ít nhất 1 quán chay bình dân ngon, sạch quanh khu vực mình sinh sống để cùng nhau làm giàu bản đồ quán chay miễn phí.",
      content:
        "Rất nhiều quán chay ngon, giá chỉ 20.000đ – 25.000đ do các cô chú lớn tuổi mở trong hẻm nhỏ không có mặt trên mạng xã hội.\n\nChỉ với 1 phút gửi tên quán, địa chỉ và vài dòng nhận xét chân thật qua mục 'Gửi quán mới', bạn đã giúp hàng trăm người khác dễ dàng tìm được bữa ăn thanh lành, tiết kiệm.",
      goal: "50 quán chay cộng đồng mới mỗi quý",
      result: "Đang tiếp tục cập nhật mỗi ngày",
      needVolunteers: true,
      registerUrl: "#dong-gop",
      transparencyUrl: "",
      image: "assets/images/hero-feast.jpg",
      status: "ongoing"
    }
  ],

  // Bảng Công Khai Minh Bạch Hiện Vật & Kết Quả (tab CongKhaiMinhBach)
  // Nếu không dùng, chỉ cần ẩn hết các dòng trên Google Sheets -> mục này tự ẩn sạch!
  transparencyLogs: [
    {
      date: "02/12/2026",
      campaign: "Nấu & Trao 500 Suất Cơm Chay Rằm",
      type: "Tiếp nhận hiện vật",
      description: "Nhóm Phật tử Phú Nhuận gửi tặng 100kg gạo thơm ST25 & 20 chai nước tương",
      value: "100kg gạo + 20 chai",
      proofUrl: "",
      status: "visible"
    },
    {
      date: "01/12/2026",
      campaign: "Nấu & Trao 500 Suất Cơm Chay Rằm",
      type: "Tiếp nhận hiện vật",
      description: "Nông trại rau sạch Củ Chi hỗ trợ 45kg rau cải, bí đỏ và nấm bào ngư tươi",
      value: "45kg rau củ tươi",
      proofUrl: "",
      status: "visible"
    },
    {
      date: "28/11/2026",
      campaign: "Hành Trình Đêm Ấm (320 phần cháo)",
      type: "Báo cáo thực hiện",
      description: "Hoàn tất mua nấm, đậu nành, hộp giấy sinh học & trao đủ 320 suất thực tế",
      value: "320 suất (100% hiện vật)",
      proofUrl: "",
      status: "visible"
    },
    {
      date: "20/11/2026",
      campaign: "Quà Gạo Cho Hộ Khó Khăn",
      type: "Tiếp nhận hiện vật",
      description: "Cộng đồng bạn đọc dieutamchay.com chung tay góp 85 phần nhu yếu phẩm chay",
      value: "85 / 120 phần quà",
      proofUrl: "",
      status: "visible"
    }
  ],

  // Góc Lan Tỏa / Chia Sẻ Từ Cộng Đồng (tab CauChuyen)
  stories: [
    {
      title: "Một hộp cơm chay 0 đồng, ấm lòng người nhà nuôi bệnh",
      author: "Chị Minh Thư",
      role: "Tình nguyện viên Bếp Sen Trắng",
      date: "Tháng 11/2026",
      summary:
        "Lần đầu dậy từ 5 giờ sáng phụ nhặt rau, thấy cô chú từ miền Tây lên chăm người thân nhận hộp cơm nóng mà rưng rưng cảm ơn, mình mới hiểu niềm vui của sự sẻ chia nhẹ nhàng đến nhường nào.",
      status: "visible"
    },
    {
      title: "Nhờ bản đồ quán chay bình dân, cả xóm trọ sinh viên ăn chay mỗi Rằm",
      author: "Bạn Minh Khôi",
      role: "Sinh viên tại TP. Thủ Đức",
      date: "Tháng 11/2026",
      summary:
        "Trước cứ nghĩ ăn chay đắt tiền, nhờ danh sách quán chay dưới 30k và quán cơm treo mà tụi mình tìm được quán ngay gần trường, vừa ngon vừa tiết kiệm.",
      status: "visible"
    },
    {
      title: "Giới thiệu quán chay hẻm nhỏ của cô Năm để nhiều người biết đến",
      author: "Anh Quốc Bảo",
      role: "Người đóng góp địa điểm",
      date: "Tháng 10/2026",
      summary:
        "Cô Năm nấu cơm chay 15 năm trong hẻm nhỏ không biết dùng Facebook. Đưa địa chỉ cô lên Diệu Tâm Chay, mấy ngày Rằm gần đây khách ghé đông hơn hẳn, cô mừng lắm.",
      status: "visible"
    }
  ],

  // Danh sách Menu Header động (đồng bộ từ tab MenuHeader trên Google Sheets)
  headerMenus: [
    { order: 1, key: "quan_chay", label: "Quán chay", type: "CHUYEN_MUC_CO_SAN", href: "#quan-chay", desc: "", safetyNote: "", status: "visible" },
    { order: 2, key: "bep_0_dong", label: "Bếp cơm 0đ", type: "CHUYEN_MUC_CO_SAN", href: "#bep-0-dong", desc: "", safetyNote: "", status: "visible" },
    { order: 3, key: "thien_nguyen", label: "Thiện nguyện", type: "CHUYEN_MUC_CO_SAN", href: "#thien-nguyen", desc: "", safetyNote: "", status: "visible" },
    {
      order: 4,
      key: "link_thien_nguyen",
      label: "Link thiện nguyện",
      type: "CHUYEN_MUC_DONG",
      href: "#sec-link_thien_nguyen",
      desc: "Tổng hợp các bài viết, video và điểm thiện nguyện ý nghĩa từ Facebook, TikTok, YouTube, Zalo và báo chí chính thống để cộng đồng cùng lan tỏa.",
      safetyNote: "Diệu Tâm Chay chỉ tổng hợp liên kết từ nguồn uy tín nhằm lan tỏa điều tử tế. Quý vị vui lòng kiểm chứng trực tiếp tại bài gốc trước khi thực hiện đóng góp tài chính.",
      status: "visible"
    },
    { order: 5, key: "minh_bach", label: "Minh bạch", type: "CHUYEN_MUC_CO_SAN", href: "#minh-bach", desc: "", safetyNote: "", status: "visible" },
    { order: 6, key: "dong_gop", label: "Chung tay", type: "CHUYEN_MUC_CO_SAN", href: "#dong-gop", desc: "", safetyNote: "", status: "visible" },
    { order: 7, key: "nut_gui_quan", label: "+ Gửi quán / Tin thiện nguyện", type: "NUT_CTA", href: "#dong-gop", desc: "", safetyNote: "", status: "visible" }
  ],

  // Kho nội dung vạn năng cho mọi chuyên mục động (đồng bộ từ tab NoiDungDong)
  dynamicItems: [
    {
      id: "fb-bep-chay-ung-buou",
      menuKey: "link_thien_nguyen",
      title: "Cộng đồng chia sẻ lịch phát cơm chay 0 đồng trước cổng Bệnh viện Ung Bướu",
      tag: "Facebook",
      url: "https://www.facebook.com",
      source: "Nhóm Thiện Nguyện Bếp Sen Trắng",
      summary: "Cập nhật hình ảnh thực tế mỗi sáng thứ 2–4–6 và kêu gọi tình nguyện viên phụ nhặt rau, chia hộp cơm nóng cho thân nhân bệnh nhân.",
      content: "Bài viết chia sẻ lịch nấu bếp định kỳ, danh sách nguyên liệu rau củ sạch cần hỗ trợ tại bếp và hình ảnh trao 350 suất cơm mỗi buổi.\n\nBạn có thể nhấn 'Mở bài gốc' để theo dõi cập nhật mới nhất trực tiếp trên Facebook của nhóm.",
      image: "assets/images/charity-bep-0-dong.jpg",
      verified: true,
      date: "07/12/2026",
      status: "visible"
    },
    {
      id: "tt-nhung-bua-com-treo",
      menuKey: "link_thien_nguyen",
      title: "Video ngắn: Tủ cơm chay treo 0 đồng ấm lòng người lao động giữa trưa Sài Gòn",
      tag: "TikTok",
      url: "https://www.tiktok.com",
      source: "Kênh Góc Sẻ Chia Đời Thường",
      summary: "Đoạn video ghi lại hình ảnh các cô chú bán vé số, tài xế xe ôm ghé nhận phiếu cơm chay treo đầy trân trọng tại quán chay nhỏ.",
      content: "",
      image: "assets/images/dish-com-la-sen.jpg",
      verified: true,
      date: "05/12/2026",
      status: "visible"
    },
    {
      id: "yt-nau-chay-thanh-dam",
      menuKey: "link_thien_nguyen",
      title: "Kênh chia sẻ cách nấu nồi nước dùng chay củ quả ngọt thanh cho bếp cộng đồng",
      tag: "YouTube",
      url: "https://www.youtube.com",
      source: "Kênh Ẩm Thực Chay An Lành",
      summary: "Hướng dẫn chi tiết công thức hầm nước dùng củ cải, mía lau, táo đỏ và nấm đông cô số lượng lớn cho các nhóm nấu cơm chay từ thiện.",
      content: "",
      image: "assets/images/dish-lau-nam.jpg",
      verified: true,
      date: "03/12/2026",
      status: "visible"
    },
    {
      id: "bc-lan-toa-bep-an-0-dong",
      menuKey: "link_thien_nguyen",
      title: "Báo chí ghi nhận: Những bếp ăn chay miễn phí tiếp sức bệnh nhân nghèo khắp các tỉnh thành",
      tag: "Báo chí",
      url: "https://tuoitre.vn",
      source: "Chuyên mục Nhịp Sống Thiện Nguyện",
      summary: "Bài phóng sự tổng hợp các mô hình bếp cơm chay 0 đồng bền bỉ nhiều năm qua nhờ sự chung tay thầm lặng của bà con địa phương.",
      content: "",
      image: "assets/images/charity-qua-cong-dong.jpg",
      verified: true,
      date: "01/12/2026",
      status: "visible"
    }
  ]
};
