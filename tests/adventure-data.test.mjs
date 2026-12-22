// T9 — histoires de l'Aventure : structure, longueurs, équilibre des statistiques, DC et traduction anglaise.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLS, readApp } from './helpers/load.mjs';

const LS = loadLS(['app/univers.js', 'adventure-data.js', 'i18n/en-adventure.js']);
const D = LS.AdventureData, EN = LS.I18N_EN;
const IDS = ['classic', 'tower', 'trail', 'space', 'garden'];
const STATS = ['vigueur', 'force', 'vitalite', 'esprit', 'calme', 'lien'];
const SOLO = ['recit', 'tresor', 'camp'];
const DC = [[9, 11], [10, 12], [11, 14], [13, 15], [14, 17]];

const nodes = (u) => D[u].regions.flatMap((r) => r.nodes);
const choices = (u) => nodes(u).flatMap((n) => n.choices);
const texts = () => IDS.flatMap((u) => [D[u].title, D[u].intro, D[u].end,
  ...D[u].regions.flatMap((r) => [r.name, r.intro, r.boss]),
  ...nodes(u).flatMap((n) => [n.title, n.text]),
  ...choices(u).flatMap((c) => [c.label, c.win, c.fail].filter((s) => s !== undefined))]);

test('5 univers × 5 régions × 6 étapes, noms des régions repris de univers.js', () => {
  assert.equal(Object.keys(D).join(), IDS.join());
  for (const u of IDS) {
    assert.ok(D[u].title && D[u].intro && D[u].end, u);
    assert.equal(D[u].regions.length, 5, u);
    D[u].regions.forEach((r, i) => {
      assert.equal(r.id, i);
      assert.equal(r.name, LS.Univers.worldsOf(u)[i].name, u + ' région ' + i);
      assert.ok(r.intro && r.boss);
      assert.equal(r.nodes.length, 6);
      const t = r.nodes.map((n) => n.type);
      assert.equal([t[0], t[1], t[2], t[4], t[5]].join(), 'recit,epreuve,rencontre,epreuve,gardien', u + ' ' + i);
      assert.ok(t[3] === 'tresor' || t[3] === 'camp', u + ' ' + i);
    });
  }
});

test('longueurs, choix et DC par région', () => {
  for (const u of IDS) D[u].regions.forEach((r, i) => r.nodes.forEach((n) => {
    const where = `${u} ${i} ${n.title}`;
    assert.ok(n.title && n.text && n.text.length <= 260, where);
    assert.ok(n.choices.length >= 1 && n.choices.length <= 3, where);
    for (const c of n.choices) {
      assert.ok(c.label && c.label.length <= 46, where + ' label : ' + c.label);
      assert.ok(c.win && c.win.length <= 170, where + ' win');
    }
    if (SOLO.includes(n.type)) {
      assert.equal(n.choices.length, 1, where);
      assert.equal(n.choices[0].stat, undefined, where);
    } else for (const c of n.choices) {
      assert.ok(STATS.includes(c.stat), where + ' stat');
      assert.ok(c.fail && c.fail.length <= 170, where + ' fail');
      assert.ok(Number.isInteger(c.dc) && c.dc >= DC[i][0] && c.dc <= DC[i][1], where + ' dc ' + c.dc);
    }
  }));
});

test('chaque statistique représente 10 à 24 % des choix (par univers et au total)', () => {
  for (const [name, list] of [...IDS.map((u) => [u, choices(u)]), ['total', IDS.flatMap(choices)]]) {
    const rolled = list.filter((c) => c.stat);
    for (const s of STATS) {
      const share = rolled.filter((c) => c.stat === s).length / rolled.length;
      assert.ok(share >= 0.10 && share <= 0.24, `${name} ${s} : ${(share * 100).toFixed(1)} %`);
    }
  }
});

test('chaque phrase française a sa traduction anglaise, sans clé en double', () => {
  for (const s of texts()) assert.ok(typeof EN[s] === 'string' && EN[s].trim(), 'sans traduction : ' + s);
  const keys = [...readApp('i18n/en-adventure.js').matchAll(/^    ("(?:[^"\\]|\\.)*"): /gm)].map((m) => JSON.parse(m[1]));
  assert.equal(keys.length, new Set(keys).size);
  assert.equal(keys.length, new Set(texts()).size);
});
