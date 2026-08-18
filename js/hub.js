/* ================= HUB (YouTube-style video player + playlists) ================= */
const hubStatus = $('hubStatus');
const hubVideo = $('hubVideo');
let hubFiles = [];
let hubCurrent = null;
let hubPlaylists = {};
let hubActivePl = null;   // playlist name currently playing (null = all videos)

function setHubStatus(msg, isErr) {
  if (!hubStatus) return;
  hubStatus.textContent = msg;
  hubStatus.className = 'sites-status' + (isErr ? ' err' : '');
}
function hubFmtSize(n) {
  n = n || 0;
  if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
  if (n < 1073741824) return (n / 1048576).toFixed(1) + ' MB';
  return (n / 1073741824).toFixed(2) + ' GB';
}
function hubStream(f) { return '/api/hub/stream?path=' + encodeURIComponent(f.path); }
function hubDl(f) { return '/api/hub/download?path=' + encodeURIComponent(f.path); }
function hubByPath(p) { return hubFiles.find(f => f.path === p) || null; }

/* ---- queue: all videos, or the active playlist, in order ---- */
function hubQueue() {
  if (hubActivePl && hubPlaylists[hubActivePl]) {
    const pl = hubPlaylists[hubActivePl]
      .map(hubByPath).filter(Boolean);
    return pl;
  }
  return hubFiles;
}

function hubRow(f) {
  const d = document.createElement('div');
  d.className = 'hub-item' + (hubCurrent && hubCurrent.path === f.path ? ' active' : '');
  const ico = document.createElement('span');
  ico.className = 'hub-ico'; ico.textContent = '▶';
  const info = document.createElement('div');
  info.style.minWidth = '0'; info.style.display = 'flex'; info.style.flexDirection = 'column'; info.style.gap = '2px';
  const nm = document.createElement('span');
  nm.className = 'hub-name'; nm.textContent = f.name; nm.title = f.path;
  const meta = document.createElement('span');
  meta.className = 'hub-meta';
  meta.textContent = (f.dir ? f.dir + ' · ' : '') + hubFmtSize(f.size);
  info.append(nm, meta);
  const acts = document.createElement('span');
  acts.className = 'hub-acts';
  const pl = document.createElement('button');
  pl.className = 'btn dim mini'; pl.textContent = '＋'; pl.title = 'add to playlist';
  pl.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const sel = $('hubPlAddSel');
    if (!sel || !sel.value) { setHubStatus('pick a playlist first (PLAYLISTS → choose…)', true); return; }
    hubPlAdd(sel.value, f);
  });
  acts.appendChild(pl);
  const dl = document.createElement('a');
  dl.className = 'btn dim mini'; dl.textContent = '⬇'; dl.title = 'download';
  dl.href = hubDl(f); dl.setAttribute('download', f.name);
  dl.addEventListener('click', (ev) => ev.stopPropagation());
  acts.appendChild(dl);
  const rm = document.createElement('button');
  rm.className = 'btn red mini'; rm.textContent = '🗑'; rm.title = 'delete';
  rm.addEventListener('click', async (ev) => {
    ev.stopPropagation();
    if (!confirm('Delete "' + f.name + '"?')) return;
    try {
      const r = await fetch('/api/hub/delete?path=' + encodeURIComponent(f.path), { method: 'DELETE' });
      const dd = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(dd.error || ('HTTP ' + r.status));
      setHubStatus('✓ deleted ' + dd.deleted);
      if (hubCurrent && hubCurrent.path === f.path) hubPlay(null);
      loadHub();
    } catch (e) { setHubStatus('✗ ' + e.message, true); }
  });
  acts.appendChild(rm);
  d.append(ico, info, acts);
  d.addEventListener('click', (e) => {
    if (e.target.closest('button, a')) return;
    hubPlay(f);
  });
  return d;
}

function hubPlay(f) {
  const wrap = $('hubPlayerWrap');
  if (!f) {
    hubCurrent = null;
    if (hubVideo) hubVideo.pause();
    if (wrap) wrap.style.display = 'none';
    $('hubTitle').textContent = '—';
    $('hubSub').textContent = 'nothing playing — pick a video.';
    renderHub();
    renderHubGrid();
    return;
  }
  hubCurrent = f;
  if (hubVideo) hubVideo.src = hubStream(f);
  if (wrap) wrap.style.display = 'block';
  $('hubTitle').textContent = f.name;
  $('hubSub').textContent = (f.dir ? f.dir + ' · ' : '') + hubFmtSize(f.size) +
    (hubActivePl ? ' · playing playlist "' + hubActivePl + '" — next autoplays' : ' · next autoplays');
  const q = hubQueue();
  const pos = q.findIndex(x => x && x.path === f.path);
  const lbl = $('hubQueueLbl');
  if (lbl) lbl.textContent = pos >= 0 ? (pos + 1) + ' / ' + q.length + (hubActivePl ? ' · ' + hubActivePl : '') : '';
  const p = hubVideo ? hubVideo.play() : null;
  if (p) p.catch(() => setHubStatus('tap play on the player to start', true));
  renderHub();
  renderHubGrid();
}

