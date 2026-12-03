/**
 * Diệu Tâm Chay — Interactive Client Logic (dieutamchay.com)
 * Zero dependencies · Driven entirely by data/site-data.js
 */
(function () {
  "use strict";

  const DATA = window.DIEU_TAM_DATA;
  if (!DATA) return;

  const STORAGE_KEY_TRAY = "dieutamchay_tray_v1";
  const STORAGE_KEY_NOTICE = "dieutamchay_hide_sample_bar";

  const state = {
    category: "all",
    tag: "all",
    search: "",
    tray: loadTray()
  };

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  function formatVND(amount) {
    return new Intl.NumberFormat("vi-VN").format(amount) + "đ";
  }

  function normalizeVietnamese(text) {
    return (text || "")
      .toString()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .trim();
  }

  function getNested(obj, path) {
    return path.split(".").reduce(function (acc, key) {
      return acc && acc[key] !== undefined ? acc[key] : "";
    }, obj);
  }

  function getZaloUrl() {
    const num = (DATA.contact.zaloNumber || DATA.contact.phoneRaw || "").replace(/\D/g, "");
    return num ? "https://zalo.me/" + num : "#lien-he";
  }

  function getTelUrl() {
    const num = (DATA.contact.phoneRaw || "").replace(/\D/g, "");
    return num ? "tel:" + num : "#lien-he";
  }

  function loadTray() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_TRAY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveTray() {
    try {
      localStorage.setItem(STORAGE_KEY_TRAY, JSON.stringify(state.tray));
    } catch (e) {
      // Ignore storage quota errors in private mode
    }
  }

  let toastTimer = null;
  function showToast(message) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.hidden = true;
    }, 3400);
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (e) {
        // fallback below
      }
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

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getTagMeta(tag) {
    const map = {
      bestseller: { label: "★ Bán chạy", cls: "tag-pill--best" },
      khongngutan: { label: "🌿 Không ngũ tân", cls: "tag-pill--pure" },
      cay: { label: "Cay nhẹ", cls: "tag-pill--spicy" },
      moi: { label: "Món mới", cls: "tag-pill--new" }
    };
    return map[tag] || null;
  }

  /* ------------------------------------------------------------------------
     Hydrate Static Bindings & Content Sections
     ------------------------------------------------------------------------ */
  function hydrateBindings() {
    document.querySelectorAll("[data-bind]").forEach(function (el) {
      const val = getNested(DATA, el.getAttribute("data-bind"));
      if (val) el.textContent = val;
    });

    const zaloUrl = getZaloUrl();
    const telUrl = getTelUrl();
    const emailUrl = DATA.contact.email ? "mailto:" + DATA.contact.email : "#lien-he";

    document.querySelectorAll("[data-bind-href]").forEach(function (el) {
      const kind = el.getAttribute("data-bind-href");
      if (kind === "zalo") el.setAttribute("href", zaloUrl);
      if (kind === "tel") el.setAttribute("href", telUrl);
      if (kind === "email") el.setAttribute("href", emailUrl);
    });

    const heroTitle = document.getElementById("heroTitle");
    if (heroTitle) heroTitle.textContent = DATA.brand.heroTitle;

    const heroImage = document.getElementById("heroImage");
    if (heroImage && DATA.brand.heroImage) heroImage.src = DATA.brand.heroImage;

    const heroHighlights = document.getElementById("heroHighlights");
    if (heroHighlights && Array.isArray(DATA.brand.heroHighlights)) {
      heroHighlights.innerHTML = DATA.brand.heroHighlights
        .map(function (item) {
          return (
            '<div class="hero-stat">' +
            '<span class="hero-stat__value">' + escapeHtml(item.value) + "</span>" +
            '<span class="hero-stat__label">' + escapeHtml(item.label) + "</span>" +
            "</div>"
          );
        })
        .join("");
    }

    if (DATA.contact.hours && DATA.contact.hours.length > 0) {
      const quickHours = document.getElementById("quickHours");
      if (quickHours) quickHours.textContent = DATA.contact.hours[0].time;
    }

    // Story section
    const storyTitle = document.getElementById("storyTitle");
    if (storyTitle) storyTitle.textContent = DATA.story.title;

    const spaceImage = document.getElementById("spaceImage");
    if (spaceImage && DATA.story.spaceImage) spaceImage.src = DATA.story.spaceImage;

    const storyParagraphs = document.getElementById("storyParagraphs");
    if (storyParagraphs && Array.isArray(DATA.story.paragraphs)) {
      storyParagraphs.innerHTML = DATA.story.paragraphs
        .map(function (p) {
          return "<p>" + escapeHtml(p) + "</p>";
        })
        .join("");
    }

    const storyPillars = document.getElementById("storyPillars");
    if (storyPillars && Array.isArray(DATA.story.pillars)) {
      storyPillars.innerHTML = DATA.story.pillars
        .map(function (pillar) {
          return (
            '<article class="pillar-card">' +
            '<h3 class="pillar-card__title"><span class="pillar-card__dot" aria-hidden="true"></span>' +
            escapeHtml(pillar.title) +
            "</h3>" +
            '<p class="pillar-card__desc">' + escapeHtml(pillar.desc) + "</p>" +
            "</article>"
          );
        })
        .join("");
    }

    // Contact hours & Map
    const contactHoursList = document.getElementById("contactHoursList");
    if (contactHoursList && Array.isArray(DATA.contact.hours)) {
      contactHoursList.innerHTML = DATA.contact.hours
        .map(function (row) {
          return (
            '<div class="hours-row"><span>' +
            escapeHtml(row.days) +
            "</span><strong>" +
            escapeHtml(row.time) +
            "</strong></div>"
          );
        })
        .join("");
    }

    const openMapsLink = document.getElementById("openMapsLink");
    const openMapsBtn = document.getElementById("openMapsBtn");
    if (openMapsLink) openMapsLink.href = DATA.contact.googleMapsUrl;
    if (openMapsBtn) openMapsBtn.href = DATA.contact.googleMapsUrl;

    const googleMapIframe = document.getElementById("googleMapIframe");
    if (googleMapIframe) googleMapIframe.src = DATA.contact.googleMapsEmbedUrl;

    const footerYear = document.getElementById("footerYear");
    if (footerYear) footerYear.textContent = String(new Date().getFullYear());

    // Sample notice bar
    const sampleBar = document.getElementById("sampleBar");
    const sampleBarText = document.getElementById("sampleBarText");
    const sampleBarClose = document.getElementById("sampleBarClose");
    if (sampleBar && DATA.isSampleData) {
      let dismissed = false;
      try {
        dismissed = sessionStorage.getItem(STORAGE_KEY_NOTICE) === "1";
      } catch (e) {}
      if (!dismissed) {
        sampleBarText.textContent = DATA.sampleNoticeText;
        sampleBar.hidden = false;
      }
      if (sampleBarClose) {
        sampleBarClose.addEventListener("click", function () {
          sampleBar.hidden = true;
          try {
            sessionStorage.setItem(STORAGE_KEY_NOTICE, "1");
          } catch (e) {}
        });
      }
    }
  }

  /* ------------------------------------------------------------------------
     Signature Dishes & Full Interactive Menu
     ------------------------------------------------------------------------ */
  function renderSignatureDishes() {
    const grid = document.getElementById("signatureGrid");
    if (!grid) return;

    const featured = DATA.menuItems.filter(function (item) {
      return item.featured;
    }).slice(0, 6);

    grid.innerHTML = featured
      .map(function (item) {
        const qty = state.tray[item.id] || 0;
        return (
          '<article class="sig-card reveal">' +
          '<div class="sig-card__media">' +
          '<img src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(item.name) + '" loading="lazy" />' +
          '<span class="sig-card__badge">Món đặc sắc</span>' +
          "</div>" +
          '<div class="sig-card__body">' +
          '<h3 class="sig-card__title">' + escapeHtml(item.name) + "</h3>" +
          '<p class="sig-card__desc">' + escapeHtml(item.desc) + "</p>" +
          '<div class="sig-card__foot">' +
          '<div class="price-block">' +
          '<span class="price-block__amount">' + formatVND(item.price) + "</span>" +
          '<span class="price-block__unit">' + escapeHtml(item.unit) + "</span>" +
          "</div>" +
          '<button type="button" class="add-btn' + (qty > 0 ? " is-in-tray" : "") + '" data-add-item="' + escapeHtml(item.id) + '">' +
          (qty > 0 ? "✓ Đã chọn (" + qty + ")" : "+ Chọn món") +
          "</button>" +
          "</div>" +
          "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  function renderMenuTabs() {
    const tabsEl = document.getElementById("menuTabs");
    if (!tabsEl) return;

    tabsEl.innerHTML = DATA.menuCategories
      .map(function (cat) {
        const active = state.category === cat.id;
        return (
          '<button type="button" role="tab" aria-selected="' +
          (active ? "true" : "false") +
          '" class="menu-tab' +
          (active ? " is-active" : "") +
          '" data-category="' +
          escapeHtml(cat.id) +
          '">' +
          escapeHtml(cat.label) +
          "</button>"
        );
      })
      .join("");
  }

  function renderMenuGrid() {
    const grid = document.getElementById("menuGrid");
    const emptyEl = document.getElementById("menuEmpty");
    const countEl = document.getElementById("menuResultCount");
    if (!grid) return;

    const query = normalizeVietnamese(state.search);

    const filtered = DATA.menuItems.filter(function (item) {
      if (state.category !== "all" && item.category !== state.category) return false;
      if (state.tag !== "all" && !(item.tags || []).includes(state.tag)) return false;
      if (query) {
        const haystack = normalizeVietnamese(item.name + " " + item.desc + " " + item.unit);
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    if (countEl) {
      countEl.textContent = "Đang hiển thị " + filtered.length + " / " + DATA.menuItems.length + " món chay";
    }

    if (filtered.length === 0) {
      grid.innerHTML = "";
      if (emptyEl) emptyEl.hidden = false;
      return;
    }

    if (emptyEl) emptyEl.hidden = true;

    grid.innerHTML = filtered
      .map(function (item) {
        const qty = state.tray[item.id] || 0;
        const tagsHtml = (item.tags || [])
          .map(function (t) {
            const meta = getTagMeta(t);
            return meta ? '<span class="tag-pill ' + meta.cls + '">' + meta.label + "</span>" : "";
          })
          .join("");

        return (
          '<article class="dish-card">' +
          '<div class="dish-card__thumb">' +
          '<img src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(item.name) + '" loading="lazy" />' +
          "</div>" +
          '<div class="dish-card__content">' +
          '<div class="dish-card__top">' +
          '<h3 class="dish-card__name">' + escapeHtml(item.name) + "</h3>" +
          "</div>" +
          (tagsHtml ? '<div class="dish-card__tags">' + tagsHtml + "</div>" : "") +
          '<p class="dish-card__desc">' + escapeHtml(item.desc) + "</p>" +
          '<div class="dish-card__bottom">' +
          '<div class="price-block">' +
          '<span class="price-block__amount">' + formatVND(item.price) + "</span>" +
          '<span class="price-block__unit">' + escapeHtml(item.unit) + "</span>" +
          "</div>" +
          '<button type="button" class="add-btn' + (qty > 0 ? " is-in-tray" : "") + '" data-add-item="' + escapeHtml(item.id) + '">' +
          (qty > 0 ? "✓ Đã chọn (" + qty + ")" : "+ Chọn món") +
          "</button>" +
          "</div>" +
          "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  /* ------------------------------------------------------------------------
     Combos & Testimonials
     ------------------------------------------------------------------------ */
  function renderCombos() {
    const grid = document.getElementById("combosGrid");
    if (!grid) return;

    grid.innerHTML = DATA.combos
      .map(function (combo) {
        const itemsHtml = combo.items
          .map(function (line) {
            return "<li>" + escapeHtml(line) + "</li>";
          })
          .join("");

        return (
          '<article class="combo-card reveal">' +
          '<span class="combo-card__badge">' + escapeHtml(combo.badge) + "</span>" +
          '<h3 class="combo-card__name">' + escapeHtml(combo.name) + "</h3>" +
          '<p class="combo-card__serving">' + escapeHtml(combo.serving) + "</p>" +
          '<div class="combo-card__price">' + formatVND(combo.price) + "</div>" +
          '<ul class="combo-card__list">' + itemsHtml + "</ul>" +
          '<button type="button" class="btn btn--accent btn--block" data-book-combo="' + escapeHtml(combo.id) + '">' +
          "Đặt mâm này qua Zalo" +
          "</button>" +
          "</article>"
        );
      })
      .join("");
  }

  function renderTestimonials() {
    const grid = document.getElementById("testimonialsGrid");
    if (!grid) return;

    grid.innerHTML = DATA.testimonials
      .map(function (t) {
        const stars = "★".repeat(t.rating || 5);
        return (
          '<article class="quote-card reveal">' +
          '<div class="quote-card__stars" aria-label="' + (t.rating || 5) + ' trên 5 sao">' + stars + "</div>" +
          '<blockquote class="quote-card__text">“' + escapeHtml(t.quote) + '”</blockquote>' +
          "<div>" +
          '<span class="quote-card__author">' + escapeHtml(t.author) + "</span>" +
          '<span class="quote-card__role">' + escapeHtml(t.role) + "</span>" +
          "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  /* ------------------------------------------------------------------------
     Order Tray ("Phiếu Chọn Món")
     ------------------------------------------------------------------------ */
  function findMenuItemById(id) {
    return DATA.menuItems.find(function (m) {
      return m.id === id;
    });
  }

  function addItemToTray(id) {
    const item = findMenuItemById(id);
    if (!item) return;
    state.tray[id] = (state.tray[id] || 0) + 1;
    saveTray();
    updateTrayUI();
    syncAddButtons();
    showToast('Đã thêm "' + item.name + '" vào Phiếu chọn món');
  }

  function changeTrayQty(id, delta) {
    const current = state.tray[id] || 0;
    const next = current + delta;
    if (next <= 0) {
      delete state.tray[id];
    } else {
      state.tray[id] = next;
    }
    saveTray();
    updateTrayUI();
    syncAddButtons();
  }

  function clearTray() {
    state.tray = {};
    saveTray();
    updateTrayUI();
    syncAddButtons();
    showToast("Đã xóa toàn bộ Phiếu chọn món");
  }

  function syncAddButtons() {
    document.querySelectorAll("[data-add-item]").forEach(function (btn) {
      const id = btn.getAttribute("data-add-item");
      const qty = state.tray[id] || 0;
      if (qty > 0) {
        btn.classList.add("is-in-tray");
        btn.textContent = "✓ Đã chọn (" + qty + ")";
      } else {
        btn.classList.remove("is-in-tray");
        btn.textContent = "+ Chọn món";
      }
    });
  }

  function buildTrayMessage() {
    const entries = Object.keys(state.tray)
      .map(function (id) {
        const item = findMenuItemById(id);
        return item ? { item: item, qty: state.tray[id] } : null;
      })
      .filter(Boolean);

    if (entries.length === 0) return "";

    let total = 0;
    const lines = [
      "Xin chào " + DATA.brand.name + ", mình muốn đặt các món chay sau:"
    ];

    entries.forEach(function (entry, idx) {
      const sub = entry.item.price * entry.qty;
      total += sub;
      lines.push(
        (idx + 1) + ". " + entry.item.name + " x" + entry.qty + " — " + formatVND(sub)
      );
    });

    lines.push("Tạm tính: " + formatVND(total));

    const noteInput = document.getElementById("trayCustomerNote");
    if (noteInput && noteInput.value.trim()) {
      lines.push("Ghi chú: " + noteInput.value.trim());
    }
    lines.push("Nhờ quán xác nhận giúp mình nhé. Cảm ơn quán!");

    return lines.join("\n");
  }

  function updateTrayUI() {
    const body = document.getElementById("trayBody");
    const footer = document.getElementById("trayFooter");
    const totalEl = document.getElementById("trayTotalAmount");
    const headerCount = document.getElementById("headerTrayCount");
    const floatingBtn = document.getElementById("floatingTrayBtn");
    const floatingCount = document.getElementById("floatingTrayCount");

    const entries = Object.keys(state.tray)
      .map(function (id) {
        const item = findMenuItemById(id);
        return item ? { item: item, qty: state.tray[id] } : null;
      })
      .filter(Boolean);

    const totalQty = entries.reduce(function (sum, e) {
      return sum + e.qty;
    }, 0);
    const totalPrice = entries.reduce(function (sum, e) {
      return sum + e.item.price * e.qty;
    }, 0);

    if (headerCount) headerCount.textContent = String(totalQty);
    if (floatingCount) floatingCount.textContent = String(totalQty);
    if (floatingBtn) floatingBtn.hidden = totalQty === 0;
    if (totalEl) totalEl.textContent = formatVND(totalPrice);

    if (!body) return;

    if (entries.length === 0) {
      body.innerHTML =
        '<div class="tray-empty">' +
        "<p>Phiếu chọn món đang trống.<br/>Hãy nhấn <strong>+ Chọn món</strong> trong thực đơn để tạo danh sách đặt món nhanh qua Zalo.</p>" +
        '<a href="#thuc-don" class="btn btn--outline btn--sm" id="trayGoMenuLink">Xem thực đơn ngay</a>' +
        "</div>";
      if (footer) footer.hidden = true;
      const goLink = document.getElementById("trayGoMenuLink");
      if (goLink) {
        goLink.addEventListener("click", closeTrayDrawer);
      }
      return;
    }

    if (footer) footer.hidden = false;

    body.innerHTML = entries
      .map(function (e) {
        return (
          '<div class="tray-item">' +
          '<div class="tray-item__info">' +
          '<span class="tray-item__name">' + escapeHtml(e.item.name) + "</span>" +
          '<span class="tray-item__price">' + formatVND(e.item.price * e.qty) + "</span>" +
          "</div>" +
          '<div class="qty-stepper">' +
          '<button type="button" data-qty-dec="' + escapeHtml(e.item.id) + '" aria-label="Giảm số lượng">−</button>' +
          "<span>" + e.qty + "</span>" +
          '<button type="button" data-qty-inc="' + escapeHtml(e.item.id) + '" aria-label="Tăng số lượng">+</button>' +
          "</div>" +
          "</div>"
        );
      })
      .join("");
  }

  function openTrayDrawer() {
    const drawer = document.getElementById("trayDrawer");
    const backdrop = document.getElementById("trayBackdrop");
    if (!drawer || !backdrop) return;
    backdrop.hidden = false;
    drawer.classList.add("is-open");
    drawer.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeTrayDrawer() {
    const drawer = document.getElementById("trayDrawer");
    const backdrop = document.getElementById("trayBackdrop");
    if (!drawer || !backdrop) return;
    drawer.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
    backdrop.hidden = true;
    document.body.style.overflow = "";
  }

  /* ------------------------------------------------------------------------
     Reservation Form Logic
     ------------------------------------------------------------------------ */
  function initReservationForm() {
    const form = document.getElementById("reservationForm");
    const dateInput = document.getElementById("resDate");
    const timeSelect = document.getElementById("resTime");
    const errorBox = document.getElementById("resError");
    const previewBox = document.getElementById("resPreview");
    const previewText = document.getElementById("resPreviewText");
    const copyOnlyBtn = document.getElementById("copyResOnlyBtn");

    if (!form) return;

    // Default date = today
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const todayStr = yyyy + "-" + mm + "-" + dd;
    if (dateInput) {
      dateInput.min = todayStr;
      dateInput.value = todayStr;
    }

    if (timeSelect && Array.isArray(DATA.reservationTimeSlots)) {
      timeSelect.innerHTML = DATA.reservationTimeSlots
        .map(function (slot) {
          const selected = slot === "18:30" ? " selected" : "";
          return '<option value="' + escapeHtml(slot) + '"' + selected + ">" + escapeHtml(slot) + "</option>";
        })
        .join("");
    }

    function composeReservationMessage() {
      const name = (document.getElementById("resName").value || "").trim();
      const phone = (document.getElementById("resPhone").value || "").trim();
      const date = document.getElementById("resDate").value;
      const time = document.getElementById("resTime").value;
      const guests = document.getElementById("resGuests").value;
      const seating = document.getElementById("resSeating").value;
      const note = (document.getElementById("resNote").value || "").trim();

      if (!name || !phone || !date || !time) {
        errorBox.textContent = "Vui lòng điền Họ tên, Số điện thoại, Ngày và Khung giờ dùng bữa.";
        errorBox.hidden = false;
        return null;
      }

      errorBox.hidden = true;

      const dateParts = date.split("-");
      const formattedDate = dateParts.length === 3 ? dateParts[2] + "/" + dateParts[1] + "/" + dateParts[0] : date;

      const dietaryList = Array.from(form.querySelectorAll('input[name="dietary"]:checked')).map(function (cb) {
        return cb.value;
      });

      const lines = [
        "ĐẶT BÀN — " + DATA.brand.name.toUpperCase(),
        "• Khách hàng: " + name,
        "• Số điện thoại: " + phone,
        "• Thời gian: " + time + " ngày " + formattedDate,
        "• Số lượng: " + guests,
        "• Không gian: " + seating
      ];

      if (dietaryList.length > 0) {
        lines.push("• Nhu cầu chay: " + dietaryList.join(", "));
      }
      if (note) {
        lines.push("• Ghi chú: " + note);
      }
      lines.push("Nhờ quán xác nhận bàn giúp mình nhé. Xin cảm ơn!");

      return lines.join("\n");
    }

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      const message = composeReservationMessage();
      if (!message) return;

      await copyToClipboard(message);
      previewText.textContent = message;
      previewBox.hidden = false;
      showToast("Đã sao chép tin nhắn đặt bàn! Đang mở Zalo...");

      window.open(getZaloUrl(), "_blank", "noopener,noreferrer");
    });

    if (copyOnlyBtn) {
      copyOnlyBtn.addEventListener("click", async function () {
        const message = composeReservationMessage();
        if (!message) return;

        await copyToClipboard(message);
        previewText.textContent = message;
        previewBox.hidden = false;
        showToast("Đã sao chép nội dung đặt bàn — bạn có thể dán vào Zalo bất cứ lúc nào!");
      });
    }
  }

  /* ------------------------------------------------------------------------
     Event Delegation & Navigation Polish
     ------------------------------------------------------------------------ */
  function bindEvents() {
    // Menu category tabs
    const tabsEl = document.getElementById("menuTabs");
    if (tabsEl) {
      tabsEl.addEventListener("click", function (e) {
        const btn = e.target.closest("[data-category]");
        if (!btn) return;
        state.category = btn.getAttribute("data-category");
        renderMenuTabs();
        renderMenuGrid();
      });
    }

    // Dietary tag filter chips
    document.querySelectorAll(".filter-chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        state.tag = chip.getAttribute("data-tag") || "all";
        document.querySelectorAll(".filter-chip").forEach(function (c) {
          c.classList.toggle("is-active", c === chip);
        });
        renderMenuGrid();
      });
    });

    // Live Vietnamese search
    const searchInput = document.getElementById("menuSearch");
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        state.search = searchInput.value;
        renderMenuGrid();
      });
    }

    const resetBtn = document.getElementById("resetMenuFilterBtn");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        state.category = "all";
        state.tag = "all";
        state.search = "";
        if (searchInput) searchInput.value = "";
        document.querySelectorAll(".filter-chip").forEach(function (c) {
          c.classList.toggle("is-active", c.getAttribute("data-tag") === "all");
        });
        renderMenuTabs();
        renderMenuGrid();
      });
    }

    // Global click delegation for + Chọn món & Combo booking
    document.addEventListener("click", async function (e) {
      const addBtn = e.target.closest("[data-add-item]");
      if (addBtn) {
        addItemToTray(addBtn.getAttribute("data-add-item"));
        return;
      }

      const decBtn = e.target.closest("[data-qty-dec]");
      if (decBtn) {
        changeTrayQty(decBtn.getAttribute("data-qty-dec"), -1);
        return;
      }

      const incBtn = e.target.closest("[data-qty-inc]");
      if (incBtn) {
        changeTrayQty(incBtn.getAttribute("data-qty-inc"), 1);
        return;
      }

      const comboBtn = e.target.closest("[data-book-combo]");
      if (comboBtn) {
        const comboId = comboBtn.getAttribute("data-book-combo");
        const combo = DATA.combos.find(function (c) {
          return c.id === comboId;
        });
        if (!combo) return;

        // Pre-fill reservation note & scroll smoothly to reservation card + copy combo text
        const noteField = document.getElementById("resNote");
        if (noteField) {
          noteField.value = "Đặt trước " + combo.name + " (" + combo.serving + " — " + formatVND(combo.price) + ")";
        }
        const msg =
          "Xin chào " + DATA.brand.name + ", mình muốn hỏi đặt " + combo.name +
          " (" + combo.serving + ", " + formatVND(combo.price) + "). Nhờ quán tư vấn giúp mình nhé!";
        await copyToClipboard(msg);
        showToast("Đã điền thông tin " + combo.name + " vào mục Đặt bàn & sao chép tin nhắn!");
        const section = document.getElementById("dat-ban");
        if (section) section.scrollIntoView({ behavior: "smooth" });
      }
    });

    // Tray drawer controls
    const openTrayBtn = document.getElementById("openTrayBtn");
    const floatingTrayBtn = document.getElementById("floatingTrayBtn");
    const closeTrayBtn = document.getElementById("closeTrayBtn");
    const trayBackdrop = document.getElementById("trayBackdrop");
    const sendTrayZaloBtn = document.getElementById("sendTrayZaloBtn");
    const copyTrayOnlyBtn = document.getElementById("copyTrayOnlyBtn");
    const clearTrayBtn = document.getElementById("clearTrayBtn");

    if (openTrayBtn) openTrayBtn.addEventListener("click", openTrayDrawer);
    if (floatingTrayBtn) floatingTrayBtn.addEventListener("click", openTrayDrawer);
    if (closeTrayBtn) closeTrayBtn.addEventListener("click", closeTrayDrawer);
    if (trayBackdrop) trayBackdrop.addEventListener("click", closeTrayDrawer);
    if (clearTrayBtn) clearTrayBtn.addEventListener("click", clearTray);

    if (sendTrayZaloBtn) {
      sendTrayZaloBtn.addEventListener("click", async function () {
        const msg = buildTrayMessage();
        if (!msg) return;
        await copyToClipboard(msg);
        showToast("Đã sao chép Phiếu chọn món! Đang mở Zalo để bạn dán gửi...");
        window.open(getZaloUrl(), "_blank", "noopener,noreferrer");
      });
    }

    if (copyTrayOnlyBtn) {
      copyTrayOnlyBtn.addEventListener("click", async function () {
        const msg = buildTrayMessage();
        if (!msg) return;
        await copyToClipboard(msg);
        showToast("Đã sao chép danh sách món vào bộ nhớ tạm!");
      });
    }

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeTrayDrawer();
    });

    // Copy address
    const copyAddressBtn = document.getElementById("copyAddressBtn");
    if (copyAddressBtn) {
      copyAddressBtn.addEventListener("click", async function () {
        await copyToClipboard(DATA.contact.addressLine);
        showToast("Đã sao chép địa chỉ quán!");
      });
    }

    // Mobile menu toggle
    const menuToggle = document.getElementById("menuToggle");
    const mobileNav = document.getElementById("mobileNav");
    if (menuToggle && mobileNav) {
      menuToggle.addEventListener("click", function () {
        const isOpen = !mobileNav.hidden;
        mobileNav.hidden = isOpen;
        menuToggle.setAttribute("aria-expanded", String(!isOpen));
      });

      mobileNav.querySelectorAll("a").forEach(function (link) {
        link.addEventListener("click", function () {
          mobileNav.hidden = true;
          menuToggle.setAttribute("aria-expanded", "false");
        });
      });
    }

    // Sticky header shadow + scroll spy
    const header = document.getElementById("siteHeader");
    const navLinks = Array.from(document.querySelectorAll(".nav__link"));
    const sections = navLinks
      .map(function (link) {
        const id = link.getAttribute("href");
        return id && id.startsWith("#") ? document.querySelector(id) : null;
      })
      .filter(Boolean);

    function onScroll() {
      if (header) header.classList.toggle("is-scrolled", window.scrollY > 18);

      const scrollPos = window.scrollY + 140;
      let activeId = "";
      sections.forEach(function (sec) {
        if (sec.offsetTop <= scrollPos) activeId = "#" + sec.id;
      });
      navLinks.forEach(function (link) {
        link.classList.toggle("is-active", link.getAttribute("href") === activeId);
      });
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  function initRevealObserver() {
    const items = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      items.forEach(function (el) {
        el.classList.add("is-visible");
      });
      return;
    }

    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -30px 0px" }
    );

    items.forEach(function (el) {
      observer.observe(el);
    });
  }

  /* ------------------------------------------------------------------------
     Bootstrap
     ------------------------------------------------------------------------ */
  hydrateBindings();
  renderSignatureDishes();
  renderMenuTabs();
  renderMenuGrid();
  renderCombos();
  renderTestimonials();
  updateTrayUI();
  initReservationForm();
  bindEvents();
  initRevealObserver();
})();
