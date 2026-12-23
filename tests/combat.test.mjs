// Coup porté au gardien (logique pure et vrai calcul de rewards.js). Usage : node --test tests/combat.test.mjs
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLS, readApp } from './helpers/load.mjs';

const LS = loadLS(['sources.js', 'model.js', 'engine.js', 'rewards.js', 'film.js', 'app/combat.js']);
const L = LS.combatLogic, R = LS.Rewards, DAY = '2026-06-30', NOW = new Date('2026-06-30T12:00:00');
const plain = (o) => JSON.parse(JSON.stringify(o));
const quest = (id, on) => ({ id, title: id, kind: 'check', freq: 'daily', log: on ? { [DAY]: 1 } : {} });
const prof = (keys, quests = []) => ({ id: 'p', xp: 40, xpLog: {}, checkins: {}, quests, badges: {}, game: { days: { [DAY]: keys } } });
const boss = (p) => R.state(p, DAY, { autoFreeze: false }).boss;
const hit = (p, id, fresh) => L.damage(p, id, DAY, boss(p), fresh, R.weekDoneActions);

test('dégâts = baisse réelle des points de vie (mission et quête perso)', () => {
  const a = prof(['lv:steps']), h0 = boss(a).hp; a.game.days[DAY].push('m:fv');
  const r = hit(a, 'm:fv'); assert.equal(boss(a).hp, h0 - 1); assert.deepEqual([r.before, r.after, r.dmg], [h0, h0 - 1, 1]);
  const b = prof([], [quest('x', false)]), h1 = boss(b).hp; b.quests[0].log[DAY] = 1;
  const q = hit(b, 'q:x'); assert.deepEqual([q.before, q.after, q.dmg], [h1, boss(b).hp, 1]);
});

test('le profil, son XP et ses pièces ne changent pas', () => {
  const p = prof(['lv:steps', 'm:fv'], [quest('x', true)]), avant = plain(p), b = boss(p);
  L.damage(p, 'm:fv', DAY, b, false, R.weekDoneActions); L.damage(p, 'q:x', DAY, b, false, R.weekDoneActions);
  assert.deepEqual(plain(p), avant);
  assert.doesNotMatch(readApp('app/combat.js').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''), /addXP|\.award\(|\.coins\s*[+-]=|syncBoss|rewards\.(sync|action|buy)/);
});

test('victoire : un seul coup final, puis plus aucun dégât sur un gardien apaisé', () => {
  const keys = Array.from({ length: 40 }, (_, i) => 'm:a' + i), p = prof(keys.slice(0, 1)), max = boss(p).max;
  p.game.days[DAY] = keys.slice(0, max);
  const s = R.syncBoss(p, NOW); assert.equal(s.defeatedNow, true);
  const f = hit(p, keys[max - 1], true); assert.deepEqual([f.before, f.after, f.dmg], [1, 0, 1]);
  assert.equal(R.syncBoss(p, NOW).defeatedNow, false);
  p.game.days[DAY] = keys.slice(0, max + 1);
  const g = hit(p, keys[max], false); assert.equal(g.dmg, 0); assert.equal(L.decide({ dmg: g.dmg, win: false, since: 1e9 }), 'calm');
});

test('choix de la mise en scène : Repos, animations réduites, coups rapprochés', () => {
  const o = { dmg: 1, win: false, since: 1e9 };
  assert.equal(L.decide(o), 'film');
  assert.equal(L.decide({ ...o, resting: true }), 'calm'); assert.equal(L.decide({ ...o, win: true, resting: true }), 'calm');
  assert.equal(L.decide({ ...o, still: true }), 'still'); assert.equal(L.decide({ ...o, still: true, win: true, since: 5 }), 'still');
  assert.equal(L.decide({ ...o, since: 19999 }), 'mini'); assert.equal(L.decide({ ...o, since: 20000 }), 'film'); assert.equal(L.decide({ ...o, busy: true }), 'mini');
  assert.equal(L.decide({ ...o, since: 5, win: true }), 'paix');
  assert.deepEqual([L.combo(0, Infinity), L.combo(1, 3000), L.combo(4, 25000)], [1, 2, 1]);
});

