// La Chasse : moteur (quest.js) et pont (quest-app.js). Contrat : docs/CONTRATS-CHASSE.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { APP_JS, readApp } from './helpers/load.mjs';

const PURE = ['sources.js', 'model.js', 'engine.js', 'plan.js', 'rewards.js', 'quest.js', 'app/habits.js', 'app/missions.js'];
function load(app, files = PURE, extra = {}) {
  const win = Object.assign({ console, setTimeout, clearTimeout, LS: app ? { app } : {} }, extra); win.window = win;
  vm.createContext(win);
  for (const f of files) vm.runInContext(readApp(f), win, { filename: f });
  return win.LS;
}
const LS = load(), Q = LS.Quest, B = Q.BALANCE;
const J = (x) => JSON.parse(JSON.stringify(x));
const D0 = '2026-03-02'; // un lundi
const D = (n) => Q.shift(D0, n);
const noon = (d) => new Date(d + 'T12:00:00');
const prof = (v = {}, o = {}) => Object.assign({ id: 'p', sex: 'F', birth: '1986-01-01', height: 165, country: 'FR', values: Object.assign(LS.defaultValues(), { mvpa: 60, steps: 5000, sleep: 6.4, insomnia: 1, fv: 2, ssb: 7, sitting: 10 }, v), checkins: {}, quests: [], badges: {}, xp: 0, game: {} }, o);
const go = (goal, v, o, weeks = 4) => { const p = prof(v, o); Q.start(p, Q.propose(p, { goal, weeks, pace: 'normal', now: noon(D0) }), noon(D0)); return p; };
const tick = (p, d, ...keys) => { const l = p.game.days = p.game.days || {}; l[d] = Array.from(new Set((l[d] || []).concat(keys))); };
const main = (p, d) => Q.planned(p, d).slice(0, 3);
const bat = (p, d) => Q.battle(p, noon(d));
const finir = (p, d) => { let n = 0; while (bat(p, d).hp > 0 && n < 60) { main(p, Q.shift(d, -(n % 7))).length; tick(p, d, 'm:p:mvpa', 'm:p:steps', 'm:p:nature', 'm:m:hunt-lien-x' + n++); } };

test('buts et monstres : liste du contrat, textes complets, tout traduit en anglais', () => {
  assert.deepEqual(J(Object.keys(Q.MONSTERS)), ['brume', 'golem', 'hibou', 'dragon', 'sirop', 'tempete', 'ombre', 'pieuvre', 'rouille', 'voleur']);
  assert.equal(Q.goals().length, 10);
  const EN = load(null, readdirSync(join(APP_JS, 'i18n')).filter((f) => /^en-/.test(f)).map((f) => 'i18n/' + f)).I18N_EN || {}, need = Q.goals().map((g) => g.title);
  Object.values(Q.MONSTERS).forEach((m) => { need.push(m.name, ...Object.values(m.text)); assert.equal(Object.keys(m.text).length, 5); });
  const p = prof({ insomnia: 0 }); Q.goals().forEach((g) => Q.propose(p, { goal: g.id }).items.filter((i) => !i.varId).forEach((i) => need.push(i.title, i.mini)));
  assert.equal(need.filter((s) => !EN[s]).join(' | '), '');
});

test('proposition : 1 à 3 objectifs pour chaque but, rien d\'enregistré, variables exclues et poids absents', () => {
  for (const g of Q.goals()) for (const v of [{}, { smoke: 'current', cpd: 12, alcohol: 12 }, { mvpa: 400, steps: 12000, sleep: 7.5, insomnia: 0, fv: 8, ssb: 0, sitting: 5, strength: 90 }]) for (const weeks of [2, 4, 8]) {
    const p = prof(v, { excluded: ['steps', 'sleep'] }), avant = J(p), r = Q.propose(p, { goal: g.id, weeks, now: noon(D0) });
    assert.ok(r.items.length >= 2 && r.items.length <= 3, g.id + ' ' + r.items.length);
    assert.deepEqual(J(p), avant); assert.ok(Q.MONSTERS[r.mon] && r.mon !== 'voleur');
    assert.ok(!r.plan.steps.steps && !r.plan.steps.sleep && !r.plan.steps.weight);
    assert.equal(r.plan.weeks, weeks); assert.ok(r.items.every((i) => i.title && i.mini && i.days.length));
    // Bornes de sécurité : jamais plus que la variation maximale par semaine
    Object.entries(r.plan.steps).forEach(([id, s]) => { const S = LS.Plan.SPEC[id]; assert.ok(s.to >= S.lo && s.to <= S.hi); assert.ok(Math.abs(s.to - s.from) <= S.maxWeek(s.from) * weeks + S.step, id); });
  }
  assert.doesNotThrow(() => Q.propose({}, { goal: 'long' })); assert.doesNotThrow(() => Q.propose(null, {}));
});

