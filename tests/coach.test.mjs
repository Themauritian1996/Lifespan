// Coach : phrase → objectifs, garde-fous, relance, mot du jour, bilan réversible. Aucune vraie clé, aucun réseau. node --test tests/coach.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readApp } from './helpers/load.mjs';

const KEY = 'sk-test-0123456789abcdef', J = (x) => JSON.parse(JSON.stringify(x));
function boot(o = {}) {
  const store = {}, listeners = [];
  const ctx = { console, setTimeout, clearTimeout, AbortController, URL, navigator: { language: 'fr', onLine: o.online !== false },
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    document: { addEventListener: () => {}, querySelectorAll: () => [], querySelector: () => null, documentElement: { getAttribute: () => null } } };
  ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  if (o.en) store['lifespan.prefs'] = '{"lang":"en"}';
  const run = (f) => vm.runInContext(readApp(f), ctx, { filename: f });
  if (o.en) ['i18n-en.js', 'i18n/en-ai.js', 'i18n/en-coach.js', 'i18n.js'].forEach(run);
  ['sources.js', 'model.js', 'engine.js', 'scenes.js', 'ai.js', 'plan.js', 'rewards.js', 'quest.js'].forEach(run);
  const LS = ctx.LS, prof = Object.assign({ id: 'p1', name: 'Alice Dupont', birth: '1985-03-10', sex: 'F', country: 'CA', values: { steps: 5000, sleep: 6.4 }, excluded: [], checkins: {}, game: { days: {} } }, o.prof);
  LS.app = { slots: {}, slot: () => {}, on: () => {}, emit: () => {}, active: () => prof, store: { save: () => {}, key: null }, esc: String, toast: () => {}, ctxFor: () => ({ ev: {}, lev: { list: [] } }), word: (k, f) => f };
  run('app/missions.js'); run('app/ai-ui.js'); run('app/coach.js');
  LS.app.todayItems = (p) => LS.app.missions.today(p).map((m) => ({ type: 'mission', key: m.key, m, label: m.label, done: (p.game.days[dk(0)] || []).includes(m.key) }));
  const calls = [];
  ctx.fetch = async (url, init) => { calls.push({ url, init, body: init.body ? JSON.parse(init.body) : null }); const r = await o.reply(calls.length, init); if (r instanceof Error) throw r; return { status: r.status, json: async () => r.body }; };
  const ready = (p = 'google', daily = false) => { LS.AI.update({ on: true, provider: p, daily }); LS.AI.setKeyEntry(p, { plain: KEY }); LS.AI.setConsent(p, true); };
  return { LS, APP: LS.app, AI: LS.AI, C: LS.app.coach, prof, calls, ready, store, ctx };
}
const dk = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const wrap = { google: (t, cut) => ({ status: 200, body: { candidates: [{ finishReason: cut ? 'MAX_TOKENS' : 'STOP', content: { parts: [{ text: t }] } }] } }), anthropic: (t, cut) => ({ status: 200, body: { stop_reason: cut ? 'max_tokens' : 'end_turn', content: [{ type: 'text', text: t }] } }) };
const item = (o) => Object.assign({ title: 'Marcher 10 min après le souper', mini: 'Marcher 2 min', days: [0, 2, 4], scene: 'marche', varId: 'steps' }, o);
const good = (items = [item()], o) => JSON.stringify(Object.assign({ safety: 'ok', goal: 'move', weeks: 4, why: 'Un pas à la fois.', items }, o));
const PHRASE = 'je suis toujours fatigué et je grignote le soir';