// Fausse horloge : now(), later(), clear() et avance(ms)
function rig(plate, win) {
  let t = 0, id = 0; const q = new Map(), log = [], tl = L.timeline(plate, win);
  const o = { now: () => t, later: (f, ms) => { q.set(++id, { f, at: t + ms }); return id; }, clear: (i) => q.delete(i), win, one: tl.one, at: L.impactOf(plate), lead: tl.lead, hold: tl.hold, impact: () => log.push('impact@' + t), peace: (h) => log.push('paix' + (h ? '' : '+coup') + '@' + t), close: (s) => log.push('fin@' + t + (s ? '' : ' sans impact')) };
  const seq = L.sequence(o);
  return { seq, log, tl, left: () => q.size, avance(ms) { const end = t + ms; for (;;) { const n = [...q].filter(([, e]) => e.at <= end).sort((a, b) => a[1].at - b[1].at)[0]; if (!n) break; q.delete(n[0]); t = n[1].at; n[1].f(); } t = end; } };
}

test('plan sans « impact » : geste puis gardien, entre 3,5 et 6 s', () => {
  const r = rig({ src: 'x' }, false); assert.equal(r.tl.one, false); r.seq.start(); r.seq.time(5); r.avance(9000);
  assert.deepEqual(r.log, ['impact@2300', 'fin@5400']); assert.equal(r.left(), 0);
});

test('plan avec « impact » : un seul film, le choc suit la lecture', () => {
  const r = rig({ src: 'x', impact: 3.4 }, false); assert.equal(r.tl.one, true); r.seq.start();
  r.avance(3300); r.seq.time(3.3); assert.deepEqual(r.log, []); r.avance(150); r.seq.time(3.42); r.seq.time(3.5); assert.deepEqual(r.log, ['impact@3450']);
  r.avance(2500); r.seq.over(); r.avance(5000); assert.deepEqual(r.log, ['impact@3450', 'fin@6450']);
  const bloque = rig({ src: 'x', impact: 3.4 }, false); bloque.seq.start(); bloque.avance(20000); assert.deepEqual(bloque.log, ['impact@4600', 'fin@8000']);
  const perdu = rig({ src: 'x', impact: 3.4 }, false); perdu.seq.start(); perdu.avance(200); perdu.seq.cut(); assert.deepEqual(perdu.log, ['impact@200']);
});

test('film.js laisse passer « impact » ; une valeur abîmée est ignorée', () => {
  LS.FilmPlates['atk/force'] = { src: 'assets/film/atk-force.mp4', impact: 3.4 };
  assert.equal(L.impactOf(LS.Film.pick('atk/force')), 3.4); delete LS.FilmPlates['atk/force'];
  for (const v of [undefined, 0, -2, 'x', NaN, Infinity]) assert.equal(L.impactOf({ impact: v }), 0);
  assert.equal(L.impactOf(null), 0);
});

test('victoire : la paix est jouée une seule fois, avec ou sans « impact », même en passant vite', () => {
  const a = rig({ src: 'x' }, true); a.seq.start(); a.avance(20000); assert.deepEqual(a.log, ['paix+coup@2300', 'fin@6600']);
  const b = rig({ src: 'x', impact: 3 }, true); b.seq.start(); b.avance(3000); b.seq.time(3); b.seq.over(); b.avance(20000); assert.deepEqual(b.log, ['impact@3000', 'paix@3000', 'fin@7300']);
  const c = rig({ src: 'x' }, true); c.seq.start(); c.avance(500); c.seq.tap(); c.seq.tap(); assert.deepEqual(c.log, ['paix+coup@500']); c.avance(400); c.seq.tap(); c.avance(20000); assert.deepEqual(c.log, ['paix+coup@500', 'fin@900']);
});

