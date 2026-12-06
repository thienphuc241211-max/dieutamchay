/**
 * Diệu Tâm Chay — Google Sheets Live CMS Connector (dieutamchay.com)
 * Reads 4 public-viewer tabs (ThongTinQuan, ThucDon, MamCo, DanhGia) via
 * Google Visualization CSV endpoint (no API key, CORS-friendly, fast updates).
 */
(function (global) {
  "use strict";

  const DEFAULT_DISH_IMAGE = "assets/images/hero-feast.jpg";
  const CACHE_PREFIX = "dieutamchay_sheets_cache_v1_";

  function normalizeText(str) {
    return String(str || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .trim();
  }

  function slugify(str) {
    return normalizeText(str)
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "muc";
  }

  /**
   * Accepts either a raw Google Sheet ID or a full Google Sheets URL.
   */
  function extractSheetId(input) {
    const raw = String(input || "").trim();
    if (!raw) return "";
    const urlMatch = raw.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]{15,})/);
    if (urlMatch) return urlMatch[1];
    if (/^[a-zA-Z0-9-_]{15,}$/.test(raw)) return raw;
    return "";
  }

  /**
   * Automatically converts Google Drive share URLs into direct fast <img> URLs.
   */
  function normalizeImageUrl(url, fallback) {
    const raw = String(url || "").trim();
    if (!raw) return fallback || DEFAULT_DISH_IMAGE;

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
   * Full RFC-4180 CSV parser supporting UTF-8 BOM, quoted multiline values & escaped quotes.
   */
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

  function parsePrice(val) {
    const raw = String(val || "").trim().toLowerCase();
    if (!raw) return 0;
    if (/^\d+(?:[.,]\d+)?k$/.test(raw)) {
      return Math.round(parseFloat(raw.replace(",", ".")) * 1000);
    }
    const digits = raw.replace(/[^\d]/g, "");
    return digits ? parseInt(digits, 10) : 0;
  }

  function parseDishStatus(val) {
    const norm = normalizeText(val).replace(/[\s-]+/g, "_");
    if (norm === "an" || norm === "hide" || norm === "hidden") return "hidden";
    if (norm === "tam_het" || norm === "het" || norm === "het_mon" || norm === "out_of_stock") {
      return "out_of_stock";
    }
    return "available";
  }

  function parseVisibleStatus(val) {
    const norm = normalizeText(val).replace(/[\s-]+/g, "_");
    return !(norm === "an" || norm === "hide" || norm === "hidden" || norm === "khong");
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
        }, timeoutMs || 8500)
      : null;

    try {
      const res = await fetch(url, {
        cache: "no-store",
        signal: controller ? controller.signal : undefined
      });
      if (!res.ok) {
        throw new Error("HTTP " + res.status);
      }
      const text = await res.text();
      if (/^\s*<!doctype html/i.test(text) || /^\s*<html/i.test(text)) {
        throw new Error("Google Sheet chưa bật chia sẻ 'Bất kỳ ai có đường liên kết - Người xem'");
      }
      return text;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  /**
   * Merges parsed CSV tables cleanly onto a clone of baseData (fallback defaults).
   */
  function mergeSheetTables(baseData, parsed) {
    const merged = deepClone(baseData);
    const stats = {
      infoApplied: 0,
      menuVisible: 0,
      menuOutOfStock: 0,
      menuHidden: 0,
      combosCount: 0,
      testimonialsCount: 0,
      warnings: []
    };

    // 1. ThongTinQuan (key/value pairs)
    if (parsed.info && parsed.info.length > 0) {
      const map = {};
      parsed.info.forEach(function (row) {
        const key = normalizeText(row.mathongtin || row.ma_thong_tin || row.key || "");
        const val = row.giatri !== undefined ? row.giatri : row.gia_tri !== undefined ? row.gia_tri : row.value;
        if (key && val !== undefined) {
          map[key] = String(val).trim();
        }
      });

      function assignIfPresent(key, setter) {
        if (map[key] !== undefined && map[key] !== "") {
          setter(map[key]);
          stats.infoApplied++;
        }
      }

      assignIfPresent("ten_quan", function (v) { merged.brand.name = v; });
      assignIfPresent("khau_hieu", function (v) { merged.brand.tagline = v; });
      assignIfPresent("slogan_ngan", function (v) { merged.brand.shortSlogan = v; });
      assignIfPresent("dong_phu_hero", function (v) { merged.brand.heroEyebrow = v; });
      assignIfPresent("tieu_de_hero", function (v) { merged.brand.heroTitle = v; });
      assignIfPresent("mo_ta_hero", function (v) { merged.brand.heroSubtitle = v; });
      assignIfPresent("anh_hero", function (v) {
        merged.brand.heroImage = normalizeImageUrl(v, merged.brand.heroImage);
      });
      assignIfPresent("anh_khong_gian", function (v) {
        merged.story.spaceImage = normalizeImageUrl(v, merged.story.spaceImage);
      });
      assignIfPresent("chu_thich_khong_gian", function (v) { merged.story.spaceCaption = v; });

      assignIfPresent("sdt_hien_thi", function (v) { merged.contact.phoneDisplay = v; });
      assignIfPresent("sdt_goi", function (v) { merged.contact.phoneRaw = v.replace(/\D/g, ""); });
      assignIfPresent("so_zalo", function (v) { merged.contact.zaloNumber = v.replace(/\D/g, ""); });
      assignIfPresent("email", function (v) { merged.contact.email = v; });
      assignIfPresent("dia_chi", function (v) { merged.contact.addressLine = v; });
      assignIfPresent("ghi_chu_dia_chi", function (v) { merged.contact.addressNote = v; });
      assignIfPresent("link_google_maps", function (v) { merged.contact.googleMapsUrl = v; });
      assignIfPresent("link_nhung_ban_do", function (v) {
        // Support pasting full <iframe src="..."> snippet by extracting src automatically
        const iframeSrc = v.match(/src=["']([^"']+)["']/i);
        merged.contact.googleMapsEmbedUrl = iframeSrc ? iframeSrc[1] : v;
      });

      if (map.gio_mo_cua_thuong || map.gio_mo_cua_ram_mung1) {
        const hours = [];
        hours.push({
          days: "Thứ 2 – Chủ Nhật",
          time: map.gio_mo_cua_thuong || (merged.contact.hours[0] && merged.contact.hours[0].time) || "07:00 – 21:00"
        });
        if (map.gio_mo_cua_ram_mung1) {
          hours.push({
            days: "Ngày Rằm & Mùng 1 Âm lịch",
            time: map.gio_mo_cua_ram_mung1
          });
        }
        merged.contact.hours = hours;
        stats.infoApplied++;
      }

      assignIfPresent("thong_bao_ram_mung1", function (v) { merged.contact.ramMung1Note = v; });

      if (map.thong_bao_dau_trang !== undefined) {
        merged.announcementText = map.thong_bao_dau_trang;
        stats.infoApplied++;
      }

      if (map.hien_thi_du_lieu_mau !== undefined && map.hien_thi_du_lieu_mau !== "") {
        merged.isSampleData = parseBool(map.hien_thi_du_lieu_mau);
        stats.infoApplied++;
      } else if (stats.infoApplied > 0) {
        // Auto-hide sample bar once live sheet info is loaded unless explicitly enabled
        merged.isSampleData = false;
      }
    }

    // 2. ThucDon (Menu items + dynamic categories)
    if (parsed.menu && parsed.menu.length > 0) {
      const catLabelById = {};
      const orderedCats = [];
      const menuItems = [];

      // Preserve well-known IDs for existing category labels
      const knownCatIds = {
        "khai vi & goi": "khaivi",
        "mon nuoc": "monnuoc",
        "com & mon kho": "comkho",
        "lau chay": "lau",
        "tra & trang mieng": "trache"
      };

      parsed.menu.forEach(function (row, index) {
        const name = row.ten_mon || row.tenmon || "";
        if (!name) return;

        const status = parseDishStatus(row.trang_thai || row.trangthai || "CON_MON");
        if (status === "hidden") {
          stats.menuHidden++;
          return;
        }
        if (status === "out_of_stock") {
          stats.menuOutOfStock++;
        } else {
          stats.menuVisible++;
        }

        const catLabel = row.danh_muc || row.danhmuc || "Món chay khác";
        const catKey = normalizeText(catLabel);
        const catId = knownCatIds[catKey] || slugify(catLabel);
        if (!catLabelById[catId]) {
          catLabelById[catId] = catLabel;
          orderedCats.push({ id: catId, label: catLabel });
        }

        const tags = [];
        if (parseBool(row.ban_chay || row.banchay)) tags.push("bestseller");
        if (parseBool(row.khong_ngu_tan || row.khongngutan)) tags.push("khongngutan");
        if (parseBool(row.cay_nhe || row.caynhe)) tags.push("cay");
        if (parseBool(row.mon_moi || row.monmoi)) tags.push("moi");

        menuItems.push({
          id: (row.ma_mon || row.mamon || "").trim() || slugify(name) + "-" + (index + 1),
          category: catId,
          name: name,
          price: parsePrice(row.gia),
          unit: row.don_vi || row.donvi || "Phần",
          desc: row.mo_ta || row.mota || "",
          image: normalizeImageUrl(row.hinh_anh || row.hinhanh, DEFAULT_DISH_IMAGE),
          tags: tags,
          featured: parseBool(row.noi_bat || row.noibat),
          status: status
        });
      });

      if (menuItems.length > 0) {
        merged.menuItems = menuItems;
        merged.menuCategories = [{ id: "all", label: "Tất cả món" }].concat(orderedCats);
      } else {
        stats.warnings.push("Tab ThucDon không có món nào ở trạng thái hiển thị.");
      }
    }

    // 3. MamCo (Combos)
    if (parsed.combos && parsed.combos.length > 0) {
      const combos = [];
      parsed.combos.forEach(function (row, idx) {
        const name = row.ten_mam || row.tenmam || "";
        if (!name || !parseVisibleStatus(row.trang_thai || row.trangthai || "HIEN")) return;

        const rawItems = row.danh_sach_mon || row.danhsachmon || "";
        const items = rawItems
          .split(/\r?\n|\||;/)
          .map(function (s) {
            return s.replace(/^[-•*]\s*/, "").trim();
          })
          .filter(Boolean);

        combos.push({
          id: (row.ma_mam || row.mamam || "").trim() || "combo-" + (idx + 1),
          badge: row.nhan_noi_bat || row.nhannoibat || "Đặt trước",
          name: name,
          serving: row.so_nguoi || row.songuoi || "",
          price: parsePrice(row.gia),
          items: items
        });
      });

      if (combos.length > 0) {
        merged.combos = combos;
        stats.combosCount = combos.length;
      }
    }

    // 4. DanhGia (Testimonials)
    if (parsed.testimonials && parsed.testimonials.length > 0) {
      const reviews = [];
      parsed.testimonials.forEach(function (row) {
        const quote = row.noi_dung || row.noidung || "";
        if (!quote || !parseVisibleStatus(row.trang_thai || row.trangthai || "HIEN")) return;
        const stars = Math.min(5, Math.max(1, parseInt(row.so_sao || row.sosao || "5", 10) || 5));
        reviews.push({
          quote: quote,
          author: row.ten_khach || row.tenkhach || "Thực khách Diệu Tâm",
          role: row.vai_tro || row.vaitro || "Thực khách",
          rating: stars
        });
      });

      if (reviews.length > 0) {
        merged.testimonials = reviews;
        stats.testimonialsCount = reviews.length;
      }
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
      localStorage.setItem(
        CACHE_PREFIX + sheetId,
        JSON.stringify({ savedAt: Date.now(), data: data })
      );
    } catch (e) {}
  }

  /**
   * Fetches all 4 tabs from Google Sheets (or a local CSV directory for testing)
   * and returns merged data + diagnostic report.
   */
  async function fetchLiveSheetData(baseData, options) {
    const opts = options || {};
    const cfg = (baseData && baseData.googleSheets) || {};
    const tabs = cfg.tabs || {
      info: "ThongTinQuan",
      menu: "ThucDon",
      combos: "MamCo",
      testimonials: "DanhGia"
    };
    const sheetId = extractSheetId(opts.sheetId || cfg.sheetId || "");
    const customBaseUrl = opts.customBaseUrl || "";

    if (!sheetId && !customBaseUrl) {
      return { ok: false, reason: "NO_SHEET_CONFIGURED", data: baseData, tabsReport: {} };
    }

    const timeoutMs = opts.timeoutMs || cfg.timeoutMs || 8500;
    const keys = ["info", "menu", "combos", "testimonials"];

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

  global.DieuTamSheets = {
    extractSheetId: extractSheetId,
    normalizeImageUrl: normalizeImageUrl,
    parseCSV: parseCSV,
    rowsToObjects: rowsToObjects,
    mergeSheetTables: mergeSheetTables,
    loadCachedData: loadCachedData,
    fetchLiveSheetData: fetchLiveSheetData
  };
})(window);
