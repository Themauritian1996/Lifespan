// Tests de la logique pure de wellbeing-ui.js. Usage : node --test tests/wellbeing-ui.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLS } from './helpers/load.mjs';

const LS = loadLS(['sources.js', 'model.js', 'engine.js', 'wellbeing.js', 'app/wellbeing-ui.js']);
const U = LS.wellbeingUI, W = LS.wellbeing;
const deps = { W, E: LS.engine, VAR: LS.VAR };
const NOW = new Date('2026-06-01T00:00:00Z');
const flat = (over = {}) => LS.engine.flat({ id: 't', sex: 'M', height: 177, country: 'FR', birth: '1986-06-01T00:00:00Z', values: Object.assign({}, LS.BASE_PROFILE, over) }, undefined, NOW);

test('le module s\'expose sans application (pas d\'erreur hors navigateur)', () => {
  assert.ok(U && typeof U.bestLever === 'function');
});

test('meilleur levier : sommeil court → le sommeil ressort pour la dimension Sommeil', () => {
  const lv = U.bestLever(deps, flat({ sleep: 5.2, insomnia: 2 }), 'sleep');
  assert.ok(lv && lv.gain > 5, JSON.stringify(lv));
  assert.ok(['sleep', 'insomnia'].includes(lv.id));
  assert.notEqual(lv.to, lv.from);
});

test('meilleur levier : choisit le plus grand gain, toujours une variable de la dimension', () => {
  const p = flat({ sleep: 5.5, mvpa: 20, steps: 3000, stress: 8, smoke: 'current', cpd: 15 });
  for (const d of W.DIMS) {
    const lv = U.bestLever(deps, p, d.id);
    if (!lv) continue;
    assert.ok(d.vars.includes(lv.id), d.id + ' : ' + lv.id);
    const base = W.score(null, { p })[d.id].v;
    for (const id of d.vars) {
      const t = LS.engine.leverValue(p, LS.VAR[id] || {});
      if (t == null || !LS.VAR[id]) continue;
      const q = Object.assign({}, p, { [id]: t }); if (id === 'smoke' && t === 'former') q.quit_years = 0;
      assert.ok(W.score(null, { p: q })[d.id].v - base <= lv.gain + 0.11, d.id + ' : ' + id);
    }
  }
});

test('meilleur levier : null si rien à gagner, entrées intactes', () => {
  const p = flat({ sleep: 7.75, insomnia: 0, mvpa: 400, steps: 12000, stress: 0, smoke: 'never', alcohol: 0, fv: 8, upf: 10, strength: 120 });
  const snap = JSON.stringify(p);
  assert.equal(U.bestLever(deps, p, 'sleep', 0.5), null);
  assert.equal(JSON.stringify(p), snap);
  assert.equal(U.bestLever(deps, p, 'inconnue'), null);
  assert.equal(U.bestLever(deps, null, 'sleep'), null);
});

test('formatage : nombres, fourchette, signe', () => {
  assert.equal(U.rangeText({ lo: 61.4, hi: 74.6 }), '61–75');
  assert.equal(U.rangeText(null), '—');
  assert.equal(U.fmt(null), '—');
  assert.equal(U.signed(6.4), '+6');
  assert.equal(U.signed(-2.2), '−2');
  assert.equal(U.signed(0), '0');
});

test('jauge : bornée entre 0 et 100', () => {
  const g = U.gauge({ v: 98, lo: -5, hi: 120 });
  assert.equal(JSON.stringify(g), JSON.stringify({ lo: 0, w: 100, v: 98 }));
});

test('lignes d\'horizon : 4 horizons, écart objectif − maintien ; sans objectif pas d\'écart', () => {
  const prof = { id: 't', sex: 'M', height: 177, country: 'FR', birth: '1986-06-01T00:00:00Z', values: Object.assign({}, LS.BASE_PROFILE, { sleep: 5.5, insomnia: 2 }) };
  const goal = { targets: { sleep: 7.5, insomnia: 0 }, deadline: '2026-09-01' };
  const keep = W.project(prof, null, { now: NOW }), g = W.project(prof, goal, { now: NOW });
  const rows = U.horizonRows(keep, g, 'sleep');
  assert.equal(rows.map((r) => r.key).join(), 'now,m3,y1,y5');
  assert.ok(rows[1].diff > 5);
  assert.equal(rows[0].diff, 0);
  const alone = U.horizonRows(keep, null, 'sleep');
  assert.ok(alone.every((r) => r.goal === null && r.diff === null));
});

test('hasGoals : ancien profil sans objectif ou sans cibles', () => {
  assert.equal(U.hasGoals({}), false);
  assert.equal(U.hasGoals({ goal: { targets: {} } }), false);
  assert.equal(U.hasGoals({ goal: { targets: { sleep: 7.5 } } }), true);
  assert.equal(U.hasGoals(null), false);
});
