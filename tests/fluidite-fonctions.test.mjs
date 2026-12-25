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

test('S1 — Service Worker : cache v29, stale-while-revalidate statique et films préservés', () => {
  const sw = readFileSync(join(APP_JS, '..', 'sw.js'), 'utf8');
  assert.match(sw, /const CACHE = 'lifespan-v29'/);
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

test('S4 — saisie étendue (active/mood/stress), invalidEntry, repos/camp, bouton 2 min et Mode repos', () => {
  const TL = loadLS(['app/view-today.js']).todayLogic;
  const r = TL.mergeEntry({ steps: 100 }, { steps: '5000', sleep: '7,5', active: '45', mood: '8', stress: '3' });
  assert.deepEqual(JSON.parse(JSON.stringify(r)), { rec: { steps: 5000, sleep: 7.5, active: 45, mood: 8, stress: 3, quests: [] }, changed: 5 });
  assert.deepEqual(JSON.parse(JSON.stringify(TL.invalidEntry({ steps: '60000', sleep: '15', active: '-1', mood: '11', stress: '2' }))), ['steps', 'sleep', 'active', 'mood']);
  assert.deepEqual(JSON.parse(JSON.stringify(TL.invalidEntry({ steps: '', sleep: '7', active: '30', mood: '5', stress: '4' }))), []);
  const src = readApp('app/view-today.js');
  assert.match(src, /st\.mode === 'rest' \? \['repos\/camp'\]/);
  assert.match(src, /data-mini=/);
  assert.match(src, /data-t="rest"/);
  assert.match(src, /APP\.coach\.shrink/);
});

test('S5 — Suivi flexible, progrès historique Longévité et levier → but (Longévité + Simulateur)', () => {
  const LL = loadLS(['sources.js', 'model.js', 'engine.js', 'app/view-long.js']).longLogic;
  assert.equal(LL.goalForVar('steps'), 'move');
  assert.equal(LL.goalForVar('sleep'), 'sleep');
  assert.equal(LL.goalForVar('smoke'), 'smoke');
  assert.equal(LL.goalForVar('fv'), 'food');
  assert.equal(LL.goalForVar('meditation'), 'stress');
  assert.equal(LL.goalForVar('social'), 'social');
  assert.equal(LL.goalForVar('unknown_var'), 'long');
  const LSeng = loadLS(['sources.js', 'model.js', 'engine.js', 'app/view-long.js']);
  const base = LSeng.defaultValues();
  assert.equal(LSeng.longLogic.historyProgress({ sex: 'M', birth: '1986-01-01', height: 178, country: 'FR', values: base, history: [{ date: '2026-01-01', values: base }] }), null);
  const improved = Object.assign({}, base, { smoke: 'never', mvpa: 210, fv: 6 });
  const worse = Object.assign({}, base, { smoke: 'current', cpd: 20, mvpa: 0, fv: 1 });
  const hp = LSeng.longLogic.historyProgress({ sex: 'M', birth: '1986-01-01', height: 178, country: 'FR', values: improved, history: [{ date: '2026-01-01', values: worse }, { date: '2026-06-01', values: improved }] });
  assert.ok(hp && hp.snapshots === 2 && hp.dLE > 0 && hp.dHALE > 0);
  const sv = readApp('app/view-suivi.js');
  assert.match(sv, /data-unfill=/);
  assert.match(sv, /data-grade="2"/);
  assert.match(sv, /data-grade="1"/);
  assert.match(readApp('app/view-sim.js'), /id="sim-to-hunt"/);
});

test('S6 — mini-widget PWA (#widget), raccourci manifeste et badge série Android (lw_streak)', () => {
  assert.match(readApp('app/core.js'), /\{ id: 'widget', parent: 'now' \}/);
  const html = readFileSync(join(APP_JS, '..', 'index.html'), 'utf8');
  assert.match(html, /css\/widget\.css/);
  assert.match(html, /js\/i18n\/en-widget\.js/);
  assert.match(html, /js\/app\/view-widget\.js/);
  const sw = readFileSync(join(APP_JS, '..', 'sw.js'), 'utf8');
  assert.match(sw, /\.\/css\/widget\.css/);
  assert.match(sw, /\.\/js\/i18n\/en-widget\.js/);
  assert.match(sw, /\.\/js\/app\/view-widget\.js/);
  const manifest = JSON.parse(readFileSync(join(APP_JS, '..', 'manifest.webmanifest'), 'utf8'));
  assert.ok(manifest.shortcuts.some((s) => s.url === './#widget'));
  const wcss = readFileSync(join(APP_JS, '..', 'css', 'widget.css'), 'utf8');
  assert.doesNotMatch(wcss, /backdrop-filter/);
  const root = join(APP_JS, '..', '..');
  const java = readFileSync(join(root, 'android-extra/java/app/lifespan/simulator/LifespanWidgetProvider.java'), 'utf8');
  assert.match(java, /R\.id\.lw_streak/);
  assert.match(readFileSync(join(root, 'android-extra/res/layout/lifespan_widget.xml'), 'utf8'), /@\+id\/lw_streak/);
  assert.match(readFileSync(join(root, 'android-extra/res/layout/lifespan_widget_small.xml'), 'utf8'), /@\+id\/lw_streak/);
});
