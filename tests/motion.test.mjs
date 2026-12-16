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


test('A1 — squash & stretch, coffre et flamme : transform/opacity uniquement, offsets 0..1', () => {
  for (const fn of [MO.squashFrames, MO.cascadeFrames, MO.chestShakeFrames, MO.chestOpenFrames, MO.flameFrames]) {
    const frames = fn();
    assert.ok(Array.isArray(frames) && frames.length >= 3);
    assert.equal(frames[0].offset, 0);
    assert.equal(frames[frames.length - 1].offset, 1);
    for (let i = 1; i < frames.length; i++) assert.ok(frames[i].offset > frames[i - 1].offset);
    for (const k of frames) {
      for (const prop of Object.keys(k)) {
        assert.ok(['transform', 'opacity', 'offset'].includes(prop), 'propriété interdite : ' + prop);
      }
      assert.ok(!/blur\(/i.test(k.transform || ''), 'aucun flou');
    }
  }
});

test('A1 — changement d\'écran : court (< 250 ms), net et sans flou', () => {
  assert.ok(MO.SCREEN_MS >= 120 && MO.SCREEN_MS < 250);
  assert.equal(MO.screenTransition(null, 'now').animate, false);
  assert.equal(MO.screenTransition('now', 'now').animate, false);
  const fwd = MO.screenTransition('now', 'quests');
  assert.equal(fwd.animate, true);
  assert.equal(fwd.dir, 1);
  assert.ok(fwd.duration < 250 && fwd.duration >= 120);
  assert.ok(fwd.frames.every((k) => !('filter' in k) && !/blur/i.test(k.transform || '')));
  const back = MO.screenTransition('quests', 'now');
  assert.equal(back.animate, true);
  assert.equal(back.dir, -1);
});

test('A1 — cartes : inclinaison 3D réservée au bureau (souris + hover fin, jamais réduit)', () => {
  assert.equal(MO.shouldTiltCard(false, 'mouse', true), true);
  assert.equal(MO.shouldTiltCard(false, 'touch', true), false);
  assert.equal(MO.shouldTiltCard(false, 'pen', true), false);
  assert.equal(MO.shouldTiltCard(false, 'mouse', false), false);
  assert.equal(MO.shouldTiltCard(true, 'mouse', true), false);
  const t = MO.cardTilt(0.5, -0.5, 4);
  assert.ok(t.rx > 0 && t.ry > 0);
  assert.match(t.transform, /^perspective\(900px\) rotateX\([^)]+\) rotateY\([^)]+\) translate3d\(/);
});

test('A1 — compteur de pièces qui roule et détection de jour de série gagné', () => {
  const up = MO.coinRollDigits(8, 23);
  assert.equal(up.dir, 1);
  assert.equal(up.columns.length, 2);
  assert.equal(up.columns[0].steps[up.columns[0].steps.length - 1], '2');
  assert.equal(up.columns[1].steps[up.columns[1].steps.length - 1], '3');
  const down = MO.coinRollDigits(50, 35);
  assert.equal(down.dir, -1);
  assert.equal(down.columns[1].steps[0], '5');
  assert.equal(MO.streakGained(0, 1), true);
  assert.equal(MO.streakGained(4, 5), true);
  assert.equal(MO.streakGained(5, 5), false);
  assert.equal(MO.streakGained(5, 3), false);
  assert.equal(MO.streakGained(null, 2), false);
});

test('A1 — motion.css : pointer-events: none sur les effets et arrêt en mouvement réduit', async () => {
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { APP_JS } = await import('./helpers/load.mjs');
  const css = readFileSync(join(APP_JS, '..', 'css', 'motion.css'), 'utf8');
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /:root\[data-motion='reduce'\]/);
  for (const cls of ['.mo-ripple', '.mo-bar-sheen', '.mo-flame']) {
    const idx = css.indexOf(cls);
    assert.ok(idx >= 0, cls + ' présent');
    const block = css.slice(idx, css.indexOf('}', idx));
    assert.match(block, /pointer-events:\s*none/, cls + ' pointer-events: none');
  }
});
