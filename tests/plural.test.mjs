import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const load = (lang) => { const w = { LS: {}, localStorage: { getItem: () => JSON.stringify({ lang }), setItem() {} } }; w.window = w; const c = vm.createContext(w); vm.runInContext(readFileSync(new URL('../app/js/i18n.js', import.meta.url), 'utf8'), c); return w.LS.i18n; };
test('pluriels : « (s) » suit le nombre qui le précède, en français et en anglais', () => {
  const fr = load('fr').plural, en = load('en').plural;
  assert.equal(fr('Encore 1 jour(s) actif(s)'), 'Encore 1 jour actif');
  assert.equal(fr('0 jour(s), 3 construction(s)'), '0 jour, 3 constructions');
  assert.equal(fr('1,5 an(s)'), '1,5 an');
  assert.equal(en('0 day(s), 1 habit(s), 2 goal(s)'), '0 days, 1 habit, 2 goals');
  assert.equal(fr('an(s) en santé'), 'an(s) en santé');
});
