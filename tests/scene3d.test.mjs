// Tests de la logique pure de scene3d.js (sans WebGL ni DOM). Usage : node --test tests/scene3d.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLS } from './helpers/load.mjs';

const LS = loadLS(['sources.js', 'app/scene.js', 'app/scene3d.js']);
const S3 = LS.Scene3D, L = S3 && S3.logic;

test('le module s\'expose sans WebGL ni THREE', () => {
  assert.ok(S3 && typeof S3.mount === 'function' && typeof S3.supported === 'function');
  assert.equal(S3.supported(), false, 'sans THREE ni document : pas de 3D');
  assert.equal(S3.stats(), null);
});

test('choix 3D / 2D : 3D seulement si WebGL, animations normales et contexte intact', () => {
  assert.equal(L.rendererChoice({ supported: true, reduced: false }), '3d');
  assert.equal(L.rendererChoice({ supported: true, reduced: true }), '2d');
  assert.equal(L.rendererChoice({ supported: false, reduced: false }), '2d');
  assert.equal(L.rendererChoice({ supported: true, reduced: false, lost: true }), '2d');
  assert.equal(L.rendererChoice({ supported: true, hidden: true }), 'none');
  assert.equal(L.rendererChoice(), '2d');
});

test('décor : propre à chaque métaphore, inconnu → classic, stage borné', () => {
  const keys = {};
  for (const m of L.METAPHORS) { const d = L.decor3d(m, 3); assert.equal(d.metaphor, m); keys[m] = Object.keys(d).sort().join(','); }
  assert.equal(new Set(Object.values(keys)).size, 5, 'cinq décors distincts');
  assert.equal(L.decor3d('custom', 2).metaphor, 'classic');
  assert.equal(L.decor3d('tower', -4).stage, 0);
  assert.equal(L.decor3d('tower', 99).stage, 8);
  assert.equal(L.decor3d('tower', 'abc').stage, 0);
});

test('le décor grandit avec le stage (jamais ne rétrécit)', () => {
  const grow = { classic: ['pillars', 'pillarH', 'tiers', 'crystal', 'rings'], tower: ['floors', 'banners', 'torches'], trail: ['summit', 'reached', 'trees', 'cabins'], space: ['planet', 'orbits', 'modules', 'panels', 'stars'], garden: ['flowers', 'trees', 'treeScale'] };
  for (const m of L.METAPHORS) {
    let prev = null;
    for (let s = 0; s <= 8; s += 0.25) {
      const d = L.decor3d(m, s);
      if (prev) for (const k of grow[m]) assert.ok(d[k] >= prev[k], `${m}.${k} décroît à ${s}`);
      prev = d;
    }
    const lo = L.decor3d(m, 0), hi = L.decor3d(m, 8);
    assert.ok(grow[m].some((k) => hi[k] > lo[k]), m + ' : le rang haut ajoute des éléments');
  }
  assert.equal(L.decor3d('tower', 3.5).floors, 5); assert.equal(L.decor3d('tower', 3.5).partial, 0.5);
  assert.equal(L.decor3d('tower', 8).roof, true); assert.equal(L.decor3d('tower', 0).roof, false);
  assert.equal(L.decor3d('trail', 8).reached, 24); assert.equal(L.decor3d('trail', 0).reached, 0);
  assert.equal(L.decor3d('garden', 8).torii, true); assert.equal(L.decor3d('space', 8).ring, true);
});

test('budget d\'objets : les éléments individuels restent bornés au rang maximal', () => {
  const c = L.decor3d('classic', 8), t = L.decor3d('tower', 8), s = L.decor3d('space', 8), g = L.decor3d('garden', 8), tr = L.decor3d('trail', 8);
  assert.ok(c.pillars * 2 + c.tiers + c.rings <= 30);
  assert.ok(t.floors * 2 + t.banners + t.torches * 2 <= 40);
  assert.ok(s.modules + s.panels + s.orbits * 2 <= 30);
  assert.ok(g.trees * 2 <= 12 && g.flowers <= 40);
  assert.ok(tr.cabins * 2 <= 10);
});

