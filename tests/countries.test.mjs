import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { loadLS, readApp } from './helpers/load.mjs';

const LS = loadLS();
// Traductions anglaises (fichier chargé comme dans index.html).
vm.runInContext(readApp('i18n/en-countries.js'), (() => {
  const ctx = { window: null, LS };
  ctx.window = ctx; ctx.root = ctx;
  return vm.createContext(ctx);
})(), { filename: 'en-countries.js' });
const EN = LS.I18N_EN;

test('au moins 60 pays, codes ISO alpha-2 (plus QC et UK)', () => {
  const keys = Object.keys(LS.COUNTRIES);
  assert.ok(keys.length >= 60, `${keys.length} pays`);
  for (const k of keys) assert.match(k, /^[A-Z]{2}$/, k);
  assert.ok(keys.includes('QC') && keys.includes('UK'));
});

test('valeurs plausibles pour chaque pays', () => {
  for (const [k, c] of Object.entries(LS.COUNTRIES)) {
    assert.ok(c.label && c.src, `${k} libellé/source`);
    for (const s of ['M', 'F']) {
      assert.ok(c.e0[s] >= 50 && c.e0[s] <= 90, `${k} e0 ${s}=${c.e0[s]}`);
      assert.ok(c.hale[s] >= 0.8 && c.hale[s] <= 0.95, `${k} hale ${s}=${c.hale[s]}`);
    }
    assert.ok(c.e0.F >= c.e0.M - 1, `${k} F >= M-1`);
  }
});

test('libellés français uniques et traduits en anglais', () => {
  const labels = Object.values(LS.COUNTRIES).map((c) => c.label);
  assert.equal(new Set(labels).size, labels.length);
  for (const l of labels) assert.ok(typeof EN[l] === 'string' && EN[l], `traduction manquante : ${l}`);
});

test('les 7 pays d\'origine sont inchangés', () => {
  const orig = {
    FR: ['France', 80.3, 85.9, 0.897, 0.871], BE: ['Belgique', 80.1, 84.3, 0.89, 0.87], CH: ['Suisse', 82.2, 85.8, 0.89, 0.87],
    CA: ['Canada', 79.5, 84.0, 0.89, 0.87], QC: ['Québec', 81.0, 84.7, 0.89, 0.87], UK: ['Royaume-Uni', 78.8, 82.8, 0.88, 0.86],
    US: ['États-Unis', 76.5, 81.4, 0.86, 0.85]
  };
  for (const [k, [label, m, f, hm, hf]] of Object.entries(orig)) {
    const c = LS.COUNTRIES[k];
    assert.deepEqual([c.label, c.e0.M, c.e0.F, c.hale.M, c.hale.F], [label, m, f, hm, hf], k);
  }
});

test('LS.countryList est triée et complète', () => {
  for (const lang of ['fr', 'en']) {
    const list = LS.countryList(lang);
    assert.equal(list.length, Object.keys(LS.COUNTRIES).length);
    const names = list.map((x) => x[1]);
    const sorted = [...names].sort((a, b) => a.localeCompare(b, lang, { sensitivity: 'base' }));
    assert.equal(names.join("|"), sorted.join("|"), lang);
  }
  assert.equal(LS.countryList('en').find((x) => x[0] === 'DE')[1], 'Germany');
});

test('le moteur s\'étalonne sur chaque pays', () => {
  for (const k of Object.keys(LS.COUNTRIES)) {
    const p = Object.assign({}, LS.defaultValues(), LS.BASE_PROFILE, { sex: 'M', height: 177, weight: 80, country: k, _age: 40 });
    const ev = LS.engine.core(p).leTotal;
    assert.ok(Number.isFinite(ev) && ev > 40 && ev < 105, `${k} EV=${ev}`);
  }
});
