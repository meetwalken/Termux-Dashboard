/* =========================================================================
 *  ANDROID DEVICE DASHBOARD — shared helpers (every page)
 * ========================================================================= */
const $ = (id) => document.getElementById(id);
let me = null;    // current username, set by commonBootstrap
let meRole = null; // 'admin' | 'user' | null, set by commonBootstrap

/* ---------- Side nav: open on left-edge hover / toggle, close on leave ---------- */
const navEl = $('sideNav');
const navEdge = $('navEdge');
const navToggle = $('navToggle');
if (navEl && navEdge) {
  navEdge.addEventListener('mouseenter', () => navEl.classList.add('open'));
  navEl.addEventListener('mouseenter', () => navEl.classList.add('open'));
  navEl.addEventListener('mouseleave', () => navEl.classList.remove('open'));
}
if (navEl && navToggle) {
  navToggle.addEventListener('click', () => navEl.classList.toggle('open'));
}

// Mark the current page's nav item active (links are real hrefs now).
(function syncNav() {
  const map = {
    '/': 'dashboard', '/sites': 'static-sites', '/apps': 'apps',
    '/terminal': 'terminal', '/drive': 'drive',
    '/files': 'files', '/music': 'music', '/library': 'library',
    '/gallery': 'gallery', '/hub': 'hub', '/mount': 'mount',
    '/users': 'users', '/settings': 'settings',
  };
  const page = map[location.pathname.replace(/\/+$/, '') || '/'];
  document.querySelectorAll('.nav-item[data-page]').forEach(n =>
    n.classList.toggle('active', n.dataset.page === page));
})();

/* ---------- Small fetch + helpers ---------- */
async function sitesApi(path, opts) {
  const r = await fetch(path, opts);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || ('HTTP ' + r.status));
  return data;
}

async function fetchJSON(url) {
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } catch (e) {
    console.warn('fetch failed', url, e);
    return null;
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}

function fmtSize(n) {
  n = n || 0;
  if (n < 1024) return n + ' B';
  if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
  return (n / 1048576).toFixed(1) + ' MB';
}

function collectDroppedItems(dataTransfer, cb) {
  // Walk DataTransferItems (files AND folders) recursively; folder members
  // keep their relative path so structure is preserved on upload.
  const entries = [];
  for (const it of (dataTransfer.items || [])) {
    const entry = it.webkitGetAsEntry && it.webkitGetAsEntry();
    if (entry) entries.push(entry);
  }
  if (!entries.length) { cb([...dataTransfer.files]); return; }
  const out = [];
  const pending = [];
  function walk(entry, base) {
    if (entry.isFile) {
      pending.push(new Promise((resolve) => {
        entry.file((f) => {
          Object.defineProperty(f, 'webkitRelativePath',
            { value: base ? base + '/' + entry.name : entry.name });
          out.push(f);
          resolve();
        }, () => resolve());
      }));
    } else if (entry.isDirectory) {
      const reader = entry.createReader();
      pending.push(new Promise((resolve) => {
        (function readBatch() {
          reader.readEntries((subs) => {
            if (!subs.length) return resolve();
            subs.forEach(e => walk(e, base ? base + '/' + entry.name : entry.name));
            readBatch();
          }, () => resolve());
        })();
      }));
    }
  }
  entries.forEach(e => walk(e, ''));
  Promise.all(pending).then(() => cb(out));
}

/* ---------- Used-ports summary (fills the hints on sites/apps forms) ---------- */
let usedPorts = new Set(); // live set of in-use port numbers (dashboard + sites + apps)

function isPortUsed(p) { return usedPorts.has(Number(p)); }

// Paint an input red while it holds a number that another service already uses.
function markPortInput(input) {
  if (!input) return;
  const v = parseInt(input.value, 10);
  const conflict = Number.isFinite(v) && v >= 1024 && usedPorts.has(v);
  input.classList.toggle('conflict', conflict);
  input.title = conflict ? 'port ' + v + ' is already in use' : '';
  const hint = input.dataset.portHint ? $(input.dataset.portHint) : null;
  if (hint) {
    hint.textContent = conflict ? '⚠ port ' + v + ' is already in use — pick another' : '';
    hint.classList.toggle('err', conflict);
  }
}

// Watch a port <input> live; hintId = id of a small div under the field.
function watchPortInput(input, hintId) {
  if (!input) return;
  input.dataset.portCheck = '1';
  if (hintId) input.dataset.portHint = hintId;
  input.addEventListener('input', () => markPortInput(input));
  input.addEventListener('change', () => markPortInput(input));
  markPortInput(input);
}

// Re-paint every port input on the page (call after re-rendering cards/forms).
function markUsedPorts() {
  document.querySelectorAll('input[data-port-check]').forEach(markPortInput);
}

