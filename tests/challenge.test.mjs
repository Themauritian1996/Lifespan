// Tests de la logique pure des défis entre amis (S1). Usage : node --test tests/challenge.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLS } from './helpers/load.mjs';

const LS = loadLS(['sources.js', 'model.js', 'engine.js', 'app/challenge.js']);
const C = LS.challengeLogic;
const NOW = new Date(2026, 5, 10, 9, 0);
const spec = { kind: 'habit', cat: 'activity', days: 14, goal: 10, id: 'a1b2c3' };
const profil = () => ({ id: 'p', game: { days: {} } });

test('le module s\'expose sans application', () => {
  assert.ok(C && typeof C.encodeChallenge === 'function');
  assert.deepEqual([...C.DURATIONS], [7, 14, 30]);
  assert.equal(C.MAX_ACTIVE, 5);
});

test('code de défi : aller-retour exact et format court', () => {
  const code = C.encodeChallenge(spec);
  assert.match(code, /^LS-[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}$/);
  assert.deepEqual({ ...C.decodeChallenge(code).spec }, spec);
  // tolérant à la casse, aux espaces et aux tirets, pas au reste
  assert.equal(C.decodeChallenge(' ' + code.toLowerCase().replace(/-/g, ' ') + ' ').ok, true);
  for (const kind of C.KINDS) for (const cat of C.CATS) for (const days of C.DURATIONS) for (const goal of [1, days]) {
    const s = { kind, cat, days, goal, id: '00ff7a' };
    assert.deepEqual({ ...C.decodeChallenge(C.encodeChallenge(s)).spec }, s);
  }
});

test('le code ne contient aucune donnée personnelle (ni nom, ni date)', () => {
  const code = C.encodeChallenge(spec);
  assert.ok(code.length <= 20);
  assert.equal(C.encodeChallenge({ ...spec, name: 'Alice' }), code);
});

test('codes corrompus : un caractère changé est toujours détecté', () => {
  const code = C.encodeChallenge(spec), body = code.slice(3).replace(/-/g, '');
  const AL = C.ALPHA;
  let n = 0;
  for (let i = 0; i < body.length; i++) for (const ch of AL) {
    if (ch === body[i]) continue;
    const bad = 'LS' + body.slice(0, i) + ch + body.slice(i + 1);
    assert.equal(C.decodeChallenge(bad).ok, false, bad);
    n++;
  }
  assert.ok(n > 400);
  assert.equal(C.decodeChallenge(code.slice(0, -1)).ok, false, 'tronqué');
  assert.equal(C.decodeChallenge(code + 'A').ok, false, 'trop long');
  assert.equal(C.decodeChallenge('').ok, false);
});

test('codes piégés ou hors format rejetés sans exception', () => {
  const pieges = [
    '<script>alert(1)</script>', 'LS-<img src=x onerror=alert(1)>', '"><svg onload=1>', '__proto__', 'constructor', 'LS-__proto__',
    'LS-' + 'A'.repeat(500), '0'.repeat(5000), 'javascript:alert(1)', '${7*7}', '{{constructor.constructor("x")()}}', 'LS-🙂🙂🙂🙂🙂-🙂🙂🙂🙂🙂',
    'LS-ÀÉÎÕÜ-ÀÉÎÕÜ-ÀÉÎÕÜ', 'LR-' + C.encodeChallenge(spec).slice(3), '\u0000LS-00000-00000-00000', 'LS-UUUUU-UUUUU-UUUUU'
  ];
  for (const p of pieges) assert.equal(C.decodeChallenge(p).ok, false, p);
  for (const bad of [null, undefined, 42, {}, [], () => 1, { toString() { return 'LS-00000-00000-00000'; } }]) assert.equal(C.decodeChallenge(bad).ok, false);
  assert.equal(C.encodeChallenge({ ...spec, days: 99 }), null);
  assert.equal(C.encodeChallenge({ ...spec, goal: 15 }), null, 'objectif > durée');
  assert.equal(C.encodeChallenge({ ...spec, kind: '__proto__' }), null);
  assert.equal(C.encodeChallenge({ ...spec, id: '<b>' }), null);
  assert.equal(C.encodeChallenge(null), null);
});

test('créer, rejoindre dans un second profil, doublon et plafond de 5 actifs', () => {
  const a = profil(), b = profil();
  const r = C.create(a, { kind: 'mission', cat: 'sleep', days: 7, goal: 5 }, NOW);
  assert.equal(r.ok, true);
  assert.equal(a.game.challenges.length, 1);
  assert.equal(a.game.challenges[0].from, '2026-06-10');
  const j = C.join(b, r.code, NOW);
  assert.equal(j.ok, true);
  assert.equal(b.game.challenges[0].id, a.game.challenges[0].id);
  assert.equal(C.join(b, r.code, NOW).error, 'dup');
  assert.equal(C.join(b, 'LS-00000-00000-00001', NOW).ok, false);
  const c = profil();
  for (let i = 0; i < 5; i++) assert.equal(C.create(c, { kind: 'habit', cat: 'alcohol', days: 30, goal: 20 }, NOW).ok, true);
  assert.equal(C.create(c, { kind: 'habit', cat: 'alcohol', days: 30, goal: 20 }, NOW).error, 'max');
  assert.equal(C.join(c, C.encodeChallenge(spec), NOW).error, 'max');
  assert.equal(C.create(c, { kind: 'x', cat: 'alcohol', days: 30, goal: 20 }, NOW).error, 'value');
  assert.equal(C.create(c, { kind: 'habit', cat: 'alcohol', days: 30, goal: 0 }, NOW).error, 'value');
  // un défi terminé libère une place
  assert.equal(C.create(c, { kind: 'habit', cat: 'alcohol', days: 7, goal: 7 }, new Date(2026, 6, 20)).ok, true);
  assert.equal(C.remove(c, c.game.challenges[0].id), true);
});

