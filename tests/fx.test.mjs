// T3 — effets : fonctions pures (particules, sons, combo).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLS } from './helpers/load.mjs';

const FX = loadLS(['app/fx.js']).FX;

test('nombre de particules selon intensité et type', () => {
  for (const t of FX.TYPES) assert.equal(FX.particleCount(t, 0), 0, 'intensité 0 : aucune particule');
  assert.equal(FX.particleCount('none', 1), 6);
  assert.equal(FX.particleCount('none', 2), 6);
  assert.ok(FX.particleCount('stars', 2) > FX.particleCount('stars', 1));
  for (const t of FX.TYPES) for (const i of [0, 1, 2, 9, -1, null]) assert.ok(FX.particleCount(t, i) <= FX.MAX_PARTICLES);
  assert.ok(FX.particleCount('inconnu', 1) > 0, 'type inconnu → bulles');
});

test('paramètres d\'une particule : durée ≤ 0,9 s, valeurs finies, forme selon le type', () => {
  const shapes = { bubbles: 'circle', sparks: 'spark', dust: 'shoe', stars: 'star', petals: 'petal', none: 'ring' };
  let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const t of FX.TYPES) for (const inten of [1, 2]) {
    const n = FX.particleCount(t, inten);
    for (let i = 0; i < n; i++) {
      const p = FX.particleParams(t, i, n, inten, rnd);
      assert.equal(p.shape, shapes[t]);
      assert.ok(p.life > 0 && p.life <= 900, 'durée');
      assert.ok(p.size > 0);
      for (const k of ['vx', 'vy', 'gravity', 'spin']) assert.ok(Number.isFinite(p[k]), k);
      assert.ok(['accent', 'good', 'warn', 'text', 'muted'].includes(p.color));
    }
  }
  assert.equal(FX.particleParams('none', 0, 6, 1, () => 0.5).gravity, 0, 'anneau discret sans gravité');
});

test('choix du son selon l\'univers et l\'événement', () => {
  assert.equal(FX.soundFor('tower', 'tick').wave, 'sine');
  assert.equal(FX.soundFor('trail', 'tick').wave, 'triangle');
  assert.equal(FX.soundFor('space', 'tick').wave, 'square');
  assert.equal(FX.soundFor('garden', 'level').notes.length, 4);
  assert.equal(FX.soundFor('???', 'combo').notes.length, 3, 'métaphore inconnue → classique');
  assert.equal(FX.soundFor('tower', 'nimporte').notes.length, 2, 'événement inconnu → coche');
  for (const m of ['classic', 'tower', 'trail', 'space', 'garden']) for (const k of ['tick', 'combo', 'level']) {
    const s = FX.soundFor(m, k); assert.ok(s.vol <= 0.08, 'volume bas'); s.notes.forEach((f) => assert.ok(f > 100 && f < 4000));
  }
});

test('détection de hausse de combo', () => {
  assert.equal(FX.comboFromWhy('Combo ×1,5'), 1.5);
  assert.equal(FX.comboFromWhy('Combo ×2'), 2);
  assert.equal(FX.comboFromWhy('Habitude'), null);
  assert.equal(FX.comboFromWhy(undefined), null);
  assert.ok(FX.comboRise(0, 1.5));
  assert.ok(FX.comboRise(1.5, 2));
  assert.ok(!FX.comboRise(2, 2));
  assert.ok(!FX.comboRise(2, 1.5));
  assert.ok(!FX.comboRise(0, 1), 'combo ×1 : pas de hausse');
  assert.ok(!FX.comboRise(0, null));
});
