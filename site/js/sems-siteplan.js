/* ══════════════════════════════════════════════════════════════════════
   SEMS ARRAY CONFIGURATOR — SITE PLAN (TO SCALE) AND ROW SHADING
   Draws what js/sems-engine.js calculates: buildSitePlan() and calcShading().
   No maths of its own beyond turning inches into pixels.
   The page calls SEMSSite.render(state, calc) at the end of every recalculation.
   (c) Sustainable Energy Management Systems, LLC
   ══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (n, d) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  const ft = inches => { const f = inches / 12; return (f >= 100 ? num(f, 0) : num(f, 1)) + ' ft'; };
  const r1 = n => Math.round(n * 10) / 10;
  const DEFAULT_LAT = '41.4';
  const NAVY = '#1b3a5c', AMBER = '#e8912d', INK = '#334155', MUTED = '#64748b';
  let last = null;            /* { state, plan, shade } from the latest render */

  /* ══════════ LATITUDE ══════════ */
  function latitude() {
    const el = $('siteLatitude');
    const v = el ? parseFloat(el.value) : NaN;
    return isFinite(v) ? v : parseFloat(DEFAULT_LAT);
  }
  /* Latitude from the ZIP code in the site address (state average), or null. */
  function latFromAddress() {
    try {
      const loc = typeof window.semsFindLatLng === 'function' ? window.semsFindLatLng() : null;
      return loc && loc.zip ? { lat: String(r1(loc.lat)), from: loc.source } : null;
    } catch (e) { return null; }
  }
  let lastAuto = null;
  /* Follow the site address until someone types a latitude of their own. */
  function syncLatitude(announce) {
    const el = $('siteLatitude'), hint = $('latHint');
    if (!el) return false;
    const found = latFromAddress();
    const untouched = el.value === DEFAULT_LAT || el.value === lastAuto || el.value === '';
    let changed = false;
    if (untouched) {
      const next = found ? found.lat : DEFAULT_LAT;
      if (el.value !== next) { el.value = next; changed = true; }
      lastAuto = next;
    }
    if (hint) {
      hint.textContent = found && el.value === found.lat
        ? 'Taken from the ZIP code in the site address (' + found.from + ' average). Type your own to override.'
        : (el.value === DEFAULT_LAT ? 'Default is northeast Pennsylvania. Add a ZIP code to the site address, or type the latitude.'
          : 'Degrees north. Use a minus sign for the southern hemisphere.');
    }
    if (changed && announce && typeof recalcAll === 'function') recalcAll();
    return changed;
  }

  /* ══════════ SITE PLAN DRAWING ══════════ */
  function niceBar(maxFt) {
    const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000];
    let pick = steps[0];
    steps.forEach(s => { if (s <= maxFt) pick = s; });
    return pick;
  }
  /* width = drawing width in px. Returns an <svg> string. */
  function planSvg(plan, state, width, forPrint) {
    const W = Math.max(280, Math.round(width));
    const small = W < 480;
    const ml = small ? 30 : 44, mr = small ? 40 : 54, mt = 34, mb = 44;
    const fs = small ? 9.5 : 11;
    let scale = (W - ml - mr) / plan.widthIn;
    const maxH = forPrint ? W * 0.9 : Math.max(240, Math.min(W * 0.9, 640));
    if (plan.depthIn * scale > maxH) scale = maxH / plan.depthIn;
    const dw = plan.widthIn * scale, dh = Math.max(plan.depthIn * scale, 2);
    const ox = ml + (W - ml - mr - dw) / 2, oy = mt;
    const H = Math.round(mt + dh + mb);
    const X = v => r1(ox + v * scale), Y = v => r1(oy + v * scale);
    const o = [];
    o.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" font-family="Helvetica,Arial,sans-serif" font-size="' + fs + '" role="img">');
    o.push('<title>Site plan, to scale: ' + plan.sectionCount + ' sections in ' + plan.rows.length + ' row' + (plan.rows.length === 1 ? '' : 's') + ', ' + ft(plan.widthIn) + ' by ' + ft(plan.depthIn) + '</title>');
    o.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#fff"/>');
    /* footprint outline */
    o.push('<rect x="' + X(0) + '" y="' + Y(0) + '" width="' + r1(dw) + '" height="' + r1(dh) + '" fill="#f6f9fc" stroke="#b6c4d4" stroke-dasharray="4 3" stroke-width="1"/>');

    /* tables */
    const modPx = state.panelWidth * scale, tablePx = plan.tableDepthIn * scale;
    const showModules = modPx >= 3.5 && tablePx >= 7;
    let rects = '', lines = '', posts = '';
    plan.rows.forEach(row => {
      const y = Y(row.yIn), h = Math.max(1.2, r1(tablePx));
      row.sections.forEach(sec => {
        /* the rails run the full section width; the modules sit centred on them */
        const railH = Math.max(0.8, Math.min(2.2, h * 0.07));
        if (h >= 6) rects += '<rect x="' + X(sec.xIn) + '" y="' + r1(y + h * 0.25 - railH / 2) + '" width="' + r1(sec.widthIn * scale) + '" height="' + r1(railH) + '" fill="#9aa8b8"/>' +
          '<rect x="' + X(sec.xIn) + '" y="' + r1(y + h * 0.75 - railH / 2) + '" width="' + r1(sec.widthIn * scale) + '" height="' + r1(railH) + '" fill="#9aa8b8"/>';
        rects += '<rect x="' + X(sec.moduleXIn) + '" y="' + y + '" width="' + Math.max(0.8, r1(sec.moduleWidthIn * scale)) + '" height="' + h + '" fill="' + (sec.type === '8' ? '#2f6aa8' : NAVY) + '"/>';
        if (showModules) {
          const pitch = sec.moduleWidthIn / sec.panelsPerRow;
          for (let m = 1; m < sec.panelsPerRow; m++) { const x = X(sec.moduleXIn + m * pitch); lines += 'M' + x + ' ' + y + 'v' + h; }
          lines += 'M' + X(sec.moduleXIn) + ' ' + r1(y + h / 2) + 'h' + r1(sec.moduleWidthIn * scale);
        }
      });
    });
    o.push(rects);
    if (lines) o.push('<path d="' + lines + '" stroke="#fff" stroke-opacity=".55" stroke-width=".6" fill="none"/>');
    /* posts, under the middle of each table */
    const minPostPx = plan.rows.reduce((a, row) => { for (let i = 1; i < row.postsIn.length; i++) a = Math.min(a, (row.postsIn[i] - row.postsIn[i - 1]) * scale); return a; }, Infinity);
    const showPosts = minPostPx >= 3;
    if (showPosts) {
      const pr = Math.max(1.3, Math.min(4.2, minPostPx / 4));
      plan.rows.forEach(row => {
        const cy = Y(row.yIn + plan.tableDepthIn / 2);
        row.postsIn.forEach(px => { posts += '<circle cx="' + X(px) + '" cy="' + cy + '" r="' + r1(pr) + '"/>'; });
      });
      o.push('<g fill="' + AMBER + '" stroke="#fff" stroke-width=".6">' + posts + '</g>');
    }
    /* row numbers */
    const every = tablePx + plan.rowGapIn * scale >= fs + 1 ? 1 : Math.ceil((fs + 3) / Math.max(0.5, tablePx + plan.rowGapIn * scale));
    plan.rows.forEach((row, i) => {
      if (i % every && i !== plan.rows.length - 1) return;
      if (i === plan.rows.length - 1 && every > 1 && i % every && i % every < every / 2) return;
      o.push('<text x="' + r1(X(0) - 6) + '" y="' + r1(Y(row.yIn + plan.tableDepthIn / 2) + fs * 0.35) + '" text-anchor="end" fill="' + MUTED + '">' + (i + 1) + '</text>');
    });
    o.push('<text x="' + r1(X(0) - 6) + '" y="' + r1(oy - 8) + '" text-anchor="end" fill="' + MUTED + '" font-size="' + (fs - 1.5) + '">row</text>');

    /* overall dimensions */
    const dim = '#475569';
    const ty = r1(oy - 12);
    o.push('<g stroke="' + dim + '" stroke-width="1" fill="none"><path d="M' + X(0) + ' ' + ty + 'H' + X(plan.widthIn) + 'M' + X(0) + ' ' + (ty - 4) + 'v8M' + X(plan.widthIn) + ' ' + (ty - 4) + 'v8"/></g>');
    const wl = ft(plan.widthIn), wlw = wl.length * fs * 0.56 + 10;
    o.push('<rect x="' + r1(ox + dw / 2 - wlw / 2) + '" y="' + r1(ty - fs * 0.75) + '" width="' + r1(wlw) + '" height="' + r1(fs * 1.5) + '" fill="#fff"/>');
    o.push('<text x="' + r1(ox + dw / 2) + '" y="' + r1(ty + fs * 0.35) + '" text-anchor="middle" fill="' + INK + '" font-weight="700">' + wl + '</text>');
    const rx = r1(X(plan.widthIn) + 12);
    o.push('<g stroke="' + dim + '" stroke-width="1" fill="none"><path d="M' + rx + ' ' + Y(0) + 'V' + r1(oy + dh) + 'M' + (rx - 4) + ' ' + Y(0) + 'h8M' + (rx - 4) + ' ' + r1(oy + dh) + 'h8"/></g>');
    const dl = ft(plan.depthIn), cyD = r1(oy + dh / 2);
    if (dh >= dl.length * fs * 0.6 + 8) {
      o.push('<text transform="translate(' + r1(rx + fs + 3) + ' ' + cyD + ') rotate(90)" text-anchor="middle" fill="' + INK + '" font-weight="700">' + dl + '</text>');
    } else {
      o.push('<text x="' + r1(rx + 6) + '" y="' + r1(cyD + fs * 0.35) + '" fill="' + INK + '" font-weight="700" font-size="' + (fs - 1) + '">' + dl.replace(' ft', '\u2032') + '</text>');
    }
    /* gap between the first two rows, when there is room to write it */
    if (plan.rows.length > 1 && plan.rowGapIn * scale >= fs + 6 && plan.rows[0].widthIn * scale > 150) {
      const gx = X(Math.min(plan.rows[0].widthIn, plan.rows[1].widthIn) * 0.5), g0 = Y(plan.tableDepthIn), g1 = Y(plan.tableDepthIn + plan.rowGapIn);
      o.push('<path d="M' + gx + ' ' + g0 + 'V' + g1 + 'M' + (gx - 4) + ' ' + g0 + 'h8M' + (gx - 4) + ' ' + g1 + 'h8" stroke="' + AMBER + '" stroke-width="1.2" fill="none"/>');
      o.push('<text x="' + (gx + 8) + '" y="' + r1((g0 + g1) / 2 + fs * 0.35) + '" fill="#8a5300" font-weight="700">' + ft(plan.rowGapIn) + ' gap</text>');
    }

    /* scale bar, legend, north arrow */
    const barFt = niceBar(Math.max(1, (dw * 0.3) / scale / 12)), barPx = r1(barFt * 12 * scale), by = H - 16;
    o.push('<path d="M' + X(0) + ' ' + by + 'h' + barPx + 'M' + X(0) + ' ' + (by - 4) + 'v8M' + r1(X(0) + barPx) + ' ' + (by - 4) + 'v8" stroke="' + INK + '" stroke-width="1.5" fill="none"/>');
    o.push('<text x="' + r1(X(0) + barPx + 6) + '" y="' + (by + fs * 0.35) + '" fill="' + INK + '">' + num(barFt) + ' ft</text>');
    const lx = r1(X(plan.widthIn));
    const has8 = plan.rows.some(row => row.sections.some(sec => sec.type === '8')), has10 = plan.rows.some(row => row.sections.some(sec => sec.type !== '8'));
    o.push('<text x="' + lx + '" y="' + (by + fs * 0.35) + '" text-anchor="end" fill="' + MUTED + '">' +
      (showPosts ? '<tspan fill="' + AMBER + '">\u25cf</tspan> post \u00a0 ' : '') +
      (has10 ? '<tspan fill="' + NAVY + '">\u25a0</tspan> ' + (has8 ? '10.0' : 'section') + ' \u00a0 ' : '') +
      (has8 ? '<tspan fill="#2f6aa8">\u25a0</tspan> ' + (has10 ? '8.0' : 'section') + ' \u00a0 ' : '') +
      (small ? '' : 'drawn to scale') + '</text>');
    const nx = W - 16, ny = 8;
    o.push('<g><path d="M' + nx + ' ' + ny + 'l5 14l-5 -3.5l-5 3.5z" fill="' + NAVY + '"/><text x="' + nx + '" y="' + (ny + 25) + '" text-anchor="middle" fill="' + NAVY + '" font-weight="700" font-size="' + (fs - 1) + '">N</text></g>');
    o.push('</svg>');
    return o.join('');
  }

  function planFacts(plan, state) {
    const topIn = (Number(state.groundClearance) || 0) + plan.tableRiseIn;
    return [
      ['Footprint', ft(plan.widthIn) + ' \u00d7 ' + ft(plan.depthIn), 'east-west \u00d7 north-south'],
      ['Land area', num(plan.footprintSqFt) + ' sq ft', num(plan.acres, plan.acres < 10 ? 2 : 1) + ' acres, array only'],
      ['Row pitch', plan.rows.length > 1 ? ft(plan.pitchIn) : '\u2014', plan.rows.length > 1 ? 'front edge to front edge' : 'one row'],
      ['Table depth on ground', ft(plan.tableDepthIn), ft(plan.tableSlopeIn) + ' along the slope'],
      ['Top edge height', ft(topIn), 'clearance + rise at ' + state.tiltAngle + '\u00b0'],
      ['Posts', num(plan.postCount), 'shared between neighbouring sections']
    ];
  }
  function renderPlan(plan, state) {
    const box = $('planDrawing'), facts = $('planFacts'), note = $('planNote'), btn = $('btnPlanSvg');
    if (!box) return;
    const empty = !plan.sectionCount;
    note.style.display = empty ? 'block' : 'none';
    box.style.display = empty ? 'none' : 'block';
    facts.style.display = empty ? 'none' : '';
    if (btn) btn.disabled = empty;
    if (empty) { box.innerHTML = ''; facts.innerHTML = ''; return; }
    facts.innerHTML = planFacts(plan, state).map(f => '<div class="scard"><span class="sl">' + esc(f[0]) + '</span><span class="sv">' + esc(f[1]) + '</span><span class="su">' + esc(f[2]) + '</span></div>').join('');
    const w = box.clientWidth || (box.parentNode && box.parentNode.clientWidth) || 700;
    box.innerHTML = planSvg(plan, state, Math.min(w, 1100), false);
  }
  function downloadPlan() {
    if (!last || !last.plan.sectionCount) { if (typeof toast === 'function') toast('Add at least one section to the layout first'); return; }
    const svg = '<?xml version="1.0" encoding="UTF-8"?>\n' + planSvg(last.plan, last.state, 1400, true);
    const name = (String(last.state.projectName || 'sems-array').trim().replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'sems-array') + '-site-plan.svg';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    if (typeof toast === 'function') toast('Saved ' + name);
    if (typeof window.semsTrack === 'function') window.semsTrack('site_plan_downloaded');
  }

  /* ══════════ SHADING ══════════ */
  function clock(h) {
    if (h == null) return '';
    let m = Math.round(h * 60); const hh = Math.floor(m / 60); m -= hh * 60;
    const ap = hh >= 12 ? 'pm' : 'am', h12 = ((hh + 11) % 12) + 1;
    return h12 + ':' + (m < 10 ? '0' : '') + m + ' ' + ap;
  }
  /* Side view of two rows on the shortest day, to scale. South is on the left. */
  function profileSvg(sh, state, width) {
    const W = Math.max(280, Math.round(width)), small = W < 480, fs = small ? 9.5 : 11;
    const gc = Number(state.groundClearance) || 0, t = sh.table, gap = sh.rowGapIn;
    const lat = Math.min(89, Math.abs(sh.latitude)) * Math.PI / 180, decl = -23.45 * Math.PI / 180;
    const tilt = Math.atan2(t.riseIn, t.depthIn);
    const topH = gc + t.riseIn;
    /* how far the midday shadow would reach on bare ground, so the picture has room for it */
    const noon = sunVector(lat, decl, 12), nine = sunVector(lat, decl, 9);
    const spanIn = 2 * t.depthIn + gap, lead = Math.min(spanIn * 0.12, 60);
    const pad = 14, ml = pad, mr = pad, mt = 26, mb = 30;
    let scale = (W - ml - mr) / (spanIn + 2 * lead);
    const maxH = small ? 150 : 210;
    if (topH * 1.5 * scale > maxH) scale = maxH / (topH * 1.5);
    const dw = (spanIn + 2 * lead) * scale;
    const ox = ml + (W - ml - mr - dw) / 2 + lead * scale;
    const H = Math.round(mt + topH * 1.5 * scale + mb), gy = H - mb;
    const X = v => r1(ox + v * scale), Y = v => r1(gy - v * scale);
    const o = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" font-family="Helvetica,Arial,sans-serif" font-size="' + fs + '" role="img">'];
    o.push('<title>Side view of two rows on the shortest day, showing where the front row\u2019s shadow falls</title>');
    o.push('<rect width="' + W + '" height="' + H + '" fill="#fff"/>');
    const xF = 0, xR = t.depthIn + gap;                       /* low (south) edge of the front and rear tables */
    const ray = (sun, colour, dash, label) => {
      if (!(sun.up > 0) || !(sun.toEquator > 0)) return;
      const k = sun.up / sun.toEquator;                        /* drop per inch travelled north */
      const x0 = xF + t.depthIn, y0 = topH;
      /* does it land on the rear table? */
      const s = (t.riseIn - gap * k) / (Math.sin(tilt) + Math.cos(tilt) * k);
      let x1, y1;
      if (s > 0) { const ss = Math.min(s, t.slopeIn); x1 = xR + ss * Math.cos(tilt); y1 = gc + ss * Math.sin(tilt); }
      else { x1 = x0 + y0 / k; y1 = 0; }
      const limit = spanIn + lead;
      if (x1 > limit) { y1 = y0 - (limit - x0) * k; x1 = limit; }
      /* incoming part of the ray, from the sky to the top edge */
      const back = Math.min(lead + t.depthIn * 0.6, (topH * 0.45) / k);
      o.push('<path d="M' + X(x0 - back) + ' ' + Y(y0 + back * k) + 'L' + X(x1) + ' ' + Y(y1) + '" stroke="' + colour + '" stroke-width="1.3" fill="none"' + (dash ? ' stroke-dasharray="5 4"' : '') + '/>');
      o.push('<text x="' + X(x0 - back) + '" y="' + r1(Y(y0 + back * k) - 4) + '" fill="' + colour + '" font-weight="700" text-anchor="' + (X(x0 - back) < 60 ? 'start' : 'middle') + '">' + label + '</text>');
    };
    /* ground */
    o.push('<path d="M' + r1(ox - lead * scale) + ' ' + gy + 'H' + r1(ox + (spanIn + lead) * scale) + '" stroke="#94a3b8" stroke-width="1.5"/>');
    /* shaded strip on the rear table at 9:00 and at noon */
    const shadeAt = sun => shadeFraction({ tiltRad: tilt, slopeIn: t.slopeIn, riseIn: t.riseIn }, gap, sun) * t.slopeIn;
    const s9 = shadeAt(nine), s12 = shadeAt(noon);
    const table = (x) => '<path d="M' + X(x) + ' ' + Y(gc) + 'L' + X(x + t.depthIn) + ' ' + Y(topH) + '" stroke="' + NAVY + '" stroke-width="' + (small ? 4 : 5) + '" stroke-linecap="round"/>' +
      '<path d="M' + X(x + t.depthIn / 2) + ' ' + Y(0) + 'V' + Y(gc + t.riseIn / 2) + '" stroke="#94a3b8" stroke-width="2.5"/>';
    o.push(table(xF) + table(xR));
    if (s9 > 0) o.push('<path d="M' + X(xR) + ' ' + Y(gc) + 'L' + X(xR + s9 * Math.cos(tilt)) + ' ' + Y(gc + s9 * Math.sin(tilt)) + '" stroke="#f0b24a" stroke-width="' + (small ? 4 : 5) + '" stroke-linecap="round"/>');
    if (s12 > 0) o.push('<path d="M' + X(xR) + ' ' + Y(gc) + 'L' + X(xR + s12 * Math.cos(tilt)) + ' ' + Y(gc + s12 * Math.sin(tilt)) + '" stroke="#c0392b" stroke-width="' + (small ? 4 : 5) + '" stroke-linecap="round"/>');
    ray(nine, '#b9770e', true, '9 am / 3 pm');
    ray(noon, '#c0392b', false, 'noon');
    /* gap dimension */
    const dy = gy + 13;
    o.push('<path d="M' + X(xF + t.depthIn) + ' ' + dy + 'H' + X(xR) + 'M' + X(xF + t.depthIn) + ' ' + (dy - 4) + 'v8M' + X(xR) + ' ' + (dy - 4) + 'v8" stroke="#475569" fill="none"/>');
    o.push('<text x="' + r1((X(xF + t.depthIn) + X(xR)) / 2) + '" y="' + (dy + fs + 2) + '" text-anchor="middle" fill="' + INK + '" font-weight="700">' + ft(gap) + ' gap</text>');
    o.push('<text x="' + r1(X(xF + t.depthIn / 2)) + '" y="' + (dy + fs + 2) + '" text-anchor="middle" fill="' + MUTED + '">front row</text>');
    o.push('<text x="' + r1(X(xR + t.depthIn / 2)) + '" y="' + (dy + fs + 2) + '" text-anchor="middle" fill="' + MUTED + '">row behind</text>');
    const south = sh.hemisphere === 'south';
    o.push('<text x="' + ml + '" y="12" fill="' + MUTED + '">\u2190 ' + (south ? 'north' : 'south') + ' (sun side)</text>');
    o.push('<text x="' + (W - mr) + '" y="12" text-anchor="end" fill="' + MUTED + '">' + (south ? 'south' : 'north') + ' \u2192</text>');
    o.push('</svg>');
    return o.join('');
  }
  function monthSvg(sh, width) {
    const W = Math.max(280, Math.round(width)), fs = W < 480 ? 9 : 10.5, H = 130, ml = 6, mr = 6, mt = 18, mb = 20;
    const max = Math.max.apply(null, sh.monthly.map(m => m.rearRowLossPct));
    const top = Math.max(1, Math.ceil(max));
    const bw = (W - ml - mr) / 12;
    const o = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" font-family="Helvetica,Arial,sans-serif" font-size="' + fs + '" role="img">'];
    o.push('<title>Estimated share of each month\u2019s output that the rows behind lose to shading</title><rect width="' + W + '" height="' + H + '" fill="#fff"/>');
    o.push('<path d="M' + ml + ' ' + (H - mb) + 'H' + (W - mr) + '" stroke="#cbd5e1"/>');
    sh.monthly.forEach((m, i) => {
      const h = (H - mt - mb) * m.rearRowLossPct / top, x = ml + i * bw;
      if (h > 0) o.push('<rect x="' + r1(x + bw * 0.18) + '" y="' + r1(H - mb - Math.max(h, 1.5)) + '" width="' + r1(bw * 0.64) + '" height="' + r1(Math.max(h, 1.5)) + '" rx="2" fill="' + AMBER + '"/>');
      o.push('<text x="' + r1(x + bw / 2) + '" y="' + r1(H - mb - Math.max(h, 0) - 4) + '" text-anchor="middle" fill="' + INK + '"' + (m.rearRowLossPct > 0 ? ' font-weight="700"' : '') + '>' + (m.rearRowLossPct > 0 ? (m.rearRowLossPct < 0.1 ? '<0.1' : num(m.rearRowLossPct, 1)) + '%' : '0') + '</text>');
      o.push('<text x="' + r1(x + bw / 2) + '" y="' + (H - 6) + '" text-anchor="middle" fill="' + MUTED + '">' + m.month + '</text>');
    });
    o.push('</svg>');
    return o.join('');
  }
  function shortestDayName(sh) { return sh.hemisphere === 'south' ? 'June 21' : 'December 21'; }
  function shadeHeadline(sh, plan) {
    const d = sh.shortestDay, day = 'the shortest day (' + shortestDayName(sh) + ')';
    if (!plan.sectionCount) return ['prelim', 'No layout yet.', 'The numbers below show the row spacing this site and tilt call for.'];
    if (plan.rows.length < 2) return ['prelim', 'One row, so nothing shades it.', 'The numbers below show the spacing a second row would need.'];
    if (d.daylightHours === 0) return ['review', 'The sun does not rise at this latitude on ' + day + '.', 'Winter shading cannot be avoided this far from the equator; the yearly estimate below still applies.'];
    if (sh.status === 'shaded') return ['review', 'The row in front shades the row behind even at midday on ' + day + '.', num(d.noonShadedPct, 0) + '% of the rear table is in shadow at noon. A wider gap or a flatter tilt fixes this.'];
    if (sh.status === 'tight') return ['review', 'Rows shade each other between 9 am and 3 pm on ' + day + '.', 'They are clear from ' + clock(d.shadeFreeFrom) + ' to ' + clock(d.shadeFreeTo) + '. The usual target is no shade from 9 to 3.'];
    return ['ok', 'Rows stay out of each other\u2019s shade from 9 am to 3 pm on ' + day + '.', 'Shade-free from ' + clock(d.shadeFreeFrom) + ' to ' + clock(d.shadeFreeTo) + ' solar time.'];
  }
  function gapSuggestionIn(sh) {
    const g = sh.minGapIn.nineToThree;
    return g == null ? null : Math.ceil(g / 12 - 1e-6) * 12;        /* next whole foot */
  }
  function shadeFacts(sh, plan) {
    const d = sh.shortestDay, multi = plan.rows.length > 1;
    const g93 = sh.minGapIn.nineToThree, g102 = sh.minGapIn.tenToTwo;
    return [
      ['Shade-free on the shortest day', d.shadeFreeHours ? num(d.shadeFreeHours, 1) + ' hours' : 'none', d.shadeFreeHours ? clock(d.shadeFreeFrom) + ' \u2013 ' + clock(d.shadeFreeTo) + ' of ' + num(d.daylightHours, 1) + ' h daylight' : 'of ' + num(d.daylightHours, 1) + ' h daylight'],
      ['Smallest gap, clear 9 to 3', g93 == null ? 'not possible' : ft(g93), 'your gap: ' + ft(sh.rowGapIn)],
      ['Smallest gap, clear 10 to 2', g102 == null ? 'not possible' : ft(g102), 'tighter layout, more winter shade'],
      ['Yearly output lost to row shading', multi ? (sh.arrayLossPct < 0.05 ? 'under 0.1%' : num(sh.arrayLossPct, 1) + '%') : '0%', multi ? 'whole array; rows behind lose ' + (sh.rearRowLossPct < 0.05 ? 'under 0.1%' : num(sh.rearRowLossPct, 1) + '%') : 'one row'],
      ['Midday sun, shortest day', num(d.noonSunAltitudeDeg, 1) + '\u00b0 high', d.noonShadowIn == null ? 'sun below the horizon' : 'shadow reaches ' + ft(d.noonShadowIn) + ' behind a row'],
      ['Ground cover', num(sh.groundCoverRatio * 100, 0) + '%', 'table depth \u00f7 row pitch']
    ];
  }
  function renderShade(sh, plan, state) {
    const box = $('shadeResults');
    if (!box) return;
    const head = shadeHeadline(sh, plan);
    const lat = latitude(), clamped = Math.abs(lat) > 65;
    let h = '<div class="screen-banner screen-' + head[0] + '"><strong>' + esc(head[1]) + '</strong>' + esc(head[2]) + '</div>';
    if (clamped) h += '<div class="stale-note">Latitudes beyond 65\u00b0 have weeks with no direct sun in winter. Read the shortest-day figures with that in mind.</div>';
    h += '<div class="sgrid shade-grid">' + shadeFacts(sh, plan).map(f => '<div class="scard"><span class="sl">' + esc(f[0]) + '</span><span class="sv">' + esc(f[1]) + '</span><span class="su">' + esc(f[2]) + '</span></div>').join('') + '</div>';
    const want = gapSuggestionIn(sh);
    if (want != null && Math.abs(want - sh.rowGapIn) >= 6) {
      const tighter = want < sh.rowGapIn;
      h += '<div class="shade-fix no-print"><button type="button" class="btn btn-out btn-sm" id="btnShadeGap" data-gap="' + want + '">Set row gap to ' + num(want / 12) + ' ft</button><span>' +
        (tighter ? 'The smallest gap that still clears 9 to 3 on the shortest day. Saves ' + ft((sh.rowGapIn - want) * Math.max(0, plan.rows.length - 1)) + ' of land depth.'
          : 'The smallest gap that clears 9 to 3 on the shortest day.') + '</span></div>';
    }
    const w = Math.min(box.clientWidth || 700, 900);
    h += '<div class="shade-figs"><figure><figcaption>Side view on the shortest day, to scale. Red and amber mark the part of the rear table in shadow.</figcaption>' + profileSvg(sh, state, w) + '</figure>';
    if (plan.rows.length > 1 && sh.monthly.some(m => m.rearRowLossPct > 0)) {
      h += '<figure><figcaption>Output the rows behind lose to shading, by month (estimate).</figcaption>' + monthSvg(sh, w) + '</figure>';
    } else if (plan.rows.length > 1) {
      h += '<p class="shade-none">No measurable row shading in any month at this spacing.</p>';
    }
    h += '</div><details class="eng-assume"><summary>How this is estimated</summary><ul>' + SHADE_ASSUMPTIONS.map(a => '<li>' + esc(a) + '</li>').join('') + '</ul></details>';
    box.innerHTML = h;
    const b = $('btnShadeGap');
    if (b) b.onclick = () => {
      const el = $('layoutRowGap');
      el.value = b.dataset.gap;
      if (typeof recalcAll === 'function') recalcAll();
      if (typeof toast === 'function') toast('Row gap set to ' + num(b.dataset.gap / 12) + ' ft');
      if (typeof window.semsTrack === 'function') window.semsTrack('shade_gap_applied');
    };
  }

  /* ══════════ RENDER ══════════ */
  function compute(state) {
    const plan = buildSitePlan(state);
    const shade = calcShading({
      latitude: Math.max(-65, Math.min(65, latitude())), tiltAngle: state.tiltAngle, panelLength: state.panelLength,
      rowSpacing: state.rowSpacing, layoutRowGap: state.layoutRowGap, rearShare: rearRowShare(plan)
    });
    return { state: state, plan: plan, shade: shade };
  }
  function render(state) {
    if (!state) return;
    last = compute(state);
    renderPlan(last.plan, state);
    renderShade(last.shade, last.plan, state);
  }

  /* Block for the printed design summary (js/sems-quote.js asks for it). */
  function sheetHtml() {
    if (!last || !last.plan.sectionCount) return '';
    const p = last.plan, sh = last.shade, st = last.state;
    const tr = rows => rows.map(r => '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>').join('');
    let h = '<div class="qs-plan"><h3>Site plan (to scale)</h3>' + planSvg(p, st, 680, true) +
      '<table class="qs-kv">' + tr(planFacts(p, st).map(f => [f[0], f[1] + ' (' + f[2] + ')'])) + '</table></div>';
    const head = shadeHeadline(sh, p);
    h += '<h3>Row shading (estimate)</h3><table class="qs-kv">' + tr([['Site latitude', num(Math.abs(sh.latitude), 1) + '\u00b0 ' + (sh.hemisphere === 'south' ? 'S' : 'N')]]
      .concat(shadeFacts(sh, p).map(f => [f[0], f[1] + ' (' + f[2] + ')']))) + '</table>' +
      '<p class="qs-note">' + esc(head[1]) + ' ' + esc(head[2]) + ' Estimate for level ground and long rows facing the equator; times are solar time.</p>';
    return h;
  }

  function start() {
    const css = document.createElement('style');
    css.textContent = [
      '.plan-drawing{margin-top:14px;border:1px solid #dbe3ec;border-radius:10px;background:#fff;overflow:hidden;line-height:0}',
      '.plan-drawing svg,.shade-figs svg{display:block;max-width:100%;height:auto;margin:0 auto}',
      '.plan-empty{padding:18px;border:1px dashed #c5d0dc;border-radius:10px;font-size:.85rem;color:#475569;text-align:center}',
      '.plan-actions{margin-top:12px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;font-size:.76rem;color:#475569}',
      '#planFacts .sv,.shade-grid .sv{font-size:1rem}',
      '.shade-lat{max-width:440px;margin-bottom:16px}',
      '.shade-fix{margin-top:14px;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;font-size:.8rem;color:#334155}',
      '.shade-figs{margin-top:16px;display:grid;gap:14px}',
      '.shade-figs figure{margin:0;border:1px solid #dbe3ec;border-radius:10px;background:#fff;overflow:hidden}',
      '.shade-figs figcaption{padding:8px 12px;font-size:.76rem;color:#475569;border-bottom:1px solid #eef2f6;background:#f8fafc}',
      '.shade-none{margin:0;font-size:.82rem;color:#14532d}',
      '@media print{#quoteSheet .qs-plan{page-break-inside:avoid}#quoteSheet .qs-plan svg{display:block;width:100%;height:auto;margin:4px 0 8px;border:1px solid #ccd6e2}}'
    ].join('\n');
    document.head.appendChild(css);

    const lat = $('siteLatitude');
    if (lat) lat.addEventListener('input', () => { syncLatitude(false); if (typeof recalcAll === 'function') recalcAll(); });
    const addr = $('siteAddress');
    let timer = null;
    if (addr) addr.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => syncLatitude(true), 500); });
    const btn = $('btnPlanSvg');
    if (btn) btn.onclick = downloadPlan;
    let rz = null, lastW = 0;
    window.addEventListener('resize', () => {
      clearTimeout(rz);
      rz = setTimeout(() => { const w = ($('planDrawing') || {}).clientWidth || 0; if (w !== lastW && last) { lastW = w; render(last.state); } }, 200);
    });
    /* The page (and its add-on layers) finish starting after this script loads. */
    const first = () => { if (!syncLatitude(true)) render(window._state || (typeof getFormState === 'function' ? getFormState() : null)); };
    setTimeout(first, 0); setTimeout(first, 600);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  window.SEMSSite = { render: render, sheetHtml: sheetHtml, planSvg: planSvg, current: () => last, syncLatitude: syncLatitude };
})();
