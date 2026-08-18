/* ================= GALLERY (images + videos, albums, selection) ================= */
const galStatus = $('galStatus');
let galFiles = [];
let galAlbums = [];
let galAlbum = '';          // '' = all, otherwise album name
let galSelMode = false;
const galSelected = new Set();

function setGalStatus(msg, isErr) {
  if (!galStatus) return;
  galStatus.textContent = msg;
  galStatus.className = 'sites-status' + (isErr ? ' err' : '');
}
function galRaw(f) { return '/api/gallery/raw?path=' + encodeURIComponent(f.path); }
function galDl(f) { return '/api/gallery/download?path=' + encodeURIComponent(f.path); }

/* ---- lightbox (images + videos) ---- */
let galLb = null;
function galEnsureLb() {
  if (galLb) return;
  galLb = document.createElement('div');
  galLb.className = 'media-lb';
  galLb.innerHTML =
    '<button class="lb-close" type="button" title="close">✕</button>' +
    '<button class="lb-prev" type="button" title="previous">‹</button>' +
    '<button class="lb-next" type="button" title="next">›</button>' +
    '<div class="lb-stage"></div>' +
    '<div class="lb-cap"></div>';
  document.body.appendChild(galLb);
  galLb.addEventListener('click', (e) => {
    if (e.target === galLb || e.target.classList.contains('lb-close')) galLbClose();
    else if (e.target.classList.contains('lb-prev')) galLbStep(-1);
    else if (e.target.classList.contains('lb-next')) galLbStep(1);
  });
  document.addEventListener('keydown', (e) => {
    if (!galLb.classList.contains('on')) return;
    if (e.key === 'Escape') galLbClose();
    else if (e.key === 'ArrowLeft') galLbStep(-1);
    else if (e.key === 'ArrowRight') galLbStep(1);
  });
}
function galLbRender(idx) {
  const f = galFiles[idx];
  if (!f) return;
  const stage = galLb.querySelector('.lb-stage');
  stage.innerHTML = '';
  let node;
  if (f.is_video) {
    node = document.createElement('video');
    node.src = galRaw(f); node.controls = true; node.autoplay = true;
  } else {
    node = document.createElement('img');
    node.src = galRaw(f);
  }
  stage.appendChild(node);
  galLb.querySelector('.lb-cap').textContent =
    (galFiles.length > 1 ? (idx + 1) + ' / ' + galFiles.length + ' — ' : '') + f.name;
  const p = galLb.querySelector('.lb-prev'), n = galLb.querySelector('.lb-next');
  p.style.visibility = galFiles.length > 1 ? 'visible' : 'hidden';
  n.style.visibility = galFiles.length > 1 ? 'visible' : 'hidden';
}
let galLbIdx = 0;
function galLbOpen(idx) {
  galEnsureLb();
  galLbIdx = idx;
  galLb.classList.add('on');
  galLbRender(idx);
}
function galLbClose() {
  if (!galLb) return;
  galLb.classList.remove('on');
  galLb.querySelector('.lb-stage').innerHTML = '';
}
function galLbStep(d) {
  if (!galFiles.length) return;
  galLbIdx = (galLbIdx + d + galFiles.length) % galFiles.length;
  galLbRender(galLbIdx);
}

function galTile(f, i) {
  const d = document.createElement('div');
  d.className = 'gal-tile' + (galSelected.has(f.path) ? ' selected' : '');
  d.title = f.name + (f.dir ? '  ·  ' + f.dir : '');
  const media = f.is_video ? document.createElement('video') : document.createElement('img');
  media.loading = 'lazy';
  if (f.is_video) { media.preload = 'metadata'; media.muted = true; }
  media.src = galRaw(f);
  d.appendChild(media);
  if (f.is_video) {
    const vb = document.createElement('span');
    vb.className = 'gal-badge-vid'; vb.textContent = '▶ VIDEO';
    d.appendChild(vb);
  }
  const check = document.createElement('span');
  check.className = 'gal-check'; check.textContent = '✓';
  check.title = 'toggle selection';
  check.addEventListener('click', (ev) => {
    ev.stopPropagation();
    toggleSel(f.path);
  });
  d.appendChild(check);
  const act = document.createElement('div');
  act.className = 't-actions';
  const dl = document.createElement('a');
  dl.className = 'btn mini'; dl.textContent = '⬇'; dl.title = 'download';
  dl.href = galDl(f); dl.setAttribute('download', f.name);
  act.appendChild(dl);
  const rm = document.createElement('button');
  rm.className = 'btn red mini'; rm.textContent = '🗑'; rm.title = 'delete';
  rm.addEventListener('click', async () => {
    if (!confirm('Delete "' + f.name + '"?')) return;
    try {
      const r = await fetch('/api/gallery/delete?path=' + encodeURIComponent(f.path), { method: 'DELETE' });
      const dd = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(dd.error || ('HTTP ' + r.status));
      setGalStatus('✓ deleted ' + (dd.count || 1) + ' item(s)');
      loadGal();
    } catch (e) { setGalStatus('✗ ' + e.message, true); }
  });
  act.appendChild(rm);
  d.appendChild(act);
  const nm = document.createElement('div');
  nm.className = 'gal-name'; nm.textContent = f.name; nm.title = f.name;
  d.appendChild(nm);
  d.addEventListener('click', (e) => {
    if (e.target.closest('a, button, .gal-check')) return;
    if (galSelMode) { toggleSel(f.path); return; }
    galLbOpen(i);
  });
  return d;
}