test('« long » : les leviers les plus rentables, monstre du premier', () => {
  const r = Q.propose(prof({ smoke: 'current', cpd: 15 }), { goal: 'long', now: noon(D0) });
  assert.equal(r.items[0].varId, 'smoke'); assert.equal(r.mon, 'dragon');
});

test('départ : 3 jours, base du jour ignorée, objectif retiré ou réécrit respecté', () => {
  const p = prof(), r = Q.propose(p, { goal: 'move', weeks: 4, now: noon(D0) });
  tick(p, D0, 'm:p:mvpa'); r.items = r.items.filter((i) => i.varId !== 'nature'); r.items[1].title = 'Promener le chien'; r.items[1].edited = true;
  Q.start(p, r, noon(D0)); const b = bat(p, D0);
  assert.equal(b.days, 3); assert.equal(b.hp, b.max); assert.equal(b.max, Math.round(2 * 3 * 4 * B.T_FIRST));
  assert.deepEqual(J(Object.keys(p.game.plan.steps)), ['mvpa', 'steps']);
  assert.ok(Q.today(p, noon(D0)).main.some((i) => i.label === 'Promener le chien'));
  tick(p, D0, 'm:p:steps'); assert.equal(bat(p, D0).hp, b.max - 5, 'fait 4 + point faible 1');
});

test('dégâts : 1, 2, 4, point faible, hors plan (3 par jour au plus), décocher fait remonter', () => {
  assert.deepEqual([1, 2, 3].map((g) => Q.damageOf('brume', 'm:p:mvpa', g)), [1, 2, 5]);
  assert.deepEqual([1, 2, 3].map((g) => Q.damageOf('brume', 'm:p:nature', g)), [1, 2, 4]);
  assert.deepEqual([1, 2, 3].map((g) => Q.damageOf('brume', 'lv:fv', g)), [0, 0, 1]);
  assert.deepEqual([1, 2, 3].map((g) => Q.damageOf('voleur', 'lv:fv', g)), [1, 1, 1]);
  const p = go('move'), m = bat(p, D0).max;
  tick(p, D0, 'lv:a', 'lv:b', 'lv:c', 'lv:d', 'lv:e'); assert.equal(bat(p, D0).hp, m - 3);
  Q.setPart(p, D0, 'm:p:mvpa', 2, noon(D0)); assert.equal(bat(p, D0).hp, m - 5);
  tick(p, D0, 'm:p:mvpa'); assert.equal(bat(p, D0).hp, m - 8, 'le fait remplace la moitié');
  p.game.days[D0] = []; Q.setPart(p, D0, 'm:p:mvpa', 0, noon(D0)); assert.equal(bat(p, D0).hp, m);
});

test('combat trop long : reste ouvert, jour affiché plafonné ; changer le plan ne rend pas de vie', () => {
  const p = go('move'); tick(p, D0, 'm:p:mvpa'); for (const n of [4, 8, 12]) Q.setPart(p, D(n), 'm:p:steps', 1, noon(D(n)));
  const b = bat(p, D(12)); assert.equal(b.day, 3); assert.ok(b.late && !b.won); assert.equal(b.mon, 'brume'); assert.equal(b.hp, b.max - 8);
  Q.start(p, Q.propose(p, { goal: 'move', weeks: 8, now: noon(D(12)) }), noon(D(12)));
  assert.equal(bat(p, D(12)).hp, b.hp, 'même but ajusté : combat intact'); assert.equal(p.game.hunt.weeks, 8);
});

test('victoire : inscrite et payée une seule fois, même en décochant ; la suite repart à neuf', () => {
  const p = go('move'); finir(p, D0);
  const r = Q.settle(p, noon(D0)); assert.deepEqual([r.mon, r.first, r.badge, r.coins, r.next], ['brume', true, 'mon_brume', B.COINS_FIRST, 'golem']);
  assert.equal(Q.settle(p, noon(D0)), null); const c = p.game.wallet.coins, garde = p.game.days[D0];
  p.game.days[D0] = []; assert.equal(bat(p, D0).hp, 0); assert.equal(Q.settle(p, noon(D0)), null); p.game.days[D0] = garde;
  assert.equal(p.game.wallet.coins, c); assert.equal(Q.advance(p, noon(D0)).mon, 'golem'); assert.equal(Q.advance(p, noon(D0)), null);
  let b = bat(p, D0); assert.equal(b.hp, b.max); assert.equal(b.days, 7);
  p.game.days[D0] = []; assert.equal(bat(p, D0).hp, b.max); p.game.days[D0] = garde; assert.equal(bat(p, D0).hp, b.max, 'recocher ne paie pas deux fois');
  const suite = []; for (let i = 1; i < 4; i++) { finir(p, D(i)); suite.push(Q.settle(p, noon(D(i))).mon); Q.advance(p, noon(D(i))); }
  assert.deepEqual(suite, ['golem', 'rouille', 'brume']); assert.equal(p.game.hunt.beaten.brume.n, 2); assert.equal(p.game.hunt.hist[3].lvl, 2);
});

