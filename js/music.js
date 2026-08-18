/* ================= MUSIC (browser player over server storage) ================= */
const M = {
  tracks: [], index: -1, shuffle: false, repeat: 0,
  view: 'all', folders: [], favs: new Set(), playlists: {},
  audioCtx: null, analyser: null, visOn: false, raf: null,
};
const mpAudio = $('mpAudio');
const MUS_AUD_EXTS = ['mp3', 'm4a', 'aac', 'ogg', 'oga', 'opus', 'flac', 'wav'];
const MUS_MIMES = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac', wav: 'audio/wav' };
function escHtml(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function musFmtSize(n) {
  n = n || 0;
  if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
  if (n < 1073741824) return (n / 1048576).toFixed(1) + ' MB';
  return (n / 1073741824).toFixed(2) + ' GB';
}
function musFmtTime(s) {
  if (s == null || !isFinite(s)) return '0:00';
  s = Math.floor(s);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
function setMusStatus(msg, isErr) {
  const s = $('musStatus');
  if (s) { s.textContent = msg; s.className = 'sites-status' + (isErr ? ' err' : ''); }
}
async function loadMusic() {
  await Promise.all([loadMusFolders(), loadMusFavs(), loadMusPlaylists()]);
  if (M.view.startsWith('folder:')) loadMusTracks(M.view.slice(7));
  else if (M.view.startsWith('playlist:')) renderMusPlaylist(M.view.slice(9));
  else if (M.view === 'fav') renderMusList(Array.from(M.favs).map(p => ({ path: p, name: p.split('/').pop(), dir: '♥', size: 0 })), '♥ FAVORITES');
  else loadMusTracks('__all__');
}
async function loadMusFolders() {
  try {
    const d = await (await fetch('/api/music/folders')).json();
    M.folders = d.folders || [];
    const box = $('musFolders');
    if (!box) return;
    box.innerHTML = '';
    for (const f of M.folders) {
      const b = document.createElement('button');
      b.className = 'music-nav-item' + (M.view === 'folder:' + f.path ? ' active' : '');
      b.title = f.path;
      b.innerHTML = '📁 <span>' + escHtml(f.name) + '</span><span class="cnt">' + f.count + '</span>';
      b.addEventListener('click', () => { M.view = 'folder:' + f.path; loadMusTracks(f.path); });
      box.appendChild(b);
    }
    if (!M.folders.length) box.innerHTML = '<span class="hint">no music folders yet — upload some!</span>';
  } catch (e) { setMusStatus('folders: ' + e.message, true); }
}
async function loadMusFavs() {
  try {
    const d = await (await fetch('/api/music/favorites')).json();
    M.favs = new Set(d.favorites || []);
  } catch (_) {}
}
async function loadMusPlaylists() {
  try {
    const d = await (await fetch('/api/music/playlists')).json();
    M.playlists = d.playlists || {};
    const list = $('musPlList');
    if (!list) return;
    list.innerHTML = '';
    const names = Object.keys(M.playlists);
    if (!names.length) { list.innerHTML = '<span class="hint">none yet</span>'; return; }
    for (const name of names) {
      const b = document.createElement('button');
      b.className = 'music-nav-item' + (M.view === 'playlist:' + name ? ' active' : '');
      b.innerHTML = '🎵 <span>' + escHtml(name) + '</span><span class="cnt">' + M.playlists[name].length + '</span>';
      b.addEventListener('click', () => renderMusPlaylist(name));
      list.appendChild(b);
      const x = document.createElement('button');
      x.className = 'x'; x.textContent = '✕'; x.title = 'delete playlist';
      x.addEventListener('click', async (ev) => {
        ev.stopPropagation();
        if (!confirm('Delete playlist "' + name + '"?')) return;
        await fetch('/api/music/playlists/' + encodeURIComponent(name), { method: 'DELETE' }).catch(() => {});
        loadMusPlaylists();
      });
      b.appendChild(x);
    }
  } catch (_) {}
}
async function loadMusTracks(folder) {
  const body = $('musBody');
  if (!body) return;
  body.innerHTML = '<tr><td colspan="5" style="padding:14px;color:var(--text-dim);font-size:11px">loading…</td></tr>';
  try {
    const d = await (await fetch('/api/music/tracks?folder=' + encodeURIComponent(folder))).json();
    M.view = 'folder:' + folder;
    renderMusList(d.tracks || [], d.folder || 'MUSIC');
    document.querySelectorAll('.music-nav-item').forEach(n => n.classList.remove('active'));
    const box = $('musFolders');
    if (box) {
      Array.from(box.children).forEach(c => {
        if (c.title === folder) c.classList.add('active');
      });
    }
  } catch (e) { setMusStatus('tracks: ' + e.message, true); }
}
function renderMusList(tracks, title) {
  const body = $('musBody');
  if (!body) return;
  $('musTitle').textContent = title || 'MUSIC';
  M.tracks = tracks || [];
  M.index = -1;
  body.innerHTML = '';
  if (!M.tracks.length) {
    body.innerHTML = '<tr><td colspan="5" style="padding:14px;color:var(--text-dim);font-size:11px">nothing here — pick a folder or upload music</td></tr>';
    return;
  }
  M.tracks.forEach((t, i) => body.appendChild(musRow(t, i)));
}
function musStreamUrl(p) { return '/api/music/stream?path=' + encodeURIComponent(p); }
function musRow(t, i) {
  const tr = document.createElement('tr');
  tr.className = 'mus-row';
  if (i === M.index) tr.classList.add('playing');
  // drag the track OUT of the browser -> downloads it (to desktop/phone).
  tr.draggable = true;
  tr.addEventListener('dragstart', (e) => {
    const url = musStreamUrl(t.path);
    const ext = t.name.includes('.') ? t.name.split('.').pop().toLowerCase() : '';
    const mime = MUS_MIMES[ext] || 'audio/mpeg';
    e.dataTransfer.setData('DownloadURL', mime + ':' + t.name + ':' + url);
    e.dataTransfer.setData('text/uri-list', url);
    e.dataTransfer.setData('text/plain', url);
    e.dataTransfer.effectAllowed = 'copy';
  });
  const playTd = document.createElement('td');
  playTd.className = 'mus-ico'; playTd.textContent = i === M.index ? '♪' : '▶';
  playTd.title = 'play';
  playTd.addEventListener('click', () => playIndex(i));
  const nameTd = document.createElement('td');
  nameTd.innerHTML = '<span class="mus-name">' + escHtml(t.name) + '</span>';
  nameTd.addEventListener('click', () => playIndex(i));
  const dirTd = document.createElement('td');
  dirTd.textContent = t.dir || '—';
  const sizeTd = document.createElement('td');
  sizeTd.textContent = t.size ? musFmtSize(t.size) : '—';
  const actTd = document.createElement('td');
  actTd.style.textAlign = 'right'; actTd.style.whiteSpace = 'nowrap';
  const dl = document.createElement('a');
  dl.className = 'btn dim mini'; dl.textContent = '⬇'; dl.title = 'download this track';
  dl.href = '/api/music/download?path=' + encodeURIComponent(t.path); dl.setAttribute('download', t.name);
  dl.addEventListener('click', (ev) => ev.stopPropagation());
  actTd.appendChild(dl);
  const fav = document.createElement('button');
  fav.className = 'btn mini' + (M.favs.has(t.path) ? '' : ' dim');
  fav.textContent = M.favs.has(t.path) ? '♥' : '♡';
  fav.title = 'favorite';
  fav.addEventListener('click', () => toggleFav(t.path));
  actTd.appendChild(fav);
  if (M.view.startsWith('playlist:')) {
    const rm = document.createElement('button');
    rm.className = 'btn red mini'; rm.textContent = '✕'; rm.title = 'remove from playlist';
    rm.addEventListener('click', async () => {
      const name = M.view.slice(9);
      const fd = new URLSearchParams({ path: t.path, remove: '1' });
      await fetch('/api/music/playlists/' + encodeURIComponent(name), { method: 'POST', body: fd }).catch(() => {});
      renderMusPlaylist(name);
      loadMusPlaylists();
    });
    actTd.appendChild(rm);
  }
  tr.append(playTd, nameTd, dirTd, sizeTd, actTd);
  return tr;
}
function renderMusPlaylist(name) {
  M.view = 'playlist:' + name;
  const paths = M.playlists[name] || [];
  renderMusList(paths.map(p => ({ path: p, name: p.split('/').pop(), dir: name, size: 0 })), '🎵 ' + name);
  document.querySelectorAll('.music-nav-item').forEach(n => n.classList.remove('active'));
  const list = $('musPlList');
  if (list) Array.from(list.children).forEach(c => { if (c.textContent.includes(name)) c.classList.add('active'); });
}
async function toggleFav(path) {
  const faved = M.favs.has(path);
  const r = await fetch('/api/music/favorites', {
    method: faved ? 'DELETE' : 'POST',
    body: new URLSearchParams({ path }),
  }).catch(() => null);
  if (!r) return;
  if (faved) M.favs.delete(path); else M.favs.add(path);
  if (M.view === 'fav') {
    renderMusList(Array.from(M.favs).map(p => ({ path: p, name: p.split('/').pop(), dir: '♥', size: 0 })), '♥ FAVORITES');
  }
  const row = document.querySelector('#musBody tr.playing');
  if (row) {
    const btn = row.querySelector('.btn');
    if (btn) { btn.textContent = M.favs.has(path) ? '♥' : '♡'; btn.classList.toggle('dim', !M.favs.has(path)); }
  }
  updateFavBtn();
}
function playIndex(i) {
  if (!M.tracks || !M.tracks.length) return;
  if (i < 0) i = 0;
  if (i >= M.tracks.length) i = 0;
  M.index = i;
  const t = M.tracks[i];
  mpAudio.src = musStreamUrl(t.path);
  mpAudio.playbackRate = parseInt($('mpSpeed').value, 10) / 100;
  $('mpTitle').textContent = t.name;
  $('mpArtist').textContent = t.dir && t.dir !== '♥' && !M.view.startsWith('playlist:') ? t.dir : 'playing';
  $('mpCur').textContent = '0:00';
  $('mpFill').style.width = '0%';
  updateFavBtn();
  document.querySelectorAll('#musBody tr').forEach((r, ri) => r.classList.toggle('playing', ri === i));
  document.querySelectorAll('#musBody tr .mus-ico').forEach((c, ci) => { c.textContent = ci === i ? '♪' : '▶'; });
  if (M.visOn) {
    loadCover(t.path);
    const vt = $('visTitle'); if (vt) vt.textContent = t.name;
    const vs = $('visSub'); if (vs) vs.textContent = t.dir || '';
  }
  const p = mpAudio.play();
  if (p) p.catch(() => setMusStatus('tap play to start audio', true));
}
function nextTrack(auto) {
  let i;
  if (M.shuffle && M.tracks.length > 1) {
    do { i = Math.floor(Math.random() * M.tracks.length); } while (i === M.index);
  } else {
    i = M.index + 1;
    if (i >= M.tracks.length) {
      if (M.repeat === 1 || auto === undefined) i = 0;
      else return; // stop at the end when repeat is off
    }
  }
  playIndex(i);
}
function prevTrack() {
  if (mpAudio.currentTime > 3) { mpAudio.currentTime = 0; return; }
  let i = M.index - 1;
  if (i < 0) i = M.tracks.length - 1;
  playIndex(i);
}
function updateFavBtn() {
  const b = $('mpFav');
  if (!b) return;
  const t = M.tracks[M.index];
  const faved = t && M.favs.has(t.path);
  b.textContent = faved ? '♥' : '♡';
  b.classList.toggle('faved', !!faved);
}
/* visualizer: Web Audio analyser, bass-weighted bars */
function setupVis() {
  if (M.audioCtx) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    const src = ctx.createMediaElementSource(mpAudio);
    const an = ctx.createAnalyser();
    an.fftSize = 256;
    an.smoothingTimeConstant = 0.8;
    src.connect(an);
    an.connect(ctx.destination);
    M.audioCtx = ctx; M.analyser = an;
  } catch (e) { console.warn('visualizer unavailable:', e); }
}
function sizeVisCanvas() {
  const c = $('visCanvas');
  if (!c) return;
  const dpr = window.devicePixelRatio || 1;
  c.width = Math.floor(window.innerWidth * dpr);
  c.height = Math.floor(window.innerHeight * dpr);
  c.style.width = window.innerWidth + 'px';
  c.style.height = window.innerHeight + 'px';
  const ctx = c.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
// Cover / banner image for the current track (same folder as the audio).
function loadCover(path) {
  const img = $('visCover'), no = $('visNoCover');
  if (!img) return;
  if (!path) { img.classList.remove('on'); if (no) no.classList.add('on'); return; }
  const u = '/api/music/cover?path=' + encodeURIComponent(path);
  const probe = new Image();
  probe.onload = () => { img.src = u; img.classList.add('on'); if (no) no.classList.remove('on'); };
  probe.onerror = () => { img.classList.remove('on'); if (no) no.classList.add('on'); };
  probe.src = u;
}
function showVis() {
  const full = $('visFull');
  if (!full) return;
  setupVis();
  sizeVisCanvas();
  M.visOn = true;
  full.classList.add('on');
  const t = M.tracks[M.index];
  if (t) {
    loadCover(t.path);
    const vt = $('visTitle'); if (vt) vt.textContent = t.name;
    const vs = $('visSub'); if (vs) vs.textContent = t.dir || '';
  }
  if (M.audioCtx && M.audioCtx.state === 'suspended') M.audioCtx.resume();
  if (!M.raf) drawVis();
}
function hideVis() {
  M.visOn = false;
  if (M.raf) { cancelAnimationFrame(M.raf); M.raf = null; }
  const full = $('visFull');
  if (full) full.classList.remove('on');
}
function drawVis() {
  if (!M.visOn) return;
  const canvas = $('visCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = window.innerWidth, h = window.innerHeight;
  const t = performance.now() / 1000;
  const playing = mpAudio && !mpAudio.paused;
  // rainbow hue drifts slowly over time; bass pulses the backdrop.
  const hueShift = (t * 18) % 360;
  const data = new Uint8Array(M.analyser ? M.analyser.frequencyBinCount : 128);
  if (M.analyser) M.analyser.getByteFrequencyData(data);
  let bass = 0;
  if (M.analyser && playing) {
    for (let b = 0; b < 8; b++) bass += data[b] || 0;
    bass = (bass / (8 * 255));
  }
  const bg = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.72);
  bg.addColorStop(0, 'hsla(' + ((hueShift + 160) % 360) + ', 70%, ' + (10 + bass * 10) + '%, 1)');
  bg.addColorStop(0.55, 'hsla(' + ((hueShift + 200) % 360) + ', 60%, 7%, 1)');
  bg.addColorStop(1, '#020403');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2;
  const R = Math.max(70, Math.min(190, Math.min(w, h) * 0.17));
  const bars = 140, gap = 26;
  for (let i = 0; i < bars; i++) {
    const ang = (i / bars) * Math.PI * 2 - Math.PI / 2;
    let v = 0;
    if (M.analyser && playing) {
      const bin = Math.floor((i / bars) * (data.length - 1));
      v = (data[bin] || 0) / 255;
    } else {
      // gentle idle animation before/without playback
      v = 0.16 + 0.12 * Math.sin(t * 2 + i * 0.35);
    }
    const len = 6 + v * (Math.min(w, h) * 0.20);
    const x0 = cx + Math.cos(ang) * (R + gap);
    const y0 = cy + Math.sin(ang) * (R + gap);
    const x1 = cx + Math.cos(ang) * (R + gap + len);
    const y1 = cy + Math.sin(ang) * (R + gap + len);
    // full rainbow: hue walks around the ring and shifts with time
    const hue = (hueShift + i * (360 / bars) * 2.2 + v * 40) % 360;
    ctx.strokeStyle = 'hsla(' + hue + ', 100%, ' + (52 + v * 40) + '%, ' + (0.6 + v * 0.4) + ')';
    ctx.lineWidth = 2 + v * 3;
    ctx.lineCap = 'round';
    ctx.shadowBlur = 8 + v * 14;
    ctx.shadowColor = 'rgba(0,255,150,.55)';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(0,255,150,.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, R + gap + 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,255,150,.06)';
  ctx.beginPath();
  ctx.arc(cx, cy, R - 8, 0, Math.PI * 2);
  ctx.stroke();
  M.raf = requestAnimationFrame(drawVis);
}
function uploadTracks(files) {
  if (!files || !files.length) return;
  const dir = M.view.startsWith('folder:') ? M.view.slice(7) : '';
  const fd = new FormData();
  for (const f of files) fd.append('files', f, f.name);
  setMusStatus('uploading ' + files.length + ' track(s)…');
  fetch('/api/music/upload?dir=' + encodeURIComponent(dir), { method: 'POST', body: fd })
    .then(r => r.json().catch(() => ({})))
    .then(d => {
      if (d.uploaded !== undefined) {
        setMusStatus('✓ uploaded ' + d.uploaded + ' track(s)');
        loadMusFolders();
        loadMusic();
      } else setMusStatus('✗ upload failed: ' + (d.error || 'unknown'), true);
    })
    .catch(() => setMusStatus('✗ upload request failed', true));
}
function initMusicPage() {
  const bind = (id, fn) => { const e = $(id); if (e) e.addEventListener('click', fn); };
  bind('musAllBtn', () => { M.view = 'all'; loadMusTracks('__all__'); });
  bind('musFavBtn', () => {
    M.view = 'fav';
    renderMusList(Array.from(M.favs).map(p => ({ path: p, name: p.split('/').pop(), dir: '♥', size: 0 })), '♥ FAVORITES');
    document.querySelectorAll('.music-nav-item').forEach(n => n.classList.remove('active'));
  });
  bind('musPlAdd', async () => {
    const name = prompt('New playlist name:');
    if (!name) return;
    try {
      const r = await fetch('/api/music/playlists', { method: 'POST', body: new URLSearchParams({ name }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || ('HTTP ' + r.status));
      loadMusPlaylists();
    } catch (e) { setMusStatus('✗ ' + e.message, true); }
  });
  bind('musUpBtn', () => { const i = $('musUpInput'); if (i) i.click(); });
  const upIn = $('musUpInput');
  if (upIn) upIn.addEventListener('change', () => {
    uploadTracks(Array.from(upIn.files));
    upIn.value = '';
  });
  // Drop audio files (or folders) anywhere on the music page — card, track
  // table, even the individual rows — to upload them into the selected
  // folder. Document-level handlers make it work no matter where the drop
  // lands inside #page-music (the draggable rows used to swallow drops).
  const musPageEl = $('page-music') || document.querySelector('.music-page');
  const musDropZone = document.querySelector('.music-main') || musPageEl;
  function musDropIsFileDrag(dt) {
    return dt && Array.from(dt.types || []).includes('Files');
  }
  function musHandleDrop(dt) {
    if (!dt) return;
    musDropZone && musDropZone.classList.remove('dragging');
    collectDroppedItems(dt, (all) => {
      const aud = (all || []).filter(f => MUS_AUD_EXTS.includes((f.name || '').split('.').pop().toLowerCase()));
      if (aud.length) uploadTracks(aud);
      else setMusStatus('no audio files in that drop', true);
    });
  }
  document.addEventListener('dragover', (e) => {
    if (musPageEl && musPageEl.contains(e.target) && musDropIsFileDrag(e.dataTransfer)) {
      e.preventDefault();
      musDropZone && musDropZone.classList.add('dragging');
    }
  });
  document.addEventListener('dragleave', (e) => {
    if (!musPageEl || !musPageEl.contains(e.relatedTarget)) musDropZone && musDropZone.classList.remove('dragging');
  });
  document.addEventListener('drop', (e) => {
    if (!musPageEl || !musPageEl.contains(e.target)) return;
    e.preventDefault();
    musHandleDrop(e.dataTransfer);
  });
  bind('mpPlay', () => {
    if (M.index < 0 && M.tracks.length) { playIndex(0); return; }
    if (M.audioCtx && M.audioCtx.state === 'suspended') M.audioCtx.resume();
    if (mpAudio.paused) mpAudio.play(); else mpAudio.pause();
  });
  bind('mpNext', () => nextTrack());
  bind('mpPrev', prevTrack);
  bind('mpShuffle', () => { M.shuffle = !M.shuffle; $('mpShuffle').classList.toggle('on', M.shuffle); });
  bind('mpRepeat', () => {
    M.repeat = (M.repeat + 1) % 3;
    const b = $('mpRepeat');
    b.textContent = M.repeat === 2 ? '🔂' : '🔁';
    b.classList.toggle('on', M.repeat !== 0);
  });
  bind('mpFav', () => {
    const t = M.tracks[M.index];
    if (t) toggleFav(t.path);
  });
  bind('musVisShow', () => { if (M.visOn) hideVis(); else showVis(); });
  bind('visClose', hideVis);
  window.addEventListener('resize', () => { if (M.visOn) sizeVisCanvas(); });
  const vol = $('mpVol');
  if (vol) vol.addEventListener('input', () => { mpAudio.volume = vol.value / 100; });
  const spd = $('mpSpeed');
  if (spd) spd.addEventListener('input', () => {
    mpAudio.playbackRate = spd.value / 100;
    $('mpSpeedLbl').textContent = (spd.value / 100).toFixed(1) + 'x';
  });
  const bar = $('mpBar');
  if (bar) bar.addEventListener('click', (e) => {
    if (!mpAudio.duration) return;
    const r = bar.getBoundingClientRect();
    mpAudio.currentTime = ((e.clientX - r.left) / r.width) * mpAudio.duration;
  });

  /* ---- fullscreen visualizer controls (appear on mouse move) ---- */
  const visFull = $('visFull');
  const visCtl = $('visControls');
  let visCtlTimer = null;
  function visCtlShow() {
    if (!visCtl) return;
    visCtl.classList.add('on');
    if (visCtlTimer) clearTimeout(visCtlTimer);
    visCtlTimer = setTimeout(() => visCtl.classList.remove('on'), 2600);
  }
  if (visFull && visCtl) {
    visFull.addEventListener('mousemove', visCtlShow);
    visFull.addEventListener('touchstart', visCtlShow, { passive: true });
  }
  const vPlay = $('visPlay'), vPrev = $('visPrev'), vNext = $('visNext');
  if (vPlay) vPlay.addEventListener('click', () => {
    if (M.index < 0 && M.tracks.length) { playIndex(0); return; }
    if (mpAudio.paused) mpAudio.play(); else mpAudio.pause();
  });
  if (vPrev) vPrev.addEventListener('click', prevTrack);
  if (vNext) vNext.addEventListener('click', () => nextTrack());
  const vBar = $('visBar');
  if (vBar) vBar.addEventListener('click', (e) => {
    if (!mpAudio.duration) return;
    const r = vBar.getBoundingClientRect();
    mpAudio.currentTime = ((e.clientX - r.left) / r.width) * mpAudio.duration;
  });
  const vVol = $('visVol');
  if (vVol) vVol.addEventListener('input', () => { mpAudio.volume = vVol.value / 100; if (vol) vol.value = vVol.value; });
  const vSpd = $('visSpeed');
  if (vSpd) vSpd.addEventListener('input', () => {
    mpAudio.playbackRate = vSpd.value / 100;
    if (spd) spd.value = vSpd.value;
  });
  function visSyncControls() {
    if (vPlay) vPlay.textContent = mpAudio.paused ? '▶' : '⏸';
    if (vVol && vol) vVol.value = vol.value;
    if (vSpd && spd) vSpd.value = spd.value;
  }
  mpAudio.addEventListener('loadedmetadata', () => {
    $('mpDur').textContent = musFmtTime(mpAudio.duration);
    const vd = $('visDur'); if (vd) vd.textContent = musFmtTime(mpAudio.duration);
  });
  mpAudio.addEventListener('timeupdate', () => {
    $('mpCur').textContent = musFmtTime(mpAudio.currentTime);
    if (mpAudio.duration) $('mpFill').style.width = (mpAudio.currentTime / mpAudio.duration * 100) + '%';
    const vc = $('visCur'), vf = $('visFill');
    if (vc) vc.textContent = musFmtTime(mpAudio.currentTime);
    if (vf && mpAudio.duration) vf.style.width = (mpAudio.currentTime / mpAudio.duration * 100) + '%';
  });
  mpAudio.addEventListener('ended', () => {
    if (M.repeat === 2) { mpAudio.currentTime = 0; mpAudio.play(); return; }
    nextTrack(true);
  });
  mpAudio.addEventListener('play', () => { $('mpPlay').textContent = '⏸'; visSyncControls(); });
  mpAudio.addEventListener('pause', () => { $('mpPlay').textContent = '▶'; visSyncControls(); });
}
initMusicPage();
loadMusic();
