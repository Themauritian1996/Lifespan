// L'Aventure : moteur du jeu de rôle. Usage : node --test tests/adventure.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLS } from './helpers/load.mjs';

const LS = loadLS(['rewards.js', 'adventure.js']), A = LS.Adventure;
// Données factices : récit, épreuve, rencontre, trésor ou camp, épreuve, gardien
const ep = (type, dc) => ({ type, title: 'T', text: 'x', choices: [{ label: 'a', stat: 'calme', dc, win: 'bien', fail: 'raté' }, { label: 'b', stat: 'force', dc, win: 'bien', fail: 'raté' }] });
const solo = (type) => ({ type, title: 'T', text: 'x', choices: [{ label: 'Suivre', win: 'ok' }] });
const uni = () => ({ title: 'U', intro: '', end: '', regions: [0, 1, 2, 3, 4].map((id) => ({ id, name: 'R' + id, intro: '', boss: 'B', nodes: [solo('recit'), ep('epreuve', 10 + id), ep('rencontre', 10 + id), solo(id % 2 ? 'camp' : 'tresor'), ep('epreuve', 11 + id), ep('gardien', 12 + id)] })) });
LS.AdventureData = { classic: uni(), tower: uni() };

const NOW = new Date('2026-06-30T12:00:00');
const at = (i) => { const d = new Date(NOW); d.setDate(d.getDate() + i); return d; };
const day = (i) => A.dk(at(-i));
const die = (n, sides = 20) => (n - 0.5) / sides; // valeur de rng qui donne la face n
const seq = (...v) => { let i = 0; return () => v[Math.min(i++, v.length - 1)]; };
const prof = (x) => Object.assign({ id: 'p', xp: 0, checkins: {}, quests: [], game: {} }, x);
const goto = (p, id) => { const a = A.clean(p, NOW), done = {}; for (const k of A.ORDER) { if (k === id) break; done[k] = 'win'; } a.maps.classic = { at: id, done, tries: 0 }; return a; };
const seeded = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const J = (a) => JSON.parse(JSON.stringify(a)), eq = (a, b) => assert.deepEqual(J(a), b);

test('profil vide ou abîmé : état valide, sans erreur', () => {
  const broken = { mode: '__proto__', startXp: 'NaN', spent: -4, base: { day: day(2), auto: 'x', pts: { force: 99, calme: -3 } }, hearts: 'x', chestSeen: 4, maps: { classic: { at: '9-9', done: { '0-0': 'win', '4-9': 'win' }, tries: 55 }, zz: 1 }, bag: { r_vig: 'a', p_pai: 1e9, faux: 3, constructor: 2 }, worn: { relic: 'r_aub', tool: 'p_pai' }, fx: [{ id: 'nope', n: 3 }, null, { id: 'brume', n: 99 }], pity: 1 / 0, rest: { from: 'x' }, fate: 5, chest: { [day(0)]: 'faux', x: 'p_pai' }, log: [1, null, { d: 'x' }] };
  for (const p of [null, undefined, 7, {}, prof(), prof({ xp: 'x', quests: 'non', checkins: 4, game: 'oups', values: 'v' }), prof({ game: { days: { a: 1, [day(1)]: [null, 3, '__proto__', 'm:__proto__'] }, missions: { custom: [null, 4] }, wallet: 'x', adv: broken } })]) {
    const s = A.state(p, NOW); assert.equal(s.actions, 3); assert.ok(s.hearts >= 1 && s.hearts <= s.heartsMax); assert.equal(s.mode, 'aventure'); assert.equal(s.camped, false);
    A.STATS.forEach((k) => assert.ok(s.stats[k].score >= 6 && s.stats[k].score <= 20)); A.lookOf(p, NOW); A.startStats(p);
  }
  const s = A.state(prof({ game: { adv: { startXp: 0, maps: { classic: { at: '3-2', done: { '0-0': 'win' } } }, bag: { p_pai: 2 }, worn: { relic: 'r_vig' } } } }), NOW); assert.equal(s.at, '0-1'); eq(s.worn, {}); eq(s.bag, { p_pai: 2 });
});

test('actions : 3 offertes, une par 30 XP, plafond 12', () => {
  const p = prof({ xp: 1180 }); assert.equal(A.state(p, NOW).actions, 3); p.xp += 29; assert.equal(A.state(p, NOW).actions, 3); assert.equal(A.state(p, NOW).xpToNext, 1);
  p.xp += 1; assert.equal(A.state(p, NOW).actions, 4); p.xp += 9000; assert.equal(A.state(p, NOW).actions, 12);
});