test('description du décor : une phrase par métaphore, traduisible', () => {
  assert.equal(L.decorLabel(L.decor3d('tower', 3)), 'Décor : tour de 5 étages');
  assert.equal(L.decorLabel(L.decor3d('trail', 4)), 'Décor : sentier de montagne, 50 % du chemin');
  assert.equal(L.decorLabel(L.decor3d('space', 0)), 'Décor : planète avec 1 orbite');
  assert.equal(L.decorLabel(L.decor3d('space', 8)), 'Décor : planète avec 5 orbites');
  assert.equal(L.decorLabel(L.decor3d('garden', 0)), 'Décor : jardin de 6 fleurs et 1 arbre');
  assert.equal(L.decorLabel(L.decor3d('classic', 0)), 'Décor : arène lumineuse à 3 piliers');
  assert.equal(L.decorLabel(null), 'Décor : arène lumineuse à 3 piliers');
  const EN = loadLS(['i18n-en.js', 'i18n/en-scene.js']);
  const tEn = (s) => { let o = s; for (const [re, rep] of EN.I18N_EN_PATTERNS) o = o.replace(re, rep); return o; };
  assert.equal(tEn('Décor : tour de 5 étages'), 'Scenery: 5-floor tower');
  assert.equal(tEn('Décor : planète avec 1 orbite'), 'Scenery: planet with 1 orbit');
  assert.equal(tEn('Décor : jardin de 6 fleurs et 1 arbre'), 'Scenery: garden with 6 flowers and 1 tree');
  assert.equal(tEn('Décor : sentier de montagne, 50 % du chemin'), 'Scenery: mountain trail, 50% of the way');
  assert.equal(tEn('Décor : arène lumineuse à 3 piliers'), 'Scenery: glowing arena with 3 pillars');
});

test('qualité : densité de pixels plafonnée à 2, puis 1 en qualité réduite', () => {
  assert.equal(L.pixelRatioFor(1, 3), 2);
  assert.equal(L.pixelRatioFor(1, 1.5), 1.5);
  assert.equal(L.pixelRatioFor(0, 3), 1);
  assert.equal(L.pixelRatioFor(1, 0), 1);
  assert.equal(L.pixelRatioFor(9, 2.5), 2);
});

test('qualité : baisse après plusieurs images lentes de suite, pas pour une seule', () => {
  let p = { level: 1, slow: 0 };
  for (let i = 0; i < L.SLOW_RUN - 1; i++) p = L.perfStep(p, 40);
  assert.equal(p.level, 1); assert.equal(p.changed, false);
  p = L.perfStep(p, 16); assert.equal(p.slow, 0, 'une image rapide remet le compteur à zéro');
  for (let i = 0; i < L.SLOW_RUN; i++) p = L.perfStep(p, 40);
  assert.equal(p.level, 0); assert.equal(p.changed, true);
  for (let i = 0; i < 30; i++) p = L.perfStep(p, 60);
  assert.equal(p.level, 0, 'jamais en dessous du plus bas niveau');
  let q = { level: 1, slow: 0 };
  for (let i = 0; i < 20; i++) q = L.perfStep(q, 900);
  assert.equal(q.level, 1, 'les pauses (onglet caché) ne comptent pas');
  assert.equal(L.perfStep(null, 16).level, 1);
});

test('particules 3D : aucune si intensité 0 ou type inconnu, plus en vif, moins en qualité réduite, plafonnées', () => {
  for (const k of ['bubbles', 'sparks', 'dust', 'stars', 'petals']) {
    assert.equal(L.particles3d(k, 0, 400, 1), 0);
    const n1 = L.particles3d(k, 1, 400, 1), n2 = L.particles3d(k, 2, 400, 1), lo = L.particles3d(k, 2, 400, 0);
    assert.ok(n1 > 0 && n2 > n1 && lo < n2, k);
    assert.ok(L.particles3d(k, 2, 5000, 1) <= L.P3_MAX);
  }
  assert.equal(L.particles3d('none', 2, 400, 1), 0);
  assert.equal(L.particles3d('xx', 2, 400, 1), 0);
});

test('lumière : jour plus clair que nuit, voile qui assombrit et rapproche le brouillard, lumière dorée', () => {
  const day = L.lightOf(12, { kind: 'clear' }, 'classic'), night = L.lightOf(23, { kind: 'clear' }, 'classic');
  assert.equal(day.body, 'sun'); assert.equal(night.body, 'moon');
  assert.ok(day.key > night.key && day.ambient > night.ambient);
  const ov = L.lightOf(12, { kind: 'overcast', veil: 0.45 }, 'classic');
  assert.ok(ov.key < day.key && ov.fogFar < day.fogFar);
  const gold = L.lightOf(12, { kind: 'golden' }, 'classic');
  assert.ok(gold.golden && gold.key > day.key);
  assert.equal(L.lightOf(12, null, 'space').night, true);
  assert.ok(L.lightOf(7, null, 'garden').dir[0] < L.lightOf(17, null, 'garden').dir[0], 'le soleil va de gauche à droite');
  assert.equal(L.lightOf('abc', null, 'x').tod, 'day');
});

