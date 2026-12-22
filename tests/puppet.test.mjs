// Monstres vivants : poses pures et calques présents.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
const at = (f) => new URL('../app/' + f, import.meta.url), w = {};
new Function('window', readFileSync(at('js/puppet.js'), 'utf8'))(w);
const P = w.LS.Puppet;

test('chaque monstre vivant a ses trois calques, légers et dans le cache hors ligne', () => {
  Object.values(P.RIGS).forEach((r) => ['fond', 'corps', 'tete'].forEach((k) => { const f = at(r.src + k + '.webp'); assert.ok(existsSync(f), r.src + k); assert.ok(statSync(f).size < 90e3, r.src + k); }));
  assert.ok(readFileSync(at('sw.js'), 'utf8').includes("'./js/puppet.js'")); assert.equal(P.has('constructor'), false);
});

test('au repos la pose est fixe ; une réaction part et revient exactement au repos', () => {
  for (const kind of ['hit', 'poke']) for (const r of [1, 0.5, 0.05]) {
    assert.deepEqual(P.pose(kind, P.DUR[kind], r, 1), P.rest(r)); const near = P.pose(kind, P.DUR[kind] - 0.001, r, 1), end = P.rest(r);
    ['x', 'y', 'hx', 'hy', 'lid', 'jaw'].forEach((k) => assert.ok(Math.abs(near[k] - end[k]) < 0.6, `${kind} ${k} sans saut`));
    for (let t = 0; t < 3.2; t += 0.02) { const p = P.pose(kind, t, r, 1, 1); assert.ok(Object.values(p).every(Number.isFinite)); assert.ok(p.lid >= 0 && p.lid <= 1.01 && p.jaw >= 0 && p.jaw <= 1 && Math.abs(p.hx) < 40 && Math.abs(p.hy) < 60); }
  }
});

test('plus il est affaibli, plus il s’affaisse ; un petit geste le secoue moins', () => {
  assert.ok(P.rest(0.1).hy > P.rest(0.6).hy && P.rest(0.1).lid > P.rest(0.6).lid); assert.ok(P.pose('hit', 0.1, 1, 0.45).hx < P.pose('hit', 0.1, 1, 1).hx);
});