test('XP retirée puis remise : aucune action gratuite', () => {
  const p = prof({ xp: 100 }); A.clean(p, NOW); p.xp += 30;
  for (let i = 0; i < 4; i++) { goto(p, '0-0'); assert.ok(A.choose(p, 0, seq(0.5), NOW).ok); }
  assert.equal(A.state(p, NOW).actions, 0); assert.equal(A.choose(p, 0, seq(0.5), NOW).reason, 'actions');
  for (let i = 0; i < 5; i++) { p.xp -= 30; assert.equal(A.state(p, NOW).actions, 0); assert.equal(A.state(p, NOW).xpToNext, 60); p.xp += 30; assert.equal(A.state(p, NOW).actions, 0); }
  p.xp += 30; assert.equal(A.state(p, NOW).actions, 1);
});

test('statistiques : montent avec les jours d\'effort, bornées à 20, sans lien avec une valeur de santé', () => {
  A.STATS.forEach((k) => { const s = A.stats(prof(), NOW)[k]; assert.equal(s.score, 8); assert.equal(s.mod, -1); assert.ok(s.next >= 1); });
  const days = {}; for (let i = 0; i < 400; i++) days[day(i)] = ['lv:steps', 'm:g:strength', 'm:p:fv', 'lv:sleep', 'lv:meditation', 'm:x1'];
  const S = A.stats(prof({ game: { days, missions: { custom: [{ id: 'x1', varId: 'social' }] } } }), NOW);
  A.STATS.forEach((k) => { assert.equal(S[k].score, 20); assert.equal(S[k].mod, 5); assert.equal(S[k].days, 28); assert.equal(S[k].next, null); });
  const c = (x) => J(A.stats(prof({ checkins: { [day(1)]: x } }), NOW)); assert.deepEqual(c({ sleep: 3, stress: 10, steps: 10 }), c({ sleep: 9, stress: 0, steps: 20000 }));
  const p = prof({ game: { days: { [day(3)]: ['lv:steps'] } } }), v = A.stats(p, NOW).vigueur; for (let i = 0; i < v.next; i++) p.game.days[day(4 + i)] = ['lv:steps']; assert.equal(A.stats(p, NOW).vigueur.score, v.score + 1);
  const q = (dom, title) => A.stats(prof({ quests: [{ id: 'a', dom, title, kind: 'check', log: { [day(1)]: 1 } }] }), NOW);
  assert.equal(q('move', 'Séance de renforcement').force.total, 1); assert.equal(q('move', 'Marcher').vigueur.total, 1); assert.equal(q('mind', 'Appeler un proche').lien.total, 1);
});

