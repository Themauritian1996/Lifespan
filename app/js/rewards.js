/* Lifespan — moteur des récompenses (G1). Logique pure, testable sous Node sans DOM.
   Contrat : docs/CONTRATS-GAMIFICATION-PLAN.md (section G1).
   Données : prof.game.wallet = { v:1, coins, earned, freezes, owned:[itemId], equipped:{ outfit, deco, companion, skin },
             chests:{ 'YYYY-MM-DD': true }, boss:{ week, hp, max, won }, recovery:{ day } }
             prof.game.companion = { v:1, species, name, stage, care }
   Aucun achat réel, aucune publicité, aucun appel réseau. Anciens profils tolérés sans erreur. */
(function (root) {
  const LS = (root.LS = root.LS || {});

  /* ---------- Utilitaires purs et sûrs ---------- */
  const FORBIDDEN = { __proto__: 1, constructor: 1, prototype: 1 };
  const isPlain = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
  const own = (o, k) => isPlain(o) && typeof k === 'string' && !FORBIDDEN[k] && Object.prototype.hasOwnProperty.call(o, k);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const num = (x, d) => (typeof x === 'number' && isFinite(x) ? x : d);
  const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
  const isDayKey = (s) => typeof s === 'string' && DAY_RE.test(s);

  const dk = (d) => {
    if (isDayKey(d)) return d;
    const x = d ? new Date(d) : new Date();
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  };
  const noon = (d) => {
    const x = isDayKey(d) ? new Date(d + 'T12:00:00') : new Date(d || Date.now());
    x.setHours(12, 0, 0, 0);
    return x;
  };
  const addDays = (d, n) => { const x = noon(d); x.setDate(x.getDate() + n); return x; };
  const dowOf = (d) => (noon(d).getDay() + 6) % 7; // 0 = lundi … 6 = dimanche
  const monday = (d) => addDays(d, -dowOf(d));
  const weekKey = (d) => dk(monday(d));
  const dayOrdinal = (dayStr) => {
    const [y, m, da] = dayStr.split('-').map(Number);
    return Math.floor(Date.UTC(y, m - 1, da) / 864e5);
  };

  // Hachage FNV-1a 32 bits + générateur Mulberry32 (déterministe, sans état global)
  const hash = (s) => {
    let h = 2166136261;
    const str = String(s || '');
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };
  const rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /* ---------- Constantes d'économie et de progression ---------- */
  const DAILY_COIN_CAP = 60;
  const MAX_FREEZES = 2;
  const CHECKIN_COINS = 10;
  const RECOVERY_COINS = 25;
  const RECOVERY_XP = 25;
  const PERFECT_WEEK_COINS = 100;
  const PERFECT_WEEK_XP = 80;
  const BOSS_BASE_XP = 60;
  const UNIVERSES = Object.freeze(['classic', 'tower', 'trail', 'space', 'garden']);
  const PRESET_TO_META = { classic: 'classic', knight: 'tower', tower: 'tower', cowboy: 'trail', trail: 'trail', space: 'space', garden: 'garden' };
  const EQUIP_SLOTS = Object.freeze(['outfit', 'deco', 'companion', 'skin']);

  const levelOf = (xp) => Math.floor(Math.sqrt(Math.max(0, num(xp, 0)) / 60)) + 1;
  const rankOf = (prof) => {
    const xp = prof && typeof prof === 'object' ? Math.max(0, num(prof.xp, 0)) : 0;
    return Math.min(8, Math.floor((Math.max(1, levelOf(xp)) - 1) / 2));
  };
  const coinsForXp = (xp) => {
    const v = num(xp, 0);
    if (v <= 0) return 0;
    return clamp(Math.round(v * 0.5), 4, 20);
  };

  // Résout la métaphore d'univers (accepte un id de préréglage, une métaphore ou un objet univers)
  function universeKey(u, prof) {
    if (typeof u === 'string' && own(PRESET_TO_META, u)) return PRESET_TO_META[u];
    if (isPlain(u)) {
      for (const k of ['metaphor', 'base', 'id']) {
        const v = own(u, k) ? u[k] : null;
        if (typeof v === 'string' && own(PRESET_TO_META, v)) return PRESET_TO_META[v];
      }
    }
    if (isPlain(prof) && isPlain(prof.universe)) {
      const activeId = typeof prof.universe.active === 'string' ? prof.universe.active : 'classic';
      if (own(PRESET_TO_META, activeId)) return PRESET_TO_META[activeId];
      if (Array.isArray(prof.universe.custom)) {
        const c = prof.universe.custom.find((x) => isPlain(x) && x.id === activeId);
        if (c && typeof c.metaphor === 'string' && own(PRESET_TO_META, c.metaphor)) return PRESET_TO_META[c.metaphor];
      }
    }
    return 'classic';
  }

  /* ---------- Boutique (28 objets répartis par univers et catégorie) ---------- */
  const SHOP = Object.freeze([
    // Universels
    { id: 'freeze_1', kind: 'freeze', price: 50, minRank: 0, universe: null, name: 'Gel de série' },
    { id: 'skin_aurora', kind: 'skin', price: 120, minRank: 2, universe: null, name: 'Aura boréale' },
    { id: 'deco_trophy', kind: 'deco', price: 220, minRank: 4, universe: null, name: 'Trophée de constance' },
    // Classique
    { id: 'outfit_lab_coat', kind: 'outfit', price: 60, minRank: 0, universe: 'classic', name: 'Blouse de chercheur' },
    { id: 'outfit_chrono_suit', kind: 'outfit', price: 180, minRank: 3, universe: 'classic', name: 'Tenue de stratège' },
    { id: 'deco_holo_desk', kind: 'deco', price: 90, minRank: 1, universe: 'classic', name: 'Sphère d\'analyse' },
    { id: 'comp_owl_amber', kind: 'companion', price: 150, minRank: 2, universe: 'classic', name: 'Hibou ambré' },
    { id: 'skin_prism', kind: 'skin', price: 260, minRank: 5, universe: 'classic', name: 'Reflet prismatique' },
    // Tour (Chevalier)
    { id: 'outfit_squire_cloak', kind: 'outfit', price: 60, minRank: 0, universe: 'tower', name: 'Cape de sentinelle' },
    { id: 'outfit_paladin_plate', kind: 'outfit', price: 200, minRank: 4, universe: 'tower', name: 'Armure solaire' },
    { id: 'deco_gold_banner', kind: 'deco', price: 85, minRank: 1, universe: 'tower', name: 'Bannière dorée' },
    { id: 'comp_griffin_cub', kind: 'companion', price: 160, minRank: 2, universe: 'tower', name: 'Jeune griffon' },
    { id: 'skin_ember_crest', kind: 'skin', price: 280, minRank: 5, universe: 'tower', name: 'Halo de braise' },
    // Piste (Frontière)
    { id: 'outfit_ranger_vest', kind: 'outfit', price: 60, minRank: 0, universe: 'trail', name: 'Gilet d\'éclaireur' },
    { id: 'outfit_sunset_poncho', kind: 'outfit', price: 190, minRank: 3, universe: 'trail', name: 'Poncho du couchant' },
    { id: 'deco_campfire', kind: 'deco', price: 80, minRank: 1, universe: 'trail', name: 'Feu de camp' },
    { id: 'comp_desert_fox', kind: 'companion', price: 155, minRank: 2, universe: 'trail', name: 'Renard des dunes' },
    { id: 'skin_gold_dust', kind: 'skin', price: 260, minRank: 5, universe: 'trail', name: 'Poussière d\'or' },
    // Espace
    { id: 'outfit_cadet_suit', kind: 'outfit', price: 65, minRank: 0, universe: 'space', name: 'Combinaison de vol' },
    { id: 'outfit_nebula_armor', kind: 'outfit', price: 210, minRank: 4, universe: 'space', name: 'Scaphandre nébuleuse' },
    { id: 'deco_star_beacon', kind: 'deco', price: 95, minRank: 1, universe: 'space', name: 'Balise stellaire' },
    { id: 'comp_orbit_bot', kind: 'companion', price: 165, minRank: 2, universe: 'space', name: 'Sonde luciole' },
    { id: 'skin_nova_glow', kind: 'skin', price: 300, minRank: 6, universe: 'space', name: 'Éclat de supernova' },
    // Jardin zen
    { id: 'outfit_linen_kimono', kind: 'outfit', price: 60, minRank: 0, universe: 'garden', name: 'Tunique de lin' },
    { id: 'outfit_blossom_robe', kind: 'outfit', price: 185, minRank: 3, universe: 'garden', name: 'Manteau de floraison' },
    { id: 'deco_stone_lantern', kind: 'deco', price: 85, minRank: 1, universe: 'garden', name: 'Lanterne de pierre' },
    { id: 'comp_koi_spirit', kind: 'companion', price: 150, minRank: 2, universe: 'garden', name: 'Carpe lumineuse' },
    { id: 'skin_jade_mist', kind: 'skin', price: 270, minRank: 5, universe: 'garden', name: 'Brume de jade' }
  ].map((it) => Object.freeze(it)));
  const SHOP_BY_ID = {};
  SHOP.forEach((it) => { SHOP_BY_ID[it.id] = it; });

  /* ---------- Compagnon : espèces par univers et 5 stades ---------- */
  const COMPANION_SPECIES = Object.freeze({
    classic: Object.freeze({ species: 'owl', label: 'Hibou curieux', defaultName: 'Lumen' }),
    tower: Object.freeze({ species: 'dragon', label: 'Dragonnet des tours', defaultName: 'Braise' }),
    trail: Object.freeze({ species: 'fox', label: 'Renard des plaines', defaultName: 'Sirocco' }),
    space: Object.freeze({ species: 'bot', label: 'Drone compagnon', defaultName: 'Nova' }),
    garden: Object.freeze({ species: 'sprout', label: 'Esprit de mousse', defaultName: 'Kumo' })
  });
  const DEFAULT_COMP_NAMES = new Set(Object.values(COMPANION_SPECIES).map((s) => s.defaultName));
  const COMPANION_STAGES = Object.freeze([
    Object.freeze({ stage: 1, minScore: 0, name: 'Éclosion' }),
    Object.freeze({ stage: 2, minScore: 120, name: 'Éveil' }),
    Object.freeze({ stage: 3, minScore: 400, name: 'Compagnon' }),
    Object.freeze({ stage: 4, minScore: 1000, name: 'Gardien' }),
    Object.freeze({ stage: 5, minScore: 2200, name: 'Légende' })
  ]);

  /* ---------- Boss de la semaine : noms originaux ---------- */
  const BOSS_NAMES = Object.freeze([
    'Brume d\'inertie',
    'Titan de la fatigue',
    'Spectre du retard',
    'Golem de routine',
    'Hydre des écrans',
    'Ombre du doute',
    'Colosse d\'apathie',
    'Tempête de dispersion'
  ]);

  /* ---------- Quêtes du jour par défaut (repli hors gamify.js) ---------- */
  const DEFAULT_QUESTS = {
    _: ['Bois 1,5 L d\'eau', 'Marche 20 min dehors', '10 min dans la nature']
  };

  /* ---------- Initialisation tolérante du portefeuille et du compagnon ---------- */
  function freshWallet() {
    return {
      v: 1, coins: 0, earned: 0, freezes: 0, frozenDays: {},
      owned: [], equipped: { outfit: null, deco: null, companion: null, skin: null },
      chests: {}, boss: { week: '', hp: 0, max: 0, won: false },
      bossWins: {}, perfectWeeks: {}, recovery: { day: null, done: false, claimed: false },
      recoveryDays: {}, coinLog: {}
    };
  }
  function sanitizeWallet(raw) {
    const w = isPlain(raw) ? raw : {};
    w.v = 1;
    w.coins = Math.max(0, Math.floor(num(w.coins, 0)));
    w.earned = Math.max(0, Math.floor(num(w.earned, 0)));
    w.freezes = clamp(Math.floor(num(w.freezes, 0)), 0, MAX_FREEZES);
    if (!isPlain(w.frozenDays)) w.frozenDays = {};
    if (!Array.isArray(w.owned)) w.owned = [];
    w.owned = Array.from(new Set(w.owned.filter((id) => typeof id === 'string' && own(SHOP_BY_ID, id) && SHOP_BY_ID[id].kind !== 'freeze')));
    const eq = isPlain(w.equipped) ? w.equipped : {};
    const cleanEq = { outfit: null, deco: null, companion: null, skin: null };
    EQUIP_SLOTS.forEach((slot) => {
      const id = own(eq, slot) ? eq[slot] : null;
      if (typeof id === 'string' && w.owned.includes(id) && SHOP_BY_ID[id] && SHOP_BY_ID[id].kind === slot) cleanEq[slot] = id;
    });
    w.equipped = cleanEq;
    if (!isPlain(w.chests)) w.chests = {};
    if (!isPlain(w.boss)) w.boss = { week: '', hp: 0, max: 0, won: false };
    else {
      w.boss.week = isDayKey(w.boss.week) ? w.boss.week : '';
      w.boss.max = Math.max(0, Math.floor(num(w.boss.max, 0)));
      w.boss.hp = clamp(Math.floor(num(w.boss.hp, 0)), 0, Math.max(0, w.boss.max));
      w.boss.won = !!w.boss.won;
    }
    if (!isPlain(w.bossWins)) w.bossWins = {};
    if (!isPlain(w.perfectWeeks)) w.perfectWeeks = {};
    if (!isPlain(w.recovery)) w.recovery = { day: null, done: false, claimed: false };
    else {
      w.recovery.day = isDayKey(w.recovery.day) ? w.recovery.day : null;
      w.recovery.done = !!w.recovery.done;
      w.recovery.claimed = !!w.recovery.claimed;
    }
    if (!isPlain(w.recoveryDays)) w.recoveryDays = {};
    if (!isPlain(w.coinLog)) w.coinLog = {};
    return w;
  }
  function ensureWallet(prof) {
    if (!isPlain(prof)) return freshWallet();
    if (!isPlain(prof.game)) prof.game = {};
    prof.game.wallet = sanitizeWallet(prof.game.wallet);
    return prof.game.wallet;
  }
  function readWallet(prof) {
    if (!isPlain(prof) || !isPlain(prof.game) || !isPlain(prof.game.wallet)) return freshWallet();
    const raw = prof.game.wallet;
    // Copie superficielle propre pour lecture sans muter un ancien profil
    return sanitizeWallet({
      coins: raw.coins, earned: raw.earned, freezes: raw.freezes,
      frozenDays: isPlain(raw.frozenDays) ? Object.assign({}, raw.frozenDays) : {},
      owned: Array.isArray(raw.owned) ? raw.owned.slice() : [],
      equipped: isPlain(raw.equipped) ? Object.assign({}, raw.equipped) : {},
      chests: isPlain(raw.chests) ? Object.assign({}, raw.chests) : {},
      boss: isPlain(raw.boss) ? Object.assign({}, raw.boss) : null,
      bossWins: isPlain(raw.bossWins) ? Object.assign({}, raw.bossWins) : {},
      perfectWeeks: isPlain(raw.perfectWeeks) ? Object.assign({}, raw.perfectWeeks) : {},
      recovery: isPlain(raw.recovery) ? Object.assign({}, raw.recovery) : null,
      recoveryDays: isPlain(raw.recoveryDays) ? Object.assign({}, raw.recoveryDays) : {},
      coinLog: isPlain(raw.coinLog) ? raw.coinLog : {}
    });
  }

  /* ---------- Activité journalière, quêtes et jours parfaits ---------- */
  const qTarget = (q) => (q && q.kind === 'count' ? Math.max(1, num(q.target, 1)) : 1);
  const qDoneOn = (q, k) => !!(q && isPlain(q.log) && own(q.log, k) && num(q.log[k], 0) >= qTarget(q));
  function qScheduledOn(q, dayStr) {
    if (!q || q.archived) return false;
    if (q.created && dayStr < dk(q.created)) return false;
    if (q.freq === 'days') return Array.isArray(q.days) && q.days.includes(dowOf(dayStr));
    if (q.freq === 'once') return q.date ? dayStr === q.date : true;
    return true;
  }
  // Check-in rempli seulement par Health Connect (aucun champ saisi à la main)
  function autoOnly(ci) {
    if (!isPlain(ci) || !Array.isArray(ci.auto) || !ci.auto.length) return false;
    const manual = Object.keys(ci).some((f) => f !== 'auto' && f !== 'quests' && ci[f] != null && ci[f] !== '' && !ci.auto.includes(f));
    const hasQuests = Array.isArray(ci.quests) && ci.quests.length > 0;
    return !manual && !hasQuests;
  }
  // La Chasse (quest.js) : gestes partiels du jour, et chasse en cours (elle remplace le boss de la semaine)
  const huntOf = (prof) => (isPlain(prof) && isPlain(prof.game) && isPlain(prof.game.hunt) ? prof.game.hunt : null);
  const huntOn = (prof) => { const h = huntOf(prof); return !!(h && h.goal); };
  const partOn = (prof, k) => { const h = huntOf(prof); return !!(h && own(h.part, k) && isPlain(h.part[k]) && Object.keys(h.part[k]).some((x) => h.part[k][x] === 1 || h.part[k][x] === 2)); };
  function isDayActive(prof, dayStr) {
    if (!isPlain(prof) || !isDayKey(dayStr)) return false;
    if (isPlain(prof.checkins) && own(prof.checkins, dayStr) && prof.checkins[dayStr] && !autoOnly(prof.checkins[dayStr])) return true;
    const days = isPlain(prof.game) && isPlain(prof.game.days) ? prof.game.days : null;
    if (days && own(days, dayStr) && Array.isArray(days[dayStr]) && days[dayStr].length > 0) return true;
    if (Array.isArray(prof.quests) && prof.quests.some((q) => qDoneOn(q, dayStr))) return true;
    if (partOn(prof, dayStr)) return true;
    return false;
  }
  function hasActivityBefore(prof, dayStr) {
    if (!isPlain(prof) || !isDayKey(dayStr)) return false;
    if (isPlain(prof.checkins)) {
      for (const k of Object.keys(prof.checkins)) if (isDayKey(k) && k < dayStr && prof.checkins[k] && !autoOnly(prof.checkins[k])) return true;
    }
    const days = isPlain(prof.game) && isPlain(prof.game.days) ? prof.game.days : null;
    if (days) {
      for (const k of Object.keys(days)) if (isDayKey(k) && k < dayStr && Array.isArray(days[k]) && days[k].length > 0) return true;
    }
    const hp = huntOf(prof);
    if (hp && isPlain(hp.part) && Object.keys(hp.part).some((k) => isDayKey(k) && k < dayStr && partOn(prof, k))) return true;
    if (Array.isArray(prof.quests)) {
      for (const q of prof.quests) {
        if (!q || !isPlain(q.log)) continue;
        const tg = qTarget(q);
        for (const k of Object.keys(q.log)) if (isDayKey(k) && k < dayStr && num(q.log[k], 0) >= tg) return true;
      }
    }
    return false;
  }
  function isPerfectDay(prof, dayStr) {
    if (!isPlain(prof) || !isDayKey(dayStr)) return false;
    if (isPlain(prof.game) && isPlain(prof.game.perfect) && own(prof.game.perfect, dayStr) && prof.game.perfect[dayStr]) return true;
    if (!isPlain(prof.checkins) || !own(prof.checkins, dayStr) || !prof.checkins[dayStr]) return false;
    const qs = Array.isArray(prof.quests) ? prof.quests : [];
    const due = qs.filter((q) => (q && q.freq === 'weekly' ? qDoneOn(q, dayStr) : qScheduledOn(q, dayStr) && q && q.freq !== 'once'));
    return due.length > 0 && due.every((q) => qDoneOn(q, dayStr));
  }

  /* ---------- Pièces : gain plafonné par jour et retrait exact (anti-abus) ---------- */
  // Entrée coinLog[day][key] = { c: retenues pour la coche active, k: déjà consommées/non récupérables, a: 1 si coché }
  function readCoinEntry(rec, key) {
    if (!own(rec, key)) return { c: 0, k: 0, a: 0 };
    const e = rec[key];
    if (typeof e === 'number' && isFinite(e) && e >= 0) return { c: Math.floor(e), k: 0, a: e > 0 ? 1 : 0 };
    if (isPlain(e)) return { c: Math.max(0, Math.floor(num(e.c, 0))), k: Math.max(0, Math.floor(num(e.k, 0))), a: e.a ? 1 : 0 };
    return { c: 0, k: 0, a: 0 };
  }
  function dailyCoinsUsed(wallet, dayStr) {
    if (!isPlain(wallet) || !isPlain(wallet.coinLog) || !own(wallet.coinLog, dayStr) || !isPlain(wallet.coinLog[dayStr])) return 0;
    const rec = wallet.coinLog[dayStr];
    return Object.keys(rec).reduce((s, key) => {
      const e = readCoinEntry(rec, key);
      return s + e.c + e.k;
    }, 0);
  }
  function actionCoin(prof, day, key, amount, checking) {
    if (!isPlain(prof) || typeof key !== 'string' || !key || FORBIDDEN[key]) return 0;
    const dayStr = dk(day);
    if (!isDayKey(dayStr)) return 0;
    const w = ensureWallet(prof);
    const rec = own(w.coinLog, dayStr) && isPlain(w.coinLog[dayStr]) ? w.coinLog[dayStr] : (w.coinLog[dayStr] = {});
    const e = readCoinEntry(rec, key);
    if (!checking) {
      if (!e.a && e.c === 0) return 0;
      const wantBack = e.c;
      const actualBack = Math.min(w.coins, wantBack);
      const unrecovered = wantBack - actualBack;
      w.coins = Math.max(0, w.coins - actualBack);
      w.earned = Math.max(0, w.earned - actualBack);
      const nextK = e.k + unrecovered;
      if (nextK > 0) rec[key] = { c: 0, k: nextK, a: 0 };
      else delete rec[key];
      return actualBack ? -actualBack : 0;
    }
    if (e.a) return 0; // déjà cochée et réglée aujourd'hui
    const want = Math.max(0, Math.round(num(amount, 0)));
    const used = dailyCoinsUsed(w, dayStr);
    const room = Math.max(0, DAILY_COIN_CAP - used);
    // Déduit les pièces déjà gardées/dépensées sur cette clé aujourd'hui : empêche cocher → dépenser → décocher → recocher
    const need = Math.max(0, want - e.k);
    const give = Math.min(need, room);
    rec[key] = { c: give, k: e.k, a: 1 };
    w.coins += give;
    w.earned += give;
    // Purge les journaux anciens (14 derniers jours)
    Object.keys(w.coinLog).sort().slice(0, -14).forEach((d) => delete w.coinLog[d]);
    return give;
  }

  /* ---------- Gel de série et calcul de série avec gels ---------- */
  function pruneFrozen(w) {
    Object.keys(w.frozenDays).sort().slice(0, -400).forEach((d) => delete w.frozenDays[d]);
  }
  function useFreeze(prof, day, now) {
    if (!isPlain(prof)) return { ok: false, reason: 'invalid' };
    const todayStr = dk(now || new Date());
    const dayStr = isDayKey(day) ? day : null;
    if (!dayStr) return { ok: false, reason: 'invalid_day' };
    if (dayStr >= todayStr) return { ok: false, reason: 'today_or_future' };
    const w = ensureWallet(prof);
    if (own(w.frozenDays, dayStr) && w.frozenDays[dayStr]) return { ok: false, reason: 'already_frozen', freezes: w.freezes };
    if (isDayActive(prof, dayStr)) return { ok: false, reason: 'day_active', freezes: w.freezes };
    if (w.freezes <= 0) return { ok: false, reason: 'no_freeze', freezes: 0 };
    w.freezes = clamp(w.freezes - 1, 0, MAX_FREEZES);
    w.frozenDays[dayStr] = true;
    pruneFrozen(w);
    return { ok: true, day: dayStr, freezes: w.freezes };
  }
  // Consomme automatiquement un ou deux gels pour combler un trou juste avant aujourd'hui
  // uniquement si une série existait avant ce trou et peut réellement être sauvée. Jamais aujourd'hui.
  function applyAutoFreezes(prof, now) {
    if (!isPlain(prof) || !isPlain(prof.game) || !isPlain(prof.game.wallet)) return { applied: [], freezes: 0 };
    const rawFreezes = clamp(Math.floor(num(prof.game.wallet.freezes, 0)), 0, MAX_FREEZES);
    if (rawFreezes <= 0) return { applied: [], freezes: 0 };
    const w = ensureWallet(prof);
    const today = noon(now || new Date());
    const missing = [], rested = restedOf(prof);
    let foundPrior = false;
    // On remonte depuis hier jusqu'à trouver un jour actif (série à sauver)
    // On s'arrête dès que le nombre de jours manqués non gelés dépasse les gels disponibles
    const d = addDays(today, -1);
    for (let i = 0; i < 400; i++) {
      const k = dk(d);
      if (isDayActive(prof, k)) { foundPrior = true; break; }
      if ((own(w.frozenDays, k) && w.frozenDays[k]) || rested(k)) {
        d.setDate(d.getDate() - 1);
        continue;
      }
      missing.push(k);
      if (missing.length > w.freezes) break;
      d.setDate(d.getDate() - 1);
    }
    if (!foundPrior || !missing.length || missing.length > w.freezes) return { applied: [], freezes: w.freezes };
    const applied = [];
    // Applique dans l'ordre chronologique
    missing.reverse().forEach((k) => {
      if (w.freezes > 0 && !w.frozenDays[k]) {
        w.freezes -= 1;
        w.frozenDays[k] = true;
        applied.push(k);
      }
    });
    if (applied.length) pruneFrozen(w);
    return { applied, freezes: w.freezes };
  }
  // Mode Repos de l'Aventure (prof.game.adv.rest) : la série attend, sans dépenser de gel
  function restedOf(prof) {
    const r = isPlain(prof.game) && isPlain(prof.game.adv) && isPlain(prof.game.adv.rest) ? prof.game.adv.rest : null;
    return (k) => !!r && typeof r.from === 'string' && typeof r.until === 'string' && k >= r.from && k <= r.until;
  }
  function streak(prof, now) {
    if (!isPlain(prof)) return 0;
    const today = noon(now || new Date());
    const tk = dk(today);
    const frozen = isPlain(prof.game) && isPlain(prof.game.wallet) && isPlain(prof.game.wallet.frozenDays) ? prof.game.wallet.frozenDays : {};
    const rested = restedOf(prof);
    let n = 0;
    const d = noon(today);
    if (isDayActive(prof, tk)) n++;
    d.setDate(d.getDate() - 1);
    for (let i = 0; i < 800; i++) {
      const k = dk(d);
      if (isDayActive(prof, k)) { n++; d.setDate(d.getDate() - 1); }
      else if (((own(frozen, k) && frozen[k]) || rested(k)) && k < tk) { d.setDate(d.getDate() - 1); }
      else break;
    }
    return n;
  }

  /* ---------- Boutique : achat et équipement ---------- */
  function buy(prof, id) {
    if (!isPlain(prof) || typeof id !== 'string' || !own(SHOP_BY_ID, id)) return { ok: false, reason: 'unknown' };
    const item = SHOP_BY_ID[id];
    const w = ensureWallet(prof);
    const rank = rankOf(prof);
    if (rank < item.minRank) return { ok: false, reason: 'rank', need: item.minRank, have: rank };
    if (item.kind === 'freeze') {
      if (w.freezes >= MAX_FREEZES) return { ok: false, reason: 'max_freezes', max: MAX_FREEZES, freezes: w.freezes };
      if (w.coins < item.price) return { ok: false, reason: 'coins', need: item.price, have: w.coins };
      w.coins -= item.price;
      w.freezes = clamp(w.freezes + 1, 0, MAX_FREEZES);
      return { ok: true, item, wallet: w };
    }
    if (w.owned.includes(id)) return { ok: false, reason: 'owned' };
    if (w.coins < item.price) return { ok: false, reason: 'coins', need: item.price, have: w.coins };
    w.coins -= item.price;
    w.owned.push(id);
    return { ok: true, item, wallet: w };
  }
  function equip(prof, id) {
    if (!isPlain(prof) || typeof id !== 'string' || !own(SHOP_BY_ID, id)) return { ok: false, reason: 'unknown' };
    const item = SHOP_BY_ID[id];
    if (item.kind === 'freeze' || !EQUIP_SLOTS.includes(item.kind)) return { ok: false, reason: 'not_equippable' };
    const w = ensureWallet(prof);
    if (!w.owned.includes(id)) return { ok: false, reason: 'not_owned' };
    w.equipped[item.kind] = id;
    return { ok: true, item, slot: item.kind, equipped: Object.assign({}, w.equipped) };
  }
  function unequip(prof, slot) {
    if (!isPlain(prof) || typeof slot !== 'string' || !EQUIP_SLOTS.includes(slot)) return { ok: false, reason: 'unknown' };
    const w = ensureWallet(prof);
    w.equipped[slot] = null;
    return { ok: true, item: null, slot, equipped: Object.assign({}, w.equipped) };
  }

  /* ---------- 3 quêtes du jour avec progression + coffre quotidien ---------- */
  const lvKey = (lever, idx) => 'lv:' + (lever === '_' ? '_' + idx : lever);
  function dailyQuests(prof, now, opts) {
    const o = isPlain(opts) ? opts : {};
    const dayStr = dk(now || new Date());
    const ord = dayOrdinal(dayStr);
    const catalog = isPlain(o.QUESTS) ? o.QUESTS : DEFAULT_QUESTS;
    const rawLevers = Array.isArray(o.levers)
      ? o.levers
      : (isPlain(o.lev) && Array.isArray(o.lev.list) ? o.lev.list.map((l) => l && l.id) : []);
    const ids = rawLevers.filter((id) => typeof id === 'string' && own(catalog, id)).slice(0, 3);
    while (ids.length < 3) ids.push('_');
    const days = isPlain(prof) && isPlain(prof.game) && isPlain(prof.game.days) ? prof.game.days : {};
    const doneKeys = own(days, dayStr) && Array.isArray(days[dayStr]) ? days[dayStr] : [];
    const ci = isPlain(prof) && isPlain(prof.checkins) && own(prof.checkins, dayStr) ? prof.checkins[dayStr] : null;
    const ciQuests = ci && Array.isArray(ci.quests) ? ci.quests : [];
    const list = ids.map((id, i) => {
      const arr = own(catalog, id) && Array.isArray(catalog[id]) && catalog[id].length ? catalog[id] : DEFAULT_QUESTS._;
      const pick = (ord + i) % arr.length;
      const qid = id + ':' + pick + ':' + i;
      const key = lvKey(id, i);
      const checked = doneKeys.includes(key) || ciQuests.includes(qid);
      // Progression chiffrée si disponible via le check-in du jour (quêtes quantifiées), sinon 0/1
      let target = 1, cur = checked ? 1 : 0, unit = '';
      if (id === 'steps' && pick === 0 && ci && num(ci.steps, null) != null) {
        target = 8000; cur = checked ? 8000 : clamp(Math.round(ci.steps), 0, 8000); unit = 'pas';
      } else if (id === 'mvpa' && pick === 0 && ci && num(ci.active, null) != null) {
        target = 30; cur = checked ? 30 : clamp(Math.round(ci.active), 0, 30); unit = 'min';
      }
      const done = checked || (target > 1 && cur >= target);
      const pct = Math.min(100, Math.round((cur / target) * 100));
      return { id: qid, lever: id, key, text: arr[pick], cur, target, unit, done, pct, xp: 15, coins: coinsForXp(15) };
    });
    const doneCount = list.filter((q) => q.done).length;
    const allDone = doneCount >= 3;
    const w = readWallet(prof);
    const chestOpened = !!(own(w.chests, dayStr) && w.chests[dayStr]);
    return {
      day: dayStr,
      list,
      done: doneCount,
      total: 3,
      allDone,
      chestReady: allDone && !chestOpened,
      chestOpened,
      chestPreview: chestReward(prof && prof.id, dayStr, w.freezes)
    };
  }
  function chestReward(profId, dayStr, currentFreezes) {
    const r = rng(hash('chest|' + String(profId || 'p') + '|' + String(dayStr || '')));
    let coins = 20 + Math.floor(r() * 26); // 20..45 pièces
    const xp = 15 + Math.floor(r() * 21); // 15..35 XP
    const lucky = r() < 0.2;
    const canFreeze = num(currentFreezes, 0) < MAX_FREEZES;
    const freeze = lucky && canFreeze ? 1 : 0;
    if (lucky && !canFreeze) coins += 10; // bonus pièces si réserve déjà pleine (max 2)
    return { coins, xp, freeze };
  }
  function openChest(prof, day, opts) {
    if (!isPlain(prof)) return { ok: false, reason: 'invalid' };
    const o = isPlain(opts) ? opts : {};
    const dayStr = day ? dk(day) : dk(o.now || new Date());
    if (!isDayKey(dayStr)) return { ok: false, reason: 'invalid_day' };
    const w = ensureWallet(prof);
    if (own(w.chests, dayStr) && w.chests[dayStr]) return { ok: false, reason: 'already_opened', day: dayStr };
    const dq = dailyQuests(prof, dayStr, o);
    if (!dq.allDone) return { ok: false, reason: 'incomplete', day: dayStr, done: dq.done, total: dq.total };
    const reward = chestReward(prof.id, dayStr, w.freezes);
    w.chests[dayStr] = true;
    Object.keys(w.chests).sort().slice(0, -60).forEach((d) => delete w.chests[d]);
    w.coins += reward.coins;
    w.earned += reward.coins;
    if (reward.freeze > 0) w.freezes = clamp(w.freezes + reward.freeze, 0, MAX_FREEZES);
    return { ok: true, day: dayStr, reward, wallet: w };
  }

  /* ---------- Boss de la semaine ---------- */
  function bossNameFor(wk) {
    return BOSS_NAMES[hash('boss-name|' + wk) % BOSS_NAMES.length];
  }
  function bossRewardFor(profId, wk, currentFreezes) {
    const r = rng(hash('boss|' + String(profId || 'p') + '|' + wk));
    let coins = 75 + Math.floor(r() * 26); // 75..100 pièces
    const xp = BOSS_BASE_XP;
    const canFreeze = num(currentFreezes, 0) < MAX_FREEZES;
    const freeze = canFreeze ? 1 : 0;
    if (!canFreeze) coins += 20;
    return { coins, xp, freeze };
  }
  function plannedWeekActions(prof, wk, opts) {
    if (isPlain(opts) && typeof opts.planned === 'number' && isFinite(opts.planned)) {
      return Math.max(1, Math.round(opts.planned));
    }
    let total = 21; // 3 quêtes du jour × 7 jours
    const start = noon(wk);
    const weekDays = [];
    for (let i = 0; i < 7; i++) weekDays.push(dk(addDays(start, i)));
    if (isPlain(prof) && Array.isArray(prof.quests)) {
      prof.quests.forEach((q) => {
        if (!q || q.archived) return;
        if (q.freq === 'weekly') total += clamp(Math.round(num(q.perWeek, 1)), 1, 7);
        else if (q.freq === 'once') { if (q.date && weekDays.includes(q.date)) total += 1; }
        else if (q.freq === 'days') total += Array.isArray(q.days) ? q.days.length : 0;
        else total += 7;
      });
    }
    // Missions du plan guidé (p:) : une par jour prévu, sur les 7 jours de la semaine
    try {
      if (LS.Plan && isPlain(prof) && isPlain(prof.game)) {
        const pl = LS.Plan.planOf(prof);
        if (pl) for (let i = 0; i < 7; i++) total += (LS.Plan.today(pl, prof, addDays(start, i)) || []).length;
      }
    } catch (e) { /* plan illisible : on ignore */ }
    const ms = isPlain(prof) && isPlain(prof.game) && isPlain(prof.game.missions) && Array.isArray(prof.game.missions.custom)
      ? prof.game.missions.custom
      : [];
    ms.forEach((m) => {
      if (!isPlain(m)) return;
      total += Array.isArray(m.days) && m.days.length ? m.days.length : 7;
    });
    return Math.max(1, total);
  }
  function weekDoneActions(prof, wk) {
    if (!isPlain(prof) || !isDayKey(wk)) return 0;
    const start = noon(wk);
    const days = isPlain(prof.game) && isPlain(prof.game.days) ? prof.game.days : {};
    const checkins = isPlain(prof.checkins) ? prof.checkins : {};
    const quests = Array.isArray(prof.quests) ? prof.quests : [];
    let total = 0;
    for (let i = 0; i < 7; i++) {
      const k = dk(addDays(start, i));
      const arr = own(days, k) && Array.isArray(days[k]) ? days[k] : [];
      const uniq = new Set(arr);
      // Inclut les quêtes du jour cochées uniquement via checkins[k].quests (anciens profils)
      const ci = own(checkins, k) ? checkins[k] : null;
      if (ci && Array.isArray(ci.quests)) {
        ci.quests.forEach((qid) => {
          const parts = String(qid).split(':');
          const key = lvKey(parts[0], parts[2] || '0');
          uniq.add(key);
        });
      }
      total += uniq.size;
      total += quests.filter((q) => qDoneOn(q, k)).length;
    }
    return total;
  }
  function bossSnapshot(prof, wk, opts, mutate) {
    if (huntOn(prof)) return { boss: null, defeatedNow: false, reward: null, badge: null }; // une seule barre, une seule récompense
    const w = mutate ? ensureWallet(prof) : readWallet(prof);
    const alreadyWon = (w.boss.week === wk && w.boss.won) || !!(own(w.bossWins, wk) && w.bossWins[wk]);
    const max = plannedWeekActions(prof, wk, opts);
    const dmg = weekDoneActions(prof, wk);
    const name = bossNameFor(wk);
    if (alreadyWon) {
      const prevMax = w.boss.week === wk && w.boss.max > 0 ? w.boss.max : max;
      const reward = (w.boss.week === wk && isPlain(w.boss.reward)) ? w.boss.reward : bossRewardFor(prof && prof.id, wk, w.freezes);
      if (mutate) {
        w.boss = { week: wk, hp: 0, max: prevMax, won: true, reward };
        w.bossWins[wk] = true;
      }
      return {
        boss: { week: wk, name, hp: 0, max: prevMax, pct: 0, won: true, reward },
        defeatedNow: false,
        reward,
        badge: null
      };
    }
    const hp = Math.max(0, max - dmg);
    if (hp === 0 && mutate) {
      const reward = bossRewardFor(prof && prof.id, wk, w.freezes);
      w.boss = { week: wk, hp: 0, max, won: true, reward };
      w.bossWins[wk] = true;
      Object.keys(w.bossWins).sort().slice(0, -26).forEach((k) => delete w.bossWins[k]);
      w.coins += reward.coins;
      w.earned += reward.coins;
      if (reward.freeze > 0) w.freezes = clamp(w.freezes + reward.freeze, 0, MAX_FREEZES);
      return {
        boss: { week: wk, name, hp: 0, max, pct: 0, won: true, reward },
        defeatedNow: true,
        reward,
        badge: 'boss_slayer'
      };
    }
    if (mutate) w.boss = { week: wk, hp, max, won: false };
    return {
      boss: { week: wk, name, hp, max, pct: max > 0 ? Math.round((hp / max) * 100) : 0, won: hp === 0, reward: null },
      defeatedNow: false,
      reward: null,
      badge: null
    };
  }
  const syncBoss = (prof, now, opts) => bossSnapshot(prof, weekKey(now || new Date()), opts, true);

  /* ---------- Quête de rattrapage « Ne jamais manquer 2 fois » ---------- */
  function recoverySnapshot(prof, now, mutate) {
    const today = noon(now || new Date());
    const todayStr = dk(today);
    const yesterdayStr = dk(addDays(today, -1));
    const w = mutate ? ensureWallet(prof) : readWallet(prof);
    const alreadyClaimed = (w.recovery.day === todayStr && w.recovery.claimed) || !!(own(w.recoveryDays, todayStr) && w.recoveryDays[todayStr]);
    const alreadyForToday = w.recovery.day === todayStr || alreadyClaimed;
    const missedYesterday = !isDayActive(prof, yesterdayStr) && hasActivityBefore(prof, yesterdayStr);
    const active = alreadyForToday || missedYesterday;
    if (!active) {
      return { active: false, day: null, done: false, claimed: false, completedNow: false, title: 'Ne jamais manquer 2 fois', bonusCoins: RECOVERY_COINS, bonusXp: RECOVERY_XP, reward: null };
    }
    if (alreadyClaimed) {
      return { active: true, day: todayStr, done: true, claimed: true, completedNow: false, title: 'Ne jamais manquer 2 fois', bonusCoins: RECOVERY_COINS, bonusXp: RECOVERY_XP, reward: { coins: RECOVERY_COINS, xp: RECOVERY_XP } };
    }
    const doneToday = isDayActive(prof, todayStr);
    if (doneToday && mutate) {
      const reward = { coins: RECOVERY_COINS, xp: RECOVERY_XP };
      w.recovery = { day: todayStr, done: true, claimed: true };
      w.recoveryDays[todayStr] = true;
      Object.keys(w.recoveryDays).sort().slice(0, -30).forEach((k) => delete w.recoveryDays[k]);
      w.coins += reward.coins;
      w.earned += reward.coins;
      return { active: true, day: todayStr, done: true, claimed: true, completedNow: true, title: 'Ne jamais manquer 2 fois', bonusCoins: RECOVERY_COINS, bonusXp: RECOVERY_XP, reward };
    }
    if (mutate && !alreadyForToday) w.recovery = { day: todayStr, done: false, claimed: false };
    return { active: true, day: todayStr, done: doneToday, claimed: false, completedNow: false, title: 'Ne jamais manquer 2 fois', bonusCoins: RECOVERY_COINS, bonusXp: RECOVERY_XP, reward: null };
  }
  const syncRecovery = (prof, now) => recoverySnapshot(prof, now, true);

  /* ---------- Bonus semaine parfaite ---------- */
  function perfectWeekSnapshot(prof, now, mutate) {
    const wk = weekKey(now || new Date());
    const start = noon(wk);
    let days = 0;
    for (let i = 0; i < 7; i++) if (isPerfectDay(prof, dk(addDays(start, i)))) days++;
    const w = mutate ? ensureWallet(prof) : readWallet(prof);
    const claimed = !!(own(w.perfectWeeks, wk) && w.perfectWeeks[wk]);
    if (days >= 7 && !claimed && mutate) {
      const reward = { coins: PERFECT_WEEK_COINS, xp: PERFECT_WEEK_XP };
      w.perfectWeeks[wk] = true;
      Object.keys(w.perfectWeeks).sort().slice(0, -26).forEach((k) => delete w.perfectWeeks[k]);
      w.coins += reward.coins;
      w.earned += reward.coins;
      return { week: wk, days, target: 7, done: true, claimed: true, completedNow: true, bonusCoins: PERFECT_WEEK_COINS, bonusXp: PERFECT_WEEK_XP, reward, badge: 'perfect_week' };
    }
    return { week: wk, days, target: 7, done: days >= 7, claimed, completedNow: false, bonusCoins: PERFECT_WEEK_COINS, bonusXp: PERFECT_WEEK_XP, reward: null, badge: null };
  }
  const syncPerfectWeek = (prof, now) => perfectWeekSnapshot(prof, now, true);

  /* ---------- Compagnon (5 stades, espèce par univers, soin = actions du jour) ---------- */
  function todayActionCount(prof, dayStr) {
    if (!isPlain(prof) || !isDayKey(dayStr)) return 0;
    const days = isPlain(prof.game) && isPlain(prof.game.days) ? prof.game.days : {};
    const arr = own(days, dayStr) && Array.isArray(days[dayStr]) ? days[dayStr] : [];
    const uniq = new Set(arr);
    let n = uniq.size;
    if (Array.isArray(prof.quests)) n += prof.quests.filter((q) => qDoneOn(q, dayStr)).length;
    if (isPlain(prof.checkins) && own(prof.checkins, dayStr) && prof.checkins[dayStr]) {
      const ci = prof.checkins[dayStr];
      if (Object.keys(ci).some((f) => f !== 'quests' && ci[f] != null)) n += 1;
    }
    return n;
  }
  function companionStageFor(xp, st) {
    const score = Math.max(0, Math.floor(num(xp, 0))) + Math.max(0, Math.floor(num(st, 0))) * 40;
    let idx = 0;
    for (let i = 0; i < COMPANION_STAGES.length; i++) if (score >= COMPANION_STAGES[i].minScore) idx = i;
    const cur = COMPANION_STAGES[idx];
    const next = idx < COMPANION_STAGES.length - 1 ? COMPANION_STAGES[idx + 1] : null;
    const stagePct = next ? clamp((score - cur.minScore) / (next.minScore - cur.minScore), 0, 1) : 1;
    return { stage: cur.stage, stageName: cur.name, score, nextScore: next ? next.minScore : null, stagePct };
  }
  function companionState(prof, now, opts) {
    const o = isPlain(opts) ? opts : {};
    const dayStr = dk(now || new Date());
    const uni = universeKey(o.universe, prof);
    const sp = COMPANION_SPECIES[uni] || COMPANION_SPECIES.classic;
    const st = o.streak != null ? Math.max(0, Math.floor(num(o.streak, 0))) : streak(prof, now);
    const xp = isPlain(prof) ? Math.max(0, num(prof.xp, 0)) : 0;
    const growth = companionStageFor(xp, st);
    const todayActions = todayActionCount(prof, dayStr);
    const target = Math.max(3, Math.floor(num(o.todayTotal, 3)));
    const care = clamp(Math.round((todayActions / target) * 100), 0, 100);
    const mood = care >= 100 ? 'radiant' : care >= 50 ? 'happy' : care > 0 ? 'awake' : 'sleepy';
    const existing = isPlain(prof) && isPlain(prof.game) && isPlain(prof.game.companion) ? prof.game.companion : null;
    const prevName = existing && typeof existing.name === 'string' && existing.name.trim() ? existing.name.trim() : null;
    const name = !prevName || DEFAULT_COMP_NAMES.has(prevName) ? sp.defaultName : prevName;
    if (o.mutate && isPlain(prof)) {
      if (!isPlain(prof.game)) prof.game = {};
      prof.game.companion = { v: 1, species: sp.species, name, stage: growth.stage, care };
    }
    const w = readWallet(prof);
    return {
      v: 1,
      universe: uni,
      species: sp.species,
      label: sp.label,
      name,
      stage: growth.stage,
      stageName: growth.stageName,
      score: growth.score,
      nextScore: growth.nextScore,
      stagePct: growth.stagePct,
      care,
      todayActions,
      mood,
      equippedVariant: w.equipped.companion
    };
  }

  /* ---------- Synchronisation complète et état consolidé ---------- */
  function sync(prof, now, opts) {
    const o = isPlain(opts) ? opts : {};
    const d = now || new Date();
    const fr = applyAutoFreezes(prof, d);
    const boss = syncBoss(prof, d, o);
    const recovery = syncRecovery(prof, d);
    const perfectWeek = syncPerfectWeek(prof, d);
    const st = streak(prof, d);
    const companion = companionState(prof, d, Object.assign({}, o, { streak: st, mutate: true }));
    return { frozenDays: fr.applied, boss, recovery, perfectWeek, companion, streak: st };
  }

  function state(prof, now, opts) {
    const o = isPlain(opts) ? opts : {};
    const d = now || new Date();
    const dayStr = dk(d);
    const wk = weekKey(d);
    // Applique automatiquement un gel en réserve si un jour vient d'être manqué (sans muter les anciens profils sans gel)
    if (o.autoFreeze !== false) applyAutoFreezes(prof, d);
    const w = readWallet(prof);
    const rank = rankOf(prof);
    const st = streak(prof, d);
    const uni = universeKey(o.universe, prof);
    const dq = dailyQuests(prof, d, o);
    const boss = bossSnapshot(prof, wk, o, false).boss;
    const recovery = recoverySnapshot(prof, d, false);
    const perfectWeek = perfectWeekSnapshot(prof, d, false);
    const companion = companionState(prof, d, Object.assign({}, o, { universe: uni, streak: st, mutate: false }));
    const used = dailyCoinsUsed(w, dayStr);
    const shop = SHOP.map((it) => {
      const owned = it.kind !== 'freeze' && w.owned.includes(it.id);
      const equipped = it.kind !== 'freeze' && w.equipped[it.kind] === it.id;
      let canBuy = true, reason = null;
      if (rank < it.minRank) { canBuy = false; reason = 'rank'; }
      else if (it.kind === 'freeze' && w.freezes >= MAX_FREEZES) { canBuy = false; reason = 'max_freezes'; }
      else if (owned) { canBuy = false; reason = 'owned'; }
      else if (w.coins < it.price) { canBuy = false; reason = 'coins'; }
      return Object.assign({}, it, { owned, equipped, canBuy, reason, matchesUniverse: it.universe == null || it.universe === uni });
    });
    return {
      day: dayStr,
      week: wk,
      rank,
      streak: st,
      universe: uni,
      coins: w.coins,
      earned: w.earned,
      dailyCoinsUsed: used,
      dailyCoinCap: DAILY_COIN_CAP,
      freezes: w.freezes,
      maxFreezes: MAX_FREEZES,
      frozenDays: Object.assign({}, w.frozenDays),
      owned: w.owned.slice(),
      equipped: Object.assign({}, w.equipped),
      shop,
      dailyQuests: dq,
      chest: { day: dayStr, ready: dq.chestReady, opened: dq.chestOpened, done: dq.done, total: dq.total, preview: dq.chestPreview },
      boss,
      recovery,
      perfectWeek,
      companion
    };
  }

  LS.Rewards = {
    SHOP, SHOP_BY_ID, DAILY_COIN_CAP, MAX_FREEZES, CHECKIN_COINS,
    RECOVERY_COINS, RECOVERY_XP, PERFECT_WEEK_COINS, PERFECT_WEEK_XP, BOSS_BASE_XP,
    UNIVERSES, EQUIP_SLOTS, COMPANION_SPECIES, COMPANION_STAGES, BOSS_NAMES,
    dk, noon, addDays, dowOf, weekKey, hash, rng,
    levelOf, rankOf, coinsForXp, universeKey,
    ensureWallet, readWallet, isDayActive, isPerfectDay,
    dailyCoinsUsed, actionCoin,
    useFreeze, applyAutoFreezes, streak,
    buy, equip, unequip,
    dailyQuests, chestReward, openChest,
    plannedWeekActions, weekDoneActions, syncBoss,
    syncRecovery, syncPerfectWeek,
    companionStageFor, companionState,
    sync, state
  };
})(typeof window !== 'undefined' ? window : globalThis);
