// Réactions en vrais plans : passages valides, image fixe = dernière image, enchaînements ; musique selon le moment.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
const at = (f) => new URL('../app/' + f, import.meta.url), read = (f) => readFileSync(at(f), 'utf8');
const MON = ['golem', 'hibou', 'dragon', 'sirop', 'tempete', 'ombre', 'pieuvre', 'rouille', 'voleur', 'brume'], tick = () => new Promise((r) => setImmediate(r));
// Durée lue dans l'en-tête mvhd du fichier
const dur = (f) => { const b = readFileSync(at(f)), i = b.indexOf('mvhd'), v1 = b[i + 4] === 1; return v1 ? Number(b.readBigUInt64BE(i + 28)) / b.readUInt32BE(i + 24) : b.readUInt32BE(i + 20) / b.readUInt32BE(i + 16); };
function world() {
  const raf = [], timers = [], made = [];
  const video = () => { const on = {}, cls = new Set(), v = { tagName: 'VIDEO', style: {}, isConnected: false, paused: true, ended: false, seeking: false, readyState: 4, duration: 5, currentTime: 0, playbackRate: 1, on, cls, classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c) }, setAttribute() {}, removeAttribute() {}, load() {}, play() { v.paused = false; }, pause() { v.paused = true; }, remove() { v.isConnected = false; }, addEventListener: (k, f) => { on[k] = f; } }; made.push(v); return v; };
  const w = { document: { createElement: video }, fetch: async () => ({ ok: true, blob: async () => ({}) }), URL: { n: 0, createObjectURL() { return 'blob:' + ++this.n; }, revokeObjectURL() {} }, requestAnimationFrame: (f) => raf.push(f), cancelAnimationFrame() { raf.length = 0; }, setTimeout: (f) => timers.push(f), clearTimeout() { timers.length = 0; } };
  ['js/film-plates.js', 'js/reel.js'].forEach((f) => new Function('window', read(f))(w));
  return { w, R: w.LS.Reel, made, timers, frame: (now) => raf.splice(0).forEach((f) => f(now)), el: { appendChild(n) { n.isConnected = true; } } };
}

test('chaque monstre a son film, son image de repos et deux réactions dans la durée du film', () => {
  const { R, w } = world(), quest = read('js/quest.js'); assert.equal(R.monster('constructor'), null); assert.equal(R.hero('constructor'), null);
  MON.forEach((m) => { assert.ok(quest.includes(`M('${m}'`), m); const p = R.monster(m), f = w.LS.FilmPlates['mon/' + m + '/rencontre'], d = dur(p.src); [f.poster, f.first].forEach((x) => assert.ok(existsSync(at(x)), x)); assert.ok(statSync(at(p.src)).size < 2e6, m); ['hit', 'poke'].forEach((k) => { const [s, e, r] = p.segs[k]; assert.ok(s >= 0 && (e || d) - s > 0.9 && (e || 0) <= d && (!r || (r >= 0.6 && r <= 2)), m + ' ' + k); }); assert.notEqual(p.segs.hit[0], p.segs.poke[0], m); });
  assert.ok(!Object.keys(w.LS.FilmPlates).some((k) => /rencontre$/.test(k) && w.LS.FilmPlates[k].loopFrom)); ['reel.js', 'app/hero-live.js', 'app/musique.js'].forEach((f) => { assert.ok(read('sw.js').includes(`'./js/${f}'`), f); assert.ok(read('index.html').includes(`src="js/${f}"`), f); });
});

test('chaque héros a six gestes qui ne débordent jamais sur le suivant, et un portrait', () => {
  const { R } = world(); ['heros', 'heroine'].forEach((h) => { const p = R.hero(h), d = dur(p.src); assert.deepEqual(Object.keys(p.segs), R.STATS); R.STATS.forEach((s, i) => { const [a, b, r] = p.segs[s]; assert.ok(a >= (i * 32) / 24 && b <= ((i + 1) * 32) / 24 && b <= d + 0.01 && b > a + 0.5 && r > 0.5, h + ' ' + s); }); const f = R.face(h); assert.ok(existsSync(at(f.still)) && f.segs.a[0] < dur(f.src) && f.segs.b[0] < dur(f.src)); });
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

test('musique : coupée par défaut, six morceaux présents, choisie selon le moment', () => {
  const src = read('js/app/musique.js'); assert.match(src, /includes\(m\) \? m : 'off'/);
  const list = [...src.matchAll(/id: '(mus-[a-z]+)', title: '((?:[^'\\]|\\.)+)', dur: ([\d.]+), mood: '((?:[^'\\]|\\.)+)'/g)]; assert.equal(list.length, 6);
  const g = {}; new Function('window', read('js/i18n/en-vivant.js'))(g); const json = JSON.parse(read('assets/son/pistes.json'));
  list.forEach(([, id, title, dur, mood]) => { const f = at(`assets/son/${id}.mp3`); assert.ok(existsSync(f), id); assert.ok(statSync(f).size < 1.9e6, id); assert.ok(Math.abs(json.find((x) => x.id === id).dur - dur) < 0.002, id); [title, mood].forEach((s) => assert.ok(g.LS.I18N_EN[s.replace(/\\'/g, "'")], s)); });
  const moment = new Function('return ' + src.match(/function moment\([\s\S]*?\n/)[0])();
  assert.equal(moment(12, 'now', true), 'mus-fete'); assert.equal(moment(23, 'now'), 'mus-nuit'); assert.equal(moment(7, 'now'), 'mus-aube'); assert.equal(moment(19, 'me'), 'mus-veillee'); assert.equal(moment(14, 'now'), 'mus-chemin'); assert.equal(moment(14, 'quests'), 'mus-combat');
});

test('héros : un coup rapproché passe dans l’ordre et une seule fois ; quitter « Moi » libère le portrait', () => {
  const on = {}, made = [], node = () => ({ isConnected: true, className: '', classList: { add() {}, remove() {} }, setAttribute() {}, appendChild() {}, remove() {}, querySelector() { return this.kid || (this.kid = node()); }, addEventListener(k, f) { this['on' + k] = f; }, get firstElementChild() { return this.querySelector(); } });
  let warm = false; const plan = { src: 'x', segs: {}, still: 'y' }, APP = { on: (k, f) => { on[k] = f; }, reducedMotion: () => false }, LS = { app: APP, Reel: { STATS: ['force'], hero: () => plan, face: () => plan, isWarm: () => warm, warm() {}, mount: () => { const p = { dead: false, node: node(), ready: () => false, busy: () => false, destroy() { p.dead = true; } }; made.push(p); return p; } } }, timers = [];
  new Function('window', 'document', 'setTimeout', 'clearTimeout', read('js/app/hero-live.js'))({ LS }, { createElement: node }, (f) => timers.push(f), () => {});
  const seen = [], stage = node(); assert.equal(APP.heroEnter(stage, 'force', () => seen.push('x')), false); warm = true; // film pas encore là : le coup part sans entrée
  assert.equal(APP.heroEnter(stage, 'force', () => seen.push('a')), true); APP.heroFlush(); seen.push('b'); timers.forEach((f) => f()); assert.deepEqual(seen, ['a', 'b']); assert.ok(made[0].dead);
  const host = node(); APP.heroPortrait(host); host.firstElementChild.onclick(); assert.equal(made.length, 2); on.render({ route: 'me' }); assert.equal(made[1].dead, false); on.render({ route: 'now' }); assert.ok(made[1].dead);
});