const FIT = { mvpa: 400, steps: 12000, sitting: 4, strength: 150, fv: 7, wg: 4, nuts: 7, upf: 5, ssb: 0, alcohol: 0, smoke: 'never', sleep: 8, insomnia: 0, meditation: 120, nature: 240, social: 10, lonely: 0 };
const LOW = { mvpa: 0, steps: 500, sitting: 16, strength: 0, fv: 0, wg: 0, nuts: 0, upf: 90, ssb: 30, alcohol: 70, smoke: 'current', sleep: 3.5, insomnia: 3, meditation: 0, nature: 0, social: 0, lonely: 10 };
test('création : départ de 7 à 14 selon les habitudes, tolérant, sans poids ni mesure clinique', () => {
  const f = A.startStats(prof({ values: FIT })), l = A.startStats(prof({ values: LOW }));
  A.STATS.forEach((k) => { assert.equal(f[k].score, 14); assert.equal(l[k].score, 7); assert.ok(l[k].low); assert.match(f[k].why, /^parce que/); assert.ok(l[k].why.length > 10); });
  for (const v of [null, {}, 'x', { mvpa: 'abc', sleep: NaN, smoke: 'zz', fv: 1 / 0, strength: null, social: {} }]) { const s = A.startStats(prof({ values: v })); A.STATS.forEach((k) => assert.ok(s[k].score >= 7 && s[k].score <= 14 && s[k].why)); }
  eq(A.startStats(prof({ values: Object.assign({}, FIT, { weight: 200, waist: 150, sbp: 190, hba1c: 12, phq: 27 }) })), J(f));
  assert.equal(A.startStats(prof({ values: LOW, excluded: ['strength'] })).force.score, 10); // variable retirée : neutre
});
test('création : 3 points au plus, départ figé, refaire ne recalcule rien', () => {
  const p = prof({ values: Object.assign({}, LOW) }); assert.equal(A.state(p, NOW).created, false); A.create(p, { calme: 2, force: 9, lien: -4, zz: 3 }, NOW);
  const b = A.state(p, NOW).adv.base; assert.equal(Object.values(b.pts).reduce((s, x) => s + x, 0), 3); assert.equal(A.stats(p, NOW).force.score, 7 + b.pts.force);
  Object.assign(p.values, FIT); assert.equal(A.stats(p, NOW).lien.score, 7); A.create(p, { lien: 3 }, at(9)); assert.equal(A.stats(p, at(9)).lien.score, 10); assert.equal(A.stats(p, at(9)).force.score, 7); assert.equal(A.state(p, at(9)).adv.base.day, day(0));
  p.game.days = {}; for (let i = -40; i < 0; i++) p.game.days[day(i)] = ['m:g:strength']; assert.ok(A.stats(p, at(40)).force.score > 15); assert.equal(A.stats(p, at(40)).lien.score, 10);
  const top = prof({ values: FIT }); A.create(top, { force: 3 }, NOW); assert.equal(A.stats(top, NOW).force.score, 17);
});
test('apparence : bornée, progressive, ne recule jamais après une absence', () => {
  const p = prof({ values: LOW, game: { days: {} } }); A.create(p, {}, at(-200)); let prev = A.lookOf(p, at(-200)); const first = prev;
  for (let i = 199; i >= 60; i--) { p.game.days[day(i)] = ['lv:steps', 'm:g:strength', 'lv:fv', 'lv:sleep', 'lv:meditation']; const l = A.lookOf(p, at(-i)); for (const k of ['muscle', 'glowUp', 'upright']) { assert.ok(l[k] >= prev[k] && l[k] <= 1 && l[k] >= 0); assert.ok(l[k] - prev[k] < 0.05); } prev = l; }
  assert.ok(prev.muscle > first.muscle + 0.4); eq(A.lookOf(p, NOW), J(prev)); // 60 jours d'absence
  const n = A.nextLook(prof(), NOW); assert.ok(n.days >= 1 && n.name && A.STATS.includes(n.stat));
  const f = prof({ values: FIT }); A.create(f, {}, NOW); assert.ok(A.lookOf(f, NOW).muscle > first.muscle);
});

test('probabilités : 20 et 1 naturels, chances exactes', () => {
  const p = prof(), ck = (dc, f) => A.check({ stat: 'calme', dc, prof: p, rng: seq(die(f)), now: NOW });
  assert.equal(ck(25, 20).result, 'crit'); assert.equal(ck(2, 1).result, 'fumble'); assert.equal(A.chanceFor(25, -5), 5); assert.equal(A.chanceFor(2, 9), 95);
  for (const dc of [5, 9, 12, 17, 24]) { let w = 0; for (let f = 1; f <= 20; f++) if (['win', 'crit'].includes(ck(dc, f).result)) w++; assert.equal(w * 5, A.chanceFor(dc, -1)); }
  assert.equal(ck(10, 12).total, 11); assert.equal(A.check({ stat: 'calme', dc: 10, prof: p, rng: seq(1), now: NOW }).die, 20);
});

test('réussite, trésor sur 20, gardien : rare ou mieux', () => {
  const p = prof(); goto(p, '0-1'); const r = A.choose(p, 0, seq(die(15)), NOW); assert.equal(r.result, 'win'); assert.equal(r.passed, 'win'); assert.equal(r.next, '0-2'); assert.equal(r.items.length, 0); assert.ok(r.coins > 0);
  const c = A.choose(p, 0, seq(die(20), 0.1, 0.1), NOW); assert.equal(c.result, 'crit'); assert.equal(c.items.length, 1); assert.equal(A.state(p, NOW).bag[c.items[0]], 1);
  goto(p, '0-5'); const g = A.choose(p, 0, seq(die(19), 0.01, 0.01), NOW); assert.notEqual(A.ITEM[g.items[0]].rarity, 'commun'); assert.ok(g.regionDone); assert.equal(g.next, '1-0');
});

