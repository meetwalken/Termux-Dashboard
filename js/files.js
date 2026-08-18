/* ================= FILESYSTEM PAGES (DRIVE = shared storage, FILES = Termux home) ================= */
const FS_IMG_EXTS = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'avif'];
const FS_VID_EXTS = ['mp4', 'webm', 'ogv', 'mov', 'm4v'];
const FS_AUD_EXTS = ['mp3', 'm4a', 'aac', 'ogg', 'oga', 'opus', 'flac', 'wav'];
function fsExt(name) {
  return name.includes('.') ? name.split('.').pop().toLowerCase() : '';
}
function fsKind(e) {
  if (e.type === 'dir') return 'dir';
  const x = fsExt(e.name);
  if (FS_IMG_EXTS.includes(x)) return 'img';
  if (FS_VID_EXTS.includes(x)) return 'vid';
  if (FS_AUD_EXTS.includes(x)) return 'aud';
  return 'file';
}

/* ---------- shared media lightbox (images / videos / audio) ---------- */
function makeLightbox() {
  let el = null, media = [], idx = 0, kindOf = null, mediaUrl = null;
  function ensure() {
    if (el) return;
    el = document.createElement('div');
    el.className = 'media-lb';
    el.innerHTML =
      '<button class="lb-close" type="button" title="close">✕</button>' +
      '<button class="lb-prev" type="button" title="previous">‹</button>' +
      '<button class="lb-next" type="button" title="next">›</button>' +
      '<div class="lb-stage"></div>' +
      '<div class="lb-cap"></div>';
    document.body.appendChild(el);
    el.addEventListener('click', (e) => {
      if (e.target === el || e.target.classList.contains('lb-close')) close();
      else if (e.target.classList.contains('lb-prev')) step(-1);
      else if (e.target.classList.contains('lb-next')) step(1);
    });
    document.addEventListener('keydown', (e) => {
      if (!el.classList.contains('on')) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
    });
  }
  function render() {
    if (!el || !media.length) return;
    const stage = el.querySelector('.lb-stage');
    stage.innerHTML = '';
    const e = media[idx];
    const k = kindOf(e);
    let node;
    if (k === 'img') {
      node = document.createElement('img');
      node.src = mediaUrl(e);
    } else if (k === 'vid') {
      node = document.createElement('video');
      node.src = mediaUrl(e); node.controls = true; node.autoplay = true;
    } else {
      node = document.createElement('audio');
      node.src = mediaUrl(e); node.controls = true; node.autoplay = true;
    }
    stage.appendChild(node);
    const cap = el.querySelector('.lb-cap');
    if (cap) cap.textContent = media.length > 1 ? (idx + 1) + ' / ' + media.length + ' — ' + e.name : e.name;
    const p = el.querySelector('.lb-prev'), n = el.querySelector('.lb-next');
    if (p) p.style.visibility = media.length > 1 ? 'visible' : 'hidden';
    if (n) n.style.visibility = media.length > 1 ? 'visible' : 'hidden';
  }
  function step(d) {
    if (!media.length) return;
    idx = (idx + d + media.length) % media.length;
    render();
  }
  function open(list, i, k, u) {
    media = list; idx = i; kindOf = k; mediaUrl = u;
    ensure();
    el.classList.add('on');
    render();
  }
  function close() {
    if (!el) return;
    el.classList.remove('on');
    const st = el.querySelector('.lb-stage');
    if (st) st.innerHTML = '';
    media = [];
  }
  return { open, close };
}
const fsLightbox = makeLightbox();

