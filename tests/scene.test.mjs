// Tests de la logique pure de scene.js. Usage : node --test tests/scene.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLS } from './helpers/load.mjs';

const LS = loadLS(['sources.js', 'app/scene.js']);
const S = LS.sceneLogic;
const mk = (n, d) => Array.from({ length: n }, (_, i) => ({ done: i < d }));
const deps = (o = {}) => Object.assign({ streak: () => 0, todayItems: () => [] }, o);

test('le module s\'expose sans interface', () => { assert.ok(S && typeof S.sceneState === 'function'); });

test('métaphore : les 5 connues passent, custom et inconnu → classic, base respectée', () => {
  for (const m of S.METAPHORS) assert.equal(S.normMetaphor({ metaphor: m }), m);
  assert.equal(S.normMetaphor({ metaphor: 'custom' }), 'classic');
  assert.equal(S.normMetaphor({ metaphor: 'custom', base: 'garden' }), 'garden');
  assert.equal(S.normMetaphor(null), 'classic');
  assert.equal(S.normMetaphor({ metaphor: 'xx', baseMetaphor: 'space' }), 'space');
});

test('ancien profil sans game, sans xp, sans rien : aucune exception, valeurs de départ', () => {
  for (const p of [null, undefined, {}, { xp: 'abc' }]) {
    const s = S.sceneState(p, null, null);
    assert.equal(s.level, 1); assert.equal(s.rank, 0); assert.equal(s.stage, 0);
    assert.equal(s.streak, 0); assert.equal(s.total, 0); assert.equal(s.lit, 0); assert.equal(s.metaphor, 'classic');
  }
});

test('niveau et rang suivent l\'XP (un rang tous les 2 niveaux, plafonné à 8)', () => {
  assert.equal(S.sceneState({ xp: 0 }).rank, 0);
  assert.equal(S.sceneState({ xp: 60 }).level, 2);
  assert.equal(S.sceneState({ xp: 240 }).level, 3); assert.equal(S.sceneState({ xp: 240 }).rank, 1);
  const top = S.sceneState({ xp: 1e7 });
  assert.equal(top.rank, 8); assert.equal(top.frac, 1); assert.equal(top.stage, 8);
});

test('progression dans le rang : fraction entre 0 et 1, croissante, stage = rang + fraction', () => {
  let prev = -1;
  for (let xp = 0; xp < 20000; xp += 137) {
    const s = S.sceneState({ xp });
    assert.ok(s.frac >= 0 && s.frac <= 1, xp + ' ' + s.frac);
    assert.ok(s.stage >= prev - 1e-9, 'monotone à ' + xp);
    assert.ok(s.stage <= 8 + 1e-9);
    prev = s.stage;
  }
});

test('série : bornée à 7 pour l\'affichage, valeur réelle gardée', () => {
  const s = S.sceneState({ xp: 0 }, deps({ streak: () => 12 }));
  assert.equal(s.streak, 12); assert.equal(s.streakLit, 7);
  assert.equal(S.sceneState({ xp: 0 }, deps({ streak: () => -3 })).streak, 0);
  assert.equal(S.sceneState({ xp: 0 }, deps({ streak: () => { throw new Error('x'); } })).streak, 0);
});

test('habitudes du jour : compte, emplacements ≤ 6, allumés proportionnels, tout fait = tout allumé', () => {
  let s = S.sceneState({}, deps({ todayItems: () => mk(4, 0) }));
  assert.deepEqual([s.total, s.done, s.slots, s.lit], [4, 0, 4, 0]);
  s = S.sceneState({}, deps({ todayItems: () => mk(4, 2) })); assert.equal(s.lit, 2);
  s = S.sceneState({}, deps({ todayItems: () => mk(4, 4) })); assert.equal(s.lit, 4);
  s = S.sceneState({}, deps({ todayItems: () => mk(10, 5) })); assert.equal(s.slots, 6); assert.equal(s.lit, 3);
  s = S.sceneState({}, deps({ todayItems: () => mk(10, 9) })); assert.ok(s.lit < s.slots, 'pas tout allumé tant que tout n\'est pas fait');
  s = S.sceneState({}, deps({ todayItems: () => mk(1, 0) })); assert.equal(s.lit, 0);
  s = S.sceneState({}, deps({ todayItems: () => { throw new Error('x'); } })); assert.equal(s.total, 0);
});

