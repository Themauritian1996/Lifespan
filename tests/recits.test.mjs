// La Chronique et le Maître du jeu : règles pures et demandes à l'IA. node --test tests/recits.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readApp } from './helpers/load.mjs';

const ctx = { console, setTimeout, clearTimeout, AbortController, navigator: { language: 'fr', onLine: true } };
ctx.window = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of ['sources.js', 'model.js', 'engine.js', 'ai.js', 'rewards.js', 'adventure-data.js', 'adventure.js', 'app/spirits.js', 'app/chronique.js', 'app/maitre.js']) vm.runInContext(readApp(f), ctx, { filename: f });
const { Chronique: C, Maitre: M, AI, Adventure: A } = ctx.LS;
const J = (x) => JSON.parse(JSON.stringify(x));
const NOW = new Date('2026-12-22T12:00:00'), W = '2026-12-14';
const words = (e) => e.paras.join(' ').split(/\s+/).length;
const prof = () => ({ id: 'p1', name: 'Alice Dupont', email: 'a@example.com', birth: '1985-03-10', sex: 'F', xp: 600, notes: 'diabète secret',
  values: { weight: 91.5, sbp: 151, steps: 5000 }, quests: [], game: { days: { '2026-12-14': ['lv:steps', 'lv:social'], '2026-12-16': ['lv:steps'] } } });
const rng = (x) => () => x;

test('profil vide ou abîmé : rien ne casse, pas d\'épisode avant d\'avoir joué', () => {
  for (const p of [{}, { game: null }, { game: { chron: 'x', gm: 7 } }, { game: { chron: { eps: [null, 3, { w: 'abc' }, { w: '2026-12-15' }] }, gm: { q: { day: 'x' }, done: { die: 99 }, hist: [null] } } }]) {
    assert.equal(C.pending(p, NOW), null);
    assert.equal(C.read(p).eps.length, 0);
    assert.equal(M.today(p, NOW).done, null);
  }
  const p = { game: { chron: { eps: [{ w: W, by: 'ai', title: '<b>x</b>', paras: 7, f: { meta: '__proto__', items: ['constructor'], st: 'x' } }] } } };
  const e = C.read(p).eps[0];
  assert.equal(e.by, 'app');
  assert.ok(C.story(e, 'fr').title);
});

test('récit : déterministe, borné, varié, sans mot interdit, en français et en anglais', () => {
  const p = prof();
  assert.equal(C.pending(p, NOW), W);
  assert.deepEqual(J(C.compose(C.facts(p, W), W, 'fr')), J(C.compose(C.facts(p, W), W, 'fr')));
  const stats = [...C.STATS, null];
  for (const meta of A.METAS) for (const s of stats) for (const extra of [{}, { rest: true }, { boss: true, steps: 3, days: 6, items: ['s_plu'], spirit: 'brise', quests: 2 }]) {
    const f = { meta, r: 2, st: s ? { [s]: 4 } : {}, ...extra };
    let prev = null;
    for (let k = 0; k < 4; k++) {
      const w = C.shift(W, 7 * k);
      for (const lang of ['fr', 'en']) {
        const e = C.compose(f, w, lang), n = words(e);
        assert.ok(n >= 85 && n <= 200, `${meta} ${s} ${lang} ${n} mots`);
        assert.ok(!AI.storyBanned(e.title + ' ' + e.paras.join(' ')), e.paras.join(' '));
      }
      const t = C.compose(f, w, 'fr').paras.join(' ');
      assert.notEqual(t, prev); prev = t;
    }
  }
});

test('album : un épisode par semaine, 26 gardés', () => {
  const p = prof();
  C.add(p, W); C.add(p, W);
  assert.equal(C.read(p).eps.length, 1);
  assert.equal(C.pending(p, NOW), null);
  for (let k = 1; k <= 40; k++) C.add(p, C.shift(W, -7 * k));
  assert.equal(C.read(p).eps.length, 26);
  assert.equal(C.read(p).eps.at(-1).w, W);
});

test('demandes à l\'IA : aucune donnée de santé ni nom', () => {
  const p = prof();
  const sent = JSON.stringify([C.aiData(p, W), M.aiData(p, 'Alice cherche un phare', NOW)]);
  assert.doesNotMatch(sent, /Alice|Dupont|example\.com|1985|91\.5|151|diab|weight|sbp/i);
  assert.match(sent, /phare/);
  assert.equal(M.aiData(p, 'mon poids et mes pilules', NOW).idea, '');
  for (const kind of ['chronique', 'maitre']) {
    assert.match(AI.buildPrompt(kind, {}, { lang: 'en' }).system, /English/);
    assert.match(AI.buildPrompt(kind, {}, {}).system, /français/);
  }
});

const story = (o) => JSON.stringify({ title: 'Titre', text: 'Un mot doux sur la route. '.repeat(20), ...o });
const choice = (o) => ({ label: 'Regarder', stat: 'calme', dc: 11, win: 'Bien.', fail: 'Tant pis.', ...o });
const quest = (o) => JSON.stringify({ title: 'Phare', text: 'Un phare dort.', choices: [choice(), choice({ stat: 'lien' })], ...o });

