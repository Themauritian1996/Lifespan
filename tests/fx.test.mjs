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


test('A1 — étoiles et pièces à la coche de mission, confettis de montée de niveau (durée ≤ 600 ms)', () => {
  assert.equal(FX.missionParticles(0).length, 0);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const mp = FX.missionParticles(2, rnd);
  assert.ok(mp.length >= 14);
  assert.ok(mp.some((p) => p.shape === 'star'));
  assert.ok(mp.some((p) => p.shape === 'coin' && p.color === 'warn'));
  for (const p of mp) {
    assert.ok(p.life >= 120 && p.life <= 600, 'durée mission : ' + p.life);
    assert.ok(p.vy < 0, 'jaillissement vers le haut');
  }
  const cf = FX.confettiParticles(28, rnd);
  assert.equal(cf.length, 28);
  for (const c of cf) {
    assert.equal(c.shape, 'confetti');
    assert.ok(c.life >= 120 && c.life <= 600, 'durée confetti : ' + c.life);
  }
});

test('A1 — vol d\'XP en arc : courbe au-dessus de la ligne droite, transform/opacity uniquement', () => {
  const from = { x: 60, y: 420 }, to = { x: 260, y: 180 };
  const p0 = FX.xpArcPoint(from, to, 0, 70);
  const pm = FX.xpArcPoint(from, to, 0.5, 70);
  const p1 = FX.xpArcPoint(from, to, 1, 70);
  assert.equal(Math.round(p0.x), from.x);
  assert.equal(Math.round(p0.y), from.y);
  assert.equal(Math.round(p1.x), to.x);
  assert.equal(Math.round(p1.y), to.y);
  assert.ok(pm.y < (from.y + to.y) / 2, 'sommet de l\'arc plus haut que le segment direct');
  const frames = FX.xpArcFrames(from, to, 70, 8);
  assert.equal(frames.length, 9);
  assert.equal(frames[0].offset, 0);
  assert.equal(frames[frames.length - 1].offset, 1);
  for (const f of frames) {
    for (const k of Object.keys(f)) assert.ok(['transform', 'opacity', 'offset'].includes(k), k);
  }
});

test('A1 — son de coffre et fx.css non bloquant (pointer-events: none, aucun calque plein écran)', async () => {
  const s = FX.soundFor('classic', 'chest');
  assert.equal(s.notes.length, 3);
  assert.ok(s.vol <= 0.08);
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { APP_JS } = await import('./helpers/load.mjs');
  const css = readFileSync(join(APP_JS, '..', 'css', 'fx.css'), 'utf8');
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /:root\[data-motion='reduce'\]/);
  for (const cls of ['.fx-canvas', '.fx-xp-orb', '.fx-float', '.fx-combo', '.fx-level', '.fx-chest-burst']) {
    const idx = css.indexOf(cls + ' {');
    assert.ok(idx >= 0, cls + ' défini');
    const block = css.slice(idx, css.indexOf('}', idx));
    assert.match(block, /pointer-events:\s*none/, cls + ' pointer-events: none');
  }
  const lvlBlock = css.slice(css.indexOf('.fx-level {'), css.indexOf('}', css.indexOf('.fx-level {')));
  assert.doesNotMatch(lvlBlock, /inset:\s*0/, 'la bannière niveau ne couvre pas tout l\'écran');
});
