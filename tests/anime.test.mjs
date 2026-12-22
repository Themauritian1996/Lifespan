// Scène peinte, Voyage et plans rendus : logique pure (docs/CONTRATS-ANIME.md, docs/PLANS-FILM.md)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import vm from 'node:vm';
const root = new URL('../app/', import.meta.url), read = (p) => readFileSync(new URL(p, root), 'utf8');
function load(...files) { const c = vm.createContext({ console, setTimeout, clearTimeout }); c.window = c; files.forEach((f) => vm.runInContext(read(f), c, { filename: f })); return c.LS; }

test('sentier : départ, lanternes, arche ; valeurs abîmées tolérées', () => {
  const L = load('js/app/scene-anime.js').SceneAnime.logic;
  assert.equal(L.heroIndex(0, 0), 0); assert.equal(L.heroIndex(2, 5), 2); assert.equal(L.heroIndex(5, 5), 6); assert.equal(L.heroIndex(99, 5), 6); assert.equal(L.heroIndex(-3, 'x'), 0);
  assert.equal(L.nodeCount(40), L.MAX_NODES); for (let d = 0, p = 0; d <= 40; d++) { const i = L.heroIndex(d, 40); assert.ok(i >= p); p = i; }
  assert.equal(L.pathLabel(0, 0), ''); assert.match(L.pathLabel(3, 3), /arche atteinte/);
});
test('boss, décor et compagnon : jamais d\'exception', () => {
  const L = load('js/app/scene-anime.js').SceneAnime.logic;
  assert.equal(L.bossOf(null), null); assert.equal(L.bossOf({ max: 10, hp: 5 }).ratio, 0.5); assert.ok(L.bossOf({ max: 10, hp: 0 }).won); assert.equal(L.decoOf(null), null); assert.equal(L.kindOf(null, 'trail'), 'fox'); assert.equal(L.kindOf('owl', 'space'), 'lumina');
});
test('Voyage : phases ordonnées, ambiance bornée, âges jamais avant aujourd\'hui', () => {
  const V = load('js/app/voyage.js').voyageLogic, p = V.pathOf({ haleTotal: 68, leTotal: 80, riskAge: 45, age: 42 }, 42);
  assert.deepEqual([50, 70, 81].map((a) => V.phaseAt(a, p)), ['forme', 'doux', 'repos']); let q = 2; for (let a = 42; a < 80; a++) { const v = V.vitalityAt(a, p); assert.ok(v <= q + 1e-9 && v >= 0.3); q = v; }
  const o = V.pathOf({ haleTotal: 30, leTotal: 20 }, 42); assert.ok(o.hale >= 42 && o.le >= o.hale - 1e-9);
  for (const [a, b] of [[null, null], [{ smoke: 'current', pm25: 900, social: 10, mvpa: 1e6 }, { stress: 99, happy: -5 }], [{ pm25: NaN }, { happy: 'x' }]]) { const m = V.moodOf(a, b); assert.ok(m.veil >= 0 && m.veil <= 0.5 && m.wind >= 0.35 && m.wind <= 2.2 && m.bloom >= 0.2 && m.bloom <= 1.75 && m.friends <= 2); }
});
test('plans rendus : chaque fichier déclaré existe, reste léger, a une affiche ; chemins hors dossier refusés', () => {
  const LS = load('js/film-plates.js', 'js/film.js');
  for (const [k, p] of Object.entries(LS.FilmPlates)) { assert.ok(LS.Film.safe(p), k); for (const f of [p.src, p.poster]) { assert.ok(existsSync(new URL(f, root)), f); assert.ok(statSync(new URL(f, root)).size < 3.2e6, f + ' trop lourd'); } }
  assert.equal(LS.Film.safe({ src: '../x.mp4' }), false); assert.equal(LS.Film.safe({ src: 'https://a.b/c.mp4' }), false); assert.equal(LS.Film.pick('absent'), null); assert.ok(LS.Film.pick('absent', 'home'));
});
test('plus aucune trace de Three.js ni de police externe', () => { const h = read('index.html') + read('sw.js'); assert.doesNotMatch(h, /three\.min|scene3d|fonts\.googleapis/); });

test('plan rendu : la vidéo est libérée quand son écran quitte la page', () => {
  let io; const doc = { listeners: 0, addEventListener() { this.listeners++; }, removeEventListener() { this.listeners--; }, createElement: () => ({ isConnected: true, src: '', paused: true, setAttribute() {}, removeAttribute() { this.src = ''; }, addEventListener() {}, play() { this.paused = false; }, pause() { this.paused = true; }, load() {}, remove() { this.isConnected = false; } }) };
  const c = vm.createContext({ console, document: doc, navigator: {}, IntersectionObserver: class { constructor(f) { io = f; } observe() {} disconnect() {} } }); c.window = c;
  vm.runInContext(read('js/film.js'), c); const api = c.LS.Film.mount({ insertBefore() {} }, { src: 'assets/film/a.mp4', poster: 'assets/film/a.webp' }, {});
  io([{ isIntersecting: true }]); assert.equal(api.node.paused, false); assert.equal(doc.listeners, 1);
  api.node.isConnected = false; io([{ isIntersecting: false }]); assert.equal(api.node.src, ''); assert.equal(doc.listeners, 0);
});

test('chaque monstre de la chasse a son portrait dessiné, éveillé comme endormi', () => {
  const calls = { n: 0 }, grad = { addColorStop() {} }, g = new Proxy({}, { get: (o, k) => (k in o ? o[k] : /Gradient$/.test(String(k)) ? () => grad : () => { calls.n++; }), set: (o, k, v) => { o[k] = v; return true; } });
  const LS = load('js/anime.js', 'js/anime-cast.js', 'js/quest.js', 'js/app/scene-anime.js'), ids = Object.keys(LS.Quest.MONSTERS); assert.equal(ids.length, 10); const sizes = new Set();
  for (const id of ids) { assert.ok(LS.SceneAnime.MON_IDS.includes(id), id); calls.n = 0; LS.Anime.monster(g, id, 0, 0, 100, { ratio: 1 }); assert.ok(calls.n > 40, id); sizes.add(calls.n); LS.Anime.monster(g, id, 0, 0, 100, { asleep: true, ratio: 0 }); }
  assert.equal(sizes.size, 10, 'dix dessins différents');
});
