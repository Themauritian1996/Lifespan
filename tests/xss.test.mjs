// T9 — injection HTML : un nom piégé (profil, quête, objectif, univers, rangs, mots) ne doit jamais devenir du HTML.
// Les vues sont exécutées dans un contexte vm avec un faux DOM minimal qui capture les chaînes affectées à innerHTML.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { APP_JS } from './helpers/load.mjs';

const TRAP = '<img src=x onerror=alert(1)>';
const QUOTE_TRAP = '" onfocus="alert(2)" x="';

// Faux DOM : tout accès renvoie un objet inerte, sauf innerHTML qui est mémorisé.
const stub = () => new Proxy(function () {}, {
  get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === 'length' ? 0 : k === 'then' ? undefined : k === Symbol.iterator ? function* () {} : stub()),
  apply: () => stub(), construct: () => stub(), set: () => true
});
function element(sink) {
  return {
    set innerHTML(v) { sink.push(String(v)); }, get innerHTML() { return sink[sink.length - 1] || ''; },
    insertAdjacentHTML(_p, v) { sink.push(String(v)); },
    querySelector: () => stub(), querySelectorAll: () => [], addEventListener() {}, removeEventListener() {}, appendChild() {}, setAttribute() {}, getAttribute: () => null,
    focus() {}, closest: () => null, dataset: {}, style: stub(), classList: stub(), isConnected: true
  };
}

