// Tests de la partie pure de l'IA facultative (LS.AI, section C). Usage : node --test tests/ai.test.mjs
// Aucune clé réelle, aucun appel réseau : fetch est simulé.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readApp } from './helpers/load.mjs';

function boot(extra = {}) {
  const store = {};
  const ctx = Object.assign({
    console, setTimeout, clearTimeout, AbortController,
    navigator: { language: 'fr', onLine: true },
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } }
  }, extra);
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['sources.js', 'model.js', 'engine.js', 'ai.js']) vm.runInContext(readApp(f), ctx, { filename: f });
  return { LS: ctx.LS, store, ctx };
}
const { LS, store } = boot();
const AI = LS.AI;
const J = (x) => JSON.parse(JSON.stringify(x));
const KEY = 'sk-test-0123456789abcdef';
const res = (status, body) => ({ status, json: async () => body });

const prof = () => ({
  id: 'p-secret-id-42', name: 'Alice Dupont', email: 'alice@example.com', uid: 'uid-xyz', birth: '1985-03-10', sex: 'F', country: 'FR',
  values: Object.assign({}, LS.defaultValues(), { mvpa: 60, smoke: 'current' }), notes: 'note privée',
  excluded: ['ldl'], goal: { targets: { mvpa: 300, smoke: 'former', ldl: 1 } }, game: { days: {} }
});
const dataOf = (p = prof()) => {
  const flat = LS.engine.flat(p);
  return AI.buildData({ prof: p, ev: LS.engine.evaluate(flat), lev: LS.engine.levers(flat), missions: [{ id: 'a:1', title: 'Marcher', amount: 30, unit: 'min', days: [0, 2, 4], xp: 15, from: 'ai' }], week: { planned: 10, done: 7 }, now: new Date('2026-06-10T12:00:00') });
};

test('expose l\'API pure', () => {
  for (const k of ['buildData', 'buildPrompt', 'buildRequest', 'buildTestRequest', 'parseResponse', 'parseMissions', 'ask', 'testKey', 'blocks', 'load', 'save']) assert.equal(typeof AI[k], 'function', k);
  assert.deepEqual(J(AI.PROVIDER_IDS), ['anthropic', 'google']);
});

test('données envoyées : liste blanche, aucune donnée personnelle', () => {
  const d = dataOf(), s = JSON.stringify(d);
  for (const bad of ['Alice', 'Dupont', 'alice@example.com', 'p-secret-id-42', 'uid-xyz', '1985', 'note privée']) assert.ok(!s.includes(bad), 'fuite : ' + bad);
  assert.deepEqual(Object.keys(d).sort(), ['age', 'country', 'excluded', 'goals', 'levers', 'missions', 'ownMissions', 'results', 'sex', 'values', 'week']);
  assert.ok(Number.isInteger(d.age) && d.age >= 40 && d.age <= 42);
  assert.equal(d.sex, 'F'); assert.equal(d.country, 'FR');
  assert.deepEqual(J(d.week), { missionsPlanned: 10, missionsDone: 7, successRate: 70 });
  // variable retirée : listée, mais ni sa valeur, ni objectif, ni levier
  const ldl = LS.VAR.ldl.label;
  assert.ok(d.excluded.includes(ldl));
  assert.ok(!d.values.some((v) => v.variable === ldl) && !d.goals.some((g) => g.variable === ldl) && !d.levers.some((l) => l.variable === ldl));
  // valeurs avec unité, sélections en clair
  const act = d.values.find((v) => v.variable === LS.VAR.mvpa.label);
  assert.equal(act.value, 60); assert.equal(act.unit, 'min/sem');
  assert.equal(d.values.find((v) => v.variable === 'Tabac').value, 'Fumeur·se actuel·le');
  assert.ok(d.levers.length >= 1 && d.levers.length <= 5);
  assert.ok(d.goals.some((g) => g.target === 300));
});

test('bilan de la semaine : missions prévues et cochées sur 7 jours', () => {
  const now = new Date('2026-06-10T12:00:00');
  const w = AI.weekStats(() => [{ key: 'm:a', from: 'user' }, { key: 'm:b', from: 'app' }], (k) => (k === '2026-06-10' || k === '2026-06-08' ? ['m:a'] : k === '2026-06-09' ? ['m:b'] : []), now);
  assert.deepEqual(J(w), { planned: 14, done: 3, ownPlanned: 7, ownDone: 2 });
});

test('requête Anthropic : en-têtes, corps, accès direct navigateur', () => {
  const p = AI.buildPrompt('today', dataOf(), { lang: 'fr' });
  const r = AI.buildRequest('anthropic', 'claude-haiku-5-5', KEY, p);
  assert.equal(r.url, 'https://api.anthropic.com/v1/messages');
  assert.equal(r.init.method, 'POST');
  const h = r.init.headers;
  assert.equal(h['x-api-key'], KEY);
  assert.equal(h['anthropic-version'], AI.ANTHROPIC_VERSION);
  assert.equal(h['anthropic-dangerous-direct-browser-access'], 'true');
  assert.equal(h['content-type'], 'application/json');
  assert.equal(h['anthropic-beta'], undefined);
  const b = JSON.parse(r.init.body);
  assert.equal(b.model, 'claude-haiku-5-5');
  assert.ok(b.max_tokens > 0);
  assert.equal(typeof b.system, 'string');
  assert.deepEqual(b.messages.map((m) => m.role), ['user']);
  assert.ok(!('temperature' in b) && !('thinking' in b));
  assert.ok(!r.init.body.includes(KEY), 'la clé ne va jamais dans le corps');
  assert.ok(!r.url.includes(KEY));
  // modèles plus puissants : repli serveur en cas de refus
  const r2 = AI.buildRequest('anthropic', 'claude-sonnet-5-5', KEY, p);
  assert.equal(r2.init.headers['anthropic-beta'], 'server-side-fallback-2026-07-01');
  assert.equal(JSON.parse(r2.init.body).fallbacks, 'default');
});