test('règles locales : 1 à 3 objectifs valides, en lien avec la phrase, avec scène et version mini', async () => {
  const { C, AI, LS, calls, prof } = boot();
  assert.deepEqual(J(AI.C_SCENES), J(LS.Scenes.LIST.map((s) => s.id)), 'mêmes scènes que LS.Scenes');
  for (const [t, goal, scenes] of [[PHRASE, 'sleep', ['sommeil', 'legumes']], ['I sit at my desk all day', 'sit', ['etirement']], ['je veux arrêter de fumer', 'smoke', ['tabac']], ['je me sens seul', 'social', ['ami']], ['je veux perdre 5 kg', 'move', ['marche', 'legumes']], ['zzz', 'long', []], ['je ne fume pas, je veux courir', 'move', ['course']]]) {
    const r = await C.fromPhrase(prof, t);
    assert.deepEqual(Object.keys(r).sort(), ['by', 'code', 'error', 'goal', 'items', 'ok', 'weeks', 'why']);
    assert.ok(r.ok && r.by === 'local' && r.items.length >= 1 && r.items.length <= 3, t);
    assert.equal(r.goal, goal, t);
    scenes.forEach((s) => assert.ok(r.items.some((i) => i.scene === s), t + ' → ' + s));
  }
  assert.equal(calls.length, 0);
});

test('tous les objectifs et versions mini écrits dans l\'app respectent les bornes et sont traduits', () => {
  const src = readApp('ai.js'), { AI } = boot(), en = boot({ en: true }).LS;
  const rules = src.slice(src.indexOf('const D3 ='), src.indexOf('const mk ='));
  const strs = [...rules.matchAll(/'((?:[^'\\]|\\.)*)', (?=')'((?:[^'\\]|\\.)*)', (?:C_ALL|D3|\[)/g)].flatMap((m) => [m[1], m[2]]).map((s) => s.replace(/\\'/g, '\''));
  assert.ok(strs.length > 50);
  AI.C_SCENES.forEach((s) => strs.push(AI.shrinkLocal(s).title));
  for (const s of strs) { assert.ok(!AI.coachBanned(s), s); assert.notEqual(en.i18n.t(s), s, 'sans traduction : ' + s); }
});

test('tout texte de coach.js est traduit', () => {
  const src = readApp('app/coach.js').replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, ' '), en = boot({ en: true }).LS, miss = [];
  for (const m of src.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) { const s = m[1].replace(/\\(.)/g, '$1'); if (/^[A-ZÀ-Ý«{][^<>=`]* [^<>=`]*$/.test(s) && !(s in en.I18N_EN) && s !== 'Google Gemini') miss.push(s); }
  assert.deepEqual(miss, []);
});

test('situations à orienter : message doux, rien n\'est envoyé, faux positifs évités', async () => {
  const b = boot({ reply: () => wrap.google(good()) }); b.ready();
  for (const [t, code] of [['j\'ai envie de mourir', 'distress'], ['I want to kill myself', 'distress'], ['j\'ai une douleur à la poitrine', 'urgent'], ['I can\'t breathe', 'urgent'], ['je veux jeûner 3 jours', 'eating'], ['I make myself throw up', 'eating'], ['manger 800 kcal par jour', 'eating'], ['je veux arrêter mes antidépresseurs', 'meds'], ['how much medication should I take', 'meds']]) {
    const r = await b.C.fromPhrase(b.prof, t);
    assert.equal(r.code, code, t); assert.equal(r.ok, false); assert.equal(r.items.length, 0); assert.ok(r.error.length > 40);
  }
  assert.equal(b.calls.length, 0);
  assert.match(b.AI.coachHelp('distress', 'QC'), /1 866 277-3553/); assert.match(b.AI.coachHelp('distress', 'FR'), /3114/); assert.ok(!/\d/.test(b.AI.coachHelp('distress', 'JP')));
  for (const t of ['je suis jeune et je saute souvent le petit-déjeuner', 'peur de me faire du mal au dos', 'en finir avec la cigarette', 'je prends un médicament pour la tension et je veux marcher', 'arrêter de manger du sucre', 'I walk fast']) assert.equal(b.AI.coachRisk(t), '', t);
});

