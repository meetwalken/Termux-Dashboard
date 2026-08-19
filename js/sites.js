/* ================= STATIC SITES ================= */
const sitesStatus = $('sitesStatus');
let pendingFiles = []; // {path, file}

// Edit modal state
let editModalOpen = false;

function openEditModal(siteData) {
  const wrap = $('siteCreateWrap');
  if (!wrap) return;
  
  // Populate form with existing data
  $('siteName').value = siteData.name;
  $('siteName').disabled = true; // Can't change name
  
  const portInput = $('sitePort');
  portInput.value = siteData.port || '';
  markPortInput(portInput);
  
  $('siteIndex').value = siteData.index || '';
  $('siteBoot').checked = siteData.boot || false;
  
  // Change modal title and button
  const modalHead = wrap.querySelector('.modal-head');
  if (modalHead) modalHead.textContent = 'EDIT SITE: ' + siteData.name;
  
  const submitBtn = $('siteCreateBtn');
  if (submitBtn) {
    submitBtn.textContent = 'SAVE CHANGES';
    submitBtn.dataset.mode = 'edit';
    submitBtn.dataset.originalName = siteData.name;
  }
  
  wrap.classList.add('open');
  $('siteCreateToggle')?.classList.add('active');
  editModalOpen = true;
}

function closeEditModal() {
  const wrap = $('siteCreateWrap');
  if (!wrap) return;
  
  // Reset form
  $('sitesForm')?.reset();
  $('siteName').disabled = false;
  
  const modalHead = wrap.querySelector('.modal-head');
  if (modalHead) modalHead.textContent = 'NEW STATIC SITE';
  
  const submitBtn = $('siteCreateBtn');
  if (submitBtn) {
    submitBtn.textContent = 'CREATE & UPLOAD';
    submitBtn.dataset.mode = 'create';
    delete submitBtn.dataset.originalName;
  }
  
  wrap.classList.remove('open');
  $('siteCreateToggle')?.classList.remove('active');
  editModalOpen = false;
  pendingFiles = [];
  $('siteDropFiles').textContent = '';
}

function setSitesStatus(msg, isErr) {
  if (!sitesStatus) return;
  sitesStatus.textContent = msg;
  sitesStatus.className = 'sites-status' + (isErr ? ' err' : '');
}

async function sitesApi(path, opts) {
  const r = await fetch(path, opts);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || ('HTTP ' + r.status));
  return data;
}

function addPendingFiles(fileList) {
  if (!fileList || !fileList.length) return;
  for (const f of fileList) {
    pendingFiles.push({ path: f.webkitRelativePath || f.name, file: f });
  }
  const box = $('siteDropFiles');
  const shown = pendingFiles.slice(0, 8).map((p, i) => `${i + 1}. ${p.path}`).join('\n');
  box.textContent = pendingFiles.length > 8
    ? shown + `\n… (+${pendingFiles.length - 8} more)`
    : shown;
}