test('texte (infobulle = aria-label) FR et EN, pluriels', () => {
  const st = S.sceneState({ xp: 240 }, deps({ streak: () => 3, todayItems: () => mk(4, 2) }));
  assert.equal(S.sceneText(st, null, 'fr', 'Initié·e'), "Niveau 3 · rang Initié·e · série 3 jours · 2/4 habitudes aujourd'hui");
  assert.equal(S.sceneText(st, null, 'en', 'Initiate'), 'Level 3 · rank Initiate · streak 3 days · 2/4 habits today');
  const one = S.sceneState({}, deps({ streak: () => 1, todayItems: () => mk(1, 1) }));
  assert.match(S.sceneText(one, null, 'fr', 'X'), /série 1 jour · 1\/1 habitude aujourd'hui$/);
  assert.match(S.sceneText(S.sceneState({}), null, 'fr', 'X'), /aucune habitude aujourd'hui$/);
  assert.match(S.sceneText(S.sceneState({}), null, 'en', 'X'), /no habits today$/);
});

test('texte : mots de l\'univers utilisés', () => {
  const st = S.sceneState({ xp: 0 }, deps({ streak: () => 2, todayItems: () => mk(2, 1) }));
  const t = S.sceneText(st, { level: 'Étage', rank: 'Palier', streak: 'Flamme', habit: 'Rituel' }, 'fr', 'Rez');
  assert.equal(t, "Étage 1 · palier Rez · flamme 2 jours · 1/2 rituels aujourd'hui");
});

/* ---------- Scène v2 : jour/nuit, météo, décor, pose, particules ---------- */
test('moment de la journée selon l\'heure locale', () => {
  const at = (h) => S.timeOfDay(h);
  assert.equal(at(4.99), 'night'); assert.equal(at(5), 'dawn'); assert.equal(at(7.5), 'dawn');
  assert.equal(at(8), 'day'); assert.equal(at(12), 'day'); assert.equal(at(17.99), 'day');
  assert.equal(at(18), 'dusk'); assert.equal(at(20.5), 'dusk'); assert.equal(at(21), 'night');
  assert.equal(at(0), 'night'); assert.equal(at(23.9), 'night'); assert.equal(at(24 + 12), 'day'); assert.equal(at(-1), 'night');
  assert.equal(at('abc'), 'day'); assert.equal(at(undefined), 'day');
});

test('astre : soleil le jour (course de gauche à droite), lune la nuit', () => {
  assert.equal(S.celestial(6).body, 'sun'); assert.equal(S.celestial(6).p, 0);
  assert.equal(S.celestial(13).body, 'sun'); assert.ok(S.celestial(13).p > 0.4 && S.celestial(13).p < 0.6);
  assert.equal(S.celestial(22).body, 'moon'); assert.equal(S.celestial(3).body, 'moon');
  for (let h = 0; h < 24; h += 0.5) { const c = S.celestial(h); assert.ok(c.p >= 0 && c.p <= 1, h + ' ' + c.p); }
});

test('météo : dégagé sans habitude, voilé s\'il en reste, dorée quand tout est fait', () => {
  assert.equal(S.weatherOf(0, 0).kind, 'clear');
  assert.equal(S.weatherOf(3, 3).kind, 'golden');
  assert.equal(S.weatherOf(5, 3).kind, 'golden');
  const a = S.weatherOf(0, 4), b = S.weatherOf(3, 4);
  assert.equal(a.kind, 'overcast'); assert.equal(b.kind, 'overcast');
  assert.ok(a.veil > b.veil && a.clouds >= b.clouds, 'moins voilé quand on avance');
  assert.equal(S.weatherOf('x', null).kind, 'clear');
  assert.equal(S.weatherOf(-2, 2).kind, 'overcast');
});

test('décor : grandit avec le rang pour chaque métaphore, sans exception', () => {
  for (const m of [...S.METAPHORS, 'custom', null]) {
    let prev = -1;
    for (let r = 0; r <= 8; r++) {
      const d = S.decorOf(m, r);
      assert.ok(d.parts >= prev, m + ' rang ' + r);
      prev = d.parts;
    }
    assert.ok(S.decorOf(m, 8).parts > S.decorOf(m, 0).parts, m);
    assert.deepEqual(S.decorOf(m, 99), S.decorOf(m, 8)); assert.deepEqual(S.decorOf(m, -3), S.decorOf(m, 0));
  }
  assert.equal(S.decorOf('tower', 0).floors, 2); assert.equal(S.decorOf('tower', 8).floors, 10);
  assert.equal(S.decorOf('tower', 0).banners, 0); assert.ok(S.decorOf('tower', 8).flag);
  assert.equal(S.decorOf('trail', 0).settlement, 'camp'); assert.equal(S.decorOf('trail', 4).settlement, 'village');
  assert.equal(S.decorOf('trail', 6).settlement, 'town'); assert.equal(S.decorOf('trail', 8).settlement, 'city');
  assert.ok(S.decorOf('space', 8).modules > S.decorOf('space', 0).modules && S.decorOf('space', 8).ring);
  assert.ok(S.decorOf('garden', 8).flowers > S.decorOf('garden', 0).flowers && S.decorOf('garden', 8).torii);
  assert.ok(S.decorOf('classic', 8).flasks > S.decorOf('classic', 0).flasks && S.decorOf('classic', 8).dome);
  assert.equal(S.decorOf('custom', 3).metaphor, 'classic');
});

test('pose du héros : idle si animations réduites, victoire > joie > marche', () => {
  assert.equal(S.poseOf({ reduced: true, now: 10, cheerUntil: 99, victoryUntil: 99 }), 'idle');
  assert.equal(S.poseOf({ now: 10, cheerUntil: 99, victoryUntil: 99 }), 'victory');
  assert.equal(S.poseOf({ now: 10, cheerUntil: 99, victoryUntil: 5 }), 'cheer');
  assert.equal(S.poseOf({ now: 100, cheerUntil: 99, victoryUntil: 5 }), 'walk');
  assert.equal(S.poseOf(), 'walk'); assert.equal(S.poseOf(null), 'walk');
});

test('particules : aucune si none ou intensité 0, plus si vif, toujours plafonnées', () => {
  assert.equal(S.particleCount('none', 2, 400), 0);
  assert.equal(S.particleCount('bubbles', 0, 400), 0);
  assert.equal(S.particleCount('xx', 1, 400), 0);
  for (const k of ['bubbles', 'sparks', 'dust', 'stars', 'petals']) {
    const a = S.particleCount(k, 1, 400), b = S.particleCount(k, 2, 400);
    assert.ok(a >= 1 && b > a, k);
    assert.ok(S.particleCount(k, 2, 5000) <= S.P_MAX, k + ' plafond');
  }
});
