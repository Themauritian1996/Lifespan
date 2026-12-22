// Écran Aujourd'hui : logique pure, ordre de chargement, traductions (docs/CONTRATS-CHASSE.md). Usage : node --test tests/today.test.mjs
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { loadLS, readApp } from './helpers/load.mjs';

const LS = loadLS(['app/view-today.js']), L = LS.todayLogic, SRC = readApp('app/view-today.js');
const plain = (o) => JSON.parse(JSON.stringify(o));

test('toucher : un seul geste suffit, le même bouton annule, un autre change le niveau', () => {
  assert.equal(L.nextGrade(0, 3), 3); assert.equal(L.nextGrade(3, 3), 0); assert.equal(L.nextGrade(1, 3), 3); assert.equal(L.nextGrade(3, 1), 1); assert.equal(L.nextGrade(2, 2), 0);
  assert.equal(L.gradeOf({ done: true }), 3); assert.equal(L.gradeOf({ grade: 2 }), 2); assert.equal(L.gradeOf({ grade: 9 }), 0); assert.equal(L.gradeOf(null), 0);
  assert.ok(L.LOCK_MS >= 300 && L.LOCK_MS <= 600);
});

test('mode de l’écran : sans but, Repos, combat, monstre apaisé (même décoché ensuite)', () => {
  assert.equal(L.modeOf(null, false, false), 'none'); assert.equal(L.modeOf({ hp: 5, max: 9 }, true, true), 'rest'); assert.equal(L.modeOf({ hp: 5, max: 9 }, false, true), 'fight');
  assert.equal(L.modeOf({ won: true }, false, true), 'won'); assert.equal(L.modeOf({ won: false, settled: true, hp: 3 }, false, true), 'won');
  assert.equal(L.pctOf({ hp: 5, max: 10 }), 0.5); assert.equal(L.pctOf({ hp: 50, max: 10 }), 1); assert.equal(L.pctOf(null), 0); assert.equal(L.pctOf({ hp: 1, max: 0 }), 0);
});

test('la page n’est reconstruite que si le monstre ou la liste change', () => {
  const o = { id: 'p', mode: 'fight', mon: 'hibou', lvl: 1, main: [{ key: 'a', grade: 0 }], more: [] }, s = L.signature(o);
  assert.equal(L.signature({ ...o, main: [{ key: 'a', grade: 3 }] }), s); assert.notEqual(L.signature({ ...o, mon: 'golem' }), s); assert.notEqual(L.signature({ ...o, mode: 'won' }), s);
});

test('projection : estimation chiffrée seulement si le modèle voit un gain', () => {
  assert.deepEqual(plain(L.projLine({ hale: { now: 60, kept: 61.84 } })), { kind: 'gain', years: 1.8 });
  for (const p of [null, {}, { hale: { now: 60, kept: 60.01 } }, { hale: { now: 60, kept: 50 } }, { hale: { now: NaN, kept: 3 } }]) assert.equal(L.projLine(p).kind, 'plain');
  assert.match(SRC, /Si tu gardes ces habitudes : environ \+\{y\} an\(s\) en bonne santé \(estimation\)/); assert.doesNotMatch(SRC, /mourr|décès|\bmort\b/);
});

test('saisie du jour : complète le bilan sans l’écraser, ignore l’invraisemblable', () => {
  const prev = { steps: 100, mood: 7, quests: ['x'], auto: ['steps', 'sleep'] }, r = L.mergeEntry(prev, { steps: '8000', sleep: '7,5' });
  assert.deepEqual(plain(r), { rec: { steps: 8000, mood: 7, quests: ['x'], auto: [], sleep: 7.5 }, changed: 2 }); assert.equal(prev.steps, 100);
  assert.equal(L.mergeEntry(null, { steps: '', sleep: ' ' }).changed, 0); assert.equal(L.mergeEntry(null, { steps: '-5', sleep: '30' }).changed, 0); assert.equal(L.mergeEntry(null, { steps: 'abc' }).changed, 0);
  assert.equal(L.mergeEntry({ steps: 10 }, { steps: '10' }).changed, 0);
});

test('l’ancien écran Maintenant reste sous « health », une seule fois', () => {
  const old = () => {}, app = { views: { now: old }, on() {} }, c = vm.createContext({ console, document: {}, setTimeout, clearTimeout }); c.window = c; c.LS = { app };
  vm.runInContext(SRC, c); assert.equal(app.views.health, old); assert.notEqual(app.views.now, old); const now = app.views.now;
  const keep = app.views.health; app.views.now = now; vm.runInContext(SRC, c); assert.equal(app.views.health, keep);
});