test('changement de but : ses missions seules partent, les monstres apaisés restent', () => {
  const p = go('social'); LS.missionsLogic.add(p, { id: 'm:perso', title: 'Arroser les plantes' });
  assert.equal(p.game.missions.custom.length, 3); finir(p, D0); Q.settle(p, noon(D0));
  Q.start(p, Q.propose(p, { goal: 'sleep', now: noon(D(1)) }), noon(D(1)));
  assert.ok(p.game.missions.custom.some((m) => m.id === 'm:perso')); assert.ok(!p.game.missions.custom.some((m) => /hunt-lien/.test(m.id)));
  assert.equal(p.game.hunt.beaten.ombre.n, 1); assert.equal(bat(p, D(1)).mon, 'hibou');
});

test('horloge reculée et fuseau : rien n\'est perdu ni compté deux fois', () => {
  const p = go('move'); tick(p, D0, 'm:p:mvpa'); tick(p, D(1), 'm:p:steps'); const h = bat(p, D(1)).hp;
  assert.equal(bat(p, D0).hp, h, 'jour « de demain » gardé');
  finir(p, D(1)); Q.settle(p, noon(D(1))); Q.advance(p, noon(D(1)));
  let b = bat(p, D0); assert.equal(b.hp, b.max); assert.equal(b.day, 1);
  Q.sync(p, noon(D0)); tick(p, D0, 'm:p:steps'); assert.equal(bat(p, D0).hp, b.max - 5, 'un nouveau geste compte');
  const tz = process.env.TZ;
  try { for (const z of ['Pacific/Kiritimati', 'America/Montreal', 'Pacific/Pago_Pago']) { process.env.TZ = z; assert.equal(Q.shift('2026-03-08', 1), '2026-03-09'); assert.equal(bat(p, D0).hp, b.max - 5); } } finally { if (tz == null) delete process.env.TZ; else process.env.TZ = tz; }
});

test('voleur de temps : après 5 jours vides, deux petits gestes, puis le combat reprend intact', () => {
  const p = go('move'); tick(p, D0, 'm:p:mvpa'); const h = bat(p, D0).hp;
  assert.equal(bat(p, D(5)).mon, 'brume'); assert.ok(bat(p, D(6)).comeback); assert.equal(Q.sync(p, noon(D(6))), 'comeback'); assert.equal(Q.sync(p, noon(D(6))), null);
  Q.setPart(p, D(6), 'm:p:mvpa', 1, noon(D(6))); assert.equal(bat(p, D(6)).hp, 1); assert.equal(Q.settle(p, noon(D(6))), null);
  Q.setPart(p, D(6), 'm:p:steps', 1, noon(D(6))); const r = Q.settle(p, noon(D(6))); assert.deepEqual([r.mon, r.next, r.coins], ['voleur', 'brume', B.COINS_THIEF]);
  Q.advance(p, noon(D(6))); const b = bat(p, D(6)); assert.deepEqual([b.mon, b.hp], ['brume', h]); assert.ok(b.day <= 2);
  tick(p, D(6), 'm:p:mvpa'); assert.equal(bat(p, D(6)).hp, h - 4, 'seul le progrès s\'ajoute');
});

test('voleur : ni pendant le Repos, ni pour des jours gelés ; un geste d\'hier reçu après coup le renvoie', () => {
  const p = go('move'); tick(p, D0, 'm:p:mvpa'); p.game.adv = { rest: { from: D(1), until: D(9) } };
  assert.equal(bat(p, D(8)).mon, 'brume'); assert.ok(bat(p, D(8)).resting); assert.equal(bat(p, D(12)).mon, 'brume'); assert.equal(bat(p, D(15)).mon, 'voleur');
  const q = go('move'); tick(q, D0, 'm:p:mvpa'); q.game.wallet = { frozenDays: { [D(1)]: true, [D(2)]: true } }; assert.equal(bat(q, D(7)).mon, 'brume'); assert.equal(bat(q, D(8)).mon, 'voleur');
  Q.sync(q, noon(D(8))); tick(q, D(7), 'm:p:steps'); assert.equal(bat(q, D(8)).mon, 'brume');
});

test('état abîmé : réparé, sans perdre les monstres apaisés', () => {
  const p = go('move'); p.game.hunt.beaten = { brume: { n: 2, first: D0, last: D0 }, pirate: { n: 1 } };
  for (const bad of [{ cur: 5 }, { cur: { mon: 'x' } }, { cur: { mon: 'brume', max: NaN, start: 'hier', base: [] } }, { hist: 'x', part: [], since: 3, paused: { mon: 'z' } }]) {
    const x = J(p); Object.assign(x.game.hunt, bad); const b = bat(x, D0); assert.ok(b.max > 0 && b.hp <= b.max, JSON.stringify(b)); Q.sync(x, noon(D0)); assert.deepEqual(J(Object.keys(x.game.hunt.beaten)), ['brume']);
  }
  for (const x of [null, {}, { game: {} }, { game: { hunt: [] } }, { game: { hunt: { goal: '__proto__' } } }]) { assert.equal(Q.battle(x, noon(D0)), null); assert.equal(Q.settle(x), null); assert.equal(Q.advance(x), null); assert.equal(Q.projection(x), null); assert.equal(Q.today(x).main.length, 0); }
});