test('requête Google : clé en en-tête, jamais dans l\'URL', () => {
  const p = AI.buildPrompt('missions', dataOf(), { lang: 'en' });
  const r = AI.buildRequest('google', 'gemini-flash-latest', KEY, p, { json: true });
  assert.equal(r.url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent');
  assert.ok(!r.url.includes(KEY) && !r.url.includes('key='));
  assert.equal(r.init.headers['x-goog-api-key'], KEY);
  const b = JSON.parse(r.init.body);
  assert.equal(b.systemInstruction.parts[0].text, p.system);
  assert.equal(b.contents[0].role, 'user');
  assert.equal(b.contents[0].parts[0].text, p.user);
  assert.equal(b.generationConfig.responseMimeType, 'application/json');
  assert.ok(!r.init.body.includes(KEY));
});

test('requêtes : clé, modèle et fournisseur validés (pas d\'injection d\'en-tête ni de chemin)', () => {
  const p = { system: 's', user: 'u' };
  assert.throws(() => AI.buildRequest('openai', 'x-model', KEY, p), /PROVIDER/);
  assert.throws(() => AI.buildRequest('google', '../../v1/files', KEY, p), /MODEL/);
  assert.throws(() => AI.buildRequest('google', 'gemini:evil?x=1', KEY, p), /MODEL/);
  assert.throws(() => AI.buildRequest('anthropic', 'claude-haiku-5-5', 'abc\r\nX-Evil: 1', p), /KEY/);
  assert.throws(() => AI.buildRequest('anthropic', 'claude-haiku-5-5', 'court', p), /KEY/);
  assert.equal(AI.cleanKey('  ' + KEY + '\n'), KEY);
  const t = AI.buildTestRequest('google', KEY);
  assert.equal(t.init.method, 'GET'); assert.equal(t.init.headers['x-goog-api-key'], KEY); assert.ok(!t.url.includes(KEY));
  const ta = AI.buildTestRequest('anthropic', KEY);
  assert.equal(ta.init.headers['x-api-key'], KEY); assert.match(ta.url, /^https:\/\/api\.anthropic\.com\/v1\/models/);
});

test('messages : langue, consigne de sécurité, données en balises, aucune donnée personnelle', () => {
  const p = AI.buildPrompt('explain', dataOf(), { lang: 'en' });
  assert.match(p.system, /Answer in English/);
  assert.match(p.system, /pas un avis médical/);
  assert.match(p.user, /<donnees>[\s\S]*<\/donnees>/);
  for (const bad of ['Alice', 'alice@example.com', 'p-secret-id-42']) assert.ok(!p.user.includes(bad) && !p.system.includes(bad));
  assert.match(AI.buildPrompt('today', dataOf(), { lang: 'fr' }).system, /Réponds en français/);
  for (const k of AI.KINDS.filter((x) => x !== 'sources')) assert.ok(AI.buildPrompt(k, dataOf(), {}).user.length > 50, k);
  assert.throws(() => AI.buildPrompt('hack', dataOf(), {}));
  assert.throws(() => AI.buildPrompt('sources', dataOf(), { question: '   ' }), /QUESTION/);
  const s = AI.buildPrompt('sources', dataOf(), { question: 'Le sommeil et la mortalité ?' + 'x'.repeat(900) });
  assert.match(s.user, /<references>/);
  const q = s.user.slice(s.user.indexOf('<question>'));
  assert.ok(q.length < AI.MAX_QUESTION + 40, 'question tronquée');
  const refs = JSON.parse(s.user.slice(s.user.indexOf('<references>') + 12, s.user.indexOf('</references>')));
  assert.ok(refs.length > 0 && refs.length <= 30);
  for (const r of refs) assert.ok(Object.prototype.hasOwnProperty.call(LS.SOURCES, r.id));
});

test('lecture des réponses Anthropic et Google', () => {
  assert.deepEqual(J(AI.parseResponse('anthropic', 200, { content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: 'Bonjour' }, { type: 'text', text: 'Suite' }], stop_reason: 'end_turn' })), { ok: true, text: 'Bonjour\nSuite', truncated: false });
  assert.equal(AI.parseResponse('anthropic', 200, { content: [{ type: 'text', text: 'x' }], stop_reason: 'max_tokens' }).truncated, true);
  assert.equal(AI.parseResponse('anthropic', 200, { content: [], stop_reason: 'refusal' }).code, 'refusal');
  assert.equal(AI.parseResponse('anthropic', 200, { content: [] }).code, 'empty');
  assert.equal(AI.parseResponse('anthropic', 200, null).code, 'empty');
  assert.deepEqual(J(AI.parseResponse('google', 200, { candidates: [{ content: { parts: [{ text: 'pensée', thought: true }, { text: 'Réponse' }] }, finishReason: 'STOP' }] })), { ok: true, text: 'Réponse', truncated: false });
  assert.equal(AI.parseResponse('google', 200, { promptFeedback: { blockReason: 'SAFETY' } }).code, 'blocked');
  assert.equal(AI.parseResponse('google', 200, { candidates: [{ finishReason: 'SAFETY' }] }).code, 'blocked');
  assert.equal(AI.parseResponse('google', 200, { candidates: [] }).code, 'empty');
  const long = AI.parseResponse('google', 200, { candidates: [{ content: { parts: [{ text: 'a'.repeat(20000) }] } }] });
  assert.ok(long.text.length <= AI.MAX_TEXT + 1);
});

