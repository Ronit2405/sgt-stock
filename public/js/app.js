// ══════════════════════════════════════════════════════
//  public/js/app.js  — SGT Stock Management v4
//  Frontend data layer — talks to /api/data (Neon PostgreSQL)
//  No Firebase. No localStorage. Pure REST API calls.
// ══════════════════════════════════════════════════════

// ── API base URL ──
// When running on Vercel, API is at /api/data (same domain)
// When running locally with "vercel dev", it's also /api/data
const API = "/api/data";

// ── In-memory data cache (loaded fresh on each page) ──
let data = { varieties: [], sizes: [], transactions: [], openingStock: [] };

// ═══════════════════════════════════════════════════
//  API FUNCTIONS — All talk to /api/data
// ═══════════════════════════════════════════════════

// Load all data from PostgreSQL
async function loadAllData() {
  try {
    const res = await fetch(API + "?action=load");
    if (!res.ok) throw new Error("HTTP " + res.status);
    const d = await res.json();
    data.varieties    = d.varieties    || [];
    data.sizes        = d.sizes        || [];
    data.transactions = d.transactions || [];
    data.openingStock = d.openingStock || [];
    return true;
  } catch (e) {
    console.error("loadAllData failed:", e);
    return false;
  }
}

// Generic POST to /api/data
async function apiPost(body) {
  const res = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error("API error " + res.status + ": " + text);
  }
  return res.json();
}

// ── Variety API calls ──
async function apiAddVariety(name, desc) {
  return apiPost({ action: "add_variety", name, desc });
}
async function apiDeleteVariety(id) {
  return apiPost({ action: "delete_variety", id });
}

// ── Size API calls ──
async function apiAddSize(varietyId, name, piecesPerBox, litersPerPiece) {
  return apiPost({ action: "add_size", varietyId, name, piecesPerBox: Number(piecesPerBox), litersPerPiece: Number(litersPerPiece) });
}
async function apiUpdateSize(id, varietyId, name, piecesPerBox, litersPerPiece) {
  return apiPost({ action: "update_size", id, varietyId, name, piecesPerBox: Number(piecesPerBox), litersPerPiece: Number(litersPerPiece) });
}
async function apiDeleteSize(id) {
  return apiPost({ action: "delete_size", id });
}

// ── Transaction API calls ──
async function apiAddTransaction(tx) {
  return apiPost({ action: "add_transaction", ...tx });
}
async function apiDeleteTransaction(id) {
  return apiPost({ action: "delete_transaction", id });
}

// ── Opening Stock API calls ──
async function apiSetOpeningStock(varietyId, sizeId, boxes, date) {
  return apiPost({ action: "set_opening_stock", varietyId, sizeId, boxes: Number(boxes), date });
}

// ── Date-range delete ──
async function apiDeleteRange(from, to, varietyId, type) {
  return apiPost({ action: "delete_range", from, to, varietyId: varietyId||null, type: type||null });
}

// ── Preview date-range delete (count only, no delete) ──
function previewDeleteRange(from, to, varietyId, type) {
  return data.transactions.filter(t => {
    if (t.date < from || t.date > to) return false;
    if (varietyId && t.varietyId !== varietyId) return false;
    if (type      && t.type      !== type)      return false;
    return true;
  });
}

// ═══════════════════════════════════════════════════
//  CALCULATION HELPERS
// ═══════════════════════════════════════════════════

const uid     = () => Math.random().toString(36).substr(2,9) + Date.now().toString(36);
const fmtDate = d => { if(!d) return "—"; const p = d.split("-"); return `${p[2]}-${p[1]}-${p[0]}`; };

function getVariety(id) { return data.varieties.find(v => v.id === id) || { name: "Unknown" }; }
function getSize(id)    { return data.sizes.find(s => s.id === id)    || { name: "Unknown", piecesPerBox: 0, litersPerPiece: 0 }; }

function getStock(varietyId, sizeId) {
  let boxes = 0;
  const os = data.openingStock.find(o => o.varietyId === varietyId && o.sizeId === sizeId);
  if (os) boxes += Number(os.boxes) || 0;
  data.transactions.forEach(t => {
    if (t.varietyId === varietyId && t.sizeId === sizeId)
      boxes += t.type === "in" ? Number(t.boxes) || 0 : -(Number(t.boxes) || 0);
  });
  return boxes;
}

function getLiters(varietyId, sizeId) {
  const s     = getSize(sizeId);
  const boxes = Math.max(0, getStock(varietyId, sizeId));
  return boxes * (Number(s.piecesPerBox) || 0) * (parseFloat(s.litersPerPiece) || 0);
}

function getVarietyLiters(varietyId) {
  return data.sizes
    .filter(s => s.varietyId === varietyId)
    .reduce((sum, s) => sum + getLiters(varietyId, s.id), 0);
}

function getTotalLiters() {
  return data.varieties.reduce((sum, v) => sum + getVarietyLiters(v.id), 0);
}

// ═══════════════════════════════════════════════════
//  UI HELPERS (shared across all pages)
// ═══════════════════════════════════════════════════

function toast(title, msg, type = "success") {
  const c = document.getElementById("toast");
  if (!c) return;
  const el = document.createElement("div");
  el.className = "toast-item" + (type === "error" ? " error" : "");
  el.innerHTML = `<div class="toast-title">${type === "success" ? "✅" : "❌"} ${title}</div><div class="toast-msg">${msg}</div>`;
  c.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity .4s";
    setTimeout(() => el.remove(), 400);
  }, 3500);
}

