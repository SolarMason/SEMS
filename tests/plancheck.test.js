/* Plan checker rules. Uses drawn-from-scratch sheets, never a real project's plans. Run: node --test tests/ */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../site/js/sems-engine.js');
const C = require('../site/js/sems-plancheck-core.js');

const PANEL = E.PANELS.find(p => p.id === 'mission-585');
/* Draw a plan view: rows of sections, each `across` modules wide and 2 high, at `k` inches per drawing unit, rotated by `deg`. */
function drawPlan(o) {
  const k = o.k || 2.5, W = PANEL.widthIn / k, L = PANEL.lengthIn / k, g = 1 / k, pitch = o.pitchIn / k, rowPitch = (o.rowPitchIn || 300) / k;
  const a = (o.deg || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), ox = o.ox || 200, oy = o.oy || 150;
  const P = (u, v) => [ox + u * c - v * s, oy + u * s + v * c], segs = [];
  const rect = (u, v, w, h) => { const A = P(u, v), B = P(u + w, v), D = P(u + w, v + h), F = P(u, v + h); segs.push([...A, ...B], [...B, ...D], [...D, ...F], [...F, ...A]); };
  o.rows.forEach((n, r) => { for (let i = 0; i < n; i++) for (let m = 0; m < o.across; m++) for (let h = 0; h < 2; h++) rect(i * pitch + m * (W + g), r * rowPitch + h * (L + g), W, L); });
  return segs;
}
const sheet = (n, segs, texts) => ({ n: n, w: 1224, h: 792, segs: segs, texts: (texts || []).map((t, i) => typeof t === 'string' ? { s: t, x: 40, y: 40 + i * 12 } : t) });
const titles = r => r.findings.map(f => f.sev + ': ' + f.title);
const has = (r, sev, re) => r.findings.some(f => f.sev === sev && re.test(f.title));

test('dimension text is read in feet and inches', () => {
  assert.equal(C.parseDim("158'-6\""), 1902);
  assert.equal(C.parseDim("24'"), 288);
  assert.equal(C.parseDim('36"'), 36);
  assert.equal(C.parseDim("+/- 30'"), 360);
  assert.equal(C.parseDim("1'-7 1/2\""), 19.5);
  assert.equal(C.parseDim('A-3'), null);
  assert.equal(C.parseDim('30°'), null);
  assert.equal(C.ftIn(248), "20'-8\"");
  assert.equal(C.ftIn(109.5), "9'-1½\"");
});

