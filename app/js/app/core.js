/* Lifespan — état, stockage, formats, icônes, toast, coquille, routeur, bus d'événements. Partie de LS.app (MASTER.md §8). */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {};

  /* ---------- Bus d'événements minimal : APP.on(nom, fn) / APP.emit(nom, données) ---------- */
  // Événements émis : 'render' {route, prof}, 'xp' {prof, n, why}, 'checkin' {prof, day}, 'quest-done' {prof, quest}
  // v4 : 'habit-done' {prof, id, day} (habits.js), 'universe' {universe} (univers.js), 'level-up' {prof, level} (habits.js)
  const handlers = {};
  APP.on = (name, fn) => { (handlers[name] = handlers[name] || []).push(fn); return () => { handlers[name] = handlers[name].filter((h) => h !== fn); }; };
  APP.emit = (name, data) => { (handlers[name] || []).slice().forEach((fn) => { try { fn(data); } catch (e) { console.error('LS.app ' + name, e); } }); };
  // Registre des vues : APP.views[idDeRoute] = function (view, prof) {...} ; chaque fichier view-*.js s'y inscrit
  APP.views = APP.views || {};

  /* ---------- Contrats v4 (voir docs/CONTRATS-V4.md) ---------- */
  // Emplacements : une vue pose <div data-slot="nom"></div> ; un module remplit avec APP.slot('nom', (el, prof) => {...}).
  APP.slots = APP.slots || {};
  APP.slot = (name, fn) => { (APP.slots[name] = APP.slots[name] || []).push(fn); };
  APP.fillSlots = (root, prof) => {
    (root || document).querySelectorAll('[data-slot]').forEach((el) => {
      (APP.slots[el.dataset.slot] || []).forEach((fn) => { try { fn(el, prof); } catch (e) { console.error('LS.app slot ' + el.dataset.slot, e); } });
    });
  };
  // Vocabulaire de l'univers : APP.word('quest', 'Quête') renvoie le mot de l'univers actif, sinon le mot français donné.
  let wordProvider = null, universeProvider = null;
  APP.word = (key, fr) => { if (wordProvider) { try { const w = wordProvider(key); if (w) return w; } catch (e) { /* repli */ } } return fr; };
  APP.setWordProvider = (fn) => { wordProvider = fn; };
  // Univers actif : { id, metaphor: 'classic'|'tower'|'trail'|'space'|'garden'|'custom', name }
  APP.universe = () => (universeProvider ? universeProvider() : null) || { id: 'classic', metaphor: 'classic', name: 'Classique' };
  APP.setUniverseProvider = (fn) => { universeProvider = fn; };
  /* Contrats « univers vivants » (docs/CONTRATS-UNIVERS-VIVANTS.md) */
  // Animations réduites : réglage système, préférence de l'app ou attribut data-motion.
  APP.reducedMotion = () => {
    let p = {}; try { p = (LS.Prefs && LS.Prefs.get()) || {}; } catch (e) { p = {}; }
    let sys = false; try { sys = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { sys = false; }
    return !!(sys || p.motion === 'reduce' || document.documentElement.getAttribute('data-motion') === 'reduce');
  };
  // Ambiance d'un univers : particules et intensité (0 calme, 1 normal, 2 vif). Valeurs par défaut selon la métaphore.
  APP.FX_PARTICLES = ['bubbles', 'sparks', 'dust', 'stars', 'petals', 'none'];
  const FX_DEFAULT = { classic: 'bubbles', tower: 'sparks', trail: 'dust', space: 'stars', garden: 'petals' };
  APP.fxOf = (u) => {
    const x = u || APP.universe(), f = (x && x.fx) || {};
    const base = FX_DEFAULT[x && x.metaphor] || FX_DEFAULT[x && x.base] || 'bubbles';
    const particles = APP.FX_PARTICLES.includes(f.particles) ? f.particles : base;
    const intensity = [0, 1, 2].includes(f.intensity) ? f.intensity : 1;
    return { particles, intensity: APP.reducedMotion() ? 0 : intensity };
  };
  const award = (...a) => APP.award(...a);
  const openSheet = (...a) => APP.openSheet(...a);

  const E = LS.engine, VARS = LS.VARS, VAR = LS.VAR, C = LS.charts;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = C.esc;
  const clamp = LS.util.clamp;
  // Clé propre d'un objet (jamais héritée d'Object.prototype : « toString », « __proto__ »…)
  const own = (o, k) => o != null && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

  /* ---------- Formats (langue choisie) et unités d'affichage ---------- */
  const LOC = LS.i18n.locale;
  const nf = (d) => new Intl.NumberFormat(LOC, { minimumFractionDigits: d, maximumFractionDigits: d });
  // Conversion d'affichage : les valeurs sont toujours stockées dans l'unité du modèle (kg, cm, g/L, min/sem…).
  // Une unité par variable : LS.Prefs.units = { idVariable: cléUnité } ; anciens réglages wUnit / hUnit / lab lus par défaut.
  const LAB_GL = (step) => ({ key: 'gl', unit: 'g/L', f: 1, step, d: 2 });
  const LAB_MG = (step) => ({ key: 'mgdl', unit: 'mg/dL', f: 100, step, d: 0 });
  const LAB_MMOL = (f, step, d) => ({ key: 'mmol', unit: 'mmol/L', f, step, d });
  const MINW = (step) => [{ key: 'min', unit: 'min/sem', f: 1, step, d: 0 }, { key: 'h', unit: 'h/sem', f: 1 / 60, step: 0.25, d: 2 }];
  const UNITS = {
    weight: [{ key: 'kg', unit: 'kg', f: 1, step: 0.5, d: 1 }, { key: 'lb', unit: 'lb', f: 2.20462, step: 1, d: 0 }],
    grip: [{ key: 'kg', unit: 'kg', f: 1, step: 1, d: 0 }, { key: 'lb', unit: 'lb', f: 2.20462, step: 1, d: 0 }],
    height: [{ key: 'cm', unit: 'cm', f: 1, step: 1, d: 0 }, { key: 'm', unit: 'm', f: 0.01, step: 0.01, d: 2 }, { key: 'ftin', unit: 'pi-po', f: 1 / 2.54, step: 1, d: 0, ftin: true }],
    waist: [{ key: 'cm', unit: 'cm', f: 1, step: 1, d: 0 }, { key: 'in', unit: 'po', f: 1 / 2.54, step: 0.5, d: 1 }],
    ldl: [LAB_GL(0.05), LAB_MG(5), LAB_MMOL(2.586, 0.05, 2)],
    hdl: [LAB_GL(0.01), LAB_MG(1), LAB_MMOL(2.586, 0.05, 2)],
    tg: [LAB_GL(0.05), LAB_MG(5), LAB_MMOL(1.129, 0.05, 2)],
    glucose: [LAB_GL(0.01), LAB_MG(1), LAB_MMOL(5.551, 0.1, 1)],
    mvpa: MINW(10), strength: MINW(5), meditation: MINW(10), nature: MINW(10)
  };
  // Autre unité « principale » montrée entre parenthèses quand la double unité est active
  const MAIN = { weight: ['kg', 'lb'], grip: ['kg', 'lb'], height: ['cm', 'ftin'], waist: ['cm', 'in'], ldl: ['mmol', 'mgdl'], hdl: ['mmol', 'mgdl'], tg: ['mmol', 'mgdl'], glucose: ['mmol', 'mgdl'], mvpa: ['min', 'h'], strength: ['min', 'h'], meditation: ['min', 'h'], nature: ['min', 'h'] };
  const LAB_IDS = ['ldl', 'hdl', 'tg', 'glucose'];
  const unitsOf = (id) => (own(UNITS, id) ? UNITS[id].map((u) => Object.assign({}, u)) : []);
  function unitKey(id, P) {
    const list = own(UNITS, id) ? UNITS[id] : null;
    if (!list) return null;
    P = P || LS.Prefs.get() || {};
    const pick = P.units && own(P.units, id) ? P.units[id] : null;
    if (pick && list.some((u) => u.key === pick)) return pick;
    // Anciens réglages (aucune perte)
    if ((id === 'weight' || id === 'grip') && P.wUnit === 'lb') return 'lb';
    if (id === 'height' && P.hUnit === 'in') return 'ftin';
    if (id === 'waist' && P.hUnit === 'in') return 'in';
    if (LAB_IDS.includes(id) && P.lab === 'mmol') return 'mmol';
    return list[0].key;
  }
  const unitBy = (id, key) => (own(UNITS, id) ? UNITS[id].find((u) => u.key === key) || null : null);
  // Unité affichée : { f, unit, step, d, key } ou null quand c'est l'unité du modèle
  function U(id) {
    const k = unitKey(id);
    if (!k || k === UNITS[id][0].key) return null;
    return Object.assign({}, unitBy(id, k));
  }
  function setUnit(id, key) {
    if (!unitBy(id, key)) return false;
    const P = LS.Prefs.get();
    const units = Object.assign({}, P.units && typeof P.units === 'object' ? P.units : {});
    units[id] = key;
    LS.Prefs.set({ units });
    return true;
  }
  const dualOn = () => !!(LS.Prefs.get() || {}).dualUnits;
  const toUiU = (u, x) => (u && x != null ? +(x * u.f).toFixed(u.d + 2) : x);
  const toUi = (id, x) => toUiU(U(id), x);
  const fromUi = (id, x) => { const u = U(id); return u && x != null ? +(x / u.f).toFixed(8) : x; };
  const hIn = () => unitKey('height') === 'ftin';
  const F0 = nf(0), F1 = nf(1), F2 = nf(2);
  const f1 = (x) => F1.format(x), f0 = (x) => F0.format(x);
  const sign = (x, d = 1, unit = '') => (x > 0.049 ? '+' : x < -0.049 ? '−' : '±') + nf(d).format(Math.abs(x)) + unit;
  const pct = (x, d = 1) => nf(d).format(x * 100) + ' %';
  const todayKey = (d) => { const x = d ? new Date(d) : new Date(); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const dayDiff = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
  const uid = () => Math.random().toString(36).slice(2, 10);
  const deltaClass = (x, goodIfUp = true) => (Math.abs(x) < 0.05 ? 'flat' : (x > 0) === goodIfUp ? 'up' : 'down');

  // Texte d'une valeur dans une unité donnée (clé), ou dans l'unité du modèle si la variable n'a pas de catalogue
  function fmtIn(id, key, val, v) {
    const u = key ? unitBy(id, key) : null;
    if (u && u.ftin) {
      const tin = Math.round(val * u.f), ft = Math.floor(tin / 12);
      return ft + '′ ' + (tin - ft * 12) + '″';
    }
    if (u) return nf(u.d).format(val * u.f) + ' ' + u.unit;
    const step = v && v.step != null ? v.step : 1;
    const d = step < 0.1 ? 2 : step < 1 ? 1 : 0;
    return nf(d).format(val) + (v && v.unit ? ' ' + v.unit : '');
  }
  // Valeur avec l'unité choisie ; double unité : « 70 kg (154 lb) »
  function fmtUnit(id, val, v) {
    if (val == null) return 'Inconnu';
    const k = unitKey(id);
    let s = fmtIn(id, k, val, v);
    if (k && dualOn() && own(MAIN, id)) {
      const alt = MAIN[id].find((x) => x !== k);
      if (alt) s += ' (' + fmtIn(id, alt, val, v) + ')';
    }
    return s;
  }
  function fmtVal(v, val, p) {
    if (val == null) return 'Inconnu';
    if (v.kind === 'select') { const o = v.options.find((o) => o[0] === val); return o ? o[1] : String(val); }
    if (v.kind === 'bool') return val ? 'Oui' : 'Non';
    let s = fmtUnit(v.id, val, v);
    if (v.id === 'weight' && p && p.height) s += ' · IMC ' + f1(val / Math.pow(p.height / 100, 2));
    return s;
  }

  /* ---------- Icônes ---------- */
  const I = {
    now: '<path d="M3 12h4l2-6 4 12 2-6h6"/>',
    cal: '<rect x="4" y="5.5" width="16" height="15" rx="2.5"/><path d="M4 10.5h16M8.5 3v4M15.5 3v4"/><path d="M8.5 15.5l2.5 2.3 4.5-4.6"/>',
    long: '<path d="M12 20.5S3.5 15.6 3.5 9.4A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.5 2.4c0 6.2-8.5 11.1-8.5 11.1z"/><path d="M6 12h3l1.6-2.6 2.6 4.6L14.8 12H18"/>',
    path: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7"/>',
    sim: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    time: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
    quests: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
    science: '<path d="M9 3h6M10 3v6l-5.5 9.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7.5 15h9"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    move: '<circle cx="14" cy="4.5" r="2"/><path d="M8 21l3-7 3 3v5M6 11l3-3 4 1 2 3 3 1"/>',
    sleep: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    subst: '<path d="M3 15h13v4H3zM19 15v4M21 15v4M17 11c0-2 2-2 2-4s-2-2-2-4"/>',
    food: '<path d="M12 21c-5 0-8-4-8-9 4 0 8 2 8 6 0-6 3-11 8-12 0 7-3 15-8 15z"/>',
    body: '<circle cx="12" cy="4.5" r="2"/><path d="M6 8h12M12 8v6M9 21l3-7 3 7"/>',
    clin: '<path d="M3 12h4l2-4 3 8 2-4h7"/><path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 1-.2 1.9-.6 2.8"/>',
    mind: '<path d="M12 5a3 3 0 0 0-5.8 1A3 3 0 0 0 4 11a3 3 0 0 0 2 5 3 3 0 0 0 6 1V5zM12 5a3 3 0 0 1 5.8 1A3 3 0 0 1 20 11a3 3 0 0 1-2 5 3 3 0 0 1-6 1"/>',
    ctx: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5z"/>',
    chev: '<path d="M6 9l6 6 6-6"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    left: '<path d="M15 6l-6 6 6 6"/>', right: '<path d="M9 6l6 6-6 6"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>'
  };
  const icon = (n, cls) => `<svg class="${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n] || ''}</svg>`;
  const LOGO = '<svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="16" fill="#bfe0ea"/><circle cx="23" cy="9" r="4" fill="#ffd166"/><path d="M1 22c6-5 12-4 17-1s9 2 13-1a16 16 0 0 1-30 2z" fill="#2f7048"/><path d="M15.5 22v-8" stroke="#23523a" stroke-width="1.8" stroke-linecap="round" fill="none"/><path d="M15.500 16c-4 .5-7-2-7.500-5.500c4.500-.5 7.500 1.500 7.500 5.500z" fill="#4f9a55"/><path d="M15.500 14c0-4 3-6.500 7-6.300c0 4-2.500 6.500-7 6.300z" fill="#69b05c"/></svg>';

  /* ---------- Coffre chiffré (AES-GCM 256, clé dérivée PBKDF2-SHA-256 du code personnel) ----------
     Sel versionné comme cloud.js : "p2.<itérations>.<sel base64>" (600 000 à l'écriture) ;
     ancien format (sel seul) = 310 000 itérations, toujours lu puis réécrit au nouveau format. */
  const KDF_V1_ITER = 310000, KDF_ITER = 600000, KDF_MIN = 100000, KDF_MAX = 5000000;
  const Vault = {
    ok: !!(window.crypto && window.crypto.subtle && window.isSecureContext !== false),
    MIN_CODE: 6, KDF_ITER, KDF_V1_ITER,
    b64(buf) { const a = new Uint8Array(buf); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); },
    ub64(s) { return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); },
    newSalt() { return 'p2.' + KDF_ITER + '.' + this.b64(crypto.getRandomValues(new Uint8Array(16))); },
    parseSalt(s) {
      const m = /^p2\.(\d{1,8})\.([A-Za-z0-9+/]+={0,2})$/.exec(String(s || ''));
      if (!m) return { it: KDF_V1_ITER, salt: this.ub64(String(s || '')), legacy: true };
      const it = parseInt(m[1], 10);
      if (it < KDF_MIN || it > KDF_MAX) throw new Error('BAD_FORMAT');
      return { it, salt: this.ub64(m[2]), legacy: it < KDF_ITER };
    },
    isLegacy(salt) { try { return this.parseSalt(salt).legacy; } catch (e) { return false; } },
    // Nouveau code : renvoie un message d'erreur, ou null s'il est accepté (les anciens codes plus courts restent valides au déverrouillage)
    checkNewCode(code) { return String(code || '').length < this.MIN_CODE ? 'Le code doit contenir au moins ' + this.MIN_CODE + ' caractères.' : null; },
    async derive(pass, salt) {
      const p = this.parseSalt(salt);
      const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: p.salt, iterations: p.it, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    },
    async encrypt(key, text) { const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text)); return { iv: this.b64(iv), ct: this.b64(ct) }; },
    async decrypt(key, iv, ct) { const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: this.ub64(iv) }, key, this.ub64(ct)); return new TextDecoder().decode(pt); },
    // Sauvegarde exportée chiffrée (même format qu'avant ; le sel porte la version du KDF)
    async seal(pass, text) { const salt = this.newSalt(), key = await this.derive(pass, salt), e = await this.encrypt(key, text); return { lifespanBackup: 1, enc: true, salt, iv: e.iv, ct: e.ct }; },
    async open(pass, d) { const key = await this.derive(pass, d.salt); return this.decrypt(key, d.iv, d.ct); }
  };

  /* ---------- Stockage local (MASTER §2.5) : en clair, ou chiffré si un code est défini ---------- */
  const KEY = 'lifespan.v1', VKEY = 'lifespan.v1.vault', FKEY = 'lifespan.v1.vault.fails';
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const lsDel = (k) => { try { localStorage.removeItem(k); } catch (e) { /* rien */ } };
  // Délai croissant après des codes faux (gardé dans localStorage pour résister au rechargement) :
  // 3 échecs → 5 s, puis le double à chaque échec, plafonné à 15 min.
  const Throttle = {
    FREE: 3, BASE: 5000, MAX: 15 * 60000,
    read() { try { const f = JSON.parse(lsGet(FKEY) || 'null'); return f && typeof f.n === 'number' ? f : { n: 0, until: 0 }; } catch (e) { return { n: 0, until: 0 }; } },
    wait(now) { const f = this.read(); return Math.max(0, (f.until || 0) - (now == null ? Date.now() : now)); },
    fail(now) {
      const f = this.read(); f.n += 1;
      f.until = f.n >= this.FREE ? (now == null ? Date.now() : now) + Math.min(this.MAX, this.BASE * Math.pow(2, f.n - this.FREE)) : 0;
      lsSet(FKEY, JSON.stringify(f)); return f;
    },
    reset() { lsDel(FKEY); }
  };
  const store = {
    data: null, key: null, salt: null, mode: 'local', _chain: Promise.resolve(),
    hasVault() { return !!lsGet(VKEY); },
    load(raw) {
      let d = raw || null;
      if (!d) { try { d = JSON.parse(lsGet(KEY) || 'null'); } catch (e) { d = null; } }
      if (!d || !d.profiles) d = { v: 1, activeId: null, profiles: {}, settings: {} };
      d.settings = Object.assign({ theme: 'system', accent: 'signal', lastBackup: null, fired: {} }, d.settings);
      d.settings.reminders = Object.assign({ checkin: { on: false, time: '20:00' } }, d.settings.reminders);
      Object.values(d.profiles).forEach((p) => {
        p.values = Object.assign(LS.defaultValues(), p.values); p.history = p.history || []; p.checkins = p.checkins || {};
        p.badges = p.badges || {}; p.xp = p.xp || 0; p.quests = p.quests || []; p.xpLog = p.xpLog || {};
      });
      if (!own(d.profiles, d.activeId)) d.activeId = Object.keys(d.profiles)[0] || null;
      this.data = d;
    },
    save() {
      if (this.mode === 'account') { LS.Cloud.persist(this.data); return; }
      if (!this.key) { lsSet(KEY, JSON.stringify(this.data)); return; }
      const snapshot = JSON.stringify(this.data), key = this.key, salt = this.salt;
      this._chain = this._chain.then(async () => {
        const e = await Vault.encrypt(key, snapshot);
        lsSet(VKEY, JSON.stringify({ v: Vault.isLegacy(salt) ? 1 : 2, salt, iv: e.iv, ct: e.ct }));
        lsDel(KEY);
      }).catch(() => toast('Enregistrement chiffré impossible sur ce navigateur'));
    },
    unlockWait() { return Throttle.wait(); },
    async unlock(code) {
      const ms = Throttle.wait();
      if (ms > 0) { const x = new Error('WAIT'); x.code = 'WAIT'; x.ms = ms; throw x; }
      let v;
      try { v = JSON.parse(lsGet(VKEY)); if (!v || typeof v !== 'object' || !v.iv || !v.ct) throw new Error('format'); }
      catch (e) { const x = new Error('Coffre illisible : les données chiffrées de cet appareil sont abîmées.'); x.code = 'VAULT_BROKEN'; throw x; }
      let text, key;
      try {
        key = await Vault.derive(code, v.salt);
        text = await Vault.decrypt(key, v.iv, v.ct); // lève une erreur si le code est faux
      } catch (e) {
        const f = Throttle.fail(); const x = new Error('BAD_CODE'); x.code = 'BAD_CODE'; x.fails = f.n; x.ms = Throttle.wait(); throw x;
      }
      Throttle.reset();
      this.load(JSON.parse(text));
      // Ancien format (310 000 itérations) : réécrit tout de suite au nouveau (sel neuf, 600 000)
      if (Vault.isLegacy(v.salt)) { this.salt = Vault.newSalt(); this.key = await Vault.derive(code, this.salt); this.save(); await this._chain; }
      else { this.salt = v.salt; this.key = key; }
    },
    flushAll() { return this.mode === 'account' ? LS.Cloud.flush() : this._chain; },
    async setCode(code) {
      const bad = Vault.checkNewCode(code);
      if (bad) { const x = new Error(bad); x.code = 'CODE_SHORT'; throw x; }
      this.salt = Vault.newSalt(); this.key = await Vault.derive(code, this.salt); Throttle.reset(); this.save(); await this._chain;
    },
    removeCode() { this.key = null; this.salt = null; lsSet(KEY, JSON.stringify(this.data)); lsDel(VKEY); Throttle.reset(); }
  };
  /* ---------- Textes anglais des écrans de sécurité (T10) : ajoutés au dictionnaire déjà chargé par i18n.js ---------- */
  Object.assign((LS.I18N_EN = LS.I18N_EN || {}), {
    'Données verrouillées': 'Data locked', 'Code (au moins 6 caractères)': 'Code (at least 6 characters)', 'Nouveau code (au moins 6 caractères)': 'New code (at least 6 characters)',
    'Le code doit contenir au moins 6 caractères.': 'The code must be at least 6 characters long.', 'Les deux codes ne correspondent pas.': 'The two codes do not match.',
    'Chiffrement…': 'Encrypting…', 'Le chiffrement a échoué sur ce navigateur.': 'Encryption failed in this browser.',
    'Rubriques des réglages': 'Settings sections', 'Étapes': 'Steps', 'Fichier de sauvegarde': 'Backup file',
    'Mot de passe de la sauvegarde (au moins 6 caractères)': 'Backup password (at least 6 characters)',
    'Le fichier est chiffré : sans ce mot de passe, personne ne peut le lire. Il ne peut pas être récupéré, garde-le en lieu sûr.': 'The file is encrypted: without this password, nobody can read it. It cannot be recovered, keep it somewhere safe.',
    'Exporter sans chiffrement (déconseillé)': 'Export without encryption (not recommended)',
    "Attention : un fichier non chiffré contient tes données de santé lisibles par n'importe qui (e-mail, cloud, ordinateur partagé). Ne le partage pas.": 'Warning: an unencrypted file contains your health data, readable by anyone (e-mail, cloud, shared computer). Do not share it.',
    'Télécharger la sauvegarde chiffrée': 'Download encrypted backup', 'Télécharger la sauvegarde non chiffrée': 'Download unencrypted backup',
    'Le chiffrement nécessite une adresse sécurisée (https) : cette sauvegarde sera': 'Encryption requires a secure address (https): this backup will be',
    'non chiffrée': 'unencrypted', "et tes données de santé y seront lisibles par n'importe qui. Ne la partage pas.": 'and your health data will be readable by anyone. Do not share it.',
    'Sauvegarde non chiffrée : garde-la pour toi.': 'Unencrypted backup: keep it to yourself.',
    'Le mot de passe doit contenir au moins 6 caractères.': 'The password must be at least 6 characters long.',
    'Des données existent sur cet appareil': 'There is data on this device', 'Ajouter ces profils à mon compte': 'Add these profiles to my account',
    "Télécharger d'abord une sauvegarde chiffrée": 'Download an encrypted backup first', 'Ne garder que le compte': 'Keep only the account',
    'Annuler la connexion': 'Cancel sign-in', 'Un instant…': 'One moment…', 'Opération impossible.': 'Operation not possible.',
    'Effacer et continuer': 'Erase and continue', 'Télécharger': 'Download',
    'Sauvegarde chiffrée téléchargée. Tu peux maintenant choisir.': 'Encrypted backup downloaded. You can now choose.',
    'Profils de cet appareil ajoutés à ton compte': "This device's profiles were added to your account",
    'Fichier trop volumineux (plus de 20 Mo) : ce n’est pas une sauvegarde Lifespan.': 'File too large (over 20 MB): this is not a Lifespan backup.',
    'Coffre illisible : les données chiffrées de cet appareil sont abîmées. Utilise « Code oublié ? » pour repartir de zéro, puis importe une sauvegarde.': 'Unreadable vault: the encrypted data on this device is damaged. Use “Forgot code?” to start over, then import a backup.'
  });
  (LS.I18N_EN_PATTERNS = LS.I18N_EN_PATTERNS || []).push(
    [/^Code incorrect\. /, 'Wrong code. '], [/Trop d'essais\. Réessaie dans (\d+) s\./, 'Too many attempts. Try again in $1 s.'],
    [/^Ouvrir (.+)$/, 'Open $1'],
    [/^Cet appareil contient (\d+) profils? \($/, 'This device holds $1 profile(s) ('],
    [/^\) ; ton compte en contient (\d+)\. Rien n'a encore été effacé\. Que veux-tu faire \?$/, ') ; your account holds $1. Nothing has been erased yet. What would you like to do?'],
    [/^Les (\d+) profils? de cet appareil seront effacés définitivement\.$/, 'The $1 profile(s) on this device will be permanently erased.']
  );

  const active = () => (own(store.data.profiles, store.data.activeId) ? store.data.profiles[store.data.activeId] : undefined);

  function makeExample() {
    const now = new Date(), y = now.getFullYear();
    const birth = new Date(now); birth.setFullYear(y - 42); birth.setMonth(birth.getMonth() - 3);
    const v = Object.assign(LS.defaultValues(), {
      mvpa: 70, steps: 5400, strength: 0, sitting: 9.5, sleep: 6.4, insomnia: 1, shift: false,
      smoke: 'current', cpd: 8, quit_years: 0, alcohol: 9, cannabis: 0, stim: 0, opioids: 0,
      fv: 2.5, wg: 1, nuts: 1, meat: 7, ssb: 4, upf: 38, fish: 1, coffee: 3,
      weight: 86, waist: 98, sbp: 134, ldl: 1.45, hba1c: 5.7, rhr: 72,
      stress: 6, phq: 6, lonely: 4, social: 5, ls: 6, optimism: 6, purpose: 6, meditation: 0, nature: 30,
      edu: 15, income: 60, pm25: 11
    });
    const ago = (m) => { const d = new Date(now); d.setMonth(d.getMonth() - m); return d.toISOString(); };
    const snap = (m, o) => ({ date: ago(m), values: Object.assign({}, v, o) });
    const history = [
      snap(6, { cpd: 15, weight: 90, mvpa: 15, steps: 4100, sleep: 6.0, alcohol: 14, fv: 1.5, ssb: 8, upf: 45, sbp: 141, stress: 7, phq: 8 }),
      snap(4, { cpd: 12, weight: 89, mvpa: 30, steps: 4600, sleep: 6.1, alcohol: 12, fv: 2, ssb: 6, upf: 42, sbp: 139, stress: 7, phq: 7 }),
      snap(2, { cpd: 10, weight: 87.5, mvpa: 50, steps: 5000, sleep: 6.3, alcohol: 10, fv: 2, ssb: 5, upf: 40, sbp: 136, stress: 6, phq: 6 }),
      snap(0, {})
    ];
    history[3].date = new Date(now.getTime() - 3600e3).toISOString();
    const dl = new Date(now); dl.setMonth(dl.getMonth() + 9);
    const checkins = {};
    for (let i = 13; i >= 0; i--) {
      if (i === 7 || i === 10) continue;
      const d = new Date(now); d.setDate(d.getDate() - i);
      const k = todayKey(d);
      if (i === 0) continue;
      checkins[k] = { steps: 4800 + ((i * 937) % 4200), active: 20 + ((i * 13) % 30), sleep: 6 + ((i * 7) % 12) / 10, drinks: i % 3 === 0 ? 2 : 0, cigs: Math.max(3, 9 - Math.floor((14 - i) / 3)), stress: 5 + (i % 3), mood: 6 + (i % 3), quests: [], xp: 40 };
    }
    // Quêtes personnelles d'exemple, avec un historique sur 12 jours
    const exQuests = [
      { id: 'exq1', title: 'Boire 8 verres d\'eau', dom: 'food', kind: 'count', target: 8, unit: 'verres', freq: 'daily', days: [], xp: 10, reminder: null, created: ago(1), log: {} },
      { id: 'exq2', title: 'Marcher 30 minutes', dom: 'move', kind: 'check', target: 1, freq: 'daily', days: [], xp: 20, reminder: '12:30', created: ago(1), log: {} },
      { id: 'exq3', title: 'Séance de renforcement', dom: 'move', kind: 'check', target: 1, freq: 'days', days: [0, 2, 4], xp: 35, reminder: '18:30', created: ago(1), log: {} },
      { id: 'exq4', title: 'Appeler ou voir un proche', dom: 'mind', kind: 'check', target: 1, freq: 'weekly', perWeek: 2, days: [], xp: 20, reminder: null, created: ago(1), log: {} }
    ];
    const exXp = {};
    for (let i = 12; i >= 1; i--) {
      const d = new Date(now); d.setDate(d.getDate() - i); const k = todayKey(d), dw = (d.getDay() + 6) % 7;
      exQuests[0].log[k] = i % 4 === 0 ? 5 : 8;
      if (i !== 9) exQuests[1].log[k] = 1;
      if ([0, 2, 4].includes(dw) && i > 2) exQuests[2].log[k] = 1;
      if (i % 4 === 1) exQuests[3].log[k] = 1;
      exXp[k] = 40 + ((i * 17) % 50);
    }
    exQuests[0].log[todayKey(now)] = 3;
    return {
      id: 'ex-' + uid(), name: 'Alex', example: true, sex: 'M', birth: birth.toISOString(), country: 'FR', height: 178,
      values: v, history,
      goal: { created: ago(1), deadline: dl.toISOString(), targets: { smoke: 'former', weight: 80, mvpa: 180, steps: 8000, sleep: 7.25, alcohol: 4, fv: 5, upf: 20 }, from: history[2].values },
      checkins, xp: 1180, xpLog: exXp, quests: exQuests, badges: { first_profile: ago(6), first_sim: ago(5), goal_set: ago(1), checkin_1: ago(0.5), progress: ago(2), custom_1: ago(0.4), quest_10: ago(0.2) }, created: ago(6)
    };
  }

  /* ---------- Calculs mis en cache ---------- */
  let cache = { key: null };
  // Variables retirées par l'utilisateur : prof.excluded = [idVariable, …] (absent = aucune)
  const excludedOf = (prof) => (prof && Array.isArray(prof.excluded) ? prof.excluded.filter((id) => typeof id === 'string') : []);
  const isExcluded = (prof, id) => excludedOf(prof).includes(id);
  const POP_HEIGHT = { M: 177, F: 164 }; // taille moyenne de population (cm)
  // Profil aplati pour le calcul : une variable retirée prend la moyenne de population, prof.values n'est pas touché.
  function flatFor(prof, values) {
    const p = E.flat(prof, values);
    const ex = excludedOf(prof);
    if (!ex.length) return p;
    const def = LS.defaultValues();
    if (ex.includes('height')) p.height = POP_HEIGHT[prof.sex] || 170;
    ex.forEach((id) => {
      if (id === 'height' || !own(VAR, id)) return;
      // Poids retiré : IMC moyen de population, pour ne pas fausser l'IMC selon la taille
      p[id] = id === 'weight' ? +(LS.BASE_PROFILE.bmi * Math.pow(p.height / 100, 2)).toFixed(2) : def[id];
    });
    return p;
  }
  function ctxFor(prof) {
    const ex = excludedOf(prof);
    const key = prof.id + todayKey() + prof.country + prof.sex + prof.height + prof.birth + JSON.stringify(prof.values) + '|' + JSON.stringify(ex);
    if (cache.key === key) return cache;
    const p = flatFor(prof);
    const ev = E.evaluate(p);
    let lev = E.levers(p);
    if (ex.length) {
      // Aucun levier sur une variable retirée
      const ids = VARS.map((v) => v.id).filter((id) => !ex.includes(id));
      const b = E.core(p), all = E.core(E.applyLevers(p, ids));
      lev = { list: lev.list.filter((l) => !ex.includes(l.id)), all: { dLE: all.leTotal - b.leTotal, dHALE: all.haleTotal - b.haleTotal } };
    }
    cache = { key, p, ev, lev, dom: null };
    return cache;
  }
  const invalidate = () => { cache = { key: null }; };
  const lastCtx = () => cache; // dernier calcul mis en cache (lu par saveValues)

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(msg, html) {
    let t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.innerHTML = html ? msg : esc(msg);
    if (!t._tap) { t._tap = true; t.addEventListener('click', () => { clearTimeout(toastTimer); t.classList.add('out'); setTimeout(() => (t.hidden = true), 250); }); }
    t.classList.remove('out'); t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.classList.add('out'); toastTimer = setTimeout(() => (t.hidden = true), 250); }, 2600);
  }

  /* ---------- Coquille et routage ---------- */
  // Cinq onglets ; les autres adresses restent, rangées sous « Moi » (parent).
  const ROUTES = [
    { id: 'now', label: 'Aujourd\'hui', icon: 'now' },
    { id: 'suivi', label: 'Suivi', icon: 'cal' },
    { id: 'path', label: 'Mon chemin', icon: 'path' },
    { id: 'longevity', label: 'Longévité', icon: 'long' },
    { id: 'me', label: 'Moi', icon: 'user' },
    { id: 'health', parent: 'longevity' }, { id: 'sim', parent: 'longevity' }, { id: 'time', parent: 'longevity' }, { id: 'quests', parent: 'me' }, { id: 'science', parent: 'longevity' }
  ];
  const tabOf = (id) => { const r = ROUTES.find((x) => x.id === id); return r ? r.parent || r.id : id; };
  // Retour vers « Moi » sur les écrans rangés ; reposé si l'écran se redessine lui-même.
  function backLink(view) {
    const child = view.dataset.route && tabOf(view.dataset.route) !== view.dataset.route, old = view.querySelector(':scope > .me-back');
    if (!child) { if (old) old.remove(); return; }
    if (old && view.firstChild === old) return;
    const a = old || document.createElement('a');
    const up = ROUTES.find((r) => r.id === tabOf(view.dataset.route)); a.className = 'btn me-back'; a.href = '#' + up.id; a.innerHTML = icon('left') + '<span>' + up.label + '</span>';
    view.insertBefore(a, view.firstChild);
  }
  function shell() {
    const nav = ROUTES.filter((r) => !r.parent).map((r) => `<a class="tab" href="#${r.id}" data-route="${r.id}">${icon(r.icon)}<span>${r.label}</span></a>`).join('');
    document.getElementById('app').innerHTML = `
      <aside class="rail">
        <a class="brand" href="#now">${LOGO}<span class="brand-word">LIFESPAN</span></a>
        <nav aria-label="Navigation principale">${nav}</nav>
        <div class="rail-foot">
          <button class="profile-chip" data-open="profiles" type="button"><span class="avatar-dot" data-initial></span><span data-name></span></button>
          <span class="label"><span class="live"></span>&nbsp; <span data-sync>Données locales</span></span>
        </div>
      </aside>
      <header class="topbar">
        <a class="brand" href="#now">${LOGO}<span class="brand-word">LIFESPAN</span></a>
        <button class="profile-chip" data-open="profiles" type="button"><span class="avatar-dot" data-initial></span><span data-name></span></button>
      </header>
      <main id="view" tabindex="-1"></main>
      <nav class="tabbar" aria-label="Navigation principale">${nav}</nav>`;
    const main = document.getElementById('view');
    if (window.MutationObserver && main && main.nodeType) new MutationObserver(() => backLink(main)).observe(main, { childList: true });
    document.addEventListener('click', (e) => {
      const o = e.target.closest('[data-open]');
      if (o) { e.preventDefault(); openSheet(o.dataset.open, o.dataset); }
    });
  }
  function currentRoute() { const h = (location.hash || '#now').slice(1); return h === 'profile' ? 'profile' : ROUTES.some((r) => r.id === h) ? h : 'now'; }
  function render() {
    const prof = active();
    if (!prof) {
      $$('[data-name]').forEach((el) => (el.textContent = 'Profil'));
      $$('[data-initial]').forEach((el) => (el.textContent = '+'));
      $$('.tab').forEach((t) => t.setAttribute('aria-current', 'false'));
      const v = $('#view');
      delete v.dataset.route;
      // Premier profil : âge et sexe, puis le choix du but (start.js)
      if (APP.quickForm) { v.innerHTML = '<div class="empty-state qs-empty"><h1>Bienvenue sur Lifespan</h1>' + APP.quickForm() + '</div>'; APP.bindQuickForm(v); }
      return;
    }
    $$('[data-name]').forEach((el) => (el.textContent = prof.name));
    $$('[data-initial]').forEach((el) => (el.textContent = (prof.name || '?').trim().charAt(0).toUpperCase()));
    let r = currentRoute();
    if (r === 'profile') { r = 'now'; setTimeout(() => openSheet('profiles'), 0); }
    $$('.tab').forEach((t) => t.setAttribute('aria-current', t.dataset.route === tabOf(r) ? 'page' : 'false'));
    const view = $('#view');
    view.dataset.route = r;
    (APP.views[r] || APP.views.now)(view, prof);
    backLink(view);
    APP.fillSlots(view, prof);
    APP.emit('render', { route: r, prof });
    if (r === 'science' && award(prof, 'scientist')) store.save();
  }
  const hostTheme = document.documentElement.getAttribute('data-theme'); // thème imposé par un hôte éventuel
  function applySettings() {
    const s = LS.Prefs.get(), root = document.documentElement;
    root.style.setProperty('--zoom', s.zoom || 1);
    if (s.motion === 'reduce') root.setAttribute('data-motion', 'reduce'); else root.removeAttribute('data-motion');
    if (s.theme === 'system') { if (hostTheme) root.setAttribute('data-theme', hostTheme); else root.removeAttribute('data-theme'); } else root.setAttribute('data-theme', s.theme);
    if (s.accent === 'signal') root.removeAttribute('data-accent'); else root.setAttribute('data-accent', s.accent);
  }

  /* ---------- Morceaux réutilisables ---------- */
  function riskChip(rr) {
    const t = LS.Avatar.organTone(rr);
    const cls = t === 'text' ? '' : t;
    const txt = rr < 0.9 ? 'Plus bas' : rr < 1.15 ? 'Dans la moyenne' : rr < 1.5 ? 'Plus élevé' : 'Élevé';
    return `<span class="chip ${cls}">${txt}</span>`;
  }
  function organsFrom(ev, p) {
    return { dem: ev.causes.dem.rr, cvd: ev.causes.cvd.rr, t2d: ev.causes.t2d.rr, lung: p.smoke === 'current' ? 2.4 : p.smoke === 'former' ? 1.2 : 0.95 };
  }
  function avatarParams(p, ev) {
    return { sex: p.sex, bmi: p.weight / Math.pow(p.height / 100, 2), waistExcess: p.waist != null ? Math.max(0, p.waist - (p.sex === 'F' ? 80 : 94)) / 20 : 0,
      vitality: clamp((ev.score || 80) / 100 + (ev.age - ev.riskAge) / 40, 0.2, 1), age: ev.age, riskAge: ev.riskAge, rhr: p.rhr || 66, score: ev.score || 0, organs: organsFrom(ev, p) };
  }
  function mountAvatar(canvas, params) {
    if (!canvas) return null;
    const a = new LS.Avatar(canvas, params);
    canvas._av = a;
    return a;
  }
  const legendOrgans = () => `<div class="organ-legend"><span><i style="background:var(--good)"></i>Plus bas</span><span><i style="background:var(--text)"></i>Moyenne</span><span><i style="background:var(--warn)"></i>Plus élevé</span><span><i style="background:var(--bad)"></i>Élevé</span></div>`;

  /* ---------- État partagé du simulateur (lu par Maintenant, Simuler et les feuilles) ---------- */
  const simState = { forId: null, values: null, open: { move: true, subst: true }, pendingPreset: null };

  Object.assign(APP, { own, E, VARS, VAR, C, $, $$, esc, clamp, LOC, nf, U, toUi, fromUi, hIn, F0, F1, F2, f1, f0, sign, pct, todayKey, dayDiff, uid, deltaClass, fmtVal, fmtUnit, fmtIn, unitsOf, unitKey, setUnit, dualOn, UNITS, excludedOf, isExcluded, flatFor, POP_HEIGHT, I, icon, LOGO, Vault, Throttle, KEY, VKEY, FKEY, lsGet, lsSet, lsDel, store, active, makeExample, ctxFor, invalidate, lastCtx, toast, ROUTES, shell, currentRoute, render, hostTheme, applySettings, riskChip, organsFrom, avatarParams, mountAvatar, legendOrgans, simState });
})();