function openModal(id)  { document.getElementById(id).classList.add("open"); }
function closeModal(id) { document.getElementById(id).classList.remove("open"); }

function showConfirm(title, msg, cb) {
  document.getElementById("confirmTitle").textContent = title;
  document.getElementById("confirmMsg").textContent   = msg;
  const btn = document.getElementById("confirmBtn");
  const nb  = btn.cloneNode(true);
  btn.parentNode.replaceChild(nb, btn);
  nb.onclick = () => { closeModal("confirmModal"); cb(); };
  openModal("confirmModal");
}

function toggleSidebar() {
  document.getElementById("sidebar").classList.toggle("open");
  document.getElementById("sideOverlay").classList.toggle("open");
}
function closeSidebar() {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("sideOverlay").classList.remove("open");
}

function updateClock() {
  const el = document.getElementById("liveClock");
  if (!el) return;
  const n = new Date();
  el.textContent =
    n.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) +
    "  " +
    n.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}
setInterval(updateClock, 1000);
updateClock();

function updateTicker() {
  const el = document.getElementById("tickerTrack");
  if (!el) return;
  let items = "";
  data.varieties.forEach(v => {
    data.sizes.filter(s => s.varietyId === v.id).forEach(s => {
      const st = Math.max(0, getStock(v.id, s.id));
      const lt = getLiters(v.id, s.id).toFixed(1);
      items += `<span class="ticker-item">${v.name} [${s.name}] — <span>${st} boxes | ${lt}L</span></span>`;
    });
  });
  if (!items) items = `<span class="ticker-item">No stock data yet — add varieties and sizes to begin</span>`;
  el.innerHTML = items + items;
}

// ═══════════════════════════════════════════════════
//  SHARED HTML TEMPLATES
// ═══════════════════════════════════════════════════

const CONFIRM_MODAL_HTML = `
<div class="modal-overlay" id="confirmModal">
  <div class="modal" style="max-width:380px">
    <div class="modal-head" style="background:linear-gradient(135deg,#4a1a1a,#2e0f0f);border-color:rgba(231,76,60,.4)">
      <span class="modal-title" style="color:var(--red)" id="confirmTitle">Confirm Delete</span>
      <button class="modal-close" onclick="closeModal('confirmModal')">✕</button>
    </div>
    <div class="modal-body" style="text-align:center">
      <div style="font-size:44px;margin-bottom:12px">🗑️</div>
      <div id="confirmMsg" style="font-size:14px;color:var(--text);margin-bottom:6px;font-weight:600"></div>
      <div style="font-size:11px;color:var(--text2);font-family:var(--mono);margin-bottom:18px">This action cannot be undone.</div>
      <div style="display:flex;gap:10px;justify-content:center">
        <button class="btn" style="background:var(--input);border-color:var(--border2);color:var(--text2)" onclick="closeModal('confirmModal')">Cancel — Keep it</button>
        <button class="btn btn-danger" id="confirmBtn">Yes, Delete</button>
      </div>
    </div>
  </div>
</div>`;

function buildShell(active) {
  const nav = (page, label, file) =>
    `<a class="nav-item${active === page ? " active" : ""}" href="${file}">${label}</a>`;

  return `
<div id="topbar">
  <div class="logo-area">
    <button id="menuBtn" onclick="toggleSidebar()">☰</button>
    <div class="logo-box">SGT</div>
    <div>
      <div class="logo-text">SGT</div>
      <div class="logo-sub">STOCK MANAGEMENT</div>
    </div>
  </div>
  <div class="topbar-right">
    <span class="sync-dot" id="syncDot" title="Database connection status"></span>
    <div class="date-chip" id="liveClock"></div>
  </div>
</div>

<div id="sideOverlay" onclick="closeSidebar()"></div>

<div id="shell">
  <div id="sidebar">
    <div class="nav-section-label">Main Menu</div>
    ${nav("dashboard",  "Dashboard",       "dashboard.html")}
    ${nav("stockentry", "Stock Entry",     "stockentry.html")}
    ${nav("log",        "Transaction Log", "log.html")}
    <div class="nav-divider"></div>
    <div class="nav-section-label">Master Data</div>
    ${nav("varieties",  "Varieties",       "varieties.html")}
    ${nav("sizes",      "Sizes & Boxes",   "sizes.html")}
    <div class="nav-divider"></div>
    <div class="nav-section-label">Reports</div>
    ${nav("summary",    "Stock Summary",   "summary.html")}
    ${nav("liters",     "Liter Report",    "liters.html")}
    <div class="nav-divider"></div>
    <div class="nav-section-label">Maintenance</div>
    ${nav("cleanup",    "Clean Old Data",  "cleanup.html")}
    <div class="sidebar-footer">
      <div class="version-tag">SGT v4.0 • Neon PostgreSQL</div>
    </div>
  </div>
  <div id="main">
    <div class="ticker-wrap">
      <div class="ticker-label">LIVE STOCK</div>
      <div class="ticker-track" id="tickerTrack"></div>
    </div>`;
  // Each page closes with: </div></div>  (closes #main and #shell)
}
