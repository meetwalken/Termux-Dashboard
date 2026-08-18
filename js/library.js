/* ================= LIBRARY (cards: store / display / open in new tab) ================= */
const libStatus = $('libStatus');
let libFiles = [];

function setLibStatus(msg, isErr) {
  if (!libStatus) return;
  libStatus.textContent = msg;
  libStatus.className = 'sites-status' + (isErr ? ' err' : '');
}
function libFmtSize(n) {
  n = n || 0;
  if (n < 1024) return n + ' B';
  if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
  if (n < 1073741824) return (n / 1048576).toFixed(1) + ' MB';
  return (n / 1073741824).toFixed(2) + ' GB';
}
function libApi(path, opts) { return sitesApi(path, opts); }
function libCoverClass(ext) {
  ext = (ext || '').toLowerCase();
  if (ext === 'pdf') return 'pdf';
  if (['txt', 'log', 'json', 'xml', 'py', 'js', 'ts', 'css', 'sh', 'ini', 'conf', 'yaml', 'yml', 'toml'].includes(ext)) return 'txt';
  if (ext === 'md' || ext === 'markdown') return 'md';
  if (ext === 'html' || ext === 'htm') return 'html';
  if (ext === 'csv') return 'csv';
  if (ext === 'docx') return 'docx';
  if (ext === 'xlsx') return 'xlsx';
  if (ext === 'pptx') return 'pptx';
  return 'other';
}
function libCoverIcon(ext) {
  ext = (ext || '').toLowerCase();
  if (ext === 'pdf') return '📕';
  if (ext === 'docx') return '📘';
  if (ext === 'xlsx') return '📗';
  if (ext === 'pptx') return '📙';
  if (ext === 'csv') return '📊';
  if (ext === 'md' || ext === 'markdown') return '📝';
  if (ext === 'html' || ext === 'htm') return '🌐';
  return '📄';
}

function libCard(f) {
  const d = document.createElement('div');
  d.className = 'lib-card';
  d.title = f.name + (f.dir ? '  ·  ' + f.dir : '');
  const cover = document.createElement('div');
  cover.className = 'lib-cover ' + libCoverClass(f.ext);
  cover.textContent = libCoverIcon(f.ext);
  const badge = document.createElement('span');
  badge.className = 'ext-badge';
  badge.textContent = (f.ext || '?').toUpperCase();
  cover.appendChild(badge);
  d.appendChild(cover);
  const act = document.createElement('div');
  act.className = 't-actions';
  const open = document.createElement('button');
  open.className = 'btn mini'; open.textContent = '📖'; open.title = 'open in the reader (new page)';
  open.addEventListener('click', (ev) => {
    ev.stopPropagation();
    libOpenReader(f);
  });
  act.appendChild(open);
  const dl = document.createElement('a');
  dl.className = 'btn dim mini'; dl.textContent = '⬇'; dl.title = 'download';
  dl.href = '/api/library/download?path=' + encodeURIComponent(f.path);
  dl.setAttribute('download', f.name);
  dl.addEventListener('click', (ev) => ev.stopPropagation());
  act.appendChild(dl);
  const rm = document.createElement('button');
  rm.className = 'btn red mini'; rm.textContent = '🗑'; rm.title = 'delete';
  rm.addEventListener('click', async (ev) => {
    ev.stopPropagation();
    if (!confirm('Delete "' + f.name + '"?')) return;
    try {
      const r = await fetch('/api/library/delete?path=' + encodeURIComponent(f.path), { method: 'DELETE' });
      const dd = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(dd.error || ('HTTP ' + r.status));
      setLibStatus('✓ deleted ' + dd.deleted);
      loadLib();
    } catch (e) { setLibStatus('✗ ' + e.message, true); }
  });
  act.appendChild(rm);
  d.appendChild(act);
  const nm = document.createElement('div');
  nm.className = 'lib-name'; nm.textContent = f.name; nm.title = f.name;
  d.appendChild(nm);
  const meta = document.createElement('div');
  meta.className = 'lib-meta';
  meta.textContent = libFmtSize(f.size) + (f.dir ? ' · ' + f.dir : '');
  if (f.match) {
    const m = document.createElement('span');
    m.className = 'match';
    m.textContent = f.match === 'name' ? ' · name ✓' : ' · inside ✓';
    meta.appendChild(m);
  }
  d.appendChild(meta);
  // open the document in its own reader page (new tab) — the library only
  // stores and displays; reading happens in the new page.
  d.addEventListener('click', () => libOpenReader(f));
  return d;
}

