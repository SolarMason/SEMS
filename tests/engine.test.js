/* Locks the configurator math. Run: node --test tests/ */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../site/js/sems-engine.js');

const state = (o) => Object.assign({
  panelModel: 'canadian-430', panelWattage: 430, panelLength: 74.8, panelWidth: 41.3,
  rowSpacing: 6, sectionSpacing: 6, layoutRowGap: 120, tiltAngle: 25, groundClearance: 24,
  inverterModel: 'auto', optimizerEnabled: true, wasteFactor: 0, extraHardware: false, miscAdders: false,
  postType: 'w6x9', foundationType: 'driven-pile'
}, o || {});
const row = (n, type) => ({ rowId: 1, sections: Array.from({ length: n }, (_, i) => ({ id: 's' + i, type: type || '10' })) });
const site = (o) => Object.assign({
  windSpeed: 110, exposureCat: 'B', kzt: 1, ke: 1, soilClass: 'SM', bearingPressure: 2000, lateralSoilPressure: 200,
  soilUnitWeight: 110, waterTableDepth: 20, sds: 0.15, snowLoad: 15, frostDepth: 36,
  hvhzCheck: false, cat5Check: false, corrosionCheck: false,
  tiltAngle: 25, groundClearance: 24, panelLength: 74.8, panelWidth: 41.3, rowSpacing: 6,
  foundationType: 'driven-pile', postType: 'w6x9'
}, o || {});
const line = (bom, key) => bom.find(l => l.key === key);

test('modules per section follow the rail length', () => {
  assert.equal(E.getSectionModuleCount('8', 41.3).modules, 8);
  assert.equal(E.getSectionModuleCount('10', 41.3).modules, 10);
  assert.equal(E.getSectionModuleCount('10', 44.6).modules, 10);
  assert.equal(E.getSectionModuleCount('8', 60).modules, 6);
});

test('posts are shared: a row of N sections has N+1 posts', () => {
  assert.equal(E.calculateProjectTotals(state(), [row(1)]).totals.posts, 2);
  assert.equal(E.calculateProjectTotals(state(), [row(4)]).totals.posts, 5);
  const c = E.calculateProjectTotals(state(), [row(10), row(10), row(3), { rowId: 9, sections: [] }]);
  assert.equal(c.sectionCount, 23);
  assert.equal(c.layoutRows, 3);
  assert.equal(c.totals.posts, 23 + 3);
  assert.equal(c.totals.endPoles, 6);
  assert.equal(c.totals.midPoles, 20);
  assert.equal(c.breakdowns.reduce((a, b) => a + b.posts, 0), c.totals.posts);
});

test('everything that hangs off a post matches the post count', () => {
  const s = state(), c = E.calculateProjectTotals(s, [row(10), row(7, '8')]);
  const bom = E.generateBom(s, c);
  const posts = c.totals.posts;
  assert.equal(posts, 19);
  assert.equal(line(bom, 'post150').baseQty, 11);
  assert.equal(line(bom, 'post125').baseQty, 8);
  for (const k of ['journalKit', 'diagBrace', 'diagBraceMount', 'strutMtgKit']) {
    assert.equal(line(bom, k).baseQty, posts, k + ' is one per post');
    assert.ok(!line(bom, k).confirm, k + ' is confirmed');
  }
  assert.equal(line(bom, 'endPoleHardware').baseQty + line(bom, 'midPoleHardware').baseQty, posts);
  assert.equal(bom.filter(l => l.category === 'Posts / Foundations').reduce((a, l) => a + l.baseQty, 0), posts, 'every post is listed exactly once');
});

test('rails carry the right part number for each series', () => {
  const s = state(), c = E.calculateProjectTotals(s, [row(3, '8'), row(5, '10')]);
  const bom = E.generateBom(s, c);
  assert.deepEqual([line(bom, 'mainRail8').partNumber, line(bom, 'mainRail8').baseQty], ['A80S2301', 6]);
  assert.deepEqual([line(bom, 'mainRail10').partNumber, line(bom, 'mainRail10').baseQty], ['A10S202301', 10]);
  assert.deepEqual([line(bom, 'midRail8').partNumber, line(bom, 'midRail8').baseQty], ['A80S2302', 6]);
  assert.deepEqual([line(bom, 'midRail10').partNumber, line(bom, 'midRail10').baseQty], ['A10S202302', 10]);
  assert.equal(line(bom, 'sideRail').baseQty, 16);
  assert.equal(line(bom, 'assemblyBracket').baseQty, 8 * 12);
  const only10 = E.generateBom(s, E.calculateProjectTotals(s, [row(2, '10')]));
  assert.equal(line(only10, 'mainRail8'), undefined);
});

