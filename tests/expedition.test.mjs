// Tests de l'Expédition (codes, fusion, bornes, dates, récompense unique). Usage : node --test tests/expedition.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { loadLS, readApp, APP_JS } from './helpers/load.mjs';

const LS = loadLS(['sources.js', 'model.js', 'engine.js', 'rewards.js', 'adventure.js', 'app/expedition.js']);
const X = LS.expedLogic;
const at = (day, h = 20) => new Date(2026, 5, 10 + day, h, 0);
const key = (day) => '2026-06-' + (10 + day);
const profil = (name = 'Alex Tremblay') => ({ id: 'p-secret', name, email: 'a@b.ca', xp: 0, game: { days: {} } });
const check = (p, day, n) => { p.game.days[key(day)] = Array.from({ length: n }, (_, i) => 'm:x' + i); };
const spec = { id: 'a1b2c3', from: key(0), size: 3, g: 2, d: 1 };
const eff = (n, t = 6 * 1440) => ({ t, n });
const J = (v) => JSON.parse(JSON.stringify(v));

function groupe(size = 3, d = 1) {
  const a = profil(), r = X.create(a, { size, g: 0, d }, at(0, 9));
  assert.equal(r.ok, true);
  const others = Array.from({ length: size - 1 }, (_, i) => { const p = profil('Autre ' + i); assert.equal(X.join(p, 'Salut !\n' + r.code + '\nà bientôt', at(0, 10)).ok, true); return p; });
  return { all: [a, ...others], code: r.code };
}

test('code d\'expédition : aller-retour, message entier accepté', () => {
  const code = X.encodeExpedition(spec);
  assert.match(code, /^LX-[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}$/);
  assert.deepEqual(J(X.decodeExpedition(code).spec), spec);
  assert.equal(X.decodeExpedition('le message :\n  ' + code.toLowerCase() + '.').ok, true);
  for (const bad of [{ ...spec, size: 7 }, { ...spec, g: 6 }, { ...spec, d: 2 }, { ...spec, id: '<b>' }, { ...spec, from: '2026-13-01' }, null]) assert.equal(X.encodeExpedition(bad), null);
});

test('codes altérés refusés : tout caractère changé, tronqué, type échangé', () => {
  const x = X.encodeExpedition(spec), e = X.encodeEffort('a1b2c3', '0f0f', eff([1, 2, 3, 4, 5, 6, 7]));
  assert.match(e, /^LE-/);
  const body = (s) => s.slice(3).replace(/-/g, '');
  assert.equal(X.decodeEffort(body(e)).ok, true);
  const A = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  for (const [code, dec] of [[x, (s) => X.decodeExpedition('LX-' + s)], [e, (s) => X.decodeEffort(s)]]) {
    const b = body(code);
    for (let i = 0; i < b.length; i++) for (const c of A) if (c !== b[i]) assert.equal(dec(b.slice(0, i) + c + b.slice(i + 1)).ok, false, code + ' ' + i + c);
    assert.equal(dec(b.slice(0, -1)).ok, false);
  }
  for (const bad of [null, 42, {}, '', 'LX-', '<script>', e]) assert.equal(X.decodeExpedition(bad).ok, false);
});

test('aucune donnée personnelle dans les codes', () => {
  const { all, code } = groupe();
  check(all[0], 0, 4);
  X.setName(all[0], 'abcd', 'Marie-Claude');
  const c = X.effortCode(all[0], at(0));
  for (const s of [code, c]) assert.ok(!/ALEX|TREMBLAY|MARIE|SECRET|@/.test(s));
  // le code est entièrement décrit par les champs autorisés : réencoder donne exactement la même chaîne
  const d = X.decodeEffort(c.slice(3).replace(/-/g, ''));
  assert.equal(X.encodeEffort(d.id, d.me, d.effort), c);
  assert.deepEqual(Object.keys(d.effort).sort(), ['n', 't']);
});

