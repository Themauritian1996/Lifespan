// Monstres et héros vivants : fiches complètes, poses pures, calques légers ; musique selon le moment.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
const at = (f) => new URL('../app/' + f, import.meta.url), read = (f) => readFileSync(at(f), 'utf8'), w = {};
['js/puppet.js', 'js/puppet-rigs.js'].forEach((f) => new Function('window', read(f))(w));
const P = w.LS.Puppet, ids = Object.keys(P.RIGS), MON = ['golem', 'hibou', 'dragon', 'sirop', 'tempete', 'ombre', 'pieuvre', 'rouille', 'voleur', 'brume'], STATS = ['vigueur', 'force', 'vitalite', 'esprit', 'calme', 'lien'];
const flat = (p) => Object.entries(p).flatMap(([k, v]) => (k === 'B' ? Object.values(v).flatMap((b) => Object.values(b)) : k === 'L' ? v.filter((x) => x != null) : v == null ? [] : [v]));

test('les dix monstres et les deux héros sont vivants, chacun avec ses calques légers', () => {
  const quest = read('js/quest.js'); MON.forEach((m) => { assert.ok(P.has(m), m); assert.ok(quest.includes(`M('${m}'`), m + ' existe dans la chasse'); });
  assert.deepEqual([...ids].sort(), [...MON, 'heros', 'heroine'].sort()); assert.equal(P.has('constructor'), false);
  ids.forEach((id) => { const r = P.RIGS[id]; (r.layers || ['fond', 'corps']).forEach((k) => { const f = at(r.src + k + '.webp'); assert.ok(existsSync(f), r.src + k); assert.ok(statSync(f).size < 110e3, r.src + k); }); assert.ok(Object.keys(r.bones || {}).length <= P.NB && (r.lights || []).length <= P.NL, id); });
  ['puppet.js', 'puppet-rigs.js', 'app/hero-live.js', 'app/musique.js'].forEach((f) => { assert.ok(read('sw.js').includes(`'./js/${f}'`), f); assert.ok(read('index.html').includes(`src="js/${f}"`), f); });
});

test('au repos la pose est fixe ; toute réaction reste mesurée et revient au repos sans saut', () => {
  for (const id of ids) for (const kind of ['hit', 'poke', ...(P.RIGS[id].human ? STATS : [])]) for (const r of [1, 0.5, 0.05]) {
    const D = P.DUR[kind], end = P.rest(id, r); assert.deepEqual(P.pose(id, kind, D, r, 1), end); const n = P.pose(id, kind, D - 0.001, r, 1), name = `${id} ${kind} ${r}`;
    ['x', 'y', 'hx', 'hy'].forEach((k) => assert.ok(Math.abs(n[k] - end[k]) < 1.5, name)); assert.ok(Math.abs(n.lid - end.lid) < 0.12 && n.jaw < 0.05 && Math.abs(n.wx) < 1.6 && Math.abs(n.wy) < 1.6, name); for (let i = 0; i < P.NL; i++) assert.ok(Math.abs((n.L[i] || 0) - (end.L[i] || 0)) < 0.05, name + ' lueur ' + i);
    for (const [k, b] of Object.entries(n.B)) { const e = end.B[k] || { x: 0, y: 0, r: 0, sx: 1, sy: 1 }; assert.ok(Math.hypot(b.x - e.x, b.y - e.y) < 2.5 && Math.abs(b.r - e.r) < 0.035 && Math.abs(b.sx - e.sx) < 0.02 && Math.abs(b.sy - e.sy) < 0.02, `${name} ${k} ${JSON.stringify(b)}`); assert.ok(k in P.RIGS[id].bones, name + ' os inconnu ' + k); }
    for (let t = 0; t < D; t += 0.02) { const p = P.pose(id, kind, t, r, 1, 1); assert.ok(flat(p).every(Number.isFinite), name + ' ' + t); Object.values(p.B).forEach((b) => assert.ok(Math.abs(b.x) < 60 && Math.abs(b.y) < 75 && Math.abs(b.r) < 0.7 && b.sx > 0.7 && b.sy > 0.7 && b.sx < 1.4 && b.sy < 1.4, name + ' ' + t.toFixed(2))); }
  }
});