test('caméra : tout le décor tient à l\'écran, du téléphone au grand écran, et le flottement reste doux', () => {
  const phone = L.cameraFit(380 / 220), wide = L.cameraFit(1200 / 244), tall = L.cameraFit(0.8);
  assert.ok(phone.dist >= wide.dist && tall.dist >= phone.dist);
  assert.ok(wide.dist >= 6.4 && tall.dist <= 14);
  for (let t = 0; t < 60; t += 0.7) { const s = L.cameraSway(t, 0, 0); assert.ok(Math.abs(s.x) <= 0.25 && Math.abs(s.y) <= 0.12 && Math.abs(s.z) <= 0.15); }
  const p = L.cameraSway(0, 5, -5); assert.ok(p.x <= 0.85 && p.y <= 0.45, 'parallaxe bornée');
});

test('marqueurs des tâches du jour : un par créneau, les premiers allumés', () => {
  assert.equal(L.markerLayout(0, 0).length, 0);
  const m = L.markerLayout(4, 2);
  assert.equal(m.length, 4); assert.equal(m.map((x) => x.lit).join(), 'true,true,false,false');
  assert.ok(m.every((x, i) => i === 0 || x.x > m[i - 1].x));
  assert.equal(L.markerLayout(9, 99).length, 6);
  assert.equal(L.markerLayout(3, 9).filter((x) => x.lit).length, 3);
});

test('direction artistique V1 : dégradé cartoon 3 tons et lumière de contour', () => {
  assert.equal(L.TOON_TONES.length, 3);
  assert.ok(L.TOON_TONES[0] > 0 && L.TOON_TONES[0] < L.TOON_TONES[1] && L.TOON_TONES[1] < L.TOON_TONES[2] && L.TOON_TONES[2] === 255);
  assert.ok(L.lightOf(12, { kind: 'clear' }, 'classic').rim > 0);
  assert.ok(L.lightOf(23, { kind: 'clear' }, 'space').rim > 0);
});

test('recette de région V1 et transition douce lors d\'un changement de région', () => {
  const U = loadLS(['app/univers.js']).Univers;
  const w = U.worldForRankIdx('cowboy', 2);
  const rec = L.worldRecipe(w, 'trail', 2);
  assert.equal(rec.id, 'cowboy-2');
  assert.equal(rec.biome, 'canyon');
  assert.ok(rec.props.includes('mesas') && rec.ground.length === 3 && rec.fogFar > rec.fogNear);
  // Sans univers chargé ni région fournie : repli sûr sans erreur
  const fb = L.worldRecipe(null, 'garden', 8);
  assert.equal(fb.id, 'garden-5');
  assert.ok(fb.skyTop.length === 3 && fb.water.length === 3);
  // Transition douce : progresse de 0 à 1, ou immédiate si animations réduites
  let tr = { active: true, t: 0, k: 0 };
  tr = L.transitionStep(tr, 0.2, false);
  assert.ok(tr.active && tr.k > 0 && tr.k < 1);
  tr = L.transitionStep(tr, 0.5, false);
  assert.equal(tr.active, false); assert.equal(tr.k, 1);
  assert.equal(JSON.stringify(L.transitionStep({ active: true, t: 0, k: 0 }, 0.05, true)), JSON.stringify({ active: false, k: 1 }));
});