test('échec : −1 cœur, −2 sur 1 naturel, passage après 2 échecs', () => {
  const p = prof(); goto(p, '0-1'); const r1 = A.choose(p, 0, seq(die(2)), NOW); assert.equal(r1.result, 'fail'); assert.equal(r1.lost, 1); assert.equal(r1.passed, null); assert.equal(r1.next, '0-1'); assert.equal(A.state(p, NOW).map.tries, 1);
  const r2 = A.choose(p, 1, seq(die(1)), NOW); assert.equal(r2.lost, 2); assert.equal(r2.passed, 'mixed'); assert.equal(r2.next, '0-2'); assert.equal(A.state(p, NOW).map.done['0-1'], 'mixed'); assert.equal(r2.hearts, 2);
});

test('0 cœur : camp, puis 3 cœurs le lendemain ou après 2 objectifs', () => {
  const mk = () => { const p = prof(); goto(p, '0-1').hearts = 1; A.choose(p, 0, seq(die(2)), NOW); return p; }, p = mk();
  assert.ok(A.state(p, NOW).camped); assert.equal(A.choose(p, 0, seq(0.9), NOW).reason, 'camp'); assert.equal(A.state(p, at(1)).hearts, 3);
  const q = mk(); A.goalDone(q, 'a', seq(0.9), NOW); A.goalDone(q, 'a', seq(0.9), NOW); assert.equal(A.state(q, NOW).hearts, 0); assert.ok(A.goalDone(q, 'b', seq(0.9), NOW).revived); assert.equal(A.state(q, NOW).hearts, 3);
});

test('un objectif réel rend 1 cœur, une seule fois par objectif et par jour', () => {
  const p = prof(); A.clean(p, NOW).hearts = 2; assert.equal(A.goalDone(p, 'lv:steps', seq(0.9), NOW).heart, 1); assert.equal(A.goalDone(p, 'lv:steps', seq(0.9), NOW).heart, 0); assert.equal(A.state(p, NOW).hearts, 3);
});

test('relance : défait l\'échec une seule fois, sans action, puis consomme la plume', () => {
  const p = prof(), a = goto(p, '0-1'); a.bag.c_plu = 2; const f = A.choose(p, 0, seq(die(1)), NOW); assert.equal(f.canReroll, 'c_plu'); const act = A.state(p, NOW).actions;
  const r = A.reroll(p, seq(die(18)), NOW); assert.equal(r.result, 'win'); assert.equal(r.roll.die2, 1); assert.equal(r.hearts, 5); assert.equal(A.state(p, NOW).actions, act); assert.equal(A.state(p, NOW).bag.c_plu, 1); assert.equal(A.reroll(p, seq(die(18)), NOW).ok, false);
  goto(p, '0-1'); A.choose(p, 0, seq(die(2)), NOW); p.xp += 60; const m = A.choose(p, 0, seq(die(2)), NOW); assert.equal(m.passed, 'mixed'); const r2 = A.reroll(p, seq(die(2)), NOW); assert.equal(r2.passed, 'mixed'); assert.equal(r2.lost, 1); assert.equal(r2.next, '0-2');
});

const away = (gap, x) => { const days = {}; for (let i = gap + 1; i < gap + 6; i++) days[day(i)] = ['lv:steps']; const p = prof({ game: Object.assign({ days }, x) }); A.clean(p, at(-gap - 5)); return p; };
test('dé du destin : seuil de 2 jours pleins, effets, un seul lancer', () => {
  assert.equal(A.fateDue(away(1), NOW), null); assert.equal(A.fateDue(prof(), NOW), null);
  for (const [face, id, n] of [[1, 'brume', 3], [2, 'brume', 3], [3, 'sac', 2], [4, 'sac', 2], [6, 'repos', 3]]) { const p = away(2); assert.equal(A.fateDue(p, NOW).dice, 1); const r = A.rollFate(p, seq(die(face, 6)), NOW); assert.equal(r.fx, id); eq(A.state(p, NOW).adv.fx, [{ id, n }]); assert.equal(A.rollFate(p, seq(0.1), NOW).ok, false); }
  const p = away(3); assert.equal(A.rollFate(p, seq(die(5, 6)), NOW).fx, null); assert.equal(A.fateDue(p, NOW), null); assert.equal(A.fateDue(p, at(1)), null); assert.equal(A.fateDue(p, at(6)), null); // toujours la même absence
  p.game.days[day(-1)] = ['lv:steps']; assert.equal(A.fateDue(p, at(4)).gap, 2); // nouvelle absence
});