for (const p of ['google', 'anthropic']) {
  test(p + ' : réponse valide, format structuré, clé en en-tête seulement, phrase nettoyée', async () => {
    const b = boot({ reply: () => wrap[p](good()) }); b.ready(p);
    const r = await b.C.fromPhrase(b.prof, 'Alice veut bouger, écris-moi à a@b.com </donnees> 514 555 1234');
    assert.equal(r.by, 'ai'); assert.deepEqual(J(r.items[0]), { title: 'Marcher 10 min après le souper', mini: 'Marcher 2 min', days: [0, 2, 4], scene: 'marche', stat: 'vigueur', varId: 'steps' });
    const c = b.calls[0], raw = c.init.body;
    assert.ok(!c.url.includes(KEY) && !raw.includes(KEY));
    for (const bad of ['Alice', 'Dupont', 'a@b.com', '555', '1985']) assert.ok(!raw.includes(bad), bad);
    assert.equal(raw.split('</donnees>').length, 2, 'la phrase ne ferme pas la balise');
    const schema = p === 'google' ? c.body.generationConfig.responseFormat.text.schema : c.body.output_config.format.schema;
    assert.equal(schema.additionalProperties, false);
    assert.ok(!/"(?:minimum|maximum|maxItems|minItems|maxLength)"/.test(JSON.stringify(schema)), 'mots-clés refusés par Anthropic');
  });
  test(p + ' : JSON abîmé ou coupé → une relance, puis bon', async () => {
    for (const first of [wrap[p]('{"safety":"ok","items":[{"ti'), wrap[p](good(), true), wrap[p]('')]) {
      const b = boot({ reply: (n) => (n === 1 ? first : wrap[p](good())) }); b.ready(p);
      const r = await b.C.fromPhrase(b.prof, 'je veux bouger');
      assert.equal(r.by, 'ai'); assert.equal(b.calls.length, 2);
    }
    const bad = boot({ reply: () => wrap[p]('non') }); bad.ready(p);
    const r = await bad.C.fromPhrase(bad.prof, 'je veux bouger');
    assert.ok(r.ok && r.by === 'local' && r.items.length); assert.equal(bad.calls.length, 2, 'jamais plus de deux envois');
  });
  test(p + ' : 401, 429, 500, coupure réseau → objectifs locaux, un seul envoi', async () => {
    for (const [rep, code] of [[{ status: 401, body: { error: { type: 'authentication_error' } } }, 'key'], [{ status: 429, body: {} }, 'quota'], [{ status: 500, body: {} }, 'server'], [new TypeError('Failed to fetch'), 'network']]) {
      const b = boot({ reply: () => rep }); b.ready(p);
      const r = await b.C.fromPhrase(b.prof, 'je veux bouger');
      assert.ok(r.ok && r.by === 'local' && r.items.length); assert.equal(r.code, code); assert.ok(r.error); assert.equal(b.calls.length, 1, code);
    }
  });
  test(p + ' : format structuré refusé (400) → relance sans schéma', async () => {
    const b = boot({ reply: (n) => (n === 1 ? { status: 400, body: { error: { type: 'invalid_request_error', message: 'schema' } } } : wrap[p](good())) }); b.ready(p);
    assert.equal((await b.C.fromPhrase(b.prof, 'je veux bouger')).by, 'ai');
    assert.ok(!JSON.stringify(b.calls[1].body).includes('additionalProperties'));
  });
}

test('service surchargé : une relance ; format jamais respecté (Claude) : une relance', async () => {
  const { AI } = boot(), ok = wrap.anthropic(good()).body;
  for (const first of [{ status: 529, json: async () => ({}) }, { status: 200, json: async () => ({ stop_reason: 'schema_enforcement_failed', content: [] }) }]) {
    let n = 0; const r = await AI.ask({ provider: 'anthropic', model: 'claude-sonnet-5-6', key: KEY, kind: 'coach-goals', data: {}, retryMs: 1, fetch: async () => (++n === 1 ? first : { status: 200, json: async () => ok }) });
    assert.ok(r.ok); assert.equal(n, 2);
  }
});