function hubNext(auto) {
  const q = hubQueue();
  if (!q.length || !hubCurrent) return;
  const pos = q.findIndex(x => x && x.path === hubCurrent.path);
  if (pos < 0 || pos + 1 >= q.length) {
    if (auto !== undefined) { /* end of queue */ return; }
    return;
  }
  hubPlay(q[pos + 1]);
}

function renderHub() {
  const list = $('hubList');
  if (!list) return;
  list.innerHTML = '';
  const q = hubQueue();
  if (!q.length) {
    list.innerHTML = '<div class="empty" style="padding:14px;color:var(--text-dim);font-size:11px">no videos yet — upload some</div>';
    return;
  }
  for (const f of q) list.appendChild(hubRow(f));
}

/* ---- YouTube-style card grid below the watch area ---- */
function hubDur(f) {
  // Best-effort duration from the metadata probe (the <video> element sets
  // data-dur once metadata loads); falls back to a placeholder.
  return f._dur ? hubFmtDur(f._dur) : '';
}
function hubFmtDur(s) {
  if (s == null || !isFinite(s)) return '';
  s = Math.floor(s);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h ? h + ':' + String(m).padStart(2, '0') + ':' + sec : m + ':' + sec;
}
function renderHubGrid() {
  const grid = $('hubGrid');
  if (!grid) return;
  grid.innerHTML = '';
  const cnt = $('hubGridCount');
  if (cnt) cnt.textContent = hubFiles.length + ' video' + (hubFiles.length === 1 ? '' : 's');
  if (!hubFiles.length) {
    grid.innerHTML = '<div class="empty" style="grid-column:1/-1;padding:14px;color:var(--text-dim);font-size:11px">no videos yet — upload some</div>';
    return;
  }
  const io = ('IntersectionObserver' in window) ? new IntersectionObserver((ents) => {
    for (const en of ents) {
      if (!en.isIntersecting) continue;
      const v = en.target.querySelector('video');
      if (v && !v.getAttribute('src')) {
        v.preload = 'metadata';
        v.src = hubStream(en.target.dataset.path);
      }
      io.unobserve(en.target);
    }
  }, { rootMargin: '300px' }) : null;
  for (const f of hubFiles) {
    const card = document.createElement('div');
    card.className = 'hub-card' + (hubCurrent && hubCurrent.path === f.path ? ' active' : '');
    card.title = f.name;
    card.dataset.path = f.path;
    const thumb = document.createElement('div');
    thumb.className = 'thumb';
    // Thumbnail video: lazy — the src is only set when the card scrolls near
    // the viewport, so a big library never hammers the server/tunnel.
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true;
    v.addEventListener('loadedmetadata', () => { if (isFinite(v.duration)) f._dur = v.duration; });
    v.addEventListener('error', () => { v.remove(); thumb.classList.add('no-thumb'); });
    thumb.appendChild(v);
    const badge = document.createElement('span');
    badge.className = 'play-badge'; badge.textContent = '▶';
    thumb.appendChild(badge);
    const meta = document.createElement('div');
    meta.className = 'meta';
    const t = document.createElement('div');
    t.className = 'title'; t.textContent = f.name; t.title = f.path;
    const sub = document.createElement('div');
    sub.className = 'sub';
    sub.textContent = (f.dir ? f.dir + ' · ' : '') + hubFmtSize(f.size) + (f._dur ? ' · ' + hubFmtDur(f._dur) : '');
    meta.append(t, sub);
    card.append(thumb, meta);
    const acts = document.createElement('div');
    acts.className = 'hub-card-acts';
    const dl = document.createElement('a');
    dl.className = 'btn mini dim'; dl.textContent = '⬇'; dl.title = 'download';
    dl.href = hubDl(f); dl.setAttribute('download', f.name);
    dl.addEventListener('click', (ev) => ev.stopPropagation());
    acts.appendChild(dl);
    const pl = document.createElement('button');
    pl.className = 'btn mini dim'; pl.textContent = '＋'; pl.title = 'add to playlist';
    pl.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const sel = $('hubPlAddSel');
      if (!sel || !sel.value) { setHubStatus('pick a playlist first (PLAYLISTS → choose…)', true); return; }
      hubPlAdd(sel.value, f);
    });
    acts.appendChild(pl);
    card.appendChild(acts);
    card.addEventListener('click', () => hubPlay(f));
    grid.appendChild(card);
    if (io) io.observe(card);
  }
}

async function loadHub() {
  const list = $('hubList');
  if (list) list.innerHTML = '<div class="empty" style="padding:14px;color:var(--text-dim);font-size:11px">loading…</div>';
  try {
    const d = await sitesApi('/api/hub/list');
    hubFiles = d.files || [];
    renderHub();
    renderHubGrid();
    setHubStatus('');
  } catch (e) { setHubStatus('✗ ' + e.message, true); }
}

