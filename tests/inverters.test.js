/* The inverter catalog (PPL Electric Utilities Approved Smart Inverter List) in SEMS: it loads, its IDs are sound, an inverter
   is the same entity here as in Solar Mason, and its price comes from the shared equipment source by the one rule.
   SEMS stays structural only: nothing here sizes or checks an inverter. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const I = require('../site/js/sems-inverters.js');
const P = require('../site/js/sems-prices.js');
const H = require('../site/js/sems-handoff.js');
const E = require('../site/js/sems-engine.js');

const ROOT = path.join(__dirname, '..');
const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const CAT = read('data/ppnl-approved-inverters.json');
const FILE = read('site/data/equipment-prices.json');
const copy = o => JSON.parse(JSON.stringify(o));

test('catalog: it loads and holds what it says it holds', () => {
  const c = I.check(CAT); assert.deepEqual(c.errors, []); assert.ok(c.ok);
  assert.equal(c.families, 41); assert.equal(c.models, 268); assert.equal(c.manufacturers, 21); assert.equal(c.rows, 362);
  assert.equal(CAT.source.families, c.families); assert.equal(CAT.source.uniqueModels, c.models); assert.equal(CAT.source.manufacturers, c.manufacturers); assert.equal(CAT.source.rows, c.rows);
  assert.match(CAT.source.url, /^https:\/\/www\.pplelectric\.com\//); assert.match(CAT.source.documentLastUpdated, /^\d{4}-\d\d-\d\d$/);
});

test('ID integrity: every family has one unified inverter ID, no ID or slug is used twice, and a model name is never an ID', () => {
  const ids = CAT.families.map(f => f.id), slugs = CAT.families.map(f => f.slug);
  for (const id of ids) { assert.match(id, I.ID_RE); assert.ok(H.isId(id, 'inverter'), id + ' is an inverter ID by the hand-off rule'); assert.ok(!H.isId(id, 'module')); }
  assert.equal(H.ID_PREFIXES.inverter, 'inv'); assert.equal(new Set(ids).size, ids.length); assert.equal(new Set(slugs).size, slugs.length);
  const names = CAT.families.flatMap(f => f.models.map(m => m.model)); assert.equal(new Set(names.map(I.norm)).size, names.length, 'a model belongs to one family only');
  assert.ok(names.every(n => !H.isId(n)), 'model names are natural keys');
  /* the first ten characters of a ULID are its time: these IDs were minted on 2026-12-29 (the catalog's date, America/New_York) */
  const B32 = '0123456789abcdefghjkmnpqrstvwxyz', when = id => id.slice(4, 14).split('').reduce((a, ch) => a * 32 + B32.indexOf(ch), 0);
  for (const id of ids) { const ms = when(id); assert.ok(ms >= Date.parse('2026-12-29T05:00:00Z') && ms < Date.parse('2026-12-30T05:00:00Z'), id + ' was minted on 2026-12-29, New York time: ' + new Date(ms).toISOString()); }
});

test('ID integrity: a damaged catalog is refused, and each fault is named', () => {
  const bad = fn => { const d = copy(CAT); fn(d); const c = I.check(d); assert.equal(c.ok, false); return c.errors.join(' | '); };
  assert.match(bad(d => { d.families[3].id = d.families[2].id; }), /id used twice/);
  assert.match(bad(d => { d.families[0].id = 'inv_NOTANID'; }), /id is not inv_/);
  assert.match(bad(d => { d.families[0].id = 'mod_' + d.families[0].id.slice(4); }), /id is not inv_/);
  assert.match(bad(d => { d.families[1].slug = d.families[0].slug; }), /slug used twice/);
  assert.match(bad(d => { d.families[1].models.push(copy(d.families[0].models[0])); }), /is also in family/);
  assert.match(bad(d => { d.families[0].models[0].model = d.families[4].id; }), /looks like an ID/);
  assert.match(bad(d => { d.families.pop(); }), /says 41 families and holds 40/);
  assert.match(bad(d => { const f = d.families.find(x => x.pricing.status === 'TBD'); f.pricing.meanUsd = 100; }), /marked TBD but carries a price/);
  assert.equal(I.check(null).ok, false); assert.equal(I.check({ families: 'x' }).ok, false);
});

