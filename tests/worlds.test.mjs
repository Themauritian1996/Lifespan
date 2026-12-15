// V1 — mondes 3D nommés : 5 régions par univers, couverture 1–11 sans trou, noms FR/EN uniques, recettes 3D et héritage des univers personnalisés.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLS } from './helpers/load.mjs';

const LS = loadLS(['i18n-en.js', 'i18n/en-univers.js', 'app/univers.js']);
const U = LS.Univers, EN = LS.I18N_EN;
const HEX = /^#[0-9a-f]{6}$/;

test('chaque univers possède exactement 5 régions nommées couvrant les rangs 1 à 11 sans trou ni chevauchement', () => {
  assert.equal(U.PRESETS.length, 5);
  for (const p of U.PRESETS) {
    assert.ok(Array.isArray(p.worlds), p.id + ' : worlds absent');
    assert.equal(p.worlds.length, 5, p.id + ' : 5 régions attendues');
    const covered = [];
    p.worlds.forEach((w, idx) => {
      assert.equal(w.index, idx, p.id + ' index');
      assert.deepEqual(Array.from(w.ranks), Array.from(U.WORLD_SPANS[idx]), `${p.id} région ${idx + 1} : plage attendue`);
      assert.equal(w.minRank, w.ranks[0]);
      assert.equal(w.maxRank, w.ranks[1]);
      for (let r = w.minRank; r <= w.maxRank; r++) covered.push(r);
    });
    assert.deepEqual(covered, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], p.id + ' : couverture exacte des rangs 1..11 sans trou ni doublon');
    for (let r = 1; r <= 11; r++) {
      const w = U.worldAt(p.id, r);
      assert.ok(r >= w.minRank && r <= w.maxRank, `${p.id} rang ${r} → ${w.id}`);
    }
    // Bornes hors plage : repli propre sur la première ou la dernière région
    assert.equal(U.worldAt(p.id, 0).index, 0);
    assert.equal(U.worldAt(p.id, -5).index, 0);
    assert.equal(U.worldAt(p.id, 99).index, 4);
    assert.equal(U.worldForRankIdx(p.id, 0).index, 0);
    assert.equal(U.worldForRankIdx(p.id, 2).index, 1);
    assert.equal(U.worldForRankIdx(p.id, 4).index, 2);
    assert.equal(U.worldForRankIdx(p.id, 6).index, 3);
    assert.equal(U.worldForRankIdx(p.id, 8).index, 4);
  }
});

test('noms FR et EN présents, uniques sur les 25 régions, avec ambiance et traduction enregistrée', () => {
  const frNames = new Set(), enNames = new Set(), ids = new Set(), biomes = new Set();
  for (const p of U.PRESETS) {
    for (const w of p.worlds) {
      assert.ok(typeof w.name === 'string' && w.name.trim().length >= 4, `${w.id} : nom FR`);
      assert.ok(typeof w.en === 'string' && w.en.trim().length >= 4, `${w.id} : nom EN`);
      assert.ok(typeof w.mood === 'string' && w.mood.trim().length >= 6, `${w.id} : mood`);
      assert.notEqual(w.name.trim(), w.en.trim(), `${w.id} : FR et EN distincts`);
      assert.ok(!frNames.has(w.name), 'nom FR en double : ' + w.name);
      assert.ok(!enNames.has(w.en), 'nom EN en double : ' + w.en);
      assert.ok(!ids.has(w.id), 'identifiant de région en double : ' + w.id);
      frNames.add(w.name);
      enNames.add(w.en);
      ids.add(w.id);
      biomes.add(w.biome);
      assert.equal(EN[w.name], w.en, `en-univers.js aligné pour « ${w.name} »`);
      assert.ok(typeof EN[w.mood] === 'string' && EN[w.mood].length > 0, `en-univers.js traduit l'ambiance « ${w.mood} »`);
    }
  }
  assert.equal(frNames.size, 25);
  assert.equal(enNames.size, 25);
  assert.equal(biomes.size, 25, 'chaque région a son propre biome');
});

test('chaque région fournit une recette 3D complète (biome, props, sky, fog, palette)', () => {
  for (const p of U.PRESETS) {
    for (const w of p.worlds) {
      assert.ok(typeof w.biome === 'string' && w.biome.length > 0, w.id + ' biome');
      assert.ok(Array.isArray(w.props) && w.props.length >= 3, w.id + ' props');
      assert.ok(w.props.every((x) => typeof x === 'string' && x.length > 0));
      assert.ok(HEX.test(w.sky.top) && HEX.test(w.sky.bot) && HEX.test(w.sky.tint), w.id + ' sky');
      assert.ok(typeof w.sky.clouds === 'number' && w.sky.clouds >= 0, w.id + ' sky.clouds');
      assert.ok(HEX.test(w.fog.color) && w.fog.near > 0 && w.fog.far > w.fog.near, w.id + ' fog');
      for (const k of ['ground', 'groundDeep', 'rock', 'foliage', 'accent', 'water']) {
        assert.ok(HEX.test(w.palette[k]), `${w.id} palette.${k}`);
      }
    }
  }
});

test('un univers personnalisé hérite automatiquement des 5 régions de sa métaphore', () => {
  for (const m of U.METAPHORS) {
    const preset = U.PRESETS.find((p) => p.metaphor === m);
    const custom = U.validateUniverse({
      name: 'Mon monde ' + m, role: 'Explorateur', decor: 'Horizon libre',
      metaphor: m, accent: '#3388cc', bg: '#0c1018', words: {}, ranks: ['Début', 'Suite', 'Sommet']
    });
    assert.ok(custom.ok, custom.errors.join());
    const prof = { universe: { active: 'u-test1234', custom: [Object.assign({ id: 'u-test1234' }, custom.value)] } };
    const resolved = U.resolve(U.stateOf(prof));
    assert.equal(resolved.custom, true);
    assert.equal(resolved.metaphor, m);
    assert.equal(JSON.stringify(resolved.worlds), JSON.stringify(preset.worlds), m + ' : régions héritées de la métaphore');
    assert.equal(U.worldAt(resolved, 5).name, U.worldAt(preset, 5).name);
    // Toute mutation de la copie résolue ne touche jamais le catalogue
    resolved.worlds[0].name = 'Modifié';
    assert.notEqual(preset.worlds[0].name, 'Modifié');
  }
  assert.equal(U.worldsOf({ metaphor: 'custom', base: 'space' })[0].id, 'space-1');
  assert.equal(U.worldsOf(null)[0].id, 'classic-1');
});
