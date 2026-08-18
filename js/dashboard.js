const CIRC = 2 * Math.PI * 50; // 314.159...

const socket = io({ transports: ['websocket', 'polling'], reconnection: true });

let lastCpuPct = 0;
let cpuPctSmoothed = 0;

/* ---------- Build the CPU cores bar dynamically ---------- */
function buildCores(n) {
  const wrap = $('cpuCores');
  wrap.innerHTML = '';
  for (let i = 0; i < n; i++) {
    const d = document.createElement('div');
    d.dataset.idx = i;
    d.style.background = '#1a1a1a';
    d.title = `C${i}`;
    wrap.appendChild(d);
  }
  // Label row under the bars (C0..Cn-1)
  const lbl = $('coreLabels');
  if (lbl) {
    lbl.innerHTML = '';
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span');
      s.textContent = `C${i}`;
      lbl.appendChild(s);
    }
  }
}

/* ---------- Build memory / storage square bar (20 cells) ---------- */
function buildSquares(id) {
  const wrap = $(id);
  wrap.innerHTML = '';
  for (let i = 0; i < 20; i++) {
    const d = document.createElement('div');
    d.style.background = '#1a1a1a';
    wrap.appendChild(d);
  }
}
buildSquares('memSquares');
buildSquares('storSquares');

/* ---------- Render neofetch details ---------- */
function renderNeofetch(dev) {
  if (!dev) return;
  $('asciiBlock').innerHTML = (dev.ascii_art || [])
    .map(row => {
      const t = (row && row.text) || (typeof row === 'string' ? row : '');
      const k = (row && row.kind) || 'outline';
      if (k === 'mix') {
        // Color eye-like characters yellow, rest green
        const eyeRe = /[oO>_\-\\]/g;
        const html = t.split('').map(ch =>
          eyeRe.test(ch)
            ? `<span class="eye">${escapeHtml(ch)}</span>`
            : `<span class="outline">${escapeHtml(ch)}</span>`
        ).join('');
        return html;
      }
      return `<span class="${k}">${escapeHtml(t)}</span>`;
    })
    .join('\n');
  $('userLine').innerHTML = `<b style="color:var(--green)">${dev.user}</b>@<b style="color:var(--green)">${dev.host_short || 'localhost'}</b>`;
  const nf = $('neofetch');
  const row = (k, v, cls='') => `<div class="k">${k}:</div><div class="v ${cls}">${v}</div>`;
  nf.innerHTML = [
    row('OS',       dev.os,         'g'),
    row('Host',     dev.host,       ''),
    row('Kernel',   dev.kernel,     ''),
    row('Date',     '<span id="nfDate">----</span>', 'r'),
    row('Time',     '<span id="nfTime">--:--:--</span>', ''),
    row('Uptime',   dev.uptime,     ''),
    row('Packages', dev.packages,   ''),
    row('Shell',    dev.shell,      ''),
    row('DE',       dev.de,         ''),
    row('WM',       dev.wm,         ''),
    row('Terminal', dev.terminal,   ''),
    row('CPU',      `${dev.cpu} <span class="v y">(${cpuFreqGHz()} GHz)</span>`),
    row('GPU',      dev.gpu,        ''),
    row('Memory',   dev.memory,     'g'),
    row('Swap',     dev.swap,       'o'),
    row('Disk',     dev.disk,       'r'),
    row('Network',  `${dev.iface} • <span class="v y">${dev.domain || dev.ip}</span>`),
    row('Load',     dev.load,       'o'),
    row('Battery',  `<span id="nfBat">--%</span> <span class="v y">[--]</span>`),
    row('Locale',   dev.locale,     ''),
  ].join('');
  $('promptLine').innerHTML = `<span style="color:var(--green)">${dev.user}@${dev.host_short || 'localhost'}</span>:~$ <span class="cursor"></span>`;
}

let _cpuFreq = 0;
function cpuFreqGHz() { return _cpuFreq ? _cpuFreq.toFixed(2) : '1.80'; }