test('réponses de l\'IA malformées : refusées', () => {
  for (const t of ['', 'bonjour', '[]', '{}', story({ extra: 1 }), story({ text: 'trop court' }), story({ text: 'mot '.repeat(400) }), story({ text: 'Perds du poids vite. '.repeat(20) }), story({ title: 4 })]) assert.equal(AI.parseStory(t), null, t.slice(0, 50));
  assert.ok(AI.parseStory('```json\n' + story() + '\n```'));
  assert.ok(!/[<>]/.test(JSON.stringify(AI.parseStory(story({ title: '<img src=x onerror=1>Ok' })))));
  for (const t of ['', '{}', quest({ choices: [] }), quest({ choices: [choice()] }), quest({ choices: [choice(), choice({ stat: 'xp' })] }), quest({ choices: [choice(), choice({ dc: 40 })] }),
    quest({ choices: [choice(), choice({ xp: 50 })] }), quest({ choices: [choice(), null] }), quest({ text: 'Prends ta dose.' }), quest({ title: 'x'.repeat(200) })]) assert.equal(AI.parseQuest(t), null, t.slice(0, 60));
  assert.equal(AI.parseQuest(quest()).choices.length, 2);
});

test('Maître du jeu : une quête par jour, une action, un trésor, jamais d\'XP', () => {
  const p = prof();
  const q = M.start(p, NOW);
  assert.deepEqual(J(M.start(p, NOW, AI.parseQuest(quest()), 'fr')), J(q));
  const before = A.state(p, NOW).actions;
  const r = M.play(p, 0, rng(0.9), NOW);
  assert.ok(r.ok && r.item);
  assert.equal(p.xp, 600);
  assert.equal(A.state(p, NOW).actions, before - 1);
  assert.equal(M.play(p, 1, rng(0.9), NOW).reason, 'done');
  assert.equal(A.state(p, NOW).actions, before - 1);
  assert.ok(!M.today(p, new Date('2026-12-23T12:00:00')).done);
  const none = { ...prof(), game: {} };
  A.clean(none, NOW).spent = 99;
  M.start(none, NOW);
  assert.equal(M.play(none, 0, rng(0.5), NOW).reason, 'actions');
});

test('banque : au moins 25 quêtes, 5 univers, complètes en FR et EN', () => {
  assert.ok(M.BANK.length >= 25);
  for (const m of A.METAS) assert.ok(M.BANK.filter((q) => q.meta === m).length >= 4);
  for (const q of M.BANK) for (const lang of ['fr', 'en']) {
    assert.ok(AI.parseQuest(JSON.stringify(q[lang])), lang + ' ' + q[lang].title);
  }
});

test('horloge reculée puis remise : la quête d\'un jour déjà joué ne se rejoue pas', () => {
  const p = prof(), day = (n) => new Date('2026-12-' + n + 'T12:00:00');
  M.start(p, day(22)); assert.equal(M.play(p, 0, rng(0.9), day(22)).ok, true);
  M.start(p, day(21)); assert.equal(M.play(p, 0, rng(0.9), day(21)).ok, true);
  assert.ok(M.today(p, day(22)).done, 'le 22 reste joué');
  assert.equal(M.start(p, day(22)), null);
  const bag = JSON.stringify(p.game.adv.bag), xp = p.xp;
  assert.equal(M.play(p, 0, rng(0.9), day(22)).reason, 'done');
  assert.equal(JSON.stringify(p.game.adv.bag), bag); assert.equal(p.xp, xp);
  assert.ok(M.start(p, day(23)), 'le lendemain, une nouvelle quête');
});

test('épisode importé d\'une date absurde : écarté, l\'album reste lisible', () => {
  const p = { game: { chron: { eps: [{ w: '1950-01-02', f: {} }, { w: W, f: {} }] } } };
  const eps = C.read(p).eps;
  for (const e of eps) for (const l of ['fr', 'en']) assert.ok(C.story(e, l).title);
  assert.deepEqual(eps.map((e) => e.w), [W]);
});

test('écrans : l\'idée d\'un profil n\'est pas montrée à un autre ; la feuille prend le focus', () => {
  const gm = readApp('app/maitre.js'), ch = readApp('app/chronique.js');
  assert.match(gm, /if \(ideaOf !== prof\.id\) \{ idea = ''; ideaOf = prof\.id; \}/);
  for (const s of [gm, ch]) assert.match(s, /if \(!back\.contains\(document\.activeElement\)\)[^\n]*h\.focus\(/);
});

test('Le camp : la tuile garde son bouton quand la carte se rafraîchit (retour du focus)', () => {
  // Faux DOM : seuls les boutons data-camp comptent
  const node = () => { let html = '', tiles = []; return { set innerHTML(v) { html = v; tiles = [...v.matchAll(/data-camp="(\w+)">(.*?)<\/button>/g)].map((m) => ({ dataset: { camp: m[1] }, innerHTML: m[2] })); }, get innerHTML() { return html; }, querySelectorAll: () => tiles, addEventListener() {} }; };
  const el = node(), on = {}; let slot, badge = 'a';
  const c = { console, document: { createElement: node, querySelectorAll: () => [el] } }; c.window = c;
  c.LS = { app: { slot: (n, f) => { slot = f; }, on: (n, f) => { on[n] = f; }, esc: String, active: () => ({}) } };
  vm.createContext(c); vm.runInContext(readApp('app/camp.js'), c);
  c.LS.app.camp.add({ id: 'x', title: 'X', sub: () => '', badge: () => badge, open() {} });
  slot(el, {}); const before = el.querySelectorAll()[0];
  badge = 'b'; on.camp();
  assert.equal(el.querySelectorAll()[0], before);
  assert.match(before.innerHTML, />b</);
});
