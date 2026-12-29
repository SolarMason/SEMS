/* Quality control: the readiness check, automatic fixes, issues and revisions, and the PDF writer.
   Every drawing here is a made-up design. No real project's plans are used. */
const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const E = require('../site/js/sems-engine.js');
const S = require('../site/js/sems-structural.js');
const SH = require('../site/js/sems-sheets.js');
const QA = require('../site/js/sems-qa.js');
const PDF = require('../site/js/sems-pdf.js');

const row = n => ({ rowId: 'r' + n + Math.random(), sections: Array.from({ length: n }, (_, i) => ({ id: 's' + i + Math.random(), type: '10' })) });
function model(over, sover, project) {
  const st = Object.assign({ panelWattage: 430, panelLength: 74.8, panelWidth: 41.3, tiltAngle: 25, groundClearance: 24, rowSpacing: 6, sectionSpacing: 6, layoutRowGap: 300, foundationType: 'concrete-pier', postType: 'w6x9', wasteFactor: 3, postLength: 'series', panelModel: 'x' }, over || {});
  const layout = [row(4), row(4), row(2)], plan = E.buildSitePlan(st, layout), c = E.calculateProjectTotals(st, layout);
  const d = S.design(Object.assign({ panelLength: st.panelLength, panelWidth: st.panelWidth, tiltAngle: st.tiltAngle, groundClearance: st.groundClearance, rowSpacing: st.rowSpacing, sectionType: '10', windSpeed: 110, exposureCat: 'B', kzt: 1, ke: 1, riskCategory: 'II', snowLoad: 15, frostDepth: 36, soilClass: 'SM', bearingPressure: 1500, lateralSoilPressure: 150, soilUnitWeight: 110, postType: st.postType, sectionDeadLb: 753, foundationType: st.foundationType, sds: 0.15 }, sover || {}));
  const g = E.aggregateBomLines(E.generateBom(st, c)), bom = []; E.CATEGORY_ORDER.forEach(k => (g[k] || []).forEach(l => bom.push({ category: l.category, item: l.item, partNumber: l.partNumber, unit: l.unit, finalQty: l.finalQty })));
  return { project: project === undefined ? { name: 'Test Meadow', address: '1 Test Road', by: 'QA' } : project, state: st, panel: { name: 'Module' }, plan: plan, struct: d, shade: null, foundationText: S.foundationText(d),
    stockPostFt: d.foundation.type === 'ballast' || d.foundation.type === 'ground-screw' ? null : E.postLengthFor(st, '10'), bom: bom, calc: { modules: c.totalPanels, dcKw: c.totalDcKw, count8: 0, count10: c.count10, rackLb: 0 } };
}
const ids = r => r.stops.map(x => x.id);

test('checks: an empty project asks for a name, an address and a layout, in that order', () => {
  const r = QA.check({ project: {}, state: {}, plan: null, struct: null, calc: {} });
  assert.deepEqual(ids(r), ['name', 'address', 'layout']); assert.equal(r.ready, false); assert.equal(r.next.id, 'name');
  assert.deepEqual(r.steps.map(s => s.state), ['stop', 'stop', 'wait', 'wait', 'wait']);
  /* the demo name does not count as a name */
  assert.equal(QA.check({ project: { name: 'SEMS Demo Project', address: 'x' }, plan: null, calc: {} }).next.id, 'name');
});

test('checks: a design that passes is ready, and says so in plain words', () => {
  const m = model({}, { pierDiameterIn: 30 }), r = QA.check(m);
  assert.equal(m.struct.pier.ok, true);
  assert.deepEqual(ids(r), []); assert.equal(r.ready, true); assert.equal(r.status, 'Ready to issue for engineer review'); assert.equal(r.stamp, 'PRELIMINARY');
  assert.ok(r.items.find(x => x.id === 'cross' && x.level === 'ok'));
  /* notes never block: unverified code values, default soil, parts not judged */
  ['verify', 'soil', 'unjudged'].forEach(id => assert.equal(r.items.find(x => x.id === id).level, 'note', id));
  /* every item that is not done says where to go, or is a fault in the tool itself */
  r.items.filter(x => x.level !== 'ok' && x.step !== 'set').forEach(x => assert.ok(x.go, x.id + ' has nowhere to go'));
});

