/* The 3D picture must show the same structure the parts list and the structural design describe. */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../site/js/sems-engine.js');
const S = require('../site/js/sems-structural.js');
const M = require('../site/js/sems-model3d.js');

const state = (o) => Object.assign({ panelModel: 'x', panelWattage: 500, panelLength: 89.7, panelWidth: 44.6, rowSpacing: 1, sectionSpacing: 6, layoutRowGap: 300,
  tiltAngle: 30, groundClearance: 24, wasteFactor: 0, extraHardware: false, miscAdders: false, postType: 'w6x9', foundationType: 'driven-pile' }, o || {});
const rows = (...spec) => spec.map((types, r) => ({ rowId: r + 1, sections: types.map((t, i) => ({ id: 'r' + r + 's' + i, type: t })) }));
const sdesign = (o) => S.design(Object.assign({ panelLength: 89.7, panelWidth: 44.6, moduleLb: 71, tiltAngle: 30, groundClearance: 24, rowSpacing: 1, sectionType: '10',
  windSpeed: 112, exposureCat: 'C', kzt: 1, ke: 1, riskCategory: 'II', snowLoad: 35, frostDepth: 42, soilClass: 'SM', bearingPressure: 2000, lateralSoilPressure: 150,
  soilUnitWeight: 110, postType: 'w6x9', rackLbPerSection: 300, foundationType: 'concrete-pier' }, o || {}));
const build = (st, layout, struct, opts) => M.build({ state: st, plan: E.buildSitePlan(st, layout), struct: struct || null }, opts);
const of = (m, key) => m.parts.filter(p => p.key === key);
const lowest = p => Math.min(...M.corners(p).map(c => c[1]));

test('3D model: part counts match the parts list', () => {
  const st = state(), layout = rows(['10', '10', '8'], ['10', '10'], ['8']);
  const m = build(st, layout, sdesign()), T = E.calculateProjectTotals(st, layout).totals;
  assert.equal(m.counts.post, T.posts);
  assert.equal(m.counts.journalKit, T.journals);
  assert.equal(m.counts.diagBrace, T.diagBraces);
  assert.equal(m.counts.diagBraceMount, T.diagBraceMounts);
  assert.equal(m.counts.modules, T.modules);
  assert.equal((m.counts.mainRail8 || 0) + (m.counts.mainRail10 || 0), T.mainRails);
  assert.equal((m.counts.midRail8 || 0) + (m.counts.midRail10 || 0), T.midRails);
  assert.equal(m.counts.sideRail, T.sideRails);
  assert.equal(m.counts.bearingRail, T.bearingRails);
  assert.equal(m.counts.foundation, T.posts, 'one foundation under every post');
  assert.equal(m.counts.mainRail8, 4); assert.equal(m.counts.mainRail10, 8);
  /* every drawn key that is an orderable part exists in the parts master */
  Object.keys(m.counts).filter(k => k !== 'post' && k !== 'foundation').forEach(k => assert.ok(E.BOM_ITEMS[k], k + ' is a real part'));
});

test('3D model: dimensions are the real ones', () => {
  const st = state(), m = build(st, rows(['10', '8']), sdesign());
  of(m, 'mainRail10').forEach(p => assert.equal(p.size[0], 242)); of(m, 'midRail10').forEach(p => assert.equal(p.size[0], 238));
  of(m, 'mainRail8').forEach(p => assert.equal(p.size[0], 198)); of(m, 'midRail8').forEach(p => assert.equal(p.size[0], 194));
  of(m, 'sideRail').forEach(p => assert.equal(p.size[2], 144)); of(m, 'bearingRail').forEach(p => assert.equal(p.size[2], 48));
  of(m, 'diagBrace').forEach(p => {
    assert.equal(p.size[2], 45);
    assert.ok(Math.abs(Math.hypot(p.to[1] - p.from[1], p.to[2] - p.from[2]) - 45) < 1e-9, 'the brace is 45 in end to end');
    const c = M.corners(p), far = c.reduce((a, b) => Math.max(a, Math.hypot(b[1] - p.from[1], b[2] - p.from[2])), 0);
    assert.ok(far < 45 + 2 && far > 45 - 0.1, 'the drawn box runs from one end to the other');
    assert.ok(p.from[1] > 0, 'the brace starts above the ground');
  });
  /* modules: real size, lowest corner at the ground clearance, highest at clearance + rise */
  const mods = of(m, 'modules'), rise = (2 * 89.7 + 1) * Math.sin(30 * Math.PI / 180);
  mods.forEach(p => { assert.equal(p.size[0], 44.6); assert.equal(p.size[2], 89.7); });
  const lo = Math.min(...mods.map(lowest)), hi = Math.max(...mods.map(p => Math.max(...M.corners(p).map(c => c[1]))));
  assert.ok(Math.abs(lo - 24) < 0.01, 'low edge sits at the ground clearance, got ' + lo);
  assert.ok(Math.abs(hi - (24 + rise)) < 1.5, 'top edge is clearance + rise');
  assert.ok(Math.abs(m.pivotIn - (24 + rise / 2)) < 1e-9);
  /* post spacing: rail + 6 in */
  const xs = of(m, 'post').map(p => p.pos[0]).sort((a, b) => a - b);
  assert.ok(Math.abs((xs[1] - xs[0]) - 248) < 1e-9); assert.ok(Math.abs((xs[2] - xs[1]) - 204) < 1e-9);
  /* modules do not overlap along the row */
  const one = mods.filter(p => p.ref.section === 0).map(p => p.pos[0]).sort((a, b) => a - b).filter((v, i, a) => !i || v - a[i - 1] > 1e-6);
  for (let i = 1; i < one.length; i++) assert.ok(one[i] - one[i - 1] >= 44.6 - 1e-9);
  /* rails stay inside the modules' footprint along the slope and under them */
  const top = p => Math.max(...M.corners(p).map(c => c[1]));
  m.parts.filter(p => /Rail/.test(p.key)).forEach(p => assert.ok(top(p) < hi));
});

