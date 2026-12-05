/**
 * ============================================================================
 * DIỆU TÂM CHAY — FILE CẤU HÌNH DỮ LIỆU WEBSITE (dieutamchay.com)
 * ============================================================================
 * Bạn chỉ cần chỉnh sửa các thông tin trong file này (tên quán, địa chỉ, SĐT,
 * Zalo, giờ mở cửa, thực đơn, giá bán...) rồi lưu & push lên GitHub.
 * Website sẽ tự động cập nhật mà không cần chỉnh sửa code giao diện.
 *
 * Khi đã điền xong thông tin thật của quán, hãy đổi:
 *   isSampleData: false
 * để ẩn dải thông báo "Đang hiển thị dữ liệu mẫu" ở đầu trang.
 * ============================================================================
 */

window.DIEU_TAM_DATA = {
  // ==========================================================================
  // CẤU HÌNH QUẢN TRỊ BẰNG GOOGLE SHEETS (Sửa trên Sheets → Web tự cập nhật)
  // ==========================================================================
  // Dán Sheet ID (hoặc cả đường link Google Sheets) vào ô sheetId bên dưới.
  // Để trống "" nếu bạn chỉ muốn dùng dữ liệu tĩnh ngay trong file này.
  // Mẹo: Dùng trang https://dieutamchay.com/quan-tri.html để kiểm tra Sheet trước!
  googleSheets: {
    sheetId: "1buNlmQp899kxtYEocQwemvrBCmKsbQBXm86ec86-wfU",
    tabs: {
      info: "ThongTinQuan",
      menu: "ThucDon",
      combos: "MamCo",
      testimonials: "DanhGia"
    },
    // Tự động làm mới dữ liệu khi mở trang (giây), vẫn có dữ liệu dự phòng trên GitHub
    timeoutMs: 8500
  },

  // Dải thông báo nổi bật đầu trang (Lịch ngày Rằm, ưu đãi, lịch nghỉ lễ...)
  // Để trống "" để ẩn. Khi kết nối Google Sheets, giá trị này lấy từ dòng thong_bao_dau_trang.
  announcementText: "",

  // Đổi thành false khi bạn đã cập nhật thông tin thật của quán
  isSampleData: true,
  sampleNoticeText:
    "Phiên bản dựng sẵn với thông tin & thực đơn mẫu — Bạn có thể quản trị trực tiếp qua Google Sheets tại trang quan-tri.html hoặc sửa trong data/site-data.js.",

  brand: {
    name: "Diệu Tâm Chay",
    tagline: "Ẩm Thực Chay Thanh Tịnh",
    shortSlogan: "Trọn vị thuần tự nhiên · An nhiên từng bữa ăn",
    domain: "dieutamchay.com",
    established: "Từ tâm lành đến bàn ăn",
    heroEyebrow: "Ẩm thực chay thuần thực vật · Không bột ngọt công nghiệp",
    heroTitle: "Hương vị thanh lành,\ngieo an yên trong từng bữa cơm",
    heroSubtitle:
      "Tại Diệu Tâm Chay, mỗi món ăn được nấu từ rau củ tươi theo mùa, nấm sạch và nước dùng ninh chậm từ củ quả tự nhiên — giữ trọn vị ngọt thanh nguyên bản cho tâm thân nhẹ nhàng.",
    heroImage: "assets/images/hero-feast.jpg",
    heroHighlights: [
      { value: "100%", label: "Thuần thực vật, tươi mới mỗi ngày" },
      { value: "Không ngũ tân", label: "Phục vụ theo yêu cầu thực khách" },
      { value: "Rằm & Mùng 1", label: "Nhận đặt bàn & mâm cỗ chay trọn gói" }
    ]
  },

  // Thông tin liên hệ (Cập nhật số điện thoại / Zalo / địa chỉ thật tại đây)
  contact: {
    phoneDisplay: "0909 000 000",          // Số hiển thị trên giao diện
    phoneRaw: "0909000000",                // Số dùng cho nút gọi tel: (không khoảng trắng)
    zaloNumber: "0909000000",              // Số Zalo dùng cho liên kết https://zalo.me/...
    email: "lienhe@dieutamchay.com",
    addressLine: "123 Đường Hoa Sen, Phường Phú Nhuận, TP. Hồ Chí Minh",
    addressNote: "Hẻm xe hơi rộng rãi · Có chỗ đậu xe máy miễn phí trước quán",
    // Thay bằng link Google Maps thật của quán (nút "Chia sẻ" trên Google Maps)
    googleMapsUrl: "https://maps.google.com/?q=Ho+Chi+Minh+City",
    // Thay bằng src iframe lấy từ Google Maps > Chia sẻ > Nhúng bản đồ
    googleMapsEmbedUrl:
      "https://maps.google.com/maps?q=10.7991,106.6803&hl=vi&z=15&output=embed",
    facebookUrl: "https://facebook.com",
    instagramUrl: "",
    hours: [
      { days: "Thứ 2 – Chủ Nhật", time: "07:00 – 21:00" },
      { days: "Ngày Rằm & Mùng 1 Âm lịch", time: "06:30 – 21:30 (Phục vụ xuyên trưa)" }
    ],
    ramMung1Note:
      "Ngày Rằm & Mùng 1 quán thường đông khách khung 11:30 – 13:00 và 18:00 – 20:00. Quý khách vui lòng đặt bàn trước 2 giờ để quán chuẩn bị chu đáo nhất."
  },

  // Câu chuyện thương hiệu & Giá trị cốt lõi
  story: {
    eyebrow: "Câu chuyện Diệu Tâm",
    title: "Nấu ăn bằng sự tĩnh lặng,\nphục vụ bằng cả tấm lòng",
    paragraphs: [
      "Diệu Tâm Chay ra đời từ mong muốn tạo nên một góc nhỏ bình yên giữa nhịp sống hối hả — nơi bất kỳ ai, dù ăn chay trường hay chỉ muốn tìm một bữa ăn thanh nhẹ ngày Rằm, đều có thể thưởng thức trọn vẹn sự tinh tế của ẩm thực chay Việt.",
      "Chúng tôi chọn lọc rau củ từ nông trại sạch mỗi sáng sớm, kết hợp các loại nấm tươi, hạt sen, đậu hũ thủ công và thảo mộc tự nhiên. Nước dùng được hầm chậm suốt nhiều giờ từ củ cải, bắp ngọt, táo đỏ và nấm đông cô để tạo vị ngọt thanh sâu lắng mà không cần đến bột ngọt."
    ],
    spaceImage: "assets/images/space-zen.jpg",
    spaceCaption: "Không gian gỗ ấm áp, ngập tràn ánh sáng tự nhiên và hương trà sen thoang thoảng.",
    pillars: [
      {
        icon: "leaf",
        title: "Nguyên Liệu Tươi Mỗi Sáng",
        desc: "Rau củ theo mùa, nấm tươi tuyển chọn, đậu hũ làm mới trong ngày, nói không với thực phẩm giả mặn chứa phụ gia."
      },
      {
        icon: "spark",
        title: "Nước Dùng Ninh Từ Củ Quả",
        desc: "Vị ngọt thanh tự nhiên từ nấm đông cô, củ sen, mía lau và táo đỏ — nhẹ bụng, tốt cho sức khỏe mọi lứa tuổi."
      },
      {
        icon: "lotus",
        title: "Không Gian Thiền Vị Ấm Cúng",
        desc: "Âm nhạc thiền dịu nhẹ, bàn gỗ mộc mạc, có khu vực riêng cho gia đình sum họp hoặc tiếp đối tác trang trọng."
      },
      {
        icon: "heart",
        title: "Linh Hoạt Không Ngũ Tân",
        desc: "Bếp luôn sẵn sàng gia giảm gia vị, nấu riêng không hành tỏi (ngũ tân) hoặc ít dầu mỡ theo chế độ dưỡng sinh."
      }
    ]
  },

  // Danh mục thực đơn
  menuCategories: [
    { id: "all", label: "Tất cả món" },
    { id: "khaivi", label: "Khai vị & Gỏi" },
    { id: "monnuoc", label: "Món nước" },
    { id: "comkho", label: "Cơm & Món kho" },
    { id: "lau", label: "Lẩu chay" },
    { id: "trache", label: "Trà & Tráng miệng" }
  ],

  // Danh sách món ăn mẫu (dễ dàng thêm / sửa / xóa món)
  // tags hỗ trợ: "bestseller" (Bán chạy), "khongngutan" (Không ngũ tân), "cay" (Cay nhẹ), "moi" (Mới)
  menuItems: [
    {
      id: "lau-nam-sen",
      category: "lau",
      name: "Lẩu Nấm Sen Diệu Tâm",
      price: 265000,
      unit: "Nồi 2–3 người",
      desc: "Nước dùng ninh từ 5 loại nấm quý, hạt sen tươi, kỷ tử, táo đỏ ăn kèm nấm hương, nấm hầu thủ, đậu hũ non và rau xanh theo mùa.",
      image: "assets/images/dish-lau-nam.jpg",
      tags: ["bestseller", "khongngutan"],
      featured: true
    },
    {
      id: "com-hap-la-sen",
      category: "comkho",
      name: "Cơm Hấp Lá Sen Hạt Sen",
      price: 78000,
      unit: "Phần",
      desc: "Gạo thơm hấp trong lá sen tươi tỏa hương dịu nhẹ, quyện cùng hạt sen bùi, nấm đông cô, đậu Hà Lan và hạt điều rang giòn.",
      image: "assets/images/dish-com-la-sen.jpg",
      tags: ["bestseller", "khongngutan"],
      featured: true
    },
    {
      id: "goi-ngo-sen",
      category: "khaivi",
      name: "Gỏi Ngó Sen Tôm Chay",
      price: 75000,
      unit: "Đĩa",
      desc: "Ngó sen non giòn rụm trộn nước mắm chay chua ngọt thanh dịu, rau răm, đậu phộng rang vàng, ăn kèm bánh phồng giòn tan.",
      image: "assets/images/dish-goi-ngo-sen.jpg",
      tags: ["bestseller", "khongngutan"],
      featured: true
    },
    {
      id: "pho-nam-thao-moc",
      category: "monnuoc",
      name: "Phở Nấm Thảo Mộc",
      price: 62000,
      unit: "Tô",
      desc: "Nước phở trong veo thơm hương hoa hồi, quế chi và thảo quả, dùng kèm nấm đùi gà áp chảo, tàu hũ ky giòn và rau thơm tươi.",
      image: "assets/images/dish-pho-nam.jpg",
      tags: ["bestseller", "khongngutan"],
      featured: true
    },
    {
      id: "nam-kho-to-tieu-xanh",
      category: "comkho",
      name: "Nấm Kho Tộ Tiêu Xanh",
      price: 68000,
      unit: "Thố",
      desc: "Nấm rơm, nấm đông cô và đậu hũ chiên vàng kho keo trong thố đất với tiêu xanh tươi cay nồng dịu, cực kỳ đưa cơm trắng.",
      image: "assets/images/dish-nam-kho-to.jpg",
      tags: ["bestseller", "cay"],
      featured: true
    },
    {
      id: "che-duong-nhan",
      category: "trache",
      name: "Chè Dưỡng Nhan Tuyết Yến",
      price: 42000,
      unit: "Chén",
      desc: "Nấu thanh mát từ nhựa đào, tuyết yến, nấm tuyết, táo đỏ, hạt sen và đường phèn nguyên chất — ngọt dịu giải nhiệt.",
      image: "assets/images/dish-tra-sen.jpg",
      tags: ["bestseller", "khongngutan"]
    },
    {
      id: "cha-gio-sen-vang",
      category: "khaivi",
      name: "Chả Giò Sen Vàng",
      price: 65000,
      unit: "6 cuốn",
      desc: "Nhân khoai môn bùi béo, nấm mèo, miến dong và hạt sen cuốn giòn rụm, ăn kèm xà lách và nước chấm chua ngọt.",
      image: "assets/images/dish-goi-ngo-sen.jpg",
      tags: ["khongngutan"]
    },
    {
      id: "dau-hu-non-sot-nam",
      category: "khaivi",
      name: "Đậu Hũ Non Sốt Nấm Đông Cô",
      price: 72000,
      unit: "Đĩa",
      desc: "Đậu hũ non mềm mịn tự làm phủ lớp sốt nấm đông cô sánh bóng, điểm xuyết bông cải xanh chần giòn.",
      image: "assets/images/dish-nam-kho-to.jpg",
      tags: ["khongngutan"]
    },
    {
      id: "goi-cuon-ngu-sac",
      category: "khaivi",
      name: "Gỏi Cuốn Ngũ Sắc Diệu Tâm",
      price: 55000,
      unit: "4 cuốn",
      desc: "Bánh tráng dẻo cuốn rau sống hữu cơ, nấm xào thơm, xoài xanh và đậu hũ, chấm tương đậu phộng béo thơm.",
      image: "assets/images/dish-goi-ngo-sen.jpg",
      tags: ["khongngutan", "moi"]
    },
    {
      id: "bun-hue-chay",
      category: "monnuoc",
      name: "Bún Huế Chay Diệu Tâm",
      price: 62000,
      unit: "Tô",
      desc: "Vị sả ớt thơm lừng hòa quyện nước dùng củ cải, nấm đùi gà, chả nấm thủ công và đậu hũ chiên giòn.",
      image: "assets/images/dish-pho-nam.jpg",
      tags: ["cay"]
    },
    {
      id: "hu-tieu-nam-vang-chay",
      category: "monnuoc",
      name: "Hủ Tiếu Nấm Rau Củ",
      price: 58000,
      unit: "Tô (Nước / Khô)",
      desc: "Sợi hủ tiếu dai mềm cùng nấm hương, tàu hũ ky, cải thảo ngọt và nước sốt trộn đặc biệt thơm bùi.",
      image: "assets/images/dish-pho-nam.jpg",
      tags: ["khongngutan"]
    },
    {
      id: "ca-ri-nam-banh-mi",
      category: "monnuoc",
      name: "Cà Ri Nấm Khoai Môn & Bánh Mì",
      price: 68000,
      unit: "Phần",
      desc: "Nước cốt dừa tươi béo dịu quyện hương lá cà ri, khoai môn sáp dẻo bùi và nấm rơm, dùng kèm bánh mì nóng giòn.",
      image: "assets/images/dish-nam-kho-to.jpg",
      tags: ["khongngutan", "cay"]
    },
    {
      id: "com-tam-bi-cha-chay",
      category: "comkho",
      name: "Cơm Tấm Sườn Bì Chả Chay",
      price: 65000,
      unit: "Đĩa",
      desc: "Cơm tấm dẻo thơm ăn kèm sườn nấm nướng sả, bì thính tự làm, chả đậu xanh hấp và đồ chua thanh mát.",
      image: "assets/images/dish-com-la-sen.jpg",
      tags: ["bestseller"]
    },
    {
      id: "rau-cu-xao-thap-cam",
      category: "comkho",
      name: "Rau Củ Xào Thập Cẩm Hạt Điều",
      price: 68000,
      unit: "Đĩa",
      desc: "Bông cải xanh, nấm đông cô, bắp non, cà rốt và ớt chuông xào lửa lớn giữ trọn độ giòn ngọt tự nhiên.",
      image: "assets/images/dish-com-la-sen.jpg",
      tags: ["khongngutan"]
    },
    {
      id: "lau-thai-chay",
      category: "lau",
      name: "Lẩu Thái Chua Cay Thảo Mộc",
      price: 255000,
      unit: "Nồi 2–3 người",
      desc: "Nước lẩu chua thanh từ me tươi, thơm, sả, lá chanh Thái cay dịu đánh thức vị giác, ăn kèm bún và rổ nấm rau tươi.",
      image: "assets/images/dish-lau-nam.jpg",
      tags: ["cay"]
    },
    {
      id: "lau-chao-chay",
      category: "lau",
      name: "Lẩu Chao Khoai Môn",
      price: 245000,
      unit: "Nồi 2–3 người",
      desc: "Nước lẩu chao môn béo bùi đậm đà, khoai môn chiên thơm, đậu hũ non, tàu hũ ky và rau muống, cải bẹ xanh.",
      image: "assets/images/dish-lau-nam.jpg",
      tags: ["khongngutan"]
    },
    {
      id: "tra-sen-co-thu",
      category: "trache",
      name: "Ấm Trà Sen Cổ Thụ",
      price: 55000,
      unit: "Ấm (2–4 khách)",
      desc: "Trà xanh cổ thụ ướp hương sen tự nhiên thanh tao, hậu ngọt dịu sâu — lý tưởng để nhâm nhi sau bữa chay.",
      image: "assets/images/dish-tra-sen.jpg",
      tags: ["bestseller", "khongngutan"],
      featured: true
    },
    {
      id: "nuoc-sam-bi-dao-hat-chia",
      category: "trache",
      name: "Sâm Bí Đao Hạt Chia La Hán",
      price: 32000,
      unit: "Ly",
      desc: "Nấu thủ công mỗi ngày từ bí đao già, quả la hán, lá dứa và hạt chia hữu cơ — thanh nhiệt, ít ngọt.",
      image: "assets/images/dish-tra-sen.jpg",
      tags: ["khongngutan"]
    }
  ],

  // Gợi ý Combo / Mâm Cỗ Chay
  combos: [
    {
      id: "combo-an-nhien",
      badge: "Phổ biến nhất",
      name: "Mâm Cơm An Nhiên",
      serving: "Dành cho 2 – 3 khách",
      price: 285000,
      items: [
        "Gỏi Ngó Sen Tôm Chay (1 đĩa)",
        "Nấm Kho Tộ Tiêu Xanh (1 thố)",
        "Rau Củ Xào Thập Cẩm Hạt Điều (1 đĩa)",
        "Cơm Hấp Lá Sen (2 phần) + Canh rong biển đậu hũ",
        "1 Ấm Trà Sen Cổ Thụ"
      ]
    },
    {
      id: "combo-sum-vay",
      badge: "Gia đình yêu thích",
      name: "Mâm Tiệc Sum Vầy",
      serving: "Dành cho 4 – 6 khách",
      price: 560000,
      items: [
        "Gỏi Ngó Sen Tôm Chay + Chả Giò Sen Vàng",
        "Đậu Hũ Non Sốt Nấm Đông Cô",
        "Cơm Hấp Lá Sen Hạt Sen (2 đĩa lớn)",
        "Lẩu Nấm Sen Diệu Tâm (Nồi lớn kèm rau nấm đầy đặn)",
        "Chè Dưỡng Nhan Tuyết Yến (4 chén) + Trà Sen"
      ]
    },
    {
      id: "combo-co-ram",
      badge: "Đặt trước 4 giờ",
      name: "Mâm Cỗ Chay Cúng Rằm & Tiệc Tại Gia",
      serving: "Mâm 6 – 8 món trọn gói",
      price: 750000,
      items: [
        "Tùy chọn thực đơn 100% không ngũ tân theo yêu cầu",
        "Bày trí gọn đẹp, đóng hộp giữ nhiệt sạch sẽ an toàn",
        "Hỗ trợ giao tận nhà đúng giờ cúng lễ trong nội thành",
        "Tư vấn món theo ngân sách qua Zalo / Hotline"
      ]
    }
  ],

  // Đánh giá từ thực khách
  testimonials: [
    {
      quote:
        "Nước dùng lẩu nấm rất thanh và ngọt tự nhiên, không bị gắt vị bột ngọt. Không gian quán yên tĩnh, có mùi hương sen nhẹ rất dễ chịu. Mình hay đưa ba mẹ tới ăn mỗi dịp Rằm.",
      author: "Chị Minh Thư",
      role: "Thực khách quen tại TP.HCM",
      rating: 5
    },
    {
      quote:
        "Cơm hấp lá sen thơm lắm, hạt cơm tơi mà hạt sen bùi mềm vừa tới. Nhân viên nhẹ nhàng, chu đáo. Mình ăn chay không ngũ tân và quán hỗ trợ nấu riêng rất tận tâm.",
      author: "Anh Quốc Bảo",
      role: "Thực khách đặt bàn gia đình",
      rating: 5
    },
    {
      quote:
        "Đặt mâm cỗ chay cúng Mùng 1 của Diệu Tâm Chay về nhà, đồ ăn còn nóng hổi, bày biện lịch sự mà vị món nào cũng hài hòa. Cả nhà ai cũng khen ngon nhẹ bụng.",
      author: "Cô Thanh Hương",
      role: "Khách đặt mâm cỗ chay",
      rating: 5
    }
  ],

  // Khung giờ đặt bàn mẫu
  reservationTimeSlots: [
    "10:30", "11:00", "11:30", "12:00", "12:30", "13:00",
    "17:00", "17:30", "18:00", "18:30", "19:00", "19:30", "20:00"
  ]
};