test('checks: every automatic fix is verified to pass before it is offered', () => {
  const FIELD = { foundationType: 'foundationType', pierDiameter: 'pierDiameterIn', pierDepth: 'pierDepthFt', blockLength: 'blockLengthIn', blockHeight: 'blockHeightIn', postType: 'postType' };
  let offered = 0;
  [['driven-pile', {}], ['concrete-pier', { pierDiameterIn: 18, pierDepthFt: 3 }], ['ballast', { blockLengthIn: 24, blockHeightIn: 12 }], ['driven-pile', { windSpeed: 170, exposureCat: 'D' }], ['concrete-pier', { windSpeed: 180, exposureCat: 'D', pierDiameterIn: 18 }]].forEach(([type, so]) => {
    const m = model({ foundationType: type }, so), r = QA.check(m), bad = r.stops.find(x => x.id === 'fdn' || x.id === 'postlen');
    if (!bad || !bad.fix) return; offered++;
    const over = {}; Object.keys(bad.fix.fields).forEach(k => { if (FIELD[k]) over[FIELD[k]] = bad.fix.fields[k] === '' ? null : (/^[\d.]+$/.test(bad.fix.fields[k]) ? +bad.fix.fields[k] : bad.fix.fields[k]); });
    const d2 = S.design(Object.assign({}, m.struct.input, over)), fd = d2.pier || d2.block;
    assert.equal(fd.ok, true, type + ': ' + bad.fix.label + ' must pass'); assert.ok(d2.postLengthFt == null || d2.postLengthFt <= 15 + 1e-9, type + ': post fits stock');
    assert.equal(d2.post.ok && d2.along.ok, true);
  });
  assert.ok(offered >= 3, 'fixes were offered for failing foundations');
  /* a light post gets the lightest section that passes */
  const m = model({ tiltAngle: 35, postType: 'round-pipe' }, { windSpeed: 150 }), p = QA.check(m).stops.find(x => x.id === 'post');
  assert.ok(p && p.fix); const o = m.struct.postOptions.find(x => x.id === p.fix.fields.postType); assert.ok(o.u <= 1 && o.uAlong <= 1);
  /* the section gap has one right answer */
  const g = QA.check(model({ sectionSpacing: 12 })).stops.find(x => x.id === 'gap'); assert.deepEqual(g.fix.fields, { sectionSpacing: '6' });
});

test('checks: drawings, stake-out and parts list are cross-checked', () => {
  const m = model({}, { pierDiameterIn: 30 });
  assert.equal(SH.posts(m.plan).length, m.plan.postCount);
  /* a parts list short of posts is caught */
  const short = Object.assign({}, m, { bom: m.bom.map(l => /W-Beam Post|Pipe Post/i.test(l.item) ? Object.assign({}, l, { finalQty: 2 }) : l) });
  if (m.bom.some(l => /W-Beam Post|Pipe Post/i.test(l.item))) assert.ok(ids(QA.check(short)).includes('cross'));
  /* a drawing fault reported by the page blocks the issue */
  assert.ok(ids(QA.check(Object.assign({}, m, { drawing: { sheets: 9, problems: ['S-2 has 1 overlapping label'] } }))).includes('drawing'));
  assert.equal(QA.check(Object.assign({}, m, { drawing: { sheets: 9, problems: [] } })).items.find(x => x.id === 'drawing').level, 'ok');
});

test('issues: revision letters, what changed, working copies and reopened issues', () => {
  assert.equal(QA.nextRev([]), 'A'); assert.equal(QA.nextRev([1, 2]), 'C'); assert.equal(QA.nextRev(new Array(26)), 'AA'); assert.equal(QA.nextRev(new Array(27)), 'AB');
  const a = QA.snapshot(model({}, { pierDiameterIn: 30 })), b = QA.snapshot(model({ tiltAngle: 30 }, { pierDiameterIn: 30, windSpeed: 130 }));
  const ch = QA.diff(a, b); assert.ok(ch.includes('Tilt 25° to 30°')); assert.ok(ch.includes('Wind speed 110 mph to 130 mph')); assert.deepEqual(QA.diff(a, a), []);
  const hist = [{ rev: 'A', date: '2026-01-02', desc: 'First', code: 'c1', snap: a }, { rev: 'B', date: '2026-01-09', desc: 'Second', code: 'c2', snap: b }];
  let s = QA.issueState([], 'c0', a); assert.equal(s.rev, ''); assert.equal(s.dirty, false); assert.deepEqual(s.history, []);
  s = QA.issueState(hist, 'c2', b); assert.equal(s.rev, 'B'); assert.equal(s.dirty, false); assert.equal(s.history.length, 2);
  s = QA.issueState(hist, 'c3', a); assert.equal(s.rev, 'B +'); assert.equal(s.dirty, true); assert.match(s.history[2].desc, /Working copy: changed since Rev B/); assert.ok(s.changes.length);
  /* Rev A reopened shows as Rev A with only its own history, not as a changed Rev B */
  s = QA.issueState(hist, 'c1', a); assert.equal(s.rev, 'A'); assert.equal(s.dirty, false); assert.equal(s.superseded, true); assert.equal(s.history.length, 1);
  /* the revision reaches every sheet */
  const m = model({}, { pierDiameterIn: 30 }); m.issue = QA.issueState(hist, 'c2', b);
  SH.build(m).forEach(sh => { assert.match(sh.svg, />REV B</, sh.id); assert.match(sh.svg, />Second</, sh.id); });
});

