// Refuge et Saisons : logique pure (tâche R, docs/CONTRATS-CAMP.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLS, readApp } from './helpers/load.mjs';

const LS = loadLS(['rewards.js', 'adventure.js', 'app/saisons.js', 'app/refuge.js']);
const S = LS.saisonsLogic, R = LS.refugeLogic;
const NOW = new Date(2026, 5, 30, 12);
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const month = (y, m, n) => Array.from({ length: n }, (_, i) => iso(y, m, i + 1));
const prof = (days, keys = ['lv:steps']) => ({ game: { days: Object.fromEntries(days.map((d) => [d, keys.slice()])) } });

test('profil vide ou abîmé : aucune exception, données nettoyées et bornées', () => {
  const bad = [{}, { game: null }, { game: { refuge: 'x', season: 7 } }, { game: { refuge: { peak: { force: 1e12, x: 3 }, place: { forge: 99, piste: 2, pont: 2, z: 1 }, roof: { forge: -1, piste: 3 }, seen: 1e9 }, season: { got: { 3: 'hier', 40: '2026-01-01' }, peak: { zz: 4, '2026-01': 900 }, catch: { m: 44, from: 'x' } } }, quests: 'non', checkins: 4 }];
  for (const p of bad) {
    const st = R.state(p, NOW), s = S.sync(p, NOW);
    assert.equal(st.buildings.length, 12);
    assert.ok(Object.values(p.game.refuge.peak).every((v) => v >= 0 && v <= 36500));
    assert.equal(s.catch, null);
    assert.ok(Object.keys(s.got).every((m) => +m >= 0 && +m < 12));
  }
  const p = bad[3];
  assert.deepEqual(Object.keys(p.game.refuge.roof), ['piste']);
  assert.ok(p.game.refuge.seen <= 36);
  assert.equal(p.game.season.peak['2026-01'], 31);
});

test('12 constructions, 2 par statistique, seuils strictement croissants', () => {
  assert.equal(R.BUILDINGS.length, 12);
  for (const s of R.STATS) assert.equal(R.BUILDINGS.filter((b) => b.stat === s).length, 2);
  for (const b of R.BUILDINGS) assert.ok(b.need[0] < b.need[1] && b.need[1] < b.need[2]);
  assert.equal(new Set(R.SLOTS.map(String)).size, 12);
  assert.ok(S.TIERS.every((t, i) => !i || t > S.TIERS[i - 1]));
});

test('les jours nourris construisent ; le futur ne compte pas', () => {
  const st = R.state(prof(month(2026, 6, 10)), NOW);
  assert.equal(st.buildings.find((b) => b.id === 'piste').level, 2);
  assert.equal(st.buildings.find((b) => b.id === 'pont').level, 1);
  assert.equal(st.buildings.find((b) => b.id === 'forge').level, 0);
  assert.equal(R.state(prof(month(2027, 1, 20)), NOW).built, 0);
});

test('jamais de recul, même si les coches disparaissent', () => {
  const p = prof(month(2026, 6, 26));
  const a = R.state(p, NOW);
  p.game.days = {};
  const b = R.state(p, NOW);
  assert.equal(b.total, a.total);
  assert.equal(S.sync(prof([]), NOW).count, 0);
  const q = prof(month(2026, 6, 12)); S.sync(q, NOW); q.game.days = {};
  assert.equal(S.sync(q, NOW).count, 12);
});

test('emplacement et toit au choix ; une place prise s’échange', () => {
  const p = prof(month(2026, 6, 8));
  const [a, b] = R.state(p, NOW).buildings.filter((x) => x.level);
  assert.notEqual(a.slot, b.slot);
  assert.ok(R.move(p, a.id, b.slot, NOW));
  const after = R.state(p, NOW).buildings;
  assert.equal(after.find((x) => x.id === a.id).slot, b.slot);
  assert.equal(after.find((x) => x.id === b.id).slot, a.slot);
  assert.equal(R.move(p, a.id, 12, NOW), false);
  assert.equal(R.move(p, 'forge', 0, NOW), false);
  assert.ok(R.paint(p, a.id, 4));
  assert.equal(R.paint(p, a.id, 9), false);
  assert.equal(R.state(p, NOW).buildings.find((x) => x.id === a.id).roof, 4);
});

test('trésor au 18e jour actif, une seule fois', () => {
  assert.equal(Object.keys(S.sync(prof(month(2026, 6, 17)), NOW).got).length, 0);
  const p = prof(month(2026, 6, 18));
  const a = S.sync(p, NOW);
  assert.deepEqual(Array.from(a.fresh), [5]);
  assert.equal(a.tier, 5);
  const b = S.sync(p, new Date(2027, 5, 30, 12));
  assert.equal(b.fresh.length, 0);
  assert.equal(b.got[5], '2026-06-18');
});

test('les 12 chapitres reviennent chaque année et s’obtiennent tous', () => {
  assert.equal(S.CHAPTERS.length, 12);
  assert.equal(new Set(S.CHAPTERS.map((c) => c.treasure)).size, 12);
  const days = [];
  for (let m = 1; m <= 12; m++) days.push(...month(2025, m, 18));
  assert.equal(Object.keys(S.sync(prof(days), NOW).got).length, 12);
});

test('rattrapage hors saison : plus de jours, à partir du moment choisi', () => {
  const p = prof(month(2026, 5, 10));
  assert.equal(S.startCatch(p, 5, NOW), false, 'pas le mois en cours');
  assert.equal(S.startCatch(p, 12, NOW), false);
  assert.ok(S.startCatch(p, 2, new Date(2026, 5, 1, 12)));
  for (const d of month(2026, 6, 23)) p.game.days[d] = ['lv:steps'];
  let st = S.sync(p, NOW);
  assert.equal(st.catch.count, 23);
  assert.equal(st.got[2], undefined);
  p.game.days['2026-06-24'] = ['lv:steps'];
  st = S.sync(p, NOW);
  assert.equal(st.got[2], '2026-06-30');
  assert.equal(st.catch, null);
  assert.equal(S.startCatch(p, 2, NOW), false, 'déjà obtenu');
});

test('jamais d’XP', () => {
  const p = Object.assign(prof(month(2026, 6, 20)), { xp: 100 });
  R.state(p, NOW); S.sync(p, NOW);
  assert.equal(p.xp, 100);
});

test('horloge reculée : le rattrapage repart d’aujourd’hui au lieu de rester bloqué', () => {
  const p = prof(month(2026, 6, 10));
  assert.ok(S.startCatch(p, 2, new Date(2031, 0, 5, 12)));
  const s = S.sync(p, new Date(2026, 5, 10, 12));
  assert.equal(s.catch.from, '2026-06-10');
  assert.equal(s.catch.count, 1);
});

test('écrans : focus gardé après une action, sol réutilisé, images espacées sur un téléphone lent', () => {
  const r = readApp('app/refuge.js'), s = readApp('app/saisons.js');
  assert.match(r, /moving = !moving; words\(\); fiche\(\); focusIn\('\[data-move\]'\)/);
  assert.match(r, /drop\(\+b\.dataset\.spot\); focusIn\('\[data-move\]'\)/);
  assert.match(r, /if \(!V\) return;/);
  assert.match(r, /bg = o\.bg \|\| ground\(/);
  assert.match(r, /cost \/ 500/);
  assert.match(s, /show\(\+c\.dataset\.catch\); back\.querySelector\([^\n]*\.focus\(/);
  assert.match(readFileSync(new URL('../app/css/refuge.css', import.meta.url), 'utf8'), /\.rf-stars i\.on \{ color: color-mix/);
});
