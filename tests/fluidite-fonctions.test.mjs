// Tests des améliorations de fluidité, finitions, accueil gamifié, Suivi/Longévité et mini-widget.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadLS, readApp, APP_JS } from './helpers/load.mjs';

const MO = loadLS(['app/motion.js']).Motion;

test('S1 — ROUTE_ORDER aligné sur les 5 onglets réels et transitions directionnelles cohérentes', () => {
  assert.deepEqual(
    ['now', 'suivi', 'path', 'longevity', 'me'].map((r) => MO.ROUTE_ORDER.indexOf(r)),
    [0, 1, 2, 3, 8]
  );
  assert.equal(MO.screenTransition('now', 'suivi').dir, 1);
  assert.equal(MO.screenTransition('suivi', 'path').dir, 1);
  assert.equal(MO.screenTransition('path', 'longevity').dir, 1);
  assert.equal(MO.screenTransition('longevity', 'me').dir, 1);
  assert.equal(MO.screenTransition('me', 'now').dir, -1);
  assert.equal(MO.screenTransition('longevity', 'suivi').dir, -1);
});

test('S1 — xpFloatFrames : transform/opacity uniquement, offsets bornés 0..1', () => {
  const frames = MO.xpFloatFrames();
  assert.ok(Array.isArray(frames) && frames.length >= 3);
  assert.equal(frames[0].offset, 0);
  assert.equal(frames[frames.length - 1].offset, 1);
  for (let i = 1; i < frames.length; i++) assert.ok(frames[i].offset > frames[i - 1].offset);
  frames.forEach((k) => Object.keys(k).forEach((p) => assert.ok(['transform', 'opacity', 'offset'].includes(p))));
});

test('S1 — Service Worker : cache v28, stale-while-revalidate statique et films préservés', () => {
  const sw = readFileSync(join(APP_JS, '..', 'sw.js'), 'utf8');
  assert.match(sw, /const CACHE = 'lifespan-v28'/);
  assert.match(sw, /assets\/film\/repos-camp\.webp/);
  assert.match(sw, /e\.waitUntil\(net\)/);
  assert.ok(sw.indexOf('film(req)') < sw.indexOf('caches.match(req)'));
  assert.ok(existsSync(join(APP_JS, '..', 'assets', 'film', 'repos-camp.webp')));
});

test('S2 — gardes et finitions statiques (openBound, .gpop, observateur fold, cleanup vidéo, burst zoom, coquille Science)', () => {
  assert.match(readApp('app/core.js'), /let openBound = false;[\s\S]*if \(!openBound\)/);
  assert.match(readApp('app/rewards-card.js'), /querySelector\('\.hc, \.gpop, \.pop, \.cb'\)/);
  assert.match(readApp('app/fold.js'), /!v\._foldObs/);
  assert.match(readApp('app/scene-pick.js'), /new MutationObserver\(/);
  assert.match(readApp('app/adventure-ui.js'), /querySelector\('\.tdy-goals, \[data-slot="habits-today"\]'\)/);
  assert.doesNotMatch(readApp('app/view-science.js'), /and are <strong>nothing is counted<\/strong>/);
  assert.match(readApp('app/gamify.js'), /getComputedStyle\(document\.body\)\.zoom/);
});