test('projection : now ≤ pace ≤ kept, rien sous 5 jours, partiel compté en partie', () => {
  for (const g of Q.goals()) for (const v of [{}, { smoke: 'current', cpd: 4, alcohol: 14 }]) for (const rate of [0, 1, 2, 3]) {
    const p = go(g.id, v, {}, 8); let x = Q.projection(p, noon(D0)); assert.equal(x.le.pace, null); assert.ok(!x.enough);
    for (let i = 0; i < 10; i++) main(p, D(i)).forEach((k) => (rate === 3 ? tick(p, D(i), k) : rate && Q.setPart(p, D(i), k, rate, noon(D(i)))));
    x = Q.projection(p, noon(D(10)));
    for (const o of [x.le, x.hale]) { assert.ok(o.now <= o.kept, g.id); if (rate) assert.ok(o.pace >= o.now && o.pace <= o.kept, g.id); else assert.equal(o.pace, null); }
    if (rate) assert.ok(Math.abs(x.adherence - [0, 0.25, 0.5, 1][rate]) < 0.01, g.id + x.adherence);
    if (rate === 3 && v.smoke !== 'current') assert.ok(Math.abs(x.le.pace - x.le.kept) < 0.02, g.id);
  }
});

test('tabac : réduire sans arrêter n\'est pas chiffré, l\'arrêt jamais compté d\'avance ; variable exclue ignorée', () => {
  const p = go('smoke', { smoke: 'current', cpd: 20 }, { excluded: ['mvpa', 'meditation'] }, 2), x = Q.projection(p, noon(D0));
  assert.ok(p.game.plan.steps.smoke.to > 0); assert.equal(x.le.kept, x.le.now); assert.ok(x.quit.le > 1);
  const q = go('smoke', { smoke: 'current', cpd: 3 }, { excluded: ['mvpa', 'meditation'] }, 8); for (let i = 0; i < 8; i++) tick(q, D(i), 'm:p:smoke');
  const y = Q.projection(q, noon(D(8))); assert.ok(y.le.kept > y.le.now + 1); assert.equal(y.le.pace, y.le.now);
  const e = go('move'); e.excluded = ['mvpa']; assert.ok(!Q.projection(e, noon(D0)).per.some((i) => i.id === 'mvpa')); assert.ok(!Q.today(e, noon(D0)).main.some((i) => i.key === 'm:p:mvpa'));
});

test('récompenses : le boss s\'efface, un geste partiel tient la série', () => {
  const p = go('move'), R = LS.Rewards; Q.setPart(p, D0, 'm:p:mvpa', 1, noon(D0));
  assert.ok(R.isDayActive(p, D0)); assert.equal(R.streak(p, D0), 1); assert.equal(R.state(p, D0).boss, null); assert.equal(R.syncBoss(p, D0).boss, null); assert.doesNotThrow(() => R.sync(p, D0));
  assert.ok(R.state(prof(), D0).boss, 'sans chasse, l\'ancien boss reste');
});

test('profil exemple : chasse entamée, crédible, une seule fois', () => {
  for (let i = 0; i < 14; i++) {
    const p = prof({}, { example: true }); assert.ok(Q.seedExample(p, D(i))); assert.equal(Q.seedExample(p, D(i)), false);
    const b = bat(p, D(i)); assert.ok(b.hp > 0 && b.hp < b.max, i + ' ' + JSON.stringify(b)); assert.equal(b.mon, 'golem'); assert.ok(p.badges.mon_brume); assert.ok(Q.projection(p, D(i)).enough);
  }
  assert.equal(Q.seedExample(prof(), D0), false);
});