test('compagnon V1 : 5 espèces originales, 5 stades visuels croissants, tolérant si absent', () => {
  assert.equal(L.normCompanion(null, 'classic'), null);
  assert.equal(L.normCompanion(undefined, 'space'), null);
  assert.equal(L.COM_NONE, undefined);
  assert.equal(L.COMPANION_SPECIES.length, 5);
  for (const [sp, arch] of [['orb', 'lumina'], ['falcon', 'griffon'], ['fox', 'fox'], ['drone', 'drone'], ['crane', 'spirit']]) {
    let prevScale = 0;
    for (let st = 1; st <= 5; st++) {
      const c = L.normCompanion({ species: sp, stage: st, care: 3 }, 'classic');
      assert.equal(c.archetype, arch);
      assert.equal(c.stage, st);
      assert.ok(c.scale > prevScale, `${sp} stade ${st}`);
      prevScale = c.scale;
    }
    assert.equal(L.normCompanion({ species: sp, stage: 1 }, 'classic').features.tier5, false);
    assert.equal(L.normCompanion({ species: sp, stage: 5 }, 'classic').features.tier5, true);
  }
  // Champs manquants ou hors bornes : repli sur l'espèce de la métaphore et stade 1..5
  assert.equal(L.normCompanion({}, 'trail').archetype, 'fox');
  assert.equal(L.normCompanion({}, 'trail').stage, 1);
  assert.equal(L.normCompanion({ stage: 99 }, 'space').stage, 5);
});

test('boss de la semaine et décor équipé V1 : affaiblissement avec hp/max, vaincu, tolérance aux absences', () => {
  assert.equal(L.normBoss(null), null);
  assert.equal(L.normBoss({}), null);
  const full = L.normBoss({ hp: 20, max: 20, won: false });
  const half = L.normBoss({ hp: 10, max: 20, won: false });
  const low = L.normBoss({ hp: 2, max: 20, won: false });
  const dead = L.normBoss({ hp: 0, max: 20, won: false });
  const won = L.normBoss({ hp: 5, max: 20, won: true });
  assert.ok(full.active && full.ratio === 1 && full.shards === 4);
  assert.ok(half.active && half.scale < full.scale && half.shards < full.shards);
  assert.ok(low.active && low.scale < half.scale && low.shards === 1);
  assert.ok(!dead.active && dead.won && dead.scale === 0 && dead.shards === 0);
  assert.ok(!won.active && won.won);
  // Décor équipé
  assert.equal(L.normDeco(null), null);
  assert.equal(L.normDeco(''), null);
  assert.equal(L.normDeco('deco_lantern').model, 'lantern');
  assert.equal(L.normDeco({ id: 'zen_bonsai' }).model, 'bonsai');
  assert.equal(L.normDeco('unknown_trophy').model, 'crystal');
  // Lecture tolérante de APP.rewards dans scene.js
  const S = LS.sceneLogic, emptyJson = JSON.stringify({ companion: null, boss: null, deco: null, outfit: null });
  assert.equal(JSON.stringify(S.rewardsOf({}, null)), emptyJson);
  assert.equal(JSON.stringify(S.rewardsOf({}, { state() { throw new Error('boom'); } })), emptyJson);
  const r = S.rewardsOf({}, { state: () => ({ companion: { species: 'fox', stage: 3 }, wallet: { boss: { hp: 4, max: 10 }, equipped: { deco: 'lantern' } } }) });
  assert.equal(r.companion.stage, 3);
  assert.equal(r.boss.hp, 4);
  assert.equal(r.deco, 'lantern');
});

test('L1 niveau : caméra proche du héros sur téléphone, toute l\'île sur grand écran, poursuite plus forte sur téléphone', () => {
  const LL = loadLS(['sources.js', 'app/level3d.js', 'app/scene.js', 'app/scene3d.js']).Scene3D.logic;
  const phone = LL.levelCamera(360 / 220), wide = LL.levelCamera(1280 / 244);
  const t = Math.tan((phone.fov / 2) * Math.PI / 180);
  assert.ok(phone.dist * t * (360 / 220) >= 3.2, 'au moins 6,4 unités de large sur téléphone');
  assert.ok(wide.dist * t * (1280 / 244) >= 8.8 / 2, 'toute l\'île visible sur grand écran');
  assert.ok(phone.follow > wide.follow && phone.follow <= 0.5 && wide.follow > 0, 'poursuite légère');
  assert.ok(phone.height > 0 && wide.dist >= 4.6);
});

