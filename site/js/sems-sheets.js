/* SEMS engineering sheets · a dimensioned drawing set generated from the design.
   build(model) is pure (no page access) and returns [{ id, title, svg }], one 17 x 11 in sheet each:
     G-1 design data · S-1 array plan · S-2 section and foundation · S-3 calculations · E-1 single-line diagram
   Every number on a sheet comes from the engine (geometry), the structural module (loads, foundation)
   or electrical() below. Sheets are stamped PRELIMINARY while any code value used is unverified. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.SEMSSheets = factory();
})(typeof self !== 'undefined' ? self : this, function () {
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
  const T = (x, y, s, o) => { o = o || {}; return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" font-size="' + (o.size || 11) + '"' + (o.weight ? ' font-weight="' + o.weight + '"' : '') + (o.anchor ? ' text-anchor="' + o.anchor + '"' : '') + ' fill="' + (o.fill || INK) + '"' + (o.rot ? ' transform="rotate(' + o.rot + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ')"' : '') + '>' + esc(s) + '</text>'; };
  const L = (x1, y1, x2, y2, o) => { o = o || {}; return '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="' + (o.stroke || INK) + '" stroke-width="' + (o.w || 1) + '"' + (o.dash ? ' stroke-dasharray="' + o.dash + '"' : '') + '/>'; };
  const R = (x, y, w, h, o) => { o = o || {}; return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(0, w).toFixed(1) + '" height="' + Math.max(0, h).toFixed(1) + '" fill="' + (o.fill || 'none') + '" stroke="' + (o.stroke || INK) + '" stroke-width="' + (o.w == null ? 1 : o.w) + '"' + (o.dash ? ' stroke-dasharray="' + o.dash + '"' : '') + '/>'; };
  const tick = (x, y) => L(x - 4, y + 4, x + 4, y - 4, { w: 1.4 });
  /* horizontal dimension: witness lines from yFrom down/up to the dimension line at y */
  function dimH(x1, x2, y, label, o) {
    o = o || {}; let s = L(x1, y, x2, y, { w: 0.8 }) + tick(x1, y) + tick(x2, y);
    if (o.from != null) s += L(x1, o.from, x1, y + (y > o.from ? 6 : -6), { w: 0.5, stroke: SOFT }) + L(x2, o.from2 == null ? o.from : o.from2, x2, y + (y > o.from ? 6 : -6), { w: 0.5, stroke: SOFT });
    return s + T((x1 + x2) / 2, y - 5, label, { size: o.size || 11, anchor: 'middle', weight: 600 });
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
        const bad = /NOT ADEQUATE|overstressed|not verified|PRELIMINARY/i.test(cells[i] || '');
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
  function scaleBar(x, y, pxPerIn) {
    const targetFt = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find(f => f * 12 * pxPerIn >= 90) || 500, w = targetFt * 12 * pxPerIn;
    return R(x, y, w / 2, 6, { fill: INK }) + R(x + w / 2, y, w / 2, 6) + T(x, y - 4, '0', { size: 9, anchor: 'middle' }) + T(x + w / 2, y - 4, n(targetFt / 2, 1), { size: 9, anchor: 'middle' }) + T(x + w, y - 4, targetFt + ' ft', { size: 9, anchor: 'middle' }) +
      T(x, y + 20, 'Scale on a 17 × 11 in print: 1 in = ' + n(96 / pxPerIn / 12, 1) + ' ft', { size: 9, fill: SOFT });
  }

  /* ───────── electrical summary (single-line diagram numbers) ───────── */
  const STD_OCPD = [15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 110, 125, 150, 175, 200, 225, 250, 300, 350, 400, 450, 500, 600, 700, 800, 1000, 1200, 1600, 2000, 2500, 3000, 4000, 5000, 6000];
  const nextOcpd = a => STD_OCPD.find(x => x >= a - 1e-9) || null;
  function electrical(e) {
    const notes = String(e.inverterNotes || ''), single = e.service === 'single' || (e.service !== 'three' && /single-phase|Residential string|Microinverter/i.test(notes) && !/3-phase/i.test(notes));
    let volts, assumed = false;
    if (single) volts = 240; else if (/208/.test(notes)) volts = 208; else if (/480/.test(notes)) volts = 480; else { volts = 480; assumed = true; }
    const each = e.inverterAcKw * 1000 / (single ? volts : Math.sqrt(3) * volts), cont = each * 1.25, count = e.inverterCount, total = each * count, totalCont = total * 1.25;
    return {
      phases: single ? 1 : 3, volts: volts, voltsAssumed: assumed, service: single ? '120/240 V single-phase' : volts + ' V three-phase',
      ampsEach: each, contEach: cont, ocpdEach: nextOcpd(cont), ampsTotal: total, contTotal: totalCont, ocpdMain: nextOcpd(totalCont),
      dcKw: e.dcKw, acKw: e.inverterAcKw * count, dcAc: e.inverterAcKw * count > 0 ? e.dcKw / (e.inverterAcKw * count) : 0,
      modules: e.modules, modulesPerInverter: count > 0 ? e.modules / count : 0, count: count, optimizers: e.optimizers || 0
    };
  }

  /* ───────── sheet frame and title block ───────── */
  function frame(m, id, title, body, note) {
    const x = W - M - TB, p = m.project || {}, prelim = !m.struct || m.struct.preliminary;
    let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" font-family="' + FONT + '" role="img" aria-label="' + esc(id + ' ' + title) + '">';
    s += R(0, 0, W, H, { fill: '#fff', stroke: 'none' }) + R(M, M, W - 2 * M, H - 2 * M, { w: 2 }) + L(x, M, x, H - M, { w: 1.5 });
    s += body;
    let y = M + 14;
    s += T(x + 14, y + 22, 'SEMS', { size: 26, weight: 800, fill: BLUE }) + T(x + 14, y + 40, 'Avans fixed-tilt ground mount', { size: 10, fill: SOFT }); y += 56;
    const cell = (label, value, h) => { let c = L(x, y, W - M, y, { w: 0.6 }) + T(x + 14, y + 13, label, { size: 8, fill: SOFT }); wrap(value || '—', TB - 28, 11).slice(0, 3).forEach((t, i) => { c += T(x + 14, y + 28 + i * 13, t, { size: 11, weight: 600 }); }); y += h; return c; };
    s += cell('PROJECT', p.name, 62) + cell('CUSTOMER', p.customer, 48) + cell('SITE', [p.site, p.address].filter(Boolean).join(' · '), 62) + cell('JOB NUMBER', p.job, 36) + cell('PREPARED BY', p.by, 36) + cell('DATE', p.date, 36);
    s += L(x, y, W - M, y, { w: 0.6 });
    s += R(x + 14, y + 14, TB - 28, 92, { stroke: RED, w: 2 });
    (prelim ? ['PRELIMINARY', 'NOT FOR CONSTRUCTION', 'OR PERMIT'] : ['FOR REVIEW AND SEAL', 'BY THE ENGINEER', 'OF RECORD']).forEach((t, i) => { s += T(x + TB / 2, y + 34 + i * 15, t, { size: 12, weight: 800, fill: RED, anchor: 'middle' }); });
    wrap(prelim ? 'Code values not yet verified against the published standards.' : 'Not valid without a seal.', TB - 60, 9).forEach((t, i) => { s += T(x + TB / 2, y + 84 + i * 11, t, { size: 9, fill: RED, anchor: 'middle' }); });
    y += 120;
    s += R(x + 14, y, TB - 28, 150, { dash: '4 3', stroke: SOFT, w: 0.8 }) + T(x + TB / 2, y + 78, 'ENGINEER\'S SEAL', { size: 10, fill: '#9ca3af', anchor: 'middle' });
    if (note) wrap(note, TB - 28, 9).forEach((t, i) => { s += T(x + 14, y + 172 + i * 11, t, { size: 9, fill: SOFT }); });
    const by = H - M - 118;
    s += L(x, by, W - M, by, { w: 1 }) + T(x + 14, by + 16, 'SHEET TITLE', { size: 8, fill: SOFT });
    wrap(title, TB - 28, 14).slice(0, 2).forEach((t, i) => { s += T(x + 14, by + 36 + i * 16, t, { size: 14, weight: 700 }); });
    s += L(x, by + 62, W - M, by + 62, { w: 0.6 }) + T(x + 14, by + 76, 'SHEET', { size: 8, fill: SOFT }) + T(x + 14, by + 108, id, { size: 30, weight: 800, fill: BLUE }) + T(W - M - 14, by + 108, (m._index || '') , { size: 10, fill: SOFT, anchor: 'end' });
    return s + '</svg>';
  }

  /* ───────── G-1 design data ───────── */
  function sheetData(m) {
    const st = m.state, d = m.struct, c = m.calc, pl = m.plan, sh = m.shade, e = m.elec; let s = '';
    const colW = Math.floor((AW - 28) / 3), xs = [AX, AX + colW + 14, AX + 2 * (colW + 14)], ys = [AY, AY, AY];
    const put = (col, title, rows, o) => { const t = table(xs[col], ys[col], [Math.round(colW * 0.46), colW - Math.round(colW * 0.46)], rows, Object.assign({ title: title, bold: [1] }, o || {})); s += t.svg; ys[col] += t.h + 12; };
    put(0, 'SYSTEM', [
      ['Modules', n(c.modules) + ' × ' + (m.panel.name || '') + ' (' + n(st.panelWattage) + ' W)'],
      ['DC rating', n(c.dcKw, 2) + ' kW'], ['AC rating', e ? n(e.acKw, 1) + ' kW · DC/AC ' + n(e.dcAc, 2) : '—'],
      ['Inverters', c.inverterCount + ' × ' + c.inverterModel], ['Optimizers', c.optimizers ? n(c.optimizers) : 'none'],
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
        ['Soil unit weight · friction angle', n(d.soil.unitWeightPcf) + ' pcf · ' + n(d.soil.frictionDeg) + '°']]);
      const f = d.foundation, rows = [['Type', f.label], ['As designed', m.foundationText]];
      if (d.pier) rows.push(['Result', d.pier.ok ? 'Adequate; governed by ' + d.pier.governs : 'NOT ADEQUATE (' + d.pier.governs + ')'], ['Use of capacity', 'lateral ' + pct(d.pier.uLateral) + ' · uplift ' + pct(d.pier.uUplift) + ' · bearing ' + pct(d.pier.uBearing)]);
      if (f.type === 'concrete-pier') rows.push(['Concrete', n(f.concretePsi) + ' psi at 28 days · ' + n(d.pier.cuYd, 2) + ' cu yd per pier · ' + n(d.pier.cuYd * pl.postCount, 1) + ' cu yd total'], ['Top of pier above grade', ftin(f.projectionIn)]);
      rows.push(['Post', d.post.name + ' · bending ' + pct(d.post.u) + (d.post.ok ? '' : ' overstressed')]);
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
    if (e) put(2, 'ELECTRICAL', [['Service', e.service + (e.voltsAssumed ? ' (assumed)' : '')], ['Output current per inverter', n(e.ampsEach, 1) + ' A'], ['Total output current', n(e.ampsTotal, 1) + ' A'], ['Smallest breaker: inverter · combined', (e.ocpdEach || '—') + ' A · ' + (e.ocpdMain || '—') + ' A']]);
    put(2, 'SHEET INDEX', m.sheetList.map(x => [x.id, x.title]), { bold: [0] });
    put(2, 'NOTES', [
      ['1', 'Dimensions are to rail ends and post centres. Posts stand 3 in beyond the frame at each row end and midway in the 6 in gap between frames.'],
      ['2', 'Loads and foundation sizes are from the SEMS structural calculation, sheet S-3. Wind along the row, torsion, connections, corrosion, seismic and deflection are not checked.'],
      ['3', 'Soil values are presumptive unless a geotechnical report is on file. Confirm on site before construction.'],
      ['4', 'Electrical values are a summary for coordination. Conductor, grounding and protection design is by the electrical engineer.'],
      ['5', 'This set is produced by the SEMS Array Configurator as an aid to a licensed Professional Engineer and is not valid for permit without a seal.']], { bold: [] });
    return s;
  }

  /* ───────── S-1 array plan ───────── */
  function sheetPlan(m) {
    const pl = m.plan, st = m.state; let s = '';
    const schedRows = pl.rows.slice(0, 14).map((r, i) => [String(i + 1), r.sections.map(x => x.type === '10' ? '10.0' : '8.0').join(' '), n(r.modules), n(r.postsIn.length), ftin(r.widthIn), ftin(r.yIn)]);
    if (pl.rows.length > 14) schedRows.push(['…', (pl.rows.length - 14) + ' more rows, same pattern', '', '', '', '']);
    const schedCols = [44, 300, 80, 70, 110, 130], schedHead = ['Row', 'Sections, west to east', 'Modules', 'Posts', 'Post to post', 'Front edge from row 1'];
    const wideRow = pl.rows.reduce((a, b) => (b.widthIn > a.widthIn ? b : a), pl.rows[0]);
    const stn = wideRow.postsIn.slice(0, 24), per = Math.ceil(stn.length / 2), stnRows = [];
    for (let k = 0; k < per; k++) stnRows.push([String(k + 1), ftin(stn[k]), k + per < stn.length ? String(k + per + 1) : '', k + per < stn.length ? ftin(stn[k + per]) : '']);
    const stnCols = [50, 100, 50, 100], stnHead = ['Post', 'From west post', 'Post', 'From west post'];
    const tblH = Math.max(table(0, 0, schedCols, schedRows, { title: 'x', head: schedHead, size: 10 }).h, table(0, 0, stnCols, stnRows, { title: 'x', head: stnHead, size: 10 }).h);
    const schedY = AY + AH - tblH, dw = AW - 190, dh = schedY - AY - 190;
    const sc = Math.min(dw / pl.widthIn, dh / pl.depthIn), ox = AX + 90 + (dw - pl.widthIn * sc) / 2, oy = AY + 80 + (dh - pl.depthIn * sc) / 2;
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
      if (i === 0 || (i + 1) % labelEvery === 0) s += T(X(0) - 10, Y(r.yIn + r.depthIn / 2) + 4, String(i + 1), { size: 10, anchor: 'end', fill: SOFT });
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
    s += T(X(0), Y(pl.depthIn) + 36, n(pl.moduleCount) + ' modules · ' + n(pl.sectionCount) + ' sections · ' + n(pl.postCount) + ' posts (red) · footprint ' + n(pl.footprintSqFt) + ' sq ft (' + n(pl.acres, 2) + ' acres)', { size: 10, fill: SOFT });
    s += northArrow(AX + 34, AY + 40) + scaleBar(AX + 10, schedY - 44, sc);
    s += T(AX, AY + 4, 'ARRAY PLAN', { size: 15, weight: 800, fill: BLUE });
    s += table(AX, schedY, schedCols, schedRows, { title: 'ROW SCHEDULE', head: schedHead, size: 10 }).svg;
    s += table(AX + 754, schedY, stnCols, stnRows, { title: 'POST STATIONS, ROW ' + (pl.rows.indexOf(wideRow) + 1) + (wideRow.postsIn.length > 24 ? ' (first 24)' : ''), head: stnHead, size: 10 }).svg;
    return s;
  }

  /* ───────── S-2 section and foundation ───────── */
  function sheetSection(m) {
    const st = m.state, pl = m.plan, d = m.struct; let s = '';
    const tilt = st.tiltAngle * Math.PI / 180, slope = pl.tableSlopeIn, clr = +st.groundClearance, top = clr + pl.tableRiseIn, piv = clr + pl.tableRiseIn / 2, depthOnGround = pl.tableDepthIn;
    const calc = d && d.pier, isPier = d && d.foundation.type === 'concrete-pier', embed = calc ? d.pier.depthFt * 12 : 48, wIn = calc ? d.pier.widthFt * 12 : 30, proj = d ? d.foundation.projectionIn : 0;
    const dw = 740, dh = (m.shade && pl.rows.length > 1 ? AH - 420 : AH - 200), sc = Math.min(dw / (depthOnGround + 150), dh / (top + embed + 40));
    const gx = AX + 150, gy = AY + 60 + top * sc + 20;                  /* ground line; x of the low edge */
    const X = v => gx + v * sc, Y = v => gy - v * sc, px = depthOnGround / 2;
    s += T(AX, AY + 4, 'SECTION THROUGH A TABLE, LOOKING ' + (m.shade && m.shade.hemisphere === 'south' ? 'EAST' : 'WEST'), { size: 15, weight: 800, fill: BLUE });
    s += L(AX + 30, gy, AX + dw + 60, gy, { w: 1.4 });
    for (let k = 0; k < 28; k++) { const hx = AX + 36 + k * (dw + 20) / 28; s += L(hx, gy, hx - 8, gy + 8, { w: 0.5, stroke: SOFT }); }
    /* foundation */
    if (d && d.foundation.type === 'ballast') s += R(X(px) - 30 * sc, Y(18), 60 * sc, 18 * sc, { fill: '#e5e7eb', w: 1 }) + T(X(px) + 34 * sc + 6, Y(6), 'ballast block, ' + n(d.required.ballastLb) + ' lb min.', { size: 10 });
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
    /* diagonal brace, schematic */
    const bu = 45 * 0.7, bxp = px + bu * Math.cos(tilt), byp = piv + bu * Math.sin(tilt);
    s += L(X(px), Y(piv - 45 * 0.72), X(bxp), Y(byp), { w: 1.4, stroke: SOFT }) + T(X(bxp) + 8, Y(byp - 14), 'diagonal brace (schematic)', { size: 9, fill: SOFT });
    /* dimensions */
    s += dimV(ax - 26, gy, ay, ftin(clr), { from: ax, size: 10 });
    s += dimV(bx + 40, gy, by, ftin(top) + ' top edge', { from: bx });
    s += dimV(X(px) + 62, gy, Y(piv), ftin(piv) + ' pivot', { from: X(px), size: 10 });
    s += dimH(ax, bx, gy + (calc || (d && d.foundation.type === 'ground-screw') ? 0 : 0) - top * sc - 46, ftin(depthOnGround) + ' on the ground', { from: ay, from2: by });
    const ux = -Math.sin(tilt) * 30, uy = -Math.cos(tilt) * 30;
    s += L(ax + ux, ay + uy, bx + ux, by + uy, { w: 0.8 }) + tick(ax + ux, ay + uy) + tick(bx + ux, by + uy) + T(ax + (bx - ax) * 0.24 + ux * 1.35, ay + (by - ay) * 0.24 + uy * 1.35, ftin(slope) + ' along the slope', { size: 11, weight: 600, anchor: 'middle', rot: -st.tiltAngle });
    s += '<path d="M' + (ax + 60).toFixed(1) + ' ' + ay.toFixed(1) + ' A60 60 0 0 0 ' + (ax + 60 * Math.cos(tilt)).toFixed(1) + ' ' + (ay - 60 * Math.sin(tilt)).toFixed(1) + '" fill="none" stroke="' + INK + '" stroke-width="0.8"/>' + L(ax, ay, ax + 78, ay, { w: 0.5, dash: '3 2' }) + T(ax + 68, ay - 12, st.tiltAngle + '°', { size: 12, weight: 700 });
    if (calc) {
      s += dimV(X(px) - wIn / 2 * sc - 30, gy, Y(-embed), d.pier.depthFt + ' ft ' + (isPier ? 'pier depth' : 'embedment'), { from: X(px) - wIn / 2 * sc });
      if (isPier) { s += dimH(X(px) - wIn / 2 * sc, X(px) + wIn / 2 * sc, Y(-embed) + 26, d.pier.diaIn + ' in dia', { from: Y(-embed), size: 10 }); if (proj > 0) s += T(X(px) + wIn / 2 * sc + 8, Y(proj) + 4, ftin(proj) + ' above grade', { size: 9, fill: SOFT }); }
      if (d.input.frostDepth > 0 && d.input.frostDepth < embed) s += L(X(px) - wIn * sc - 50, Y(-d.input.frostDepth), X(px) + wIn * sc + 110, Y(-d.input.frostDepth), { w: 0.6, dash: '6 3', stroke: SOFT }) + T(X(px) + wIn * sc + 114, Y(-d.input.frostDepth) + 3, 'frost depth ' + n(d.input.frostDepth) + ' in', { size: 9, fill: SOFT });
      if (d.postLengthFt != null) s += T(X(px) + 10, Y(postBottom) - 6, d.post.name + ' post, ' + n(d.postLengthFt, 1) + ' ft long', { size: 10, weight: 600 });
    }
    /* design forces at the post, drawn as arrows */
    if (d) {
      const fx = X(px), fy = Y(piv), arrow = (x1, y1, x2, y2) => { const a = Math.atan2(y2 - y1, x2 - x1); return L(x1, y1, x2, y2, { w: 1.6, stroke: RED }) + '<polygon points="' + [x2, y2, x2 - 9 * Math.cos(a - 0.4), y2 - 9 * Math.sin(a - 0.4), x2 - 9 * Math.cos(a + 0.4), y2 - 9 * Math.sin(a + 0.4)].map(v => v.toFixed(1)).join(' ') + '" fill="' + RED + '"/>'; };
      s += arrow(fx - 96, fy, fx - 40, fy) + T(fx - 100, fy + 4, 'H = ' + n(d.comb.lateral) + ' lb', { size: 10, fill: RED, anchor: 'end', weight: 600 });
      s += arrow(fx + 22, fy - 30, fx + 22, fy - 80) + T(fx + 30, fy - 70, 'uplift ' + n(d.comb.uplift) + ' lb', { size: 10, fill: RED, weight: 600 });
      s += T(X(px) - Math.max(wIn / 2 * sc, 6) - 8, gy - 8, 'M = ' + n(d.comb.moment) + ' lb-ft at grade', { size: 10, fill: RED, weight: 600, anchor: 'end' });
    }
    s += scaleBar(AX + 10, gy + embed * sc + 70, sc);
    /* row to row: the noon shadow on the shortest day */
    if (m.shade && pl.rows.length > 1) {
      const sh = m.shade, alt = sh.shortestDay.noonSunAltitudeDeg * Math.PI / 180, pitch = pl.pitchIn, span = pitch + depthOnGround;
      const y0 = AY + AH - 40, s2 = Math.min((dw - 40) / span, 150 / top), x0 = AX + 60, PX = v => x0 + v * s2, PY = v => y0 - v * s2;
      s += T(AX, y0 - top * s2 - 62, 'ROW TO ROW, NOON ON THE SHORTEST DAY', { size: 13, weight: 800, fill: BLUE });
      s += L(AX + 20, y0, x0 + span * s2 + 40, y0, { w: 1.2 });
      [0, pitch].forEach(o => { s += L(PX(o), PY(clr), PX(o + depthOnGround), PY(top), { w: 3, stroke: BLUE }) + L(PX(o + depthOnGround / 2), y0, PX(o + depthOnGround / 2), PY(piv), { w: 1.6, stroke: BLUE }); });
      if (alt > 0.01) {
        const reach = top / Math.tan(alt), hitX = depthOnGround + reach, onNext = hitX > pitch;
        let ex = hitX, ey = 0;
        if (onNext) { const k = (top - clr - (pitch - depthOnGround) * Math.tan(alt)) / (Math.tan(alt) + Math.tan(tilt)); ex = pitch + Math.max(0, k); ey = clr + Math.max(0, k) * Math.tan(tilt); if (k < 0) { ex = hitX; ey = 0; } }
        s += L(PX(depthOnGround), PY(top), PX(ex), PY(ey), { w: 1, stroke: '#d97706', dash: '6 3' }) + T(PX(depthOnGround) + 12, PY(top) - 6, 'sun ' + n(sh.shortestDay.noonSunAltitudeDeg, 1) + '° high', { size: 10, fill: '#b45309', weight: 600 });
        s += T(PX(span) + 46, y0 - 26, 'shadow reaches ' + ftin(reach) + ' behind the top edge', { size: 10, fill: SOFT, anchor: 'end' });
      }
      s += dimH(PX(0), PX(pitch), y0 + 24, ftin(pitch) + ' pitch', { from: y0, size: 10 }) + dimH(PX(depthOnGround), PX(pitch), y0 - 8, ftin(pl.rowGapIn) + ' clear', { size: 10 });
      s += T(PX(span) + 46, y0 - 12, 'rear row shaded ' + n(sh.shortestDay.noonShadedPct, 0) + '% at noon · clear 9 to 3 needs ' + (sh.minGapIn.nineToThree == null ? 'more than is practical' : ftin(sh.minGapIn.nineToThree) + ' gap'), { size: 10, fill: SOFT, anchor: 'end' });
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
      else put('FOUNDATION: ' + d.foundation.label.toUpperCase(), [a, tw - a], [['Each foundation must resist', m.foundationText], ['Moment at grade', n(d.comb.moment) + ' lb-ft']], { bold: [1] });
      if (d.pierOptions.length) put('PIER SIZES THAT PASS', [Math.round(tw * 0.22), Math.round(tw * 0.2), Math.round(tw * 0.26), tw - Math.round(tw * 0.22) - Math.round(tw * 0.2) - Math.round(tw * 0.26)], d.pierOptions.map(o => [o.diaIn + ' in', o.depthFt + ' ft', n(o.cuYd, 2) + ' cu yd', o.governs]), { head: ['Diameter', 'Depth', 'Concrete each', 'Governed by'] });
      put('POST SECTIONS IN BENDING', [Math.round(tw * 0.34), Math.round(tw * 0.26), tw - Math.round(tw * 0.34) - Math.round(tw * 0.26)], d.postOptions.map(o => [o.name + (o.name === d.post.name ? ' (selected)' : ''), o.wt + ' lb/ft', pct(o.u) + (o.u > 1 ? ' overstressed' : '')]), { head: ['Section', 'Weight', 'Use of capacity'] });
    }
    return s;
  }

  /* ───────── S-3 calculations ───────── */
  function sheetCalc(m) {
    const d = m.struct; let s = T(AX, AY + 4, 'STRUCTURAL CALCULATION, STEP BY STEP', { size: 15, weight: 800, fill: BLUE });
    if (!d) return s + T(AX, AY + 40, 'Add at least one section to run the calculation.', { size: 12 });
    const cw = Math.floor((AW - 16) / 2), cols = [Math.round(cw * 0.27), Math.round(cw * 0.25), Math.round(cw * 0.23), Math.round(cw * 0.12), cw - Math.round(cw * 0.27) - Math.round(cw * 0.25) - Math.round(cw * 0.23) - Math.round(cw * 0.12)];
    const short = id => { const r = d.register.find(x => x.id === id); return r ? r.cite.replace(/ \(.*$/, '').replace('Section ', '§').replace('Figure ', 'Fig. ').replace('Table ', 'Tbl. ').replace('Commentary ', '') : ''; };
    const groups = []; d.steps.forEach(x => { let g = groups.find(q => q.name === x.group); if (!g) groups.push(g = { name: x.group, rows: [] }); g.rows.push([x.title, x.formula, x.sub, (typeof x.value === 'number' ? n(x.value, 2) : x.value) + (x.unit ? ' ' + x.unit : ''), short(x.cite)]); });
    let col = 0, y = AY + 22; const limit = AY + AH - 96;
    groups.forEach(g => {
      let t = table(AX + col * (cw + 16), y, cols, g.rows, { title: g.name.toUpperCase(), head: ['Step', 'Formula', 'Numbers', 'Result', 'Reference'], size: 8.5, bold: [3] });
      if (y + t.h > limit && col === 0) { col = 1; y = AY + 22; t = table(AX + cw + 16, y, cols, g.rows, { title: g.name.toUpperCase(), head: ['Step', 'Formula', 'Numbers', 'Result', 'Reference'], size: 8.5, bold: [3] }); }
      s += t.svg; y += t.h + 8;
    });
    const un = d.unverified.length, fy = AY + AH - 84;
    s += R(AX, fy, AW, 84, { stroke: RED, w: 1 });
    s += T(AX + 10, fy + 18, un ? un + ' of ' + d.register.length + ' code references used here are not yet verified against the published standard:' : 'All code references used here are marked verified.', { size: 10, weight: 700, fill: RED });
    wrap(d.unverified.map(x => x.cite.replace(/ \(.*$/, '')).join('  ·  '), AW - 20, 9).slice(0, 3).forEach((t, i) => { s += T(AX + 10, fy + 34 + i * 12, t, { size: 9 }); });
    const wl = wrap((d.warnings || []).join('  '), AW - 20, 8.5), cut = wl.length > 2;
    (cut ? [wl[0], wl[1].slice(0, Math.max(0, wl[1].length - 60)) + ' … (more in the calculation package, section 4)'] : wl).forEach((t, i) => { s += T(AX + 10, fy + 70 + i * 11 - 11, t, { size: 8.5, fill: SOFT }); });
    return s;
  }

  /* ───────── E-1 single-line diagram ───────── */
  function sheetSld(m) {
    const e = m.elec, c = m.calc; let s = T(AX, AY + 4, 'SINGLE-LINE DIAGRAM', { size: 15, weight: 800, fill: BLUE });
    if (!e) return s + T(AX, AY + 40, 'Choose an inverter to draw the diagram.', { size: 12 });
    const y = AY + 110, bw = 150, bh = 84, gap = (AW - 6 * bw) / 5, bx = i => AX + i * (bw + gap);
    const box = (i, title, lines, fill) => { let b = R(bx(i), y, bw, bh, { fill: fill || '#f3f4f6', w: 1.4 }) + T(bx(i) + bw / 2, y + 20, title, { size: 11, weight: 700, anchor: 'middle' }); lines.forEach((t, k) => { b += T(bx(i) + bw / 2, y + 38 + k * 13, t, { size: 10, anchor: 'middle', fill: SOFT }); }); return b; };
    const wire = (i, top, bottom) => L(bx(i) + bw, y + bh / 2, bx(i + 1), y + bh / 2, { w: 2 }) + T(bx(i) + bw + gap / 2, y + bh / 2 - 10, top, { size: 10, weight: 600, anchor: 'middle' }) + T(bx(i) + bw + gap / 2, y + bh / 2 + 18, bottom || '', { size: 9, anchor: 'middle', fill: SOFT });
    const per = e.modulesPerInverter;
    s += box(0, 'PV MODULES', [n(e.modules) + ' × ' + n(m.state.panelWattage) + ' W', n(e.dcKw, 2) + ' kW DC', (m.panel.name || '').slice(0, 24)], '#dbe7f5');
    s += box(1, e.optimizers ? 'OPTIMIZERS' : 'STRINGS', e.optimizers ? [n(e.optimizers) + ' units', '1 per module'] : ['string layout by', 'electrical designer']);
    s += box(2, 'INVERTER × ' + e.count, [String(c.inverterModel).slice(0, 24), n(m.inverterAcKw, 1) + ' kW AC each', n(per, 1) + ' modules each']);
    s += box(3, e.count > 1 ? 'AC COMBINER PANEL' : 'AC DISCONNECT', e.count > 1 ? [e.count + ' × ' + (e.ocpdEach || '—') + ' A breakers', 'main ' + (e.ocpdMain || '—') + ' A min.'] : ['fused or breaker', (e.ocpdEach || '—') + ' A min.']);
    s += box(4, 'DISCONNECT + METER', ['visible, lockable', 'production meter']);
    s += box(5, 'UTILITY SERVICE', [e.service, e.voltsAssumed ? '(voltage assumed)' : 'point of interconnection'], '#fde8e8');
    s += wire(0, 'DC', 'module leads') + wire(1, 'DC strings', n(per * m.state.panelWattage / 1000, 1) + ' kW each') + wire(2, n(e.ampsEach, 1) + ' A each', e.volts + ' V, ' + e.phases + '-phase') + wire(3, n(e.ampsTotal, 1) + ' A', n(e.acKw, 1) + ' kW AC') + wire(4, n(e.ampsTotal, 1) + ' A', e.volts + ' V');
    s += L(bx(2) + bw / 2, y + bh, bx(2) + bw / 2, y + bh + 40, { w: 1.2 }) + L(bx(2) + bw / 2 - 16, y + bh + 40, bx(2) + bw / 2 + 16, y + bh + 40, { w: 1.6 }) + L(bx(2) + bw / 2 - 10, y + bh + 46, bx(2) + bw / 2 + 10, y + bh + 46, { w: 1.4 }) + L(bx(2) + bw / 2 - 4, y + bh + 52, bx(2) + bw / 2 + 4, y + bh + 52, { w: 1.2 }) + T(bx(2) + bw / 2 + 24, y + bh + 48, 'equipment ground', { size: 9, fill: SOFT });
    const tw = Math.floor((AW - 16) / 2), a = Math.round(tw * 0.42), ph = e.phases === 1;
    s += table(AX, y + 190, [a, Math.round(tw * 0.36), tw - a - Math.round(tw * 0.36)], [
      ['Output current per inverter', ph ? 'I = P / V' : 'I = P / (√3 × V)', n(m.inverterAcKw * 1000) + (ph ? ' / ' + e.volts : ' / (1.732 × ' + e.volts + ')') + ' = ' + n(e.ampsEach, 1) + ' A'],
      ['Continuous current per inverter', '1.25 × I', '1.25 × ' + n(e.ampsEach, 1) + ' = ' + n(e.contEach, 1) + ' A'],
      ['Smallest inverter breaker', 'next standard size', (e.ocpdEach || '—') + ' A'],
      ['Total output current', 'N × I', e.count + ' × ' + n(e.ampsEach, 1) + ' = ' + n(e.ampsTotal, 1) + ' A'],
      ['Continuous total', '1.25 × total', n(e.contTotal, 1) + ' A'],
      ['Smallest combined breaker', 'next standard size', (e.ocpdMain || '—') + ' A']], { title: 'AC SIDE', head: ['Quantity', 'Formula', 'Result'], bold: [2] }).svg;
    s += table(AX + tw + 16, y + 190, [a, tw - a], [
      ['DC rating', n(e.modules) + ' × ' + n(m.state.panelWattage) + ' W = ' + n(e.dcKw, 2) + ' kW'],
      ['AC rating', e.count + ' × ' + n(m.inverterAcKw, 1) + ' kW = ' + n(e.acKw, 1) + ' kW'],
      ['DC/AC ratio', n(e.dcKw, 2) + ' / ' + n(e.acKw, 1) + ' = ' + n(e.dcAc, 2)],
      ['Modules per inverter', n(e.modules) + ' / ' + e.count + ' = ' + n(per, 1)],
      ['Service', e.service + (e.voltsAssumed ? ' (assumed: confirm with the utility)' : '')]], { title: 'RATINGS', bold: [1] }).svg;
    wrap('Coordination summary only. The 125% factor for continuous current and the standard breaker sizes follow the National Electrical Code (Articles 690, 705 and 240.6) and are not verified here against the adopted edition. String sizing against module voltage and site temperature, conductor sizes, grounding, rapid shutdown and the interconnection method are by the electrical engineer.', AW - 20, 10)
      .forEach((t, i) => { s += T(AX, y + 420 + i * 14, t, { size: 10, fill: SOFT }); });
    return s;
  }

  const SHEETS = [
    { id: 'G-1', title: 'Design data', fn: sheetData },
    { id: 'S-1', title: 'Array plan', fn: sheetPlan, note: 'Posts shown red. Dashed outline is the rail frame; shaded area is the modules.' },
    { id: 'S-2', title: 'Section and foundation', fn: sheetSection, note: 'Drawn to scale from the design values. Red arrows are design forces on one interior post.' },
    { id: 'S-3', title: 'Structural calculation', fn: sheetCalc },
    { id: 'E-1', title: 'Single-line diagram', fn: sheetSld }
  ];
  function build(model) {
    const m = Object.assign({}, model); m.sheetList = SHEETS.map(x => ({ id: x.id, title: x.title }));
    if (!m.plan || !m.plan.rows || !m.plan.rows.length) return [];
    return SHEETS.map((x, i) => { m._index = (i + 1) + ' of ' + SHEETS.length; return { id: x.id, title: x.title, svg: frame(m, x.id, x.title, x.fn(m), x.note) }; });
  }
  return { build: build, electrical: electrical, ftin: ftin, nextOcpd: nextOcpd, SHEETS: SHEETS.map(x => ({ id: x.id, title: x.title })), W: W, H: H };
});
