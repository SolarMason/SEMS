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
  const PER_WATT = { modules: true };          /* the module is priced per watt, so one price fits every model */
  const num = v => (v === null || v === undefined || v === '' || !isFinite(+v) || +v < 0) ? null : +v;
  const money = v => v == null ? '' : '$' + (+v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function catalogue(engine) {
    const out = [];
    Object.keys(engine.BOM_ITEMS).forEach(k => {
      const it = engine.BOM_ITEMS[k];
      out.push({ key: k, group: it.category, label: it.name, partNumber: it.sku || '', unit: PER_WATT[k] ? 'watt' : it.unit, kind: 'part' });
    });
    COST_LINES.forEach(c => out.push({ key: c.key, group: 'Rough cost card (dollars per watt)', label: c.label, partNumber: '', unit: 'watt', kind: 'cost', def: c.def }));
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
  function toMap(rows) { const m = {}; (rows || []).forEach(r => { if (r && r.key) m[r.key] = { price: num(r.price), show: r.show !== false, updated_at: r.updated_at || null }; }); return m; }

  /* ───────── price service client (browser) ─────────
     GET  {endpoint}/prices                      { updated, prices: { key: { price } }, log: [ { key, from, to, at } ] }
     POST {endpoint}/check | /save | /password   the admin password goes with each request and is checked there */
  const CACHE = 'sems_prices_v3';
  function config() { const c = (typeof window !== 'undefined' && window.SEMS_PRICES) || {}; return { endpoint: String(c.endpoint || '').replace(/\/+$/, '') }; }
  function configured() { return /^https?:\/\//.test(config().endpoint); }
  const docMap = doc => toMap(Object.keys((doc && doc.prices) || {}).map(k => Object.assign({ key: k }, doc.prices[k])));
  function keep(map) { current = map; state = 'live'; try { localStorage.setItem(CACHE, JSON.stringify({ at: Date.now(), prices: map })); } catch (e) {} }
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
  let current = {}, state = 'off';   /* off (no price service) · cached · live */
  function cached() { try { const o = JSON.parse(localStorage.getItem(CACHE) || 'null'); return o && o.prices ? o : null; } catch (e) { return null; } }
  async function load() {
    if (typeof window === 'undefined' || !configured()) { current = {}; state = 'off'; return current; }
    const old = cached(); if (old) { current = old.prices; state = 'cached'; }
    try { const res = await fetch(config().endpoint + '/prices'); if (res.ok) keep(docMap(await res.json())); else if (!old) { current = {}; state = 'off'; } }
    catch (e) { if (!old) { current = {}; state = 'off'; } }
    try { window.dispatchEvent(new CustomEvent('sems-prices', { detail: { state: state } })); } catch (e) {}
    return current;
  }
  return { COST_LINES: COST_LINES, catalogue: catalogue, apply: apply, totals: totals, costPerWatt: costPerWatt, money: money, toMap: toMap, priceOf: priceOf,
    configured: configured, client: client, quoteEndpoint: () => configured() ? config().endpoint + '/quote' : '', load: load, get: () => current, status: () => state, _set: p => { current = p || {}; } };
});
