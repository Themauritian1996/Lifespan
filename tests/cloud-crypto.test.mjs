// Test du chiffrement de bout en bout de app/js/cloud.js, sans réseau ni Firebase réel.
// Usage : node tests/cloud-crypto.test.mjs   (Node 20+ : WebCrypto via globalThis.crypto.subtle)
// Un faux serveur (Auth + Firestore REST) en mémoire enregistre tout ce qui est envoyé, pour vérifier
// qu'aucune donnée en clair, aucun mot de passe et aucune clé ne quittent l'appareil.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = readFileSync(join(root, 'app', 'js', 'cloud.js'), 'utf8');
const subtle = globalThis.crypto.subtle;
const te = new TextEncoder(), td = new TextDecoder();
const b64 = (u8) => Buffer.from(u8).toString('base64');
const ub64 = (s) => new Uint8Array(Buffer.from(s, 'base64'));

/* ---------- localStorage factice ---------- */
const store = new Map();
const localStorageShim = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear()
};
Object.defineProperty(globalThis, 'localStorage', { value: localStorageShim, configurable: true, writable: true });

/* ---------- Faux Firebase (Auth + Firestore REST) ---------- */
const users = new Map(); // email -> { uid, password }
const tokens = new Map(); // idToken -> uid
const docs = new Map(); // uid -> fields (format Firestore REST)
const sent = []; // tous les corps de requêtes envoyés
let netDown = false, n = 0;
const ALLOWED = ['v', 'salt', 'wiv', 'wct', 'rsalt', 'riv', 'rct', 'iv', 'ct', 'updated'];
const reply = (status, body) => ({ ok: status < 400, status, json: async () => body });
const err = (status, message) => reply(status, { error: { message, status: message } });
function session(uid, email) {
  const idToken = 'id-' + ++n, refreshToken = 'rt-' + n;
  tokens.set(idToken, uid);
  tokens.set(refreshToken, uid);
  return { localId: uid, email, idToken, refreshToken, expiresIn: '3600' };
}
globalThis.fetch = async (url, opts = {}) => {
  if (netDown) throw new TypeError('fetch failed');
  const body = opts.body ? String(opts.body) : '';
  sent.push({ url, method: opts.method || 'GET', body });
  const u = new URL(url);
  if (u.host === 'identitytoolkit.googleapis.com') {
    const b = JSON.parse(body || '{}'), op = u.pathname.split('/').pop();
    if (op === 'accounts:signUp') {
      if (users.has(b.email)) return err(400, 'EMAIL_EXISTS');
      const uid = 'uid' + ++n; users.set(b.email, { uid, password: b.password });
      return reply(200, session(uid, b.email));
    }
    if (op === 'accounts:signInWithPassword') {
      const a = users.get(b.email);
      if (!a || a.password !== b.password) return err(400, 'INVALID_LOGIN_CREDENTIALS');
      return reply(200, session(a.uid, b.email));
    }
    if (op === 'accounts:update') {
      const uid = tokens.get(b.idToken); const e = [...users].find(([, a]) => a.uid === uid);
      if (!e) return err(400, 'INVALID_ID_TOKEN');
      e[1].password = b.password; return reply(200, session(uid, e[0]));
    }
    if (op === 'accounts:delete') {
      const uid = tokens.get(b.idToken); for (const [k, a] of users) if (a.uid === uid) users.delete(k);
      return reply(200, {});
    }
    if (op === 'accounts:sendOobCode') return reply(200, {});
    return err(400, 'UNKNOWN');
  }
  if (u.host === 'securetoken.googleapis.com') {
    const rt = new URLSearchParams(body).get('refresh_token'), uid = tokens.get(rt);
    if (!uid) return err(400, 'INVALID_REFRESH_TOKEN');
    const s = session(uid, ''); return reply(200, { user_id: uid, id_token: s.idToken, refresh_token: s.refreshToken, expires_in: '3600' });
  }
  if (u.host === 'firestore.googleapis.com') {
    const uid = decodeURIComponent(u.pathname.split('/').pop());
    const auth = (opts.headers && opts.headers.Authorization) || '';
    if (tokens.get(auth.replace('Bearer ', '')) !== uid) return err(403, 'Missing or insufficient permissions.');
    const method = opts.method || 'GET';
    if (method === 'GET') return docs.has(uid) ? reply(200, { fields: docs.get(uid) }) : err(404, 'NOT_FOUND');
    if (method === 'DELETE') { docs.delete(uid); return reply(200, {}); }
    if (method === 'PATCH') { // même logique que firestore.rules : champs autorisés et document complet
      const mask = u.searchParams.getAll('updateMask.fieldPaths'), f = JSON.parse(body).fields;
      const next = Object.assign({}, docs.get(uid) || {});
      mask.forEach((k) => { if (f[k]) next[k] = f[k]; else delete next[k]; });
      const keys = Object.keys(next);
      if (!keys.every((k) => ALLOWED.includes(k)) || !ALLOWED.every((k) => keys.includes(k))) return err(403, 'Missing or insufficient permissions.');
      docs.set(uid, next); return reply(200, { fields: next });
    }
  }
  return err(400, 'UNEXPECTED ' + url);
};