test('erreurs HTTP : clé, quota, crédit, modèle, surcharge, serveur', () => {
  const A = (s, b) => AI.parseResponse('anthropic', s, b).code, G = (s, b) => AI.parseResponse('google', s, b).code;
  assert.equal(A(401, { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }), 'key');
  assert.equal(A(403, { error: { type: 'permission_error' } }), 'key');
  assert.equal(A(429, { error: { type: 'rate_limit_error' } }), 'quota');
  assert.equal(A(400, { error: { type: 'invalid_request_error', message: 'Your credit balance is too low' } }), 'credit');
  assert.equal(A(404, { error: { type: 'not_found_error' } }), 'model');
  assert.equal(A(529, { error: { type: 'overloaded_error' } }), 'busy');
  assert.equal(A(500, null), 'server');
  assert.equal(A(400, { error: { type: 'invalid_request_error', message: 'bad' } }), 'request');
  assert.equal(G(400, { error: { code: 400, message: 'API key not valid. Please pass a valid API key.', status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] } }), 'key');
  assert.equal(G(403, { error: { status: 'PERMISSION_DENIED' } }), 'key');
  assert.equal(G(429, { error: { status: 'RESOURCE_EXHAUSTED' } }), 'quota');
  assert.equal(G(404, { error: { status: 'NOT_FOUND' } }), 'model');
  assert.equal(G(503, { error: { status: 'UNAVAILABLE' } }), 'busy');
  for (const c of ['key', 'quota', 'credit', 'model', 'busy', 'server', 'network', 'offline', 'timeout', 'aborted', 'nokey', 'badjson']) assert.ok(AI.errorText(c).length > 10, c);
});

test('envoi avec fetch simulé : réussite, erreurs, réseau, hors ligne, délai, annulation', async () => {
  const data = dataOf();
  let seen = null;
  const ok = async (url, init) => { seen = { url, init }; return res(200, { content: [{ type: 'text', text: '- Marche 20 min\n- Bois de l\'eau\n- Dors tôt' }], stop_reason: 'end_turn' }); };
  const r = await AI.ask({ provider: 'anthropic', model: 'claude-haiku-5-5', key: KEY, kind: 'today', data, lang: 'fr', fetch: ok });
  assert.equal(r.ok, true); assert.match(r.text, /Marche/);
  assert.equal(seen.init.headers['x-api-key'], KEY); assert.ok(seen.init.signal);
  assert.equal((await AI.ask({ provider: 'google', model: 'gemini-flash-latest', key: KEY, kind: 'today', data, fetch: async () => res(429, { error: { status: 'RESOURCE_EXHAUSTED' } }) })).code, 'quota');
  assert.equal((await AI.ask({ provider: 'google', model: 'gemini-flash-latest', key: KEY, kind: 'today', data, fetch: async () => { throw new TypeError('Failed to fetch'); } })).code, 'network');
  assert.equal((await AI.ask({ provider: 'anthropic', model: 'claude-haiku-5-5', key: '', kind: 'today', data, fetch: ok })).code, 'nokey');
  const hang = (url, init) => new Promise((resolve, reject) => { init.signal.addEventListener('abort', () => { const e = new Error('aborted'); e.name = 'AbortError'; reject(e); }); });
  assert.equal((await AI.ask({ provider: 'anthropic', model: 'claude-haiku-5-5', key: KEY, kind: 'today', data, fetch: hang, timeoutMs: 20 })).code, 'timeout');
  const ctrl = new AbortController();
  const p = AI.ask({ provider: 'anthropic', model: 'claude-haiku-5-5', key: KEY, kind: 'today', data, fetch: hang, signal: ctrl.signal });
  setTimeout(() => ctrl.abort(), 5);
  assert.equal((await p).code, 'aborted');
  // hors ligne : aucun appel
  const off = boot({ navigator: { language: 'fr', onLine: false } }).LS.AI;
  let called = false;
  assert.equal((await off.ask({ provider: 'anthropic', model: 'claude-haiku-5-5', key: KEY, kind: 'today', data, fetch: async () => { called = true; return res(200, {}); } })).code, 'offline');
  assert.equal(called, false);
  // missions : JSON valide → liste ; JSON piégé → badjson
  const msOk = await AI.ask({ provider: 'google', model: 'gemini-flash-latest', key: KEY, kind: 'missions', data, fetch: async () => res(200, { candidates: [{ content: { parts: [{ text: '{"missions":[{"title":"Marcher 20 min","amount":20,"unit":"min","days":[0,1,2,3,4],"xp":15}]}' }] } }] }) });
  assert.equal(msOk.ok, true); assert.equal(msOk.missions.length, 1);
  const msBad = await AI.ask({ provider: 'google', model: 'gemini-flash-latest', key: KEY, kind: 'missions', data, fetch: async () => res(200, { candidates: [{ content: { parts: [{ text: '<script>alert(1)</script>' }] } }] }) });
  assert.equal(msBad.code, 'badjson');
  // test de clé : liste des modèles (GET), 200 = accepté, 401 = refusé
  assert.equal((await AI.testKey({ provider: 'anthropic', key: KEY, fetch: async () => res(200, { data: [{ id: 'claude-haiku-5-5' }] }) })).ok, true);
  assert.equal((await AI.testKey({ provider: 'google', key: KEY, fetch: async () => res(400, { error: { message: 'API key not valid.', details: [{ reason: 'API_KEY_INVALID' }] } }) })).code, 'key');
});