test('no invented part numbers: a line has a cut-sheet number or is marked pending', () => {
  const s = state(), bom = E.generateBom(s, E.calculateProjectTotals(s, [row(4)]));
  const real = new Set(Object.values(E.BOM_ITEMS).map(i => i.sku).filter(Boolean));
  bom.forEach(l => {
    if (l.key === 'modules' || l.key === 'inverter') return assert.ok(l.partNumber.length > 3);
    assert.ok(l.skuPending ? l.partNumber === '\u2014' : real.has(l.partNumber), l.item + ' -> ' + l.partNumber);
  });
  assert.equal(line(bom, 'modules').partNumber, 'CS6R-430MS');
  assert.ok(bom.every(l => l.confirmLabel !== 'confirm qty'), 'every quantity rule is confirmed');
  assert.equal(line(bom, 'splice'), undefined, 'sections do not use rail splices');
  assert.ok(!line(bom, 'mainRail10').confirm);
});

test('waste factor: 0 means 0, and only eligible lines grow', () => {
  const c = E.calculateProjectTotals(state(), [row(10)]);
  const b0 = E.generateBom(state({ wasteFactor: 0 }), c), b5 = E.generateBom(state({ wasteFactor: 5 }), c);
  assert.equal(line(b0, 'midClamp').finalQty, line(b0, 'midClamp').baseQty);
  assert.ok(line(b5, 'midClamp').finalQty > line(b5, 'midClamp').baseQty);
  assert.equal(line(b5, 'mainRail10').finalQty, line(b5, 'mainRail10').baseQty);
  assert.equal(line(b5, 'modules').finalQty, 100);
});

test('auto inverter sizing scales with the array', () => {
  for (const kw of [8, 60, 254, 1000, 5000]) {
    const p = E.pickInverter(kw);
    assert.ok(p.count >= 1 && p.count <= 20, kw + ' kW -> ' + p.count + ' x ' + p.inverter.model);
    assert.ok(p.count * p.inverter.dcMaxKw >= kw, 'covers the array');
    if (kw >= 60) assert.ok(p.dcAcRatio >= 1.0 && p.dcAcRatio <= 1.5, 'ratio ' + p.dcAcRatio);
  }
  assert.ok(E.pickInverter(254).inverter.acKw >= 100, 'no home inverters on a 254 kW array');
  const c = E.calculateProjectTotals(state({ inverterModel: 'se11400h' }), [row(10)]);
  assert.equal(c.inverter.id, 'se11400h', 'an explicit choice is respected');
  assert.equal(c.inverterAuto, false);
});

test('load per post uses real geometry', () => {
  const s = state();
  const c10 = E.calculateProjectTotals(s, [row(4, '10')]), c8 = E.calculateProjectTotals(s, [row(4, '8')]);
  const w10 = E.calcWindLoads(site({ geometry: E.buildLoadGeometry(s, c10) }));
  const w8 = E.calcWindLoads(site({ geometry: E.buildLoadGeometry(s, c8) }));
  assert.equal(w10.governingPost, 'interior');
  assert.ok(Math.abs(w10.tribArea - (242 / 12) * ((2 * 74.8 + 6) / 12)) < 0.2, 'interior post carries one full section');
  assert.ok(w8.tribArea < w10.tribArea, '8.0 sections load a post less than 10.0 sections');
  const single = E.calcWindLoads(site({ geometry: E.buildLoadGeometry(s, E.calculateProjectTotals(s, [row(1)])) }));
  assert.equal(single.governingPost, 'end');
  assert.ok(Math.abs(single.tribArea - w10.tribArea / 2) < 0.2);
});

