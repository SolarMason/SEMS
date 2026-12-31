/* Locks the configurator math. Run: node --test tests/ */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../site/js/sems-engine.js');

const state = (o) => Object.assign({
  panelModel: 'canadian-430', panelWattage: 430, panelLength: 74.8, panelWidth: 41.3,
  rowSpacing: 6, sectionSpacing: 6, layoutRowGap: 120, tiltAngle: 25, groundClearance: 24,
  wasteFactor: 0, extraHardware: false, miscAdders: false,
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
    if (l.key === 'modules') return assert.ok(l.partNumber.length > 3);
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
  // end posts stand 3 in outside the frame, shared posts mid-gap: every post is 248 in from the next
  assert.deepEqual(plan.rows[0].postsIn.map(x => +x.toFixed(1)), [0, w + 6, 2 * w + 12, 3 * w + 18]);
  assert.ok(Math.abs(plan.widthIn - (3 * w + 18)) < 1e-9);
  // five modules and their four mid clamps sit centred on the rail
  assert.ok(Math.abs(plan.rows[0].sections[0].moduleWidthIn - (5 * 41.3 + 4)) < 1e-9);
  assert.ok(Math.abs(plan.rows[0].sections[0].moduleXIn - (3 + (242 - 210.5) / 2)) < 1e-9);
  assert.equal(E.buildSitePlan(st, [row(2, '8')]).widthIn, 2 * 198 + 6 + 6);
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

/* ───────── structural package ───────── */
const S = require('../site/js/sems-structural.js');
const sbase = (o) => Object.assign({ panelLength: 89.7, panelWidth: 44.6, moduleLb: 71, tiltAngle: 30, groundClearance: 19, rowSpacing: 1, sectionType: '10',
  windSpeed: 112, exposureCat: 'C', kzt: 1, ke: 1, riskCategory: 'II', snowLoad: 35, frostDepth: 42, soilClass: 'SM', bearingPressure: 2000, lateralSoilPressure: 150,
  soilUnitWeight: 110, pierDiameterIn: 36, postType: 'w6x9', rackLbPerSection: 300 }, o || {});

test('structural: velocity pressure and geometry match hand calculation', () => {
  const d = S.design(sbase());
  assert.ok(Math.abs(d.qh - 0.00256 * 0.85 * 0.85 * 112 * 112) < 1e-9);          // 23.20 psf
  assert.ok(Math.abs(d.geometry.spacingFt - 248 / 12) < 1e-9);
  assert.ok(Math.abs(d.geometry.slopeFt - 180.4 / 12) < 1e-9);
  assert.ok(Math.abs(d.geometry.topFt - (19 + 180.4 * 0.5) / 12) < 1e-6);         // 9.10 ft
  // uplift: case A at 0 degrees, CN -1.8 / -1.8 on both halves
  const area = (248 / 12) * (180.4 / 12), want = d.qh * 0.85 * 1.8 * area * Math.cos(Math.PI / 6);
  assert.ok(Math.abs(d.loads.windUp - want) < 1, d.loads.windUp + ' vs ' + want);
  assert.ok(Math.abs(d.comb.uplift - (0.6 * want - 0.6 * d.loads.D)) < 1);
  assert.ok(Math.abs(d.loads.snowPsf - 0.7 * 1.2 * 35) < 1e-9);
});

test('structural: coefficients interpolate between tabulated tilt angles', () => {
  const a = S.cnFor(30).find(c => c.dir === 0 && c.lc === 'B');
  assert.deepEqual([a.cnw, a.cnl], [-2.5, -0.5]);
  const m = S.cnFor(26.25).find(c => c.dir === 180 && c.lc === 'A');      // halfway between 22.5 and 30
  assert.deepEqual([m.cnw, m.cnl], [1.9, 1.95]);
  assert.equal(S.cnFor(60).find(c => c.dir === 0 && c.lc === 'A').cnw, -1.6);   // held at 45
});

test('structural: storm rating raises the design speed, never lowers it', () => {
  assert.equal(S.stormFloor(''), null);
  assert.deepEqual(S.stormFloor(4), { mph: 172, open: false });
  assert.deepEqual(S.stormFloor(5), { mph: 173, open: true });
  assert.equal(S.design(sbase({ stormCat: 4 })).V, 172);
  assert.equal(S.design(sbase({ stormCat: 2 })).V, 121);
  assert.equal(S.design(sbase({ stormCat: 1, windSpeed: 150 })).V, 150);
  const c5 = S.design(sbase({ stormCat: 5, windSpeed: 185 }));
  assert.equal(c5.V, 185);
  assert.ok(c5.warnings.some(w => /no upper wind speed/.test(w)));
  assert.ok(S.design(sbase({ stormCat: 4 })).comb.uplift > 2 * S.design(sbase()).comb.uplift);
});

test('structural: pier sizing responds the right way', () => {
  const calm = S.design(sbase({ windSpeed: 95, tiltAngle: 20, snowLoad: 10, isolatedPole: true }));
  assert.ok(calm.pier.ok, 'a mild site finds a pier');
  assert.ok(calm.pier.depthFt >= 3.5, 'never shallower than frost');
  const windy = S.design(sbase({ windSpeed: 120, tiltAngle: 20, snowLoad: 10, isolatedPole: true }));
  assert.ok(!windy.pier.ok || windy.pier.depthFt > calm.pier.depthFt, 'more wind needs more pier');
  // a wider pier is never deeper
  const o = calm.pierOptions; for (let i = 1; i < o.length; i++) assert.ok(o[i].depthFt <= o[i - 1].depthFt, JSON.stringify(o.map(x => [x.diaIn, x.depthFt])));
  // doubling lateral bearing never makes it worse
  const single = S.design(sbase({ windSpeed: 95, tiltAngle: 20, snowLoad: 10 }));
  assert.ok(single.pier.uLateral >= calm.pier.uLateral || single.pier.depthFt >= calm.pier.depthFt);
  // a fixed depth is checked as entered, not resized
  const fixed = S.design(sbase({ pierDepthFt: 4 }));
  assert.equal(fixed.pier.depthFt, 4); assert.equal(fixed.pier.ok, false); assert.equal(fixed.pier.fixed, true);
  // weak soil with no presumptive values is called out
  assert.ok(S.design(sbase({ soilClass: 'PT' })).warnings.some(w => /geotechnical report is required/.test(w)));
  // soil values above the code table are reduced to the table unless a geotechnical report is on file
  const capped = S.design(sbase({ bearingPressure: 4000, lateralSoilPressure: 300 })), table = S.design(sbase({ bearingPressure: 2000, lateralSoilPressure: 150 }));
  assert.ok(capped.warnings.some(w => /were reduced to the table: 4000 psf bearing \(table: 2000\), 300 psf\/ft lateral \(table: 150\)/.test(w)));
  assert.equal(capped.pier.depthFt, table.pier.depthFt); assert.equal(capped.soil.bearingPsf, 2000); assert.equal(capped.soil.lateralPsfPerFt, 150);
  const geo = S.design(sbase({ bearingPressure: 4000, lateralSoilPressure: 300, geotechReport: true }));
  assert.equal(geo.soil.lateralPsfPerFt, 300); assert.ok(geo.pier.depthFt < table.pier.depthFt); assert.ok(geo.warnings.some(w => /geotechnical report is marked as on file/.test(w)));
  // a bearing value below the table is not called "above" it
  assert.ok(!S.design(sbase({ bearingPressure: 1500, lateralSoilPressure: 150 })).warnings.some(w => /above the presumptive/.test(w)));
  // no lateral load (flat table) does not produce a bad number
  assert.ok(isFinite(S.design(sbase({ tiltAngle: 0 })).pier.dReqLateral));
});

test('structural: every step cites a register entry and the package says it is preliminary', () => {
  const d = S.design(sbase());
  d.steps.filter(s => s.cite).forEach(s => assert.ok(S.CODE_REGISTER[s.cite], 'unknown reference ' + s.cite));
  assert.ok(d.steps.filter(s => s.cite).length >= 25);
  assert.equal(d.preliminary, true);
  Object.values(S.CODE_REGISTER).forEach(x => { assert.ok(x.cite && x.title && x.text && x.status, JSON.stringify(x)); if (x.status === 'verified') assert.ok(x.verifiedBy && x.verifiedOn); });
  const html = S.packageHtml(d, { project: 'Test <b>project</b>' });
  assert.match(html, /PRELIMINARY · NOT FOR CONSTRUCTION OR PERMIT/);
  assert.match(html, /Engineer of record/);
  assert.match(html, /Not verified/);
  assert.ok(!/<b>project/.test(html), 'project name is escaped');
});

/* ───────── foundation types and engineering sheets ───────── */
const SH = require('../site/js/sems-sheets.js');

test('structural: each foundation type gives the right kind of answer', () => {
  const pier = S.design(sbase({ foundationType: 'concrete-pier', isolatedPole: true }));
  assert.equal(pier.foundation.calculated, true); assert.ok(pier.pier.diaIn === 36 && pier.pier.cuYd > 0);
  assert.match(S.foundationText(pier), /36 in dia × [\d.]+ ft concrete pier/);
  const driven = S.design(sbase({ foundationType: 'driven-pile', windSpeed: 95, tiltAngle: 15, snowLoad: 5 }));
  assert.equal(driven.pier.diaIn, null);
  assert.ok(Math.abs(driven.pier.widthFt * 12 - Math.hypot(5.90, 3.94)) < 1e-9, 'lateral width is the diagonal of the W6x9');
  assert.ok(Math.abs(driven.postLengthFt - (driven.pier.depthFt + driven.geometry.pivotFt)) < 1e-9);
  const screw = S.design(sbase({ foundationType: 'ground-screw' }));
  assert.equal(screw.pier, null); assert.equal(screw.needsProduct, true);
  assert.ok(Math.abs(screw.required.upliftLb - screw.comb.uplift) < 1e-9);
  const ballast = S.design(sbase({ foundationType: 'ballast' }));
  assert.equal(ballast.pier, null); assert.equal(ballast.needsProduct, false); assert.equal(ballast.foundation.calculated, true);
  assert.ok(ballast.block && ballast.block.ok && !ballast.block.fixed, 'a block is sized');
  assert.match(S.foundationText(ballast), /^\d+ × 48 × 24 in concrete block, [\d,]+ lb$/);
  // loads do not depend on the foundation chosen
  [driven, screw, ballast].forEach(d => assert.ok(d.steps.every(s => !s.cite || S.CODE_REGISTER[s.cite])));
  assert.equal(S.design(sbase({ foundationType: 'ballast' })).comb.moment, S.design(sbase({ foundationType: 'concrete-pier' })).comb.moment);
  [pier, driven, screw, ballast].forEach(d => assert.ok(S.packageHtml(d).length > 2000));
});

test('structural: a heavier post section lowers bending use, and the list is lightest first', () => {
  const d = S.design(sbase());
  assert.deepEqual(d.postOptions.map(o => o.name), ['3 in pipe', 'W6x9', 'W6x12', 'W6x15', 'W8x18']);
  for (let i = 2; i < d.postOptions.length; i++) assert.ok(d.postOptions[i].u < d.postOptions[i - 1].u);
  assert.ok(Math.abs(d.postOptions[1].u - d.post.u) < 1e-12);
  assert.ok(S.design(sbase({ postType: 'w8x18' })).post.u < 1 && d.post.u > 1);
  // a pier that stands higher above grade weighs more and resists more uplift
  assert.ok(S.design(sbase({ pierDepthFt: 8, pierProjectionIn: 18 })).pier.upliftResist > S.design(sbase({ pierDepthFt: 8, pierProjectionIn: 0 })).pier.upliftResist);
});

const sheet = (out, id) => out.find(x => x.id === id).svg;
test('sheets: the plan set is produced with the design numbers on it', () => {
  const st = state({ panelWattage: 585, panelLength: 89.7, panelWidth: 44.6, tiltAngle: 30, groundClearance: 19, rowSpacing: 1, layoutRowGap: 180 });
  const layout = [row(8), row(7)], c = E.calculateProjectTotals(st, layout), plan = E.buildSitePlan(st, layout);
  const d = S.design(sbase({ isolatedPole: true }));
  const model = f => ({ project: { name: 'Test <job>' }, state: st, panel: { name: 'Module' }, plan: plan, struct: f || d, shade: E.calcShading({ latitude: 41.4, tiltAngle: 30, panelLength: 89.7, rowSpacing: 1, layoutRowGap: 180 }),
    foundationText: S.foundationText(f || d), stockPostFt: 15,
    calc: { modules: c.totalPanels, dcKw: c.totalDcKw, count8: 0, count10: 15, rackLb: 0 } });
  const out = SH.build(model());
  assert.deepEqual(out.map(x => x.id).filter(id => !/^C-/.test(id)), ['G-1', 'G-2', 'G-3', 'S-1', 'S-2', 'S-3', 'S-4', 'S-5']);
  assert.ok(out.filter(x => /^C-/.test(x.id)).length >= 1);
  out.forEach(x => { assert.ok(x.svg.startsWith('<svg') && x.svg.endsWith('</svg>')); assert.ok(!/NaN|undefined|Infinity/.test(x.svg), x.id + ' has a bad number'); assert.match(x.svg, /PRELIMINARY/); assert.ok(!x.svg.includes('<job>'), 'text is escaped'); });
  assert.match(sheet(out, 'S-1'), /165'-4&quot; post to post/);          // 8 × 248 in
  assert.match(sheet(out, 'S-1'), /20'-8&quot;/);
  assert.match(sheet(out, 'S-3'), /9'-1¼&quot; top edge/);
  assert.match(sheet(out, 'S-3'), /36 in dia/);
  // structural only: nothing electrical is drawn or calculated
  out.forEach(x => assert.ok(!/inverter|breaker|single-line|optimizer| A each/i.test(x.svg), x.id + ' mentions electrical equipment'));
  assert.match(sheet(out, 'G-1'), /Solar Mason/);
  assert.equal(SH.electrical, undefined);
  // every foundation type draws, and no plan means no sheets
  ['driven-pile', 'ground-screw', 'ballast'].forEach(f => SH.build(model(S.design(sbase({ foundationType: f })))).forEach(x => assert.ok(!/NaN|undefined|Infinity/.test(x.svg), f + ' ' + x.id)));
  assert.deepEqual(SH.build({ plan: { rows: [] } }), []);
  const one = Object.assign(model(), { plan: E.buildSitePlan(st, [row(1)]), struct: null, shade: null });
  SH.build(one).forEach(x => assert.ok(!/NaN|undefined|Infinity/.test(x.svg), 'bare model ' + x.id));
});

test('review fixes: shading on a single row, hemisphere, section gap', () => {
  // one row: no row-shading table; southern hemisphere: the section looks east
  const st = state({ layoutRowGap: 60 }), d = S.design(sbase());
  const mk = (layout, lat) => { const plan = E.buildSitePlan(st, layout), c = E.calculateProjectTotals(st, layout);
    return SH.build({ project: {}, state: st, panel: { name: 'p' }, plan: plan, struct: d, shade: E.calcShading({ latitude: lat, tiltAngle: 25, panelLength: 74.8, rowSpacing: 6, layoutRowGap: 60, rearShare: E.rearRowShare(plan) }), foundationText: S.foundationText(d),
      calc: { modules: c.totalPanels, dcKw: c.totalDcKw, count8: 0, count10: c.count10, rackLb: 0 } }); };
  assert.ok(!/ROW SHADING/.test(sheet(mk([row(3)], 41.4), 'G-3')));
  assert.ok(/ROW SHADING/.test(sheet(mk([row(3), row(3)], 41.4), 'G-3')));
  assert.match(sheet(mk([row(3), row(3)], 41.4), 'S-3'), /LOOKING WEST/);
  assert.match(sheet(mk([row(3), row(3)], -33), 'S-3'), /LOOKING EAST/);
  // a section gap other than 6 in is called out on G-1
  const odd = state({ sectionSpacing: 12 }), plan = E.buildSitePlan(odd, [row(3)]);
  const g1 = SH.build({ project: {}, state: odd, panel: { name: 'p' }, plan: plan, struct: d, shade: null, foundationText: '', calc: { modules: 30, dcKw: 12.9, count8: 0, count10: 3, rackLb: 0 } }).find(x => x.id === 'G-3').svg;
  assert.match(g1, /21'-2&quot; \(10\.0: 242 in rail \+ 12 in\)/); assert.match(g1, /ADEQUATE:/);
});

test('structural only: the engine holds no electrical equipment', () => {
  assert.equal(E.INVERTERS, undefined); assert.equal(E.pickInverter, undefined);
  const c = E.calculateProjectTotals(state(), [row(3)]);
  ['inverter', 'inverterCount', 'dcAcRatio'].forEach(k => assert.ok(!(k in c), k));
  assert.ok(!('optimizers' in c.totals));
  const bom = E.generateBom(state(), c);
  assert.ok(!bom.some(l => /inverter|optimizer/i.test(l.item + ' ' + l.category)));
  assert.ok(!E.CATEGORY_ORDER.some(x => /inverter|MLPE/i.test(x)));
});

test('hand-off package: the structural design, no electrical', () => {
  const H = require('../site/js/sems-handoff.js');
  const st = state({ panelModel: 'mission-585', panelWattage: 585, panelLength: 89.7, panelWidth: 44.6, layoutRowGap: 300, projectName: 'Demo' });
  const layout = [row(4), { rowId: 2, sections: [{ id: 'a', type: '10' }, { id: 'b', type: '10' }] }];
  const c = E.calculateProjectTotals(st, layout), plan = E.buildSitePlan(Object.assign({}, st, { layout: layout }), layout);
  const d = S.design(sbase());
  const f = H.build({ project: { name: 'Demo' }, state: st, panel: { name: 'Mission 585' }, plan: plan, struct: d, shade: null, foundationText: S.foundationText(d), stockPostFt: 12,
    calc: { modules: c.totalPanels, dcKw: c.totalDcKw, count8: c.count8, count10: c.count10 } });
  assert.equal(f.format, 'sems-solarmason-handoff'); assert.match(f.schemaVersion, /^2\./);
  assert.equal(f.electrical, null); assert.equal(f.package.direction, 'structural-to-electrical');
  assert.ok(!/inverter|breaker|optimizer/i.test(JSON.stringify(f)));
  assert.equal(f.geometry.modules, c.totalPanels); assert.equal(f.geometry.rows.length, plan.rows.length);
  assert.equal(f.geometry.rows.reduce((a, r) => a + r.postsXIn.length, 0), c.totals.posts);
  assert.equal(f.geometry.rows.reduce((a, r) => a + r.sections.reduce((b, s) => b + s.modules, 0), 0), c.totalPanels);
  assert.deepEqual(f.geometry.rows[0].postsXIn.slice(0, 2).map(x => Math.round(x)), [0, Math.round(plan.rows[0].sections[0].widthIn + 6)]);
  assert.equal(f.loads.perPost.windUpLb, Math.round(d.loads.windUp));
  assert.equal(f.loads.designForcesPerPost.momentLbFt, Math.round(d.comb.moment));
  assert.equal(f.structuralCalcs.preliminary, true); assert.equal(f.package.status, 'preliminary'); assert.equal(f.package.engineerReviewRequired, true);
  assert.ok(f.module.weightLb > 20 && f.module.weightLb < 120, 'module weight is filled in');
  assert.ok(f.structuralCalcs.codeReferences.some(x => x.status === 'unverified')); assert.deepEqual(H.validate(f).errors, []);
  assert.equal(JSON.stringify(f), JSON.stringify(JSON.parse(JSON.stringify(f))), 'plain data');
  /* the newer results travel too: stake-out for every post, code, seismic, along the row, brace, sway, post reactions */
  assert.equal(f.geometry.stakeOut.posts.length, plan.postCount); assert.equal(new Set(f.geometry.stakeOut.posts.map(p => p.mark)).size, plan.postCount);
  assert.deepEqual(SH.posts(plan).map(p => p.eastIn), f.geometry.stakeOut.posts.map(p => p.eastIn));
  assert.equal(f.structuralCalcs.adoptedCode.id, d.code.id); assert.equal(f.loads.alongTheRow.forceLb, Math.round(d.along.forceLb)); assert.equal(f.members.brace.forceLb, Math.round(d.members.brace.forceLb));
  assert.equal(f.loads.postTypes.length, 2); assert.equal(f.loads.postTypes[1].downLb, Math.round(d.postTypes[1].downLb)); assert.ok(f.members.sway.atPivotIn > 0);
  assert.equal(f.structuralCalcs.issue, null);
  assert.equal(H.build({}).geometry.rows.length, 0);
});

test('prices: catalogue, line totals, per-watt module price, hidden and missing prices', () => {
  const P = require('../site/js/sems-prices.js');
  const cat = P.catalogue(E);
  assert.equal(cat.filter(c => c.kind === 'part').length, Object.keys(E.BOM_ITEMS).length);
  assert.equal(new Set(cat.map(c => c.key)).size, cat.length, 'keys are unique');
  assert.ok(cat.every(c => /^[A-Za-z0-9_.]{1,60}$/.test(c.key)), 'keys fit the database rule');
  assert.equal(cat.find(c => c.key === 'modules').unit, 'watt');
  const st = state({ panelWattage: 430 }), c = E.calculateProjectTotals(st, [row(3)]), bom = E.generateBom(st, c);
  // nothing priced: nothing changes
  const none = P.apply(bom, {}, st); assert.equal(P.totals(none).any, false); assert.ok(none.every(l => l.unitPrice === null && l.extPrice === null));
  const prices = P.toMap([{ key: 'modules', price: 0.30 }, { key: 'mainRail10', price: '85.50' }, { key: 'midClamp', price: 2, show: false }, { key: 'endClamp', price: -4 }, { key: 'sideRail', price: 0 }]);
  const out = P.apply(bom, prices, st), by = k => out.find(l => l.key === k);
  assert.equal(by('modules').unitPrice, 129); assert.equal(by('modules').extPrice, 129 * c.totalPanels);     // 0.30 x 430 W
  assert.equal(by('mainRail10').extPrice, +(85.5 * by('mainRail10').finalQty).toFixed(2));
  assert.equal(by('midClamp').unitPrice, null, 'a hidden price is not shown');
  assert.equal(by('endClamp').unitPrice, null, 'a negative price is ignored');
  assert.equal(by('sideRail').extPrice, 0, 'a price of zero is a real price');
  const t = P.totals(out);
  assert.equal(t.priced, 3); assert.equal(t.complete, false);
  assert.equal(t.total, +(by('modules').extPrice + by('mainRail10').extPrice).toFixed(2));
  assert.equal(bom[0].unitPrice, undefined, 'the original lines are not changed');
  // every line priced
  const all = {}; bom.forEach(l => { all[l.key] = 1; });
  assert.equal(P.totals(P.apply(bom, all, st)).complete, true);
  // rough cost card: admin values replace the defaults one by one
  const cw = P.costPerWatt({ 'cost.labor': { price: 0.31, show: true } });
  assert.equal(cw.find(l => l.key === 'labor').perW, 0.31); assert.equal(cw.find(l => l.key === 'modules').perW, 0.28);
  assert.equal(P.money(1234.5), '$1,234.50'); assert.equal(P.money(null), '');
});

test('structural: concrete block matches a hand calculation', () => {
  const d = S.design(sbase({ foundationType: 'ballast', blockLengthIn: 144, blockWidthIn: 60, blockHeightIn: 30, concretePcf: 145 })), b = d.block;
  const L = 12, B = 5, Wb = 12 * 5 * 2.5 * 145;                                      // 21,750 lb
  assert.ok(Math.abs(b.weightLb - Wb) < 1e-6); assert.ok(Math.abs(b.cuYd - 12 * 5 * 2.5 / 27) < 1e-9); assert.equal(b.fixed, true);
  const D = d.loads.D, hold = 0.6 * (D + Wb), lift = 0.6 * d.loads.windUp, N = hold - lift, M = d.comb.moment, mu = 0.25;   // SM: silty sand
  assert.equal(b.mu, mu);
  assert.ok(Math.abs(b.uUplift - lift / hold) < 1e-9);
  assert.ok(Math.abs(b.uSliding - d.comb.lateral / (mu * N)) < 1e-9);
  assert.ok(Math.abs(b.uOverturn - (M + lift * L / 2) / (hold * L / 2)) < 1e-9);
  // soil pressure: the wind-up case has the largest eccentricity
  const q = (P, Mm) => { const e = Mm / P; return e <= L / 6 ? P / (L * B) * (1 + 6 * e / L) : 2 * P / (3 * B * (L / 2 - e)); };
  const worst = Math.max(q(D + Wb + 0.6 * d.loads.windDown, M), q(D + Wb + d.loads.snow, 0), q(D + Wb + 0.45 * d.loads.windDown + 0.75 * d.loads.snow, 0.75 * M), q(N, M));
  assert.ok(Math.abs(b.qMax - worst) < 1e-6); assert.ok(Math.abs(b.uBearing - worst / 2000) < 1e-9);
  assert.equal(b.ok, b.uUplift <= 1 && b.uSliding <= 1 && b.uOverturn <= 1 && b.uBearing <= 1);
  assert.equal(d.ok, b.ok && d.post.ok);
});

test('structural: block sizing responds to every adjustable value', () => {
  const base = o => S.design(sbase(Object.assign({ foundationType: 'ballast' }, o))).block;
  const b0 = base();
  assert.ok(b0.ok); assert.ok(!base({ blockLengthIn: b0.lengthIn - 6 }).ok, 'the sized length is the shortest that passes');
  const tiny = base({ blockLengthIn: 12, blockWidthIn: 12, blockHeightIn: 6 });
  assert.equal(tiny.ok, false); assert.equal(tiny.qMax, null, 'the load falls off a tiny block: no pressure is reported'); assert.equal(tiny.uBearing, 99);
  assert.ok(Object.keys(tiny).every(k => typeof tiny[k] !== 'number' || isFinite(tiny[k])));
  assert.ok(base({ concretePcf: 110 }).lengthIn > b0.lengthIn, 'lighter concrete needs a longer block');
  assert.ok(base({ blockHeightIn: 48 }).lengthIn < b0.lengthIn, 'a taller block can be shorter');
  assert.ok(base({ blockWidthIn: 96 }).lengthIn <= b0.lengthIn, 'a wider block is never longer');
  assert.ok(base({ stabilityFS: 1.5 }).lengthIn > b0.lengthIn, 'an extra safety factor needs more block');
  assert.ok(base({ frictionCoeff: 0.5, blockLengthIn: b0.lengthIn }).uSliding < b0.uSliding);
  assert.ok(base({ windSpeed: 180 }).weightLb > b0.weightLb, 'more wind, more weight');
  // out-of-range inputs fall back to defaults instead of producing nonsense
  const odd = base({ blockWidthIn: -5, blockHeightIn: 'x', concretePcf: 5, stabilityFS: 0, frictionCoeff: 9 });
  assert.deepEqual([odd.widthIn, odd.heightIn, odd.pcf, odd.FS, odd.mu], [48, 24, 150, 1, 0.25]);
  // options listed are each the shortest passing block for their height
  const d = S.design(sbase({ foundationType: 'ballast' }));
  assert.ok(d.blockOptions.length >= 3 && d.blockOptions.every(o => o.ok && o.widthIn === 48));
  assert.ok(d.warnings.some(w => /frost/i.test(w)) && d.warnings.some(w => /reinforcing/i.test(w)));
  // concrete weight also changes the pier
  const p150 = S.design(sbase({ foundationType: 'concrete-pier', pierDepthFt: 8 })), p110 = S.design(sbase({ foundationType: 'concrete-pier', pierDepthFt: 8, concretePcf: 110 }));
  assert.ok(Math.abs(p110.pier.concreteLb / p150.pier.concreteLb - 110 / 150) < 1e-9); assert.ok(p110.pier.uUplift > p150.pier.uUplift);
  // clay has no code friction value: assumed and flagged
  assert.ok(S.design(sbase({ foundationType: 'ballast', soilClass: 'CL', bearingPressure: 1500 })).warnings.some(w => /no sliding friction/.test(w)));
});

test('structural: an engineer sign-off verifies an entry, and lapses if the value changes', () => {
  const run = () => S.design(sbase({ foundationType: 'concrete-pier' }));
  S.setSignoffs(null);
  const before = run(); assert.equal(before.preliminary, true);
  const ids = before.unverified.map(x => x.id); assert.ok(ids.length > 5); assert.ok(ids.includes('asce7-kz'));
  /* a sign-off with the right fingerprint verifies just that entry */
  S.setSignoffs({ 'asce7-kz': { by: 'A. Engineer', license: 'PE 12345 PA', at: '2026-12-28T10:00:00Z', fingerprint: S.fingerprint('asce7-kz') } });
  const one = run(), kz = one.register.find(x => x.id === 'asce7-kz');
  assert.equal(kz.status, 'verified'); assert.equal(kz.verifiedBy, 'A. Engineer, PE 12345 PA'); assert.equal(kz.verifiedOn, '2026-12-28');
  assert.equal(one.unverified.length, before.unverified.length - 1); assert.equal(one.preliminary, true, 'still preliminary while anything is unchecked');
  assert.match(S.packageHtml(one), /A\. Engineer, PE 12345 PA, 2026-12-28/);
  /* a sign-off for a different value does not count */
  S.setSignoffs({ 'asce7-kz': { by: 'A. Engineer', at: '2026-12-28', fingerprint: 'deadbeefdeadbeef' } });
  const stale = run().register.find(x => x.id === 'asce7-kz'); assert.equal(stale.status, 'unverified'); assert.equal(stale.lapsed, true);
  assert.match(S.packageHtml(run()), /no longer applies/);
  /* changing the number in the register changes its fingerprint */
  const fp = S.fingerprint('asce7-kz'), keep = S.CODE_REGISTER['asce7-kz'].data.C;
  try { S.CODE_REGISTER['asce7-kz'].data.C = 0.9; assert.notEqual(S.fingerprint('asce7-kz'), fp); } finally { S.CODE_REGISTER['asce7-kz'].data.C = keep; }
  assert.equal(S.fingerprint('asce7-kz'), fp); assert.match(fp, /^[0-9a-f]{16}$/);
  /* nameless or unknown sign-offs are ignored */
  assert.equal(S.setSignoffs({ 'asce7-kz': { by: '  ', fingerprint: fp }, 'nope': { by: 'X', fingerprint: 'x' }, 'asce7-kd': 'yes' }), 0);
  /* everything signed off: no longer preliminary, and the built-in verified entry keeps its own source */
  const all = {}; S.registerList().forEach(e => { all[e.id] = { by: 'A. Engineer', license: 'PE 1', at: '2026-12-28', fingerprint: e.fingerprint }; });
  S.setSignoffs(all); const done = run();
  assert.equal(done.preliminary, false); assert.equal(done.unverified.length, 0); assert.match(S.packageHtml(done), /FOR REVIEW AND SEAL/);
  assert.equal(done.register.find(x => x.id === 'sems-geom').verifiedBy, 'cut-sheet bolt lengths');
  assert.equal(S.design(sbase({ foundationType: 'ballast' })).preliminary, false);
  S.setSignoffs(null); assert.equal(run().preliminary, true);
  /* the review list shows what the tool really uses */
  const list = S.registerList(); assert.equal(list.length, Object.keys(S.CODE_REGISTER).length);
  assert.deepEqual(list.find(e => e.id === 'asce7-kz').rows, [['B', '0.57'], ['C', '0.85'], ['D', '1.03']]);
  assert.equal(list.find(e => e.id === 'asce7-cn').rows.length, 7); assert.match(list.find(e => e.id === 'asce7-cn').rows[4][1], /case A \(CNW -1\.8, CNL -1\.8\)/);
  assert.equal(list.find(e => e.id === 'aisc-shapes').rows.length, Object.keys(S.POSTS).length);
});

test('structural: rail, pivot bolt and block concrete match hand calculations', () => {
  S.setSignoffs(null);
  const inp = sbase({ foundationType: 'ballast', blockLengthIn: 240, blockWidthIn: 60, blockHeightIn: 30 }), d = S.design(inp), th = 30 * Math.PI / 180;
  /* rail: pressure square to the modules, half a module per rail, simple span of the main rail */
  const dead = 71 / (89.7 * 44.6 / 144) * Math.cos(th), snowN = d.loads.snowPsf * Math.cos(th) ** 2;
  const pD = Math.max(0, ...d.cases.map(c => Math.max(c.pw, c.pl))), pU = Math.max(0, ...d.cases.map(c => -Math.min(c.pw, c.pl)));
  const q = Math.max(dead + snowN, dead + 0.6 * pD, dead + 0.45 * pD + 0.75 * snowN, 0.6 * pU - 0.6 * dead), w = q * (89.7 / 12) / 2, M = w * (242 / 12) ** 2 / 8;
  assert.ok(Math.abs(d.members.rail.qPsf - q) < 1e-9); assert.ok(Math.abs(d.members.rail.momentLbFt - M) < 1e-6);
  assert.equal(d.members.rail.ok, null, 'not judged without the section data'); assert.ok(d.warnings.some(x => /Rail bending is not judged/.test(x)));
  const r1 = S.design(Object.assign({}, inp, { railSxIn3: 6, railFbKsi: 19 })).members.rail;
  assert.ok(Math.abs(r1.u - M * 12 / 6 / 19000) < 1e-9); assert.ok(Math.abs(r1.SxNeeded - M * 12 / 19000) < 1e-9);
  const weak = S.design(Object.assign({}, inp, { railSxIn3: 0.5, railFbKsi: 19 })); assert.equal(weak.members.rail.ok, false); assert.equal(weak.ok, false, 'an overstressed rail fails the design');
  assert.equal(S.design(Object.assign({}, inp, { railSxIn3: 60, railFbKsi: 19 })).members.rail.ok, true);
  /* pivot bolt: resultant over two shear planes */
  const R = Math.hypot(Math.max(d.comb.down, d.comb.uplift), d.comb.lateral); assert.ok(Math.abs(d.members.pivotBolt.forceLb - R) < 1e-9); assert.equal(d.members.pivotBolt.ok, null);
  const b1 = S.design(Object.assign({}, inp, { pivotBoltDiaIn: 0.75, pivotBoltGrade: 'A325' })).members.pivotBolt, allow = 54000 * Math.PI * 0.75 * 0.75 / 4 / 2 * 2;
  assert.ok(Math.abs(b1.allowLb - allow) < 1e-6); assert.ok(Math.abs(b1.u - R / allow) < 1e-12);
  assert.ok(S.design(Object.assign({}, inp, { pivotBoltDiaIn: 0.75, pivotBoltGrade: 'A307' })).members.pivotBolt.u > b1.u);
  assert.equal(S.design(Object.assign({}, inp, { pivotBoltDiaIn: 0.75, pivotBoltGrade: 'made-up' })).members.pivotBolt.grade, 'A325');
  assert.equal(S.design(Object.assign({}, inp, { pivotBoltDiaIn: 0.1 })).ok, false, 'a bolt that is too small fails the design');
  /* block: cantilever each side of the post under the peak soil pressure less its own weight, ×1.6 */
  const k = d.block, c = k.concrete, Mu = 1.6 * Math.max(0, k.qMax - 150 * 30 / 12) * 5 * 10 * 10 / 2, phiMn = 0.6 * 5 * Math.sqrt(3000) * (60 * 30 * 30 / 6) / 12;
  assert.ok(Math.abs(c.MuLbFt - Mu) < 1e-6); assert.ok(Math.abs(c.plainLbFt - phiMn) < 1e-6); assert.ok(Math.abs(c.uPlain - Mu / phiMn) < 1e-12);
  assert.ok(Math.abs(c.asLongIn2 - 0.0018 * 60 * 30) < 1e-12); assert.ok(Math.abs(c.asCrossIn2 - 0.0018 * 240 * 30) < 1e-12);
  const thin = S.design(Object.assign({}, inp, { blockHeightIn: 8 }));
  assert.ok(thin.block.concrete.uPlain > c.uPlain, 'a thinner block works harder'); if (thin.block.concrete.uPlain > 1) assert.ok(thin.warnings.some(x => /needs designed reinforcing/.test(x)));
  /* the new references are used, unverified, and every member step is in the package */
  ['mech-beam', 'aci-plain', 'aci-minsteel', 'asce7-lrfd'].forEach(id => assert.ok(d.unverified.some(u => u.id === id), id));
  assert.ok(S.design(Object.assign({}, inp, { pivotBoltDiaIn: 0.75 })).unverified.some(u => u.id === 'aisc-bolt'));
  const html = S.packageHtml(d); ['Bending moment in the rail', 'Force on the pivot bolt', 'Bending strength of the block without bars', 'Least bar area'].forEach(t => assert.ok(html.includes(t), t));
  assert.ok(!/NaN|undefined|Infinity/.test(html));
  /* a pier design has members but no block concrete */
  const p = S.design(sbase({ foundationType: 'concrete-pier' })); assert.ok(p.members.rail.momentLbFt > 0); assert.equal(p.block, null);
});

test('structural: seismic, along the row, brace, sway and post reactions match hand calculations', () => {
  S.setSignoffs(null);
  const inp = sbase({ foundationType: 'concrete-pier', sds: 0.4, riskCategory: 'III' }), d = S.design(inp), th = 30 * Math.PI / 180, P = S.POSTS[inp.postType || 'w6x9'];
  /* seismic: Cs = SDS Ie / R, on the dead load, × 0.7 */
  const Cs = 0.4 * 1.25 / 1.25; assert.ok(Math.abs(d.seismic.Cs - Cs) < 1e-12); assert.ok(Math.abs(d.seismic.E - Cs * d.loads.D) < 1e-9); assert.ok(Math.abs(d.seismic.asd - 0.7 * Cs * d.loads.D) < 1e-9);
  assert.equal(S.design(sbase({ sds: 0 })).seismic.asd, 0); assert.ok(!S.design(sbase({ sds: 0 })).steps.some(x => x.group === 'Seismic'));
  /* a strong earthquake on a light wind site governs the lateral load and raises the moment */
  const calm = sbase({ foundationType: 'concrete-pier', windSpeed: 85, exposureCat: 'B', tiltAngle: 5, sds: 2.5, riskCategory: 'IV', moduleLb: 90 }), q = S.design(calm), q0 = S.design(Object.assign({}, calm, { sds: 0 }));
  assert.equal(q.seismic.governs, true); assert.ok(Math.abs(q.comb.lateral - q.seismic.asd) < 1e-9); assert.ok(q.comb.lateral > q0.comb.lateral); assert.ok(q.comb.moment >= q.seismic.asd * q.geometry.pivotFt - 1e-6);
  assert.ok(q.pier.depthFt >= q0.pier.depthFt, 'the pier is not shallower with the earthquake');
  /* along the row: 0.6 × 16 psf on the end-on area, or seismic; weak-axis bending */
  const area = 6 / 12 * d.geometry.slopeFt + P.bf / 12 * d.geometry.pivotFt, wl = 0.6 * 16 * area, F = Math.max(wl, d.seismic.asd);
  assert.ok(Math.abs(d.along.forceLb - F) < 1e-9); assert.ok(Math.abs(d.along.fb - F * d.geometry.pivotFt * 12 / P.Sy) < 1e-6); assert.ok(Math.abs(d.along.u - d.along.fb / (0.6 * P.Fy * 1000)) < 1e-12);
  const weak = S.design(sbase({ sds: 3, riskCategory: 'IV', moduleLb: 120, postType: 'w6x9', groundClearance: 60 })); if (weak.along.u > 1) { assert.equal(weak.along.ok, false); assert.equal(weak.ok, false); assert.ok(weak.warnings.some(x => /overstressed along the row/.test(x))); }
  assert.ok(d.postOptions.every(o => o.uAlong > 0));
  /* brace: moment about the pivot over the lever arm of an isosceles brace triangle, 45 in brace */
  const leg = 45 / Math.sqrt(2 * (1 + Math.sin(th))), arm = leg * Math.cos((Math.PI / 2 + th) / 2), M = 0.6 * Math.max(...d.cases.map(c => c.mPivot));
  assert.ok(Math.abs(Math.sqrt(2 * leg * leg * (1 + Math.sin(th))) - 45) < 1e-9, 'the brace triangle closes at 45 in');
  assert.ok(Math.abs(d.members.brace.forceLb - M * 12 / arm) < 1e-6); assert.equal(d.members.brace.ok, null);
  assert.equal(S.design(Object.assign({}, inp, { braceAllowLb: 100 })).ok, false); assert.equal(S.design(Object.assign({}, inp, { braceAllowLb: 1e6 })).members.brace.ok, true);
  /* sway: cantilever with a point load and a moment at the top */
  const h = d.geometry.pivotFt * 12, sway = d.comb.lateral * h ** 3 / (3 * 29e6 * P.Ix) + M * 12 * h * h / (2 * 29e6 * P.Ix);
  assert.ok(Math.abs(d.deflection.swayIn - sway) < 1e-9); assert.ok(Math.abs(d.deflection.ratio - h / sway) < 1e-6);
  /* row-end posts carry half */
  const [i, e] = d.postTypes; assert.equal(i.share, 1); assert.equal(e.share, 0.5); ['downLb', 'upliftLb', 'lateralLb', 'momentLbFt'].forEach(k => assert.ok(Math.abs(e[k] - i[k] / 2) < 1e-9));
  assert.ok(Math.abs(i.downLb - d.comb.down) < 1e-9);
  /* adopted code: same numbers, honest label */
  const a = S.design(Object.assign({}, inp, { designCode: 'IBC-2021' })), f = S.design(Object.assign({}, inp, { designCode: 'FBC-2023' }));
  assert.equal(a.code.matches, true); assert.equal(f.code.matches, false); assert.equal(f.comb.moment, a.comb.moment); assert.ok(f.warnings.some(x => /references ASCE 7-22/.test(x))); assert.ok(!a.warnings.some(x => /references ASCE/.test(x)));
  assert.equal(S.design(Object.assign({}, inp, { designCode: 'nonsense' })).code.id, 'IBC-2021');
  ['asce7-seismic', 'mech-cantilever', 'mech-brace', 'code-editions'].forEach(id => assert.ok(d.unverified.some(u => u.id === id), id));
  const html = S.packageHtml(d); ['Seismic coefficient Cs', 'Weak-axis bending stress', 'Force in the diagonal brace', 'Sway of the post top', 'Row-end post', 'Adopted code'].forEach(t => assert.ok(html.includes(t), t)); assert.ok(!/NaN|undefined|Infinity/.test(html));
});

test('plan set: post numbering, stake-out coordinates, standard scales, long arrays', () => {
  const st = state({ layoutRowGap: 300 }), layout = [row(3), row(3), row(1)], plan = E.buildSitePlan(st, layout), P = SH.posts(plan);
  /* one mark per post, numbered from the west, ends marked */
  assert.equal(P.length, plan.postCount); assert.equal(new Set(P.map(p => p.mark)).size, P.length);
  assert.deepEqual(P.filter(p => p.row === 1).map(p => p.mark), ['R1-P01', 'R1-P02', 'R1-P03', 'R1-P04']);
  assert.deepEqual(P.filter(p => p.row === 1).map(p => p.type), ['end', 'interior', 'interior', 'end']); assert.deepEqual(P.filter(p => p.row === 3).map(p => p.fdn), ['F2', 'F2']);
  /* coordinates: origin at the south-west post; east is the post station; north is the distance up to each row */
  const sw = P.find(p => p.mark === 'R3-P01'); assert.equal(sw.eastIn, 0); assert.equal(sw.northIn, 0);
  assert.deepEqual(P.filter(p => p.row === 1).map(p => p.eastIn), [0, 248, 496, 744]);
  assert.ok(Math.abs(P[0].northIn - 2 * plan.pitchIn) < 1e-9); assert.ok(Math.abs(P.find(p => p.row === 2).northIn - plan.pitchIn) < 1e-9);
  assert.deepEqual(SH.posts(null), []);
  /* scales: the largest standard scale that fits, exact at full size and half size */
  const f = SH.fitScale(0.25); assert.equal(f.ftPerIn, 20); assert.ok(Math.abs(f.sc - 48 / 240) < 1e-12); assert.equal(f.full, '1" = 20\''); assert.equal(f.half, '1" = 40\'');
  assert.equal(SH.fitScale(4).full, '1" = 1\'-0"'); assert.ok(SH.fitScale(0.0001).sc > 0);
  [0.001, 0.07, 0.3, 1.7, 5, 50].forEach(m => assert.ok(SH.fitScale(m).sc <= m || m < 0.002));
  /* the set: the cover lists exactly the sheets produced, and each sheet says where it sits */
  const d = S.design(sbase()), c = E.calculateProjectTotals(st, layout);
  const mk = (pl, extra) => SH.build(Object.assign({ project: { name: 'P' }, state: st, panel: { name: 'M' }, plan: pl, struct: d, shade: null, foundationText: S.foundationText(d), bom: [{ category: 'Rails', item: 'Main rail', partNumber: 'X1', unit: 'ea', finalQty: 6 }], calc: { modules: c.totalPanels, dcKw: c.totalDcKw, count8: 0, count10: 7, rackLb: 100 } }, extra || {}));
  const out = mk(plan), ids = out.map(x => x.id);
  ids.forEach(id => assert.ok(sheet(out, 'G-1').includes('>' + id + '<'), id + ' is in the index')); out.forEach((x, i) => assert.ok(x.svg.includes((i + 1) + ' of ' + out.length)));
  assert.match(sheet(out, 'S-2'), /R3-P01/); assert.match(sheet(out, 'S-2'), /Squaring check: the diagonal from R1-P01 to R3-P02 measures/); assert.match(sheet(out, 'S-5'), /Main rail/); assert.match(sheet(out, 'G-2'), /GENERAL NOTES/);
  assert.match(sheet(out, 'S-4'), /FOUNDATION SCHEDULE/); assert.match(sheet(out, 'S-1'), /SCALE .* on 34 × 22 .* on 17 × 11/); assert.equal(out.find(x => x.id === 'S-4').scale, 'AS NOTED'); assert.ok(out.find(x => x.id === 'S-2').scale.endsWith('(34 × 22)'));
  const diag = Math.hypot(248, 2 * plan.pitchIn); assert.ok(sheet(out, 'S-2').includes(SH.ftin(diag).replace(/"/g, '&quot;')));
  /* a long array: the stake-out schedule continues on extra sheets and loses no post */
  const big = E.buildSitePlan(st, Array.from({ length: 30 }, () => row(10))), bo = mk(big), cont = bo.filter(x => /^S-2\./.test(x.id));
  assert.equal(big.postCount, 330); assert.equal(cont.length, 2);
  const all = bo.filter(x => /^S-2/.test(x.id)).map(x => x.svg).join(''); SH.posts(big).forEach(p => assert.ok(all.includes('>' + p.mark + '<'), p.mark + ' is listed'));
  bo.forEach(x => assert.ok(!/NaN|undefined|Infinity/.test(x.svg), x.id));
  /* issues show in the title block and on the cover */
  const iss = mk(plan, { issue: { rev: 'B', history: [{ rev: 'A', date: '2026-12-01', desc: 'Issued for review' }, { rev: 'B', date: '2026-12-29', desc: 'Tilt changed <x>' }] } });
  iss.forEach(x => { assert.match(x.svg, /REV B/); assert.match(x.svg, /Issued for review/); assert.ok(!x.svg.includes('<x>')); }); assert.match(sheet(out, 'S-1'), /Not issued: working copy/);
  /* notes follow the design */
  const flat = t => SH.generalNotes({ struct: t, state: st, plan: plan, foundationText: S.foundationText(t) }).map(g => g.items.join(' ')).join(' ');
  assert.match(flat(S.design(sbase({ foundationType: 'driven-pile' }))), /Drive posts plumb/); assert.match(flat(S.design(sbase({ foundationType: 'ballast' }))), /Blocks on grade are not founded below frost/);
  assert.match(flat(S.design(sbase({ designCode: 'FBC-2023' }))), /confirm the values against ASCE 7-22/); assert.ok(!/Drive posts/.test(flat(d)));
  assert.ok(!/inverter|breaker|conduit|wire size/i.test(flat(d)));
});

test('structural: values corrected against ASCE 7-16 and the AISC shapes database', () => {
  /* Figure 27.3-4, 37.5 degree row, wind 180, case B, as printed */
  const b = S.cnFor(37.5).find(c => c.dir === 180 && c.lc === 'B');
  assert.deepEqual([b.cnw, b.cnl], [2.7, 1.1]);
  /* Note 3: below 7.5 degrees the 0 degree row is used, not interpolation */
  const low = S.cnFor(5).find(c => c.dir === 0 && c.lc === 'A');
  assert.deepEqual([low.cnw, low.cnl], [1.2, 0.3]);
  assert.equal(S.cnFor(7.5).find(c => c.dir === 0 && c.lc === 'A').cnw, -0.6);
  /* Commentary Table C26.5-2 */
  assert.deepEqual(S.stormFloor(3), { mph: 142, open: false });
  /* Section 15.4.1: Cs not less than 0.03 */
  const lowS = S.design(sbase({ sds: 0.02 })).seismic;
  assert.equal(lowS.Cs, 0.03);
  const hi = S.design(sbase({ sds: 1.0 })).seismic;
  assert.ok(Math.abs(hi.Cs - 0.8) < 1e-9);
  /* Pipe 3 STD from the AISC shapes database */
  assert.equal(S.POSTS['round-pipe'].Sx, 1.63); assert.equal(S.POSTS['round-pipe'].Ix, 2.85);
  /* still nothing verified by an engineer except the SEMS geometry */
  assert.deepEqual(S.registerList().filter(x => x.status === 'verified').map(x => x.id), ['sems-geom']);
  assert.equal(S.design(sbase({})).preliminary, true);
});

test('structural: post buckling check (AISC 360-16 F2.2 and F3) lowers the allowable stress and never raises it', () => {
  const P = S.POSTS, a = S.postAllow(P['w6x9'], 8);
  /* hand: Lp = 1.76 x 0.905 x sqrt(29000/50) = 38.36 in; Mp = 311.5, 0.7 Fy Sx = 194.6 kip-in */
  assert.ok(Math.abs(a.LpFt - 3.197) < 0.005); assert.ok(Math.abs(a.LrFt - 9.75) < 0.02);
  const hand = (311.5 - (311.5 - 194.6) * (96 - a.LpFt * 12) / (a.LrFt * 12 - a.LpFt * 12)) / 1.67 / 5.56 * 1000;
  assert.ok(Math.abs(a.Fb - hand) < 1); assert.equal(a.governs, 'lateral-torsional buckling');
  /* short post: the old 0.6 Fy limit still governs; nothing is ever above it */
  assert.equal(S.postAllow(P['w6x9'], 3).Fb, 30000);
  Object.keys(P).forEach(k => [1, 4, 8, 12, 20].forEach(L => assert.ok(S.postAllow(P[k], L).Fb <= 0.6 * P[k].Fy * 1000 + 1e-6)));
  /* beyond Lr: elastic buckling */
  assert.ok(S.postAllow(P['w6x9'], 14).Fb < S.postAllow(P['w6x9'], 9.7).Fb);
  /* a tall post in a design: the step is shown and the stress is the reduced one */
  const d = S.design(sbase({ groundClearance: 72 }));
  assert.ok(d.post.unbracedFt > d.post.LpFt); assert.ok(d.post.Fb <= d.post.FbYield);
  assert.ok(d.steps.some(x => /Lateral-torsional buckling/.test(x.what || x.label || x.title || JSON.stringify(x))));
  assert.equal(S.CODE_REGISTER['aisc-ltb'].status, 'unverified');
});

test('structural: post in axial compression (AISC 360-16 E3) matches a hand calculation', () => {
  const P = S.POSTS;
  /* W6x9, 6 ft from grade to pivot: K L / r = 2.1 x 72 / 0.905 = 167.07; Fe = pi^2 x 29000 / 167.07^2 = 10.254 ksi;
     above 4.71 sqrt(29000/50) = 113.43, so Fcr = 0.877 Fe = 8.993 ksi; Pn = 8.993 x 2.68 = 24.10 kips; Pc = Pn / 1.67 = 14.43 kips */
  const a = S.postAxial(P['w6x9'], 6);
  assert.ok(Math.abs(a.slenderness - 167.07) < 0.01); assert.ok(Math.abs(a.limit - 113.43) < 0.01); assert.equal(a.inelastic, false);
  assert.ok(Math.abs(a.Fe - 10.254) < 0.002); assert.ok(Math.abs(a.Fcr - 8.993) < 0.002); assert.ok(Math.abs(a.PcK - 14.432) < 0.005);
  assert.ok(Math.abs(a.TcK - 50 * 2.68 / 1.67) < 1e-9, 'tension: Fy A / 1.67'); assert.equal(a.tooSlender, false);
  /* W8x18, 4 ft: K L / r = 2.1 x 48 / 1.23 = 81.95, inelastic: Fe = 42.62; Fcr = 0.658^(50/42.62) x 50 = 30.60 ksi; Pc = 30.60 x 5.26 / 1.67 = 96.4 kips */
  const b = S.postAxial(P['w8x18'], 4);
  assert.equal(b.inelastic, true); assert.ok(Math.abs(b.slenderness - 81.951) < 0.01); assert.ok(Math.abs(b.Fe - 42.62) < 0.01); assert.ok(Math.abs(b.Fcr - 30.60) < 0.01); assert.ok(Math.abs(b.PcK - 96.38) < 0.05);
  /* the weaker axis governs, the two formulas meet at the limit, strength falls as the post gets longer, and a very long post is flagged */
  for (const k of Object.keys(P)) { assert.equal(S.postAxial(P[k], 6).r, Math.min(P[k].rx, P[k].ry)); let last = Infinity;
    for (const L of [1, 3, 5, 7, 9, 12, 16]) { const x = S.postAxial(P[k], L); assert.ok(x.PcK < last, k + ' ' + L); assert.ok(x.Fcr <= P[k].Fy); last = x.PcK; } }
  const Llim = 113.432 * 0.905 / 2.1 / 12, lo = S.postAxial(P['w6x9'], Llim - 1e-4), hi = S.postAxial(P['w6x9'], Llim + 1e-4);
  assert.equal(lo.inelastic, true); assert.equal(hi.inelastic, false); assert.ok(Math.abs(lo.Fcr - hi.Fcr) < 0.02, 'no jump at the limit');
  assert.equal(S.postAxial(P['w6x9'], 7.2).tooSlender, true, '2.1 x 86.4 / 0.905 = 200.5');
  /* Iy from A ry^2 is within 1% of the tabulated Iy the shapes table gives for these four (2.20, 2.99, 9.32, 7.97 in4) */
  [['w6x9', 2.20], ['w6x12', 2.99], ['w6x15', 9.32], ['w8x18', 7.97]].forEach(([k, Iy]) => assert.ok(Math.abs(P[k].A * P[k].ry * P[k].ry / Iy - 1) < 0.01, k));
});

test('structural: axial load with bending (AISC 360-16 H1.1, H1.2) with the second-order amplifier matches a hand calculation', () => {
  const P = S.POSTS['w6x9'], L = 6;
  /* Mcx: Lb = 72 in is between Lp = 38.36 and Lr = 117.0 in, so Mn = 311.5 - (311.5 - 194.6)(72 - 38.36)/(117.0 - 38.36); Mcx = Mn / 1.67
     Pe x = 0.85 x 3 x 29000 x 16.4 / 72^2 = 233.95 kips; Pe y = 0.85 x 3 x 29000 x 2.68 x 0.905^2 / 72^2 = 31.31 kips; Mcy = 0.6 x 50 x 1.11 = 33.3 kip-in */
  const pa = S.postAllow(P, L), Mcx = pa.allowM, Pc = S.postAxial(P, L).PcK, Tc = 50 * 2.68 / 1.67;
  const q = S.postCombined(P, L, [
    { group: 'across', label: 'small compression', PLb: 2000, MxLbFt: 8000 },
    { group: 'across', label: 'large compression', PLb: 6000, MxLbFt: 4000 },
    { group: 'across', label: 'tension', PLb: -3000, MxLbFt: 9000 },
    { group: 'along', label: 'weak axis', PLb: 1500, MyLbFt: 500 }]);
  assert.ok(Math.abs(q.PeXLb / 1000 - 233.95) < 0.05); assert.ok(Math.abs(q.PeYLb / 1000 - 31.31) < 0.02); assert.ok(Math.abs(q.McxLbFt - Mcx * 1000 / 12) < 1e-6); assert.ok(Math.abs(q.McyLbFt - 2775) < 1e-6);
  /* 1: Pr/Pc = 2/14.43 = 0.139 < 0.2 -> H1-1b; B2 = 1/(1 - 1.6 x 2/233.95) = 1.01387 */
  let c = q.cases[0], B2 = 1 / (1 - 1.6 * 2 / 233.953125), hand = 2 / Pc / 2 + B2 * 96 / Mcx;
  assert.equal(c.eq, 'H1-1b'); assert.ok(Math.abs(c.B2 - 1.01387) < 1e-4); assert.ok(Math.abs(c.u - hand) < 1e-6);
  /* 2: Pr/Pc = 6/14.43 = 0.416 -> H1-1a, with 8/9 on the moment */
  c = q.cases[1]; B2 = 1 / (1 - 1.6 * 6 / 233.953125); hand = 6 / Pc + 8 / 9 * B2 * 48 / Mcx;
  assert.equal(c.eq, 'H1-1a'); assert.ok(Math.abs(c.u - hand) < 1e-6);
  /* 3: tension uses Fy A / 1.67 and no amplifier */
  c = q.cases[2]; hand = 3 / Tc / 2 + 108 / Mcx;
  assert.equal(c.tension, true); assert.equal(c.B2, 1); assert.ok(Math.abs(c.u - hand) < 1e-6);
  /* 4: weak axis: B2 = 1/(1 - 1.6 x 1.5/31.31) = 1.0830; 1.5/(2 x 14.43) + 1.0830 x 6/33.3 */
  c = q.cases[3]; B2 = 1 / (1 - 1.6 * 1.5 / (q.PeYLb / 1000)); hand = 1.5 / Pc / 2 + B2 * 6 / 33.3;
  assert.ok(Math.abs(c.B2 - 1.083) < 2e-3); assert.ok(Math.abs(c.u - hand) < 1e-6);
  assert.equal(q.across.label, 'tension'); assert.equal(q.along.label, 'weak axis'); assert.equal(q.governs, q.across); assert.equal(q.ok, true);
  /* a post that would buckle under 1.6 times its load does not pass, whatever the moment */
  assert.equal(S.postCombined(P, L, [{ group: 'along', label: 'x', PLb: 20000, MyLbFt: 0 }]).ok, false);
  /* no axial load: the check is the bending check */
  assert.ok(Math.abs(S.postCombined(P, L, [{ group: 'across', label: 'm', PLb: 0, MxLbFt: 5000 }]).u - 60 / Mcx) < 1e-9);
});

test('structural: the design carries the axial-with-bending check through every combination, and it never reads lower than bending alone', () => {
  for (const o of [{}, { groundClearance: 72 }, { postType: 'w8x18' }, { postType: 'round-pipe' }, { snowLoad: 60 }, { tiltAngle: 10 }, { foundationType: 'driven-pile' }, { foundationType: 'ballast' }, { sds: 1.2 }]) {
    const d = S.design(sbase(o)), q = d.post.combined, tag = JSON.stringify(o);
    assert.ok(q && q.cases.length === d.cases.length * 3 + 4, tag + ': three combinations for each wind case, D + S, and three along the row');
    assert.ok(q.u >= d.post.u - 1e-9, tag + ': never below bending alone'); assert.ok(q.along.u >= d.along.u - 1e-9, tag + ': never below weak-axis bending alone');
    assert.equal(q.u, Math.max(...q.cases.map(c => c.u))); assert.equal(q.ok, q.u <= 1);
    assert.equal(d.ok && !q.ok, false, tag + ': a design does not pass while this check fails');
    /* the loads in a combination are the ones that act together */
    const Wp = S.POSTS[d.input.postType || 'w6x9'].wt * d.geometry.pivotFt, ds = q.cases.find(c => c.label === 'D + S');
    assert.ok(Math.abs(ds.PLb - (d.loads.D + Wp + d.loads.snow)) < 1e-6); assert.equal(ds.MxLbFt, 0);
    d.cases.forEach((w, i) => { const c = q.cases[i * 3]; assert.match(c.label, /^D \+ 0\.6W, wind case/); assert.ok(Math.abs(c.PLb - (d.loads.D + Wp + 0.6 * w.vert)) < 1e-6); assert.ok(c.MxLbFt <= d.comb.moment + 1e-6); });
    assert.ok(Math.abs(Math.max(...q.cases.filter(c => c.group === 'across').map(c => c.MxLbFt)) - d.comb.moment) < 1e-6, tag + ': the largest moment is the design moment');
    /* the steps, the summary line and the references */
    const st = d.steps.filter(x => x.group === 'Post, axial load with bending'); assert.ok(st.length >= 10, tag);
    assert.ok(st.some(x => /^Axial load with bending, across the row/.test(x.title) && x.value === Math.round(q.across.u * 100) + '%'));
    const line = S.summary(d).find(x => /^Post: axial load with bending/.test(x.check)); assert.ok(line); assert.equal(line.use, +q.u.toFixed(3)); assert.equal(line.result, q.ok ? 'pass' : 'fail');
    ['aisc-comp', 'aisc-h1', 'aisc-shapes-axial'].forEach(id => { const e = d.register.find(x => x.id === id); assert.ok(e && e.usedIn.length, id); assert.equal(e.status, 'unverified'); assert.ok(line.references.includes(id)); });
    d.postOptions.forEach(p => { assert.ok(p.uCombined >= p.u - 1e-9); assert.equal(p.uPost, Math.max(p.u, p.uCombined, p.uHoles || 0)); });
  }
  /* heavy snow on a tall light post: the axial term matters and H1-1a is in use somewhere */
  const d = S.design(sbase({ snowLoad: 90, groundClearance: 60 })), q = d.post.combined;
  assert.ok(q.cases.some(c => c.eq === 'H1-1a')); assert.ok(q.u > d.post.u + 0.02);
  /* a slender post is said to be slender */
  const tall = S.design(sbase({ groundClearance: 84 })); assert.equal(tall.post.combined.axial.tooSlender, true); assert.ok(tall.warnings.some(w => /K L \/ r = \d+, above the 200/.test(w)));
  assert.ok(!S.NOT_CHECKED.some(x => /^Combined axial load and bending/.test(x))); assert.ok(!S.NOT_CHECKED.some(x => /Rupture of the post at its bolt holes/.test(x)));
  assert.equal(S.CODE_REGISTER['aisc-comp'].status, 'unverified'); assert.equal(S.CODE_REGISTER['aisc-h1'].status, 'unverified');
});

test('post: rupture at the bolt holes, against a hand calculation (AISC 360-16 D2, D3, F13.1, H4)', () => {
  const S = require('../site/js/sems-structural.js'), P = S.POSTS.w6x9, near = (a, b, tol) => assert.ok(Math.abs(a - b) <= (tol || 1e-6), a + ' vs ' + b);
  const h = S.postHoles(P, { journalPullLb: 9000, zFt: 2, cases: [
    { label: 'uplift', PLb: -3000, MxLbFt: 12000, HLb: 1500, B2: 1.5 },          /* tension: B2 is not applied */
    { label: 'down', PLb: 4000, MxLbFt: 12000, HLb: 1500, B2: 1.02 }] });        /* compression: B2 applied, no relief of the flange */
  /* hole 9/16 + 1/16 = 0.625 in. Journal: An = 2.68 − 2 × 0.625 × 0.17 = 2.4675; U = 0.17 × (5.90 − 0.43) / 2.68 = 0.34698; 65 × 2.4675 × 0.34698 / 2 = 27.825 kips */
  near(h.widthIn, 0.625); near(h.journal.AnIn2, 2.4675); near(h.journal.U, 0.17 * 5.47 / 2.68); near(h.journal.allowLb, 27825.4, 0.1); near(h.journal.u, 9000 / 27825.436, 1e-6);
  /* flange: Afn = (3.94 − 1.25) × 0.215 = 0.57835; Afg = 0.8471; 65 × 0.57835 = 37.59 < 50 × 0.8471 = 42.36, so rupture limits; Mn = 65 × 0.57835 / 0.8471 × 5.56 = 246.74 kip-in; / 1.67 = 12,312.5 lb-ft */
  assert.equal(h.flange.Yt, 1); assert.equal(h.flange.ruptureLimits, true); near(h.flange.MnKipIn, 246.7426, 1e-3); near(h.flange.allowMomentLbFt, 12312.5, 0.1);
  /* tension: 65 × (2.68 − 2 × 0.625 × 0.215) / 2 = 78.366 kips */
  near(h.flange.allowTensionLb, 78365.6, 0.1);
  /* uplift: 3000 / 78365.6 + (12000 − 1500 × 2) / 12312.5 = 0.0383 + 0.7310 */
  near(h.flange.cases[0].u, 3000 / 78365.625 + 9000 / 12312.507, 1e-6);
  /* down: 0 + 1.02 × 9000 / 12312.5 */
  near(h.flange.cases[1].u, 1.02 * 9000 / 12312.507, 1e-6);
  assert.equal(h.flange.governs.label, 'uplift'); near(h.u, h.flange.cases[0].u); assert.equal(h.where, 'brace mount'); assert.equal(h.ok, true);
  /* a wide flange where rupture does not limit bending: W6x15, (5.99 − 1.25) / 5.99 × 65 = 51.4 ≥ 50, so Mp is used in H4-1 */
  const w = S.postHoles(S.POSTS.w6x15, { journalPullLb: 0, zFt: 0, cases: [] }); assert.equal(w.flange.ruptureLimits, false); near(w.flange.MnKipIn, 50 * 10.8);
  /* the pipe has no published hole pattern */
  assert.equal(S.postHoles(S.POSTS['round-pipe'], { journalPullLb: 0, zFt: 0, cases: [] }), null);
  assert.equal(S.CODE_REGISTER['aisc-rupture'].status, 'unverified'); assert.equal(S.CODE_REGISTER['sems-holes'].status, 'unverified'); assert.equal(S.CODE_REGISTER['aisc-shapes-holes'].status, 'unverified');
  assert.match(S.CODE_REGISTER['sems-holes'].note, /ASSUMED/);
});

test('post: the bolt-hole check runs through the design, the steps and the summary', () => {
  const S = require('../site/js/sems-structural.js'), H = require('../site/js/sems-handoff.js'), i = require('../handoff/samples/sample-project.inputs.json');
  ['concrete-pier', 'driven-pile', 'ground-screw', 'ballast'].forEach(ft => {
    const form = Object.assign({}, i.form, { foundationType: ft }), m = H.modelFrom({ form: form, layout: i.layout, structural: null, moduleName: i.moduleName }), d = m.struct, h = d.post.holes;
    assert.ok(h, ft); assert.ok(h.u > 0 && h.u < 1, ft); assert.equal(h.u, Math.max(h.journal.u, h.flange.u));
    /* the moment at the holes is never more than the design moment at grade, and the holes are below the pivot */
    h.flange.cases.forEach(c => assert.ok(c.momentLbFt <= d.comb.moment * 1.2 + 1e-6)); assert.ok(h.flange.zFt >= 0 && h.flange.zFt < d.geometry.pivotFt);
    assert.ok(h.journal.pullLb >= d.members.brace.forceLb);
    const st = d.steps.filter(x => x.group === 'Post, bolt holes'); assert.ok(st.length >= 14, ft);
    assert.ok(st.some(x => /tension with bending/.test(x.title) && x.value === Math.round(h.flange.u * 100) + '%'));
    const lines = S.summary(d).filter(x => /^Post: rupture at the/.test(x.check)); assert.equal(lines.length, 2); lines.forEach(l => { assert.equal(l.result, 'pass'); assert.ok(l.references.includes('aisc-rupture')); });
    ['aisc-rupture', 'sems-holes', 'aisc-shapes-holes'].forEach(id => { const e = d.register.find(x => x.id === id); assert.ok(e && e.usedIn.length, id); assert.equal(e.status, 'unverified'); });
    assert.ok(d.warnings.some(w => /hole pattern in the post is ASSUMED/.test(w))); assert.equal(d.preliminary, true);
    const pipe = d.postOptions.find(p => p.id === 'round-pipe'); assert.equal(pipe.uHoles, null);
  });
  /* a design does not pass while the holes fail */
  const d0 = H.modelFrom({ form: i.form, layout: i.layout, structural: null, moduleName: i.moduleName }).struct;
  assert.equal(d0.ok, true);
  const tall = H.modelFrom({ form: Object.assign({}, i.form, { groundClearance: 60, site: Object.assign({}, i.form.site, { windSpeed: '150' }) }), layout: i.layout, structural: null, moduleName: i.moduleName }).struct;
  if (tall.post.holes && !tall.post.holes.ok) { assert.equal(tall.ok, false); assert.ok(tall.warnings.some(w => /does not pass at its bolt holes/.test(w))); }
});
