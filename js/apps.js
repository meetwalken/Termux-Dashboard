/* ================= APPS (run python/node/scripts on their own ports) ================= */
let appPendingFiles = [];
const appsStatus = $('appsStatus');

// Edit modal state for apps
let appEditModalOpen = false;

function openAppEditModal(appData) {
  const wrap = $('appCreateWrap');
  if (!wrap) return;
  
  // Populate form with existing data
  $('appName').value = appData.name;
  $('appName').disabled = true; // Can't change name
  
  $('appRuntime').value = appData.runtime || 'python3';
  $('appStartFile').value = appData.startFile || '';
  $('appCommand').value = appData.command || '';
  
  const portInput = $('appPort');
  portInput.value = appData.port || '';
  markPortInput(portInput);
  
  $('appBoot').checked = appData.boot || false;
  
  // Change modal title and button
  const modalHead = wrap.querySelector('.modal-head');
  if (modalHead) modalHead.textContent = 'EDIT APP: ' + appData.name;
  
  const submitBtn = $('appCreateBtn');
  if (submitBtn) {
    submitBtn.textContent = 'SAVE CHANGES';
    submitBtn.dataset.mode = 'edit';
    submitBtn.dataset.originalName = appData.name;
  }
  
  wrap.classList.add('open');
  $('appCreateToggle')?.classList.add('active');
  appEditModalOpen = true;
}

function closeAppEditModal() {
  const wrap = $('appCreateWrap');
  if (!wrap) return;
  
  // Reset form
  $('appsForm')?.reset();
  $('appName').disabled = false;
  
  const modalHead = wrap.querySelector('.modal-head');
  if (modalHead) modalHead.textContent = 'NEW APP';
  
  const submitBtn = $('appCreateBtn');
  if (submitBtn) {
    submitBtn.textContent = 'CREATE & UPLOAD';
    submitBtn.dataset.mode = 'create';
    delete submitBtn.dataset.originalName;
  }
  
  wrap.classList.remove('open');
  $('appCreateToggle')?.classList.remove('active');
  appEditModalOpen = false;
  appPendingFiles = [];
  $('appDropFiles').textContent = '';
}

function setAppsStatus(msg, isErr) {
  if (!appsStatus) return;
  appsStatus.textContent = msg;
  appsStatus.className = 'sites-status' + (isErr ? ' err' : '');
}

// Renders clickable entry-file suggestions into the APPS status line.
function showAppEntryHint(appName, current, entries, runtime) {
  if (!appsStatus) return;
  if (!entries || !entries.length) return;
  const pick = entries.filter(e => e !== current).slice(0, 4);
  if (!pick.length) return;
  const cur = escapeHtml(current || '(empty)');
  const buttons = pick.map(e =>
    `<button class="btn dim mini" data-entry="${escapeHtml(e)}" data-app="${escapeHtml(appName)}" data-rt="${escapeHtml(runtime || 'python3')}">${escapeHtml(e)}</button>`
  ).join(' ');
  appsStatus.innerHTML = `⚠ start file "${cur}" not found in the upload — try: ${buttons}`;
  appsStatus.className = 'sites-status err';
}

// Apply a suggested entry file (delegated from the hint buttons above).
if (appsStatus) {
  appsStatus.addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-entry]');
    if (!b) return;
    const appName = b.dataset.app, entry = b.dataset.entry, rt = b.dataset.rt;
    try {
      await sitesApi(`/api/apps/${appName}/startfile`, {
        method: 'POST',
        body: new URLSearchParams({ runtime: rt, start_file: entry })
      });
      setAppsStatus(`start file for ${appName} set to ${entry} — press START`);
      loadApps();
    } catch (err) {
      setAppsStatus(err.message, true);
    }
  });
}

function addAppPendingFiles(fileList) {
  if (!fileList || !fileList.length) return;
  for (const f of fileList) {
    appPendingFiles.push({ path: f.webkitRelativePath || f.name, file: f });
  }
  const box = $('appDropFiles');
  const shown = appPendingFiles.slice(0, 8).map((p, i) => `${i + 1}. ${p.path}`).join('\n');
  box.textContent = appPendingFiles.length > 8
    ? shown + `\n… (+${appPendingFiles.length - 8} more)`
    : shown;
}

async function fetchAppLog(name) {
  const pre = $('applog-' + name);
  if (!pre) return;
  try {
    const data = await sitesApi(`/api/apps/${name}/log?lines=120`);
    pre.textContent = (data.log && data.log.length) ? data.log.join('\n') : '(no output yet)';
  } catch (_) {
    pre.textContent = '(log unavailable)';
  }
}

