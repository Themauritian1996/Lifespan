// A2 — unités par variable, double unité, variables retirées (prof.excluded) et clé du cache de ctxFor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { APP_JS } from './helpers/load.mjs';

const stub = () => new Proxy(function () {}, {
  get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === 'length' ? 0 : k === 'then' ? undefined : k === Symbol.iterator ? function* () {} : stub()),
  apply: () => stub(), construct: () => stub(), set: () => true
});

// Charge l'app dans un contexte vm ; prefs = réglages déjà enregistrés sur l'appareil
function boot(prefs) {
  const store = prefs ? { 'lifespan.prefs': JSON.stringify(prefs) } : {};
  const ctx = {
    console, Intl, navigator: { language: 'fr', userAgent: '' },
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    document: stub(), setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, location: { hash: '', protocol: 'file:' },
    ResizeObserver: class { observe() {} disconnect() {} }, IntersectionObserver: class { observe() {} disconnect() {} }, getComputedStyle: () => stub(), performance: { now: () => 0 }
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['i18n-en.js', 'i18n/en-units.js', 'i18n.js', 'sources.js', 'model.js', 'engine.js', 'charts.js', 'avatar.js', 'app/core.js', 'app/gamify.js', 'app/sheets.js', 'app/view-sim.js']) {
    vm.runInContext(readFileSync(join(APP_JS, f), 'utf8'), ctx, { filename: f });
  }
  return { LS: ctx.LS, A: ctx.LS.app };
}

const decOf = (st) => { const s = String(st); return s.includes('.') ? s.split('.')[1].length : 0; };

test('chaque unité : conversions aller-retour sans dérive', () => {
  const { A, LS } = boot();
  const ids = Object.keys(A.UNITS);
  assert.ok(ids.includes('weight') && ids.includes('height') && ids.includes('waist') && ids.includes('ldl') && ids.includes('hdl') && ids.includes('tg') && ids.includes('glucose'));
  for (const id of ids) {
    const v = LS.VAR[id] || { min: 120, max: 220, step: 1 };
    for (const u of A.unitsOf(id)) {
      assert.ok(A.setUnit(id, u.key));
      assert.equal(A.unitKey(id), u.key);
      // 1) valeurs de la jauge (grille du pas affiché) : fromUi puis toUi redonne exactement la valeur
      const lo = Math.ceil((v.min * u.f) / u.step) * u.step, hi = Math.floor((v.max * u.f) / u.step) * u.step;
      const n = Math.min(400, Math.round((hi - lo) / u.step));
      for (let i = 0; i <= n; i++) {
        const ui = +(lo + ((hi - lo) * i) / n).toFixed(decOf(u.step));
        const snapped = +(Math.round(ui / u.step) * u.step).toFixed(decOf(u.step));
        const back = A.toUi(id, A.fromUi(id, snapped));
        assert.equal(back, snapped, `${id} ${u.key} : ${snapped} → ${back}`);
      }
      // 2) valeurs du modèle : plusieurs allers-retours ne bougent plus après le premier
      for (const x of [v.min, (v.min + v.max) / 2, v.max, v.min + v.step * 3]) {
        let m = A.fromUi(id, A.toUi(id, x));
        // écart du premier aller-retour borné par la précision d'affichage (d + 2 décimales dans l'unité affichée)
        assert.ok(Math.abs(m - x) <= Math.pow(10, -(u.d + 2)) / u.f, `${id} ${u.key} : ${x} → ${m}`);
        for (let k = 0; k < 20; k++) m = A.fromUi(id, A.toUi(id, m));
        assert.equal(m, A.fromUi(id, A.toUi(id, x)), `${id} ${u.key} : dérive après 20 allers-retours`);
      }
    }
  }
});

test('APP.U garde sa forme ; null pour l\'unité du modèle', () => {
  const { A } = boot();
  assert.equal(A.U('weight'), null);
  assert.equal(A.U('sbp'), null);
  A.setUnit('weight', 'lb');
  const u = A.U('weight');
  assert.equal(u.unit, 'lb'); assert.equal(typeof u.f, 'number'); assert.equal(typeof u.step, 'number'); assert.equal(typeof u.d, 'number');
  assert.equal(A.setUnit('weight', 'stone'), false, 'clé inconnue refusée');
  assert.equal(A.setUnit('__proto__', 'kg'), false);
});

test('anciens réglages wUnit / hUnit / lab compris, units prioritaire', () => {
  const { A } = boot({ wUnit: 'lb', hUnit: 'in', lab: 'mmol' });
  assert.equal(A.unitKey('weight'), 'lb');
  assert.equal(A.unitKey('height'), 'ftin');
  assert.equal(A.unitKey('waist'), 'in');
  for (const id of ['ldl', 'hdl', 'tg', 'glucose']) assert.equal(A.unitKey(id), 'mmol');
  assert.equal(A.U('ldl').unit, 'mmol/L');
  assert.ok(A.hIn());
  const b = boot({ wUnit: 'lb', lab: 'mmol', units: { weight: 'kg', glucose: 'mgdl', ldl: 'inconnue' } }).A;
  assert.equal(b.unitKey('weight'), 'kg');
  assert.equal(b.unitKey('glucose'), 'mgdl');
  assert.equal(b.unitKey('ldl'), 'mmol', 'clé invalide → ancien réglage');
  const c = boot().A;
  assert.equal(c.unitKey('weight'), 'kg'); assert.equal(c.unitKey('ldl'), 'gl'); assert.equal(c.unitKey('height'), 'cm');
});

