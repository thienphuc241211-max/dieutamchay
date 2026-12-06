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
    adminRecord: null,   // { rowNumber, role, status, name }
    admins: [],
    eateries: [],
    kitchens: [],
    activities: [],
    settingsMap: {},     // key -> { rowNumber, value }
    activeTab: "eateries",
    eateryFilter: "all"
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

  async function updateCell(rangeA1, value) {
    return sheetsApiRequest(
      "/values/" + encodeURIComponent(rangeA1) + "?valueInputOption=USER_ENTERED",
      { method: "PUT", body: { values: [[value]] } }
    );
  }

  async function appendRow(rangeA1, rowArray) {
    return sheetsApiRequest(
      "/values/" + encodeURIComponent(rangeA1) + ":append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS",
      { method: "POST", body: { values: [rowArray] } }
    );
  }

  async function batchUpdateValues(dataEntries) {
    return sheetsApiRequest("/values:batchUpdate", {
      method: "POST",
      body: { valueInputOption: "USER_ENTERED", data: dataEntries }
    });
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
      callback: handleOAuthResponse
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

    setAuthMessage("", "Đang xác minh tài khoản Google với bảng phân quyền <code>PhanQuyenAdmin</code>...");

    try {
      const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: "Bearer " + state.accessToken }
      });
      if (!userRes.ok) throw new Error("Không đọc được thông tin tài khoản Google (HTTP " + userRes.status + ").");
      const userInfo = await userRes.json();

      if (!userInfo.email || userInfo.email_verified === false) {
        throw new Error("Tài khoản Google chưa xác minh email.");
      }

      // Always re-fetch live PhanQuyenAdmin so locking an admin takes effect immediately
      const cfg = await Sheets.fetchAdminConfig(BASE_DATA, { sheetId: state.sheetId });
      if (!cfg.ok) throw new Error(cfg.error || "Không tải được danh sách phân quyền.");

      const check = await Sheets.verifyAdminAccess(userInfo.email, cfg.admins);
      if (!check.allowed) {
        const deniedEmail = userInfo.email;
        try { window.google.accounts.oauth2.revoke(state.accessToken, function () {}); } catch (e) {}
        clearSession();
        const reasonText =
          check.reason === "LOCKED"
            ? "Tài khoản <strong>" + escapeHtml(deniedEmail) + "</strong> hiện đang bị <strong>KHÓA</strong> trong tab <code>PhanQuyenAdmin</code>."
            : "Tài khoản <strong>" + escapeHtml(deniedEmail) + "</strong> chưa có trong danh sách <code>PhanQuyenAdmin</code> của Google Sheets.";
        setAuthMessage(
          "err",
          "<strong>Từ chối truy cập trang quản trị.</strong><br/>" +
          reasonText +
          "<br/>Nếu bạn là thành viên Ban điều phối, hãy nhờ Quản trị viên chính thêm email vào tab <code>PhanQuyenAdmin</code>."
        );
        return;
      }

      state.user = {
        email: userInfo.email.toLowerCase(),
        name: userInfo.name || check.admin.name,
        picture: userInfo.picture || ""
      };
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
      "PhanQuyenAdmin!A1:E100"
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

      renderDashboardCounters();
      renderEateriesAdmin();
      renderKitchensAdmin();
      renderActivitiesAdmin();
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
        const isSelf = state.user && (a.email === state.user.email);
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
    if ((tabName === "settings" || tabName === "admins") && !isSuperAdmin()) return;
    state.activeTab = tabName;

    document.querySelectorAll("[data-admin-tab]").forEach(function (btn) {
      const active = btn.getAttribute("data-admin-tab") === tabName;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    ["eateries", "kitchens", "activities", "settings", "admins"].forEach(function (k) {
      const panel = document.getElementById("tabPanel-" + k);
      if (panel) panel.hidden = k !== tabName;
    });
  }

  function bindAdminEvents() {
    // Copy helper buttons on setup card
    document.querySelectorAll("[data-copy-text]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        copyText(btn.getAttribute("data-copy-text"));
      });
    });

    // Temp Client ID apply (for testing before pasting into CaiDatChung)
    const applyTempClientBtn = document.getElementById("applyTempClientBtn");
    if (applyTempClientBtn) {
      applyTempClientBtn.addEventListener("click", function () {
        const val = (document.getElementById("tempClientIdInput").value || "").trim();
        if (!val || !val.includes(".apps.googleusercontent.com")) {
          setAuthMessage("err", "Client ID phải có dạng <code>xxxx.apps.googleusercontent.com</code>.");
          return;
        }
        state.oauthClientId = val;
        if (initGoogleTokenClient(val)) {
          document.getElementById("oauthSetupCard").hidden = true;
          document.getElementById("googleSignInWrap").hidden = false;
          setAuthMessage("ok", "Đã nạp Client ID tạm thời — bấm nút bên dưới để đăng nhập Google! (Đừng quên dán vào dòng <code>google_oauth_client_id</code> trong tab <code>CaiDatChung</code> để lưu vĩnh viễn).");
        } else {
          setAuthMessage("err", "Thư viện Google Sign-In chưa tải xong — thử tải lại trang.");
        }
      });
    }

    // Google Sign-In Button
    const signInBtn = document.getElementById("googleSignInBtn");
    if (signInBtn) {
      signInBtn.addEventListener("click", function () {
        if (!state.oauthClientId) {
          setAuthMessage("err", "Chưa có Google OAuth Client ID trong tab <code>CaiDatChung</code>.");
          return;
        }
        if (!state.tokenClient && !initGoogleTokenClient(state.oauthClientId)) {
          setAuthMessage("err", "Thư viện Google Identity Services chưa tải xong — hãy kiểm tra kết nối mạng và tải lại trang.");
          return;
        }
        setAuthMessage("", "Đang mở cửa sổ chọn tài khoản Google...");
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

    const sheetDirectLink = document.getElementById("setupSheetSettingsLink");
    if (sheetDirectLink && state.sheetId) {
      sheetDirectLink.href =
        "https://docs.google.com/spreadsheets/d/" + encodeURIComponent(state.sheetId) + "/edit#gid=101";
    }

    if (!cfg.ok) {
      setAuthMessage("err", "<strong>Không đọc được cấu hình từ Google Sheets:</strong> " + escapeHtml(cfg.error));
      return;
    }

    if (!state.oauthClientId) {
      document.getElementById("oauthSetupCard").hidden = false;
      document.getElementById("googleSignInWrap").hidden = true;
      return;
    }

    document.getElementById("oauthSetupCard").hidden = true;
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
