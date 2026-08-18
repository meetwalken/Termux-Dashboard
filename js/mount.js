/* ================= MOUNT (SFTP server + generated rclone mount kits) ================= */
const mountLine = $('mountStatusLine');
let mountOs = null;
let mountKit = null; // last generated kit {python, launcher, launcher_name, rclone_conf, ip, user, ssh_port}

function setMountLine(msg, isErr) {
  if (!mountLine) return;
  mountLine.textContent = msg;
  mountLine.className = 'sites-status' + (isErr ? ' err' : '');
}
function downloadBlob(name, text, mime) {
  const blob = new Blob([text], { type: mime || 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}

function renderMountStatus(s) {
  const box = $('mountStatus');
  if (!box) return;
  const row = (k, v, ok) =>
    '<div class="mount-row"><span>' + k + '</span><span class="' + (ok === undefined ? '' : ok ? 'ok' : 'red') + '">' + v + '</span></div>';
  const sshd = s.sshd_running
    ? '<span class="dot on"></span> RUNNING (port ' + s.ssh_port + ')'
    : '<span class="dot"></span> stopped';
  const host = s.host || 'termux.local';
  const html =
    row('SSHD (SFTP server)', sshd) +
    row('openssh installed', s.sshd_installed ? 'yes' : 'no', s.sshd_installed) +
    row('SFTP user', s.user) +
    row('Mount host', '<b>' + escapeHtml(host) + '</b> (always termux.local — the kit pins it in the PC hosts file)') +
    row('Mountable roots', 'home (' + s.home + ') · shared (' + s.shared + ')') +
    row('Auth', s.keys_exist ? 'password + ~/.ssh/authorized_keys present' : 'password (Termux login password)');
  box.innerHTML = html;
  const conn = $('mountConn');
  if (conn) conn.textContent = s.user + '@' + host + ':' + s.ssh_port;
  const btn = $('mountEnableBtn');
  if (btn) {
    btn.disabled = s.sshd_running;
    btn.textContent = s.sshd_running ? '✓ SFTP ENABLED' : '🟢 ENABLE SFTP (one click)';
  }
}

async function loadMountStatus() {
  try {
    const s = await sitesApi('/api/mount/status');
    renderMountStatus(s);
  } catch (e) { setMountLine('✗ ' + e.message, true); }
}

async function enableSftp() {
  const btn = $('mountEnableBtn');
  btn.disabled = true;
  btn.textContent = 'WORKING…';
  try {
    const d = await sitesApi('/api/mount/sftp/enable', { method: 'POST' });
    if (d.steps && d.steps.length) setMountLine('✓ ' + d.steps.join(' · '));
    renderMountStatus(d.status);
  } catch (e) { setMountLine('✗ ' + e.message, true); }
  btn.disabled = false;
  btn.textContent = '✓ SFTP ENABLED';
}

async function loadMountClients() {
  try {
    const d = await sitesApi('/api/mount/clients');
    const el = $('mountClientStatus');
    if (!el) return;
    const list = (d && d.clients) || [];
    if (!list.length) {
      el.innerHTML = '<div class="mount-row"><span>CLIENT</span><span class="red">no computer has reported yet — run mount_phone.py on your PC</span></div>';
      return;
    }
    const now = (d && d.now) || 0;
    el.innerHTML = list.map(c => {
      const ago = now && c.at ? Math.max(0, Math.round((now - c.at) / 60)) : 0;
      const seen = ago < 1 ? 'just now' : ago + ' min ago';
      const state = c.mounted
        ? '<span class="ok">MOUNTED as ' + escapeHtml(c.drive || '?') + '</span>'
        : '<span class="red">NOT MOUNTED</span>';
      return '<div class="mount-row"><span>' + escapeHtml(c.os || 'PC') + '</span><span>' + state + ' · ' + seen + '</span></div>';
    }).join('');
  } catch (e) { /* ignore transient */ }
}

async function pickOs(os) {
  mountOs = os;
  document.querySelectorAll('.mount-os .btn').forEach(b => {
    b.classList.toggle('active', b.dataset.os === os);
  });
  setMountLine('generating the ' + os.toUpperCase() + ' mount kit…');
  try {
    const d = await sitesApi('/api/mount/scripts', {
      method: 'POST',
      body: new URLSearchParams({ os }),
    });
    mountKit = d;
    const kit = $('mountKit');
    kit.style.display = 'block';
    const runBtn = $('mountDlRun');
    runBtn.textContent = '⬇ ' + d.launcher_name;
    const cmd = $('mountCmd');
    cmd.textContent = d.os === 'windows'
      ? 'python mount_phone.py            # mounts Termux home (Z:) + Phone Storage (Y:) hidden, auto-start at logon\npython mount_phone.py --unmount    # unmount + remove auto-start + clear sessions'
      : 'python3 mount_phone.py           # mounts Termux home + Phone Storage hidden, auto-start at boot\npython3 mount_phone.py --unmount   # unmount + remove auto-start + clear sessions';
    setMountLine('✓ kit ready for ' + d.os.toUpperCase() + ' — phone ' + d.host + ':' + d.ssh_port);
  } catch (e) { setMountLine('✗ ' + e.message, true); }
}

function initMountPage() {
  const bind = (id, fn) => { const e = $(id); if (e) e.addEventListener('click', fn); };
  bind('mountEnableBtn', enableSftp);
  bind('mountRefreshBtn', loadMountStatus);
  document.querySelectorAll('.mount-os .btn').forEach(b =>
    b.addEventListener('click', () => pickOs(b.dataset.os)));
  bind('mountDlPy', () => {
    if (mountKit) downloadBlob(mountKit.python_name || 'mount_phone.py', mountKit.python, 'text/x-python');
  });
  bind('mountDlRun', () => {
    if (mountKit) downloadBlob(mountKit.launcher_name || 'mount_phone.bat', mountKit.launcher);
  });
  bind('mountDlConf', () => {
    if (mountKit) downloadBlob('rclone.conf', mountKit.rclone_conf);
  });
  bind('mountDlUn', () => {
    if (mountKit) downloadBlob(mountKit.unmount_name || 'unmount_phone.bat', mountKit.unmount);
  });
  loadMountClients();
  setInterval(loadMountClients, 10000);
}
initMountPage();
loadMountStatus();