/* ---- playlists ---- */
async function loadHubPlaylists() {
  try {
    const d = await sitesApi('/api/hub/playlists');
    hubPlaylists = d.playlists || {};
    renderHubPl();
  } catch (e) { /* ignore */ }
}
function renderHubPl() {
  const list = $('hubPlList');
  if (!list) return;
  list.innerHTML = '';
  const names = Object.keys(hubPlaylists);
  const sel = $('hubPlAddSel');
  if (sel) {
    sel.innerHTML = '<option value="">choose…</option>';
    for (const n of names) {
      const o = document.createElement('option');
      o.value = n; o.textContent = n;
      sel.appendChild(o);
    }
  }
  if (!names.length) { list.innerHTML = '<span class="hint">none yet — create one with ＋ NEW</span>'; return; }
  for (const name of names) {
    const chip = document.createElement('button');
    chip.className = 'hub-pl-chip' + (hubActivePl === name ? ' active' : '');
    chip.innerHTML = '🎬 <span>' + escapeHtml(name) + '</span><span class="cnt">' + hubPlaylists[name].length + '</span>';
    chip.addEventListener('click', async () => {
      const q = hubPlaylists[name].map(hubByPath).filter(Boolean);
      if (!q.length) { setHubStatus('playlist "' + name + '" is empty', true); return; }
      hubActivePl = (hubActivePl === name) ? null : name;
      if (hubActivePl) {
        renderHub();
        hubPlay(q[0]);
      } else {
        renderHub();
        if (hubCurrent) hubPlay(hubCurrent);
      }
    });
    const x = document.createElement('span');
    x.className = 'x'; x.textContent = '✕'; x.title = 'delete playlist';
    x.addEventListener('click', async (ev) => {
      ev.stopPropagation();
      if (!confirm('Delete playlist "' + name + '"?')) return;
      await fetch('/api/hub/playlists/' + encodeURIComponent(name), { method: 'DELETE' }).catch(() => {});
      if (hubActivePl === name) hubActivePl = null;
      loadHubPlaylists();
      renderHub();
    });
    chip.appendChild(x);
    list.appendChild(chip);
  }
}
async function hubPlAdd(name, f) {
  if (!name || !f) return;
  try {
    const fd = new URLSearchParams({ path: f.path });
    const r = await fetch('/api/hub/playlists/' + encodeURIComponent(name), { method: 'POST', body: fd });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || ('HTTP ' + r.status));
    setHubStatus('✓ added to "' + name + '"');
    loadHubPlaylists();
  } catch (e) { setHubStatus('✗ ' + e.message, true); }
}
async function hubPlNew() {
  const name = prompt('New playlist name:');
  if (!name) return;
  try {
    const r = await fetch('/api/hub/playlists', { method: 'POST', body: new URLSearchParams({ name }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || ('HTTP ' + r.status));
    setHubStatus('✓ playlist "' + name + '" created');
    loadHubPlaylists();
  } catch (e) { setHubStatus('✗ ' + e.message, true); }
}

function hubUpload(files) {
  if (!files || !files.length) return;
  const arr = Array.from(files);
  const fd = new FormData();
  for (const f of arr) fd.append('files', f, f.name);
  setHubStatus('uploading ' + arr.length + ' video(s)…');
  fetch('/api/hub/upload', { method: 'POST', body: fd })
    .then(r => r.json().catch(() => ({})))
    .then(d => {
      if (d.count !== undefined) {
        setHubStatus('✓ uploaded ' + d.count + ' video(s)');
        loadHub();
      } else setHubStatus('✗ upload failed: ' + (d.error || 'unknown'), true);
    })
    .catch(() => setHubStatus('✗ upload request failed', true));
}

function initHubPage() {
  const bind = (id, fn) => { const e = $(id); if (e) e.addEventListener('click', fn); };
  bind('hubUpBtn', () => { const i = $('hubUpInput'); if (i) i.click(); });
  bind('hubRefreshBtn', loadHub);
  bind('hubNextBtn', () => hubNext());
  bind('hubPlNew', hubPlNew);
  bind('hubPlAddBtn', () => {
    const sel = $('hubPlAddSel');
    if (!hubCurrent) { setHubStatus('nothing playing to add', true); return; }
    if (!sel || !sel.value) { setHubStatus('pick a playlist first', true); return; }
    hubPlAdd(sel.value, hubCurrent);
  });
  const upIn = $('hubUpInput');
  if (upIn) upIn.addEventListener('change', () => { hubUpload(upIn.files); upIn.value = ''; });
  const page = $('page-hub');
  if (page) {
    page.addEventListener('dragover', (e) => { e.preventDefault(); page.classList.add('dragging'); });
    page.addEventListener('dragleave', (e) => { if (!page.contains(e.relatedTarget)) page.classList.remove('dragging'); });
    page.addEventListener('drop', (e) => {
      e.preventDefault();
      page.classList.remove('dragging');
      if (e.dataTransfer && e.dataTransfer.files) hubUpload(e.dataTransfer.files);
    });
  }
  if (hubVideo) {
    hubVideo.addEventListener('ended', () => hubNext(true));
  }
}
initHubPage();
loadHub();
loadHubPlaylists();