function makeFsPage(scope, ids) {
  const st = { cwd: '', parent: null, view: 'list', entries: [], media: [] };
  const el = (k) => document.getElementById(ids[k]);
  const setStatus = (msg, isErr) => {
    const s = el('status');
    if (s) { s.textContent = msg; s.className = 'sites-status' + (isErr ? ' err' : ''); }
  };
  const fmtSize = (n) => {
    n = n || 0;
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    if (n < 1073741824) return (n / 1048576).toFixed(1) + ' MB';
    return (n / 1073741824).toFixed(2) + ' GB';
  };
  const fmtTime = (t) => {
    if (!t) return '—';
    const d = new Date(t * 1000);
    const p = (x) => String(x).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  };
  const mediaUrl = (e) => '/api/fs/' + scope + '/download?path=' + encodeURIComponent(e.path);
  const crumbBtn = (path, label) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.title = path;
    b.addEventListener('click', () => { st.cwd = path; load(); });
    return b;
  };
  const crumbs = (path) => {
    const parts = path.split('/').filter(Boolean);
    const nodes = [crumbBtn('/', scope === 'drive' ? 'STORAGE' : 'HOME')];
    let acc = '';
    for (const p of parts) {
      acc += '/' + p;
      nodes.push(Object.assign(document.createElement('span'), { className: 'sep', textContent: '/' }));
      nodes.push(crumbBtn(acc, p));
    }
    return nodes;
  };
  const makeActionBtns = (e) => {
    const actTd = document.createElement('td');
    actTd.style.textAlign = 'right';
    actTd.style.whiteSpace = 'nowrap';
    const isDir = e.type === 'dir';
    const dl = document.createElement('button');
    dl.className = 'btn mini' + (isDir ? ' dim' : '');
    dl.textContent = isDir ? '⬇ ZIP' : '⬇ DOWNLOAD';
    dl.title = isDir ? 'download this folder as a .zip' : 'download this file';
    dl.addEventListener('click', () => {
      window.location = '/api/fs/' + scope + '/download?path=' + encodeURIComponent(e.path);
    });
    actTd.appendChild(dl);
    const rn = document.createElement('button');
    rn.className = 'btn dim mini'; rn.textContent = '✎'; rn.title = 'rename';
    rn.addEventListener('click', async () => {
      const name = prompt('Rename "' + e.name + '" to:', e.name);
      if (!name || name === e.name) return;
      try {
        const fd = new URLSearchParams({ path: e.path, name });
        const r = await fetch('/api/fs/' + scope + '/rename', { method: 'POST', body: fd });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || ('HTTP ' + r.status));
        load();
      } catch (err) { setStatus('✗ rename failed: ' + err.message, true); }
    });
    actTd.appendChild(rn);
    const rm = document.createElement('button');
    rm.className = 'btn red mini'; rm.textContent = '🗑'; rm.title = 'delete';
    rm.addEventListener('click', async () => {
      if (!confirm('Delete "' + e.name + '"' + (isDir ? ' and everything inside it' : '') + '? This cannot be undone.')) return;
      try {
        const r = await fetch('/api/fs/' + scope + '/delete?path=' + encodeURIComponent(e.path), { method: 'DELETE' });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || ('HTTP ' + r.status));
        load();
      } catch (err) { setStatus('✗ delete failed: ' + err.message, true); }
    });
    actTd.appendChild(rm);
    return actTd;
  };
  const row = (e) => {
    const tr = document.createElement('tr');
    const isDir = e.type === 'dir';
    const nameTd = document.createElement('td');
    nameTd.className = 'name-cell';
    const ico = document.createElement('span');
    ico.className = 'drive-ico ' + (isDir ? 'dir' : 'file');
    ico.textContent = isDir ? '📁' : '📄';
    const fname = document.createElement('span');
    fname.className = 'drive-fname';
    fname.textContent = e.name;
    nameTd.append(ico, fname);
    if (isDir) {
      nameTd.title = 'open folder';
      nameTd.addEventListener('click', () => { st.cwd = e.path; load(); });
    }
    const typeTd = document.createElement('td');
    typeTd.textContent = isDir ? 'DIR' : (e.name.includes('.') ? e.name.split('.').pop().toUpperCase().slice(0, 8) : 'FILE');
    const sizeTd = document.createElement('td');
    // dirs now carry a (possibly capped) recursive size from the backend
    sizeTd.textContent = (e.size === null || e.size === undefined) ? '—' : fmtSize(e.size) + (isDir && e.size ? ' *' : '');
    sizeTd.title = isDir ? 'total size of everything inside this folder' : '';
    const timeTd = document.createElement('td');
    timeTd.textContent = fmtTime(e.mtime);
    tr.append(nameTd, typeTd, sizeTd, timeTd, makeActionBtns(e));
    return tr;
  };
  const tile = (e) => {
    const k = fsKind(e);
    const d = document.createElement('div');
    d.className = 'fs-tile ' + k;
    d.title = e.name;
    const thumb = document.createElement('div');
    thumb.className = 't-thumb';
    if (k === 'img') {
      const im = document.createElement('img');
      im.loading = 'lazy'; im.alt = '';
      im.src = mediaUrl(e);
      im.addEventListener('error', () => { im.remove(); thumb.textContent = '🖼'; thumb.classList.add('ico'); });
      thumb.appendChild(im);
    } else if (k === 'vid') {
      const v = document.createElement('video');
      v.preload = 'metadata'; v.muted = true;
      v.src = mediaUrl(e);
      v.addEventListener('error', () => { v.remove(); thumb.textContent = '🎬'; thumb.classList.add('ico'); });
      thumb.appendChild(v);
      const badge = document.createElement('span');
      badge.className = 't-play'; badge.textContent = '▶';
      thumb.appendChild(badge);
    } else if (k === 'aud') {
      thumb.textContent = '🎵'; thumb.classList.add('ico');
    } else if (k === 'dir') {
      thumb.textContent = '📁'; thumb.classList.add('ico', 'dir');
    } else {
      thumb.textContent = '📄'; thumb.classList.add('ico');
    }
    d.appendChild(thumb);
    const nm = document.createElement('div');
    nm.className = 't-name'; nm.textContent = e.name; nm.title = e.name;
    d.appendChild(nm);
    const sz = document.createElement('div');
    sz.className = 't-size';
    sz.textContent = (e.size === null || e.size === undefined) ? '—' : fmtSize(e.size) + (e.type === 'dir' && e.size ? ' total' : '');
    d.appendChild(sz);
    const act = document.createElement('div');
    act.className = 't-actions';
    const mini = (txt, cls, title, fn) => {
      const b = document.createElement('button');
      b.className = 'btn mini ' + (cls || 'dim');
      b.textContent = txt; b.title = title;
      b.addEventListener('click', (ev) => { ev.stopPropagation(); fn(); });
      act.appendChild(b);
    };
    mini(k === 'dir' ? '⬇ ZIP' : '⬇', '', 'download', () => {
      window.location = '/api/fs/' + scope + '/download?path=' + encodeURIComponent(e.path);
    });
    mini('✎', 'dim', 'rename', async () => {
      const name = prompt('Rename "' + e.name + '" to:', e.name);
      if (!name || name === e.name) return;
      try {
        const fd = new URLSearchParams({ path: e.path, name });
        const r = await fetch('/api/fs/' + scope + '/rename', { method: 'POST', body: fd });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || ('HTTP ' + r.status));
        load();
      } catch (err) { setStatus('✗ rename failed: ' + err.message, true); }
    });
    mini('🗑', 'red', 'delete', async () => {
      if (!confirm('Delete "' + e.name + '"' + (e.type === 'dir' ? ' and everything inside it' : '') + '? This cannot be undone.')) return;
      try {
        const r = await fetch('/api/fs/' + scope + '/delete?path=' + encodeURIComponent(e.path), { method: 'DELETE' });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || ('HTTP ' + r.status));
        load();
      } catch (err) { setStatus('✗ delete failed: ' + err.message, true); }
    });
    d.appendChild(act);
    d.addEventListener('click', () => {
      if (k === 'dir') { st.cwd = e.path; load(); }
      else if (k === 'img' || k === 'vid' || k === 'aud') {
        fsLightbox.open(st.media, st.media.indexOf(e), fsKind, mediaUrl);
      }
    });
    return d;
  };
  function render() {
    const body = el('body');
    const tilesEl = el('tiles');
    const listWrap = el('listWrap');
    if (st.view === 'tiles') {
      if (listWrap) listWrap.style.display = 'none';
      if (tilesEl) tilesEl.style.display = 'grid';
    } else {
      if (listWrap) listWrap.style.display = '';
      if (tilesEl) tilesEl.style.display = 'none';
    }
    if (!st.entries.length) {
      if (st.view === 'tiles') {
        if (tilesEl) tilesEl.innerHTML = '<div class="empty" style="grid-column:1/-1;padding:16px;color:var(--text-dim);font-size:11px">empty folder</div>';
        if (body) body.innerHTML = '';
      } else {
        if (body) body.innerHTML = '<tr><td colspan="5" style="padding:14px;color:var(--text-dim);font-size:11px">empty folder</td></tr>';
        if (tilesEl) tilesEl.innerHTML = '';
      }
      return;
    }
    if (st.view === 'tiles') {
      if (tilesEl) { tilesEl.innerHTML = ''; for (const e of st.entries) tilesEl.appendChild(tile(e)); }
      if (body) body.innerHTML = '';
    } else {
      if (body) { body.innerHTML = ''; for (const e of st.entries) body.appendChild(row(e)); }
      if (tilesEl) tilesEl.innerHTML = '';
    }
  }
  async function load() {
    const body = el('body');
    if (!body) return;
    body.innerHTML = '<tr><td colspan="5" style="padding:14px;color:var(--text-dim);font-size:11px">loading…</td></tr>';
    try {
      const url = '/api/fs/' + scope + '/list?path=' + encodeURIComponent(st.cwd || '/');
      const d = await (await fetch(url)).json();
      st.cwd = d.path; st.parent = d.parent;
      st.entries = d.entries || [];
      st.media = st.entries.filter(e => ['img', 'vid', 'aud'].includes(fsKind(e)));
      if (el('space')) el('space').textContent = fmtSize(d.free) + ' FREE • ' + fmtSize(d.total) + ' TOTAL';
      if (el('path')) el('path').textContent = d.path;
      if (el('upBtn')) el('upBtn').disabled = !d.parent;
      if (el('crumbs')) el('crumbs').replaceChildren(...crumbs(d.path));
      render();
      setStatus('');
    } catch (err) {
      body.innerHTML = '';
      setStatus('failed to list folder: ' + (err.message || err), true);
    }
  }
  async function mkdir() {
    const name = prompt('New folder name in ' + (st.cwd || '/') + ':');
    if (!name) return;
    try {
      const fd = new URLSearchParams({ path: st.cwd || '/', name });
      const r = await fetch('/api/fs/' + scope + '/mkdir', { method: 'POST', body: fd });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || ('HTTP ' + r.status));
      load();
    } catch (err) { setStatus('✗ ' + err.message, true); }
  }
  function uploadFiles(files) {
    if (!files || !files.length) return;
    const dir = st.cwd || '/';
    const arr = Array.from(files);
    const total = arr.reduce((s, f) => s + (f.size || 0), 0);
    const big = arr.some(f => (f.size || 0) > 200 * 1048576);
    if (big || total > 1073741824) {
      if (!confirm('Warning: this upload is ' + fmtSize(total) + (big ? ' (a file > 200 MB)' : '') + '. Continue?')) return;
    }
    const fd = new FormData();
    let n = 0;
    for (const f of arr) { fd.append('files', f, f.webkitRelativePath || f.name); n++; }
    const prog = el('progress'), bar = el('bar'), lbl = el('progLabel');
    if (prog) prog.style.display = 'flex';
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/fs/' + scope + '/upload?dir=' + encodeURIComponent(dir));
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && bar) {
        const pct = Math.round(ev.loaded / ev.total * 100);
        bar.style.width = pct + '%';
        if (lbl) lbl.textContent = pct + '% (' + fmtSize(ev.loaded) + ' / ' + fmtSize(ev.total) + ')';
      }
    };
    xhr.onload = () => {
      let d = {}; try { d = JSON.parse(xhr.responseText); } catch (_) {}
      if (prog) prog.style.display = 'none';
      if (bar) bar.style.width = '0%';
      if (xhr.status === 200 && d.uploaded !== undefined) {
        setStatus('✓ uploaded ' + d.uploaded + ' file(s) to ' + d.dir);
        load();
      } else {
        setStatus('✗ upload failed: ' + (d.error || ('HTTP ' + xhr.status)), true);
      }
    };
    xhr.onerror = () => { if (prog) prog.style.display = 'none'; setStatus('✗ upload request failed', true); };
    xhr.send(fd);
  }
  const bind = (id, fn) => { const e = el(id); if (e) e.addEventListener('click', fn); };
  bind('upBtn', () => { if (st.parent) { st.cwd = st.parent; load(); } });
  bind('homeBtn', () => { st.cwd = '/'; load(); });
  bind('newBtn', mkdir);
  bind('refreshBtn', load);
  bind('uploadBtn', () => { const i = el('upInput'); if (i) i.click(); });
  bind('uploadDirBtn', () => { const i = el('upDirInput'); if (i) i.click(); });
  bind('viewBtn', () => {
    st.view = st.view === 'list' ? 'tiles' : 'list';
    const b = el('viewBtn');
    if (b) {
      b.textContent = st.view === 'list' ? '▦ TILES' : '☰ LIST';
      b.classList.toggle('active', st.view === 'tiles');
    }
    render();
  });
  const upIn = el('upInput');
  if (upIn) upIn.addEventListener('change', () => { uploadFiles(upIn.files); upIn.value = ''; });
  const upDir = el('upDirInput');
  if (upDir) upDir.addEventListener('change', () => { uploadFiles(upDir.files); upDir.value = ''; });
  const page = document.getElementById(ids.pageId);
  if (page) {
    page.addEventListener('dragover', (e) => { e.preventDefault(); page.classList.add('dragging'); });
    page.addEventListener('dragleave', (e) => { if (!page.contains(e.relatedTarget)) page.classList.remove('dragging'); });
    page.addEventListener('drop', (e) => {
      e.preventDefault();
      page.classList.remove('dragging');
      if (e.dataTransfer) collectDroppedItems(e.dataTransfer, uploadFiles);
    });
  }
  return { load };
}
const drivePage = makeFsPage('drive', {
  pageId: 'page-drive', space: 'driveSpace', upBtn: 'driveUpBtn', homeBtn: 'driveHomeBtn', newBtn: 'driveNewBtn',
  crumbs: 'driveCrumbs', path: 'drivePath', refreshBtn: 'driveRefreshBtn', uploadBtn: 'driveUploadBtn',
  uploadDirBtn: 'driveUploadDirBtn', upInput: 'driveUpInput', upDirInput: 'driveUpDirInput',
  progress: 'driveProgress', bar: 'driveBar', progLabel: 'driveProgLabel', body: 'driveBody', status: 'driveStatus',
  listWrap: 'driveListWrap', tiles: 'driveTiles', viewBtn: 'driveViewBtn',
});
function loadDrive() { drivePage.load(); }
const filesPage = makeFsPage('files', {
  pageId: 'page-files', space: 'filesSpace', upBtn: 'filesUpBtn', homeBtn: 'filesHomeBtn', newBtn: 'filesNewBtn',
  crumbs: 'filesCrumbs', path: 'filesPath', refreshBtn: 'filesRefreshBtn', uploadBtn: 'filesUploadBtn',
  uploadDirBtn: 'filesUploadDirBtn', upInput: 'filesUpInput', upDirInput: 'filesUpDirInput',
  progress: 'filesProgress', bar: 'filesBar', progLabel: 'filesProgLabel', body: 'filesBody', status: 'filesStatus',
  listWrap: 'filesListWrap', tiles: 'filesTiles', viewBtn: 'filesViewBtn',
});
function loadFiles() { filesPage.load(); }

if ($('page-drive')) drivePage.load();
if ($('page-files')) filesPage.load();
