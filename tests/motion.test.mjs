// Tâche M — animations : logique pure (chiffres, cascade, animations réduites).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLS } from './helpers/load.mjs';

const MO = loadLS(['app/motion.js']).Motion;

test('cascade : décalages croissants, plafonnés, total < 400 ms', () => {
  assert.equal(MO.staggerDelays(0).length, 0);
  for (const n of [1, 3, 8, 12, 50, 500]) {
    const d = MO.staggerDelays(n);
    assert.equal(d.length, n);
    for (let i = 1; i < n; i++) assert.ok(d[i] >= d[i - 1]);
    assert.ok(Math.max(...d) <= MO.CASCADE.maxDelay);
  }
  assert.ok(MO.cascadeTotal(MO.CASCADE.maxTiles) < 400);
  assert.equal(MO.cascadeTotal(0), 0);
  assert.equal(MO.staggerDelays(-3).length, 0);
});

test('chiffres : interpolation de l\'ancienne à la nouvelle valeur', () => {
  assert.equal(MO.countValue(0, 100, 0, 0), 0);
  assert.equal(MO.countValue(0, 100, 1, 0), 100);
  const mid = MO.countValue(0, 100, 0.5, 0);
  assert.ok(mid > 50 && mid < 100, 'ralentit en fin de course');
  assert.equal(MO.countValue(100, 40, 1, 0), 40);
  assert.ok(MO.countValue(100, 40, 0.3, 0) < 100);
  assert.equal(MO.countValue(0, 1, 0.5, 1) * 10 % 1, 0, 'décimales respectées');
  assert.equal(MO.countValue('x', 5, 1, 0), 5, 'départ invalide → 0');
});

test('décimales et lecture des valeurs', () => {
  assert.equal(MO.decimalsOf('12'), 0);
  assert.equal(MO.decimalsOf('12.5'), 1);
  assert.equal(MO.decimalsOf('3,25'), 2);
  assert.equal(MO.parseNum('3,5'), 3.5);
  assert.equal(MO.parseNum('abc'), null);
  assert.equal(MO.fillValue('1.7'), 1);
  assert.equal(MO.fillValue('-2'), 0);
  assert.equal(MO.fillValue('0.4'), 0.4);
  assert.equal(MO.fillValue(null), null);
});

test('animations réduites ou valeur inchangée : pas de compteur animé', () => {
  assert.equal(MO.shouldAnimateCount(true, 0, 10), false);
  assert.equal(MO.shouldAnimateCount(false, 5, 5), false);
  assert.equal(MO.shouldAnimateCount(false, null, 5), false);
  assert.equal(MO.shouldAnimateCount(false, 0, 5), true);
});

test('pop 3D : images clés bornées de 0 à 1', () => {
  const f = MO.popFrames();
  assert.equal(f[0].offset, 0); assert.equal(f[f.length - 1].offset, 1);
  assert.ok(f.every((k) => typeof k.transform === 'string' && !('width' in k) && !('top' in k)));
});