async function loadPorts() {
  const body = $('portsBody');
  try {
    const data = await sitesApi('/api/ports');
    const rows = [];
    (data.dashboard || []).forEach(p => rows.push({ service: 'dashboard', name: 'dashboard', port: p, running: true }));
    (data.sites || []).forEach(s => rows.push({ service: 'static site', name: s.name, port: s.port, running: s.running }));
    (data.apps || []).forEach(a => rows.push({ service: 'app', name: a.name, port: a.port, running: a.running }));
    rows.sort((a, b) => a.port - b.port);
    usedPorts = new Set(rows.map(r => Number(r.port)));
    if (body) body.innerHTML = rows.map(r =>
      `<tr><td>${escapeHtml(r.service)}</td><td>${escapeHtml(r.name)}</td>` +
      `<td class="num">${r.port}</td>` +
      `<td>${r.running ? '<span class="ok">running</span>' : '<span class="dim">configured</span>'}</td></tr>`
    ).join('') || '<tr><td colspan="4" class="empty" style="padding:12px">no services yet</td></tr>';
    const summary = rows.map(r => r.port + ' (' + r.name + ')').join(', ');
    const siteHint = $('sitePortsHint'), appHint = $('appPortsHint');
    if (siteHint) siteHint.textContent = summary ? 'used ports: ' + summary : '';
    if (appHint) appHint.textContent = summary ? 'used ports: ' + summary : '';
    markUsedPorts();
  } catch (_) {
    const h = $('sitePortsHint'); if (h) h.textContent = 'ports unavailable';
  }
}

/* ---------- Session: who am I + hide admin-only nav for normal users ---------- */
async function commonBootstrap() {
  const meData = await fetchJSON('/api/me');
  if (meData) {
    me = meData.user || null;
    meRole = meData.role || null;
    const nu = $('navUsers');
    if (nu && meData.role !== 'admin') nu.style.display = 'none';
  }
}
commonBootstrap();

/* ---------- Footer: live uptime / net / load on every page (REST, cheap) ---------- */
function updateFooter(p) {
  if (!p) return;
  const set = (id, v) => {
    const e = $(id);
    if (e && v !== undefined && v !== null) e.textContent = v;
  };
  set('ftUptime', p.uptime);
  set('ftProcs', p.proc_count);
  set('ftNet', p.net && (p.net.domain || p.net.ip));
  set('ftLoad', p.load ? Number(p.load.l1 || 0).toFixed(2) : undefined);
  set('ftDate', (p.ts_full || '').split(' ')[0]);
  window.dispatchEvent(new CustomEvent('devstrip-snapshot', { detail: p }));
}
setInterval(async () => {
  try {
    updateFooter(await (await fetch('/api/snapshot')).json());
  } catch (e) { /* keep last values */ }
}, 5000);

/* ---------- Device info strip on EVERY page (model · battery · storage) ---------- */
// A slim bar injected under the topbar on every page so the phone's
// identity + health are always visible, wherever you are.
let devInfoModel = '';
let devInfoOs = '';
(function initDevStrip() {
  const strip = document.createElement('div');
  strip.className = 'dev-strip';
  strip.id = 'devStrip';
  strip.innerHTML =
    '<span class="ds-chip">📱 <b class="ds-model">device…</b></span>' +
    '<span class="ds-chip">🔋 <b id="dsBatt">--%</b></span>' +
    '<span class="ds-chip">💾 <b id="dsStor">--</b></span>' +
    '<span class="ds-chip">🌐 <b id="dsNet">--</b></span>' +
    '<span class="ds-chip">🕒 <b id="dsUp">--</b></span>';
  const topbar = document.querySelector('.topbar');
  if (topbar && topbar.parentNode) {
    topbar.parentNode.insertBefore(strip, topbar.nextSibling);
  } else {
    document.body.appendChild(strip);
  }
  const set = (id, v) => { const e = $(id); if (e) e.textContent = v; };
  const fmtG = (n) => (n == null || isNaN(n)) ? '--' : Number(n).toFixed(1) + ' GB';
  // one-time model/os from /api/device
  fetchJSON('/api/device').then((d) => {
    if (!d) return;
    devInfoModel = d.host || d.cpu || '';
    devInfoOs = d.os || '';
    const m = document.querySelector('.ds-model');
    if (m) {
      m.textContent = devInfoModel + (devInfoOs ? ' · ' + devInfoOs.split(' ').slice(0, 2).join(' ') : '');
    }
  });
  // live battery + storage + net from the same poll the footer uses
  window.addEventListener('devstrip-snapshot', (ev) => {
    const p = ev.detail;
    if (!p) return;
    const b = p.battery || {};
    if (b.percent != null) set('dsBatt', b.percent + '%' + (b.status ? ' ' + String(b.status).toLowerCase() : ''));
    if (p.storage) set('dsStor', fmtG(p.storage.free_gb) + ' free of ' + fmtG(p.storage.total_gb));
    if (p.net) set('dsNet', p.net.domain || p.net.ip || '--');
    if (p.uptime) set('dsUp', p.uptime);
  });
})();

/* ---------- Tunnel health badge (up/down + round-trip latency) ---------- */
(function initTunnelBadge() {
  const badge = $('tunnelBadge');
  const txt = $('tunnelTxt');
  if (!badge || !txt) return;
  let fails = 0;
  async function ping() {
    const t0 = performance.now();
    try {
      const r = await fetch('/api/tunnel/ping', { cache: 'no-store' });
      if (!r.ok) throw new Error('bad status');
      const ms = Math.max(1, Math.round(performance.now() - t0));
      fails = 0;
      badge.classList.remove('down');
      badge.classList.add('ok');
      txt.textContent = 'TUNNEL: ' + ms + 'ms';
    } catch (_) {
      fails++;
      if (fails >= 2) {
        badge.classList.remove('ok');
        badge.classList.add('down');
        txt.textContent = 'TUNNEL: DOWN';
      }
    }
  }
  ping();
  setInterval(ping, 5000);
})();