test('bornes : 8 par jour, jours réels seulement, pas de doublon, rien dans le futur', () => {
  const p = profil(); X.create(p, { size: 2, g: 1, d: 1 }, at(0, 9));
  check(p, 0, 30);
  p.game.days[key(1)] = ['lv:steps', 'lv:steps', 'q:1'];
  p.quests = [{ id: '1', log: { [key(1)]: 1 } }, { id: '2', kind: 'count', target: 3, log: { [key(1)]: 2 } }, { id: '3', log: { [key(1)]: 1 } }];
  check(p, 3, 5); // demain par rapport à at(2)
  const v = X.view(p, at(2));
  assert.deepEqual([...v.mine.n], [8, 3, 0, 0, 0, 0, 0]);
  assert.equal(v.total, 11);
  assert.equal(X.encodeEffort(v.cur.id, v.cur.me, eff([10, 0, 0, 0, 0, 0, 0])), null);
  assert.equal(X.encodeEffort(v.cur.id, v.cur.me, eff([0, 0, 0, 0, 0, 0, 3], 100)), null, 'jour pas encore arrivé');
});

test('dates : 7 jours, hors fenêtre ignoré, rejoindre trop tard ou trop tôt, grâce puis échec doux', () => {
  const { all, code } = groupe(2);
  const [a] = all;
  check(a, -1, 8); check(a, 7, 8); check(a, 6, 2);
  assert.equal(X.view(a, at(9)).total, 2);
  assert.equal(X.view(a, at(0)).left, 6);
  assert.equal(X.view(a, at(6)).phase, 'active');
  assert.equal(X.view(a, at(7)).phase, 'last');
  assert.equal(X.settle(a, at(8)), null);
  assert.equal(X.join(profil(), code, at(7)).error, 'ended');
  assert.equal(X.join(profil(), code, at(-3)).error, 'future');
  assert.equal(X.settle(a, at(9)), 'lost');
  assert.equal(X.read(a).hist.length, 1);
  assert.equal(X.read(a).claimed.length, 0);
  assert.equal(X.create(a, { size: 1, g: 0, d: 0 }, at(9)).ok, true, 'on peut repartir');
});

test('fusion : tous les ordres, doublons et vieilles versions donnent le même résultat', () => {
  const { all } = groupe(4);
  const [a, b, c, d] = all;
  check(b, 0, 2); const b1 = X.effortCode(b, at(0));
  check(b, 0, 5); check(b, 1, 1); const b2 = X.effortCode(b, at(1));
  check(c, 0, 3); const c1 = X.effortCode(c, at(0));
  check(d, 1, 4); const d1 = X.effortCode(d, at(1));
  const codes = [b1, b2, c1, d1, b1];
  const perms = (l) => (l.length < 2 ? [l] : l.flatMap((x, i) => perms([...l.slice(0, i), ...l.slice(i + 1)]).map((r) => [x, ...r])));
  const results = new Set();
  for (const order of perms(codes)) {
    const p = J(a); order.forEach((s) => X.merge(p, 'msg ' + s));
    const q = J(a); X.merge(q, order.join(' et aussi\n'));
    assert.equal(JSON.stringify(p.game.exped), JSON.stringify(q.game.exped));
    results.add(JSON.stringify(p.game.exped));
  }
  assert.equal(results.size, 1);
  X.merge(a, b2); assert.equal(X.merge(a, b1).same, 1, 'une vieille version ne remplace pas la récente');
  assert.equal(X.view(a, at(1)).members.find((m) => m.key === X.read(b).cur.me).total, 6);
  // le plus récent gagne même s'il est plus petit (objectif décoché)
  check(b, 0, 1); assert.equal(X.merge(a, X.effortCode(b, at(1, 22))).updated, 1);
  assert.equal(X.view(a, at(1)).members.find((m) => m.key === X.read(b).cur.me).total, 2);
  assert.equal(X.merge(a, X.effortCode(a, at(1))).self, 1);
  assert.equal(X.merge(a, X.encodeEffort('000000', '1234', eff([1, 0, 0, 0, 0, 0, 0]))).other, 1);
  assert.equal(X.merge(a, 'bonjour, le reste - plus tard').found, 0);
});

