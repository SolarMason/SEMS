/* The price service, run directly with an in-memory store. */
import test from 'node:test';
import assert from 'node:assert';
import worker, { makeHash } from '../worker/prices-worker.mjs';

function store() { const m = new Map(); return { m, async get(k, t) { const v = m.get(k); return v == null ? null : (t === 'json' ? JSON.parse(v) : v); }, async put(k, v) { m.set(k, v); }, async delete(k) { m.delete(k); } }; }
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
  r = await call(env, '/save', { password: 'open sesame 42', changes: [{ key: 'modules', price: '0.30' }, { key: 'mainRail10', price: 85.5 }] });
  assert.equal(r.status, 200); assert.equal(r.json.prices.modules.price, 0.3); assert.equal(r.json.log.length, 2);
  r = await call(env, '/save', { password: 'open sesame 42', changes: [{ key: 'mainRail10', price: null }, { key: 'modules', price: 0.3 }] });
  assert.deepEqual(Object.keys(r.json.prices), ['modules']); assert.equal(r.json.log.length, 3, 'an unchanged price is not logged');
  assert.deepEqual([r.json.log[0].from, r.json.log[0].to], [85.5, null]);
  assert.ok(!JSON.stringify([...env.PRICES.m.entries()]).includes('open sesame'), 'the password is not stored');
});

test('price service: bad input, other websites and unknown paths are refused', async () => {
  const env = await setup('open sesame 42'), pw = 'open sesame 42';
  for (const changes of [[], null, [{ key: 'bad key!', price: 1 }], [{ key: 'modules', price: -1 }], [{ key: 'modules', price: 'abc' }], [{ key: 'modules', price: 1e9 }], [{ price: 1 }]])
    assert.equal((await call(env, '/save', { password: pw, changes })).status, 400, JSON.stringify(changes));
  assert.equal((await call(env, '/save', { password: pw, changes: [{ key: 'modules', price: 1 }] }, { origin: 'https://evil.example' })).status, 403);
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