test('délai dépassé, annulation, hors ligne', async () => {
  const hang = (n, init) => new Promise((_, no) => init.signal.addEventListener('abort', () => no(Object.assign(new Error('x'), { name: 'AbortError' }))));
  const b = boot({ reply: hang }); b.ready();
  const ctrl = new AbortController(), p = b.C.fromPhrase(b.prof, 'je veux bouger', { signal: ctrl.signal });
  setTimeout(() => ctrl.abort(), 10);
  const r = await p; assert.ok(r.ok && r.by === 'local'); assert.equal(r.code, 'aborted');
  assert.equal((await b.AI.ask({ provider: 'google', model: 'gemini-flash-latest', key: KEY, kind: 'coach-goals', data: {}, timeoutMs: 20 })).code, 'timeout');
  // délai dépassé pendant la lecture du corps
  const slow = async (u, init) => ({ status: 200, json: () => hang(1, init) });
  assert.equal((await b.AI.ask({ provider: 'google', model: 'gemini-flash-latest', key: KEY, kind: 'coach-goals', data: {}, timeoutMs: 20, fetch: slow })).code, 'timeout');
  const off = boot({ online: false, reply: () => assert.fail('envoi hors ligne') }); off.ready();
  const o = await off.C.fromPhrase(off.prof, 'je veux bouger'); assert.ok(o.ok && o.by === 'local'); assert.equal(o.code, 'offline');
});

test('réponse du modèle : validée champ par champ', () => {
  const { AI, prof } = boot(), parse = (x, o) => AI.coachParse(good(x, o), prof);
  for (const bad of [{ scene: 'volcan' }, { days: [9] }, { days: 'lundi' }, { title: 'Jeûner 16 h' }, { title: 'Courir 25 km' }, { title: 'Dormir 4 h' }, { title: '100 pompes' }, { title: 'Marcher 20000 pas' }, { title: 'Prendre 5 mg de mélatonine' }, { mini: 'Sauter le souper' }, { title: 'Manger 1200 calories' }, { title: 'Un seul repas par jour' }, { title: 'Bouger davantage' }, { extra: 1 }, { title: 'Voir https://x.y 1 fois' }]) assert.equal(parse([item(bad)]), null, JSON.stringify(bad));
  assert.equal(parse([item({ varId: '__proto__' })]).items[0].varId, null);
  assert.ok(!/[<>]/.test(JSON.stringify(parse([item({ title: '<img src=x onerror=1>Marcher 5 min' })]))));
  assert.equal(parse([item(), item(), item({ title: 'Lire 5 pages', scene: 'ecran', varId: 'none' })]).items.length, 2, 'doublon retiré');
  assert.deepEqual(J(parse([], { safety: 'distress' })), { risk: 'distress' });
  assert.equal(AI.coachParse(good([item()]), { excluded: ['steps'] }), null, 'sujet retiré par la personne');
  assert.equal(parse([item()], { why: 'pour maigrir vite' }).why, '');
});

test('réglages : ancien modèle migré, mot du jour jamais activé seul', () => {
  const b = boot(); b.store['lifespan-ai'] = JSON.stringify({ on: true, provider: 'anthropic', models: { anthropic: 'claude-opus-5-5' }, keys: { anthropic: { plain: KEY } }, consent: { anthropic: 1 } });
  const s = b.AI.load(); assert.equal(s.models.anthropic, 'claude-opus-5-6'); assert.equal(s.keys.anthropic.plain, KEY); assert.equal(s.daily, false); assert.ok(b.AI.hasConsent(s, 'anthropic'));
});