/* ---------- Donut helper ---------- */
function setDonut(id, percent) {
  const c = $(id);
  const off = CIRC * (1 - Math.max(0, Math.min(100, percent)) / 100);
  c.setAttribute('stroke-dashoffset', off);
}

/* ---------- Update functions ---------- */
function updateCpu(d) {
  // smooth a bit so it doesn't jitter every second
  cpuPctSmoothed = cpuPctSmoothed * 0.4 + (d.total || 0) * 0.6;
  $('cpuPct').textContent = cpuPctSmoothed.toFixed(0);
  $('cpuTotal').textContent = (d.total || 0).toFixed(1);
  _cpuFreq = d.freq_ghz || 0;
  const cores = d.per_core || [];
  // build bar if size changed
  if ($('cpuCores').children.length !== cores.length) buildCores(cores.length);
  const wrap = $('cpuCores').children;
  for (let i = 0; i < wrap.length; i++) {
    const v = cores[i] || 0;
    let color;
    if (v < 35) color = '#00d6ff';
    else if (v < 70) color = '#ffd60a';
    else color = '#ff2d5f';
    wrap[i].style.background = i < cores.length * (cpuPctSmoothed/100)
      ? color
      : '#1a1a1a';
  }
  $('cpuSub').innerHTML = `<span style="color:var(--text-dim)">${d.cores_phys||0} cores • ${d.model||'Cortex'} @ ${cpuFreqGHz()}GHz</span>`;
}

function updateMem(d) {
  $('memPct').textContent = (d.percent || 0).toFixed(0);
  $('memUsed').textContent = `${(d.used_gb||0).toFixed(2)} GB used`;
  $('memFree').textContent = `${(d.free_gb||0).toFixed(2)} GB free`;
  $('memTotal').textContent = `${(d.total_gb||0).toFixed(2)} GB`;
  $('memCache').textContent = `${(d.cached_gb||0).toFixed(2)} GB`;
  const cells = $('memSquares').children;
  const lit = Math.round((d.percent || 0) / 5);
  for (let i = 0; i < cells.length; i++) {
    cells[i].style.background = i < lit ? '#00ff88' : '#1a1a1a';
  }
  // donut
  setDonut('memDonut', d.percent || 0);
  $('memDonutPct').textContent = `${(d.percent||0).toFixed(0)}%`;
  $('memDonutDetail').textContent = `${(d.used_gb||0).toFixed(2)} / ${(d.total_gb||0).toFixed(2)} GB`;
  $('memDonutUsed').textContent  = `${(d.used_gb||0).toFixed(2)} USED GB`;
  $('memDonutFree').textContent  = `${(d.free_gb||0).toFixed(2)} FREE GB`;
}

function updateStor(d) {
  $('storPct').textContent = (d.percent || 0).toFixed(0);
  $('storUsed').textContent = `${(d.used_gb||0).toFixed(1)} GB used`;
  $('storFree').textContent = `${(d.free_gb||0).toFixed(1)} GB free`;
  $('storTotal').textContent = `${(d.total_gb||0).toFixed(1)} GB`;
  $('storSystem').textContent = `${(d.used_gb||0).toFixed(1)} GB`;
  const cells = $('storSquares').children;
  const lit = Math.round((d.percent || 0) / 5);
  for (let i = 0; i < cells.length; i++) {
    cells[i].style.background = i < lit ? '#ff2d5f' : '#1a1a1a';
  }
  setDonut('storDonut', d.percent || 0);
  $('storDonutPct').textContent = `${(d.percent||0).toFixed(0)}%`;
  $('storDonutDetail').textContent = `${(d.used_gb||0).toFixed(1)} / ${(d.total_gb||0).toFixed(1)} GB`;
  $('storDonutUsed').textContent = `${(d.used_gb||0).toFixed(1)} USED GB`;
  $('storDonutFree').textContent = `${(d.free_gb||0).toFixed(1)} FREE GB`;
}

