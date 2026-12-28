/* SEMS prices.
   One price list, kept as a small public file and edited on prices.html. Every page reads the same file.
   Pure part (works in Node for tests):
     catalogue(engine)            every item that can carry a price
     apply(lines, prices, ctx)    adds unitPrice / extPrice to parts-list lines
     totals(lines)                priced total, how many lines are priced
     costPerWatt(prices, base)    the rough cost card's $ per watt lines
     money(v)                     "$1,234.50"
   Browser part: load() fetches the public price file, keeps a copy for the next visit and announces it with a
   "sems-prices" event; client() is what the admin page uses to unlock with the password and save. No database. */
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

  /* ───────── price file client (browser) ─────────
     prices.json  { updated, prices: { key: { price } }, log: [ { key, from, to, at } ] }   read by every visitor
     admin.json   the admin lock: an access token for the price repository, sealed with the admin password
                  (PBKDF2-SHA256, 600,000 rounds, then AES-GCM). The password itself is stored nowhere.   */
  const CACHE = 'sems_prices_v2', ROUNDS = 600000, LOG_MAX = 60;
  function config() {
    const c = (typeof window !== 'undefined' && window.SEMS_PRICES) || {};
    return { repo: String(c.repo || ''), branch: String(c.branch || 'main'), api: String(c.api || 'https://api.github.com').replace(/\/+$/, ''), raw: String(c.raw || 'https://raw.githubusercontent.com').replace(/\/+$/, '') };
  }
  function configured() { return /^[\w.-]+\/[\w.-]+$/.test(config().repo); }
  const b64 = { enc: u8 => { let s = ''; u8.forEach(b => { s += String.fromCharCode(b); }); return btoa(s); }, dec: s => Uint8Array.from(atob(String(s).replace(/\s+/g, '')), c => c.charCodeAt(0)) };
  const utf8 = { enc: s => new TextEncoder().encode(s), dec: u => new TextDecoder().decode(u) };
  async function keyFrom(password, salt, rounds) {
    const base = await crypto.subtle.importKey('raw', utf8.enc(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: rounds }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function seal(token, password) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, await keyFrom(password, salt, ROUNDS), utf8.enc(token));
    return { v: 1, kdf: 'PBKDF2-SHA256', rounds: ROUNDS, salt: b64.enc(salt), iv: b64.enc(iv), box: b64.enc(new Uint8Array(ct)) };
  }
  async function unseal(lock, password) {
    try { return utf8.dec(new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64.dec(lock.iv) }, await keyFrom(password, b64.dec(lock.salt), lock.rounds || ROUNDS), b64.dec(lock.box)))); }
    catch (e) { return null; }
  }
  function client() {
    const c = config(); let token = null;
    async function gh(path, opt) {
      opt = opt || {};
      const h = { Accept: 'application/vnd.github+json' }; if (opt.token || token) h.Authorization = 'Bearer ' + (opt.token || token);
      if (opt.body) h['Content-Type'] = 'application/json';
      let res;
      try { res = await fetch(c.api + '/repos/' + c.repo + path, { method: opt.method || 'GET', headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined, cache: 'no-store' }); }
      catch (e) { throw new Error('Could not reach the price file. Check the connection and try again.'); }
      let data = null; try { data = await res.json(); } catch (e) { data = null; }
      if (!res.ok) { const err = new Error((data && data.message) || ('The price file answered ' + res.status + '.')); err.status = res.status; throw err; }
      return data;
    }
    async function readFile(name, tok) {
      try { const d = await gh('/contents/' + name + '?ref=' + encodeURIComponent(c.branch) + '&t=' + Date.now(), { token: tok }); return { sha: d.sha, json: JSON.parse(utf8.dec(b64.dec(d.content))) }; }
      catch (e) { if (e.status === 404) return { sha: null, json: null }; throw e; }
    }
    async function writeFile(name, obj, sha, message, tok) {
      const body = { message: message, content: b64.enc(utf8.enc(JSON.stringify(obj, null, 1) + '\n')), branch: c.branch }; if (sha) body.sha = sha;
      return gh('/contents/' + name, { method: 'PUT', body: body, token: tok });
    }
    return {
      signedIn: () => !!token,
      signOut() { token = null; },
      /* 'none' = no admin set up yet, 'ready' = a lock exists, 'norepo' = the price repository is missing */
      async lockState() {
        try { await gh(''); } catch (e) { if (e.status === 404) return 'norepo'; throw e; }
        return (await readFile('admin.json')).json ? 'ready' : 'none';
      },
      async signIn(password) {
        const lock = (await readFile('admin.json')).json; if (!lock) { const e = new Error('No admin has been set up yet.'); e.code = 'nolock'; throw e; }
        const t = await unseal(lock, password); if (!t) { const e = new Error('That password is not right.'); e.code = 'badpw'; throw e; }
        try { const r = await gh('', { token: t }); if (!(r.permissions && r.permissions.push)) throw Object.assign(new Error('x'), { status: 403 }); }
        catch (e) { if (e.status === 401 || e.status === 403) { const x = new Error('The password is right, but the access token behind it has expired or was removed. Set the admin up again with a new token.'); x.code = 'deadtoken'; throw x; } throw e; }
        token = t; return true;
      },
      /* First-time setup, or replacing an expired token. The token must be able to write to the price repository. */
      async setup(newToken, password) {
        let r; try { r = await gh('', { token: newToken }); } catch (e) { if (e.status === 401) throw new Error('GitHub did not accept that token. Copy it again, all of it.'); if (e.status === 404) throw new Error('That token cannot see the price repository.'); throw e; }
        if (!(r.permissions && r.permissions.push)) throw new Error('That token can read the price repository but cannot write to it. It needs "Contents: Read and write".');
        const cur = await readFile('admin.json', newToken);
        await writeFile('admin.json', await seal(newToken, password), cur.sha, cur.sha ? 'Admin lock replaced' : 'Admin lock created', newToken);
        token = newToken; return true;
      },
      async changePassword(password) {
        if (!token) throw new Error('Sign in first.');
        const cur = await readFile('admin.json'); await writeFile('admin.json', await seal(token, password), cur.sha, 'Admin password changed'); return true;
      },
      async read() { const f = await readFile('prices.json'); return { prices: toMap(Object.keys((f.json && f.json.prices) || {}).map(k => Object.assign({ key: k }, f.json.prices[k]))), log: (f.json && f.json.log) || [], updated: f.json && f.json.updated }; },
      /* changes: [ { key, price|null } ]. Reads the newest file first so two admins never overwrite each other blindly. */
      async save(changes) {
        if (!token) { const e = new Error('Sign in first.'); e.status = 401; throw e; }
        const f = await readFile('prices.json'), doc = f.json && f.json.prices ? f.json : { prices: {}, log: [] }, at = new Date().toISOString();
        doc.log = doc.log || [];
        changes.forEach(ch => {
          const was = doc.prices[ch.key] ? num(doc.prices[ch.key].price) : null, now = num(ch.price);
          if (was === now) return;
          if (now === null) delete doc.prices[ch.key]; else doc.prices[ch.key] = { price: now, updated_at: at };
          doc.log.unshift({ key: ch.key, from: was, to: now, at: at });
        });
        doc.log = doc.log.slice(0, LOG_MAX); doc.updated = at;
        await writeFile('prices.json', doc, f.sha, 'Prices updated');
        const map = toMap(Object.keys(doc.prices).map(k => Object.assign({ key: k }, doc.prices[k])));
        current = map; state = 'live'; try { localStorage.setItem(CACHE, JSON.stringify({ at: Date.now(), prices: map })); } catch (e) {}
        return { prices: map, log: doc.log };
      }
    };
  }
  let current = {}, state = 'off';   /* off (no price file) · cached · live */
  function cached() { try { const o = JSON.parse(localStorage.getItem(CACHE) || 'null'); return o && o.prices ? o : null; } catch (e) { return null; } }
  async function load() {
    if (typeof window === 'undefined' || !configured()) { current = {}; state = 'off'; return current; }
    const c = config(), old = cached();
    if (old) { current = old.prices; state = 'cached'; }
    try {
      /* the file host keeps a copy for about five minutes; ask for a fresh one once per five-minute window */
      const res = await fetch(c.raw + '/' + c.repo + '/' + c.branch + '/prices.json?t=' + Math.floor(Date.now() / 300000));
      if (res.ok) {
        const doc = await res.json(), map = toMap(Object.keys(doc.prices || {}).map(k => Object.assign({ key: k }, doc.prices[k])));
        /* an admin who just saved on this browser already holds newer prices than the five-minute copy */
        if (!(old && doc.updated && old.at > Date.parse(doc.updated) + 1000 && Date.now() - old.at < 600000)) { current = map; try { localStorage.setItem(CACHE, JSON.stringify({ at: Date.parse(doc.updated) || Date.now(), prices: map })); } catch (e) {} }
        state = 'live';
      } else if (!old) { current = {}; state = 'off'; }
    } catch (e) { if (!old) { current = {}; state = 'off'; } }
    try { window.dispatchEvent(new CustomEvent('sems-prices', { detail: { state: state } })); } catch (e) {}
    return current;
  }
  return { COST_LINES: COST_LINES, catalogue: catalogue, apply: apply, totals: totals, costPerWatt: costPerWatt, money: money, toMap: toMap, priceOf: priceOf,
    configured: configured, client: client, load: load, seal: seal, unseal: unseal, get: () => current, status: () => state, _set: p => { current = p || {}; } };
});