test('same entity in both apps: an inverter is found by its ID or by its exact model name, and never by a near miss', () => {
  const ix = I.index(CAT), f = CAT.families.find(x => x.slug === 'enphase-iq8'), m = f.models[0].model;
  assert.equal(I.resolve(ix, f.id).family, f); assert.equal(I.resolve(ix, f.id).matchedBy, 'id');
  let r = I.resolve(ix, m); assert.equal(r.family, f); assert.equal(r.model.model, m); assert.equal(r.matchedBy, 'model');
  r = I.resolve(ix, ' ' + m.toLowerCase().replace(/-/g, ' ') + ' '); assert.equal(r.family, f, 'case, spaces and hyphens do not matter');
  /* a hand-off inverter item, as Solar Mason writes it in electrical.equipment.inverters[] */
  r = I.resolve(ix, { id: f.id, model: m, quantity: 40 }); assert.equal(r.matchedBy, 'id'); assert.equal(r.model.model, m);
  r = I.resolve(ix, { model: m, quantity: 40 }); assert.equal(r.matchedBy, 'model'); assert.equal(r.family.id, f.id);
  assert.equal(I.resolve(ix, m + 'X').family, null); assert.equal(I.resolve(ix, m.slice(0, -2)).family, null); assert.equal(I.resolve(ix, 'inv_' + '0'.repeat(26)).family, null);
  assert.equal(I.resolve(ix, { id: f.id, model: CAT.families[0].models[0].model }).model, null, 'a model of another family is not attached to this one');
  assert.equal(I.resolve(ix, '').family, null); assert.equal(I.resolve(ix, null).family, null);
});

test('prices: the inverter rows of the shared equipment file are exactly what the catalog gives, by the one rule', () => {
  assert.deepEqual(P.RULE, { markup: 1.22, escalationPerYear: 1.10, baseYear: 2026 }); assert.deepEqual(FILE.rule, P.RULE);
  const want = I.priceRows(CAT, P.RULE), have = {}; for (const k of Object.keys(FILE.prices)) if (/^inverter\./.test(k)) have[k] = FILE.prices[k];
  assert.deepEqual(have, want, 'run the catalog through priceRows again if the catalog changed');
  const priced = CAT.families.filter(f => I.entries(f).length), tbd = CAT.families.filter(f => !I.entries(f).length);
  assert.equal(priced.length, 28); assert.equal(tbd.length, 13); assert.equal(Object.keys(want).length, 32);
  for (const f of tbd) { assert.equal(f.pricing.status, 'TBD'); assert.deepEqual(I.priceKeys(f.id, FILE.prices), [], f.slug + ' has no public price: no row, never a guess'); }
  for (const f of priced) { const keys = I.priceKeys(f.id, FILE.prices), es = I.entries(f); assert.equal(keys.length, es.length);
    keys.forEach((k, i) => { const row = FILE.prices[k], e = es[i]; assert.ok(P.INVERTER_KEY.test(k)); assert.equal(P.priceClass(k), 'equipment'); assert.equal(row.inverterId, f.id); assert.equal(row.cost, e.meanUsd); assert.equal(row.unit, 'each'); assert.equal(row.representativeModel, e.representativeModel);
      assert.equal(row.price, Math.round(e.meanUsd * 1.22 * 100) / 100);
      /* the catalog's own worked figures agree with the rule to within 2 cents: its costs are stored rounded to the cent, and
         the figures carried over from the earlier price list were worked from unrounded costs. The file holds the rule's figure. */
      assert.ok(Math.abs(row.price - e.mockupPlus22Usd) <= 0.025, k); assert.ok(Math.abs(P.priceInYear(row.cost, 2027) - e.price2027Usd) <= 0.025, k); assert.ok(Math.abs(P.priceInYear(row.cost, 2028) - e.price2028Usd) <= 0.025, k); }); }
});