function renderApps(apps) {
  const grid = $('appsGrid');
  grid.innerHTML = '';
  if (!apps || !apps.length) {
    grid.innerHTML = '<div class="site-card"><div class="empty">No apps yet — create one above.</div></div>';
    return;
  }
  for (const a of apps) {
    const card = document.createElement('div');
    card.className = 'site-card';
    card.id = 'app-' + a.name;
    card.dataset.dir = a.dir || '';
    const statusTxt = a.running ? 'RUNNING' : 'STOPPED';
    const dotCls = a.running ? 'on' : '';
    const portHtml = a.running
      ? `<span>${a.port}</span>`
      : `<span class="port-edit"><input type="number" value="${a.port}" min="1024" max="65535" title="new port"><button class="btn dim" data-act="port">SAVE</button></span>`;
    const launchHtml = a.running
      ? `<span title="${escapeHtml(a.command)}">${escapeHtml(a.runtime)}${a.start_file ? ' • ' + escapeHtml(a.start_file) : ''}</span>`
      : `<span class="index-edit">` +
        `<select><option value="python3"${a.runtime === 'python3' ? ' selected' : ''}>python3</option>` +
        `<option value="node"${a.runtime === 'node' ? ' selected' : ''}>node</option>` +
        `<option value="bash"${a.runtime === 'bash' ? ' selected' : ''}>bash</option>` +
        `<option value="custom"${a.runtime === 'custom' ? ' selected' : ''}>custom</option></select>` +
        `<input type="text" value="${escapeHtml(a.start_file)}" placeholder="main.py" title="start file">` +
        (a.runtime === 'custom' ? `<input type="text" value="${escapeHtml(a.command)}" placeholder="command" title="command">` : '') +
        `<button class="btn dim" data-act="startfile">SAVE</button></span>`;
    const actions = a.running
      ? `<button class="btn" data-act="termhere" title="open the web terminal in this app's folder">TERM HERE</button>
         <button class="btn dim" data-act="edit" title="edit app configuration">EDIT</button>
         <button class="btn success" data-act="boot" data-boot="${a.boot ? '1' : '0'}">${a.boot ? '★ BOOT: ON' : 'BOOT: OFF'}</button>
         <button class="btn red" data-act="stop">STOP</button>
         <button class="btn danger" data-act="delete">DELETE</button>`
      : `<button class="btn success" data-act="start">START</button>
         <button class="btn dim" data-act="addfiles">ADD FILES</button>
         <button class="btn" data-act="termhere" title="open the web terminal in this app's folder">TERM HERE</button>
         <button class="btn dim" data-act="edit" title="edit app configuration">EDIT</button>
         <button class="btn dim" data-act="boot" data-boot="${a.boot ? '1' : '0'}">${a.boot ? '★ BOOT: ON' : 'BOOT: OFF'}</button>
         <button class="btn danger" data-act="delete">DELETE</button>`;
    // File list is filled in lazily by fillAppFiles() once the per-app
    // walk returns — the card paints immediately instead of waiting.
    const fileRows = '<div class="empty" style="padding:4px 6px">loading files…</div>';
    // Direct URLs on the app's own port — https://<ip>:<port>/ and
    // https://termux.local:<port>/ (mDNS hostname). Never /apps/<name>/.
    const previewSrc = a.url;
    const previewHtml = a.running
      ? `<div class="preview">` +
        `<div class="phead"><span>LIVE PREVIEW</span><button class="btn dim mini" data-act="reloadprev">RELOAD</button></div>` +
        `<iframe src="${previewSrc}" title="${escapeHtml(a.name)} preview" loading="lazy"></iframe>` +
        `<a class="prev-open" href="${previewSrc}" target="_blank" rel="noopener" title="open ${escapeHtml(a.name)} in a new tab"></a>` +
        `</div>`
      : '';
    const logHtml = a.running
      ? `<div class="srow"><span>LOG</span><button class="btn dim mini" data-act="logref">REFRESH</button></div>` +
        `<pre class="applog" id="applog-${a.name}">loading…</pre>`
      : '';
    card.innerHTML =
      `<div class="srow"><span class="sname">${escapeHtml(a.name)}</span>` +
      `<span class="row"><span class="dot ${dotCls}"></span>&nbsp;${statusTxt}</span></div>` +
      `<div class="srow"><span>PORT</span>${portHtml}</div>` +
      `<div class="srow"><span>LAUNCH</span>${launchHtml}</div>` +
      `<div class="srow"><span>BOOT</span><button class="btn mini ${a.boot ? 'boottag' : ''}" data-act="boot" data-boot="${a.boot ? '1' : '0'}">${a.boot ? '★ BOOT: ON' : 'BOOT: OFF'}</button></div>` +
      `<div class="srow surl">${a.url ? `<a href="${a.url}" target="_blank" rel="noopener">${a.url}</a>` + (a.host_url ? `<span class="dim"> · <a href="${a.host_url}" target="_blank" rel="noopener">${a.host_url}</a></span>` : '') : '—'}</div>` +
      previewHtml +
      logHtml +
      `<div class="srow"><span>STORAGE</span><span id="stor-${a.name}">loading…</span></div>` +
      `<div class="filelist">${fileRows}</div>` +
      `<div class="sactions">` +
      `<button class="btn" data-act="termhere" title="open the web terminal in this app's folder">TERM HERE</button>` +
      actions +
      `</div>`;
    grid.appendChild(card);
    // Live red-flash on the per-card port editor too (in-use ports).
    const portInp = card.querySelector('.port-edit input');
    if (portInp) watchPortInput(portInp);
  }
}

