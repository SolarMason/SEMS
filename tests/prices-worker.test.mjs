/* The price service, run directly with an in-memory store. */
import test from 'node:test';
import assert from 'node:assert';
import worker, { makeHash, cleanQuote } from '../worker/prices-worker.mjs';

function store() {
  const m = new Map(), meta = new Map();
  return { m, meta, async get(k, t) { const v = m.get(k); return v == null ? null : (t === 'json' ? JSON.parse(v) : v); },
    async put(k, v, o) { m.set(k, v); if (o && o.metadata) { assert.ok(JSON.stringify(o.metadata).length <= 1024, 'metadata fits the store limit'); meta.set(k, o.metadata); } else meta.delete(k); },
    async delete(k) { m.delete(k); meta.delete(k); },
    async list(o) { const all = [...m.keys()].filter(k => k.startsWith(o.prefix || '')).sort(), from = o.cursor ? +o.cursor : 0, lim = o.limit || 1000, part = all.slice(from, from + lim);
      const done = from + lim >= all.length; return { keys: part.map(k => ({ name: k, metadata: meta.get(k) })), list_complete: done, cursor: done ? undefined : String(from + lim) }; } };
}
async function setup(pw) { const env = { PRICES: store() }; if (pw) await env.PRICES.put('admin', JSON.stringify(await makeHash(pw))); return env; }
const call = async (env, path, body, o) => {
  o = o || {};
  const r = await worker.fetch(new Request('https://svc.test' + path, { method: body ? 'POST' : (o.method || 'GET'), headers: Object.assign({ 'Content-Type': 'application/json', Origin: o.origin === undefined ? 'https://semsus.com' : o.origin, 'CF-Connecting-IP': o.ip || '1.1.1.1' }), body: body ? JSON.stringify(body) : undefined }), env);
  return { status: r.status, json: r.status === 204 ? null : await r.json(), headers: r.headers };
};

test('price service: anyone reads, only the password writes', async () => {
  const env = await setup('open sesame 42');
  let r = await call(env, '/prices'); assert.equal(r.status, 200); assert.deepEqual(r.json.prices, {}); assert.equal(r.headers.get('Access-Control-Allow-Origin'), '*');
  assert.equal((await call(env, '/save', { password: 'nope', changes: [{ key: 'modules', price: 1 }] })).status, 401);
  assert.equal((await call(env, '/save', { changes: [{ key: 'modules', price: 1 }] })).status, 401);
  assert.deepEqual((await call(env, '/prices')).json.prices, {}, 'a refused save changes nothing');
  assert.equal((await call(env, '/check', { password: 'open sesame 42' })).status, 200);
  r = await call(env, '/save', { password: 'open sesame 42', changes: [{ key: 'sideRail', price: '0.30' }, { key: 'mainRail10', price: 85.5 }] });
  assert.equal(r.status, 200); assert.equal(r.json.prices.sideRail.price, 0.3); assert.equal(r.json.log.length, 2);
  r = await call(env, '/save', { password: 'open sesame 42', changes: [{ key: 'mainRail10', price: null }, { key: 'sideRail', price: 0.3 }] });
  assert.deepEqual(Object.keys(r.json.prices), ['sideRail']);
  /* this list prices manufactured parts only: a module or other equipment price is refused, and clearing an old one is allowed */
  for (const key of ['modules', 'cost.modules']) { const x = await call(env, '/save', { password: 'open sesame 42', changes: [{ key, price: 0.3 }] }); assert.equal(x.status, 400); assert.match(x.json.error, /equipment price file/); }
  assert.equal((await call(env, '/save', { password: 'open sesame 42', changes: [{ key: 'modules', price: null }] })).status, 200); assert.equal(r.json.log.length, 3, 'an unchanged price is not logged');
  assert.deepEqual([r.json.log[0].from, r.json.log[0].to], [85.5, null]);
  assert.ok(!JSON.stringify([...env.PRICES.m.entries()]).includes('open sesame'), 'the password is not stored');
});

