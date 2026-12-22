/* Lifespan — L'Expédition : un gardien géant qu'on apaise à plusieurs en 7 jours. Contrat : docs/CONTRATS-CAMP.md (tâche E).
   Sans serveur : un code d'expédition « LX-… » (date, nombre de personnes, gardien, difficulté, identifiant aléatoire)
   puis un code d'effort « LE-… » par personne (numéro de membre aléatoire + nombre d'objectifs par jour, borné).
   Aucun nom, aucun texte libre, aucune donnée de santé dans les codes. Les surnoms restent sur l'appareil.
   Données : prof.game.exped = { v, cur, hist, claimed, ids }, assainies à chaque lecture. Jamais d'XP. */
(function () {
  const LS = window.LS = window.LS || {}, APP = LS.app = LS.app || {};

  /* ---------- Constantes (l'ordre des listes fait partie du format des codes) ---------- */
  const DAYS = 7, GRACE = 2, MAX_SIZE = 6, CAP = 8, REST = 9, MAX_OTHERS = 12, MAX_HIST = 12, MAX_CLAIMED = 60, MAX_TEXT = 4000, COINS = 25;
  // per : objectifs par personne pour les 7 jours ; pace : rythme d'un compagnon imaginaire ; rest : ce que compte un jour de repos
  const DIFF = [{ id: 'douce', name: 'Douce', per: 13, pace: 2, rest: 1, hint: 'environ 2 objectifs par jour' }, { id: 'normale', name: 'Normale', per: 20, pace: 3, rest: 2, hint: 'environ 3 objectifs par jour' }];
  const G = [
    { name: 'Grondelune', line: 'Ce géant de brume a oublié comment dormir.', tint: '#5b57b8', deco: 'moon',
      story: ['Grondelune bâille pour la première fois depuis des semaines.', 'La lune revient se poser sur son front.', 'Ses paupières deviennent lourdes : encore un peu de douceur.'], win: 'Grondelune dort enfin. La vallée chuchote merci.' },
    { name: 'Vieux Moussu', line: 'Une forêt pousse sur son dos, et elle a soif.', tint: '#3f8f55', deco: 'leaves',
      story: ['Une première pousse reverdit sur son épaule.', 'Des oiseaux osent revenir dans son feuillage.', 'La mousse est douce à nouveau : il sourit sous sa barbe.'], win: 'Le Vieux Moussu s\'étire, tout en fleurs.' },
    { name: 'Braisecœur', line: 'Ses braises crépitent dès que l\'inquiétude monte.', tint: '#e0662f', deco: 'flames',
      story: ['Les étincelles retombent un peu moins fort.', 'La colère devient une bonne chaleur de foyer.', 'Il ne reste qu\'une petite flamme qui tremble.'], win: 'Braisecœur réchauffe maintenant tout le campement.' },
    { name: 'Dame Givrine', line: 'Elle gèle tout ce qu\'elle frôle, sans le vouloir.', tint: '#5fb6dd', deco: 'crystals',
      story: ['Une goutte d\'eau tombe de son manteau.', 'Un ruisseau recommence à chanter à ses pieds.', 'Ses mains sont tièdes : elle n\'en revient pas.'], win: 'Dame Givrine rit, et le printemps arrive.' },
    { name: 'Tournevent', line: 'Il tourne si vite qu\'il ne s\'entend plus penser.', tint: '#2f9c96', deco: 'rings',
      story: ['Le vent ralentit d\'un tour.', 'On peut enfin se parler sans crier.', 'Il s\'assoit presque, tout étonné du silence.'], win: 'Tournevent souffle doucement, juste assez pour les cerfs-volants.' },
    { name: 'La Grande Carapace', line: 'Cette tortue de pierre se cache depuis mille nuits.', tint: '#a98a5c', deco: 'shell',
      story: ['Le bout d\'un nez sort de la pierre.', 'Deux yeux curieux vous observent.', 'Une patte avance, puis une autre.'], win: 'La Grande Carapace repart se promener au soleil.' }
  ];
  const AWAY = 'Le gardien s\'éloigne dans la brume, un peu moins lourd qu\'avant. Rien n\'est perdu : vous pourrez repartir.';
  const BUDDIES = ['Noisette', 'Galet'];

  /* ---------- Outils purs ---------- */
  const plain = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
  const int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
  const ID_RE = /^[0-9a-f]{6}$/, ME_RE = /^[0-9a-f]{4}$/;
  const dk = (d) => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const noon = (s) => new Date(s + 'T12:00:00');
  const isDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(noon(s)) && dk(noon(s)) === s;
  const addDays = (s, n) => { const x = noon(s); x.setDate(x.getDate() + n); return dk(x); };
  const EPOCH = '2026-01-01';
  const dayNo = (s) => Math.round((noon(s) - noon(EPOCH)) / 864e5);
  const dayIndex = (from, now) => dayNo(dk(now)) - dayNo(from);
  const hex = (bytes) => bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
  const unhex = (s) => s.match(/../g).map((h) => parseInt(h, 16));
  function randHex(n, rand) {
    try { if (!rand && typeof crypto !== 'undefined' && crypto.getRandomValues) return hex(Array.from(crypto.getRandomValues(new Uint8Array(n)))); } catch (e) { /* repli */ }
    const r = rand || Math.random; return hex(Array.from({ length: n }, () => Math.floor(r() * 256) & 255));
  }

  /* ---------- Codes : base 32 sans I L O U + CRC-15 (détecte toute faute d'un caractère) ---------- */
  const ALPHA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  function crc(bytes) { let c = 0x2a5b; bytes.forEach((b) => { for (let i = 7; i >= 0; i--) { const bit = ((c >> 14) ^ (b >> i)) & 1; c = (c << 1) & 0x7fff; if (bit) c ^= 0x4599; } }); return ALPHA[c >> 10] + ALPHA[(c >> 5) & 31] + ALPHA[c & 31]; }
  function enc(bytes) { let acc = 0, bits = 0, out = ''; bytes.forEach((b) => { acc = (acc << 8) | b; bits += 8; while (bits >= 5) { out += ALPHA[(acc >>> (bits - 5)) & 31]; bits -= 5; } acc &= (1 << bits) - 1; }); if (bits) out += ALPHA[(acc << (5 - bits)) & 31]; return out; }
  function dec(str, n) {
    let acc = 0, bits = 0; const out = [];
    for (const ch of str) { const v = ALPHA.indexOf(ch); if (v < 0) return null; acc = (acc << 5) | v; bits += 5; if (bits >= 8) { out.push((acc >>> (bits - 8)) & 255); bits -= 8; } acc &= (1 << bits) - 1; }
    return acc === 0 && out.length === n ? out : null;
  }
  const pack = (prefix, bytes) => prefix + '-' + (enc(bytes) + crc(bytes)).match(/.{1,5}/g).join('-');
  const SIZE_X = 7, SIZE_E = 12, T_X = 0x58, T_E = 0x45;
  const chars = (n) => Math.ceil((n * 8) / 5) + 3;
  // Tous les codes d'un préfixe trouvés dans un texte collé (un message entier, plusieurs codes, ordre libre)
  function extract(text, prefix, n) {
    if (typeof text !== 'string') return [];
    const re = new RegExp('(?<![0-9A-Z])' + prefix + '[ \\t]*-((?:[\\s-]*[0-9A-Z]){' + chars(n) + '})(?![0-9A-Z])', 'g');
    return Array.from(text.slice(0, MAX_TEXT).toUpperCase().matchAll(re), (m) => m[1].replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1'));
  }
  function open(body, type, n) {
    const bytes = dec(body.slice(0, -3), n);
    if (!bytes || bytes[0] !== type) return { error: 'format' };
    return crc(bytes) === body.slice(-3) ? { bytes } : { error: 'check' };
  }

  const validSpec = (s) => plain(s) && typeof s.id === 'string' && ID_RE.test(s.id) && isDay(s.from) && int(dayNo(s.from), 0, 65535) && int(s.size, 1, MAX_SIZE) && int(s.g, 0, G.length - 1) && int(s.d, 0, DIFF.length - 1);
  function encodeExpedition(s) {
    if (!validSpec(s)) return null; const n = dayNo(s.from);
    return pack('LX', [T_X].concat(unhex(s.id), n >> 8, n & 255, ((s.size - 1) << 4) | (s.g << 1) | s.d));
  }
  function decodeExpedition(text) {
    const found = extract(text, 'LX', SIZE_X); if (!found.length) return { ok: false, error: 'format' };
    const r = open(found[0], T_X, SIZE_X); if (r.error) return { ok: false, error: r.error };
    const b = r.bytes, p = b[6], spec = { id: hex(b.slice(1, 4)), from: addDays(EPOCH, (b[4] << 8) | b[5]), size: (p >> 4) + 1, g: (p >> 1) & 7, d: p & 1 };
    return !(p & 0x80) && validSpec(spec) ? { ok: true, spec } : { ok: false, error: 'value' };
  }
  // Effort : t = minutes depuis le début (le plus récent gagne), n = 7 nombres (0 à 8, ou 9 = repos)
  const validEffort = (e) => plain(e) && int(e.t, 0, 65535) && Array.isArray(e.n) && e.n.length === DAYS && e.n.every((v, i) => int(v, 0, REST) && (v === 0 || i <= Math.floor(e.t / 1440) + 1));
  function encodeEffort(id, me, e) {
    if (!ID_RE.test(id || '') || !ME_RE.test(me || '') || !validEffort(e)) return null;
    const n = e.n.concat(0), packed = [0, 2, 4, 6].map((i) => (n[i] << 4) | n[i + 1]);
    return pack('LE', [T_E].concat(unhex(id), unhex(me), e.t >> 8, e.t & 255, packed));
  }
  function decodeEffort(body) {
    const r = open(body, T_E, SIZE_E); if (r.error) return { ok: false, error: r.error };
    const b = r.bytes, n = []; b.slice(8).forEach((x) => n.push(x >> 4, x & 15));
    if (n.pop() !== 0) return { ok: false, error: 'value' };
    const e = { t: (b[6] << 8) | b[7], n };
    return validEffort(e) ? { ok: true, id: hex(b.slice(1, 4)), me: hex(b.slice(4, 6)), effort: e } : { ok: false, error: 'value' };
  }

  /* ---------- Coches réelles ---------- */
  function goalsOn(prof, day) {
    const set = new Set(), g = plain(prof) && plain(prof.game) ? prof.game : {};
    if (plain(g.days) && Array.isArray(g.days[day])) g.days[day].forEach((k) => { if (typeof k === 'string') set.add(k); });
    (plain(prof) && Array.isArray(prof.quests) ? prof.quests : []).forEach((q) => { if (plain(q) && plain(q.log) && Number(q.log[day]) >= (q.kind === 'count' ? Math.max(1, Number(q.target) || 1) : 1)) set.add('q:' + q.id); });
    return Math.min(CAP, set.size);
  }
  const resting = (prof, day) => !!(LS.Adventure && LS.Adventure.isResting && LS.Adventure.isResting(prof, noon(day)));
  function myEffort(prof, cur, now) {
    const today = dk(now), n = [];
    for (let i = 0; i < DAYS; i++) { const day = addDays(cur.from, i); if (day > today) { n.push(0); continue; } const c = goalsOn(prof, day); n.push(c < DIFF[cur.d].pace && resting(prof, day) ? REST : c); }
    const t = Math.max(0, Math.min(65535, Math.floor((new Date(now) - new Date(cur.from + 'T00:00:00')) / 6e4)));
    return { t, n };
  }

  /* ---------- Stockage assaini ---------- */
  const cleanName = (s) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 20) : '');
  const newer = (a, b) => !b || a.t > b.t || (a.t === b.t && a.n.join('') > b.n.join(''));
  const total = (n, d) => n.reduce((s, v) => s + (v === REST ? DIFF[d].rest : v), 0);
  // Ordre déterministe : le résultat ne dépend pas de l'ordre dans lequel les codes sont collés
  const ranked = (others, d) => Object.keys(others).sort((a, b) => total(others[b].n, d) - total(others[a].n, d) || (a < b ? -1 : 1));
  function cleanCur(c) {
    if (!validSpec(c) || typeof c.me !== 'string' || !ME_RE.test(c.me)) return null;
    const out = { id: c.id, from: c.from, size: c.size, g: c.g, d: c.d, me: c.me, others: {}, names: {}, end: c.end === 'won' || c.end === 'lost' ? c.end : null, item: typeof c.item === 'string' && /^[a-z]_[a-z]{3}$/.test(c.item) ? c.item : null, coins: int(c.coins, 0, COINS) ? c.coins : 0, seen: c.seen === true };
    const src = plain(c.others) && c.size > 1 ? c.others : {}, ok = {};
    Object.keys(src).forEach((k) => { if (ME_RE.test(k) && k !== c.me && validEffort(src[k])) ok[k] = { t: src[k].t, n: src[k].n.slice() }; });
    ranked(ok, c.d).slice(0, MAX_OTHERS).sort().forEach((k) => { out.others[k] = ok[k]; });
    if (plain(c.names)) Object.keys(c.names).sort().forEach((k) => { const s = cleanName(c.names[k]); if (ME_RE.test(k) && s) out.names[k] = s; });
    return out;
  }
  const cleanHist = (h) => (validSpec(h) && int(h.total, 0, 999) ? { id: h.id, from: h.from, size: h.size, g: h.g, d: h.d, total: h.total, won: h.won === true } : null);
  function read(prof) {
    const x = plain(prof) && plain(prof.game) && plain(prof.game.exped) ? prof.game.exped : {}, ids = {};
    if (plain(x.ids)) Object.keys(x.ids).filter((k) => ID_RE.test(k) && typeof x.ids[k] === 'string' && ME_RE.test(x.ids[k])).slice(-20).forEach((k) => { ids[k] = x.ids[k]; });
    return { v: 1, cur: cleanCur(x.cur), hist: (Array.isArray(x.hist) ? x.hist : []).map(cleanHist).filter(Boolean).slice(-MAX_HIST), claimed: (Array.isArray(x.claimed) ? x.claimed : []).filter((k) => typeof k === 'string' && ID_RE.test(k)).slice(-MAX_CLAIMED), ids };
  }
  function write(prof, x) { if (!plain(prof.game)) prof.game = {}; prof.game.exped = x; return x; }

  /* ---------- Parcours ---------- */
  const goalOf = (cur) => DIFF[cur.d].per * (cur.size === 1 ? 1 + BUDDIES.length : cur.size);
  const graceOf = (cur) => (cur.size === 1 ? 0 : GRACE);
  function view(prof, now) {
    const at = now || new Date(), cur = read(prof).cur; if (!cur) return null;
    const i = dayIndex(cur.from, at), mine = myEffort(prof, cur, at), members = [{ key: cur.me, me: true, total: total(mine.n, cur.d), today: i >= 0 && i < DAYS ? mine.n[i] : 0 }];
    if (cur.size === 1) BUDDIES.forEach((name, k) => members.push({ key: 'b' + k, buddy: name, total: DIFF[cur.d].pace * Math.max(0, Math.min(DAYS, i + 1)) }));
    else ranked(cur.others, cur.d).slice(0, cur.size - 1).sort().forEach((k) => members.push({ key: k, total: total(cur.others[k].n, cur.d), today: i >= 0 && i < DAYS ? cur.others[k].n[i] : 0, at: Math.min(DAYS - 1, Math.floor(cur.others[k].t / 1440)) }));
    const sum = members.reduce((s, m) => s + m.total, 0), goal = goalOf(cur), pct = Math.min(100, Math.floor((sum / goal) * 100));
    const phase = cur.end ? cur.end : sum >= goal ? 'reached' : i < DAYS ? 'active' : i < DAYS + graceOf(cur) ? 'last' : 'over';
    return { cur, mine, members, total: sum, goal, pct, step: Math.min(3, Math.floor(pct / 25)), day: Math.max(0, Math.min(DAYS - 1, i)), left: Math.max(0, DAYS - 1 - i), phase };
  }
  const busy = (x, prof, now) => !!(x.cur && !x.cur.end && ['active', 'reached', 'last'].includes(view(prof, now).phase));
  function start(prof, x, spec, rand) {
    const me = x.ids[spec.id] || randHex(2, rand); x.ids[spec.id] = me;
    x.cur = cleanCur(Object.assign({}, spec, { me })); write(prof, x); return { ok: true, cur: x.cur, code: encodeExpedition(spec) };
  }
  function create(prof, opts, now, rand) {
    if (!plain(prof)) return { ok: false, error: 'value' };
    const spec = { id: randHex(3, rand), from: dk(now || new Date()), size: Number(opts && opts.size), g: Number(opts && opts.g), d: Number(opts && opts.d) };
    if (!validSpec(spec)) return { ok: false, error: 'value' };
    settle(prof, now); const x = read(prof);
    return busy(x, prof, now) ? { ok: false, error: 'busy' } : start(prof, x, spec, rand);
  }
  function join(prof, text, now, rand) {
    const r = decodeExpedition(text); if (!r.ok) return extract(text, 'LE', SIZE_E).length ? { ok: false, error: 'effort' } : r;
    const at = now || new Date(), s = r.spec; settle(prof, at); const x = read(prof), i = dayIndex(s.from, at);
    if (s.size < 2) return { ok: false, error: 'solo' };
    if (x.claimed.includes(s.id)) return { ok: false, error: 'done' };
    if (x.cur && x.cur.id === s.id) return { ok: false, error: 'dup' };
    if (i < -1) return { ok: false, error: 'future' };
    if (i >= DAYS) return { ok: false, error: 'ended' };
    if (busy(x, prof, at)) return { ok: false, error: 'busy' };
    const out = start(prof, x, s, rand); merge(prof, text, at); return out;
  }
  function merge(prof, text, now) {
    const x = read(prof), c = x.cur, res = { ok: false, added: 0, updated: 0, same: 0, self: 0, other: 0, bad: 0, found: 0 };
    if (!c) return res;
    // Un code daté du futur (plus que l'écart maximal entre fuseaux, 26 h) gagnerait d'avance et bloquerait les vrais codes
    const limit = (new Date(now || Date.now()) - new Date(c.from + 'T00:00:00')) / 6e4 + 26 * 60;
    const seen = {}; // meilleure version de chaque membre dans ce texte
    extract(text, 'LE', SIZE_E).forEach((body) => {
      res.found++; const r = decodeEffort(body);
      if (!r.ok) res.bad++; else if (r.id !== c.id || c.size === 1) res.other++; else if (r.me === c.me) res.self++; else if (r.effort.t > limit) res.bad++; else if (newer(r.effort, seen[r.me])) seen[r.me] = r.effort;
    });
    Object.keys(seen).sort().forEach((k) => { const old = c.others[k]; if (newer(seen[k], old)) { c.others[k] = seen[k]; if (old) res.updated++; else res.added++; } else res.same++; });
    res.ok = res.added + res.updated + res.same + res.self > 0;
    x.cur = cleanCur(c); write(prof, x); return res;
  }
  // Fin d'expédition : victoire (récompense une seule fois) ou échec doux. Sans effet tant qu'elle court.
  function settle(prof, now, rng) {
    const at = now || new Date(), v = view(prof, at); if (!v || (v.phase !== 'reached' && v.phase !== 'over')) return null;
    const x = read(prof), c = x.cur, won = v.phase === 'reached';
    c.end = won ? 'won' : 'lost';
    if (won && !x.claimed.includes(c.id)) {
      x.claimed.push(c.id);
      try { if (LS.Adventure && LS.Adventure.loot) c.item = LS.Adventure.loot(prof, rng, LS.Adventure.GUARD, at).id; } catch (e) { console.error('expedition', e); }
      try { if (LS.Rewards && LS.Rewards.actionCoin) c.coins = LS.Rewards.actionCoin(prof, dk(at), 'exped:' + c.id, COINS, true) || 0; } catch (e) { console.error('expedition', e); }
    }
    x.hist = x.hist.filter((h) => h.id !== c.id).concat({ id: c.id, from: c.from, size: c.size, g: c.g, d: c.d, total: Math.min(999, v.total), won }).slice(-MAX_HIST);
    write(prof, x); return c.end;
  }
  // Un code arrivé en retard peut encore transformer un au revoir en victoire
  function revive(prof, now, rng) {
    const v = view(prof, now); if (!v || v.phase !== 'lost' || v.total < v.goal) return null;
    const x = read(prof); x.cur.end = null; write(prof, x); return settle(prof, now, rng);
  }
  function leave(prof) { const x = read(prof); x.cur = null; write(prof, x); }
  function setName(prof, key, name) { const x = read(prof); if (!x.cur || !ME_RE.test(key)) return; const s = cleanName(name); if (s) x.cur.names[key] = s; else delete x.cur.names[key]; write(prof, x); }
  function setSeen(prof) { const x = read(prof); if (x.cur) { x.cur.seen = true; write(prof, x); } }
  const effortCode = (prof, now) => { const c = read(prof).cur; return c ? encodeEffort(c.id, c.me, myEffort(prof, c, now || new Date())) : null; };

  LS.expedLogic = { DAYS, GRACE, CAP, REST, DIFF, GUARDIANS: G, encodeExpedition, decodeExpedition, encodeEffort, decodeEffort, extract, goalsOn, myEffort, effortCode, read, view, create, join, merge, settle, revive, leave, setName, goalOf, dayIndex };

  /* ---------- Interface ---------- */
  if (!APP.camp || !APP.sheet) return;
  const esc = (s) => APP.esc(s);
  const T = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);
  const save = (prof) => { try { APP.store.save(); } catch (e) { console.error('expedition', e); } APP.emit('camp', { prof }); };
  const ERR = {
    format: 'Ce code n\'est pas valide : vérifie qu\'il est complet.', check: 'Ce code contient une faute : demande qu\'on te le renvoie.', value: 'Ce code n\'est pas valide.',
    effort: 'C\'est un code d\'effort. Il faut d\'abord le code d\'expédition (il commence par LX).', solo: 'Cette expédition se joue en solo.',
    done: 'Tu as déjà vécu cette expédition.', dup: 'Tu es déjà dans cette expédition.', future: 'Cette expédition n\'a pas encore commencé : vérifie la date de ton appareil.',
    ended: 'Cette expédition est terminée. Lancez-en une nouvelle !', busy: 'Une expédition est déjà en cours : termine-la ou quitte-la d\'abord.'
  };
  const state = { screen: 'home', form: { size: 2, g: 0, d: 1 }, msg: '', ok: true, out: null, film: false, sure: false };
  let back = null, film = null, raf = 0;
  const now = () => new Date();

  /* ----- Le gardien, peint : la brume teintée et son signe distinctif ----- */
  let buf = null;
  function paint(cv, gi, calm, t) {
    const g = cv.getContext && cv.getContext('2d'), D = LS.Anime; if (!g || !D || !D.brume) return;
    const w = cv.clientWidth || 300, h = cv.clientHeight || 170, r = Math.min(2, window.devicePixelRatio || 1), W = Math.round(w * r), H = Math.round(h * r), K = G[gi];
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    g.setTransform(1, 0, 0, 1, 0, 0);
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, calm > 0.7 ? '#7fc4ea' : '#3b3f6e'); sky.addColorStop(1, calm > 0.7 ? '#ffe7bd' : '#b9a7c9'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = K.tint; g.globalAlpha = 0.35; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    g.fillStyle = '#2f4a3a'; g.beginPath(); g.moveTo(0, H); g.lineTo(0, H * 0.84); g.quadraticCurveTo(W * 0.5, H * 0.72, W, H * 0.86); g.lineTo(W, H); g.fill();
    const s = Math.min(H * 0.8, W * 0.62), x = W / 2, y = H * 0.88;
    if (!buf) buf = document.createElement('canvas'); if (buf.width !== W || buf.height !== H) { buf.width = W; buf.height = H; }
    const b = buf.getContext('2d'); b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = 'source-over'; b.clearRect(0, 0, W, H);
    D.brume(b, x, y, s, t, 1 - calm * 0.85); b.globalCompositeOperation = 'source-atop'; b.globalAlpha = 0.55; b.fillStyle = K.tint; b.fillRect(0, 0, W, H); b.globalAlpha = 1;
    if (calm >= 1) peace(b, x, y, s);
    g.drawImage(buf, 0, 0);
    deco(g, K.deco, x, y, s, t);
  }
  // Apaisé : le visage soucieux de la brume laisse place à des yeux clos et un sourire
  function peace(b, x, y, s) {
    const c = b.getImageData(Math.round(x + s * 0.12), Math.round(y - s * 0.62), 1, 1).data, rgb = `${c[0]},${c[1]},${c[2]}`;
    b.save(); b.globalCompositeOperation = 'source-atop'; b.translate(x - s * 0.1, y - s * 0.43); b.scale(1.35, 1);
    const soft = b.createRadialGradient(0, 0, s * 0.14, 0, 0, s * 0.23); soft.addColorStop(0, `rgb(${rgb})`); soft.addColorStop(1, `rgba(${rgb},0)`); b.fillStyle = soft; b.fillRect(-s * 0.3, -s * 0.3, s * 0.6, s * 0.6); b.restore();
    b.save(); b.translate(x - s * 0.1, y - s * 0.45); b.strokeStyle = '#352b52'; b.lineWidth = s * 0.026; b.lineCap = 'round';
    [-1, 1].forEach((d) => { b.beginPath(); b.arc(d * s * 0.14, s * 0.02, s * 0.055, Math.PI * 1.12, Math.PI * 1.88); b.stroke(); });
    b.beginPath(); b.arc(0, s * 0.07, s * 0.08, Math.PI * 0.18, Math.PI * 0.82); b.stroke(); b.restore();
  }
  function deco(g, kind, x, y, s, t) {
    g.save(); g.translate(x, y); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#2d2440'; g.lineWidth = s * 0.018;
    const shape = (fill, pts) => { g.fillStyle = fill; g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a * s, b * s) : g.moveTo(a * s, b * s))); g.closePath(); g.fill(); g.stroke(); };
    const bob = Math.sin(t * 1.3) * 0.012;
    if (kind === 'moon') { g.fillStyle = '#ffe9a0'; g.beginPath(); g.arc(0, (-0.83 + bob) * s, s * 0.12, 0.5, 4.4); g.quadraticCurveTo(-s * 0.02, (-0.82 + bob) * s, Math.cos(0.5) * s * 0.12, (-0.83 + bob) * s + Math.sin(0.5) * s * 0.12); g.fill(); g.stroke(); }
    if (kind === 'leaves') [[-0.3, -0.7, -0.6], [-0.1, -0.82, -0.2], [0.1, -0.83, 0.3], [0.29, -0.72, 0.7]].forEach(([a, b, rot]) => { g.save(); g.translate(a * s, (b + bob) * s); g.rotate(rot); g.fillStyle = '#86c45c'; g.beginPath(); g.ellipse(0, -s * 0.07, s * 0.055, s * 0.11, 0, 0, Math.PI * 2); g.fill(); g.stroke(); g.restore(); });
    if (kind === 'flames') [[-0.26, -0.68, 0.14], [0, -0.77, 0.22], [0.26, -0.68, 0.14]].forEach(([a, b, k], i) => { const f = Math.sin(t * 6 + i) * 0.02; shape('#ffb13d', [[a - 0.07, b], [a - 0.04, b - k * 0.55], [a + f, b - k], [a + 0.05, b - k * 0.5], [a + 0.07, b]]); });
    if (kind === 'crystals') [[-0.28, -0.68, 0.17], [-0.09, -0.78, 0.23], [0.12, -0.77, 0.18], [0.29, -0.67, 0.13]].forEach(([a, b, k]) => shape('#d8f4ff', [[a - 0.05, b], [a - 0.05, b - k * 0.6], [a, b - k], [a + 0.05, b - k * 0.6], [a + 0.05, b]]));
    if (kind === 'rings') { g.strokeStyle = '#eafffb'; [[0.58, -0.22, 0], [0.5, -0.42, 2], [0.38, -0.68, 4]].forEach(([rx, cy, p]) => { g.lineWidth = s * 0.026; g.beginPath(); g.ellipse(0, cy * s, rx * s, rx * s * 0.2, 0, t * 1.6 + p, t * 1.6 + p + 3.9); g.stroke(); }); }
    if (kind === 'shell') { g.fillStyle = '#b79766'; g.beginPath(); g.ellipse(0, (-0.64 + bob) * s, s * 0.42, s * 0.28, 0, Math.PI, Math.PI * 2); g.fill(); g.stroke(); [-0.2, 0, 0.2].forEach((a) => shape('#d9bd87', [[a - 0.07, -0.7 + bob], [a, -0.82 + bob], [a + 0.07, -0.7 + bob], [a, -0.66 + bob]])); }
    g.restore();
  }
  function animate() {
    cancelAnimationFrame(raf); if (!back) return;
    const all = Array.from(back.querySelectorAll('canvas[data-g]')), one = (cv, t) => paint(cv, Number(cv.dataset.g), Number(cv.dataset.calm) || 0, t);
    all.forEach((cv) => one(cv, 2));
    const big = back.querySelector('.ex-stage canvas'); if (!big || APP.reducedMotion()) return;
    let last = 0;
    const step = (ms) => { if (!big.isConnected) return; raf = requestAnimationFrame(step); if (film || ms - last < 66) return; last = ms; one(big, ms / 1000); };
    raf = requestAnimationFrame(step);
  }
  const stage = (gi, calm, label) => `<div class="ex-stage"><canvas data-g="${gi}" data-calm="${calm}" role="img" aria-label="${esc(T(G[gi].name))}"></canvas>${label || ''}</div>`;
  function playFilm(keys) {
    const host = back.querySelector('.ex-stage'), F = LS.Film; if (!host || !F || APP.reducedMotion() || (LS.Prefs && LS.Prefs.get().film === 'off')) return;
    const plate = F.pick(...keys); if (!plate) return;
    const drop = () => { if (film) { film.destroy(); film = null; } host.classList.remove('filming'); const s = host.querySelector('.ex-skip'); if (s) s.remove(); };
    film = F.mount(host, Object.assign({}, plate, { loop: false, loopFrom: 0 }), { onEnd: drop, onFail: drop }); if (!film) return;
    host.classList.add('filming');
    const skip = document.createElement('button'); skip.type = 'button'; skip.className = 'ex-skip'; skip.textContent = T('Passer'); skip.addEventListener('click', drop); host.appendChild(skip);
  }

  /* ----- Textes à partager ----- */
  const inviteText = (cur) => `${T('Viens apaiser un gardien avec moi dans Lifespan ! Ouvre Quêtes, puis Expédition, choisis « Rejoindre » et colle ce code :')}\n${encodeExpedition(cur)}`;
  const effortText = (prof) => `${T('Mon effort pour notre expédition. Colle ce message dans Expédition :')}\n${effortCode(prof, now())}`;
  const shareBox = (id, label, text, primary) => `<div class="ex-share"><label for="ex-${id}">${label}</label><textarea id="ex-${id}" rows="4" readonly data-notr spellcheck="false">${esc(text)}</textarea>
    <div class="ex-row">${navigator.share ? `<button type="button" class="gf-btn${primary ? '' : ' alt'}" data-share="${id}">Envoyer</button>` : ''}<button type="button" class="gf-btn${primary && !navigator.share ? '' : ' alt'}" data-copy="${id}">Copier le message</button></div></div>`;
  const nbr = (n) => `<b data-notr>${esc(String(n))}</b>`;
  const msgLine = () => `<p class="ex-msg${state.ok ? '' : ' bad'}" role="status" aria-live="polite">${state.msg}</p>`;

  /* ----- Écrans ----- */
  function homeHtml(x) {
    return `<div class="gf"><h3 class="gf-title">Un géant a besoin d'aide</h3>${stage(0, 0.1)}
      <p>Pendant 7 jours, chaque objectif que tu accomplis pour de vrai l'apaise un peu. Seul ou entre amis : personne n'est jugé, chaque geste compte.</p>
      <button type="button" class="gf-btn" data-go="new">Partir en expédition</button>
      <form data-join class="ex-join"><label for="ex-join">On t'a envoyé un code ? Rejoins le groupe</label>
        <textarea id="ex-join" rows="2" maxlength="${MAX_TEXT}" placeholder="${esc(T('Colle ici le message reçu'))}" spellcheck="false" autocomplete="off" data-notr></textarea>
        <button type="submit" class="gf-btn alt">Rejoindre</button></form>${msgLine()}</div>${histHtml(x)}`;
  }
  function histHtml(x) {
    if (!x.hist.length) return '';
    return `<div class="gf"><h3 class="gf-title">Souvenirs</h3><ul class="ex-hist">${x.hist.slice().reverse().map((h) => `<li><canvas data-g="${h.g}" data-calm="${h.won ? 1 : 0.4}" aria-hidden="true"></canvas><div><b>${esc(T(G[h.g].name))}</b><span>${h.won ? 'Apaisé ensemble' : 'Parti dans la brume'}</span><span class="ex-dim" data-notr>${esc(noon(h.from).toLocaleDateString(LS.i18n && LS.i18n.locale || 'fr-FR', { day: 'numeric', month: 'long' }))}</span></div></li>`).join('')}</ul></div>`;
  }
  function newHtml() {
    const f = state.form, goal = goalOf({ size: f.size, d: f.d });
    const chip = (k, v, label, on) => `<button type="button" class="ex-chip" data-set="${k}" data-v="${v}" aria-pressed="${on}">${label}</button>`;
    return `<div class="gf"><h3 class="gf-title">Préparer le départ</h3>
      <fieldset><legend>Combien de personnes ?</legend><div class="ex-chips six">${[1, 2, 3, 4, 5, 6].map((n) => chip('size', n, n === 1 ? 'Solo' : `<span data-notr>${n}</span>`, f.size === n)).join('')}</div>
        <p class="ex-dim">${f.size === 1 ? 'Noisette et Galet, deux compagnons imaginaires, marchent avec toi à un rythme régulier.' : 'Toi compris. Chaque personne utilise son propre téléphone.'}</p></fieldset>
      <fieldset><legend>Quel gardien ?</legend><div class="ex-guards">${G.map((k, i) => `<button type="button" class="ex-guard" data-set="g" data-v="${i}" aria-pressed="${f.g === i}"><canvas data-g="${i}" data-calm="0.15" aria-hidden="true"></canvas><span>${esc(T(k.name))}</span></button>`).join('')}</div>
        <p class="ex-line">${esc(T(G[f.g].line))}</p></fieldset>
      <fieldset><legend>Difficulté</legend><div class="ex-chips">${DIFF.map((d, i) => chip('d', i, `<span>${d.name}</span><small>${d.hint}</small>`, f.d === i)).join('')}</div></fieldset>
      <p class="ex-goal"><span>Objectif commun en 7 jours :</span> ${nbr(goal)} <span>efforts</span></p>${msgLine()}
      <div class="ex-row"><button type="button" class="gf-btn alt" data-go="home">Retour</button><button type="button" class="gf-btn" data-start>C'est parti</button></div></div>`;
  }
  const who = (v, m) => {
    if (m.me) return '<b>Toi</b>';
    if (m.buddy) return `<b data-notr>${esc(m.buddy)}</b> <span class="ex-dim">compagnon imaginaire</span>`;
    const n = v.members.filter((o) => !o.me).indexOf(m) + 1, name = v.cur.names[m.key];
    return name ? `<b data-notr>${esc(name)}</b>` : `<b><span>Voyageur</span> <span data-notr>${n}</span></b>`;
  };
  function membersHtml(v) {
    const missing = v.cur.size - v.members.length;
    return `<ul class="ex-members">${v.members.map((m) => `<li><span class="ex-who">${who(v, m)}</span><span class="ex-n">${nbr(m.total)} <span>efforts</span></span>
      ${m.me || m.buddy ? '' : `<span class="ex-dim"><span>Dernières nouvelles : jour</span> <span data-notr>${m.at + 1}</span></span><label class="ex-nick"><span>Surnom (reste sur ton appareil)</span><input type="text" maxlength="20" data-nick="${esc(m.key)}" value="${esc(v.cur.names[m.key] || '')}" autocomplete="off" data-notr></label>`}</li>`).join('')}
      ${v.cur.size > 1 ? Array.from({ length: Math.max(0, missing) }, () => '<li class="ex-wait"><span class="ex-dim">Une place attend son premier code d\'effort</span></li>').join('') : ''}</ul>`;
  }
  function gaugeHtml(v) {
    return `<div class="ex-gauge"><div class="gf-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${v.goal}" aria-valuenow="${Math.min(v.total, v.goal)}" aria-label="Apaisement du gardien"><i style="width:${v.pct}%"></i></div>
      <div class="ex-marks" aria-hidden="true">${[25, 50, 75].map((p) => `<span class="${v.pct >= p ? 'on' : ''}" style="left:${p}%">◆</span>`).join('')}</div>
      <p class="ex-count">${nbr(Math.min(v.total, v.goal))} <span>sur</span> ${nbr(v.goal)} <span>efforts</span></p></div>`;
  }
  function liveHtml(prof, v) {
    const c = v.cur, K = G[c.g], solo = c.size === 1, rest = resting(prof, dk(now())), last = v.phase === 'last';
    const alone = !solo && v.members.length === 1;
    const invite = solo ? '' : shareBox('invite', 'Invite tes proches avec ce message', inviteText(c), alone);
    return `<div class="gf"><h3 class="gf-title">${esc(T(K.name))}</h3>${stage(c.g, v.pct / 100)}
      <p class="ex-days">${last ? '<span>Les 7 jours sont passés. Rassemblez vos derniers codes d\'effort !</span>' : `<span>Jour</span> ${nbr(v.day + 1)} <span>sur 7</span> · <span>Jours restants après aujourd'hui :</span> ${nbr(v.left)}`}</p>
      ${gaugeHtml(v)}<p class="ex-line">${esc(T(v.step ? K.story[v.step - 1] : K.line))}</p>
      ${rest ? '<p class="ex-note">Tu es en mode Repos. Aucune pression : tes compagnons portent une partie de ton sac.</p>' : ''}</div>
      ${alone ? `<div class="gf"><h3 class="gf-title">Rassemble ton groupe</h3>${invite}</div>` : ''}
      <div class="gf"><h3 class="gf-title">${solo ? 'Aujourd\'hui' : 'Chaque jour, en 2 gestes'}</h3>
        <p><span>Objectifs cochés aujourd'hui :</span> ${nbr(goalsOn(prof, dk(now())))} <span class="ex-dim">(8 comptent au maximum)</span></p>
        ${solo ? '<p class="ex-dim">Coche tes objectifs comme d\'habitude : le gardien le sent tout seul.</p>' : `
        ${state.out === 'effort' ? shareBox('effort', '1. Envoie ce message à ton groupe', effortText(prof), true) : '<button type="button" class="gf-btn" data-effort>1. Mon code d\'effort</button>'}
        <form data-paste class="ex-join"><label for="ex-paste">2. Colle les messages reçus (un ou plusieurs)</label>
          <textarea id="ex-paste" rows="3" maxlength="${MAX_TEXT}" placeholder="${esc(T('Colle ici les messages reçus'))}" spellcheck="false" autocomplete="off" data-notr></textarea>
          <button type="submit" class="gf-btn alt">Ajouter à la jauge</button></form>`}
        ${msgLine()}</div>
      <div class="gf"><h3 class="gf-title">Le groupe</h3>${membersHtml(v)}
        ${solo || alone ? '' : `<details><summary>Inviter quelqu'un</summary>${invite}</details>`}
        <button type="button" class="ex-quit" data-quit>${state.sure ? 'Confirmer : quitter l\'expédition' : 'Quitter l\'expédition'}</button></div>`;
  }
  function endHtml(prof, v) {
    const c = v.cur, K = G[c.g], won = c.end === 'won', it = won && c.item && LS.Adventure && LS.Adventure.ITEM[c.item], solo = c.size === 1;
    return `<div class="gf"><h3 class="gf-title">${won ? 'Gardien apaisé !' : 'Il s\'éloigne doucement'}</h3>${stage(c.g, won ? 1 : v.pct / 100)}
      <p class="ex-line">${esc(T(won ? K.win : AWAY))}</p>${gaugeHtml(v)}
      ${it ? `<div class="ex-loot"><p class="ex-dim">Votre récompense</p><p><b>${esc(T(it.name))}</b></p><p>${esc(T(it.text))}</p><p class="ex-dim">Rangée dans le sac de L'Aventure.</p>${c.coins ? `<p><span>Pièces gagnées :</span> ${nbr(c.coins)}</p>` : ''}</div>` : ''}</div>
      ${solo ? '' : `<div class="gf"><h3 class="gf-title">${won ? 'Fêtez ça ensemble' : 'Un dernier message ?'}</h3>
        ${shareBox('effort', won ? 'Envoie ton dernier code pour que les autres voient aussi la victoire' : 'Mon dernier code d\'effort', effortText(prof), won)}
        <form data-paste class="ex-join"><label for="ex-paste">Messages arrivés en retard</label><textarea id="ex-paste" rows="3" maxlength="${MAX_TEXT}" spellcheck="false" autocomplete="off" data-notr></textarea><button type="submit" class="gf-btn alt">Ajouter à la jauge</button></form></div>`}
      <div class="gf">${msgLine()}<button type="button" class="gf-btn" data-done>Ranger le souvenir et repartir</button></div>`;
  }

  function draw(focus) {
    const prof = APP.active(); if (!back || !back.isConnected || !prof) return;
    if (film) { film.destroy(); film = null; }
    const before = read(prof).cur, ended = settle(prof, now()); if (ended) { save(prof); if (ended === 'won') state.film = true; }
    const v = view(prof, now()), box = back.querySelector('[data-ex]'), sc = back.querySelector('.sheet-body'), had = box.contains(document.activeElement) || !back.contains(document.activeElement);
    const y = sc ? sc.scrollTop : 0;
    if (v) box.innerHTML = v.cur.end ? endHtml(prof, v) : liveHtml(prof, v);
    else box.innerHTML = state.screen === 'new' ? newHtml() : homeHtml(read(prof));
    if (sc) sc.scrollTop = ended || focus === 'top' ? 0 : y;
    if (focus && focus !== 'top') { const n = box.querySelector(focus); if (n) n.focus({ preventScroll: true }); }
    // Le bouton touché n'existe plus : le focus va au message, sinon au titre, jamais hors de la feuille
    if (had && !box.contains(document.activeElement)) { const n = box.querySelector('.ex-msg:not(:empty)') || box.querySelector('h3'); if (n) { n.tabIndex = -1; n.focus({ preventScroll: true }); } }
    animate();
    if (v && state.film && v.cur.end === 'won') { state.film = false; setSeen(prof); save(prof); playFilm(['adv/paix', 'act/lien']); }
    else if (v && state.film === 'start') { state.film = false; playFilm(['adv/gardien']); }
    if (ended && before && sc) sc.scrollTop = 0;
  }
  const say = (msg, ok) => { state.msg = msg; state.ok = ok !== false; };
  function report(r) {
    if (r.added || r.updated) return say(`<span>Codes ajoutés ou mis à jour :</span> ${nbr(r.added + r.updated)}<span>. Merci !</span>`);
    if (r.same) return say('<span>Ces nouvelles étaient déjà comptées.</span>');
    if (r.self) return say('<span>C\'est ton propre code : tes efforts sont déjà comptés.</span>');
    if (r.other) return say('<span>Ce code vient d\'une autre expédition.</span>', false);
    if (r.bad) return say(`<span>${ERR.check}</span>`, false);
    return say('<span>Aucun code d\'effort trouvé (il commence par LE).</span>', false);
  }
  function copy(area) {
    const fallback = () => { try { area.focus(); area.select(); return document.execCommand('copy'); } catch (e) { return false; } };
    return navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(area.value).then(() => true, fallback) : Promise.resolve(fallback());
  }
  function onClick(e) {
    const b = e.target.closest('button'), prof = APP.active(); if (!b || !prof) return;
    const d = b.dataset;
    if (d.go) { state.screen = d.go; say(''); draw('top'); }
    else if (d.set) { state.form[d.set] = Number(d.v); draw(`[data-set="${d.set}"][data-v="${d.v}"]`); }
    else if (b.hasAttribute('data-start')) { const r = create(prof, state.form, now()); if (!r.ok) { say(`<span>${ERR[r.error] || ERR.value}</span>`, false); draw(); return; } state.out = null; state.film = 'start'; say(''); save(prof); draw('top'); }
    else if (b.hasAttribute('data-effort')) { state.out = 'effort'; say(''); draw('#ex-effort'); }
    else if (d.copy) copy(b.closest('.ex-share').querySelector('textarea')).then((ok) => { b.textContent = T(ok ? 'Copié !' : 'Sélectionne le texte et copie-le'); });
    else if (d.share) navigator.share({ text: b.closest('.ex-share').querySelector('textarea').value }).catch(() => {});
    else if (b.hasAttribute('data-quit')) { if (!state.sure) { state.sure = Date.now(); draw('[data-quit]'); return; } if (Date.now() - state.sure < 700) return; /* double toucher */ state.sure = false; leave(prof); state.screen = 'home'; say(''); save(prof); draw('top'); }
    else if (b.hasAttribute('data-done')) { leave(prof); state.screen = 'home'; state.out = null; say(''); save(prof); draw('top'); }
  }
  function onSubmit(e) {
    e.preventDefault(); const prof = APP.active(), area = e.target.querySelector('textarea'); if (!prof || !area) return;
    if (e.target.hasAttribute('data-join')) {
      const r = join(prof, area.value, now());
      if (!r.ok) { say(`<span>${ERR[r.error] || ERR.value}</span>`, false); draw(); const a = back.querySelector('#ex-join'); if (a) a.value = area.value; return; }
      state.out = null; state.film = 'start'; say('<span>Tu as rejoint l\'expédition. Envoie ton code d\'effort pour te présenter !</span>'); save(prof); draw('top');
    } else {
      const r = merge(prof, area.value, now()); report(r);
      if (revive(prof, now()) === 'won') state.film = true;
      save(prof); draw();
      if (!r.ok) { const a = back.querySelector('#ex-paste'); if (a) a.value = area.value; }
    }
  }
  function openSheet() {
    Object.assign(state, { screen: 'home', msg: '', ok: true, out: null, sure: false, film: false });
    const prof = APP.active(), c = prof && read(prof).cur; if (c && c.end === 'won' && !c.seen) state.film = true;
    back = APP.sheet('Expédition', '<div class="ex" data-ex></div>');
    back.addEventListener('click', onClick); back.addEventListener('submit', onSubmit);
    back.addEventListener('change', (e) => { const i = e.target.closest('[data-nick]'), p = APP.active(); if (i && p) { setName(p, i.dataset.nick, i.value); save(p); const li = i.closest('li'), v = view(p, now()), m = v && v.members.find((x) => x.key === i.dataset.nick); if (li && m) li.querySelector('.ex-who').innerHTML = who(v, m); } });
    draw('top');
  }

  APP.camp.add({
    id: 'expedition', order: 30, title: 'Expédition', icon: 'M3 20h18M5 20l7-13 7 13M12 7V3l5 1.5L12 6',
    sub: (prof) => { const v = view(prof, now()); return !v ? T('Apaiser un géant à plusieurs') : v.cur.end ? T('Un souvenir t\'attend') : `${T(G[v.cur.g].name)} · ${v.pct} %`; },
    badge: (prof) => { const v = view(prof, now()); if (!v || resting(prof, dk(now()))) return ''; if (v.phase === 'reached' || (v.phase === 'won' && !v.cur.seen)) return 'Victoire !'; return v.phase === 'active' ? `${v.day + 1}/7` : ''; },
    open: openSheet
  });
})();
