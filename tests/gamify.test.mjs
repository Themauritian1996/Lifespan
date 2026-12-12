// Tests de la logique pure de gamification (T5) : combos, séries, défis hebdomadaires, rangs. Usage : node --test tests/gamify.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', 'js', 'app');
const win = { console };
win.window = win; win.globalThis = win; win.LS = {};
vm.createContext(win);
vm.runInContext(readFileSync(join(dir, 'habits.js'), 'utf8'), win, { filename: 'habits.js' });
const L = win.LS.habitsLogic;
const D = (s) => new Date(s + 'T12:00:00');

test('le fichier se charge sans interface (pas d\'erreur)', () => assert.ok(L));

test('multiplicateur de combo : 1 / 1,1 / 1,25 / 1,5 plafonné', () => {
  assert.equal(L.comboMult(0), 1);
  assert.equal(L.comboMult(1), 1.1);
  assert.equal(L.comboMult(2), 1.1);
  assert.equal(L.comboMult(3), 1.25);
  assert.equal(L.comboMult(6), 1.25);
  assert.equal(L.comboMult(7), 1.5);
  assert.equal(L.comboMult(400), 1.5);
});

test('journées parfaites consécutives avant aujourd\'hui', () => {
  const p = { '2026-06-09': 1, '2026-06-08': 1, '2026-06-06': 1 };
  assert.equal(L.perfectRun(p, D('2026-06-10')), 2);
  assert.equal(L.perfectRun(p, D('2026-06-11')), 0);
  assert.equal(L.perfectRun(undefined, D('2026-06-11')), 0);
});

test('série d\'une habitude : aujourd\'hui non fait ne casse pas la série', () => {
  const days = { '2026-06-10': ['lv:a'], '2026-06-09': ['lv:a', 'lv:b'], '2026-06-08': ['lv:a'], '2026-06-06': ['lv:a'] };
  assert.equal(L.keyStreak(days, 'lv:a', D('2026-06-10')), 3);
  assert.equal(L.keyStreak(days, 'lv:b', D('2026-06-10')), 1); // faite hier
  assert.equal(L.keyStreak(days, 'lv:b', D('2026-06-11')), 0);
  assert.equal(L.keyStreak(days, 'lv:b', D('2026-06-09')), 1);
  assert.equal(L.keyStreak({}, 'lv:a', D('2026-06-10')), 0);
  assert.equal(L.keyStreak(days, 'lv:a', D('2026-06-11')), 3);
});

test('clé de semaine = lundi', () => {
  assert.equal(L.weekKey(D('2026-06-10')), '2026-06-08'); // mercredi
  assert.equal(L.weekKey(D('2026-06-08')), '2026-06-08'); // lundi
  assert.equal(L.weekKey(D('2026-06-14')), '2026-06-08'); // dimanche
  assert.equal(L.weekKey(D('2026-06-15')), '2026-06-15');
});

test('3 défis déterministes, distincts, avec cible et récompense', () => {
  const a = L.pickChallenges('2026-06-08', 'p1'), b = L.pickChallenges('2026-06-08', 'p1');
  assert.deepEqual(a, b);
  assert.equal(a.length, 3);
  assert.equal(new Set(a.map((c) => c.id)).size, 3);
  for (const c of a) { assert.ok(c.target > 0); assert.ok(L.REWARD.includes(c.xp)); }
  const others = new Set(); for (let i = 0; i < 20; i++) others.add(JSON.stringify(L.pickChallenges('2026-06-' + (8 + i), 'p1')));
  assert.ok(others.size > 3, 'varie selon la semaine');
});

test('progression hebdomadaire calculée depuis le profil (ancien profil sans game accepté)', () => {
  const prof = {
    id: 'p1', xpLog: { '2026-06-08': 30, '2026-06-09': 50, '2026-06-01': 999 },
    checkins: { '2026-06-08': { steps: 8000, quests: [] }, '2026-06-09': { quests: ['x'] } },
    quests: [{ kind: 'check', log: { '2026-06-08': 1, '2026-06-09': 1, '2026-06-02': 1 } }, { kind: 'count', target: 3, log: { '2026-06-08': 2, '2026-06-09': 3 } }]
  };
  const m = L.weekMetrics(prof, '2026-06-08');
  assert.deepEqual({ ...m }, { habits: 3, perfect: 0, active: 2, checkin: 1, quests: 3, xp: 80 });
  prof.game = { days: { '2026-06-08': ['lv:a', 'lv:b'] }, perfect: { '2026-06-08': 1 } };
  const m2 = L.weekMetrics(prof, '2026-06-08');
  assert.equal(m2.habits, 5); assert.equal(m2.perfect, 1);
  const st = L.challengeState(prof, D('2026-06-10'));
  assert.equal(st.wk, '2026-06-08'); assert.equal(st.list.length, 3);
  assert.ok(st.list.every((c) => c.cur <= c.target && !c.claimed));
});

test('rangs : échelle, progression et mots via APP.word (gamify.js)', () => {
  const w2 = { console, document: { documentElement: { getAttribute: () => null } } };
  w2.window = w2; w2.globalThis = w2;
  const APP = {
    esc: (s) => s, store: {}, LOC: 'fr', $: () => null, active: () => null, icon: () => '', toast: () => {}, todayKey: () => '2026-06-10',
    word: (k, fr) => (k === 'rank_3' ? 'Gardien' : fr)
  };
  w2.LS = { app: APP, i18n: { lang: 'fr' } };
  vm.createContext(w2);
  vm.runInContext(readFileSync(join(dir, 'gamify.js'), 'utf8'), w2, { filename: 'gamify.js' });
  assert.equal(APP.rankInfo(0).name, 'Éveil');
  assert.equal(APP.rankInfo(0).index, 0);
  assert.equal(APP.rankInfo(0).nextLevel, 3);
  assert.equal(APP.titleOf(3), 'Initié·e');
  assert.equal(APP.titleOf(5), 'Gardien'); // mot de l'univers
  const x = APP.xpFor(3); // seuil du rang 2
  assert.equal(APP.rankInfo(x).index, 1);
  assert.equal(APP.rankInfo(x - 1).index, 0);
  assert.ok(Math.abs(APP.rankInfo((APP.xpFor(1) + APP.xpFor(3)) / 2).pct - 0.5) < 1e-9);
  const top = APP.rankInfo(APP.xpFor(40));
  assert.equal(top.next, null); assert.equal(top.pct, 1); assert.equal(top.index, APP.TITLES.length - 1);
});
