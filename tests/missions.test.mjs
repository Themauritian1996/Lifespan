// Tests de la logique pure des missions (objectifs du jour, section B). Usage : node --test tests/missions.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLS } from './helpers/load.mjs';

const LS = loadLS(['sources.js', 'model.js', 'engine.js', 'app/missions.js']);
const M = LS.missionsLogic;
const D = (s) => new Date(s + 'T12:00:00');
const NOW = D('2026-06-10'); // mercredi
const prof = (extra = {}) => Object.assign({ id: 'p1', values: Object.assign({}, LS.defaultValues()), game: {} }, extra);
const withGoal = (values, targets, created = NOW.toISOString()) => prof({ values: Object.assign({}, LS.defaultValues(), values), goal: { created, targets } });
const J = (x) => JSON.parse(JSON.stringify(x));
const deq = (a, b, m) => (m ? assert.deepEqual(J(a), J(b), m) : assert.deepEqual(J(a), J(b)));
const byId = (list, id) => list.find((p) => p.id === id);

test('le fichier se charge sans interface et expose la logique', () => {
  assert.ok(M);
  for (const k of ['propose', 'validate', 'add', 'today', 'list', 'read']) assert.equal(typeof M[k], 'function', k);
});

test('propositions : identifiant stable g:varId, issues des objectifs', () => {
  const p = withGoal({ mvpa: 60, sitting: 13.5, fv: 2 }, { mvpa: 300, sitting: 6.5, fv: 5 });
  const a = M.propose(p, { list: [] }, NOW), b = M.propose(p, { list: [] }, NOW);
  deq(a.map((x) => x.id), b.map((x) => x.id));
  deq(a.map((x) => x.id), ['g:mvpa', 'g:sitting', 'g:fv']);
  for (const x of a) { assert.equal(x.from, 'app'); assert.equal(x.src, 'goal'); assert.ok(x.xp >= 5 && x.xp <= 50); assert.ok(x.title.length <= 80); }
});

test('activité : palier doux vers la cible, en minutes par jour', () => {
  const first = byId(M.propose(withGoal({ mvpa: 60 }, { mvpa: 300 }), { list: [] }, NOW), 'g:mvpa');
  assert.equal(first.unit, 'min');
  assert.equal(first.amount % 5, 0);
  assert.ok(first.amount > 60 / 7 && first.amount < 300 / 7, 'entre la valeur actuelle et la cible : ' + first.amount);
  assert.match(first.title, new RegExp('^' + first.amount + ' min d\'activité aujourd\'hui$'));
  // Après 4 semaines, la cible est atteinte : 300 / 7 ≈ 43 → 45 min
  const later = byId(M.propose(withGoal({ mvpa: 60 }, { mvpa: 300 }, D('2026-05-01').toISOString()), { list: [] }, NOW), 'g:mvpa');
  assert.equal(later.amount, 45);
  assert.ok(later.amount >= first.amount);
});

test('temps assis : pauses debout ; fruits et légumes : portions ; pas : multiples de 500', () => {
  const ps = M.propose(withGoal({ sitting: 13.5, fv: 2, steps: 4000 }, { sitting: 6.5, fv: 5, steps: 8500 }), { list: [] }, NOW);
  const s = byId(ps, 'g:sitting');
  assert.equal(s.unit, 'pauses');
  assert.ok(s.amount >= 2 && s.amount <= 8);
  assert.match(s.title, /pauses debout de 10 min/);
  const fv = byId(ps, 'g:fv');
  assert.equal(fv.unit, 'portions');
  assert.ok(fv.amount >= 3 && fv.amount <= 5);
  const st = byId(ps, 'g:steps');
  assert.equal(st.amount % 500, 0);
  assert.ok(st.amount > 4000 && st.amount <= 8500);
});