test('chaque monstre bouge à sa façon, et l’affaiblissement se voit', () => {
  const sig = (id) => JSON.stringify([P.pose(id, 'hit', 0.3, 1, 1), P.pose(id, 'poke', 0.8, 1, 1)].map((p) => [p.x, p.hx, p.wx, p.fl > 0, p.B])); assert.equal(new Set(MON.map(sig)).size, MON.length);
  MON.forEach((m) => { assert.ok(P.rest(m, 0.1).lid > P.rest(m, 1).lid, m); assert.notDeepEqual(P.rest(m, 0.1), P.rest(m, 1), m); });
  assert.equal(new Set(STATS.map((s) => JSON.stringify(P.pose('heroine', s, 0.6, 1, 1).B))).size, 6);
});

test('musique : coupée par défaut, six morceaux présents, choisie selon le moment', () => {
  const src = read('js/app/musique.js'); assert.match(src, /includes\(m\) \? m : 'off'/);
  const list = [...src.matchAll(/id: '(mus-[a-z]+)', title: '((?:[^'\\]|\\.)+)', dur: ([\d.]+), mood: '((?:[^'\\]|\\.)+)'/g)]; assert.equal(list.length, 6);
  const g = {}; new Function('window', read('js/i18n/en-vivant.js'))(g); const json = JSON.parse(read('assets/son/pistes.json'));
  list.forEach(([, id, title, dur, mood]) => { const f = at(`assets/son/${id}.mp3`); assert.ok(existsSync(f), id); assert.ok(statSync(f).size < 1.3e6, id); assert.ok(Math.abs(json.find((x) => x.id === id).dur - dur) < 0.002, id); [title, mood].forEach((s) => assert.ok(g.LS.I18N_EN[s.replace(/\\'/g, "'")], s)); });
  const moment = new Function('return ' + src.match(/function moment\([\s\S]*?\n/)[0])();
  assert.equal(moment(12, 'now', true), 'mus-fete'); assert.equal(moment(23, 'now'), 'mus-nuit'); assert.equal(moment(7, 'now'), 'mus-aube'); assert.equal(moment(19, 'me'), 'mus-veillee'); assert.equal(moment(14, 'now'), 'mus-chemin'); assert.equal(moment(14, 'quests'), 'mus-combat');
});

test('héros : un coup rapproché passe dans l’ordre et une seule fois ; quitter « Moi » libère le portrait', () => {
  const on = {}, made = [], node = () => ({ isConnected: true, className: '', setAttribute() {}, appendChild() {}, remove() {}, querySelector() { return this.kid || (this.kid = node()); }, addEventListener(k, f) { this['on' + k] = f; }, get firstElementChild() { return this.querySelector(); } });
  const APP = { on: (k, f) => { on[k] = f; }, reducedMotion: () => false }, LS = { app: APP, Puppet: { has: () => true, mount: () => { const p = { dead: false, node: node(), ready: () => false, busy: () => false, destroy() { p.dead = true; } }; made.push(p); return p; } } }, timers = [];
  new Function('window', 'document', 'Image', 'setTimeout', 'clearTimeout', read('js/app/hero-live.js'))({ LS }, { createElement: node }, class {}, (f) => timers.push(f), () => {});
  const seen = [], stage = node(); assert.equal(APP.heroEnter(stage, 'force', () => seen.push('a')), true); APP.heroFlush(); seen.push('b'); timers.forEach((f) => f()); assert.deepEqual(seen, ['a', 'b']); assert.ok(made[0].dead);
  const host = node(); APP.heroPortrait(host); host.firstElementChild.onclick(); assert.equal(made.length, 2); on.render({ route: 'me' }); assert.equal(made[1].dead, false); on.render({ route: 'now' }); assert.ok(made[1].dead);
});
