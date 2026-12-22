/* Lifespan — comptes en ligne avec chiffrement de bout en bout (voir MASTER.md §6 ter et docs/SECURITE.md).
   - Authentification : Firebase Auth (API REST, e-mail + mot de passe).
   - Stockage : un document Firestore par personne (users/{uid}) qui ne contient QUE des données chiffrées.
   - Une clé de données aléatoire (AES-GCM 256 bits) chiffre le profil. Elle est elle-même chiffrée (« enveloppée ») :
       · par une clé dérivée du mot de passe (PBKDF2-SHA-256),
       · et par une clé dérivée d'un code de récupération affiché une seule fois à l'inscription.
     Le serveur ne voit jamais ni le mot de passe, ni la clé, ni les données en clair.
   - Format des enveloppes (champs salt / rsalt du document) :
       · ancien format (v1) : "<sel base64>"                 → 310 000 itérations (toujours lu) ;
       · nouveau format (v2) : "p2.<itérations>.<sel base64>" → 600 000 itérations à l'écriture.
     Les données (iv/ct) gardent le même format : les autres appareils continuent de les lire.
   - « Rester connecté·e » : la clé est gardée sur l'appareil sous forme NON EXPORTABLE (IndexedDB),
     jamais en clair dans localStorage. Ancien format (clé brute dans la session) migré au premier lancement.
   - Cache local chiffré pour un usage hors ligne ; synchronisation différée quand le réseau revient. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  const cfg = root.LIFESPAN_CLOUD || {};
  const enabled = !!(cfg.apiKey && cfg.projectId);
  const SKEY = 'lifespan.session', CKEY = 'lifespan.acct.cache', KFLAG = 'lifespan.acct.kept';
  const te = new TextEncoder(), td = new TextDecoder();
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* stockage indisponible */ } };
  const del = (k) => { try { localStorage.removeItem(k); } catch (e) { /* rien */ } };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ---------- Erreurs lisibles (jamais de secret dans les messages) ---------- */
  const MSG = {
    EMAIL_EXISTS: 'Un compte existe déjà avec cet e-mail. Connecte-toi plutôt.',
    EMAIL_NOT_FOUND: 'E-mail ou mot de passe incorrect.',
    INVALID_PASSWORD: 'E-mail ou mot de passe incorrect.',
    INVALID_LOGIN_CREDENTIALS: 'E-mail ou mot de passe incorrect.',
    INVALID_EMAIL: 'Adresse e-mail invalide.',
    MISSING_PASSWORD: 'Entre ton mot de passe.',
    TOO_MANY_ATTEMPTS_TRY_LATER: 'Trop de tentatives. Réessaie dans quelques minutes.',
    USER_DISABLED: 'Ce compte a été désactivé.',
    USER_NOT_FOUND: 'Compte introuvable : reconnecte-toi.',
    CREDENTIAL_TOO_OLD_LOGIN_AGAIN: 'Pour des raisons de sécurité, reconnecte-toi puis recommence.',
    TOKEN_EXPIRED: 'Session expirée : reconnecte-toi.',
    INVALID_REFRESH_TOKEN: 'Session expirée : reconnecte-toi.',
    INVALID_ID_TOKEN: 'Session expirée : reconnecte-toi.',
    OPERATION_NOT_ALLOWED: 'La connexion par e-mail n\'est pas activée dans Firebase (Authentication → Sign-in method).',
    NETWORK: 'Pas de connexion internet. Réessaie quand tu es en ligne.',
    NEED_RECOVERY: 'Ton mot de passe a changé depuis la dernière fois : entre ton code de récupération pour déverrouiller tes données.',
    BAD_RECOVERY: 'Code de récupération incorrect.',
    WRAP_MISMATCH: 'Tes données ne s\'ouvrent pas avec ce mot de passe. Déconnecte-toi, reconnecte-toi avec ton code de récupération, puis recommence.',
    REWRAP_FAILED: 'Mot de passe changé, mais la mise à jour du chiffrement n\'a pas pu être envoyée (réseau). À la prochaine connexion, ton code de récupération te sera demandé.',
    BAD_FORMAT: 'Données chiffrées dans un format inconnu : mets l\'application à jour.',
    PERMISSION_DENIED: 'Accès refusé par le serveur : vérifie les règles Firestore.',
    RESOURCE_EXHAUSTED: 'Le serveur est surchargé. Réessaie plus tard.',
    QUOTA_EXCEEDED: 'Le serveur est surchargé. Réessaie plus tard.'
  };
  class CloudError extends Error {
    constructor(code, status) {
      const c = String(code || 'ERREUR').split(' ')[0].split(':')[0];
      super(c.startsWith('WEAK_PASSWORD') ? 'Mot de passe trop faible : 8 caractères minimum conseillés (6 au strict minimum).' : MSG[c] || 'Erreur : ' + code);
      this.code = c; this.status = status || 0;
    }
  }

  /* ---------- Cryptographie ---------- */
  const KDF_V1_ITER = 310000, KDF_ITER = 600000, KDF_MIN = 100000, KDF_MAX = 5000000;
  const b64 = (buf) => { const a = new Uint8Array(buf); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
  const ub64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const rand = (n) => crypto.getRandomValues(new Uint8Array(n));
  const wipe = (u8) => { try { if (u8 && u8.fill) u8.fill(0); } catch (e) { /* rien */ } };
  const newSalt = () => 'p2.' + KDF_ITER + '.' + b64(rand(16));
  function parseSalt(s) {
    const m = /^p2\.(\d{1,8})\.([A-Za-z0-9+/]+={0,2})$/.exec(String(s || ''));
    if (!m) return { it: KDF_V1_ITER, salt: ub64(String(s || '')) }; // ancien format (v1)
    const it = parseInt(m[1], 10);
    if (it < KDF_MIN || it > KDF_MAX) throw new CloudError('BAD_FORMAT');
    return { it, salt: ub64(m[2]) };
  }
  async function kdf(secret, saltStr) {
    const p = parseSalt(saltStr), pw = te.encode(String(secret));
    try {
      const base = await crypto.subtle.importKey('raw', pw, 'PBKDF2', false, ['deriveKey']);
      return await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: p.salt, iterations: p.it, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    } finally { wipe(pw); }
  }
  // AES-GCM : IV aléatoire de 96 bits, nouveau à CHAQUE chiffrement (jamais réutilisé)
  async function enc(key, bytes) { const iv = rand(12); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes); return { iv: b64(iv), ct: b64(ct) }; }
  async function dec(key, iv, ct) { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub64(iv) }, key, ub64(ct))); }
  async function encJson(key, data) { const pt = te.encode(JSON.stringify(data)); try { return await enc(key, pt); } finally { wipe(pt); } }
  async function decJson(key, iv, ct) { const pt = await dec(key, iv, ct); try { return JSON.parse(td.decode(pt)); } finally { wipe(pt); } }
  // Clé de données en mémoire : non exportable (impossible à relire, même par un script injecté)
  const importDek = (raw) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const normCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  function recoveryCode() { // 16 caractères parmi 31 (≈ 79 bits), tirage sans biais
    const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = '', n = 0;
    while (n < 16) {
      const r = rand(32);
      for (let i = 0; i < r.length && n < 16; i++) {
        if (r[i] >= 248) continue; // 248 = 8 × 31 : on rejette pour une distribution uniforme
        s += A[r[i] % 31]; n++;
        if (n % 4 === 0 && n < 16) s += '-';
      }
      wipe(r);
    }
    return s;
  }

  /* ---------- Garde-clé de l'appareil (IndexedDB, clé non exportable) ---------- */
  const KDB = 'lifespan-keys', KST = 'keys';
  function kstore(mode, fn) {
    return new Promise((res, rej) => {
      if (!root.indexedDB) { rej(new Error('IndexedDB indisponible')); return; }
      const rq = root.indexedDB.open(KDB, 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore(KST);
      rq.onerror = () => rej(rq.error);
      rq.onsuccess = () => {
        const db = rq.result;
        try {
          const tx = db.transaction(KST, mode), r = fn(tx.objectStore(KST));
          tx.oncomplete = () => { db.close(); res(r && r.result); };
          tx.onerror = tx.onabort = () => { db.close(); rej(tx.error); };
        } catch (e) { db.close(); rej(e); }
      };
    });
  }
  // Une seule clé gardée à la fois : on vide avant d'écrire (pas de clé d'un ancien compte qui traîne)
  const keyPut = (uid, k) => kstore('readwrite', (s) => { s.clear(); return s.put(k, uid); }).then(() => { set(KFLAG, '1'); return true; }, () => false);
  const keyGet = (uid) => kstore('readonly', (s) => s.get(uid)).then((k) => k || null, () => null);
  const keyClear = () => (get(KFLAG) ? kstore('readwrite', (s) => s.clear()).then(() => del(KFLAG), () => {}) : Promise.resolve());

  /* ---------- Réseau ---------- */
  async function http(url, opts) {
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), 20000) : null; // pas d'attente infinie sur un réseau mort
    let r, j = null;
    try {
      try { r = await fetch(url, Object.assign({ cache: 'no-store' }, opts, ctl ? { signal: ctl.signal } : {})); } catch (e) { throw new CloudError('NETWORK'); }
      try { j = await r.json(); } catch (e) { j = null; }
    } finally { if (timer) clearTimeout(timer); }
    if (!r.ok) {
      if (r.status === 404) return { __missing: true };
      const m = j && j.error ? j.error.message || j.error.status : 'HTTP ' + r.status;
      if (r.status === 401) throw new CloudError('TOKEN_EXPIRED', 401);
      throw new CloudError(r.status === 403 && !/[A-Z_]{6,}/.test(m) ? 'PERMISSION_DENIED' : m, r.status);
    }
    return j || {};
  }
  const auth = (path, body) => http(`https://identitytoolkit.googleapis.com/v1/${path}?key=${encodeURIComponent(cfg.apiKey)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  async function retry(fn, n) {
    for (let i = 0; ; i++) {
      try { return await fn(); } catch (e) { if (i >= n - 1 || e.code !== 'NETWORK') throw e; await sleep(1000 * 2 ** i); }
    }
  }

  /* ---------- Session ---------- */
  // S (enregistrée dans localStorage) : uid, email, jetons, keep, kept (clé gardée en IndexedDB).
  // Ne contient JAMAIS ni mot de passe ni clé. Ancien format : S.dek (clé brute) → migrée par resume().
  let S = null, dek = null, pwMem = null, pend = null;
  try { S = JSON.parse(get(SKEY) || 'null'); } catch (e) { S = null; }
  const saveSession = () => { if (S) { delete S._pw; set(SKEY, JSON.stringify(S)); } else del(SKEY); };
  if (S && S._pw) saveSession(); // nettoyage : une ancienne version pouvait y laisser le mot de passe
  if (!S || !(S.kept || S.dek)) keyClear(); // clé orpheline après une déconnexion interrompue
  function setTokens(j) {
    const prev = S || {};
    S = Object.assign(prev, { uid: j.localId || j.user_id || prev.uid, email: j.email || prev.email, idToken: j.idToken || j.id_token, refreshToken: j.refreshToken || j.refresh_token, exp: Date.now() + (parseInt(j.expiresIn || j.expires_in || '3600', 10) - 60) * 1000 });
    saveSession();
  }
  async function token() {
    if (!S || !S.refreshToken) throw new CloudError('TOKEN_EXPIRED');
    if (Date.now() < S.exp) return S.idToken;
    const body = 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(S.refreshToken);
    const j = await http(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(cfg.apiKey)}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
    if (!S) throw new CloudError('TOKEN_EXPIRED'); // déconnexion pendant le renouvellement
    setTokens(j);
    return S.idToken;
  }
  // Garde la clé sur l'appareil (non exportable) si « rester connecté·e », sinon l'efface.
  async function rememberKey() {
    if (!S) return;
    delete S.dek;
    const keep = S.keep !== false && !!dek;
    S.kept = keep ? await keyPut(S.uid, dek) : false;
    if (!keep) await keyClear();
    if (S) saveSession();
  }

  /* ---------- Firestore (REST) ---------- */
  const docUrl = () => `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/(default)/documents/users/${encodeURIComponent(S.uid)}`;
  const toFields = (o) => { const f = {}; Object.keys(o).forEach((k) => (f[k] = typeof o[k] === 'number' ? { integerValue: String(Math.round(o[k])) } : { stringValue: String(o[k]) })); return f; };
  const fromFields = (f) => { const o = {}; Object.keys(f || {}).forEach((k) => (o[k] = f[k].integerValue != null ? Number(f[k].integerValue) : f[k].stringValue)); return o; };
  async function fsReq(url, opts) { // jeton expiré côté serveur (401) : on le renouvelle une fois
    for (let i = 0; ; i++) {
      const headers = Object.assign({}, opts.headers, { Authorization: 'Bearer ' + (await token()) });
      try { return await http(url, Object.assign({}, opts, { headers })); } catch (e) { if (i || e.status !== 401 || !S) throw e; S.exp = 0; }
    }
  }
  async function getDoc() { const j = await fsReq(docUrl(), { method: 'GET' }); return j.__missing ? null : fromFields(j.fields); }
  async function patchDoc(o, fields) {
    const mask = (fields || Object.keys(o)).map((k) => 'updateMask.fieldPaths=' + k).join('&');
    return fsReq(docUrl() + '?' + mask, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: toFields(o) }) });
  }
  const deleteDoc = () => fsReq(docUrl(), { method: 'DELETE' });

  /* ---------- Cache local chiffré ---------- */
  function readCacheMeta() { try { return JSON.parse(get(CKEY) || 'null'); } catch (e) { return null; } }
  async function writeCache(data, dirty) {
    if (!dek || !S) return;
    const key = dek, uid = S.uid;
    const e = await encJson(key, data);
    if (!S || S.uid !== uid || dek !== key) return; // déconnexion entre-temps : rien n'est réécrit
    const prev = readCacheMeta();
    set(CKEY, JSON.stringify({ uid, iv: e.iv, ct: e.ct, updated: Date.now(), synced: dirty ? (prev && prev.uid === uid ? prev.synced : 0) : Date.now(), dirty: !!dirty }));
  }
  let cacheChain = Promise.resolve();
  const queueCache = (data, dirty) => (cacheChain = cacheChain.then(() => writeCache(data, dirty)).catch(() => {}));

  /* ---------- Synchronisation (envois l'un après l'autre, jamais en parallèle) ---------- */
  let pushTimer = null, pending = null, pushChain = Promise.resolve(), status = { state: 'idle', at: null, error: null };
  const listeners = [];
  const emit = () => listeners.forEach((f) => { try { f(status); } catch (e) { /* rien */ } });
  async function doPush() {
    if (!pending || !dek || !S) return;
    const data = pending, uid = S.uid; pending = null;
    status = { state: 'saving', at: status.at, error: null }; emit();
    try {
      const e = await encJson(dek, data);
      const now = Date.now();
      await patchDoc({ iv: e.iv, ct: e.ct, updated: now }, ['iv', 'ct', 'updated']);
      await cacheChain;
      const m = readCacheMeta(); if (m && m.uid === uid) { m.synced = now; m.dirty = !!pending; set(CKEY, JSON.stringify(m)); }
      status = { state: 'synced', at: now, error: null };
    } catch (err) {
      if (!S || S.uid !== uid) return; // déconnecté entre-temps
      pending = pending || data;
      status = { state: 'offline', at: status.at, error: err.message };
      if (err.code === 'NETWORK') { clearTimeout(pushTimer); pushTimer = setTimeout(pushNow, 30000); } // nouvel essai plus tard
    }
    emit();
  }
  const pushNow = () => (pushChain = pushChain.then(doPush, doPush));

  // Crée le coffre en ligne : clé aléatoire, enveloppes mot de passe + code, données chiffrées
  async function createVault(password, data) {
    const raw = rand(32), salt = newSalt(), rsalt = newSalt(), code = recoveryCode();
    try {
      const w = await enc(await kdf(password, salt), raw), rw = await enc(await kdf(normCode(code), rsalt), raw);
      dek = await importDek(raw);
      const e = await encJson(dek, data);
      await patchDoc({ v: 2, salt, wiv: w.iv, wct: w.ct, rsalt, riv: rw.iv, rct: rw.ct, iv: e.iv, ct: e.ct, updated: Date.now() });
    } catch (err) { dek = null; throw err; } finally { wipe(raw); }
    await rememberKey();
    await queueCache(data, false);
    status = { state: 'synced', at: Date.now(), error: null }; emit();
    return code;
  }
  async function openVault(raw, doc) {
    let key;
    try { key = await importDek(raw); } finally { wipe(raw); }
    const data = await decJson(key, doc.iv, doc.ct);
    dek = key;
    await rememberKey();
    await queueCache(data, false);
    status = { state: 'synced', at: Date.now(), error: null }; emit();
    return { data };
  }
  function forget() { clearTimeout(pushTimer); pending = null; pend = null; pwMem = null; dek = null; }

  const Cloud = {
    enabled, CloudError,
    session: () => (S ? { uid: S.uid, email: S.email, keep: S.keep !== false, hasKey: !!(S.kept || S.dek) || !!dek } : null),
    status: () => status,
    onStatus: (f) => listeners.push(f),

    async signUp(email, password, data) {
      forget();
      const j = await auth('accounts:signUp', { email, password, returnSecureToken: true });
      S = { keep: true }; setTokens(j);
      let code;
      try { code = await createVault(password, data); }
      catch (err) { // compte créé mais coffre non enregistré : on annule pour pouvoir recommencer proprement
        const t = S && S.idToken; S = null; saveSession();
        if (t) await auth('accounts:delete', { idToken: t }).catch(() => {});
        throw err;
      }
      auth('accounts:sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: S.idToken }).catch(() => {});
      return { recovery: code };
    },

    // Renvoie { data } ; lève NEED_RECOVERY si le mot de passe ne déchiffre plus la clé (après une réinitialisation)
    async signIn(email, password, keep) {
      forget();
      const j = await auth('accounts:signInWithPassword', { email, password, returnSecureToken: true });
      S = { keep: keep !== false }; setTokens(j);
      const doc = await getDoc();
      if (!doc || !doc.wct) { pwMem = password; return { data: null }; } // gardé en mémoire seulement, pour initEmpty
      let raw;
      try { raw = await dec(await kdf(password, doc.salt), doc.wiv, doc.wct); }
      catch (e) { if (e instanceof CloudError) throw e; pend = { password, doc }; throw new CloudError('NEED_RECOVERY'); }
      return openVault(raw, doc);
    },
    async useRecovery(code) {
      const p = pend; if (!p || !S) throw new CloudError('TOKEN_EXPIRED');
      let raw;
      try { raw = await dec(await kdf(normCode(code), p.doc.rsalt), p.doc.riv, p.doc.rct); } catch (e) { throw new CloudError('BAD_RECOVERY'); }
      try {
        const salt = newSalt(), w = await enc(await kdf(p.password, salt), raw);
        await patchDoc({ salt, wiv: w.iv, wct: w.ct }, ['salt', 'wiv', 'wct']);
      } catch (e) { wipe(raw); throw e; }
      pend = null;
      return openVault(raw, p.doc);
    },
    // Compte créé mais jamais initialisé (rare) : on crée le coffre avec le mot de passe gardé en mémoire
    async initEmpty(data) {
      const password = pwMem; pwMem = null;
      if (!password || !S) throw new CloudError('TOKEN_EXPIRED');
      return { recovery: await createVault(password, data) };
    },

    // Ouverture rapide depuis le cache local (session mémorisée)
    async resume() {
      if (!S) return null;
      let key = S.kept ? await keyGet(S.uid) : null;
      if (!key && S.dek) { // ancien format : clé brute dans localStorage → importée non exportable, puis effacée
        const raw = ub64(S.dek);
        try { key = await importDek(raw); } finally { wipe(raw); }
        dek = key; await rememberKey();
      }
      if (!key) { if (S && S.kept) { S.kept = false; saveSession(); } return null; }
      dek = key;
      const m = readCacheMeta();
      if (m && m.uid === S.uid) {
        try {
          const data = await decJson(dek, m.iv, m.ct);
          if (m.dirty) { pending = data; clearTimeout(pushTimer); pushTimer = setTimeout(pushNow, 1500); }
          return { data, fromCache: true };
        } catch (e) { /* cache illisible : on retélécharge */ }
      }
      const doc = await getDoc();
      if (!doc || !doc.ct) return { data: null };
      const data = await decJson(dek, doc.iv, doc.ct);
      await queueCache(data, false);
      return { data };
    },
    // Données plus récentes sur le serveur (autre appareil) ?
    async pullIfNewer() {
      if (!S || !dek) return null;
      const m = readCacheMeta();
      if (pending || (m && m.dirty)) return null;
      const doc = await getDoc();
      if (!doc || !doc.ct || (m && doc.updated <= (m.synced || 0))) return null;
      const data = await decJson(dek, doc.iv, doc.ct);
      // Modification locale pendant le téléchargement : déjà envoyée, elle est la plus récente ; sinon la version
      // du serveur gagne et l'envoi en attente est annulé (il écraserait la journée faite sur l'autre appareil).
      const m2 = readCacheMeta();
      if (status.state === 'saving' || (m2 && doc.updated <= (m2.synced || 0))) return null;
      pending = null; clearTimeout(pushTimer);
      await queueCache(data, false);
      status = { state: 'synced', at: Date.now(), error: null }; emit();
      return data;
    },
    persist(data) {
      if (!dek || !S) return;
      queueCache(data, true);
      pending = data;
      clearTimeout(pushTimer); pushTimer = setTimeout(pushNow, 1500);
    },
    flush: () => { clearTimeout(pushTimer); return pushNow(); },
    resetPassword: (email) => auth('accounts:sendOobCode', { requestType: 'PASSWORD_RESET', email }),
    async changePassword(current, next) {
      if (!S) throw new CloudError('TOKEN_EXPIRED');
      const j = await auth('accounts:signInWithPassword', { email: S.email, password: current, returnSecureToken: true }); setTokens(j);
      const doc = await getDoc();
      if (!doc || !doc.wct) throw new CloudError('WRAP_MISMATCH');
      let raw;
      try { raw = await dec(await kdf(current, doc.salt), doc.wiv, doc.wct); } catch (e) { throw new CloudError(e instanceof CloudError ? e.code : 'WRAP_MISMATCH'); }
      try {
        const salt = newSalt(), w = await enc(await kdf(next, salt), raw); // préparé AVANT de changer le mot de passe
        const u = await auth('accounts:update', { idToken: S.idToken, password: next, returnSecureToken: true }); setTokens(u);
        try { await retry(() => patchDoc({ salt, wiv: w.iv, wct: w.ct }, ['salt', 'wiv', 'wct']), 4); }
        catch (e) { throw new CloudError('REWRAP_FAILED'); }
      } finally { wipe(raw); }
    },
    async deleteAccount(password) {
      if (!S) throw new CloudError('TOKEN_EXPIRED');
      const j = await auth('accounts:signInWithPassword', { email: S.email, password, returnSecureToken: true }); setTokens(j);
      await deleteDoc();
      await auth('accounts:delete', { idToken: S.idToken });
      await Cloud.signOut();
    },
    setKeep(keep) { if (!S) return Promise.resolve(); S.keep = !!keep; return rememberKey(); },
    // Efface tout de l'appareil : session, jetons, clé (mémoire + IndexedDB), cache chiffré, mot de passe en attente
    signOut() {
      forget();
      S = null; del(SKEY); del(CKEY);
      status = { state: 'idle', at: null, error: null };
      return keyClear();
    }
  };
  root.addEventListener && root.addEventListener('online', () => { if (pending) pushNow(); });
  LS.Cloud = Cloud;
})(window);
