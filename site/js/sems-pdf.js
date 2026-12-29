/* SEMS plan set → vector PDF. No library: the sheets are simple SVG (rect, line, circle, polygon, path, text),
   so each one is rewritten as PDF drawing operators. Text stays text (selectable, searchable, readable by Plan Check).
     SEMSPdf.build(sheets, { size: [34, 22] | [17, 11], title, measure, deflate }) → Promise<Uint8Array>
   `measure(text, sizePx, bold)` gives text width in px (the page passes a canvas measurer); without it a Helvetica
   width table is used. `deflate(bytes)` → Promise<Uint8Array> compresses page streams when given. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.SEMSPdf = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  /* Helvetica widths (1/1000 em) for the characters the sheets use; anything else counts as 556. */
  const WN = { ' ': 278, '!': 278, '"': 355, '#': 556, '$': 556, '%': 889, '&': 667, "'": 191, '(': 333, ')': 333, '*': 389, '+': 584, ',': 278, '-': 333, '.': 278, '/': 278, ':': 278, ';': 278, '<': 584, '=': 584, '>': 584, '?': 556, '@': 1015,
    A: 667, B: 667, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 500, K: 667, L: 556, M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722, S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611, '[': 278, ']': 278, '_': 556,
    a: 556, b: 556, c: 500, d: 556, e: 556, f: 278, g: 556, h: 556, i: 222, j: 222, k: 500, l: 222, m: 833, n: 556, o: 556, p: 556, q: 556, r: 333, s: 500, t: 278, u: 556, v: 500, w: 722, x: 500, y: 500, z: 500,
    '°': 400, '·': 278, '×': 584, '½': 834, '¼': 834, '¾': 834, '²': 333, '³': 333, 'µ': 556, '–': 556, '—': 1000, '…': 1000, '’': 222, '‘': 222, '“': 333, '”': 333, '•': 350 };
  const WB = Object.assign({}, WN, { '!': 333, '"': 474, "'": 238, ':': 333, ';': 333, A: 722, B: 722, J: 556, K: 722, L: 611, a: 556, b: 611, c: 556, d: 611, f: 333, g: 611, h: 611, i: 278, j: 278, k: 556, l: 278, m: 889, n: 611, o: 611, p: 611, q: 611, r: 389, s: 556, t: 333, u: 611, v: 556, w: 778, x: 556, y: 556, '’': 278, '‘': 278, '“': 500, '”': 500 });
  const tableWidth = (t, size, bold) => { const W = bold ? WB : WN; let w = 0; for (const ch of t) w += W[ch] == null ? (/[0-9]/.test(ch) ? 556 : 556) : W[ch]; return w * size / 1000; };
  /* characters outside Latin-1 that WinAnsi places elsewhere, and the ones drawn with the Symbol font */
  const WIN = { '–': 0x96, '—': 0x97, '…': 0x85, '’': 0x92, '‘': 0x91, '“': 0x93, '”': 0x94, '•': 0x95, 'μ': 0xB5 };
  const SYM = { 'θ': 0x71, 'φ': 0x66, 'λ': 0x6C, 'Ω': 0x57, '√': 0xD6, '≤': 0xA3, '≥': 0xB3, '′': 0xA2, '″': 0xB2 };
  const SPELL = { '⅛': ' 1/8', '⅜': ' 3/8', '⅝': ' 5/8', '⅞': ' 7/8', '⁴': '^4', '−': '-', '≈': '~', '\u00a0': ' ' };
  const plain = s => { let o = ''; for (const ch of String(s)) o += SPELL[ch] != null ? SPELL[ch] : ch; return o; };
  /* text → runs of [font, bytes]: F1/F2 Helvetica (regular/bold), F3 Symbol */
  function runs(text, bold) {
    const out = []; let cur = null;
    for (const ch of plain(text)) {
      let font = bold ? 'F2' : 'F1', code = ch.charCodeAt(0);
      if (SYM[ch] != null) { font = 'F3'; code = SYM[ch]; } else if (WIN[ch] != null) code = WIN[ch]; else if (code > 255 || (code > 126 && code < 160)) code = 63;
      if (!cur || cur.font !== font) out.push(cur = { font: font, bytes: [] });
      cur.bytes.push(code);
    }
    return out;
  }
  const pdfStr = bytes => '(' + bytes.map(b => (b === 40 || b === 41 || b === 92) ? '\\' + String.fromCharCode(b) : (b < 32 || b > 126) ? '\\' + ('000' + b.toString(8)).slice(-3) : String.fromCharCode(b)).join('') + ')';
  const unesc = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  const f = v => { const s = (+v || 0).toFixed(2).replace(/0+$/, '').replace(/\.$/, ''); return s === '-0' ? '0' : s; };
  const NAMED = { none: null, black: [0, 0, 0], white: [1, 1, 1] };
  function rgb(c) {
    if (c == null) return undefined; c = String(c).trim().toLowerCase(); if (c in NAMED) return NAMED[c];
    let m = /^#([0-9a-f]{3})$/.exec(c); if (m) return m[1].split('').map(h => parseInt(h + h, 16) / 255);
    m = /^#([0-9a-f]{6})$/.exec(c); if (m) return [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16) / 255);
    return [0, 0, 0];
  }
  const col = (c, op) => c.map(f).join(' ') + ' ' + op;
  /* fill and/or stroke the current path */
  function paint(a, defFill) {
    const fill = a.fill === undefined ? defFill : rgb(a.fill), stroke = a.stroke === undefined ? null : rgb(a.stroke); let s = '';
    if (fill) s += col(fill, 'rg') + ' ';
    if (stroke) { s += col(stroke, 'RG') + ' ' + f(a['stroke-width'] == null ? 1 : a['stroke-width']) + ' w '; s += a['stroke-dasharray'] ? '[' + a['stroke-dasharray'].split(/[ ,]+/).map(f).join(' ') + '] 0 d ' : '[] 0 d '; }
    return { pre: s, op: fill && stroke ? 'B' : fill ? 'f' : stroke ? 'S' : 'n' };
  }
  /* SVG arc (endpoint form) → points along it */
  function arcPoints(x1, y1, rx, ry, large, sweep, x2, y2) {
    const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2; let l = dx * dx / (rx * rx) + dy * dy / (ry * ry); if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l); }
    const num = Math.max(0, rx * rx * ry * ry - rx * rx * dy * dy - ry * ry * dx * dx), k = (large === sweep ? -1 : 1) * Math.sqrt(num / (rx * rx * dy * dy + ry * ry * dx * dx || 1));
    const cxp = k * rx * dy / ry, cyp = -k * ry * dx / rx, cx = cxp + (x1 + x2) / 2, cy = cyp + (y1 + y2) / 2;
    const a1 = Math.atan2((dy - cyp) / ry, (dx - cxp) / rx); let da = Math.atan2((-dy - cyp) / ry, (-dx - cxp) / rx) - a1;
    if (sweep && da < 0) da += 2 * Math.PI; if (!sweep && da > 0) da -= 2 * Math.PI;
    const n = Math.max(4, Math.ceil(Math.abs(da) / (Math.PI / 24))), pts = [];
    for (let i = 1; i <= n; i++) pts.push([cx + rx * Math.cos(a1 + da * i / n), cy + ry * Math.sin(a1 + da * i / n)]);
    return pts;
  }
  function pathOps(d) {
    const tok = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) || []; let i = 0, x = 0, y = 0, sx = 0, sy = 0, cmd = '', s = '';
    const num = () => parseFloat(tok[i++]);
    while (i < tok.length) {
      if (/[a-zA-Z]/.test(tok[i])) cmd = tok[i++];
      if (cmd === 'M' || cmd === 'm') { const nx = num(), ny = num(); x = cmd === 'm' ? x + nx : nx; y = cmd === 'm' ? y + ny : ny; sx = x; sy = y; s += f(x) + ' ' + f(y) + ' m '; cmd = cmd === 'm' ? 'l' : 'L'; }
      else if (cmd === 'L' || cmd === 'l') { const nx = num(), ny = num(); x = cmd === 'l' ? x + nx : nx; y = cmd === 'l' ? y + ny : ny; s += f(x) + ' ' + f(y) + ' l '; }
      else if (cmd === 'H' || cmd === 'h') { const nx = num(); x = cmd === 'h' ? x + nx : nx; s += f(x) + ' ' + f(y) + ' l '; }
      else if (cmd === 'V' || cmd === 'v') { const ny = num(); y = cmd === 'v' ? y + ny : ny; s += f(x) + ' ' + f(y) + ' l '; }
      else if (cmd === 'A' || cmd === 'a') { const rx = num(), ry = num(); num(); const lg = num(), sw = num(); let nx = num(), ny = num(); if (cmd === 'a') { nx += x; ny += y; } arcPoints(x, y, rx, ry, !!lg, !!sw, nx, ny).forEach(p => { s += f(p[0]) + ' ' + f(p[1]) + ' l '; }); x = nx; y = ny; }
      else if (cmd === 'Z' || cmd === 'z') { s += 'h '; x = sx; y = sy; }
      else i++;
    }
    return s;
  }
  /* one sheet's SVG → PDF content stream (in sheet px, y down; the page matrix flips and scales it) */
  function content(svg, measure) {
    const out = [], re = /<(rect|line|circle|polygon|path|text)\b([^>]*?)(?:\/>|>([^<]*)<\/text>)/g; let m;
    const attrs = t => { const a = {}, r = /([\w:-]+)="([^"]*)"/g; let q; while ((q = r.exec(t))) a[q[1]] = q[2]; return a; };
    while ((m = re.exec(svg))) {
      const a = attrs(m[2]), tag = m[1];
      if (tag === 'rect') { const p = paint(a, [0, 0, 0]); if (p.op !== 'n') out.push(p.pre + f(a.x) + ' ' + f(a.y) + ' ' + f(a.width) + ' ' + f(a.height) + ' re ' + p.op); }
      else if (tag === 'line') { const p = paint(Object.assign({ fill: 'none' }, a), null); if (p.op !== 'n') out.push(p.pre + f(a.x1) + ' ' + f(a.y1) + ' m ' + f(a.x2) + ' ' + f(a.y2) + ' l S'); }
      else if (tag === 'circle') {
        const p = paint(a, [0, 0, 0]), cx = +a.cx, cy = +a.cy, r = +a.r, k = 0.5523 * r; if (p.op === 'n') continue;
        out.push(p.pre + f(cx + r) + ' ' + f(cy) + ' m ' + [[cx + r, cy + k, cx + k, cy + r, cx, cy + r], [cx - k, cy + r, cx - r, cy + k, cx - r, cy], [cx - r, cy - k, cx - k, cy - r, cx, cy - r], [cx + k, cy - r, cx + r, cy - k, cx + r, cy]].map(c => c.map(f).join(' ') + ' c').join(' ') + ' h ' + p.op);
      }
      else if (tag === 'polygon') { const p = paint(a, [0, 0, 0]), pts = (a.points || '').trim().split(/[ ,]+/).map(Number); if (p.op === 'n' || pts.length < 4) continue; let s = f(pts[0]) + ' ' + f(pts[1]) + ' m '; for (let i = 2; i + 1 < pts.length; i += 2) s += f(pts[i]) + ' ' + f(pts[i + 1]) + ' l '; out.push(p.pre + s + 'h ' + p.op); }
      else if (tag === 'path') { const p = paint(a, [0, 0, 0]); if (p.op !== 'n') out.push(p.pre + pathOps(a.d || '') + p.op); }
      else if (tag === 'text') {
        const text = plain(unesc(m[3] || '')); if (!text.trim()) continue;
        const size = +a['font-size'] || 11, bold = +a['font-weight'] >= 600 || a['font-weight'] === 'bold', fill = rgb(a.fill === undefined ? '#000' : a.fill) || [0, 0, 0];
        let x = +a.x, y = +a.y, ang = 0; const rot = /rotate\(\s*(-?[\d.]+)/.exec(a.transform || ''); if (rot) ang = +rot[1] * Math.PI / 180;
        const w = (measure ? measure(text, size, bold) : tableWidth(text, size, bold)), shift = a['text-anchor'] === 'middle' ? w / 2 : a['text-anchor'] === 'end' ? w : 0, c = Math.cos(ang), s = Math.sin(ang);
        x -= shift * c; y -= shift * s;
        let t = 'BT ' + col(fill, 'rg') + ' ' + f(c) + ' ' + f(s) + ' ' + f(s) + ' ' + f(-c) + ' ' + f(x) + ' ' + f(y) + ' Tm ';
        runs(text, bold).forEach(r => { t += '/' + r.font + ' ' + f(size) + ' Tf ' + pdfStr(r.bytes) + ' Tj '; });
        out.push(t + 'ET');
      }
    }
    return out.join('\n');
  }
  const enc = s => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; return b; };
  async function build(sheets, opts) {
    opts = opts || {}; const size = opts.size || [34, 22], PW = size[0] * 72, PH = size[1] * 72, SW = opts.sheetWidthPx || 1632, k = PW / SW;
    const objs = []; const add = body => { objs.push(body); return objs.length; };          /* body: string, or { dict, data: Uint8Array } */
    const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'), f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'), f3 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Symbol >>');
    const pagesId = add(''), kids = [];
    for (const sh of sheets) {
      let data = enc(f(k) + ' 0 0 ' + f(-k) + ' 0 ' + f(PH) + ' cm\n1 J 1 j\n' + content(sh.svg, opts.measure)), filter = '';
      if (opts.deflate) { try { data = await opts.deflate(data); filter = ' /Filter /FlateDecode'; } catch (e) { /* keep it uncompressed */ } }
      const cid = add({ dict: '<< /Length ' + data.length + filter + ' >>', data: data });
      kids.push(add('<< /Type /Page /Parent ' + pagesId + ' 0 R /MediaBox [0 0 ' + f(PW) + ' ' + f(PH) + '] /Contents ' + cid + ' 0 R /Resources << /Font << /F1 ' + f1 + ' 0 R /F2 ' + f2 + ' 0 R /F3 ' + f3 + ' 0 R >> >> >>'));
    }
    objs[pagesId - 1] = '<< /Type /Pages /Count ' + kids.length + ' /Kids [' + kids.map(i => i + ' 0 R').join(' ') + '] >>';
    const cat = add('<< /Type /Catalog /Pages ' + pagesId + ' 0 R >>');
    const clean = s => String(s || '').replace(/[^\x20-\x7e]/g, ' ').replace(/[()\\]/g, ' ');
    const info = add('<< /Title (' + clean(opts.title || 'SEMS structural plan set') + ') /Producer (SEMS Array Configurator) /Creator (SEMS Array Configurator) >>');
    const parts = [enc('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')], offs = []; let pos = parts[0].length;
    const push = b => { parts.push(b); pos += b.length; };
    objs.forEach((o, i) => {
      offs.push(pos); push(enc((i + 1) + ' 0 obj\n'));
      if (typeof o === 'string') push(enc(o + '\nendobj\n')); else { push(enc(o.dict + '\nstream\n')); push(o.data); push(enc('\nendstream\nendobj\n')); }
    });
    const xref = pos; let x = 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n';
    offs.forEach(o => { x += ('0000000000' + o).slice(-10) + ' 00000 n \n'; });
    push(enc(x + 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root ' + cat + ' 0 R /Info ' + info + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF\n'));
    const all = new Uint8Array(pos); let at = 0; parts.forEach(p => { all.set(p, at); at += p.length; });
    return all;
  }
  return { build: build, content: content, textWidth: tableWidth };
});