/* ---------- Chargement de cloud.js (nouvelle instance = nouveau lancement de l'app) ---------- */
function boot() {
  globalThis.window = { LIFESPAN_CLOUD: { apiKey: 'test-key', projectId: 'test-project' }, indexedDB: globalThis.indexedDB };
  vm.runInThisContext(SRC, { filename: 'cloud.js' });
  return globalThis.window.LS.Cloud;
}
const fields = (uid) => Object.fromEntries(Object.entries(docs.get(uid)).map(([k, v]) => [k, v.integerValue != null ? Number(v.integerValue) : v.stringValue]));
const allLocal = () => [...store.values()].join('\n');
const allSent = () => sent.map((s) => s.url + ' ' + s.body).join('\n');
const MARK = 'TENSION-ARTERIELLE-182-SECRET';
const sample = (tag) => ({ v: 1, activeId: 'p1', profiles: { p1: { id: 'p1', name: 'Test', values: { note: MARK + tag } } }, settings: {} });

/* ---------- Ancien format (v1) reproduit tel qu'écrit par les versions précédentes ---------- */
async function oldKdf(secret, salt) {
  const base = await subtle.importKey('raw', te.encode(secret), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'PBKDF2', salt: ub64(salt), iterations: 310000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function oldEnc(key, bytes) { const iv = crypto.getRandomValues(new Uint8Array(12)); return { iv: b64(iv), ct: b64(new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes))) }; }
async function makeOldDoc(password, code, data) {
  const raw = crypto.getRandomValues(new Uint8Array(32)), salt = b64(crypto.getRandomValues(new Uint8Array(16))), rsalt = b64(crypto.getRandomValues(new Uint8Array(16)));
  const w = await oldEnc(await oldKdf(password, salt), raw), rw = await oldEnc(await oldKdf(code.replace(/-/g, ''), rsalt), raw);
  const dek = await subtle.importKey('raw', raw, 'AES-GCM', true, ['encrypt', 'decrypt']);
  const e = await oldEnc(dek, te.encode(JSON.stringify(data)));
  const o = { v: 1, salt, wiv: w.iv, wct: w.ct, rsalt, riv: rw.iv, rct: rw.ct, iv: e.iv, ct: e.ct, updated: Date.now() };
  return { raw, dek, fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v }])) };
}

/* ---------- Tests ---------- */
let passed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  ' + name); }
  catch (e) { console.error('  ÉCHEC  ' + name + '\n' + (e && e.stack || e)); process.exitCode = 1; }
}

console.log('cloud-crypto : chiffrement de bout en bout');
const PW = 'Motdepasse-Test-123', PW2 = 'Nouveau-Secret-456', EMAIL = 'a@test.local';
let Cloud = boot(), recovery, uidA;

