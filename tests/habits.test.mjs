// Objectifs précis (tâche 11) : statistique, premier pas, avancement et validation automatique.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readApp } from './helpers/load.mjs';

// Contexte : habits.js avec une interface factice (les XP sont réellement additionnées)
function setup(item) {
  const day = '2026-12-22', events = [], win = { console, setTimeout: (f) => f() };
  win.window = win;
  const prof = { id: 'p', xp: 0, xpLog: {}, quests: [], checkins: {}, game: {} };
  const APP = {
    slot: () => {}, on: () => {}, emit: (n, d) => events.push([n, d]), word: (k, fr) => fr, esc: String,
    store: { save: () => {} }, todayKey: () => day, ctxFor: () => ({ lev: {} }), dailyQuests: () => [],
    qDue: () => true, qDone: (q) => (q.log[day] || 0) >= (q.kind === 'count' ? q.target : 1), qStreak: () => 0, qTarget: (q) => (q.kind === 'count' ? q.target : 1),
    addXP: (p, n) => { p.xp += n; }, burst: () => {}, checkBadges: () => {}, award: () => {}, toast: () => {}, missions: { today: () => (item ? [item] : []) }
  };
  win.LS = { app: APP };
  vm.createContext(win);
  vm.runInContext(readApp('app/habits.js'), win);
  return { L: win.LS.habitsLogic, APP, prof, day, events };
}
const L = setup().L;
const mission = (varId, amount, unit) => ({ type: 'mission', key: 'm:g:' + varId, label: varId, m: { varId, amount, unit } });

test('statOf : variable, puis titre, puis domaine', () => {
  const by = { steps: 'vigueur', mvpa: 'vigueur', strength: 'force', fv: 'vitalite', smoke: 'vitalite', alcohol: 'vitalite', sleep: 'esprit', meditation: 'calme', nature: 'calme', social: 'lien' };
  for (const [v, st] of Object.entries(by)) assert.equal(L.statOf(mission(v)), st, v);
  assert.equal(L.statOf({ type: 'lever', q: { lever: 'stress' } }), 'calme');
  assert.equal(L.statOf({ type: 'quest', q: { title: 'Séance de renforcement', dom: 'move' } }), 'force');
  assert.equal(L.statOf({ type: 'quest', q: { title: 'Appeler ou voir un proche', dom: 'mind' } }), 'lien');
  assert.equal(L.statOf({ type: 'quest', q: { title: 'Au lit avant 23 h', dom: 'sleep' } }), 'esprit');
  assert.equal(L.statOf({ type: 'quest', q: { title: 'Truc', dom: 'food' } }), 'vitalite');
  assert.ok(Object.keys(L.STATS).includes(L.statOf({})));
  assert.ok(L.firstStep(mission('steps')).includes('pas'));
  assert.ok(L.firstStep({ type: 'quest', q: { title: 'Truc' } }).length > 10);
});

test('avancement : cible mesurable tirée de la mission, du levier ou de la quête', () => {
  assert.deepEqual({ ...L.autoMetric(mission('steps', 6000, 'pas')) }, { metric: 'steps', target: 6000, unit: 'pas' });
  assert.equal(L.autoMetric({ type: 'lever', q: { lever: 'steps', text: 'Atteins 8 000 pas aujourd\'hui' } }).target, 8000);
  assert.equal(L.autoMetric({ type: 'quest', q: { title: 'Marcher 30 minutes', dom: 'move', kind: 'check' } }).metric, 'active');
  assert.equal(L.autoMetric(mission('strength', 20, 'min')), null);
  assert.equal(L.autoMetric({ type: 'lever', q: { lever: 'steps', text: 'Descends un arrêt plus tôt et marche' } }), null);
  const p = L.progressOf(mission('steps', 6000, 'pas'), { steps: 2900, auto: ['steps'] });
  assert.deepEqual([p.cur, p.target, p.auto], [2900, 6000, true]);
  assert.equal(L.autoDue([mission('steps', 6000, 'pas')], { steps: 5999 }).length, 0);
});

test('validation automatique : une seule XP, et une annulation reste respectée le même jour', () => {
  const m = { key: 'm:g:steps', label: '6000 pas', title: '6000 pas', varId: 'steps', amount: 6000, unit: 'pas', xp: 15 };
  const s = setup(m);
  s.prof.checkins[s.day] = { steps: 6500, auto: ['steps'] };
  assert.equal(s.APP.autoValidate(s.prof).length, 1);
  assert.equal(s.prof.xp, 17, "15 XP + 2 de combo (journée parfaite)");
  assert.equal(s.events.find((e) => e[0] === 'habit-done')[1].auto, true);
  assert.equal(s.APP.autoValidate(s.prof).length, 0);
  assert.equal(s.prof.xp, 17, "une seule fois");
  s.APP.toggleMission(s.prof, m, null); // annulation à la main
  assert.equal(s.prof.xp, 0);
  assert.equal(s.APP.autoValidate(s.prof).length, 0, 'pas de recochage');
  assert.equal(s.prof.xp, 0);
});

test('annulation d\'une coche manuelle : la donnée santé ne la recoche pas', () => {
  const m = { key: 'm:g:steps', label: 'x', title: 'x', varId: 'steps', amount: 1000, unit: 'pas', xp: 10 };
  const s = setup(m);
  s.APP.toggleMission(s.prof, m, null); s.APP.toggleMission(s.prof, m, null);
  s.prof.checkins[s.day] = { steps: 2000 };
  assert.equal(s.APP.autoValidate(s.prof).length, 0);
  assert.equal(s.prof.xp, 0);
});

test('mémoire du jour abîmée : ni la validation d\'office ni la bascule ne tombent en erreur', () => {
  const items = [{ key: 'm:a', done: false, type: 'mission', m: { varId: 'steps', amount: 1000, unit: 'pas' } }];
  assert.equal(L.autoDue(items, { steps: 2000 }, {}).length, 1);
  const g = { autoSeen: { '2026-12-22': {} } }; L.blockAuto(g, '2026-12-22', 'm:a');
  assert.deepEqual([...g.autoSeen['2026-12-22']], ['m:a']);
});