async function loadApps() {
  const grid = $('appsGrid');
  if (grid) grid.innerHTML = '<div class="site-card"><div class="empty">loading apps…</div></div>';
  try {
    // Single list call; cards render immediately and each app's file walk
    // is fetched per card afterwards, so a slow app can't delay first paint.
    const data = await sitesApi('/api/apps');
    const apps = data.apps || [];
    renderApps(apps);
    for (const a of apps) {
      sitesApi(`/api/apps/${a.name}/files`)
        .then(d => fillAppFiles(a.name, d.files || [], d.total || 0, d.bytes || 0))
        .catch(() => fillAppFiles(a.name, [], 0, 0));
    }
  } catch (err) {
    setAppsStatus(err.message, true);
    if (grid) grid.innerHTML = '';
  }
}

// Fill a rendered app card's STORAGE row + file list once its file walk
// returns (loadApps renders first, so this never blocks first paint).
function fillAppFiles(name, files, total, bytes) {
  const card = $('app-' + name);
  if (!card) return;
  const rows = files.length
    ? files.map(f =>
        `<div class="frow" title="${escapeHtml(f.path)}">` +
        `<span class="fname">${escapeHtml(f.path)}</span>` +
        `<span class="fsize">${fmtSize(f.size)}</span>` +
        `<button class="btn mini red" data-act="delfile" data-path="${encodeURIComponent(f.path)}">×</button>` +
        `</div>`).join('')
    : '<div class="empty" style="padding:4px 6px">no files yet</div>';
  const fl = card.querySelector('.filelist');
  if (fl) fl.innerHTML = rows;
  const st = $('stor-' + name);
  if (st) st.textContent = `${total} files • ${fmtSize(bytes)}`;
}

