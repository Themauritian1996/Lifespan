// Carnet de route et Défi du vent (logique pure). Usage : node --test tests/spirits.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLS, makeProfile } from './helpers/load.mjs';

const LS = loadLS(['sources.js', 'model.js', 'engine.js', 'scenes.js', 'app/spirits.js']);
const L = LS.spiritsLogic, E = LS.engine;
const NOW = new Date('2026-06-30T12:00:00');

test('carnet de route : 16 gestes, comptes lus dans sceneLog, valeurs abîmées tolérées', () => {
  for (const p of [null, {}, { game: 'x' }, { game: { sceneLog: [1] } }, { game: { sceneLog: { marche: 'oui', eau: -2, constructor: 5 } } }]) { const l = L.lived(p); assert.equal(l.length, 16); assert.ok(l.every((s) => s.n === 0 && s.name)); }
  const l = L.lived({ game: { sceneLog: { marche: 3, sommeil: 1.9 } } }); assert.equal(l.find((s) => s.id === 'marche').n, 3); assert.equal(l.find((s) => s.id === 'sommeil').n, 1);
});

const PROFILES = [
  { smoke: 'current', cpd: 15, mvpa: 20, steps: 3500, sleep: 6, fv: 1, alcohol: 14, bmi: 31 },
  { sex: 'F', age: 70, mvpa: 40, sleep: 6, stress: 7 },
  { age: 25, mvpa: 100 }
];
// même calcul que view-sim.js
const gainOf = (p, ids) => {
  const c = E.evaluate(p);
  return E.evaluate(E.applyLevers(p, ids), { ref: p, skipOpt: false, refRiskGap: c.riskAge - c.age }).haleTotal - c.haleTotal;
};

test('défi déterministe et réalisable avec au plus K changements', () => {
  const ks = new Set();
  for (const spec of PROFILES) {
    const p = makeProfile(LS, spec), lev = E.levers(p);
    for (let w = 0; w < 6; w++) {
      const now = new Date(NOW.getTime() + w * 7 * 864e5);
      const d = L.defi({ id: 'abc' }, p, lev, E, now);
      assert.deepEqual(d, L.defi({ id: 'abc' }, p, lev, E, now));
      assert.ok(d, 'défi attendu');
      ks.add(d.k);
      assert.ok(d.combo.length === d.k && d.k <= 3);
      assert.ok(L.isWin(d, gainOf(p, d.combo), d.k), `cible ${d.target}, obtenu ${gainOf(p, d.combo)}`);
      assert.ok(!L.isWin(d, 99, d.k + 1) && !L.isWin(d, 99, 0));
    }
  }
  assert.ok(ks.has(2) && ks.has(3));
});

test('aucun gain réaliste : pas de défi', () => {
  const p = makeProfile(LS, {});
  assert.equal(L.defi({ id: 'a' }, p, { list: [] }, E, NOW), null);
});

test('XP versé une seule fois par semaine, 8 semaines gardées', () => {
  const p = {};
  assert.ok(L.claim(p, '2026-06-29'));
  assert.ok(!L.claim(p, '2026-06-29'));
  for (let i = 10; i < 22; i++) L.claim(p, '2026-07-' + i);
  assert.equal(Object.keys(p.game.defi).length, 8);
});