test('double toucher : le second toucher de la coche ne ferme rien, la fermeture n’a lieu qu’une fois', () => {
  const r = rig({ src: 'x' }, false); r.seq.start(); r.avance(200); r.seq.tap(); assert.equal(r.seq.phase(), 'attack');
  r.avance(400); r.seq.tap(); r.seq.tap(); r.seq.cut(); r.seq.time(9); r.seq.over(); r.avance(20000); assert.deepEqual(r.log, ['fin@600 sans impact']); assert.equal(r.left(), 0);
  const e = rig({ src: 'x' }, false); e.seq.start(); e.seq.skip(); assert.deepEqual(e.log, ['fin@0 sans impact']); // Échap ferme tout de suite
});

test('clé absente : aucun plan, impact immédiat, rien d’inventé', () => {
  const r = rig(null, false); r.seq.start(); assert.deepEqual(r.log, ['impact@0']);
  assert.equal(LS.Film.pick('atk/force', 'act/force'), null);
  assert.equal(L.finKey('story'), ''); assert.equal(L.finKey('__proto__'), ''); assert.equal(L.finKey('crit'), 'fin/critique'); assert.equal(L.finKey('fumble'), 'fin/maladresse');
  assert.deepEqual(plain(L.chestKeys('legendaire')), ['coffre/legendaire']); assert.deepEqual(plain(L.chestKeys('?')), []);
});

test('humeur et carrure suivent l’état réel', () => {
  const act = (...d) => (k) => d.includes(k);
  assert.equal(L.idleDays(act(), NOW), 0); assert.equal(L.idleDays(act('2026-06-27'), NOW), 2); assert.equal(L.idleDays(act('2026-06-27', DAY), NOW), 0); assert.equal(L.idleDays(act('2026-06-29'), NOW), 0);
  assert.equal(L.moodKey({ done: 3, total: 3, idle: 0 }), 'humeur/triomphe'); assert.equal(L.moodKey({ done: 0, total: 0, idle: 0 }), '');
  assert.equal(L.moodKey({ done: 0, total: 3, resting: true, idle: 0 }), 'humeur/fatigue'); assert.equal(L.moodKey({ done: 0, total: 3, idle: 2 }), 'humeur/fatigue'); assert.equal(L.moodKey({ done: 1, total: 3, idle: 1 }), '');
  assert.deepEqual([undefined, 0, 0.32, 0.4, 0.67, 1].map(L.bodyTier), [1, 1, 1, 2, 3, 3]);
});

/* ---------- La chasse (docs/CONTRATS-CHASSE.md) ---------- */
test('chasse : quelle mise en scène pour quel geste', () => {
  const o = { dmg: 4, win: false, grade: 3, since: 1e9 };
  assert.equal(L.decideHunt(o), 'film');
  for (const grade of [1, 2]) assert.equal(L.decideHunt({ ...o, grade }), 'stage', '« un peu » et « à moitié » restent sur l’écran');
  assert.equal(L.decideHunt({ ...o, since: 19999 }), 'stage'); assert.equal(L.decideHunt({ ...o, busy: true }), 'stage');
  assert.equal(L.decideHunt({ ...o, win: true, grade: 1, since: 5 }), 'paix');
  assert.equal(L.decideHunt({ ...o, still: true }), 'still'); assert.equal(L.decideHunt({ ...o, still: true, win: true }), 'sheet');
  assert.equal(L.decideHunt({ ...o, resting: true, win: true }), 'calm'); assert.equal(L.decideHunt({ ...o, dmg: 0 }), 'calm');
  assert.ok(L.HIT_DELAY >= 100 && L.HIT_DELAY <= 250, 'la coche se voit avant le film, sans attente');
});