test('pdf: one page per sheet, text kept as text, sizes and structure valid', async () => {
  const sheets = SH.build(model({}, { pierDiameterIn: 30 }));
  const raw = Buffer.from(await PDF.build(sheets, { size: [34, 22], title: 'Test (set)' })).toString('latin1');
  assert.ok(raw.startsWith('%PDF-1.4')); assert.ok(raw.trimEnd().endsWith('%%EOF'));
  assert.equal((raw.match(/\/Type \/Page\b[^s]/g) || []).length, sheets.length); assert.match(raw, new RegExp('/Count ' + sheets.length + '\\b'));
  assert.equal((raw.match(/MediaBox \[0 0 2448 1584\]/g) || []).length, sheets.length);
  /* the cross-reference table points at the objects */
  const xref = +raw.slice(raw.lastIndexOf('startxref') + 9).trim().split('\n')[0]; assert.ok(raw.slice(xref).startsWith('xref'));
  const offs = raw.slice(xref).split('\n').slice(3).filter(l => / n $/.test(l)).map(l => +l.slice(0, 10));
  offs.forEach((o, i) => assert.ok(raw.slice(o).startsWith((i + 1) + ' 0 obj'), 'object ' + (i + 1)));
  /* words are selectable text, with characters outside plain ASCII encoded rather than dropped */
  assert.match(raw, /\(STRUCTURAL PLAN SET\) Tj/); assert.match(raw, /\(G-1\) Tj/); assert.match(raw, /\(Test Meadow\) Tj/);
  assert.ok(!/NaN|undefined/.test(raw)); assert.match(raw, /\\260/, 'degree sign'); assert.match(raw, /\/F3 [\d.]+ Tf/, 'Greek letters use the Symbol font');
  assert.match(raw, /\/Title \(Test  set \)/, 'title cannot break out of its string');
  /* half size, compressed */
  const half = Buffer.from(await PDF.build(sheets, { size: [17, 11], deflate: b => Promise.resolve(new Uint8Array(zlib.deflateSync(b))) }));
  const hs = half.toString('latin1'); assert.match(hs, /MediaBox \[0 0 1224 792\]/); assert.match(hs, /\/Filter \/FlateDecode/); assert.ok(half.length < raw.length / 2);
  const at = hs.indexOf('stream\n') + 7, len = +/\/Length (\d+)/.exec(hs)[1]; assert.match(zlib.inflateSync(half.subarray(at, at + len)).toString('latin1'), /STRUCTURAL PLAN SET/);
});

test('pdf: shapes and text placement', () => {
  const c = PDF.content('<svg><rect x="10" y="20" width="30" height="40" fill="none" stroke="#ff0000" stroke-width="2"/><line x1="0" y1="0" x2="5" y2="5" stroke="#000" stroke-dasharray="4 3"/><circle cx="5" cy="5" r="2" fill="#0000ff"/><polygon points="0,0 4,0 4,4" fill="#000"/><path d="M0 0 L10 0 A5 5 0 0 1 20 0 Z" fill="none" stroke="#000"/><text x="100" y="50" font-size="10" text-anchor="end" font-weight="700">A &amp; B</text><text x="5" y="5" font-size="8" transform="rotate(-90 5 5)">up</text></svg>');
  assert.match(c, /1 0 0 RG 2 w \[\] 0 d 10 20 30 40 re S/); assert.match(c, /\[4 3\] 0 d 0 0 m 5 5 l S/); assert.match(c, /0 0 1 rg .* c h f/); assert.match(c, /0 0 m 4 0 l 4 4 l h f/); assert.match(c, / h S/);
  /* right-aligned: starts its own width to the left of x */
  const w = PDF.textWidth('A & B', 10, true), m = /1 0 0 -1 ([\d.]+) 50 Tm \/F2 10 Tf \(A & B\) Tj/.exec(c); assert.ok(m); assert.ok(Math.abs(+m[1] - (100 - w)) < 0.02);
  /* rotated text keeps its rotation */
  assert.match(c, /0 -1 -1 0 5 5 Tm \/F1 8 Tf \(up\) Tj/);
});