function boot() {
  const store = {};
  const sink = [];
  const ctx = {
    console, Intl, navigator: { language: 'fr', userAgent: '' },
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    document: stub(), setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, location: { hash: '', protocol: 'file:' },
    ResizeObserver: class { observe() {} disconnect() {} }, IntersectionObserver: class { observe() {} disconnect() {} }, getComputedStyle: () => stub(), performance: { now: () => 0 }
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  const files = ['i18n-en.js', 'i18n/en-gamify.js', 'i18n/en-univers.js', 'i18n/en-wellbeing.js', 'i18n/en-scene.js', 'i18n.js', 'sources.js', 'model.js', 'engine.js', 'wellbeing.js', 'charts.js', 'avatar.js',
    'app/core.js', 'app/gamify.js', 'app/sheets.js', 'app/auth.js', 'app/view-now.js', 'app/view-sim.js', 'app/view-time.js', 'app/view-quests.js', 'app/view-science.js', 'app/univers.js', 'app/habits.js', 'app/wellbeing-ui.js', 'app/scene.js'];
  for (const f of files) vm.runInContext(readFileSync(join(APP_JS, f), 'utf8'), ctx, { filename: f });
  return { ctx, A: ctx.LS.app, sink };
}

// Une chaîne HTML est sûre si elle ne contient ni balise ouvrante issue du piège ni attribut injecté.
function assertSafe(html, where) {
  // Seules images permises : celles de APP.pic, fichiers du dossier film/
  html = html.replace(/<img class="[\w -]+" data-pic src="assets\/film\/[\w-]+\.webp" alt="" loading="lazy" decoding="async">/g, '');
  assert.ok(!/<img\b/i.test(html), where + ' : balise <img> injectée');
  assert.ok(!/<svg\b[^>]*onload/i.test(html), where + ' : <svg onload> injecté');
  assert.ok(!/\sonfocus="alert/i.test(html), where + ' : attribut injecté');
  assert.ok(!/"\s+onerror=/i.test(html), where + ' : attribut onerror injecté');
}

test('noms piégés : vues, créneaux et panneau Univers n\'injectent aucun HTML', () => {
  const { A, sink } = boot();
  const prof = A.makeExample();
  prof.name = TRAP;
  const words = {}; ['xp', 'level', 'rank', 'quest', 'quests', 'streak', 'badge', 'challenge', 'perfect_day', 'habit', 'progress'].forEach((k) => { words[k] = TRAP; });
  prof.quests = [
    { id: 'q1', title: TRAP, kind: 'count', target: 3, unit: TRAP, freq: 'daily', xp: 20, created: new Date().toISOString(), log: {}, dom: 'move', days: [], perWeek: null, date: null, reminder: null },
    { id: 'q2', title: QUOTE_TRAP, kind: 'check', target: 1, unit: '', freq: 'weekly', perWeek: 3, xp: 20, created: new Date().toISOString(), log: {}, dom: 'mind', days: [], date: null, reminder: null }
  ];
  prof.universe = { active: 'u-x', custom: [{ id: 'u-x', name: TRAP, role: TRAP, decor: QUOTE_TRAP, metaphor: 'trail', accent: '#12a0c0', bg: '#0a1020', words, ranks: [TRAP, QUOTE_TRAP, TRAP] }] };
  A.store.data = { v: 1, activeId: prof.id, profiles: { [prof.id]: prof }, settings: {} };

  let rendered = 0;
  for (const r of ['now', 'sim', 'time', 'quests', 'science']) {
    const view = element(sink);
    A.views[r](view, prof);
    assertSafe(view.innerHTML, 'vue ' + r);
    rendered++;
  }
  // Créneaux : habitudes du jour, scène, bien-être (écran Maintenant, Temps, Science)
  for (const name of Object.keys(A.slots)) for (const fn of A.slots[name]) {
    const el = element(sink);
    fn(el, prof);
    assertSafe(sink.join('\n'), 'créneau ' + name);
    rendered++;
  }
  // Défis de la semaine et panneau Univers (réglages)
  assertSafe(A.weeklyHtml(prof), 'défis de la semaine');
  const panel = element(sink); A.universePanel(panel, () => {});
  assertSafe(panel.innerHTML, 'panneau Univers');
  // Le texte piégé doit bien apparaître, mais échappé
  assert.ok(sink.concat([panel.innerHTML]).join('').includes('&lt;img src=x onerror=alert(1)&gt;'), 'le nom piégé doit s\'afficher échappé');
  assert.ok(rendered >= 8);
  assertSafe(sink.join('\n'), 'ensemble');
});

test('graphiques : libellés de série piégés échappés (infobulle, alternative texte)', () => {
  const { ctx, sink } = boot();
  const el = element(sink); el.clientWidth = 600;
  ctx.LS.charts.line(el, { series: [{ label: TRAP, color: '#fff', points: [{ x: 0, y: 1 }, { x: 10, y: 5 }] }], xType: 'num', height: 200, aria: TRAP });
  assertSafe(sink.join('\n'), 'graphique');
  assert.ok(sink.join('').includes('<table class="sr-only">'), 'alternative texte (tableau) absente');
});

// Filet statique : dans chaque gabarit, une valeur saisie par la personne ou importée doit passer par esc().
test('gabarits : les champs saisis (nom, titre, unité, rôle, décor, rang, mot) sont échappés', () => {
  const dir = join(APP_JS, 'app');
  const files = readdirSync(dir).filter((f) => /^(view-.*|gamify|habits|univers|wellbeing-ui|scene)\.js$/.test(f));
  const risky = /\$\{\s*(?:prof|p|q|u|d|c|g|it|i|ci)\.(?:name|title|unit|role|decor|text|label)\b[^}]*\}/;
  const known = /\$\{p\.text\}|(?:v|m|M|l|x|o|dim|lv|t|s|b)\.label|d\.label|x\.label|esc\(|escape\(|\.length/;
  const bad = [];
  for (const f of files) {
    readFileSync(join(dir, f), 'utf8').split('\n').forEach((line, i) => {
      for (const m of line.matchAll(new RegExp(risky.source, 'g'))) if (!known.test(m[0])) bad.push(`${f}:${i + 1} ${m[0]}`);
    });
  }
  assert.deepEqual(bad, [], 'valeurs saisies sans esc() : ' + bad.join(' | '));
});