test('missions de l\'IA : validation stricte', () => {
  const good = { title: 'Marcher 20 min', amount: 20, unit: 'min', days: [4, 0, 2], xp: 15 };
  assert.deepEqual(J(AI.parseMissions(JSON.stringify({ missions: [good] }))), [{ title: 'Marcher 20 min', amount: 20, unit: 'min', days: [0, 2, 4], xp: 15 }]);
  assert.equal(AI.parseMissions(JSON.stringify([good])).length, 1, 'tableau nu accepté');
  assert.equal(AI.parseMissions('```json\n' + JSON.stringify({ missions: [good] }) + '\n```').length, 1, 'bloc de code accepté');
  assert.equal(AI.parseMissions('Voici : ' + JSON.stringify({ missions: [good] }) + ' Bon courage').length, 1);
  assert.deepEqual(J(AI.parseMissions(JSON.stringify({ missions: [{ title: 'Sans quantité', days: [0], xp: 5 }] }))), [{ title: 'Sans quantité', amount: null, unit: null, days: [0], xp: 5 }]);
  const bad = [
    { ...good, id: 'g:mvpa' }, { ...good, from: 'app' }, { ...good, extra: 1 },
    { ...good, title: 'x'.repeat(81) }, { ...good, title: '' }, { ...good, title: '   ' }, { ...good, title: 42 }, { ...good, title: 'a\u0000b' },
    { ...good, xp: 4 }, { ...good, xp: 51 }, { ...good, xp: 10.5 }, { ...good, xp: '15' },
    { ...good, days: [] }, { ...good, days: [7] }, { ...good, days: [-1] }, { ...good, days: [1.5] }, { ...good, days: ['1'] }, { ...good, days: [1, 1] }, { ...good, days: 'lundi' },
    { ...good, amount: -1 }, { ...good, amount: 0 }, { ...good, amount: 1e9 }, { ...good, amount: '20' },
    { ...good, unit: 'u'.repeat(21) }, { ...good, unit: 5 }, null, 'texte', [good]
  ];
  for (const b of bad) assert.deepEqual(J(AI.parseMissions(JSON.stringify({ missions: [b] }))), [], JSON.stringify(b));
  // __proto__ : clé propre refusée, et aucune pollution du prototype
  const proto = '{"missions":[{"title":"Piège","days":[0],"xp":10,"__proto__":{"polluted":true}}]}';
  assert.deepEqual(J(AI.parseMissions(proto)), []);
  assert.equal(({}).polluted, undefined);
  assert.deepEqual(J(AI.parseMissions('{"__proto__":{"missions":[]},"missions":[]}')), []);
  assert.deepEqual(J(AI.parseMissions('{"missions":[' + JSON.stringify(good) + '],"autre":1}')), [], 'champ en trop au premier niveau');
  assert.deepEqual(J(AI.parseMissions('pas du json')), []);
  assert.deepEqual(J(AI.parseMissions('{"missions": "non"}')), []);
  assert.deepEqual(J(AI.parseMissions('{"missions":[{"title":"a","days":[0],"xp":10}')), [], 'JSON tronqué');
  // HTML dans le titre : gardé comme texte (échappé à l'affichage par esc())
  assert.equal(AI.parseMissions(JSON.stringify({ missions: [{ ...good, title: '<img src=x onerror=alert(1)>' }] }))[0].title, '<img src=x onerror=alert(1)>');
  // au plus 5, sans doublon
  const many = Array.from({ length: 9 }, (_, i) => ({ ...good, title: 'Mission ' + (i % 7) }));
  assert.equal(AI.parseMissions(JSON.stringify({ missions: many })).length, 5);
});

test('mise en forme : blocs texte seulement, jamais d\'HTML interprété', () => {
  const b = AI.blocks('# Titre\n**Bravo** pour ta semaine.\nSuite du paragraphe.\n\n- un\n- deux\n1. premier\n2) second\n<b>gras</b>');
  assert.deepEqual(J(b), [
    { type: 'p', text: 'Titre Bravo pour ta semaine. Suite du paragraphe.' },
    { type: 'ul', items: ['un', 'deux'] },
    { type: 'ol', items: ['premier', 'second'] },
    { type: 'p', text: '<b>gras</b>' }
  ]);
  assert.ok(AI.blocks('x\n'.repeat(5000)).length <= 60);
});