test('prices: 22 % on cost in 2026, 10 % more each year after; a row without a cost is shown as written', () => {
  assert.equal(P.priceInYear(100, 2026), 122); assert.equal(P.priceInYear(100, 2027), 134.2); assert.equal(P.priceInYear(100, 2028), 147.62); assert.equal(P.priceInYear(100, 2020), 122, 'never below the base year');
  assert.equal(P.priceInYear(null, 2027), null); assert.equal(P.priceInYear(-5, 2027), null);
  const k = Object.keys(FILE.prices).find(x => /^inverter\./.test(x)), cost = FILE.prices[k].cost;
  const y26 = P.checkEquipment(FILE, 2026), y27 = P.checkEquipment(FILE, 2027);
  assert.equal(y26.prices[k].price, FILE.prices[k].price); assert.equal(y27.prices[k].price, Math.round(cost * 1.22 * 1.1 * 100) / 100); assert.equal(y27.year, 2027); assert.equal(y26.prices[k].inverterId, FILE.prices[k].inverterId);
  const doc = { format: 'sems-equipment-prices', schemaVersion: '1.1.0', source: 't', asOf: '2026-12-30', currency: 'USD', prices: { modules: { price: 0.3, unit: 'watt' }, 'cost.modules': { price: null, cost: 0.25, unit: 'watt' } } };
  const e = P.checkEquipment(doc, 2028); assert.equal(e.prices.modules.price, 0.3, 'a written price is not escalated'); assert.equal(e.prices['cost.modules'].price, 0.37, 'a stated cost is: 0.25 x 1.22 x 1.21');
  assert.deepEqual(P.checkEquipment(Object.assign({}, doc, { rule: { markup: 1.5, escalationPerYear: 1, baseYear: 2026 } }), 2030).prices['cost.modules'].price, 0.38, 'the file can state another rule');
  /* the merged schedule: inverter prices come from the equipment source, and an admin entry for one is ignored */
  const key = k, admin = { mainRail10: { price: 50, show: true }, [key]: { price: 1, show: true } }, m = P.merge(admin, y26);
  assert.equal(P.priceOf(m, key), FILE.prices[k].price); assert.equal(P.priceOf(m, 'mainRail10'), 50); assert.equal(P.priceOf(P.merge(admin, null), key), null);
});

test('the pricing exception: SEMS manufactured parts are priced on the admin page only, never by the equipment rule or file', () => {
  const cat = P.catalogue(E), made = cat.filter(x => x.priceClass === 'manufactured'); assert.ok(made.length > 20);
  for (const x of made) { assert.ok(!(x.key in FILE.prices), x.key + ' is not in the equipment file'); assert.ok(!P.INVERTER_KEY.test(x.key)); }
  /* an equipment source that tries to price a manufactured part is not believed */
  const eq = P.checkEquipment({ format: 'sems-equipment-prices', schemaVersion: '1.1.0', source: 't', currency: 'USD', prices: { mainRail10: { price: 1, cost: 1 }, 'inverter.not-an-id': { price: 5 } } }, 2026);
  assert.deepEqual(Object.keys(eq.prices), []);
  assert.match(fs.readFileSync(path.join(ROOT, 'site', 'prices.html'), 'utf8'), /filter\(i => i\.priceClass !== 'equipment'\)/, 'the admin page lists no equipment');
  assert.match(fs.readFileSync(path.join(ROOT, 'worker', 'prices-worker.mjs'), 'utf8'), /\^inverter\\\./, 'the price service refuses an inverter price');
});