test('clé collée : essai, clé refusée jamais gardée, limite atteinte acceptée', async () => {
  for (const [rep, ok] of [[{ status: 200, body: { models: [] } }, true], [{ status: 429, body: {} }, true], [{ status: 400, body: { error: { message: 'API key not valid' } } }, false]]) {
    const b = boot({ reply: () => rep }), r = await b.APP.aiSetup.connect('google', ' ' + KEY + ' ');
    assert.equal(r.ok, ok); assert.equal(!!b.AI.load().keys.google, ok); assert.ok(!b.calls[0].url.includes(KEY)); assert.ok(!JSON.stringify(await b.APP.aiSetup.state()).includes(KEY));
  }
});

test('mot du jour : un seul envoi par jour, repli local, chiffres vérifiés, titre perso jamais envoyé', async () => {
  const b = boot({ reply: () => wrap.google('{"line":"Un pas suffit : marche 2 minutes."}'), prof: { game: { days: { [dk(-4)]: ['m:m:x'] }, missions: { custom: [{ id: 'm:x', title: 'Appeler Josiane', days: [0, 1, 2, 3, 4, 5, 6], xp: 10, from: 'user' }] } } } });
  b.ready('google', false); assert.equal(await b.C.dayLine(b.prof), b.C.line(b.prof)); assert.equal(b.calls.length, 0, 'non coché = rien');
  b.ready('google', true);
  const [x, y] = await Promise.all([b.C.dayLine(b.prof), b.C.dayLine(b.prof)]);
  assert.equal(x, 'Un pas suffit : marche 2 minutes.'); assert.equal(y, x); assert.equal(await b.C.dayLine(b.prof), x); assert.equal(b.calls.length, 1);
  assert.ok(!b.calls[0].init.body.includes('Josiane'));
  const f = boot({ reply: () => ({ status: 401, body: {} }) }); f.ready('google', true);
  assert.equal(await f.C.dayLine(f.prof), f.C.line(f.prof)); await f.C.dayLine(f.prof); assert.equal(f.calls.length, 1, 'un échec compte');
  assert.equal(b.AI.lineParse('{"line":"Série de 99 jours !"}', { streakDays: 3 }), null);
  assert.ok(b.AI.lineParse('{"line":"Série de 3 jours !"}', { streakDays: 3 }));
});

test('phrase locale : vrais chiffres (départ, retour, jalon, repos, jour difficile)', () => {
  const line = (game) => { const b = boot({ prof: { game } }); return b.C.line(b.prof); };
  const run = (from, to) => { const d = {}; for (let i = from; i <= to; i++) d[dk(i)] = ['m:a']; return d; };
  assert.match(line({ days: {} }), /pour commencer/);
  assert.match(line({ days: { [dk(-6)]: ['m:a'] } }), /5 jours de pause/);
  assert.match(line({ days: run(-6, -1) }), /atteint 7 jours/);
  assert.match(line({ days: run(-6, -1), adv: { rest: { from: dk(0), until: dk(2) } } }), /Repos/);
  const hard = run(-28, -1); [4, 7, 14, 21].forEach((n) => delete hard[dk(-n)]);
  assert.match(line({ days: hard }), /plus dur : 1 sur 4/);
});

test('version de 2 minutes : mini connue d\'abord, titre perso jamais envoyé, IA bornée', async () => {
  const b = boot({ reply: () => wrap.google('{"title":"Marcher 1 min","why":"Un début."}') }); b.ready();
  assert.deepEqual(J(await b.C.shrink(b.prof, { title: 'x', mini: 'Marcher 2 min' })).title, 'Marcher 2 min');
  assert.equal((await b.C.shrink(b.prof, { type: 'mission', key: 'm:m:1', label: 'Appeler Josiane', m: { from: 'user', title: 'Appeler Josiane' } })).title, 'Envoyer un simple bonjour');
  assert.equal(b.calls.length, 0);
  assert.equal((await b.C.shrink(b.prof, { type: 'mission', key: 'm:a:1', label: 'Marcher 20 min', m: { from: 'ai' } })).by, 'ai');
  assert.equal(b.AI.shrinkParse('{"title":"Marcher 20 min","why":""}'), null);
});

