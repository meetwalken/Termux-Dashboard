/* ================= SETTINGS (account / telegram / ports) ================= */
async function loadPorts() {
  const body = $('portsBody');
  try {
    const data = await sitesApi('/api/ports');
    const rows = [];
    (data.dashboard || []).forEach(p => rows.push({ service: 'dashboard', name: 'dashboard', port: p, running: true }));
    (data.sites || []).forEach(s => rows.push({ service: 'static site', name: s.name, port: s.port, running: s.running }));
    (data.apps || []).forEach(a => rows.push({ service: 'app', name: a.name, port: a.port, running: a.running }));
    rows.sort((a, b) => a.port - b.port);
    if (body) body.innerHTML = rows.map(r =>
      `<tr><td>${escapeHtml(r.service)}</td><td>${escapeHtml(r.name)}</td>` +
      `<td class="num">${r.port}</td>` +
      `<td>${r.running ? '<span class="ok">running</span>' : '<span class="dim">configured</span>'}</td></tr>`
    ).join('') || '<tr><td colspan="4" class="empty" style="padding:12px">no services yet</td></tr>';
    const summary = rows.map(r => r.port + ' (' + r.name + ')').join(', ');
    const siteHint = $('sitePortsHint'), appHint = $('appPortsHint');
    if (siteHint) siteHint.textContent = summary ? 'used ports: ' + summary : '';
    if (appHint) appHint.textContent = summary ? 'used ports: ' + summary : '';
  } catch (_) {
    const h = $('sitePortsHint'); if (h) h.textContent = 'ports unavailable';
  }
}

async function loadTelegramCfg() {
  try {
    const data = await sitesApi('/api/telegram');
    const hint = $('tgTokenHint');
    if (hint) hint.textContent = data.token_set
      ? 'a token is set — leave blank to keep it'
      : 'not configured yet';
    const chat = $('tgChatId');
    if (chat && !chat.value) chat.value = data.chat_id || '';
  } catch (_) {}
}

function initSettingsPage() {
  const creds = $('credsForm');
  if (creds) {
    creds.addEventListener('submit', async (e) => {
      e.preventDefault();
      const st = $('credsStatus');
      st.textContent = ''; st.className = 'sites-status';
      const current = $('credCurrent').value;
      const username = $('credUsername').value.trim();
      const password = $('credPassword').value;
      if (!current) { st.textContent = 'enter your current password'; st.className = 'sites-status err'; return; }
      const btn = $('credSaveBtn');
      btn.disabled = true;
      try {
        const body = new URLSearchParams({ current_password: current });
        if (username) body.set('username', username);
        if (password) body.set('password', password);
        const res = await sitesApi('/api/me/credentials', { method: 'POST', body });
        st.textContent = `account updated — you are now "${res.user}"`;
        me = res.user;
        $('credCurrent').value = ''; $('credPassword').value = '';
        const u = $('credUsername'); if (u) { u.value = ''; u.placeholder = res.user; }
      } catch (err) {
        const map = {
          'bad-current-password': 'current password is wrong',
          'short-user': 'username must be at least 3 characters',
          'taken': 'that username is already taken',
          'short-pass': 'password must be at least 6 characters',
        };
        st.textContent = map[err.message] || err.message;
        st.className = 'sites-status err';
      } finally { btn.disabled = false; }
    });
  }
  const tg = $('tgForm');
  if (tg) {
    tg.addEventListener('submit', async (e) => {
      e.preventDefault();
      const st = $('tgStatus');
      st.textContent = ''; st.className = 'sites-status';
      const btn = $('tgSaveBtn'); btn.disabled = true;
      try {
        const body = new URLSearchParams({
          token: $('tgToken').value,
          chat_id: $('tgChatId').value.trim(),
        });
        const res = await sitesApi('/api/telegram', { method: 'POST', body });
        st.textContent = res.enabled
          ? 'Telegram enabled ✔'
          : 'saved (need both a token and a chat id to enable)';
        $('tgToken').value = '';
        loadTelegramCfg();
      } catch (err) {
        st.textContent = err.message;
        st.className = 'sites-status err';
      } finally { btn.disabled = false; }
    });
    const tst = $('tgTestBtn');
    if (tst) {
      tst.addEventListener('click', async () => {
        const st = $('tgStatus');
        st.textContent = 'sending…'; st.className = 'sites-status';
        try {
          await sitesApi('/api/telegram/test', { method: 'POST' });
          st.textContent = 'test message sent — check your Telegram ✔';
        } catch (err) {
          const map = {
            'not-configured': 'save a token and chat id first',
            'send-failed': 'send failed — check the token and that the bot can message this chat',
          };
          st.textContent = map[err.message] || err.message;
          st.className = 'sites-status err';
        }
      });
    }
  }
  loadPorts();
  loadTelegramCfg();
}

initSettingsPage();
