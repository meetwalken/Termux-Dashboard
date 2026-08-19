/* ================= LIVE WEB TERMINAL (xterm.js <-> PTY bash) ================= */
let term = null;
let termFit = null;
let termSocket = null;
let termBuf = '';
let customCommands = []; // {id, cmd, keywords} from the DB
let termSearchTimer = null;

// Built-in command templates with search keywords (everyday tasks).
const TERM_TEMPLATES = [
  { cmd: 'neofetch', kw: 'system info ascii logo' },
  { cmd: 'fastfetch', kw: 'system info ascii logo' },
  { cmd: 'uptime', kw: 'time up running load' },
  { cmd: 'date', kw: 'time clock day' },
  { cmd: 'uname -a', kw: 'kernel system version' },
  { cmd: 'df -h /data', kw: 'disk storage space free' },
  { cmd: 'free -h', kw: 'memory ram' },
  { cmd: 'ps -ef | head -30', kw: 'processes list running tasks' },
  { cmd: 'ls -la', kw: 'list files folder directory' },
  { cmd: 'rm -i file', kw: 'delete remove file' },
  { cmd: 'cp -r source dest', kw: 'copy duplicate file folder' },
  { cmd: 'mv source dest', kw: 'move rename file folder' },
  { cmd: 'mkdir newdir', kw: 'create new folder directory' },
  { cmd: 'find . -name "*.html"', kw: 'search find files' },
  { cmd: 'grep -r keyword .', kw: 'search text content inside' },
  { cmd: 'zip -r out.zip folder', kw: 'compress archive zip' },
  { cmd: 'unzip file.zip', kw: 'extract archive unzip' },
  { cmd: 'pkill -f name', kw: 'kill process stop' },
  { cmd: 'nano file', kw: 'edit text file' },
  { cmd: 'chmod +x file', kw: 'permissions executable' },
  { cmd: 'ping -c 3 8.8.8.8', kw: 'network connectivity internet' },
  { cmd: 'ip addr', kw: 'network ip interface wifi' },
  { cmd: 'getprop ro.build.version.release', kw: 'android version os' },
  { cmd: 'du -sh ~/server 2>/dev/null', kw: 'disk usage size folder' },
  { cmd: 'cat /proc/cpuinfo | head -20', kw: 'cpu processor hardware info' },
];

function termSend(data) {
  if (termSocket && termSocket.connected) termSocket.emit('term_input', data);
}

// ---- Shell cwd tracking + upload/download helpers ----
// Set by the static-site "TERM HERE" buttons via /terminal?dir=...
let termStartCwd = new URLSearchParams(location.search).get('dir') || null;
let currentTermCwd = null; // latest shell cwd reported by the server

function setTermCwd(cwd) {
  if (!cwd) return;
  currentTermCwd = cwd;
  const el = $('termCwd');
  if (el) { el.textContent = 'cwd: ' + cwd; el.title = cwd; }
}

function termWriteLine(text, color) {
  if (!term) return;
  const col = color || '32';
  term.write('\r\n\x1b[' + col + 'm' + text + '\x1b[0m\r\n');
}

function termUploadFiles(files) {
  if (!files || !files.length) return;
  const dir = currentTermCwd || '';
  if (!dir) { termWriteLine('no shell working directory known yet — wait for the prompt', '33'); return; }
  const fd = new FormData();
  let n = 0;
  for (const f of files) { fd.append('files', f, f.webkitRelativePath || f.name); n++; }
  termWriteLine('uploading ' + n + ' item(s) to ' + dir + ' …', '36');
  fetch('/api/term/upload?dir=' + encodeURIComponent(dir), { method: 'POST', body: fd })
    .then(r => r.json().catch(() => ({})))
    .then(d => {
      if (d.uploaded !== undefined) {
        termWriteLine('✓ uploaded ' + d.uploaded + ' file(s) to ' + d.dir, '32');
      } else {
        termWriteLine('✗ upload failed: ' + (d.error || 'unknown error'), '31');
      }
    })
    .catch(() => termWriteLine('✗ upload request failed', '31'));
}


// ---- DB-backed command history + custom commands ----

function recordTermCommand(cmd, source, keywords) {
  const body = new URLSearchParams({ cmd, source: source || 'typed' });
  if (keywords) body.set('keywords', keywords);
  fetch('/api/term/history', { method: 'POST', body }).catch(() => {});
}

function termRunCmd(cmd, source) {
  if (!cmd || !termSocket || !termSocket.connected || !term) return;
  // Only record to history if it's a typed command, not from templates/custom
  if (source === 'typed') {
    recordTermCommand(cmd, source);
  }
  // Insert command into terminal without auto-running
  termSend(cmd);
  const q = $('termSearch') ? $('termSearch').value.trim() : '';
  loadTermHistory(q);
}