test('dé du destin : Doux, Repos, gel, héroïque', () => {
  const d = away(5); A.setMode(d, 'doux', NOW); assert.equal(A.fateDue(d, NOW).kind, 'gift'); const g = A.rollFate(d, seq(0.1), NOW); assert.ok(A.ITEM[g.item]); eq(A.state(d, NOW).adv.fx, []); assert.equal(A.fateDue(d, NOW), null);
  const r = away(5); A.setRest(r, day(-3), NOW); assert.equal(A.fateDue(r, NOW), null); const s = away(5); A.setRest(s, day(1), at(-5)); assert.equal(A.fateDue(s, NOW), null); // absence couverte par le Repos
  assert.equal(A.fateDue(away(2, { wallet: { frozenDays: { [day(1)]: true } } }), NOW), null);
  const h = away(4); A.setMode(h, 'heroique', NOW); assert.equal(A.fateDue(h, NOW).dice, 2); const x = A.rollFate(h, seq(die(6, 6), die(1, 6)), NOW); assert.equal(x.die, 1); assert.equal(x.fx, 'brume');
  const h3 = away(3); A.setMode(h3, 'heroique', NOW); assert.equal(A.fateDue(h3, NOW).dice, 1);
});

test('malus : ne touche ni XP, ni série, ni pièces, ni objets ; court ; effacé par 2 objectifs', () => {
  const p = away(3); p.xp = 500; const a = A.clean(p, NOW); a.bag.r_cal = 1; a.maps.classic = { done: { '0-0': 'win' } }; const st = LS.Rewards.streak(p, NOW), co = LS.Rewards.readWallet(p).coins;
  A.rollFate(p, seq(die(1, 6)), NOW); const s = A.state(p, NOW); assert.equal(p.xp, 500); assert.equal(s.bag.r_cal, 1); assert.equal(s.at, '0-1'); assert.equal(LS.Rewards.streak(p, NOW), st); assert.equal(LS.Rewards.readWallet(p).coins, co);
  assert.equal(A.bonusOf(p, 'calme', NOW).bonus, -2);
  a.startXp = -9000; for (let i = 0; i < 3; i++) { a.hearts = 5; a.maps.classic = { done: { '0-0': 'win' } }; assert.ok(A.choose(p, 0, seq(die(5)), NOW).ok); } eq(A.state(p, NOW).adv.fx, []);
  const q = away(3); A.rollFate(q, seq(die(1, 6)), NOW); assert.equal(A.goalDone(q, 'a', seq(0.9), NOW).cleared, false); assert.equal(A.goalDone(q, 'b', seq(0.9), NOW).cleared, true); eq(A.state(q, NOW).adv.fx, []);
});

test('trésors : proportions, pitié après 7 communs', () => {
  const p = prof(); for (let i = 0; i < 7; i++) assert.equal(A.loot(p, seq(0.1), null, NOW).rarity, 'commun'); assert.notEqual(A.loot(p, seq(0.1), null, NOW).rarity, 'commun'); assert.equal(A.state(p, NOW).adv.pity, 0);
  const n = {}, r = seeded(42), q = prof(); for (let i = 0; i < 4000; i++) { A.clean(q, NOW).pity = 0; const x = A.loot(q, r, null, NOW).rarity; n[x] = (n[x] || 0) + 1; }
  assert.ok(Math.abs(n.commun / 4000 - 0.6) < 0.03); assert.ok(Math.abs(n.rare / 4000 - 0.27) < 0.03); assert.ok(n.legendaire > 30 && n.legendaire < 150); assert.equal(A.ITEMS.length, 24); assert.equal(new Set(A.ITEMS.map((i) => i.id)).size, 24);
});

test('coffre : 1 chance sur 6, au plus 1 par jour, ouvert une seule fois', () => {
  const p = prof(); assert.equal(A.goalDone(p, 'a', seq(die(2, 6)), NOW).chest, null); assert.equal(A.goalDone(p, 'b', seq(die(1, 6), 0.1, 0.1), NOW).chest, day(0)); for (let i = 0; i < 20; i++) assert.equal(A.goalDone(p, 'c' + i, seq(0), NOW).chest, null);
  assert.equal(A.state(p, NOW).chestReady, day(0)); assert.equal(A.state(p, NOW).adv.chestSeen, null); assert.ok(A.openChest(p, null, NOW).ok); assert.equal(A.openChest(p, day(0), NOW).ok, false); assert.equal(A.state(p, NOW).adv.chestSeen, day(0)); assert.equal(Object.values(A.state(p, NOW).bag).reduce((s, x) => s + x, 0), 1);
  const q = prof(); A.goalDone(q, 'a', seq(0.9), NOW); for (let i = 0; i < 9; i++) assert.equal(A.goalDone(q, 'a', seq(0), NOW).chest, null); // cocher / décocher ne relance pas
});

