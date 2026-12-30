import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
test('films : gardés après la première lecture, puis servis par morceaux sans réseau', async () => {
  const store = new Map(), H = {}, body = new Uint8Array(1000).map((_, i) => i % 251); let net = 0;
  const cache = { match: async (u) => (store.has(u) ? store.get(u).clone() : undefined), put: async (u, r) => { store.set(u, r); } };
  const c = { self: { addEventListener: (k, f) => { H[k] = f; }, location: { origin: 'https://x' } }, caches: { open: async () => cache, match: async () => undefined }, Request, Response, URL,
    fetch: async (q) => { net++; return typeof q !== 'string' && q.headers.get('range') ? new Response(body.slice(0, 100), { status: 206 }) : new Response(body, { status: 200, headers: { 'Content-Type': 'video/mp4' } }); } };
  vm.runInNewContext(readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8'), c);
  const ask = (range) => { let p; H.fetch({ request: new Request('https://x/assets/film/a.mp4', { headers: range ? { range } : {} }), respondWith: (x) => { p = x; } }); return p; };
  assert.equal((await ask('bytes=0-')).status, 206); await new Promise((r) => setTimeout(r, 30)); assert.equal(store.size, 1);
  const n = net, r = await ask('bytes=100-199');
  assert.equal(r.status, 206); assert.equal(r.headers.get('content-range'), 'bytes 100-199/1000'); assert.equal((await r.arrayBuffer()).byteLength, 100);
  assert.equal((await ask()).status, 200); assert.equal(net, n, 'plus aucun appel réseau');
});

test('films : un film precache reste disponible hors ligne avant sa premiere lecture', async () => {
  const H = {}, url = 'https://x/assets/film/a.mp4';
  const body = new Uint8Array(1000).map((_, i) => i % 251);
  const general = new Map([[url, new Response(body, { status: 200, headers: { 'Content-Type': 'video/mp4' } })]]);
  const films = new Map(); let net = 0;
  const cacheFor = (store) => ({
    match: async (u) => { const r = store.get(typeof u === 'string' ? u : u.url); return r ? r.clone() : undefined; },
    put: async (u, r) => { store.set(typeof u === 'string' ? u : u.url, r.clone()); }
  });
  const c = {
    self: { addEventListener: (k, f) => { H[k] = f; }, location: { origin: 'https://x' } },
    caches: {
      open: async (name) => name === 'lifespan-films-3' ? cacheFor(films) : cacheFor(general),
      match: async (u) => { for (const store of [films, general]) { const r = store.get(typeof u === 'string' ? u : u.url); if (r) return r.clone(); } return undefined; }
    },
    Request, Response, URL,
    fetch: async () => { net++; throw new Error('offline'); }
  };
  vm.runInNewContext(readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8'), c);
  const ask = (range) => { let p; H.fetch({ request: new Request(url, { headers: range ? { range } : {} }), respondWith: (x) => { p = x; } }); return p; };
  const partial = await ask('bytes=100-199');
  assert.equal(partial.status, 206);
  assert.equal(partial.headers.get('content-range'), 'bytes 100-199/1000');
  assert.equal((await partial.arrayBuffer()).byteLength, 100);
  assert.equal(films.has(url), true, 'le precache general est recopie dans le cache persistant des films');
  assert.equal((await ask()).status, 200);
  assert.equal(net, 0, 'aucun acces reseau quand le precache general contient le film');
});
