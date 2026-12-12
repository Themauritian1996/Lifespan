import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLS } from './helpers/load.mjs';

const LS = loadLS(['sources.js', 'model.js']);

test('VARS non vide', () => assert.ok(LS.VARS.length > 20));

test('ids de VARS uniques', () => {
  const ids = LS.VARS.map((v) => v.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('chaque variable a un grade A/B/C', () => {
  for (const v of LS.VARS) assert.ok(['A', 'B', 'C'].includes(v.grade), `${v.id}: grade=${v.grade}`);
});

test('chaque variable a au moins une source existante dans sources.js', () => {
  for (const v of LS.VARS) {
    assert.ok(Array.isArray(v.refs) && v.refs.length > 0, `${v.id}: aucune source`);
    for (const r of v.refs) assert.ok(LS.SOURCES[r], `${v.id}: source inconnue « ${r} »`);
  }
});