// Shared temperature-zone advice for both the battery and the SoC/CPU
// sensor (same ladder as the backend Telegram alerts: hot at 35 °C,
// very hot at 40 °C). Returns { color, advice }.
function tempAdvice(t) {
  let color = '#00ff88', advice = 'Normal — optimal operating range';
  if (t < 10)      { color = '#4cc9f0'; advice = 'Very cold — avoid charging until it warms up'; }
  else if (t < 15) { color = '#4cc9f0'; advice = 'Cold — battery drains faster; keep the phone warm'; }
  else if (t < 30) { color = '#00ff88'; advice = 'Normal — optimal operating range'; }
  else if (t < 35) { color = '#ffd60a'; advice = 'Warm — fine, but avoid charging under heavy load'; }
  else if (t < 40) { color = '#ff9f1c'; advice = 'Hot — stop charging and close heavy apps'; }
  else if (t < 45) { color = '#ff2d5f'; advice = 'Very hot — let it cool down before further use'; }
  else             { color = '#ff2d5f'; advice = 'Dangerously hot — power down or remove the case'; }
  return { color, advice };
}

// Paint one temperature row: value + zone-colored suggestion line. Shows
// `unavailableMsg` when the sensor reports no usable value.
function applyTemp(valueEl, suggEl, temp, unavailableMsg) {
  const t = temp || 0;
  if (t > 0 && valueEl && suggEl) {
    valueEl.textContent = `${t.toFixed(1)} °C`;
    const z = tempAdvice(t);
    valueEl.style.color = z.color;
    suggEl.textContent = z.advice;
    suggEl.style.color = z.color;
    suggEl.style.borderLeftColor = z.color;
  } else if (suggEl) {
    if (valueEl) {
      valueEl.textContent = '--';
      valueEl.style.color = '';
    }
    suggEl.textContent = unavailableMsg;
    suggEl.style.color = '';
    suggEl.style.borderLeftColor = '';
  }
}

function updateBattery(d) {
  $('batPct').textContent = d.percent || 0;
  $('batFill').style.width = `${d.percent || 0}%`;
  let color = '#00ff88';
  if ((d.percent||0) < 20) color = '#ff2d5f';
  else if ((d.percent||0) < 50) color = '#ffd60a';
  $('batFill').style.background = color;
  const isCharging = /charg/i.test(d.status || '') || /connected/i.test(d.plugged || '');
  $('batBolt').style.visibility = isCharging ? 'visible' : 'hidden';
  $('batPlugged').textContent = d.plugged || 'UNPLUGGED';
  $('batStatus').textContent  = d.status || 'Unknown';
  applyTemp($('batTemp'), $('batTempSugg'), d.temperature, 'Temperature unavailable right now');
  applyTemp($('socTemp'), $('socTempSugg'), d.soc_temp, 'SoC sensor unavailable on this device');
  // PHONE TEMP dashboard card (the big one next to LOAD AVG)
  const tBig = $('tempBig');
  if (tBig) {
    const tempSugg = $('tempSugg');
    if (d.temperature) {
      const z = tempAdvice(d.temperature);
      tBig.textContent = Number(d.temperature).toFixed(1) + ' °C';
      tBig.style.color = z.color;
      if (tempSugg) { tempSugg.textContent = z.advice; tempSugg.style.color = z.color; }
    } else {
      tBig.textContent = '--';
      if (tempSugg) { tempSugg.textContent = 'battery sensor unavailable'; tempSugg.style.color = ''; }
    }
    const socEl = $('tempSoc');
    const socSugg = $('tempSocSugg');
    if (socEl) {
      if (d.soc_temp) {
        const z = tempAdvice(d.soc_temp);
        socEl.textContent = Number(d.soc_temp).toFixed(1) + ' °C';
        socEl.style.color = z.color;
        if (socSugg) { socSugg.textContent = z.advice; socSugg.style.color = z.color; }
      } else {
        socEl.textContent = '--';
        socEl.style.color = '';
        if (socSugg) { socSugg.textContent = 'SoC sensor unavailable on this device'; socSugg.style.color = ''; }
      }
    }
  }
  $('batVolt').textContent    = `${(d.voltage||0).toFixed(2)} V`;
  $('batHealth').textContent  = d.health || 'Unknown';
  const nfBat = $('nfBat');
  if (nfBat) nfBat.textContent = `${d.percent||0}%`;
  const nfBatTag = document.querySelector('#neofetch .v.y');
  // update neofetch battery tag if present
  const batteryRow = Array.from(document.querySelectorAll('#neofetch .k'))
    .find(el => el.textContent.startsWith('Battery'));
  if (batteryRow) {
    const v = batteryRow.nextElementSibling;
    if (v) v.innerHTML = `${d.percent||0}% <span class="v y">[${d.plugged||'UNPLUGGED'}]</span>`;
  }
}