function renderSites(sites) {
  const grid = $('sitesGrid');
  grid.innerHTML = '';
  if (!sites || !sites.length) {
    grid.innerHTML = '<div class="site-card"><div class="empty">No sites yet — create one above.</div></div>';
    return;
  }
  for (const s of sites) {
    const card = document.createElement('div');
    card.className = 'site-card';
    card.id = 'site-' + s.name;
    card.dataset.dir = s.dir || '';
    const statusTxt = s.running ? 'RUNNING' : 'STOPPED';
    const dotCls = s.running ? 'on' : '';
    const portHtml = s.running
      ? `<span>${s.port}</span>`
      : `<span class="port-edit"><input type="number" value="${s.port}" min="1024" max="65535" title="new port"><button class="btn dim" data-act="port">SAVE</button></span>`;
    const idxVal = s.index || '';
    const idxHtml = `<span class="index-edit"><input type="text" value="${idxVal}" placeholder="auto" title="default landing page"><button class="btn dim" data-act="index">SAVE</button></span>`;
    const actions = s.running
      ? `<button class="btn" data-act="termhere" title="open the web terminal in this site's folder">TERM HERE</button>
         <button class="btn dim" data-act="edit" title="edit site configuration">EDIT</button>
         <button class="btn success" data-act="boot" data-boot="${s.boot ? '1' : '0'}" title="toggle start on boot">${s.boot ? '★ BOOT: ON' : 'BOOT: OFF'}</button>
         <button class="btn red" data-act="stop">STOP</button>
         <button class="btn danger" data-act="delete">DELETE</button>`
      : `<button class="btn success" data-act="start">START</button>
         <button class="btn dim" data-act="addfiles">ADD FILES</button>
         <button class="btn" data-act="termhere" title="open the web terminal in this site's folder">TERM HERE</button>
         <button class="btn dim" data-act="edit" title="edit site configuration">EDIT</button>
         <button class="btn dim" data-act="boot" data-boot="${s.boot ? '1' : '0'}" title="toggle start on boot">${s.boot ? '★ BOOT: ON' : 'BOOT: OFF'}</button>
         <button class="btn danger" data-act="delete">DELETE</button>`;
    const files = s.files || [];
    const fileRows = files.length
      ? files.map(f =>
          `<div class="frow" title="${escapeHtml(f.path)}">` +
          `<span class="fname">${escapeHtml(f.path)}</span>` +
          `<span class="fsize">${fmtSize(f.size)}</span>` +
          `<button class="btn mini red" data-act="delfile" data-path="${encodeURIComponent(f.path)}">×</button>` +
          `</div>`).join('')
      : '<div class="empty" style="padding:4px 6px">no files yet</div>';
    const previewHtml = s.running
      ? `<div class="preview">` +
        `<div class="phead"><span>LIVE PREVIEW</span><button class="btn dim mini" data-act="reloadprev">RELOAD</button></div>` +
        `<iframe src="${s.url}" title="${escapeHtml(s.name)} preview"></iframe>` +
        `<a class="prev-open" href="${s.url}" target="_blank" rel="noopener" title="open ${escapeHtml(s.name)} in a new tab"></a>` +
        `</div>`
      : '';
    const totalBytes = s.totalBytes || 0;
    const fileCount = s.fileCount || 0;
    const pct = Math.min(100, Math.round((totalBytes / (25 * 1024 * 1024)) * 100));
    const bootHtml = `<span class="row"><button class="btn mini ${s.boot ? 'boottag' : ''}" data-act="boot" data-boot="${s.boot ? '1' : '0'}">${s.boot ? '★ BOOT: ON' : 'BOOT: OFF'}</button></span>`;
    card.innerHTML =
      `<div class="srow"><span class="sname">${escapeHtml(s.name)}</span>` +
      `<span class="row"><span class="dot ${dotCls}"></span>&nbsp;${statusTxt}</span></div>` +
      `<div class="srow"><span>PORT</span>${portHtml}</div>` +
      `<div class="srow"><span>BOOT</span>${bootHtml}</div>` +
      `<div class="srow"><span>DEFAULT PAGE</span>${idxHtml}</div>` +
      `<div class="srow surl">${s.url ? `<a href="${s.url}" target="_blank" rel="noopener">${s.url}</a>` + (s.host_url ? `<span class="dim"> · <a href="${s.host_url}" target="_blank" rel="noopener">${s.host_url}</a></span>` : '') : '—'}</div>` +
      previewHtml +
      `<div class="srow"><span>STORAGE</span><span>${fileCount} files • ${fmtSize(totalBytes)}</span></div>` +
      `<div class="usagebar"><div class="fill" style="width:${pct}%"></div></div>` +
      `<div class="filelist">${fileRows}</div>` +
      `<div class="sactions">${actions}</div>`;
    grid.appendChild(card);
    // Live red-flash on the per-card port editor too (in-use ports).
    const portInp = card.querySelector('.port-edit input');
    if (portInp) watchPortInput(portInp);
  }
}

async function loadSites() {
  try {
    const data = await sitesApi('/api/sites');
    const sites = data.sites || [];
    // Fetch each site's file list in parallel so cards show them directly.
    const fileLists = await Promise.all(sites.map(s =>
      sitesApi(`/api/sites/${s.name}/files`)
        .then(d => ({ files: d.files || [], total: d.total || 0, bytes: d.bytes || 0 }))
        .catch(() => ({ files: [], total: 0, bytes: 0 }))
    ));
    sites.forEach((s, i) => {
      s.files = fileLists[i].files;
      s.fileCount = fileLists[i].total;
      s.totalBytes = fileLists[i].bytes;
    });
    renderSites(sites);
  } catch (err) {
    setSitesStatus(err.message, true);
  }
}


