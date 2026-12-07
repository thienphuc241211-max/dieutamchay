/**
 * Diệu Tâm Chay — Google Sheets Community CMS Connector (dieutamchay.com)
 * Reads 6 public-viewer tabs via Google Visualization CSV endpoint (&headers=1):
 *   CaiDatChung | QuanChay | BepCom0Dong | ThienNguyen | CongKhaiMinhBach | CauChuyen
 * Features:
 *   - Auto-extracts @lat,lng from Google Maps links when lat/lng cells are blank
 *   - Auto-converts Google Drive share URLs into fast direct <img> URLs
 *   - Resilient localStorage cache + fallback defaults
 */
(function (global) {
  "use strict";

  const DEFAULT_EATERY_IMAGE = "assets/images/hero-feast.jpg";
  const DEFAULT_CHARITY_IMAGE = "assets/images/charity-bep-0-dong.jpg";
  const CACHE_PREFIX = "dieutamchay_community_cache_v2_";

  function normalizeText(str) {
    return String(str || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .trim();
  }

  function slugify(str) {
    return (
      normalizeText(str)
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "muc"
    );
  }

  function extractSheetId(input) {
    const raw = String(input || "").trim();
    if (!raw) return "";
    const urlMatch = raw.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]{15,})/);
    if (urlMatch) return urlMatch[1];
    if (/^[a-zA-Z0-9-_]{15,}$/.test(raw)) return raw;
    return "";
  }

  function normalizeImageUrl(url, fallback) {
    const raw = String(url || "").trim();
    if (!raw) return fallback || DEFAULT_EATERY_IMAGE;

    const fileMatch = raw.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9-_]+)/);
    if (fileMatch) {
      return "https://lh3.googleusercontent.com/d/" + fileMatch[1] + "=w1000";
    }

    const idMatch = raw.match(/drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([a-zA-Z0-9-_]+)/);
    if (idMatch) {
      return "https://lh3.googleusercontent.com/d/" + idMatch[1] + "=w1000";
    }

    return raw;
  }

  /**
   * Parses lat/lng from explicit cells OR extracts them automatically from Google Maps URLs
   * like https://www.google.com/maps/place/.../@10.7991,106.6803,17z or ?q=10.7991,106.6803
   */
  function parseCoordinates(latRaw, lngRaw, mapsUrl) {
    function toNum(v) {
      if (v === undefined || v === null || v === "") return null;
      const n = parseFloat(String(v).replace(",", ".").trim());
      return Number.isFinite(n) ? n : null;
    }

    let lat = toNum(latRaw);
    let lng = toNum(lngRaw);

    if ((lat === null || lng === null) && mapsUrl) {
      const s = String(mapsUrl);
      const atMatch = s.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
      const qMatch = s.match(/[?&](?:q|ll)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
      const bangMatch = s.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
      const m = bangMatch || atMatch || qMatch;
      if (m) {
        lat = parseFloat(m[1]);
        lng = parseFloat(m[2]);
      }
    }

    if (lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return { lat: lat, lng: lng };
    }
    return { lat: null, lng: null };
  }

  function normalizePhoneDigits(raw) {
    const digits = String(raw || "").replace(/\D/g, "");
    if (!digits) return "";
    // Restore leading 0 if Google Sheets numeric formatting stripped it on 9-digit VN mobile numbers
    if (digits.length === 9 && /^[35789]/.test(digits)) {
      return "0" + digits;
    }
    return digits;
  }

  function parseCSV(csvText) {
    const text = String(csvText || "").replace(/^\uFEFF/, "");
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          row.push(field);
          field = "";
        } else if (ch === "\r") {
          if (text[i + 1] === "\n") i++;
          row.push(field);
          rows.push(row);
          row = [];
          field = "";
        } else if (ch === "\n") {
          row.push(field);
          rows.push(row);
          row = [];
          field = "";
        } else {
          field += ch;
        }
      }
    }

    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }

    return rows.filter(function (r) {
      return r.some(function (cell) {
        return String(cell || "").trim() !== "";
      });
    });
  }

  function rowsToObjects(rows) {
    if (!rows || rows.length < 2) return [];
    const headers = rows[0].map(function (h) {
      return normalizeText(h).replace(/\s+/g, "_");
    });

    return rows.slice(1).map(function (cells) {
      const obj = {};
      headers.forEach(function (key, idx) {
        if (key) obj[key] = cells[idx] !== undefined ? String(cells[idx]).trim() : "";
      });
      return obj;
    });
  }

  function parseBool(val) {
    const norm = normalizeText(val);
    return norm === "co" || norm === "true" || norm === "yes" || norm === "1" || norm === "x";
  }

  function parseIntSafe(val, fallback) {
    const digits = String(val || "").replace(/[^\d]/g, "");
    return digits ? parseInt(digits, 10) : fallback;
  }

  function parseEateryStatus(val) {
    const norm = normalizeText(val).replace(/[\s-]+/g, "_");
    if (norm === "an" || norm === "hide" || norm === "hidden" || norm === "cho_duyet") return "hidden";
    if (norm === "tam_nghi" || norm === "tam_dong" || norm === "paused") return "paused";
    return "approved";
  }

  function parseKitchenStatus(val) {
    const norm = normalizeText(val).replace(/[\s-]+/g, "_");
    if (norm === "an" || norm === "hide" || norm === "hidden" || norm === "cho_duyet") return "hidden";
    if (norm === "tam_ngung" || norm === "tam_nghi" || norm === "paused") return "paused";
    return "active";
  }

  function parseActivityStatus(val) {
    const norm = normalizeText(val).replace(/[\s-]+/g, "_");
    if (norm === "an" || norm === "hide" || norm === "hidden" || norm === "cho_duyet") return "hidden";
    if (norm === "da_hoan_thanh" || norm === "hoan_thanh" || norm === "completed") return "completed";
    if (norm === "dang_thuc_hien" || norm === "dang_dien_ra" || norm === "ongoing") return "ongoing";
    return "upcoming";
  }

  function extractYouTubeThumb(url) {
    const raw = String(url || "").trim();
    if (!raw) return "";
    const m = raw.match(/(?:youtube\.com\/(?:watch\?[^#]*v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    return m ? "https://i.ytimg.com/vi/" + m[1] + "/hqdefault.jpg" : "";
  }

  function detectPlatformFromUrl(url) {
    const u = String(url || "").toLowerCase();
    if (!u) return "Website khác";
    if (u.includes("facebook.com") || u.includes("fb.com") || u.includes("fb.watch")) return "Facebook";
    if (u.includes("tiktok.com")) return "TikTok";
    if (u.includes("youtube.com") || u.includes("youtu.be")) return "YouTube";
    if (u.includes("zalo.me") || u.includes("zalo.vn")) return "Zalo";
    if (/(vnexpress|tuoitre|thanhnien|dantri|vietnamnet|laodong|nld\.com|tienphong|plo\.vn|vtv\.vn|vov\.vn)/.test(u)) return "Báo chí";
    return "Website khác";
  }

  function parseMenuStatus(val) {
    const norm = normalizeText(val).replace(/[\s-]+/g, "_");
    if (norm === "an_menu" || norm === "hide_menu") return "hide_menu";
    if (norm === "an_ca_khoi" || norm === "an" || norm === "khong" || norm === "hide" || norm === "hidden") return "hide_all";
    return "visible";
  }

  function parseMenuType(val) {
    const norm = normalizeText(val).replace(/[\s-]+/g, "_").toUpperCase();
    if (norm === "CHUYEN_MUC_DONG" || norm === "LINK_NGOAI" || norm === "NUT_CTA" || norm === "CHUYEN_MUC_CO_SAN") return norm;
    return "CHUYEN_MUC_DONG";
  }

  function parseVisible(val) {
    const norm = normalizeText(val).replace(/[\s-]+/g, "_");
    return !(norm === "an" || norm === "hide" || norm === "hidden" || norm === "khong" || norm === "cho_duyet");
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function buildCsvUrl(sheetId, tabName, customBaseUrl) {
    const bust = Date.now();
    if (customBaseUrl) {
      const cleanBase = customBaseUrl.replace(/\/+$/, "");
      return cleanBase + "/" + encodeURIComponent(tabName) + ".csv?_ts=" + bust;
    }
    return (
      "https://docs.google.com/spreadsheets/d/" +
      encodeURIComponent(sheetId) +
      "/gviz/tq?tqx=out:csv&headers=1&sheet=" +
      encodeURIComponent(tabName) +
      "&_ts=" +
      bust
    );
  }

  async function fetchTextWithTimeout(url, timeoutMs) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller
      ? setTimeout(function () {
          controller.abort();
        }, timeoutMs || 9000)
      : null;

    try {
      const res = await fetch(url, {
        cache: "no-store",
        signal: controller ? controller.signal : undefined
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const text = await res.text();
      if (/^\s*<!doctype html/i.test(text) || /^\s*<html/i.test(text)) {
        throw new Error("Google Sheet chưa bật chia sẻ 'Bất kỳ ai có đường liên kết - Người xem'");
      }
      return text;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function mergeSheetTables(baseData, parsed) {
    const merged = deepClone(baseData);
    const stats = {
      settingsApplied: 0,
      eateriesVisible: 0,
      eateriesPaused: 0,
      eateriesHidden: 0,
      kitchensVisible: 0,
      activitiesVisible: 0,
      transparencyVisible: 0,
      storiesVisible: 0
    };

    // 1. CaiDatChung
    if (parsed.settings && parsed.settings.length > 0) {
      const map = {};
      parsed.settings.forEach(function (row) {
        const key = normalizeText(row.macai_dat || row.macaidat || row.ma_cai_dat || row.mathongtin || row.key || "");
        const val = row.giatri !== undefined ? row.giatri : row.gia_tri !== undefined ? row.gia_tri : row.value;
        if (key && val !== undefined) map[key] = String(val).trim();
      });

      function setIf(k, fn) {
        if (map[k] !== undefined && map[k] !== "") {
          fn(map[k]);
          stats.settingsApplied++;
        }
      }

      setIf("ten_cong", function (v) { merged.brand.name = v; });
      setIf("khau_hieu", function (v) { merged.brand.tagline = v; });
      setIf("slogan_ngan", function (v) { merged.brand.shortSlogan = v; });
      setIf("dong_phu_hero", function (v) { merged.brand.heroEyebrow = v; });
      setIf("tieu_de_hero", function (v) { merged.brand.heroTitle = v; });
      setIf("mo_ta_hero", function (v) { merged.brand.heroSubtitle = v; });
      setIf("anh_hero", function (v) { merged.brand.heroImage = normalizeImageUrl(v, merged.brand.heroImage); });
      setIf("tong_suat_com_da_trao", function (v) { merged.brand.baseMealsShared = parseIntSafe(v, merged.brand.baseMealsShared); });

      setIf("ten_dieu_phoi", function (v) { merged.contact.coordinatorName = v; });
      setIf("sdt_hien_thi", function (v) { merged.contact.phoneDisplay = v; });
      setIf("sdt_goi", function (v) { merged.contact.phoneRaw = normalizePhoneDigits(v); });
      setIf("so_zalo", function (v) { merged.contact.zaloNumber = normalizePhoneDigits(v); });
      setIf("email", function (v) { merged.contact.email = v; });
      setIf("link_nhom_facebook", function (v) { merged.contact.facebookGroupUrl = v; });
      setIf("link_form_gui_quan", function (v) { merged.contact.formSubmitEateryUrl = v; });
      setIf("link_form_thien_nguyen", function (v) { merged.contact.formSubmitCharityUrl = v; });
      setIf("link_form_tinh_nguyen_vien", function (v) { merged.contact.formVolunteerUrl = v; });
      setIf("google_oauth_client_id", function (v) {
        if (!merged.googleSheets) merged.googleSheets = {};
        merged.googleSheets.googleOAuthClientId = v;
      });

      if (map.thong_bao_dau_trang !== undefined) {
        merged.announcementText = map.thong_bao_dau_trang;
        stats.settingsApplied++;
      }

      if (map.hien_thi_du_lieu_mau !== undefined && map.hien_thi_du_lieu_mau !== "") {
        merged.isSampleData = parseBool(map.hien_thi_du_lieu_mau);
        stats.settingsApplied++;
      } else if (stats.settingsApplied > 0) {
        merged.isSampleData = false;
      }
    }

    // 2. QuanChay
    if (parsed.eateries && parsed.eateries.length > 0) {
      const list = [];
      parsed.eateries.forEach(function (row, idx) {
        const name = row.ten_quan || row.tenquan || "";
        if (!name) return;

        const status = parseEateryStatus(row.trang_thai || row.trangthai || "DA_DUYET");
        if (status === "hidden") {
          stats.eateriesHidden++;
          return;
        }
        if (status === "paused") stats.eateriesPaused++;
        else stats.eateriesVisible++;

        const mapsUrl = row.link_maps || row.linkmaps || "";
        const coords = parseCoordinates(row.lat, row.lng, mapsUrl);

        list.push({
          id: (row.ma_quan || row.maquan || "").trim() || slugify(name) + "-" + (idx + 1),
          name: name,
          type: row.loai_hinh || row.loaihinh || "Cơm chay bình dân",
          province: row.tinh_thanh || row.tinhthanh || "TP. Hồ Chí Minh",
          district: row.quan_huyen || row.quanhuyen || "",
          address: row.dia_chi || row.diachi || "",
          lat: coords.lat,
          lng: coords.lng,
          mapsUrl: mapsUrl || (coords.lat !== null ? "https://maps.google.com/?q=" + coords.lat + "," + coords.lng : "https://maps.google.com/?q=" + encodeURIComponent(name + " " + (row.dia_chi || ""))),
          phone: row.sdt || "",
          hours: row.gio_mo_cua || row.giomocua || "Liên hệ quán",
          priceRange: row.muc_gia || row.mucgia || "Bình dân",
          signatureDishes: row.mon_dac_sac || row.mondacsac || "",
          khongNguTan: parseBool(row.khong_ngu_tan || row.khongngutan),
          phatComTuThien: parseBool(row.phat_com_tu_thien || row.phatcomtuthien),
          image: normalizeImageUrl(row.hinh_anh || row.hinhanh, DEFAULT_EATERY_IMAGE),
          note: row.ghi_chu || row.ghichu || "",
          contributor: row.nguoi_gioi_thieu || row.nguoigioithieu || "Cộng đồng chia sẻ",
          status: status
        });
      });

      if (list.length > 0) merged.eateries = list;
    }

    // 3. BepCom0Dong
    if (parsed.kitchens && parsed.kitchens.length > 0) {
      const list = [];
      parsed.kitchens.forEach(function (row, idx) {
        const name = row.ten_bep || row.tenbep || "";
        if (!name) return;

        const status = parseKitchenStatus(row.trang_thai || row.trangthai || "DANG_HOAT_DONG");
        if (status === "hidden") return;

        const mapsUrl = row.link_maps || row.linkmaps || "";
        const coords = parseCoordinates(row.lat, row.lng, mapsUrl);

        list.push({
          id: (row.ma_bep || row.mabep || "").trim() || "bep-" + (idx + 1),
          name: name,
          province: row.tinh_thanh || row.tinhthanh || "TP. Hồ Chí Minh",
          district: row.quan_huyen || row.quanhuyen || "",
          location: row.dia_diem || row.diadiem || "",
          lat: coords.lat,
          lng: coords.lng,
          schedule: row.lich_phat || row.lichphat || "",
          time: row.khung_gio || row.khunggio || "",
          portions: row.so_suat || row.sosuat || "",
          organizer: row.don_vi || row.donvi || "Nhóm thiện nguyện",
          contact: row.lien_he || row.lienhe || "",
          mapsUrl: mapsUrl || (coords.lat !== null ? "https://maps.google.com/?q=" + coords.lat + "," + coords.lng : "https://maps.google.com/?q=" + encodeURIComponent(row.dia_diem || name)),
          note: row.ghi_chu || row.ghichu || "",
          status: status
        });
      });

      if (list.length > 0) {
        merged.charityKitchens = list;
        stats.kitchensVisible = list.length;
      }
    }

    // 4. ThienNguyen
    if (parsed.activities && parsed.activities.length > 0) {
      const list = [];
      parsed.activities.forEach(function (row, idx) {
        const title = row.tieu_de || row.tieude || "";
        if (!title) return;

        const status = parseActivityStatus(row.trang_thai || row.trangthai || "SAP_DIEN_RA");
        if (status === "hidden") return;

        list.push({
          id: (row.ma_hd || row.mahd || "").trim() || "hd-" + (idx + 1),
          title: title,
          category: row.nhom || row.nhom_hoat_dong || "Hoạt động thiện nguyện",
          date: row.ngay_dien_ra || row.ngaydienra || "",
          location: row.dia_diem || row.diadiem || "",
          summary: row.tom_tat || row.tomtat || "",
          content: row.noi_dung || row.noidung || row.tom_tat || "",
          goal: row.muc_tieu || row.muctieu || "",
          result: row.ket_qua || row.ketqua || "",
          needVolunteers: parseBool(row.can_tnv || row.cantnv),
          registerUrl: row.link_dang_ky || row.linkdangky || "",
          transparencyUrl: row.link_sao_ke || row.linksaoke || "",
          image: normalizeImageUrl(row.hinh_anh || row.hinhanh, DEFAULT_CHARITY_IMAGE),
          status: status
        });
      });

      if (list.length > 0) {
        merged.charityActivities = list;
        stats.activitiesVisible = list.length;
      }
    }

    // 5. CongKhaiMinhBach (if fetched tab has 0 visible rows, empty array hides the section cleanly)
    if (parsed.transparency !== undefined) {
      const list = [];
      parsed.transparency.forEach(function (row) {
        const desc = row.noi_dung || row.noidung || "";
        if (!desc || !parseVisible(row.trang_thai || row.trangthai || "HIEN")) return;
        const loaiNorm = normalizeText(row.loai || "");
        const typeLabel =
          loaiNorm === "tiep_nhan" || loaiNorm.includes("tiep nhan")
            ? "Tiếp nhận hiện vật"
            : loaiNorm === "thuc_hien" || loaiNorm.includes("thuc hien") || loaiNorm.includes("bao cao")
            ? "Báo cáo thực hiện"
            : row.loai || "Cập nhật minh bạch";

        list.push({
          date: row.ngay || "",
          campaign: row.dot_hoat_dong || row.dothoatdong || "",
          type: typeLabel,
          description: desc,
          value: row.so_luong_gia_tri || row.soluonggiatri || "",
          proofUrl: row.chung_tu_link || row.chungtulink || "",
          status: "visible"
        });
      });

      merged.transparencyLogs = list;
      stats.transparencyVisible = list.length;
    }

    // 6. CauChuyen
    if (parsed.stories && parsed.stories.length > 0) {
      const list = [];
      parsed.stories.forEach(function (row) {
        const title = row.tieu_de || row.tieude || "";
        const summary = row.tom_tat || row.tomtat || row.noi_dung || "";
        if (!title && !summary) return;
        if (!parseVisible(row.trang_thai || row.trangthai || "HIEN")) return;
        list.push({
          title: title || "Chia sẻ từ cộng đồng",
          author: row.tac_gia || row.tacgia || "Thành viên cộng đồng",
          role: row.vai_tro || row.vaitro || "Người chia sẻ",
          date: row.ngay_dang || row.ngaydang || "",
          summary: summary,
          status: "visible"
        });
      });

      if (list.length > 0) {
        merged.stories = list;
        stats.storiesVisible = list.length;
      }
    }

    // 7. MenuHeader (Dynamic Header Navigation & Zero-Code Section Definitions)
    if (parsed.menus && parsed.menus.length > 0) {
      const list = [];
      parsed.menus.forEach(function (row, idx) {
        const label = row.ten_hien_thi || row.tenhienthi || "";
        const keyRaw = row.ma_menu || row.mamenu || "";
        if (!label && !keyRaw) return;
        const key = slugify(keyRaw || label).replace(/-/g, "_");
        const type = parseMenuType(row.loai_menu || row.loaimenu || "CHUYEN_MUC_DONG");
        const rawHref = String(row.duong_dan || row.duongdan || "").trim();
        const href =
          rawHref ||
          (type === "CHUYEN_MUC_DONG" ? "#sec-" + key : "#trang-chu");
        const orderNum = parseInt(row.thu_tu || row.thutu || String(idx + 1), 10);

        list.push({
          order: Number.isFinite(orderNum) ? orderNum : idx + 1,
          key: key,
          label: label || key,
          type: type,
          href: href,
          desc: row.mo_ta_ngan || row.motangan || "",
          safetyNote: row.luu_y_an_toan || row.luuyantoan || "",
          status: parseMenuStatus(row.trang_thai || row.trangthai || "HIEN")
        });
      });

      list.sort(function (a, b) { return a.order - b.order; });
      if (list.length > 0) {
        merged.headerMenus = list;
        stats.menusCount = list.length;
      }
    }

    // 8. NoiDungDong (Universal Items for All Dynamic Sections)
    if (parsed.dynamicContent !== undefined) {
      const list = [];
      parsed.dynamicContent.forEach(function (row, idx) {
        const title = row.tieu_de || row.tieude || "";
        const menuKey = slugify(row.thuoc_menu || row.thuocmenu || "").replace(/-/g, "_");
        if (!title || !menuKey) return;
        if (!parseVisible(row.trang_thai || row.trangthai || "HIEN")) return;

        const url = String(row.url || "").trim();
        const explicitImg = String(row.hinh_anh || row.hinhanh || "").trim();
        const image = explicitImg ? normalizeImageUrl(explicitImg, "") : extractYouTubeThumb(url);

        list.push({
          id: (row.ma_muc || row.mamuc || "").trim() || slugify(title) + "-" + (idx + 1),
          menuKey: menuKey,
          title: title,
          tag: (row.nhan_phu || row.nhanphu || "").trim() || detectPlatformFromUrl(url),
          url: url,
          source: (row.nguon_tac_gia || row.nguontacgia || "").trim(),
          summary: (row.tom_tat || row.tomtat || "").trim(),
          content: (row.noi_dung_chi_tiet || row.noidungchitiet || "").trim(),
          image: image,
          verified: parseBool(row.da_xac_minh || row.daxacminh),
          date: (row.ngay_dang || row.ngaydang || "").trim(),
          status: "visible"
        });
      });

      merged.dynamicItems = list;
      stats.dynamicItemsVisible = list.length;
    }

    return { data: merged, stats: stats };
  }

  function loadCachedData(sheetId) {
    if (!sheetId) return null;
    try {
      const raw = localStorage.getItem(CACHE_PREFIX + sheetId);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.data ? parsed.data : null;
    } catch (e) {
      return null;
    }
  }

  function saveCachedData(sheetId, data) {
    if (!sheetId) return;
    try {
      localStorage.setItem(CACHE_PREFIX + sheetId, JSON.stringify({ savedAt: Date.now(), data: data }));
    } catch (e) {}
  }

  async function fetchLiveSheetData(baseData, options) {
    const opts = options || {};
    const cfg = (baseData && baseData.googleSheets) || {};
    const tabs = cfg.tabs || {
      settings: "CaiDatChung",
      eateries: "QuanChay",
      kitchens: "BepCom0Dong",
      activities: "ThienNguyen",
      transparency: "CongKhaiMinhBach",
      stories: "CauChuyen",
      menus: "MenuHeader",
      dynamicContent: "NoiDungDong"
    };
    const sheetId = extractSheetId(opts.sheetId || cfg.sheetId || "");
    const customBaseUrl = opts.customBaseUrl || "";

    if (!sheetId && !customBaseUrl) {
      return { ok: false, reason: "NO_SHEET_CONFIGURED", data: baseData, tabsReport: {} };
    }

    const timeoutMs = opts.timeoutMs || cfg.timeoutMs || 9000;
    const keys = ["settings", "eateries", "kitchens", "activities", "transparency", "stories", "menus", "dynamicContent"];

    const results = await Promise.allSettled(
      keys.map(function (k) {
        const url = buildCsvUrl(sheetId, tabs[k], customBaseUrl);
        return fetchTextWithTimeout(url, timeoutMs).then(function (csv) {
          return { key: k, tabName: tabs[k], rows: rowsToObjects(parseCSV(csv)) };
        });
      })
    );

    const parsed = {};
    const tabsReport = {};
    let succeeded = 0;

    results.forEach(function (res, idx) {
      const key = keys[idx];
      const tabName = tabs[key];
      if (res.status === "fulfilled") {
        parsed[key] = res.value.rows;
        tabsReport[key] = { ok: true, tabName: tabName, rowCount: res.value.rows.length };
        succeeded++;
      } else {
        tabsReport[key] = {
          ok: false,
          tabName: tabName,
          error: res.reason ? res.reason.message : "Không tải được tab"
        };
      }
    });

    if (succeeded === 0) {
      return {
        ok: false,
        reason: "FETCH_FAILED",
        data: baseData,
        tabsReport: tabsReport,
        sheetId: sheetId
      };
    }

    const mergedResult = mergeSheetTables(baseData, parsed);
    if (sheetId && !opts.skipCache) {
      saveCachedData(sheetId, mergedResult.data);
    }

    return {
      ok: true,
      sheetId: sheetId,
      data: mergedResult.data,
      stats: mergedResult.stats,
      tabsReport: tabsReport
    };
  }

  async function sha256Hex(str) {
    const clean = String(str || "").trim().toLowerCase();
    if (!clean || !global.crypto || !global.crypto.subtle) return "";
    const buf = new TextEncoder().encode(clean);
    const hashBuf = await global.crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(hashBuf))
      .map(function (b) { return b.toString(16).padStart(2, "0"); })
      .join("");
  }

  function parseAdminRole(val) {
    const norm = normalizeText(val).replace(/[\s-]+/g, "_");
    return norm === "super_admin" || norm === "admin" || norm === "chu_trang" ? "SUPER_ADMIN" : "KIEM_DUYET";
  }

  function parseAdminStatus(val) {
    const norm = normalizeText(val).replace(/[\s-]+/g, "_");
    if (norm === "khoa" || norm === "locked" || norm === "an" || norm === "disabled" || norm === "khong") {
      return "locked";
    }
    return "active";
  }

  /**
   * Fetches OAuth Client ID (from CaiDatChung) and Admin whitelist (from PhanQuyenAdmin).
   */
  async function fetchAdminConfig(baseData, options) {
    const opts = options || {};
    const cfg = (baseData && baseData.googleSheets) || {};
    const tabs = cfg.tabs || {};
    const sheetId = extractSheetId(opts.sheetId || cfg.sheetId || "");
    const customBaseUrl = opts.customBaseUrl || "";
    const timeoutMs = opts.timeoutMs || cfg.timeoutMs || 9000;

    if (!sheetId && !customBaseUrl) {
      return { ok: false, error: "Chưa cấu hình Sheet ID trong data/site-data.js", sheetId: "", oauthClientId: "", admins: [] };
    }

    const settingsTab = tabs.settings || "CaiDatChung";
    const adminsTab = tabs.admins || "PhanQuyenAdmin";

    const results = await Promise.allSettled([
      fetchTextWithTimeout(buildCsvUrl(sheetId, settingsTab, customBaseUrl), timeoutMs),
      fetchTextWithTimeout(buildCsvUrl(sheetId, adminsTab, customBaseUrl), timeoutMs)
    ]);

    let oauthClientId = String(cfg.googleOAuthClientId || "").trim();
    const settingsRows = [];
    if (results[0].status === "fulfilled") {
      const parsedSettings = rowsToObjects(parseCSV(results[0].value));
      parsedSettings.forEach(function (row, idx) {
        const key = normalizeText(row.macaidat || row.ma_cai_dat || row.mathongtin || row.key || "");
        const val = row.giatri !== undefined ? row.giatri : row.gia_tri !== undefined ? row.gia_tri : "";
        settingsRows.push({ rowNumber: idx + 2, key: key, value: String(val).trim() });
        if (key === "google_oauth_client_id" && String(val).trim()) {
          oauthClientId = String(val).trim();
        }
      });
    }

    if (results[1].status !== "fulfilled") {
      return {
        ok: false,
        error: "Không đọc được tab " + adminsTab + ": " + (results[1].reason ? results[1].reason.message : "Lỗi mạng"),
        sheetId: sheetId,
        oauthClientId: oauthClientId,
        admins: [],
        settingsRows: settingsRows
      };
    }

    const adminRowsRaw = rowsToObjects(parseCSV(results[1].value));
    const admins = [];
    adminRowsRaw.forEach(function (row, idx) {
      const emailRaw = String(row.email || "").trim().toLowerCase();
      if (!emailRaw) return;
      admins.push({
        rowNumber: idx + 2,
        emailRaw: emailRaw,
        isHashed: /^[a-f0-9]{64}$/.test(emailRaw),
        name: row.ho_ten || row.hoten || "Quản trị viên",
        role: parseAdminRole(row.vai_tro || row.vaitro || "KIEM_DUYET"),
        status: parseAdminStatus(row.trang_thai || row.trangthai || "HOAT_DONG"),
        note: row.ghi_chu || row.ghichu || ""
      });
    });

    return {
      ok: true,
      sheetId: sheetId,
      oauthClientId: oauthClientId,
      admins: admins,
      settingsRows: settingsRows
    };
  }

  /**
   * Matches verified Google email against PhanQuyenAdmin rows (plain email OR SHA-256 hex).
   */
  async function verifyAdminAccess(email, admins) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail) return { allowed: false, reason: "NO_EMAIL", admin: null };
    const hashed = await sha256Hex(cleanEmail);

    const matched = (admins || []).find(function (a) {
      return a.emailRaw === cleanEmail || (hashed && a.emailRaw === hashed);
    });

    if (!matched) {
      return { allowed: false, reason: "NOT_IN_LIST", admin: null };
    }
    if (matched.status !== "active") {
      return { allowed: false, reason: "LOCKED", admin: matched };
    }
    return { allowed: true, reason: "OK", admin: matched };
  }

  global.DieuTamSheets = {
    extractSheetId: extractSheetId,
    normalizeImageUrl: normalizeImageUrl,
    extractYouTubeThumb: extractYouTubeThumb,
    detectPlatformFromUrl: detectPlatformFromUrl,
    parseCoordinates: parseCoordinates,
    parseCSV: parseCSV,
    rowsToObjects: rowsToObjects,
    mergeSheetTables: mergeSheetTables,
    loadCachedData: loadCachedData,
    fetchLiveSheetData: fetchLiveSheetData,
    sha256Hex: sha256Hex,
    fetchAdminConfig: fetchAdminConfig,
    verifyAdminAccess: verifyAdminAccess
  };
})(window);