function updateProcs(rows) {
  const body = $('procBody');
  if (!rows || !rows.length) {
    body.innerHTML = `<tr><td colspan="5" style="color:var(--text-dim);text-align:center;padding:18px">No processes</td></tr>`;
    return;
  }
  // Build once with stable rows; we replace to keep ordering by CPU
  body.innerHTML = rows.map(p => `
    <tr>
      <td class="pid-cell num">${p.pid}</td>
      <td class="user-cell">${escapeHtml(p.user || '')}</td>
      <td class="cpu-cell num">${(p.cpu||0).toFixed(1)}</td>
      <td class="mem-cell num">${(p.mem||0).toFixed(1)}</td>
      <td class="cmd-cell">${escapeHtml(p.cmd || '')}</td>
    </tr>
  `).join('');
}


function updateNet(d) {
  // Show termux.local:5000 (the mDNS hostname + HTTPS port), not the IP.
  const dom = d.domain || d.ip || '0.0.0.0';
  $('netIp').innerHTML = escapeHtml(dom);
  $('netIface').textContent = `${d.iface || 'wlan0'} • ${dom}`;
  $('netRx').textContent = `${(d.rx_kbs||0).toFixed(0)} KB/s`;
  $('netTx').textContent = `${(d.tx_kbs||0).toFixed(0)} KB/s`;
  $('netRxTotal').textContent = `${(d.rx_total_mb||0).toFixed(0)} MB`;
  $('netTxTotal').textContent = `${(d.tx_total_mb||0).toFixed(0)} MB`;
  $('ftNet').textContent = dom;
}

function updateLoad(d) {
  $('load1').textContent = (d.l1 || 0).toFixed(2);
  $('load1v').textContent = (d.l1 || 0).toFixed(2);
  $('load5v').textContent = (d.l5 || 0).toFixed(2);
  $('load15v').textContent = (d.l15 || 0).toFixed(2);
  const cap = 4.0; // visualize loadavg up to 4.0 = 100%
  $('loadBar1').style.width  = `${Math.min(100, (d.l1||0)  / cap * 100)}%`;
  $('loadBar5').style.width  = `${Math.min(100, (d.l5||0)  / cap * 100)}%`;
  $('loadBar15').style.width = `${Math.min(100, (d.l15||0) / cap * 100)}%`;
  $('ftLoad').textContent = (d.l1 || 0).toFixed(2);
}

let deviceOffset = null; // seconds: device epoch - local epoch (backend clock skew)
let deviceTzSec = null;  // seconds: device's UTC offset (phone's timezone)

// 12-hour format with AM/PM, in the PHONE's local timezone.
function fmtClock(sec) {
  const d = new Date((sec + (deviceTzSec || 0)) * 1000);
  let h = d.getUTCHours();
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12; if (h === 0) h = 12;
  const p = (n) => String(n).padStart(2, '0');
  return `${h}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} ${ampm}`;
}

function updateTop(payload) {
  // Derive the phone's UTC offset from its local ts_full string once per payload.
  const full = payload.ts_full || '';
  const m = full.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
  if (m && payload.ts_unix) {
    deviceTzSec = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) / 1000 - payload.ts_unix;
  }
  if (payload.ts_unix) deviceOffset = payload.ts_unix - Date.now() / 1000;
  $('topTs').textContent = payload.ts_unix ? fmtClock(payload.ts_unix) : (payload.ts || '--:--:--');
  const dEl = $('topTsDate'); if (dEl) dEl.textContent = full.split(' ')[0] || '----';
  const nd = $('nfDate'); if (nd) nd.textContent = full.split(' ')[0] || '----';
  const t = $('nfTime'); if (t) t.textContent = payload.ts_unix ? fmtClock(payload.ts_unix) : (full.split(' ')[1] || '');
  $('ftDate').textContent = full.split(' ')[0] || '';
  $('ftUptime').textContent = payload.uptime || '--';
  $('ftProcs').textContent  = payload.proc_count || 0;
}

