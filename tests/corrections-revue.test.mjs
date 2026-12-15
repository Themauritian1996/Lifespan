// Corrections de la revue qa-guard (PR n°5). Usage : node --test tests/corrections-revue.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { loadLS, readApp } from './helpers/load.mjs';

const LS = loadLS(['sources.js', 'model.js', 'engine.js', 'plan.js', 'rewards.js', 'app/missions.js', 'app/health.js']);
const P = LS.Plan, R = LS.Rewards, H = LS.healthLogic;
const D = (s) => new Date(s + 'T12:00:00');
const TUE = D('2026-06-09');

const prof = () => ({
  id: 'p1', sex: 'M', height: 177, birth: '1980-01-01', country: 'FR',
  values: Object.assign({}, LS.defaultValues(), {
    mvpa: 30, steps: 3500, strength: 0, sitting: 11, sleep: 5.75, insomnia: 2, fv: 1, wg: 0, ssb: 14, meat: 10,
    alcohol: 15, smoke: 'current', cpd: 20, meditation: 0, nature: 0, weight: 98, stress: 8
  }),
  quests: [], checkins: {}, game: {}
});
const withPlan = (p, now) => { p.game.plan = P.build({ cats: ['activity', 'sleep', 'nutrition', 'stress'], minutes: 30 }, p, now); return p; };

test('boss : les PV comptent les missions du plan sur les 7 jours', () => {
  const p = withPlan(prof(), D('2026-06-08'));
  let perDay = 0;
  for (let i = 0; i < 7; i++) perDay += P.today(p.game.plan, p, D('2026-06-' + String(8 + i).padStart(2, '0'))).length;
  assert.ok(perDay >= 28, 'au moins 4 missions du plan par jour en moyenne : ' + perDay);
  const res = R.syncBoss(p, D('2026-06-08'));
  assert.ok(res.boss.max >= 21 + 28, 'PV ≥ 21 + 28, obtenu ' + res.boss.max);
  assert.equal(res.boss.max, 21 + perDay);
});

test('Health Connect : un check-in uniquement automatique ne rend pas la journée active', () => {
  const p = prof();
  const k = '2026-06-09';
  const days = H.applyDays(p, { [k]: { steps: 8000, sleep: 7, active: 30 } });
  assert.deepEqual([...days], [k]);
  assert.ok(p.checkins[k].auto.length > 0);
  assert.equal(R.isDayActive(p, k), false, 'des pas lus par le téléphone ne comptent pas comme une action');
  // Saisie manuelle : plus de .auto sur le champ saisi → journée active
  p.checkins[k] = { steps: 8000, sleep: 7, active: 30, drinks: 1, quests: [] };
  assert.equal(R.isDayActive(p, k), true);
  // Un champ saisi à la main en plus de l'automatique compte aussi
  p.checkins[k] = { steps: 8000, drinks: 2, auto: ['steps'], quests: [] };
  assert.equal(R.isDayActive(p, k), true);
});

test('Health Connect : health.js n\'émet plus « checkin » (aucune pièce ni XP)', () => {
  const src = readApp('app/health.js');
  assert.ok(!/emit\('checkin'/.test(src));
  assert.match(src, /emit\('health-sync'/);
});

test('weekStats : plan créé un mardi → 6 jours comptés sur la première semaine', () => {
  const p = withPlan(prof(), TUE);
  const wk = P.weekKey(TUE);
  const before = P.weekStats(p, p.game.plan, wk);
  const perDayAll = (() => { let n = 0; for (let i = 0; i < 7; i++) n += P.today(p.game.plan, p, D('2026-06-' + String(8 + i).padStart(2, '0'))).length; return n; })();
  const lundi = P.today(p.game.plan, p, D('2026-06-08')).length;
  assert.equal(before.total, perDayAll - lundi, 'le lundi, avant la création, n\'est pas compté');
  assert.ok(before.total > 0);
});

test('levier du jour : un plan actif qui couvre une variable retire le levier de cette variable', () => {
  const ctx = { console, setTimeout: () => 0 };
  ctx.window = ctx; ctx.globalThis = ctx;
  const todayStr = '2026-06-10';
  const handlers = {};
  const lev = { list: [{ id: 'mvpa' }, { id: 'sleep' }, { id: 'fv' }] };
  const APP = {
    todayKey: (d) => (d ? new Date(d).getFullYear() + '-' + String(new Date(d).getMonth() + 1).padStart(2, '0') + '-' + String(new Date(d).getDate()).padStart(2, '0') : todayStr),
    ctxFor: () => ({ lev }),
    dailyQuests: () => lev.list.map((l, i) => ({ id: l.id + ':0:' + i, lever: l.id, text: 'levier ' + l.id })),
    qDue: () => false, qDone: () => false, qStreak: () => 0,
    on: (n, f) => { (handlers[n] = handlers[n] || []).push(f); },
    missions: { today: () => [] }, store: { save() {} }, icon: () => '', esc: (s) => s, toast() {}, emit() {}, slot() {}
  };
  const L = { app: APP };
  ctx.LS = L;
  vm.createContext(ctx);
  for (const f of ['sources.js', 'model.js', 'engine.js', 'plan.js']) vm.runInContext(readApp(f), ctx, { filename: f });
  vm.runInContext(readApp('app/habits.js'), ctx, { filename: 'habits.js' });
  const pr = prof();
  const keys = () => APP.todayItems(pr).filter((i) => i.type === 'lever').map((i) => i.q.lever);
  assert.deepEqual([...keys()], ['mvpa', 'sleep', 'fv'], 'sans plan : les 3 leviers');
  pr.game.plan = L.Plan.build({ cats: ['activity'], minutes: 30 }, pr, D(todayStr));
  const covered = Object.keys(L.Plan.planOf(pr).steps);
  assert.ok(covered.includes('mvpa'));
  const after = keys();
  assert.ok(!after.includes('mvpa'), 'levier mvpa remplacé par la mission p:mvpa');
  covered.forEach((id) => assert.ok(!after.includes(id), id));
});