function libOpenReader(f) {
  const qs = new URLSearchParams({
    path: f.path,
    name: f.name,
    size: libFmtSize(f.size),
  });
  window.open('/reader?' + qs.toString(), '_blank');
}

function renderLibGrid(files) {
  libFiles = files || [];
  const grid = $('libGrid');
  if (!grid) return;
  grid.innerHTML = '';
  if (!libFiles.length) {
    grid.innerHTML = '<div class="empty" style="grid-column:1/-1;padding:16px;color:var(--text-dim);font-size:11px">no documents yet — upload some</div>';
    return;
  }
  for (const f of libFiles) grid.appendChild(libCard(f));
}

async function loadLib() {
  try {
    const d = await libApi('/api/library/list');
    renderLibGrid(d.files);
    setLibStatus('');
  } catch (e) { setLibStatus('✗ ' + e.message, true); }
}

async function libSearch() {
  const q = ($('libSearch').value || '').trim();
  if (!q) { loadLib(); return; }
  try {
    const d = await libApi('/api/library/search?q=' + encodeURIComponent(q));
    renderLibGrid(d.files);
    setLibStatus(d.files.length ? d.files.length + ' match(es) for "' + q + '"' : 'no matches for "' + q + '"');
  } catch (e) { setLibStatus('✗ ' + e.message, true); }
}

function libUpload(files) {
  if (!files || !files.length) return;
  const arr = Array.from(files);
  const fd = new FormData();
  for (const f of arr) fd.append('files', f, f.name);
  setLibStatus('uploading ' + arr.length + ' document(s)…');
  fetch('/api/library/upload', { method: 'POST', body: fd })
    .then(r => r.json().catch(() => ({})))
    .then(d => {
      if (d.count !== undefined) {
        setLibStatus('✓ uploaded ' + d.count + ' document(s)');
        loadLib();
      } else setLibStatus('✗ upload failed: ' + (d.error || 'unknown'), true);
    })
    .catch(() => setLibStatus('✗ upload request failed', true));
}

function initLibraryPage() {
  const bind = (id, fn) => { const e = $(id); if (e) e.addEventListener('click', fn); };
  bind('libUpBtn', () => { const i = $('libUpInput'); if (i) i.click(); });
  bind('libRefreshBtn', () => { if ($('libSearch').value) $('libSearch').value = ''; loadLib(); });
  const upIn = $('libUpInput');
  if (upIn) upIn.addEventListener('change', () => { libUpload(upIn.files); upIn.value = ''; });
  const search = $('libSearch');
  if (search) {
    let timer = null;
    search.addEventListener('input', () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(libSearch, 350);
    });
    search.addEventListener('keydown', (e) => { if (e.key === 'Enter') libSearch(); });
  }
  const page = $('page-library');
  if (page) {
    page.addEventListener('dragover', (e) => { e.preventDefault(); page.classList.add('dragging'); });
    page.addEventListener('dragleave', (e) => { if (!page.contains(e.relatedTarget)) page.classList.remove('dragging'); });
    page.addEventListener('drop', (e) => {
      e.preventDefault();
      page.classList.remove('dragging');
      if (e.dataTransfer && e.dataTransfer.files) libUpload(e.dataTransfer.files);
    });
  }
}
initLibraryPage();
loadLib();
