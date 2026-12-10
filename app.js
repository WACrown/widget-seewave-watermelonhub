(() => {
  'use strict';

  // ---------------------------------------------------------------------------
  // Layout constants
  // ---------------------------------------------------------------------------
  const DIVS_Y = 8;          // fixed vertical graticule divisions
  const VPD_MIN = 1e-6;
  const VPD_MAX = 1e6;
  const OFF_STEP = 0.25;     // div per +/- click
  const STRIP_W = 20;        // left control strip width
  const VPD_SEQ = [1, 2, 5];

  // ---------------------------------------------------------------------------
  // Channel colors / theme palettes
  // ---------------------------------------------------------------------------
  const THEME_COLORS = {
    light: {
      ch: ['#ca8a04', '#0891b2', '#7c3aed', '#16a34a', '#ea580c', '#db2777'],
      bg: '#ffffff',
      gridMajor: 'rgba(100,116,139,0.45)',
      gridMinor: 'rgba(148,163,184,0.30)',
      text: '#64748b',
      brown: '#b45309',
      brownSoft: 'rgba(180,83,9,0.38)',
      frame: 'rgba(148,163,184,0.85)',
      frameOuter: 'rgba(203,213,225,0.9)',
      axisTitle: 'rgba(100,116,139,0.9)',
      cursor: 'rgba(51,65,85,0.38)',
      cursorOutline: 'rgba(255,255,255,.95)',
      tText: '#b45309',
      traceGlow: 0,
      dotGlow: 0,
      selFill: 'rgba(8,145,178,0.10)',
      selEdge: 'rgba(8,145,178,0.55)',
      selLabelBg: 'rgba(255,255,255,0.94)',
      selLabelBorder: 'rgba(8,145,178,0.28)',
      selLabelText: '#0e7490',
      btnFill: 'rgba(255,255,255,.92)',
      btnEdge: 'rgba(148,163,184,.75)',
      zeroLine: 0.30
    },
    dark: {
      ch: ['#ffe000', '#22d3ee', '#c084fc', '#4ade80', '#fb923c', '#f472b6'],
      bg: '#000000',
      gridMajor: 'rgba(132,154,178,0.34)',
      gridMinor: 'rgba(110,132,154,0.14)',
      text: '#8b9bb0',
      brown: '#c07a3e',
      brownSoft: 'rgba(192,122,62,0.42)',
      frame: 'rgba(78,119,168,0.55)',
      frameOuter: 'rgba(30,48,74,0.9)',
      axisTitle: 'rgba(126,144,164,0.9)',
      cursor: 'rgba(226,235,247,0.35)',
      cursorOutline: 'rgba(0,0,0,.8)',
      tText: '#d99a63',
      traceGlow: 6,
      dotGlow: 8,
      selFill: 'rgba(56,189,248,0.10)',
      selEdge: 'rgba(125,211,252,0.65)',
      selLabelBg: 'rgba(5,8,12,0.8)',
      selLabelBorder: 'rgba(125,211,252,0.3)',
      selLabelText: '#bae6fd',
      btnFill: 'rgba(10,16,26,.9)',
      btnEdge: 'rgba(120,150,190,.45)',
      zeroLine: 0.35
    }
  };

  const CHANNEL_META = {};
  for (let i = 1; i <= 6; i++) {
    CHANNEL_META[i] = { color: THEME_COLORS.light.ch[i - 1], label: `CH${i}` };
  }
  const COL = {};
  Object.assign(COL, THEME_COLORS.light);
  let currentTheme = 'light';

  // ---------------------------------------------------------------------------
  // DOM
  // ---------------------------------------------------------------------------
  const wrap = document.getElementById('chartWrap');
  const canvas = document.getElementById('chart');
  const ctx = canvas.getContext('2d');
  const base = document.createElement('canvas');
  const bctx = base.getContext('2d');
  const readout = document.getElementById('readout');
  const readoutBody = document.getElementById('readoutBody');
  const readoutRows = document.getElementById('readoutRows');
  const roTime = document.getElementById('roTime');
  const legend = document.getElementById('legend');
  const dataMeta = document.getElementById('dataMeta');
  const dataDialog = document.getElementById('dataDialog');
  const dataStatus = document.getElementById('dataStatus');
  const currentSource = document.getElementById('currentSource');
  const currentPath = document.getElementById('currentPath');
  const fileInput = document.getElementById('fileInput');
  const dropzone = document.getElementById('dropzone');
  const useBuiltin = document.getElementById('useBuiltin');
  const dataClose = document.getElementById('dataClose');
  const dataCancel = document.getElementById('dataCancel');
  const dataErrorBox = document.getElementById('dataError');
  const dataErrorTitle = document.getElementById('dataErrorTitle');
  const dataErrorMsg = document.getElementById('dataErrorMsg');
  const errorUpload = document.getElementById('errorUpload');
  const errorBuiltin = document.getElementById('errorBuiltin');
  const loadingBox = document.getElementById('loading');
  const helpBtn = document.getElementById('helpBtn');
  const helpDialog = document.getElementById('helpDialog');
  const helpClose = document.getElementById('helpClose');
  const helpCancel = document.getElementById('helpCancel');
  const themeBtn = document.getElementById('themeBtn');
  const fsBtn = document.getElementById('fsBtn');
  const lockBtn = document.getElementById('lockBtn');
  const dataBtn = document.getElementById('dataBtn');
  const rangePanel = document.getElementById('rangePanel');
  const rangeTime = document.getElementById('rangeTime');
  const rangeTable = document.getElementById('rangeTable');
  const clearRange = document.getElementById('clearRange');
  const toastEl = document.getElementById('toast');

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------
  let dataset = null;
  let times = null, n = 0, t0 = 0, tEnd = 0;
  let presentChannels = [];
  let byId = {};
  let visible = {};
  let chState = {};          // id -> { vpd, off }  (volts/div, offset in div)
  let selectedId = null;
  let legendRefs = {};
  let readoutRefs = {};

  let dataSpan = 1, minXSpan = 1e-6, maxXSpan = 1;
  let xInitial = { min: 0, max: 1 };
  let view = { xmin: 0, xmax: 1 };
  let W = 0, H = 0, dpr = 1;
  let plot = { l: 32, t: 26, w: 100, h: 100 };
  let hover = null;
  let selection = null;
  let drag = null;
  let hold = null;
  let raf = 0, baseDirty = true;

  let blockId = null;
  let currentAsset = '';
  let currentFileName = '内置数据';
  let sourceLabel = '内置数据';
  let builtinDataset = null;
  let savedView = null;
  let pendingState = null;
  let locked = false;
  let initToken = 0;
  let uiBusy = false;

  let lastYWheel = 0;
  let toastTimer = 0;

  // ---------------------------------------------------------------------------
  // Small helpers
  // ---------------------------------------------------------------------------
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const x2t = x => view.xmin + (x - plot.l) / plot.w * (view.xmax - view.xmin);
  const t2x = t => plot.l + (t - view.xmin) / (view.xmax - view.xmin) * plot.w;

  function divH() {
    return Math.max(1, plot.h / DIVS_Y);
  }
  function centerY() {
    return plot.t + plot.h / 2;
  }
  function yOf(ch, v) {
    const st = chState[ch.id];
    if (!st) return centerY();
    return centerY() - st.off * divH() - (v / st.vpd) * divH();
  }
  function vOf(ch, y) {
    const st = chState[ch.id];
    if (!st) return 0;
    return (centerY() - st.off * divH() - y) / divH() * st.vpd;
  }

  function stripLeft() {
    return Math.max(2, plot.l - STRIP_W - 2);
  }
  function bandTop() {
    return plot.t + 30;
  }
  function bandBottom() {
    return plot.t + plot.h - 30;
  }
  function offLimit() {
    if (plot.h < 60) return DIVS_Y / 2;
    return Math.max(0.5, (plot.h / 2 - 30) / divH());
  }
  function clampOff(v) {
    const lim = offLimit();
    return clamp(Number.isFinite(v) ? v : 0, -lim, lim);
  }

  function nice125Up(raw) {
    if (!isFinite(raw) || raw <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const m = raw / p;
    const k = m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10;
    return clamp(k * p, VPD_MIN, VPD_MAX);
  }

  function stepVpd(id, dir) {
    const st = chState[id];
    if (!st) return;
    const p = Math.pow(10, Math.floor(Math.log10(st.vpd)));
    const m = st.vpd / p;
    let idx = 0, best = Infinity;
    for (let i = 0; i < VPD_SEQ.length; i++) {
      const d = Math.abs(Math.log(m / VPD_SEQ[i]));
      if (d < best) { best = d; idx = i; }
    }
    let i2 = idx + (dir > 0 ? 1 : -1);
    let base = p;
    if (i2 > 2) { i2 = 0; base *= 10; }
    if (i2 < 0) { i2 = 2; base /= 10; }
    st.vpd = clamp(VPD_SEQ[i2] * base, VPD_MIN, VPD_MAX);
    syncLegendVpd(id);
    requestRender(true);
  }

  function stepOffset(id, dir) {
    const st = chState[id];
    if (!st) return;
    if (!visible[id]) { toast(`CH${id} 已隐藏，先点图例显示`); return; }
    st.off = clampOff(st.off + dir * OFF_STEP);
    requestRender(true);
  }

  function niceStep(raw) {
    if (!isFinite(raw) || raw <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const m = raw / p;
    const choices = [1, 2, 5, 10];
    let best = choices[0];
    for (const c of choices) {
      if (Math.abs(Math.log(m / c)) < Math.abs(Math.log(m / best))) best = c;
    }
    return best * p;
  }

  function unitForTime(span) {
    if (span >= 1) return { scale: 1, unit: 's' };
    if (span >= 1e-3) return { scale: 1e3, unit: 'ms' };
    if (span >= 1e-6) return { scale: 1e6, unit: 'µs' };
    return { scale: 1e9, unit: 'ns' };
  }

  function decimalsFor(step, scale) {
    const s = Math.abs(step * scale);
    if (s >= 1) return 0;
    if (s >= 0.1) return 1;
    if (s >= 0.01) return 2;
    if (s >= 0.001) return 3;
    return 4;
  }

  function fmtTick(v, scale, dec) {
    let x = v * scale;
    if (Math.abs(x) < Math.pow(10, -dec) / 2) x = 0;
    let s = x.toFixed(dec);
    if (/^-0(\.0+)?$/.test(s)) s = '0';
    return s.replace('-', '−');
  }

  function fmtTime(t) {
    const a = Math.abs(t);
    if (a < 1e-9) return '0 ms';
    if (a < 1e-6) return (t * 1e9).toFixed(1) + ' ns';
    if (a < 1e-3) return (t * 1e6).toFixed(3) + ' µs';
    if (a < 1) return (t * 1e3).toFixed(3) + ' ms';
    return t.toFixed(3) + ' s';
  }

  function fmtVolt(v) {
    if (v == null || !isFinite(v)) return '—';
    const a = Math.abs(v);
    if (a < 1e-6) return '0.0 mV';
    if (a >= 1) return v.toFixed(3) + ' V';
    if (a >= 1e-3) return (v * 1e3).toFixed(1) + ' mV';
    return (v * 1e3).toFixed(3) + ' mV';
  }

  function fmtVpd(v) {
    if (!isFinite(v) || v <= 0) return '—';
    const a = Math.abs(v);
    if (a >= 1) return v.toFixed(2) + ' V/div';
    if (a >= 1e-3) {
      const x = v * 1e3;
      return (x >= 10 ? x.toFixed(1) : x.toFixed(2)) + ' mV/div';
    }
    const x = v * 1e6;
    return (x >= 10 ? x.toFixed(1) : x.toFixed(2)) + ' µV/div';
  }

  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('show');
      toastEl.hidden = true;
    }, 1800);
  }

  function roundRectPath(g, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + rr, y);
    g.arcTo(x + w, y, x + w, y + h, rr);
    g.arcTo(x + w, y + h, x, y + h, rr);
    g.arcTo(x, y + h, x, y, rr);
    g.arcTo(x, y, x + w, y, rr);
    g.closePath();
  }

  function readableOn(hex) {
    const s = String(hex).replace('#', '');
    if (s.length !== 6) return '#ffffff';
    const r = parseInt(s.slice(0, 2), 16);
    const g = parseInt(s.slice(2, 4), 16);
    const b = parseInt(s.slice(4, 6), 16);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum > 0.62 ? '#0f172a' : '#ffffff';
  }

  // ---------------------------------------------------------------------------
  // CSV parser
  // ---------------------------------------------------------------------------
  function splitLine(line, delim) {
    return line.split(delim).map(s => s.trim().replace(/^"(.*)"$/, '$1').trim());
  }

  function normalizeHeader(s) {
    return s.replace(/^\uFEFF/, '').trim().replace(/^"(.*)"$/, '$1').trim().toUpperCase();
  }

  function parseCSV(text) {
    const lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/);
    let headerIdx = -1, delim = ',', header = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      for (const d of [',', '\t', ';']) {
        if (!line.includes(d)) continue;
        const parts = splitLine(line, d).map(normalizeHeader);
        const hasTime = parts.some(p => p === 'TIME');
        const hasChannel = parts.some(p => /^CH\s*[1-6]$/.test(p));
        if (hasTime && hasChannel) {
          headerIdx = i;
          delim = d;
          header = parts;
          break;
        }
      }
      if (headerIdx >= 0) break;
    }
    if (headerIdx < 0) throw new Error('未找到表头：请确保 CSV 包含 TIME 和 CH1…CH6 列名。');

    const timeCol = header.indexOf('TIME');
    if (timeCol < 0) throw new Error('表头中缺少 TIME 列。');

    const cols = {};
    for (let i = 0; i < header.length; i++) {
      const m = /^CH\s*([1-6])$/.exec(header[i]);
      if (m && cols[m[1]] === undefined) cols[m[1]] = i;
    }
    const ids = Object.keys(cols).map(Number).sort((a, b) => a - b);
    if (!ids.length) throw new Error('表头中没有找到 CH1…CH6 列。');

    let timeArr = [];
    const valArrs = {};
    for (const id of ids) valArrs[id] = [];

    let dataStarted = false;
    for (let i = headerIdx + 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const parts = splitLine(line, delim);
      const t = parseFloat(parts[timeCol]);
      if (!isFinite(t)) {
        if (dataStarted) break;
        continue;
      }
      dataStarted = true;
      timeArr.push(t);
      for (const id of ids) {
        const v = parseFloat(parts[cols[id]]);
        valArrs[id].push(isFinite(v) ? v : NaN);
      }
    }

    const count = timeArr.length;
    if (count < 2) throw new Error('没有解析到有效数据行。');

    let sorted = true;
    for (let i = 1; i < count; i++) {
      if (timeArr[i] < timeArr[i - 1]) { sorted = false; break; }
    }
    if (!sorted) {
      const order = Array.from({ length: count }, (_, i) => i).sort((a, b) => timeArr[a] - timeArr[b]);
      const sortedTimes = new Float64Array(count);
      for (let i = 0; i < count; i++) sortedTimes[i] = timeArr[order[i]];
      const sortedVals = {};
      for (const id of ids) {
        const src = valArrs[id];
        const dst = new Float32Array(count);
        for (let i = 0; i < count; i++) dst[i] = src[order[i]];
        sortedVals[id] = dst;
      }
      timeArr = sortedTimes;
      for (const id of ids) valArrs[id] = sortedVals[id];
    } else {
      timeArr = Float64Array.from(timeArr);
      for (const id of ids) valArrs[id] = Float32Array.from(valArrs[id]);
    }
    if (!(timeArr[count - 1] > timeArr[0])) throw new Error('时间列范围无效。');

    const channels = [];
    for (const id of ids) {
      const values = valArrs[id];
      let hasValue = false;
      for (let i = 0; i < count; i++) {
        if (isFinite(values[i])) { hasValue = true; break; }
      }
      if (hasValue) {
        channels.push({
          id,
          label: CHANNEL_META[id].label,
          color: CHANNEL_META[id].color,
          values
        });
      }
    }
    if (!channels.length) throw new Error('通道列中没有有效数值。');

    const byId = {};
    for (const ch of channels) byId[ch.id] = ch;

    return {
      times: timeArr,
      n: count,
      t0: timeArr[0],
      tEnd: timeArr[count - 1],
      channels,
      byId
    };
  }

  // ---------------------------------------------------------------------------
  // Time index helpers
  // ---------------------------------------------------------------------------
  function lowerIndex(t) {
    let lo = 0, hi = n;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (times[mid] < t) lo = mid + 1; else hi = mid;
    }
    return lo;
  }

  function upperIndex(t) {
    let lo = 0, hi = n;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (times[mid] <= t) lo = mid + 1; else hi = mid;
    }
    return lo;
  }

  function nearestIndex(t) {
    let lo = 0, hi = n;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (times[mid] < t) lo = mid + 1; else hi = mid;
    }
    if (lo <= 0) return 0;
    if (lo >= n) return n - 1;
    return (t - times[lo - 1] <= times[lo] - t) ? lo - 1 : lo;
  }

  // ---------------------------------------------------------------------------
  // Per-channel vertical view
  // ---------------------------------------------------------------------------
  function autoFitChannel(ch) {
    let maxAbs = 0;
    const values = ch.values;
    for (let i = 0; i < n; i++) {
      const v = values[i];
      if (!isFinite(v)) continue;
      const a = Math.abs(v);
      if (a > maxAbs) maxAbs = a;
    }
    const halfUsable = (DIVS_Y / 2) * 0.9;
    const raw = maxAbs > 0 ? maxAbs / halfUsable : 1;
    return { vpd: nice125Up(raw), off: 0 };
  }

  function parseSavedView(raw) {
    if (!raw) return null;
    try {
      const obj = JSON.parse(raw);
      if (!obj || typeof obj !== 'object' || !obj.ch || typeof obj.ch !== 'object') return null;
      return obj;
    } catch (err) {
      return null;
    }
  }

  function readStateParam() {
    try {
      const raw = new URLSearchParams(window.location.search).get('state');
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (!obj || typeof obj !== 'object') return null;
      return obj;
    } catch (err) {
      return null;
    }
  }

  function applyViewState(forceAuto) {
    const source = !forceAuto && pendingState && pendingState.ch
      ? pendingState.ch
      : (!forceAuto && savedView ? savedView.ch : null);
    for (const ch of presentChannels) {
      const saved = source ? source[String(ch.id)] : null;
      if (saved && isFinite(Number(saved.vpd)) && Number(saved.vpd) > 0) {
        chState[ch.id] = {
          vpd: clamp(Number(saved.vpd), VPD_MIN, VPD_MAX),
          off: clampOff(Number(saved.off))
        };
      } else {
        const fit = autoFitChannel(ch);
        chState[ch.id] = { vpd: fit.vpd, off: fit.off };
      }
    }
    syncLegendVpd();
  }

  function serializeView() {
    return JSON.stringify({
      v: 2,
      lock: locked,
      x: [Number(view.xmin.toPrecision(12)), Number(view.xmax.toPrecision(12))],
      ch: channelsPayload()
    });
  }

  // ---------------------------------------------------------------------------
  // Dataset apply / dynamic UI
  // ---------------------------------------------------------------------------
  function applyDataset(ds) {
    dataset = ds;
    times = ds.times;
    n = ds.n;
    t0 = ds.t0;
    tEnd = ds.tEnd;
    presentChannels = ds.channels;
    byId = ds.byId;

    visible = {};
    chState = {};
    for (const ch of presentChannels) visible[ch.id] = true;

    if (presentChannels.some(c => c.id === 1)) selectedId = 1;
    else selectedId = presentChannels[0].id;

    dataSpan = Math.max(tEnd - t0, 1e-12);
    minXSpan = Math.max(dataSpan / n * 8, 1e-15);
    maxXSpan = dataSpan * 8;
    xInitial = { min: t0, max: tEnd };
    view = { xmin: t0, xmax: tEnd };

    if (pendingState && Array.isArray(pendingState.x) && pendingState.x.length === 2) {
      const a = Number(pendingState.x[0]);
      const b = Number(pendingState.x[1]);
      if (isFinite(a) && isFinite(b) && b > a) {
        view.xmin = a;
        view.xmax = b;
        clampXView();
      }
    } else if (savedView && Array.isArray(savedView.x) && savedView.x.length === 2) {
      const a = Number(savedView.x[0]);
      const b = Number(savedView.x[1]);
      if (isFinite(a) && isFinite(b) && b > a) {
        view.xmin = a;
        view.xmax = b;
        clampXView();
      }
    }

    hover = null;
    selection = null;
    rangePanel.hidden = true;
    hideDataError();

    applyViewState(false);
    locked = !pendingState && !!(savedView && savedView.lock);
    pendingState = null;
    buildLegend();
    buildReadout();
    updateMeta();
    updateReadout();
    applyLockUi();
    baseDirty = true;
    requestRender(true);
  }

  function buildLegend() {
    legend.innerHTML = '';
    legendRefs = {};
    for (const ch of presentChannels) {
      const el = document.createElement('div');
      el.className = 'item';
      el.dataset.ch = String(ch.id);
      el.style.setProperty('--ring', ch.color);
      el.innerHTML = `<span class="dot" style="color:${ch.color}"></span><span class="lname">${ch.label}</span><span class="vpd"></span>`;
      el.addEventListener('click', () => onLegendClick(ch.id));
      legend.appendChild(el);
      legendRefs[ch.id] = el;
    }
    syncLegend();
  }

  function syncLegend() {
    for (const ch of presentChannels) {
      const el = legendRefs[ch.id];
      if (!el) continue;
      el.classList.toggle('off', !visible[ch.id]);
      el.classList.toggle('sel', ch.id === selectedId);
      const vpdEl = el.querySelector('.vpd');
      if (vpdEl && chState[ch.id]) vpdEl.textContent = fmtVpd(chState[ch.id].vpd);
    }
    const hasSel = selectedId != null && !!chState[selectedId];
    document.querySelectorAll('[data-zoom="yin"],[data-zoom="yout"]').forEach(b => {
      b.disabled = !hasSel || !visible[selectedId];
    });
  }

  function syncLegendVpd(id) {
    if (id != null) {
      const el = legendRefs[id];
      if (el && chState[id]) {
        const vpdEl = el.querySelector('.vpd');
        if (vpdEl) vpdEl.textContent = fmtVpd(chState[id].vpd);
      }
      return;
    }
    syncLegend();
  }

  function onLegendClick(id) {
    if (locked) return;
    if (selectedId !== id) {
      selectedId = id;
    } else {
      visible[id] = !visible[id];
    }
    syncLegend();
    updateReadout();
    if (selection) updateRangePanel();
    requestRender(true);
  }

  function buildReadout() {
    readoutRows.innerHTML = '';
    readoutRefs = {};
    for (const ch of presentChannels) {
      const row = document.createElement('div');
      row.className = 'ro-row';
      row.innerHTML = `<span class="dot" style="background:${ch.color}"></span><span class="name">${ch.label}</span><span class="val">—</span>`;
      readoutRows.appendChild(row);
      readoutRefs[ch.id] = { row, val: row.querySelector('.val') };
    }
  }

  function updateMeta() {
    const names = presentChannels.map(c => c.label).join(' / ');
    const span = tEnd - t0;
    const spanText = span >= 1 ? span.toFixed(3) + ' s'
      : span >= 1e-3 ? (span * 1e3).toFixed(2) + ' ms'
      : (span * 1e6).toFixed(1) + ' µs';
    dataMeta.textContent = `${sourceLabel} · ${names} · ${n.toLocaleString('zh-CN')} 点 · ${spanText}`;
    dataMeta.title = dataMeta.textContent;
  }

  function updateReadout() {
    if (locked) {
      readout.style.display = 'none';
      return;
    }
    const c = hover;
    if (!c) {
      readout.style.display = 'none';
      return;
    }
    readout.style.display = '';
    readoutBody.style.display = '';
    for (const ch of presentChannels) {
      const ref = readoutRefs[ch.id];
      if (!ref) continue;
      const show = visible[ch.id];
      ref.row.style.display = show ? '' : 'none';
      if (show) ref.val.textContent = fmtVolt(c.values[ch.id]);
    }
    roTime.textContent = `t = ${fmtTime(c.t)}`;
  }

  // ---------------------------------------------------------------------------
  // Theme
  // ---------------------------------------------------------------------------
  const THEME_ICONS = {
    moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`,
    sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>`
  };

  function applyTheme(name, persist = true) {
    const key = name === 'dark' ? 'dark' : 'light';
    currentTheme = key;
    const theme = THEME_COLORS[key];
    Object.assign(COL, theme);
    for (let i = 1; i <= 6; i++) CHANNEL_META[i].color = theme.ch[i - 1];
    for (const ch of presentChannels) ch.color = CHANNEL_META[ch.id].color;

    document.documentElement.dataset.theme = key;
    themeBtn.innerHTML = key === 'dark' ? THEME_ICONS.sun : THEME_ICONS.moon;
    themeBtn.title = key === 'dark' ? '切换白色背景' : '切换黑色背景';
    themeBtn.setAttribute('aria-label', themeBtn.title);

    if (persist) {
      try { localStorage.setItem('seewave-theme', key); } catch (err) { /* ignore */ }
    }

    if (dataset) {
      buildLegend();
      buildReadout();
      updateReadout();
      if (selection) updateRangePanel();
    }
    requestRender(true);
  }

  // ---------------------------------------------------------------------------
  // Range selection stats
  // ---------------------------------------------------------------------------
  function clearSelection() {
    selection = null;
    rangePanel.hidden = true;
    requestRender(false);
  }

  function computeSelectionStats() {
    if (!selection || !dataset) return null;
    const s = Math.max(selection.t1, t0);
    const e = Math.min(selection.t2, tEnd);
    if (!(e > s)) return null;
    let i0 = clamp(lowerIndex(s), 0, n - 1);
    let i1 = clamp(upperIndex(e) - 1, 0, n - 1);
    const rows = [];
    for (const ch of presentChannels) {
      if (!visible[ch.id]) continue;
      let mn = Infinity, mx = -Infinity, sum = 0, count = 0;
      const values = ch.values;
      for (let i = i0; i <= i1; i++) {
        const v = values[i];
        if (!isFinite(v)) continue;
        if (v < mn) mn = v;
        if (v > mx) mx = v;
        sum += v;
        count++;
      }
      rows.push({
        ch,
        count,
        min: count ? mn : NaN,
        max: count ? mx : NaN,
        avg: count ? sum / count : NaN
      });
    }
    return { t1: s, t2: e, dt: e - s, rows };
  }

  function updateRangePanel() {
    if (!selection) {
      rangePanel.hidden = true;
      return;
    }
    const stats = computeSelectionStats();
    if (!stats) {
      rangePanel.hidden = true;
      return;
    }
    rangePanel.hidden = false;
    rangeTime.textContent = `${fmtTime(stats.t1)} – ${fmtTime(stats.t2)} · Δt = ${fmtTime(stats.dt)}`;
    let html = '<div class="rt-h">通道</div><div class="rt-h num">最大</div><div class="rt-h num">最小</div><div class="rt-h num">平均</div>';
    if (!stats.rows.length) {
      html += '<div class="rt-empty">没有可见通道</div>';
    } else {
      for (const row of stats.rows) {
        const color = row.ch.color;
        html += `<div class="rt-ch"><span class="rt-dot" style="background:${color}"></span>${row.ch.label}</div>`;
        html += `<div class="rt-c">${fmtVolt(row.max)}</div>`;
        html += `<div class="rt-c">${fmtVolt(row.min)}</div>`;
        html += `<div class="rt-c">${fmtVolt(row.avg)}</div>`;
      }
    }
    rangeTable.innerHTML = html;
  }

  function activeSelection() {
    if (drag && drag.mode === 'select' && drag.moved) {
      const a = clamp(drag.startT, t0, tEnd);
      const b = clamp(drag.curT, t0, tEnd);
      return { t1: Math.min(a, b), t2: Math.max(a, b) };
    }
    return selection;
  }

  function makePointAtX(px) {
    if (!dataset) return null;
    if (px < plot.l || px > plot.l + plot.w) return null;
    const t = x2t(px);
    if (t < t0 || t > tEnd) return null;
    const idx = nearestIndex(t);
    const values = {};
    for (const ch of presentChannels) values[ch.id] = ch.values[idx];
    return { t: times[idx], values, idx };
  }

  function updateHover(px, py) {
    if (!dataset || py < plot.t || py > plot.t + plot.h) hover = null;
    else hover = makePointAtX(px);
    updateReadout();
    requestRender(false);
  }

  // ---------------------------------------------------------------------------
  // X view ops (Y is per channel now)
  // ---------------------------------------------------------------------------
  function clampXView() {
    if (!dataset) return;
    if (view.xmax - view.xmin > maxXSpan) {
      const c = (view.xmin + view.xmax) / 2;
      view.xmin = c - maxXSpan / 2;
      view.xmax = c + maxXSpan / 2;
    }
    if (view.xmax - view.xmin < minXSpan) {
      const c = (view.xmin + view.xmax) / 2;
      view.xmin = c - minXSpan / 2;
      view.xmax = c + minXSpan / 2;
    }
    const lo = t0 - dataSpan * 0.5;
    const hi = tEnd + dataSpan * 0.5;
    if (view.xmin < lo) { const d = lo - view.xmin; view.xmin += d; view.xmax += d; }
    if (view.xmax > hi) { const d = view.xmax - hi; view.xmin -= d; view.xmax -= d; }
  }

  function zoomX(factor, anchorT) {
    if (!dataset) return;
    const oldSpan = view.xmax - view.xmin;
    const span = clamp(oldSpan * factor, minXSpan, maxXSpan);
    const f = span / oldSpan;
    view.xmin = anchorT - (anchorT - view.xmin) * f;
    view.xmax = anchorT + (view.xmax - anchorT) * f;
    clampXView();
    requestRender(true);
  }

  function panXBy(dx) {
    if (!dataset) return;
    const sx = (view.xmax - view.xmin) / plot.w;
    view.xmin -= dx * sx;
    view.xmax -= dx * sx;
    clampXView();
    requestRender(true);
  }

  function zoomVpdAtCursor(id, factor) {
    const st = chState[id];
    if (!st) return;
    const next = clamp(st.vpd * factor, VPD_MIN, VPD_MAX);
    st.vpd = next;
    syncLegendVpd(id);
    requestRender(true);
  }

  // ---------------------------------------------------------------------------
  // Canvas layout / render
  // ---------------------------------------------------------------------------
  function resize() {
    const r = wrap.getBoundingClientRect();
    W = Math.max(280, r.width);
    H = Math.max(240, r.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    base.width = canvas.width;
    base.height = canvas.height;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    plot.l = W < 560 ? 28 : 30;
    plot.t = 26;
    plot.w = W - plot.l - (W < 560 ? 8 : 14);
    plot.h = H - plot.t - 34;
    if (dataset) {
      for (const ch of presentChannels) {
        if (chState[ch.id]) chState[ch.id].off = clampOff(chState[ch.id].off);
      }
    }
    baseDirty = true;
    requestRender(true);
  }

  function requestRender(rebuild) {
    if (rebuild) baseDirty = true;
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (baseDirty) { drawBase(); baseDirty = false; }
      present();
    });
  }

  function drawBase() {
    const g = bctx;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.fillStyle = COL.bg;
    g.fillRect(0, 0, W, H);
    drawGrid(g);
    if (dataset) {
      drawSelectedZero(g);
      const order = presentChannels.filter(c => visible[c.id]);
      order.sort((a, b) => (a.id === selectedId ? 1 : 0) - (b.id === selectedId ? 1 : 0));
      for (const ch of order) drawChannel(g, ch);
    }
    drawT0(g);
    drawFrame(g);
    drawAxes(g);
    drawControls(g);
  }

  function present() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(base, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawSelection(ctx);
    drawCursor(ctx);
  }

  function drawGrid(g) {
    const xStep = niceStep((view.xmax - view.xmin) / 10);
    const dh = divH();
    g.save();
    g.lineWidth = 1;

    // vertical minor (time)
    g.strokeStyle = COL.gridMinor;
    g.setLineDash([1, 4]);
    const xMinor = xStep / 5;
    const xs0 = Math.ceil(view.xmin / xMinor), xs1 = Math.floor(view.xmax / xMinor);
    for (let i = xs0; i <= xs1; i++) {
      const t = i * xMinor;
      if (Math.abs(t / xStep - Math.round(t / xStep)) < 1e-6) continue;
      const x = Math.round(t2x(t)) + 0.5;
      g.beginPath(); g.moveTo(x, plot.t); g.lineTo(x, plot.t + plot.h); g.stroke();
    }
    // horizontal minor (fixed 8 divisions, 5 subdivisions each)
    for (let i = 0; i <= DIVS_Y * 5; i++) {
      if (i % 5 === 0) continue;
      const y = Math.round(plot.t + i * dh / 5) + 0.5;
      g.beginPath(); g.moveTo(plot.l, y); g.lineTo(plot.l + plot.w, y); g.stroke();
    }

    // major
    g.strokeStyle = COL.gridMajor;
    g.setLineDash([2, 4]);
    const xa = Math.ceil(view.xmin / xStep), xb = Math.floor(view.xmax / xStep);
    for (let i = xa; i <= xb; i++) {
      const x = Math.round(t2x(i * xStep)) + 0.5;
      g.beginPath(); g.moveTo(x, plot.t); g.lineTo(x, plot.t + plot.h); g.stroke();
    }
    for (let i = 0; i <= DIVS_Y; i++) {
      const y = Math.round(plot.t + i * dh) + 0.5;
      g.beginPath(); g.moveTo(plot.l, y); g.lineTo(plot.l + plot.w, y); g.stroke();
    }
    g.restore();
  }

  function drawSelectedZero(g) {
    const ch = byId[selectedId];
    if (!ch || !visible[ch.id] || !chState[ch.id]) return;
    const y = Math.round(yOf(ch, 0)) + 0.5;
    if (y < plot.t || y > plot.t + plot.h) return;
    g.save();
    g.globalAlpha = COL.zeroLine;
    g.strokeStyle = ch.color;
    g.lineWidth = 1;
    g.setLineDash([2, 5]);
    g.beginPath();
    g.moveTo(plot.l, y);
    g.lineTo(plot.l + plot.w, y);
    g.stroke();
    g.restore();
  }

  function drawChannel(g, ch) {
    if (!dataset) return;
    if (tEnd < view.xmin || t0 > view.xmax) return;
    const values = ch.values;

    g.save();
    g.beginPath();
    g.rect(plot.l, plot.t, plot.w, plot.h);
    g.clip();
    g.strokeStyle = ch.color;
    g.lineWidth = ch.id === selectedId ? 1.5 : 1.15;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.shadowColor = ch.color;
    g.shadowBlur = COL.traceGlow;

    const iLeft = lowerIndex(view.xmin);
    const iRight = upperIndex(view.xmax);
    if (iRight <= 0 || iLeft >= n) { g.restore(); return; }
    const samplesPerPx = Math.max(1, iRight - iLeft) / Math.max(1, plot.w);
    const cols = Math.max(1, Math.round(plot.w));

    if (samplesPerPx > 1.2) {
      g.beginPath();
      for (let px = 0; px < cols; px++) {
        const ta = x2t(plot.l + px);
        const tb = x2t(plot.l + px + 1);
        let a = lowerIndex(ta);
        let b = upperIndex(tb) - 1;
        if (b < a) {
          const idx = nearestIndex((ta + tb) / 2);
          a = idx;
          b = idx;
        }
        a = clamp(a, 0, n - 1);
        b = clamp(b, 0, n - 1);
        if (b < 0 || a >= n) continue;
        let mn = Infinity, mx = -Infinity;
        for (let i = a; i <= b; i++) {
          const v = values[i];
          if (v < mn) mn = v;
          if (v > mx) mx = v;
        }
        if (mn === Infinity) continue;
        let y1 = yOf(ch, mn), y2 = yOf(ch, mx);
        if (Math.abs(y2 - y1) < 1) { y1 -= 0.5; y2 += 0.5; }
        const x = plot.l + px + 0.5;
        g.moveTo(x, y1);
        g.lineTo(x, y2);
      }
      g.stroke();
    } else {
      const i0 = clamp(lowerIndex(view.xmin) - 1, 0, n - 1);
      const i1 = clamp(upperIndex(view.xmax) + 1, 0, n - 1);
      let started = false;
      g.beginPath();
      for (let i = i0; i <= i1; i++) {
        const v = values[i];
        if (!isFinite(v)) { started = false; continue; }
        const x = t2x(times[i]);
        const y = yOf(ch, v);
        if (!started) { g.moveTo(x, y); started = true; }
        else g.lineTo(x, y);
      }
      g.stroke();

      if (i0 < i1) {
        const pxPerSample = Math.abs(t2x(times[i0 + 1]) - t2x(times[i0]));
        if (pxPerSample > 10) {
          g.shadowBlur = 0;
          g.fillStyle = ch.color;
          for (let i = i0; i <= i1; i++) {
            const v = values[i];
            if (!isFinite(v)) continue;
            const x = t2x(times[i]);
            const y = yOf(ch, v);
            g.beginPath();
            g.arc(x, y, 1.5, 0, Math.PI * 2);
            g.fill();
          }
        }
      }
    }
    g.restore();
  }

  function drawT0(g) {
    const x = t2x(0);
    if (!dataset || !isFinite(x)) return;
    const inView = x >= plot.l && x <= plot.l + plot.w;
    if (inView) {
      g.save();
      g.strokeStyle = COL.brownSoft;
      g.setLineDash([3, 6]);
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(Math.round(x) + 0.5, plot.t);
      g.lineTo(Math.round(x) + 0.5, plot.t + plot.h);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = COL.brown;
      g.beginPath();
      g.moveTo(x, plot.t + 1);
      g.lineTo(x - 7, plot.t - 8);
      g.lineTo(x + 7, plot.t - 8);
      g.closePath();
      g.fill();
      g.font = '600 11px Consolas, "Cascadia Mono", monospace';
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillStyle = COL.tText;
      g.fillText('T', x, plot.t - 10);
      g.fillRect(x - 0.5, plot.t + plot.h - 4, 1, 4);
      g.restore();
    } else {
      const left = x < plot.l;
      const bx = left ? plot.l + 14 : plot.l + plot.w - 14;
      g.save();
      g.fillStyle = COL.brown;
      g.beginPath();
      if (left) {
        g.moveTo(bx - 5, plot.t - 6);
        g.lineTo(bx + 5, plot.t - 12);
        g.lineTo(bx + 5, plot.t);
      } else {
        g.moveTo(bx + 5, plot.t - 6);
        g.lineTo(bx - 5, plot.t - 12);
        g.lineTo(bx - 5, plot.t);
      }
      g.closePath();
      g.fill();
      g.restore();
    }
  }

  function drawFrame(g) {
    g.save();
    g.strokeStyle = COL.frame;
    g.lineWidth = 1;
    g.strokeRect(plot.l + 0.5, plot.t + 0.5, plot.w - 1, plot.h - 1);
    g.strokeStyle = COL.frameOuter;
    g.strokeRect(plot.l - 0.5, plot.t - 0.5, plot.w + 1, plot.h + 1);
    g.restore();
  }

  function drawAxes(g) {
    const xStep = niceStep((view.xmax - view.xmin) / 10);
    const xu = unitForTime(view.xmax - view.xmin);
    const xDec = decimalsFor(xStep, xu.scale);

    g.save();
    g.font = '11px Consolas, "Cascadia Mono", monospace';
    g.fillStyle = COL.text;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    const labelY = plot.t + plot.h + 16;
    let lastRight = -Infinity;
    const xa = Math.ceil(view.xmin / xStep), xb = Math.floor(view.xmax / xStep);
    for (let i = xa; i <= xb; i++) {
      const t = i * xStep;
      const x = t2x(t);
      if (x < plot.l + 14 || x > plot.l + plot.w - 12) continue;
      const label = fmtTick(t, xu.scale, xDec);
      const w = g.measureText(label).width;
      if (x - w / 2 < lastRight + 10) continue;
      g.fillStyle = Math.abs(t) < xStep * 1e-6 ? COL.brown : COL.text;
      g.fillText(label, x, labelY);
      lastRight = x + w / 2;
    }

    g.fillStyle = COL.axisTitle;
    g.font = '10px "Segoe UI", "Microsoft YaHei", sans-serif';
    g.textAlign = 'right';
    g.textBaseline = 'bottom';
    g.fillText(`时间 / ${xu.unit}`, plot.l + plot.w, H - 3);
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Left strip: zero markers, position buttons
  // ---------------------------------------------------------------------------
  function arrowLayout() {
    const list = [];
    for (const ch of presentChannels) {
      if (!visible[ch.id]) continue;
      let y = yOf(ch, 0);
      y = clamp(y, bandTop(), bandBottom());
      list.push({ ch, y });
    }
    list.sort((a, b) => (a.ch.id === selectedId ? 1 : 0) - (b.ch.id === selectedId ? 1 : 0));
    return list;
  }

  function hitArrow(px, py) {
    if (px < stripLeft() || px > plot.l) return null;
    const list = arrowLayout();
    for (let i = list.length - 1; i >= 0; i--) {
      if (Math.abs(list[i].y - py) <= 8) return list[i].ch.id;
    }
    return null;
  }

  function posBtnRect(dir) {
    const w = 17, h = 18;
    const x = Math.max(2, plot.l - STRIP_W);
    const y = dir > 0 ? plot.t + 3 : plot.t + plot.h - h - 3;
    return { x, y, w, h };
  }

  function hitPosBtn(px, py) {
    for (const dir of [1, -1]) {
      const r = posBtnRect(dir);
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return dir;
    }
    return 0;
  }

  function drawControls(g) {
    if (!dataset || locked) return;
    const list = arrowLayout();
    g.save();
    // zero markers
    for (const it of list) {
      const sel = it.ch.id === selectedId;
      const y = it.y;
      const col = it.ch.color;

      g.strokeStyle = col;
      g.lineWidth = sel ? 2 : 1;
      g.beginPath();
      g.moveTo(plot.l - 3, y);
      g.lineTo(plot.l, y);
      g.stroke();

      const h = sel ? 16 : 14;
      const w = 16;
      const bx = plot.l - STRIP_W + 1;
      const by = y - h / 2;
      g.fillStyle = col;
      roundRectPath(g, bx, by, w, h, 3);
      g.fill();
      if (sel) {
        g.strokeStyle = COL.cursorOutline;
        g.lineWidth = 1.6;
        roundRectPath(g, bx + 0.6, by + 0.6, w - 1.2, h - 1.2, 2.6);
        g.stroke();
      }
      g.fillStyle = readableOn(col);
      g.font = '600 10px Consolas, "Cascadia Mono", monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(it.ch.id), bx + w / 2, by + h / 2 + 0.5);
    }

    // position buttons
    const selCh = byId[selectedId];
    const enabled = !!selCh && visible[selectedId];
    const tint = selCh ? selCh.color : COL.text;
    for (const dir of [1, -1]) {
      const r = posBtnRect(dir);
      g.globalAlpha = enabled ? 1 : 0.45;
      g.fillStyle = COL.btnFill;
      roundRectPath(g, r.x, r.y, r.w, r.h, 4);
      g.fill();
      g.strokeStyle = COL.btnEdge;
      g.lineWidth = 1;
      g.stroke();
      g.strokeStyle = tint;
      g.lineWidth = 1.8;
      g.lineCap = 'round';
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      g.beginPath();
      g.moveTo(cx - 3.5, cy);
      g.lineTo(cx + 3.5, cy);
      g.stroke();
      if (dir > 0) {
        g.beginPath();
        g.moveTo(cx, cy - 3.5);
        g.lineTo(cx, cy + 3.5);
        g.stroke();
      }
    }
    g.globalAlpha = 1;

    // drag readout
    if (drag && drag.mode === 'pos' && chState[drag.chId]) {
      const ch = byId[drag.chId];
      const off = chState[drag.chId].off;
      const text = `${ch.label}  ${off >= 0 ? '+' : '−'}${Math.abs(off).toFixed(2)} div`;
      g.font = '10px Consolas, "Cascadia Mono", monospace';
      const tw = g.measureText(text).width;
      const bx = plot.l + 6;
      const by = clamp(drag.lastY || plot.t + 20, plot.t + 4, plot.t + plot.h - 20);
      g.fillStyle = COL.selLabelBg;
      g.fillRect(bx, by, tw + 10, 15);
      g.strokeStyle = COL.selLabelBorder;
      g.strokeRect(bx + 0.5, by + 0.5, tw + 9, 14);
      g.fillStyle = COL.selLabelText;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(text, bx + 5, by + 8);
    }
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Cursor / selection overlay
  // ---------------------------------------------------------------------------
  function drawCursor(g) {
    const c = hover;
    if (!c || drag) return;
    const x = t2x(c.t);
    if (x < plot.l || x > plot.l + plot.w) return;
    g.save();
    g.beginPath();
    g.rect(plot.l, plot.t, plot.w, plot.h);
    g.clip();
    g.strokeStyle = COL.cursor;
    g.lineWidth = 1;
    g.setLineDash([3, 4]);
    g.beginPath();
    g.moveTo(Math.round(x) + 0.5, plot.t);
    g.lineTo(Math.round(x) + 0.5, plot.t + plot.h);
    g.stroke();
    g.setLineDash([]);
    for (const ch of presentChannels) {
      if (!visible[ch.id]) continue;
      const v = c.values[ch.id];
      if (!isFinite(v)) continue;
      const y = yOf(ch, v);
      if (y < plot.t || y > plot.t + plot.h) continue;
      g.shadowColor = ch.color;
      g.shadowBlur = COL.dotGlow;
      g.fillStyle = ch.color;
      g.beginPath();
      g.arc(x, y, 3, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
      g.strokeStyle = COL.cursorOutline;
      g.lineWidth = 1.2;
      g.stroke();
    }
    g.restore();
  }

  function drawSelection(g) {
    const sel = activeSelection();
    if (!sel || !(sel.t2 > sel.t1)) return;
    let x1 = t2x(sel.t1);
    let x2 = t2x(sel.t2);
    if (x2 < plot.l || x1 > plot.l + plot.w) return;
    x1 = clamp(x1, plot.l, plot.l + plot.w);
    x2 = clamp(x2, plot.l, plot.l + plot.w);
    if (x2 - x1 < 1) return;

    g.save();
    g.beginPath();
    g.rect(plot.l, plot.t, plot.w, plot.h);
    g.clip();
    g.fillStyle = COL.selFill;
    g.fillRect(x1, plot.t, x2 - x1, plot.h);
    g.strokeStyle = COL.selEdge;
    g.lineWidth = 1;
    g.setLineDash([3, 3]);
    g.beginPath();
    g.moveTo(Math.round(x1) + 0.5, plot.t);
    g.lineTo(Math.round(x1) + 0.5, plot.t + plot.h);
    g.moveTo(Math.round(x2) + 0.5, plot.t);
    g.lineTo(Math.round(x2) + 0.5, plot.t + plot.h);
    g.stroke();
    g.setLineDash([]);

    const label = `Δt ${fmtTime(sel.t2 - sel.t1)}`;
    g.font = '10px Consolas, "Cascadia Mono", monospace';
    const tw = g.measureText(label).width;
    const cx = (x1 + x2) / 2;
    const bx = clamp(cx - tw / 2 - 6, plot.l + 4, plot.l + plot.w - tw - 14);
    const by = plot.t + plot.h - 24;
    g.fillStyle = COL.selLabelBg;
    g.fillRect(bx, by, tw + 12, 16);
    g.strokeStyle = COL.selLabelBorder;
    g.strokeRect(bx + 0.5, by + 0.5, tw + 11, 15);
    g.fillStyle = COL.selLabelText;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(label, bx + 6, by + 8.5);
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Hit testing
  // ---------------------------------------------------------------------------
  function channelAtPoint(px, py) {
    if (!dataset) return null;
    const ta = x2t(px), tb = x2t(px + 1);
    let best = null, bestD = Infinity;
    for (const ch of presentChannels) {
      if (!visible[ch.id]) continue;
      let a = lowerIndex(ta), b = upperIndex(tb) - 1;
      if (b < a) { const idx = nearestIndex(ta); a = b = idx; }
      a = clamp(a, 0, n - 1);
      b = clamp(b, 0, n - 1);
      let mn = Infinity, mx = -Infinity;
      const values = ch.values;
      for (let i = a; i <= b; i++) {
        const v = values[i];
        if (!isFinite(v)) continue;
        if (v < mn) mn = v;
        if (v > mx) mx = v;
      }
      if (mn === Infinity) continue;
      const y1 = yOf(ch, mx);
      const y2 = yOf(ch, mn);
      const lo = Math.min(y1, y2) - 4;
      const hi = Math.max(y1, y2) + 4;
      const d = py < lo ? lo - py : py > hi ? py - hi : 0;
      if (d < bestD) { bestD = d; best = ch.id; }
    }
    return bestD <= 6 ? best : null;
  }

  // ---------------------------------------------------------------------------
  // Events
  // ---------------------------------------------------------------------------
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  function startHold(dir, e) {
    if (!dataset) return;
    if (!visible[selectedId]) { toast(`CH${selectedId} 已隐藏，先点图例显示`); return; }
    if (hold) stopHold();
    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* synthetic */ }
    stepOffset(selectedId, dir);
    hold = { dir, id: e.pointerId, timer: setInterval(() => stepOffset(selectedId, dir), 120) };
  }

  function stopHold() {
    if (!hold) return;
    clearInterval(hold.timer);
    hold = null;
  }

  function startArrowDrag(e, id) {
    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* synthetic */ }
    selectedId = id;
    syncLegend();
    drag = {
      mode: 'pos',
      id: e.pointerId,
      chId: id,
      startY: e.clientY,
      startOff: chState[id] ? chState[id].off : 0,
      lastY: e.clientY - canvas.getBoundingClientRect().top
    };
    hover = null;
    updateReadout();
    requestRender(true);
  }

  canvas.addEventListener('pointerdown', e => {
    if (!dataset || locked) return;
    if (e.button !== 0 && e.button !== 2) return;
    const r = canvas.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    const inPlot = px >= plot.l && px <= plot.l + plot.w && py >= plot.t && py <= plot.t + plot.h;
    const inStrip = px >= stripLeft() && px < plot.l && py >= plot.t && py <= plot.t + plot.h;
    if (!inPlot && !inStrip) return;

    if (inStrip && e.button === 0) {
      const dir = hitPosBtn(px, py);
      if (dir) { startHold(dir, e); return; }
      const id = hitArrow(px, py);
      if (id != null) startArrowDrag(e, id);
      return;
    }
    if (!inPlot) return;

    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* synthetic */ }
    hover = null;
    if (e.button === 2) {
      drag = { mode: 'pan', id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false };
      canvas.style.cursor = 'grabbing';
    } else {
      const t = clamp(x2t(px), t0, tEnd);
      drag = {
        mode: 'select',
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        sx: e.clientX,
        sy: e.clientY,
        startT: t,
        curT: t,
        moved: false
      };
    }
    updateReadout();
    requestRender(false);
  });

  canvas.addEventListener('pointermove', e => {
    if (locked) return;
    const r = canvas.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;

    if (drag && drag.id === e.pointerId) {
      if (drag.mode === 'pan') {
        const dx = e.clientX - drag.x;
        if (!drag.moved && Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 4) drag.moved = true;
        if (drag.moved) {
          panXBy(dx);
          drag.x = e.clientX;
          drag.y = e.clientY;
        }
      } else if (drag.mode === 'pos') {
        const st = chState[drag.chId];
        if (st) {
          const dy = e.clientY - drag.startY;
          st.off = clampOff(drag.startOff - dy / divH());
          drag.lastY = py;
          requestRender(true);
        }
      } else {
        if (!drag.moved && Math.abs(e.clientX - drag.sx) > 4) {
          drag.moved = true;
          selection = null;
          rangePanel.hidden = true;
          hover = null;
          updateReadout();
        }
        if (drag.moved) {
          drag.curT = clamp(x2t(px), t0, tEnd);
          requestRender(false);
        }
      }
      return;
    }

    if (hold) return;

    if (px >= stripLeft() && px < plot.l && py >= plot.t && py <= plot.t + plot.h) {
      if (hitPosBtn(px, py)) canvas.style.cursor = 'pointer';
      else if (hitArrow(px, py) != null) canvas.style.cursor = 'ns-resize';
      else canvas.style.cursor = 'default';
      if (hover) { hover = null; updateReadout(); requestRender(false); }
      return;
    }
    if (px >= plot.l && px <= plot.l + plot.w) canvas.style.cursor = 'crosshair';
    else canvas.style.cursor = 'default';
    updateHover(px, py);
  });

  function endDrag(e) {
    if (hold && hold.id === e.pointerId) stopHold();
    if (!drag || drag.id !== e.pointerId) return;
    const r = canvas.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    const mode = drag.mode;
    const moved = drag.moved;
    const startT = drag.startT;
    const curT = drag.curT;
    drag = null;
    canvas.style.cursor = 'crosshair';

    if (mode === 'pan' || mode === 'pos') {
      requestRender(false);
      return;
    }
    if (!moved) {
      const hitId = channelAtPoint(px, py);
      if (hitId != null) {
        selectedId = hitId;
        syncLegend();
      } else {
        clearSelection();
      }
      hover = makePointAtX(px);
      updateReadout();
      requestRender(true);
      return;
    }
    const a = clamp(Math.min(startT, curT), t0, tEnd);
    const b = clamp(Math.max(startT, curT), t0, tEnd);
    if (b > a) {
      selection = { t1: a, t2: b };
      hover = null;
      updateReadout();
      updateRangePanel();
    } else {
      selection = null;
      rangePanel.hidden = true;
    }
    requestRender(true);
  }

  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', e => {
    if (hold && hold.id === e.pointerId) stopHold();
    if (drag && drag.id === e.pointerId) {
      drag = null;
      canvas.style.cursor = 'crosshair';
      hover = null;
      updateReadout();
      requestRender(true);
    }
  });
  canvas.addEventListener('pointerleave', () => {
    if (drag || hold) return;
    hover = null;
    updateReadout();
    requestRender(false);
  });

  canvas.addEventListener('wheel', e => {
    if (!dataset || locked) return;
    e.preventDefault();
    const r = canvas.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    if (px < plot.l || px > plot.l + plot.w || py < plot.t || py > plot.t + plot.h) return;

    const raw = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    const d = e.deltaMode === 1 ? raw * 16 : raw;

    if (e.shiftKey || e.ctrlKey) {
      if (selectedId == null || !chState[selectedId]) return;
      if (!visible[selectedId]) { toast(`CH${selectedId} 已隐藏，先点图例显示`); return; }
      if (Math.abs(d) < 1) return;
      const now = performance.now();
      if (now - lastYWheel < 70) return;
      lastYWheel = now;
      stepVpd(selectedId, d > 0 ? 1 : -1);
      return;
    }

    const factor = Math.exp(clamp(d, -300, 300) * 0.0016);
    zoomX(factor, x2t(px));
    updateHover(px, py);
  }, { passive: false });

  // Double click is intentionally not bound: rapid clicking the strip / toolbar
  // buttons must not trigger a reset.

  // ---------------------------------------------------------------------------
  // Toolbar / reset / save / fullscreen
  // ---------------------------------------------------------------------------
  document.querySelectorAll('[data-zoom]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!dataset) return;
      const z = btn.dataset.zoom;
      const cxm = (view.xmin + view.xmax) / 2;
      if (z === 'xin') zoomX(1 / 1.6, cxm);
      else if (z === 'xout') zoomX(1.6, cxm);
      else if (z === 'yin' || z === 'yout') {
        if (selectedId == null || !chState[selectedId]) return;
        if (!visible[selectedId]) { toast(`CH${selectedId} 已隐藏，先点图例显示`); return; }
        stepVpd(selectedId, z === 'yin' ? -1 : 1);
      }
    });
  });

  const resetBtn = document.getElementById('reset');
  resetBtn.addEventListener('click', e => reset(!!e.shiftKey));

  function reset(forceAuto) {
    if (!dataset) return;
    if (!forceAuto && savedView && Array.isArray(savedView.x) && savedView.x.length === 2) {
      const a = Number(savedView.x[0]);
      const b = Number(savedView.x[1]);
      if (isFinite(a) && isFinite(b) && b > a) {
        view.xmin = a;
        view.xmax = b;
      } else {
        view.xmin = xInitial.min;
        view.xmax = xInitial.max;
      }
    } else {
      view.xmin = xInitial.min;
      view.xmax = xInitial.max;
    }
    clampXView();
    applyViewState(forceAuto);
    hover = null;
    selection = null;
    rangePanel.hidden = true;
    updateReadout();
    requestRender(true);
    if (forceAuto) toast('已恢复自动适配');
  }

  // ---------------------------------------------------------------------------
  // Lock / unlock: save and freeze the whole view (X range + channel gain/position)
  // ---------------------------------------------------------------------------
  const LOCK_ICONS = {
    open: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 7.5-2"></path></svg>`,
    closed: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 1 1 8 0v4"></path></svg>`
  };

  function applyLockUi() {
    const root = document.querySelector('.app');
    if (root) root.classList.toggle('locked', locked);
    lockBtn.innerHTML = locked ? LOCK_ICONS.closed : LOCK_ICONS.open;
    lockBtn.title = locked ? '解锁（允许编辑）' : '锁定并保存当前视图';
    lockBtn.setAttribute('aria-label', lockBtn.title);
    canvas.style.cursor = locked ? 'default' : 'crosshair';
    if (locked) {
      hover = null;
      selection = null;
      rangePanel.hidden = true;
      updateReadout();
    }
    syncLegend();
    requestRender(true);
  }

  async function toggleLock() {
    if (!dataset) return;
    const next = !locked;
    locked = next;
    const payload = serializeView();
    applyLockUi();
    if (!blockId) {
      toast(next ? '已锁定（未找到块 ID，仅本页生效）' : '已解锁（仅本页生效）');
      return;
    }
    try {
      await setBlockAttrs(blockId, { 'custom-seewave-view': payload });
      savedView = parseSavedView(payload);
      toast(next ? '已锁定并保存视图' : '已解锁');
    } catch (err) {
      locked = !next;
      applyLockUi();
      toast('保存失败：' + (err.message || err));
    }
  }

  lockBtn.addEventListener('click', toggleLock);
  if (lockBtn) lockBtn.innerHTML = LOCK_ICONS.open;

  themeBtn.addEventListener('click', () => applyTheme(currentTheme === 'light' ? 'dark' : 'light'));
  clearRange.addEventListener('click', clearSelection);

  // ---------------------------------------------------------------------------
  // Open the current view in a separate browser window
  // ---------------------------------------------------------------------------
  function channelsPayload() {
    const ch = {};
    for (const c of presentChannels) {
      const st = chState[c.id];
      if (!st) continue;
      ch[String(c.id)] = {
        vpd: Number(st.vpd.toPrecision(6)),
        off: Number(st.off.toFixed(4))
      };
    }
    return ch;
  }

  function openInBrowser() {
    if (!dataset) return;
    const url = new URL(window.location.href);
    if (blockId) url.searchParams.set('blockId', blockId);
    const snapshot = JSON.stringify({
      x: [Number(view.xmin.toPrecision(12)), Number(view.xmax.toPrecision(12))],
      ch: channelsPayload()
    });
    url.searchParams.set('state', snapshot);
    let win = null;
    try {
      win = window.open(url.toString(), '_blank');
    } catch (err) {
      win = null;
    }
    if (win) {
      try { win.opener = null; } catch (err) { /* ignore */ }
    } else {
      toast('浏览器阻止了新窗口，请允许弹窗后重试');
    }
  }

  fsBtn.addEventListener('click', openInBrowser);
  fsBtn.title = '在浏览器中打开';
  fsBtn.setAttribute('aria-label', fsBtn.title);

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      hover = null;
      selection = null;
      rangePanel.hidden = true;
      updateReadout();
      requestRender(false);
    }
  });

  // ---------------------------------------------------------------------------
  // Widget data source (SiYuan assets)
  // ---------------------------------------------------------------------------
  function validBlockId(id) {
    return /^\d{14}-[0-9a-z]{7}$/.test(String(id || ''));
  }

  function getWidgetBlockId() {
    const fromQuery = new URLSearchParams(window.location.search).get('blockId');
    if (fromQuery && validBlockId(fromQuery)) return fromQuery;
    try {
      const frame = window.frameElement;
      if (!frame) return null;
      const owner = frame.closest('[data-node-id]');
      const ownerId = owner && owner.getAttribute('data-node-id');
      if (validBlockId(ownerId)) return ownerId;
      let node = frame.parentElement;
      for (let i = 0; node && i < 8; i++, node = node.parentElement) {
        const id = node.getAttribute && node.getAttribute('data-node-id');
        if (validBlockId(id)) return id;
      }
    } catch (err) {
      console.warn('获取挂件块 ID 失败', err);
    }
    return null;
  }

  async function apiPost(url, body) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (res.status === 401) throw new Error('未登录思源或没有 API 权限');
    if (!res.ok) throw new Error(`思源 API 返回 ${res.status}`);
    const json = await res.json();
    if (json.code !== 0) throw new Error(json.msg || '思源 API 调用失败');
    return json.data;
  }

  function getBlockAttrs(id) {
    return apiPost('/api/attr/getBlockAttrs', { id });
  }

  function setBlockAttrs(id, attrs) {
    return apiPost('/api/attr/setBlockAttrs', { id, attrs });
  }

  function assetPathFor(id) {
    return `assets/${id}-seewave.csv`;
  }

  function basename(path) {
    return (path || '').split('/').pop() || 'CSV 数据';
  }

  function workspaceFilePath(assetPath) {
    return assetPath.startsWith('data/') ? assetPath : `data/${assetPath}`;
  }

  async function getAssetBlob(assetPath) {
    const res = await fetch('/api/file/getFile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: workspaceFilePath(assetPath) })
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`读取资源文件失败（${res.status}）`);
    return res.blob();
  }

  async function putAssetFile(assetPath, file) {
    const form = new FormData();
    form.append('path', workspaceFilePath(assetPath));
    form.append('isDir', 'false');
    form.append('modTime', String(Date.now()));
    form.append('file', file, file.name || 'seewave.csv');
    const res = await fetch('/api/file/putFile', { method: 'POST', body: form });
    if (res.status === 401) throw new Error('未登录思源或没有保存权限');
    if (!res.ok) throw new Error(`保存资源文件失败（${res.status}）`);
    const json = await res.json();
    if (json.code !== 0) throw new Error(json.msg || '保存资源文件失败');
    return json.data;
  }

  function showLoading(text) {
    loadingBox.textContent = text || '正在载入数据…';
    loadingBox.hidden = false;
  }

  function hideLoading() {
    loadingBox.hidden = true;
  }

  function showDataError(title, message, source) {
    hideLoading();
    dataErrorTitle.textContent = title || '数据格式错误';
    dataErrorMsg.textContent = message || '';
    dataErrorBox.hidden = false;
    rangePanel.hidden = true;
    hover = null;
    selection = null;
    updateReadout();
    dataMeta.textContent = `${source || '数据'} · ${title || '数据错误'}`;
    dataMeta.title = dataMeta.textContent;
    requestRender(false);
  }

  function hideDataError() {
    dataErrorBox.hidden = true;
  }

  function setSourceInfo(name, asset, label) {
    currentFileName = name || '内置数据';
    currentAsset = asset || '';
    sourceLabel = label || currentFileName;
  }

  function loadBuiltin(reason) {
    if (!builtinDataset) {
      if (!window.SEEWAVE_BUILTIN_CSV) throw new Error('内置数据缺失');
      builtinDataset = parseCSV(window.SEEWAVE_BUILTIN_CSV);
    }
    setSourceInfo('内置数据', '', reason || '内置数据');
    applyDataset(builtinDataset);
    hideLoading();
    updateDataDialogSource();
  }

  async function loadData() {
    const token = ++initToken;
    hideDataError();
    showLoading('正在载入数据…');
    await new Promise(resolve => setTimeout(resolve, 30));
    try {
      if (!blockId) {
        loadBuiltin('内置数据（独立预览）');
        return;
      }

      let attrs;
      try {
        attrs = await getBlockAttrs(blockId) || {};
      } catch (err) {
        console.warn('读取挂件属性失败，使用内置数据', err);
        loadBuiltin('内置数据（思源 API 不可用）');
        return;
      }
      if (token !== initToken) return;

      savedView = parseSavedView(attrs['custom-seewave-view']);

      const associated = String(attrs['custom-seewave-asset'] || '').trim();
      const savedName = String(attrs['custom-seewave-name'] || '').trim();
      if (!associated) {
        loadBuiltin('内置数据');
        return;
      }

      const expected = assetPathFor(blockId);
      const displayName = savedName || basename(expected);
      let blob;
      try {
        blob = await getAssetBlob(expected);
      } catch (err) {
        console.warn('读取 CSV 资源失败', err);
        setSourceInfo(displayName, expected, displayName);
        updateDataDialogSource();
        showDataError('数据读取失败', err.message, displayName);
        return;
      }
      if (token !== initToken) return;

      if (!blob) {
        loadBuiltin('内置数据（数据文件缺失）');
        return;
      }

      const text = await blob.text();
      if (token !== initToken) return;
      try {
        const ds = parseCSV(text);
        setSourceInfo(displayName, expected, displayName);
        applyDataset(ds);
        hideLoading();
        updateDataDialogSource();
      } catch (err) {
        setSourceInfo(displayName, expected, displayName);
        updateDataDialogSource();
        showDataError('数据格式错误', err.message, displayName);
      }
    } catch (err) {
      console.error(err);
      showDataError('数据加载失败', err.message || String(err), '数据');
    } finally {
      if (token === initToken) hideLoading();
    }
  }

  // ---------------------------------------------------------------------------
  // Data dialog
  // ---------------------------------------------------------------------------
  function setDataStatus(text, type) {
    dataStatus.textContent = text || '';
    dataStatus.className = 'dialog-status' + (type ? ` ${type}` : '');
  }

  function updateDataDialogSource() {
    if (!currentSource || !currentPath) return;
    currentSource.textContent = currentFileName || '内置数据';
    currentPath.textContent = currentAsset ? workspaceFilePath(currentAsset) : '未关联资源文件（使用内置数据）';
    currentPath.title = currentPath.textContent;
    const canUse = !!blockId;
    dropzone.classList.toggle('disabled', !canUse || uiBusy);
    fileInput.disabled = !canUse || uiBusy;
    useBuiltin.disabled = !canUse || uiBusy || !currentAsset;
  }

  function setBusy(busy) {
    uiBusy = busy;
    updateDataDialogSource();
    dropzone.classList.toggle('busy', busy);
  }

  function openDataDialog() {
    setDataStatus('');
    updateDataDialogSource();
    if (!blockId) {
      setDataStatus('未找到挂件块 ID，无法保存数据；当前显示内置数据。', 'warn');
    }
    dataDialog.showModal();
  }

  dataBtn.addEventListener('click', openDataDialog);
  dataClose.addEventListener('click', () => dataDialog.close());
  dataCancel.addEventListener('click', () => dataDialog.close());
  dataDialog.addEventListener('click', e => {
    if (e.target === dataDialog) dataDialog.close();
  });

  async function handleUpload(file) {
    if (!file || uiBusy) return;
    if (!blockId) {
      setDataStatus('未找到挂件块 ID，请在思源挂件块中打开后再上传。', 'error');
      return;
    }
    if (!/\.csv$/i.test(file.name) && file.type !== 'text/csv') {
      setDataStatus('请选择 .csv 文件。', 'error');
      fileInput.value = '';
      return;
    }

    setBusy(true);
    setDataStatus('正在校验 CSV…');
    let text;
    try {
      text = await file.text();
    } catch (err) {
      setDataStatus('读取文件失败：' + (err.message || err), 'error');
      setBusy(false);
      fileInput.value = '';
      return;
    }

    let ds;
    try {
      ds = parseCSV(text);
    } catch (err) {
      setDataStatus('数据格式错误：' + err.message, 'error');
      setBusy(false);
      fileInput.value = '';
      return;
    }

    try {
      setDataStatus('正在保存到思源资源文件…');
      const asset = assetPathFor(blockId);
      await putAssetFile(asset, file);
      await setBlockAttrs(blockId, {
        'custom-seewave-asset': asset,
        'custom-seewave-name': file.name,
        'custom-data-assets': asset
      });
      ++initToken;
      setSourceInfo(file.name, asset, file.name);
      applyDataset(ds);
      hideLoading();
      hideDataError();
      updateDataDialogSource();
      setDataStatus(`已保存并加载：${file.name}`, 'ok');
    } catch (err) {
      setDataStatus('保存失败：' + (err.message || err), 'error');
    } finally {
      setBusy(false);
      fileInput.value = '';
    }
  }

  fileInput.addEventListener('change', () => {
    const file = fileInput.files && fileInput.files[0];
    if (file) handleUpload(file);
  });

  ['dragenter', 'dragover'].forEach(evt => {
    dropzone.addEventListener(evt, e => {
      e.preventDefault();
      e.stopPropagation();
      if (blockId && !uiBusy) dropzone.classList.add('drag');
    });
  });
  ['dragleave', 'drop'].forEach(evt => {
    dropzone.addEventListener(evt, e => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.remove('drag');
    });
  });
  dropzone.addEventListener('drop', e => {
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) handleUpload(file);
  });

  async function useBuiltinData() {
    if (uiBusy) return;
    if (!blockId) {
      setSourceInfo('内置数据', '', '内置数据');
      loadBuiltin('内置数据');
      hideDataError();
      updateDataDialogSource();
      return;
    }
    setBusy(true);
    setDataStatus('正在切换为内置数据…');
    try {
      await setBlockAttrs(blockId, {
        'custom-seewave-asset': '',
        'custom-seewave-name': '',
        'custom-data-assets': ''
      });
      ++initToken;
      setSourceInfo('内置数据', '', '内置数据');
      loadBuiltin('内置数据');
      hideDataError();
      updateDataDialogSource();
      setDataStatus('已切换为内置数据。', 'ok');
    } catch (err) {
      setDataStatus('切换失败：' + (err.message || err), 'error');
    } finally {
      setBusy(false);
    }
  }

  useBuiltin.addEventListener('click', useBuiltinData);
  errorUpload.addEventListener('click', openDataDialog);
  errorBuiltin.addEventListener('click', () => {
    useBuiltinData();
  });

  // ---------------------------------------------------------------------------
  // Help dialog
  // ---------------------------------------------------------------------------
  helpBtn.addEventListener('click', () => helpDialog.showModal());
  helpClose.addEventListener('click', () => helpDialog.close());
  helpCancel.addEventListener('click', () => helpDialog.close());
  helpDialog.addEventListener('click', e => {
    if (e.target === helpDialog) helpDialog.close();
  });

  // ---------------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------------
  let bootTheme = 'light';
  try {
    const savedTheme = localStorage.getItem('seewave-theme');
    if (savedTheme === 'dark' || savedTheme === 'light') bootTheme = savedTheme;
  } catch (err) { /* localStorage may be unavailable */ }
  applyTheme(bootTheme, false);

  const ro = new ResizeObserver(() => resize());
  ro.observe(wrap);
  resize();

  blockId = getWidgetBlockId();
  pendingState = readStateParam();
  updateDataDialogSource();
  loadData();
})();