function initSitesPage() {
  const drop = $('siteDrop');
  if (!drop) return;

  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('drag'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('drag');
    if (e.dataTransfer && e.dataTransfer.files) addPendingFiles(e.dataTransfer.files);
  });

  const browseFiles = $('siteBrowseFiles');
  if (browseFiles) {
    browseFiles.addEventListener('click', () => {
      const i = document.createElement('input');
      i.type = 'file'; i.multiple = true;
      i.onchange = () => addPendingFiles(i.files);
      i.click();
    });
  }
  const browseFolder = $('siteBrowseFolder');
  if (browseFolder) {
    browseFolder.addEventListener('click', () => {
      const i = document.createElement('input');
      i.type = 'file'; i.multiple = true;
      i.setAttribute('webkitdirectory', '');
      i.setAttribute('directory', '');
      i.onchange = () => addPendingFiles(i.files);
      i.click();
    });
  }

  const toggle = $('siteCreateToggle');
  const wrap = $('siteCreateWrap');
  if (toggle && wrap) {
    const openCreate = (open) => {
      wrap.classList.toggle('open', open);
      if (toggle) toggle.classList.toggle('active', open);
      if (open) setTimeout(() => { const n = $('siteName'); if (n) n.focus(); }, 60);
    };
    toggle.addEventListener('click', () => {
      if (editModalOpen) return; // Don't toggle if edit modal is open
      openCreate(!wrap.classList.contains('open'));
    });
    wrap.addEventListener('click', (e) => { if (e.target === wrap && !editModalOpen) closeEditModal(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && editModalOpen) closeEditModal(); });
    wrap.querySelectorAll('[data-close-create]').forEach(b =>
      b.addEventListener('click', () => { if (!editModalOpen) openCreate(false); else closeEditModal(); }));
    window.__siteCreateOpen = openCreate;
  }
  watchPortInput($('sitePort'), 'sitePortConflict');

  const form = $('sitesForm');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = $('siteName').value.trim();
      const port = $('sitePort').value.trim();
      const index = $('siteIndex').value.trim();
      const boot = $('siteBoot') && $('siteBoot').checked;
      const btn = $('siteCreateBtn');
      const isEditMode = btn.dataset.mode === 'edit';
      const originalName = btn.dataset.originalName;
      
      if (!name) { setSitesStatus('enter a site name', true); return; }
      if (port && isPortUsed(port)) {
        setSitesStatus('✗ port ' + port + ' is already in use — pick another', true);
        return;
      }
      
      btn.disabled = true; 
      btn.textContent = isEditMode ? 'SAVING…' : 'CREATING…';
      
      try {
        if (isEditMode && originalName) {
          // Edit existing site - update config
          const body = new URLSearchParams({});
          if (port) body.set('port', port);
          if (index !== undefined) body.set('index', index);
          if (boot !== undefined) body.set('boot', boot ? '1' : '0');
          
          await sitesApi(`/api/sites/${originalName}/config`, { method: 'PUT', body });
          setSitesStatus(`site "${originalName}" updated`);
          closeEditModal();
        } else {
          // Create new site
          const body = new URLSearchParams({ name });
          if (port) body.set('port', port);
          if (index) body.set('index', index);
          if (boot) body.set('boot', '1');
          const site = await sitesApi('/api/sites', { method: 'POST', body });
          if (pendingFiles.length) {
            const fd = new FormData();
            for (const p of pendingFiles) fd.append('files', p.file, p.path);
            await sitesApi(`/api/sites/${site.name}/upload`, { method: 'POST', body: fd });
          }
          pendingFiles = [];
          $('siteDropFiles').textContent = '';
          $('siteName').value = ''; $('sitePort').value = ''; $('siteIndex').value = '';
          if ($('siteBoot')) $('siteBoot').checked = false;
          markPortInput($('sitePort'));
          if (window.__siteCreateOpen) window.__siteCreateOpen(false);
          setSitesStatus(`site "${site.name}" created — port ${site.port}`);
        }
        loadSites();
      } catch (err) {
        setSitesStatus(err.message, true);
      } finally {
        btn.disabled = false; 
        btn.textContent = isEditMode ? 'SAVE CHANGES' : 'CREATE & UPLOAD';
      }
    });
  }

  const grid = $('sitesGrid');
  if (grid) {
    grid.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-act]');
      if (!btn) return;
      const card = btn.closest('.site-card');
      const name = card.id.replace('site-', '');
      const act = btn.dataset.act;
      try {
        if (act === 'start') {
          await sitesApi(`/api/sites/${name}/start`, { method: 'POST' });
          setSitesStatus(`started ${name}`);
        } else if (act === 'stop') {
          await sitesApi(`/api/sites/${name}/stop`, { method: 'POST' });
          setSitesStatus(`stopped ${name}`);
        } else if (act === 'delete') {
          if (!confirm(`Delete site "${name}" and all its files?`)) return;
          await sitesApi(`/api/sites/${name}`, { method: 'DELETE' });
          setSitesStatus(`deleted ${name}`);
        } else if (act === 'addfiles') {
          const i = document.createElement('input');
          i.type = 'file'; i.multiple = true;
          i.onchange = async () => {
            const fd = new FormData();
            for (const f of i.files) fd.append('files', f, f.webkitRelativePath || f.name);
            const res = await sitesApi(`/api/sites/${name}/upload`, { method: 'POST', body: fd });
            setSitesStatus(`added ${res.uploaded} file(s) to ${name}`);
            loadSites();
          };
          i.click();
        } else if (act === 'port') {
          const inp = card.querySelector('input');
          const port = parseInt(inp.value, 10);
          const res = await sitesApi(`/api/sites/${name}/port`, {
            method: 'POST', body: new URLSearchParams({ port })
          });
          setSitesStatus(`port for ${name} set to ${res.port}`);
        } else if (act === 'index') {
          const inp = card.querySelector('.index-edit input');
          const idx = inp.value.trim();
          const res = await sitesApi(`/api/sites/${name}/index`, {
            method: 'POST', body: new URLSearchParams({ index: idx })
          });
          setSitesStatus(`default page for ${name}: ${res.index || '(auto)'}`);
        } else if (act === 'boot') {
          const cur = card.querySelector('button[data-act="boot"]').dataset.boot === '1';
          const res = await sitesApi(`/api/sites/${name}/boot`, {
            method: 'POST', body: new URLSearchParams({ boot: cur ? '0' : '1' })
          });
          setSitesStatus(`${name} boot start: ${res.boot ? 'ON' : 'OFF'}`);
        } else if (act === 'delfile') {
          const path = decodeURIComponent(btn.dataset.path);
          if (!confirm(`Delete file "${path}" from ${name}?`)) return;
          const res = await sitesApi(
            `/api/sites/${name}/files?path=${encodeURIComponent(path)}`,
            { method: 'DELETE' }
          );
          setSitesStatus(`deleted ${res.deleted} from ${name}`);
        } else if (act === 'reloadprev') {
          const frame = card.querySelector('iframe');
          if (frame) {
            frame.src = frame.src.split('?')[0] + '?t=' + Date.now();
          }
        } else if (act === 'termhere') {
          const dir = card.dataset.dir || '';
          if (dir) { window.location = '/terminal?dir=' + encodeURIComponent(dir); return; }
        } else if (act === 'edit') {
          // Open edit modal - populate form with current site config
          const siteData = { name, port: card.querySelector('.port-edit input')?.value || '', index: card.querySelector('.index-edit input')?.value || '', boot: s.boot };
          openEditModal(siteData);
          return;
        } else if (act === 'boot') {
          const cur = btn.dataset.boot === '1';
          const res = await sitesApi(`/api/sites/${name}/boot`, {
            method: 'POST', body: new URLSearchParams({ boot: cur ? '0' : '1' })
          });
          setSitesStatus(`${name} boot start: ${res.boot ? 'ON' : 'OFF'}`);
          loadSites();
          return;
        }
        loadSites();
      } catch (err) {
        setSitesStatus(err.message, true);
      }
    });
  }
}

initSitesPage();
loadSites();
loadPorts();