test('loads rise with wind speed and exposure; screening flags the hard sites', () => {
  const s = state(), g = E.buildLoadGeometry(s, E.calculateProjectTotals(s, [row(4)]));
  const calm = E.calcWindLoads(site({ geometry: g, windSpeed: 95 }));
  const storm = E.calcWindLoads(site({ geometry: g, windSpeed: 170, exposureCat: 'D' }));
  assert.ok(storm.qh > 3 * calm.qh);
  assert.ok(storm.windUpliftPerPost > calm.windUpliftPerPost);
  const f = E.calcFoundation(storm, site({ windSpeed: 170, exposureCat: 'D' }));
  assert.equal(f.screen.status, 'review');
  assert.ok(f.screen.reasons.length > 0);
  assert.equal(f.pile.fits, false);
  const fc = E.calcFoundation(calm, site({ windSpeed: 95 }));
  assert.ok(fc.pile.embedDepth < f.pile.embedDepth);
  assert.ok(fc.netUplift < 0.6 * calm.windUpliftPerPost, 'dead load offsets uplift');
});

test('post length: by series by default, or forced; flagged when the screening says so', () => {
  const c = E.calculateProjectTotals(state(), [row(4, '10'), row(4, '8')]);
  const posts = (b) => b.filter(l => l.category === 'Posts / Foundations').map(l => [l.partNumber, l.baseQty]);
  assert.deepEqual(posts(E.generateBom(state(), c)), [['WB102022125', 5], ['WB10202215', 5]]);
  assert.deepEqual(posts(E.generateBom(state({ postLength: '15' }), c)), [['WB10202215', 10]]);
  assert.deepEqual(posts(E.generateBom(state({ postLength: '12.5' }), c)), [['WB102022125', 10]]);
  c.postReview = true;
  assert.ok(E.generateBom(state(), c).filter(l => l.category === 'Posts / Foundations').every(l => l.confirm));
  c.postReview = false;
  assert.ok(E.generateBom(state(), c).filter(l => l.category === 'Posts / Foundations').every(l => !l.confirm));
});

test('separate layout rows never share posts or per-post parts', () => {
  const one = E.calculateProjectTotals(state(), [row(2)]).totals;
  const two = E.calculateProjectTotals(state(), [row(1), row(1)]).totals;
  assert.equal(one.posts, 3);            // two sections side by side share the centre post
  assert.equal(two.posts, 4);            // two sections one behind the other share nothing
  assert.equal(one.diagBraces, 3);
  assert.equal(two.diagBraces, 4);
  assert.equal(two.strutMtgKit, 4);
});

test('site plan: to-scale positions, shared posts mid-gap, plan depth uses the tilt', () => {
  const st = state({ layoutRowGap: 300 });
  const plan = E.buildSitePlan(st, [row(3), row(1)]);
  const g = E.tableGeometry(st);
  assert.ok(Math.abs(g.depthIn - 155.6 * Math.cos(25 * Math.PI / 180)) < 1e-9);
  assert.equal(plan.rows.length, 2);
  assert.equal(plan.postCount, 4 + 2);
  const w = 242;                                        // a 10.0 section is as wide as its main rail
  assert.deepEqual(plan.rows[0].postsIn.map(x => +x.toFixed(1)), [0, w + 3, 2 * w + 9, 3 * w + 12]);
  assert.ok(Math.abs(plan.widthIn - (3 * w + 12)) < 1e-9);
  // five modules and their four mid clamps sit centred on the rail
  assert.ok(Math.abs(plan.rows[0].sections[0].moduleWidthIn - (5 * 41.3 + 4)) < 1e-9);
  assert.ok(Math.abs(plan.rows[0].sections[0].moduleXIn - (242 - 210.5) / 2) < 1e-9);
  assert.equal(E.buildSitePlan(st, [row(2, '8')]).widthIn, 2 * 198 + 6);
  assert.ok(Math.abs(plan.depthIn - (2 * g.depthIn + 300)) < 1e-9);
  assert.ok(Math.abs(plan.rows[1].yIn - (g.depthIn + 300)) < 1e-9);
  // the summary footprint is the same drawing
  const c = E.calculateProjectTotals(st, [row(3), row(1)]);
  assert.ok(Math.abs(c.totalDepthFt - plan.depthIn / 12) < 1e-9);
  assert.ok(Math.abs(c.maxRowWidthFt - plan.widthIn / 12) < 1e-9);
  assert.equal(E.rearRowShare(plan), 0.75);             // 30 of 40 modules sit behind another row
  assert.equal(E.rearRowShare(E.buildSitePlan(st, [row(3)])), 0);
});