test('chasse : seule la Brume a ses attaques filmées ; tout monstre a ses deux films', () => {
  const b = L.huntKeys('brume', 'force', 'm:p:strength'), h = L.huntKeys('hibou', 'esprit', 'm:p:sleep'), r = L.huntKeys('rouille', 'force', 'x');
  assert.deepEqual(plain(b.atk), ['atk/force', 'act/force']); assert.deepEqual(plain(b.peace), ['mon/brume/defaite', 'adv/paix']);
  assert.deepEqual(plain(h.atk), ['act/sommeil', 'act/esprit']); assert.deepEqual(plain(h.foe), ['mon/hibou/rencontre']); assert.deepEqual(plain(h.peace), ['mon/hibou/defaite']);
  assert.deepEqual(plain(r.atk), ['act/force']); assert.deepEqual(plain(L.huntKeys('hibou', '', '').atk), []);
});

test('chasse : lecture tolérante de hunt-hit, dégâts = baisse réelle', () => {
  const M = { name: 'Hibou', text: { half: 'moitié', low: 'bas', win: 'dort' } };
  const a = L.huntHit({ mon: 'hibou', before: 20, after: 15, max: 21, dmg: 99, grade: 3, stat: 'Esprit', weak: true }, M);
  assert.equal(a.dmg, 5); assert.equal(a.stat, 'esprit'); assert.equal(a.line, 'Touché en plein point faible.');
  assert.equal(L.huntHit({ mon: 'hibou', before: 11, after: 10, max: 21 }, M).line, 'moitié'); assert.equal(L.huntHit({ mon: 'hibou', before: 6, after: 5, max: 21 }, M).line, 'bas');
  const z = L.huntHit({ mon: 'x', before: 'a', after: -4, max: 0, xp: NaN, coins: -3, n: 0 }, null); assert.deepEqual([z.dmg, z.max, z.xp, z.coins, z.n, z.grade], [0, 1, 0, 0, 1, 3]);
});

test('chaque geste garde son animation : monstre suivant, rencontre ouverte, repos', async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), on = {}, pops = [], keys = []; let rest = false, page = null;
  const node = () => ({ dataset: {}, style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, addEventListener() {}, appendChild() {}, remove() {}, focus() {}, contains: () => false, querySelector: () => node() });
  const prof = { id: 'p', game: { hunt: { cur: { mon: 'golem' } }, met: [] } };
  const w = { document: { createElement: node, body: node(), activeElement: null, getElementById: () => null, querySelector: (s) => (s === '.tdy' ? page : null), querySelectorAll: () => [], addEventListener: (k, f) => keys.push(f), removeEventListener() {} }, innerHeight: 800 };
  w.LS = { Adventure: { isResting: () => rest }, Quest: { MONSTERS: { golem: { name: 'Golem' }, hibou: { name: 'Hibou' } } }, Film: { pick: () => ({ src: 'x' }), mount: () => ({ destroy() {} }), genre: () => 'm' },
    app: { on: (k, f) => { (on[k] = on[k] || []).push(f); }, emit() {}, active: () => prof, reducedMotion: () => false, store: { save() {} }, popMoment: (h) => { pops.push(h.key); return true; } } };
  new Function('window', readFileSync(new URL('../app/js/app/combat.js', import.meta.url), 'utf8'))(w);
  const hit = (key, mon) => on['hunt-hit'].forEach((f) => f({ prof, key, mon, stat: 'force', grade: 3, before: 20, after: 15, max: 20 }));
  page = { dataset: { mon: 'golem' } }; hit('a', 'hibou'); assert.deepEqual(pops, [], 'la page de l’ancien monstre va disparaître : on attend'); page.dataset.mon = 'hibou'; await wait(90); assert.deepEqual(pops, ['a']);
  w.LS.app.combat.meet(prof, 'golem'); assert.ok(w.LS.app.combat.busy()); hit('b', 'hibou'); assert.deepEqual(pops, ['a']); keys.at(-1)({ key: 'Escape', preventDefault() {}, stopPropagation() {} }); await wait(270); assert.deepEqual(pops, ['a', 'b'], 'geste arrivé pendant la rencontre');
  rest = true; hit('c', 'hibou'); assert.deepEqual(pops, ['a', 'b'], 'en Repos, la carte vient déjà de habit-done');
});
