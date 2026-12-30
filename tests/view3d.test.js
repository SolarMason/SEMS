/* The standalone 3D view: the parts it is handed are the engine's own, and blocks are placed and turned the right way. */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../site/js/sems-engine.js');
const S = require('../site/js/sems-structural.js');
const M = require('../site/js/sems-model3d.js');
const V = require('../site/js/sems-view3d.js');
const eng = { buildSitePlan: E.buildSitePlan, SEMSStruct: S, SEMSModel3D: M };
const struct = { windSpeed: 115, exposureCat: 'C', snowLoad: 30, frostDepth: 42, soilClass: 'SM', postType: 'w6x9', foundationType: 'concrete-pier' };

test('view: a block facing south is not turned; west and east turn the right way', () => {
  assert.equal(V.yaw(180), 0);
  const face = az => { const a = V.yaw(az); return [Math.round(Math.sin(a) * 1e6) / 1e6 + 0, Math.round(Math.cos(a) * 1e6) / 1e6 + 0]; };   /* where the south-facing direction (0, +Z) ends up: [x east, z south] */
  assert.deepEqual(face(270), [-1, 0]);      /* west */
  assert.deepEqual(face(90), [1, 0]);        /* east */
  assert.equal(V.yaw(undefined), 0);
});

test('view: a point north-east of the origin sits at +x (east) and -z (north), in inches', () => {
  const p = V.place({ lat: 41.4, lng: -75.6 }, { lat: 41.4001, lng: -75.5999 });
  assert.ok(p.xIn > 0 && p.zIn < 0);
  assert.ok(Math.abs(p.zIn - -11.054 * 39.3700787) < 0.5);                 /* 0.0001° of latitude is 11.054 m */
  assert.ok(Math.abs(p.xIn - 11.132 * Math.cos(41.4 * Math.PI / 180) * 39.3700787) < 0.5);
});

test('view: a row model is the engine\'s own plan, structure and parts', () => {
  const spec = { panelLengthIn: 89.7, panelWidthIn: 44.6, tiltDeg: 30, clearanceIn: 72, moduleGapIn: 1, sectionGapIn: 6, sections: ['AVANS_10', '8', '10'], struct: struct };
  const m = V.rowModel(eng, spec);
  const st = { panelLength: 89.7, panelWidth: 44.6, tiltAngle: 30, groundClearance: 72, rowSpacing: 1, sectionSpacing: 6, layoutRowGap: 300 };
  const layout = [{ rowId: 1, sections: [{ id: 1, type: '10' }, { id: 2, type: '8' }, { id: 3, type: '10' }] }];
  const plan = E.buildSitePlan(st, layout), ref = M.build({ state: st, plan: plan, struct: m.struct }, { hemisphere: 'north' });
  assert.equal(m.parts.length, ref.parts.length);
  assert.deepEqual(m.counts, ref.counts);
  assert.equal(m.counts.modules, plan.moduleCount);
  assert.equal(m.plan.widthIn, plan.widthIn);
  assert.ok(m.struct && m.struct.foundation, 'structural design ran');
  assert.equal(m.structError, null);
  assert.ok(m.counts.foundation > 0, 'foundations are drawn');
  assert.equal(typeof m.describe, 'function');
});

test('view: with no structural input the row is still drawn, without foundations', () => {
  const m = V.rowModel(eng, { sections: ['10'] });
  assert.ok(m.counts.modules > 0);
  assert.equal(m.struct, null);
  assert.ok(!m.counts.foundation);
});

test('view: a web-map picture is sized from its latitude and zoom, and the zoom drops until the picture covers the site', () => {
  const eq = V.webMapTile(0, 10);                       // at the equator, zoom 20: 156543.03392 / 2^20 m per pixel
  assert.equal(eq.zoom, 20); assert.ok(Math.abs(eq.metresPerPixel - 0.149291) < 1e-5); assert.ok(Math.abs(eq.sizeM - 95.546) < 0.01);
  assert.ok(Math.abs(eq.sizeIn - eq.sizeM * 39.3700787) < 1e-6);
  const pa = V.webMapTile(41.4, 60);                    // further north a pixel covers less ground
  assert.equal(pa.zoom, 20); assert.ok(Math.abs(pa.sizeM - 95.546 * Math.cos(41.4 * Math.PI / 180)) < 0.01);
  const wide = V.webMapTile(41.4, 300);                 // 72 m at zoom 20, 143 at 19, 287 at 18: the first that covers 300 m is 17
  assert.equal(wide.zoom, 17); assert.ok(wide.sizeM >= 300 && wide.sizeM / 2 < 300);
  assert.equal(V.webMapTile(41.4, 1e9).zoom, 14);       // never further out than the floor
});