/* ---------- Équilibrage : 12 semaines simulées ---------- */
const rng = (s) => () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const PROFILS = {
  assidu: (r) => (r() < 0.92 ? 3 : r() < 0.6 ? 2 : 0),
  irregulier: (r) => { const x = r(); return x < 0.42 ? 3 : x < 0.58 ? 2 : 0; },
  retour: (r, j) => (j >= 21 && j < 42 ? 0 : r() < 0.8 ? 3 : 1),
  debutant: (r, j) => { const x = r(), k = Math.min(0.15, j * 0.002); return x < 0.3 + k ? 3 : x < 0.55 + k ? 2 : x < 0.8 + k ? 1 : 0; }
};
function simuler(nom, but, graine, plus = 0) {
  const p = prof(); Q.start(p, Q.propose(p, { goal: but, weeks: 8, now: noon(D0) }), noon(D0));
  const r = rng(graine), out = { gagnes: 0, premier: null, voleur: 0, durees: [] };
  for (let j = 0; j < 84; j++) {
    const d = D(j), n = noon(d); Q.sync(p, n);
    if (plus && r() < 0.8) tick(p, d, ...Array.from({ length: plus }, (_, i) => 'lv:x' + i)); // habitudes hors plan
    for (const k of main(p, d)) {
      const g = PROFILS[nom](r, j); if (!g) continue;
      if (p.game.hunt.cur.won) Q.advance(p, n);
      const avant = bat(p, d).hp; if (g === 3) tick(p, d, k); else Q.setPart(p, d, k, g, n);
      assert.ok(bat(p, d).hp <= avant, 'jamais de recul');
      const w = Q.settle(p, n); if (w) { if (w.mon === 'voleur') out.voleur++; else { out.gagnes++; if (out.premier == null) out.premier = j + 1; const h = p.game.hunt.hist.at(-1); out.durees.push(Math.round((noon(h.to) - noon(h.from)) / 864e5) + 1); } }
    }
  }
  out.adh = Q.adherence(p, noon(D(84))); return out;
}
test('équilibrage sur 12 semaines : assidu ~1 par semaine, irrégulier gagne aussi, premier combat en 3 à 5 jours', () => {
  const res = {}, moy = (l) => l.reduce((a, b) => a + b, 0) / l.length;
  for (const nom of Object.keys(PROFILS)) {
    const l = []; for (const g of Q.goals()) for (let s = 1; s <= 2; s++) l.push(simuler(nom, g.id, s * 97));
    const pr = l.map((x) => x.premier ?? 99).sort((a, b) => a - b);
    res[nom] = { monstres: +moy(l.map((x) => x.gagnes)).toFixed(1), min: Math.min(...l.map((x) => x.gagnes)), max: Math.max(...l.map((x) => x.gagnes)), premierMedian: pr[pr.length >> 1], premierP10: pr[Math.floor(pr.length * 0.1)], premierP90: pr[Math.floor(pr.length * 0.9)], duree: +moy(l.flatMap((x) => x.durees.slice(1))).toFixed(1), voleur: +moy(l.map((x) => x.voleur)).toFixed(1) };
  }
  const extra = moy([1, 2, 3, 4, 5, 6].map((s) => simuler('assidu', 'move', s, 5).gagnes));
  if (process.env.QUEST_TABLE) { console.table(res); console.log('assidu + 5 habitudes hors plan', extra); }
  assert.ok(extra <= 20, 'le hors plan ne vide pas le combat : ' + extra);
  assert.ok(res.assidu.monstres >= 11 && res.assidu.monstres <= 15, JSON.stringify(res.assidu));
  assert.ok(res.irregulier.monstres >= 7); assert.ok(res.irregulier.min >= 4);
  assert.ok(res.retour.voleur >= 1 && res.retour.monstres >= 6);
  assert.ok(res.debutant.premierP10 >= 3 && res.debutant.premierP90 <= 5 && res.debutant.monstres >= 6, JSON.stringify(res.debutant));
});

/* ---------- Pont : APP.quest avec les vraies bascules (habits.js, missions.js) ---------- */
function pont(opts = {}) {
  const st = { day: D0 }, ev = [], on = {}, app = {
    on: (n, f) => { (on[n] = on[n] || []).push(f); }, emit: (n, d) => { ev.push([n, d]); (on[n] || []).slice().forEach((f) => f(d)); },
    slot: () => {}, word: (k, fr) => fr, esc: String, store: { save: () => { st.saves = (st.saves || 0) + 1; } }, burst: () => {}, checkBadges: () => {}, toast: () => {}, levelOf: () => 1, rankIdx: () => 0,
    todayKey: (d) => (d ? Q.dk(d) : st.day), dailyQuests: () => [{ id: 'fv:0:0', lever: 'fv', text: '5 portions' }], active: () => st.prof,
    qDue: () => true, qDone: (q, d) => (q.log || {})[Q.dk(d)] >= 1, qStreak: () => 0, qTarget: () => 1, isExcluded: (p, id) => (p.excluded || []).includes(id),
    award: (p, id) => { p.badges[id] = p.badges[id] || '1'; }, addXP: (p, n, why) => { p.xp += n; app.emit('xp', { prof: p, n, why }); }
  };
  // Horloge du contexte figée au jour simulé (les bascules lisent new Date())
  const RD = Date; class FD extends RD { constructor(...a) { super(...(a.length ? a : [st.day + 'T12:00:00'])); } static now() { return new RD(st.day + 'T12:00:00').getTime(); } }
  const S = load(app, [...PURE, 'app/quest-app.js'], { Date: FD, document: undefined, location: {} });
  app.ctxFor = (p) => ({ p: S.engine.flat(p), lev: { list: [] } });
  app.rewards = { action: (p, k, key, xp, ok) => { const c = S.Rewards.actionCoin(p, k, key, ok ? S.Rewards.coinsForXp(xp) : 0, ok); app.emit('rewards', { prof: p, kind: ok ? 'earn' : 'revert', key, coins: c }); }, sync: () => {} };
  st.prof = prof({}, opts); if (!opts.example) app.quest.start(S.Quest.propose(st.prof, { goal: 'move', pace: 'normal' }));
  const wait = () => new Promise((r) => setTimeout(r, 5)), of = (n) => ev.filter((e) => e[0] === n).map((e) => e[1]);
  return { APP: app, S, st, ev, of, wait, p: st.prof, q: app.quest, clear: () => { ev.length = 0; } };
}
const el = {};