test('shading: shortest-day sun and the 9-to-3 gap match hand calculation', () => {
  const sh = E.calcShading({ latitude: 40, tiltAngle: 25, panelLength: 74.8, rowSpacing: 6, layoutRowGap: 300 });
  assert.equal(sh.shortestDay.noonSunAltitudeDeg, 26.6);       // 90 - 40 - 23.45
  // rise 65.76 in; at 9:00 the shadow runs 65.76 x 0.7218 / 0.2411 = 196.9 in
  assert.ok(Math.abs(sh.minGapIn.nineToThree - 196.9) < 0.6, String(sh.minGapIn.nineToThree));
  assert.ok(sh.minGapIn.tenToTwo < sh.minGapIn.nineToThree);
  assert.equal(sh.status, 'ok');
  assert.equal(sh.shortestDay.noonShadedPct, 0);
  assert.ok(sh.shortestDay.shadeFreeFrom < 9 && sh.shortestDay.shadeFreeTo > 15);
});

test('shading: closer rows, steeper tilt and higher latitude all shade more', () => {
  const base = { latitude: 40, tiltAngle: 25, panelLength: 74.8, rowSpacing: 6 };
  const loss = o => E.calcShading(Object.assign({}, base, o)).rearRowLossPct;
  assert.ok(loss({ layoutRowGap: 60 }) > loss({ layoutRowGap: 120 }));
  assert.ok(loss({ layoutRowGap: 120 }) > loss({ layoutRowGap: 300 }));
  assert.ok(loss({ layoutRowGap: 100, tiltAngle: 35 }) > loss({ layoutRowGap: 100, tiltAngle: 15 }));
  assert.ok(loss({ layoutRowGap: 100, latitude: 48 }) > loss({ layoutRowGap: 100, latitude: 28 }));
  const tight = E.calcShading(Object.assign({}, base, { layoutRowGap: 60 }));
  assert.equal(tight.status, 'shaded');
  assert.ok(tight.shortestDay.noonShadedPct > 0);
  assert.equal(E.calcShading(Object.assign({}, base, { layoutRowGap: 180 })).status, 'tight');
  // a single row has nothing in front of it
  assert.equal(E.calcShading(Object.assign({}, base, { layoutRowGap: 60, rearShare: 0 })).arrayLossPct, 0);
});

test('shading: southern hemisphere mirrors the north, and polar night is reported, not guessed', () => {
  const n = E.calcShading({ latitude: 35, tiltAngle: 25, panelLength: 74.8, rowSpacing: 6, layoutRowGap: 120 });
  const s = E.calcShading({ latitude: -35, tiltAngle: 25, panelLength: 74.8, rowSpacing: 6, layoutRowGap: 120 });
  assert.equal(s.rearRowLossPct, n.rearRowLossPct);
  assert.equal(s.minGapIn.nineToThree, n.minGapIn.nineToThree);
  assert.equal(s.monthly[5].rearRowLossPct, n.monthly[11].rearRowLossPct);   // June there = December here
  assert.deepEqual(s.monthly.map(m => m.month), n.monthly.map(m => m.month));
  const arctic = E.calcShading({ latitude: 70, tiltAngle: 25, panelLength: 74.8, rowSpacing: 6, layoutRowGap: 300 });
  assert.equal(arctic.minGapIn.nineToThree, null);
  assert.equal(arctic.shortestDay.daylightHours, 0);
});

test('hardware kits follow posts and sections', () => {
  const c = E.calculateProjectTotals(state(), [row(4), row(2)]);          // 6 sections, 2 rows, 8 posts
  const bom = E.generateBom(state(), c);
  assert.equal(line(bom, 'endPoleHardware').baseQty, 4);                  // 2 per row
  assert.equal(line(bom, 'midPoleHardware').baseQty, 4);                  // shared posts: 3 + 1
  for (const k of ['rackAssyHardware', 'sideRailHardware', 'spacerKit', 'groundLug', 'wireMgmt']) assert.equal(line(bom, k).baseQty, 6, k);
});
