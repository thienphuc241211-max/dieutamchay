/**
 * Diệu Tâm Chay — Google OAuth 2.0 Admin Console (dieutamchay.com/quan-tri.html)
 * 2-Layer Security:
 *   Layer 1: Google Identity Services OAuth 2.0 + PhanQuyenAdmin whitelist in Google Sheets
 *   Layer 2: Direct Google Sheets API v4 writes authenticated by Admin's own Google OAuth token
 *            (Google Server enforces real Editor permission on the spreadsheet).
 */
(function () {
  "use strict";

  const BASE_DATA = window.DIEU_TAM_DATA;
  const Sheets = window.DieuTamSheets;
  if (!BASE_DATA || !Sheets) return;

  const OAUTH_SCOPE = "openid email profile https://www.googleapis.com/auth/spreadsheets";
  const SESSION_KEY = "dieutamchay_admin_session_v1";

  const state = {
    sheetId: "",
    oauthClientId: "",
    tokenClient: null,
    accessToken: "",
    tokenExpiresAt: 0,
    user: null,          // { email, name, picture }
    userEmailHash: "",   // SHA-256 hex of user.email for self-lock protection
    adminRecord: null,   // { rowNumber, role, status, name }
    admins: [],
    eateries: [],
    kitchens: [],
    activities: [],
    menus: [],
    dynamicItems: [],
    settingsMap: {},     // key -> { rowNumber, value }
    activeTab: "eateries",
    eateryFilter: "all",
    dynMenuFilter: "all"
  };

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function slugify(str) {
    return String(str || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "muc";
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 3800);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      showToast("Đã sao chép: " + text);
    } catch (e) {
      showToast("Không sao chép tự động được — bạn hãy bôi đen và copy nhé.");
    }
  }

  function formatPhoneForSheet(raw) {
    const clean = String(raw || "").trim();
    if (!clean) return "";
    return clean.startsWith("'") ? clean : "'" + clean;
  }

  function safeSheetText(raw) {
    const clean = String(raw || "").trim();
    if (!clean) return "";
    return /^[=+\-@]/.test(clean) ? "'" + clean : clean;
  }

  function isSuperAdmin() {
    return state.adminRecord && state.adminRecord.role === "SUPER_ADMIN";
  }

  function saveSession() {
    try {
      sessionStorage.setItem(
        SESSION_KEY,
        JSON.stringify({
          accessToken: state.accessToken,
          tokenExpiresAt: state.tokenExpiresAt,
          user: state.user
        })
      );
    } catch (e) {}
  }

  function clearSession() {
    state.accessToken = "";
    state.tokenExpiresAt = 0;
    state.user = null;
    state.userEmailHash = "";
    state.adminRecord = null;
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
  }

  /* ------------------------------------------------------------------------
     Google Sheets API v4 Wrapper (Authenticated with Admin OAuth Token)
     ------------------------------------------------------------------------ */
  async function sheetsApiRequest(path, options) {
    if (!state.accessToken || Date.now() >= state.tokenExpiresAt) {
      handleSessionExpired();
      throw new Error("Phiên đăng nhập Google đã hết hạn. Vui lòng đăng nhập lại.");
    }

    const opts = options || {};
    const headers = Object.assign(
      { Authorization: "Bearer " + state.accessToken },
      opts.body ? { "Content-Type": "application/json" } : {}
    );

    const res = await fetch(
      "https://sheets.googleapis.com/v4/spreadsheets/" + encodeURIComponent(state.sheetId) + path,
      {
        method: opts.method || "GET",
        headers: headers,
        body: opts.body ? JSON.stringify(opts.body) : undefined
      }
    );

    const payload = await res.json().catch(function () { return {}; });
    if (!res.ok) {
      if (res.status === 401) {
        handleSessionExpired();
        throw new Error("Phiên đăng nhập Google đã hết hạn — vui lòng bấm Đăng nhập lại.");
      }
      if (res.status === 403) {
        throw new Error(
          "Tài khoản " + (state.user ? state.user.email : "") +
          " chưa có quyền Người chỉnh sửa (Editor) trên file Google Sheets hoặc dự án Google Cloud chưa bật Google Sheets API."
        );
      }
      const msg = (payload && payload.error && payload.error.message) || ("HTTP " + res.status);
      throw new Error(msg);
    }
    return payload;
  }

  function clearPublicSiteCache() {
    try {
      Object.keys(localStorage).forEach(function (k) {
        if (k.startsWith("dieutamchay_community_cache_")) localStorage.removeItem(k);
      });
    } catch (e) {}
  }

  async function updateCell(rangeA1, value) {
    const res = await sheetsApiRequest(
      "/values/" + encodeURIComponent(rangeA1) + "?valueInputOption=USER_ENTERED",
      { method: "PUT", body: { values: [[value]] } }
    );
    clearPublicSiteCache();
    return res;
  }

  async function appendRow(rangeA1, rowArray) {
    const res = await sheetsApiRequest(
      "/values/" + encodeURIComponent(rangeA1) + ":append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS",
      { method: "POST", body: { values: [rowArray] } }
    );
    clearPublicSiteCache();
    return res;
  }

  async function batchUpdateValues(dataEntries) {
    const res = await sheetsApiRequest("/values:batchUpdate", {
      method: "POST",
      body: { valueInputOption: "USER_ENTERED", data: dataEntries }
    });
    clearPublicSiteCache();
    return res;
  }

  /* ------------------------------------------------------------------------
     Auth Gate & Google Identity Services OAuth 2.0 Flow
     ------------------------------------------------------------------------ */
  function setAuthMessage(kind, html) {
    const box = document.getElementById("authStatusBox");
    if (!box) return;
    if (!html) {
      box.hidden = true;
      return;
    }
    box.className = "status-box " + (kind === "err" ? "is-err" : kind === "ok" ? "is-ok" : "");
    box.innerHTML = html;
    box.hidden = false;
  }

  function showGateView() {
    document.getElementById("authGate").hidden = false;
    document.getElementById("adminWorkspace").hidden = true;
    document.getElementById("headerUserWrap").hidden = true;
  }

  function showWorkspaceView() {
    document.getElementById("authGate").hidden = true;
    document.getElementById("adminWorkspace").hidden = false;
    document.getElementById("headerUserWrap").hidden = false;

    const u = state.user || {};
    const avatar = document.getElementById("adminAvatar");
    const nameEl = document.getElementById("adminUserName");
    const emailEl = document.getElementById("adminUserEmail");
    const roleBadge = document.getElementById("adminRoleBadge");

    if (avatar) {
      if (u.picture) { avatar.src = u.picture; avatar.hidden = false; }
      else avatar.hidden = true;
    }
    if (nameEl) nameEl.textContent = (state.adminRecord && state.adminRecord.name) || u.name || "Quản trị viên";
    if (emailEl) emailEl.textContent = u.email || "";
    if (roleBadge) {
      roleBadge.textContent = isSuperAdmin() ? "SUPER ADMIN" : "KIỂM DUYỆT VIÊN";
      roleBadge.className = "role-badge " + (isSuperAdmin() ? "role-badge--super" : "role-badge--mod");
    }

    // Role-based tab visibility: KIEM_DUYET cannot see CaiDatChung or PhanQuyenAdmin
    document.querySelectorAll("[data-super-only]").forEach(function (el) {
      el.hidden = !isSuperAdmin();
    });

    const openSheetBtn = document.getElementById("openLiveSheetBtn");
    if (openSheetBtn && state.sheetId) {
      openSheetBtn.href = "https://docs.google.com/spreadsheets/d/" + encodeURIComponent(state.sheetId) + "/edit";
    }
  }

  function handleSessionExpired() {
    clearSession();
    showGateView();
    setAuthMessage("err", "<strong>Phiên đăng nhập Google đã hết hạn.</strong> Vui lòng bấm Đăng nhập lại để tiếp tục.");
  }

  function initGoogleTokenClient(clientId) {
    if (!window.google || !window.google.accounts || !window.google.accounts.oauth2) {
      return false;
    }
    state.tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: OAUTH_SCOPE,
      callback: handleOAuthResponse,
      error_callback: function (err) {
        const msg =
          err && err.type === "popup_closed"
            ? "Bạn đã đóng cửa sổ đăng nhập Google."
            : err && err.type === "popup_failed_to_open"
            ? "Trình duyệt đang chặn cửa sổ bật lên (Popup) — hãy cho phép popup cho dieutamchay.com rồi thử lại."
            : "Không thể hoàn tất đăng nhập Google. Vui lòng thử lại.";
        setAuthMessage("err", msg);
      }
    });
    return true;
  }

  async function handleOAuthResponse(tokenResp) {
    if (!tokenResp || tokenResp.error || !tokenResp.access_token) {
      const msg = (tokenResp && (tokenResp.error_description || tokenResp.error)) || "Đã hủy đăng nhập Google.";
      setAuthMessage("err", "<strong>Đăng nhập không thành công:</strong> " + escapeHtml(msg));
      return;
    }

    state.accessToken = tokenResp.access_token;
    state.tokenExpiresAt = Date.now() + Math.max(60, (parseInt(tokenResp.expires_in, 10) || 3500) - 60) * 1000;

    setAuthMessage("", "Đang xác thực quyền truy cập...");

    try {
      const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: "Bearer " + state.accessToken }
      });
      if (!userRes.ok) throw new Error("Không xác minh được tài khoản Google.");
      const userInfo = await userRes.json();

      if (!userInfo.email || userInfo.email_verified === false) {
        throw new Error("Tài khoản Google chưa xác minh email.");
      }

      // Always re-fetch live PhanQuyenAdmin so locking an admin takes effect immediately
      const cfg = await Sheets.fetchAdminConfig(BASE_DATA, { sheetId: state.sheetId });
      if (!cfg.ok) throw new Error("Không thể kết nối kiểm tra quyền truy cập.");

      const check = await Sheets.verifyAdminAccess(userInfo.email, cfg.admins);
      if (!check.allowed) {
        try { window.google.accounts.oauth2.revoke(state.accessToken, function () {}); } catch (e) {}
        clearSession();
        setAuthMessage(
          "err",
          "<strong>Tài khoản này không có quyền truy cập.</strong><br/>Vui lòng đăng nhập bằng tài khoản Google quản trị hợp lệ."
        );
        return;
      }

      state.user = {
        email: userInfo.email.toLowerCase(),
        name: userInfo.name || check.admin.name,
        picture: userInfo.picture || ""
      };
      state.userEmailHash = await Sheets.sha256Hex(state.user.email);
      state.adminRecord = check.admin;
      saveSession();
      setAuthMessage("", "");
      showWorkspaceView();
      await loadAllAdminData();
      showToast("Chào mừng " + state.adminRecord.name + " đăng nhập thành công!");
    } catch (err) {
      clearSession();
      setAuthMessage("err", "<strong>Lỗi xác thực:</strong> " + escapeHtml(err.message || String(err)));
    }
  }

  function signOut() {
    if (state.accessToken && window.google && window.google.accounts && window.google.accounts.oauth2) {
      try { window.google.accounts.oauth2.revoke(state.accessToken, function () {}); } catch (e) {}
    }
    clearSession();
    showGateView();
    setAuthMessage("ok", "Đã đăng xuất tài khoản Google an toàn.");
  }

  /* ------------------------------------------------------------------------
     Load Live Data Directly via Sheets API v4 (Exact Row Numbers)
     ------------------------------------------------------------------------ */
  async function loadAllAdminData() {
    const syncNote = document.getElementById("workspaceSyncNote");
    if (syncNote) syncNote.textContent = "Đang tải dữ liệu trực tiếp từ Google Sheets API...";

    const ranges = [
      "QuanChay!A1:S300",
      "BepCom0Dong!A1:O150",
      "ThienNguyen!A1:N150",
      "CaiDatChung!A1:C60",
      "PhanQuyenAdmin!A1:E100",
      "MenuHeader!A1:H100",
      "NoiDungDong!A1:L300"
    ];
    const query = ranges.map(function (r) { return "ranges=" + encodeURIComponent(r); }).join("&");

    try {
      const resp = await sheetsApiRequest("/values:batchGet?" + query);
      const valueRanges = resp.valueRanges || [];

      parseEateriesRows((valueRanges[0] && valueRanges[0].values) || []);
      parseKitchensRows((valueRanges[1] && valueRanges[1].values) || []);
      parseActivitiesRows((valueRanges[2] && valueRanges[2].values) || []);
      parseSettingsRows((valueRanges[3] && valueRanges[3].values) || []);
      parseAdminsRows((valueRanges[4] && valueRanges[4].values) || []);
      parseMenusRows((valueRanges[5] && valueRanges[5].values) || []);
      parseDynamicRows((valueRanges[6] && valueRanges[6].values) || []);

      renderDashboardCounters();
      renderEateriesAdmin();
      renderKitchensAdmin();
      renderActivitiesAdmin();
      renderDynamicAdmin();
      renderMenusAdmin();
      renderSettingsAdmin();
      renderAdminsPanel();

      if (syncNote) {
        const nowStr = new Date().toLocaleTimeString("vi-VN");
        syncNote.textContent = "✓ Đã đồng bộ trực tiếp lúc " + nowStr + " — Mọi thay đổi lưu thẳng lên Google Sheets.";
      }
    } catch (err) {
      if (syncNote) syncNote.textContent = "✕ Lỗi tải dữ liệu: " + err.message;
      showToast("Lỗi tải Google Sheets API: " + err.message);
    }
  }

  function parseEateriesRows(rows) {
    state.eateries = [];
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i] || [];
      if (!r[1]) continue;
      state.eateries.push({
        rowNumber: i + 1,
        id: r[0] || "",
        name: r[1] || "",
        type: r[2] || "",
        province: r[3] || "",
        district: r[4] || "",
        address: r[5] || "",
        mapsUrl: r[8] || "",
        phone: r[9] || "",
        hours: r[10] || "",
        priceRange: r[11] || "",
        contributor: r[17] || "",
        status: (r[18] || "DA_DUYET").trim().toUpperCase()
      });
    }
  }

  function parseKitchensRows(rows) {
    state.kitchens = [];
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i] || [];
      if (!r[1]) continue;
      state.kitchens.push({
        rowNumber: i + 1,
        id: r[0] || "",
        name: r[1] || "",
        province: r[2] || "",
        district: r[3] || "",
        location: r[4] || "",
        schedule: r[7] || "",
        time: r[8] || "",
        portions: r[9] || "",
        organizer: r[10] || "",
        status: (r[14] || "DANG_HOAT_DONG").trim().toUpperCase()
      });
    }
  }

  function parseActivitiesRows(rows) {
    state.activities = [];
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i] || [];
      if (!r[1]) continue;
      state.activities.push({
        rowNumber: i + 1,
        id: r[0] || "",
        title: r[1] || "",
        category: r[2] || "",
        date: r[3] || "",
        location: r[4] || "",
        goal: r[7] || "",
        result: r[8] || "",
        status: (r[13] || "SAP_DIEN_RA").trim().toUpperCase()
      });
    }
  }

  function parseSettingsRows(rows) {
    state.settingsMap = {};
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i] || [];
      const key = String(r[0] || "").trim().toLowerCase();
      if (!key) continue;
      state.settingsMap[key] = { rowNumber: i + 1, value: String(r[1] || "").trim() };
    }
  }

  function parseAdminsRows(rows) {
    state.admins = [];
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i] || [];
      const email = String(r[0] || "").trim().toLowerCase();
      if (!email) continue;
      state.admins.push({
        rowNumber: i + 1,
        email: email,
        isHashed: /^[a-f0-9]{64}$/.test(email),
        name: r[1] || "Quản trị viên",
        role: String(r[2] || "KIEM_DUYET").trim().toUpperCase(),
        status: String(r[3] || "HOAT_DONG").trim().toUpperCase(),
        note: r[4] || ""
      });
    }
  }

  function parseMenusRows(rows) {
    state.menus = [];
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i] || [];
      if (!r[1] && !r[2]) continue;
      state.menus.push({
        rowNumber: i + 1,
        order: parseInt(r[0], 10) || i,
        key: String(r[1] || "").trim(),
        label: String(r[2] || "").trim(),
        type: String(r[3] || "CHUYEN_MUC_DONG").trim().toUpperCase(),
        href: String(r[4] || "").trim(),
        desc: String(r[5] || "").trim(),
        safetyNote: String(r[6] || "").trim(),
        status: String(r[7] || "HIEN").trim().toUpperCase()
      });
    }
    state.menus.sort(function (a, b) { return a.order - b.order; });
  }

  function parseDynamicRows(rows) {
    state.dynamicItems = [];
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i] || [];
      if (!r[2]) continue;
      state.dynamicItems.push({
        rowNumber: i + 1,
        id: String(r[0] || "").trim(),
        menuKey: String(r[1] || "").trim(),
        title: String(r[2] || "").trim(),
        tag: String(r[3] || "").trim(),
        url: String(r[4] || "").trim(),
        source: String(r[5] || "").trim(),
        date: String(r[10] || "").trim(),
        status: String(r[11] || "HIEN").trim().toUpperCase()
      });
    }
  }

  /* ------------------------------------------------------------------------
     Render Workspace Panels
     ------------------------------------------------------------------------ */
  function renderDashboardCounters() {
    const pendingCount = state.eateries.filter(function (e) { return e.status === "CHO_DUYET"; }).length;
    const approvedCount = state.eateries.filter(function (e) { return e.status === "DA_DUYET"; }).length;
    const kitchenActive = state.kitchens.filter(function (k) { return k.status === "DANG_HOAT_DONG"; }).length;
    const actActive = state.activities.filter(function (a) { return a.status !== "AN"; }).length;

    const setVal = function (id, val) {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };
    setVal("statEateriesApproved", approvedCount);
    setVal("statEateriesPending", pendingCount);
    setVal("statKitchensActive", kitchenActive);
    setVal("statActivitiesTotal", actActive);
  }

  function renderEateriesAdmin() {
    const tbody = document.getElementById("adminEateriesBody");
    if (!tbody) return;

    const list = state.eateries.filter(function (e) {
      return state.eateryFilter === "all" || e.status === state.eateryFilter;
    });

    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--ink-muted)">Không có quán chay nào ở trạng thái này.</td></tr>';
      return;
    }

    tbody.innerHTML = list
      .map(function (e) {
        return (
          "<tr>" +
          "<td><strong>" + escapeHtml(e.name) + "</strong><br/><small style='color:var(--ink-muted)'>" + escapeHtml(e.type) + " · " + escapeHtml(e.priceRange) + "</small></td>" +
          "<td>" + escapeHtml([e.district, e.province].filter(Boolean).join(", ")) + "<br/><small style='color:var(--ink-muted)'>" + escapeHtml(e.address) + "</small></td>" +
          "<td>" + escapeHtml(e.hours) + "</td>" +
          "<td>" + escapeHtml(e.contributor || "—") + "</td>" +
          "<td>" +
          '<select class="status-select status-select--' + escapeHtml(e.status) + '" data-eatery-row="' + e.rowNumber + '">' +
          ["DA_DUYET", "CHO_DUYET", "TAM_NGHI", "AN"]
            .map(function (opt) {
              return '<option value="' + opt + '"' + (e.status === opt ? " selected" : "") + ">" + opt + "</option>";
            })
            .join("") +
          "</select>" +
          "</td>" +
          "</tr>"
        );
      })
      .join("");
  }

  function renderKitchensAdmin() {
    const tbody = document.getElementById("adminKitchensBody");
    if (!tbody) return;

    tbody.innerHTML = state.kitchens
      .map(function (k) {
        return (
          "<tr>" +
          "<td><strong>" + escapeHtml(k.name) + "</strong><br/><small style='color:var(--ink-muted)'>" + escapeHtml(k.organizer) + "</small></td>" +
          "<td>" + escapeHtml(k.location) + "</td>" +
          "<td>" + escapeHtml(k.schedule) + "<br/><small style='color:var(--ink-muted)'>" + escapeHtml(k.time) + "</small></td>" +
          "<td>" +
          '<select class="status-select status-select--' + escapeHtml(k.status) + '" data-kitchen-row="' + k.rowNumber + '">' +
          ["DANG_HOAT_DONG", "TAM_NGUNG", "AN"]
            .map(function (opt) {
              return '<option value="' + opt + '"' + (k.status === opt ? " selected" : "") + ">" + opt + "</option>";
            })
            .join("") +
          "</select>" +
          "</td>" +
          "</tr>"
        );
      })
      .join("");
  }

  function renderActivitiesAdmin() {
    const tbody = document.getElementById("adminActivitiesBody");
    if (!tbody) return;

    tbody.innerHTML = state.activities
      .map(function (a) {
        return (
          "<tr>" +
          "<td><strong>" + escapeHtml(a.title) + "</strong><br/><small style='color:var(--ink-muted)'>" + escapeHtml(a.category) + " · " + escapeHtml(a.date) + "</small></td>" +
          "<td>" +
          '<div class="inline-edit">' +
          '<input type="text" value="' + escapeHtml(a.result) + '" data-act-result-input="' + a.rowNumber + '" />' +
          '<button type="button" class="btn btn--outline btn--sm" data-save-act-result="' + a.rowNumber + '">Lưu</button>' +
          "</div>" +
          "</td>" +
          "<td>" +
          '<select class="status-select status-select--' + escapeHtml(a.status) + '" data-activity-row="' + a.rowNumber + '">' +
          ["SAP_DIEN_RA", "DANG_THUC_HIEN", "DA_HOAN_THANH", "AN"]
            .map(function (opt) {
              return '<option value="' + opt + '"' + (a.status === opt ? " selected" : "") + ">" + opt + "</option>";
            })
            .join("") +
          "</select>" +
          "</td>" +
          "</tr>"
        );
      })
      .join("");
  }

  function renderDynamicAdmin() {
    const filterSel = document.getElementById("adminDynMenuFilter");
    const formSel = document.getElementById("adMenuKey");
    const tbody = document.getElementById("adminDynamicBody");
    const dynMenus = state.menus.filter(function (m) { return m.type === "CHUYEN_MUC_DONG"; });

    if (filterSel) {
      filterSel.innerHTML =
        '<option value="all">Tất cả chuyên mục động (' + state.dynamicItems.length + ")</option>" +
        dynMenus
          .map(function (m) {
            return '<option value="' + escapeHtml(m.key) + '">' + escapeHtml(m.label) + " (" + escapeHtml(m.key) + ")</option>";
          })
          .join("");
      filterSel.value = state.dynMenuFilter;
    }

    if (formSel) {
      formSel.innerHTML =
        dynMenus.length > 0
          ? dynMenus
              .map(function (m) {
                return '<option value="' + escapeHtml(m.key) + '">' + escapeHtml(m.label) + " (" + escapeHtml(m.key) + ")</option>";
              })
              .join("")
          : '<option value="link_thien_nguyen">Link thiện nguyện (link_thien_nguyen)</option>';
    }

    if (!tbody) return;
    const list = state.dynamicItems.filter(function (it) {
      return state.dynMenuFilter === "all" || it.menuKey === state.dynMenuFilter;
    });

    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--ink-muted)">Chưa có bài viết hoặc link nào trong mục này.</td></tr>';
      return;
    }

    const labelByKey = {};
    dynMenus.forEach(function (m) { labelByKey[m.key] = m.label; });

    tbody.innerHTML = list
      .map(function (it) {
        return (
          "<tr>" +
          "<td><strong>" + escapeHtml(it.title) + "</strong><br/><small style='color:var(--ink-muted)'>" +
          escapeHtml([it.source, it.date].filter(Boolean).join(" · ")) +
          (it.url ? ' · <a href="' + escapeHtml(it.url) + '" target="_blank" rel="noopener noreferrer" class="text-action">Mở link ↗</a>' : "") +
          "</small></td>" +
          "<td><span class='badge-inline'>" + escapeHtml(labelByKey[it.menuKey] || it.menuKey) + "</span></td>" +
          "<td>" + escapeHtml(it.tag || "—") + "</td>" +
          "<td>" +
          '<select class="status-select status-select--' + escapeHtml(it.status) + '" data-dyn-row="' + it.rowNumber + '">' +
          ["HIEN", "CHO_DUYET", "AN"]
            .map(function (opt) { return '<option value="' + opt + '"' + (it.status === opt ? " selected" : "") + ">" + opt + "</option>"; })
            .join("") +
          "</select>" +
          "</td>" +
          "</tr>"
        );
      })
      .join("");
  }

  function renderMenusAdmin() {
    const tbody = document.getElementById("adminMenusBody");
    if (!tbody) return;

    const statusClass = function (st) {
      if (st === "HIEN") return "DA_DUYET";
      if (st === "AN_MENU") return "TAM_NGHI";
      return "AN";
    };

    tbody.innerHTML = state.menus
      .map(function (m) {
        return (
          "<tr>" +
          '<td><input type="number" min="1" max="99" value="' + m.order + '" data-menu-order-input="' + m.rowNumber + '" style="width:66px;padding:0.35rem 0.5rem;border-radius:8px;border:1px solid var(--border-strong)" /></td>' +
          "<td>" +
          '<div class="inline-edit">' +
          '<input type="text" value="' + escapeHtml(m.label) + '" data-menu-label-input="' + m.rowNumber + '" />' +
          '<button type="button" class="btn btn--outline btn--sm" data-save-menu-row="' + m.rowNumber + '">Lưu</button>' +
          "</div>" +
          "</td>" +
          "<td><span class='badge-inline'>" + escapeHtml(m.type) + "</span><br/><small style='color:var(--ink-muted)'>" + escapeHtml(m.href || m.key) + "</small></td>" +
          "<td>" +
          '<select class="status-select status-select--' + statusClass(m.status) + '" data-menu-status-row="' + m.rowNumber + '">' +
          ["HIEN", "AN_MENU", "AN_CA_KHOI"]
            .map(function (opt) { return '<option value="' + opt + '"' + (m.status === opt ? " selected" : "") + ">" + opt + "</option>"; })
            .join("") +
          "</select>" +
          "</td>" +
          "</tr>"
        );
      })
      .join("");
  }

  function renderSettingsAdmin() {
    const getV = function (k) { return (state.settingsMap[k] && state.settingsMap[k].value) || ""; };
    const mapFields = {
      cfgAnnouncement: "thong_bao_dau_trang",
      cfgSampleFlag: "hien_thi_du_lieu_mau",
      cfgPhoneDisplay: "sdt_hien_thi",
      cfgZalo: "so_zalo",
      cfgMealsTotal: "tong_suat_com_da_trao",
      cfgFormEatery: "link_form_gui_quan",
      cfgFormCharity: "link_form_thien_nguyen",
      cfgFormVolunteer: "link_form_tinh_nguyen_vien"
    };
    Object.keys(mapFields).forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.value = getV(mapFields[id]);
    });
  }

  function renderAdminsPanel() {
    const tbody = document.getElementById("adminUsersBody");
    if (!tbody) return;

    tbody.innerHTML = state.admins
      .map(function (a) {
        const isSelf = state.user && (a.email === state.user.email || (state.userEmailHash && a.email === state.userEmailHash));
        const displayEmail = a.isHashed ? a.email.slice(0, 14) + "… (SHA-256)" : a.email;
        const nextStatus = a.status === "HOAT_DONG" ? "KHOA" : "HOAT_DONG";
        return (
          "<tr>" +
          "<td><code>" + escapeHtml(displayEmail) + "</code>" + (isSelf ? ' <span class="badge-inline">Bạn</span>' : "") + "</td>" +
          "<td>" + escapeHtml(a.name) + "</td>" +
          "<td><span class='badge-inline'>" + escapeHtml(a.role) + "</span></td>" +
          "<td><span class='badge-inline'>" + escapeHtml(a.status) + "</span></td>" +
          "<td>" +
          (isSelf
            ? "<small style='color:var(--ink-muted)'>Đang đăng nhập</small>"
            : '<button type="button" class="btn btn--outline btn--sm" data-toggle-admin-row="' + a.rowNumber + '" data-next-status="' + nextStatus + '">' +
              (a.status === "HOAT_DONG" ? "Khóa quyền" : "Mở khóa") +
              "</button>") +
          "</td>" +
          "</tr>"
        );
      })
      .join("");
  }

  /* ------------------------------------------------------------------------
     Tab Switching & Write Event Handlers
     ------------------------------------------------------------------------ */
  function switchAdminTab(tabName) {
    if ((tabName === "settings" || tabName === "admins" || tabName === "menus") && !isSuperAdmin()) return;
    state.activeTab = tabName;

    document.querySelectorAll("[data-admin-tab]").forEach(function (btn) {
      const active = btn.getAttribute("data-admin-tab") === tabName;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    ["eateries", "kitchens", "activities", "dynamic", "menus", "settings", "admins"].forEach(function (k) {
      const panel = document.getElementById("tabPanel-" + k);
      if (panel) panel.hidden = k !== tabName;
    });
  }

  function bindAdminEvents() {
    // Google Sign-In Button
    const signInBtn = document.getElementById("googleSignInBtn");
    if (signInBtn) {
      signInBtn.addEventListener("click", function () {
        if (!state.oauthClientId) {
          setAuthMessage("err", "Cổng quản trị hiện đang tạm khóa.");
          return;
        }
        if (!state.tokenClient && !initGoogleTokenClient(state.oauthClientId)) {
          setAuthMessage("err", "Không tải được dịch vụ đăng nhập Google — vui lòng thử tải lại trang.");
          return;
        }
        setAuthMessage("", "Đang mở cửa sổ đăng nhập Google...");
        state.tokenClient.requestAccessToken({ prompt: "select_account" });
      });
    }

    // Sign out & Refresh buttons
    const signOutBtn = document.getElementById("adminSignOutBtn");
    if (signOutBtn) signOutBtn.addEventListener("click", signOut);

    const refreshBtn = document.getElementById("refreshDataBtn");
    if (refreshBtn) refreshBtn.addEventListener("click", loadAllAdminData);

    // Workspace tabs
    document.querySelectorAll("[data-admin-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchAdminTab(btn.getAttribute("data-admin-tab"));
      });
    });

    // Eatery status filter
    const ef = document.getElementById("adminEateryStatusFilter");
    if (ef) {
      ef.addEventListener("change", function () {
        state.eateryFilter = ef.value;
        renderEateriesAdmin();
      });
    }

    // Dynamic content menu filter & auto-detect social platform on URL input
    const df = document.getElementById("adminDynMenuFilter");
    if (df) {
      df.addEventListener("change", function () {
        state.dynMenuFilter = df.value;
        renderDynamicAdmin();
      });
    }

    const adUrlInp = document.getElementById("adUrl");
    const adTagInp = document.getElementById("adTag");
    if (adUrlInp && adTagInp) {
      adUrlInp.addEventListener("input", function () {
        if (!adUrlInp.value.trim()) return;
        const detected = Sheets.detectPlatformFromUrl(adUrlInp.value);
        if (detected) adTagInp.value = detected;
      });
    }

    // Inline status selects (delegated change)
    document.addEventListener("change", async function (e) {
      const selE = e.target.closest("[data-eatery-row]");
      if (selE) {
        const row = selE.getAttribute("data-eatery-row");
        const val = selE.value;
        selE.disabled = true;
        try {
          await updateCell("QuanChay!S" + row, val);
          const item = state.eateries.find(function (x) { return String(x.rowNumber) === String(row); });
          if (item) item.status = val;
          selE.className = "status-select status-select--" + val;
          renderDashboardCounters();
          showToast("✓ Đã cập nhật trạng thái quán sang " + val);
        } catch (err) {
          showToast("✕ Lỗi lưu Google Sheets: " + err.message);
          await loadAllAdminData();
        } finally {
          selE.disabled = false;
        }
        return;
      }

      const selK = e.target.closest("[data-kitchen-row]");
      if (selK) {
        const row = selK.getAttribute("data-kitchen-row");
        const val = selK.value;
        selK.disabled = true;
        try {
          await updateCell("BepCom0Dong!O" + row, val);
          const item = state.kitchens.find(function (x) { return String(x.rowNumber) === String(row); });
          if (item) item.status = val;
          selK.className = "status-select status-select--" + val;
          renderDashboardCounters();
          showToast("✓ Đã cập nhật bếp 0đ sang " + val);
        } catch (err) {
          showToast("✕ Lỗi lưu Google Sheets: " + err.message);
          await loadAllAdminData();
        } finally {
          selK.disabled = false;
        }
        return;
      }

      const selA = e.target.closest("[data-activity-row]");
      if (selA) {
        const row = selA.getAttribute("data-activity-row");
        const val = selA.value;
        selA.disabled = true;
        try {
          await updateCell("ThienNguyen!N" + row, val);
          const item = state.activities.find(function (x) { return String(x.rowNumber) === String(row); });
          if (item) item.status = val;
          selA.className = "status-select status-select--" + val;
          renderDashboardCounters();
          showToast("✓ Đã cập nhật hoạt động sang " + val);
        } catch (err) {
          showToast("✕ Lỗi lưu Google Sheets: " + err.message);
          await loadAllAdminData();
        } finally {
          selA.disabled = false;
        }
        return;
      }

      const selDyn = e.target.closest("[data-dyn-row]");
      if (selDyn) {
        const row = selDyn.getAttribute("data-dyn-row");
        const val = selDyn.value;
        selDyn.disabled = true;
        try {
          await updateCell("NoiDungDong!L" + row, val);
          const item = state.dynamicItems.find(function (x) { return String(x.rowNumber) === String(row); });
          if (item) item.status = val;
          selDyn.className = "status-select status-select--" + val;
          showToast("✓ Đã chuyển trạng thái bài viết/link sang " + val);
        } catch (err) {
          showToast("✕ Lỗi lưu Google Sheets: " + err.message);
          await loadAllAdminData();
        } finally {
          selDyn.disabled = false;
        }
        return;
      }

      const selMenu = e.target.closest("[data-menu-status-row]");
      if (selMenu && isSuperAdmin()) {
        const row = selMenu.getAttribute("data-menu-status-row");
        const val = selMenu.value;
        selMenu.disabled = true;
        try {
          await updateCell("MenuHeader!H" + row, val);
          await loadAllAdminData();
          showToast("✓ Đã cập nhật hiển thị Menu Header sang " + val + "!");
        } catch (err) {
          showToast("✕ Lỗi lưu Google Sheets: " + err.message);
          selMenu.disabled = false;
        }
      }
    });

    // Delegated button actions (Save activity result, Toggle Admin lock)
    document.addEventListener("click", async function (e) {
      const saveRes = e.target.closest("[data-save-act-result]");
      if (saveRes) {
        const row = saveRes.getAttribute("data-save-act-result");
        const inp = document.querySelector('[data-act-result-input="' + row + '"]');
        if (!inp) return;
        saveRes.disabled = true;
        try {
          await updateCell("ThienNguyen!I" + row, inp.value.trim());
          showToast("✓ Đã lưu tiến độ hoạt động lên Google Sheets!");
        } catch (err) {
          showToast("✕ Lỗi lưu: " + err.message);
        } finally {
          saveRes.disabled = false;
        }
        return;
      }

      const toggleAdmin = e.target.closest("[data-toggle-admin-row]");
      if (toggleAdmin && isSuperAdmin()) {
        const row = toggleAdmin.getAttribute("data-toggle-admin-row");
        const nextSt = toggleAdmin.getAttribute("data-next-status");
        toggleAdmin.disabled = true;
        try {
          await updateCell("PhanQuyenAdmin!D" + row, nextSt);
          await loadAllAdminData();
          showToast("✓ Đã chuyển trạng thái quản trị viên sang " + nextSt);
        } catch (err) {
          showToast("✕ Lỗi lưu: " + err.message);
          toggleAdmin.disabled = false;
        }
        return;
      }

      const saveMenuBtn = e.target.closest("[data-save-menu-row]");
      if (saveMenuBtn && isSuperAdmin()) {
        const row = saveMenuBtn.getAttribute("data-save-menu-row");
        const ordInp = document.querySelector('[data-menu-order-input="' + row + '"]');
        const lblInp = document.querySelector('[data-menu-label-input="' + row + '"]');
        if (!ordInp || !lblInp) return;
        saveMenuBtn.disabled = true;
        try {
          await batchUpdateValues([
            { range: "MenuHeader!A" + row, values: [[parseInt(ordInp.value, 10) || 1]] },
            { range: "MenuHeader!C" + row, values: [[safeSheetText(lblInp.value)]] }
          ]);
          await loadAllAdminData();
          showToast("✓ Đã cập nhật tên & thứ tự Menu Header!");
        } catch (err) {
          showToast("✕ Lỗi lưu: " + err.message);
          saveMenuBtn.disabled = false;
        }
      }
    });

    // Form: Add new eatery to QuanChay
    const addEateryForm = document.getElementById("addEateryForm");
    if (addEateryForm) {
      addEateryForm.addEventListener("submit", async function (e) {
        e.preventDefault();
        const name = (document.getElementById("aeName").value || "").trim();
        const address = (document.getElementById("aeAddress").value || "").trim();
        if (!name || !address) {
          showToast("Vui lòng nhập Tên quán và Địa chỉ.");
          return;
        }
        const mapsUrl = (document.getElementById("aeMaps").value || "").trim();
        const coords = Sheets.parseCoordinates("", "", mapsUrl);
        const btn = addEateryForm.querySelector('button[type="submit"]');
        btn.disabled = true;
        try {
          await appendRow("QuanChay!A:S", [
            slugify(name),
            name,
            document.getElementById("aeType").value,
            (document.getElementById("aeProvince").value || "TP. Hồ Chí Minh").trim(),
            (document.getElementById("aeDistrict").value || "").trim(),
            address,
            coords.lat !== null ? coords.lat : "",
            coords.lng !== null ? coords.lng : "",
            mapsUrl,
            formatPhoneForSheet(document.getElementById("aePhone").value),
            (document.getElementById("aeHours").value || "07:00 – 20:00").trim(),
            document.getElementById("aePrice").value,
            (document.getElementById("aeDishes").value || "").trim(),
            document.getElementById("aePure").checked ? "CO" : "KHONG",
            document.getElementById("aeCharity").checked ? "CO" : "KHONG",
            (document.getElementById("aeImage").value || "assets/images/dish-com-la-sen.jpg").trim(),
            (document.getElementById("aeNote").value || "").trim(),
            (state.adminRecord && state.adminRecord.name) || "Ban điều phối",
            document.getElementById("aeStatus").value
          ]);
          addEateryForm.reset();
          await loadAllAdminData();
          showToast("✓ Đã thêm quán '" + name + "' trực tiếp vào Google Sheets!");
        } catch (err) {
          showToast("✕ Không ghi được vào Sheet: " + err.message);
        } finally {
          btn.disabled = false;
        }
      });
    }

    // Form: Add new 0-đồng kitchen
    const addKitchenForm = document.getElementById("addKitchenForm");
    if (addKitchenForm) {
      addKitchenForm.addEventListener("submit", async function (e) {
        e.preventDefault();
        const name = (document.getElementById("akName").value || "").trim();
        const loc = (document.getElementById("akLocation").value || "").trim();
        if (!name || !loc) {
          showToast("Vui lòng nhập Tên bếp và Địa điểm phát cơm.");
          return;
        }
        const mapsUrl = (document.getElementById("akMaps").value || "").trim();
        const coords = Sheets.parseCoordinates("", "", mapsUrl);
        const btn = addKitchenForm.querySelector('button[type="submit"]');
        btn.disabled = true;
        try {
          await appendRow("BepCom0Dong!A:O", [
            slugify(name),
            name,
            (document.getElementById("akProvince").value || "TP. Hồ Chí Minh").trim(),
            (document.getElementById("akDistrict").value || "").trim(),
            loc,
            coords.lat !== null ? coords.lat : "",
            coords.lng !== null ? coords.lng : "",
            (document.getElementById("akSchedule").value || "").trim(),
            (document.getElementById("akTime").value || "").trim(),
            (document.getElementById("akPortions").value || "").trim(),
            (document.getElementById("akOrganizer").value || "").trim(),
            formatPhoneForSheet(document.getElementById("akContact").value),
            mapsUrl,
            (document.getElementById("akNote").value || "").trim(),
            "DANG_HOAT_DONG"
          ]);
          addKitchenForm.reset();
          await loadAllAdminData();
          showToast("✓ Đã thêm điểm bếp 0đ mới vào Google Sheets!");
        } catch (err) {
          showToast("✕ Không ghi được vào Sheet: " + err.message);
        } finally {
          btn.disabled = false;
        }
      });
    }

    // Form: Add new Dynamic Content / Social Charity Link (NoiDungDong)
    const addDynForm = document.getElementById("addDynamicForm");
    if (addDynForm) {
      addDynForm.addEventListener("submit", async function (e) {
        e.preventDefault();
        const menuKey = document.getElementById("adMenuKey").value;
        const title = (document.getElementById("adTitle").value || "").trim();
        const summary = (document.getElementById("adSummary").value || "").trim();
        if (!menuKey || !title || !summary) {
          showToast("Vui lòng chọn chuyên mục, nhập Tiêu đề và Tóm tắt.");
          return;
        }
        const url = (document.getElementById("adUrl").value || "").trim();
        const tag = (document.getElementById("adTag").value || "").trim() || Sheets.detectPlatformFromUrl(url);
        const now = new Date();
        const dd = String(now.getDate()).padStart(2, "0");
        const mm = String(now.getMonth() + 1).padStart(2, "0");
        const todayStr = "'" + dd + "/" + mm + "/" + now.getFullYear();

        const btn = addDynForm.querySelector('button[type="submit"]');
        btn.disabled = true;
        try {
          await appendRow("NoiDungDong!A:L", [
            slugify(title).slice(0, 42),
            menuKey,
            safeSheetText(title),
            safeSheetText(tag),
            url,
            safeSheetText(document.getElementById("adSource").value),
            safeSheetText(summary),
            safeSheetText(document.getElementById("adContent").value),
            (document.getElementById("adImage").value || "").trim(),
            document.getElementById("adVerified").checked ? "CO" : "KHONG",
            todayStr,
            document.getElementById("adStatus").value
          ]);
          addDynForm.reset();
          await loadAllAdminData();
          showToast("✓ Đã thêm bài viết / link mới lên Google Sheets!");
        } catch (err) {
          showToast("✕ Không ghi được vào Sheet: " + err.message);
        } finally {
          btn.disabled = false;
        }
      });
    }

    // Form: Add new Zero-Code Menu / Dynamic Section (MenuHeader — SUPER_ADMIN)
    const addMenuForm = document.getElementById("addMenuForm");
    if (addMenuForm) {
      addMenuForm.addEventListener("submit", async function (e) {
        e.preventDefault();
        if (!isSuperAdmin()) return;
        const label = (document.getElementById("amLabel").value || "").trim();
        const type = document.getElementById("amType").value;
        const order = parseInt(document.getElementById("amOrder").value, 10) || (state.menus.length + 1);
        const keyInput = (document.getElementById("amKey").value || "").trim();
        const key = slugify(keyInput || label).replace(/-/g, "_") || ("muc_" + Date.now().toString(36));
        let href = (document.getElementById("amHref").value || "").trim();

        if (!label) {
          showToast("Vui lòng nhập Tên menu hiển thị.");
          return;
        }
        if (type === "LINK_NGOAI" && !href) {
          showToast("Với loại LINK_NGOAI, vui lòng nhập đường dẫn https://...");
          return;
        }
        if (type === "CHUYEN_MUC_DONG" && !href) {
          href = "#sec-" + key;
        }

        const dup = state.menus.some(function (m) { return m.key === key; });
        if (dup) {
          showToast("Mã menu '" + key + "' đã tồn tại — hãy đặt mã khác.");
          return;
        }

        const btn = addMenuForm.querySelector('button[type="submit"]');
        btn.disabled = true;
        try {
          await appendRow("MenuHeader!A:H", [
            order,
            key,
            safeSheetText(label),
            type,
            safeSheetText(href),
            safeSheetText(document.getElementById("amDesc").value),
            safeSheetText(document.getElementById("amSafety").value),
            "HIEN"
          ]);
          addMenuForm.reset();
          await loadAllAdminData();
          showToast("✓ Đã tạo menu '" + label + "' trên Header — không cần sửa code!");
        } catch (err) {
          showToast("✕ Không thêm được menu: " + err.message);
        } finally {
          btn.disabled = false;
        }
      });
    }

    // Form: Save CaiDatChung settings (SUPER_ADMIN)
    const saveSettingsForm = document.getElementById("adminSettingsForm");
    if (saveSettingsForm) {
      saveSettingsForm.addEventListener("submit", async function (e) {
        e.preventDefault();
        if (!isSuperAdmin()) return;

        const updates = [
          { key: "thong_bao_dau_trang", val: (document.getElementById("cfgAnnouncement").value || "").trim() },
          { key: "hien_thi_du_lieu_mau", val: document.getElementById("cfgSampleFlag").value },
          { key: "sdt_hien_thi", val: (document.getElementById("cfgPhoneDisplay").value || "").trim() },
          { key: "so_zalo", val: formatPhoneForSheet(document.getElementById("cfgZalo").value) },
          { key: "tong_suat_com_da_trao", val: (document.getElementById("cfgMealsTotal").value || "").trim() },
          { key: "link_form_gui_quan", val: (document.getElementById("cfgFormEatery").value || "").trim() },
          { key: "link_form_thien_nguyen", val: (document.getElementById("cfgFormCharity").value || "").trim() },
          { key: "link_form_tinh_nguyen_vien", val: (document.getElementById("cfgFormVolunteer").value || "").trim() }
        ];

        const batchData = [];
        updates.forEach(function (u) {
          const entry = state.settingsMap[u.key];
          if (entry && entry.rowNumber) {
            batchData.push({ range: "CaiDatChung!B" + entry.rowNumber, values: [[u.val]] });
          }
        });

        const btn = saveSettingsForm.querySelector('button[type="submit"]');
        btn.disabled = true;
        try {
          if (batchData.length > 0) await batchUpdateValues(batchData);
          await loadAllAdminData();
          showToast("✓ Đã lưu Cài Đặt Chung lên Google Sheets! Website dieutamchay.com sẽ cập nhật ngay.");
        } catch (err) {
          showToast("✕ Lỗi lưu cài đặt: " + err.message);
        } finally {
          btn.disabled = false;
        }
      });
    }

    // Form: Add new Admin to PhanQuyenAdmin (SUPER_ADMIN)
    const addAdminForm = document.getElementById("addAdminForm");
    if (addAdminForm) {
      addAdminForm.addEventListener("submit", async function (e) {
        e.preventDefault();
        if (!isSuperAdmin()) return;
        const emailRaw = (document.getElementById("naEmail").value || "").trim().toLowerCase();
        const name = (document.getElementById("naName").value || "").trim() || "Cộng tác viên";
        const role = document.getElementById("naRole").value;
        const note = (document.getElementById("naNote").value || "").trim();
        const useHash = document.getElementById("naHash").checked;

        if (!emailRaw || !emailRaw.includes("@")) {
          showToast("Vui lòng nhập địa chỉ Gmail hợp lệ.");
          return;
        }

        const storedValue = useHash ? await Sheets.sha256Hex(emailRaw) : emailRaw;
        const dup = state.admins.some(function (a) { return a.email === emailRaw || a.email === storedValue; });
        if (dup) {
          showToast("Tài khoản này đã tồn tại trong danh sách PhanQuyenAdmin.");
          return;
        }

        const btn = addAdminForm.querySelector('button[type="submit"]');
        btn.disabled = true;
        try {
          await appendRow("PhanQuyenAdmin!A:E", [storedValue, name, role, "HOAT_DONG", note]);
          addAdminForm.reset();
          await loadAllAdminData();
          showToast("✓ Đã thêm quản trị viên! Đừng quên cấp quyền Editor cho email này trên nút Chia sẻ Google Sheets.");
        } catch (err) {
          showToast("✕ Không thêm được quản trị viên: " + err.message);
        } finally {
          btn.disabled = false;
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     Bootstrap Auth Gate
     ------------------------------------------------------------------------ */
  async function bootstrap() {
    bindAdminEvents();
    showGateView();

    const cfg = await Sheets.fetchAdminConfig(BASE_DATA);
    state.sheetId = cfg.sheetId;
    state.oauthClientId = cfg.oauthClientId;

    if (!cfg.ok || !state.oauthClientId) {
      document.getElementById("googleSignInWrap").hidden = true;
      setAuthMessage("err", "Cổng quản trị hiện đang tạm khóa. Vui lòng thử lại sau.");
      return;
    }

    document.getElementById("googleSignInWrap").hidden = false;

    // Wait briefly if GIS script is still loading
    let tries = 0;
    while ((!window.google || !window.google.accounts) && tries < 25) {
      await new Promise(function (r) { setTimeout(r, 120); });
      tries++;
    }
    initGoogleTokenClient(state.oauthClientId);

    // Attempt seamless restore of active session in the same tab
    try {
      const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
      if (saved && saved.accessToken && saved.tokenExpiresAt > Date.now() + 30000 && saved.user && saved.user.email) {
        const check = await Sheets.verifyAdminAccess(saved.user.email, cfg.admins);
        if (check.allowed) {
          state.accessToken = saved.accessToken;
          state.tokenExpiresAt = saved.tokenExpiresAt;
          state.user = saved.user;
          state.userEmailHash = await Sheets.sha256Hex(saved.user.email);
          state.adminRecord = check.admin;
          showWorkspaceView();
          await loadAllAdminData();
          return;
        }
        clearSession();
      }
    } catch (e) {}
  }

  bootstrap();
})();
