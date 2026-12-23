// Réactions en vrais plans : passages valides, image fixe = dernière image, enchaînements ; musique selon le moment.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
const at = (f) => new URL('../app/' + f, import.meta.url), read = (f) => readFileSync(at(f), 'utf8');
const MON = ['golem', 'hibou', 'dragon', 'sirop', 'tempete', 'ombre', 'pieuvre', 'rouille', 'voleur', 'brume'], tick = () => new Promise((r) => setImmediate(r));
// Durée lue dans l'en-tête mvhd du fichier
const dur = (f) => { const b = readFileSync(at(f)), i = b.indexOf('mvhd'), v1 = b[i + 4] === 1; return v1 ? Number(b.readBigUInt64BE(i + 28)) / b.readUInt32BE(i + 24) : b.readUInt32BE(i + 20) / b.readUInt32BE(i + 16); };
function world() {
  const raf = [], timers = [], made = [];
  const video = () => { const on = {}, cls = new Set(), v = { tagName: 'VIDEO', style: {}, isConnected: false, paused: true, ended: false, seeking: false, readyState: 4, duration: 5, currentTime: 0, playbackRate: 1, on, cls, classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c) }, setAttribute() {}, removeAttribute() {}, load() {}, play() { v.paused = false; }, pause() { v.paused = true; }, remove() { v.isConnected = false; }, addEventListener: (k, f) => { on[k] = f; } }; made.push(v); return v; };
  const w = { document: { createElement: video }, fetch: async () => ({ ok: true, blob: async () => ({}) }), URL: { n: 0, createObjectURL() { return 'blob:' + ++this.n; }, revokeObjectURL() {} }, requestAnimationFrame: (f) => raf.push(f), cancelAnimationFrame() { raf.length = 0; }, setTimeout: (f) => timers.push(f), clearTimeout() { timers.length = 0; } };
  ['js/film-plates.js', 'js/scenes.js', 'js/reel.js'].forEach((f) => new Function('window', read(f))(w));
  return { w, S: w.LS.Scenes, R: w.LS.Reel, made, timers, frame: (now) => raf.splice(0).forEach((f) => f(now)), el: { appendChild(n) { n.isConnected = true; } } };
}

test('chaque monstre a son film, son image de repos et deux réactions dans la durée du film', () => {
  const { R, w } = world(), quest = read('js/quest.js'); assert.equal(R.monster('constructor'), null);
  MON.forEach((m) => { assert.ok(quest.includes(`M('${m}'`), m); const p = R.monster(m), f = w.LS.FilmPlates['mon/' + m + '/rencontre'], d = dur(p.src); [f.poster, f.first].forEach((x) => assert.ok(existsSync(at(x)), x)); assert.ok(statSync(at(p.src)).size < 2e6, m); ['hit', 'poke'].forEach((k) => { const [s, e, r] = p.segs[k]; assert.ok(s >= 0 && (e || d) - s > 0.9 && (e || 0) <= d && (!r || (r >= 0.6 && r <= 2)), m + ' ' + k); }); assert.notEqual(p.segs.hit[0], p.segs.poke[0], m); });
  assert.ok(!Object.keys(w.LS.FilmPlates).some((k) => /rencontre$/.test(k) && w.LS.FilmPlates[k].loopFrom)); ['reel.js', 'app/hero-live.js', 'app/musique.js'].forEach((f) => { assert.ok(read('sw.js').includes(`'./js/${f}'`), f); assert.ok(read('index.html').includes(`src="js/${f}"`), f); });
});

test('seize gestes, chacun avec son image et son plan pour les deux personnages ; portraits présents', () => {
  const { R, S } = world(); assert.equal(S.LIST.length, 16); assert.equal(new Set(S.LIST.map((x) => x.id)).size, 16); assert.equal(S.has('constructor'), false); assert.equal(S.image('constructor', 'f'), ''); assert.equal(S.plan('__proto__', 'm'), null);
  S.LIST.forEach((x) => ['f', 'm', 'x'].forEach((g) => { const p = S.plan(x.id, g); [p.src, p.still].forEach((f) => assert.ok(existsSync(at(f)), f)); const d = dur(p.src); assert.ok(d >= 1.3 && d < 4, x.id + ' ' + d); assert.ok(statSync(at(p.src)).size < 700e3, p.src); }));
  Object.values(S.STAT).forEach((id) => assert.ok(S.has(id))); ['heros', 'heroine'].forEach((h) => { const f = R.face(h); assert.ok(existsSync(at(f.still)) && f.segs.a[0] < dur(f.src) && f.segs.b[0] < dur(f.src)); });
  ['scenes.js', 'npc-images.js', 'app/scene-pick.js'].forEach((f) => { assert.ok(read('sw.js').includes(`'./js/${f}'`), f); assert.ok(read('index.html').includes(`src="js/${f}"`), f); });
});