test('un titre h1 par état, boutons nommés, au plus 3 objectifs, vidéos coupées pendant le combat', () => {
  assert.equal((SRC.match(/<h1>/g) || []).length, 4); assert.match(SRC, /slice\(0, 3\)/); assert.match(SRC, /aria-pressed/); assert.match(SRC, /aria-labelledby="\$\{id\}-\$\{g\} \$\{id\}"/); assert.match(SRC, /combat-scene/);
  const css = readApp('../css/today.css'); for (const h of [...css.matchAll(/\.tdy-(?:b|goal\.mini \.tdy-b|fold > summary) \{[^}]*min-height: (\d+)px/g)].map((m) => +m[1])) assert.ok(h >= 44);
  assert.match(css, /prefers-reduced-motion/); assert.match(css, /data-motion='reduce'/); assert.doesNotMatch(css, /backdrop-filter/);
});

test('tout texte français de l’écran et des combats a une traduction', () => {
  const html = readApp('../index.html'), D = loadLS([...html.matchAll(/src="js\/(i18n(?:-en\.js|\/[^"]+))"/g)].map((m) => m[1])).I18N_EN, missing = [];
  const need = [...[...SRC.matchAll(/(?:T|fill)\('((?:[^'\\]|\\.)*)'/g), ...readApp('app/combat.js').matchAll(/\bT\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]), 'Choisis ton but', 'Choisir mon but', 'Jour de repos', 'Rien ne presse. Le combat attend, ta série aussi.', 'Il dort, apaisé. Bravo.', 'Monstre suivant', 'Fait', 'Un peu', 'À moitié', 'Point faible', 'Combat du jour', 'Objectifs du jour', 'Vie du monstre', 'Habitudes du jour', 'Autres habitudes', 'Saisie du jour', 'Pas', 'Sommeil (h)', 'Enregistrer', 'Progression du niveau', 'Profil exemple, chiffres fictifs.', 'Rien de nouveau à enregistrer', 'Saisie enregistrée', 'Chaque geste compte.', 'Touché : ton geste compte.', 'Touché en plein point faible.', 'Il s’endort enfin, apaisé.', 'Coup porté au monstre', 'À ton rythme actuel', 'Si tu gardes ces habitudes', 'à partir de valeurs moyennes'];
  for (const s of new Set(need)) if (D[s] == null && !/^[A-Z]{1,3}$/.test(s)) missing.push(s); assert.deepEqual(missing, []);
});

test('nouveau jour : la page d’hier n’est jamais réutilisée ; tabac non précisé ou arrêt seul chiffré', () => {
  const o = { day: '2026-12-22', id: 'p', mode: 'fight', main: [], more: [] }; assert.notEqual(L.signature(o), L.signature({ ...o, day: '2026-12-23' }));
  assert.match(SRC, /visibilitychange[^\n]*newDay\(\)/); assert.match(SRC, /if \(newDay\(\)\)/);
  const h = { now: 60, kept: 60 }; assert.equal(L.projLine({ unsaid: true, hale: h }).kind, 'smoke'); assert.deepEqual(plain(L.projLine({ goal: 'smoke', hale: h, quit: { hale: 3.44 } })), { kind: 'quit', years: 3.4 });
});

test('sans vidéo : l’image du monstre remplace le film, pas l’ancien dessin', () => {
  const src = readApp('app/scene-anime.js');
  assert.match(src, /monsterCanvas: portraitOf/); assert.match(src, /p\.poster[\s\S]{0,400}createElement\('img'\)/);
});

test('monstre du jour : image fixe au repos, le film ne part qu’au toucher, une seule fois, sans boucle', () => {
  const src = readFileSync(new URL('../app/js/app/view-today.js', import.meta.url), 'utf8');
  const draw = src.slice(src.indexOf('function drawStage'), src.indexOf('function headHtml'));
  assert.ok(draw.includes('still: true'), 'image fixe'); assert.ok(!draw.includes('loop: true') && draw.includes('loop: false'), 'jamais en boucle');
  assert.ok(draw.indexOf('btn.onclick') < draw.indexOf('loop: false'), 'le film est lancé par le bouton');
  assert.match(src, /class="tdy-play" aria-label="Animer la scène"/);
});

test('réglages : chaque rubrique du menu a son écran, et un retour', () => {
  const src = readFileSync(new URL('../app/js/app/sheets.js', import.meta.url), 'utf8');
  ['profiles', 'account', 'prefs', 'rem', 'univ', 'sante', 'ia', 'data'].forEach((k) => { assert.ok(src.includes(`setTab === '${k}'`), k); assert.match(src, new RegExp(`group\\([^)]*'${k}'`), k); });
  assert.ok(src.includes('set-back" data-settab="menu"') && !src.includes('set-tabs'));
});

test('courbe : après une rotation, c’est le dernier tracé demandé qui revient', () => {
  const src = readFileSync(new URL('../app/js/charts.js', import.meta.url), 'utf8');
  assert.ok(src.includes('el._draw = draw;') && src.includes('el._draw(); } });'));
});