test('price service: bad input, other websites and unknown paths are refused', async () => {
  const env = await setup('open sesame 42'), pw = 'open sesame 42';
  for (const changes of [[], null, [{ key: 'bad key!', price: 1 }], [{ key: 'modules', price: -1 }], [{ key: 'modules', price: 'abc' }], [{ key: 'modules', price: 1e9 }], [{ price: 1 }]])
    assert.equal((await call(env, '/save', { password: pw, changes })).status, 400, JSON.stringify(changes));
  assert.equal((await call(env, '/save', { password: pw, changes: [{ key: 'sideRail', price: 1 }] }, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await call(env, '/save', { password: pw, changes: [{ key: 'modules', price: 1 }] }, { origin: 'http://localhost:8931' })).status, 403, 'local pages only when switched on');
  assert.equal((await call(Object.assign(env, { ALLOW_LOCAL: '1' }), '/check', { password: pw }, { origin: 'http://127.0.0.1:8931' })).status, 200);
  assert.equal((await call(env, '/nothing', { password: pw })).status, 404);
  assert.equal((await call(env, '/prices', null, { method: 'OPTIONS' })).status, 204);
  assert.equal((await call(await setup(null), '/check', { password: pw })).status, 503);
});

test('price service: wrong guesses run out, per address; password change', async () => {
  const env = await setup('open sesame 42');
  let last; for (let i = 0; i < 8; i++) last = await call(env, '/check', { password: 'guess' + i });
  assert.equal(last.status, 401); assert.equal(last.json.left, 0);
  assert.equal((await call(env, '/check', { password: 'open sesame 42' })).status, 429, 'even the right password waits');
  assert.equal((await call(env, '/check', { password: 'open sesame 42' }, { ip: '2.2.2.2' })).status, 200, 'another address is not blocked');
  assert.equal((await call(env, '/password', { password: 'open sesame 42', newPassword: 'short' }, { ip: '2.2.2.2' })).status, 400);
  assert.equal((await call(env, '/password', { password: 'open sesame 42', newPassword: 'new pass 9000' }, { ip: '2.2.2.2' })).status, 200);
  assert.equal((await call(env, '/check', { password: 'open sesame 42' }, { ip: '3.3.3.3' })).status, 401);
  assert.equal((await call(env, '/check', { password: 'new pass 9000' }, { ip: '3.3.3.3' })).status, 200, 'a right answer clears the count');
});

const quote = o => Object.assign({ name: 'Pat Example', company: 'Example Solar', email: 'pat@example.com', phone: '555-0100', timeline: '1-3 months', message: 'Call me',
  project: 'North field', system_kw_dc: 99.4, modules: 200, sections: 20, rows: 4, posts: 24, design_link: 'https://semsus.com/configurator.html#d=abc',
  list_price_total: 12345.67, list_price_complete: true, bom: [{ item: 'Main rail', part_number: 'A10', qty: 40, unit: 'ea', unit_price: 12.5, total: 500, status: '' }] }, o || {});

test('quote requests: a visitor leaves one, only the password reads it', async () => {
  const env = await setup('open sesame 42'), pw = 'open sesame 42';
  let r = await call(env, '/quote', quote()); assert.equal(r.status, 200); assert.match(r.json.id, /^\d{13}-[0-9a-f]{6}$/); const id = r.json.id;
  assert.equal((await call(env, '/quotes', {})).status, 401, 'no password, no list');
  assert.equal((await call(env, '/quotes', { password: 'wrong' })).status, 401);
  assert.equal((await call(env, '/quote/get', { password: 'wrong', id: id })).status, 401);
  assert.equal((await call(env, '/quote', quote(), { method: 'GET' })).status, 200, 'still a POST when a body is sent');
  assert.equal((await call(env, '/quotes')).status, 404, 'the list cannot be read with a plain GET');
  r = await call(env, '/quotes', { password: pw }); assert.equal(r.status, 200); assert.equal(r.json.quotes.length, 2);
  const row = r.json.quotes.find(q => q.id === id); assert.deepEqual([row.name, row.company, row.kw, row.total, row.status, row.project], ['Pat Example', 'Example Solar', 99.4, 12345.67, 'new', 'North field']);
  r = await call(env, '/quote/get', { password: pw, id: id }); assert.equal(r.json.email, 'pat@example.com'); assert.equal(r.json.bom[0].total, 500); assert.equal(r.json.design_link, 'https://semsus.com/configurator.html#d=abc');
  r = await call(env, '/quote/status', { password: pw, id: id, status: 'done' }); assert.equal(r.json.status, 'done');
  assert.equal((await call(env, '/quotes', { password: pw })).json.quotes.find(q => q.id === id).status, 'done');
  assert.equal((await call(env, '/quote/status', { password: pw, id: id, status: 'shipped' })).status, 400);
  assert.equal((await call(env, '/quote/delete', { password: pw, id: id })).status, 200);
  assert.equal((await call(env, '/quote/get', { password: pw, id: id })).status, 404);
  assert.equal((await call(env, '/quote/get', { password: pw, id: '../admin' })).status, 400, 'an id cannot reach other records');
  assert.equal((await call(env, '/quote/get', { password: pw, id: 'admin' })).status, 400);
  assert.equal((await call(env, '/prices')).status, 200); assert.ok(!JSON.stringify((await call(env, '/prices')).json).includes('pat@example.com'), 'requests never appear in the public price list');
});

test('quote requests: newest first, and the limits hold', async () => {
  const env = await setup('open sesame 42'), pw = 'open sesame 42', from = ip => ({ ip: ip });
  const realNow = Date.now; let t = realNow();
  try {
    Date.now = () => t; await call(env, '/quote', quote({ name: 'First' }), from('1.1.1.9')); t += 5000; await call(env, '/quote', quote({ name: 'Second' }), from('1.1.1.2'));
  } finally { Date.now = realNow; }
  assert.deepEqual((await call(env, '/quotes', { password: pw })).json.quotes.map(q => q.name), ['Second', 'First']);
  /* six an hour from one address */
  for (let i = 0; i < 6; i++) assert.equal((await call(env, '/quote', quote(), from('2.2.2.2'))).status, 200);
  assert.equal((await call(env, '/quote', quote(), from('2.2.2.2'))).status, 429);
  assert.equal((await call(env, '/quote', quote(), from('2.2.2.3'))).status, 200, 'another address is not held back');
  /* bad input */
  assert.equal((await call(env, '/quote', quote({ email: 'not-an-email' }), from('3.3.3.3'))).status, 400);
  assert.equal((await call(env, '/quote', quote({ name: '' }), from('3.3.3.3'))).status, 400);
  assert.equal((await call(env, '/quote', quote({ message: 'x'.repeat(70000) }), from('3.3.3.3'))).status, 413);
  assert.equal((await call(env, '/quote', quote(), Object.assign(from('3.3.3.3'), { origin: 'https://evil.example' }))).status, 403, 'other websites cannot post');
  /* the inbox has a ceiling */
  for (let i = 0; i < 400; i++) await env.PRICES.put('quote:9' + String(i).padStart(12, '0') + '-aaaaaa', '{}', { metadata: {} });
  assert.equal((await call(env, '/quote', quote(), from('4.4.4.4'))).status, 507);
  const l = await call(env, '/quotes', { password: pw }); assert.equal(l.json.quotes.length, 200); assert.equal(l.json.more, true);
  assert.ok((await call(env, '/quotes', { password: pw, cursor: l.json.cursor })).json.quotes.length > 0);
});

test('quote requests: what is stored is trimmed and safe', () => {
  const q = cleanQuote(quote({ name: ' Pat\u0000 ', message: 'm'.repeat(5000), design_link: 'javascript:alert(1)', extra: { deep: 1 }, list_price_total: 'abc', modules: '12',
    bom: Array.from({ length: 200 }, () => ({ item: 'i'.repeat(500), qty: '3', unit_price: {}, total: true })) }));
  assert.equal(q.name, 'Pat'); assert.equal(q.message.length, 2000); assert.equal(q.design_link, '', 'only links back to the SEMS website are kept');
  assert.equal(q.extra, undefined); assert.equal(q.list_price_total, null); assert.equal(q.modules, 12);
  assert.equal(q.bom.length, 80); assert.equal(q.bom[0].item.length, 160); assert.equal(q.bom[0].qty, 3); assert.equal(q.bom[0].unit_price, null); assert.equal(q.bom[0].total, null);
  assert.equal(cleanQuote(quote({ design_link: 'https://semsus.com.evil.example/x' })).design_link, '');
  assert.equal(cleanQuote(quote({ design_link: 'http://127.0.0.1:8933/configurator.html#d=x' })).design_link, '');
  assert.equal(cleanQuote(quote({ design_link: 'http://127.0.0.1:8933/configurator.html#d=x' }), true).design_link, 'http://127.0.0.1:8933/configurator.html#d=x');
  assert.equal(cleanQuote(null), null); assert.equal(cleanQuote([]), null); assert.equal(cleanQuote(quote({ email: 'a@b' })), null);
});

test('sign-offs: anyone reads them, only the password records or withdraws', async () => {
  const env = await setup('open sesame 42'), pw = 'open sesame 42', fp = '0123456789abcdef';
  let r = await call(env, '/signoff'); assert.equal(r.status, 200); assert.deepEqual(r.json.entries, {}); assert.equal(r.headers.get('Access-Control-Allow-Origin'), '*');
  const ok = { password: pw, id: 'asce7-kz', by: 'A. Engineer', license: 'PE 12345 PA', note: 'Checked against Table 26.10-1', fingerprint: fp };
  assert.equal((await call(env, '/signoff', Object.assign({}, ok, { password: 'wrong' }))).status, 401);
  assert.equal((await call(env, '/signoff', Object.assign({}, ok, { password: undefined }))).status, 401);
  assert.deepEqual((await call(env, '/signoff')).json.entries, {}, 'a refused sign-off records nothing');
  assert.equal((await call(env, '/signoff', ok, { origin: 'https://evil.example' })).status, 403);
  for (const bad of [{ by: '' }, { by: 'A' }, { license: '' }, { fingerprint: 'xyz' }, { fingerprint: undefined }, { id: '../admin' }, { id: 'Bad Id' }, { id: 5 }])
    assert.equal((await call(env, '/signoff', Object.assign({}, ok, bad))).status, 400, JSON.stringify(bad));
  r = await call(env, '/signoff', ok); assert.equal(r.status, 200);
  assert.deepEqual([r.json.entries['asce7-kz'].by, r.json.entries['asce7-kz'].license, r.json.entries['asce7-kz'].fingerprint], ['A. Engineer', 'PE 12345 PA', fp]);
  assert.match(r.json.entries['asce7-kz'].at, /^\d{4}-\d\d-\d\dT/); assert.equal(r.json.log[0].action, 'verified');
  r = await call(env, '/signoff', Object.assign({}, ok, { by: 'B. Engineer' + 'x'.repeat(300), note: 'n'.repeat(900) }));
  assert.equal(r.json.entries['asce7-kz'].by.length, 120); assert.equal(r.json.entries['asce7-kz'].note.length, 500); assert.equal(Object.keys(r.json.entries).length, 1);
  assert.equal((await call(env, '/signoff/withdraw', { password: 'wrong', id: 'asce7-kz' })).status, 401);
  r = await call(env, '/signoff/withdraw', { password: pw, id: 'asce7-kz' }); assert.deepEqual(r.json.entries, {}); assert.equal(r.json.log[0].action, 'withdrawn'); assert.equal(r.json.log.length, 3);
  assert.equal((await call(env, '/signoff/withdraw', { password: pw, id: 'asce7-kz' })).status, 200, 'withdrawing twice is harmless');
  assert.deepEqual((await call(env, '/prices')).json.prices, {}, 'prices are untouched');
  assert.ok(!JSON.stringify([...env.PRICES.m.entries()]).includes('open sesame'));
});
