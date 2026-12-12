// Coffre local (app/js/app/core.js) : aller-retour chiffrement, ancien format lu puis réécrit,
// code trop court refusé pour un nouveau code, délai croissant après des codes faux, sauvegardes.
// Usage : node --test tests/vault.test.mjs   (Node 20+ : WebCrypto via globalThis.crypto)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readApp } from './helpers/load.mjs';

function loadCore() {
  const mem = {};
  const ctx = {
    console, crypto: globalThis.crypto, TextEncoder, TextDecoder, btoa, atob, Intl, isSecureContext: true,
    document: { documentElement: { getAttribute: () => null } },
    localStorage: { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } }
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  ctx.LS = {
    charts: { esc: (s) => String(s) }, util: { clamp: (x, a, b) => Math.min(b, Math.max(a, x)) },
    i18n: { locale: 'fr-FR' }, Prefs: { get: () => ({}) }, defaultValues: () => ({}), I18N_EN: {}
  };
  vm.createContext(ctx);
  vm.runInContext(readApp('app/core.js'), ctx, { filename: 'core.js' });
  vm.runInContext(readApp('app/sheets.js'), ctx, { filename: 'sheets.js' });
  return { APP: ctx.LS.app, mem };
}

const sample = () => ({ v: 1, activeId: 'a1', profiles: { a1: { id: 'a1', name: 'Camille', sex: 'F', height: 165, country: 'FR', birth: '1990-01-01', values: { weight: 60 } } }, settings: {} });

// Chiffre comme l'ancienne version (sel seul, 310 000 itérations, v: 1)
async function legacyVault(code, text) {
  const s = globalThis.crypto.subtle, salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const base = await s.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
  const key = await s.deriveKey({ name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const ct = await s.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text));
  const b = (u) => Buffer.from(new Uint8Array(u)).toString('base64');
  return { v: 1, salt: b(salt), iv: b(iv), ct: b(ct) };
}

test('nouveau code : aller-retour chiffrement, format p2 à 600 000, rien en clair', async () => {
  const { APP, mem } = loadCore();
  const { store, Vault, VKEY, KEY } = APP;
  store.load(sample());
  await store.setCode('secret-123');
  const v = JSON.parse(mem[VKEY]);
  assert.equal(v.v, 2);
  assert.match(v.salt, /^p2\.600000\./);
  assert.equal(mem[KEY], undefined, 'aucune copie en clair');
  assert.ok(!mem[VKEY].includes('Camille'));
  store.key = null; store.data = null;
  await store.unlock('secret-123');
  assert.equal(store.data.profiles.a1.name, 'Camille');
  assert.equal(Vault.parseSalt(v.salt).it, 600000);
});

test('code de moins de 6 caractères refusé pour un nouveau code', async () => {
  const { APP, mem } = loadCore();
  const { store, Vault, VKEY } = APP;
  store.load(sample());
  assert.ok(Vault.checkNewCode('12345'));
  assert.equal(Vault.checkNewCode('123456'), null);
  await assert.rejects(store.setCode('1234'), (e) => e.code === 'CODE_SHORT');
  assert.equal(mem[VKEY], undefined);
  assert.equal(store.key, null);
});

test('ancien format (310 000, code de 4 caractères) lu, puis réécrit au nouveau format', async () => {
  const { APP, mem } = loadCore();
  const { store, VKEY } = APP;
  mem[VKEY] = JSON.stringify(await legacyVault('1234', JSON.stringify(sample())));
  await store.unlock('1234'); // un ancien code court reste accepté
  assert.equal(store.data.profiles.a1.name, 'Camille');
  const v = JSON.parse(mem[VKEY]);
  assert.equal(v.v, 2);
  assert.match(v.salt, /^p2\.600000\./);
  store.key = null; store.data = null;
  await store.unlock('1234');
  assert.equal(store.data.profiles.a1.name, 'Camille');
});

