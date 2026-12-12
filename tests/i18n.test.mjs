import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLS, readApp } from './helpers/load.mjs';

const LS = loadLS(['i18n-en.js']);
const EN = LS.I18N_EN;

test('i18n-en.js se charge', () => {
  assert.ok(EN && typeof EN === 'object');
  assert.ok(Object.keys(EN).length > 100);
  assert.ok(Array.isArray(LS.I18N_EN_PATTERNS) && LS.I18N_EN_PATTERNS.length > 0);
});

test('aucune clé ni traduction vide', () => {
  for (const [k, v] of Object.entries(EN)) {
    assert.ok(k.trim().length > 0, 'clé vide');
    assert.equal(typeof v, 'string', `traduction non texte pour « ${k} »`);
    assert.ok(v.trim().length > 0, `traduction vide pour « ${k} »`);
  }
});

test('aucun doublon de clé dans le dictionnaire', () => {
  const src = readApp('i18n-en.js');
  const body = src.slice(src.indexOf('const D = {'), src.indexOf('LS.I18N_EN = D'));
  const seen = new Map();
  const dups = [];
  // paires 'clé': 'valeur' (guillemets simples ou doubles, échappements gérés)
  const str = String.raw`(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")`;
  const re = new RegExp(str + String.raw`\s*:\s*` + str, 'g');
  for (const m of body.matchAll(re)) {
    const key = (m[1] ?? m[2]).replace(/\\(.)/g, '$1');
    if (seen.has(key)) dups.push(key); else seen.set(key, 1);
  }
  assert.deepEqual(dups, [], `clés en double : ${dups.join(' | ')}`);
});

test('les motifs sont des [RegExp, remplacement]', () => {
  for (const [re, rep] of LS.I18N_EN_PATTERNS) {
    assert.ok(re instanceof RegExp || Object.prototype.toString.call(re) === '[object RegExp]');
    assert.ok(typeof rep === 'string' || typeof rep === 'function');
  }
});