test('la scène suit les mots de l’objectif, puis le choix de la personne', () => {
  const { S } = world(), g = (label, stat) => S.guess({ label, stat });
  Object.entries({ '6500 pas aujourd\'hui': 'marche', '20 min d\'activité aujourd\'hui': 'course', '15 min dans la nature aujourd\'hui': 'nature', 'Remplace une cigarette par 5 min de marche': 'tabac', '10 min de renforcement : squats': 'force', 'Mesure ta tension ce soir': 'tension', 'Boire 8 verres d\'eau': 'eau', 'Appeler ou voir un proche': 'ami', 'Zéro boisson sucrée': 'eau', '3 portions de fruits et légumes': 'legumes', 'Au lit avant 23 h': 'sommeil', 'Pas d\'écran après 21 h': 'ecran', 'Respirer 5 minutes': 'calme', 'Take a 10 min walk': 'marche' }).forEach(([k, v]) => assert.equal(g(k), v, k));
  assert.equal(g('Truc à moi', 'lien'), 'ami'); assert.equal(g(''), 'marche'); const p = {}, it = { key: 'q:1', label: 'Boire de l\'eau' }; assert.equal(S.of(p, it), 'eau'); assert.ok(S.set(p, 'q:1', 'velo')); assert.equal(S.of(p, it), 'velo'); S.set(p, 'q:1', ''); assert.equal(S.of(p, it), 'eau'); assert.equal(S.set(p, '__proto__', 'velo'), false); p.game.scenes = { 'q:1': 'constructor' }; assert.equal(S.of(p, it), 'eau');
});

test('chaque rencontre de l’Aventure a un visage peint', () => {
  const w = {}; new Function('window', read('js/npc-images.js'))(w); const N = w.LS.Npc; ['classic', 'tower', 'trail', 'space', 'garden'].forEach((m) => [0, 1, 2, 3, 4].forEach((r) => assert.ok(existsSync(at(N.image(m, r + '-2'))), m + r))); assert.equal(N.image('classic', '0-1'), ''); assert.equal(N.image('x', '0-2'), ''); ['camp', 'conteuse'].forEach((k) => assert.ok(existsSync(at(N.extra(k)))));
});

test('un passage n’apparaît qu’une fois calé, se pose en douceur, puis rend la main à l’image fixe', async () => {
  const x = world(); let ready = 0, done = 0; const r = x.R.mount(x.el, x.R.monster('golem'), { onReady: () => { ready++; } }); await tick(); await tick(); const v = x.made[0]; assert.equal(r.hit(1), false); v.on.loadedmetadata(); assert.equal(ready, 1); assert.equal(v.currentTime, 1.15);
  assert.equal(r.hit(1, () => { done++; }), true); v.seeking = true; x.frame(0); assert.ok(!v.cls.has('on')); v.seeking = false; x.frame(20); assert.ok(v.cls.has('on') && r.busy());
  v.currentTime = 2; x.frame(800); assert.equal(r.hit(0.45), true); assert.equal(done, 1); assert.equal(v.currentTime, 2.25); x.frame(820); v.currentTime = 4.8; x.frame(3000); assert.ok(v.playbackRate < 0.8); v.ended = true; x.frame(3200);
  assert.ok(!r.busy() && v.paused && !v.cls.has('on')); x.timers.splice(0).forEach((f) => f()); assert.equal(v.currentTime, 1.15); r.destroy(); assert.equal(v.isConnected, false); assert.equal(r.hit(1), false);
});

test('lecture refusée par l’appareil : l’image fixe reste et rien ne se bloque', async () => {
  const x = world(), r = x.R.mount(x.el, x.R.monster('hibou'), {}); await tick(); await tick(); const v = x.made[0]; v.on.loadedmetadata(); v.readyState = 1; r.poke(); x.frame(0); x.frame(9000); assert.ok(!r.busy() && !v.cls.has('on'));
  const y = world(); y.w.LS.Prefs = { get: () => ({ film: 'off' }) }; assert.equal(y.R.mount(y.el, y.R.monster('hibou'), {}), null);
});