// Tick the device clock smoothly between payloads — anchored to the
// backend's ts_unix, so it shows the phone's real time, not the PC's.
setInterval(() => {
  if (deviceOffset == null) return;
  const el = $('topTs');
  if (el) el.textContent = fmtClock(Date.now() / 1000 + deviceOffset);
}, 250);

/* ---------- Stats consistency check (used+free vs total, percent vs used/total) ---------- */
const CONS_EPS = 0.25;   // GB tolerance — backend disk reads can differ by ~0.1 GB
const CONS_EPS_PCT = 2;  // percentage points — catches a used<->free swap (sum is invariant)
function checkStatsConsistency(p) {
  const flag = (headId, msg) => {
    console.warn('[dashboard] ' + msg);
    const head = $(headId);
    if (head && !head.querySelector('.cons-badge')) {
      const b = document.createElement('span');
      b.className = 'cons-badge';
      b.textContent = '⚠';
      b.title = msg;
      head.appendChild(b);
    }
  };
  const unflag = (headId) => {
    const head = $(headId);
    if (head) { const b = head.querySelector('.cons-badge'); if (b) b.remove(); }
  };
  const check = (headId, label, x) => {
    const bad = [];
    if (x.total_gb > 0) {
      const sum = (x.used_gb || 0) + (x.free_gb || 0);
      if (Math.abs(sum - x.total_gb) > CONS_EPS)
        bad.push(`used+free (${(x.used_gb||0).toFixed(2)} + ${(x.free_gb||0).toFixed(2)}) != total (${(x.total_gb||0).toFixed(2)})`);
      const pct = (x.used_gb || 0) / x.total_gb * 100;
      if (x.percent > 0 && Math.abs(pct - x.percent) > CONS_EPS_PCT)
        bad.push(`percent (${(x.percent||0).toFixed(1)}%) != used/total (${pct.toFixed(1)}%)`);
    }
    if (bad.length) flag(headId, `${label}: ${bad.join('; ')}`);
    else unflag(headId);
  };
  if (p.memory  && (p.memory.total_gb  || 0) > 0) check('memCardHead',  'MEMORY',  p.memory);
  if (p.storage && (p.storage.total_gb || 0) > 0) check('storCardHead', 'STORAGE', p.storage);
}

/* ---------- Apply a single payload ---------- */
function applyPayload(p) {
  if (!p || p.error) return;
  if (p.cpu)     updateCpu(p.cpu);
  if (p.memory)  updateMem(p.memory);
  if (p.storage) updateStor(p.storage);
  if (p.battery) updateBattery(p.battery);
  if (p.net)     updateNet(p.net);
  if (p.load)    updateLoad(p.load);
  if (p.processes) updateProcs(p.processes);
  checkStatsConsistency(p);
  updateTop(p);
}

/* ---------- WebSocket ---------- */
socket.on('connect', () => { $('toast').classList.remove('show'); });
socket.on('disconnect', () => { $('toast').classList.add('show'); });
socket.on('stats', applyPayload);

/* ---------- Initial load: device info + snapshot (independent) ---------- */
async function fetchJSON(url) {
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } catch (e) {
    console.warn('fetch failed', url, e);
    return null;
  }
}

async function bootstrap() {
  const dev = await fetchJSON('/api/device');
  if (dev) renderNeofetch(dev);
  const snap = await fetchJSON('/api/snapshot');
  if (snap) applyPayload(snap);
}
bootstrap();

/* If WebSocket never delivers, fall back to REST polling */
setTimeout(() => {
  if (!socket.connected) {
    setInterval(async () => {
      try {
        const snap = await fetch('/api/snapshot').then(r => r.json());
        applyPayload(snap);
      } catch (e) {}
    }, 2000);
  }
}, 3000);