function toggleSel(path) {
  if (galSelected.has(path)) galSelected.delete(path); else galSelected.add(path);
  renderGalTiles();
  updateSelBar();
}
function updateSelBar() {
  const bar = $('galToolbar');
  if (!bar) return;
  // Toolbar appears as soon as selection mode is ON (so SELECT ALL is
  // reachable immediately), and stays while items are checked.
  bar.classList.toggle('on', galSelMode);
  const c = $('galSelCount');
  if (c) c.textContent = galSelected.size + ' selected';
}
function renderGalAlbums() {
  const box = $('galAlbums');
  if (!box) return;
  box.innerHTML = '';
  const all = document.createElement('button');
  all.className = 'gal-album' + (galAlbum === '' ? ' active' : '');
  all.innerHTML = '🗂 ALL <span class="cnt">' + galFiles.length + '</span>';
  all.addEventListener('click', () => { galAlbum = ''; galSelected.clear(); loadGal(); });
  box.appendChild(all);
  for (const a of galAlbums) {
    const b = document.createElement('button');
    b.className = 'gal-album' + (galAlbum === a.name ? ' active' : '');
    b.innerHTML = '📁 <span>' + escapeHtml(a.name) + '</span><span class="cnt">' + a.count + '</span>';
    b.addEventListener('click', () => { galAlbum = a.name; galSelected.clear(); loadGal(); });
    box.appendChild(b);
  }
  const add = document.createElement('button');
  add.className = 'gal-album'; add.textContent = '＋ NEW ALBUM';
  add.addEventListener('click', async () => {
    const name = prompt('New album name:');
    if (!name) return;
    try {
      const r = await fetch('/api/gallery/album', { method: 'POST', body: new URLSearchParams({ name }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || ('HTTP ' + r.status));
      galAlbum = name;
      setGalStatus('✓ album "' + name + '" created');
      loadGal();
    } catch (e) { setGalStatus('✗ ' + e.message, true); }
  });
  box.appendChild(add);
  // move-to-album options
  const mv = $('galMoveSel');
  if (mv) {
    mv.innerHTML = '<option value="">— move to album —</option>';
    for (const a of galAlbums) {
      const o = document.createElement('option');
      o.value = a.name; o.textContent = a.name;
      mv.appendChild(o);
    }
    const root = document.createElement('option');
    root.value = '__root__'; root.textContent = '(root)';
    mv.appendChild(root);
  }
}
function renderGalTiles() {
  const grid = $('galGrid');
  if (!grid) return;
  grid.innerHTML = '';
  if (!galFiles.length) {
    grid.innerHTML = '<div class="empty" style="grid-column:1/-1;padding:16px;color:var(--text-dim);font-size:11px">' +
      (galAlbum ? 'this album is empty' : 'no media yet — upload some') + '</div>';
    return;
  }
  galFiles.forEach((f, i) => grid.appendChild(galTile(f, i)));
}

async function loadGal() {
  const grid = $('galGrid');
  if (!grid) return;
  grid.innerHTML = '<div class="empty" style="grid-column:1/-1;padding:16px;color:var(--text-dim);font-size:11px">loading…</div>';
  try {
    const d = await sitesApi('/api/gallery/list');
    galAlbums = d.albums || [];
    galFiles = (d.files || []).filter(f => !galAlbum || f.dir === galAlbum);
    renderGalAlbums();
    renderGalTiles();
    updateSelBar();
    setGalStatus('');
  } catch (e) { setGalStatus('✗ ' + e.message, true); }
}

function galUpload(files) {
  if (!files || !files.length) return;
  const arr = Array.from(files);
  const fd = new FormData();
  for (const f of arr) fd.append('files', f, f.name);
  if (galAlbum) fd.append('album', galAlbum);
  setGalStatus('uploading ' + arr.length + ' item(s)…');
  fetch('/api/gallery/upload', { method: 'POST', body: fd })
    .then(r => r.json().catch(() => ({})))
    .then(d => {
      if (d.count !== undefined) {
        setGalStatus('✓ uploaded ' + d.count + ' item(s)' + (d.album ? ' to album "' + d.album + '"' : ''));
        loadGal();
      } else setGalStatus('✗ upload failed: ' + (d.error || 'unknown'), true);
    })
    .catch(() => setGalStatus('✗ upload request failed', true));
}

/* ---- selection actions ---- */
function selAll() {
  galSelected.clear();
  for (const f of galFiles) galSelected.add(f.path);
  renderGalTiles();
  updateSelBar();
}
function selNone() {
  galSelected.clear();
  renderGalTiles();
  updateSelBar();
}
function selDownload() {
  for (const f of galFiles) {
    if (galSelected.has(f.path)) {
      const a = document.createElement('a');
      a.href = galDl(f); a.setAttribute('download', f.name);
      document.body.appendChild(a); a.click(); a.remove();
    }
  }
}
async function selDelete() {
  if (!galSelected.size) return;
  if (!confirm('Delete ' + galSelected.size + ' selected item(s)? This cannot be undone.')) return;
  try {
    const qs = Array.from(galSelected).map(p => 'path=' + encodeURIComponent(p)).join('&');
    const r = await fetch('/api/gallery/delete?' + qs, { method: 'DELETE' });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || ('HTTP ' + r.status));
    setGalStatus('✓ deleted ' + (d.count || 0) + ' item(s)');
    galSelected.clear();
    loadGal();
  } catch (e) { setGalStatus('✗ ' + e.message, true); }
}
async function selMove() {
  const mv = $('galMoveSel');
  if (!mv || !mv.value || !galSelected.size) return;
  const album = mv.value === '__root__' ? '' : mv.value;
  const fd = new URLSearchParams();
  for (const p of galSelected) fd.append('paths', p);
  fd.append('album', album);
  try {
    const r = await fetch('/api/gallery/move', { method: 'POST', body: fd });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || ('HTTP ' + r.status));
    setGalStatus('✓ moved ' + d.moved + ' item(s)');
    galSelected.clear();
    loadGal();
  } catch (e) { setGalStatus('✗ ' + e.message, true); }
}

