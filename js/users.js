/* ================= USERS (admin only) ================= */
const usersStatus = $('usersStatus');

function setUsersStatus(msg, isErr) {
  if (!usersStatus) return;
  usersStatus.textContent = msg;
  usersStatus.className = 'sites-status' + (isErr ? ' err' : '');
}

async function loadUsers() {
  const body = $('usersBody');
  if (!body) return;
  try {
    const data = await sitesApi('/api/users');
    const users = data.users || [];
    const adminCount = users.filter(u => u.role === 'admin').length;
    const rows = users.map(u => {
      const isMe = me && u.username === me;
      const del = (isMe || (u.role === 'admin' && adminCount <= 1))
        ? (isMe ? '<span class="you">you</span>' : '')
        : `<button class="btn mini red" data-uname="${encodeURIComponent(u.username)}">DELETE</button>`;
      return `<tr><td>${escapeHtml(u.username)}</td>` +
        `<td class="role-${u.role}">${u.role}</td>` +
        `<td>${escapeHtml((u.created || '').slice(0, 19).replace('T', ' '))}</td>` +
        `<td style="text-align:right">${del}</td></tr>`;
    }).join('');
    body.innerHTML = rows || '<tr><td colspan="4" class="empty" style="padding:12px">no users</td></tr>';
  } catch (err) {
    setUsersStatus(err.message, true);
  }
}

function initUsersPage() {
  const form = $('usersForm');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = $('newUserName').value.trim();
    const password = $('newUserPass').value;
    const role = $('newUserRole').value;
    if (!username || !password) { setUsersStatus('enter username and password', true); return; }
    const btn = $('usersAddBtn');
    btn.disabled = true;
    try {
      const res = await sitesApi('/api/users', {
        method: 'POST',
        body: new URLSearchParams({ username, password, role }),
      });
      setUsersStatus(`added user "${res.username}" (${res.role})`);
      $('newUserName').value = ''; $('newUserPass').value = '';
      loadUsers();
    } catch (err) {
      const map = {
        'short-user': 'username must be at least 3 characters',
        'short-pass': 'password must be at least 6 characters',
        'taken': 'that username already exists',
        'one-admin': 'only one admin is allowed — the first account owns that role',
      };
      setUsersStatus(map[err.message] || err.message, true);
    } finally {
      btn.disabled = false;
    }
  });
  const body = $('usersBody');
  if (body) {
    body.addEventListener('click', async (e) => {
      const b = e.target.closest('button[data-uname]');
      if (!b) return;
      const uname = decodeURIComponent(b.dataset.uname);
      if (!confirm(`Delete user "${uname}"?`)) return;
      try {
        await sitesApi('/api/users/' + encodeURIComponent(uname), { method: 'DELETE' });
        setUsersStatus(`deleted ${uname}`);
        loadUsers();
      } catch (err) {
        setUsersStatus(err.message, true);
      }
    });
  }
}

initUsersPage();
loadUsers();