test('affichage : pieds-pouces et double unité', () => {
  const { A, LS } = boot();
  A.setUnit('height', 'ftin');
  assert.equal(A.fmtUnit('height', 177.8), '5′ 10″');
  A.setUnit('weight', 'kg');
  assert.ok(!A.fmtVal(LS.VAR.weight, 70).includes('('));
  LS.Prefs.set({ dualUnits: true });
  const s = A.fmtVal(LS.VAR.weight, 70, { height: 175 });
  assert.match(s, /^70,0 kg \(154 lb\) · IMC 22,9$/);
  A.setUnit('ldl', 'gl');
  assert.match(A.fmtVal(LS.VAR.ldl, 1.3), /^1,30 g\/L \(3,36 mmol\/L\)$/);
  A.setUnit('ldl', 'mmol');
  assert.match(A.fmtVal(LS.VAR.ldl, 1.3), /^3,36 mmol\/L \(130 mg\/dL\)$/);
  assert.equal(A.fmtVal(LS.VAR.sbp, 120), '120 mmHg', 'variable sans catalogue inchangée');
  assert.equal(A.fmtVal(LS.VAR.ldl, null), 'Inconnu');
});

test('ctxFor : variable retirée = moyenne de population, prof.values intact', () => {
  const { A, LS } = boot();
  const prof = A.makeExample();
  prof.values = Object.assign({}, prof.values, { sleep: 5, alcohol: 20, sbp: 150, ldl: 2.2 });
  const before = JSON.stringify(prof.values);
  prof.excluded = ['sleep', 'alcohol', 'sbp', 'ldl'];
  const c1 = A.ctxFor(prof);
  assert.equal(JSON.stringify(prof.values), before, 'prof.values modifié');
  const def = LS.defaultValues();
  const ref = Object.assign({}, prof, { id: prof.id + '-ref', values: Object.assign({}, prof.values, { sleep: def.sleep, alcohol: def.alcohol, sbp: def.sbp, ldl: def.ldl }) });
  delete ref.excluded;
  const c2 = A.ctxFor(ref);
  // (l'âge est recalculé à l'instant de chaque appel : tolérance d'une fraction de seconde)
  assert.ok(Math.abs(c1.ev.leTotal - c2.ev.leTotal) < 1e-6, c1.ev.leTotal + ' ≠ ' + c2.ev.leTotal);
  assert.ok(Math.abs(c1.ev.haleTotal - c2.ev.haleTotal) < 1e-6);
  assert.equal(c1.p.sleep, def.sleep);
  assert.ok(!c1.lev.list.some((l) => prof.excluded.includes(l.id)), 'aucun levier sur une variable retirée');
  assert.ok(A.isExcluded(prof, 'sleep') && !A.isExcluded(prof, 'mvpa'));
});

test('ctxFor : poids et taille retirés → IMC et taille de population', () => {
  const { A, LS } = boot();
  const prof = A.makeExample();
  prof.values.weight = 120;
  prof.excluded = ['weight', 'height'];
  const c = A.ctxFor(prof);
  assert.equal(c.p.height, A.POP_HEIGHT[prof.sex]);
  assert.ok(Math.abs(c.p.weight / Math.pow(c.p.height / 100, 2) - LS.BASE_PROFILE.bmi) < 0.01);
  assert.equal(prof.values.weight, 120);
});

test('ctxFor : la clé du cache change quand excluded change', () => {
  const { A } = boot();
  const prof = A.makeExample();
  const a = A.ctxFor(prof);
  assert.equal(A.ctxFor(prof), a, 'même profil → cache réutilisé');
  prof.excluded = ['mvpa'];
  const b = A.ctxFor(prof);
  assert.notEqual(b, a);
  assert.notEqual(b.key, a.key);
  assert.ok(!b.lev.list.some((l) => l.id === 'mvpa'));
  prof.excluded = ['mvpa', 'steps'];
  assert.notEqual(A.ctxFor(prof).key, b.key);
  delete prof.excluded;
  assert.ok(Math.abs(A.ctxFor(prof).ev.leTotal - a.ev.leTotal) < 1e-6);
});

test('pas des boutons − / + : arrondi sur la grille sans décimales parasites', () => {
  const { A } = boot();
  assert.equal(A.snapStep(0.1 + 0.2, 0.1), 0.3);
  assert.equal(A.snapStep(163.14 + 1, 1), 164);
  assert.equal(A.snapStep(77.16, 1, 'floor'), 77);
  assert.equal(A.snapStep(440.9, 1, 'ceil'), 441);
  assert.equal(A.snapStep(3.36 + 0.05, 0.05), 3.4);
});

test('liste des pays : repli trié sur LS.COUNTRIES', () => {
  const { A, LS } = boot();
  const list = A.countryEntries();
  assert.equal(list.length, Object.keys(LS.COUNTRIES).length);
  const labels = list.map((c) => c[1]);
  assert.deepEqual(labels, labels.slice().sort((a, b) => a.localeCompare(b, 'fr-FR')));
});
