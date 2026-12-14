// A3 — étape univers et thème : quand l'afficher (logique pure).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLS } from './helpers/load.mjs';

const O = loadLS(['app/onboarding.js']).Onboarding;

test('nouveau profil : étape affichée', () => {
  assert.equal(O.shouldShow({ id: 'a', name: 'Sam', game: {} }), true);
});
test('ancien profil sans `game` : pas d\'erreur, étape proposée une fois', () => {
  const p = { id: 'b', name: 'Vieux' };
  assert.equal(O.shouldShow(p), true);
  assert.equal(O.markDone(p), true);
  assert.equal(p.game.onboarded, true);
  assert.equal(O.shouldShow(p), false);
});
test('profil d\'exemple : jamais', () => {
  assert.equal(O.shouldShow({ id: 'ex-1', example: true }), false);
});
test('déjà fait : jamais deux fois', () => {
  assert.equal(O.shouldShow({ id: 'c', game: { onboarded: true } }), false);
});
test('entrées invalides : sans erreur', () => {
  for (const v of [null, undefined, 5, 'x', []]) { assert.equal(O.shouldShow(v), false); assert.equal(O.markDone(v), false); }
  const p = { game: 'cassé' };
  assert.equal(O.markDone(p), true);
  assert.equal(p.game.onboarded, true);
});
test('thème : valeur inconnue → système', () => {
  assert.equal(O.cleanTheme('light'), 'light');
  assert.equal(O.cleanTheme('bleu'), 'system');
  assert.deepEqual(Array.from(O.THEMES, (t) => t[0]), ['system', 'dark', 'light']);
});