// Liste des musiques : ready remplace les morceaux livrés, pour essayer la suite avant qu'elle arrive
const tracks = (ready) => { const w = {}; new Function('window', ready ? read('js/music-tracks.js').replace(/\/\* READY \*\/[\s\S]*?\/\* FIN \*\//, JSON.stringify(ready)) : read('js/music-tracks.js'))(w); return w.LS.MusicTracks; };

test('musique : coupée par défaut, chaque morceau livré est présent, léger et traduit', () => {
  assert.match(read('js/app/musique.js'), /includes\(m\) \? m : 'off'/); const M = tracks(), g = {}; new Function('window', read('js/i18n/en-vivant.js'))(g); ['en-quest.js', 'en-start.js', 'en-adventure.js', 'en-combat.js', 'en-title.js'].forEach((f) => new Function('window', read('js/i18n/' + f))(g));
  const json = JSON.parse(read('assets/son/pistes.json')), files = readdirSync(at('assets/son')).filter((f) => /^mus-/.test(f)).map((f) => f.slice(0, -4)).sort();
  assert.equal(M.ALL.length, 27); assert.equal(new Set(M.ALL.map((t) => t.id)).size, 27); assert.ok(M.list().length >= 6); assert.deepEqual(Object.keys(M.READY).sort(), files); assert.deepEqual(json.map((x) => x.id).sort(), files);
  M.list().forEach((t) => { assert.ok(statSync(at(`assets/son/${t.id}.mp3`)).size < 1.9e6, t.id); assert.ok(Math.abs(json.find((x) => x.id === t.id).dur - t.dur) < 0.002, t.id); });
  M.ALL.forEach((t) => [t.title, t.mood].forEach((s) => assert.ok(g.LS.I18N_EN[s], s)));
});

test('musique : selon le moment, du plus précis au plus général', () => {
  const now = { h: 14, route: 'now' }, six = tracks({ 'mus-chemin': 1, 'mus-aube': 1, 'mus-veillee': 1, 'mus-combat': 1, 'mus-nuit': 1, 'mus-fete': 1 }), all = tracks(Object.fromEntries(tracks().ALL.map((t) => [t.id, 1])));
  // Sans les nouveaux morceaux, rien ne change
  [[{ ...now, feast: true }, 'mus-fete'], [{ ...now, h: 23 }, 'mus-nuit'], [{ ...now, h: 7 }, 'mus-aube'], [{ h: 19, route: 'me' }, 'mus-veillee'], [{ ...now, mon: 'golem', mood: 'effort' }, 'mus-chemin'], [{ h: 14, route: 'quests' }, 'mus-combat'], [{ h: 14, route: 'suivi' }, 'mus-chemin']].forEach(([c, id]) => assert.equal(six.pick(c), id));
  MON.forEach((m) => assert.equal(all.pick({ ...now, mon: m }), 'mus-' + m)); ['classique', 'tour', 'piste', 'espace', 'jardin'].forEach((w, i) => assert.equal(all.pick({ h: 14, route: 'quests', world: ['classic', 'tower', 'trail', 'space', 'garden'][i] }), 'mus-monde-' + w));
  [[{ ...now, feast: true, mon: 'golem', mood: 'effort' }, 'mus-victoire'], [{ ...now, mon: 'golem', mood: 'effort' }, 'mus-effort'], [{ ...now, rest: true }, 'mus-respire'], [{ ...now, mon: 'golem', sheet: 'camp' }, 'mus-camp'], [{ ...now, mon: 'golem', sheet: 'coach' }, 'mus-suivi'], [{ ...now, mon: 'golem', sheet: 'aventure', world: 'space' }, 'mus-monde-espace'], [{ h: 14, route: 'suivi' }, 'mus-suivi'], [{ h: 14, route: 'path', world: 'constructor' }, 'mus-monde-classique'], [{ h: 23, route: 'me' }, 'mus-nuit'], ...['longevity', 'health', 'sim', 'time', 'science'].map((route) => [{ h: 14, route }, 'mus-etude'])].forEach(([c, id]) => assert.equal(all.pick(c), id));
  const S = world().S; Object.keys(all.MOOD).forEach((id) => assert.ok(S.has(id), id)); assert.equal(all.moodOf('course'), 'effort'); assert.equal(all.moodOf('calme'), 'respire'); assert.equal(all.moodOf('constructor'), ''); assert.equal(all.moodOf(), '');
  // Chaque morceau a au moins un moment où il joue
  const used = new Set(['mus-etude', 'mus-victoire', 'mus-fete', 'mus-combat', 'mus-camp', 'mus-suivi', 'mus-respire', 'mus-effort', 'mus-chemin', 'mus-aube', 'mus-veillee', 'mus-nuit'].concat(MON.map((m) => 'mus-' + m), ['classique', 'tour', 'piste', 'espace', 'jardin'].map((w) => 'mus-monde-' + w))); assert.deepEqual(all.ALL.filter((t) => !used.has(t.id)), []);
  assert.ok(read('sw.js').includes("'./js/music-tracks.js'")); assert.ok(read('index.html').indexOf('js/music-tracks.js') < read('index.html').indexOf('js/app/musique.js'));
});

test('moments : coups rapprochés dans l’ordre, carte hors écran, animations réduites, portrait libéré', () => {
  const on = {}, made = [], kids = [], node = () => ({ isConnected: true, className: '', style: {}, classList: { add() {}, remove() {} }, setAttribute() {}, appendChild(n) { kids.push(n); }, remove() { this.gone = true; }, querySelector() { return this.kid || (this.kid = node()); }, addEventListener(k, f) { this['on' + k] = f; }, get firstElementChild() { return this.querySelector(); } });
  const { S, w } = world(), timers = []; let calm = false; const APP = { on: (k, f) => { const o = on[k]; on[k] = o ? (d) => { o(d); f(d); } : f; }, reducedMotion: () => calm, active: () => ({ game: {} }), todayItems: () => [{ key: 'q:1', label: 'Boire de l’eau' }], todayKey: () => 'j' }, plan = { src: 'x', still: 'y', segs: {} };
  const LS = { app: APP, Scenes: S, FilmPlates: w.LS.FilmPlates, Reel: { monster: () => plan, face: () => plan, warm() {}, mount: () => { const p = { dead: false, node: node(), hit() {}, ready: () => false, busy: () => false, destroy() { p.dead = true; } }; made.push(p); return p; } } }, doc = { createElement: node, body: node() };
  new Function('window', 'document', 'setTimeout', 'clearTimeout', 'requestAnimationFrame', read('js/app/hero-live.js'))({ LS }, doc, (f) => timers.push(f), () => {}, () => {});
  const seen = [], stage = node(); assert.equal(APP.sceneOf({ key: 'q:1' }), 'eau'); assert.equal(APP.heroEnter(stage, { key: 'q:1' }, () => seen.push('a')), true); APP.heroFlush(); seen.push('b'); timers.splice(0).forEach((f) => f()); assert.deepEqual(seen, ['a', 'b']); assert.ok(made[0].dead);
  let n = kids.length; assert.equal(APP.popMoment({ key: 'q:1', mon: 'golem', name: 'Golem', dmg: 4, before: 9, after: 5, max: 9 }), true); assert.ok(kids.length > n); n = kids.length; assert.equal(APP.popMoment({ key: 'q:1' }), true); assert.equal(kids.length, n); assert.equal(APP.popMoment({ key: 'q:2', stat: 'force' }), true); assert.ok(kids.length > n);
  calm = true; const m = made.length; assert.equal(APP.heroEnter(stage, { stat: 'force' }, () => {}), false); assert.equal(APP.popMoment({ key: 'q:3', stat: 'calme' }), true); assert.equal(made.length, m); calm = false;
  const p = {}; on['habit-done']({ prof: p, id: 'q:1' }); on['habit-done']({ prof: p, id: 'q:1' }); assert.deepEqual(p.game.sceneLog, { eau: 1 });
  const host = node(); APP.heroPortrait(host); host.firstElementChild.onclick(); const last = made[made.length - 1]; on.render({ route: 'me' }); assert.equal(last.dead, false); on.render({ route: 'now' }); assert.ok(last.dead);
});

test('un film resté dans une feuille fermée est libéré au film suivant', async () => {
  const { R, S, made, el } = world(); R.mount(el, S.plan('eau', 'm'), {}); await tick(); made[0].isConnected = false; let freed = 0; made[0].load = () => { freed++; };
  R.mount(el, S.plan('velo', 'm'), {}); assert.equal(freed, 1);
});

test('la carte animée ne partage pas sa classe avec les boutons d’habitude (« gm-hb pop »)', () => {
  assert.ok(!/(^|[\s,}])\.pop(?=[\s.{,>])/m.test(read('css/vivant.css'))); assert.match(read('js/app/hero-live.js'), /className = 'gpop'/);
});
