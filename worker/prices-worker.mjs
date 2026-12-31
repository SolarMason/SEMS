/* SEMS price service: the whole back end, one small file.
   GET  /prices                 anyone        the price list { updated, prices, log }
   POST /check     {password}                 is this the admin password?
   POST /save      {password, changes:[{key, price|null}]}
   POST /password  {password, newPassword}
   POST /quote     {name, email, ...}         anyone on the SEMS website: leave a quote request
   GET  /signoff                anyone        engineer sign-offs of the code values { updated, entries, log }
   POST /signoff   {password, id, by, license, note, fingerprint}     record that an engineer checked one entry
   POST /signoff/withdraw {password, id}
   POST /quotes | /quote/get | /quote/status | /quote/delete   {password, ...}   read and manage the requests
   The password is never stored: only a salted, stretched hash of it (PBKDF2-SHA256) in the PRICES store.
   Wrong guesses are counted per address: 8 in 15 minutes, then that address waits. */
const ORIGINS = ['https://semsus.com', 'https://www.semsus.com'];
const KEY_OK = /^[A-Za-z0-9_.]{1,60}$/, MAX_KEYS = 300, LOG_MAX = 60, ROUNDS = 100000, TRIES = 8, WINDOW = 900;

const hex = u8 => Array.from(u8, b => b.toString(16).padStart(2, '0')).join('');
const unhex = s => new Uint8Array((s.match(/../g) || []).map(h => parseInt(h, 16)));
async function stretch(password, salt, rounds) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: rounds }, base, 256));
}
export async function makeHash(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { rounds: ROUNDS, salt: hex(salt), hash: hex(await stretch(password, salt, ROUNDS)) };
}
async function matches(password, rec) {
  if (!rec || typeof password !== 'string' || !password) return false;
  const got = await stretch(password, unhex(rec.salt), rec.rounds || ROUNDS), want = unhex(rec.hash);
  if (got.length !== want.length) return false;
  let d = 0; for (let i = 0; i < got.length; i++) d |= got[i] ^ want[i];
  return d === 0;
}
/* Quote requests: what a visitor may leave, and how much of it. */
const QUOTE_MAX_BYTES = 60000, QUOTE_PER_HOUR = 6, QUOTE_KEEP = 400, QUOTE_ID = /^\d{13}-[0-9a-f]{6}$/;
const str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, n).trim() : '';
const amount = v => (v === null || v === undefined || v === '' || typeof v === 'boolean' || !isFinite(+v)) ? null : +v;
export function cleanQuote(b, local) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return null;
  const q = {
    name: str(b.name, 120), company: str(b.company, 160), email: str(b.email, 200), phone: str(b.phone, 60), timeline: str(b.timeline, 80), message: str(b.message, 2000),
    project: str(b.project, 160), customer: str(b.customer, 160), site_address: str(b.site_address, 240), job_number: str(b.job_number, 80),
    system_kw_dc: amount(b.system_kw_dc), modules: amount(b.modules), sections: amount(b.sections), rows: amount(b.rows), posts: amount(b.posts),
    foundation: str(b.foundation, 200), design_link: str(b.design_link, 8000),
    list_price_total: amount(b.list_price_total), list_price_complete: b.list_price_complete === true,
    bom: (Array.isArray(b.bom) ? b.bom : []).slice(0, 80).map(l => ({ item: str(l && l.item, 160), part_number: str(l && l.part_number, 60), qty: amount(l && l.qty), unit: str(l && l.unit, 12), unit_price: amount(l && l.unit_price), total: amount(l && l.total), status: str(l && l.status, 80) }))
  };
  if (!q.name || q.email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(q.email)) return null;
  /* the design link is shown to the admin as a link, so it may only point back at the SEMS website */
  if (!(/^https:\/\/(www\.)?semsus\.com\//.test(q.design_link) || (local && /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(q.design_link)))) q.design_link = '';
  return q;
}
const summary = (q, at, status) => ({ at: at, status: status, name: q.name.slice(0, 60), company: q.company.slice(0, 60), project: q.project.slice(0, 60), kw: q.system_kw_dc, total: q.list_price_total });

const num = v => (v === null || v === undefined || v === '' || !isFinite(+v) || +v < 0 || +v >= 1e8) ? null : +(+v).toFixed(4);

const EQUIPMENT_KEYS = ['modules', 'cost.modules'];
export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('Origin') || '';
    const allow = ORIGINS.includes(origin) || (env.ALLOW_LOCAL === '1' && /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin));
    const cors = { 'Access-Control-Allow-Origin': url.pathname === '/prices' ? '*' : (allow ? origin : ORIGINS[0]), 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' };
    const send = (code, body, extra) => new Response(JSON.stringify(body), { status: code, headers: Object.assign({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, cors, extra || {}) });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const doc = async () => (await env.PRICES.get('doc', 'json')) || { updated: null, prices: {}, log: [] };
    if (url.pathname === '/prices' && req.method === 'GET') return send(200, await doc(), { 'Cache-Control': 'public, max-age=30' });
    const signoffs = async () => (await env.PRICES.get('signoff', 'json')) || { updated: null, entries: {}, log: [] };
    if (url.pathname === '/signoff' && req.method === 'GET') return send(200, await signoffs(), { 'Cache-Control': 'public, max-age=30', 'Access-Control-Allow-Origin': '*' });
    const ADMIN = ['/check', '/save', '/password', '/signoff', '/signoff/withdraw', '/quotes', '/quote/get', '/quote/status', '/quote/delete'];
    if (req.method !== 'POST' || !(ADMIN.includes(url.pathname) || url.pathname === '/quote')) return send(404, { error: 'Not found.' });
    /* writes only from the SEMS website itself */
    if (!allow) return send(403, { error: 'This page may not change prices.' });
    const ip = req.headers.get('CF-Connecting-IP') || 'unknown';

    /* A visitor leaves a quote request. No password: limited by size, by address and by how many are kept. */
    if (url.pathname === '/quote') {
      const raw = await req.text();
      if (raw.length > QUOTE_MAX_BYTES) return send(413, { error: 'That request is too large.' });
      let q; try { q = cleanQuote(JSON.parse(raw), env.ALLOW_LOCAL === '1'); } catch (e) { q = null; }
      if (!q) return send(400, { error: 'A name and a valid email address are needed.' });
      const rk = 'qrate:' + ip, rate = (await env.PRICES.get(rk, 'json')) || { n: 0 };
      if (rate.n >= QUOTE_PER_HOUR) return send(429, { error: 'Too many requests from this connection. Try again in an hour, or email SEMS.' });
      const have = await env.PRICES.list({ prefix: 'quote:', limit: QUOTE_KEEP + 1 });
      if (have.keys.length > QUOTE_KEEP - 1) return send(507, { error: 'The request inbox is full. Please email SEMS instead.' });
      const at = new Date().toISOString(), id = String(9999999999999 - Date.now()).padStart(13, '0') + '-' + hex(crypto.getRandomValues(new Uint8Array(3)));
      await env.PRICES.put('quote:' + id, JSON.stringify(Object.assign({ id: id, at: at, status: 'new' }, q)), { metadata: summary(q, at, 'new') });
      await env.PRICES.put(rk, JSON.stringify({ n: rate.n + 1 }), { expirationTtl: 3600 });
      return send(200, { ok: true, id: id });
    }

    let body; try { body = await req.json(); } catch (e) { return send(400, { error: 'The request could not be read.' }); }
    const gate = 'tries:' + ip;
    const tries = (await env.PRICES.get(gate, 'json')) || { n: 0 };
    if (tries.n >= TRIES) return send(429, { error: 'Too many wrong passwords. Wait 15 minutes and try again.' });
    const rec = await env.PRICES.get('admin', 'json');
    if (!rec) return send(503, { error: 'No admin password has been set on the price service yet.' });
    if (!(await matches(body.password, rec))) {
      await env.PRICES.put(gate, JSON.stringify({ n: tries.n + 1 }), { expirationTtl: WINDOW });
      return send(401, { error: 'That password is not right.', left: Math.max(0, TRIES - tries.n - 1) });
    }
    if (tries.n) await env.PRICES.delete(gate);

    if (url.pathname === '/check') return send(200, { ok: true });
    if (url.pathname === '/password') {
      const np = body.newPassword;
      if (typeof np !== 'string' || np.length < 8 || np.length > 200) return send(400, { error: 'Use a new password of 8 to 200 characters.' });
      await env.PRICES.put('admin', JSON.stringify(await makeHash(np)));
      return send(200, { ok: true });
    }
    /* engineer sign-offs: who checked which code value, and the fingerprint of what they checked */
    if (url.pathname === '/signoff' || url.pathname === '/signoff/withdraw') {
      const id = body.id;
      if (typeof id !== 'string' || !/^[a-z0-9.\-]{1,40}$/.test(id)) return send(400, { error: 'That entry is not known.' });
      const d = await signoffs(), at = new Date().toISOString(); d.entries = d.entries || {}; d.log = d.log || [];
      if (url.pathname === '/signoff/withdraw') {
        if (!d.entries[id]) return send(200, d);
        d.log.unshift({ id: id, action: 'withdrawn', by: d.entries[id].by, at: at }); delete d.entries[id];
      } else {
        const by = str(body.by, 120), license = str(body.license, 80), note = str(body.note, 500), fp = body.fingerprint;
        if (by.length < 2) return send(400, { error: 'Enter the name of the engineer who checked this entry.' });
        if (license.length < 2) return send(400, { error: 'Enter the engineer\u2019s licence number and state.' });
        if (typeof fp !== 'string' || !/^[0-9a-f]{16}$/.test(fp)) return send(400, { error: 'The entry could not be identified. Reload the page and try again.' });
        if (Object.keys(d.entries).length >= 100 && !d.entries[id]) return send(400, { error: 'Too many entries.' });
        d.entries[id] = { by: by, license: license, note: note, fingerprint: fp, at: at };
        d.log.unshift({ id: id, action: 'verified', by: by, at: at });
      }
      d.log = d.log.slice(0, 100); d.updated = at;
      await env.PRICES.put('signoff', JSON.stringify(d));
      return send(200, d);
    }
    /* quote requests: newest first, because the id counts down with time */
    if (url.pathname === '/quotes') {
      const l = await env.PRICES.list({ prefix: 'quote:', limit: 200, cursor: typeof body.cursor === 'string' ? body.cursor : undefined });
      return send(200, { quotes: l.keys.map(k => Object.assign({ id: k.name.slice(6) }, k.metadata || {})), more: !l.list_complete, cursor: l.list_complete ? null : l.cursor });
    }
    if (url.pathname.startsWith('/quote/')) {
      if (typeof body.id !== 'string' || !QUOTE_ID.test(body.id)) return send(400, { error: 'That request could not be found.' });
      const key = 'quote:' + body.id, q = await env.PRICES.get(key, 'json');
      if (!q) return send(404, { error: 'That request is no longer there.' });
      if (url.pathname === '/quote/get') return send(200, q);
      if (url.pathname === '/quote/delete') { await env.PRICES.delete(key); return send(200, { ok: true }); }
      if (body.status !== 'new' && body.status !== 'done') return send(400, { error: 'A request is either new or done.' });
      q.status = body.status;
      await env.PRICES.put(key, JSON.stringify(q), { metadata: summary(q, q.at, q.status) });
      return send(200, q);
    }
    /* /save */
    const changes = Array.isArray(body.changes) ? body.changes : null;
    if (!changes || !changes.length || changes.length > MAX_KEYS) return send(400, { error: 'There is nothing to save.' });
    if (!changes.every(c => c && typeof c.key === 'string' && KEY_OK.test(c.key) && (c.price === null || num(c.price) !== null))) return send(400, { error: 'One of the prices is not a valid amount.' });
    /* this list prices SEMS manufactured parts only; equipment (modules ...) is priced in site/data/equipment-prices.json */
    if (changes.some(c => (EQUIPMENT_KEYS.includes(c.key) || /^inverter\./.test(c.key)) && c.price !== null)) return send(400, { error: 'Module and other equipment prices are not set here. They are kept in the equipment price file.' });
    const d = await doc(), at = new Date().toISOString(); d.prices = d.prices || {}; d.log = d.log || [];
    changes.forEach(c => {
      const was = d.prices[c.key] ? num(d.prices[c.key].price) : null, now = num(c.price);
      if (was === now) return;
      if (now === null) delete d.prices[c.key]; else d.prices[c.key] = { price: now, updated_at: at };
      d.log.unshift({ key: c.key, from: was, to: now, at: at });
    });
    if (Object.keys(d.prices).length > MAX_KEYS) return send(400, { error: 'Too many priced items.' });
    d.log = d.log.slice(0, LOG_MAX); d.updated = at;
    await env.PRICES.put('doc', JSON.stringify(d));
    return send(200, d);
  }
};
