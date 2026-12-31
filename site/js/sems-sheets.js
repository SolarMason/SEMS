/* SEMS engineering sheets · a structural plan set generated from the design.
   build(model) is pure (no page access) and returns [{ id, title, svg, scale }]. One sheet is 34 × 22 in at full size
   (ANSI D) and prints at exactly half scale on 17 × 11 in; views are drawn at standard scales.
     G-1 cover · G-2 general notes · G-3 design data · S-1 array plan · S-2 foundation plan and stake-out (S-2.1 … when long)
     S-3 section · S-4 details · S-5 bill of materials · C-1 … structural calculation
   Structural only: electrical design is handed off to Solar Mason (see handoff/solar-mason in the repository).
   Every number on a sheet comes from the engine (geometry) or the structural module (loads, foundation). Sheets are stamped PRELIMINARY while any code value used is unverified. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./sems-structural.js'), require('./sems-logo.js'));
  else root.SEMSSheets = factory(root.SEMSStruct, root.SEMS_LOGO);
})(typeof self !== 'undefined' ? self : this, function (ST, LOGO) {
  'use strict';
  const W = 1632, H = 1056, M = 24, TB = 252;            /* sheet, margin, title-block width (px at 96 per inch) */
  const AX = M + 14, AY = M + 14, AW = W - 2 * M - TB - 28, AH = H - 2 * M - 28;   /* drawing area */
  const INK = '#111827', SOFT = '#4b5563', BLUE = '#1b3a5c', RED = '#b42318', FONT = 'Helvetica, Arial, sans-serif';

  /* ───────── small helpers ───────── */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const n = (x, k) => (isFinite(+x) ? (+x).toLocaleString('en-US', { maximumFractionDigits: k == null ? 0 : k, minimumFractionDigits: 0 }) : '—');
  const pct = x => Math.round(x * 100) + '%';
  /* inches → 20'-8" (nearest 1/4 in) */
  function ftin(inches) {
    let q = Math.round(Math.abs(inches) * 4), ft = Math.floor(q / 48); q -= ft * 48;
    const whole = Math.floor(q / 4), fr = ['', '¼', '½', '¾'][q % 4];
    return (inches < 0 ? '-' : '') + ft + "'-" + whole + fr + '"';
  }
  const T = (x, y, s, o) => { o = o || {}; return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" font-size="' + (o.size || 11) + '"' + (o.weight ? ' font-weight="' + o.weight + '"' : '') + (o.anchor ? ' text-anchor="' + o.anchor + '"' : '') + ' fill="' + (o.fill || INK) + '"' + (o.halo ? ' stroke="#fff" stroke-width="3" stroke-linejoin="round" paint-order="stroke"' : '') + (o.rot ? ' transform="rotate(' + o.rot + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ')"' : '') + '>' + esc(s) + '</text>'; };
  const L = (x1, y1, x2, y2, o) => { o = o || {}; return '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="' + (o.stroke || INK) + '" stroke-width="' + (o.w || 1) + '"' + (o.dash ? ' stroke-dasharray="' + o.dash + '"' : '') + '/>'; };
  const R = (x, y, w, h, o) => { o = o || {}; return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(0, w).toFixed(1) + '" height="' + Math.max(0, h).toFixed(1) + '" fill="' + (o.fill || 'none') + '" stroke="' + (o.stroke || INK) + '" stroke-width="' + (o.w == null ? 1 : o.w) + '"' + (o.dash ? ' stroke-dasharray="' + o.dash + '"' : '') + '/>'; };
  const tick = (x, y) => L(x - 4, y + 4, x + 4, y - 4, { w: 1.4 });
  /* horizontal dimension: witness lines from yFrom down/up to the dimension line at y */
  function dimH(x1, x2, y, label, o) {
    o = o || {}; let s = L(x1, y, x2, y, { w: 0.8 }) + tick(x1, y) + tick(x2, y);
    if (o.from != null) s += L(x1, o.from, x1, y + (y > o.from ? 6 : -6), { w: 0.5, stroke: SOFT }) + L(x2, o.from2 == null ? o.from : o.from2, x2, y + (y > o.from ? 6 : -6), { w: 0.5, stroke: SOFT });
    if (o.out === 'left') return s + T(x1 - 8, y + 4, label, { size: o.size || 11, anchor: 'end', weight: 600 });
    if (o.out === 'right') return s + T(x2 + 8, y + 4, label, { size: o.size || 11, weight: 600 });
    return s + T(o.cx == null ? (x1 + x2) / 2 : o.cx, y - 5, label, { size: o.size || 11, anchor: 'middle', weight: 600 });
  }
  function dimV(x, y1, y2, label, o) {
    o = o || {}; let s = L(x, y1, x, y2, { w: 0.8 }) + tick(x, y1) + tick(x, y2);
    if (o.from != null) s += L(o.from, y1, x + (x > o.from ? 6 : -6), y1, { w: 0.5, stroke: SOFT }) + L(o.from2 == null ? o.from : o.from2, y2, x + (x > o.from ? 6 : -6), y2, { w: 0.5, stroke: SOFT });
    return s + T(x - 5, (y1 + y2) / 2, label, { size: o.size || 11, anchor: 'middle', weight: 600, rot: -90 });
  }
  /* wrap text to a pixel width (average glyph ≈ 0.5 em) */
  function wrap(s, width, size) {
    const max = Math.max(4, Math.floor(width / (size * 0.5))), out = []; let line = '';
    String(s == null ? '' : s).split(/\s+/).forEach(w => {
      while (w.length > max) { if (line) { out.push(line); line = ''; } out.push(w.slice(0, max)); w = w.slice(max); }
      if ((line + ' ' + w).trim().length > max) { out.push(line); line = w; } else line = (line + ' ' + w).trim();
    });
    if (line) out.push(line); return out.length ? out : [''];
  }
  /* table: returns { svg, h }. cols = widths; rows = arrays of cell text; opts.head = header row; opts.title */
  function table(x, y, cols, rows, o) {
    o = o || {}; const size = o.size || 10, lh = size + 3, pad = 5, tw = cols.reduce((a, b) => a + b, 0); let s = '', cy = y;
    if (o.title) { s += R(x, cy, tw, 20, { fill: BLUE, stroke: BLUE }) + T(x + pad, cy + 14, o.title, { size: 11, weight: 700, fill: '#fff' }); cy += 20; }
    const draw = (cells, head) => {
      const lines = cells.map((c, i) => wrap(c, cols[i] - 2 * pad, size)), h = Math.max.apply(null, lines.map(l => l.length)) * lh + 6;
      if (head) s += R(x, cy, tw, h, { fill: '#e5e7eb', stroke: SOFT, w: 0.6 });
      let cx = x;
      lines.forEach((ls, i) => {
        const bad = /NOT ADEQUATE|overstressed|not verified|PRELIMINARY|TOO SHORT/i.test(cells[i] || '');
        ls.forEach((t, k) => { s += T(cx + pad, cy + lh * (k + 1) - 1, t, { size: size, weight: head || (o.bold && o.bold.indexOf(i) >= 0) ? 700 : null, fill: bad ? RED : INK }); });
        cx += cols[i];
      });
      s += R(x, cy, tw, h, { stroke: SOFT, w: 0.6 }); cx = x;
      cols.slice(0, -1).forEach(c => { cx += c; s += L(cx, cy, cx, cy + h, { w: 0.4, stroke: '#9ca3af' }); });
      cy += h;
    };
    if (o.head) draw(o.head, true);
    rows.forEach(r => draw(r, false));
    return { svg: s, h: cy - y };
  }
  function northArrow(x, y) { return '<path d="M' + x + ' ' + (y - 22) + ' l8 26 l-8 -6 l-8 6 z" fill="' + INK + '"/>' + T(x, y + 20, 'N', { size: 13, weight: 700, anchor: 'middle' }); }
  /* Standard drawing scales. A sheet is 34 × 22 in at full size (ANSI D) and prints at exactly half scale on 17 × 11 in.
     fitScale(max) picks the largest standard scale that does not exceed `max` (px per real inch on the 1632 px sheet). */
  const PAPER_PX_PER_IN = W / 34;
  const SCALES = [[0.25, '3" = 1\'-0"', '1½" = 1\'-0"'], [0.5, '1½" = 1\'-0"', '¾" = 1\'-0"'], [1, '1" = 1\'-0"', '½" = 1\'-0"'], [4 / 3, '¾" = 1\'-0"', '⅜" = 1\'-0"'], [2, '½" = 1\'-0"', '¼" = 1\'-0"'], [8 / 3, '⅜" = 1\'-0"', '3/16" = 1\'-0"'], [4, '¼" = 1\'-0"', '⅛" = 1\'-0"'], [16 / 3, '3/16" = 1\'-0"', '3/32" = 1\'-0"'], [8, '⅛" = 1\'-0"', '1/16" = 1\'-0"'],
    [10], [20], [30], [40], [50], [60], [80], [100], [150], [200], [300], [400], [500], [600], [800], [1000], [1500], [2000]];
  function fitScale(max) {
    const k = SCALES.find(x => PAPER_PX_PER_IN / (x[0] * 12) <= max) || SCALES[SCALES.length - 1], ft = k[0];
    return { sc: PAPER_PX_PER_IN / (ft * 12), ftPerIn: ft, full: k[1] || '1" = ' + ft + '\'', half: k[2] || '1" = ' + ft * 2 + '\'' };
  }
  const scaleText = f => 'SCALE ' + f.full + ' on 34 × 22  ·  ' + f.half + ' on 17 × 11';
  function scaleBar(x, y, f) {
    const pxPerIn = f.sc, targetFt = [0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000].find(q => q * 12 * pxPerIn >= 90) || 1000, w = targetFt * 12 * pxPerIn;
    return R(x, y, w / 2, 6, { fill: INK }) + R(x + w / 2, y, w / 2, 6) + T(x, y - 4, '0', { size: 9, anchor: 'middle' }) + T(x + w / 2, y - 4, n(targetFt / 2, 2), { size: 9, anchor: 'middle' }) + T(x + w, y - 4, n(targetFt, 1) + ' ft', { size: 9, anchor: 'middle' }) +
      T(x, y + 20, scaleText(f), { size: 9, fill: SOFT });
  }
  /* Title under a view: number in a circle, name, scale. */
  function viewTitle(x, y, num, sheet, name, scale) {
    return '<circle cx="' + (x + 16) + '" cy="' + y + '" r="16" fill="#fff" stroke="' + INK + '" stroke-width="1.4"/>' + L(x, y, x + 32, y, { w: 0.8 }) + T(x + 16, y - 4, String(num), { size: 11, weight: 800, anchor: 'middle' }) + T(x + 16, y + 11, sheet, { size: 8, anchor: 'middle' }) +
      T(x + 40, y - 2, name, { size: 12, weight: 800, fill: BLUE }) + L(x + 40, y + 3, x + 40 + Math.max(120, name.length * 7.4), y + 3, { w: 1 }) + T(x + 40, y + 15, scale || 'NOT TO SCALE', { size: 9, fill: SOFT });
  }
  /* A reference to a detail on another sheet. */
  function callout(x, y, num, sheet, tx, ty) {
    return (tx == null ? '' : L(tx, ty, x, y, { w: 0.6 })) + '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="13" fill="#fff" stroke="' + INK + '" stroke-width="1.1"/>' + L(x - 13, y, x + 13, y, { w: 0.6 }) + T(x, y - 3, String(num), { size: 9, weight: 800, anchor: 'middle' }) + T(x, y + 9, sheet, { size: 7, anchor: 'middle' });
  }
  const arrow = (x1, y1, x2, y2, col) => { const a = Math.atan2(y2 - y1, x2 - x1); return L(x1, y1, x2, y2, { w: 1.6, stroke: col || RED }) + '<polygon points="' + [x2, y2, x2 - 9 * Math.cos(a - 0.4), y2 - 9 * Math.sin(a - 0.4), x2 - 9 * Math.cos(a + 0.4), y2 - 9 * Math.sin(a + 0.4)].map(v => v.toFixed(1)).join(' ') + '" fill="' + (col || RED) + '"/>'; };
  /* A note with a leader line to a point. */
  const leader = (px, py, tx, ty, text, o) => { o = o || {}; return L(px, py, tx, ty, { w: 0.6, stroke: SOFT }) + '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="1.6" fill="' + SOFT + '"/>' + T(tx + (o.anchor === 'end' ? -4 : 4), ty + 3, text, { size: o.size || 9, anchor: o.anchor, weight: o.weight }); };
  const hatchGround = (x1, x2, y) => { let s = L(x1, y, x2, y, { w: 1.4 }); const k = Math.max(6, Math.round((x2 - x1) / 26)); for (let i = 0; i <= k; i++) { const hx = x1 + 6 + i * (x2 - x1 - 6) / k; s += L(hx, y, hx - 8, y + 8, { w: 0.5, stroke: SOFT }); } return s; };

  /* ───────── sheet frame and title block ───────── */
  function frame(m, id, title, body, note) {
    const x = W - M - TB, p = m.project || {}, prelim = !m.struct || m.struct.preliminary, iss = m.issue || null;
    let s = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" font-family="' + FONT + '" role="img" aria-label="' + esc(id + ' ' + title) + '">';
    s += R(0, 0, W, H, { fill: '#fff', stroke: 'none' }) + R(M, M, W - 2 * M, H - 2 * M, { w: 2 }) + L(x, M, x, H - M, { w: 1.5 });
    s += body;
    let y = M + 14;
    /* The SEMS logo on every sheet; the name in type only if the logo file was not loaded. */
    if (typeof LOGO === 'string' && /^data:image\//.test(LOGO)) { s += '<image href="' + LOGO + '" xlink:href="' + LOGO + '" x="' + (x + 10) + '" y="' + (y - 4) + '" width="150" height="48" preserveAspectRatio="xMinYMid meet" data-logo="sems"><title>SEMS</title></image>' + T(x + 14, y + 56, 'Avans fixed-tilt ground mount', { size: 10, fill: SOFT }); y += 68; }
    else { s += T(x + 14, y + 22, 'SEMS', { size: 26, weight: 800, fill: BLUE }) + T(x + 14, y + 40, 'Avans fixed-tilt ground mount', { size: 10, fill: SOFT }); y += 52; }
    const cell = (label, value, h, lines) => { let c = L(x, y, W - M, y, { w: 0.6 }) + T(x + 14, y + 13, label, { size: 8, fill: SOFT }); wrap(value || '—', TB - 28, 11).slice(0, lines || 1).forEach((t, i) => { c += T(x + 14, y + 28 + i * 13, t, { size: 11, weight: 600 }); }); y += h; return c; };
    s += cell('PROJECT', p.name, 49, 2) + cell('CUSTOMER', p.customer, 36) + cell('SITE', [p.site, p.address].filter(Boolean).join(' · '), 62, 3) + cell('JOB NUMBER', p.job, 36) + cell('PREPARED BY', p.by, 36) + cell('DATE', p.date, 36);
    s += L(x, y, W - M, y, { w: 0.6 });
    s += R(x + 14, y + 12, TB - 28, 84, { stroke: RED, w: 2 });
    (prelim ? ['PRELIMINARY', 'NOT FOR CONSTRUCTION', 'OR PERMIT'] : ['FOR REVIEW AND SEAL', 'BY THE ENGINEER', 'OF RECORD']).forEach((t, i) => { s += T(x + TB / 2, y + 28 + i * 14, t, { size: 12, weight: 800, fill: RED, anchor: 'middle' }); });
    (prelim ? ['HUMAN ENGINEER REVIEW REQUIRED', 'Code values not yet verified', 'by an engineer.'] : ['Not valid without a seal.']).forEach((t, i) => { s += T(x + TB / 2, y + 68 + i * 10, t, { size: i === 0 && prelim ? 9 : 8.5, weight: i === 0 && prelim ? 800 : null, fill: RED, anchor: 'middle' }); });
    y += 108;
    s += R(x + 14, y, TB - 28, 138, { dash: '4 3', stroke: SOFT, w: 0.8 }) + T(x + TB / 2, y + 72, 'ENGINEER\'S SEAL', { size: 10, fill: '#9ca3af', anchor: 'middle' });
    y += 150;
    if (note) wrap(note, TB - 28, 9).slice(0, 5).forEach((t, i) => { s += T(x + 14, y + 8 + i * 11, t, { size: 9, fill: SOFT }); });
    /* revisions: the last four issues of the set */
    const by = H - M - 140, ry = by - 104, revs = (iss && iss.history ? iss.history : []).slice(-4);
    s += L(x, ry, W - M, ry, { w: 1 }) + T(x + 14, ry + 13, 'ISSUES AND REVISIONS', { size: 8, fill: SOFT }) + L(x, ry + 18, W - M, ry + 18, { w: 0.6 });
    [0, 1, 2, 3].forEach(i => { const r = revs[i], yy = ry + 18 + i * 21; s += L(x, yy + 21, W - M, yy + 21, { w: 0.4, stroke: '#9ca3af' }) + L(x + 40, yy, x + 40, yy + 21, { w: 0.4, stroke: '#9ca3af' }) + L(x + 108, yy, x + 108, yy + 21, { w: 0.4, stroke: '#9ca3af' });
      if (r) s += T(x + 20, yy + 15, r.rev, { size: 10, weight: 800 }) + T(x + 46, yy + 15, r.date || '', { size: 8.5 }) + T(x + 113, yy + 15, wrap(r.desc || '', TB - 122, 8.5)[0], { size: 8.5 }); });
    if (!revs.length) s += T(x + 113, ry + 33, 'Not issued: working copy', { size: 8.5, fill: SOFT });
    s += L(x, by, W - M, by, { w: 1 }) + T(x + 14, by + 14, 'SHEET TITLE', { size: 8, fill: SOFT });
    wrap(title, TB - 28, 14).slice(0, 2).forEach((t, i) => { s += T(x + 14, by + 33 + i * 16, t, { size: 14, weight: 700 }); });
    s += L(x, by + 56, W - M, by + 56, { w: 0.6 }) + T(x + 14, by + 69, 'SCALE', { size: 8, fill: SOFT }) + T(x + 60, by + 70, m._scale || 'NONE', { size: 9.5, weight: 600 });
    s += L(x, by + 78, W - M, by + 78, { w: 0.6 }) + T(x + 14, by + 91, 'SHEET', { size: 8, fill: SOFT }) + T(x + 14, by + 124, id, { size: 30, weight: 800, fill: BLUE }) + T(W - M - 14, by + 124, (m._index || ''), { size: 10, fill: SOFT, anchor: 'end' });
    s += T(W - M - 14, by + 100, iss && iss.rev ? 'REV ' + iss.rev : 'REV —', { size: 11, weight: 800, anchor: 'end' });
    return s + '</svg>';
  }
  /* small array plan, used as the key plan on the cover */
  function keyPlan(m, x, y, w, h) {
    const pl = m.plan, sc = Math.min(w / pl.widthIn, h / pl.depthIn), ox = x + (w - pl.widthIn * sc) / 2, oy = y + (h - pl.depthIn * sc) / 2; let s = '';
    pl.rows.forEach(r => r.sections.forEach(sec => { s += R(ox + sec.moduleXIn * sc, oy + r.yIn * sc, sec.moduleWidthIn * sc, Math.max(1, r.depthIn * sc), { fill: '#dbe7f5', stroke: BLUE, w: 0.5 }); }));
    return s;
  }

  /* ───────── G-1 cover ───────── */
  function sheetCover(m) {
    const st = m.state, d = m.struct, c = m.calc, pl = m.plan, p = m.project || {}; let s = '';
    s += T(AX, AY + 26, 'STRUCTURAL PLAN SET', { size: 30, weight: 800, fill: BLUE });
    s += T(AX, AY + 52, 'SEMS Avans fixed-tilt ground-mount solar racking', { size: 14, fill: SOFT });
    s += L(AX, AY + 64, AX + AW, AY + 64, { w: 2, stroke: BLUE });
    wrap(p.name || 'Untitled project', 620, 24).slice(0, 2).forEach((t, i) => { s += T(AX, AY + 100 + i * 28, t, { size: 24, weight: 800 }); });
    let y = AY + 100 + Math.min(2, wrap(p.name || 'Untitled project', 620, 24).length) * 28 - 6;
    [[p.customer, 'Customer'], [[p.site, p.address].filter(Boolean).join(' · '), 'Site'], [p.job, 'Job number'], [p.by, 'Prepared by'], [p.date, 'Date']].forEach(([v, k]) => { s += T(AX, y + 14, k.toUpperCase(), { size: 8, fill: SOFT }) + T(AX + 86, y + 14, wrap(v || '—', 520, 12)[0], { size: 12, weight: 600 }); y += 20; });
    /* key plan */
    const kx = AX, ky = y + 26, kw = 620, kh = AY + AH - ky - 40;
    s += R(kx, ky, kw, kh, { stroke: SOFT, w: 0.8 }) + T(kx + 10, ky + 18, 'KEY PLAN', { size: 11, weight: 800, fill: BLUE }) + northArrow(kx + kw - 30, ky + 38);
    s += keyPlan(m, kx + 40, ky + 70, kw - 80, kh - 120);
    s += T(kx + 10, ky + kh - 12, n(c.modules) + ' modules · ' + n(c.dcKw, 1) + ' kW DC · ' + n(pl.sectionCount) + ' sections in ' + pl.rows.length + ' row' + (pl.rows.length === 1 ? '' : 's') + ' · ' + n(pl.postCount) + ' posts · ' + ftin(pl.widthIn) + ' × ' + ftin(pl.depthIn), { size: 10, fill: SOFT });
    s += T(kx, ky + kh + 18, 'See sheet S-1 for the dimensioned array plan and S-2 for the foundation plan.', { size: 9, fill: SOFT });
    /* right: index, criteria, scope, revisions */
    const tx = AX + 660, tw = AX + AW - tx, half = Math.floor((tw - 14) / 2), xs = [tx, tx + half + 14], ys = [AY + 84, AY + 84];
    const put = (col, title, cols, rows, o) => { const t = table(xs[col], ys[col], cols, rows, Object.assign({ title: title, size: 9.5 }, o || {})); s += t.svg; ys[col] += t.h + 12; };
    put(0, 'SHEET INDEX', [56, half - 56], m.sheetList.map(x => [x.id, x.title]), { bold: [0] });
    const a = Math.round(half * 0.48);
    if (d) put(1, 'DESIGN CRITERIA', [a, half - a], [
      ['Adopted code', d.code.label], ['Loads standard used', 'ASCE 7-16' + (d.code.matches ? '' : ' (adopted code references ' + d.code.asce + ')')],
      ['Risk category', d.input.riskCategory || 'II'], ['Wind speed (3-second gust)', d.V + ' mph'], ['Exposure', d.input.exposureCat || 'C'],
      ['Storm rating', d.stormFloor ? 'Category ' + d.input.stormCat : 'none selected'], ['Ground snow load', n(d.input.snowLoad || 0) + ' psf'],
      ['Seismic SDS', d.seismic.sds ? n(d.seismic.sds, 2) + ' g' : 'not entered'], ['Frost depth', n(d.input.frostDepth || 0) + ' in'],
      ['Soil bearing · lateral', n(d.soil.bearingPsf) + ' psf · ' + n(d.soil.lateralPsfPerFt) + ' psf/ft'], ['Soil basis', d.input.geotechReport ? 'geotechnical report' : 'presumptive (code table)']], { bold: [1] });
    put(1, 'SYSTEM', [a, half - a], [
      ['Modules', n(c.modules) + ' × ' + n(st.panelWattage) + ' W'], ['Module', m.panel.name || '—'], ['Array rating', n(c.dcKw, 2) + ' kW DC'], ['Tilt', st.tiltAngle + '°'],
      ['Foundation', d ? d.foundation.label : '—'], [d && d.foundation.type === 'ground-screw' ? 'Each must resist' : 'As designed', m.foundationText || '—'], ['Post', d ? d.post.name : '—'],
      ['Open items found', (function () { if (!d) return '—'; const o = []; if ((d.pier && !d.pier.ok) || (d.block && !d.block.ok)) o.push('Foundation NOT ADEQUATE, see S-3'); if (d.postLengthFt != null && m.stockPostFt && d.postLengthFt > m.stockPostFt + 1e-9) o.push('Stock post TOO SHORT, see S-5'); if (d.post && (d.post.u > 1 || (d.post.combined && !d.post.combined.ok) || (d.post.holes && !d.post.holes.ok))) o.push('Post overstressed, see S-3'); return o.length ? o.join('. ') + '.' : 'None by the checks made. Checks not made are listed on G-2.'; })()]], { bold: [1] });
    put(0, 'SCOPE OF THIS SET', [86, half - 86], [['Included', 'Racking layout, foundation plan and stake-out, sections, details, bill of materials and the structural calculation.'],
      ['Not included', 'Electrical design, grounding and bonding, interconnection, and the permit application. These are by Solar Mason (solarmason.com).'],
      ['Status', (d && !d.preliminary ? 'Every code value used has been checked by an engineer. ' : 'PRELIMINARY: code values are not yet verified by an engineer. Human engineer review required. ') + 'Not valid for permit or construction without the seal of a licensed Professional Engineer.']], { bold: [0] });
    const hist = m.issue && m.issue.history ? m.issue.history : [];
    put(0, 'ISSUES AND REVISIONS', [44, 78, half - 122], hist.length ? hist.slice(-8).map(r => [r.rev, r.date || '', r.desc || '']) : [['—', '', 'Working copy. Not yet issued.']], { head: ['Rev', 'Date', 'Description'], bold: [0] });
    if (d) put(0, 'CODES AND STANDARDS USED BY THE CALCULATION', [86, half - 86], [['Building', d.code.label + (d.code.matches ? '' : '. It references ASCE ' + d.code.asce + '; the engineer shall confirm the loads against that edition.')],
      ['Loads', 'ASCE 7-16: wind (Chapters 26 and 27), snow (Chapter 7), seismic (Chapters 12 and 15), load combinations (Chapter 2)'],
      ['Foundations', 'IBC 2021 Chapter 18: presumptive soil values, embedded posts, uplift'], ['Steel', 'AISC 360-16, allowable stress design']].concat(d.foundation.type === 'concrete-pier' || d.foundation.type === 'ballast' ? [['Concrete', 'ACI 318-19']] : []).concat([
      ['Citations', 'Every value, with its section or table, is listed on C-1.']]), { bold: [0] });
    put(0, 'TO BE ADDED BY THE ENGINEER OF RECORD', [22, half - 22], ['Site plan: property lines, setbacks, easements, access, utilities, grading and drainage.',
      'Soil: a geotechnical report, or confirmation that the presumptive values apply.', 'Seismic site class and seismic design category.',
      'Statement of special inspections for the building official.', 'Review of every code value on C-1, then seal and signature on each sheet.'].map((x, i) => [String(i + 1), x]), { bold: [0] });
    put(1, 'ABBREVIATIONS AND SYMBOLS', [70, half - 70], [['TYP', 'Typical'], ['O.C.', 'On centre'], ['CLR', 'Clear'], ['T.O.', 'Top of'], ['F1, F2', 'Foundation marks, see S-2 and S-4'], ['R2-P05', 'Post 5 of row 2, counted from the west'],
      ['(n / S-4)', 'Detail n on sheet S-4'], ['psf · pcf', 'Pounds per square foot · per cubic foot'], ['f′c', 'Concrete strength at 28 days']], { bold: [0] });
    return s;
  }

  /* ───────── G-2 general notes ───────── */
  function generalNotes(m) {
    const d = m.struct, st = m.state, f = d ? d.foundation : null, t = f ? f.type : '', N = [];
    const sec = (title, items) => N.push({ title: title, items: items.filter(Boolean) });
    sec('GENERAL', [
      'This set covers the structure of the solar racking only. Electrical work is by others and is not shown.',
      'Do not scale the drawings. Use the written dimensions. Report any conflict to the engineer before proceeding.',
      'Dimensions are to post centres and rail ends unless noted. Posts stand ' + n(m.plan.sectionGapIn / 2, 1) + ' in beyond the frame at each row end and midway in the ' + n(m.plan.sectionGapIn, 1) + ' in gap between frames.',
      'Verify all site conditions, property lines, setbacks, easements and underground utilities before layout. Call the utility locating service before any excavation or driving.',
      'Install all SEMS Avans components to the current SEMS installation manual and cut sheets. Do not substitute parts.',
      'The contractor is responsible for means, methods, temporary bracing and site safety.']);
    if (d) sec('DESIGN CRITERIA', [
      'Adopted code: ' + d.code.label + '. Loads calculated with ASCE 7-16.' + (d.code.matches ? '' : ' The engineer of record shall confirm the values against ASCE ' + d.code.asce + '.'),
      'Risk category ' + (d.input.riskCategory || 'II') + '. Wind: ' + d.V + ' mph 3-second gust, exposure ' + (d.input.exposureCat || 'C') + ', velocity pressure ' + n(d.qh, 1) + ' psf.' + (d.stormFloor ? ' Storm rating: Category ' + d.input.stormCat + '.' : ''),
      'Snow: ground snow load ' + n(d.input.snowLoad || 0) + ' psf; ' + n(d.loads.snowPsf, 1) + ' psf on the array.',
      d.seismic.sds ? 'Seismic: SDS = ' + n(d.seismic.sds, 2) + ' g, R = ' + d.seismic.R + ', Ie = ' + d.seismic.Ie + '. ' + (d.seismic.governs ? 'Seismic governs the lateral load.' : 'Wind governs the lateral load.') : 'Seismic: no SDS value entered; seismic load is not included.',
      'Design loads on an interior post (allowable stress): ' + n(d.comb.down) + ' lb down, ' + n(d.comb.uplift) + ' lb uplift, ' + n(d.comb.lateral) + ' lb lateral, ' + n(d.comb.moment) + ' lb-ft at grade. Row-end posts carry half.']);
    if (d) sec('SOIL AND FOUNDATIONS', [
      'Soil class ' + (d.soil.cls || '—') + ': allowable bearing ' + n(d.soil.bearingPsf) + ' psf, lateral bearing ' + n(d.soil.lateralPsfPerFt) + ' psf per ft of depth. ' + (d.input.geotechReport ? 'Values are from the geotechnical report on file.' : 'Values are presumptive, from the building code table. Confirm on site, or obtain a geotechnical report.'),
      'Foundation: ' + f.label + (f.type === 'ground-screw' ? ', each to resist ' : ', ') + m.foundationText + '.' + ((d.pier && !d.pier.ok) || (d.block && !d.block.ok) ? ' As entered it is NOT ADEQUATE: see S-3 and resolve before building.' : '') + ' See sheets S-2 and S-4.',
      'Frost depth ' + n(d.input.frostDepth || 0) + ' in.' + (t === 'ballast' ? ' Blocks on grade are not founded below frost. Confirm acceptance with the building official.' : ' Foundations extend below the frost depth.'),
      t === 'concrete-pier' ? 'Drill pier holes plumb, to the diameter and depth shown. Remove loose soil and water before placing concrete. Do not place concrete in a hole that has caved or holds water without the engineer\u2019s direction.' : '',
      t === 'concrete-pier' ? 'Set the post plumb and centred in the hole, held 4 in clear of the bottom, and brace it until the concrete has set.' : '',
      t === 'driven-pile' ? 'Drive posts plumb to the embedment shown. Record refusal or easy driving and report it to the engineer; do not cut off a post that refuses early without direction.' : '',
      t === 'ground-screw' ? 'Ground screws are a rated product. Provide the manufacturer\u2019s allowable capacities or site load tests meeting the loads on sheet S-4 before installation.' : '',
      t === 'ballast' ? 'Place blocks on level, firm, undisturbed or compacted ground with the full underside in contact.' : '',
      'Slope finished grade away from foundations. Do not backfill with frozen or organic material.']);
    if (d && (t === 'concrete-pier' || t === 'ballast')) sec('CONCRETE AND REINFORCING', [
      'Concrete: f′c = ' + n(f.concretePsi) + ' psi at 28 days, ' + n(f.concretePcf) + ' pcf' + ((d.input.frostDepth || 0) > 0 ? ', air-entrained for freeze-thaw exposure' : '') + '. Work to ACI 318 and ACI 301.',
      t === 'ballast' && d.block.concrete ? 'Block reinforcing: not less than ' + n(d.block.concrete.asLongIn2, 2) + ' sq in along the length and ' + n(d.block.concrete.asCrossIn2, 2) + ' sq in across. See the detail on S-4.' : '',
      'Reinforcing bars: ASTM A615 Grade 60, deformed. Keep 3 in clear cover where concrete is cast against earth.',
      'Slope the top of each pier or block to shed water away from the post.',
      'Do not load the racking until the concrete has reached its design strength, or 7 days, whichever the engineer directs.']);
    if (d) sec('STEEL, ALUMINIUM AND FASTENERS', [
      'Posts: ' + d.post.name + (d.post.Fy >= 50 ? ', ASTM A992, Fy = 50 ksi' : ', ASTM A53 Grade B, Fy = 35 ksi') + '. Set the web square to the row. Finish: the SEMS cut sheet lists the W6x9 post as mill finish; the engineer shall specify the corrosion protection (hot-dip galvanizing to ASTM A123 is usual for steel in the ground).',
      'Rails, journals, braces and hardware: SEMS Avans parts as listed on sheet S-5.',
      'Bolts and hardware: zinc coated, grades as listed in the connection schedule on S-4, as supplied with the SEMS kits. Tighten to the SEMS installation manual.',
      'Repair damaged galvanizing with zinc-rich paint to ASTM A780.',
      'Keep dissimilar metals apart with the isolators supplied. Field welding and field cutting of structural members are not permitted without the engineer\u2019s approval.']);
    sec('TOLERANCES', [
      'Post position: within 1 in of the stake-out coordinate, along and across the row.', 'Post plumb: within 1 in over 10 ft.', 'Top of post: within ½ in of a straight line along each row.']);
    sec('INSPECTIONS', [
      'Provide the special inspections the building official requires under Chapter 17 of the building code. These normally include ' + (t === 'concrete-pier' ? 'pier excavations, concrete placement and concrete strength tests' : t === 'driven-pile' ? 'driven post installation records' : t === 'ballast' ? 'subgrade, reinforcing and concrete placement' : 'ground screw installation and load tests') + '.',
      'Keep installation records for every post, numbered as on sheet S-2.']);
    if (d) sec('ITEMS FOR THE ENGINEER OF RECORD', [
      d.post.unbracedFt != null ? 'Post buckling: the post is checked for lateral-torsional buckling over the height from grade to the pivot (' + n(d.post.unbracedFt, 2) + ' ft) with Cb = 1.0. Confirm how the rail frame restrains the post top. A top that is free to move sideways and twist' + (t === 'driven-pile' ? ', and a driven post fixed below grade, need' : ' needs') + ' a longer length than used.' : 'The pipe post is checked for bending at 0.6 Fy only. SEMS has no cut sheet for a pipe post: confirm the section.',
      'Bolts supplied by SEMS are SAE J429 Grade 5 and Grade 8 (connection schedule on S-4). These grades are not listed in AISC 360-16 Section A3.3. Justify them or specify the ASTM equivalent.',
      'Corrosion protection of the post in the ground or in concrete is not specified by the SEMS cut sheet. Specify it.',
      d.seismic.sds ? 'Seismic: not included are the minimum base shear that applies where S1 is 0.6 g or more, the vertical seismic effect, and the height limit of the Table 15.4-2 row used.' : 'Seismic: no SDS value was entered. Confirm that seismic load need not be considered, or enter it.',
      'Wind: ASCE 7-16 Figure 27.3-4 applies for a height-to-length ratio between 0.25 and 1.0. Confirm it applies to this table.',
      'Rail, pivot bolt and diagonal brace are judged only where their section data has been entered. See MEMBERS on G-3.',
      d.preliminary ? 'No code value in the calculation is verified until an engineer checks it against the published standard. The list, with citations, is on C-1.' : '']);
    sec('LIMITS OF THIS SET', [
      'Not checked here: torsion, bearing, tear-out and block shear at bolts, welds, module clamps, corrosion allowance, frost heave, and foundations for loads along the row.',
      'Material standards on this sheet are the usual ones for this work. The engineer of record shall confirm them.',
      'This set is produced by the SEMS Array Configurator as an aid to a licensed Professional Engineer. It is not valid for permit or construction without a seal.']);
    return N;
  }
  function sheetNotes(m) {
    const N = generalNotes(m), colW = Math.floor((AW - 28) / 3), size = 9.5, lh = 12.5; let s = T(AX, AY + 4, 'GENERAL NOTES', { size: 15, weight: 800, fill: BLUE }), col = 0, y = AY + 30;
    const limit = AY + AH - 6;
    N.forEach(g => {
      const lines = g.items.map(t => wrap(t, colW - 30, size)), need = 24 + lines.reduce((a, l) => a + l.length * lh + 5, 0);
      if (y + Math.min(need, 24 + lines[0].length * lh + 5) > limit && col < 2) { col++; y = AY + 30; }
      const x = AX + col * (colW + 14);
      s += R(x, y, colW, 18, { fill: BLUE, stroke: BLUE }) + T(x + 6, y + 13, g.title, { size: 10.5, weight: 700, fill: '#fff' }); y += 24;
      lines.forEach((ls, i) => {
        if (y + ls.length * lh > limit && col < 2) { col++; y = AY + 30; }
        const xx = AX + col * (colW + 14);
        s += T(xx + 6, y + 9, (i + 1) + '.', { size: size, weight: 700 }); ls.forEach((t, k) => { s += T(xx + 26, y + 9 + k * lh, t, { size: size }); }); y += ls.length * lh + 5;
      });
      y += 8;
    });
    return s;
  }

  /* ───────── G-3 design data ───────── */
  function sheetData(m) {
    const st = m.state, d = m.struct, c = m.calc, pl = m.plan, sh = m.shade; let s = '';
    const colW = Math.floor((AW - 28) / 3), xs = [AX, AX + colW + 14, AX + 2 * (colW + 14)], ys = [AY + 24, AY + 24, AY + 24];
    s += T(AX, AY + 4, 'DESIGN DATA', { size: 15, weight: 800, fill: BLUE });
    const put = (col, title, rows, o) => { const t = table(xs[col], ys[col], [Math.round(colW * 0.46), colW - Math.round(colW * 0.46)], rows, Object.assign({ title: title, bold: [1] }, o || {})); s += t.svg; ys[col] += t.h + 12; };
    put(0, 'SYSTEM', [
      ['Modules', n(c.modules) + ' × ' + (m.panel.name || '') + ' (' + n(st.panelWattage) + ' W)'],
      ['Array rating', n(c.dcKw, 2) + ' kW DC (module nameplate)'],
      ['Sections', n(pl.sectionCount) + ' (' + c.count8 + ' × 8.0, ' + c.count10 + ' × 10.0) in ' + pl.rows.length + ' row' + (pl.rows.length === 1 ? '' : 's')],
      ['Posts', n(pl.postCount)], ['Racking weight', c.rackLb ? n(c.rackLb) + ' lb' : '—']]);
    put(0, 'MODULE', [['Size', st.panelLength + ' × ' + st.panelWidth + ' in'], ['Area', n(st.panelLength * st.panelWidth / 144, 1) + ' sq ft'], ['Weight used', d && d.input.moduleLb ? d.input.moduleLb + ' lb' : '2.5 psf (estimate)'], ['Orientation on table', '2 high, portrait']]);
    put(0, 'ARRAY GEOMETRY', [
      ['Tilt', st.tiltAngle + '°'], ['Low edge above grade', ftin(st.groundClearance)],
      ['Table length up the slope', ftin(pl.tableSlopeIn) + '  = 2 × ' + st.panelLength + ' + ' + st.rowSpacing + ' in'],
      ['Table depth on the ground', ftin(pl.tableDepthIn) + '  = slope × cos ' + st.tiltAngle + '°'],
      ['Rise', ftin(pl.tableRiseIn) + '  = slope × sin ' + st.tiltAngle + '°'],
      ['Top edge above grade', ftin(st.groundClearance + pl.tableRiseIn)],
      ['Pivot height', ftin(st.groundClearance + pl.tableRiseIn / 2)],
      ['Post spacing', (c.count10 ? ftin(242 + pl.sectionGapIn) + ' (10.0: 242 in rail + ' + n(pl.sectionGapIn, 1) + ' in)' : '') + (c.count10 && c.count8 ? ' · ' : '') + (c.count8 ? ftin(198 + pl.sectionGapIn) + ' (8.0: 198 in rail + ' + n(pl.sectionGapIn, 1) + ' in)' : '') + (Math.abs(pl.sectionGapIn - 6) > 0.01 ? ' · NOT ADEQUATE: the Avans hardware sets this gap at 6 in' : '')],
      ['Row pitch', pl.rows.length > 1 ? ftin(pl.pitchIn) + '  (clear gap ' + ftin(pl.rowGapIn) + ')' : 'single row'],
      ['Footprint, post to post', ftin(pl.widthIn) + ' × ' + ftin(pl.depthIn)],
      ['Land area', n(pl.footprintSqFt) + ' sq ft (' + n(pl.acres, 2) + ' acres)'],
      ['Ground cover ratio', pl.rows.length > 1 ? n(pl.tableDepthIn / pl.pitchIn, 2) : '—']]);
    if (d) {
      put(1, 'DESIGN CRITERIA', [
        ['Design wind speed', d.V + ' mph, 3-second gust' + (d.stormFloor && d.V > d.Vahj ? ' (storm rating governs; site value ' + d.Vahj + ')' : '')],
        ['Storm rating', d.stormFloor ? 'Category ' + d.input.stormCat + (d.stormFloor.open ? ', floor ' + d.stormFloor.mph + ' mph' : ', to ' + d.stormFloor.mph + ' mph') : 'none selected'],
        ['Risk category · exposure', (d.input.riskCategory || 'II') + ' · ' + (d.input.exposureCat || 'C')],
        ['Velocity pressure qh', n(d.qh, 1) + ' psf'], ['Ground snow · on array', n(d.input.snowLoad || 0) + ' psf · ' + n(d.loads.snowPsf, 1) + ' psf'],
        ['Frost depth', n(d.input.frostDepth || 0) + ' in'],
        ['Soil class', (d.soil.cls || '—')], ['Bearing · lateral', n(d.soil.bearingPsf) + ' psf · ' + n(d.soil.lateralPsfPerFt) + ' psf/ft' + (d.soil.isolatedPole ? ' (×2 isolated pole)' : '')],
        ['Soil unit weight · friction angle', n(d.soil.unitWeightPcf) + ' pcf · ' + n(d.soil.frictionDeg) + '°'], ['Adopted code', d.code.label + (d.code.matches ? '' : ' (references ASCE ' + d.code.asce + '; calculated with 7-16)')]]);
      const f = d.foundation, rows = [['Type', f.label], [f.type === 'ground-screw' ? 'Each must resist' : 'As designed', m.foundationText]];
      if (d.pier) rows.push(['Result', d.pier.ok ? 'Adequate; governed by ' + d.pier.governs : 'NOT ADEQUATE (' + d.pier.governs + ')'], ['Use of capacity', 'lateral ' + pct(d.pier.uLateral) + ' · uplift ' + pct(d.pier.uUplift) + ' · bearing ' + pct(d.pier.uBearing)]);
      if (d.block) rows.push(['Result', d.block.ok ? 'Adequate; governed by ' + d.block.governs : 'NOT ADEQUATE (' + d.block.governs + ')'], ['Use of capacity', 'uplift ' + pct(d.block.uUplift) + ' · sliding ' + pct(d.block.uSliding) + ' · overturning ' + pct(d.block.uOverturn) + ' · soil ' + pct(d.block.uBearing)],
        ['Concrete', n(f.concretePsi) + ' psi · ' + n(f.concretePcf) + ' pcf · ' + n(d.block.cuYd, 2) + ' cu yd per block · ' + n(d.block.cuYd * pl.postCount, 1) + ' cu yd total'], ['Block weight · total', n(d.block.weightLb) + ' lb · ' + n(d.block.weightLb * pl.postCount) + ' lb']);
      if (f.type === 'concrete-pier') rows.push(['Concrete', n(f.concretePsi) + ' psi at 28 days · ' + n(f.concretePcf) + ' pcf · ' + n(d.pier.cuYd, 2) + ' cu yd per pier · ' + n(d.pier.cuYd * pl.postCount, 1) + ' cu yd total'], ['Top of pier above grade', ftin(f.projectionIn)]);
      rows.push(['Post', d.post.name + ' · bending ' + pct(d.post.u) + (d.post.ok ? '' : ' overstressed') + (d.post.combined ? ' · with axial load ' + pct(d.post.combined.u) + (d.post.combined.ok ? '' : ' overstressed') : '') + (d.post.holes ? ' · at bolt holes ' + pct(d.post.holes.u) + (d.post.holes.ok ? '' : ' overstressed') : '')]);
      if (d.postLengthFt != null) rows.push(['Post length needed', n(d.postLengthFt, 1) + ' ft' + (m.stockPostFt ? ' (stock post ' + m.stockPostFt + ' ft' + (d.postLengthFt > m.stockPostFt ? ': NOT ADEQUATE' : '') + ')' : '')]);
      put(1, 'FOUNDATION', rows);
      put(1, 'LOADS ON AN INTERIOR POST', [
        ['Dead', n(d.loads.D) + ' lb'], ['Snow', n(d.loads.snow) + ' lb'], ['Wind, uplift / down (strength)', n(d.loads.windUp) + ' / ' + n(d.loads.windDown) + ' lb'], ['Wind, horizontal (strength)', n(d.loads.H) + ' lb'],
        ['Design: down', n(d.comb.down) + ' lb'], ['Design: net uplift', n(d.comb.uplift) + ' lb'], ['Design: lateral', n(d.comb.lateral) + ' lb'], ['Design: moment at grade', n(d.comb.moment) + ' lb-ft']]);
    } else put(1, 'STRUCTURAL', [['Status', 'Add at least one section to run the structural calculation.']]);
    if (sh && pl.rows.length > 1) put(2, 'ROW SHADING', [
      ['Latitude', n(Math.abs(sh.latitude), 1) + '° ' + (sh.hemisphere === 'south' ? 'S' : 'N')], ['Noon sun, shortest day', n(sh.shortestDay.noonSunAltitudeDeg, 1) + '° above the horizon'],
      ['Rear row shaded at noon, shortest day', n(sh.shortestDay.noonShadedPct, 0) + '%'], ['Gap to stay clear 9 am to 3 pm', sh.minGapIn.nineToThree == null ? 'not reachable' : ftin(sh.minGapIn.nineToThree)],
      ['Gap as designed', ftin(sh.rowGapIn)], ['Yearly output lost to row shading', n(sh.arrayLossPct, 1) + '%']]);
    if (d) {
      put(2, 'POST REACTIONS (allowable stress)', [['Interior post: down / uplift', n(d.postTypes[0].downLb) + ' / ' + n(d.postTypes[0].upliftLb) + ' lb'], ['Interior post: lateral / moment', n(d.postTypes[0].lateralLb) + ' lb / ' + n(d.postTypes[0].momentLbFt) + ' lb-ft'],
        ['Row-end post: down / uplift', n(d.postTypes[1].downLb) + ' / ' + n(d.postTypes[1].upliftLb) + ' lb'], ['Row-end post: lateral / moment', n(d.postTypes[1].lateralLb) + ' lb / ' + n(d.postTypes[1].momentLbFt) + ' lb-ft']]);
      const jud = (u, ok) => u == null ? 'not judged (part data not entered)' : pct(u) + (ok === false ? ' NOT ADEQUATE' : '');
      put(2, 'MEMBERS', [['Post across the row', pct(d.post.u) + (d.post.ok ? '' : ' overstressed')], ['Post allowable bending stress', n(d.post.Fb) + ' psi, set by ' + d.post.governs + (d.post.unbracedFt != null ? ' (unbraced ' + n(d.post.unbracedFt, 2) + ' ft; Lp ' + n(d.post.LpFt, 2) + ', Lr ' + n(d.post.LrFt, 2) + ' ft)' : '')], ['Post along the row (' + d.along.governs + ', ' + n(d.along.forceLb) + ' lb)', pct(d.along.u) + (d.along.ok ? '' : ' overstressed')]].concat(d.post.combined ? [['Post, axial load with bending', pct(d.post.combined.u) + (d.post.combined.ok ? '' : ' overstressed') + ' · K L / r = ' + n(d.post.combined.axial.slenderness)]] : []).concat(d.post.holes ? [['Post, rupture at bolt holes (pattern ASSUMED)', pct(d.post.holes.u) + (d.post.holes.ok ? '' : ' overstressed') + ' · at the ' + d.post.holes.where + ' holes']] : []).concat([
        ['Rail bending, ' + n(d.members.rail.momentLbFt) + ' lb-ft', jud(d.members.rail.u, d.members.rail.ok)], ['Pivot bolt, ' + n(d.members.pivotBolt.forceLb) + ' lb', jud(d.members.pivotBolt.u, d.members.pivotBolt.ok)],
        ['Diagonal brace, ' + n(d.members.brace.forceLb) + ' lb', jud(d.members.brace.u, d.members.brace.ok)], ['Sway of the post top', n(d.deflection.swayIn, 2) + ' in' + (d.deflection.ratio ? ' (height/' + Math.round(d.deflection.ratio) + ')' : '')]]));
      put(2, 'SEISMIC', d.seismic.sds ? [['SDS · R · Ie', n(d.seismic.sds, 2) + ' · ' + d.seismic.R + ' · ' + d.seismic.Ie], ['Seismic coefficient Cs', n(d.seismic.Cs, 3)], ['Design seismic force, 0.7 E', n(d.seismic.asd) + ' lb per post'], ['Governs the lateral load', d.seismic.governs ? 'yes' : 'no, wind governs']] : [['SDS', 'not entered: seismic load not included']]);
      const lv = k => d.register.filter(x => x.comparison && x.comparison.level === k && x.comparison.result === 'agrees').length;
      put(2, 'CODE REFERENCES', [['Checked by an engineer', (d.register.length - d.unverified.length) + ' of ' + d.register.length], ['Not yet checked by an engineer', d.unverified.length ? d.unverified.length + ': PRELIMINARY until checked' : 'none'],
        ['Desk comparison (not an engineer\'s check)', (lv('published') + lv('reproduction')) + ' agree with the text of the standard · ' + d.register.filter(x => x.comparison && x.comparison.result === 'partly').length + ' agree in part · ' + lv('secondary') + ' agree with secondary sources only · ' + d.register.filter(x => !x.comparison || !x.comparison.level || x.comparison.level === 'none').length + ' not compared'], ['Where each value is used', 'see sheet C-1']]);
    }
    return s;
  }

  /* ───────── S-1 array plan ───────── */
  function sheetPlan(m) {
    const pl = m.plan, st = m.state; let s = '';
    const schedRows = pl.rows.slice(0, 14).map((r, i) => [String(i + 1), r.sections.map(x => x.type === '10' ? '10.0' : '8.0').join(' '), n(r.modules), n(r.postsIn.length), ftin(r.widthIn), ftin(r.yIn)]);
    if (pl.rows.length > 14) schedRows.push(['…', (pl.rows.length - 14) + ' more rows, same pattern', '', '', '', '']);
    const schedCols = [44, 300, 80, 70, 110, 130], schedHead = ['Row', 'Avans sections by model, west to east', 'Modules', 'Posts', 'Post to post', 'Front edge from row 1'];
    const wideRow = pl.rows.reduce((a, b) => (b.widthIn > a.widthIn ? b : a), pl.rows[0]);
    const stn = wideRow.postsIn.slice(0, 24), per = Math.ceil(stn.length / 2), stnRows = [];
    for (let k = 0; k < per; k++) stnRows.push([String(k + 1), ftin(stn[k]), k + per < stn.length ? String(k + per + 1) : '', k + per < stn.length ? ftin(stn[k + per]) : '']);
    const stnCols = [50, 100, 50, 100], stnHead = ['Post', 'From west post', 'Post', 'From west post'];
    const tblH = Math.max(table(0, 0, schedCols, schedRows, { title: 'x', head: schedHead, size: 10 }).h, table(0, 0, stnCols, stnRows, { title: 'x', head: stnHead, size: 10 }).h);
    const PANEL_W = 292, schedY = AY + AH - tblH, dw = AW - 190 - PANEL_W - 16, dh = schedY - AY - 190;
    const f = fitScale(Math.min(dw / pl.widthIn, dh / pl.depthIn)), sc = f.sc, ox = AX + 90 + (dw - pl.widthIn * sc) / 2, oy = AY + 80 + (dh - pl.depthIn * sc) / 2;
    m._scale = f.full + ' (34 × 22)';
    const X = v => ox + v * sc, Y = v => oy + v * sc;
    const labelEvery = Math.max(1, Math.ceil(12 / Math.max(0.01, pl.pitchIn * sc)));
    pl.rows.forEach((r, i) => {
      r.sections.forEach(sec => {
        s += R(X(sec.xIn), Y(r.yIn), sec.widthIn * sc, r.depthIn * sc, { stroke: SOFT, w: 0.6, dash: '3 2' });
        s += R(X(sec.moduleXIn), Y(r.yIn), sec.moduleWidthIn * sc, r.depthIn * sc, { fill: '#dbe7f5', stroke: BLUE, w: 0.8 });
        const mw = sec.moduleWidthIn / sec.panelsPerRow * sc;
        if (mw > 3) { for (let k = 1; k < sec.panelsPerRow; k++) s += L(X(sec.moduleXIn) + k * mw, Y(r.yIn), X(sec.moduleXIn) + k * mw, Y(r.yIn + r.depthIn), { w: 0.4, stroke: BLUE }); s += L(X(sec.moduleXIn), Y(r.yIn + r.depthIn / 2), X(sec.moduleXIn + sec.moduleWidthIn), Y(r.yIn + r.depthIn / 2), { w: 0.4, stroke: BLUE }); }
      });
      r.postsIn.forEach(p => { s += '<circle cx="' + X(p).toFixed(1) + '" cy="' + Y(r.yIn + r.depthIn / 2).toFixed(1) + '" r="' + Math.max(1.6, Math.min(4, 9 * sc)).toFixed(1) + '" fill="' + RED + '"/>'; });
      if (i === 0 || (i + 1) % labelEvery === 0) s += T(X(0) - 10, Y(r.yIn + r.depthIn / 2) + 4, 'ROW ' + (i + 1), { size: 9, anchor: 'end', fill: SOFT, weight: 600 });
    });
    const r0 = pl.rows[0], wide = wideRow;
    s += dimH(X(0), X(pl.widthIn), oy - 40, ftin(pl.widthIn) + ' post to post', { from: Y(wide.yIn) });
    if (r0.postsIn.length > 1 && (r0.postsIn[1] - r0.postsIn[0]) * sc > 46) s += dimH(X(r0.postsIn[0]), X(r0.postsIn[1]), oy - 14, ftin(r0.postsIn[1] - r0.postsIn[0]), { from: Y(r0.yIn), size: 10 });
    if (r0.postsIn.length > 2) s += T(X(r0.postsIn[1]) + 8, oy - 19, 'typ. post spacing', { size: 9, fill: SOFT });
    const bx = X(pl.widthIn) + 34;
    s += dimV(bx + 34, Y(0), Y(pl.depthIn), ftin(pl.depthIn) + ' overall', { from: X(pl.widthIn) });
    if (pl.rows.length > 1) {
      const a = pl.rows[0], b = pl.rows[1];
      if (pl.pitchIn * sc > 40) s += dimV(bx, Y(a.yIn), Y(b.yIn), ftin(pl.pitchIn) + ' pitch', { from: X(pl.widthIn), size: 10 });
      const gx = X(Math.min(a.widthIn, b.widthIn) * 0.5);
      if (pl.rowGapIn * sc > 16) s += L(gx, Y(a.yIn + a.depthIn), gx, Y(b.yIn), { w: 0.8, stroke: RED }) + T(gx + 6, (Y(a.yIn + a.depthIn) + Y(b.yIn)) / 2 + 4, ftin(pl.rowGapIn) + ' clear', { size: 10, fill: RED, weight: 600 });
    }
    s += T(X(0), Y(pl.depthIn) + 20, 'Table depth on the ground ' + ftin(pl.tableDepthIn) + ' (' + ftin(pl.tableSlopeIn) + ' up the slope at ' + st.tiltAngle + '°). Low edge faces ' + (m.shade && m.shade.hemisphere === 'south' ? 'north' : 'south') + '.', { size: 10, fill: SOFT });
    /* table depth on the last row, and which edge is high and which low */
    const lowSide = m.shade && m.shade.hemisphere === 'south' ? 'NORTH' : 'SOUTH';
    if (pl.rows.length > 1 && pl.tableDepthIn * sc > 40) { const rl = pl.rows[pl.rows.length - 1]; s += dimV(X(0) - 58, Y(rl.yIn), Y(rl.yIn + rl.depthIn), ftin(rl.depthIn), { from: X(0) - 2, size: 10 }); }
    if (r0.sections.length > 1 && r0.depthIn * sc > 30) { const sl = r0.sections[r0.sections.length - 1], cx = X(sl.moduleXIn + sl.moduleWidthIn / 2), up = lowSide === 'SOUTH';
      s += T(cx, Y(r0.yIn) - 4, up ? 'HIGH EDGE' : 'LOW EDGE (' + lowSide + ')', { size: 8, anchor: 'middle', fill: SOFT, weight: 600 }) + T(cx, Y(r0.yIn + r0.depthIn) + 11, up ? 'LOW EDGE (' + lowSide + ')' : 'HIGH EDGE', { size: 8, anchor: 'middle', fill: SOFT, weight: 600 }); }
    /* section and detail marks: where the other sheets cut this plan */
    { const s0 = r0.sections[0], cxm = X(s0.xIn + s0.widthIn * 0.5), yt = Y(r0.yIn), ybm = Y(r0.yIn + r0.depthIn), room = pl.rows.length < 2 || pl.rowGapIn * sc > 52;
      if (room) s += L(cxm, yt - 6, cxm, ybm + 12, { w: 1, dash: '12 3 3 3' }) + '<polygon points="' + [cxm - 9, ybm + 4, cxm, ybm + 8, cxm, ybm].map(v => v.toFixed(1)).join(' ') + '" fill="' + INK + '"/>' + callout(cxm, ybm + 26, 'A', 'S-3');
      s += callout(X(0) - 40, Y(r0.yIn + r0.depthIn / 2) - 30, 4, 'S-4', X(0) - 3, Y(r0.yIn + r0.depthIn / 2) - 3); }
    /* legend and plan notes */
    { const x0 = AX + AW - PANEL_W, w = PANEL_W; let y = AY + 24;
      s += R(x0, y, w, 20, { fill: BLUE, stroke: BLUE }) + T(x0 + 5, y + 14, 'LEGEND', { size: 11, weight: 700, fill: '#fff' }); y += 20;
      const leg = [[q => '<circle cx="' + (x0 + 22) + '" cy="' + q + '" r="4" fill="' + RED + '"/>', 'Post and foundation. Marks and coordinates on S-2'],
        [q => R(x0 + 8, q - 7, 28, 14, { stroke: SOFT, w: 0.6, dash: '3 2' }), 'Rail frame of one Avans section'], [q => R(x0 + 8, q - 7, 28, 14, { fill: '#dbe7f5', stroke: BLUE, w: 0.8 }), 'Modules, two up the slope'],
        [q => L(x0 + 8, q, x0 + 36, q, { w: 0.8, stroke: RED }), 'Clear distance between rows'], [q => callout(x0 + 22, q, 'A', 'S-3'), 'Section, drawn on the sheet named'], [q => callout(x0 + 22, q, 4, 'S-4'), 'Detail, drawn on the sheet named']];
      const y0 = y; leg.forEach((g, i) => { const q = y + (i >= 4 ? 18 : 13); s += g[0](q) + T(x0 + 46, q + 3.5, g[1], { size: 9.5 }); y += i >= 4 ? 34 : 26; });
      s += R(x0, y0, w, y - y0, { stroke: SOFT, w: 0.6 }); y += 14;
      s += R(x0, y, w, 20, { fill: BLUE, stroke: BLUE }) + T(x0 + 5, y + 14, 'PLAN NOTES', { size: 11, weight: 700, fill: '#fff' }); y += 20; const y1 = y; y += 4;
      ['Post numbers, stake-out coordinates and foundation marks are on S-2. Section A is on S-3. Details are on S-4.',
        'Rows run east to west. The low edge faces ' + (m.shade && m.shade.hemisphere === 'south' ? 'north' : 'south') + '. Tilt ' + st.tiltAngle + '°. Dimensions are to post centres.',
        'Post spacing is the main rail length plus ' + ftin(pl.sectionGapIn) + '. Row pitch is ' + ftin(pl.pitchIn) + ' front edge to front edge.',
        'NOT SHOWN on this plan: property lines, setbacks, easements, access, fences, existing structures, underground utilities, grading and drainage. The engineer or surveyor shall add the site information the building official requires.',
        'Electrical equipment, trenches and conduit are by others and are not shown.',
        'North is up the sheet as assumed by the layout. It is not a surveyed bearing: confirm the direction of the rows on site.',
        'Verify the layout on site before setting out. Report any conflict to the engineer.'
      ].forEach((x, i) => { wrap(x, w - 34, 9.5).forEach((q, k) => { y += 12.5; s += (k ? '' : T(x0 + 6, y, (i + 1) + '.', { size: 9.5, weight: 700 })) + T(x0 + 22, y, q, { size: 9.5 }); }); y += 4; });
      s += R(x0, y1, w, y - y1 + 4, { stroke: SOFT, w: 0.6 }); y += 18;
      /* array summary: as many rows as fit above the schedules */
      { let e0 = Infinity, e1 = -Infinity; pl.rows.forEach(r => r.sections.forEach(q => { e0 = Math.min(e0, q.moduleXIn); e1 = Math.max(e1, q.moduleXIn + q.moduleWidthIn); }));
        const d = m.struct, rows = [['Modules', n(pl.moduleCount) + ', two up the slope'], ['Sections · rows', n(pl.sectionCount) + ' · ' + n(pl.rows.length)], ['Posts and foundations', n(pl.postCount)],
          ['Tilt · low edge', st.tiltAngle + '° · ' + ftin(+st.groundClearance) + ' above grade'], ['Table depth on the ground', ftin(pl.tableDepthIn)],
          ['Modules, out to out', ftin(e1 - e0) + ' east-west × ' + ftin(pl.depthIn) + ' north-south'], ['Footprint', n(pl.footprintSqFt) + ' sq ft (' + n(pl.acres, 2) + ' acres)']];
        if (d) rows.push(['Foundation', m.foundationText], ['Post', d.post.name]);
        const a = Math.round(w * 0.44), mk = k => table(x0, y, [a, w - a], rows.slice(0, k), { title: 'ARRAY SUMMARY', size: 9.5, bold: [1] });
        let k = rows.length; while (k > 0 && y + mk(k).h > schedY - 12) k--;
        if (k > 0) s += mk(k).svg; } }
    s += northArrow(AX + 34, AY + 40) + scaleBar(AX + 10, schedY - 44, f);
    s += T(AX, AY + 4, 'ARRAY PLAN', { size: 15, weight: 800, fill: BLUE });
    s += table(AX, schedY, schedCols, schedRows, { title: 'ROW SCHEDULE', head: schedHead, size: 10 }).svg;
    s += table(AX + 754, schedY, stnCols, stnRows, { title: 'POST STATIONS, ROW ' + (pl.rows.indexOf(wideRow) + 1) + (wideRow.postsIn.length > 24 ? ' (first 24)' : ''), head: stnHead, size: 10 }).svg;
    return s;
  }

  /* ───────── S-2 section and foundation ───────── */
  function sheetSection(m) {
    const st = m.state, pl = m.plan, d = m.struct; let s = '';
    const tilt = st.tiltAngle * Math.PI / 180, slope = pl.tableSlopeIn, clr = +st.groundClearance, top = clr + pl.tableRiseIn, piv = clr + pl.tableRiseIn / 2, depthOnGround = pl.tableDepthIn;
    const calc = d && d.pier, blk = d && d.block, isPier = d && d.foundation.type === 'concrete-pier', embed = calc ? d.pier.depthFt * 12 : (blk ? 30 : 48), wIn = calc ? d.pier.widthFt * 12 : 30, proj = d ? d.foundation.projectionIn : 0;
    const dw = 740, dh = (m.shade && pl.rows.length > 1 ? AH - 420 : AH - 200), f = fitScale(Math.min(dw / (Math.max(depthOnGround, blk ? blk.lengthIn : 0) + 150), dh / (top + embed + 40))), sc = f.sc;
    m._scale = f.full + ' (34 × 22)';
    const gx = AX + 150, gy = AY + 60 + top * sc + 20;                  /* ground line; x of the low edge */
    const X = v => gx + v * sc, Y = v => gy - v * sc, px = depthOnGround / 2;
    s += T(AX, AY + 4, 'SECTION A (CUT ON S-1): THROUGH A TABLE, LOOKING ' + (m.shade && m.shade.hemisphere === 'south' ? 'EAST' : 'WEST'), { size: 15, weight: 800, fill: BLUE });
    s += hatchGround(AX + 30, AX + dw + 60, gy);
    /* foundation */
    if (blk) {
      /* the block sits on grade, centred under the post; its length runs up the slope */
      const bl = blk.lengthIn, bh = Math.min(blk.heightIn, Math.max(6, clr + pl.tableRiseIn / 2 - 6));
      s += R(X(px - bl / 2), Y(bh), bl * sc, bh * sc, { fill: '#e5e7eb', w: 1 });
      s += dimH(X(px - bl / 2), X(px + bl / 2), gy + 30, ftin(bl) + ' block length', { from: gy, size: 10 });
      s += T(X(px - bl / 2), gy + 62, 'CONCRETE BLOCK ON GRADE: ' + ftin(blk.heightIn) + ' high × ' + ftin(blk.widthIn) + ' wide along the row', { size: 10, weight: 700 }) + T(X(px - bl / 2), gy + 76, n(blk.weightLb) + ' lb each, ' + n(blk.pcf) + ' pcf', { size: 10 });
    }
    else if (isPier) s += R(X(px) - wIn / 2 * sc, Y(proj), wIn * sc, (embed + proj) * sc, { fill: '#e5e7eb', w: 1 });
    else if (d && d.foundation.type === 'ground-screw') s += L(X(px), gy, X(px), Y(-embed), { w: 3, stroke: SOFT }) + T(X(px) + 10, Y(-embed / 2), 'ground screw, rated product', { size: 10 });
    /* post */
    const postBottom = d && d.foundation.type === 'driven-pile' ? -embed : (isPier ? -(embed - 4) : 0);
    s += L(X(px), Y(postBottom), X(px), Y(piv), { w: 3.2, stroke: BLUE });
    /* table: a thin rectangle along the slope */
    const ax = X(0), ay = Y(clr), bx = X(depthOnGround), by = Y(top), th = Math.max(2.5, 2 * sc), nx = Math.sin(tilt) * th, ny = Math.cos(tilt) * th;
    s += '<polygon points="' + [ax, ay, bx, by, bx - nx, by - ny, ax - nx, ay - ny].map(v => v.toFixed(1)).join(' ') + '" fill="#dbe7f5" stroke="' + BLUE + '" stroke-width="1"/>';
    const mx = X(depthOnGround / 2) - nx, my = Y(piv) - ny; s += L(mx - 4 * Math.sin(tilt), my - 4 * Math.cos(tilt), mx + 6 * Math.sin(tilt), my + 6 * Math.cos(tilt), { w: 1, stroke: BLUE });
    s += '<circle cx="' + X(px).toFixed(1) + '" cy="' + Y(piv).toFixed(1) + '" r="4" fill="#fff" stroke="' + INK + '" stroke-width="1.4"/>';
    /* diagonal brace: 45 in, meeting the post and the frame at equal distances from the pivot */
    const bu = d ? d.members.brace.legIn : 45 / Math.sqrt(2 * (1 + Math.sin(tilt))), bxp = px + bu * Math.cos(tilt), byp = piv + bu * Math.sin(tilt);
    s += L(X(px), Y(piv - bu), X(bxp), Y(byp), { w: 1.6, stroke: SOFT });
    s += callout(X(bxp) + 54, Y(piv - bu) + 6, 2, 'S-4', X(px + bu * 0.5 * Math.cos(tilt)) , Y(piv - bu * 0.5 + bu * 0.5 * Math.sin(tilt)));
    /* dimensions */
    s += dimV(ax - 26, gy, ay, ftin(clr), { from: ax, size: 10 });
    s += dimV(bx + 40, gy, by, ftin(top) + ' top edge', { from: bx });
    s += dimV(bx + 76, gy, Y(piv), ftin(piv) + ' pivot', { from: X(px) + 8, size: 10 });
    s += dimH(ax, bx, gy + (calc || (d && d.foundation.type === 'ground-screw') ? 0 : 0) - top * sc - 46, ftin(depthOnGround) + ' on the ground', { from: ay, from2: by });
    const ux = -Math.sin(tilt) * 30, uy = -Math.cos(tilt) * 30;
    s += L(ax + ux, ay + uy, bx + ux, by + uy, { w: 0.8 }) + tick(ax + ux, ay + uy) + tick(bx + ux, by + uy) + T(ax + (bx - ax) * 0.24 + ux * 1.35, ay + (by - ay) * 0.24 + uy * 1.35, ftin(slope) + ' along the slope', { size: 11, weight: 600, anchor: 'middle', rot: -st.tiltAngle });
    s += '<path d="M' + (ax + 60).toFixed(1) + ' ' + ay.toFixed(1) + ' A60 60 0 0 0 ' + (ax + 60 * Math.cos(tilt)).toFixed(1) + ' ' + (ay - 60 * Math.sin(tilt)).toFixed(1) + '" fill="none" stroke="' + INK + '" stroke-width="0.8"/>' + L(ax, ay, ax + 78, ay, { w: 0.5, dash: '3 2' }) + T(ax + 68, ay - 12, st.tiltAngle + '°', { size: 12, weight: 700 });
    if (calc) {
      s += dimV(X(px) - wIn / 2 * sc - 30, gy, Y(-embed), d.pier.depthFt + ' ft ' + (isPier ? 'pier depth' : 'embedment'), { from: X(px) - wIn / 2 * sc });
      if (isPier) { s += dimH(X(px) - wIn / 2 * sc, X(px) + wIn / 2 * sc, Y(-embed) + 26, d.pier.diaIn + ' in dia', { from: Y(-embed), size: 10 }); if (proj > 0) s += T(X(px) + wIn / 2 * sc + 8, Y(proj) + 4, ftin(proj) + ' above grade', { size: 9, fill: SOFT }); }
      if (d.input.frostDepth > 0 && d.input.frostDepth < embed) s += L(X(px) - wIn * sc - 50, Y(-d.input.frostDepth), X(px) + wIn * sc + 110, Y(-d.input.frostDepth), { w: 0.6, dash: '6 3', stroke: SOFT }) + T(X(px) + wIn * sc + 114, Y(-d.input.frostDepth) + 3, 'frost depth ' + n(d.input.frostDepth) + ' in', { size: 9, fill: SOFT });
      if (d.postLengthFt != null) s += T(X(px) + (isPier ? wIn / 2 * sc + 8 : 10), Y(postBottom) - 6, d.post.name + ' post, ' + n(d.postLengthFt, 1) + ' ft long', { size: 10, weight: 600 });
    }
    /* design forces at the post, drawn as arrows */
    if (d) {
      /* short red arrows at the pivot; the values are in the DESIGN LOADS table on this sheet */
      const fx = X(px), fy = Y(piv);
      s += arrow(fx - 64, fy, fx - 34, fy) + arrow(fx, fy - 10, fx, fy - 36);
      s += T(fx - 50, fy + 13, 'H', { size: 10, weight: 700, fill: RED, anchor: 'middle' }) + T(fx, fy - 41, 'V', { size: 10, weight: 700, fill: RED, anchor: 'middle' });
      /* what the parts are */
      if (slope * sc > 260) s += T(ax + (bx - ax) * 0.76 + ux * 0.42, ay + (by - ay) * 0.76 + uy * 0.42, 'PV MODULES ON AVANS FRAME', { size: 8.5, weight: 600, anchor: 'middle', rot: -st.tiltAngle, fill: SOFT });
      s += T(AX + dw + 56, gy - 5, 'FINISHED GRADE', { size: 8.5, weight: 600, fill: SOFT, anchor: 'end' });
      if (blk) s += callout(X(px - blk.lengthIn / 2) - 34, gy + 84, 1, 'S-4', X(px - blk.lengthIn / 2), gy + 2);
      else s += callout(X(px) + Math.max(wIn / 2 * sc, 8) + 150, Y(-embed * 0.8), 1, 'S-4', X(px) + (isPier ? wIn / 2 * sc : 2), Y(-embed * 0.8));
    }
    s += scaleBar(AX + 10, Math.max(gy + embed * sc + 70, gy + 110), f);
    /* row to row: the noon shadow on the shortest day */
    if (m.shade && pl.rows.length > 1) {
      const sh = m.shade, alt = sh.shortestDay.noonSunAltitudeDeg * Math.PI / 180, pitch = pl.pitchIn, span = pitch + depthOnGround;
      const y0 = AY + AH - 40, s2 = Math.min((dw - 40) / span, 150 / top), x0 = AX + 60, PX = v => x0 + v * s2, PY = v => y0 - v * s2;
      let clearCx = null;                                               /* where the "clear" label goes if the sun line would cross it */
      s += T(AX, y0 - top * s2 - 62, 'ROW TO ROW, NOON ON THE SHORTEST DAY', { size: 13, weight: 800, fill: BLUE });
      s += L(AX + 20, y0, x0 + span * s2 + 40, y0, { w: 1.2 });
      [0, pitch].forEach(o => { s += L(PX(o), PY(clr), PX(o + depthOnGround), PY(top), { w: 3, stroke: BLUE }) + L(PX(o + depthOnGround / 2), y0, PX(o + depthOnGround / 2), PY(piv), { w: 1.6, stroke: BLUE }); });
      if (alt > 0.01) {
        const reach = top / Math.tan(alt), hitX = depthOnGround + reach, onNext = hitX > pitch;
        let ex = hitX, ey = 0;
        if (onNext) { const k = (top - clr - (pitch - depthOnGround) * Math.tan(alt)) / (Math.tan(alt) + Math.tan(tilt)); ex = pitch + Math.max(0, k); ey = clr + Math.max(0, k) * Math.tan(tilt); if (k < 0) { ex = hitX; ey = 0; } }
        s += L(PX(depthOnGround), PY(top), PX(ex), PY(ey), { w: 1, stroke: '#d97706', dash: '6 3' }) + T(PX(depthOnGround) + 12, PY(top) - 6, 'sun ' + n(sh.shortestDay.noonSunAltitudeDeg, 1) + '° high', { size: 10, fill: '#b45309', weight: 600 });
        m._shadeNote = 'Shadow reaches ' + ftin(reach) + ' behind the top edge.';
        /* the sun line crosses the height of the "clear" label at rayX: move the label to the roomier side of it */
        {
          const lbl = ftin(pl.rowGapIn) + ' clear', half = lbl.length * 10 * 0.28 + 6, mid = (PX(depthOnGround) + PX(pitch)) / 2;
          const x1r = PX(depthOnGround), y1r = PY(top), x2r = PX(ex), y2r = PY(ey), yT = y0 - 24, yB = y0 - 8;
          const xa = y2r === y1r ? x2r : x1r + (x2r - x1r) * (yT - y1r) / (y2r - y1r), xb = y2r === y1r ? x2r : x1r + (x2r - x1r) * Math.min(1, (yB - y1r) / (y2r - y1r));
          const lo = Math.min(xa, xb), hi = Math.max(xa, xb);
          if (hi > mid - half && lo < mid + half && y2r >= yT) {
            const left = lo - half - 6, right = hi + half + 6;
            clearCx = (right + half <= PX(pitch) - 6 && (PX(pitch) - right >= left - PX(depthOnGround) || left - half < PX(depthOnGround) + 6)) ? right : (left - half >= PX(depthOnGround) + 6 ? left : null);
          }
        }
      }
      s += dimH(PX(0), PX(pitch), y0 + 24, ftin(pitch) + ' pitch', { from: y0, size: 10 }) + dimH(PX(depthOnGround), PX(pitch), y0 - 8, ftin(pl.rowGapIn) + ' clear', { size: 10, cx: clearCx });
      s += T(AX + 330, y0 - top * s2 - 62, (m._shadeNote ? m._shadeNote + ' ' : '') + 'Rear row shaded ' + n(sh.shortestDay.noonShadedPct, 0) + '% at noon. Clear 9 to 3 needs ' + (sh.minGapIn.nineToThree == null ? 'more than is practical' : 'a ' + ftin(sh.minGapIn.nineToThree) + ' gap') + '.', { size: 9.5, fill: SOFT });
    }

    /* right-hand tables */
    const tx = AX + dw + 96, tw = AX + AW - tx; let ty = AY;
    const put = (title, cols, rows, o) => { const t = table(tx, ty, cols, rows, Object.assign({ title: title }, o || {})); s += t.svg; ty += t.h + 12; };
    if (d) {
      const a = Math.round(tw * 0.5);
      put('GEOMETRY CHECK', [a, tw - a], [
        ['Rise = L sin θ', n(slope, 1) + ' × sin ' + st.tiltAngle + '° = ' + n(pl.tableRiseIn, 1) + ' in'],
        ['Ground depth = L cos θ', n(slope, 1) + ' × cos ' + st.tiltAngle + '° = ' + n(depthOnGround, 1) + ' in'],
        ['Top edge = clearance + rise', n(clr, 1) + ' + ' + n(pl.tableRiseIn, 1) + ' = ' + n(top, 1) + ' in'],
        ['Area on an interior post', n(d.geometry.slopeFt, 2) + ' × ' + n(d.geometry.spacingFt, 2) + ' = ' + n(d.geometry.areaSf, 1) + ' sq ft']], { bold: [1] });
      const c4 = [Math.round(tw * 0.34), Math.round(tw * 0.22), Math.round(tw * 0.22), tw - Math.round(tw * 0.34) - 2 * Math.round(tw * 0.22)];
      put('WIND CASES (strength level, per post)', c4, d.cases.map(c => ['Case ' + c.lc + ', wind ' + c.dir + '°', n(c.pw, 1) + ' / ' + n(c.pl, 1) + ' psf', n(c.N * Math.cos(tilt)) + ' lb', n(c.horiz) + ' lb']), { head: ['Case', 'Windward / leeward', 'Vertical (+ down)', 'Horizontal'] });
      put('DESIGN LOADS (allowable stress)', [a, tw - a], [['Down', n(d.comb.down) + ' lb'], ['Net uplift', n(d.comb.uplift) + ' lb'], ['Lateral at the pivot', n(d.comb.lateral) + ' lb'], ['Moment at grade', n(d.comb.moment) + ' lb-ft']], { bold: [1] });
      if (d.pier) put('FOUNDATION CHECKS: ' + m.foundationText.toUpperCase(), [a, tw - a], [
        ['Lateral: depth needed / provided', n(d.pier.dReqLateral, 1) + ' / ' + d.pier.depthFt + ' ft = ' + pct(d.pier.uLateral)],
        ['Uplift: load / resistance', n(d.comb.uplift) + ' / ' + n(d.pier.upliftResist) + ' lb = ' + pct(d.pier.uUplift)],
        ['Down: load / resistance', n(d.comb.down + d.pier.netConcreteLb) + ' / ' + n(d.pier.downResist) + ' lb = ' + pct(d.pier.uBearing)],
        ['Frost: depth needed / provided', n((d.input.frostDepth || 0) / 12, 1) + ' / ' + d.pier.depthFt + ' ft'],
        ['Result', d.pier.ok ? 'Adequate, governed by ' + d.pier.governs : 'NOT ADEQUATE (' + d.pier.governs + ')']], { bold: [1] });
      else if (d.block) put('BLOCK CHECKS: ' + m.foundationText.toUpperCase(), [a, tw - a], [
        ['Uplift: 0.6 wind / 0.6 (dead + block)', n(d.block.liftLb) + ' / ' + n(d.block.holdLb) + ' lb' + (d.block.FS > 1 ? ' × ' + d.block.FS : '') + ' = ' + pct(d.block.uUplift)],
        ['Sliding: lateral / friction (μ = ' + d.block.mu + ')', n(d.comb.lateral) + ' / ' + n(d.block.slideResistLb) + ' lb' + (d.block.FS > 1 ? ' × ' + d.block.FS : '') + ' = ' + pct(d.block.uSliding)],
        ['Overturning: moment / resisting', n(d.block.overturnLbFt) + ' / ' + n(d.block.resistLbFt) + ' lb-ft' + (d.block.FS > 1 ? ' × ' + d.block.FS : '') + ' = ' + pct(d.block.uOverturn)],
        ['Soil pressure: largest / allowable', (d.block.qMax != null ? n(d.block.qMax) : 'off the block') + ' / ' + n(d.soil.bearingPsf) + ' psf = ' + pct(d.block.uBearing)],
        ['Result', d.block.ok ? 'Adequate, governed by ' + d.block.governs : 'NOT ADEQUATE (' + d.block.governs + ')']], { bold: [1] });
      else put('FOUNDATION: ' + d.foundation.label.toUpperCase(), [a, tw - a], [['Each foundation must resist', m.foundationText], ['Moment at grade', n(d.comb.moment) + ' lb-ft']], { bold: [1] });
      if (d.block && d.blockOptions.length) put('BLOCKS ' + d.block.widthIn + ' IN WIDE THAT PASS', [Math.round(tw * 0.22), Math.round(tw * 0.2), Math.round(tw * 0.3), tw - Math.round(tw * 0.22) - Math.round(tw * 0.2) - Math.round(tw * 0.3)], d.blockOptions.map(o => [o.lengthIn + ' in', o.heightIn + ' in', n(o.weightLb) + ' lb · ' + n(o.cuYd, 2) + ' cu yd', o.governs]), { head: ['Length', 'Height', 'Weight · volume', 'Governed by'] });
      if (d.pierOptions.length) put('PIER SIZES THAT PASS', [Math.round(tw * 0.22), Math.round(tw * 0.2), Math.round(tw * 0.26), tw - Math.round(tw * 0.22) - Math.round(tw * 0.2) - Math.round(tw * 0.26)], d.pierOptions.map(o => [o.diaIn + ' in', o.depthFt + ' ft', n(o.cuYd, 2) + ' cu yd', o.governs]), { head: ['Diameter', 'Depth', 'Concrete each', 'Governed by'] });
      put('POST SECTIONS: BENDING, AXIAL LOAD, BOLT HOLES (unbraced ' + (d.post.unbracedFt != null ? n(d.post.unbracedFt, 2) + ' ft' : 'height') + ')', [Math.round(tw * 0.34), Math.round(tw * 0.26), tw - Math.round(tw * 0.34) - Math.round(tw * 0.26)], d.postOptions.map(o => [o.name + (o.name === d.post.name ? ' (selected)' : ''), o.wt + ' lb/ft', pct(o.uPost) + (o.uPost > 1 ? ' overstressed' : '')]), { head: ['Section', 'Weight', 'Use of capacity'] });
      /* section notes, as many as fit under the tables */
      { const notes = ['Section A is cut on S-1 through an interior post. Row-end posts carry half the load on the same foundation.',
          'Red arrows: design forces on one interior post at the pivot, allowable stress. H = ' + n(d.comb.lateral) + ' lb. V = ' + n(d.comb.uplift) + ' lb up or ' + n(d.comb.down) + ' lb down.',
          'Foundation: detail 1 on S-4. Pivot, brace and post top: details 2 and 5 on S-4. Post numbers: S-2. Every number is traced on C-1.',
          'Grade is drawn level. On sloping ground keep the low-edge clearance and the ' + (d.block ? 'bearing' : 'embedment') + ' shown at every post.',
          'Wind cases A and B in both directions are from ASCE 7-16 Figure 27.3-4. The largest of each effect is used.'];
        let k = notes.length; const mk = q => table(tx, ty, [22, tw - 22], notes.slice(0, q).map((x, i) => [String(i + 1), x]), { title: 'SECTION NOTES', size: 9, bold: [0] });
        while (k > 0 && ty + mk(k).h > AY + AH) k--;
        if (k > 0) { const q = mk(k); s += q.svg; ty += q.h + 12; } }
    }
    return s;
  }

  /* ───────── posts: every post of the array, numbered, with stake-out coordinates ─────────
     Origin is the south-west post. East is along the rows, north is across them. */
  function posts(plan) {
    const out = []; if (!plan || !plan.rows) return out;
    const maxY = Math.max.apply(null, plan.rows.map(r => r.yIn + r.depthIn / 2)), wide = Math.max(2, String(Math.max.apply(null, plan.rows.map(r => r.postsIn.length))).length);
    plan.rows.forEach((r, i) => r.postsIn.forEach((x, j) => {
      const end = j === 0 || j === r.postsIn.length - 1;
      out.push({ mark: 'R' + (i + 1) + '-P' + ('000' + (j + 1)).slice(-wide), row: i + 1, n: j + 1, xIn: x, yIn: r.yIn + r.depthIn / 2, eastIn: x, northIn: maxY - (r.yIn + r.depthIn / 2), type: end ? 'end' : 'interior', fdn: end ? 'F2' : 'F1' });
    }));
    return out;
  }
  const STAKE_COLS = [74, 80, 80, 40, 36], STAKE_HEAD = ['Post', 'East', 'North', 'Type', 'Fdn'], STAKE_W = 310;
  const stakeRow = p => [p.mark, ftin(p.eastIn), ftin(p.northIn), p.type === 'end' ? 'END' : 'INT', p.fdn];
  const stakeRowsPerCol = h => Math.max(4, Math.floor((h - 20 - 18) / 18));
  const STAKE_PANEL_H = 300;                       /* room kept under the schedule on S-2 for the legend and foundation schedule */

  /* ───────── S-2 foundation plan ───────── */
  function sheetFoundation(m) {
    const pl = m.plan, d = m.struct, P = m.posts, t = d ? d.foundation.type : ''; let s = '';
    const perCol = stakeRowsPerCol(AH - 30 - STAKE_PANEL_H), onSheet = P.slice(0, perCol), tblX = AX + AW - STAKE_W;
    const dw = AW - STAKE_W - 200, dh = AH - 350, f = fitScale(Math.min(dw / Math.max(pl.widthIn, 60), dh / Math.max(pl.depthIn, 60))), sc = f.sc;
    m._scale = f.full + ' (34 × 22)';
    const ox = AX + 110 + (dw - pl.widthIn * sc) / 2, oy = AY + 120 + (dh - pl.depthIn * sc) / 2, X = v => ox + v * sc, Y = v => oy + v * sc;
    s += T(AX, AY + 4, 'FOUNDATION PLAN AND STAKE-OUT', { size: 15, weight: 800, fill: BLUE }) + northArrow(AX + 34, AY + 60);
    /* table outlines, light */
    pl.rows.forEach(r => r.sections.forEach(sec => { s += R(X(sec.moduleXIn), Y(r.yIn), sec.moduleWidthIn * sc, r.depthIn * sc, { stroke: '#9ca3af', w: 0.5, dash: '4 3' }); }));
    /* foundations to scale, with the post */
    const dia = d && d.pier && d.pier.diaIn ? d.pier.diaIn : 0, blk = d && d.block;
    P.forEach(p => {
      const cx = X(p.xIn), cy = Y(p.yIn);
      if (blk) s += R(cx - blk.widthIn / 2 * sc, cy - blk.lengthIn / 2 * sc, blk.widthIn * sc, blk.lengthIn * sc, { fill: '#e5e7eb', w: 0.7 });
      else if (dia) s += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + Math.max(2.2, dia / 2 * sc).toFixed(1) + '" fill="#e5e7eb" stroke="' + INK + '" stroke-width="0.7"/>';
      s += p.type === 'end' ? R(cx - 2.2, cy - 2.2, 4.4, 4.4, { fill: RED, stroke: RED, w: 0.5 }) : '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="2" fill="' + RED + '"/>';
    });
    /* post marks: every post when there is room, otherwise the two ends of each row */
    const r0 = pl.rows[0], gap = r0.postsIn.length > 1 ? (r0.postsIn[1] - r0.postsIn[0]) * sc : 999, every = gap > 44, rowStep = Math.max(1, Math.ceil(14 / Math.max(0.01, pl.pitchIn * sc)));
    let marks = '';                                                    /* drawn last, over the squaring diagonal */
    pl.rows.forEach((r, i) => {
      if (i % rowStep && i !== pl.rows.length - 1) return;
      const mine = P.filter(p => p.row === i + 1), yy = Y(r.yIn + r.depthIn / 2);
      (every ? mine : [mine[0], mine[mine.length - 1]]).forEach((p, k, arr) => { if (!p) return; const last = !every && k === arr.length - 1 && arr.length > 1; marks += T(X(p.xIn) + (every ? 0 : last ? 8 : -8), yy + (every ? -Math.max(8, (blk ? blk.lengthIn / 2 : dia / 2) * sc + 5) : 3), p.mark, { size: 8, anchor: every ? 'middle' : last ? 'start' : 'end', weight: 600, halo: true }); });
    });
    /* dimensions: post spacing along the widest row, row to row down the side */
    const wide = pl.rows.reduce((a, b) => (b.widthIn > a.widthIn ? b : a), pl.rows[0]), topY = Y(0) - 34;
    s += dimH(X(0), X(pl.widthIn), topY - 28, ftin(pl.widthIn) + ' overall, post to post', { from: Y(wide.yIn + wide.depthIn / 2) });
    if (every) for (let k = 0; k < wide.postsIn.length - 1; k++) s += dimH(X(wide.postsIn[k]), X(wide.postsIn[k + 1]), topY, ftin(wide.postsIn[k + 1] - wide.postsIn[k]), { size: 9 });
    else if (wide.postsIn.length > 1) s += T(X(0) + 8, topY + 6, 'Post spacing ' + [...new Set(wide.postsIn.slice(1).map((v, k) => ftin(v - wide.postsIn[k])))].join(' and ') + ' typical. Every post is listed in the stake-out schedule.', { size: 9.5, fill: SOFT });
    const sideX = X(pl.widthIn) + 84, lines = pl.rows.map(r => r.yIn + r.depthIn / 2);
    if (pl.rows.length > 1) {
      if (pl.pitchIn * sc > 34 && pl.rows.length <= 14) for (let k = 0; k < lines.length - 1; k++) s += dimV(sideX, Y(lines[k]), Y(lines[k + 1]), ftin(lines[k + 1] - lines[k]), { size: 9, from: X(pl.widthIn) + 56 });
      s += dimV(sideX + 34, Y(lines[0]), Y(lines[lines.length - 1]), ftin(lines[lines.length - 1] - lines[0]) + ' first to last row of posts', { size: 10 });
      /* squaring check */
      const a = P[0], lastRow = P.filter(p => p.row === pl.rows.length), b = lastRow[lastRow.length - 1], diag = Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);
      s += L(X(a.xIn), Y(a.yIn), X(b.xIn), Y(b.yIn), { w: 0.6, dash: '8 4', stroke: BLUE });
      m._diag = { from: a.mark, to: b.mark, lengthIn: diag };
    }
    /* the origin of the stake-out coordinates, then the post marks over everything */
    { const o = P.filter(p => p.row === pl.rows.length)[0]; if (o) { const cx = X(o.xIn), cy = Y(o.yIn), rr = Math.max(9, (blk ? blk.lengthIn / 2 : dia / 2) * sc + 5);
      s += L(cx - 13, cy, cx + 13, cy, { w: 0.5 }) + L(cx, cy - 13, cx, cy + 13, { w: 0.5 }) + T(cx - 6, cy + rr + 14, 'ORIGIN 0, 0', { size: 8, weight: 700, anchor: 'end', halo: true }); } }
    s += marks;
    /* legend and notes under the plan */
    const notes = ['Origin of the coordinates is the south-west post, ' + (P.length ? P.filter(p => p.row === pl.rows.length)[0].mark : '') + '. East is along the rows, north is across them.',
      m._diag ? 'Squaring check: the diagonal from ' + m._diag.from + ' to ' + m._diag.to + ' measures ' + ftin(m._diag.lengthIn) + ' (dashed line).' : 'Single row: set the posts to a string line.',
      'Foundation: ' + (d ? d.foundation.label + (t === 'ground-screw' ? ', each to resist ' : ', ') + m.foundationText : 'see sheet S-4') + '. Same size at F1 and F2. See detail 1 on S-4.',
      'Set each post within 1 in of its coordinate. Number installation records as on this sheet.',
      'Coordinates are relative to the array only. This sheet gives no bearings, elevations or benchmark: the surveyor shall tie the origin and the direction of the rows to site control or the property lines.',
      'Height of the post and top of foundation: section A on S-3. Post in its foundation: detail 3 on S-4. Row end and shared post: details 4 and 5 on S-4.',
      'Locate underground utilities before excavating or driving. Report any obstruction or conflict to the engineer before moving a post.'];
    /* legend and notes sit just above the scale bar, whatever the size of the plan */
    const noteLines = []; notes.forEach((x, i) => wrap(x, dw + 60, 9.5).forEach((ln, k) => noteLines.push((k === 0 ? (i + 1) + '.  ' : '     ') + ln)));
    const lx = AX + 10, ly = AY + AH - 62 - noteLines.length * 13 - 36;
    s += T(lx, ly + 22, 'SETTING-OUT NOTES', { size: 10, weight: 700, fill: BLUE });
    noteLines.forEach((ln, k) => { s += T(lx, ly + 40 + k * 13, ln, { size: 9.5, fill: SOFT }); });
    s += callout(X(P[0].xIn) - 60, Y(P[0].yIn) - 40, 1, 'S-4', X(P[0].xIn) - 3, Y(P[0].yIn) - 3);
    s += scaleBar(AX + 10, AY + AH - 30, f);
    s += table(tblX, AY, STAKE_COLS, onSheet.map(stakeRow), { title: 'STAKE-OUT SCHEDULE' + (P.length > onSheet.length ? ' (1 to ' + onSheet.length + ' of ' + P.length + ')' : ''), head: STAKE_HEAD, size: 9, bold: [0] }).svg;
    /* legend and foundation schedule under the stake-out schedule */
    { const x0 = tblX, w = STAKE_W; let y = AY + AH - STAKE_PANEL_H + 6;
      s += R(x0, y, w, 20, { fill: BLUE, stroke: BLUE }) + T(x0 + 5, y + 14, 'LEGEND', { size: 11, weight: 700, fill: '#fff' }); y += 20; const y0 = y;
      const fdnSym = q => blk ? R(x0 + 12, q - 7, 20, 14, { fill: '#e5e7eb', w: 0.7 }) : !dia ? '' : '<circle cx="' + (x0 + 22) + '" cy="' + q + '" r="7" fill="#e5e7eb" stroke="' + INK + '" stroke-width="0.7"/>';
      [[q => fdnSym(q) + R(x0 + 19.8, q - 2.2, 4.4, 4.4, { fill: RED, stroke: RED, w: 0.5 }), 'Row-end post, foundation F2 (END)'],
        [q => fdnSym(q) + '<circle cx="' + (x0 + 22) + '" cy="' + q + '" r="2" fill="' + RED + '"/>', 'Interior post, foundation F1 (INT)'],
        [q => R(x0 + 8, q - 7, 28, 14, { stroke: '#9ca3af', w: 0.5, dash: '4 3' }), 'Outline of the modules above'],
        [q => L(x0 + 8, q, x0 + 36, q, { w: 0.6, dash: '8 4', stroke: BLUE }), 'Squaring check diagonal · + origin of coordinates'],
        [q => callout(x0 + 22, q, 1, 'S-4'), 'Detail, drawn on the sheet named']
      ].forEach((g, i) => { const q = y + (i === 4 ? 18 : 13); s += g[0](q) + T(x0 + 46, q + 3.5, g[1], { size: 9.5 }); y += i === 4 ? 34 : 24; });
      s += R(x0, y0, w, y - y0, { stroke: SOFT, w: 0.6 }); y += 10;
      const nEnd = P.filter(q => q.type === 'end').length, ft = m.foundationText ? (t === 'ground-screw' ? 'Ground screw rated for ' : '') + m.foundationText : 'see S-4';
      s += table(x0, y, [36, 84, w - 120], [['F1', 'Interior · ' + n(P.length - nEnd) + ' off', ft], ['F2', 'Row end · ' + n(nEnd) + ' off', 'Same size as F1. Carries half the load of F1']].concat(d && d.pier && !d.pier.ok ? [['—', 'All', 'NOT ADEQUATE on S-3. Resolve before setting out']] : d && d.block && !d.block.ok ? [['—', 'All', 'NOT ADEQUATE on S-3. Resolve before setting out']] : []), { title: 'FOUNDATION SCHEDULE (detail 1 on S-4)', head: ['Mark', 'Posts', 'Foundation'], size: 9, bold: [0] }).svg; }
    return s;
  }
  /* continuation sheets of the stake-out schedule: four columns each */
  function stakePages(m) {
    const P = m.posts, perCol = stakeRowsPerCol(AH - 30 - STAKE_PANEL_H), rest = P.slice(perCol), per = stakeRowsPerCol(AH - 40), pages = [];
    for (let i = 0; i < rest.length; i += per * 4) {
      const chunk = rest.slice(i, i + per * 4); let s = T(AX, AY + 4, 'STAKE-OUT SCHEDULE, CONTINUED', { size: 15, weight: 800, fill: BLUE });
      for (let c = 0; c < 4; c++) { const part = chunk.slice(c * per, (c + 1) * per); if (part.length) s += table(AX + c * (STAKE_W + 18), AY + 24, STAKE_COLS, part.map(stakeRow), { title: 'POSTS ' + part[0].mark + ' TO ' + part[part.length - 1].mark, head: STAKE_HEAD, size: 9, bold: [0] }).svg; }
      pages.push(s);
    }
    return pages;
  }

  /* ───────── S-4 details ───────── */
  /* Parts and fasteners at the post, as printed on the SEMS cut sheets in site/docs (sizes in inches).
     A test checks the part numbers against the parts master in sems-engine.js. Nothing here is a design value. */
  const HW = {
    endKit: { sku: 'SEP072023', boltIn: 9 }, midKit: { sku: 'MP072023', boltIn: 12 }, pivotBolt: { diaIn: 1, grade: 'Grade 8' },
    journal: { sku: 'JA12012022', wIn: 4, tIn: 2, lenIn: 12 }, brace: { sku: 'ST202001', sqIn: 2, lenIn: 45 },
    mount: { sku: 'STA122023', baseIn: 5.5 }, strut: { sku: 'STR072023' }, spacer: { sku: 'SK20221206', tIn: 1, diaIn: 2 }
  };
  function sheetDetails(m) {
    const st = m.state, pl = m.plan, d = m.struct; let s = T(AX, AY + 4, 'DETAILS', { size: 15, weight: 800, fill: BLUE });
    if (!d) return s + T(AX, AY + 40, 'Add at least one section to draw the details.', { size: 12 });
    const t = d.foundation.type, post = d.post, pd = post.d || 6, bf = post.bf || 4, tilt = st.tiltAngle * Math.PI / 180, piv = +st.groundClearance + pl.tableRiseIn / 2;
    const cw = 424, ch = 462, hh = 226, x2 = AX + cw + 12, yb = AY + 24 + ch + 12;
    const cells = [[AX, AY + 24, ch], [x2, AY + 24, ch], [AX, yb, hh], [x2, yb, hh], [AX, yb + hh + 10, hh], [x2, yb + hh + 10, hh]];
    cells.forEach(c => { s += R(c[0], c[1], cw, c[2], { stroke: '#9ca3af', w: 0.6 }); });
    m._scale = 'AS NOTED';
    const dot = (x, y, r, o) => '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r + '" fill="' + ((o && o.fill) || '#fff') + '" stroke="' + ((o && o.stroke) || INK) + '" stroke-width="' + ((o && o.w) || 1) + '"/>';
    const poly = (pts, fill, stroke, w) => '<polygon points="' + pts.map(v => v.toFixed(1)).join(' ') + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + (w || 1) + '"/>';
    /* a connection mark (C1, C2 ...) tied to the connection schedule */
    const mark = (x, y, label, tx, ty) => (tx == null ? '' : L(tx, ty, x, y, { w: 0.6, stroke: SOFT }) + dot(tx, ty, 1.6, { fill: SOFT, stroke: SOFT })) + '<rect x="' + (x - 11).toFixed(1) + '" y="' + (y - 8).toFixed(1) + '" width="22" height="16" rx="3" fill="#fff" stroke="' + INK + '" stroke-width="1"/>' + T(x, y + 3.2, label, { size: 8.5, weight: 800, anchor: 'middle' });
    const zig = (x, y, w) => '<path d="M' + (x - w / 2 - 4).toFixed(1) + ' ' + y.toFixed(1) + ' l' + (w / 2).toFixed(1) + ' 0 l3 -5 l4 10 l3 -5 l' + (w / 2).toFixed(1) + ' 0" fill="none" stroke="' + SOFT + '" stroke-width="0.8"/>';
    const stock = /^W6x9$/i.test(post.name), soilCls = d.soil && d.soil.cls ? 'soil class ' + d.soil.cls : 'soil';
    /* 1: foundation, section */
    (function () {
      const [x0, y0] = cells[0], embed = d.pier ? d.pier.depthFt * 12 : d.block ? 0 : 48, wIn = d.pier && d.pier.diaIn ? d.pier.diaIn : d.block ? d.block.lengthIn : 12, proj = d.foundation.projectionIn || 0, above = d.block ? d.block.heightIn + 18 : 30;
      const f = fitScale(Math.min((cw - 230) / Math.max(wIn, 24), (ch - 150) / (embed + above + 6))), sc = f.sc, cx = x0 + 150, gy = y0 + 46 + above * sc, X = v => cx + v * sc, Y = v => gy - v * sc;
      s += hatchGround(x0 + 20, x0 + cw - 150, gy) + T(x0 + cw - 148, gy + 3, 'FINISHED GRADE', { size: 8, fill: SOFT });
      const up = (lx) => zig(X(0), Y(above - 2), 14) + leader(X(0), Y(above - 7), lx, Y(above - 7) - 6, 'To the pivot, ' + ftin(piv) + ' above grade: 2/S-4');
      if (t === 'concrete-pier') {
        const lx = X(wIn / 2) + 26, yB = Y(-(embed - 4));
        s += R(X(-wIn / 2), Y(proj), wIn * sc, (embed + proj) * sc, { fill: '#e5e7eb', w: 1 }) + L(X(0), yB, X(0), Y(above - 2), { w: Math.max(2.5, 0.25 * sc * 4), stroke: BLUE });
        s += dimV(X(-wIn / 2) - 28, gy, Y(-embed), ftin(embed) + ' pier depth', { from: X(-wIn / 2), size: 10 }) + dimH(X(-wIn / 2), X(wIn / 2), Y(-embed) + 26, wIn + ' in dia', { from: Y(-embed), size: 10, out: X(wIn / 2) - X(-wIn / 2) < 70 ? 'right' : null });
        s += leader(X(0), yB, lx, yB - 8, '4 in clear under the post') + leader(X(wIn / 2), yB - 26, lx, yB - 23, 'Hole sides: undisturbed ' + soilCls) + leader(X(wIn / 4), yB - 42, lx, yB - 38, 'Concrete f′c = ' + n(d.foundation.concretePsi) + ' psi, no reinforcing');
        s += leader(X(0), Math.min(Y(-embed / 2), yB - 60), lx, Math.min(Y(-embed / 2), yB - 60) - 4, post.name + ' post cast in, ' + ftin(embed - 4) + ' embedded');
        s += T(x0 + 20, Y(-embed) + 44, 'Bottom of hole: clean, dry, undisturbed. Top of pier sloped to drain.', { size: 9 });
        if (proj > 0) s += leader(X(wIn / 2), Y(proj), lx, Y(proj) - 10, 'Top ' + ftin(proj) + ' above grade');
        s += up(lx);
      } else if (t === 'driven-pile') {
        s += L(X(0), Y(-embed), X(0), Y(above - 2), { w: 4, stroke: BLUE }) + dimV(X(0) - 40, gy, Y(-embed), ftin(embed) + ' embedment', { from: X(0), size: 10 });
        s += leader(X(0), Y(-embed / 2), X(0) + 40, Y(-embed / 2), post.name + ' post, driven plumb') + leader(X(0), Y(-embed * 0.75), X(0) + 40, Y(-embed * 0.75), 'No concrete. Undisturbed ' + soilCls) + leader(X(0), Y(-embed), X(0) + 40, Y(-embed) - 6, 'Tip: record driving resistance');
        s += T(x0 + 20, Y(-embed) + 30, 'Do not pre-drill or excavate around the post without the engineer\u2019s direction.', { size: 9 });
        s += up(X(0) + 40);
      } else if (t === 'ballast') {
        const b = d.block, c = b.concrete;
        s += R(X(-b.lengthIn / 2), Y(b.heightIn), b.lengthIn * sc, b.heightIn * sc, { fill: '#e5e7eb', w: 1 }) + L(X(0), Y(3), X(0), Y(above - 2), { w: Math.max(2.5, sc * 1), stroke: BLUE });
        s += dimH(X(-b.lengthIn / 2), X(b.lengthIn / 2), gy + 28, ftin(b.lengthIn) + ' length (across the row)', { from: gy, size: 10 }) + dimV(X(-b.lengthIn / 2) - 24, gy, Y(b.heightIn), ftin(b.heightIn), { from: X(-b.lengthIn / 2), size: 10 });
        if (c && c.barsLong) {
          const yb2 = Y(3), yt = Y(b.heightIn - 3); s += L(X(-b.lengthIn / 2 + 3), yb2, X(b.lengthIn / 2 - 3), yb2, { w: 1.6, stroke: RED }) + L(X(-b.lengthIn / 2 + 3), yt, X(b.lengthIn / 2 - 3), yt, { w: 1.6, stroke: RED });
          const nb = Math.min(c.barsCross.count, 40); for (let k = 0; k < nb; k++) { const bx = X(-b.lengthIn / 2 + 3 + k * (b.lengthIn - 6) / Math.max(1, nb - 1)); s += '<circle cx="' + bx.toFixed(1) + '" cy="' + (yb2 - 3).toFixed(1) + '" r="1.5" fill="' + RED + '"/>'; }
          s += T(x0 + 20, gy + 62, 'Bars along the length: ' + c.barsLong.count + ' ' + c.barsLong.size + ' top and bottom, at ' + n(c.barsLong.spacingIn, 1) + ' in.', { size: 9.5 });
          s += T(x0 + 20, gy + 75, 'Bars across: ' + c.barsCross.count + ' ' + c.barsCross.size + ' bottom, at ' + n(c.barsCross.spacingIn, 1) + ' in. 3 in clear cover.', { size: 9.5 });
          s += T(x0 + 20, gy + 88, c.uPlain > 1 ? 'Bending exceeds plain concrete strength: bars to be DESIGNED by the engineer.' : 'Minimum bars shown (0.0018 × area). Block width ' + ftin(b.widthIn) + ' along the row.', { size: 9.5, fill: c.uPlain > 1 ? RED : INK });
        }
        s += T(x0 + 20, gy + 101, 'Post anchorage into the block: by the engineer. ' + n(b.weightLb) + ' lb each.', { size: 9.5 });
        s += T(x0 + 20, gy + 114, 'Subgrade: level, firm, undisturbed or compacted; full contact under the block.', { size: 9.5 });
        s += up(X(0) + 30);
      } else {
        s += L(X(0), Y(-embed), X(0), Y(above - 2), { w: 3, stroke: SOFT }); for (let k = 1; k < 6; k++) s += L(X(-5), Y(-embed + k * embed / 7), X(5), Y(-embed + k * embed / 7 + 3), { w: 1, stroke: SOFT });
        s += leader(X(0), Y(-embed / 2), X(0) + 40, Y(-embed / 2), 'Ground screw, rated product') + leader(X(0), Y(-2), X(0) + 40, Y(-2) + 14, 'Post to screw: manufacturer\u2019s connection');
        s += T(x0 + 20, y0 + ch - 76, 'Each screw must provide (allowable): ' + m.foundationText, { size: 9.5 }) + T(x0 + 20, y0 + ch - 63, 'and ' + n(d.comb.moment) + ' lb-ft at grade. Length and size by the screw manufacturer.', { size: 9.5 });
        s += up(X(0) + 40);
      }
      if (d.input.frostDepth > 0 && t !== 'ballast' && d.input.frostDepth < embed) s += L(X(-wIn / 2) - 12, Y(-d.input.frostDepth), X(wIn / 2) + 150, Y(-d.input.frostDepth), { w: 0.6, dash: '6 3', stroke: SOFT }) + T(X(wIn / 2) + 154, Y(-d.input.frostDepth) + 3, 'frost depth ' + n(d.input.frostDepth) + ' in', { size: 8.5, fill: SOFT });
      s += viewTitle(x0 + 14, y0 + ch - 26, 1, 'S-4', 'FOUNDATION F1 AND F2, SECTION', f.full);
    })();
    /* 2: post top, pivot and brace, looking along the row */
    (function () {
      const [x0, y0] = cells[1], br = d.members.brace, leg = br.legIn, J = HW.journal, f = fitScale(Math.min((cw - 170) / (leg * 2.3), (ch - 200) / (leg * 2.2))), sc = f.sc, px = x0 + cw * 0.42, py = y0 + 70 + leg * 0.95 * sc;
      const ux = Math.cos(tilt), uy = -Math.sin(tilt), e = leg * 1.05 * sc, hp = pd / 2 * sc;
      s += poly([px - ux * e, py - uy * e, px + ux * e, py + uy * e, px + ux * e + uy * 6, py + uy * e - ux * 6, px - ux * e + uy * 6, py - uy * e - ux * 6], '#dbe7f5', BLUE);
      s += R(px - hp, py + 2 * sc, pd * sc, (leg * 1.25 - 2) * sc, { fill: '#eef2f7', stroke: BLUE, w: 1 }) + zig(px, py + leg * 1.25 * sc + 6, pd * sc);
      const ax = px, ay = py + leg * sc, bx = px + ux * leg * sc, byy = py + uy * leg * sc, bl = Math.hypot(bx - ax, byy - ay), vx = (bx - ax) / bl, vy = (byy - ay) / bl, hb = Math.max(1.5, HW.brace.sqIn / 2 * sc);
      s += R(ax - 1.5 * sc, ay - HW.mount.baseIn / 2 * sc, 3 * sc, HW.mount.baseIn * sc, { fill: '#d1d5db', w: 0.8 });
      s += poly([ax - vy * hb, ay + vx * hb, bx - vy * hb, byy + vx * hb, bx + vy * hb, byy - vx * hb, ax + vy * hb, ay - vx * hb], '#f3f4f6', SOFT, 1);
      s += R(px - J.wIn / 2 * sc, py - 2 * sc, J.wIn * sc, J.lenIn * sc, { fill: '#fff', w: 1 });
      [3.5, 6, 8.5].forEach(q => { s += dot(px - sc, py + q * sc, 1.2) + dot(px + sc, py + q * sc, 1.2); });
      s += dot(px, py, 5, { w: 1.6 }) + dot(ax, ay, 3, { w: 1.2 }) + dot(bx, byy, 3, { w: 1.2 });
      s += dimV(px - hp - 26, py, ay, ftin(leg), { from: px - hp, size: 9.5 });
      s += mark(px - 44, py - 44, 'C1', px, py) + mark(px - hp - 62, py + 7 * sc + 22, 'C2', px - J.wIn / 2 * sc, py + 7 * sc) + mark(px - hp - 62, ay + 14, 'C3', ax - 1.5 * sc, ay) + mark(bx + 30, byy - 20, 'C4', bx, byy) + mark(ax + 44, ay + 22, 'C4', ax, ay);
      s += T(px - 60, py - 41, 'Pivot bolt', { size: 9, anchor: 'end' }) + T(bx + 45, byy - 17, 'Brace to frame', { size: 9 }) + T(ax + 59, ay + 25, 'Brace to mount', { size: 9 });
      s += leader((ax + bx) / 2, (ay + byy) / 2, bx + 14, (ay + byy) / 2 + 26, 'Brace, 2 × 2 tube, 45 in') + leader(px + ux * e * 0.8, py + uy * e * 0.8 - 3, px + ux * e * 0.8 - 30, py + uy * e * 0.8 - 30, 'Table frame', { anchor: 'end' });
      const ty = y0 + ch - 122, pb = d.members.pivotBolt;
      ['Tilt ' + st.tiltAngle + '°. Pivot ' + ftin(piv) + ' above grade. Brace pins ' + ftin(leg) + ' from the pivot.',
        'Journal: 4 × 2 tube, 12 in long, one each side of the post web (kit ' + J.sku + ').',
        'Brace: 2 × 2 × 3/16 tube, 45 in (' + HW.brace.sku + '), on brace mount ' + HW.mount.sku + '.',
        'Brace force ' + n(br.forceLb) + ' lb' + (br.u != null ? ' = ' + pct(br.u) + ' of allowable' : ' (allowable load not entered)') + '.',
        'Pivot bolt force ' + n(pb.forceLb) + ' lb, two shear planes' + (pb.diaIn ? ': ' + pb.diaIn + ' in ' + pb.grade + ' = ' + pct(pb.u) : ' (bolt not entered)') + '.',
        'C1 to C4: see the connection schedule. Pin positions are nominal, as calculated.'].forEach((r, i) => { s += T(x0 + 20, ty + i * 13, r, { size: 9.5 }); });
      s += viewTitle(x0 + 14, y0 + ch - 26, 2, 'S-4', 'POST TOP, PIVOT AND BRACE', f.full);
    })();
    /* 3: post in its foundation, plan */
    (function () {
      const [x0, y0] = cells[2], b = d.block, wIn = d.pier && d.pier.diaIn ? d.pier.diaIn : b ? b.widthIn : 18, hIn = b ? b.lengthIn : wIn, f = fitScale(Math.min((cw - 230) / Math.max(wIn, 14), (hh - 118) / Math.max(hIn, 14))), sc = f.sc, cx = x0 + cw * 0.4, cy = y0 + 16 + (hh - 112) / 2;
      if (b) s += R(cx - wIn / 2 * sc, cy - hIn / 2 * sc, wIn * sc, hIn * sc, { fill: '#e5e7eb', w: 1 }) + dimH(cx - wIn / 2 * sc, cx + wIn / 2 * sc, cy + hIn / 2 * sc + 20, ftin(wIn) + ' along the row', { from: cy + hIn / 2 * sc, size: 9.5, out: wIn * sc < 110 ? 'right' : null }) + dimV(cx - wIn / 2 * sc - 24, cy - hIn / 2 * sc, cy + hIn / 2 * sc, ftin(hIn), { from: cx - wIn / 2 * sc, size: 9.5 });
      else if (d.pier && d.pier.diaIn) s += dot(cx, cy, (wIn / 2 * sc).toFixed(1), { fill: '#e5e7eb' }) + dimH(cx - wIn / 2 * sc, cx + wIn / 2 * sc, cy + wIn / 2 * sc + 20, wIn + ' in dia', { from: cy, size: 9.5 });
      /* the post: web runs north-south (square to the row), flanges east-west */
      const tw = Math.max(1.4, 0.25 * sc), hw = bf / 2 * sc, hd = pd / 2 * sc;
      if (post.name.indexOf('pipe') >= 0) s += dot(cx, cy, hd.toFixed(1), { fill: 'none', stroke: BLUE, w: (tw * 1.2).toFixed(1) });
      else s += L(cx - hw, cy - hd, cx + hw, cy - hd, { w: tw * 1.4, stroke: BLUE }) + L(cx - hw, cy + hd, cx + hw, cy + hd, { w: tw * 1.4, stroke: BLUE }) + L(cx, cy - hd, cx, cy + hd, { w: tw, stroke: BLUE });
      s += leader(cx + hw, cy - hd, cx + wIn / 2 * sc + 18, cy - hd - 16, post.name + ': ' + pd + ' in deep, ' + bf + ' in flange');
      s += L(x0 + 24, cy, x0 + cw - 60, cy, { w: 0.5, dash: '10 3 2 3', stroke: SOFT }) + T(x0 + cw - 62, cy + 12, 'line of the row', { size: 8.5, fill: SOFT, anchor: 'end' });
      s += northArrow(x0 + cw - 30, y0 + 40);
      s += T(x0 + 20, y0 + hh - 64, 'Web square to the row, so the strong axis resists wind on the table.', { size: 9.5 }) + T(x0 + 20, y0 + hh - 51, 'Centre the post in the foundation, plumb within 1 in over 10 ft.', { size: 9.5 });
      s += viewTitle(x0 + 14, y0 + hh - 24, 3, 'S-4', 'POST IN ITS FOUNDATION, PLAN', f.full);
    })();
    /* 4: row end and the gap between frames, plan */
    (function () {
      const [x0, y0] = cells[3], g = pl.sectionGapIn, endOff = g / 2, show = 22, f = fitScale((cw - 130) / (show * 3 + g + endOff + 12)), sc = f.sc, cy = y0 + 62, depth = 12 * sc, X0 = x0 + 70;
      const xa = X0, xp1 = xa, xf1 = xa + endOff * sc, xf1e = xf1 + show * sc, brk = 18, xf2 = xf1e + brk, xf2e = xf2 + show * sc, xp2 = xf2e + g / 2 * sc, xf3 = xf2e + g * sc, xf3e = xf3 + show * sc;
      [[xf1, xf1e], [xf2, xf2e], [xf3, xf3e]].forEach(q => { s += R(q[0], cy - depth / 2, q[1] - q[0], depth, { fill: '#dbe7f5', stroke: BLUE, w: 0.9 }); });
      [xf1e + brk / 2, xf3e].forEach(bx => { s += '<path d="M' + bx.toFixed(1) + ' ' + (cy - depth / 2 - 6).toFixed(1) + ' l-4 ' + (depth / 3 + 4).toFixed(1) + ' l8 ' + (depth / 3).toFixed(1) + ' l-4 ' + (depth / 3 + 8).toFixed(1) + '" fill="none" stroke="' + SOFT + '" stroke-width="0.8"/>'; });
      [xp1, xp2].forEach(px => { s += dot(px, cy, 5, { fill: RED, stroke: RED }); });
      s += dimH(xp1, xf1, cy - depth / 2 - 20, ftin(endOff), { from: cy - depth / 2, size: 9.5, out: 'left' }) + dimH(xf2e, xf3, cy - depth / 2 - 20, ftin(g) + ' gap', { from: cy - depth / 2, size: 9.5, out: 'right' }) + dimH(xf2e, xp2, cy + depth / 2 + 22, ftin(g / 2), { from: cy + depth / 2, size: 9.5, out: 'left' });
      s += T(xp1, cy + depth / 2 + 46, 'ROW-END POST (F2)', { size: 9, weight: 700, anchor: 'middle' }) + T(xp2, cy + depth / 2 + 46, 'SHARED POST (F1)', { size: 9, weight: 700, anchor: 'middle' });
      s += callout(xp1 - 34, cy + 4, 5, 'S-4') + callout(xf3e + 22, cy + depth / 2 + 30, 5, 'S-4', xp2 + 5, cy + 3);
      s += T((xf1 + xf1e) / 2, cy + 3, 'frame', { size: 9, fill: BLUE, anchor: 'middle' }) + T((xf2 + xf2e) / 2, cy + 3, 'frame', { size: 9, fill: BLUE, anchor: 'middle' }) + T((xf3 + xf3e) / 2, cy + 3, 'next frame', { size: 9, fill: BLUE, anchor: 'middle' });
      ['Post spacing = main rail length + ' + ftin(g) + ': ' + [pl.rows.some(r => r.sections.some(x => x.type === '10')) ? ftin(242 + g) + ' (10.0)' : '', pl.rows.some(r => r.sections.some(x => x.type !== '10')) ? ftin(198 + g) + ' (8.0)' : ''].filter(Boolean).join(', ') + '.',
        'A row-end post stands ' + ftin(endOff) + ' beyond the frame. Two frames share one post in the ' + ftin(g) + ' gap.', 'One journal kit, one diagonal brace and one brace mount per post.']
        .forEach((x, i) => { s += T(x0 + 20, y0 + hh - 77 + i * 13, x, { size: 9.5 }); });
      s += viewTitle(x0 + 14, y0 + hh - 24, 4, 'S-4', 'ROW END AND SHARED POST, PLAN', f.full);
    })();
    /* 5: the parts along the pivot bolt, section along the row */
    (function () {
      const [x0, y0] = cells[4], f = fitScale(16), sc = f.sc, ya = y0 + 66, J = HW.journal, SP = HW.spacer, g = pl.sectionGapIn, webPx = Math.max(2, (post.tw || 0.17) * sc);
      const stack = (xs, shared) => {
        let x = xs, o = ''; const parts = (shared ? ['head', 'frame', 'spacer', 'journal', 'web', 'journal', 'spacer', 'frame', 'nut'] : ['head', 'journal', 'web', 'journal', 'spacer', 'frame', 'nut']), pos = {};
        parts.forEach((p, i) => {
          const w = p === 'head' ? 11 : p === 'nut' ? 13 : p === 'frame' ? 1 * sc : p === 'spacer' ? SP.tIn * sc : p === 'journal' ? J.tIn * sc : webPx; pos[p + (pos[p] ? '2' : '')] = [x, w];
          if (p === 'head' || p === 'nut') o += R(x, ya - 0.8 * sc, w, 1.6 * sc, { fill: '#9ca3af', w: 0.8 });
          else if (p === 'frame') o += R(x, ya - 1.5 * sc, w, 3 * sc, { fill: '#dbe7f5', stroke: BLUE, w: 0.9 });
          else if (p === 'spacer') o += R(x, ya - SP.diaIn / 2 * sc, w, SP.diaIn * sc, { fill: '#fff', w: 0.9 }) + L(x, ya - SP.diaIn / 2 * sc, x + w, ya + SP.diaIn / 2 * sc, { w: 0.4, stroke: SOFT });
          else if (p === 'journal') o += R(x, ya - 1.6 * sc, w, 4.2 * sc, { fill: '#eef2f7', w: 1 });
          else o += R(x, ya + 1 * sc, w, 1.6 * sc, { fill: BLUE, stroke: BLUE, w: 0.5 });
          x += w;
        });
        o += L(xs + 4, ya, x - 4, ya, { w: 0.5, dash: '8 3 2 3', stroke: SOFT });
        return { svg: o, end: x, pos: pos };
      };
      const A = stack(x0 + 34, true), B = stack(A.end + 64, false), mid = q => q[0] + q[1] / 2;
      s += A.svg + B.svg;
      s += dimH(A.pos.spacer[0], A.pos.spacer2[0] + A.pos.spacer2[1], ya - 1.6 * sc - 12, ftin(g) + ' between frames', { from: ya - 1.6 * sc, size: 9 });
      s += dimH(B.pos.journal2[0], B.pos.spacer[0] + B.pos.spacer[1], ya - 1.6 * sc - 12, ftin(g / 2), { from: ya - 1.6 * sc, size: 9 });
      s += leader(mid(A.pos.journal2), ya + 2.2 * sc, A.end + 10, ya + 2.5 * sc, 'journal') + leader(mid(A.pos.spacer2), ya + 0.6 * sc, A.end + 10, ya + 1.6 * sc, 'spacer') + leader(mid(A.pos.web), ya + 2.3 * sc, A.pos.web[0] - 50, ya + 2.5 * sc, 'post web', { anchor: 'end' });
      s += T(mid(A.pos.web), y0 + 146, 'SHARED POST: ' + HW.midKit.boltIn + ' in bolt', { size: 9, weight: 700, anchor: 'middle' }) + T(mid(B.pos.web) + 12, y0 + 146, 'ROW-END POST: ' + HW.endKit.boltIn + ' in bolt', { size: 9, weight: 700, anchor: 'middle' });
      s += mark(A.pos.head[0] - 14, ya - 1.5 * sc - 4, 'C1', A.pos.head[0] + 3, ya - 0.8 * sc) + mark(B.end + 16, ya + 1.5 * sc + 4, 'C1', B.end - 4, ya + 0.8 * sc);
      s += T(x0 + 20, y0 + hh - 64, 'Along the bolt: 1 in spacer, 2 in journal, post web, 2 in journal, 1 in spacer.', { size: 9.5 }) + T(x0 + 20, y0 + hh - 51, 'Height of the bolt above the post top is nominal: SEMS installation manual.', { size: 9.5 });
      s += viewTitle(x0 + 14, y0 + hh - 24, 5, 'S-4', 'PIVOT BOLT, SECTION ALONG THE ROW', f.full);
    })();
    /* notes that belong to these details */
    (function () {
      const [x0, y0] = cells[5]; let y = y0 + 18;
      s += T(x0 + 14, y, 'DETAIL NOTES', { size: 11, weight: 800, fill: BLUE }); y += 6;
      [ 'Read with S-2 (post numbers and stake-out), S-3 (section and foundation checks), G-2 (general notes) and C-1 (calculation summary and code references).',
        'Parts, sizes and fasteners are as printed on the SEMS cut sheets. Use the SEMS kits; do not substitute. Tightening torque is not on the cut sheets: obtain it from SEMS.',
        stock ? 'Post: ' + post.name + ', ASTM A992. The SEMS cut sheet lists mill finish: the engineer shall specify the corrosion protection for the site.' : 'Post: ' + post.name + ' is not a stock SEMS post. Material, finish and the hole pattern for the journals and brace mount are by the engineer.',
        t === 'concrete-pier' ? 'Pier: drill plumb to the full diameter and depth. Hold the post 4 in clear of the bottom, centred and braced, until the concrete has set.' : t === 'driven-pile' ? 'Driven post: drive plumb to the embedment shown. Keep a driving record for every post and report refusal or easy driving to the engineer.' : t === 'ballast' ? 'Block: cast or set on a level, firm subgrade. The anchorage of the post into the block is not designed here.' : 'Ground screw: a rated product. Capacity by the manufacturer or by site load test, to meet the design reactions on this sheet.',
        'Tolerances: post position within 1 in; plumb within 1 in over 10 ft; top of post within ½ in of a straight line along the row.',
        'Not checked here: bearing, tear-out and block shear at bolt holes, the journal, the brace mount and its bolts, welds and torsion. The engineer of record shall check them.'
      ].forEach((x, i) => { const ls = wrap(x, cw - 52, 9); s += T(x0 + 14, y + 12, (i + 1) + '.', { size: 9, weight: 700 }); ls.forEach(q => { y += 12; s += T(x0 + 30, y, q, { size: 9 }); }); y += 4; });
    })();
    /* schedules */
    const tx = x2 + cw + 14, tw = AX + AW - tx; let ty = AY + 24;
    const put = (title, cols, rows, o) => { const q = table(tx, ty, cols, rows, Object.assign({ title: title, size: 9.5 }, o || {})); s += q.svg; ty += q.h + 10; };
    const nEnd = m.posts.filter(p => p.type === 'end').length, nInt = m.posts.length - nEnd, c3 = [36, Math.round((tw - 36) * 0.46), tw - 36 - Math.round((tw - 36) * 0.46)];
    put('FOUNDATION SCHEDULE (post numbers on S-2)', c3, [['F1', 'Interior post · ' + n(nInt) + ' off', (d.foundation.type === 'ground-screw' ? 'Ground screw rated for ' : '') + m.foundationText], ['F2', 'Row-end post · ' + n(nEnd) + ' off', 'Same size as F1. Carries half the load of F1']].concat((d.pier && !d.pier.ok) || (d.block && !d.block.ok) ? [['—', 'All', 'NOT ADEQUATE on S-3. Resolve before building']] : []), { head: ['Mark', 'Where', 'Foundation'], bold: [0] });
    const a = Math.round(tw * 0.4), b2 = Math.round(tw * 0.3);
    put('DESIGN REACTIONS (allowable stress; trace on C-1)', [a, b2, tw - a - b2], [['Down', n(d.postTypes[0].downLb) + ' lb', n(d.postTypes[1].downLb) + ' lb'], ['Uplift', n(d.postTypes[0].upliftLb) + ' lb', n(d.postTypes[1].upliftLb) + ' lb'], ['Lateral, across the row', n(d.postTypes[0].lateralLb) + ' lb', n(d.postTypes[1].lateralLb) + ' lb'],
      ['Moment at grade', n(d.postTypes[0].momentLbFt) + ' lb-ft', n(d.postTypes[1].momentLbFt) + ' lb-ft'], ['Along the row', n(d.postTypes[0].alongLb) + ' lb', n(d.postTypes[1].alongLb) + ' lb']], { head: ['', 'F1 interior', 'F2 row end'], bold: [1, 2] });
    const h2 = Math.round(tw * 0.56), jud = (u, ok) => u == null ? 'not judged' : pct(u) + (ok === false ? ' NOT ADEQUATE' : '');
    put('MEMBER CHECKS', [h2, tw - h2], [['Post, bending across the row', pct(d.post.u) + (d.post.ok ? '' : ' overstressed')], ['Post, bending along the row', pct(d.along.u) + (d.along.ok ? '' : ' overstressed')]].concat(d.post.combined ? [['Post, axial load with bending', pct(d.post.combined.u) + (d.post.combined.ok ? '' : ' overstressed')]] : []).concat(d.post.holes ? [['Post, rupture at bolt holes', pct(d.post.holes.u) + (d.post.holes.ok ? '' : ' overstressed')]] : []).concat([ ['Rail, bending (' + n(d.members.rail.momentLbFt) + ' lb-ft)', jud(d.members.rail.u, d.members.rail.ok)],
      ['Pivot bolt, shear (' + n(d.members.pivotBolt.forceLb) + ' lb)', jud(d.members.pivotBolt.u, d.members.pivotBolt.ok)], ['Diagonal brace (' + n(d.members.brace.forceLb) + ' lb)', jud(d.members.brace.u, d.members.brace.ok)], ['Sway of the post top', n(d.deflection.swayIn, 2) + ' in' + (d.deflection.ratio ? ' (height/' + Math.round(d.deflection.ratio) + ')' : '')]]), { bold: [1] });
    if (t === 'concrete-pier' || t === 'ballast') put('CONCRETE', [h2, tw - h2], [['Strength at 28 days', n(d.foundation.concretePsi) + ' psi'], ['Unit weight', n(d.foundation.concretePcf) + ' pcf'], ['Each', n((d.pier || d.block).cuYd, 2) + ' cu yd'], ['Total, ' + n(m.posts.length) + ' foundations', n((d.pier || d.block).cuYd * m.posts.length, 1) + ' cu yd']], { bold: [1] });
    const pb = d.members.pivotBolt, br = d.members.brace, k1 = 30, k2 = 84, k4 = 104, k3 = tw - k1 - k2 - k4;
    const boltCheck = n(pb.forceLb) + ' lb on two shear planes: ' + (pb.diaIn ? pb.diaIn + ' in ' + pb.grade + ' = ' + jud(pb.u, pb.ok) + (Math.abs(pb.diaIn - HW.pivotBolt.diaIn) > 0.01 ? '. The bolt entered is not the 1 in cut-sheet bolt.' : '') : 'not judged');
    s += (function () { const q = table(tx, ty, [k1, k2, k3, k4], [
      ['C1', 'Pivot: frame to journals', '1 bolt 1"-8 Grade 8, zinc finish, top lock nut. ' + HW.endKit.boltIn + ' in long at a row-end post (kit ' + HW.endKit.sku + '), ' + HW.midKit.boltIn + ' in at a shared post (kit ' + HW.midKit.sku + ').', boltCheck],
      ['C2', 'Journals to the post web', '4 bolts ½"-13 × 5" Grade 5, zinc coated, split lock washers, top lock nuts. 2 journals per post (kit ' + HW.journal.sku + ').', 'Not checked here'],
      ['C3', 'Brace mount to the post', 'Mount ' + HW.mount.sku + ', A36 steel, galvanized. 4 bolts ½"-13 × 1" Grade 5, lock washers, lock nuts (kit ' + HW.strut.sku + ').', 'Not checked here'],
      ['C4', 'Brace to mount and to frame', 'Brace ' + HW.brace.sku + ', A36 steel, galvanized. Bolts 1"-8 Grade 8, one 4 in and one 12 in, lock nuts, UHMW spacers (kit ' + HW.strut.sku + ').', n(br.forceLb) + ' lb in the brace: ' + jud(br.u, br.ok) + '. Bolts not checked here']
    ], { title: 'CONNECTION SCHEDULE (from the SEMS cut sheets)', size: 9, head: ['Mark', 'Connection', 'Parts and fasteners', 'Check'], bold: [0] }); ty += q.h + 10; return q.svg; })();
    wrap('"Not judged" means the part data was not entered, so the force is shown for the engineer to check against the manufacturer\u2019s rating. "Not checked here" means this set makes no check of it.', tw, 9).forEach((x, i) => { s += T(tx, ty + 6 + i * 11, x, { size: 9, fill: SOFT }); });
    return s;
  }

  /* ───────── S-5 bill of materials ───────── */
  /* Material and finish as printed on the SEMS cut sheets in site/docs, and where each part appears in this set.
     A part whose cut sheet was not read for this table says "see cut sheet"; nothing here is assumed. */
  const AL = '6061 or 6005A aluminium, mill finish';
  const PART_NOTES = {
    post125: ['Steel ASTM A992, mill finish', '1/S-4, 3/S-4'], post150: ['Steel ASTM A992, mill finish', '1/S-4, 3/S-4'], postCustom: ['By the engineer', '1/S-4, 3/S-4'],
    journalKit: ['Journals galvanized; ½"-13 Grade 5 bolts, zinc coated', '2/S-4, 5/S-4 (C2)'], diagBrace: ['Steel A36, galvanized, 2 × 2 × 3/16 tube', '2/S-4 (C4)'], diagBraceMount: ['Steel A36, galvanized', '2/S-4 (C3)'],
    assemblyBracket: [AL, 'S-1'], bearingRail: [AL + ', 2 × 4 tube', 'S-1, S-3'], mainRail8: [AL + ', 2 × 4 tube', 'S-1'], mainRail10: [AL + ', 2 × 4 tube', 'S-1'],
    midRail8: ['See cut sheet', 'S-1'], midRail10: ['See cut sheet', 'S-1'], sideRail: ['See cut sheet', 'S-1'],
    endPoleHardware: ['1"-8 × 9" Grade 8 bolt and top lock nut, zinc finish', '5/S-4 (C1)'], midPoleHardware: ['1"-8 × 12" Grade 8 bolt and top lock nut, zinc finish', '5/S-4 (C1)'],
    rackAssyHardware: ['⅜"-16 Grade 5 bolts, lock washers, lock nuts, zinc coated', 'S-1'], sideRailHardware: ['See cut sheet', 'S-1'], spacerKit: ['UHMW spacers, 2 in diameter', '5/S-4'],
    strutMtgKit: ['Grade 5 and Grade 8 bolts, lock nuts, UHMW spacers, zinc coated', '2/S-4 (C3, C4)'], modules: ['By others', 'S-1']
  };
  function sheetBom(m) {
    const lines = m.bom || [], d = m.struct; let s = T(AX, AY + 4, 'BILL OF MATERIALS', { size: 15, weight: 800, fill: BLUE });
    if (!lines.length) return s + T(AX, AY + 40, 'The parts list is not available.', { size: 12 });
    const rich = lines.some(l => l.key), basis = { sheet: 'cut sheet', layout: 'layout', assumed: 'ASSUMED' };
    const cols = [30, 112, 226, 100, 262, 34, 52, 44, 58, 68, 78, 0]; cols[11] = AW - cols.reduce((a, b) => a + b, 0);
    const head = ['No.', 'Category', 'Item', 'Part number', 'Material and finish (SEMS cut sheet)', 'Unit', 'Net qty', 'Waste', 'Order qty', 'Weight, lb', 'Qty from', 'Shown at; remarks'];
    let lbKnown = 0, lbMissing = 0, confirm = 0;
    const shortPost = d && d.postLengthFt != null && m.stockPostFt && d.postLengthFt > m.stockPostFt + 1e-9, ELEC = { bondingClip: 1, groundLug: 1, wireMgmt: 1 }, todo = [];
    const rows = lines.map((l, i) => {
      const pn = PART_NOTES[l.key] || ['—', ''], sems = l.key !== 'modules', noPn = !l.partNumber || l.partNumber === '—', pending = sems && noPn;
      if (sems) { if (l.weightLb > 0) lbKnown += l.weightLb; else lbMissing++; }
      const isPost = /^post\d/.test(l.key || ''), why = [l.qtyBasis === 'assumed' ? 'confirm quantity with SEMS' : '', pending ? 'part number not published' : '', isPost && shortPost ? 'TOO SHORT: S-3 needs ' + n(d.postLengthFt, 1) + ' ft' : ''].filter(Boolean);
      const rem = [pn[1]].concat(why, !sems && noPn ? 'custom module, model not named' : '', ELEC[l.key] ? 'accessory; electrical design by others' : '').filter(Boolean).join('; '); if (l.qtyBasis === 'assumed' || pending) confirm++;
      if (why.length) todo.push([String(i + 1), l.item || '', why.join('; ')]);
      return [String(i + 1), l.category || '', l.item || '', l.partNumber || '—', rich ? pn[0] : '—', l.unit || 'ea', l.baseQty != null ? n(l.baseQty) : '—', l.wastePct ? l.wastePct + '%' : '—', n(l.finalQty), l.weightLb > 0 ? n(l.weightLb) : '—', basis[l.qtyBasis] || '—', rem];
    });
    const size = rows.length > 34 ? 8.5 : 9.5, t1 = table(AX, AY + 24, cols, rows, { title: 'PARTS: SEMS AVANS RACKING, ' + n(m.calc.modules) + ' MODULES, ' + n(m.posts ? m.posts.length : 0) + ' POSTS', head: head, size: size, bold: [8] }); s += t1.svg;
    let y = AY + 24 + t1.h + 14; const half = Math.floor((AW - 16) / 2), put = (x, y0, title, cols2, rows2, o) => { const q = table(x, y0, cols2, rows2, Object.assign({ title: title, size: 9.5 }, o || {})); s += q.svg; return q.h; };
    /* what the count is based on, and what is not a SEMS part */
    const nEnd = m.posts ? m.posts.filter(p => p.type === 'end').length : 0, nPost = m.posts ? m.posts.length : 0, a = Math.round(half * 0.5);
    const h1 = put(AX, y, 'BASIS OF THE COUNT', [a, half - a], [['Modules', n(m.calc.modules) + (m.calc.dcKw ? ' (' + n(m.calc.dcKw, 1) + ' kW DC)' : '')], ['Avans sections', [m.calc.count10 ? n(m.calc.count10) + ' × 10.0' : '', m.calc.count8 ? n(m.calc.count8) + ' × 8.0' : ''].filter(Boolean).join(', ') || '—'], ['Rows', n(m.plan && m.plan.rows ? m.plan.rows.length : 0)],
      ['Posts (see S-2)', n(nPost) + ': ' + n(nPost - nEnd) + ' interior, ' + n(nEnd) + ' row-end'], ['Waste allowance', (m.state.wasteFactor ? m.state.wasteFactor + '%' : 'none') + ' on parts marked in the Waste column'],
      ['Weight of the listed SEMS parts', n(Math.round(lbKnown)) + ' lb' + (lbMissing ? ', not counting ' + lbMissing + ' line' + (lbMissing === 1 ? '' : 's') + ' with no published weight' : '')]], { bold: [1] });
    let fr = [['Foundations are not SEMS parts', 'Supplied and built by the contractor to S-3 and S-4']];
    if (d) {
      const t = d.foundation.type, q = d.pier || d.block;
      fr = t === 'ground-screw' ? [['Each foundation must resist', m.foundationText]] : [['Foundation', n(nPost) + ' × ' + m.foundationText]];
      if ((t === 'concrete-pier' || t === 'ballast') && q) fr.push(['Concrete, f′c = ' + n(d.foundation.concretePsi) + ' psi', n(q.cuYd, 2) + ' cu yd each, ' + n(q.cuYd * nPost, 1) + ' cu yd in all (no waste included)']);
      if (t === 'ballast' && d.block.concrete && d.block.concrete.barsLong) { const c = d.block.concrete; fr.push(['Reinforcing, ASTM A615 Grade 60', 'per block: ' + (2 * c.barsLong.count) + ' ' + c.barsLong.size + ' along, ' + c.barsCross.count + ' ' + c.barsCross.size + ' across; ' + n(nPost) + ' blocks. Bar lengths by the detailer']); }
      if (t === 'ground-screw') fr.push(['Ground screws', n(nPost) + ', a rated product chosen to the reactions on S-4']);
      if (t === 'driven-pile') fr.push(['Driven posts', 'No concrete. Post length includes the embedment on S-3']);
      if (m.stockPostFt) fr.push(['Post length ordered', m.stockPostFt + ' ft stock. ' + (d.postLengthFt == null ? 'Check against the length on S-3' : shortPost ? 'TOO SHORT: S-3 needs ' + n(d.postLengthFt, 1) + ' ft. Order a longer post or change the foundation' : 'Covers the ' + n(d.postLengthFt, 1) + ' ft needed on S-3')]);
      fr.push(['Supplied by', 'The contractor. Not SEMS parts']);
    }
    const h2 = put(AX + half + 16, y, 'FOUNDATION MATERIALS (by the contractor)', [a, half - a], fr, { bold: [1] });
    /* every line that must be settled before an order is placed */
    if (!d || !d.pier || d.pier.ok) {} else todo.push(['—', 'Foundation', 'NOT ADEQUATE on S-3: do not order until the foundation is resolved']);
    const h3 = todo.length ? put(AX + half + 16, y + h2 + 12, 'SETTLE BEFORE ORDERING (' + todo.length + ')', [40, Math.round(half * 0.36), half - 40 - Math.round(half * 0.36)], todo, { head: ['Line', 'Item', 'What is open'] }) + 12 : 0;
    y += Math.max(h1, h2 + h3) + 22;
    s += T(AX, y, 'NOTES', { size: 11, weight: 800, fill: BLUE });
    ['Order SEMS parts by part number. ' + (todo.length ? 'The ' + todo.length + ' line' + (todo.length === 1 ? '' : 's') + ' in SETTLE BEFORE ORDERING must be resolved first: part numbers and quantities with SEMS, lengths and the foundation with the engineer.' : 'No line on this sheet is waiting on a part number, quantity or length.'),
      '"Qty from": cut sheet = the quantity per kit printed on the SEMS cut sheet; layout = counted from this layout (one journal kit, brace, brace mount and strut kit per post); ASSUMED = no published rule.',
      'Material and finish are as printed on the SEMS cut sheets. "See cut sheet" means that sheet was not read for this table. The W6x9 post is listed as mill finish: the engineer shall specify its corrosion protection.',
      'Modules are listed for quantity only and are supplied by others. Bonding clips, grounding lugs and wire clips are racking accessories listed for quantity only: wiring, grounding conductors and all electrical design are by others and are not part of this set.',
      'Weights are of the listed SEMS parts where SEMS publishes one; a line with a dash is not in the total. The dead load used in the calculation is given on C-3.',
      'Quantities follow the layout on S-1 and S-2. If the layout changes, this sheet is recalculated; do not order from a superseded issue.'
    ].forEach((x, i) => { wrap(x, AW - 30, 10).forEach((q, k) => { y += 14; s += (k ? '' : T(AX, y, (i + 1) + '.', { size: 10, weight: 700 })) + T(AX + 18, y, q, { size: 10 }); }); y += 3; });
    return s;
  }

  /* ───────── C-1 … calculations, as many sheets as the steps need ───────── */
  function calcPages(m) {
    const d = m.struct, head = pg => T(AX, AY + 4, 'STRUCTURAL CALCULATION, STEP BY STEP' + (pg ? ', CONTINUED' : ''), { size: 15, weight: 800, fill: BLUE });
    if (!d) return [head(0) + T(AX, AY + 40, 'Add at least one section to run the calculation.', { size: 12 })];
    const cw = Math.floor((AW - 16) / 2), cols = [26, Math.round(cw * 0.25), Math.round(cw * 0.25), Math.round(cw * 0.22), Math.round(cw * 0.12)]; cols.push(cw - cols.reduce((a, b) => a + b, 0));
    const short = id => { const r = d.register.find(x => x.id === id); return r ? r.cite.replace(/ \(.*$/, '').replace('Section ', '§').replace('Sections ', '§').replace('Figure ', 'Fig. ').replace('Table ', 'Tbl. ').replace('Commentary ', '').replace(/, combination .*$/, '').replace(/^Statics of a simply supported beam.*$/, 'Beam statics').replace(/^Statics of a rigid footing.*$/, 'Footing statics').replace(/^Statics of a cantilever$/, 'Cantilever statics').replace(/^Statics of the brace triangle$/, 'Brace statics').replace(/^Adopted building codes.*$/, 'Adopted code').replace('AISC Steel Construction Manual, 15th ed.,', 'AISC Manual 15th ed.').replace(/, Tbl\. 15\.4-2.*$/, '') : ''; };
    const refNo = id => { const q = d.register.find(z => z.id === id); return q ? q.ref : null; };
    const groups = []; d.steps.forEach(x => { let g = groups.find(q => q.name === x.group); if (!g) groups.push(g = { name: x.group, rows: [] }); g.rows.push([String(x.n || d.steps.indexOf(x) + 1), x.title, x.formula, x.sub, (typeof x.value === 'number' ? n(x.value, 2) : x.value) + (x.unit ? ' ' + x.unit : ''), (x.cite && refNo(x.cite) ? '[' + refNo(x.cite) + '] ' : '') + short(x.cite)]); });
    const HEAD = ['No.', 'Step', 'Formula', 'Numbers', 'Result', 'Reference (see C-1)'], top = AY + 22, limit = AY + AH - 4, FOOT = 96;
    const pages = []; let s = '', ys = [top, top], col = 0;
    let gNow = null;
    const draw = (c, y, rows, title) => table(AX + c * (cw + 16), y, gNow && gNow.cols ? gNow.cols : cols, rows, { title: title, head: gNow && gNow.head ? gNow.head : HEAD, size: 8.5, bold: gNow && gNow.cols ? [0] : [0, 4] });
    const newPage = () => { pages.push({ svg: s, ys: ys.slice() }); s = ''; ys = [top, top]; col = 0; };
    /* a group goes whole into the current column, else the next column, else it is split row by row across columns and sheets */
    /* after the steps: every note and warning the calculation raised, in full, and what is not checked */
    if ((d.warnings || []).length) groups.push({ name: 'Notes and warnings from the calculation', cols: [26, cw - 26], head: ['No.', 'Note'], rows: d.warnings.map((w, i) => ['N' + (i + 1), w]) });
    if (ST && ST.NOT_CHECKED) groups.push({ name: 'Not checked by this calculation', cols: [26, cw - 26], head: ['No.', 'Item for the engineer of record'], rows: ST.NOT_CHECKED.map((w, i) => ['X' + (i + 1), w]) });
    groups.forEach(g => {
      gNow = g; let rows = g.rows, title = g.name.toUpperCase(), guard = 0;
      while (rows.length && guard++ < 60) {
        if (ys[col] + draw(col, ys[col], rows, title).h <= limit) { const t = draw(col, ys[col], rows, title); s += t.svg; ys[col] += t.h + 8; rows = []; break; }
        if (ys[col] === top || rows.length > 3) {             /* fill what fits here, carry the rest */
          let k = rows.length - 1; while (k > 0 && ys[col] + draw(col, ys[col], rows.slice(0, k), title).h > limit) k--;
          if (k > 0 && (k >= 2 || ys[col] === top)) { const t = draw(col, ys[col], rows.slice(0, k), title); s += t.svg; ys[col] += t.h + 8; rows = rows.slice(k); if (title.indexOf('(CONTINUED)') < 0) title += ' (CONTINUED)'; }
        }
        if (col === 0) col = 1; else newPage();
      }
    });
    /* closing statement, in the column where the tables ended */
    { const un = d.unverified.length, msg = (un ? un + ' of ' + d.register.length + ' code references used here are not yet verified against the published standard. They are listed with their citations on C-1. ' : 'All code references used here are marked verified. ') + (ST ? ST.statement(d) : '');
      const ls = wrap(msg, (cw - 20) * 0.84, 9.5), bh = ls.length * 13 + 14;
      if (ys[col] + bh > limit) { if (col === 0) col = 1; else newPage(); }
      const bx = AX + col * (cw + 16); s += R(bx, ys[col], cw, bh, { stroke: RED, w: 1.2 }); ls.forEach((q, i) => { s += T(bx + 10, ys[col] + 17 + i * 13, q, { size: 9.5, weight: 700, fill: RED }); }); ys[col] += bh + 8; }
    pages.push({ svg: s });
    return pages.map((p, i) => head(i) + p.svg);
  }

  /* ───────── C-1 … calculation summary and code value trace ─────────
     Left: every check with its demand, capacity and use, and the numbers of the code references it rests on.
     Right (and on following sheets if needed): every code reference used, the value taken from it, whether an
     engineer has checked it, what it was compared with, and the calculation steps that use it. */
  function summaryPages(m) {
    const d = m.struct, head = pg => T(AX, AY + 4, 'CALCULATION SUMMARY AND CODE VALUE TRACE' + (pg ? ', CONTINUED' : ''), { size: 15, weight: 800, fill: BLUE });
    if (!d || !ST || !ST.summary) return [head(0) + T(AX, AY + 40, 'Add at least one section to run the calculation.', { size: 12 })];
    const top = AY + 22, limit = AY + AH - 4, lw = Math.round(AW * 0.47), rx = AX + lw + 16, rw = AW - lw - 16, pages = [];
    const refNo = id => { const q = d.register.find(z => z.id === id); return q ? q.ref : null; };
    /* left column, first sheet */
    let s = '', y = top;
    const c1 = [Math.round(lw * 0.26), Math.round(lw * 0.23), Math.round(lw * 0.19), Math.round(lw * 0.07), Math.round(lw * 0.14)]; c1.push(lw - c1.reduce((a, b) => a + b, 0));
    const sum = ST.summary(d).map(x => [x.check, x.demand || '—', x.capacity || '—', x.use == null ? '—' : pct(x.use), x.result === 'pass' ? 'OK' : x.result === 'fail' ? 'NOT ADEQUATE' : 'not judged', x.references.map(refNo).filter(Boolean).map(k => '[' + k + ']').join(' ')]);
    let t = table(AX, y, c1, sum, { title: 'SUMMARY OF CHECKS · ONE INTERIOR POST · ALLOWABLE STRESS DESIGN', head: ['Check', 'Demand', 'Capacity', 'Use', 'Result', 'References'], size: 8.5, bold: [3, 4] }); s += t.svg; y += t.h + 10;
    const a = Math.round(lw * 0.3);
    t = table(AX, y, [a, lw - a], [
      ['Design wind speed · exposure', d.V + ' mph (3-second gust) · ' + (d.input.exposureCat || 'C')], ['Velocity pressure qh', n(d.qh, 2) + ' psf'],
      ['Ground snow · on the array', n(d.input.snowLoad || 0) + ' psf · ' + n(d.loads.snowPsf, 1) + ' psf'], ['Seismic SDS', d.seismic.sds ? n(d.seismic.sds, 2) + ' g' : 'not entered: seismic load not included'],
      ['Design forces on an interior post', n(d.comb.down) + ' lb down · ' + n(d.comb.uplift) + ' lb net uplift · ' + n(d.comb.lateral) + ' lb lateral · ' + n(d.comb.moment) + ' lb-ft at grade'],
      ['Foundation as designed', m.foundationText || d.foundation.label], ['Post', d.post.name],
      ['Risk category · tilt · low edge', (d.input.riskCategory || 'II') + ' · ' + m.state.tiltAngle + '° · ' + ftin(m.state.groundClearance)],
      ['Soil class · bearing · lateral · frost', (d.soil.cls || '—') + ' · ' + n(d.soil.bearingPsf) + ' psf · ' + n(d.soil.lateralPsfPerFt) + ' psf/ft · ' + n(d.input.frostDepth || 0) + ' in'],
      ['Calculation revision', (ST.CALC_REVISION || '—') + '. A change of revision cancels every earlier engineer sign-off.'],
      ['Adopted code', d.code.label + (d.code.matches ? '' : ' (references ASCE ' + d.code.asce + '; calculated with ASCE 7-16 tables)')]], { title: 'DESIGN BASIS', size: 8.5, bold: [1] }); s += t.svg; y += t.h + 10;
    t = table(AX, y, [a, lw - a], [
      ['Numbers in brackets', 'Each [n] is a code reference in the table at right. Every step on the calculation sheets carries the same number, so any result on this set can be followed back to the cited value it rests on.'],
      ['Engineer check', 'Only a licensed engineer who has compared the value with the published standard makes a reference "verified". ' + (d.unverified.length ? d.unverified.length + ' of ' + d.register.length + ' references used here are not verified, so the set is PRELIMINARY.' : 'All references used here are verified.')],
      ['Compared with', 'A desk comparison made when the software was written. It records the source read and is not an engineer\'s check.'],
      ['Not checked in this set', (ST.NOT_CHECKED || []).join('; ') + '.']], { title: 'HOW TO READ THIS SHEET', size: 8.5, bold: [0] }); s += t.svg; y += t.h + 10;
    if (y + 46 <= limit) { s += R(AX, y, lw, 40, { stroke: RED, w: 1.2 }); wrap(ST.statement(d), (lw - 20) * 0.84, 9.5).slice(0, 2).forEach((q, i) => { s += T(AX + 10, y + 16 + i * 13, q, { size: 9.5, weight: 700, fill: RED }); }); }
    /* the trace table, flowing down the right column and then across further sheets */
    const HEAD = ['Ref', 'Code reference', 'Value or rule used', 'Engineer check', 'Compared with', 'Steps'];
    const cols = w => { const c = [30, Math.round(w * 0.17), Math.round(w * 0.3), Math.round(w * 0.1), Math.round(w * 0.31)]; c.push(w - c.reduce((x, z) => x + z, 0)); return c; };
    const steps = list => { if (!list || !list.length) return '—'; const out = []; let i = 0; while (i < list.length) { let j = i; while (j + 1 < list.length && list[j + 1] === list[j] + 1) j++; out.push(j > i ? list[i] + '–' + list[j] : String(list[i])); i = j + 1; } return out.join(', '); };
    let rows = d.register.map(x => ['[' + x.ref + ']', x.cite, x.title + ': ' + x.text + (x.note ? ' NOTE: ' + x.note : ''),
      x.status === 'verified' ? 'Verified' + (x.verifiedBy ? ': ' + x.verifiedBy + (x.verifiedOn ? ', ' + x.verifiedOn : '') : '') : 'Not verified',
      ST.comparisonText(x.comparison) + (x.comparison && x.comparison.source ? '. ' + x.comparison.source.replace(/\.$/, '') + '.' : '') + (x.comparison && x.comparison.note ? ' Note: ' + x.comparison.note : ''), steps(x.usedIn)]);
    const slots = [{ x: rx, w: rw }]; let slot = 0, guard = 0, title = 'CODE VALUES USED, AND WHERE EACH ONE COMES FROM';
    while (rows.length && guard++ < 40) {
      const k0 = slots[slot], c = cols(k0.w); let k = rows.length;
      while (k > 1 && top + table(k0.x, top, c, rows.slice(0, k), { title: title, head: HEAD, size: 8 }).h > limit) k--;
      t = table(k0.x, top, c, rows.slice(0, k), { title: title, head: HEAD, size: 8, bold: [0] }); s += t.svg; rows = rows.slice(k);
      if (rows.length) { if (title.indexOf('CONTINUED') < 0) title += ' (CONTINUED)'; slot++; if (slot >= slots.length) { pages.push(s); s = ''; const hw = Math.floor((AW - 16) / 2); slots.length = 0; slots.push({ x: AX, w: hw }, { x: AX + hw + 16, w: hw }); slot = 0; } }
    }
    pages.push(s);
    return pages.map((p, i) => head(i) + p);
  }

  /* The set: fixed sheets, plus as many stake-out and calculation sheets as the design needs. */
  function build(model) {
    const m = Object.assign({}, model);
    if (!m.plan || !m.plan.rows || !m.plan.rows.length) return [];
    m.posts = posts(m.plan);
    const list = [], add = (id, title, fn, note) => list.push({ id: id, title: title, fn: fn, note: note });
    add('G-1', 'Cover sheet', sheetCover);
    add('G-2', 'General notes', sheetNotes);
    add('G-3', 'Design data', sheetData);
    add('S-1', 'Array plan', sheetPlan, 'Posts shown red. Dashed outline is the rail frame; shaded area is the modules.');
    add('S-2', 'Foundation plan and stake-out', sheetFoundation, (m.struct && (m.struct.block || (m.struct.pier && m.struct.pier.diaIn)) ? 'Foundations drawn to scale. ' : 'Post positions only; the foundation is not drawn. ') + 'Square marks are row-end posts, round marks are interior posts.');
    const stake = stakePages(m); stake.forEach((body, i) => add('S-2.' + (i + 1), 'Stake-out schedule, continued', () => body));
    add('S-3', 'Section and foundation checks', sheetSection, 'Drawn to scale from the design values. Red arrows at the pivot are the design forces on one interior post; see DESIGN LOADS.');
    add('S-4', 'Details', sheetDetails, 'Each view is drawn to the scale under its title.');
    add('S-5', 'Bill of materials', sheetBom);
    const sumP = summaryPages(m); sumP.forEach((body, i) => add('C-' + (i + 1), 'Calculation summary and code value trace' + (sumP.length > 1 ? ' (' + (i + 1) + ' of ' + sumP.length + ')' : ''), () => body, 'Numbers in brackets tie each check and each calculation step to the code reference it uses.'));
    const calc = calcPages(m); calc.forEach((body, i) => add('C-' + (sumP.length + i + 1), 'Structural calculation, step by step' + (calc.length > 1 ? ' (' + (i + 1) + ' of ' + calc.length + ')' : ''), () => body));
    m.sheetList = list.map(x => ({ id: x.id, title: x.title }));
    return list.map((x, i) => { m._index = (i + 1) + ' of ' + list.length; m._scale = 'NONE'; const body = x.fn(m); return { id: x.id, title: x.title, scale: m._scale, svg: frame(m, x.id, x.title, body, x.note) }; });
  }
  return { build: build, ftin: ftin, posts: posts, fitScale: fitScale, generalNotes: generalNotes, W: W, H: H, FULL_SIZE_IN: [34, 22] };
});