function initAppsPage() {
  const drop = $('appDrop');
  if (!drop) return;
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('drag'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('drag');
    if (e.dataTransfer && e.dataTransfer.files) addAppPendingFiles(e.dataTransfer.files);
  });
  const browseFiles = $('appBrowseFiles');
  if (browseFiles) {
    browseFiles.addEventListener('click', () => {
      const i = document.createElement('input');
      i.type = 'file'; i.multiple = true;
      i.onchange = () => addAppPendingFiles(i.files);
      i.click();
    });
  }
  const browseFolder = $('appBrowseFolder');
  if (browseFolder) {
    browseFolder.addEventListener('click', () => {
      const i = document.createElement('input');
      i.type = 'file'; i.multiple = true;
      i.setAttribute('webkitdirectory', '');
      i.setAttribute('directory', '');
      i.onchange = () => addAppPendingFiles(i.files);
      i.click();
    });
  }
  const toggle = $('appCreateToggle');
  const wrap = $('appCreateWrap');
  if (toggle && wrap) {
    const openCreate = (open) => {
      wrap.classList.toggle('open', open);
      if (toggle) toggle.classList.toggle('active', open);
      if (open) setTimeout(() => { const n = $('appName'); if (n) n.focus(); }, 60);
    };
    toggle.addEventListener('click', () => {
      if (appEditModalOpen) return; // Don't toggle if edit modal is open
      openCreate(!wrap.classList.contains('open'));
    });
    wrap.addEventListener('click', (e) => { if (e.target === wrap && !appEditModalOpen) closeAppEditModal(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && appEditModalOpen) closeAppEditModal(); });
    wrap.querySelectorAll('[data-close-create]').forEach(b =>
      b.addEventListener('click', () => { if (!appEditModalOpen) openCreate(false); else closeAppEditModal(); }));
    window.__appCreateOpen = openCreate;
  }
  watchPortInput($('appPort'), 'appPortConflict');

  const form = $('appsForm');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = $('appName').value.trim();
      const port = $('appPort').value.trim();
      const runtime = $('appRuntime').value;
      const startFile = $('appStartFile').value.trim();
      const command = $('appCommand').value.trim();
      const boot = $('appBoot').checked;
      const btn = $('appCreateBtn');
      const isEditMode = btn.dataset.mode === 'edit';
      const originalName = btn.dataset.originalName;
      
      if (!name) { setAppsStatus('enter an app name', true); return; }
      if (port && isPortUsed(port)) {
        setAppsStatus('✗ port ' + port + ' is already in use — pick another', true);
        return;
      }
      btn.disabled = true; 
      btn.textContent = isEditMode ? 'SAVING…' : 'CREATING…';
      
      try {
        if (isEditMode && originalName) {
          // Edit existing app - update config
          const body = new URLSearchParams({});
          if (port) body.set('port', port);
          if (runtime) body.set('runtime', runtime);
          if (startFile) body.set('start_file', startFile);
          if (command) body.set('command', command);
          if (boot !== undefined) body.set('boot', boot ? '1' : '0');
          
          await sitesApi(`/api/apps/${originalName}/config`, { method: 'PUT', body });
          setAppsStatus(`app "${originalName}" updated`);
          closeAppEditModal();
        } else {
          // Create new app
          const body = new URLSearchParams({ name, runtime });
          if (port) body.set('port', port);
          if (startFile) body.set('start_file', startFile);
          if (command) body.set('command', command);
          if (boot) body.set('boot', '1');
          const app = await sitesApi('/api/apps', { method: 'POST', body });
          if (appPendingFiles.length) {
            const fd = new FormData();
            for (const p of appPendingFiles) fd.append('files', p.file, p.path);
            await sitesApi(`/api/apps/${app.name}/upload`, { method: 'POST', body: fd });
          }
          appPendingFiles = [];
          $('appDropFiles').textContent = '';
          $('appName').value = ''; $('appPort').value = '';
          $('appStartFile').value = ''; $('appCommand').value = '';
          $('appBoot').checked = false;
          markPortInput($('appPort'));
          if (window.__appCreateOpen) window.__appCreateOpen(false);
          setAppsStatus(`app "${app.name}" created — port ${app.port} (${app.command})`);
          // If the typed start file doesn't match the uploaded layout, suggest
          // the detected entry files (e.g. attendance_system/backend/app.py).
          if (startFile) {
            try {
              const ent = await sitesApi(`/api/apps/${app.name}/entry`);
              const entries = ent.entries || [];
              if (entries.length && !entries.includes(startFile)) {
                showAppEntryHint(app.name, startFile, entries, runtime);
              }
            } catch (_) { /* non-fatal */ }
          }
        }
        loadApps();
      } catch (err) {
        const map = {
          'invalid-name': 'invalid app name (letters, numbers, . _ - only)',
          'exists': 'an app with that name already exists',
          'bad-port': 'port must be 1024-65535',
          'port-in-use': 'that port is already in use',
          'bad-runtime': 'unknown runtime',
          'no-command': 'a custom command is required for runtime=custom',
          'no-start-file': 'a start file is required (e.g. main.py)',
          'bad-start-file': 'start file must end in .py / .js / .sh',
        };
        setAppsStatus(map[err.message] || err.message, true);
      } finally {
        btn.disabled = false; 
        btn.textContent = isEditMode ? 'SAVE CHANGES' : 'CREATE & UPLOAD';
      }
    });
  }
  const grid = $('appsGrid');
  if (grid) {
    grid.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-act]');
      if (!btn) return;
      const card = btn.closest('.site-card');
      const name = card.id.replace('app-', '');
      const act = btn.dataset.act;
      try {
        if (act === 'start') {
          await sitesApi(`/api/apps/${name}/start`, { method: 'POST' });
          setAppsStatus(`started ${name}`);
        } else if (act === 'stop') {
          await sitesApi(`/api/apps/${name}/stop`, { method: 'POST' });
          setAppsStatus(`stopped ${name}`);
        } else if (act === 'delete') {
          if (!confirm(`Delete app "${name}" and all its files?`)) return;
          await sitesApi(`/api/apps/${name}`, { method: 'DELETE' });
          setAppsStatus(`deleted ${name}`);
        } else if (act === 'addfiles') {
          const i = document.createElement('input');
          i.type = 'file'; i.multiple = true;
          i.onchange = async () => {
            const fd = new FormData();
            for (const f of i.files) fd.append('files', f, f.webkitRelativePath || f.name);
            const res = await sitesApi(`/api/apps/${name}/upload`, { method: 'POST', body: fd });
            setAppsStatus(`added ${res.uploaded} file(s) to ${name}`);
            loadApps();
          };
          i.click();
        } else if (act === 'port') {
          const inp = card.querySelector('.port-edit input');
          const port = parseInt(inp.value, 10);
          const res = await sitesApi(`/api/apps/${name}/port`, {
            method: 'POST', body: new URLSearchParams({ port })
          });
          setAppsStatus(`port for ${name} set to ${res.port}`);
        } else if (act === 'startfile') {
          const edit = card.querySelector('.index-edit');
          const runtime = edit.querySelector('select').value;
          const inputs = edit.querySelectorAll('input');
          const sf = inputs[0].value.trim();
          const cmd = inputs[1] ? inputs[1].value.trim() : '';
          const res = await sitesApi(`/api/apps/${name}/startfile`, {
            method: 'POST',
            body: new URLSearchParams({ runtime, start_file: sf, command: cmd })
          });
          setAppsStatus(`launch for ${name}: ${res.command}`);
          // Warn early when the file isn't in the uploaded files, and offer
          // the detected entries so the user can fix it before starting.
          if (sf) {
            const names = [...card.querySelectorAll('.frow .fname')]
              .map(n => n.textContent.trim());
            if (!names.includes(sf)) {
              try {
                const ent = await sitesApi(`/api/apps/${name}/entry`);
                showAppEntryHint(name, sf, ent.entries || [], runtime);
              } catch (_) { /* non-fatal */ }
            }
          }
        } else if (act === 'boot') {
          const cur = card.querySelector('button[data-act="boot"]').dataset.boot === '1';
          const res = await sitesApi(`/api/apps/${name}/boot`, {
            method: 'POST', body: new URLSearchParams({ boot: cur ? '0' : '1' })
          });
          setAppsStatus(`${name} boot start: ${res.boot ? 'ON' : 'OFF'}`);
        } else if (act === 'delfile') {
          const path = decodeURIComponent(btn.dataset.path);
          if (!confirm(`Delete file "${path}" from ${name}?`)) return;
          const res = await sitesApi(
            `/api/apps/${name}/files?path=${encodeURIComponent(path)}`,
            { method: 'DELETE' }
          );
          setAppsStatus(`deleted ${res.deleted} from ${name}`);
        } else if (act === 'reloadprev') {
          const frame = card.querySelector('iframe');
          if (frame) frame.src = frame.src.split('?')[0] + '?t=' + Date.now();
        } else if (act === 'logref') {
          fetchAppLog(name);
          return;
        } else if (act === 'termhere') {
          const dir = card.dataset.dir || '';
          if (dir) { window.location = '/terminal?dir=' + encodeURIComponent(dir); return; }
        } else if (act === 'edit') {
          // Open edit modal for app - populate with current config
          const runtimeSelect = card.querySelector('.index-edit select');
          const startInput = card.querySelector('.index-edit input[type="text"]');
          const cmdInput = card.querySelector('.index-edit input[placeholder="command"]');
          const appData = {
            name,
            runtime: runtimeSelect?.value || 'python3',
            startFile: startInput?.value || '',
            command: cmdInput?.value || '',
            port: card.querySelector('.port-edit input')?.value || '',
            boot: a.boot
          };
          openAppEditModal(appData);
          return;
        } else if (act === 'boot') {
          const cur = btn.dataset.boot === '1';
          const res = await sitesApi(`/api/apps/${name}/boot`, {
            method: 'POST', body: new URLSearchParams({ boot: cur ? '0' : '1' })
          });
          setAppsStatus(`${name} boot start: ${res.boot ? 'ON' : 'OFF'}`);
          loadApps();
          return;
        }
        loadApps();
      } catch (err) {
        if (err.message === 'no-such-start-file') {
          // The start file doesn't exist in the app — offer detected entries.
          try {
            const ent = await sitesApi(`/api/apps/${name}/entry`);
            const sf = (card.querySelector('.index-edit input') || {}).value || '';
            showAppEntryHint(name, sf, ent.entries || [],
              (card.querySelector('.index-edit select') || {}).value || 'python3');
          } catch (_) {
            setAppsStatus('start file not found in the app files', true);
          }
        } else {
          setAppsStatus(err.message, true);
        }
      }
    });
  }
}

initAppsPage();
loadApps();
loadPorts();