test('pont : un peu → à moitié → fait paie 25 %, 50 %, 100 % sans doublon ; retoucher annule', () => {
  const t = pont(), xp = t.q.today().main[0].xp, k = t.q.today().main[0].key, h0 = t.q.battle().hp; assert.equal(k, 'm:p:mvpa'); t.clear();
  t.q.mark(k, 1, el); assert.equal(t.p.xp, Math.round(xp * 0.25)); assert.equal(t.q.battle().hp, h0 - 1);
  t.q.mark(k, 2, el); assert.equal(t.p.xp, Math.round(xp * 0.5)); assert.equal(t.of('hunt-hit')[1].dmg, 1);
  t.q.mark(k, 3, el); assert.equal(t.p.xp, xp); assert.equal(t.q.today().main[0].grade, 3);
  const c = t.of('hunt-hit')[2]; assert.deepEqual([c.grade, c.dmg, c.weak, c.stat, c.before, c.after, c.mon, c.n, c.win], [3, 3, true, 'vigueur', h0 - 2, h0 - 5, 'brume', 1, false]); assert.equal(c.xp, xp - Math.round(xp * 0.5)); assert.ok(c.coins > 0);
  t.q.mark(k, 3, el); assert.equal(t.p.xp, 0); assert.equal(t.p.game.wallet.coins, 0); assert.equal(t.q.battle().hp, h0); assert.equal(t.of('hunt-hit').length, 3, 'annuler ne frappe pas');
  t.q.mark(k, 3, el); t.q.mark(k, 2, el); assert.equal(t.p.xp, Math.round(xp * 0.5)); assert.equal(t.q.battle().hp, h0 - 2); t.q.mark(k, 0); assert.equal(t.p.xp, 0);
  for (let i = 0; i < 6; i++) { t.q.mark(k, i % 3 + 1); t.q.mark('lv:fv', i % 4); } t.q.mark(k, 0); t.q.mark('lv:fv', 0); assert.equal(t.p.xp, 0);
  assert.equal(t.q.mark('inconnu', 3), false); assert.equal(t.q.mark(k, 7), false);
});

test('pont : widget — hier et aujourd\'hui, un seul coup groupé, jamais deux fois payé', async () => {
  const t = pont(), [a, b, c] = t.q.today().main.map((i) => i.key), h0 = t.q.battle().hp; t.st.day = D(1); await t.wait(); t.clear();
  assert.equal(await t.q.mark(a, 3, null, { day: D0, from: 'widget' }), true); await t.q.mark(b, 1, null, { day: D(1), from: 'widget' }); await t.q.mark(c, 3, null, { day: D(1), from: 'widget' });
  assert.equal(t.of('hunt-hit').length, 0); await t.wait();
  const hits = t.of('hunt-hit'); assert.equal(hits.length, 1); assert.deepEqual([hits[0].n, hits[0].dmg, hits[0].before], [3, 10, h0]); assert.equal(hits[0].xp, t.p.xp); assert.equal(hits[0].coins, t.p.game.wallet.coins);
  assert.ok(t.p.game.days[D0].includes(a)); assert.ok(!t.p.game.days[D(1)].includes(a)); assert.equal(t.p.game.hunt.part[D(1)][b], 1);
  const xp = t.p.xp; for (const [k, g, d] of [[a, 3, D0], [a, 1, D0], [c, 3, D(1)], [b, 1, D(1)], [a, 3, D(-1)], [a, 3, D(2)]]) assert.equal(t.q.mark(k, g, null, { day: d, from: 'widget' }), false);
  await t.wait(); assert.equal(t.p.xp, xp); assert.equal(t.of('hunt-hit').length, 1);
});

test('pont : points annoncés par le widget = dégâts du moteur', () => {
  const src = readApp('app/health.js'), m = /function widgetGoal\(item, hunt\) \{[\s\S]*?\n  \}/.exec(src); assert.ok(m);
  const wg = vm.runInNewContext('(' + m[0] + ')');
  for (const goal of ['move', 'stress', 'strength']) { const p = go(goal); for (const mon of [null, 'voleur']) { if (mon) p.game.hunt.cur = Object.assign(p.game.hunt.cur, { mon }); const b = bat(p, D0);
    Q.today(p, noon(D0)).main.forEach((i) => assert.deepEqual(J(wg(i, b).dmg), [0, 1, 2, 3].map((g) => Q.damageOf(b.mon, i.key, g)))); } }
});