test('objets : relique, soin, malus effacé, outil', () => {
  const p = prof(), a = A.clean(p, NOW); Object.assign(a.bag, { r_cal: 1, p_pai: 2, c_gre: 1, t_cor: 2, t_lon: 1 }); const c0 = A.chance(p, 'calme', 12, NOW).pct;
  assert.ok(A.equip(p, 'r_cal', NOW).on); assert.equal(A.chance(p, 'calme', 12, NOW).pct, c0 + 5); assert.equal(A.chance(p, 'force', 12, NOW).pct, c0); A.equip(p, 't_lon', NOW); assert.equal(A.chance(p, 'force', 12, NOW).dc, 11);
  assert.equal(A.useItem(p, 'p_pai', NOW).reason, 'full'); a.hearts = 1; assert.equal(A.useItem(p, 'p_pai', NOW).hearts, 3); assert.equal(A.useItem(p, 'c_gre', NOW).ok, false); a.fx.push({ id: 'brume', n: 2 }); assert.ok(A.useItem(p, 'c_gre', NOW).ok); eq(A.state(p, NOW).adv.fx, []);
  assert.ok(A.useItem(p, 't_cor', NOW).ok); assert.equal(A.useItem(p, 't_cor', NOW).ok, false); assert.equal(A.equip(p, 'p_pai', NOW).ok, false); assert.equal(A.useItem(p, '__proto__', NOW).ok, false);
});

test('partie complète : jamais d\'XP donnée, histoire finie, puis nouveau tour', () => {
  const p = prof({ xp: 300 }), r = seeded(7); let n = 0; A.clean(p, NOW).startXp = -1e6;
  while (A.state(p, NOW).at !== 'end' && n++ < 400) { if (A.state(p, NOW).camped) { A.goalDone(p, 'x' + n, r, NOW); continue; } assert.ok(A.choose(p, 0, r, NOW).ok); if (n % 5 === 0) A.reroll(p, r, NOW); }
  assert.equal(p.xp, 300); assert.equal(A.state(p, NOW).doneCount, 30); assert.equal(A.choose(p, 0, r, NOW).reason, 'end'); assert.ok(A.state(p, NOW).log.length <= 40);
  assert.ok(LS.Rewards.readWallet(p).coins <= LS.Rewards.DAILY_COIN_CAP); assert.ok(A.restart(p, NOW).ok); assert.equal(A.state(p, NOW).at, '0-0'); assert.equal(A.dcOf(p, 10, NOW), 11);
});

test('données absentes : refus propre, sans dépenser d\'action', () => {
  const D = LS.AdventureData; delete LS.AdventureData; const p = prof(), r = A.choose(p, 0, seq(0.5), NOW); LS.AdventureData = D; assert.equal(r.reason, 'nodata'); assert.equal(A.state(p, NOW).actions, 3);
});

test('XP remise à zéro dans les réglages : l\'aventure reste jouable, histoire et sac gardés', () => {
  const p = prof({ xp: 3000 }), a = A.clean(p, NOW); a.startXp = 0; a.spent = 90; a.bag = { p_pai: 2 }; a.maps = { classic: { at: '0-1', done: { '0-0': 'win' }, tries: 0 } };
  p.xp = 0; A.rebase(p, NOW); const s = A.state(p, NOW);
  assert.equal(s.actions, 3); assert.equal(s.at, '0-1'); assert.equal(s.bag.p_pai, 2);
  p.xp = 30; assert.equal(A.state(p, NOW).actions, 4);
});

test('mode Repos : lisible par les rappels sans modifier le profil ; valeurs abîmées tolérées', () => {
  const p = prof(); assert.equal(A.isResting(p, NOW), false); eq(p.game, {});
  A.setRest(p, day(-3), NOW); assert.equal(A.isResting(p, NOW), true); assert.equal(A.isResting(p, at(4)), false);
  p.game.adv.rest = 'x'; assert.equal(A.isResting(p, NOW), false); assert.equal(A.isResting(null, NOW), false);
});
