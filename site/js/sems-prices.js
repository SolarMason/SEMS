/* SEMS prices.
   One price list, kept by the small SEMS price service and edited on prices.html. Every page reads the same list.
   Pure part (works in Node for tests):
     catalogue(engine)            every item that can carry a price
     apply(lines, prices, ctx)    adds unitPrice / extPrice to parts-list lines
     totals(lines)                priced total, how many lines are priced
     costPerWatt(prices, base)    the rough cost card's $ per watt lines
     money(v)                     "$1,234.50"
   Browser part: load() fetches the public price list, keeps a copy for the next visit and announces it with a
   "sems-prices" event; client() is what the admin page uses to unlock with the password and save. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.SEMSPrices = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  /* Rough cost card lines, in dollars per watt. Admin values replace these defaults. */
  const COST_LINES = [
    { key: 'cost.modules', label: 'Modules', def: 0.28 }, { key: 'cost.racking', label: 'Avans racking', def: 0.13 },
    { key: 'cost.foundation', label: 'Foundations', def: 0.08 }, { key: 'cost.labor', label: 'Labor', def: 0.20 },
    { key: 'cost.overhead', label: 'Permitting / overhead', def: 0.05 }, { key: 'cost.contingency', label: 'Contingency', def: 0.04 }
  ];
  /* ONE price schedule, two sources (docs/UNIFIED-BACKEND.md):
       manufactured  parts SEMS makes or kits: priced on the admin page, kept by the SEMS price service
       equipment     bought-in equipment (modules; later inverters and other equipment): NOT on the admin page.
                     Priced by the equipment source: today the file data/equipment-prices.json, changed through
                     GitHub; later a live feed registered with registerEquipmentSource().
       estimate      rough cost card rates that are neither a part nor equipment (labour, overhead ...): still on
                     the admin page until SEMS decides where they live. */
  const EQUIPMENT_KEYS = { modules: true, 'cost.modules': true };
  const ESTIMATE_KEYS = { 'cost.foundation': true, 'cost.labor': true, 'cost.overhead': true, 'cost.contingency': true };
  /* An inverter is bought-in equipment: key inverter.<unified inverter id>, with .<n> when a family has several priced models. */
  const INVERTER_KEY = /^inverter\.inv_[0-9a-hjkmnp-tv-z]{26}(\.\d+)?$/;
  const priceClass = key => (EQUIPMENT_KEYS[key] || INVERTER_KEY.test(String(key))) ? 'equipment' : ESTIMATE_KEYS[key] ? 'estimate' : 'manufactured';
  /* THE RULE FOR BOUGHT-IN EQUIPMENT (Noel, Dec 30 2026): what it costs x 1.22 in the base year, x 1.10 for each year after.
     It applies to a row that states its cost. A row with a price and no cost is shown as written.
     SEMS's own manufactured parts are NOT priced by this rule: they are priced on the admin page. */
  const RULE = { markup: 1.22, escalationPerYear: 1.10, baseYear: 2026 };
  const cents = v => Math.round(v * 100) / 100;
  function ruleOf(doc) { const r = (doc && doc.rule) || {}, ok = v => typeof v === 'number' && isFinite(v) && v > 0; return { markup: ok(r.markup) ? r.markup : RULE.markup, escalationPerYear: ok(r.escalationPerYear) ? r.escalationPerYear : RULE.escalationPerYear, baseYear: ok(r.baseYear) ? Math.round(r.baseYear) : RULE.baseYear }; }
  function priceInYear(cost, year, rule) { const r = rule || RULE, c = num(cost); if (c == null) return null; const y = Math.max(r.baseYear, Math.round(+year || r.baseYear)); return cents(c * r.markup * Math.pow(r.escalationPerYear, y - r.baseYear)); }
  const PER_WATT = { modules: true };          /* the module is priced per watt, so one price fits every model */
  const num = v => (v === null || v === undefined || v === '' || !isFinite(+v) || +v < 0) ? null : +v;
  const money = v => v == null ? '' : '$' + (+v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function catalogue(engine) {
    const out = [];
    Object.keys(engine.BOM_ITEMS).forEach(k => {
      const it = engine.BOM_ITEMS[k];
      out.push({ key: k, group: it.category, label: it.name, partNumber: it.sku || '', unit: PER_WATT[k] ? 'watt' : it.unit, kind: 'part', priceClass: priceClass(k) });
    });
    COST_LINES.forEach(c => out.push({ key: c.key, group: 'Rough cost card (dollars per watt)', label: c.label, partNumber: '', unit: 'watt', kind: 'cost', def: c.def, priceClass: priceClass(c.key) }));
    return out;
  }
  /* prices: { key: { price, show } } or { key: number } */
  function priceOf(prices, key) {
    const p = prices && prices[key]; if (p == null) return null;
    if (typeof p === 'object') return p.show === false ? null : num(p.price);
    return num(p);
  }
  function apply(lines, prices, ctx) {
    const watts = ctx && +ctx.panelWattage > 0 ? +ctx.panelWattage : 0;
    return (lines || []).map(l => {
      let unit = priceOf(prices, l.key);
      if (unit != null && PER_WATT[l.key]) unit = watts ? unit * watts : null;
      const o = Object.assign({}, l);
      o.unitPrice = unit == null ? null : +unit.toFixed(4);
      o.extPrice = unit == null ? null : +(unit * l.finalQty).toFixed(2);
      return o;
    });
  }
  function totals(lines) {
    let total = 0, priced = 0; const byCat = {};
    (lines || []).forEach(l => { if (l.extPrice != null) { total += l.extPrice; priced++; byCat[l.category] = (byCat[l.category] || 0) + l.extPrice; } });
    const n = (lines || []).length;
    return { total: +total.toFixed(2), priced: priced, lines: n, complete: n > 0 && priced === n, any: priced > 0, byCategory: byCat };
  }
  function costPerWatt(prices) {
    return COST_LINES.map(c => { const p = priceOf(prices, c.key); return { key: c.key.slice(5), label: c.label, perW: p == null ? c.def : p, fromAdmin: p != null }; });
  }
  /* An equipment price document: what the file holds and what any feed must return. */
  function checkEquipment(doc, year) {
    if (!doc || typeof doc !== 'object' || doc.format !== 'sems-equipment-prices' || !/^1\./.test(String(doc.schemaVersion)) || !doc.prices || typeof doc.prices !== 'object') return null;
    const rule = ruleOf(doc), yr = year == null ? new Date().getFullYear() : Math.round(+year);
    const out = { source: String(doc.source || ''), asOf: doc.asOf || null, currency: doc.currency || 'USD', rule: rule, year: Math.max(rule.baseYear, yr), prices: {} };
    if (out.currency !== 'USD') return null;
    Object.keys(doc.prices).forEach(k => { const q = doc.prices[k]; if (priceClass(k) !== 'equipment' || !q || typeof q !== 'object') return; const cost = num(q.cost);
      /* a row that states its cost is priced by the rule for the year asked; otherwise the price is shown as written */
      out.prices[k] = { price: cost != null ? priceInYear(cost, yr, rule) : num(q.price), unit: q.unit || null }; if (cost != null) out.prices[k].cost = cost; if (q.inverterId) out.prices[k].inverterId = String(q.inverterId); });
    return out;
  }
  /* The one schedule every page shows: admin prices for everything but equipment, equipment prices from the equipment source.
     An equipment price left on the admin list from before the split is ignored. */
  function merge(adminMap, equipment) {
    const out = {}; Object.keys(adminMap || {}).forEach(k => { if (priceClass(k) !== 'equipment') out[k] = adminMap[k]; });
    if (equipment) Object.keys(equipment.prices).forEach(k => { out[k] = { price: equipment.prices[k].price, show: true, updated_at: equipment.asOf, source: equipment.source }; });
    return out;
  }
  /* The one schedule as a document: what SEMS shows and what Solar Mason must show. Every priced key with its price,
     unit, price class and source. Built from the same two sources by the same rule, so the numbers cannot differ. */
  function schedule(engine, adminMap, equipment) {
    const m = merge(adminMap, equipment), out = { format: 'sems-price-schedule', schemaVersion: '1.0.0', currency: 'USD',
      sources: [{ priceClass: 'manufactured', source: 'sems-admin-price-list', asOf: null }, { priceClass: 'equipment', source: equipment ? equipment.source : 'equipment-price-file', asOf: equipment ? equipment.asOf : null }], prices: {} };
    catalogue(engine).forEach(c => { const p = priceOf(m, c.key); out.prices[c.key] = { price: p, unit: c.unit, priceClass: c.priceClass, partNumber: c.partNumber || null, label: c.label }; });
    return out;
  }
  function toMap(rows) { const m = {}; (rows || []).forEach(r => { if (r && r.key) m[r.key] = { price: num(r.price), show: r.show !== false, updated_at: r.updated_at || null }; }); return m; }

  /* ───────── price service client (browser) ─────────
     GET  {endpoint}/prices                      { updated, prices: { key: { price } }, log: [ { key, from, to, at } ] }
     POST {endpoint}/check | /save | /password   the admin password goes with each request and is checked there */
  const CACHE = 'sems_prices_v3';
  function config() { const c = (typeof window !== 'undefined' && window.SEMS_PRICES) || {}; return { endpoint: String(c.endpoint || '').replace(/\/+$/, '') }; }
  function configured() { return /^https?:\/\//.test(config().endpoint); }
  const docMap = doc => toMap(Object.keys((doc && doc.prices) || {}).map(k => Object.assign({ key: k }, doc.prices[k])));
  function keep(map) { admin = map; current = merge(admin, equip); state = 'live'; try { localStorage.setItem(CACHE, JSON.stringify({ at: Date.now(), prices: map })); } catch (e) {} }
  function client() {
    const c = config(); let password = null;
    async function call(path, body) {
      let res;
      try { res = await fetch(c.endpoint + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' }); }
      catch (e) { throw new Error('Could not reach the price service. Check the connection and try again.'); }
      let data = null; try { data = await res.json(); } catch (e) { data = null; }
      if (!res.ok) { const err = new Error((data && data.error) || ('The price service answered ' + res.status + '.')); err.status = res.status; err.left = data && data.left; throw err; }
      return data;
    }
    function need() { if (password === null) { const e = new Error('Unlock the page first.'); e.status = 401; throw e; } }
    return {
      signedIn: () => password !== null,
      signOut() { password = null; },
      async reachable() { await call('/prices'); return true; },
      async signIn(pw) { await call('/check', { password: pw }); password = pw; return true; },
      async changePassword(np) { if (password === null) throw new Error('Unlock the page first.'); await call('/password', { password: password, newPassword: np }); password = np; return true; },
      async read() { const d = await call('/prices?t=' + Date.now()); return { prices: docMap(d), log: d.log || [], updated: d.updated }; },
      /* engineer sign-offs of the code values */
      async signoffs() { return call('/signoff?t=' + Date.now()); },
      async signoff(x) { need(); return call('/signoff', { password: password, id: x.id, by: x.by, license: x.license, note: x.note, fingerprint: x.fingerprint }); },
      async signoffWithdraw(id) { need(); return call('/signoff/withdraw', { password: password, id: id }); },
      /* quote requests left by visitors: only with the password */
      async quotes(cursor) { need(); return call('/quotes', { password: password, cursor: cursor || undefined }); },
      async quote(id) { need(); return call('/quote/get', { password: password, id: id }); },
      async quoteStatus(id, status) { need(); return call('/quote/status', { password: password, id: id, status: status }); },
      async quoteDelete(id) { need(); return call('/quote/delete', { password: password, id: id }); },
      async save(changes) {
        if (password === null) { const e = new Error('Unlock the page first.'); e.status = 401; throw e; }
        const d = await call('/save', { password: password, changes: changes }), map = docMap(d);
        keep(map); return { prices: map, log: d.log || [] };
      }
    };
  }
  /* Equipment sources, tried in order. A source is { id, load() } and load() resolves to an equipment price document.
     The file is the built-in source; a live feed is added in front of it with registerEquipmentSource(). */
  const fileSource = { id: 'equipment-price-file', load: async () => { const c = (typeof window !== 'undefined' && window.SEMS_PRICES) || {}, res = await fetch(c.equipmentUrl || 'data/equipment-prices.json', { cache: 'no-cache' }); if (!res.ok) throw new Error('equipment price file: ' + res.status); return res.json(); } };
  const sources = [fileSource];
  function registerEquipmentSource(src) { if (!src || typeof src.id !== 'string' || typeof src.load !== 'function') throw new Error('An equipment price source needs an id and a load() function.'); sources.unshift(src); }
  async function loadEquipment() {
    for (const src of sources) { try { const doc = checkEquipment(await src.load()); if (doc) { if (!doc.source) doc.source = src.id; return doc; } } catch (e) { /* try the next source */ } }
    return null;
  }
  let current = {}, admin = {}, equip = null, state = 'off';   /* off (no price service) · cached · live */
  function cached() { try { const o = JSON.parse(localStorage.getItem(CACHE) || 'null'); return o && o.prices ? o : null; } catch (e) { return null; } }
  async function load() {
    if (typeof window === 'undefined') { current = {}; state = 'off'; return current; }
    equip = await loadEquipment(); current = merge(admin, equip);
    if (!configured()) { state = 'off'; try { window.dispatchEvent(new CustomEvent('sems-prices', { detail: { state: state } })); } catch (e) {} return current; }
    const old = cached(); if (old) { admin = old.prices; current = merge(admin, equip); state = 'cached'; }
    try { const res = await fetch(config().endpoint + '/prices'); if (res.ok) keep(docMap(await res.json())); else if (!old) { admin = {}; current = merge(admin, equip); state = 'off'; } }
    catch (e) { if (!old) { admin = {}; current = merge(admin, equip); state = 'off'; } }
    try { window.dispatchEvent(new CustomEvent('sems-prices', { detail: { state: state } })); } catch (e) {}
    return current;
  }
  return { RULE: RULE, priceInYear: priceInYear, INVERTER_KEY: INVERTER_KEY, COST_LINES: COST_LINES, catalogue: catalogue, apply: apply, totals: totals, costPerWatt: costPerWatt, money: money, toMap: toMap, priceOf: priceOf,
    configured: configured, client: client, quoteEndpoint: () => configured() ? config().endpoint + '/quote' : '', load: load, get: () => current, status: () => state, _set: (p, e) => { admin = p || {}; equip = e === undefined ? equip : e; current = merge(admin, equip); },
    priceClass: priceClass, merge: merge, schedule: schedule, current: engine => schedule(engine, admin, equip), checkEquipment: checkEquipment, registerEquipmentSource: registerEquipmentSource, loadEquipment: loadEquipment,
    sources: () => [{ priceClass: 'manufactured', source: 'sems-admin-price-list', asOf: null }, { priceClass: 'equipment', source: equip ? equip.source : 'equipment-price-file', asOf: equip ? equip.asOf : null }] };
});
