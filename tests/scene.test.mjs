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

test('moment de la journée selon l\'heure locale', () => {
  const at = (h) => S.timeOfDay(h);
  assert.equal(at(4.99), 'night'); assert.equal(at(5), 'dawn'); assert.equal(at(7.5), 'dawn');
  assert.equal(at(8), 'day'); assert.equal(at(12), 'day'); assert.equal(at(17.99), 'day');
  assert.equal(at(18), 'dusk'); assert.equal(at(20.5), 'dusk'); assert.equal(at(21), 'night');
  assert.equal(at(0), 'night'); assert.equal(at(23.9), 'night'); assert.equal(at(24 + 12), 'day'); assert.equal(at(-1), 'night');
  assert.equal(at('abc'), 'day'); assert.equal(at(undefined), 'day');
});