await test('inscription : document au nouveau format (v2, 600 000 itérations), rien en clair envoyé', async () => {
  const r = await Cloud.signUp(EMAIL, PW, sample('A'));
  recovery = r.recovery; uidA = users.get(EMAIL).uid;
  assert.match(recovery, /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{4}(-[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{4}){3}$/);
  const d = fields(uidA);
  assert.equal(d.v, 2);
  assert.match(d.salt, /^p2\.600000\.[A-Za-z0-9+/]+=*$/);
  assert.match(d.rsalt, /^p2\.600000\./);
  const fs = sent.filter((s) => s.url.includes('firestore')).map((s) => s.body).join('\n');
  for (const secret of [MARK, PW, recovery, recovery.replace(/-/g, '')]) assert.ok(!fs.includes(secret), 'secret envoyé à Firestore');
  for (const secret of [MARK, PW, recovery]) assert.ok(!allLocal().includes(secret), 'secret dans localStorage');
  const sess = JSON.parse(store.get('lifespan.session'));
  assert.equal(sess.dek, undefined, 'clé brute dans la session');
  assert.equal(sess._pw, undefined);
});

await test('déconnexion : session, cache et clé effacés', async () => {
  await Cloud.signOut();
  assert.equal(store.get('lifespan.session'), undefined);
  assert.equal(store.get('lifespan.acct.cache'), undefined);
  assert.equal(Cloud.session(), null);
});

await test('connexion : aller-retour chiffrement/déchiffrement', async () => {
  Cloud = boot();
  const r = await Cloud.signIn(EMAIL, PW, true);
  assert.deepEqual(r.data, sample('A'));
});

await test('enregistrement : nouvel IV à chaque envoi, données relues sur un autre appareil', async () => {
  const before = fields(uidA).iv;
  Cloud.persist(sample('B')); await Cloud.flush();
  Cloud.persist(sample('C')); await Cloud.flush();
  const after = fields(uidA).iv;
  assert.notEqual(before, after);
  const ivs = sent.filter((s) => s.method === 'PATCH').flatMap((s) => Object.entries(JSON.parse(s.body).fields).filter(([k]) => /iv$/.test(k)).map(([, v]) => v.stringValue));
  assert.equal(new Set(ivs).size, ivs.length, 'IV réutilisé');
  await Cloud.signOut();
  Cloud = boot();
  assert.deepEqual((await Cloud.signIn(EMAIL, PW, false)).data, sample('C'));
  assert.ok(!allSent().includes(MARK));
});

await test('changement de mot de passe : nouvelle enveloppe, ancien mot de passe refusé', async () => {
  await Cloud.changePassword(PW, PW2);
  await Cloud.signOut();
  Cloud = boot();
  await assert.rejects(Cloud.signIn(EMAIL, PW, true), (e) => e.code === 'INVALID_LOGIN_CREDENTIALS');
  assert.deepEqual((await Cloud.signIn(EMAIL, PW2, true)).data, sample('C'));
  await Cloud.signOut();
});

await test('ancien format (v1, 310 000 itérations) : connexion et lecture', async () => {
  const email = 'ancien@test.local', code = 'ABCD-EFGH-JKMN-PQRS';
  users.set(email, { uid: 'uidOld', password: 'Ancien-MotDePasse-1' });
  const old = await makeOldDoc('Ancien-MotDePasse-1', code, sample('OLD'));
  docs.set('uidOld', old.fields);
  Cloud = boot();
  assert.deepEqual((await Cloud.signIn(email, 'Ancien-MotDePasse-1', true)).data, sample('OLD'));
  // l'enregistrement garde le format des données : relisible par l'ancien code
  Cloud.persist(sample('OLD2')); await Cloud.flush();
  const d = fields('uidOld');
  assert.equal(d.salt, old.fields.salt.stringValue, 'enveloppe réécrite sans raison');
  const pt = await subtle.decrypt({ name: 'AES-GCM', iv: ub64(d.iv) }, old.dek, ub64(d.ct));
  assert.deepEqual(JSON.parse(td.decode(pt)), sample('OLD2'));
  await Cloud.signOut();
});

await test('ancien format : mot de passe réinitialisé → code de récupération (ancien sel) → nouveau format', async () => {
  users.get('ancien@test.local').password = 'Reinitialise-789'; // réinitialisation par e-mail (côté Firebase)
  Cloud = boot();
  await assert.rejects(Cloud.signIn('ancien@test.local', 'Reinitialise-789', true), (e) => e.code === 'NEED_RECOVERY');
  await assert.rejects(Cloud.useRecovery('ZZZZ-ZZZZ-ZZZZ-ZZZZ'), (e) => e.code === 'BAD_RECOVERY');
  const r = await Cloud.useRecovery(' abcd efgh-jkmn pqrs '); // saisie tolérante
  assert.deepEqual(r.data, sample('OLD2'));
  const d = fields('uidOld');
  assert.match(d.salt, /^p2\.600000\./, 'enveloppe mot de passe au nouveau format');
  assert.ok(!d.rsalt.startsWith('p2.'), 'enveloppe du code inchangée');
  await Cloud.signOut();
  Cloud = boot();
  assert.deepEqual((await Cloud.signIn('ancien@test.local', 'Reinitialise-789', true)).data, sample('OLD2'));
  await Cloud.signOut();
});

await test('ancienne session (clé brute dans localStorage) : ouverture puis clé retirée de localStorage', async () => {
  const old = await makeOldDoc('x', 'AAAA-AAAA-AAAA-AAAA', sample('LEG'));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, old.dek, te.encode(JSON.stringify(sample('LEG')))));
  const tk = session('uidLeg', 'leg@test.local');
  store.set('lifespan.session', JSON.stringify({ keep: true, uid: 'uidLeg', email: 'leg@test.local', idToken: tk.idToken, refreshToken: tk.refreshToken, exp: Date.now() + 3e6, dek: b64(old.raw), _pw: 'fuite' }));
  store.set('lifespan.acct.cache', JSON.stringify({ uid: 'uidLeg', iv: b64(iv), ct: b64(ct), updated: 1, synced: 1, dirty: false }));
  Cloud = boot();
  assert.ok(!store.get('lifespan.session').includes('fuite'), 'mot de passe resté dans la session');
  assert.equal(Cloud.session().hasKey, true);
  const r = await Cloud.resume();
  assert.deepEqual(r.data, sample('LEG'));
  const sess = JSON.parse(store.get('lifespan.session'));
  assert.equal(sess.dek, undefined, 'clé brute toujours dans localStorage');
  await Cloud.signOut();
});