test('codes en trop : seuls les meilleurs comptent, selon la taille du groupe', () => {
  const p = profil(); const r = X.create(p, { size: 2, g: 0, d: 1 }, at(0, 9)); const id = r.cur.id;
  const codes = [['1111', 2], ['2222', 7], ['3333', 4]].map(([m, n]) => X.encodeEffort(id, m, eff([n, 0, 0, 0, 0, 0, 0])));
  X.merge(p, codes.join(' '));
  assert.equal(X.view(p, at(0)).total, 7);
  assert.equal(X.view(p, at(0)).members.length, 2);
});

test('victoire à plusieurs, récompense une seule fois', () => {
  const { all, code } = groupe(3, 1);
  all.forEach((p) => { for (let i = 0; i < 7; i++) check(p, i, 3); });
  const [a, b, c] = all;
  assert.equal(X.settle(a, at(6)), null, 'seul, pas assez');
  X.merge(a, X.effortCode(b, at(6)) + '\n' + X.effortCode(c, at(6)));
  const xp = a.xp, bag = () => Object.values((a.game.adv && a.game.adv.bag) || {}).reduce((s, n) => s + n, 0);
  assert.equal(X.settle(a, at(6), () => 0.1), 'won');
  assert.equal(bag(), 1); assert.equal(a.xp, xp, 'jamais d\'XP');
  const coins = a.game.wallet.coins; assert.ok(coins > 0);
  assert.equal(X.settle(a, at(6)), null); assert.equal(X.revive(a, at(6)), null);
  X.leave(a);
  assert.equal(X.join(a, code, at(6)).error, 'done');
  assert.equal(bag(), 1); assert.equal(a.game.wallet.coins, coins);
  assert.equal(X.read(a).hist[0].won, true);
  X.merge(b, X.effortCode(c, at(6)));
  assert.equal(X.view(b, at(6)).phase, 'active', 'il manque le code de a');
});

test('un code en retard transforme l\'au revoir en victoire', () => {
  const { all } = groupe(2, 0);
  all.forEach((p) => { for (let i = 0; i < 7; i++) check(p, i, 2); });
  const [a, b] = all, late = X.effortCode(b, at(6));
  assert.equal(X.settle(a, at(12)), 'lost');
  X.merge(a, late);
  assert.equal(X.revive(a, at(12)), 'won');
  assert.equal(X.read(a).claimed.length, 1);
  assert.equal(X.read(a).hist.length, 1);
});

test('solo : impossible sans rien faire, atteignable avec environ 3 (normal) ou 2 (douce) par jour', () => {
  for (const [d, n] of [[1, 3], [0, 2]]) {
    const p = profil(); X.create(p, { size: 1, g: 5, d }, at(0, 9));
    assert.equal(X.view(p, at(6)).phase, 'active');
    for (let i = 0; i < 7; i++) check(p, i, n);
    assert.equal(X.view(p, at(6)).phase, 'reached');
  }
});

test('mode Repos : compté doucement, sans suffire à gagner', () => {
  const p = profil(); X.create(p, { size: 1, g: 0, d: 1 }, at(0, 9));
  assert.equal(LS.Adventure.setRest(p, key(6), at(0)), true);
  const v = X.view(p, at(6));
  assert.deepEqual([...v.mine.n], Array(7).fill(X.REST));
  assert.equal(v.members[0].total, 14);
  assert.equal(v.phase, 'active');
});

test('rejoindre : occupé, doublon, solo, code d\'effort ; quitter puis revenir garde le même numéro', () => {
  const { all, code } = groupe(2);
  const [a, b] = all, me = X.read(b).cur.me;
  assert.equal(X.join(b, code, at(1)).error, 'dup');
  assert.equal(X.create(b, { size: 2, g: 0, d: 0 }, at(1)).error, 'busy');
  assert.equal(X.join(profil(), X.effortCode(a, at(0)), at(0)).error, 'effort');
  assert.equal(X.join(profil(), X.encodeExpedition({ ...spec, size: 1 }), at(0)).error, 'solo');
  assert.equal(X.join(b, X.encodeExpedition(spec), at(1)).error, 'busy');
  X.leave(b); assert.equal(X.join(b, code, at(1)).ok, true); assert.equal(X.read(b).cur.me, me);
});