test('codes faux : erreur, puis délai croissant après 3 échecs, remis à zéro au bon code', async () => {
  const { APP, mem } = loadCore();
  const { store, Throttle, VKEY } = APP;
  store.load(sample());
  await store.setCode('bonne-cle');
  for (let i = 1; i <= 2; i++) await assert.rejects(store.unlock('mauvais'), (e) => e.code === 'BAD_CODE' && e.ms === 0);
  await assert.rejects(store.unlock('mauvais'), (e) => e.code === 'BAD_CODE' && e.ms > 4000 && e.ms <= 5000);
  await assert.rejects(store.unlock('bonne-cle'), (e) => e.code === 'WAIT'); // même le bon code attend
  const f = Throttle.read(); f.until = 0; mem['lifespan.v1.vault.fails'] = JSON.stringify(f);
  await assert.rejects(store.unlock('mauvais'), (e) => e.ms > 9000 && e.ms <= 10000); // double à chaque échec
  f.n = 40; f.until = 0; mem['lifespan.v1.vault.fails'] = JSON.stringify(f);
  await assert.rejects(store.unlock('mauvais'), (e) => e.ms <= 15 * 60000); // plafonné
  mem['lifespan.v1.vault.fails'] = JSON.stringify({ n: 5, until: 0 });
  await store.unlock('bonne-cle');
  assert.equal(Throttle.read().n, 0);
  assert.ok(mem[VKEY]);
});

test('sauvegarde exportée : chiffrée p2, ancienne sauvegarde (sel seul) toujours lisible', async () => {
  const { APP } = loadCore();
  const { Vault } = APP;
  const text = JSON.stringify(sample());
  const d = await Vault.seal('motdepasse', text);
  assert.equal(d.enc, true);
  assert.match(d.salt, /^p2\.600000\./);
  assert.ok(!JSON.stringify(d).includes('Camille'));
  assert.equal(await Vault.open('motdepasse', d), text);
  await assert.rejects(Vault.open('autre', d));
  const old = await legacyVault('ancien', text);
  assert.equal(await Vault.open('ancien', old), text);
  assert.throws(() => Vault.parseSalt('p2.10.AAAA'), /BAD_FORMAT/);
});

test('import piégé : activeId hérité de Object.prototype ignoré, clés interdites refusées', () => {
  const { APP } = loadCore();
  const { store } = APP;
  for (const bad of ['toString', '__proto__', 'constructor', 'hasOwnProperty']) {
    store.load({ v: 1, activeId: bad, profiles: {}, settings: {} });
    assert.equal(store.data.activeId, null, bad);
    assert.equal(APP.active(), undefined, bad);
    store.load(Object.assign(sample(), { activeId: bad }));
    assert.equal(store.data.activeId, 'a1', bad);
    assert.equal(APP.active().name, 'Camille');
  }
  const p = sample().profiles.a1;
  for (const k of ['__proto__', 'constructor', 'prototype']) {
    const evil = JSON.parse('{"' + k + '":' + JSON.stringify(Object.assign({}, p, { id: k })) + '}');
    assert.throws(() => APP.cleanProfiles(evil), /profil/, k);
  }
  assert.throws(() => APP.cleanProfiles({ 'a"><img>': Object.assign({}, p, { id: 'a"><img>' }) }), /profil/);
  assert.throws(() => APP.cleanProfiles({ a1: Object.assign({}, p, { sex: undefined }) }), /profil/); // sans sexe ni taille : refusé
  assert.deepEqual(Object.keys(APP.cleanProfiles({ a1: Object.assign({}, p, { sex: 'F', height: 165 }) })), ['a1']);
});

test('coffre abîmé : message clair au lieu de SyntaxError', async () => {
  const { APP, mem } = loadCore();
  mem[APP.VKEY] = '{pas du json';
  await assert.rejects(APP.store.unlock('nimporte'), (e) => e.code === 'VAULT_BROKEN' && /Coffre illisible/.test(e.message));
  mem[APP.VKEY] = 'null';
  await assert.rejects(APP.store.unlock('nimporte'), (e) => e.code === 'VAULT_BROKEN');
});
