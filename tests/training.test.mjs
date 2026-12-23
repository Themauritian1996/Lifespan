// Entraînement en détail : équivalences, idée de VO2max, test de marche.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLS } from './helpers/load.mjs';

const LS = loadLS(['sources.js', 'model.js', 'engine.js', 'app/training.js']), T = LS.training;

test('1 minute vigoureuse vaut 2 minutes modérées, aller et retour', () => {
  assert.equal(T.mvpaOf(100, 50), 200); assert.equal(T.modOf(200, 50), 100); assert.equal(T.modOf(60, 50), 0); assert.equal(T.mvpaOf('', null), 0);
});
test('idée de VO2max (Jurca 2005) : valeurs plausibles, seulement de 20 à 70 ans et avec un pouls', () => {
  const p = { _age: 40, sex: 'M', height: 177, weight: 81.5, rhr: 60, mvpa: 200 };
  const g = T.vo2Guess(p); assert.ok(g.v >= 40 && g.v <= 52 && g.err === 5, JSON.stringify(g));
  assert.ok(T.vo2Guess({ ...p, sex: 'F' }).v < g.v && T.vo2Guess({ ...p, mvpa: 0 }).v < g.v);
  assert.equal(T.vo2Guess({ ...p, rhr: null }), null); assert.equal(T.vo2Guess({ ...p, _age: 75 }), null);
});
test('test de marche (Kline 1987) : plus vite et plus calme = meilleure forme ; refuse hors limites', () => {
  const p = { _age: 45, sex: 'F', weight: 65 }, a = T.vo2Walk(p, 15, 130);
  assert.ok(a > 25 && a < 42, String(a)); assert.ok(T.vo2Walk(p, 13, 130) > a && T.vo2Walk(p, 15, 110) > a);
  assert.equal(T.vo2Walk({ ...p, _age: 25 }, 15, 130), null); assert.equal(T.vo2Walk(p, 5, 130), null); assert.equal(T.vo2Walk(p, 15, 20), null);
});
test('l\'idée de VO2max n\'entre jamais dans le calcul', () => {
  const src = LS.engine.domains.toString() + LS.engine.core.toString(); assert.ok(!/vo2Guess/.test(src));
});