test('pont : objectifs cochés ailleurs groupés, victoire annoncée et payée une fois, enchaînement', async () => {
  const t = pont(), ms = t.q.today().main; t.clear();
  ms.forEach((i) => t.APP.toggleMission(t.p, i.m, null, true)); await t.wait();
  let h = t.of('hunt-hit'); assert.equal(h.length, 1); assert.equal(h[0].n, 3); assert.equal(h[0].dmg, 14); assert.ok(h[0].xp > 0);
  t.st.day = D(1); await t.wait(); t.clear(); const c0 = t.p.game.wallet.coins;
  for (const i of ms.slice(0, 2)) t.q.mark(i.key, 3, el);
  const w = t.of('hunt-win'); assert.equal(w.length, 1); assert.equal(w[0].badge, 'mon_brume'); assert.ok(t.p.badges.mon_brume); assert.ok(t.of('hunt-hit').at(-1).win); assert.ok(t.p.game.wallet.coins >= c0 + 100);
  assert.ok(t.q.battle().won); const n = t.p.xp; t.q.mark(ms[1].key, 0); t.q.mark(ms[2].key, 3, el);
  assert.equal(t.of('hunt-win').length, 1); assert.equal(t.of('hunt-start').at(-1).mon, 'golem'); assert.equal(t.of('hunt-hit').at(-1).dmg, 4); assert.ok(t.p.xp <= n + 30);
  assert.equal(t.q.advance(), null, 'le suivant n\'est pas encore apaisé');
});

test('pont : retour après une absence, profil exemple, aucun profil', async () => {
  const t = pont(); t.q.mark('m:p:mvpa', 3, el); t.st.day = D(7); t.clear(); assert.equal(t.q.battle().mon, 'voleur'); await t.wait();
  assert.equal(t.of('hunt-start').length, 1); assert.ok(t.of('hunt-start')[0].comeback); t.q.battle(); await t.wait(); assert.equal(t.of('hunt-start').length, 1);
  t.q.mark('m:p:mvpa', 1, el); t.q.mark('m:p:steps', 1, el); assert.equal(t.of('hunt-win')[0].mon, 'voleur'); assert.equal(t.q.advance().mon, 'brume');
  const e = pont({ example: true }); const b = e.q.battle(); assert.ok(b.hp > 0 && b.hp < b.max); assert.equal(e.q.today().main.length, 3); assert.ok(e.q.projection().enough);
  e.st.prof = undefined; assert.equal(e.q.battle(), null); assert.equal(e.q.projection(), null); assert.equal(e.q.mark('x', 3), false); assert.equal(e.q.start({}), null);
});

/* ---------- Relecture critique ---------- */
test('ajuster le même but en plein deuxième monstre : combat, avancée du plan, titres et retraits gardés', () => {
  const p = go('move'); finir(p, D0); Q.settle(p, noon(D0)); Q.advance(p, noon(D0)); assert.equal(bat(p, D(1)).mon, 'golem');
  tick(p, D(1), 'm:p:mvpa'); const h = bat(p, D(1)).hp, debut = p.game.plan.start; p.game.plan.steps.mvpa.title = 'Danser'; delete p.game.plan.steps.nature;
  assert.equal(Q.replaces(p, 'move', noon(D(9))), null);
  const r = Q.propose(p, { goal: 'move', weeks: 8, keep: true, now: noon(D(9)) }); assert.deepEqual(J(r.items.map((i) => i.varId)), ['mvpa', 'steps']); assert.equal(r.items[0].title, 'Danser');
  p.game.plan.speed = 1.15; Q.start(p, r, noon(D(9))); const c = p.game.hunt.cur.mon === 'voleur' ? p.game.hunt.paused : p.game.hunt.cur;
  assert.equal(c.mon, 'golem'); assert.equal(p.game.plan.start, debut); assert.equal(p.game.plan.speed, 1.15); assert.equal(p.game.plan.weeks, 8); assert.equal(p.game.plan.steps.mvpa.title, 'Danser'); assert.equal(p.game.hunt.since, D0);
  Q.start(p, Q.propose(p, { goal: 'move', now: noon(D(1)) }), noon(D(1))); assert.ok(bat(p, D(1)).hp <= h, 'jamais de vie rendue');
});