test('a correctly drawn 10.0 layout passes', () => {
  const segs = drawPlan({ rows: [4, 3], across: 5, pitchIn: 248, rowPitchIn: 336, deg: 34 });
  const r = C.runChecks([sheet(1, segs, ['70 MODULES', '40,950 Watts DC - STC', 'MISSION SOLAR MSI10-585HN4G', '30° TILT', "20'-8\"", 'AVANS 10.0 PLAN'])]);
  assert.equal(r.main.modules, 70);
  assert.equal(r.main.modulesAcross, 5);
  assert.deepEqual(r.main.rows.map(x => x.sections.length), [4, 3]);
  assert.ok(Math.abs(r.main.pitch * r.main.inPerUnit - 248) < 0.5, 'measured pitch');
  assert.ok(Math.abs(r.main.rowPitch * r.main.inPerUnit - 336) < 1, 'measured row pitch');
  assert.equal(r.expected.series, '10');
  assert.equal(r.expected.postSpacingIn, 248);
  assert.equal(r.findings.filter(f => f.sev === 'error').length, 0, titles(r).join('\n'));
  assert.ok(has(r, 'ok', /right spacing/));
  assert.ok(has(r, 'ok', /Post spacing labelled 20'-8" is right/));
  assert.ok(has(r, 'ok', /Drawn module count matches/));
  assert.ok(has(r, 'ok', /Series title matches/));
});

test('sections drawn closer than the rail length are flagged as overlapping', () => {
  const segs = drawPlan({ rows: [8, 7], across: 5, pitchIn: 239, deg: 34 });
  const r = C.runChecks([sheet(1, segs, ['150 MODULES', 'MISSION SOLAR MSI10-585HN4G', '30° TILT'])]);
  assert.equal(r.main.modules, 150);
  assert.ok(has(r, 'error', /frames would overlap/), titles(r).join('\n'));
  assert.ok(has(r, 'error', /Row of 8 sections is .* longer than drawn/));
  assert.ok(has(r, 'error', /Row of 7 sections/));
  const f = r.findings.find(x => /overlap/.test(x.title));
  assert.match(f.detail, /overlap by 3\.0 in/);
  assert.match(f.fix, /20'-8"/);
});

test('a post spacing labelled as the bare rail length is flagged', () => {
  const segs = drawPlan({ rows: [4], across: 5, pitchIn: 248 });
  const r = C.runChecks([sheet(1, segs, ['MISSION SOLAR MSI10-585HN4G', "20'-2\""])]);
  assert.ok(has(r, 'error', /20'-2" is the bare rail length/), titles(r).join('\n'));
});

test('wrong series title, wrong ratings and a bad string schedule are flagged', () => {
  const segs = drawPlan({ rows: [4, 4], across: 5, pitchIn: 248 });
  const r = C.runChecks([sheet(1, segs, ['80 MODULES', 'MISSION SOLAR MSI10-585HN4G', '50,000 Watts DC - STC', '(4) SOLAREDGE SE11400H-US', '40,000 Watts AC - STC', '5 STRINGS OF 8', '4 STRINGS OF 9', 'AVANS 8.0 FRONT SECTION'])]);
  assert.ok(has(r, 'error', /Series title says Avans 8\.0, the drawing needs Avans 10\.0/), titles(r).join('\n'));
  assert.ok(has(r, 'error', /DC rating does not match/));
  assert.ok(has(r, 'error', /AC rating does not match/));
  assert.ok(has(r, 'error', /String schedule does not add up/));
});

test('per-inverter string notes on later sheets are not added to the schedule', () => {
  const segs = drawPlan({ rows: [4], across: 5, pitchIn: 248 });
  const r = C.runChecks([sheet(1, segs, ['40 MODULES', 'MISSION SOLAR MSI10-585HN4G', '5 STRINGS OF 8']), sheet(2, [], ['2 STRINGS OF 8, 1 STRING OF 9', '3 STRINGS OF 8'])]);
  assert.ok(has(r, 'ok', /String schedule adds up/), titles(r).join('\n'));
});

test('two views with different row pitch are flagged', () => {
  const a = drawPlan({ rows: [4, 4], across: 5, pitchIn: 248, rowPitchIn: 336, deg: 30 });
  const b = drawPlan({ rows: [2, 2], across: 5, pitchIn: 248, rowPitchIn: 288, k: 1.7, ox: 700, oy: 80 });
  const r = C.runChecks([sheet(1, a.concat(b), ['MISSION SOLAR MSI10-585HN4G', "24'"])], { latitude: 41.5, tiltDeg: 30 });
  const f = r.findings.filter(x => /Row pitch differs/.test(x.title));
  assert.equal(f.length, 2, titles(r).join('\n'));
  assert.match(f[0].detail, /shaded at noon/);
});

test('top edge height is checked against the table geometry', () => {
  const segs = drawPlan({ rows: [4], across: 5, pitchIn: 248 });
  const side = t => sheet(2, [], ['AVANS 10.0 SIDE SECTION', '30°', "1'-7\"", t, "4'", "3'"]);
  const base = sheet(1, segs, ['MISSION SOLAR MSI10-585HN4G', '30° TILT']);
  let r = C.runChecks([base, side("8'-1\"")]);
  const f = r.findings.find(x => /Top edge labelled/.test(x.title));
  assert.ok(f, titles(r).join('\n'));
  assert.match(f.title, /geometry gives 9'-1"/);
  r = C.runChecks([base, side("9'-1\"")]);
  assert.ok(has(r, 'ok', /Top edge height 9'-1" is right/), titles(r).join('\n'));
});

test('a sheet with no module is asked for one, and a scanned sheet does not crash', () => {
  let r = C.runChecks([sheet(1, drawPlan({ rows: [4], across: 5, pitchIn: 248 }), ['40 MODULES'])]);
  assert.ok(has(r, 'info', /Module size not known/));
  r = C.runChecks([sheet(1, [], [])], { panel: PANEL });
  assert.ok(has(r, 'info', /No module layout was recognised/));
  r = C.runChecks([sheet(1, [[0, 0, 5, 5], [1, 1, 400, 1]], ['hello'])], { panel: PANEL });
  assert.equal(r.grids.length, 0);
});

test('hatching and tables are not mistaken for modules', () => {
  const segs = []; for (let i = 0; i < 80; i++) segs.push([100 + i * 3, 100, 100 + i * 3, 400]);      /* dense hatch */
  for (let i = 0; i < 12; i++) segs.push([500, 100 + i * 14, 900, 100 + i * 14]);                       /* table rules */
  const r = C.runChecks([sheet(1, segs, [])], { panel: PANEL });
  assert.equal(r.grids.length, 0, JSON.stringify(r.grids.map(g => [g.modules, g.ratio])));
});

test('8.0 layout with a narrower module', () => {
  const p = E.PANELS.find(x => x.id === 'canadian-430'), k = 2.2, W = p.widthIn / k, L = p.lengthIn / k, g = 1 / k, pitch = 204 / k, segs = [];
  for (let i = 0; i < 5; i++) for (let m = 0; m < 4; m++) for (let h = 0; h < 2; h++) { const x = 100 + i * pitch + m * (W + g), y = 100 + h * (L + g); segs.push([x, y, x + W, y], [x + W, y, x + W, y + L], [x + W, y + L, x, y + L], [x, y + L, x, y]); }
  const r = C.runChecks([sheet(1, segs, ['40 MODULES'])], { panel: p });
  assert.equal(r.expected.series, '8');
  assert.equal(r.expected.postSpacingIn, 204);
  assert.equal(r.findings.filter(f => f.sev === 'error').length, 0, titles(r).join('\n'));
});

test('dimension text: fractions, decimal feet, TYP and bad values', () => {
  const C = require('../site/js/sems-plancheck-core.js');
  const ok = { '1/2"': 0.5, "5'-1/2\"": 60.5, "12'-6-1/2\"": 150.5, "12'-6½\"": 150.5, "24.5'": 294, "±24'": 288, "1'-0''": 12, "20'-8\" TYP": 248, "158'-6\"": 1902, '6 1/2"': 6.5, "3'-6 1/4\"": 42.25 };
  Object.keys(ok).forEach(k => assert.equal(C.parseDim(k), ok[k], k));
  ['1 1/0"', "5'-14\"", 'ABC', '12', ''].forEach(k => assert.equal(C.parseDim(k), null, k));
  assert.equal(C.ftIn(-30), "-2'-6\""); assert.equal(C.ftIn(248), "20'-8\"");
});