test('profil abîmé ou importé : rien ne casse, tout est nettoyé', () => {
  for (const exped of [null, 5, 'x', [], { cur: { id: '<b>' }, hist: [null, {}], claimed: [1], ids: { x: 1 } }, { cur: { ...spec, me: 'abcd', others: { zz: 1, '1111': { t: 0, n: [99] } }, names: { '1111': 7 }, item: '<img>' } }]) {
    const p = { game: { exped } };
    const r = X.read(p); assert.ok(Array.isArray(r.hist));
    if (r.cur) { assert.deepEqual(J(r.cur.others), {}); assert.equal(r.cur.item, null); assert.ok(X.view(p, at(0))); }
  }
  assert.equal(X.view({}, at(0)), null);
  assert.equal(X.create(null, { size: 1, g: 0, d: 0 }).ok, false);
});

test('source : surnoms échappés, aucune évaluation ; anglais sans clé vide ni redéfinition', () => {
  const src = readApp('app/expedition.js');
  assert.ok(!/\beval\s*\(|new Function|document\.write/.test(src));
  // surnoms et compagnons : toujours échappés
  assert.ok(!/\$\{(name|m\.buddy|v\.cur\.names\[[^\]]*\][^}]{0,8})\}/.test(src));
  assert.ok(src.includes('${esc(name)}') && src.includes('${esc(m.buddy)}') && src.includes("esc(v.cur.names[m.key] || '')") && src.includes('${esc(text)}'));
  const files = readdirSync(APP_JS + '/i18n').filter((f) => f !== 'en-expedition.js').map((f) => 'i18n/' + f);
  const base = loadLS(['i18n-en.js', ...files]).I18N_EN, mine = loadLS(['i18n/en-expedition.js']).I18N_EN;
  for (const [k, v] of Object.entries(mine)) { assert.ok(v.trim()); assert.ok(base[k] == null, 'clé redéfinie : ' + k); }
  for (const g of X.GUARDIANS) for (const s of [g.name, g.line, g.win, ...g.story]) assert.ok(mine[s] || base[s], 'sans anglais : ' + s);
});

test('identifiants importés d\'un mauvais type : écartés, le code d\'effort ne plante pas', () => {
  const p = profil(); p.game.exped = { cur: { ...spec, me: ['abcd'] }, ids: { a1b2c3: ['abcd'] } };
  assert.equal(X.read(p).cur, null); assert.deepEqual(J(X.read(p).ids), {});
  assert.equal(X.effortCode(p, at(0)), null);
});

test('écran : focus gardé dans la feuille, double toucher sans quitter, gardiens en images peintes', () => {
  const src = readApp('app/expedition.js');
  assert.match(src, /if \(had && !box\.contains\(document\.activeElement\)\)/);
  assert.match(src, /if \(Date\.now\(\) - state\.sure < 700\) return;/);
  assert.doesNotMatch(src, /getContext|<canvas/);
  for (const g of X.GUARDIANS) for (const f of [`mon-${g.mon}-scene`, g.mon === 'brume' ? 'adv-paix' : `mon-${g.mon}-defaite`]) assert.ok(existsSync(APP_JS + '/../assets/film/' + f + '.webp'), f);
});

test('code d\'effort daté du futur : refusé, ne gagne pas d\'avance et ne bloque pas les vrais codes', () => {
  const { all } = groupe(2, 0), [a, b] = all, me = X.read(b).cur.me, id = X.read(a).cur.id;
  const r = X.merge(a, X.encodeEffort(id, me, eff([8, 8, 8, 8, 8, 8, 8], 65535)), at(0));
  assert.equal(r.added, 0); assert.equal(r.bad, 1);
  assert.equal(X.view(a, at(0)).phase, 'active');
  check(b, 0, 3);
  assert.equal(X.merge(a, X.effortCode(b, at(0)), at(0)).added, 1);
  // un proche dans un fuseau en avance d'un jour reste accepté
  assert.equal(X.merge(a, X.effortCode(b, at(1, 19)), at(0)).updated, 1);
});