test('un profil sans « game » ou abîmé ne casse rien', () => {
  const p = { id: 'x' };
  assert.equal(C.create(p, { kind: 'habit', cat: 'sleep', days: 7, goal: 3 }, NOW).ok, true);
  assert.deepEqual(C.listOf({ game: { challenges: [null, 5, 'x', { id: '<b>' }, { ...spec, from: 'hier' }, { ...spec, from: '2026-06-10' }, { ...spec, from: '2026-06-10' }] } }).length, 1);
  assert.equal(C.listOf(null).length, 0);
  assert.equal(C.create(null, { kind: 'habit', cat: 'sleep', days: 7, goal: 3 }, NOW).ok, false);
});

test('progression : habitudes (lv:) ou missions (m:p:/m:g:) du bon domaine, jours dans la fenêtre seulement', () => {
  const p = profil();
  const r = C.create(p, { kind: 'habit', cat: 'activity', days: 7, goal: 3 }, NOW);
  const m = C.create(p, { kind: 'mission', cat: 'activity', days: 7, goal: 2 }, NOW, () => 0.5);
  const d = p.game.days;
  d['2026-06-09'] = ['lv:steps'];               // avant le début : ignoré
  d['2026-06-10'] = ['lv:steps', 'm:p:mvpa'];
  d['2026-06-11'] = ['lv:alcohol', 'q:x'];      // autre domaine
  d['2026-06-12'] = ['lv:mvpa'];
  d['2026-06-13'] = ['m:g:sitting', 'm:p:../x'];
  const at = (day) => new Date(2026, 5, day, 20);
  const ph = C.progress(p, r.ch, at(13));
  assert.equal(ph.done, 2); assert.equal(ph.elapsed, 4); assert.equal(ph.left, 3); assert.equal(ph.state, 'active');
  const pm = C.progress(p, m.ch, at(13));
  assert.equal(pm.done, 2); assert.equal(pm.state, 'won');
  d['2026-06-14'] = ['lv:strength'];
  assert.equal(C.progress(p, r.ch, at(14)).state, 'won');
  assert.equal(C.progress(p, r.ch, new Date(2026, 5, 9)).elapsed, 0);
  const fin = C.progress(profil(), r.ch, at(30));
  assert.equal(fin.state, 'ended'); assert.equal(fin.left, 0);
});

test('code de résultat : aller-retour, comparaison, mauvais défi, corruption', () => {
  const p = profil(), q = profil();
  const r = C.create(p, { kind: 'habit', cat: 'sleep', days: 7, goal: 4 }, NOW);
  C.join(q, r.code, NOW);
  p.game.days['2026-06-10'] = ['lv:sleep']; p.game.days['2026-06-11'] = ['lv:sleep']; p.game.days['2026-06-12'] = ['lv:insomnia'];
  q.game.days['2026-06-10'] = ['lv:sleep'];
  const day = new Date(2026, 5, 13);
  const pp = C.progress(p, p.game.challenges[0], day), pq = C.progress(q, q.game.challenges[0], day);
  assert.equal(pp.done, 3); assert.equal(pq.done, 1);
  const code = C.resultCode(p.game.challenges[0], pp);
  assert.match(code, /^LR-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
  const rd = C.readResult(code);
  assert.equal(rd.ok, true); assert.equal(rd.done, 3); assert.equal(rd.days, 7); assert.equal(rd.id, r.ch.id);
  const cmp = C.compare(q.game.challenges[0], pq, code);
  assert.equal(cmp.ok, true); assert.equal(cmp.result, 'behind'); assert.equal(cmp.diff, -2);
  assert.equal(C.compare(p.game.challenges[0], pp, code).result, 'tie');
  const autre = C.create(profil(), { kind: 'habit', cat: 'sleep', days: 7, goal: 4 }, NOW);
  assert.equal(C.compare(autre.ch, { done: 0 }, code).error, 'other');
  const corrompu = code.slice(0, 5) + (code[5] === 'A' ? 'B' : 'A') + code.slice(6);
  assert.equal(C.readResult(corrompu).ok, false);
  assert.equal(C.readResult(r.code).ok, false, 'un code de défi n\'est pas un résultat');
  assert.equal(C.decodeChallenge(code).ok, false, 'un résultat n\'est pas un défi');
  assert.equal(C.readResult('<script>').ok, false);
  assert.equal(C.compare(p.game.challenges[0], pp, '<b>x</b>').ok, false);
});

test('interface : texte dynamique échappé, aucune évaluation, pas d\'innerHTML sur la saisie', () => {
  const src = readFileSync(new URL('../app/js/app/challenge.js', import.meta.url), 'utf8');
  assert.ok(!/\beval\s*\(|new Function|document\.write/.test(src));
  // chaque valeur injectée dans un gabarit passe par esc() ou est un nombre entier / une constante interne
  const unsafe = [...src.matchAll(/\$\{([^}]+)\}/g)].map((m) => m[1]).filter((e) => /code|value|\.value|name|msg|title/i.test(e) && !/esc\(|t\(|shown\.kind ===|ch\.(goal|days)|pr\.|pct|r\.(mine|theirs|days)/.test(e));
  assert.deepEqual(unsafe, []);
});
