// Carnet des esprits et Défi du vent (logique pure). Usage : node --test tests/spirits.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLS, makeProfile } from './helpers/load.mjs';

const LS = loadLS(['sources.js', 'model.js', 'engine.js', 'app/spirits.js']);
const L = LS.spiritsLogic, E = LS.engine;
const NOW = new Date('2026-06-30T12:00:00');
const day = (i) => { const d = new Date(NOW); d.setDate(d.getDate() - i); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const found = (p) => L.list(p, NOW).filter((s) => s.found).map((s) => s.id);
const full = () => {
  const days = {}, checkins = {};
  for (let i = 0; i < 60; i++) { days[day(i)] = ['lv:steps', 'm:g:fv', 'm:p:social']; checkins[day(i)] = { sleep: 7, mood: 5 }; }
  return { id: 'p', checkins, quests: [], badges: { first_sim: 'x', scientist: 'x' }, goal: { created: day(30) + 'T12:00:00' }, game: { days } };
};

test('profil vide : 12 esprits, aucun découvert, sans erreur', () => {
  for (const p of [{}, { id: 'a', checkins: {}, quests: [], badges: {}, history: [], xp: 0 }, null]) {
    const l = L.list(p, NOW);
    assert.equal(l.length, 12);
    assert.ok(l.every((s) => !s.found && s.cur === 0 && s.target >= 1 && s.target <= 60));
  }
});

test('chaque esprit est atteignable', () => assert.equal(found(full()).length, 12));

test('quêtes personnelles : mouvement, sommeil, liens et calme reconnus', () => {
  const q = (dom, title) => ({ dom, title, kind: 'check', log: { [day(1)]: 1, [day(2)]: 1, [day(3)]: 1 } });
  const a = L.activity({ quests: [q('move', 'x'), q('sleep', 'y'), q('mind', 'Appeler un proche'), q('mind', 'Méditer'), q('food', 'z')] }, NOW);
  assert.deepEqual([a.move.size, a.sleep.size, a.links.size, a.calm.size, a.food.size], [3, 3, 3, 3, 3]);
});

test('les valeurs de santé ne comptent pas, les champs automatiques non plus', () => {
  const p = (c) => ({ checkins: { [day(1)]: c } });
  assert.deepEqual(found(p({ sleep: 3, stress: 10 })), found(p({ sleep: 8, stress: 0 })));
  assert.equal(L.activity(p({ steps: 9000, auto: ['steps'] }), NOW).all.size, 0);
});

test('profil abîmé toléré', () => {
  const bad = { id: 7, checkins: 'x', quests: { a: 1 }, badges: null, goal: 'oui', game: { days: { [day(1)]: 'lv', oops: [null, 3] }, missions: { custom: 'n' }, spiritsSeen: 'brise', defi: 4 } };
  assert.equal(L.list(bad, NOW).length, 12);
  assert.equal(L.list({ quests: [null, 3], checkins: { [day(1)]: null }, game: 'x' }, NOW).length, 12);
  assert.ok(L.claim(bad, '2026-06-29'));
});

test('découvertes annoncées une seule fois, et gardées', () => {
  const p = full();
  const a = L.discover(p, NOW);
  assert.ok(a.first && a.fresh.length === 12);
  assert.equal(L.discover(p, NOW).fresh.length, 0);
  p.game.days = {}; p.checkins = {};
  assert.equal(found(p).length, 12);
  const n = {};
  assert.equal(L.discover(n, NOW).fresh.length, 0);
  n.badges = { first_sim: 'x' };
  const b = L.discover(n, NOW);
  assert.ok(!b.first);
  assert.deepEqual(Array.from(b.fresh, (s) => s.id), ['nuage']);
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
