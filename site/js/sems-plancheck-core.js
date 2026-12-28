/* SEMS plan checker · core
   Reads what a plan set says (text) and what it draws (linework), then compares both
   with the Avans hardware rules in sems-engine.js. No DOM in this file, so it runs in Node tests.

   Input shape (built by sems-plancheck.js from pdf.js, or by a test):
     pages: [{ n, w, h, texts: [{ s, x, y }], segs: [[x0, y0, x1, y1], ...] }]   (upright page points) */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./sems-engine.js'));
  else root.SEMSPlanCore = factory(null);
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';
  /* In the browser the engine's top-level names are script globals. */
  const eng = E || { PANELS: PANELS, RAIL_SPECS: RAIL_SPECS, POST_GAP_IN: POST_GAP_IN, calcPanelsPerRow: calcPanelsPerRow, calcShading: calcShading, tableGeometry: tableGeometry };
  const MID_GAP_IN = 1;            /* gap between neighbouring modules */
  const TOL_IN = 1.5;              /* drawing and rounding tolerance for a labelled dimension */

  /* ───────── small helpers ───────── */
  const median = a => { if (!a.length) return 0; const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  const near = (a, b, frac) => Math.abs(a - b) <= frac * Math.max(Math.abs(a), Math.abs(b));
  function ftIn(inches) {
    if (!isFinite(inches)) return '—';
    const neg = inches < 0; let total = Math.round(Math.abs(inches) * 2) / 2, ft = Math.floor(total / 12), i = total - ft * 12;
    const whole = Math.floor(i), half = i - whole >= 0.5;
    return (neg ? '-' : '') + ft + "'-" + whole + (half ? '½' : '') + '"';
  }
  /* "158'-6\"" → 1902, "24'" → 288, "36\"" → 36. Returns null when the text is not a plain dimension. */
  function parseDim(str) {
    const UNI = { '¼': 0.25, '½': 0.5, '¾': 0.75, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875 };
    const s = String(str || '').replace(/[\u2019\u2032]/g, "'").replace(/[\u201D\u2033]/g, '"').replace(/''/g, '"')
      .replace(/^\s*(?:\+\/-|±)\s*/, '').replace(/\s*\(?\b(?:TYP|TYPICAL|MIN|MAX|O\.?C\.?|CLR|CLEAR)\b\.?\)?\s*$/i, '').trim();
    /* the inch part: 6, 6.5, 6 1/2, 6-1/2, 6½, 1/2, ½ */
    const INCH = '(?:(\\d{1,3}(?:\\.\\d+)?)?(?:[\\s-]*(\\d+)\\/(\\d+)|\\s*([¼½¾⅛⅜⅝⅞]))?)';
    const inch = (w, a, b, u) => { if (a != null && !(+b > 0)) return null; if (w == null && a == null && u == null) return null; return (w ? +w : 0) + (a != null ? +a / +b : 0) + (u ? UNI[u] : 0); };
    let m = new RegExp("^(\\d{1,4}(?:\\.\\d+)?)'\\s*-?\\s*(?:" + INCH + '")?$').exec(s);
    if (m) { const hasIn = m[2] != null || m[3] != null || m[5] != null, i = hasIn ? inch(m[2], m[3], m[4], m[5]) : 0; if (i == null || i >= 12 || (hasIn && /\./.test(m[1]))) return null; return +m[1] * 12 + i; }
    m = new RegExp('^' + INCH + '"$').exec(s);
    if (m) return inch(m[1], m[2], m[3], m[4]);
    return null;
  }

  /* ───────── what the plan SAYS ───────── */
  function parseFacts(pages) {
    const f = { dims: [], strings: [], notes: [] };
    const put = (key, value, t, page) => { if (f[key] == null) f[key] = { value: value, page: page, x: t.cx != null ? t.cx : t.x, y: t.cy != null ? t.cy : t.y, text: t.s }; };
    pages.forEach(pg => {
      (pg.texts || []).forEach(t => {
        const s = t.s.trim(), page = pg.n; let m;
        const d = parseDim(s);
        if (d != null && d > 0) f.dims.push({ inches: d, text: s, page: page, x: t.cx != null ? t.cx : t.x, y: t.cy != null ? t.cy : t.y });
        if ((m = /^\(?(\d{1,6})\)?\s*MODULES\b/i.exec(s))) put('modules', +m[1], t, page);
        if ((m = /(\d[\d,]*(?:\.\d+)?)\s*Watts?\s*DC/i.exec(s))) put('dcW', +m[1].replace(/,/g, ''), t, page);
        if ((m = /(\d[\d,]*(?:\.\d+)?)\s*Watts?\s*AC/i.exec(s))) put('acW', +m[1].replace(/,/g, ''), t, page);
        if (f.dcW == null && (m = /(\d+(?:\.\d+)?)\s*-?\s*kW\s*DC/i.exec(s))) f.dcKwTitle = { value: +m[1], page: page, x: t.x, y: t.y, text: s };
        /* the whole-array schedule: lines that are nothing but "12 STRINGS OF 8", taken from the first sheet that has them */
        if ((m = /^(\d{1,3})\s*STRINGS?\s*OF\s*(\d{1,3})$/i.exec(s)) && (!f.strings.length || f.strings[0].page === page) && !f.strings.some(q => q.text === s))
          f.strings.push({ count: +m[1], size: +m[2], text: s, page: page, x: t.cx != null ? t.cx : t.x, y: t.cy != null ? t.cy : t.y });
        if ((m = /^\((\d{1,4})\)\s*(.*\b(SE\d[\w.-]*|SUNNY\s*\w+|IQ\d\w*|INVERTERS?)\b.*)$/i.exec(s)) && !/OPTIMI/i.test(s)) put('inverters', +m[1], t, page), f.inverterText = f.inverterText || m[2].trim();
        if ((m = /^\((\d{1,6})\)\s*.*OPTIMI[SZ]ERS?/i.exec(s))) put('optimizers', +m[1], t, page);
        if ((m = /(\d{1,2}(?:\.\d+)?)\s*°\s*TILT|TILTED\s*@?\s*(\d{1,2}(?:\.\d+)?)\s*°/i.exec(s))) put('tilt', +(m[1] || m[2]), t, page);
        if ((m = /^(\d{2,3})\s*MPH$/i.exec(s))) put('wind', +m[1], t, page);
        if ((m = /AVANS\s*(8|10)(?:\.0)?\b/i.exec(s))) { put('series', m[1], t, page); (f.seriesAll = f.seriesAll || []).push({ value: m[1], page: page, x: t.cx != null ? t.cx : t.x, y: t.cy != null ? t.cy : t.y, text: s }); }
        if ((m = /(\d{2,3})"\s*[ØO∅]?\s*x\s*(\d{2,3})"\s*DEEP/i.exec(s))) put('pier', { dia: +m[1], deep: +m[2] }, t, page);
        if ((m = /(\d{3})\s*°\s*MODULE/i.exec(s))) put('azimuth', +m[1], t, page);
        /* panel: any catalogue model named on the sheet */
        if (!f.panel) { const hit = eng.PANELS.find(p => p.model && s.toUpperCase().indexOf(String(p.model).toUpperCase()) >= 0); if (hit) f.panel = { value: hit, page: page, x: t.x, y: t.y, text: s }; }
        if (!f.panelWatt && (m = /\b(\d{3})\s*[wW]\s*MODULES?\b/.exec(s))) f.panelWatt = { value: +m[1], page: page, x: t.x, y: t.y, text: s };
      });
    });
    if (f.inverterText) { const m = /SE(\d+(?:\.\d+)?)(K?)/i.exec(f.inverterText); if (m) f.inverterKw = m[2] ? +m[1] : +m[1] / 1000; }
    return f;
  }

  /* ───────── what the plan DRAWS ─────────
     Finds repeating module rectangles: many parallel, equal-length edges at a regular spacing. */
  function detectGrids(segs) {
    const S = [];
    for (const s of segs || []) {
      const dx = s[2] - s[0], dy = s[3] - s[1], L = Math.hypot(dx, dy);
      if (L < 6 || L > 500) continue;
      let a = Math.atan2(dy, dx) * 180 / Math.PI; a = ((a % 180) + 180) % 180;
      S.push({ s: s, L: L, a: a });
    }
    const bins = new Map();
    S.forEach(o => { const k = Math.round(o.a * 2) % 360; bins.set(k, (bins.get(k) || 0) + 1); });
    const dirs = [];
    [...bins.entries()].filter(e => e[1] >= 12).sort((a, b) => b[1] - a[1]).slice(0, 10).forEach(e => {
      const c = e[0] / 2, mem = S.filter(o => Math.min(Math.abs(o.a - c), 180 - Math.abs(o.a - c)) <= 0.6);
      let sx = 0, sy = 0; mem.forEach(o => { sx += Math.cos(2 * o.a * Math.PI / 180); sy += Math.sin(2 * o.a * Math.PI / 180); });
      let phi = Math.atan2(sy, sx) * 90 / Math.PI; phi = ((phi % 180) + 180) % 180;
      if (!dirs.some(d => Math.min(Math.abs(d - phi), 180 - Math.abs(d - phi)) < 1)) dirs.push(phi);
    });

    const grids = [];
    dirs.forEach(phi => {
      const pr = phi * Math.PI / 180, ax = Math.cos(pr), ay = Math.sin(pr), rx = ay, ry = -ax;   /* a = across the row, r = along the row */
      const lines = [];
      S.forEach(o => {
        if (Math.min(Math.abs(o.a - phi), 180 - Math.abs(o.a - phi)) > 0.6) return;
        const s = o.s, va = s[0] * ax + s[1] * ay, vb = s[2] * ax + s[3] * ay;
        lines.push({ u: ((s[0] + s[2]) / 2) * rx + ((s[1] + s[3]) / 2) * ry, v0: Math.min(va, vb), v1: Math.max(va, vb), len: o.L, s: s });
      });
      /* bands: edges that share the same extent across the row */
      const bands = [];
      lines.sort((p, q) => p.v0 - q.v0).forEach(l => {
        const tol = Math.max(0.6, 0.02 * l.len);
        let b = null;
        for (let i = bands.length - 1; i >= 0 && !b; i--) { const c = bands[i]; if (Math.abs(c.v0 - l.v0) < tol && Math.abs(c.v1 - l.v1) < tol) b = c; else if (l.v0 - c.v0 > 3 * tol + 2 && i < bands.length - 40) break; }
        if (!b) { b = { v0: l.v0, v1: l.v1, lines: [] }; bands.push(b); }
        b.lines.push(l);
      });
      const good = [];
      bands.forEach(b => {
        if (b.lines.length < 8) return;
        const len = b.v1 - b.v0; if (len < 8) return;
        const us = []; b.lines.map(l => l.u).sort((p, q) => p - q).forEach(u => { if (!us.length || u - us[us.length - 1] > 0.05) us.push(u); });
        const diffs = []; for (let i = 1; i < us.length; i++) diffs.push(us[i] - us[i - 1]);
        const large = diffs.filter(d => d > 0.1 * len).sort((p, q) => p - q);
        if (large.length < 4) return;
        /* modal large spacing = one module */
        let best = null;
        for (let i = 0; i < large.length; i++) { let n = 0, sum = 0; for (let j = i; j < large.length && large[j] <= large[i] * 1.03; j++) { n++; sum += large[j]; } if (!best || n > best.n) best = { n: n, w: sum / n }; }
        if (!best || best.n < 4) return;
        const dW = best.w, ratio = len / dW;
        if (ratio < 0.3 || ratio > 3.6) return;
        const mods = []; for (let i = 1; i < us.length; i++) if (near(us[i] - us[i - 1], dW, 0.04)) mods.push({ u0: us[i - 1], u1: us[i] });
        if (mods.length < 4 || mods.length < 0.4 * (us.length - 1)) return;
        const gaps = []; for (let i = 1; i < mods.length; i++) gaps.push(mods[i].u0 - mods[i - 1].u1);
        const modGap = median(gaps.filter(g => g < 0.1 * dW));
        const sections = []; let cur = null;
        mods.forEach((m, i) => {
          const g = i ? m.u0 - mods[i - 1].u1 : 0;
          if (!cur || g > Math.max(0.1 * dW, 4 * modGap + 0.2)) { cur = { u0: m.u0, u1: m.u1, n: 1, gapBefore: i ? g : null }; sections.push(cur); }
          else { cur.u1 = m.u1; cur.n++; }
        });
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        b.lines.forEach(l => { x0 = Math.min(x0, l.s[0], l.s[2]); x1 = Math.max(x1, l.s[0], l.s[2]); y0 = Math.min(y0, l.s[1], l.s[3]); y1 = Math.max(y1, l.s[1], l.s[3]); });
        good.push({ v0: b.v0, v1: b.v1, len: len, dW: dW, modGap: modGap, sections: sections, u0: mods[0].u0, u1: mods[mods.length - 1].u1, nMods: mods.length, bbox: [x0, y0, x1, y1] });
      });
      /* bands → tables (a table is 1..n modules high) → grids (same module size) */
      good.sort((p, q) => p.v0 - q.v0);
      const used = new Set();
      good.forEach((b, i) => {
        if (used.has(i)) return;
        const fam = [i]; used.add(i);
        good.forEach((c, j) => { if (!used.has(j) && near(c.dW, b.dW, 0.03) && near(c.len, b.len, 0.03)) { fam.push(j); used.add(j); } });
        const rows = [];
        fam.map(k => good[k]).sort((p, q) => p.v0 - q.v0).forEach(c => {
          const last = rows[rows.length - 1];
          if (last && c.v0 - last.v1 < 0.15 * c.len && c.u0 < last.u1 && c.u1 > last.u0) {
            last.v1 = c.v1; last.high++; last.bbox = [Math.min(last.bbox[0], c.bbox[0]), Math.min(last.bbox[1], c.bbox[1]), Math.max(last.bbox[2], c.bbox[2]), Math.max(last.bbox[3], c.bbox[3])];
          } else rows.push({ v0: c.v0, v1: c.v1, high: 1, u0: c.u0, u1: c.u1, sections: c.sections, nMods: c.nMods, bbox: c.bbox.slice() });
        });
        const pitches = [], gapsS = [], runs = [];
        rows.forEach(r => r.sections.forEach((s, k) => {
          runs.push(s.u1 - s.u0);
          if (k && s.gapBefore != null && s.gapBefore < 3 * b.dW) { gapsS.push(s.gapBefore); pitches.push(s.u0 - r.sections[k - 1].u0); }
        }));
        const centres = rows.map(r => (r.v0 + r.v1) / 2), rp = []; for (let k = 1; k < centres.length; k++) rp.push(centres[k] - centres[k - 1]);
        const across = rows.map(r => r.sections.map(s => s.n)).flat();
        const counts = {}; across.forEach(n => counts[n] = (counts[n] || 0) + 1);
        const modeAcross = +Object.keys(counts).sort((p, q) => counts[q] - counts[p])[0];
        let bb = [Infinity, Infinity, -Infinity, -Infinity]; rows.forEach(r => { bb = [Math.min(bb[0], r.bbox[0]), Math.min(bb[1], r.bbox[1]), Math.max(bb[2], r.bbox[2]), Math.max(bb[3], r.bbox[3])]; });
        const toPage = (u, v) => ({ x: u * rx + v * ax, y: u * ry + v * ay });
        rows.forEach(r => { r.endAt = toPage(r.u1, (r.v0 + r.v1) / 2); });
        const r2 = rows.find(r => r.sections.length > 1);
        const gapAt = r2 ? toPage((r2.sections[0].u1 + r2.sections[1].u0) / 2, (r2.v0 + r2.v1) / 2) : null;
        grids.push({
          gapAt: gapAt, phi: phi, dW: b.dW, len: b.len, ratio: b.len / b.dW, modGap: median(fam.map(k => good[k].modGap)),
          rows: rows, high: Math.max.apply(null, rows.map(r => r.high)), modulesAcross: modeAcross,
          sectionRun: median(runs), sectionGap: gapsS.length ? median(gapsS) : null, pitch: pitches.length ? median(pitches) : null,
          rowPitch: rp.length ? median(rp) : null, rowDepth: median(rows.map(r => r.v1 - r.v0)),
          modules: rows.reduce((a, r) => a + r.nMods * r.high, 0), sections: rows.reduce((a, r) => a + r.sections.length, 0), bbox: bb
        });
      });
    });
    return grids.sort((p, q) => q.modules - p.modules);
  }

  /* Decide what view a grid is, from the drawn module proportions, and give it a real-world scale. */
  function classifyGrid(g, panel, tiltDeg) {
    const W = panel.widthIn, L = panel.lengthIn, t = (tiltDeg || 0) * Math.PI / 180;
    const cands = [
      { view: 'plan', label: 'plan view (table drawn flat)', ratio: L / W, k: W / g.dW },
      { view: 'plan-projected', label: 'plan view (true projection)', ratio: L * Math.cos(t) / W, k: W / g.dW },
      { view: 'elevation', label: 'front elevation', ratio: L * Math.sin(t) / W, k: W / g.dW }
    ].filter(c => c.ratio > 0.2);
    let best = null; cands.forEach(c => { const err = Math.abs(g.ratio - c.ratio) / c.ratio; if (!best || err < best.err) best = Object.assign({ err: err }, c); });
    const out = Object.assign({}, g, { view: best.view, viewLabel: best.label, err: best.err, inPerUnit: best.k, matched: best.err <= 0.04, close: best.err <= 0.16 });
    /* If the width is right, how long is the module that was actually drawn? */
    out.impliedLengthIn = best.view === 'elevation' ? (g.len * best.k) / Math.sin(t) : best.view === 'plan-projected' ? (g.len * best.k) / Math.cos(t) : g.len * best.k;
    return out;
  }

  function seriesFor(modulesAcross, widthIn) {
    const types = Object.keys(eng.RAIL_SPECS);
    const exact = types.find(t => eng.calcPanelsPerRow(t, widthIn) === modulesAcross);
    const fits = types.filter(t => eng.calcPanelsPerRow(t, widthIn) >= modulesAcross).sort((a, b) => eng.RAIL_SPECS[a].mainRailLengthIn - eng.RAIL_SPECS[b].mainRailLengthIn)[0];
    const type = exact || fits || null;
    return type ? { type: type, railIn: eng.RAIL_SPECS[type].mainRailLengthIn, exact: !!exact } : null;
  }

  /* ───────── the comparison ─────────
     inputs: { panel:{widthIn,lengthIn,wattage,model}, tiltDeg, latitude, clearanceIn, topIn }  (anything missing is read from the plan) */
  function runChecks(pages, inputs) {
    inputs = inputs || {};
    const facts = parseFacts(pages), findings = [];
    const panel = inputs.panel || (facts.panel && facts.panel.value) || null;
    const tilt = inputs.tiltDeg != null && inputs.tiltDeg !== '' ? +inputs.tiltDeg : (facts.tilt ? facts.tilt.value : null);
    const add = (sev, group, title, detail, at, fix) => findings.push({ id: 'F' + (findings.length + 1), sev: sev, group: group, title: title, detail: detail, fix: fix || '', page: at ? at.page : null, anchor: at && at.x != null ? { x: at.x, y: at.y, w: at.w || 0, h: at.h || 0 } : null });
    const dimAt = d => ({ page: d.page, x: d.x, y: d.y });
    const gridAt = (g, pg) => ({ page: pg, x: g.bbox[0], y: g.bbox[1], w: g.bbox[2] - g.bbox[0], h: g.bbox[3] - g.bbox[1] });
    const gapAt = g => g.gapAt ? { page: g.page, x: g.gapAt.x, y: g.gapAt.y } : gridAt(g, g.page);

    /* 1 · system arithmetic */
    const watt = panel ? panel.wattage : (facts.panelWatt ? facts.panelWatt.value : null);
    if (facts.modules && facts.dcW && watt) {
      const calc = facts.modules.value * watt;
      if (Math.abs(calc - facts.dcW.value) <= 0.005 * calc) add('ok', 'System', 'DC rating matches the module count', facts.modules.value + ' modules × ' + watt + ' W = ' + calc.toLocaleString() + ' W.', facts.dcW);
      else add('error', 'System', 'DC rating does not match the module count', facts.modules.value + ' modules × ' + watt + ' W = ' + calc.toLocaleString() + ' W, but the plan states ' + facts.dcW.value.toLocaleString() + ' W.', facts.dcW, 'Correct the module count or the DC rating.');
    }
    if (facts.strings.length && facts.modules) {
      const n = facts.strings.reduce((a, s) => a + s.count * s.size, 0), txt = facts.strings.map(s => s.count + ' × ' + s.size).join(' + ');
      if (n === facts.modules.value) add('ok', 'System', 'String schedule adds up', txt + ' = ' + n + ' modules.', facts.strings[0]);
      else add('error', 'System', 'String schedule does not add up to the module count', txt + ' = ' + n + ', but the plan states ' + facts.modules.value + ' modules.', facts.strings[0], 'Correct the string schedule.');
    }
    if (facts.inverters && facts.inverterKw && facts.acW) {
      const ac = facts.inverters.value * facts.inverterKw * 1000;
      if (Math.abs(ac - facts.acW.value) <= 0.005 * ac) add('ok', 'System', 'AC rating matches the inverters', facts.inverters.value + ' × ' + facts.inverterKw + ' kW = ' + ac.toLocaleString() + ' W.', facts.acW);
      else add('error', 'System', 'AC rating does not match the inverters', facts.inverters.value + ' × ' + facts.inverterKw + ' kW = ' + ac.toLocaleString() + ' W, but the plan states ' + facts.acW.value.toLocaleString() + ' W.', facts.acW, 'Correct the inverter count or the AC rating.');
      if (facts.dcW) { const r = facts.dcW.value / ac; if (r < 1.0 || r > 1.5) add('warn', 'System', 'DC to AC ratio is ' + r.toFixed(2), 'The usual design range is 1.0 to 1.5.', facts.acW); }
    }
    if (facts.optimizers && facts.modules && facts.optimizers.value !== facts.modules.value)
      add('warn', 'System', 'Optimizer count differs from the module count', facts.optimizers.value + ' optimizers for ' + facts.modules.value + ' modules.', facts.optimizers);

    if (!panel) {
      add('info', 'Racking', 'Module size not known', 'Choose the module in the panel on the right so the racking and spacing can be checked.', null);
      return { facts: facts, findings: findings, grids: [], panel: null, tilt: tilt, expected: null };
    }

    /* 2 · the drawn grids */
    const grids = [];
    const dimsOn = n => facts.dims.filter(d => d.page === n).length;
    pages.forEach(pg => detectGrids(pg.segs).forEach(g => {
      const c = classifyGrid(g, panel, tilt);
      if (!c.close || c.modules < 10 || c.modulesAcross < 3) return;
      c.page = pg.n;
      /* the same view repeated on another sheet (a key plan, a cover sheet): keep the one with dimensions on it */
      const sig = x => [x.view, x.modules, x.sections, Math.round((x.pitch || 0) * x.inPerUnit), Math.round((x.rowPitch || 0) * x.inPerUnit)].join('|');
      const twin = grids.findIndex(x => sig(x) === sig(c));
      if (twin < 0) { c.alsoOn = []; grids.push(c); }
      else if (dimsOn(c.page) > dimsOn(grids[twin].page)) { c.alsoOn = grids[twin].alsoOn.concat(grids[twin].page); grids[twin] = c; }
      else grids[twin].alsoOn.push(c.page);
    }));
    const plans = grids.filter(g => g.view !== 'elevation' && g.matched);
    const main = plans.slice().sort((a, b) => b.modules - a.modules)[0] || null;

    /* 3 · series and expected spacing */
    const across = main ? main.modulesAcross : null;
    const ser = across ? seriesFor(across, panel.widthIn) : null;
    const moduleRun = across ? across * panel.widthIn + (across - 1) * MID_GAP_IN : null;
    const expected = ser ? { series: ser.type, railIn: ser.railIn, postSpacingIn: ser.railIn + eng.POST_GAP_IN, moduleRunIn: moduleRun, blockGapIn: ser.railIn + eng.POST_GAP_IN - moduleRun, tableSlopeIn: 2 * panel.lengthIn + MID_GAP_IN } : null;

    if (main && !ser) add('error', 'Racking', across + ' modules across does not fit any Avans rail', 'A ' + panel.widthIn + ' in wide module needs ' + ftIn(moduleRun) + ' of rail for ' + across + ' across; the longest main rail is ' + Math.max.apply(null, Object.values(eng.RAIL_SPECS).map(r => r.mainRailLengthIn)) + ' in.', gridAt(main, main.page), 'Reduce the modules per section.');
    if (ser) {
      const lab = facts.seriesAll || [];
      const wrong = lab.filter(l => l.value !== ser.type);
      if (wrong.length) wrong.forEach(l => add('error', 'Racking', 'Series title says Avans ' + l.value + '.0, the drawing needs Avans ' + ser.type + '.0', across + ' modules of ' + panel.widthIn + ' in need ' + moduleRun.toFixed(1) + ' in of rail. The ' + l.value + '.0 main rail is ' + eng.RAIL_SPECS[l.value].mainRailLengthIn + ' in and holds ' + eng.calcPanelsPerRow(l.value, panel.widthIn) + ' across; the ' + ser.type + '.0 rail is ' + ser.railIn + ' in.', l, 'Retitle as Avans ' + ser.type + '.0.'));
      else if (lab.length) add('ok', 'Racking', 'Series title matches the drawing', 'Avans ' + ser.type + '.0 holds ' + across + ' of these modules across.', lab[0]);
    }

    /* 4 · module count drawn vs stated */
    if (main && facts.modules) {
      if (main.modules === facts.modules.value) add('ok', 'Layout', 'Drawn module count matches', main.modules + ' modules drawn in ' + main.sections + ' sections (' + main.rows.map(r => r.sections.length).join(' + ') + ').', gridAt(main, main.page));
      else add('warn', 'Layout', 'Drawn module count differs from the stated count', main.modules + ' modules drawn on sheet ' + main.page + ', ' + facts.modules.value + ' stated.', gridAt(main, main.page), 'Check the layout against the project data.');
    }

    /* 5 · post spacing: every view, drawn and labelled */
    if (expected) {
      const P = expected.postSpacingIn, R = expected.railIn;
      plans.forEach(g => {
        if (g.pitch == null || (g !== main && g.sections < 6)) return;   /* small typical details are checked by their labels */
        const p = g.pitch * g.inPerUnit, at = gapAt(g);
        if (Math.abs(p - P) <= TOL_IN) add('ok', 'Spacing', 'Sections drawn at the right spacing (sheet ' + g.page + ')', 'Drawn ' + ftIn(p) + ', hardware needs ' + ftIn(P) + '.', at);
        else if (p < R) add('error', 'Spacing', 'Sections drawn ' + ftIn(p) + ' apart: frames would overlap', 'The ' + ser.type + '.0 frame is ' + R + ' in wide and needs ' + eng.POST_GAP_IN + ' in at each shared post, so posts sit ' + ftIn(P) + ' apart. As drawn the frames overlap by ' + (R - p).toFixed(1) + ' in.', at, 'Redraw sections at ' + ftIn(P) + ' post spacing.');
        else add('error', 'Spacing', 'Sections drawn ' + ftIn(p) + ' apart, hardware needs ' + ftIn(P), 'Post spacing = ' + R + ' in rail + ' + eng.POST_GAP_IN + ' in at the shared post.', at, 'Redraw sections at ' + ftIn(P) + ' post spacing.');
      });
      facts.dims.forEach(d => {
        if (Math.abs(d.inches - P) <= TOL_IN) add('ok', 'Spacing', 'Post spacing labelled ' + d.text + ' is right', 'Hardware needs ' + ftIn(P) + '.', dimAt(d));
        else if (Math.abs(d.inches - R) <= TOL_IN) add('error', 'Spacing', 'Post spacing labelled ' + d.text + ' is the bare rail length', 'That leaves no room for the journals and spacers at a shared post. Post spacing = ' + R + ' in rail + ' + eng.POST_GAP_IN + ' in = ' + ftIn(P) + '.', dimAt(d), 'Change to ' + ftIn(P) + '.');
        else if (Math.abs(d.inches - P) <= 14 && Math.abs(d.inches - moduleRun) > TOL_IN) add('warn', 'Spacing', 'Dimension ' + d.text + ' is close to the post spacing but not equal', 'Hardware post spacing is ' + ftIn(P) + '.', dimAt(d), 'Confirm what this dimension refers to.');
      });
      /* gap between module blocks */
      plans.forEach(g => {
        if (g.sectionGap == null || (g !== main && g.sections < 6)) return;
        const gap = g.sectionGap * g.inPerUnit;
        if (Math.abs(gap - expected.blockGapIn) > TOL_IN) {
          const lbl = facts.dims.filter(d => d.page === g.page && Math.abs(d.inches - gap) <= TOL_IN)[0];
          add('warn', 'Spacing', 'Gap between module blocks drawn ' + gap.toFixed(1) + ' in, expect ' + expected.blockGapIn.toFixed(1) + ' in', 'With posts at ' + ftIn(P) + ' and ' + across + ' modules (' + moduleRun.toFixed(1) + ' in) centred on each frame.', lbl ? dimAt(lbl) : gapAt(g), 'Change to about ' + expected.blockGapIn.toFixed(0) + ' in.');
        }
      });
      /* row length */
      if (main) main.rows.forEach((r, i) => {
        const n = r.sections.length; if (n < 2) return;
        const drawn = (r.u1 - r.u0) * main.inPerUnit, mods = (n - 1) * P + moduleRun, frames = n * R + (n - 1) * eng.POST_GAP_IN, posts = n * P;
        const lbl = facts.dims.filter(d => d.page === main.page && Math.abs(d.inches - drawn) <= Math.max(3, 0.004 * drawn))[0];
        if (Math.abs(drawn - mods) > 3) add('error', 'Layout', 'Row of ' + n + ' sections is ' + ftIn(Math.abs(mods - drawn)) + (mods > drawn ? ' longer' : ' shorter') + ' than drawn', 'Drawn ' + ftIn(drawn) + (lbl ? ' (labelled ' + lbl.text + ')' : '') + '. At ' + ftIn(P) + ' post spacing the modules span ' + ftIn(mods) + ', the frames ' + ftIn(frames) + ', and the end posts are ' + ftIn(posts) + ' apart.', lbl ? dimAt(lbl) : { page: main.page, x: r.endAt.x, y: r.endAt.y }, 'Check clearances, setbacks and trench lengths against the longer row.');
      });
    }

    /* 6 · row pitch: views must agree; show the shading consequence */
    const rp = plans.filter(g => g.rowPitch != null).map(g => ({ g: g, inches: g.rowPitch * g.inPerUnit }));
    if (rp.length) {
      const shade = inches => {
        if (inputs.latitude == null || inputs.latitude === '' || tilt == null) return '';
        try {
          const st = { panelLength: panel.lengthIn, panelWidth: panel.widthIn, rowSpacing: MID_GAP_IN, tiltAngle: tilt, groundClearance: 24 };
          const depth = eng.tableGeometry(st).depthIn; st.layoutRowGap = Math.max(0, inches - depth); st.latitude = +inputs.latitude; st.rearShare = 0.5;
          const r = eng.calcShading(st);
          return ' At ' + ftIn(inches) + ' the rear row is ' + r.shortestDay.noonShadedPct.toFixed(0) + '% shaded at noon on the shortest day' + (r.minGapIn && r.minGapIn.nineToThree ? '; staying clear from 9 to 3 needs a ' + ftIn(r.minGapIn.nineToThree + depth) + ' pitch.' : '.');
        } catch (e) { return ''; }
      };
      const lo = Math.min.apply(null, rp.map(x => x.inches)), hi = Math.max.apply(null, rp.map(x => x.inches));
      if (hi - lo > Math.max(6, 0.02 * hi)) {
        const txt = rp.map(x => ftIn(x.inches) + ' on sheet ' + x.g.page).join(', ');
        rp.forEach(x => {
          const lbl = facts.dims.filter(d => d.page === x.g.page && Math.abs(d.inches - x.inches) <= Math.max(3, 0.01 * x.inches))[0];
          add('error', 'Layout', 'Row pitch differs between views: ' + ftIn(x.inches) + ' here', 'Drawn ' + txt + '.' + shade(x.inches), lbl ? dimAt(lbl) : gapAt(x.g), 'Use one row pitch on every view.');
        });
      } else add('info', 'Layout', 'Row pitch ' + ftIn(rp[0].inches), 'Measured between row centre lines.' + shade(rp[0].inches), gridAt(rp[0].g, rp[0].g.page));
    }

    /* 7 · table length and top edge height */
    if (expected && main) {
      const slope = expected.tableSlopeIn;
      if (main.view === 'plan' && tilt) add('info', 'Layout', 'Plan view shows the table at its full ' + ftIn(slope) + ' slope length', 'On the ground a table tilted ' + tilt + '° covers ' + ftIn(slope * Math.cos(tilt * Math.PI / 180)) + '. Clear distances between rows are larger than they look.', gridAt(main, main.page));
    }
    if (expected && tilt != null) {
      const slope = expected.tableSlopeIn, rise = slope * Math.sin(tilt * Math.PI / 180);
      let ep = pages.filter(pg => (pg.texts || []).some(t => /SIDE\s+(SECTION|ELEVATION|VIEW)/i.test(t.s)));
      if (!ep.length) ep = pages.filter(pg => (pg.texts || []).some(t => /\bSECTION\b/i.test(t.s)) && (pg.texts || []).some(t => /^\d{1,2}(\.\d+)?\s*°$/.test(t.s.trim())));
      const elevPages = new Set(ep.map(pg => pg.n));
      const lows = facts.dims.filter(d => elevPages.has(d.page) && d.inches >= 12 && d.inches <= 47), tops = facts.dims.filter(d => elevPages.has(d.page) && d.inches >= 60 && d.inches <= 216);
      const low = inputs.clearanceIn != null && inputs.clearanceIn !== '' ? { inches: +inputs.clearanceIn } : lows.sort((a, b) => a.inches - b.inches)[0];
      if (low) {
        const want = low.inches + rise;
        const cand = tops.slice().sort((a, b) => Math.abs(a.inches - want) - Math.abs(b.inches - want))[0];
        if (cand && Math.abs(cand.inches - want) <= 30) {
          if (Math.abs(cand.inches - want) <= 3) add('ok', 'Heights', 'Top edge height ' + cand.text + ' is right', ftIn(low.inches) + ' low edge + ' + ftIn(slope) + ' table at ' + tilt + '° = ' + ftIn(want) + '.', dimAt(cand));
          else add('error', 'Heights', 'Top edge labelled ' + cand.text + ', geometry gives ' + ftIn(want), ftIn(low.inches) + ' low edge + ' + ftIn(slope) + ' × sin ' + tilt + '° (' + ftIn(rise) + ' rise) = ' + ftIn(want) + '.', dimAt(cand), 'Change to ' + ftIn(want) + '.');
        }
      }
    }

    /* 8 · views drawn for a different module */
    grids.filter(g => !g.matched).forEach(g => {
      add('warn', 'Drawing', 'A ' + g.viewLabel + ' on sheet ' + g.page + ' is drawn for a different module', 'Its modules scale to about ' + g.impliedLengthIn.toFixed(0) + ' in long; the specified module is ' + panel.lengthIn + ' in. Heights and lengths taken from this view will be wrong.', gridAt(g, g.page), 'Redraw this view for the specified module.');
    });

    if (!main) add('info', 'Layout', 'No module layout was recognised automatically', 'Use the Measure tool: set the scale on a known dimension, then check spacings by hand.', null);
    const order = { error: 0, warn: 1, info: 2, ok: 3 };
    findings.sort((a, b) => order[a.sev] - order[b.sev]);
    findings.forEach((f, i) => f.id = 'F' + (i + 1));
    return { facts: facts, findings: findings, grids: grids, panel: panel, tilt: tilt, expected: expected, main: main };
  }

  return { parseDim: parseDim, ftIn: ftIn, parseFacts: parseFacts, detectGrids: detectGrids, classifyGrid: classifyGrid, seriesFor: seriesFor, runChecks: runChecks, MID_GAP_IN: MID_GAP_IN };
});
