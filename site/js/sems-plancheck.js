/* SEMS plan checker · page logic
   Loads a PDF in the browser (pdf.js), hands text + linework to SEMSPlanCore, shows the findings,
   and lets the user redline the sheets. Nothing is uploaded; markups are kept in this browser. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), C = window.SEMSPlanCore, NS = 'http://www.w3.org/2000/svg';
  const RED = '#D92D20', BLUE = '#1D4ED8', GREEN = '#067647';
  const S = { doc: null, name: '', size: 0, pages: [], cur: 1, zoom: 1, tool: 'select', markups: [], sel: null, scale: {}, result: null, inputs: {}, undo: [], renderTask: null };
  const HINTS = {
    select: 'Select: click a markup to select it, drag to move it, press Delete to remove it.',
    cloud: 'Cloud: drag a box around the problem area.',
    arrow: 'Arrow: drag from where the note should sit to the thing you are pointing at.',
    note: 'Note: click where the note belongs, then type it in the Markups tab.',
    pen: 'Pen: draw freehand.',
    measure: 'Measure: drag between two points. Set the sheet scale first for real lengths.',
    scale: 'Set scale: drag along a dimension whose real length you know, then type that length.'
  };
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const busy = msg => { $('busy').style.display = msg ? 'flex' : 'none'; if (msg) $('busyMsg').textContent = msg; };
  const key = () => 'sems.plancheck.' + S.name + '.' + S.size;

  /* ───────── load ───────── */
  function whenPdf(fn) { if (window.pdfjsLib) fn(); else window.addEventListener('pdfjs-ready', fn, { once: true }); }
  async function loadFile(file) {
    if (!file) return;
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') { $('startMsg').textContent = 'That file is not a PDF. Export the plan set as a PDF and try again.'; return; }
    busy('Reading the plan set…');
    try {
      const data = new Uint8Array(await file.arrayBuffer());
      const doc = await window.pdfjsLib.getDocument({ data: data, isEvalSupported: false }).promise;
      S.doc = doc; S.name = file.name; S.size = file.size; S.pages = [];
      const max = Math.min(doc.numPages, 80);
      for (let i = 1; i <= max; i++) { busy('Reading sheet ' + i + ' of ' + max + '…'); S.pages.push(await extractPage(await doc.getPage(i), i)); }
      restore();
      analyse();
      $('start').style.display = 'none'; $('work').style.display = 'grid'; $('navNew').style.display = '';
      $('fileName').textContent = file.name + ' · ' + doc.numPages + ' sheet' + (doc.numPages === 1 ? '' : 's') + (doc.numPages > max ? ' (first ' + max + ' read)' : '');
      $('pageSel').innerHTML = S.pages.map(p => '<option value="' + p.n + '">Sheet ' + p.n + (p.label ? ' · ' + esc(p.label) : '') + '</option>').join('');
      const first = S.result && S.result.main ? S.result.main.page : 1;
      S.zoom = 0; await goto(first);
      setTool('select'); renderAll();
      if (!S.pages.some(p => p.segs.length > 50)) $('hint').textContent = 'These sheets look scanned (no CAD linework), so nothing could be measured automatically. You can still redline and measure by hand.';
    } catch (e) {
      $('startMsg').textContent = /password/i.test(String(e && e.message)) ? 'This PDF is password protected. Remove the password and try again.' : 'This file could not be read as a PDF. (' + (e && e.message ? e.message : e) + ')';
    }
    busy('');
  }
  async function extractPage(page, n) {
    const lib = window.pdfjsLib, OPS = lib.OPS, vp = page.getViewport({ scale: 1 });
    const ap = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
    const mul = (m, q) => [m[0] * q[0] + m[2] * q[1], m[1] * q[0] + m[3] * q[1], m[0] * q[2] + m[2] * q[3], m[1] * q[2] + m[3] * q[3], m[0] * q[4] + m[2] * q[5] + m[4], m[1] * q[4] + m[3] * q[5] + m[5]];
    const tc = await page.getTextContent();
    const texts = tc.items.filter(t => t.str && t.str.trim()).map(t => {
      const m = t.transform, p = ap(vp.transform, m[4], m[5]), n = Math.hypot(m[0], m[1]) || 1, hh = (t.height || 0) / 2, ww = (t.width || 0) / 2;
      /* centre of the text run: half its width along the baseline, half its height above it */
      const c = ap(vp.transform, m[4] + (m[0] / n) * ww - (m[1] / n) * hh, m[5] + (m[1] / n) * ww + (m[0] / n) * hh);
      return { s: t.str, x: p[0], y: p[1], cx: c[0], cy: c[1], sz: t.height || 0 };
    });
    const segs = []; let ctm = vp.transform.slice(); const st = [];
    try {
      const ol = await page.getOperatorList();
      for (let k = 0; k < ol.fnArray.length && segs.length < 400000; k++) {
        const fn = ol.fnArray[k], a = ol.argsArray[k];
        if (fn === OPS.save) st.push(ctm.slice());
        else if (fn === OPS.restore) { if (st.length) ctm = st.pop(); }
        else if (fn === OPS.transform) ctm = mul(ctm, a);
        else if (fn === OPS.paintFormXObjectBegin) { st.push(ctm.slice()); if (a && a[0]) ctm = mul(ctm, a[0]); }
        else if (fn === OPS.paintFormXObjectEnd) { if (st.length) ctm = st.pop(); }
        else if (fn === OPS.constructPath) {
          const ops = a[0], c = a[1]; let j = 0, cur = null, start = null;
          const line = (p, q) => segs.push([p[0], p[1], q[0], q[1]]);
          for (const op of ops) {
            if (op === OPS.moveTo) { cur = start = ap(ctm, c[j], c[j + 1]); j += 2; }
            else if (op === OPS.lineTo) { const p = ap(ctm, c[j], c[j + 1]); j += 2; if (cur) line(cur, p); cur = p; }
            else if (op === OPS.curveTo) { cur = ap(ctm, c[j + 4], c[j + 5]); j += 6; }
            else if (op === OPS.curveTo2 || op === OPS.curveTo3) { cur = ap(ctm, c[j + 2], c[j + 3]); j += 4; }
            else if (op === OPS.closePath) { if (cur && start && (cur[0] !== start[0] || cur[1] !== start[1])) line(cur, start); cur = start; }
            else if (op === OPS.rectangle) { const x = c[j], y = c[j + 1], w = c[j + 2], h = c[j + 3]; j += 4; const A = ap(ctm, x, y), B = ap(ctm, x + w, y), D = ap(ctm, x + w, y + h), F = ap(ctm, x, y + h); line(A, B); line(B, D); line(D, F); line(F, A); }
          }
        }
      }
    } catch (e) { /* a sheet whose drawing cannot be parsed is still shown and can be redlined */ }
    /* sheet number from the title block, e.g. A-3 or S-101 */
    const isNo = s => /^[A-Z]{1,2}-?\d{1,3}(\.\d)?$/.test(s), lab = texts.map(t => t.s.trim()).filter(isNo);
    const counts = {}; lab.forEach(s => counts[s] = (counts[s] || 0) + 1);
    /* the tallest such text in the bottom-right corner is the sheet number; failing that, the one written most often */
    const corner = texts.filter(t => isNo(t.s.trim()) && t.cx > vp.width * 0.75 && t.cy > vp.height * 0.8).sort((a, b) => b.sz - a.sz || (b.cx + b.cy) - (a.cx + a.cy))[0];
    const label = corner ? corner.s.trim() : Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || '';
    return { n: n, w: vp.width, h: vp.height, texts: texts, segs: segs, label: label };
  }

  /* ───────── analyse ───────── */
  function panelFromInputs() {
    const i = S.inputs;
    if (i.panelId === 'custom') { const W = +i.W, L = +i.L; return W > 0 && L > 0 ? { model: 'Custom module', widthIn: W, lengthIn: L, wattage: +i.watt || 0 } : null; }
    if (i.panelId && i.panelId !== 'auto') { const p = PANELS.find(p => p.id === i.panelId); if (p) return p; }
    return null;
  }
  function analyse() {
    const inp = { panel: panelFromInputs() || undefined, tiltDeg: S.inputs.tilt, latitude: S.inputs.lat };
    S.result = C.runChecks(S.pages.map(p => ({ n: p.n, texts: p.texts, segs: p.segs })), inp);
    const m = S.result.main;
    if (m && !S.scale[m.page]) S.scale[m.page] = { k: m.inPerUnit, auto: true };
  }

  /* ───────── view ───────── */
  const page = () => S.pages[S.cur - 1];
  async function goto(n) {
    S.cur = Math.max(1, Math.min(S.pages.length, n)); $('pageSel').value = S.cur;
    if (!S.zoom) S.zoom = fitZoom();
    await renderPage();
  }
  function fitZoom() { const v = $('viewer'), p = page(); return Math.max(0.3, Math.min(3, (v.clientWidth - 34) / p.w)); }
  async function renderPage() {
    const p = page(), dpr = Math.min(2, window.devicePixelRatio || 1);
    let sc = S.zoom * dpr; const cap = 5000 / Math.max(p.w, p.h); if (sc > cap) sc = cap;
    const sheet = $('sheet'); sheet.style.width = p.w * S.zoom + 'px'; sheet.style.height = p.h * S.zoom + 'px';
    const cv = $('cv'), pg = await S.doc.getPage(p.n), vp = pg.getViewport({ scale: sc });
    if (S.renderTask) { try { S.renderTask.cancel(); } catch (e) {} }
    cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
    S.renderTask = pg.render({ canvasContext: cv.getContext('2d'), viewport: vp });
    try { await S.renderTask.promise; } catch (e) { /* cancelled by a newer render */ }
    $('overlay').setAttribute('viewBox', '0 0 ' + p.w + ' ' + p.h);
    drawMarkups();
    $('prev').disabled = S.cur <= 1; $('next').disabled = S.cur >= S.pages.length;
  }
  function flash(a) {
    if (!a) return;
    const box = boxOf(a), r = el('rect', { x: box[0], y: box[1], width: box[2] - box[0], height: box[3] - box[1], class: 'flash', rx: 4 }, $('overlay'));
    const v = $('viewer'), z = S.zoom; v.scrollTo({ left: Math.max(0, (box[0] + box[2]) / 2 * z - v.clientWidth / 2 + 16), top: Math.max(0, (box[1] + box[3]) / 2 * z - v.clientHeight / 2 + 16), behavior: 'smooth' });
    setTimeout(() => r.remove(), 1500);
  }
  const boxOf = a => a.w || a.h ? [a.x - 6, a.y - 6, a.x + a.w + 6, a.y + a.h + 6] : [a.x - 42, a.y - 18, a.x + 42, a.y + 18];

  /* ───────── markups: drawing ───────── */
  function cloudPath(x0, y0, x1, y1) {
    const X0 = Math.min(x0, x1), X1 = Math.max(x0, x1), Y0 = Math.min(y0, y1), Y1 = Math.max(y0, y1);
    const side = (ax, ay, bx, by) => { const L = Math.hypot(bx - ax, by - ay), n = Math.max(2, Math.round(L / 13)), r = L / n / 2; let d = ''; for (let i = 1; i <= n; i++) d += ' A ' + r.toFixed(2) + ' ' + r.toFixed(2) + ' 0 0 1 ' + (ax + (bx - ax) * i / n).toFixed(2) + ' ' + (ay + (by - ay) * i / n).toFixed(2); return d; };
    return 'M ' + X0 + ' ' + Y0 + side(X0, Y0, X1, Y0) + side(X1, Y0, X1, Y1) + side(X1, Y1, X0, Y1) + side(X0, Y1, X0, Y0) + ' Z';
  }
  function wrap(text, n) {
    const out = []; String(text || '').split(/\n/).forEach(par => { let line = ''; par.split(/\s+/).forEach(w => { if ((line + ' ' + w).trim().length > n && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); }); if (line) out.push(line); });
    return out;
  }
  function label(g, m, x, y, pw, above) {
    const col = m.status === 'done' ? GREEN : RED;
    el('circle', { cx: x, cy: y, r: 8, fill: col, stroke: '#fff', 'stroke-width': 1 }, g);
    const t = el('text', { x: x, y: y + 3.2, 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 800, fill: '#fff', 'font-family': 'Arial, sans-serif' }, g); t.textContent = m.n;
    const lines = wrap(m.text, 34).slice(0, 6); if (!lines.length) return;
    const w = Math.min(190, Math.max.apply(null, lines.map(l => l.length)) * 4.5 + 10), h = lines.length * 10 + 7;
    let bx = x + 11, by = y - 8; if (bx + w > pw) bx = x - 11 - w;
    if (above && y - h - 11 > 2) { by = y - h - 11; bx = Math.max(2, Math.min(pw - w - 2, x - 4)); }
    el('rect', { x: bx, y: by, width: w, height: h, fill: '#fff', 'fill-opacity': .94, stroke: col, 'stroke-width': .8, rx: 2 }, g);
    lines.forEach((l, i) => { const tt = el('text', { x: bx + 5, y: by + 10 + i * 10, 'font-size': 8, fill: '#111', 'font-family': 'Arial, sans-serif' }, g); tt.textContent = l; });
  }
  function drawOne(svg, m, pw, interactive) {
    const g = el('g', { class: 'mk' + (interactive && S.sel === m.id ? ' sel' : ''), 'data-id': m.id }, svg), col = m.type === 'measure' ? BLUE : (m.status === 'done' ? GREEN : RED), p = m.pts;
    const stroke = { fill: 'none', stroke: col, 'stroke-width': 1.6, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
    let d = '';
    if (m.type === 'cloud') d = cloudPath(p[0], p[1], p[2], p[3]);
    else if (m.type === 'arrow' || m.type === 'measure') d = 'M ' + p[0] + ' ' + p[1] + ' L ' + p[2] + ' ' + p[3];
    else if (m.type === 'pen') d = 'M ' + p.map((v, i) => v.toFixed(1) + (i % 2 ? (i < p.length - 1 ? ' L' : '') : '')).join(' ');
    else if (m.type === 'note') d = 'M ' + (p[0] - 8) + ' ' + p[1] + ' h 16';
    el('path', { d: d, class: 'hl', fill: 'none', stroke: 'transparent', 'stroke-width': 12, 'stroke-linecap': 'round' }, g);
    if (m.type !== 'note') el('path', Object.assign({ d: d }, stroke), g);
    if (m.type === 'arrow') {
      const a = Math.atan2(p[3] - p[1], p[2] - p[0]), s = 9;
      el('path', { d: 'M ' + p[2] + ' ' + p[3] + ' L ' + (p[2] - s * Math.cos(a - .4)) + ' ' + (p[3] - s * Math.sin(a - .4)) + ' L ' + (p[2] - s * Math.cos(a + .4)) + ' ' + (p[3] - s * Math.sin(a + .4)) + ' Z', fill: col }, g);
      label(g, m, p[0], p[1], pw);
    } else if (m.type === 'cloud') label(g, m, Math.min(p[0], p[2]), Math.min(p[1], p[3]), pw, true);
    else if (m.type === 'note') label(g, m, p[0], p[1], pw);
    else if (m.type === 'pen') { if (m.text) label(g, m, p[0], p[1], pw); }
    else if (m.type === 'measure') {
      const a = Math.atan2(p[3] - p[1], p[2] - p[0]), nx = -Math.sin(a) * 5, ny = Math.cos(a) * 5;
      [[p[0], p[1]], [p[2], p[3]]].forEach(q => el('path', Object.assign({ d: 'M ' + (q[0] - nx) + ' ' + (q[1] - ny) + ' L ' + (q[0] + nx) + ' ' + (q[1] + ny) }, stroke), g));
      const txt = measureText(m), mx = (p[0] + p[2]) / 2, my = (p[1] + p[3]) / 2, w = txt.length * 5 + 8;
      el('rect', { x: mx - w / 2, y: my - 14, width: w, height: 12, fill: '#fff', 'fill-opacity': .94, stroke: BLUE, 'stroke-width': .6, rx: 2 }, g);
      const t = el('text', { x: mx, y: my - 5, 'text-anchor': 'middle', 'font-size': 8.5, 'font-weight': 700, fill: BLUE, 'font-family': 'Arial, sans-serif' }, g); t.textContent = txt;
    }
    return g;
  }
  function measureText(m) {
    const len = Math.hypot(m.pts[2] - m.pts[0], m.pts[3] - m.pts[1]), sc = S.scale[m.page];
    return sc ? C.ftIn(len * sc.k) + ' (' + (len * sc.k).toFixed(1) + ' in)' : 'set scale to measure';
  }
  function drawMarkups() {
    const svg = $('overlay'); svg.innerHTML = '';
    const p = page(); S.markups.filter(m => m.page === p.n).forEach(m => drawOne(svg, m, p.w, true));
  }

  /* ───────── markups: editing ───────── */
  function addMarkup(m, quiet) {
    m.id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    m.n = S.markups.reduce((a, x) => Math.max(a, x.n), 0) + 1; m.status = 'open'; m.text = m.text || '';
    S.markups.push(m); S.undo.push(m.id); S.sel = m.id; save();
    if (!quiet) { drawMarkups(); renderMarkups(); }
    return m;
  }
  function removeMarkup(id) {
    const i = S.markups.findIndex(m => m.id === id); if (i < 0) return;
    S.markups.splice(i, 1); if (S.sel === id) S.sel = null; S.undo = S.undo.filter(x => x !== id);
    save(); drawMarkups(); renderMarkups(); renderFindings();
  }
  function select(id, focusNote) {
    S.sel = id; drawMarkups(); renderMarkups();
    if (id && focusNote) { showTab('M'); const t = document.querySelector('.mkItem[data-id="' + id + '"] textarea'); if (t) { t.scrollIntoView({ block: 'nearest' }); t.focus(); } }
  }
  function setTool(t) {
    S.tool = t; document.querySelectorAll('#toolbar [data-tool]').forEach(b => { const on = b.dataset.tool === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $('overlay').classList.toggle('draw', t !== 'select'); $('hint').textContent = HINTS[t] + scaleNote(); hideScalePop();
  }
  function scaleNote() { const sc = S.scale[S.cur]; return sc ? '  Scale on this sheet: 1 in on paper = ' + (sc.k * 72 / 12).toFixed(1) + ' ft' + (sc.auto ? ' (set from the module layout; other views on the sheet may differ).' : '.') : '  No scale set on this sheet.'; }
  function pt(ev) { const svg = $('overlay'), m = svg.getScreenCTM().inverse(), q = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m); return [q.x, q.y]; }

  let drag = null;
  function onDown(ev) {
    if (ev.button > 0) return;
    const p = pt(ev), svg = $('overlay'); svg.setPointerCapture(ev.pointerId);
    if (S.tool === 'select') {
      const g = ev.target.closest && ev.target.closest('.mk');
      if (!g) { if (S.sel) select(null); return; }
      const m = S.markups.find(x => x.id === g.dataset.id); select(m.id);
      drag = { mode: 'move', m: m, start: p, orig: m.pts.slice(), moved: false };
    } else if (S.tool === 'note') {
      const m = addMarkup({ page: S.cur, type: 'note', pts: p }); setTool('select'); select(m.id, true);
    } else {
      drag = { mode: S.tool, start: p, pts: S.tool === 'pen' ? p.slice() : [p[0], p[1], p[0], p[1]], prev: null };
    }
    ev.preventDefault();
  }
  function onMove(ev) {
    if (!drag) return;
    const p = pt(ev);
    if (drag.mode === 'move') {
      const dx = p[0] - drag.start[0], dy = p[1] - drag.start[1]; if (Math.hypot(dx, dy) > 1.5) drag.moved = true;
      drag.m.pts = drag.orig.map((v, i) => v + (i % 2 ? dy : dx)); drawMarkups();
    } else {
      if (drag.mode === 'pen') { const n = drag.pts.length; if (Math.hypot(p[0] - drag.pts[n - 2], p[1] - drag.pts[n - 1]) > 1.2) drag.pts.push(p[0], p[1]); }
      else { drag.pts[2] = p[0]; drag.pts[3] = p[1]; }
      if (drag.prev) drag.prev.remove();
      const type = drag.mode === 'scale' ? 'measure' : drag.mode;
      drag.prev = drawOne($('overlay'), { id: '_', n: '', type: type, pts: drag.pts, page: S.cur, text: '', status: 'open' }, page().w, false);
      if (drag.mode === 'scale') { const t = drag.prev.querySelector('text'); if (t) t.textContent = 'known length'; }
    }
  }
  function onUp() {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.mode === 'move') { if (d.moved) { save(); renderMarkups(); } return; }
    if (d.prev) d.prev.remove();
    const p = d.pts, size = d.mode === 'pen' ? p.length : Math.hypot(p[2] - p[0], p[3] - p[1]);
    if ((d.mode === 'pen' && size < 6) || (d.mode !== 'pen' && size < 5)) { $('hint').textContent = 'That was too small to keep. ' + HINTS[d.mode]; return; }
    if (d.mode === 'scale') { showScalePop(p); return; }
    const m = addMarkup({ page: S.cur, type: d.mode, pts: p });
    if (d.mode === 'cloud' || d.mode === 'arrow') { setTool('select'); select(m.id, true); }
  }
  function showScalePop(p) {
    S.pendingScale = p; $('scalePop').style.display = 'flex'; $('scaleErr').textContent = '';
    $('scaleMsg').textContent = 'You marked a line ' + (Math.hypot(p[2] - p[0], p[3] - p[1]) / 72).toFixed(2) + ' in long on paper.'; $('scaleVal').value = ''; $('scaleVal').focus();
    S.scalePrev = drawOne($('overlay'), { id: '_', n: '', type: 'measure', pts: p, page: S.cur, text: '', status: 'open' }, page().w, false);
  }
  function hideScalePop() { $('scalePop').style.display = 'none'; S.pendingScale = null; if (S.scalePrev) { S.scalePrev.remove(); S.scalePrev = null; } }
  function applyScale() {
    const v = $('scaleVal').value.trim(); let inches = C.parseDim(v); if (inches == null && /^\d+(\.\d+)?$/.test(v)) inches = +v;
    if (!(inches > 0)) { $('scaleErr').textContent = 'Type a length like 20\'-8" or 248" (a plain number means inches).'; return; }
    const p = S.pendingScale; S.scale[S.cur] = { k: inches / Math.hypot(p[2] - p[0], p[3] - p[1]), auto: false };
    hideScalePop(); save(); setTool('measure'); drawMarkups();
  }

  /* ───────── side panel ───────── */
  function showTab(t) { ['F', 'M', 'D'].forEach(k => { $('tab' + k).setAttribute('aria-selected', k === t); $('pane' + k).classList.toggle('on', k === t); }); }
  const SEV = { error: 'Issue', warn: 'Check', info: 'Note', ok: 'OK' };
  function renderFindings() {
    const r = S.result, f = r.findings, n = s => f.filter(x => x.sev === s).length;
    const can = f.filter(x => (x.sev === 'error' || x.sev === 'warn') && x.anchor && !S.markups.some(m => m.fid === x.key));
    let h = '<div class="sum"><span class="s-error">' + n('error') + ' issue' + (n('error') === 1 ? '' : 's') + '</span><span class="s-warn">' + n('warn') + ' to check</span><span class="s-ok">' + n('ok') + ' OK</span></div>';
    h += '<div class="row" style="display:flex;gap:6px;margin-bottom:10px"><button class="btn primary" id="rlAll"' + (can.length ? '' : ' disabled') + '>Redline all ' + (can.length || '') + ' on the sheets</button></div>';
    if (!f.length) h += '<p class="empty">Nothing could be read from this plan set automatically. Use the tools above to measure and redline by hand.</p>';
    f.forEach(x => {
      const done = S.markups.some(m => m.fid === x.key);
      h += '<div class="card ' + x.sev + '"><div class="tag">' + SEV[x.sev] + ' · ' + esc(x.group) + (x.page ? ' · sheet ' + x.page : '') + '</div><h3>' + esc(x.title) + '</h3><p>' + esc(x.detail) + '</p>' + (x.fix ? '<p class="fix">Fix: ' + esc(x.fix) + '</p>' : '') +
        (x.page ? '<div class="row"><button class="btn" data-show="' + x.key + '">Show on sheet</button>' + (x.anchor && x.sev !== 'ok' ? '<button class="btn" data-rl="' + x.key + '"' + (done ? ' disabled' : '') + '>' + (done ? 'Redlined' : 'Redline it') + '</button>' : '') + '</div>' : '') + '</div>';
    });
    $('paneF').innerHTML = h; $('tabF').textContent = 'Findings (' + (n('error') + n('warn')) + ')';
  }
  function findingByKey(k) { return S.result.findings.find(x => x.key === k); }
  function redline(x, quiet) {
    if (!x || !x.anchor || S.markups.some(m => m.fid === x.key)) return null;
    const b = boxOf(x.anchor);
    return addMarkup({ page: x.page, type: 'cloud', pts: b, text: x.title + (x.fix ? '. ' + x.fix : ''), fid: x.key }, quiet);
  }
  function renderMarkups() {
    const list = S.markups.slice().sort((a, b) => a.n - b.n);
    let h = list.length ? '' : '<p class="empty">No markups yet. Pick Cloud, Arrow or Note above and mark the sheet, or use “Redline it” on a finding.</p>';
    list.forEach(m => {
      const kind = { cloud: 'Cloud', arrow: 'Arrow', note: 'Note', pen: 'Pen', measure: 'Measurement' }[m.type];
      h += '<div class="mkItem' + (S.sel === m.id ? ' sel' : '') + '" data-id="' + m.id + '"><div class="top"><span class="num' + (m.status === 'done' ? ' done' : '') + '">' + m.n + '</span><b>' + kind + '</b><span class="tag">sheet ' + m.page + (m.status === 'done' ? ' · resolved' : '') + (m.type === 'measure' ? ' · ' + esc(measureText(m)) : '') + '</span></div>' +
        '<label class="tag" for="t_' + m.id + '">Note for the engineer</label><textarea id="t_' + m.id + '" data-note="' + m.id + '" placeholder="What is wrong and what it should be">' + esc(m.text) + '</textarea>' +
        '<div class="row"><button class="btn" data-go="' + m.id + '">Go to</button><button class="btn" data-done="' + m.id + '">' + (m.status === 'done' ? 'Reopen' : 'Mark resolved') + '</button><button class="btn danger" data-rm="' + m.id + '">Delete</button></div></div>';
    });
    $('paneM').innerHTML = h; $('tabM').textContent = 'Markups (' + list.length + ')';
    $('undo').disabled = !S.undo.length; $('del').disabled = !S.sel;
  }
  function renderData() {
    const r = S.result, f = r.facts, i = S.inputs, v = (x, fn) => x ? (fn ? fn(x.value) : x.value) + ' <span class="tag">sheet ' + x.page + '</span>' : '<span class="tag">not found</span>';
    const p = r.panel;
    let h = '<div class="fld"><label for="inPanel">Module</label><select id="inPanel"><option value="auto">Read from the plan' + (f.panel ? ' (' + esc(f.panel.value.model) + ')' : ' (not found)') + '</option>' +
      PANELS.map(q => '<option value="' + q.id + '">' + esc(q.manufacturer + ' ' + q.model + ' · ' + q.wattage + ' W') + '</option>').join('') + '<option value="custom">Custom size…</option></select>' +
      '<small>' + (p ? 'Using ' + esc(p.model) + ': ' + p.widthIn + ' in wide × ' + p.lengthIn + ' in long.' : 'Choose the module so spacing can be checked.') + '</small></div>' +
      '<div id="customBox" style="display:none"><div class="two"><div class="fld"><label for="inW">Width (in)</label><input id="inW" type="number" step="0.1" min="20" max="70"></div><div class="fld"><label for="inL">Length (in)</label><input id="inL" type="number" step="0.1" min="40" max="110"></div></div><div class="fld"><label for="inWatt">Watts</label><input id="inWatt" type="number" min="100" max="900"></div></div>' +
      '<div class="two"><div class="fld"><label for="inTilt">Tilt (degrees)</label><input id="inTilt" type="number" min="0" max="60" step="0.5" placeholder="' + (f.tilt ? f.tilt.value : '') + '"><small>' + (f.tilt ? 'Plan says ' + f.tilt.value + '°' : 'Not found on the plan') + '</small></div>' +
      '<div class="fld"><label for="inLat">Site latitude</label><input id="inLat" type="number" min="-65" max="65" step="0.1"><small>For the row shading note</small></div></div>' +
      '<button class="btn primary" id="rerun" style="width:100%;margin-bottom:14px">Run the checks again</button>';
    h += '<div class="tag">Read from the sheets</div><table class="read">' +
      '<tr><td>Modules</td><td>' + v(f.modules) + '</td></tr><tr><td>DC rating</td><td>' + v(f.dcW, x => x.toLocaleString() + ' W') + '</td></tr>' +
      '<tr><td>Series title</td><td>' + v(f.series, x => 'Avans ' + x + '.0') + '</td></tr><tr><td>Tilt</td><td>' + v(f.tilt, x => x + '°') + '</td></tr><tr><td>Azimuth</td><td>' + v(f.azimuth, x => x + '°') + '</td></tr>' +
      '<tr><td>Wind speed</td><td>' + v(f.wind, x => x + ' mph') + '</td></tr><tr><td>Foundation</td><td>' + v(f.pier, x => x.dia + ' in dia × ' + x.deep + ' in deep') + '</td></tr>' +
      '<tr><td>Labelled dimensions</td><td>' + f.dims.length + '</td></tr></table>';
    const e = r.expected;
    if (e) h += '<div class="tag">What the hardware needs</div><table class="read"><tr><td>Series</td><td>Avans ' + e.series + '.0, ' + e.railIn + ' in main rail</td></tr><tr><td>Post spacing</td><td>' + C.ftIn(e.postSpacingIn) + ' (rail + 6 in)</td></tr><tr><td>Module run</td><td>' + C.ftIn(e.moduleRunIn) + '</td></tr><tr><td>Gap between module blocks</td><td>' + e.blockGapIn.toFixed(1) + ' in</td></tr><tr><td>Table up the slope</td><td>' + C.ftIn(e.tableSlopeIn) + '</td></tr></table>';
    if (r.grids.length) {
      h += '<div class="tag">Layouts measured on the sheets</div><table class="read">';
      r.grids.forEach(g => { h += '<tr><td>Sheet ' + g.page + ', ' + esc(g.viewLabel) + '</td><td>' + g.modules + ' modules, ' + g.sections + ' sections' + (g.pitch ? '<br>sections ' + C.ftIn(g.pitch * g.inPerUnit) + ' apart' : '') + (g.rowPitch ? '<br>rows ' + C.ftIn(g.rowPitch * g.inPerUnit) + ' apart' : '') + (g.matched ? '' : '<br>drawn for a ' + g.impliedLengthIn.toFixed(0) + ' in module') + '</td></tr>'; });
      h += '</table>';
    }
    $('paneD').innerHTML = h;
    $('inPanel').value = i.panelId || 'auto'; $('customBox').style.display = i.panelId === 'custom' ? '' : 'none';
    $('inW').value = i.W || ''; $('inL').value = i.L || ''; $('inWatt').value = i.watt || ''; $('inTilt').value = i.tilt == null ? '' : i.tilt; $('inLat').value = i.lat == null ? '' : i.lat;
  }
  function keyFindings() { S.result.findings.forEach(x => { x.key = [x.group, x.page, x.title].join('|'); }); }
  function renderAll() { keyFindings(); renderFindings(); renderMarkups(); renderData(); }

  /* ───────── persistence ───────── */
  function save() { try { localStorage.setItem(key(), JSON.stringify({ v: 1, markups: S.markups, scale: S.scale, inputs: S.inputs })); } catch (e) {} }
  function restore() {
    S.markups = []; S.scale = {}; S.inputs = {}; S.undo = []; S.sel = null;
    try { const d = JSON.parse(localStorage.getItem(key()) || 'null'); if (d && d.v === 1) { S.markups = (d.markups || []).filter(validMarkup); S.scale = d.scale || {}; S.inputs = d.inputs || {}; } } catch (e) {}
    /* latitude typed in the configurator, if any */
    if (S.inputs.lat == null) { try { const m = /"siteLatitude"\s*:\s*"?(-?\d+(?:\.\d+)?)/.exec(localStorage.getItem('sems_array_builder_v2') || ''); if (m) S.inputs.lat = +m[1]; } catch (e) {} }
  }
  function validMarkup(m) { return m && typeof m.id === 'string' && ['cloud', 'arrow', 'note', 'pen', 'measure'].indexOf(m.type) >= 0 && Array.isArray(m.pts) && m.pts.length >= 2 && m.pts.every(v => typeof v === 'number' && isFinite(v)) && m.page >= 1 && m.page <= S.pages.length; }
  function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  function exportMarkups() {
    if (!S.markups.length) { $('hint').textContent = 'There are no markups to download yet.'; return; }
    download(S.name.replace(/\.pdf$/i, '') + ' - markups.json', JSON.stringify({ app: 'sems-plancheck', v: 1, file: { name: S.name, pages: S.pages.length }, markups: S.markups, scale: S.scale }, null, 1), 'application/json');
    $('hint').textContent = 'Markups file downloaded. Anyone with the same PDF can load it here with “Load markups”.';
  }
  async function importMarkups(file) {
    try {
      const d = JSON.parse(await file.text());
      if (!d || d.app !== 'sems-plancheck' || !Array.isArray(d.markups)) throw new Error('not a markups file');
      const ok = d.markups.filter(validMarkup);
      S.markups = ok.map((m, i) => ({ id: 'm' + i + Math.random().toString(36).slice(2, 7), n: +m.n || i + 1, page: m.page, type: m.type, pts: m.pts, text: String(m.text || '').slice(0, 2000), status: m.status === 'done' ? 'done' : 'open', fid: typeof m.fid === 'string' ? m.fid : undefined }));
      if (d.scale && typeof d.scale === 'object') Object.keys(d.scale).forEach(k => { const s = d.scale[k]; if (s && s.k > 0) S.scale[k] = { k: +s.k, auto: !!s.auto }; });
      S.undo = []; S.sel = null; save(); drawMarkups(); renderAll(); showTab('M');
      $('hint').textContent = ok.length + ' markup' + (ok.length === 1 ? '' : 's') + ' loaded' + (d.file && d.file.name && d.file.name !== S.name ? ' (made on “' + d.file.name + '”; check they line up).' : '.');
    } catch (e) { $('hint').textContent = 'That file is not a SEMS Plan Check markups file.'; }
  }

  /* ───────── marked-up PDF (print) ───────── */
  async function printSet() {
    busy('Preparing the marked-up set…');
    const r = S.result, root = $('printRoot'), f = r.findings.filter(x => x.sev !== 'ok'), list = S.markups.slice().sort((a, b) => a.n - b.n);
    const sheets = [...new Set(list.map(m => m.page))].sort((a, b) => a - b);
    let h = '<div class="p-page"><p class="p-h">Plan check: ' + esc(S.name) + '</p><p class="p-sub">Checked ' + new Date().toLocaleDateString() + ' with SEMS Plan Check against Avans racking rules. ' + f.filter(x => x.sev === 'error').length + ' issues, ' + f.filter(x => x.sev === 'warn').length + ' to check, ' + list.length + ' markups. This is a drafting and coordination check; it does not replace the engineer of record\'s review.</p>';
    if (list.length) { h += '<table class="p-t"><tr><th style="width:5%">No.</th><th style="width:8%">Sheet</th><th style="width:10%">Status</th><th>Markup note</th></tr>' + list.map(m => '<tr><td>' + m.n + '</td><td>' + m.page + (S.pages[m.page - 1].label ? ' (' + esc(S.pages[m.page - 1].label) + ')' : '') + '</td><td>' + (m.status === 'done' ? 'Resolved' : 'Open') + '</td><td>' + esc(m.text || (m.type === 'measure' ? 'Measured ' + measureText(m) : '(no note)')) + '</td></tr>').join('') + '</table>'; }
    if (f.length) { h += '<table class="p-t"><tr><th style="width:8%">Type</th><th style="width:7%">Sheet</th><th style="width:27%">Finding</th><th>Detail</th><th style="width:22%">Fix</th></tr>' + f.map(x => '<tr><td>' + SEV[x.sev] + '</td><td>' + (x.page || '') + '</td><td>' + esc(x.title) + '</td><td>' + esc(x.detail) + '</td><td>' + esc(x.fix) + '</td></tr>').join('') + '</table>'; }
    h += '</div>'; root.innerHTML = h;
    for (const n of sheets) {
      busy('Preparing sheet ' + n + '…');
      const p = S.pages[n - 1], pg = await S.doc.getPage(n), vp = pg.getViewport({ scale: Math.min(2.4, 3400 / Math.max(p.w, p.h)) }), cv = document.createElement('canvas');
      cv.width = Math.round(vp.width); cv.height = Math.round(vp.height); await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
      const wrapEl = document.createElement('div'); wrapEl.className = 'p-page';
      wrapEl.innerHTML = '<div class="p-sheet"><img alt="Sheet ' + n + '" src="' + cv.toDataURL('image/jpeg', 0.9) + '"></div><p class="p-cap">Sheet ' + n + (p.label ? ' (' + esc(p.label) + ')' : '') + ' · markups ' + list.filter(m => m.page === n).map(m => m.n).join(', ') + '</p>';
      const svg = el('svg', { viewBox: '0 0 ' + p.w + ' ' + p.h }, wrapEl.querySelector('.p-sheet')); list.filter(m => m.page === n).forEach(m => drawOne(svg, m, p.w, false));
      root.appendChild(wrapEl);
    }
    await Promise.all([...root.querySelectorAll('img')].map(im => im.decode ? im.decode().catch(() => {}) : null));
    busy(''); $('hint').textContent = 'In the print dialog choose “Save as PDF”' + (sheets.length ? '.' : '. Only the findings list is included because no sheet has markups yet.');
    window.print();
  }

  /* ───────── wiring ───────── */
  function init() {
    const drop = $('drop'), file = $('file');
    drop.addEventListener('click', () => file.click());
    drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } });
    ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', e => whenPdf(() => loadFile(e.dataTransfer.files[0])));
    file.addEventListener('change', () => whenPdf(() => loadFile(file.files[0])));
    /* a plan set passed across from the configurator ("Mark up in Plan Check") */
    if (/from=configurator/.test(location.hash)) {
      try {
        const raw = localStorage.getItem('sems_plancheck_handoff'); localStorage.removeItem('sems_plancheck_handoff');
        const h = raw ? JSON.parse(raw) : null;
        if (h && h.b64 && Date.now() - h.at < 10 * 60 * 1000) {
          const bin = atob(h.b64), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          whenPdf(() => loadFile(new File([bytes], String(h.name || 'SEMS-plan-set.pdf').replace(/[^\w.\- ]+/g, ''), { type: 'application/pdf' })));
        } else $('startMsg').textContent = 'The plan set did not come across. Download the PDF from the configurator and drop it here.';
      } catch (e) { $('startMsg').textContent = 'The plan set did not come across. Download the PDF from the configurator and drop it here.'; }
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    }
    window.addEventListener('dragover', e => e.preventDefault()); window.addEventListener('drop', e => e.preventDefault());
    $('navNew').addEventListener('click', e => { e.preventDefault(); location.reload(); });

    document.querySelectorAll('#toolbar [data-tool]').forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool)));
    const svg = $('overlay'); svg.addEventListener('pointerdown', onDown); svg.addEventListener('pointermove', onMove); svg.addEventListener('pointerup', onUp); svg.addEventListener('pointercancel', () => { if (drag && drag.prev) drag.prev.remove(); drag = null; });
    $('undo').addEventListener('click', () => { const id = S.undo.pop(); if (id) removeMarkup(id); });
    $('del').addEventListener('click', () => { if (S.sel) removeMarkup(S.sel); });
    $('prev').addEventListener('click', () => goto(S.cur - 1).then(() => setTool(S.tool)));
    $('next').addEventListener('click', () => goto(S.cur + 1).then(() => setTool(S.tool)));
    $('pageSel').addEventListener('change', e => goto(+e.target.value).then(() => setTool(S.tool)));
    $('zin').addEventListener('click', () => { S.zoom = Math.min(6, S.zoom * 1.3); renderPage(); });
    $('zout').addEventListener('click', () => { S.zoom = Math.max(0.2, S.zoom / 1.3); renderPage(); });
    $('zfit').addEventListener('click', () => { S.zoom = fitZoom(); renderPage(); });
    $('scaleOk').addEventListener('click', applyScale); $('scaleCancel').addEventListener('click', hideScalePop);
    $('scaleVal').addEventListener('keydown', e => { if (e.key === 'Enter') applyScale(); if (e.key === 'Escape') hideScalePop(); });
    ['F', 'M', 'D'].forEach(k => $('tab' + k).addEventListener('click', () => showTab(k)));

    $('paneF').addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'rlAll') { const todo = S.result.findings.filter(x => (x.sev === 'error' || x.sev === 'warn') && x.anchor); todo.forEach(x => redline(x, true)); drawMarkups(); renderAll(); showTab('M'); $('hint').textContent = 'Every issue is now marked on its sheet. Edit the notes in the Markups tab, then save the marked-up PDF.'; return; }
      const x = findingByKey(b.dataset.show || b.dataset.rl); if (!x) return;
      if (x.page !== S.cur) await goto(x.page);
      if (b.dataset.rl) { const m = redline(x); renderFindings(); if (m) select(m.id); }
      flash(x.anchor);
    });
    $('paneM').addEventListener('input', e => { const id = e.target.dataset.note; if (!id) return; const m = S.markups.find(x => x.id === id); if (m) { m.text = e.target.value; save(); if (m.page === S.cur) drawMarkups(); } });
    $('paneM').addEventListener('focusin', e => { const id = e.target.dataset.note; if (id && S.sel !== id) { S.sel = id; drawMarkups(); document.querySelectorAll('.mkItem').forEach(n => n.classList.toggle('sel', n.dataset.id === id)); $('del').disabled = false; } });
    $('paneM').addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      const id = b.dataset.go || b.dataset.done || b.dataset.rm, m = S.markups.find(x => x.id === id); if (!m) return;
      if (b.dataset.rm) return removeMarkup(id);
      if (b.dataset.done) { m.status = m.status === 'done' ? 'open' : 'done'; save(); drawMarkups(); renderMarkups(); return; }
      if (m.page !== S.cur) await goto(m.page);
      select(id); const xs = m.pts.filter((v, i) => i % 2 === 0), ys = m.pts.filter((v, i) => i % 2 === 1);
      flash({ x: Math.min.apply(null, xs), y: Math.min.apply(null, ys), w: Math.max.apply(null, xs) - Math.min.apply(null, xs) || 1, h: Math.max.apply(null, ys) - Math.min.apply(null, ys) || 1 });
    });
    $('paneD').addEventListener('change', e => { if (e.target.id === 'inPanel') $('customBox').style.display = e.target.value === 'custom' ? '' : 'none'; });
    $('paneD').addEventListener('click', e => {
      if (e.target.id !== 'rerun') return;
      const num = id => { const v = $(id).value.trim(); return v === '' ? null : +v; };
      S.inputs = { panelId: $('inPanel').value, W: num('inW'), L: num('inL'), watt: num('inWatt'), tilt: num('inTilt'), lat: num('inLat') };
      if (S.inputs.panelId === 'custom' && !(S.inputs.W > 0 && S.inputs.L > 0)) { $('hint').textContent = 'Enter the custom module width and length in inches, then run the checks again.'; return; }
      Object.keys(S.scale).forEach(k => { if (S.scale[k].auto) delete S.scale[k]; });
      save(); analyse(); renderAll(); showTab('F'); drawMarkups(); setTool(S.tool);
    });
    $('btnPrint').addEventListener('click', printSet);
    $('btnSave').addEventListener('click', exportMarkups);
    $('btnLoad').addEventListener('click', () => $('mkFile').click());
    $('mkFile').addEventListener('change', e => { if (e.target.files[0]) importMarkups(e.target.files[0]); e.target.value = ''; });
    window.addEventListener('afterprint', () => { $('printRoot').innerHTML = ''; });
    document.addEventListener('keydown', e => {
      if (!S.doc || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      const map = { v: 'select', c: 'cloud', a: 'arrow', n: 'note', p: 'pen', m: 'measure' };
      if (map[e.key.toLowerCase()] && !e.metaKey && !e.ctrlKey && !e.altKey) setTool(map[e.key.toLowerCase()]);
      else if ((e.key === 'Delete' || e.key === 'Backspace') && S.sel) { e.preventDefault(); removeMarkup(S.sel); }
      else if (e.key === 'Escape') { hideScalePop(); select(null); setTool('select'); }
    });
    window.SEMSPlanCheck = { state: S, loadFile: f => new Promise(res => whenPdf(() => loadFile(f).then(res))) };
  }
  init();
})();