test('3D model: rows, centring and hemisphere', () => {
  const st = state({ layoutRowGap: 300 }), layout = rows(['10', '10'], ['10', '10']), m = build(st, layout, sdesign());
  const zs = [...new Set(of(m, 'post').map(p => +p.pos[2].toFixed(6)))].sort((a, b) => a - b);
  const depth = (2 * 89.7 + 1) * Math.cos(30 * Math.PI / 180);
  assert.equal(zs.length, 2); assert.ok(Math.abs((zs[1] - zs[0]) - (depth + 300)) < 1e-6, 'rows are one table depth plus the gap apart');
  assert.ok(Math.abs(zs[0] + zs[1]) < 1e-6, 'centred north to south');
  const xs = of(m, 'post').map(p => p.pos[0]); assert.ok(Math.abs(Math.min(...xs) + Math.max(...xs)) < 1e-6, 'centred east to west');
  /* northern hemisphere: the low edge is to the south (+Z); southern: to the north */
  const lowZ = mm => { const c = of(mm, 'modules').flatMap(p => M.corners(p)); return c.reduce((a, b) => b[1] < a[1] ? b : a)[2] - of(mm, 'post')[0].pos[2]; };
  const one = rows(['10']);
  assert.ok(lowZ(build(st, one, sdesign())) > 0);
  const sm = build(st, one, sdesign(), { hemisphere: 'south' });
  assert.ok(lowZ(sm) < 0); assert.equal(sm.hemisphere, 'south');
  assert.ok(Math.abs(Math.min(...of(sm, 'modules').map(lowest)) - 24) < 0.01);
  of(sm, 'diagBrace').forEach(p => assert.ok(Math.abs(Math.hypot(p.to[1] - p.from[1], p.to[2] - p.from[2]) - 45) < 1e-9));
});

test('3D model: the foundation is the one the structural design sized', () => {
  const st = state(), one = rows(['10']);
  const dp = sdesign({ pierDiameter: 24, pierDepthFt: 7, pierProjectionIn: 6 }), mp = build(st, one, dp), fp = of(mp, 'foundation')[0];
  assert.equal(fp.kind, 'cyl'); assert.equal(fp.size[0], dp.pier.diaIn); assert.equal(fp.size[1], dp.pier.depthFt * 12 + dp.foundation.projectionIn);
  assert.ok(Math.abs((fp.pos[1] + fp.size[1] / 2) - dp.foundation.projectionIn) < 1e-9, 'top of the pier is its height above grade');
  assert.ok(Math.abs((fp.pos[1] - fp.size[1] / 2) + dp.pier.depthFt * 12) < 1e-9, 'bottom of the pier is its depth');
  const post = of(mp, 'post')[0]; assert.ok(Math.abs((post.pos[1] - post.size[1] / 2) + (dp.pier.depthFt * 12 - 4)) < 1e-9, 'post stops 4 in above the pier bottom');
  const db = sdesign({ foundationType: 'ballast', blockLengthIn: 120, blockWidthIn: 60, blockHeightIn: 18 }), mb = build(st, one, db), fb = of(mb, 'foundation')[0];
  assert.deepEqual(fb.size, [60, 18, 120]); assert.equal(fb.pos[1], 9); assert.equal(M.describe(fb).title, 'Concrete block');
  const dd = sdesign({ foundationType: 'driven-pile' }), md = build(st, one, dd);
  assert.equal(md.counts.foundation, undefined, 'a driven post is its own foundation');
  const pd = of(md, 'post')[0]; assert.ok(Math.abs((pd.pos[1] - pd.size[1] / 2) + dd.pier.depthFt * 12) < 1e-9, 'driven post goes down its embedment');
  assert.ok(md.extent.belowIn > 0);
  const ms = build(st, one, sdesign({ foundationType: 'ground-screw' }));
  assert.equal(of(ms, 'foundation')[0].nominal, true); assert.ok(ms.notes.some(n => /placeholder/.test(n)));
  const mn = build(st, one, null); assert.equal(mn.counts.foundation, undefined); assert.ok(mn.notes.some(n => /No structural design/.test(n)));
  assert.equal(of(build(st, one, sdesign({ postType: 'w8x18' })), 'post')[0].profile, 'W8x18');
});

test('3D model: empty and odd input never produce bad numbers', () => {
  assert.deepEqual(M.build(null).parts, []); assert.deepEqual(M.build({ state: {}, plan: { rows: [] } }).parts, []);
  for (const tilt of [5, 30, 60]) for (const gap of [0, 1, 12]) for (const h of ['north', 'south']) {
    const st = state({ tiltAngle: tilt, rowSpacing: gap, panelLength: 60 + gap * 3 }), m = build(st, rows(['8', '10'], ['10']), sdesign({ tiltAngle: tilt }), { hemisphere: h });
    m.parts.forEach(p => { [...p.pos, ...p.size, p.rotX].forEach(v => assert.ok(Number.isFinite(v), p.key)); p.size.forEach(v => assert.ok(v > 0, p.key + ' has a size')); assert.ok(M.describe(p).title); });
    assert.ok(Math.abs(Math.min(...of(m, 'modules').map(lowest)) - 24) < 0.01);
  }
});