test('réglages de l\'appareil : désactivé par défaut, clé à part, jamais dans le profil', () => {
  const s0 = AI.load();
  assert.equal(s0.on, false); assert.equal(s0.provider, 'anthropic');
  assert.equal(s0.models.anthropic, 'claude-haiku-5-5'); assert.equal(s0.models.google, 'gemini-flash-latest');
  assert.deepEqual(J(s0.consent), { anthropic: 0, google: 0 });
  AI.update({ on: true, provider: 'google' });
  AI.setKeyEntry('google', { plain: KEY });
  assert.equal(AI.load().keys.google.plain, KEY);
  assert.deepEqual(Object.keys(store), ['lifespan-ai'], 'clé localStorage dédiée, rien d\'autre');
  assert.ok(!('lifespan.v1' in store));
  AI.setKeyEntry('anthropic', { enc: true, iv: 'aXY=', ct: 'Y3Q=' });
  assert.deepEqual(J(AI.load().keys.anthropic), { enc: true, iv: 'aXY=', ct: 'Y3Q=' });
  AI.clearKey('google');
  assert.equal(AI.load().keys.google, null);
  // valeurs bizarres → réglages propres
  store['lifespan-ai'] = '{"on":"yes","provider":"evil","models":{"google":"../x"},"consent":99,"keys":{"google":{"plain":"a b"}},"__proto__":{"x":1}}';
  const s = AI.load();
  assert.equal(s.on, false); assert.equal(s.provider, 'anthropic'); assert.equal(s.models.google, 'gemini-flash-latest'); assert.deepEqual(J(s.consent), { anthropic: 0, google: 0 }); assert.equal(s.keys.google, null);
  store['lifespan-ai'] = 'pas du json';
  assert.equal(AI.load().on, false);
  AI.wipe();
  assert.ok(!('lifespan-ai' in store));
});

