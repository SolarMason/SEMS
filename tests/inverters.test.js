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

test('structural only: the catalog is data; the engine, the structural check and the SEMS pages do not use it', () => {
  assert.ok(!cat_in('site/js/sems-engine.js') && !cat_in('site/js/sems-structural.js') && !cat_in('site/js/sems-sheets.js'));
  for (const f of fs.readdirSync(path.join(ROOT, 'site')).filter(x => /\.html$/.test(x))) assert.ok(!/sems-inverters\.js|ppnl-approved-inverters/.test(fs.readFileSync(path.join(ROOT, 'site', f), 'utf8')), f + ' does not load the inverter catalog');
  assert.ok(!Object.keys(E.BOM_ITEMS).some(k => /inverter/i.test(k)), 'no inverter in the SEMS parts list');
  function cat_in(f) { return /SEMSInverters|sems-inverters|ppnl-approved-inverters/.test(fs.readFileSync(path.join(ROOT, f), 'utf8')); }
});
