/* SEMS price service: the whole back end, one small file.
   GET  /prices                 anyone        the price list { updated, prices, log }
   POST /check     {password}                 is this the admin password?
   POST /save      {password, changes:[{key, price|null}]}
   POST /password  {password, newPassword}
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
const num = v => (v === null || v === undefined || v === '' || !isFinite(+v) || +v < 0 || +v >= 1e8) ? null : +(+v).toFixed(4);

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('Origin') || '';
    const allow = ORIGINS.includes(origin) || (env.ALLOW_LOCAL === '1' && /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin));
    const cors = { 'Access-Control-Allow-Origin': url.pathname === '/prices' ? '*' : (allow ? origin : ORIGINS[0]), 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' };
    const send = (code, body, extra) => new Response(JSON.stringify(body), { status: code, headers: Object.assign({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, cors, extra || {}) });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const doc = async () => (await env.PRICES.get('doc', 'json')) || { updated: null, prices: {}, log: [] };
    if (url.pathname === '/prices' && req.method === 'GET') return send(200, await doc(), { 'Cache-Control': 'public, max-age=30' });
    if (req.method !== 'POST' || !['/check', '/save', '/password'].includes(url.pathname)) return send(404, { error: 'Not found.' });
    /* writes only from the SEMS website itself */
    if (!allow) return send(403, { error: 'This page may not change prices.' });

    let body; try { body = await req.json(); } catch (e) { return send(400, { error: 'The request could not be read.' }); }
    const ip = req.headers.get('CF-Connecting-IP') || 'unknown', gate = 'tries:' + ip;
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
    /* /save */
    const changes = Array.isArray(body.changes) ? body.changes : null;
    if (!changes || !changes.length || changes.length > MAX_KEYS) return send(400, { error: 'There is nothing to save.' });
    if (!changes.every(c => c && typeof c.key === 'string' && KEY_OK.test(c.key) && (c.price === null || num(c.price) !== null))) return send(400, { error: 'One of the prices is not a valid amount.' });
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