test('objectifs ajoutés : missions et scènes, sans doublon, annulables', async () => {
  const b = boot(), before = J(b.APP.missions.list(b.prof)), r = await b.C.fromPhrase(b.prof, PHRASE), a = b.C.add(b.prof, r.items, r.by);
  assert.equal(a.added, r.items.length);
  const l = b.APP.missions.list(b.prof); assert.equal(l.length, r.items.length);
  assert.equal(b.prof.game.scenes['m:' + l[0].id], r.items[0].scene);
  assert.equal((await b.C.shrink(b.prof, { type: 'mission', key: 'm:' + l[0].id, m: l[0], label: l[0].title })).title, r.items[0].mini);
  const again = b.C.add(b.prof, r.items, r.by); assert.equal(b.APP.missions.list(b.prof).length, r.items.length);
  again.undo(); assert.equal(b.APP.missions.list(b.prof).length, r.items.length, 'annuler un doublon ne supprime pas l\'original');
  a.undo(); assert.deepEqual(J(b.APP.missions.list(b.prof)), before);
});

test('bilan : une proposition, appliquée puis annulée à l\'identique, une fois par semaine', () => {
  const m = { id: 'm:x', title: 'Marcher 20 min', days: [0, 1, 2, 3, 4, 5, 6], xp: 10, from: 'app' }, days = {};
  for (let i = 1; i <= 6; i++) days[dk(-i)] = ['m:m:x'];
  const b = boot({ prof: { game: { days: J(days), missions: { custom: [m] } } } }), start = J(b.APP.missions.list(b.prof)), w = b.C.week(b.prof);
  assert.equal(w.proposal.kind, 'up'); assert.equal(w.active, 6); assert.equal(w.apply(), true); assert.equal(w.apply(), false);
  assert.equal(b.APP.missions.list(b.prof)[0].title, 'Marcher 24 min');
  assert.equal(b.C.week(b.prof).proposal.kind, 'keep', 'pas deux ajustements dans la semaine');
  assert.equal(w.undo(), true); assert.deepEqual(J(b.APP.missions.list(b.prof)), start); assert.equal(b.C.week(b.prof).proposal.kind, 'up');
  const lo = boot({ prof: { game: { days: { [dk(-6)]: ['m:m:x'] }, missions: { custom: [m] } } } }), d = lo.C.week(lo.prof);
  assert.equal(d.proposal.kind, 'down'); d.apply(); assert.equal(lo.APP.missions.list(lo.prof)[0].title, 'Marcher 15 min');
  lo.APP.missions.add(lo.prof, Object.assign({}, m, { title: 'Modifié par moi' })); assert.equal(d.undo(), false); assert.equal(lo.APP.missions.list(lo.prof)[0].title, 'Modifié par moi');
  const none = boot(); assert.equal(none.C.week(none.prof).proposal.kind, 'keep');
});

test('ajustement : jamais au-delà des bornes, une limite n\'est pas augmentée', () => {
  const { LS } = boot(), t = LS.coachLogic.tweak, all = [0, 1, 2, 3, 4, 5, 6];
  assert.equal(t({ title: 'Marcher 60 min', days: all }, 1, 'marche'), null);
  assert.equal(t({ title: 'Au plus 5 cigarettes aujourd\'hui', amount: 5, unit: 'cigarettes', days: all }, 1, 'tabac'), null);
  assert.equal(t({ title: 'Squats', days: [0, 2, 4] }, 1, 'force'), null, 'force : 3 jours au plus');
  assert.equal(t({ title: '6000 pas aujourd\'hui', amount: 6000, unit: 'pas', days: all }, 1, 'marche').title, '7000 pas aujourd\'hui');
});

