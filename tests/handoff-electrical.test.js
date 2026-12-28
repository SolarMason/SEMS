/* Tests for the electrical hand-off package (handoff/solar-mason/sems-electrical.js). The package is not part of the site. */
const test = require('node:test');
const assert = require('node:assert');
const X = require('../handoff/solar-mason/sems-electrical.js');

test('auto inverter sizing scales with the array', () => {
  for (const kw of [8, 60, 254, 1000, 5000]) {
    const p = X.pickInverter(kw);
    assert.ok(p.count >= 1 && p.count <= 20, kw + ' kW -> ' + p.count + ' x ' + p.inverter.model);
    assert.ok(p.count * p.inverter.dcMaxKw >= kw, 'covers the array');
    if (kw >= 60) assert.ok(p.dcAcRatio >= 1.0 && p.dcAcRatio <= 1.5, 'ratio ' + p.dcAcRatio);
  }
  assert.ok(X.pickInverter(254).inverter.acKw >= 100, 'no home inverters on a 254 kW array');
});

test('inverter pick respects the electrical service', () => {
  const single = X.pickInverter(87.75, 'single');
  assert.deepEqual([single.count, single.inverter.model], [6, 'SE11400H-US']);
  assert.ok(Math.abs(single.dcAcRatio - 1.283) < 0.01);
  assert.equal(X.inverterService(single.inverter), 'single');
  const three = X.pickInverter(87.75, 'three');
  assert.equal(X.inverterService(three.inverter), 'three');
  assert.equal(three.count, 1);
  assert.equal(X.pickInverter(87.75).inverter.model, X.pickInverter(87.75, 'auto').inverter.model);
  // a hand-picked model is never overridden by the service filter
  assert.equal(X.resolveInverter('se66k', 87.75, 'single').inverter.model, 'SE66.6K-USS');
});

test('sheets: electrical summary matches hand calculation', () => {
  const e = X.electrical({ service: 'single', inverterNotes: 'HD-Wave single-phase residential', inverterAcKw: 11.4, inverterCount: 6, dcKw: 87.75, modules: 150, optimizers: 150 });
  assert.equal(e.volts, 240); assert.equal(e.ampsEach, 47.5); assert.equal(e.ocpdEach, 60);        // 59.4 A continuous
  assert.equal(e.ampsTotal, 285); assert.equal(e.ocpdMain, 400);                                    // 356.3 A continuous
  assert.ok(Math.abs(e.dcAc - 1.2829) < 1e-3); assert.equal(e.modulesPerInverter, 25);
  const t = X.electrical({ service: 'three', inverterNotes: 'Synergy commercial, 480V', inverterAcKw: 66.6, inverterCount: 1, dcKw: 87.75, modules: 150 });
  assert.ok(Math.abs(t.ampsEach - 66600 / (Math.sqrt(3) * 480)) < 1e-9); assert.equal(t.ocpdEach, 110); assert.equal(t.voltsAssumed, false);
  assert.equal(X.electrical({ service: 'three', inverterNotes: 'Three-phase commercial', inverterAcKw: 20, inverterCount: 2, dcKw: 50, modules: 100 }).voltsAssumed, true);
  assert.equal(X.electrical({ service: 'three', inverterNotes: 'Three-phase, 208V residential', inverterAcKw: 10, inverterCount: 1, dcKw: 12, modules: 20 }).volts, 208);
  assert.equal(X.nextOcpd(60), 60); assert.equal(X.nextOcpd(60.1), 70);
});

test('hand-picked inverters keep their phase; microinverters are never auto-picked', () => {
  // microinverters are never chosen automatically
  [0.86, 3.44, 5.16, 6.88].forEach(kw => ['single', 'three', undefined].forEach(sv => assert.ok(X.pickInverter(kw, sv).inverter.acKw >= 1, kw + ' ' + sv)));
  // a hand-picked inverter keeps its own phase and voltage on the sheets
  const e = X.electrical({ service: 'auto', inverterNotes: 'Synergy large commercial, 480V', inverterAcKw: 100, inverterCount: 1, dcKw: 120, modules: 240 });
  assert.equal(e.volts, 480); assert.equal(e.phases, 3); assert.ok(Math.abs(e.ampsEach - 120.28) < 0.01); assert.equal(e.ocpdEach, 175);
  const h = X.electrical({ service: 'auto', inverterNotes: 'HD-Wave single-phase residential', inverterAcKw: 7.6, inverterCount: 1, dcKw: 9, modules: 20 });
  assert.equal(h.phases, 1); assert.ok(Math.abs(h.ampsEach - 31.67) < 0.01); assert.equal(h.ocpdEach, 40);
});
