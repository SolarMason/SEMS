/* Locks the configurator math. Run: node --test tests/ */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../site/js/sems-engine.js');

const state = (o) => Object.assign({
  panelModel: 'canadian-430', panelWattage: 430, panelLength: 74.8, panelWidth: 41.3,
  rowSpacing: 6, sectionSpacing: 60, layoutRowGap: 120, tiltAngle: 25, groundClearance: 24,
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
  assert.ok(line(bom, 'rackAssyHardware').confirm, 'unstated quantities are flagged');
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