test('structural only: the catalog is data; the engine, the structural check and the sheets do not use it, and the page loads it only to check identity on hand-off', () => {
  assert.ok(!cat_in('site/js/sems-engine.js') && !cat_in('site/js/sems-structural.js') && !cat_in('site/js/sems-sheets.js') && !cat_in('site/js/sems-quote.js'));
  /* only the configurator loads the catalog code, and no page loads the full catalog with its prices and ratings */
  for (const f of fs.readdirSync(path.join(ROOT, 'site')).filter(x => /\.html$/.test(x))) { const t = fs.readFileSync(path.join(ROOT, 'site', f), 'utf8');
    assert.ok(!/ppnl-approved-inverters/.test(t), f + ' does not load the full catalog'); if (f !== 'configurator.html') assert.ok(!/sems-inverters\.js/.test(t), f + ' does not load the catalog code'); }
  assert.ok(!fs.existsSync(path.join(ROOT, 'site', 'data', 'ppnl-approved-inverters.json')), 'the full catalog is not served');
  /* the served copy is identity only */
  const ix = read('site/data/inverter-index.json'), keys = new Set(); (function walk(o) { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') Object.keys(o).forEach(k => { keys.add(k); walk(o[k]); }); })(ix.families);
  assert.deepEqual([...keys].sort(), ['id', 'manufacturer', 'model', 'models', 'name', 'slug', 'type']);
  assert.ok(!Object.keys(E.BOM_ITEMS).some(k => /inverter/i.test(k)), 'no inverter in the SEMS parts list');
  function cat_in(f) { return /SEMSInverters|sems-inverters|ppnl-approved-inverters|inverter-index/.test(fs.readFileSync(path.join(ROOT, f), 'utf8')); }
});

/* ───────── the hand-off checks an inverter's ID against the catalog ───────── */
const SAMPLE = () => read('handoff/samples/solarmason-electrical-first.sample.json');
const FAM = CAT.families.find(f => f.models.length > 1), OTHER = CAT.families.find(f => f !== FAM);
const withInv = inv => { const p = SAMPLE(); p.electrical.equipment.inverters = [Object.assign({ quantity: 1 }, inv)]; return p; };
const refused = fn => { try { fn(); } catch (e) { assert.equal(e.code, 'SEMS_HANDOFF_INVALID'); return e; } assert.fail('the package was accepted'); };

test('identity copy: site/data/inverter-index.json is exactly what the catalog gives, and the hand-off loads it by itself', () => {
  assert.deepEqual(read('site/data/inverter-index.json'), I.slim(CAT), 'run  node handoff/build-inverter-index.js');
  const c = H.inverterCatalog(); assert.equal(c.families, 41); assert.equal(c.listDated, CAT.source.documentLastUpdated);
  const a = I.index(CAT), b = I.index(read('site/data/inverter-index.json'));
  assert.deepEqual(Object.keys(b.byId).sort(), Object.keys(a.byId).sort()); assert.deepEqual(Object.keys(b.byModel).sort(), Object.keys(a.byModel).sort());
  for (const k of Object.keys(a.byModel)) assert.equal(b.byModel[k].family.id, a.byModel[k].family.id);
});

test('hand-off import: an inverter with its catalog ID and a model of that family is the same entity, and the electrical part is not touched', () => {
  for (const m of FAM.models) {
    const src = withInv({ id: FAM.id, model: m.model, manufacturer: FAM.manufacturer }), imp = H.importPackage(copy(src));
    assert.equal(imp.inverters.checked, true); assert.deepEqual(imp.inverters.errors, []);
    assert.deepEqual(imp.inverters.items.map(x => [x.status, x.family.id, x.id]), [['same', FAM.id, FAM.id]]);
    assert.deepEqual(imp.electrical, src.electrical, 'carried exactly as written');
    assert.ok(imp.notes.some(n => /The inverter is in the inverter catalog under the ID the package carries[\s\S]*not an electrical check/.test(n)));
  }
  /* every family of the catalog, first and last model, by ID */
  for (const f of CAT.families) for (const m of [f.models[0], f.models[f.models.length - 1]]) assert.equal(H.checkInverters(withInv({ id: f.id, model: m.model })).items[0].status, 'same', f.slug + ' ' + m.model);
  /* spelling of the model name: case, spaces and punctuation do not matter; a merely similar name is not the model */
  assert.equal(H.checkInverters(withInv({ id: FAM.id, model: '  ' + FAM.models[0].model.toLowerCase().replace(/-/g, ' ') })).items[0].status, 'same');
  const near = H.checkInverters(withInv({ id: FAM.id, model: FAM.models[0].model + ' PLUS-X' })); assert.equal(near.items[0].status, 'same-by-id'); assert.ok(near.ok); assert.match(near.notes[0], /not on the list under it\. The ID decides/);
  /* several inverters: all the same -> one line */
  const two = withInv({ id: FAM.id, model: FAM.models[0].model }); two.electrical.equipment.inverters.push({ id: OTHER.id, model: OTHER.models[0].model, quantity: 2 });
  assert.ok(H.importPackage(two).notes.some(n => /^All 2 inverters are in the inverter catalog/.test(n)));
});

test('hand-off import: a package that names two different inverters as one is refused, with the reason and the place', () => {
  /* the ID of one family, a model of another */
  let e = refused(() => H.importPackage(withInv({ id: FAM.id, model: OTHER.models[0].model })));
  assert.match(e.message, /was not opened: an inverter in it does not agree with the inverter catalog \(1 problem\)/); assert.equal(e.errors[0].path, '/electrical/equipment/inverters/0');
  assert.match(e.errors[0].message, /names two different inverters/); assert.ok(e.errors[0].message.includes(FAM.name) && e.errors[0].message.includes(OTHER.id));
  /* a catalog model under an ID the catalog does not have: one inverter, one ID */
  const stray = H.newId('inverter'); assert.ok(H.isId(stray, 'inverter') && !I.index(CAT).byId[stray]);
  e = refused(() => H.importPackage(withInv({ id: stray, model: FAM.models[0].model })));
  assert.equal(e.errors[0].path, '/electrical/equipment/inverters/0/id'); assert.match(e.errors[0].message, /One inverter has one ID/); assert.ok(e.errors[0].message.includes(FAM.id));
  /* not an inverter ID at all: the schema says so before the catalog is asked */
  for (const bad of ['inv_123', FAM.id.toUpperCase(), FAM.id.replace(/^inv_/, 'mod_'), FAM.models[0].model, '']) {
    e = refused(() => H.importPackage(withInv({ id: bad, model: FAM.models[0].model }))); assert.match(e.message, /does not match the schema/); assert.ok(e.errors.some(x => /inverters\/0\/id must match/.test(x.message)), bad); }
  /* the second inverter is the wrong one: the place says which */
  const two = withInv({ id: FAM.id, model: FAM.models[0].model }); two.electrical.equipment.inverters.push({ id: OTHER.id, model: FAM.models[1].model, quantity: 1 });
  e = refused(() => H.importPackage(two)); assert.equal(e.errors.length, 1); assert.equal(e.errors[0].path, '/electrical/equipment/inverters/1');
  /* the same rule when SEMS writes a package: a carried electrical design with such an inverter is not written */
  const good = H.importPackage(read('handoff/samples/sems-structural.sample.json')), badEl = withInv({ id: FAM.id, model: OTHER.models[0].model }).electrical;
  e = refused(() => H.exportPackage(H.modelFrom(good), { electrical: badEl })); assert.match(e.message, /was not written: an inverter in it does not agree/);
  const okEl = withInv({ id: FAM.id, model: FAM.models[0].model }).electrical, out = H.exportPackage(H.modelFrom(good), { electrical: okEl });
  assert.deepEqual(out.electrical.equipment.inverters, okEl.equipment.inverters); assert.equal(out.schemaVersion, '2.3.0');
});

test('hand-off import: inverters the catalog cannot place still open, each with a plain note; nothing is filled in', () => {
  /* no ID, a catalog model: the note names the ID to carry, and the package is not changed */
  let src = withInv({ model: FAM.models[0].model }), imp = H.importPackage(copy(src));
  assert.equal(imp.inverters.items[0].status, 'model-only'); assert.equal(imp.inverters.items[0].family.id, FAM.id); assert.equal(imp.electrical.equipment.inverters[0].id, undefined);
  assert.ok(imp.notes.some(n => n.includes('has no ID in the package') && n.includes(FAM.id) && /Solar Mason should write that ID/.test(n)));
  /* an ID this copy of the catalog does not have, and a model it does not have either (a newer list, or another utility's) */
  const stray = H.newId('inverter'); imp = H.importPackage(withInv({ id: stray, model: 'Some Other 50 kW' }));
  assert.equal(imp.inverters.items[0].status, 'unknown-id'); assert.ok(imp.notes.some(n => n.includes(stray) && /not in this copy of the inverter catalog\. It is carried as written/.test(n)));
  /* the committed 2.0 sample: a made-up inverter with no ID */
  imp = H.importPackage(SAMPLE()); assert.equal(imp.inverters.items[0].status, 'not-listed'); assert.ok(imp.notes.some(n => /has no ID and is not in the inverter catalog/.test(n)));
  /* a structural package has no inverters: nothing to check, nothing said */
  imp = H.importPackage(read('handoff/samples/sems-structural.sample.json')); assert.deepEqual(imp.inverters.items, []); assert.ok(!imp.notes.some(n => /inverter/i.test(n)));
  /* an inverter never changes the structural start: same form and layout with and without an ID */
  const a = H.importPackage(withInv({ id: FAM.id, model: FAM.models[0].model })), b = H.importPackage(withInv({ model: 'X' }));
  assert.deepEqual(a.form, b.form); assert.deepEqual(a.layout, b.layout); assert.equal(a.structural, null);
});

test('hand-off import: without a catalog the package still opens and says the check was not made; a damaged catalog is not used', () => {
  try {
    assert.equal(H.setInverterCatalog(null).ok, true); assert.equal(H.inverterCatalog(), null);
    const imp = H.importPackage(withInv({ id: FAM.id, model: OTHER.models[0].model }));
    assert.equal(imp.inverters.checked, false); assert.ok(imp.notes.some(n => /inverter catalog is not loaded[\s\S]*were not checked/.test(n)));
    assert.ok(!H.importPackage(read('handoff/samples/sems-structural.sample.json')).notes.some(n => /inverter/i.test(n)));
    /* the full catalog works as well as the identity copy */
    assert.equal(H.setInverterCatalog(CAT).ok, true); refused(() => H.importPackage(withInv({ id: FAM.id, model: OTHER.models[0].model })));
    /* damaged: an ID twice, a model in two families, a bad ID */
    const ix = I.slim(CAT); let bad = copy(ix); bad.families[1].id = bad.families[0].id; let r = H.setInverterCatalog(bad); assert.equal(r.ok, false); assert.equal(H.inverterCatalog(), null);
    bad = copy(ix); bad.families[1].models.push(copy(bad.families[0].models[0])); assert.equal(H.setInverterCatalog(bad).ok, false);
    bad = copy(ix); bad.families[0].id = 'inv_1'; assert.equal(H.setInverterCatalog(bad).ok, false);
    bad = copy(CAT); bad.families.pop(); assert.equal(H.setInverterCatalog(bad).ok, false, 'a full catalog that does not hold what it says');
    assert.equal(H.setInverterCatalog({ format: 'sems-inverter-index', families: [] }).ok, false);
  } finally { assert.equal(H.setInverterCatalog(read('site/data/inverter-index.json')).ok, true); }
});

test('configurator page: the import waits for the identity copy, then refuses or opens with the same messages', async () => {
  const vm = require('node:vm'), els = {}, el = id => els[id] || (els[id] = { id: id, value: '', style: {}, options: [], innerHTML: '', className: '', appendChild(o) { this.options.push(o); }, addEventListener(t, fn) { this['on' + t] = fn; }, click() {} });
  const store = {}, form = { projectName: 'Old', site: {} }, asked = [], ready = [];
  const page = t => /<script src="js\/sems-inverters\.js\?v=\d+"><\/script>\s*<script src="js\/sems-handoff\.js/.test(t);
  assert.ok(page(fs.readFileSync(path.join(ROOT, 'site', 'configurator.html'), 'utf8')), 'the catalog code is loaded before the hand-off code');
  /* a fresh copy of the hand-off code, as the browser has it: no catalog until the page fetches one */
  const ctx = { console: console, setTimeout: setTimeout, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} }, Blob: function () {},
    document: { getElementById: el, createElement: () => ({ style: {} }), addEventListener(t, fn) { ready.push(fn); }, head: { appendChild() {} }, body: { appendChild() {}, removeChild() {}, classList: { add() {}, remove() {} } } },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    fetch: async url => { asked.push(url); return { ok: true, json: async () => read('site/data/inverter-index.json') }; },
    FileReader: function () { this.readAsText = f => { this.result = f.text; setTimeout(() => this.onload(), 0); }; },
    layoutState: [], getFormState: () => copy(form), setFormState: f => Object.assign(form, copy(f)), newRowId: () => 1, newSecId: () => Math.random(), renumberSections() {}, renderCanvas() {}, recalcAll() {}, toast() {},
    getSectionModuleCount: E.getSectionModuleCount };
  ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx);
  for (const f of ['sems-schema.js', 'sems-handoff-schema.js', 'sems-inverters.js', 'sems-handoff.js', 'sems-sheets-ui.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'site', 'js', f), 'utf8'), ctx);
  assert.equal(ctx.SEMSHandoff.inverterCatalog(), null, 'nothing loaded with the page'); assert.deepEqual(asked, []);
  ready.forEach(fn => fn());
  const pick = text => new Promise(res => { el('handoffFile').onchange({ target: { files: [{ text: text }], set value(v) { res(); } } }); });
  await pick(JSON.stringify(withInv({ id: FAM.id, model: OTHER.models[0].model })));
  assert.deepEqual(asked, ['data/inverter-index.json']); assert.equal(ctx.SEMSHandoff.inverterCatalog().families, 41);
  assert.match(el('handoffNote').innerHTML, /was not opened[\s\S]*names two different inverters/); assert.match(el('handoffNote').className, /bad/); assert.equal(form.projectName, 'Old', 'a refused package changes nothing');
  await pick(JSON.stringify(withInv({ id: FAM.id, model: FAM.models[0].model })));
  assert.match(el('handoffNote').innerHTML, /Opened Sample Orchard Solar[\s\S]*The inverter is in the inverter catalog under the ID the package carries/); assert.equal(asked.length, 1, 'the copy is fetched once');
  assert.equal(form.projectName, 'Sample Orchard Solar');
});