test('la synchronisation et l\'export ne lisent pas la clé IA', () => {
  for (const f of ['cloud.js', 'app/core.js', 'app/sheets.js', 'app/auth.js']) assert.ok(!readApp(f).includes('lifespan-ai'), f);
  for (const f of ['ai.js', 'app/ai-ui.js']) {
    const src = readApp(f);
    assert.ok(!/\beval\(|new Function|onclick=/.test(src), f);
    assert.ok(!/store\.data\.[a-z]*\s*=|prof\.(?:aiKey|apiKey)/.test(src), f + ' : rien dans le profil');
  }
});

test('missions perso : jamais de titre envoyé, seulement leur nombre et leur réussite', () => {
  const p = prof();
  const flat = LS.engine.flat(p);
  const d = AI.buildData({ prof: p, ev: LS.engine.evaluate(flat), lev: LS.engine.levers(flat), now: new Date('2026-06-10T12:00:00'),
    missions: [
      { id: 'm:1', title: 'Appeler Maman Josiane', amount: null, unit: null, days: [0], xp: 10, from: 'user' },
      { id: 'm:2', title: 'Rendez-vous chez Dr Martin', days: [1], xp: 10 },
      { id: 'g:mvpa', title: "45 min d'activité aujourd'hui", amount: 45, unit: 'min', days: [0, 1, 2, 3, 4, 5, 6], xp: 20, from: 'app' },
      { id: 'a:1', title: 'Marcher 25 min', amount: 25, unit: 'min', days: [0, 2], xp: 15, from: 'ai' }
    ],
    week: { planned: 20, done: 12, ownPlanned: 4, ownDone: 3 } });
  const s = JSON.stringify(d);
  for (const bad of ['Josiane', 'Maman', 'Martin', 'Rendez-vous']) assert.ok(!s.includes(bad), 'fuite : ' + bad);
  assert.deepEqual(d.missions.map((m) => m.title), ["45 min d'activité aujourd'hui", 'Marcher 25 min']);
  assert.deepEqual(J(d.ownMissions), { count: 2, planned: 4, done: 3, successRate: 75 });
  // le message envoyé (aperçu exact) ne les contient pas non plus
  const pr = AI.buildPrompt('week', d, {});
  assert.ok(!pr.user.includes('Josiane') && !pr.user.includes('Martin'));
  const none = AI.buildData({ prof: p, missions: [], week: {} });
  assert.deepEqual(J(none.ownMissions), { count: 0, planned: 0, done: 0, successRate: null });
});

test("accord donné fournisseur par fournisseur (changer de fournisseur redemande l'aperçu)", () => {
  AI.wipe();
  let s = AI.setConsent('anthropic', true);
  assert.equal(AI.hasConsent(s, 'anthropic'), true);
  assert.equal(AI.hasConsent(s, 'google'), false, 'accord Anthropic ≠ accord Google');
  s = AI.update({ provider: 'google' });
  assert.equal(AI.hasConsent(s, s.provider), false);
  s = AI.setConsent('google', true); s = AI.setConsent('anthropic', false);
  assert.equal(AI.hasConsent(s, 'google'), true); assert.equal(AI.hasConsent(s, 'anthropic'), false);
  assert.equal(AI.hasConsent(AI.setConsent('openai', true), 'openai'), false);
  // ancien accord global (nombre) : pas repris, redemandé
  store['lifespan-ai'] = JSON.stringify({ on: true, consent: 1 });
  s = AI.load();
  assert.equal(AI.hasConsent(s, 'anthropic'), false); assert.equal(AI.hasConsent(s, 'google'), false);
  store['lifespan-ai'] = JSON.stringify({ consent: { anthropic: 1, google: true, __proto__x: 1 } });
  s = AI.load();
  assert.equal(AI.hasConsent(s, 'anthropic'), true); assert.equal(AI.hasConsent(s, 'google'), false);
  AI.wipe();
});

test('une seule demande à la fois : un double clic ne lance pas deux envois', async () => {
  const g = AI.gate();
  const t1 = g.enter();
  assert.ok(t1); assert.equal(g.busy(), true);
  assert.equal(g.enter(), 0, 'deuxième clic ignoré');
  g.leave(); // Annuler : libère
  const t2 = g.enter();
  assert.ok(t2 && t2 !== t1);
  g.leave(t1); // fin tardive de l'ancienne demande : ne libère pas la nouvelle
  assert.equal(g.busy(), true);
  g.leave(t2);
  assert.equal(g.busy(), false);
  // simulation : deux clics rapides → un seul appel fetch
  const gg = AI.gate(); let calls = 0;
  const fetchStub = async () => { calls++; await new Promise((r) => setTimeout(r, 20)); return res(200, { content: [{ type: 'text', text: 'ok' }] }); };
  const click = async () => { const t = gg.enter(); if (!t) return null; try { return await AI.ask({ provider: 'anthropic', model: 'claude-haiku-5-5', key: KEY, kind: 'today', data: {}, fetch: fetchStub }); } finally { gg.leave(t); } };
  const [a, b] = await Promise.all([click(), click()]);
  assert.equal(calls, 1); assert.ok(a && a.ok); assert.equal(b, null);
});

test("l'interface utilise l'accord par fournisseur et le verrou d'envoi", () => {
  const src = readApp('app/ai-ui.js');
  assert.ok(!/s\.consent\s*!==|consent: AI\.CONSENT_V|update\(\{ consent/.test(src), "plus d'accord global");
  assert.match(src, /AI\.hasConsent\(s, s\.provider\)/);
  assert.match(src, /flight\.enter\(\)/);
  // l'état « chargement » est posé avant le premier await de send()
  const body = src.slice(src.indexOf('async function send('));
  assert.ok(body.indexOf("st.view = 'loading'") < body.indexOf('await '), 'chargement avant le premier await');
});

/* ---------- P3 : plan guidé avec l'IA ---------- */
function bootPlan() {
  const b = boot();
  vm.runInContext(readApp('plan.js'), b.ctx, { filename: 'plan.js' });
  return b;
}
const PB = bootPlan(), PL = PB.LS.Plan, PAI = PB.LS.AI;
const pJ = (x) => JSON.parse(JSON.stringify(x));
const pprof = () => ({
  id: 'p-secret-id-42', name: 'Alice Dupont', email: 'alice@example.com', uid: 'uid-xyz', birth: '1985-03-10', sex: 'F', country: 'FR',
  values: Object.assign({}, PB.LS.defaultValues(), { mvpa: 60, steps: 4000, sleep: 6.2, smoke: 'never' }), notes: 'note privée Alice',
  excluded: [], game: { days: {}, plan: null }
});
const NOW = new Date('2026-06-10T12:00:00');
const basePlan = () => PL.build({ goal: 'energy', cats: ['activity', 'sleep'], minutes: 30, pace: 'normal', weeks: 8 }, pprof(), NOW);

test('P3 : les données du plan suivent la liste blanche (aucune donnée perso)', () => {
  const p = pprof(), plan = basePlan();
  assert.ok(Object.keys(plan.steps).length >= 2);
  const d = PAI.planData({ prof: p, answers: { goal: 'energy', cats: ['activity', 'sleep'], minutes: 30, pace: 'normal', weeks: 8 }, plan, now: NOW });
  const s = JSON.stringify(d);
  for (const bad of ['Alice', 'Dupont', 'alice@example.com', 'uid-xyz', 'p-secret-id-42', '1985', 'note privée', plan.id, plan.created]) assert.ok(!s.includes(bad), bad);
  assert.equal(d.age, 41); assert.equal(d.sex, 'F');
  assert.deepEqual(Object.keys(d).sort(), ['age', 'answers', 'plan', 'sex', 'values']);
  assert.ok(Object.keys(d.plan).every((id) => id in plan.steps));
  // un message complet ne contient pas non plus de donnée perso
  for (const k of PAI.PLAN_KINDS) {
    const m = PAI.buildPrompt(k, d, {});
    assert.ok(m.user.length > 50);
    for (const bad of ['Alice', 'alice@example.com', 'uid-xyz']) assert.ok(!m.system.includes(bad) && !m.user.includes(bad), k + bad);
  }
  assert.match(PAI.buildPrompt('plan-custom', d, {}).system, /JSON seul/);
  assert.doesNotMatch(PAI.buildPrompt('plan-explain', d, {}).system, /JSON seul/);
});

test('P3 : le plan envoyé exclut les variables retirées et la semaine du bilan est arrondie', () => {
  const p = pprof(); p.excluded = ['steps'];
  const plan = basePlan();
  const d = PAI.planData({ prof: p, plan, week: { key: '2026-W24', stats: { done: 3, total: 5, rate: 0.6, mood: 4, focus: 'sleep', week: 0 } }, now: NOW });
  assert.ok(!('steps' in d.plan) && !('steps' in d.values));
  assert.equal(d.week.successRate, 60); assert.equal(d.week.mood, 4); assert.equal(d.week.focus, 'sleep');
  assert.ok(Object.keys(d.week.targets).every((id) => id in d.plan));
  const d2 = PAI.planData({ prof: p, plan, week: { key: '2026-W24', stats: { done: 3, total: 5, rate: 0.6, mood: 9, focus: '<b>x</b>' } }, now: NOW });
  assert.equal(d2.week.mood, 5); assert.equal(d2.week.focus, null);
});

test('P3 : réponse « personnaliser » validée strictement et ramenée dans les bornes', () => {
  const plan = basePlan(), id = Object.keys(plan.steps).find((k) => k === 'mvpa') || Object.keys(plan.steps)[0];
  const b = plan.steps[id];
  const good = { steps: { [id]: { to: b.to } }, missions: [{ title: 'Marche rapide', amount: 20, unit: 'min', days: [0, 2, 4], xp: 15 }], explanation: 'Un plan progressif.' };
  const r = PAI.parsePlanReply(JSON.stringify(good), plan);
  assert.ok(r); assert.equal(r.plan.from, 'ai'); assert.equal(r.missions.length, 1); assert.equal(r.explanation, 'Un plan progressif.'); assert.equal(r.clamped, false);
  assert.equal(r.plan.steps[id].to, b.to);
  // dans une clôture de code
  assert.ok(PAI.parsePlanReply('```json\n' + JSON.stringify(good) + '\n```', plan));
  // cible folle : ramenée dans les bornes, jamais au-delà
  const spec = PL.SPEC[id], lim = spec.maxWeek(b.from) * plan.weeks;
  const hi = PAI.parsePlanReply(JSON.stringify({ steps: { [id]: { to: 999999 } } }), plan);
  assert.ok(hi.clamped); assert.ok(hi.plan.steps[id].to <= spec.hi); assert.ok(hi.plan.steps[id].to - b.from <= lim + 1e-6);
  // dans le sens inverse du plan : jamais
  const inv = PAI.parsePlanReply(JSON.stringify({ steps: { [id]: { to: b.from - 50 * Math.sign(b.to - b.from) } } }), plan);
  assert.ok(Math.sign(inv.plan.steps[id].to - b.from) * Math.sign(b.to - b.from) >= 0);
  assert.equal(PAI.parsePlanReply(JSON.stringify({ steps: { [id]: { weekly: [b.from, 1e9] } } }), plan).clamped, true);
  // sommeil : toujours entre 7 et 9 h
  if (plan.steps.sleep) { const sl = PAI.parsePlanReply(JSON.stringify({ steps: { sleep: { to: 20 } } }), plan); assert.ok(sl.plan.steps.sleep.to <= 9 && sl.plan.steps.sleep.to >= 7); }
  // les valeurs « from » ne bougent jamais
  assert.equal(hi.plan.steps[id].from, b.from);
});

test('P3 : refus des champs en trop, variables hors plan et formats invalides', () => {
  const plan = basePlan(), id = Object.keys(plan.steps)[0], to = plan.steps[id].to;
  const ok = (o) => PAI.parsePlanReply(typeof o === 'string' ? o : JSON.stringify(o), plan);
  assert.equal(ok({ steps: { [id]: { to } }, extra: 1 }), null);
  assert.equal(ok({ steps: { [id]: { to, bonus: 1 } } }), null);
  assert.equal(ok({ steps: { alcohol: { to: 0 } } }), null, 'variable absente du plan');
  assert.equal(ok({ steps: { __proto__x: { to: 1 } } }), null);
  assert.equal(ok('{"steps":{"' + id + '":{"to":1}},"__proto__":{"x":1}}'), null);
  assert.equal(ok({ steps: { [id]: { to: '30' } } }), null);
  assert.equal(ok({ steps: { [id]: { to: null } } }), null);
  assert.equal(ok({ steps: { [id]: {} } }), null);
  assert.equal(ok({ steps: { [id]: { weekly: [] } } }), null);
  assert.equal(ok({ steps: { [id]: { weekly: new Array(40).fill(1) } } }), null);
  assert.equal(ok({ steps: {} }), null);
  assert.equal(ok('pas du json'), null);
  assert.equal(ok([1, 2]), null);
  assert.equal(ok({ steps: { [id]: { to } }, missions: 'x' }), null);
  assert.equal(PAI.parsePlanReply('{"steps":{}}', null), null, 'pas de plan de base');
  // missions invalides écartées, 3 au plus, sans doublon
  const ms = [1, 2, 3, 4, 5].map((i) => ({ title: 'Mission ' + i, amount: 5, unit: 'min', days: [0], xp: 10 }));
  ms.push({ title: 'x', amount: 5, unit: 'min', days: [0], xp: 10, evil: 1 }, ms[0]);
  const r = ok({ steps: { [id]: { to } }, missions: ms });
  assert.equal(r.missions.length, 3);
});

test('P3 : réponse piégée (HTML, balises, injection) : texte nettoyé, jamais de HTML', () => {
  const plan = basePlan(), id = Object.keys(plan.steps)[0], to = plan.steps[id].to;
  const trap = '<img src=x onerror=alert(1)><script>alert(2)</script>Voici <b>le</b> plan\u0000 ‮ fin';
  const r = PAI.parsePlanReply(JSON.stringify({ steps: { [id]: { to } }, explanation: trap, missions: [{ title: '<b>Gras</b>', amount: null, unit: null, days: [1], xp: 10 }] }), plan);
  assert.ok(r);
  assert.doesNotMatch(r.explanation, /[<>]/); assert.ok(!r.explanation.includes('\u0000'));
  assert.match(r.explanation, /Voici le plan/);
  // titre de mission avec HTML : conservé tel quel (texte) mais jamais interprété : l'interface l'échappe avec esc()
  assert.equal(r.missions[0].title, '<b>Gras</b>');
  const a = PAI.parseAdjust(JSON.stringify({ decision: 'keep', tips: ['<script>alert(1)</script>Bois de l\'eau', '  '] }), { rate: 0.6 });
  assert.equal(a, null, 'un conseil vide invalide la réponse');
  const b = PAI.parseAdjust(JSON.stringify({ decision: 'keep', tips: ['<script>alert(1)</script>Bois de l\'eau', '<a href="javascript:x">clic</a>'] }), { rate: 0.6 });
  assert.ok(b.tips.every((t) => !/[<>]/.test(t))); assert.match(b.tips[0], /Bois de l'eau/);
});

test('P3 : décision d\'ajustement validée, sans accélération injustifiée', () => {
  const j = (o) => JSON.stringify(o);
  assert.deepEqual(pJ(PAI.parseAdjust(j({ decision: 'up', tips: ['Bravo'] }), { rate: 0.9, mood: 4 })), { decision: 'up', proposed: 'up', tips: ['Bravo'] });
  assert.equal(PAI.parseAdjust(j({ decision: 'up', tips: ['Vite'] }), { rate: 0.3 }).decision, 'keep', 'semaine difficile : pas d\'accélération');
  assert.equal(PAI.parseAdjust(j({ decision: 'up', tips: ['Vite'] }), { rate: 0.9, mood: 2 }).decision, 'keep', 'fatigue : pas d\'accélération');
  assert.equal(PAI.parseAdjust(j({ decision: 'repeat', tips: ['Encore'] }), { rate: 0.95 }).decision, 'keep', 'semaine réussie : pas de reprise');
  assert.equal(PAI.parseAdjust(j({ decision: 'down', tips: ['Doucement'] }), { rate: 0.4 }).decision, 'down');
  assert.equal(PAI.parseAdjust(j({ decision: 'repeat', tips: ['Encore'] }), { rate: 0.1 }).decision, 'repeat');
  assert.equal(PAI.parseAdjust(j({ decision: 'explode', tips: ['x'] }), {}), null);
  assert.equal(PAI.parseAdjust(j({ decision: 'keep', tips: [] }), {}), null);
  assert.equal(PAI.parseAdjust(j({ decision: 'keep', tips: ['a', 'b', 'c', 'd'] }), {}), null);
  assert.equal(PAI.parseAdjust(j({ decision: 'keep', tips: [3] }), {}), null);
  assert.equal(PAI.parseAdjust(j({ decision: 'keep', tips: ['a'], speed: 9 }), {}), null, 'champ en trop');
  assert.equal(PAI.parseAdjust('keep', {}), null);
  // la décision passe ensuite par LS.Plan.review : la vitesse reste bornée
  const plan = basePlan();
  const rv = PL.review(plan, { done: 9, total: 10, rate: 0.9, week: 0 }, { decision: PAI.parseAdjust(j({ decision: 'up', tips: ['ok'] }), { rate: 0.9 }).decision });
  assert.ok(rv.speed <= PL.SPEED_MAX && rv.speed >= PL.SPEED_MIN);
});

test('P3 : ask() avec un faux fetch : plan personnalisé, explication, ajustement', async () => {
  const plan = basePlan(), id = Object.keys(plan.steps)[0], to = plan.steps[id].to;
  const seen = [];
  const mk = (text) => async (url, init) => { seen.push(JSON.parse(init.body)); return res(200, { content: [{ type: 'text', text }], stop_reason: 'end_turn' }); };
  const data = PAI.planData({ prof: pprof(), plan, now: NOW });
  const base = { provider: 'anthropic', model: 'claude-haiku-5-5', key: KEY, data, plan };
  const r1 = await PAI.ask(Object.assign({ kind: 'plan-custom', fetch: mk(JSON.stringify({ steps: { [id]: { to: to * 50 } } })) }, base));
  assert.ok(r1.ok && r1.plan.from === 'ai' && r1.clamped);
  const body = seen[0];
  assert.ok(!JSON.stringify(body).includes('Alice'));
  const r2 = await PAI.ask(Object.assign({ kind: 'plan-explain', fetch: mk('Ton plan monte doucement.') }, base));
  assert.ok(r2.ok && /monte/.test(r2.text));
  const r3 = await PAI.ask(Object.assign({ kind: 'plan-adjust', stats: { rate: 0.6 }, fetch: mk('{"decision":"keep","tips":["Continue"]}') }, base));
  assert.ok(r3.ok && r3.decision === 'keep');
  const r4 = await PAI.ask(Object.assign({ kind: 'plan-custom', fetch: mk('désolé, je ne peux pas') }, base));
  assert.deepEqual(pJ(r4), { ok: false, code: 'badplan' });
  assert.ok(PAI.errorText('badplan').length > 10 && PAI.errorText('declined').length > 10);
});

test('P3 : APP.planAi existe, verrou commun et accord demandé avant l\'envoi (source)', () => {
  const src = readApp('app/ai-ui.js');
  assert.match(src, /APP\.planAi = \{/);
  for (const m of ['customize', 'explain', 'adjust']) assert.match(src, new RegExp('async ' + m + '\\('), m);
  const body = src.slice(src.indexOf('async function planCall('));
  assert.ok(body.indexOf('flight.enter()') < body.indexOf('consentDialog('), 'verrou avant la fenêtre');
  assert.ok(body.indexOf('AI.hasConsent(') < body.indexOf('AI.ask('), 'accord avant l\'envoi');
  assert.match(src, /JSON\.stringify\(data, null, 2\)/, 'aperçu exact des données');
});