async function loadTermHistory(q) {
  const box = $('termHistory');
  if (!box) return;
  try {
    const url = '/api/term/history?limit=100' + (q ? '&q=' + encodeURIComponent(q) : '');
    const data = await (await fetch(url)).json();
    const list = data.commands || [];
    box.innerHTML = '';
    if (!list.length) {
      box.innerHTML = '<div class="empty" style="padding:6px">' +
        (q ? 'no commands match "' + escapeHtml(q) + '"' : 'no commands yet') + '</div>';
      return;
    }
    list.forEach(c => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn dim mini hist-item';
      b.textContent = c.cmd;
      b.title = 're-run: ' + c.cmd + (c.runs > 1 ? ' (ran ' + c.runs + 'x)' : '') +
        (c.keywords ? ' — keywords: ' + c.keywords : '');
      b.addEventListener('click', () => termRunCmd(c.cmd));
      box.appendChild(b);
    });
    box.scrollTop = 0;
  } catch (_) {}
}

async function loadCustomCommands() {
  try {
    const data = await (await fetch('/api/term/history?source=custom&limit=100')).json();
    customCommands = (data.commands || []).map(c => ({ id: c.id, cmd: c.cmd, keywords: c.keywords }));
  } catch (_) {
    customCommands = [];
  }
}

function renderCommands(q) {
  const tpl = $('termTemplates');
  if (!tpl) return;
  tpl.innerHTML = '';
  const query = (q || '').toLowerCase().trim();
  // Only show matching commands when searching, hide custom commands by default
  const all = TERM_TEMPLATES.map(t => ({ cmd: t.cmd, kw: t.kw, custom: false }))
    .concat(customCommands.map(c => ({ cmd: c.cmd, kw: c.keywords || '', custom: true })));
  const items = query
    ? all.filter(t => (t.cmd + ' ' + t.kw).toLowerCase().includes(query))
    : []; // Show nothing when no search query
  if (!items.length) {
    tpl.innerHTML = '<div class="empty" style="padding:4px;color:var(--text-muted)">' +
      (query ? 'no commands match "' + escapeHtml(q) + '"' : 'search for commands: "delete", "copy", "move", "zip"…') + '</div>';
    return;
  }
  items.forEach(t => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn dim mini' + (t.custom ? ' custom' : '');
    b.textContent = t.cmd + (t.custom ? ' ★' : '');
    b.title = (t.custom ? 'custom command — keywords: ' + (t.kw || '—') : 'keywords: ' + t.kw);
    b.addEventListener('click', () => termRunCmd(t.cmd, t.custom ? 'custom' : 'template'));
    tpl.appendChild(b);
  });
}

function initTermSearch() {
  const searchEl = $('termSearch');
  if (!searchEl) return;
  searchEl.addEventListener('input', () => {
    const q = searchEl.value.trim();
    renderCommands(q);
    clearTimeout(termSearchTimer);
    termSearchTimer = setTimeout(() => loadTermHistory(q), 250);
  });
}

function initTermAdd() {
  const addBtn = $('termAddBtn');
  const form = $('termAddForm');
  if (!addBtn || !form) return;
  addBtn.addEventListener('click', () => {
    form.style.display = form.style.display === 'none' ? 'flex' : 'none';
    if (form.style.display === 'flex') $('termAddCmd').focus();
  });
  $('termAddCancel').addEventListener('click', () => { form.style.display = 'none'; });
  $('termAddSave').addEventListener('click', async () => {
    const cmd = $('termAddCmd').value.trim();
    const kw = $('termAddKw').value.trim();
    if (!cmd) return;
    const body = new URLSearchParams({ cmd, source: 'custom' });
    if (kw) body.set('keywords', kw);
    try {
      await fetch('/api/term/history', { method: 'POST', body });
      $('termAddCmd').value = ''; $('termAddKw').value = '';
      form.style.display = 'none';
      await loadCustomCommands();
      renderCommands($('termSearch').value.trim());
      loadTermHistory($('termSearch').value.trim());
    } catch (_) {}
  });
}

