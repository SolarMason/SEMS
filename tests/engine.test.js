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

test('inverter pick respects the electrical service', () => {
  const single = E.pickInverter(87.75, 'single');
  assert.deepEqual([single.count, single.inverter.model], [6, 'SE11400H-US']);
  assert.ok(Math.abs(single.dcAcRatio - 1.283) < 0.01);
  assert.equal(E.inverterService(single.inverter), 'single');
  const three = E.pickInverter(87.75, 'three');
  assert.equal(E.inverterService(three.inverter), 'three');
  assert.equal(three.count, 1);
  assert.equal(E.pickInverter(87.75).inverter.model, E.pickInverter(87.75, 'auto').inverter.model);
  const st = state({ panelModel: 'mission-585', panelWattage: 585, panelLength: 89.7, panelWidth: 44.6, serviceType: 'single' });
  const c = E.calculateProjectTotals(st, [row(8), row(7)]);
  assert.equal(c.totalDcKw, 87.75);
  assert.deepEqual([c.inverterCount, c.inverter.model], [6, 'SE11400H-US']);
  // a hand-picked model is never overridden by the service filter
  assert.equal(E.resolveInverter('se66k', 87.75, 'single').inverter.model, 'SE66.6K-USS');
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
  assert.deepEqual(S.stormFloor(4), { mph: 171, open: false });
  assert.deepEqual(S.stormFloor(5), { mph: 172, open: true });
  assert.equal(S.design(sbase({ stormCat: 4 })).V, 171);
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
  assert.ok(Math.abs(ballast.required.ballastLb - ballast.comb.uplift / 0.6) < 1e-6);
  assert.ok(ballast.warnings.some(w => /Sliding, overturning/.test(w)));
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

test('sheets: electrical summary matches hand calculation', () => {
  const e = SH.electrical({ service: 'single', inverterNotes: 'HD-Wave single-phase residential', inverterAcKw: 11.4, inverterCount: 6, dcKw: 87.75, modules: 150, optimizers: 150 });
  assert.equal(e.volts, 240); assert.equal(e.ampsEach, 47.5); assert.equal(e.ocpdEach, 60);        // 59.4 A continuous
  assert.equal(e.ampsTotal, 285); assert.equal(e.ocpdMain, 400);                                    // 356.3 A continuous
  assert.ok(Math.abs(e.dcAc - 1.2829) < 1e-3); assert.equal(e.modulesPerInverter, 25);
  const t = SH.electrical({ service: 'three', inverterNotes: 'Synergy commercial, 480V', inverterAcKw: 66.6, inverterCount: 1, dcKw: 87.75, modules: 150 });
  assert.ok(Math.abs(t.ampsEach - 66600 / (Math.sqrt(3) * 480)) < 1e-9); assert.equal(t.ocpdEach, 110); assert.equal(t.voltsAssumed, false);
  assert.equal(SH.electrical({ service: 'three', inverterNotes: 'Three-phase commercial', inverterAcKw: 20, inverterCount: 2, dcKw: 50, modules: 100 }).voltsAssumed, true);
  assert.equal(SH.electrical({ service: 'three', inverterNotes: 'Three-phase, 208V residential', inverterAcKw: 10, inverterCount: 1, dcKw: 12, modules: 20 }).volts, 208);
  assert.equal(SH.ftin(248), "20'-8\""); assert.equal(SH.ftin(109.2), "9'-1¼\""); assert.equal(SH.ftin(0), "0'-0\"");
  assert.equal(SH.nextOcpd(60), 60); assert.equal(SH.nextOcpd(60.1), 70);
});

test('sheets: five sheets are produced with the design numbers on them', () => {
  const st = state({ panelWattage: 585, panelLength: 89.7, panelWidth: 44.6, tiltAngle: 30, groundClearance: 19, rowSpacing: 1, layoutRowGap: 180 });
  const layout = [row(8), row(7)], c = E.calculateProjectTotals(st, layout), plan = E.buildSitePlan(st, layout);
  const d = S.design(sbase({ isolatedPole: true }));
  const model = f => ({ project: { name: 'Test <job>' }, state: st, panel: { name: 'Module' }, plan: plan, struct: f || d, shade: E.calcShading({ latitude: 41.4, tiltAngle: 30, panelLength: 89.7, rowSpacing: 1, layoutRowGap: 180 }),
    elec: SH.electrical({ service: 'single', inverterNotes: 'single-phase', inverterAcKw: 11.4, inverterCount: 6, dcKw: c.totalDcKw, modules: c.totalPanels }), inverterAcKw: 11.4, foundationText: S.foundationText(f || d), stockPostFt: 15,
    calc: { modules: c.totalPanels, dcKw: c.totalDcKw, inverterCount: 6, inverterModel: 'SE11400H-US', optimizers: 0, count8: 0, count10: 15, rackLb: 0 } });
  const out = SH.build(model());
  assert.deepEqual(out.map(x => x.id), ['G-1', 'S-1', 'S-2', 'S-3', 'E-1']);
  out.forEach(x => { assert.ok(x.svg.startsWith('<svg') && x.svg.endsWith('</svg>')); assert.ok(!/NaN|undefined|Infinity/.test(x.svg), x.id + ' has a bad number'); assert.match(x.svg, /PRELIMINARY/); assert.ok(!x.svg.includes('<job>'), 'text is escaped'); });
  assert.match(out[1].svg, /165'-4&quot; post to post/);          // 8 × 248 in
  assert.match(out[1].svg, /20'-8&quot;/);
  assert.match(out[2].svg, /9'-1¼&quot; top edge/);
  assert.match(out[2].svg, /36 in dia/);
  assert.match(out[4].svg, /47\.5 A each/);
  // every foundation type draws, and no plan means no sheets
  ['driven-pile', 'ground-screw', 'ballast'].forEach(f => SH.build(model(S.design(sbase({ foundationType: f })))).forEach(x => assert.ok(!/NaN|undefined|Infinity/.test(x.svg), f + ' ' + x.id)));
  assert.deepEqual(SH.build({ plan: { rows: [] } }), []);
  const one = Object.assign(model(), { plan: E.buildSitePlan(st, [row(1)]), struct: null, shade: null, elec: null });
  SH.build(one).forEach(x => assert.ok(!/NaN|undefined|Infinity/.test(x.svg), 'bare model ' + x.id));
});

test('review fixes: inverter auto-pick, hand-picked inverter service, shading on a single row', () => {
  // microinverters are never chosen automatically
  [0.86, 3.44, 5.16, 6.88].forEach(kw => ['single', 'three', undefined].forEach(sv => assert.ok(E.pickInverter(kw, sv).inverter.acKw >= 1, kw + ' ' + sv)));
  // a hand-picked inverter keeps its own phase and voltage on the sheets
  const e = SH.electrical({ service: 'auto', inverterNotes: 'Synergy large commercial, 480V', inverterAcKw: 100, inverterCount: 1, dcKw: 120, modules: 240 });
  assert.equal(e.volts, 480); assert.equal(e.phases, 3); assert.ok(Math.abs(e.ampsEach - 120.28) < 0.01); assert.equal(e.ocpdEach, 175);
  const h = SH.electrical({ service: 'auto', inverterNotes: 'HD-Wave single-phase residential', inverterAcKw: 7.6, inverterCount: 1, dcKw: 9, modules: 20 });
  assert.equal(h.phases, 1); assert.ok(Math.abs(h.ampsEach - 31.67) < 0.01); assert.equal(h.ocpdEach, 40);
  // one row: no row-shading table; southern hemisphere: the section looks east
  const st = state({ layoutRowGap: 60 }), d = S.design(sbase());
  const mk = (layout, lat) => { const plan = E.buildSitePlan(st, layout), c = E.calculateProjectTotals(st, layout);
    return SH.build({ project: {}, state: st, panel: { name: 'p' }, plan: plan, struct: d, shade: E.calcShading({ latitude: lat, tiltAngle: 25, panelLength: 74.8, rowSpacing: 6, layoutRowGap: 60, rearShare: E.rearRowShare(plan) }), elec: null, inverterAcKw: 0, foundationText: S.foundationText(d),
      calc: { modules: c.totalPanels, dcKw: c.totalDcKw, inverterCount: 1, inverterModel: 'x', optimizers: 0, count8: 0, count10: c.count10, rackLb: 0 } }); };
  assert.ok(!/ROW SHADING/.test(mk([row(3)], 41.4)[0].svg));
  assert.ok(/ROW SHADING/.test(mk([row(3), row(3)], 41.4)[0].svg));
  assert.match(mk([row(3), row(3)], 41.4)[2].svg, /LOOKING WEST/);
  assert.match(mk([row(3), row(3)], -33)[2].svg, /LOOKING EAST/);
  // a section gap other than 6 in is called out on G-1
  const odd = state({ sectionSpacing: 12 }), plan = E.buildSitePlan(odd, [row(3)]);
  const g1 = SH.build({ project: {}, state: odd, panel: { name: 'p' }, plan: plan, struct: d, shade: null, elec: null, inverterAcKw: 0, foundationText: '', calc: { modules: 30, dcKw: 12.9, inverterCount: 1, inverterModel: 'x', optimizers: 0, count8: 0, count10: 3, rackLb: 0 } })[0].svg;
  assert.match(g1, /21'-2&quot; \(10\.0: 242 in rail \+ 12 in\)/); assert.match(g1, /ADEQUATE:/);
});
