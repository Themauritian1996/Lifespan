// Tests des dimensions de bien-être — MASTER.md §3.8. Usage : node --test tests/wellbeing.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', 'js');
const win = { console };
win.window = win;
win.globalThis = win;
vm.createContext(win);
for (const f of ['sources.js', 'model.js', 'engine.js', 'wellbeing.js']) vm.runInContext(readFileSync(join(dir, f), 'utf8'), win, { filename: f });
const LS = win.LS, W = LS.wellbeing;
const IDS = ['energy', 'sleep', 'cardio', 'mind', 'mood', 'active'];
const NOW = new Date('2026-06-01T00:00:00Z');

const mk = (over = {}, sex = 'M') => ({
  id: 't', sex, height: sex === 'F' ? 164 : 177, country: 'FR', birth: '1986-06-01T00:00:00Z',
  values: Object.assign({}, LS.BASE_PROFILE, { weight: 80, vo2max: null, grip: null, waist: null, sbp: null, ldl: null, hdl: null, tg: null, hba1c: null, glucose: null, rhr: null, parents: null }, over)
});
const sc = (over, sex) => W.score(mk(over, sex), { now: NOW });
const dist = (a, b) => IDS.reduce((s, k) => s + Math.abs(a[k].v - b[k].v), 0);

test('API et 6 dimensions', () => {
  assert.equal(W.DIMS.map((d) => d.id).join(), IDS.join());
  const ids = new Set(LS.VARS.map((v) => v.id));
  for (const d of W.DIMS) {
    assert.ok(d.label_fr && d.label_en && ['A', 'B', 'C'].includes(d.grade));
    d.vars.forEach((v) => assert.ok(ids.has(v), d.id + ' : variable inconnue ' + v));
    d.sources.forEach((s) => assert.ok(LS.SOURCES[s], d.id + ' : source absente ' + s));
    const sum = d.weights.reduce((s, w) => s + w.w, 0);
    assert.ok(Math.abs(sum - 1) < 1e-9, d.id + ' : poids = ' + sum);
    d.weights.forEach((w) => assert.ok(w.sources.length > 0));
    assert.ok(W.explain(d.id).length > 100);
  }
  assert.equal(W.DIMS.find((d) => d.id === 'mood').grade, 'C');
  assert.equal(W.DIMS.find((d) => d.id === 'mind').grade, 'C');
});

test('scores dans [0,100] et lo ≤ v ≤ hi, y compris cas extrêmes', () => {
  const cases = [{}, { sleep: 3.5, mvpa: 0, stress: 10, phq: 27, smoke: 'current', cpd: 40, insomnia: 2, weight: 150, alcohol: 70, opioids: 2 },
    { sleep: 7.5, mvpa: 600, steps: 15000, stress: 0, phq: 0, bmi: 22, vo2max: 60, grip: 60, sbp: 110, ldl: 0.8, hba1c: 5, rhr: 48, ls: 10, social: 10 }];
  for (const c of cases) for (const sex of ['M', 'F']) {
    const s = sc(c, sex);
    for (const k of IDS) {
      const { v, lo, hi } = s[k];
      assert.ok(v >= 0 && v <= 100 && lo >= 0 && hi <= 100 && lo <= v && v <= hi, k + ' ' + JSON.stringify(s[k]));
    }
  }
  const p = W.project(mk({ mvpa: 300 }), { targets: { mvpa: 600 }, deadline: '2027-01-01' }, { now: NOW });
  for (const h of ['now', 'm3', 'y1', 'y5']) for (const k of IDS) { const { v, lo, hi } = p[h][k]; assert.ok(lo >= 0 && hi <= 100 && lo <= v && v <= hi, h + k); }
});

test('meilleur sommeil → sommeil et énergie en hausse', () => {
  const bad = sc({ sleep: 5.5, insomnia: 2 }), good = sc({ sleep: 7.5, insomnia: 0 });
  assert.ok(good.sleep.v > bad.sleep.v + 10);
  assert.ok(good.energy.v > bad.energy.v);
});

test('projection : objectif de sommeil → hausse à 3 mois', () => {
  const prof = mk({ sleep: 5.5, insomnia: 2 });
  const g = W.project(prof, { targets: { sleep: 7.5, insomnia: 0 }, deadline: '2026-09-01' }, { now: NOW });
  const n = W.project(prof, null, { now: NOW });
  assert.ok(g.m3.sleep.v > n.m3.sleep.v + 5);
  assert.ok(g.m3.energy.v > n.m3.energy.v);
});

test('arrêt du tabac → cardio et capital actif en hausse à 5 ans', () => {
  const prof = mk({ smoke: 'current', cpd: 15 });
  const goal = W.project(prof, { targets: { smoke: 'former' }, deadline: '2026-12-01' }, { now: NOW });
  const keep = W.project(prof, null, { now: NOW });
  assert.ok(goal.y5.cardio.v > keep.y5.cardio.v + 2, goal.y5.cardio.v + ' vs ' + keep.y5.cardio.v);
  assert.ok(goal.y5.active.v > keep.y5.active.v + 1, goal.y5.active.v + ' vs ' + keep.y5.active.v);
});

test('cinétique : m3 plus proche de maintenant que y5', () => {
  const prof = mk({ smoke: 'current', cpd: 15, sleep: 5.8, mvpa: 30, steps: 4000, weight: 92, stress: 7 });
  const goals = { targets: { smoke: 'former', sleep: 7.5, mvpa: 250, steps: 9000, weight: 78, stress: 3 }, deadline: '2027-03-01' };
  const p = W.project(prof, goals, { now: NOW });
  assert.ok(dist(p.now, p.m3) < dist(p.now, p.y5), dist(p.now, p.m3) + ' vs ' + dist(p.now, p.y5));
  assert.ok(dist(p.now, p.m3) < dist(p.now, p.y1));
  // le sommeil réagit plus vite que le capital actif
  const gain = (k, h) => p[h][k].v - p.now[k].v;
  assert.ok(gain('sleep', 'm3') / gain('sleep', 'y5') > gain('active', 'm3') / gain('active', 'y5'));
});

test('sans objectif : maintien des habitudes + vieillissement (pas d\'amélioration)', () => {
  const p = W.project(mk(), null, { now: NOW });
  for (const k of IDS) assert.ok(p.y5[k].v <= p.now[k].v + 1e-9, k);
  assert.ok(p.y5.active.v < p.now.active.v);
});

test('déterminisme et entrées intactes', () => {
  const prof = mk({ sleep: 6 });
  const snap = JSON.stringify(prof);
  const goals = { targets: { sleep: 7.5 }, deadline: '2026-12-01' };
  assert.equal(JSON.stringify(W.project(prof, goals, { now: NOW })), JSON.stringify(W.project(prof, goals, { now: NOW })));
  assert.equal(JSON.stringify(W.score(prof, { now: NOW })), JSON.stringify(W.score(prof, { now: NOW })));
  assert.equal(JSON.stringify(prof), snap);
});

test('données manquantes → fourchette plus large', () => {
  const full = sc({ vo2max: 45, grip: 45, sbp: 120, ldl: 1.0, hba1c: 5.2, rhr: 58, waist: 85 });
  const part = sc({});
  assert.ok(part.cardio.hi - part.cardio.lo > full.cardio.hi - full.cardio.lo);
});