test('L1 niveau : description du chemin dans l\'aria-label, traduisible, vide sans mission', () => {
  const LL = loadLS(['sources.js', 'app/level3d.js', 'app/scene.js', 'app/scene3d.js']).Scene3D.logic;
  assert.equal(LL.levelLabel(0, 0), '');
  assert.equal(LL.levelLabel(2, 5), 'Chemin : étape 2 sur 5');
  assert.equal(LL.levelLabel(5, 5), 'Chemin : drapeau atteint, 5 étapes franchies');
  assert.equal(LL.levelLabel(1, 1), 'Chemin : drapeau atteint, 1 étape franchie');
  assert.equal(L.levelLabel(2, 5), '', 'sans level3d.js : rien, sans erreur');
  const EN = loadLS(['i18n-en.js', 'i18n/en-scene.js']);
  const tEn = (s) => { let o = s; for (const [re, rep] of EN.I18N_EN_PATTERNS) o = o.replace(re, rep); return o; };
  assert.equal(tEn('Chemin : étape 2 sur 5'), 'Path: step 2 of 5');
  assert.equal(tEn('Chemin : drapeau atteint, 5 étapes franchies'), 'Path: flag reached, 5 steps cleared');
  assert.equal(tEn('Chemin : drapeau atteint, 1 étape franchie'), 'Path: flag reached, 1 step cleared');
});

test('L1 niveau : coffre du jour lu sans erreur dans APP.rewards, 3D seulement avec level3d.js', () => {
  const S = LS.sceneLogic;
  assert.equal(S.chestOf({}, null), null);
  assert.equal(S.chestOf({}, { state() { throw new Error('boom'); } }), null);
  assert.equal(S.chestOf({}, { state: () => ({}) }), null);
  assert.equal(JSON.stringify(S.chestOf({}, { state: () => ({ chest: { ready: 1, opened: 0, day: 'x' } }) })), '{"ready":true,"opened":false}');
  assert.equal(typeof S3.logic.levelCamera, 'function');
  assert.equal(S3.supported(), false, 'sans THREE ni Level3D : repli 2D');
});

test('L1 cadrage : héros (sur tout le chemin), prochain nœud, portail, boss et barre de PV restent à l\'écran (|ndc| ≤ 0,95)', () => {
  const LS2 = loadLS(['sources.js', 'app/level3d.js', 'app/scene.js', 'app/scene3d.js']), LL = LS2.Scene3D.logic, LV = LS2.Level3D;
  for (const [w, h] of [[360, 220], [412, 240], [1280, 260]]) {
    const a = w / h, fit = LL.levelCamera(a), K = LL.levelKeyPoints();
    assert.ok(K.heroes.length >= 3 && K.fixed.length >= 4 && K.bar.length >= 2);
    for (const total of [0, 1, 5, 8, 12]) {
      for (let done = 0; done <= total; done++) {
        const lay = LV.layout(total, done), hp = lay.points[lay.hero.index], next = lay.points[Math.min(lay.points.length - 1, lay.hero.index + 1)];
        for (const px of [-1, 0, 1]) {
          const pose = LL.levelPose(fit, hp.x, px);
          const pts = [[hp.x, hp.y, hp.z], [hp.x, hp.y + 1.25, hp.z], [next.x, next.y + 0.5, next.z], ...K.fixed, ...K.bar];
          for (const q of pts) {
            const n = LL.projectNdc(pose, a, q);
            assert.ok(n.z > 0 && Math.abs(n.x) <= 0.95 && Math.abs(n.y) <= 0.95, `${w}×${h} ${done}/${total} point ${q.map((v) => v.toFixed(2))} → ${n.x.toFixed(2)}, ${n.y.toFixed(2)}`);
          }
          if (a < 3) for (const q of K.bar) { const n = LL.projectNdc(pose, a, q); assert.ok(!(n.x > 0.3 && n.y > 0.45), 'barre de PV hors des boutons en haut à droite'); }
        }
      }
    }
  }
});

test('L1 qualité : sur un appareil très lent (images de 300 ms enchaînées), la qualité baisse ; une pause d\'onglet ne compte pas', () => {
  let p = { level: 1, slow: 0 };
  for (let i = 0; i < L.SLOW_RUN; i++) p = L.perfStep(p, 300, true);
  assert.equal(p.level, 0);
  let q = { level: 1, slow: 0 };
  for (let i = 0; i < 20; i++) q = L.perfStep(q, 300);
  assert.equal(q.level, 1, 'sans enchaînement continu : traité comme une pause');
  let r = { level: 1, slow: 0 };
  for (let i = 0; i < 20; i++) r = L.perfStep(r, 5000, true);
  assert.equal(r.level, 1, 'une très longue image (veille) ne compte pas');
});
