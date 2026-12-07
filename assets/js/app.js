/**
 * Diệu Tâm Chay — Community Vegetarian Directory & Charity Hub (dieutamchay.com)
 * Zero-cost architecture: GitHub Pages + Google Sheets 6 tabs + Leaflet OpenStreetMap + Lunar Calendar
 */
(function () {
  "use strict";

  const BASE_DATA = window.DIEU_TAM_DATA;
  if (!BASE_DATA) return;

  let DATA = BASE_DATA;

  const STORAGE_KEY_NOTICE = "dieutamchay_hide_sample_bar_v2";
  const FALLBACK_EATERY_IMG = "assets/images/hero-feast.jpg";
  const FALLBACK_CHARITY_IMG = "assets/images/charity-bep-0-dong.jpg";

  const state = {
    viewMode: "list", // "list" | "map"
    search: "",
    province: "all",
    district: "all",
    type: "all",
    price: "all",
    onlyCharity: false,
    onlyPure: false,
    sortByDistance: false,
    userCoords: null,
    kitchenProvince: "all",
    activityStatus: "all",
    transparencyCampaign: "all",
    contribTab: "eatery",
    dynamicFilters: {}, // menuKey -> { tag: "all", search: "" }
    eventsBound: false,
    mapInstance: null,
    mapLayerGroup: null
  };

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  function normalizeVN(text) {
    return String(text || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .trim();
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getNested(obj, path) {
    return path.split(".").reduce(function (acc, k) {
      return acc && acc[k] !== undefined ? acc[k] : "";
    }, obj);
  }

  function formatNumber(n) {
    return new Intl.NumberFormat("vi-VN").format(n || 0);
  }

  function getZaloUrl() {
    const num = String((DATA.contact && (DATA.contact.zaloNumber || DATA.contact.phoneRaw)) || "").replace(/\D/g, "");
    return num ? "https://zalo.me/" + num : "#dong-gop";
  }

  function getTelUrl(raw) {
    const num = String(raw || (DATA.contact && DATA.contact.phoneRaw) || "").replace(/\D/g, "");
    return num ? "tel:" + num : "#dong-gop";
  }

  function resolveImg(src, fallback) {
    if (window.DieuTamSheets && typeof window.DieuTamSheets.normalizeImageUrl === "function") {
      return window.DieuTamSheets.normalizeImageUrl(src, fallback || FALLBACK_EATERY_IMG);
    }
    return src || fallback || FALLBACK_EATERY_IMG;
  }

  function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const toRad = function (deg) { return (deg * Math.PI) / 180; };
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.hidden = true;
    }, 3400);
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (e) {}
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (e) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  function attachImageFallbacks(container, fallback) {
    if (!container) return;
    container.querySelectorAll("img").forEach(function (img) {
      img.addEventListener(
        "error",
        function () {
          if (img.getAttribute("data-fb") === "1") return;
          img.setAttribute("data-fb", "1");
          img.src = fallback || FALLBACK_EATERY_IMG;
        },
        { once: true }
      );
    });
  }

  /* ------------------------------------------------------------------------
     Hydrate Global Bindings, Hero Impact Stats & Vietnamese Lunar Calendar
     ------------------------------------------------------------------------ */
  function hydrateBindings() {
    document.title =
      (DATA.brand.name || "Diệu Tâm Chay") +
      " — " +
      (DATA.brand.tagline || "Cộng Đồng Quán Chay & Thiện Nguyện") +
      " | " +
      (DATA.brand.domain || "dieutamchay.com");

    document.querySelectorAll("[data-bind]").forEach(function (el) {
      const val = getNested(DATA, el.getAttribute("data-bind"));
      if (val) el.textContent = val;
    });

    const zaloUrl = getZaloUrl();
    const emailUrl = DATA.contact.email ? "mailto:" + DATA.contact.email : "#dong-gop";

    document.querySelectorAll("[data-bind-href]").forEach(function (el) {
      const kind = el.getAttribute("data-bind-href");
      if (kind === "zalo") el.setAttribute("href", zaloUrl);
      if (kind === "tel") el.setAttribute("href", getTelUrl());
      if (kind === "email") el.setAttribute("href", emailUrl);
    });

    const heroTitle = document.getElementById("heroTitle");
    if (heroTitle) heroTitle.textContent = DATA.brand.heroTitle;

    const heroImage = document.getElementById("heroImage");
    if (heroImage && DATA.brand.heroImage) heroImage.src = resolveImg(DATA.brand.heroImage, FALLBACK_EATERY_IMG);

    const footerYear = document.getElementById("footerYear");
    if (footerYear) footerYear.textContent = String(new Date().getFullYear());

    // Live impact stats derived from Google Sheets
    const heroStats = document.getElementById("heroStats");
    if (heroStats) {
      const eateriesCount = (DATA.eateries || []).filter(function (e) { return e.status !== "hidden"; }).length;
      const kitchensCount = (DATA.charityKitchens || []).filter(function (k) { return k.status !== "hidden"; }).length;
      const freeEateriesCount = (DATA.eateries || []).filter(function (e) {
        return e.status !== "hidden" && (e.phatComTuThien || normalizeVN(e.priceRange).includes("0d"));
      }).length;
      const activitiesCount = (DATA.charityActivities || []).filter(function (a) { return a.status !== "hidden"; }).length;

      const stats = [
        { value: eateriesCount + "+", label: "Quán chay cộng đồng đã xác minh" },
        { value: (kitchensCount + freeEateriesCount) + "+", label: "Điểm 0đ, tùy tâm & bếp miễn phí" },
        { value: String(activitiesCount), label: "Hoạt động thiện nguyện lan tỏa" },
        { value: formatNumber(DATA.brand.baseMealsShared || 0) + "+", label: "Suất cơm & phần quà đã trao" }
      ];

      heroStats.innerHTML = stats
        .map(function (st) {
          return (
            '<div class="hero-stat">' +
            '<span class="hero-stat__value">' + escapeHtml(st.value) + "</span>" +
            '<span class="hero-stat__label">' + escapeHtml(st.label) + "</span>" +
            "</div>"
          );
        })
        .join("");
    }

    // Live announcement bar
    const annBar = document.getElementById("announcementBar");
    const annText = document.getElementById("announcementBarText");
    if (annBar && annText) {
      const msg = String(DATA.announcementText || "").trim();
      if (msg) {
        annText.textContent = msg;
        annBar.hidden = false;
      } else {
        annBar.hidden = true;
      }
    }

    // Sample data notice bar
    const sampleBar = document.getElementById("sampleBar");
    const sampleBarText = document.getElementById("sampleBarText");
    if (sampleBar && sampleBarText) {
      let dismissed = false;
      try { dismissed = sessionStorage.getItem(STORAGE_KEY_NOTICE) === "1"; } catch (e) {}
      if (DATA.isSampleData && !dismissed) {
        sampleBarText.textContent = DATA.sampleNoticeText;
        sampleBar.hidden = false;
      } else {
        sampleBar.hidden = true;
      }
    }

    updateGoogleFormBanner();
  }

  function renderLunarStrip() {
    const el = document.getElementById("lunarStripContent");
    if (!el || !window.DieuTamLunar) return;

    const info = window.DieuTamLunar.getUpcomingVegetarianDays(new Date());
    const mung1Text = info.nextMung1
      ? (info.nextMung1.offset === 0
          ? "Hôm nay là Mùng 1!"
          : "Mùng 1 tới: " + info.formatSolar(info.nextMung1.solar) + " (còn " + info.nextMung1.offset + " ngày)")
      : "";
    const ramText = info.nextRam
      ? (info.nextRam.offset === 0
          ? "Hôm nay là Ngày Rằm!"
          : "Ngày Rằm tới: " + info.formatSolar(info.nextRam.solar) + " (còn " + info.nextRam.offset + " ngày)")
      : "";

    el.innerHTML =
      '<div class="lunar-today">' +
      '<span class="lunar-icon" aria-hidden="true">🌙</span>' +
      "<div>" +
      "<strong>Hôm nay: " + escapeHtml(info.todayLunarText) + "</strong>" +
      "<span>Dương lịch " + escapeHtml(info.todaySolarText) + (info.isChayDay ? " · Ngày ăn chay an lành" : "") + "</span>" +
      "</div>" +
      "</div>" +
      '<div class="lunar-upcoming">' +
      (mung1Text ? '<span class="lunar-pill' + (info.isMung1 ? " lunar-pill--today" : "") + '">🌑 ' + escapeHtml(mung1Text) + "</span>" : "") +
      (ramText ? '<span class="lunar-pill' + (info.isRam ? " lunar-pill--today" : "") + '">🌕 ' + escapeHtml(ramText) + "</span>" : "") +
      '<a href="#bep-0-dong" class="btn btn--outline btn--sm">Lịch bếp chay 0đ →</a>' +
      "</div>";
  }

  /* ------------------------------------------------------------------------
     Section 1: Vegetarian Eatery Directory & Leaflet Map
     ------------------------------------------------------------------------ */
  function populateEateryFilterDropdowns() {
    const provSel = document.getElementById("filterProvince");
    const typeSel = document.getElementById("filterType");
    if (!provSel || !typeSel) return;

    const provinces = Array.from(
      new Set((DATA.eateries || []).map(function (e) { return e.province; }).filter(Boolean))
    );
    const types = Array.from(
      new Set((DATA.eateries || []).map(function (e) { return e.type; }).filter(Boolean))
    );

    provSel.innerHTML =
      '<option value="all">Tất cả Tỉnh / Thành (' + provinces.length + ")</option>" +
      provinces.map(function (p) { return '<option value="' + escapeHtml(p) + '">' + escapeHtml(p) + "</option>"; }).join("");
    if (provinces.includes(state.province)) provSel.value = state.province;
    else state.province = "all";

    typeSel.innerHTML =
      '<option value="all">Tất cả loại hình</option>' +
      types.map(function (t) { return '<option value="' + escapeHtml(t) + '">' + escapeHtml(t) + "</option>"; }).join("");
    if (types.includes(state.type)) typeSel.value = state.type;
    else state.type = "all";

    populateDistrictDropdown();
  }

  function populateDistrictDropdown() {
    const distSel = document.getElementById("filterDistrict");
    if (!distSel) return;

    const matching = (DATA.eateries || []).filter(function (e) {
      return state.province === "all" || e.province === state.province;
    });

    const districts = Array.from(new Set(matching.map(function (e) { return e.district; }).filter(Boolean)));
    distSel.innerHTML =
      '<option value="all">Tất cả Quận / Huyện</option>' +
      districts.map(function (d) { return '<option value="' + escapeHtml(d) + '">' + escapeHtml(d) + "</option>"; }).join("");

    if (districts.includes(state.district)) distSel.value = state.district;
    else state.district = "all";
  }

  function getFilteredEateries() {
    const query = normalizeVN(state.search);

    const list = (DATA.eateries || [])
      .filter(function (e) {
        if (e.status === "hidden") return false;
        if (state.province !== "all" && e.province !== state.province) return false;
        if (state.district !== "all" && e.district !== state.district) return false;
        if (state.type !== "all" && e.type !== state.type) return false;
        if (state.price !== "all" && normalizeVN(e.priceRange) !== normalizeVN(state.price)) return false;
        if (state.onlyCharity && !(e.phatComTuThien || normalizeVN(e.priceRange).includes("0d") || normalizeVN(e.type).includes("0d"))) {
          return false;
        }
        if (state.onlyPure && !e.khongNguTan) return false;
        if (query) {
          const hay = normalizeVN(
            [e.name, e.type, e.province, e.district, e.address, e.signatureDishes, e.note, e.priceRange].join(" ")
          );
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .map(function (e) {
        let distKm = null;
        if (state.userCoords && e.lat !== null && e.lng !== null) {
          distKm = haversineKm(state.userCoords.lat, state.userCoords.lng, e.lat, e.lng);
        }
        return Object.assign({}, e, { _distKm: distKm });
      });

    if (state.sortByDistance && state.userCoords) {
      list.sort(function (a, b) {
        if (a._distKm === null && b._distKm === null) return 0;
        if (a._distKm === null) return 1;
        if (b._distKm === null) return -1;
        return a._distKm - b._distKm;
      });
    }

    return list;
  }

  function hasActiveEateryFilters() {
    return (
      state.search.trim() !== "" ||
      state.province !== "all" ||
      state.district !== "all" ||
      state.type !== "all" ||
      state.price !== "all" ||
      state.onlyCharity ||
      state.onlyPure ||
      state.sortByDistance
    );
  }

  function renderEateries() {
    const grid = document.getElementById("eateryGrid");
    const emptyEl = document.getElementById("eateryEmpty");
    const countEl = document.getElementById("eateryResultCount");
    const resetLink = document.getElementById("resetEateryFiltersBtn");
    if (!grid) return;

    const totalAll = (DATA.eateries || []).filter(function (e) { return e.status !== "hidden"; }).length;
    const filtered = getFilteredEateries();

    if (resetLink) resetLink.hidden = !hasActiveEateryFilters();
    if (countEl) {
      countEl.textContent = "Đang hiển thị " + filtered.length + " / " + totalAll + " quán chay cộng đồng";
    }

    if (state.viewMode === "map") {
      grid.hidden = true;
      if (emptyEl) emptyEl.hidden = true;
      const mapWrap = document.getElementById("eateryMapWrap");
      if (mapWrap) mapWrap.hidden = false;
      renderLeafletMap(filtered);
      return;
    }

    const mapWrap = document.getElementById("eateryMapWrap");
    if (mapWrap) mapWrap.hidden = true;

    if (filtered.length === 0) {
      grid.innerHTML = "";
      grid.hidden = true;
      if (emptyEl) emptyEl.hidden = false;
      return;
    }

    grid.hidden = false;
    if (emptyEl) emptyEl.hidden = true;

    grid.innerHTML = filtered
      .map(function (e) {
        const isFree = normalizeVN(e.priceRange).includes("0d") || normalizeVN(e.type).includes("0d");
        const isPaused = e.status === "paused";
        const distBadge =
          e._distKm !== null
            ? '<span class="badge-float badge-float--dist">📍 ' + e._distKm.toFixed(1) + " km</span>"
            : "";

        return (
          '<article class="eatery-card' + (isPaused ? " is-paused" : "") + '">' +
          '<div class="eatery-card__media">' +
          '<img src="' + escapeHtml(resolveImg(e.image, FALLBACK_EATERY_IMG)) + '" alt="' + escapeHtml(e.name) + '" loading="lazy" />' +
          '<div class="eatery-card__badges">' +
          '<span class="badge-float ' + (isFree ? "badge-float--free" : "badge-float--type") + '">' +
          escapeHtml(e.type) +
          "</span>" +
          distBadge +
          "</div>" +
          "</div>" +
          '<div class="eatery-card__body">' +
          '<h3 class="eatery-card__title">' + escapeHtml(e.name) + "</h3>" +
          '<p class="eatery-card__loc">📍 ' + escapeHtml([e.district, e.province].filter(Boolean).join(", ")) + "</p>" +
          '<div class="eatery-card__tags">' +
          '<span class="tag-pill tag-pill--price">' + escapeHtml(e.priceRange) + "</span>" +
          (e.phatComTuThien ? '<span class="tag-pill tag-pill--charity">❤️ Có phát cơm từ thiện</span>' : "") +
          (e.khongNguTan ? '<span class="tag-pill tag-pill--pure">🌿 Không ngũ tân</span>' : "") +
          (isPaused ? '<span class="tag-pill tag-pill--paused">Tạm nghỉ</span>' : "") +
          "</div>" +
          '<p class="eatery-card__meta">' +
          "<strong>Giờ mở:</strong> " + escapeHtml(e.hours) +
          (e.signatureDishes ? "<br/><strong>Món ngon:</strong> " + escapeHtml(e.signatureDishes) : "") +
          "</p>" +
          (e.note ? '<p class="eatery-card__note">“' + escapeHtml(e.note) + '”</p>' : '<div style="flex:1"></div>') +
          '<div class="eatery-card__foot">' +
          '<button type="button" class="btn btn--outline btn--sm" data-view-eatery="' + escapeHtml(e.id) + '">Xem chi tiết</button>' +
          '<a href="' + escapeHtml(e.mapsUrl) + '" target="_blank" rel="noopener noreferrer" class="btn btn--primary btn--sm">Chỉ đường ↗</a>' +
          "</div>" +
          "</div>" +
          "</article>"
        );
      })
      .join("");

    attachImageFallbacks(grid, FALLBACK_EATERY_IMG);
  }

  function makePinIcon(colorHex) {
    return window.L.divIcon({
      className: "custom-leaflet-pin",
      html:
        '<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:' +
        colorHex +
        ';border:2.5px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.3);display:grid;place-items:center;">' +
        '<span style="width:8px;height:8px;border-radius:50%;background:#faf7f1;transform:rotate(45deg);display:block;"></span>' +
        "</div>",
      iconSize: [28, 28],
      iconAnchor: [14, 28],
      popupAnchor: [0, -28]
    });
  }

  function renderLeafletMap(filteredEateries) {
    const mapEl = document.getElementById("communityMap");
    if (!mapEl) return;

    if (typeof window.L === "undefined") {
      mapEl.innerHTML =
        '<div style="padding:2rem;text-align:center;color:#4c564e;">Đang tải thư viện bản đồ OpenStreetMap... Vui lòng kiểm tra kết nối mạng và thử lại.</div>';
      return;
    }

    if (!state.mapInstance) {
      state.mapInstance = window.L.map(mapEl, { scrollWheelZoom: false }).setView([10.795, 106.695], 12);
      window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
      }).addTo(state.mapInstance);
      state.mapLayerGroup = window.L.layerGroup().addTo(state.mapInstance);
    }

    state.mapLayerGroup.clearLayers();

    const pinEatery = makePinIcon("#1D3329");
    const pinCharity = makePinIcon("#C05621");
    const bounds = [];

    (filteredEateries || []).forEach(function (e) {
      if (e.lat === null || e.lng === null) return;
      const isCharity = e.phatComTuThien || normalizeVN(e.priceRange).includes("0d");
      const marker = window.L.marker([e.lat, e.lng], { icon: isCharity ? pinCharity : pinEatery });
      const popupHtml =
        '<h4 class="map-popup__title">' + escapeHtml(e.name) + "</h4>" +
        '<p class="map-popup__meta">' +
        escapeHtml(e.type) + " · <strong>" + escapeHtml(e.priceRange) + "</strong><br/>" +
        escapeHtml(e.address) + "<br/>" +
        "Giờ mở: " + escapeHtml(e.hours) +
        "</p>" +
        '<div class="map-popup__actions">' +
        '<a class="map-popup__btn map-popup__btn--primary" href="' + escapeHtml(e.mapsUrl) + '" target="_blank" rel="noopener noreferrer">Chỉ đường ↗</a>' +
        '<button type="button" class="map-popup__btn" data-view-eatery="' + escapeHtml(e.id) + '">Chi tiết</button>' +
        "</div>";
      marker.bindPopup(popupHtml);
      marker.addTo(state.mapLayerGroup);
      bounds.push([e.lat, e.lng]);
    });

    const showKitchensCb = document.getElementById("mapShowKitchens");
    if (!showKitchensCb || showKitchensCb.checked) {
      (DATA.charityKitchens || []).forEach(function (k) {
        if (k.status === "hidden" || k.lat === null || k.lng === null) return;
        const marker = window.L.marker([k.lat, k.lng], { icon: pinCharity });
        const popupHtml =
          '<h4 class="map-popup__title">🍚 ' + escapeHtml(k.name) + "</h4>" +
          '<p class="map-popup__meta">' +
          "<strong>Lịch phát:</strong> " + escapeHtml(k.schedule) + "<br/>" +
          "<strong>Giờ:</strong> " + escapeHtml(k.time) + "<br/>" +
          escapeHtml(k.location) +
          "</p>" +
          '<div class="map-popup__actions">' +
          '<a class="map-popup__btn map-popup__btn--primary" href="' + escapeHtml(k.mapsUrl) + '" target="_blank" rel="noopener noreferrer">Chỉ đường ↗</a>' +
          "</div>";
        marker.bindPopup(popupHtml);
        marker.addTo(state.mapLayerGroup);
        bounds.push([k.lat, k.lng]);
      });
    }

    setTimeout(function () {
      if (!state.mapInstance) return;
      state.mapInstance.invalidateSize();
      if (bounds.length > 0) {
        state.mapInstance.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
      }
    }, 60);
  }

  /* ------------------------------------------------------------------------
     Section 2: Free 0-Đồng Charity Kitchens
     ------------------------------------------------------------------------ */
  function renderKitchens() {
    const grid = document.getElementById("kitchensGrid");
    const provSel = document.getElementById("filterKitchenProvince");
    if (!grid) return;

    const visibleAll = (DATA.charityKitchens || []).filter(function (k) { return k.status !== "hidden"; });

    if (provSel) {
      const areas = Array.from(
        new Set(visibleAll.map(function (k) { return k.district || k.province; }).filter(Boolean))
      );
      provSel.innerHTML =
        '<option value="all">Tất cả khu vực (' + visibleAll.length + " điểm)</option>" +
        areas.map(function (a) { return '<option value="' + escapeHtml(a) + '">' + escapeHtml(a) + "</option>"; }).join("");
      if (areas.includes(state.kitchenProvince)) provSel.value = state.kitchenProvince;
      else state.kitchenProvince = "all";
    }

    const filtered = visibleAll.filter(function (k) {
      return state.kitchenProvince === "all" || k.district === state.kitchenProvince || k.province === state.kitchenProvince;
    });

    grid.innerHTML = filtered
      .map(function (k) {
        const isPaused = k.status === "paused";
        return (
          '<article class="kitchen-card reveal">' +
          '<div class="kitchen-card__top">' +
          '<span class="kitchen-card__pill">' + (isPaused ? "Tạm ngưng" : "Miễn phí 0 đồng") + "</span>" +
          '<span class="kitchen-card__area">📍 ' + escapeHtml([k.district, k.province].filter(Boolean).join(", ")) + "</span>" +
          "</div>" +
          '<h3 class="kitchen-card__title">' + escapeHtml(k.name) + "</h3>" +
          '<ul class="kitchen-details">' +
          "<li><strong>Lịch phát:</strong> " + escapeHtml(k.schedule) + "</li>" +
          "<li><strong>Khung giờ:</strong> " + escapeHtml(k.time) + "</li>" +
          "<li><strong>Địa điểm:</strong> " + escapeHtml(k.location) + "</li>" +
          (k.portions ? "<li><strong>Dự kiến:</strong> " + escapeHtml(k.portions) + "</li>" : "") +
          "<li><strong>Đơn vị:</strong> " + escapeHtml(k.organizer) + (k.contact ? " (" + escapeHtml(k.contact) + ")" : "") + "</li>" +
          (k.note ? "<li><em>" + escapeHtml(k.note) + "</em></li>" : "") +
          "</ul>" +
          '<div class="kitchen-card__actions">' +
          '<a href="' + escapeHtml(k.mapsUrl) + '" target="_blank" rel="noopener noreferrer" class="btn btn--accent btn--sm">Chỉ đường ↗</a>' +
          '<button type="button" class="btn btn--glass btn--sm" data-share-kitchen="' + escapeHtml(k.id) + '">Sao chép gửi người cần</button>' +
          "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  /* ------------------------------------------------------------------------
     Section 3: Charity & Volunteer Activities
     ------------------------------------------------------------------------ */
  function getActivityStatusBadge(status) {
    if (status === "completed") return { label: "✓ Đã hoàn thành", cls: "status-badge--completed" };
    if (status === "ongoing") return { label: "● Đang thực hiện", cls: "status-badge--ongoing" };
    return { label: "✦ Sắp diễn ra", cls: "status-badge--upcoming" };
  }

  function renderActivities() {
    const grid = document.getElementById("activitiesGrid");
    if (!grid) return;

    const filtered = (DATA.charityActivities || []).filter(function (a) {
      if (a.status === "hidden") return false;
      if (state.activityStatus !== "all" && a.status !== state.activityStatus) return false;
      return true;
    });

    if (filtered.length === 0) {
      grid.innerHTML =
        '<div class="menu-empty" style="grid-column:1/-1"><p>Chưa có hoạt động nào ở mục này. Mời bạn xem các mục khác hoặc gửi tin thiện nguyện mới.</p></div>';
      return;
    }

    grid.innerHTML = filtered
      .map(function (a) {
        const st = getActivityStatusBadge(a.status);
        return (
          '<article class="activity-card reveal">' +
          '<div class="activity-card__media">' +
          '<img src="' + escapeHtml(resolveImg(a.image, FALLBACK_CHARITY_IMG)) + '" alt="' + escapeHtml(a.title) + '" loading="lazy" />' +
          '<span class="status-badge ' + st.cls + '">' + st.label + "</span>" +
          "</div>" +
          '<div class="activity-card__body">' +
          '<div class="activity-card__meta-top">' +
          "<span>" + escapeHtml(a.category) + "</span>" +
          (a.needVolunteers ? '<span class="tnv-badge">🤝 Cần Tình nguyện viên</span>' : "") +
          "</div>" +
          '<h3 class="activity-card__title">' + escapeHtml(a.title) + "</h3>" +
          '<p class="activity-card__summary">' + escapeHtml(a.summary) + "</p>" +
          '<div class="activity-card__facts">' +
          "<div><strong>Thời gian:</strong> " + escapeHtml(a.date) + "</div>" +
          "<div><strong>Địa điểm:</strong> " + escapeHtml(a.location) + "</div>" +
          (a.goal ? "<div><strong>Mục tiêu:</strong> " + escapeHtml(a.goal) + "</div>" : "") +
          (a.result ? "<div><strong>Tiến độ / Kết quả:</strong> " + escapeHtml(a.result) + "</div>" : "") +
          "</div>" +
          '<div class="activity-card__actions">' +
          '<button type="button" class="btn btn--outline btn--sm" data-view-activity="' + escapeHtml(a.id) + '">Xem nhật ký chi tiết</button>' +
          (a.status !== "completed"
            ? '<button type="button" class="btn btn--primary btn--sm" data-join-activity="' + escapeHtml(a.id) + '">Đăng ký chung tay</button>'
            : "") +
          "</div>" +
          "</div>" +
          "</article>"
        );
      })
      .join("");

    attachImageFallbacks(grid, FALLBACK_CHARITY_IMG);
  }

  /* ------------------------------------------------------------------------
     Dynamic Header Navigation & Zero-Code Universal Sections
     ------------------------------------------------------------------------ */
  const BUILTIN_SECTION_IDS = {
    quan_chay: "quan-chay",
    bep_0_dong: "bep-0-dong",
    thien_nguyen: "thien-nguyen",
    minh_bach: "minh-bach",
    dong_gop: "dong-gop"
  };

  function getHeaderMenus() {
    const raw = (DATA.headerMenus && DATA.headerMenus.length > 0 ? DATA.headerMenus : BASE_DATA.headerMenus) || [];
    return raw.slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  }

  function isBuiltinSectionHiddenByMenu(key) {
    const m = getHeaderMenus().find(function (x) { return x.key === key; });
    return Boolean(m && m.status === "hide_all");
  }

  function renderDynamicHeaderAndVisibility() {
    const menus = getHeaderMenus();
    const desktopNav = document.getElementById("desktopNav");
    const mobileNavLinks = document.getElementById("mobileNavLinks");
    const headerCtaBtn = document.getElementById("headerCtaBtn");
    const mobileCtaBtn = document.getElementById("mobileCtaBtn");
    const footerNavList = document.getElementById("footerNavList");

    // 1. Apply hide_all to built-in sections
    Object.keys(BUILTIN_SECTION_IDS).forEach(function (key) {
      const sec = document.getElementById(BUILTIN_SECTION_IDS[key]);
      if (!sec) return;
      if (key === "minh_bach") return; // handled together with empty-log check in renderTransparency()
      sec.hidden = isBuiltinSectionHiddenByMenu(key);
    });

    // 2. Determine which menu items are actually visible in Nav
    const visibleTransLogs = (DATA.transparencyLogs || []).filter(function (l) { return l.status !== "hidden"; });
    const navItems = menus.filter(function (m) {
      if (m.type === "NUT_CTA") return false;
      if (m.status !== "visible") return false;
      if (m.key === "minh_bach" && visibleTransLogs.length === 0) return false;
      return true;
    });

    function buildLinkAttrs(m) {
      const isExt = m.type === "LINK_NGOAI" || /^https?:\/\//i.test(m.href);
      return (
        'href="' + escapeHtml(m.href) + '"' +
        (isExt ? ' target="_blank" rel="noopener noreferrer"' : "")
      );
    }

    if (desktopNav) {
      desktopNav.innerHTML = navItems
        .map(function (m) {
          const isExt = m.type === "LINK_NGOAI" || /^https?:\/\//i.test(m.href);
          return '<a ' + buildLinkAttrs(m) + ' class="nav__link">' + escapeHtml(m.label) + (isExt ? " ↗" : "") + "</a>";
        })
        .join("");
    }

    if (mobileNavLinks) {
      mobileNavLinks.innerHTML = navItems
        .map(function (m) {
          const isExt = m.type === "LINK_NGOAI" || /^https?:\/\//i.test(m.href);
          return '<a ' + buildLinkAttrs(m) + ' class="mobile-nav__link">' + escapeHtml(m.label) + (isExt ? " ↗" : "") + "</a>";
        })
        .join("");
    }

    // 3. Header CTA button (NUT_CTA)
    const ctaItem = menus.find(function (m) { return m.type === "NUT_CTA"; });
    const showCta = ctaItem && ctaItem.status === "visible" && !isBuiltinSectionHiddenByMenu("dong_gop");
    [headerCtaBtn, mobileCtaBtn].forEach(function (btn) {
      if (!btn) return;
      if (!showCta) {
        btn.hidden = true;
        return;
      }
      btn.hidden = false;
      btn.textContent = ctaItem.label;
      btn.setAttribute("href", ctaItem.href || "#dong-gop");
      if (/^https?:\/\//i.test(ctaItem.href || "")) {
        btn.setAttribute("target", "_blank");
        btn.setAttribute("rel", "noopener noreferrer");
      } else {
        btn.removeAttribute("target");
        btn.removeAttribute("rel");
      }
    });

    // 4. Footer section links (hide items marked hide_all)
    if (footerNavList) {
      const footerItems = menus.filter(function (m) {
        if (m.type === "NUT_CTA" || m.status === "hide_all") return false;
        if (m.key === "minh_bach" && visibleTransLogs.length === 0) return false;
        return true;
      });
      footerNavList.innerHTML = footerItems
        .map(function (m) {
          const isExt = m.type === "LINK_NGOAI" || /^https?:\/\//i.test(m.href);
          return "<li><a " + buildLinkAttrs(m) + ">" + escapeHtml(m.label) + (isExt ? " ↗" : "") + "</a></li>";
        })
        .join("");
    }
  }

  function getPlatformClass(tag) {
    const n = normalizeVN(tag);
    if (n.includes("facebook") || n === "fb") return "platform-pill--facebook";
    if (n.includes("tiktok")) return "platform-pill--tiktok";
    if (n.includes("youtube") || n === "yt") return "platform-pill--youtube";
    if (n.includes("zalo")) return "platform-pill--zalo";
    if (n.includes("bao chi") || n.includes("bao")) return "platform-pill--baochi";
    return "";
  }

  function renderDynamicSections() {
    const root = document.getElementById("dynamicSectionsRoot");
    if (!root) return;

    const dynMenus = getHeaderMenus().filter(function (m) {
      return m.type === "CHUYEN_MUC_DONG" && m.status !== "hide_all";
    });

    if (dynMenus.length === 0) {
      root.innerHTML = "";
      return;
    }

    const allItems = (DATA.dynamicItems || []).filter(function (it) { return it.status !== "hidden"; });

    root.innerHTML = dynMenus
      .map(function (menu, idx) {
        const itemsForMenu = allItems.filter(function (it) { return it.menuKey === menu.key; });
        if (!state.dynamicFilters[menu.key]) {
          state.dynamicFilters[menu.key] = { tag: "all", search: "" };
        }
        const fState = state.dynamicFilters[menu.key];
        const uniqueTags = Array.from(new Set(itemsForMenu.map(function (it) { return it.tag; }).filter(Boolean)));
        if (fState.tag !== "all" && !uniqueTags.includes(fState.tag)) fState.tag = "all";

        const secId = menu.href && menu.href.startsWith("#") ? menu.href.slice(1) : "sec-" + menu.key;
        const tintedClass = idx % 2 === 1 ? " section--tinted" : "";

        const chipsHtml =
          '<button type="button" class="filter-chip' + (fState.tag === "all" ? " is-active" : "") + '" data-dyn-menu="' + escapeHtml(menu.key) + '" data-dyn-tag="all">Tất cả (' + itemsForMenu.length + ")</button>" +
          uniqueTags
            .map(function (t) {
              return (
                '<button type="button" class="filter-chip' + (fState.tag === t ? " is-active" : "") + '" data-dyn-menu="' + escapeHtml(menu.key) + '" data-dyn-tag="' + escapeHtml(t) + '">' +
                escapeHtml(t) +
                "</button>"
              );
            })
            .join("");

        return (
          '<section class="section dynamic-section' + tintedClass + '" id="' + escapeHtml(secId) + '">' +
          '<div class="container">' +
          '<div class="section-head reveal">' +
          '<p class="eyebrow">Cộng đồng chia sẻ &amp; lan tỏa</p>' +
          '<h2 class="section__title">' + escapeHtml(menu.label) + "</h2>" +
          (menu.desc ? '<p class="section-head__desc">' + escapeHtml(menu.desc) + "</p>" : "") +
          "</div>" +
          (menu.safetyNote
            ? '<div class="dyn-safety-note reveal"><span aria-hidden="true">🛡️</span><div>' + escapeHtml(menu.safetyNote) + "</div></div>"
            : "") +
          '<div class="dyn-toolbar reveal">' +
          '<div class="dyn-chips">' + chipsHtml + "</div>" +
          '<label class="search-field dyn-search">' +
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>' +
          '<input type="search" value="' + escapeHtml(fState.search) + '" placeholder="Tìm kiếm trong mục này..." data-dyn-search="' + escapeHtml(menu.key) + '" autocomplete="off" />' +
          "</label>" +
          "</div>" +
          '<div class="dyn-grid" id="dynGrid-' + escapeHtml(menu.key) + '">' +
          renderDynamicCardsHtml(menu.key, itemsForMenu, fState) +
          "</div>" +
          "</div>" +
          "</section>"
        );
      })
      .join("");

    attachImageFallbacks(root, FALLBACK_CHARITY_IMG);
  }

  function renderDynamicCardsHtml(menuKey, itemsForMenu, fState) {
    const q = normalizeVN(fState.search);
    const filtered = itemsForMenu.filter(function (it) {
      if (fState.tag !== "all" && it.tag !== fState.tag) return false;
      if (q) {
        const hay = normalizeVN([it.title, it.tag, it.source, it.summary].join(" "));
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      return '<div class="menu-empty" style="grid-column:1/-1"><p>Chưa có bài viết hoặc liên kết nào phù hợp trong chuyên mục này.</p></div>';
    }

    return filtered
      .map(function (it) {
        const pCls = getPlatformClass(it.tag);
        const mediaHtml = it.image
          ? '<img src="' + escapeHtml(resolveImg(it.image, FALLBACK_CHARITY_IMG)) + '" alt="' + escapeHtml(it.title) + '" loading="lazy" />'
          : '<div class="dyn-card__placeholder">' + escapeHtml(it.tag || "Chia sẻ cộng đồng") + "</div>";
        const shareTarget = it.url || (window.location.origin + window.location.pathname + "?bai=" + encodeURIComponent(it.id));

        return (
          '<article class="dyn-card">' +
          '<div class="dyn-card__media">' + mediaHtml + "</div>" +
          '<div class="dyn-card__body">' +
          '<div class="dyn-card__badges">' +
          (it.tag ? '<span class="platform-pill ' + pCls + '">' + escapeHtml(it.tag) + "</span>" : "") +
          (it.verified ? '<span class="verified-pill">✓ Nguồn đã kiểm tra</span>' : "") +
          "</div>" +
          '<h3 class="dyn-card__title">' + escapeHtml(it.title) + "</h3>" +
          (it.source || it.date
            ? '<p class="dyn-card__source">' + escapeHtml([it.source, it.date].filter(Boolean).join(" · ")) + "</p>"
            : "") +
          (it.summary ? '<p class="dyn-card__summary">' + escapeHtml(it.summary) + "</p>" : '<div style="flex:1"></div>') +
          '<div class="dyn-card__actions">' +
          (it.url
            ? '<a href="' + escapeHtml(it.url) + '" target="_blank" rel="noopener noreferrer" class="btn btn--primary btn--sm">Mở bài gốc ↗</a>'
            : "") +
          (it.content
            ? '<button type="button" class="btn btn--outline btn--sm" data-view-dyn="' + escapeHtml(it.id) + '">Đọc chi tiết</button>'
            : "") +
          '<button type="button" class="btn btn--outline btn--sm" data-copy-link="' + escapeHtml(shareTarget) + '">Sao chép link</button>' +
          "</div>" +
          "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  function openDynamicItemDetail(id) {
    const it = (DATA.dynamicItems || []).find(function (x) { return x.id === id; });
    if (!it) return;
    const shareUrl = window.location.origin + window.location.pathname + "?bai=" + encodeURIComponent(it.id);
    const html =
      (it.image ? '<img class="modal-hero-img" src="' + escapeHtml(resolveImg(it.image, FALLBACK_CHARITY_IMG)) + '" alt="' + escapeHtml(it.title) + '" />' : "") +
      '<div class="modal-body-pad">' +
      '<div class="dyn-card__badges">' +
      (it.tag ? '<span class="platform-pill ' + getPlatformClass(it.tag) + '">' + escapeHtml(it.tag) + "</span>" : "") +
      (it.verified ? '<span class="verified-pill">✓ Nguồn đã kiểm tra</span>' : "") +
      "</div>" +
      '<h2 class="modal-title" id="detailModalTitle">' + escapeHtml(it.title) + "</h2>" +
      (it.source || it.date ? '<p class="dyn-card__source">' + escapeHtml([it.source, it.date].filter(Boolean).join(" · ")) + "</p>" : "") +
      '<p class="modal-prose">' + escapeHtml(it.content || it.summary) + "</p>" +
      '<div class="modal-actions">' +
      (it.url ? '<a href="' + escapeHtml(it.url) + '" target="_blank" rel="noopener noreferrer" class="btn btn--primary">Mở bài gốc ↗</a>' : "") +
      '<button type="button" class="btn btn--outline" data-copy-link="' + escapeHtml(shareUrl) + '">Sao chép link chia sẻ</button>' +
      "</div>" +
      "</div>";
    openDetailModal(html);
  }

  /* ------------------------------------------------------------------------
     Section 4: Transparency Log (auto-hides if empty or hidden by MenuHeader!)
     ------------------------------------------------------------------------ */
  function renderTransparency() {
    const section = document.getElementById("minh-bach");
    const tbody = document.getElementById("transparencyTableBody");
    const sel = document.getElementById("filterTransparencyCampaign");
    if (!section || !tbody) return;

    const logs = (DATA.transparencyLogs || []).filter(function (l) { return l.status !== "hidden"; });

    if (logs.length === 0 || isBuiltinSectionHiddenByMenu("minh_bach")) {
      section.hidden = true;
      return;
    }

    section.hidden = false;

    if (sel) {
      const campaigns = Array.from(new Set(logs.map(function (l) { return l.campaign; }).filter(Boolean)));
      sel.innerHTML =
        '<option value="all">Tất cả các đợt hoạt động (' + logs.length + " ghi nhận)</option>" +
        campaigns.map(function (c) { return '<option value="' + escapeHtml(c) + '">' + escapeHtml(c) + "</option>"; }).join("");
      if (campaigns.includes(state.transparencyCampaign)) sel.value = state.transparencyCampaign;
      else state.transparencyCampaign = "all";
    }

    const filtered = logs.filter(function (l) {
      return state.transparencyCampaign === "all" || l.campaign === state.transparencyCampaign;
    });

    tbody.innerHTML = filtered
      .map(function (l) {
        const isIncoming = normalizeVN(l.type).includes("tiep nhan");
        const proofHtml = l.proofUrl
          ? '<a href="' + escapeHtml(l.proofUrl) + '" target="_blank" rel="noopener noreferrer" class="text-action">Xem ảnh ↗</a>'
          : '<span style="color:var(--ink-muted)">Lưu tại bếp</span>';
        return (
          "<tr>" +
          "<td><strong>" + escapeHtml(l.date) + "</strong></td>" +
          "<td>" + escapeHtml(l.campaign) + "</td>" +
          '<td><span class="log-type ' + (isIncoming ? "log-type--in" : "log-type--out") + '">' + escapeHtml(l.type) + "</span></td>" +
          "<td>" + escapeHtml(l.description) + "</td>" +
          "<td><strong>" + escapeHtml(l.value) + "</strong></td>" +
          "<td>" + proofHtml + "</td>" +
          "</tr>"
        );
      })
      .join("");
  }

  /* ------------------------------------------------------------------------
     Section 5: Commitments & Community Stories
     ------------------------------------------------------------------------ */
  function renderCommitmentsAndStories() {
    const cGrid = document.getElementById("commitmentsGrid");
    if (cGrid && Array.isArray(DATA.commitments)) {
      cGrid.innerHTML = DATA.commitments
        .map(function (c) {
          return (
            '<article class="commitment-item">' +
            '<span class="commitment-item__num">CAM KẾT ' + escapeHtml(c.badge) + "</span>" +
            "<h3>" + escapeHtml(c.title) + "</h3>" +
            "<p>" + escapeHtml(c.desc) + "</p>" +
            "</article>"
          );
        })
        .join("");
    }

    const sGrid = document.getElementById("storiesGrid");
    if (sGrid && Array.isArray(DATA.stories)) {
      sGrid.innerHTML = DATA.stories
        .filter(function (s) { return s.status !== "hidden"; })
        .map(function (s) {
          return (
            '<article class="quote-card reveal">' +
            '<h3 class="quote-card__title">' + escapeHtml(s.title) + "</h3>" +
            '<p class="quote-card__text">“' + escapeHtml(s.summary) + '”</p>' +
            "<div>" +
            '<span class="quote-card__author">' + escapeHtml(s.author) + "</span>" +
            '<span class="quote-card__role">' + escapeHtml([s.role, s.date].filter(Boolean).join(" · ")) + "</span>" +
            "</div>" +
            "</article>"
          );
        })
        .join("");
    }
  }

  /* ------------------------------------------------------------------------
     Detail Modal (Eateries & Charity Activities) + Deep-Link Share
     ------------------------------------------------------------------------ */
  function openDetailModal(html) {
    const backdrop = document.getElementById("detailModalBackdrop");
    const body = document.getElementById("detailModalBody");
    if (!backdrop || !body) return;
    body.innerHTML = html;
    backdrop.hidden = false;
    document.body.style.overflow = "hidden";
    attachImageFallbacks(body, FALLBACK_EATERY_IMG);
  }

  function closeDetailModal() {
    const backdrop = document.getElementById("detailModalBackdrop");
    if (!backdrop) return;
    backdrop.hidden = true;
    document.body.style.overflow = "";
  }

  function openEateryDetail(id) {
    const e = (DATA.eateries || []).find(function (item) { return item.id === id; });
    if (!e) return;

    const shareUrl = window.location.origin + window.location.pathname + "?quan=" + encodeURIComponent(e.id);
    const html =
      '<img class="modal-hero-img" src="' + escapeHtml(resolveImg(e.image, FALLBACK_EATERY_IMG)) + '" alt="' + escapeHtml(e.name) + '" />' +
      '<div class="modal-body-pad">' +
      '<div class="eatery-card__tags">' +
      '<span class="tag-pill tag-pill--pure">' + escapeHtml(e.type) + "</span>" +
      '<span class="tag-pill tag-pill--price">' + escapeHtml(e.priceRange) + "</span>" +
      (e.phatComTuThien ? '<span class="tag-pill tag-pill--charity">❤️ Có phát cơm từ thiện</span>' : "") +
      (e.khongNguTan ? '<span class="tag-pill tag-pill--pure">🌿 Không ngũ tân</span>' : "") +
      "</div>" +
      '<h2 class="modal-title" id="detailModalTitle">' + escapeHtml(e.name) + "</h2>" +
      '<ul class="modal-info-list">' +
      "<li><strong>Địa chỉ:</strong> " + escapeHtml(e.address) + " (" + escapeHtml([e.district, e.province].filter(Boolean).join(", ")) + ")</li>" +
      "<li><strong>Giờ mở cửa:</strong> " + escapeHtml(e.hours) + "</li>" +
      (e.phone ? '<li><strong>Điện thoại:</strong> <a href="' + escapeHtml(getTelUrl(e.phone)) + '" class="text-action">' + escapeHtml(e.phone) + "</a></li>" : "") +
      (e.signatureDishes ? "<li><strong>Món nổi bật:</strong> " + escapeHtml(e.signatureDishes) + "</li>" : "") +
      "<li><strong>Người giới thiệu:</strong> " + escapeHtml(e.contributor) + "</li>" +
      "</ul>" +
      (e.note ? '<p class="modal-prose">' + escapeHtml(e.note) + "</p>" : "") +
      '<div class="modal-actions">' +
      '<a href="' + escapeHtml(e.mapsUrl) + '" target="_blank" rel="noopener noreferrer" class="btn btn--primary">Mở chỉ đường Google Maps ↗</a>' +
      '<button type="button" class="btn btn--outline" data-copy-link="' + escapeHtml(shareUrl) + '">Sao chép link chia sẻ quán</button>' +
      "</div>" +
      "</div>";

    openDetailModal(html);
  }

  function openActivityDetail(id) {
    const a = (DATA.charityActivities || []).find(function (item) { return item.id === id; });
    if (!a) return;

    const st = getActivityStatusBadge(a.status);
    const shareUrl = window.location.origin + window.location.pathname + "?hd=" + encodeURIComponent(a.id);

    const html =
      '<img class="modal-hero-img" src="' + escapeHtml(resolveImg(a.image, FALLBACK_CHARITY_IMG)) + '" alt="' + escapeHtml(a.title) + '" />' +
      '<div class="modal-body-pad">' +
      '<div class="eatery-card__tags">' +
      '<span class="tag-pill tag-pill--pure">' + escapeHtml(a.category) + "</span>" +
      '<span class="tag-pill tag-pill--price">' + st.label + "</span>" +
      "</div>" +
      '<h2 class="modal-title" id="detailModalTitle">' + escapeHtml(a.title) + "</h2>" +
      '<ul class="modal-info-list">' +
      "<li><strong>Thời gian:</strong> " + escapeHtml(a.date) + "</li>" +
      "<li><strong>Địa điểm:</strong> " + escapeHtml(a.location) + "</li>" +
      (a.goal ? "<li><strong>Mục tiêu:</strong> " + escapeHtml(a.goal) + "</li>" : "") +
      (a.result ? "<li><strong>Tiến độ / Kết quả:</strong> " + escapeHtml(a.result) + "</li>" : "") +
      "</ul>" +
      '<p class="modal-prose">' + escapeHtml(a.content || a.summary) + "</p>" +
      '<div class="modal-actions">' +
      (a.status !== "completed"
        ? '<button type="button" class="btn btn--primary" data-join-activity="' + escapeHtml(a.id) + '">Đăng ký tham gia / Chung tay</button>'
        : "") +
      (a.transparencyUrl
        ? '<a href="' + escapeHtml(a.transparencyUrl) + '" class="btn btn--outline" id="modalGoTransparency">Xem công khai minh bạch</a>'
        : "") +
      '<button type="button" class="btn btn--outline" data-copy-link="' + escapeHtml(shareUrl) + '">Sao chép link lan tỏa</button>' +
      "</div>" +
      "</div>";

    openDetailModal(html);

    const goTrans = document.getElementById("modalGoTransparency");
    if (goTrans && a.transparencyUrl && a.transparencyUrl.startsWith("#")) {
      goTrans.addEventListener("click", closeDetailModal);
    }
  }

  /* ------------------------------------------------------------------------
     Section 6: Tabbed Contribution Forms (Eatery / Charity / Volunteer)
     ------------------------------------------------------------------------ */
  function switchContribTab(tabName) {
    state.contribTab = tabName;
    document.querySelectorAll("[data-contrib-tab]").forEach(function (btn) {
      const active = btn.getAttribute("data-contrib-tab") === tabName;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    const map = {
      eatery: document.getElementById("formContribEatery"),
      charity: document.getElementById("formContribCharity"),
      volunteer: document.getElementById("formContribVolunteer")
    };
    Object.keys(map).forEach(function (k) {
      if (map[k]) map[k].hidden = k !== tabName;
    });

    updateGoogleFormBanner();
  }

  function updateGoogleFormBanner() {
    const banner = document.getElementById("gformBanner");
    const link = document.getElementById("gformBannerLink");
    if (!banner || !link || !DATA.contact) return;

    const urlByTab = {
      eatery: DATA.contact.formSubmitEateryUrl,
      charity: DATA.contact.formSubmitCharityUrl,
      volunteer: DATA.contact.formVolunteerUrl
    };
    const url = (urlByTab[state.contribTab] || "").trim();
    if (url) {
      link.href = url;
      banner.hidden = false;
    } else {
      banner.hidden = true;
    }
  }

  async function dispatchContribution(message, openZalo) {
    const preview = document.getElementById("contribPreview");
    const previewText = document.getElementById("contribPreviewText");
    await copyToClipboard(message);
    if (preview && previewText) {
      previewText.textContent = message;
      preview.hidden = false;
    }
    showToast("Đã sao chép nội dung đóng góp! " + (openZalo ? "Đang mở Zalo Ban điều phối..." : ""));
    if (openZalo) {
      window.open(getZaloUrl(), "_blank", "noopener,noreferrer");
    }
  }

  /* ------------------------------------------------------------------------
     Event Listeners
     ------------------------------------------------------------------------ */
  function bindEvents() {
    if (state.eventsBound) return;
    state.eventsBound = true;

    const sampleBar = document.getElementById("sampleBar");
    const sampleClose = document.getElementById("sampleBarClose");
    if (sampleBar && sampleClose) {
      sampleClose.addEventListener("click", function () {
        sampleBar.hidden = true;
        try { sessionStorage.setItem(STORAGE_KEY_NOTICE, "1"); } catch (e) {}
      });
    }

    // Hero search
    const heroForm = document.getElementById("heroSearchForm");
    const heroInput = document.getElementById("heroSearchInput");
    const eaterySearch = document.getElementById("eaterySearch");
    if (heroForm && heroInput) {
      heroForm.addEventListener("submit", function (e) {
        e.preventDefault();
        state.search = heroInput.value.trim();
        if (eaterySearch) eaterySearch.value = state.search;
        renderEateries();
        const target = document.getElementById("quan-chay");
        if (target) target.scrollIntoView({ behavior: "smooth" });
      });
    }

    // Hero quick pills
    document.querySelectorAll("[data-quick-filter]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const mode = btn.getAttribute("data-quick-filter");
        if (mode === "kitchens") {
          const sec = document.getElementById("bep-0-dong");
          if (sec) sec.scrollIntoView({ behavior: "smooth" });
          return;
        }
        resetEateryFilters(false);
        if (mode === "free") {
          state.onlyCharity = true;
          document.getElementById("chipCharity").classList.add("is-active");
          document.getElementById("chipCharity").setAttribute("aria-pressed", "true");
        } else if (mode === "budget") {
          state.price = "Dưới 35k";
          document.getElementById("filterPrice").value = "Dưới 35k";
        } else if (mode === "pure") {
          state.onlyPure = true;
          document.getElementById("chipPure").classList.add("is-active");
          document.getElementById("chipPure").setAttribute("aria-pressed", "true");
        } else if (mode === "map") {
          setViewMode("map");
        }
        renderEateries();
        const sec = document.getElementById("quan-chay");
        if (sec) sec.scrollIntoView({ behavior: "smooth" });
      });
    });

    // Directory View Switcher
    const viewListBtn = document.getElementById("viewListBtn");
    const viewMapBtn = document.getElementById("viewMapBtn");
    function setViewMode(mode) {
      state.viewMode = mode;
      if (viewListBtn) {
        viewListBtn.classList.toggle("is-active", mode === "list");
        viewListBtn.setAttribute("aria-pressed", String(mode === "list"));
      }
      if (viewMapBtn) {
        viewMapBtn.classList.toggle("is-active", mode === "map");
        viewMapBtn.setAttribute("aria-pressed", String(mode === "map"));
      }
      renderEateries();
    }
    if (viewListBtn) viewListBtn.addEventListener("click", function () { setViewMode("list"); });
    if (viewMapBtn) viewMapBtn.addEventListener("click", function () { setViewMode("map"); });

    const viewKitchensOnMapBtn = document.getElementById("viewKitchensOnMapBtn");
    if (viewKitchensOnMapBtn) {
      viewKitchensOnMapBtn.addEventListener("click", function () {
        const cb = document.getElementById("mapShowKitchens");
        if (cb) cb.checked = true;
        setViewMode("map");
        const sec = document.getElementById("quan-chay");
        if (sec) sec.scrollIntoView({ behavior: "smooth" });
      });
    }

    const mapShowKitchens = document.getElementById("mapShowKitchens");
    if (mapShowKitchens) {
      mapShowKitchens.addEventListener("change", function () {
        if (state.viewMode === "map") renderEateries();
      });
    }

    // Eatery filters
    if (eaterySearch) {
      eaterySearch.addEventListener("input", function () {
        state.search = eaterySearch.value;
        renderEateries();
      });
    }

    const filterProvince = document.getElementById("filterProvince");
    if (filterProvince) {
      filterProvince.addEventListener("change", function () {
        state.province = filterProvince.value;
        state.district = "all";
        populateDistrictDropdown();
        renderEateries();
      });
    }

    const filterDistrict = document.getElementById("filterDistrict");
    if (filterDistrict) {
      filterDistrict.addEventListener("change", function () {
        state.district = filterDistrict.value;
        renderEateries();
      });
    }

    const filterType = document.getElementById("filterType");
    if (filterType) {
      filterType.addEventListener("change", function () {
        state.type = filterType.value;
        renderEateries();
      });
    }

    const filterPrice = document.getElementById("filterPrice");
    if (filterPrice) {
      filterPrice.addEventListener("change", function () {
        state.price = filterPrice.value;
        renderEateries();
      });
    }

    const chipCharity = document.getElementById("chipCharity");
    if (chipCharity) {
      chipCharity.addEventListener("click", function () {
        state.onlyCharity = !state.onlyCharity;
        chipCharity.classList.toggle("is-active", state.onlyCharity);
        chipCharity.setAttribute("aria-pressed", String(state.onlyCharity));
        renderEateries();
      });
    }

    const chipPure = document.getElementById("chipPure");
    if (chipPure) {
      chipPure.addEventListener("click", function () {
        state.onlyPure = !state.onlyPure;
        chipPure.classList.toggle("is-active", state.onlyPure);
        chipPure.setAttribute("aria-pressed", String(state.onlyPure));
        renderEateries();
      });
    }

    const chipNearMe = document.getElementById("chipNearMe");
    const gpsStatus = document.getElementById("gpsStatus");
    if (chipNearMe) {
      chipNearMe.addEventListener("click", function () {
        if (state.sortByDistance) {
          state.sortByDistance = false;
          chipNearMe.classList.remove("is-active");
          chipNearMe.setAttribute("aria-pressed", "false");
          if (gpsStatus) gpsStatus.textContent = "";
          renderEateries();
          return;
        }
        if (!navigator.geolocation) {
          showToast("Trình duyệt không hỗ trợ định vị GPS.");
          return;
        }
        if (gpsStatus) gpsStatus.textContent = "Đang xác định vị trí của bạn...";
        navigator.geolocation.getCurrentPosition(
          function (pos) {
            state.userCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            state.sortByDistance = true;
            chipNearMe.classList.add("is-active");
            chipNearMe.setAttribute("aria-pressed", "true");
            if (gpsStatus) gpsStatus.textContent = "✓ Đã sắp xếp quán từ gần bạn nhất";
            renderEateries();
          },
          function () {
            if (gpsStatus) gpsStatus.textContent = "";
            showToast("Không lấy được vị trí GPS — bạn có thể lọc nhanh theo Quận/Huyện nhé.");
          },
          { timeout: 7000 }
        );
      });
    }

    function resetEateryFilters(doRender) {
      state.search = "";
      state.province = "all";
      state.district = "all";
      state.type = "all";
      state.price = "all";
      state.onlyCharity = false;
      state.onlyPure = false;
      state.sortByDistance = false;
      if (eaterySearch) eaterySearch.value = "";
      if (heroInput) heroInput.value = "";
      if (filterProvince) filterProvince.value = "all";
      populateDistrictDropdown();
      if (filterType) filterType.value = "all";
      if (filterPrice) filterPrice.value = "all";
      if (chipCharity) { chipCharity.classList.remove("is-active"); chipCharity.setAttribute("aria-pressed", "false"); }
      if (chipPure) { chipPure.classList.remove("is-active"); chipPure.setAttribute("aria-pressed", "false"); }
      if (chipNearMe) { chipNearMe.classList.remove("is-active"); chipNearMe.setAttribute("aria-pressed", "false"); }
      if (gpsStatus) gpsStatus.textContent = "";
      if (doRender !== false) renderEateries();
    }

    const resetBtn1 = document.getElementById("resetEateryFiltersBtn");
    const resetBtn2 = document.getElementById("resetEmptyEateryBtn");
    if (resetBtn1) resetBtn1.addEventListener("click", function () { resetEateryFilters(true); });
    if (resetBtn2) resetBtn2.addEventListener("click", function () { resetEateryFilters(true); });

    // Kitchen province filter
    const kProv = document.getElementById("filterKitchenProvince");
    if (kProv) {
      kProv.addEventListener("change", function () {
        state.kitchenProvince = kProv.value;
        renderKitchens();
        initRevealObserver();
      });
    }

    // Activity status tabs
    const actTabs = document.getElementById("activityTabs");
    if (actTabs) {
      actTabs.addEventListener("click", function (e) {
        const btn = e.target.closest("[data-act-status]");
        if (!btn) return;
        state.activityStatus = btn.getAttribute("data-act-status");
        actTabs.querySelectorAll("[data-act-status]").forEach(function (b) {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-selected", String(active));
        });
        renderActivities();
        initRevealObserver();
      });
    }

    // Transparency filter
    const tSel = document.getElementById("filterTransparencyCampaign");
    if (tSel) {
      tSel.addEventListener("change", function () {
        state.transparencyCampaign = tSel.value;
        renderTransparency();
      });
    }

    // Contribution tabs
    document.querySelectorAll("[data-contrib-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchContribTab(btn.getAttribute("data-contrib-tab"));
      });
    });

    // Global click delegation (Modals, Share kitchen, Join activity, Copy share link)
    document.addEventListener("click", async function (e) {
      const viewE = e.target.closest("[data-view-eatery]");
      if (viewE) {
        openEateryDetail(viewE.getAttribute("data-view-eatery"));
        return;
      }

      const viewA = e.target.closest("[data-view-activity]");
      if (viewA) {
        openActivityDetail(viewA.getAttribute("data-view-activity"));
        return;
      }

      const joinA = e.target.closest("[data-join-activity]");
      if (joinA) {
        const id = joinA.getAttribute("data-join-activity");
        const act = (DATA.charityActivities || []).find(function (x) { return x.id === id; });
        closeDetailModal();
        if (act && act.registerUrl && !act.registerUrl.startsWith("#")) {
          window.open(act.registerUrl, "_blank", "noopener,noreferrer");
          return;
        }
        switchContribTab("volunteer");
        const cvAct = document.getElementById("cvActivity");
        if (cvAct && act) cvAct.value = act.title;
        const sec = document.getElementById("dong-gop");
        if (sec) sec.scrollIntoView({ behavior: "smooth" });
        return;
      }

      const openContrib = e.target.closest("[data-open-contrib]");
      if (openContrib) {
        switchContribTab(openContrib.getAttribute("data-open-contrib"));
        return;
      }

      const shareK = e.target.closest("[data-share-kitchen]");
      if (shareK) {
        const k = (DATA.charityKitchens || []).find(function (x) { return x.id === shareK.getAttribute("data-share-kitchen"); });
        if (!k) return;
        const msg =
          "🍚 CHIA SẺ ĐIỂM PHÁT CƠM CHAY 0 ĐỒNG\n" +
          "• " + k.name + "\n" +
          "• Lịch phát: " + k.schedule + " (" + k.time + ")\n" +
          "• Địa điểm: " + k.location + "\n" +
          "• Bản đồ: " + k.mapsUrl + "\n" +
          "Nguồn cộng đồng: https://dieutamchay.com";
        await copyToClipboard(msg);
        showToast("Đã sao chép thông tin bếp 0đ — bạn có thể dán gửi Zalo cho người cần!");
        return;
      }

      const copyLink = e.target.closest("[data-copy-link]");
      if (copyLink) {
        await copyToClipboard(copyLink.getAttribute("data-copy-link"));
        showToast("Đã sao chép đường link chia sẻ!");
        return;
      }

      const viewDyn = e.target.closest("[data-view-dyn]");
      if (viewDyn) {
        openDynamicItemDetail(viewDyn.getAttribute("data-view-dyn"));
        return;
      }

      const dynChip = e.target.closest("[data-dyn-tag]");
      if (dynChip) {
        const mKey = dynChip.getAttribute("data-dyn-menu");
        const tag = dynChip.getAttribute("data-dyn-tag");
        if (!state.dynamicFilters[mKey]) state.dynamicFilters[mKey] = { tag: "all", search: "" };
        state.dynamicFilters[mKey].tag = tag;
        document.querySelectorAll('[data-dyn-menu="' + mKey + '"][data-dyn-tag]').forEach(function (c) {
          c.classList.toggle("is-active", c === dynChip);
        });
        const grid = document.getElementById("dynGrid-" + mKey);
        if (grid) {
          const itemsForMenu = (DATA.dynamicItems || []).filter(function (it) { return it.status !== "hidden" && it.menuKey === mKey; });
          grid.innerHTML = renderDynamicCardsHtml(mKey, itemsForMenu, state.dynamicFilters[mKey]);
          attachImageFallbacks(grid, FALLBACK_CHARITY_IMG);
        }
      }
    });

    // Delegated search input for any dynamic section
    document.addEventListener("input", function (e) {
      const inp = e.target.closest("[data-dyn-search]");
      if (!inp) return;
      const mKey = inp.getAttribute("data-dyn-search");
      if (!state.dynamicFilters[mKey]) state.dynamicFilters[mKey] = { tag: "all", search: "" };
      state.dynamicFilters[mKey].search = inp.value;
      const grid = document.getElementById("dynGrid-" + mKey);
      if (grid) {
        const itemsForMenu = (DATA.dynamicItems || []).filter(function (it) { return it.status !== "hidden" && it.menuKey === mKey; });
        grid.innerHTML = renderDynamicCardsHtml(mKey, itemsForMenu, state.dynamicFilters[mKey]);
        attachImageFallbacks(grid, FALLBACK_CHARITY_IMG);
      }
    });

    // Modal close handlers
    const modalBackdrop = document.getElementById("detailModalBackdrop");
    const modalClose = document.getElementById("detailModalClose");
    if (modalClose) modalClose.addEventListener("click", closeDetailModal);
    if (modalBackdrop) {
      modalBackdrop.addEventListener("click", function (e) {
        if (e.target === modalBackdrop) closeDetailModal();
      });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeDetailModal();
    });

    // Contribution Form Submissions
    const fEatery = document.getElementById("formContribEatery");
    if (fEatery) {
      fEatery.addEventListener("submit", function (e) {
        e.preventDefault();
        const name = (document.getElementById("ceName").value || "").trim();
        const area = (document.getElementById("ceArea").value || "").trim();
        const addr = (document.getElementById("ceAddress").value || "").trim();
        const err = document.getElementById("ceError");
        if (!name || !area || !addr) {
          err.textContent = "Vui lòng điền Tên quán, Quận/Tỉnh và Địa chỉ cụ thể.";
          err.hidden = false;
          return;
        }
        err.hidden = true;
        const msg = [
          "ĐỀ XUẤT QUÁN CHAY MỚI — DIEUTAMCHAY.COM",
          "• Tên quán: " + name,
          "• Loại hình: " + document.getElementById("ceType").value,
          "• Khu vực: " + area,
          "• Địa chỉ/Maps: " + addr,
          "• Mức giá: " + document.getElementById("cePrice").value,
          document.getElementById("ceHours").value.trim() ? "• Giờ & Món ngon: " + document.getElementById("ceHours").value.trim() : "",
          document.getElementById("ceNote").value.trim() ? "• Ghi chú: " + document.getElementById("ceNote").value.trim() : "",
          "• Người giới thiệu: " + (document.getElementById("ceSender").value.trim() || "Bạn đọc cộng đồng")
        ].filter(Boolean).join("\n");
        dispatchContribution(msg, true);
      });
    }

    const fCharity = document.getElementById("formContribCharity");
    if (fCharity) {
      fCharity.addEventListener("submit", function (e) {
        e.preventDefault();
        const title = (document.getElementById("ccTitle").value || "").trim();
        const loc = (document.getElementById("ccLocation").value || "").trim();
        const sched = (document.getElementById("ccSchedule").value || "").trim();
        const contact = (document.getElementById("ccContact").value || "").trim();
        const err = document.getElementById("ccError");
        if (!title || !loc || !sched || !contact) {
          err.textContent = "Vui lòng điền Tên chương trình/bếp, Địa điểm, Lịch phát và SĐT liên hệ xác minh.";
          err.hidden = false;
          return;
        }
        err.hidden = true;
        const msg = [
          "ĐĂNG TIN BẾP 0Đ / THIỆN NGUYỆN — DIEUTAMCHAY.COM",
          "• Tên chương trình: " + title,
          "• Địa điểm: " + loc,
          "• Thời gian / Lịch phát: " + sched,
          document.getElementById("ccOrg").value.trim() ? "• Đơn vị tổ chức: " + document.getElementById("ccOrg").value.trim() : "",
          "• Liên hệ xác minh: " + contact,
          document.getElementById("ccDesc").value.trim() ? "• Chi tiết: " + document.getElementById("ccDesc").value.trim() : ""
        ].filter(Boolean).join("\n");
        dispatchContribution(msg, true);
      });
    }

    const fVol = document.getElementById("formContribVolunteer");
    if (fVol) {
      fVol.addEventListener("submit", function (e) {
        e.preventDefault();
        const name = (document.getElementById("cvName").value || "").trim();
        const phone = (document.getElementById("cvPhone").value || "").trim();
        const err = document.getElementById("cvError");
        if (!name || !phone) {
          err.textContent = "Vui lòng điền Họ tên và Số điện thoại / Zalo để Ban điều phối liên hệ.";
          err.hidden = false;
          return;
        }
        err.hidden = true;
        const roles = Array.from(fVol.querySelectorAll('input[name="cvRole"]:checked')).map(function (c) { return c.value; });
        const msg = [
          "ĐĂNG KÝ TÌNH NGUYỆN VIÊN — DIEUTAMCHAY.COM",
          "• Họ tên: " + name,
          "• SĐT / Zalo: " + phone,
          document.getElementById("cvArea").value.trim() ? "• Khu vực: " + document.getElementById("cvArea").value.trim() : "",
          document.getElementById("cvActivity").value.trim() ? "• Chương trình quan tâm: " + document.getElementById("cvActivity").value.trim() : "",
          roles.length ? "• Vai trò tham gia: " + roles.join(", ") : "",
          document.getElementById("cvNote").value.trim() ? "• Thời gian rảnh / Ghi chú: " + document.getElementById("cvNote").value.trim() : ""
        ].filter(Boolean).join("\n");
        dispatchContribution(msg, true);
      });
    }

    // Mobile nav toggle (delegated click close for dynamic links)
    const menuToggle = document.getElementById("menuToggle");
    const mobileNav = document.getElementById("mobileNav");
    if (menuToggle && mobileNav) {
      menuToggle.addEventListener("click", function () {
        const isOpen = !mobileNav.hidden;
        mobileNav.hidden = isOpen;
        menuToggle.setAttribute("aria-expanded", String(!isOpen));
      });
      mobileNav.addEventListener("click", function (e) {
        if (e.target.closest("a")) {
          mobileNav.hidden = true;
          menuToggle.setAttribute("aria-expanded", "false");
        }
      });
    }

    // Sticky header & dynamic scroll spy
    const header = document.getElementById("siteHeader");
    function onScroll() {
      if (header) header.classList.toggle("is-scrolled", window.scrollY > 18);
      const navLinks = Array.from(document.querySelectorAll("#desktopNav .nav__link"));
      const pos = window.scrollY + 150;
      let activeId = "";
      navLinks.forEach(function (link) {
        const href = link.getAttribute("href");
        if (!href || !href.startsWith("#") || href.length < 2) return;
        const sec = document.getElementById(href.slice(1));
        if (sec && !sec.hidden && sec.offsetTop <= pos) activeId = href;
      });
      navLinks.forEach(function (l) {
        l.classList.toggle("is-active", l.getAttribute("href") === activeId);
      });
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    // Secret Admin Access: 5 rapid taps on footer lotus emblem OR Ctrl+Shift+A
    const secretEl = document.getElementById("secretAdminTrigger");
    const adminTarget = ["quan", "-", "tri", ".html"].join("");
    if (secretEl) {
      let tapCount = 0;
      let tapTimer = null;
      secretEl.addEventListener("click", function () {
        tapCount++;
        clearTimeout(tapTimer);
        if (tapCount >= 5) {
          tapCount = 0;
          window.location.href = adminTarget;
          return;
        }
        tapTimer = setTimeout(function () {
          tapCount = 0;
        }, 2500);
      });
    }

    document.addEventListener("keydown", function (e) {
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.ctrlKey && e.shiftKey && (e.key === "A" || e.key === "a")) {
        e.preventDefault();
        window.location.href = adminTarget;
      }
    });
  }

  let revealObserver = null;
  function initRevealObserver() {
    const items = document.querySelectorAll(".reveal:not(.is-visible)");
    if (items.length === 0) return;

    if (!("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("is-visible"); });
      return;
    }
    if (!revealObserver) {
      revealObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08, rootMargin: "0px 0px -20px 0px" }
      );
    }
    items.forEach(function (el) { revealObserver.observe(el); });
  }

  let deepLinkHandled = false;
  function handleDeepLinks() {
    if (deepLinkHandled) return;
    const params = new URLSearchParams(window.location.search);
    const quanId = params.get("quan");
    const hdId = params.get("hd");
    const baiId = params.get("bai");
    if (quanId && (DATA.eateries || []).some(function (x) { return x.id === quanId; })) {
      deepLinkHandled = true;
      openEateryDetail(quanId);
    } else if (hdId && (DATA.charityActivities || []).some(function (x) { return x.id === hdId; })) {
      deepLinkHandled = true;
      openActivityDetail(hdId);
    } else if (baiId && (DATA.dynamicItems || []).some(function (x) { return x.id === baiId; })) {
      deepLinkHandled = true;
      openDynamicItemDetail(baiId);
    }
  }

  function renderAll(nextData) {
    DATA = nextData || BASE_DATA;
    hydrateBindings();
    renderDynamicHeaderAndVisibility();
    renderLunarStrip();
    populateEateryFilterDropdowns();
    renderEateries();
    renderKitchens();
    renderActivities();
    renderDynamicSections();
    renderTransparency();
    renderCommitmentsAndStories();
    bindEvents();
    initRevealObserver();
  }

  async function syncFromGoogleSheets() {
    if (!window.DieuTamSheets) return;

    const params = new URLSearchParams(window.location.search);
    const previewSheet = params.get("sheet") || "";
    const previewCsvBase = params.get("csv_base") || "";
    const sheetId = window.DieuTamSheets.extractSheetId(
      previewSheet || (BASE_DATA.googleSheets && BASE_DATA.googleSheets.sheetId) || ""
    );

    if (!sheetId && !previewCsvBase) return;

    if (sheetId && !previewSheet && !previewCsvBase) {
      const cached = window.DieuTamSheets.loadCachedData(sheetId);
      if (cached) renderAll(cached);
    }

    const res = await window.DieuTamSheets.fetchLiveSheetData(BASE_DATA, {
      sheetId: sheetId,
      customBaseUrl: previewCsvBase,
      skipCache: Boolean(previewSheet || previewCsvBase)
    });

    if (res.ok && res.data) {
      renderAll(res.data);
      handleDeepLinks();

      if (previewSheet || previewCsvBase) {
        const bar = document.getElementById("previewSheetBar");
        const barText = document.getElementById("previewSheetBarText");
        if (bar && barText) {
          barText.textContent =
            "Đang xem thử dữ liệu trực tiếp từ Google Sheets: " +
            res.stats.eateriesVisible +
            " quán chay, " +
            res.stats.kitchensVisible +
            " bếp 0đ, " +
            res.stats.activitiesVisible +
            " hoạt động thiện nguyện.";
          bar.hidden = false;
        }
      }
    }
  }

  renderAll(BASE_DATA);
  handleDeepLinks();
  syncFromGoogleSheets();
})();