test('alcool, noix, tabac : jours répartis et missions sans tabac', () => {
  const ps = M.propose(withGoal({ alcohol: 14, nuts: 0, smoke: 'current', cpd: 10 }, { alcohol: 3, nuts: 5, smoke: 'former' }), { list: [] }, NOW);
  const al = byId(ps, 'g:alcohol');
  assert.equal(al.title, 'Journée sans alcool');
  assert.ok(al.days.length >= 1 && al.days.length <= 7);
  const nu = byId(ps, 'g:nuts');
  assert.ok(nu.days.length >= 1 && nu.days.length < 7);
  for (const d of nu.days) assert.ok(Number.isInteger(d) && d >= 0 && d <= 6);
  const sm = byId(ps, 'g:smoke');
  assert.ok(sm.amount > 0 && sm.amount < 10, 'réduction progressive : ' + sm.amount);
  const done = byId(M.propose(withGoal({ smoke: 'current', cpd: 10 }, { smoke: 'former' }, D('2026-01-01').toISOString()), { list: [] }, NOW), 'g:smoke');
  assert.equal(done.title, 'Journée sans tabac');
});

test('leviers : complètent les objectifs, sans doublon, 6 au plus', () => {
  const lev = { list: [{ id: 'mvpa', from: 60, to: 300 }, { id: 'fv', from: 2, to: 5 }, { id: 'sleep', from: 6, to: 7.5 }, { id: 'inconnu', from: 1, to: 2 }, { id: '__proto__', from: 1, to: 2 }, { id: 'nuts', from: 0, to: 5 }, { id: 'fish', from: 0, to: 2 }, { id: 'wg', from: 0, to: 3 }, { id: 'upf', from: 40, to: 15 }] };
  const ps = M.propose(withGoal({ mvpa: 60 }, { mvpa: 300 }), lev, NOW);
  assert.ok(ps.length <= 6);
  assert.equal(ps.filter((x) => x.id === 'g:mvpa').length, 1);
  assert.equal(byId(ps, 'g:mvpa').src, 'goal');
  assert.equal(byId(ps, 'g:fv').src, 'lever');
  assert.ok(!byId(ps, 'g:inconnu') && !byId(ps, 'g:__proto__'));
});

test('propositions masquées ou acceptées : retirées ; variable retirée du profil : ignorée', () => {
  const p = withGoal({ mvpa: 60, fv: 2 }, { mvpa: 300, fv: 5 });
  assert.ok(M.hide(p, 'g:mvpa'));
  const a = M.propose(p, { list: [] }, NOW);
  assert.ok(!byId(a, 'g:mvpa'));
  assert.ok(byId(M.propose(p, { list: [] }, NOW, { all: true }), 'g:mvpa'));
  M.add(p, Object.assign({}, byId(a, 'g:fv'), { auto: true }));
  assert.equal(M.propose(p, { list: [] }, NOW).length, 0);
  const q = withGoal({ mvpa: 60 }, { mvpa: 300 }); q.excluded = ['mvpa'];
  assert.equal(M.propose(q, { list: [] }, NOW).length, 0);
});