function initGalleryPage() {
  const bind = (id, fn) => { const e = $(id); if (e) e.addEventListener('click', fn); };
  bind('galUpBtn', () => { const i = $('galUpInput'); if (i) i.click(); });
  bind('galRefreshBtn', loadGal);
  bind('galSelectBtn', () => {
    galSelMode = !galSelMode;
    $('galSelectBtn').classList.toggle('active', galSelMode);
    if (!galSelMode) galSelected.clear();
    renderGalTiles();
    updateSelBar();
  });
  bind('galSelAll', selAll);
  bind('galSelNone', selNone);
  bind('galSelDl', selDownload);
  bind('galSelDel', selDelete);
  bind('galSelMove', selMove);
  const mv = $('galMoveSel');
  if (mv) mv.addEventListener('change', selMove);
  const upIn = $('galUpInput');
  if (upIn) upIn.addEventListener('change', () => { galUpload(upIn.files); upIn.value = ''; });
  const page = $('page-gallery');
  if (page) {
    page.addEventListener('dragover', (e) => { e.preventDefault(); page.classList.add('dragging'); });
    page.addEventListener('dragleave', (e) => { if (!page.contains(e.relatedTarget)) page.classList.remove('dragging'); });
    page.addEventListener('drop', (e) => {
      e.preventDefault();
      page.classList.remove('dragging');
      if (e.dataTransfer && e.dataTransfer.files) galUpload(e.dataTransfer.files);
    });
  }
}
initGalleryPage();
loadGal();
