// Suivi : sections, calendrier, séries, statistiques ; bruitages et médaillons présents et branchés.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
const at = (f) => new URL('../app/' + f, import.meta.url), read = (f) => readFileSync(at(f), 'utf8'), w = {};
['js/film-plates.js', 'js/scenes.js', 'js/suivi.js'].forEach((f) => new Function('window', read(f))(w)); const LS = w.LS, V = LS.Suivi, one = (key, sec, grade) => ({ key, sec, grade: grade || 3, scene: 'marche', label: key });

test('chaque scène appartient à une seule section, chaque variable citée existe dans le modèle', () => {
  const all = V.SECTIONS.flatMap((s) => s.scenes); assert.deepEqual([...all].sort(), LS.Scenes.LIST.map((s) => s.id).sort()); const model = read('js/model.js');
  V.SECTIONS.forEach((s) => { assert.ok(LS.Scenes.has(s.scene)); s.vars.forEach((v) => assert.ok(new RegExp(`(id: |food\\()'${v}'`).test(model), v)); });
});

test('calendrier : semaines complètes du lundi au dimanche, tous les jours du mois une fois', () => {
  for (const [y, m] of [[2026, 11], [2026, 1], [2024, 1], [2027, 7]]) { const c = V.month(y, m), n = new Date(y, m + 1, 0).getDate(); assert.equal(c.length % 7, 0); assert.equal(V.dow(c[0].d), 0); assert.equal(c.filter((x) => !x.out).length, n); assert.equal(new Set(c.map((x) => x.d)).size, c.length); }
});

test('séries : aujourd’hui vide ne casse rien, un jour protégé non plus, un vrai trou si', () => {
  const L = {}; ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-10', '2026-12-12', '2026-12-13'].forEach((d) => { L[d] = [one('a', 'bouger')]; });
  assert.deepEqual(V.streaks(L, '2026-12-14'), { now: 2, best: 3 }); assert.deepEqual(V.streaks(L, '2026-12-14', { '2026-12-11': 1 }), { now: 3, best: 3 }); assert.deepEqual(V.streaks(L, '2026-12-20'), { now: 0, best: 3 }); assert.deepEqual(V.streaks({}, '2026-12-20'), { now: 0, best: 0 });
});

test('statistiques : mois comparé au même nombre de jours, filtre par section, semaines et objectifs', () => {
  const L = { '2026-11-02': [one('a', 'bouger')], '2026-11-28': [one('a', 'bouger')], '2026-12-07': [one('a', 'bouger'), one('b', 'calme', 1)], '2026-12-08': [one('b', 'calme')] }, s = V.stats(L, '2026-12-10', 2026, 11);
  assert.equal(s.active, 2); assert.equal(s.total, 3); assert.equal(s.before, 1); assert.equal(s.days, 10); assert.equal(s.weeks.length, 12); assert.equal(s.weeks[11].n, 3); assert.ok(s.weekday.every((x) => x >= 0 && x <= 1)); assert.equal(V.stats(L, '2026-12-10', 2026, 10).days, 30);
  const c = V.only(L, 'calme'); assert.deepEqual(Object.keys(c), ['2026-12-07', '2026-12-08']); assert.equal(c['2026-12-07'].length, 1); assert.deepEqual(V.goals(L, '2026-12-10').map((x) => [x.key, x.full, x.part]), [['a', 2, 0], ['b', 1, 1]]);
});

test('bruitages : un fichier léger pour chaque monstre, geste, coffre et dé', () => {
  const g = { LS: { app: { on() {} }, Scenes: LS.Scenes, Prefs: { get: () => ({}), set() {} } }, addEventListener() {} }, d = { addEventListener() {}, hidden: false }; new Function('window', 'document', read('js/app/sfx.js'))(g, d); const S = g.LS.Sfx;
  assert.equal(S.NAMES.length, 10 * 3 + 4 + 16); S.NAMES.forEach((n) => { const f = at(`assets/son/fx-${n}.mp3`); assert.ok(existsSync(f), n); assert.ok(statSync(f).size > 2000 && statSync(f).size < 60e3, n); }); assert.equal(S.on(), true); assert.equal(S.play('inconnu'), false);
  ['suivi.js', 'app/view-suivi.js', 'app/sfx.js', 'app/rewards-card.js', 'i18n/en-suivi.js'].forEach((f) => { assert.ok(read('sw.js').includes(`'./js/${f}'`), f); assert.ok(read('index.html').includes(`src="js/${f}"`), f); });
});