test('add : validation stricte (titre, XP, jours, quantité, varId)', () => {
  const p = prof();
  const ok = M.add(p, { title: '  Boire  un verre d\'eau ', amount: '1,5', unit: 'L', days: [0, 2, 2, 4], xp: 20 });
  assert.ok(ok);
  assert.equal(ok.title, 'Boire un verre d\'eau');
  assert.equal(ok.amount, 1.5);
  deq(ok.days, [0, 2, 4]);
  assert.equal(ok.from, 'user');
  assert.match(ok.id, /^m:/);
  assert.equal(M.add(p, { title: 'x'.repeat(81) }), null, 'titre trop long');
  assert.ok(M.add(p, { title: 'x'.repeat(80) }), '80 caractères acceptés');
  assert.equal(M.add(p, { title: '' }), null);
  assert.equal(M.add(p, { title: '   ' }), null);
  assert.equal(M.add(p, { title: 42 }), null);
  assert.equal(M.add(p, { title: 'a', xp: 4 }), null, 'XP trop basse');
  assert.equal(M.add(p, { title: 'a', xp: 51 }), null, 'XP trop haute');
  assert.equal(M.add(p, { title: 'a', xp: NaN }), null);
  assert.equal(M.add(p, { title: 'a', xp: '20' }), null);
  assert.equal(M.add(p, { title: 'a', days: [7] }), null, 'jour 7 invalide');
  assert.equal(M.add(p, { title: 'a', days: [-1] }), null);
  assert.equal(M.add(p, { title: 'a', days: [1.5] }), null);
  assert.equal(M.add(p, { title: 'a', days: [] }), null);
  assert.equal(M.add(p, { title: 'a', days: 'lundi' }), null);
  assert.equal(M.add(p, { title: 'a', amount: -3 }), null);
  assert.equal(M.add(p, { title: 'a', amount: Infinity }), null);
  assert.equal(M.add(p, { title: 'a', unit: 'u'.repeat(21) }), null);
  assert.equal(M.add(p, { title: 'a', varId: 'inconnu' }), null);
  assert.equal(M.add(p, { title: 'a', varId: '__proto__' }), null);
  assert.equal(M.add(null, { title: 'a' }), null);
  assert.equal(M.add(p, null), null);
  assert.equal(M.add(p, ['a']), null);
  const def = M.add(p, { title: 'Par défaut' });
  deq(def.days, [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(def.xp, 15);
});

test('add : __proto__ et champs hérités ne polluent rien', () => {
  const p = prof();
  const evil = JSON.parse('{"__proto__": {"polluted": 1, "xp": 999}, "title": "__proto__", "constructor": {"x": 1}, "id": "__proto__", "from": "root"}');
  const r = M.add(p, evil);
  assert.ok(r);
  assert.equal(r.title, '__proto__');
  assert.equal(r.xp, 15);
  assert.equal(r.from, 'user');
  assert.match(r.id, /^m:/);
  assert.equal({}.polluted, undefined);
  assert.equal(Object.prototype.polluted, undefined);
  const inh = Object.create({ title: 'hérité' });
  assert.equal(M.add(p, inh), null, 'titre hérité refusé');
  assert.equal(M.add(p, { title: 'g', id: 'g:__proto__', from: 'app' }).id.startsWith('m:'), true);
});

test('add : même identifiant = mise à jour ; IA : préfixe a: ; une mission acceptée réapparaît si masquée', () => {
  const p = prof();
  const a = M.add(p, { title: 'Lire', xp: 10 });
  M.add(p, { id: a.id, title: 'Lire 10 pages', xp: 25 });
  assert.equal(M.list(p).length, 1);
  assert.equal(M.list(p)[0].title, 'Lire 10 pages');
  assert.match(M.add(p, { title: 'Idée IA', from: 'ai' }).id, /^a:/);
  M.hide(p, 'g:fv');
  M.add(p, { id: 'g:fv', title: '5 portions', varId: 'fv', from: 'app' });
  assert.ok(!M.read(p).hidden.includes('g:fv'));
  assert.ok(M.remove(p, a.id));
  assert.equal(M.remove(p, 'm:absent'), false);
});

test('missions du jour selon le jour de la semaine (0 = lundi)', () => {
  const p = prof();
  M.add(p, { id: 'm:lun', title: 'Lundi', days: [0] });
  M.add(p, { id: 'm:mer', title: 'Mercredi', days: [2] });
  M.add(p, { id: 'm:tous', title: 'Tous', amount: 2, unit: 'verres' });
  const wed = M.today(p, { list: [] }, D('2026-06-10'));
  deq(wed.map((m) => m.id), ['m:mer', 'm:tous']);
  assert.equal(wed[0].key, 'm:m:mer');
  assert.equal(wed[1].label, 'Tous · 2 verres');
  deq(M.today(p, { list: [] }, D('2026-06-08')).map((m) => m.id), ['m:lun', 'm:tous']);
  deq(M.today(p, { list: [] }, D('2026-06-14')).map((m) => m.id), ['m:tous']); // dimanche
  deq(M.today(p, { list: [] }, 'pas une date'), []);
});

test('proposition acceptée non modifiée : suit le palier ; modifiée : figée', () => {
  const p = withGoal({ mvpa: 60 }, { mvpa: 300 }, D('2026-06-10').toISOString());
  const prop = byId(M.propose(p, { list: [] }, NOW), 'g:mvpa');
  M.add(p, Object.assign({}, prop, { auto: true }));
  const later = M.today(p, { list: [] }, D('2026-07-20'))[0];
  assert.equal(later.amount, 45);
  assert.equal(later.label, '45 min d\'activité aujourd\'hui');
  M.add(p, { id: 'g:mvpa', title: '20 min d\'activité aujourd\'hui', amount: 20, unit: 'min', varId: 'mvpa', from: 'app' });
  assert.equal(M.today(p, { list: [] }, D('2026-07-20'))[0].amount, 20);
});

test('ancien profil, objectif absent, valeurs bizarres : jamais d\'erreur', () => {
  const odd = [
    {}, { values: null }, { game: null }, { game: 'x' }, { game: { missions: 'x' } }, { game: { missions: [] } },
    { game: { missions: { v: 99, custom: 'x', hidden: 5 } } },
    { game: { missions: { custom: [null, 1, 'a', { title: 'ok' }, { title: 'x'.repeat(200) }, { title: 'b', xp: 1000 }], hidden: [null, 'g:fv', 'g:fv', '<img>'] } } },
    { goal: null }, { goal: { targets: null } }, { goal: { targets: { mvpa: 'abc', fv: NaN, sleep: null, __proto__: { x: 1 } }, created: 'hier' } },
    { goal: { targets: { mvpa: 300 } }, values: { mvpa: 'n/a' } }
  ];
  for (const o of odd) {
    assert.doesNotThrow(() => M.propose(o, undefined, NOW));
    assert.doesNotThrow(() => M.propose(o, { list: 'x' }, NOW));
    assert.doesNotThrow(() => M.today(o, null, NOW));
    assert.doesNotThrow(() => M.list(o));
  }
  const r = M.read(odd[7]);
  deq(r.custom.map((m) => m.title), ['ok']);
  deq(r.hidden, ['g:fv']);
  deq(M.read({}), { v: 1, custom: [], hidden: [] });
  assert.equal(M.propose(prof(), { list: [] }, NOW).length, 0, 'sans objectif ni levier : rien');
  const p = { values: {} };
  assert.ok(M.add(p, { title: 'Nouveau' }));
  assert.equal(p.game.missions.v, 1);
  deq(Array.from(M.propose(null)), []);
});

test('libellé : quantité ajoutée seulement si absente du titre', () => {
  assert.equal(M.labelOf({ title: '45 min d\'activité', amount: 45, unit: 'min' }), '45 min d\'activité');
  assert.equal(M.labelOf({ title: 'Eau', amount: 1.5, unit: 'L' }), 'Eau · 1,5 L');
  assert.equal(M.labelOf({ title: 'Au lit à temps pour 7,5 h', amount: 7.5, unit: 'h' }), 'Au lit à temps pour 7,5 h');
  assert.equal(M.labelOf({ title: 'Lire', amount: null }), 'Lire');
  assert.equal(M.labelOf({ title: '150 pompes', amount: 15, unit: 'pompes' }), '150 pompes · 15 pompes');
});

test('chaque gabarit donne un titre court, une XP valide et des jours valides', () => {
  for (const id of Object.keys(M.TEMPLATES)) {
    const v = LS.VAR[id];
    assert.ok(v, 'variable inconnue : ' + id);
    const s = M.TEMPLATES[id](id === 'smoke' ? 'current' : 1, id === 'smoke' ? 'former' : 2, 0.6, { cpd: 10 });
    assert.ok(s, id);
    assert.ok(s.title.length > 0 && s.title.length <= 80, id);
    assert.ok(s.xp >= 5 && s.xp <= 50, id);
    assert.ok(M.validate(Object.assign({ varId: id, from: 'app', id: 'g:' + id }, s)), 'valide : ' + id);
  }
});

test('variable retirée du profil : mission acceptée absente du jour, rien proposé', () => {
  const p = withGoal({ mvpa: 60, fv: 2 }, { mvpa: 300, fv: 5 });
  M.add(p, Object.assign({}, byId(M.propose(p, { list: [] }, NOW), 'g:mvpa'), { auto: true }));
  M.add(p, { id: 'g:fv', title: 'Fruits', varId: null, from: 'app' });
  M.add(p, { title: 'Perso liée', varId: 'mvpa' });
  M.add(p, { title: 'Libre' });
  assert.equal(M.today(p, { list: [] }, NOW).length, 4);
  p.excluded = ['mvpa', 'fv', 42, null];
  deq(M.today(p, { list: [] }, NOW).map((m) => m.title), ['Libre']);
  assert.equal(M.propose(p, { list: [{ id: 'mvpa', from: 60, to: 300 }] }, NOW, { all: true }).filter((x) => x.varId === 'mvpa' || x.varId === 'fv').length, 0);
});

test('XP des missions : on retire exactement ce qui a été versé, plafond de 200 par jour', async () => {
  const { readFileSync } = await import('node:fs');
  const vm = await import('node:vm');
  const win = { console }; win.window = win; win.globalThis = win; win.LS = {};
  vm.createContext(win);
  vm.runInContext(readFileSync(new URL('../app/js/app/habits.js', import.meta.url), 'utf8'), win, { filename: 'habits.js' });
  const { missionXp, MISSION_XP_CAP } = win.LS.habitsLogic;
  assert.equal(MISSION_XP_CAP, 200);
  const g = {}, day = '2026-06-10';
  // Cocher à 50, modifier à 5, décocher : −50 (et pas −5)
  assert.equal(missionXp(g, day, 'm:m:a', 50, true), 50);
  assert.equal(missionXp(g, day, 'm:m:a', 5, false), -50);
  // Boucle cocher / décocher : solde nul
  let total = 0;
  for (let i = 0; i < 20; i++) { total += missionXp(g, day, 'm:m:a', 50, true); total += missionXp(g, day, 'm:m:a', 5, false); }
  assert.equal(total, 0);
  // Cocher, supprimer, recréer (nouvelle clé), recocher… : plafonné à 200 pour la journée
  let gained = 0;
  for (let i = 0; i < 10; i++) gained += missionXp(g, day, 'm:m:x' + i, 50, true);
  assert.equal(gained, 200);
  assert.equal(missionXp(g, day, 'm:m:x0', 50, true), 0, 'déjà payée');
  // Décocher une mission payée libère sa part du plafond
  assert.equal(missionXp(g, day, 'm:m:x0', 0, false), -50);
  assert.equal(missionXp(g, day, 'm:m:y', 50, true), 50);
  // Un autre jour : nouveau plafond ; ancienne coche sans trace : rien retiré ; valeurs bizarres
  assert.equal(missionXp(g, '2026-06-11', 'm:m:a', 30, true), 30);
  assert.equal(missionXp(g, '2026-06-11', 'm:m:inconnue', 30, false), -0);
  const odd = { mxp: 'x' };
  assert.equal(missionXp(odd, day, 'm:m:a', NaN, true), 0);
  assert.equal(missionXp({ mxp: { [day]: { 'm:m:a': 'beaucoup' } } }, day, 'm:m:a', 0, false), -0);
  for (let i = 0; i < 20; i++) missionXp(g, '2026-07-' + String(i + 1).padStart(2, '0'), 'm:m:a', 10, true);
  assert.ok(Object.keys(g.mxp).length <= 14, 'anciens jours élagués');
});