test('remplacer un plan, un combat ou un gardien en cours : annoncé avant, rien pour une personne neuve', () => {
  assert.equal(Q.replaces(prof(), 'move', noon(D0)), null);
  const p = prof(); LS.Plan.save(p, LS.Plan.build({ goal: 'longevity', cats: ['activity', 'sleep', 'nutrition'], weeks: 8 }, p, noon(D0))); p.game.wallet = { boss: { week: D0, hp: 5, max: 9, won: false } };
  assert.deepEqual(J(Q.replaces(p, 'move', noon(D0))), { plan: true, fight: false, boss: true });
  const q = go('move'); tick(q, D0, 'm:p:mvpa'); assert.deepEqual(J(Q.replaces(q, 'sleep', noon(D0))), { plan: true, fight: true, boss: false });
  LS.Plan.save(q, LS.Plan.build({ goal: 'longevity', cats: ['activity', 'sleep', 'nutrition'], weeks: 8 }, q, noon(D0))); assert.ok(Q.replaces(q, 'move', noon(D0)).plan, 'plan élargi ailleurs : prévenir aussi');
});

test('décocher puis recocher après la victoire ne frappe pas le monstre suivant', () => {
  const p = go('move'); finir(p, D0); Q.settle(p, noon(D0)); const l = p.game.days[D0]; p.game.days[D0] = l.filter((k) => k !== 'm:p:mvpa');
  Q.advance(p, noon(D0)); p.game.days[D0] = l; const b = bat(p, D0); assert.equal(b.hp, b.max);
});

test('voleur apaisé puis objectif coché ailleurs : le geste compte pour le combat repris', () => {
  const p = go('move'); tick(p, D0, 'm:p:mvpa'); const h = bat(p, D0).hp; Q.sync(p, noon(D(6))); tick(p, D(6), 'lv:a', 'lv:b'); Q.settle(p, noon(D(6)));
  tick(p, D(6), 'm:p:steps'); Q.advance(p, noon(D(6)), ['m:p:steps']); assert.equal(bat(p, D(6)).hp, h - 5);
});

test('tabac : non précisé signalé ; précisé après coup, l\'arrêt est chiffré et « Ajuster » propose l\'objectif', () => {
  const p = go('smoke'); assert.ok(Q.projection(p, noon(D0)).unsaid); p.values.smoke = 'current'; p.values.cpd = 20;
  const x = Q.projection(p, noon(D0)); assert.ok(!x.unsaid && x.quit.hale > 1); assert.equal(Q.propose(p, { goal: 'smoke', keep: true, now: noon(D0) }).items[0].varId, 'smoke');
});

test('projection = moteur du simulateur aux mêmes valeurs, de 20 à 85 ans, fumeur et maladie cardiovasculaire', () => {
  for (const birth of ['2006-01-01', '1941-01-01']) for (const v of [{}, { smoke: 'current', cpd: 20, cvd_hist: true }]) for (const g of Q.goals()) {
    const p = go(g.id, v, { birth }, 8), x = Q.projection(p, noon(D0)), E = LS.engine, b = E.flat(p, p.values, noon(D0)), k = Object.assign({}, b);
    x.per.forEach((i) => { if (i.id !== 'smoke') k[i.id] = i.id === 'insomnia' ? Math.round(i.to) : i.to; else if (i.to <= 0) Object.assign(k, { smoke: 'former', quit_years: 0 }); });
    assert.ok(Math.abs(E.core(b).leTotal - x.le.now) < 0.011); assert.ok(Math.abs(E.core(k).haleTotal - x.hale.kept) < 0.011, g.id);
  }
});

test('pont : geste d\'hier par le widget rend le gel ; « exact » n\'annule jamais un objectif déjà fait', async () => {
  const t = pont(); t.st.day = D(1); t.S.Rewards.ensureWallet(t.p); t.p.game.wallet.frozenDays[D0] = true; t.p.game.wallet.freezes = 0;
  assert.equal(t.q.mark('m:p:mvpa', 3, null, { day: D0, from: 'widget' }), true); assert.equal(t.p.game.wallet.freezes, 1); assert.ok(!t.p.game.wallet.frozenDays[D0]); await t.wait();
  t.q.mark('m:p:steps', 3, null, { from: 'health' }); await t.wait(); assert.equal(t.q.mark('m:p:steps', 3, el, { exact: true }), false); assert.ok(t.p.game.days[D(1)].includes('m:p:steps'));
});

test('page Longévité : les valeurs exposées par la projection redonnent exactement ses chiffres', () => {
  for (const goal of ['move', 'sleep']) {
    const p = go(goal); if (!Q.battle(p, noon(D0))) continue;
    const at = noon(D(6)); for (let i = 0; i < 6; i++) tick(p, D(i), ...main(p, D(i)).map((x) => x.key));
    const a = Q.projection(p, at), b = Q.projection(p, at, { params: true });
    assert.equal(a.params, undefined, 'rien de plus sans la demande');
    for (const k of ['now', 'kept', 'pace']) { if (!b.params[k]) continue; const e = LS.engine.core(b.params[k]); if (k === 'now') assert.ok(Math.abs(e.leTotal - b.le.now) < 0.006); else assert.ok(b.le[k] - Math.max(e.leTotal, b.le.now) < (k === 'pace' ? 1 : 0.006) && b.le[k] >= b.le.now, goal + ' ' + k); }
  }
});