await test('réseau coupé : erreur lisible NETWORK, pas de plantage', async () => {
  Cloud = boot();
  netDown = true;
  await assert.rejects(Cloud.signIn(EMAIL, PW2, true), (e) => e.code === 'NETWORK' && /connexion internet/.test(e.message));
  netDown = false;
});

await test('inscription échouée après création du compte : compte annulé, nouvel essai possible', async () => {
  Cloud = boot();
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => (String(url).includes('firestore') ? err(403, 'Missing or insufficient permissions.') : realFetch(url, opts));
  await assert.rejects(Cloud.signUp('b@test.local', PW, sample('X')), (e) => e.code === 'PERMISSION_DENIED');
  globalThis.fetch = realFetch;
  assert.equal(users.has('b@test.local'), false);
  assert.equal(Cloud.session(), null);
  const r = await Cloud.signUp('b@test.local', PW, sample('X'));
  assert.ok(r.recovery);
  await Cloud.signOut();
});

await test('rester connecté : clé gardée hors de localStorage, effacée quand on décoche', async () => {
  Cloud = boot();
  await Cloud.signIn(EMAIL, PW2, true);
  const sess = JSON.parse(store.get('lifespan.session'));
  assert.equal(sess.dek, undefined);
  Cloud = boot(); // relance de l'app
  const r = await Cloud.resume();
  if (globalThis.indexedDB) { // navigateur : clé non exportable dans IndexedDB
    assert.equal(sess.kept, true);
    assert.deepEqual(r.data, sample('C'));
    await Cloud.setKeep(false);
    const count = await new Promise((res) => { const q = indexedDB.open('lifespan-keys'); q.onsuccess = () => { const g = q.result.transaction('keys').objectStore('keys').count(); g.onsuccess = () => { q.result.close(); res(g.result); }; }; });
    assert.equal(count, 0);
  } else { // sans IndexedDB : le mot de passe est redemandé (jamais de clé en clair)
    assert.equal(r, null);
  }
  await Cloud.signOut();
});

await test('geste local pendant la relecture : la journée de l\'autre appareil n\'est ni ignorée ni écrasée', async () => {
  await Cloud.signUp('deux@test.local', PW, sample('0')); const uid = users.get('deux@test.local').uid;
  Cloud.persist(sample('AUTRE')); await Cloud.flush(); const other = docs.get(uid);
  Cloud.persist(sample('MOI')); await Cloud.flush();
  docs.set(uid, Object.assign({}, other, { updated: { integerValue: String(Date.now() + 5000) } })); // l'autre appareil a écrit après nous
  const pull = Cloud.pullIfNewer(); Cloud.persist(sample('LOCAL'));
  assert.equal((await pull).profiles.p1.values.note, MARK + 'AUTRE'); await Cloud.flush();
  assert.equal(docs.get(uid).ct.stringValue, other.ct.stringValue);
  await Cloud.signOut();
});

await test('les jetons de session ne sont jamais envoyés à un autre domaine que Google', async () => {
  for (const s of sent) assert.match(new URL(s.url).host, /\.googleapis\.com$/);
});

console.log(`${passed} test(s) réussi(s)`);
process.exit(process.exitCode || 0);