function initTerminal() {
  const holder = $('termXterm');
  if (!holder) return;
  if (typeof Terminal === 'undefined') {
    holder.innerHTML = '<div class="empty" style="padding:14px">xterm.js failed to load</div>';
    return;
  }
  term = new Terminal({
    cursorBlink: true,
    fontFamily: "'JetBrains Mono', 'Fira Code', 'SF Mono', Menlo, Consolas, monospace",
    fontSize: 12,
    scrollback: 3000,
    theme: {
      background: '#0a0a0a',
      foreground: '#cfe8d8',
      cursor: '#00ff88',
      cursorAccent: '#0a0a0a',
      selectionBackground: '#00ff8833',
      // Full ANSI palette so neofetch/fastfetch art renders in color.
      black: '#1e1e1e', red: '#ff5c57', green: '#5af78e', yellow: '#f3f99d',
      blue: '#57c7ff', magenta: '#ff6ac1', cyan: '#9aedfe', white: '#f1f1f0',
      brightBlack: '#686868', brightRed: '#ff5c57', brightGreen: '#5af78e',
      brightYellow: '#f3f99d', brightBlue: '#57c7ff', brightMagenta: '#ff6ac1',
      brightCyan: '#9aedfe', brightWhite: '#ffffff',
    },
  });
  term.open(holder);
  if (typeof FitAddon !== 'undefined') {
    termFit = new FitAddon.FitAddon();
    term.loadAddon(termFit);
    try { termFit.fit(); } catch (e) {}
  }
  term.onData((data) => {
    termSend(data);
    // Best-effort history capture of typed/pasted commands (saved to the DB).
    if (data === '\r') {
      const cmd = termBuf.trim();
      if (cmd) {
        recordTermCommand(cmd, 'typed');
        loadTermHistory($('termSearch') ? $('termSearch').value.trim() : '');
      }
      termBuf = '';
    } else {
      for (const ch of data) {
        if (ch === '\x7f' || ch === '\b') termBuf = termBuf.slice(0, -1);
        else if (/^[\x20-\x7e]$/.test(ch)) termBuf += ch;
      }
    }
  });

  termSocket = io('/term');
  termSocket.on('term_data', (d) => term && term.write(d));
  termSocket.on('term_cwd', (cwd) => setTermCwd(cwd));
  termSocket.on('connect', () => {
    if (termStartCwd) {
      termSocket.emit('term_cd', { cwd: termStartCwd });
      termStartCwd = null;
    }
    if (term) termSocket.emit('term_resize', { cols: term.cols, rows: term.rows });
  });
  // Heartbeat so the server reaps the shell if this tab is killed abruptly.
  setInterval(() => { if (termSocket && termSocket.connected) termSocket.emit('term_ping'); }, 15000);
  window.addEventListener('resize', () => {
    if (termFit) { try { termFit.fit(); } catch (e) {} }
    if (termSocket && termSocket.connected && term) {
      termSocket.emit('term_resize', { cols: term.cols, rows: term.rows });
    }
  });

  const upBtn = $('termUpBtn');
  const upDirBtn = $('termUpDirBtn');
  const upInput = $('termUpInput');
  const upDirInput = $('termUpDirInput');
  if (upBtn && upInput) {
    upBtn.addEventListener('click', () => upInput.click());
    upInput.addEventListener('change', () => { termUploadFiles(upInput.files); upInput.value = ''; });
  }
  if (upDirBtn && upDirInput) {
    upDirBtn.addEventListener('click', () => upDirInput.click());
    upDirInput.addEventListener('change', () => { termUploadFiles(upDirInput.files); upDirInput.value = ''; });
  }
  const dlBtn = $('termDlBtn');
  const dlPath = $('termDlPath');
  if (dlBtn && dlPath) {
    dlBtn.addEventListener('click', () => {
      const p = dlPath.value.trim();
      if (!p) { termWriteLine('enter a path to download first', '33'); return; }
      window.location = '/api/download?path=' + encodeURIComponent(p);
    });
    dlPath.addEventListener('keydown', (e) => { if (e.key === 'Enter') dlBtn.click(); });
  }
  const termPage = document.querySelector('.term-page');
  if (termPage) {
    termPage.addEventListener('dragover', (e) => { e.preventDefault(); termPage.classList.add('dragging'); });
    termPage.addEventListener('dragleave', (e) => {
      if (!termPage.contains(e.relatedTarget)) termPage.classList.remove('dragging');
    });
    termPage.addEventListener('drop', (e) => {
      e.preventDefault();
      termPage.classList.remove('dragging');
      if (e.dataTransfer) collectDroppedItems(e.dataTransfer, termUploadFiles);
    });
  }

  initTermSearch();
  initTermAdd();
  const ctrlC = $('termCtrlC');
  if (ctrlC) ctrlC.addEventListener('click', () => termSend('\x03'));
  const resetBtn = $('termReset');
  if (resetBtn) resetBtn.addEventListener('click', () => termSocket && termSocket.emit('term_reset'));
  const clearBtn = $('termClear');
  if (clearBtn) clearBtn.addEventListener('click', () => term && term.clear());
  const histClear = $('termHistClear');
  if (histClear) histClear.addEventListener('click', async () => {
    if (!confirm('Clear the command history database?')) return;
    try { await fetch('/api/term/history', { method: 'DELETE' }); loadTermHistory(''); } catch (_) {}
  });

  loadCustomCommands().then(() => {
    renderCommands($('termSearch') ? $('termSearch').value.trim() : '');
  });
  loadTermHistory('');
}

initTerminal();