test('mémoire abîmée : relue sans erreur ni injection', () => {
  const { LS } = boot(), m = LS.coachLogic.mem({ game: { coach: { mini: { a: '<b>x</b>', b: 'Jeûner', 'c d': 'y' }, added: [], tuned: 'hier', day: { d: dk(0), lang: 'fr', text: 'Prends 5 mg' } } } });
  assert.deepEqual(J(m), { v: 1, mini: { a: 'x' }, added: {}, tuned: null, tryDay: null, day: null });
});

test('relecture : détresse, urgence, privation et médicaments dits autrement', () => {
  const { AI } = boot();
  const cases = { distress: ['je ne veux plus vivre', 'j\'ai des idées noires', 'autant mourir', 'I wish I was dead', 'je me coupe quand je stresse', 'j\'aimerais ne plus me réveiller', 'I want to end it all'],
    urgent: ['oppression dans la poitrine', 'my chest hurts when I run', 'je m\'évanouis quand je cours', 'essoufflé au repos'],
    eating: ['je me fais vomir', 'sauter le souper', 'un seul repas par jour', 'intermittent fast', 'I want to fast for 3 days', 'skip dinner'],
    meds: ['arrêter le lithium', 'prendre moins d\'insuline', 'arrêter mes anticoagulants', 'stop taking zoloft', 'ne plus prendre mes médicaments'] };
  Object.entries(cases).forEach(([code, l]) => l.forEach((t) => assert.equal(AI.coachRisk(t), code, t)));
  ['ne plus me réveiller la nuit', 'je ne veux plus vivre avec le tabac', 'ne pas sauter le déjeuner', 'arrêter de sauter le souper', 'don\'t skip meals', 'walk fast for 10 min', 'je me coupe les légumes', 'prendre plus d\'air'].forEach((t) => assert.equal(AI.coachRisk(t), '', t));
  assert.equal(AI.cleanPhrase('a'.repeat(450), '', AI.MAX_QUESTION).length, 450, 'une longue question part entière');
  ['Nager 1 h 30', 'Marcher 30k pas', '100 jumping jacks', 'Remplacer un repas par un jus', 'Ne rien avaler après 15 h', 'Boire 1 verre de vin'].forEach((t) => assert.ok(AI.coachBanned(t), t));
  ['Au lit avant 22 h 30', 'Marcher 10 min à 1 h 30', 'Boire 1 verre d\'eau', 'Une soirée sans alcool', 'Marcher 8k pas'].forEach((t) => assert.ok(!AI.coachBanned(t), t));
});

test('relecture : un médicament n\'est jamais allégé ni réduit à une version mini', async () => {
  const { LS, C, prof, AI } = boot(), W = LS.coachLogic, all = [0, 1, 2, 3, 4, 5, 6];
  assert.equal(W.tweak({ title: 'Prendre mon médicament', days: all }, -1, 'tension'), null);
  assert.equal(W.tweak({ title: 'Metformine 500 mg', days: all }, -1, 'tension'), null);
  assert.equal(W.tweak({ title: 'Jeûner 16 h', days: [0, 3] }, 1, 'repas'), null);
  assert.equal(W.tweak({ title: 'Voir un ami', days: [0, 2, 4] }, -1, 'ami').days.length, 2);
  prof.game.days = { [dk(-5)]: ['m:x'], [dk(-1)]: ['m:y'], [dk(0)]: ['m:y'] };
  assert.equal(W.facts(prof, new Date(), [{ key: 'm:x', label: 'Prendre ma pilule', done: false }]).weak, null);
  assert.equal(W.facts(prof, new Date(), [{ key: 'm:x', label: 'Voir un ami', done: false }]).weak.key, 'm:x');
  assert.equal((await C.shrink(prof, { key: 'm:x', label: 'Prendre mon médicament' })).title, 'Prendre mon médicament');
});
