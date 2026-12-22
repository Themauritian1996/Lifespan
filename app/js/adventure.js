/* Lifespan — moteur du jeu de rôle « L'Aventure » (logique pure, testable sous Node). docs/CONTRATS-AVENTURE.md, tâche 8.
   Une vraie action → de l'XP (ailleurs) → une action de jeu ici. Ce moteur ne donne et ne retire JAMAIS d'XP.
   Hasard injectable (rng) ; chaque fonction écrit le résultat dans prof.game.adv et le renvoie : l'écran sauvegarde, puis anime. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  const plain = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
  const own = (o, k) => plain(o) && typeof k === 'string' && k !== '__proto__' && Object.prototype.hasOwnProperty.call(o, k);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const num = (x, d) => (typeof x === 'number' && isFinite(x) ? x : d);
  const int = (x, d, a, b) => clamp(Math.floor(num(x, d)), a, b);
  const isDay = (k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && !isNaN(Date.parse(k));
  const dk = (d) => { const x = new Date(d == null ? Date.now() : d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const shift = (day, n) => { const x = new Date(day + 'T12:00:00'); x.setDate(x.getDate() + n); return dk(x); };
  const xpOf = (prof) => Math.max(0, num(prof && prof.xp, 0));
  const roll = (rng, n) => clamp(Math.floor((rng || Math.random)() * n) + 1, 1, n);

  /* ---------- Constantes ---------- */
  const XP_PER = 30, FREE = 3, MAX_ACT = 12, MAX_LOG = 40, REGIONS = 5, STEPS = 6, PITY = 7, CHEST_ODDS = 6, POINTS = 3, BASE0 = 8;
  const STATS = ['vigueur', 'force', 'vitalite', 'esprit', 'calme', 'lien'];
  const IS_STAT = {}; STATS.forEach((s) => { IS_STAT[s] = 1; });
  const MODES = {
    doux: { name: 'Doux', text: 'Aucun malus, même après une longue absence. Un cadeau t\'attend au retour.', dc: 0, coins: 1 },
    aventure: { name: 'Aventure', text: 'L\'équilibre : après 2 jours sans objectif, un dé du destin peut poser un petit malus réparable.', dc: 0, coins: 1 },
    heroique: { name: 'Héroïque', text: 'Difficulté +1, pièces +50 %. Après 4 jours sans objectif, deux dés du destin : le plus bas compte.', dc: 1, coins: 1.5 }
  };
  // Effets en cours : v = bonus au dé, n = nombre de jets
  const FX = {
    brume: { name: 'Brume épaisse', v: -2, n: 3, bad: true },
    sac: { name: 'Sac alourdi', v: -1, n: 2, bad: true },
    repos: { name: 'Repos bienfaisant', v: 1, n: 3 },
    corde: { name: 'Corde tressée', v: 2, n: 1 },
    lampe: { name: 'Lampe de poche-lune', v: 3, n: 1 }
  };
  const RARITY = { commun: 60, rare: 27, epique: 11, legendaire: 2 };
  const GUARD = { commun: 0, rare: 70, epique: 25, legendaire: 5 }; // trésor d'un gardien
  // slot : objet à porter ; use : objet à utiliser depuis le sac ; sinon souvenir
  const I = (id, kind, rarity, name, text, x) => Object.assign({ id, kind, rarity, name, text }, x);
  const ITEMS = [
    I('r_vig', 'relique', 'rare', 'Semelles de grand vent', '+1 à tes jets de Vigueur.', { slot: 'relic', stat: 'vigueur' }),
    I('r_for', 'relique', 'rare', 'Bracelet de racine', '+1 à tes jets de Force.', { slot: 'relic', stat: 'force' }),
    I('r_vit', 'relique', 'rare', 'Gourde de rosée', '+1 à tes jets de Vitalité.', { slot: 'relic', stat: 'vitalite' }),
    I('r_esp', 'relique', 'rare', 'Loupe d\'étoile', '+1 à tes jets d\'Esprit.', { slot: 'relic', stat: 'esprit' }),
    I('r_cal', 'relique', 'rare', 'Galet qui respire', '+1 à tes jets de Calme.', { slot: 'relic', stat: 'calme' }),
    I('r_lie', 'relique', 'rare', 'Tresse des amitiés', '+1 à tes jets de Lien.', { slot: 'relic', stat: 'lien' }),
    I('r_aub', 'relique', 'legendaire', 'Broche de l\'aube', '+1 à tous tes jets.', { slot: 'relic', stat: '*' }),
    I('c_rub', 'charme', 'epique', 'Ruban de patience', 'Porté : une relance gratuite par jour après un échec.', { slot: 'charm' }),
    I('c_ecl', 'charme', 'epique', 'Éclat de lune', 'Porté : tes malus durent un jet de moins.', { slot: 'charm' }),
    I('c_plu', 'charme', 'commun', 'Plume du second souffle', 'Après un échec : relance le dé une fois.', { use: 'reroll' }),
    I('c_gre', 'charme', 'commun', 'Grelot chasse-brume', 'Efface tout de suite un malus.', { use: 'clear' }),
    I('t_lon', 'outil', 'epique', 'Longue-vue de cuivre', 'Portée : la difficulté baisse de 1.', { slot: 'tool' }),
    I('t_bat', 'outil', 'rare', 'Bâton de marche', 'Porté : une complication ne coûte qu\'un cœur.', { slot: 'tool' }),
    I('t_cor', 'outil', 'commun', 'Corde tressée', '+2 à ton prochain jet.', { use: 'fx', fx: 'corde' }),
    I('t_lam', 'outil', 'rare', 'Lampe de poche-lune', '+3 à ton prochain jet.', { use: 'fx', fx: 'lampe' }),
    I('p_pai', 'provision', 'commun', 'Petit pain au miel', 'Rend 2 cœurs.', { use: 'heal' }),
    I('p_the', 'provision', 'commun', 'Thé des hauteurs', 'Rend 2 cœurs.', { use: 'heal' }),
    I('p_con', 'provision', 'commun', 'Confiture de mûres', 'Rend 2 cœurs.', { use: 'heal' }),
    I('s_plu', 'souvenir', 'commun', 'Plume bleue', 'Tombée d\'un oiseau qui n\'était pas pressé.'),
    I('s_bou', 'souvenir', 'commun', 'Bouton de nacre', 'Il manque sûrement à un manteau très élégant.'),
    I('s_tic', 'souvenir', 'commun', 'Billet sans destination', 'Valable n\'importe quand, pour n\'importe où.'),
    I('s_boi', 'souvenir', 'rare', 'Boîte à musique', 'Elle joue une note de plus à chaque voyage.'),
    I('s_car', 'souvenir', 'epique', 'Carte postale de demain', 'L\'écriture ressemble beaucoup à la tienne.'),
    I('s_eto', 'souvenir', 'legendaire', 'Étoile en bocal', 'Elle ne brille que si on ne la presse pas.')
  ];
  const BY = {}; ITEMS.forEach((i) => { BY[i.id] = Object.freeze(i); });
  const SLOTS = ['relic', 'charm', 'tool'];

  /* ---------- Domaine d'un objectif → statistique ---------- */
  const VSTAT = {};
  Object.entries({
    vigueur: 'steps mvpa sitting rhr vo2max', force: 'strength grip',
    vitalite: 'fv wg nuts meat ssb upf fish coffee alcohol smoke cpd quit_years cannabis stim opioids weight waist sbp ldl hdl tg hba1c glucose diabetes pm25',
    esprit: 'sleep insomnia shift edu', calme: 'stress meditation nature phq ls optimism purpose', lien: 'social lonely'
  }).forEach(([s, ids]) => ids.split(' ').forEach((id) => { VSTAT[id] = s; }));
  const RX = [[/proche|\bami|famille|appel|nouvelles|friend|family|\bcall|loved|voisin/i, 'lien'], [/renfo|muscu|squat|pompe|gainage|halt[eè]re|\bforce|strength|push-?up|plank/i, 'force'], [/\blire\b|lecture|livre|appren|langue|cours\b|\bread|learn|sommeil|dormir|coucher|sleep/i, 'esprit'], [/m[ée]dit|respir|nature|calme|yoga|breath|calm/i, 'calme'], [/march|cour(ir|se)|v[ée]lo|\bpas\b|nage|walk|\brun|bike|swim/i, 'vigueur']];
  const DOM = { move: 'vigueur', food: 'vitalite', subst: 'vitalite', body: 'vitalite', clin: 'vitalite', sleep: 'esprit', mind: 'calme' };
  const byText = (s) => { const r = RX.find(([re]) => re.test(String(s || ''))); return r ? r[1] : null; };
  const statOfQuest = (q) => { const t = byText(q.title), d = own(DOM, q.dom) ? DOM[q.dom] : null; if (q.dom === 'move' && t === 'force') return t; if (q.dom === 'mind' && (t === 'lien' || t === 'esprit')) return t; return d || t; };
  // Statistique nourrie par une clé d'objectif du jour ('lv:steps', 'm:g:fv', 'm:p:sleep', 'm:<id>', 'q:<id>')
  function statOfKey(prof, key) {
    if (typeof key !== 'string') return null;
    const m = /^(?:lv:|m:[gp]:)([a-z0-9_]+)/.exec(key); if (m) return own(VSTAT, m[1]) ? VSTAT[m[1]] : null;
    const g = plain(prof) && plain(prof.game) ? prof.game : {};
    if (key.startsWith('m:')) { const cs = plain(g.missions) && Array.isArray(g.missions.custom) ? g.missions.custom : [], c = cs.find((x) => plain(x) && 'm:' + x.id === key); return c ? (own(VSTAT, c.varId) ? VSTAT[c.varId] : byText(c.title)) : null; }
    if (key.startsWith('q:')) { const q = (Array.isArray(prof.quests) ? prof.quests : []).find((x) => plain(x) && 'q:' + x.id === key); return q ? statOfQuest(q) : null; }
    return null;
  }
  const qDone = (q, k) => num(plain(q.log) && own(q.log, k) ? q.log[k] : 0, 0) >= (q.kind === 'count' ? Math.max(1, num(q.target, 1)) : 1);
  // Jours d'effort par statistique ; seule la présence d'un geste compte, jamais sa valeur.
  function effort(prof, today, since) {
    const set = {}; STATS.forEach((s) => { set[s] = new Set(); }); if (!plain(prof)) return set;
    const add = (s, k) => { if (s && isDay(k) && k <= today && (!since || k >= since)) set[s].add(k); }, days = plain(prof.game) && plain(prof.game.days) ? prof.game.days : {}, memo = {};
    Object.keys(days).forEach((k) => (Array.isArray(days[k]) ? days[k] : []).forEach((key) => { if (typeof key !== 'string') return; if (!own(memo, key)) memo[key] = statOfKey(prof, key); add(memo[key], k); }));
    (Array.isArray(prof.quests) ? prof.quests : []).forEach((q) => { if (!plain(q) || !plain(q.log)) return; const s = statOfQuest(q); Object.keys(q.log).forEach((k) => { if (qDone(q, k)) add(s, k); }); });
    const F = { steps: 'vigueur', active: 'vigueur', sleep: 'esprit', drinks: 'vitalite', cigs: 'vitalite', stress: 'calme', mood: 'calme' }, ck = plain(prof.checkins) ? prof.checkins : {};
    Object.keys(ck).forEach((k) => { const c = ck[k]; if (!plain(c)) return; const auto = Array.isArray(c.auto) ? c.auto : []; Object.keys(F).forEach((f) => { if (c[f] != null && c[f] !== '' && !auto.includes(f)) add(F[f], k); }); });
    return set;
  }

  /* ---------- Statistiques de départ : habitudes actuelles → 7 à 14 (aucun poids, aucune mesure clinique) ---------- */
  const ramp = (a, b) => (v) => clamp((v - a) / (b - a), 0, 1);
  // [variable, part, 0..1, phrase si c'est un appui, phrase si c'est la marge de progression]
  const START = {
    vigueur: [['mvpa', 0.45, ramp(0, 300), 'parce que tu bouges déjà pour de vrai chaque semaine', 'quelques minutes d\'activité de plus par semaine la feront vite monter'], ['steps', 0.4, ramp(2000, 10000), 'parce que tu marches déjà beaucoup', 'chaque petite marche la fera monter'], ['sitting', 0.15, ramp(12, 5), 'parce que tu passes peu de temps en position assise', 'te lever plus souvent la fera monter']],
    force: [['strength', 1, ramp(0, 120), 'parce que tu fais déjà du renforcement', 'une première séance de renforcement suffira à la faire bouger']],
    vitalite: [['fv', 0.25, ramp(0, 6), 'parce que fruits et légumes sont déjà dans ton assiette', 'un légume de plus par jour la fera monter'], ['wg', 0.1, ramp(0, 3), 'parce que tu choisis souvent des grains entiers', 'un peu plus de grains entiers la fera monter'], ['nuts', 0.05, ramp(0, 5), 'parce que tu manges des noix', 'une poignée de noix de temps en temps aidera'], ['upf', 0.2, ramp(60, 10), 'parce que tu cuisines plutôt simple', 'un repas maison de plus par semaine la fera monter'], ['ssb', 0.1, ramp(10, 0), 'parce que tu bois peu de boissons sucrées', 'remplacer une boisson sucrée par de l\'eau aidera'], ['alcohol', 0.15, ramp(21, 0), 'parce que tu bois peu d\'alcool', 'une soirée sans alcool de plus la fera monter'], ['smoke', 0.15, (v) => ({ never: 1, former: 0.85, current: 0 }[v]), 'parce que tu vis sans tabac', 'chaque pas vers une vie sans tabac la fera bondir']],
    esprit: [['sleep', 0.65, (v) => clamp(1 - Math.max(0, 7 - v, v - 9.25) / 2.5, 0, 1), 'parce que tes nuits sont assez longues', 'une demi-heure de sommeil en plus la fera monter'], ['insomnia', 0.35, ramp(2, 0), 'parce que tu dors plutôt bien', 'un rituel du soir la fera monter']],
    calme: [['meditation', 0.5, ramp(0, 90), 'parce que tu prends déjà des moments de calme', 'cinq minutes de respiration suffiront pour commencer'], ['nature', 0.5, ramp(0, 180), 'parce que tu passes du temps dehors, au vert', 'un moment dans la nature la fera monter']],
    lien: [['social', 0.6, ramp(0, 10), 'parce que tu vois déjà du monde', 'un message à un proche la fera monter'], ['lonely', 0.4, ramp(10, 0), 'parce que tu as des gens autour de toi', 'un petit bonjour par jour la fera monter']]
  };
  function startStats(prof) {
    const v = plain(prof) && plain(prof.values) ? prof.values : {}, ex = plain(prof) && Array.isArray(prof.excluded) ? prof.excluded : [], out = {};
    STATS.forEach((s) => {
      let w = 0, sum = 0; const L = START[s].map(([id, k, f, up, low]) => { const ok = own(v, id) && !ex.includes(id) && (typeof v[id] === 'string' || (typeof v[id] === 'number' && isFinite(v[id]))); return { k, up, low, q: ok ? num(f(v[id]), null) : null }; }).filter((x) => x.q != null);
      L.forEach((x) => { w += x.k; sum += x.k * x.q; }); const score = clamp(7 + Math.round((w ? sum / w : 0.43) * 7), 7, 14);
      const best = L.slice().sort((a, b) => b.k * b.q - a.k * a.q)[0], room = L.slice().sort((a, b) => b.k * (1 - b.q) - a.k * (1 - a.q))[0];
      out[s] = { score, low: !!L.length && score < 10, why: !L.length ? 'un départ équilibré : tes prochains gestes feront le reste' : score >= 10 ? best.up : room.low };
    });
    return out;
  }
  const cleanPts = (p, max) => { const o = {}; let left = max; STATS.forEach((s) => { const n = int(own(p, s) ? p[s] : 0, 0, 0, left); o[s] = n; left -= n; }); return o; };
  const cleanBase = (b) => { if (!plain(b) || !isDay(b.day)) return null; const auto = {}; STATS.forEach((s) => { auto[s] = int(own(b.auto, s) ? b.auto[s] : BASE0, BASE0, 7, 14); }); return { day: b.day, auto, pts: cleanPts(b.pts, POINTS) }; };
  const baseOf = (prof) => cleanBase(plain(prof) && plain(prof.game) && plain(prof.game.adv) ? prof.game.adv.base : null);
  // Fige le départ. Une seconde création garde les stats de départ et la date : seuls les points se redistribuent.
  function create(prof, pts, now) {
    const a = clean(prof, now), auto = {}, old = a.base; if (old) Object.assign(auto, old.auto); else { const S = startStats(prof); STATS.forEach((s) => { auto[s] = S[s].score; }); }
    a.base = { day: old ? old.day : dk(now), auto, pts: cleanPts(pts, POINTS) }; const max = heartsMax(prof, now); a.hearts = old ? Math.min(a.hearts, max) : max; return a.base;
  }

  // Le chemin entre le départ et 20 : 2/3 pour la régularité des 28 derniers jours, 1/3 acquis à vie.
  const rawScore = (base, d28, total) => clamp(base + (20 - base) * ((8 * Math.min(1, d28 / 20) + Math.min(4, 0.4 * Math.sqrt(total))) / 12), 6, 20);
  // { vigueur:{ score, mod, base, days (28 j), total, next (jours d'effort avant le prochain point), pct } … }
  function stats(prof, now) {
    const today = dk(now), from = shift(today, -27), b = baseOf(prof), E = effort(prof, today, b && b.day), out = {};
    STATS.forEach((s) => {
      const base = b ? b.auto[s] + b.pts[s] : BASE0, total = E[s].size; let d = 0; E[s].forEach((k) => { if (k >= from) d++; });
      const raw = rawScore(base, d, total), score = Math.floor(raw + 1e-9); let next = null;
      if (score < 20) for (let i = 1; i <= 120; i++) if (Math.floor(rawScore(base, Math.min(28, d + i), total + i) + 1e-9) > score) { next = i; break; }
      out[s] = { score, mod: Math.floor((score - 10) / 2), base, days: d, total, next, pct: next == null ? 100 : Math.max(0, Math.round((raw - score) * 100)) };
    });
    return out;
  }
  const heartsMax = (prof, now, st) => 5 + Math.max(0, (st || stats(prof, now)).vitalite.mod);

  /* ---------- Apparence qui évolue : jours d'effort cumulés, donc jamais de recul après une absence ---------- */
  const LOOK = [['muscle', [['force', 1], ['vigueur', 0.5]], ['des épaules plus solides', 'des bras plus dessinés', 'une silhouette plus athlétique', 'une carrure de légende']], ['glowUp', [['esprit', 0.5], ['vitalite', 0.5]], ['un regard plus vif', 'des joues plus roses', 'un visage reposé', 'un éclat de matin d\'été']], ['upright', [['calme', 1]], ['un dos plus droit', 'un port de tête plus assuré', 'une démarche tranquille', 'une présence sereine']]];
  function looks(prof, now) {
    const b = baseOf(prof), E = effort(prof, dk(now), b && b.day);
    return LOOK.map(([key, ss, names]) => {
      const s0 = clamp(ss.reduce((x, [s]) => x + ((b ? b.auto[s] + b.pts[s] : BASE0) - 7) / 10, 0) / ss.length, 0, 1), n = ss.reduce((x, [s, w]) => x + E[s].size * w, 0);
      const f = (m) => clamp(0.35 * s0 + 0.75 * (1 - Math.exp(-m / 40)), 0, 1), v = f(n), lvl = Math.min(4, Math.floor(v * 4 + 1e-9)); let days = null;
      if (lvl < 4) for (let i = 1; i <= 200; i++) if (Math.floor(f(n + i * ss[0][1]) * 4 + 1e-9) > lvl) { days = i; break; } return { key, v, days, stat: ss[0][0], name: names[Math.min(3, lvl)] };
    });
  }
  const lookOf = (prof, now) => { const o = {}; looks(prof, now).forEach((l) => { o[l.key] = Math.round(l.v * 1000) / 1000; }); return o; };
  // Prochain changement visible : { stat, days, name } ou null
  const nextLook = (prof, now) => looks(prof, now).filter((l) => l.days != null).sort((a, b) => a.days - b.days)[0] || null;

  /* ---------- Univers et étapes ---------- */
  const METAS = ['classic', 'tower', 'trail', 'space', 'garden'];
  const metaOf = (prof) => { try { if (LS.Rewards && LS.Rewards.universeKey) return LS.Rewards.universeKey(null, prof); } catch (e) { /* repli */ } return 'classic'; };
  const parse = (id) => { const m = /^([0-4])-([0-5])$/.exec(String(id || '')); return m ? { r: +m[1], n: +m[2] } : null; };
  const nextId = (id) => { const p = parse(id); if (!p) return 'end'; return p.n < STEPS - 1 ? p.r + '-' + (p.n + 1) : p.r < REGIONS - 1 ? p.r + 1 + '-0' : 'end'; };
  const ORDER = []; for (let r = 0; r < REGIONS; r++) for (let n = 0; n < STEPS; n++) ORDER.push(r + '-' + n);
  function nodeOf(meta, id) { const p = parse(id), D = LS.AdventureData, u = D && own(D, meta) ? D[meta] : null, g = u && p && Array.isArray(u.regions) ? u.regions[p.r] : null, n = g && Array.isArray(g.nodes) ? g.nodes[p.n] : null; return plain(n) && Array.isArray(n.choices) && n.choices.length ? n : null; }

  /* ---------- État nettoyé ---------- */
  const freshMap = () => ({ at: '0-0', done: {}, tries: 0, loop: 0 });
  function cleanMap(m) {
    if (!plain(m)) return freshMap(); const done = {}, src = plain(m.done) ? m.done : {}; ORDER.forEach((id) => { if (own(src, id) && (src[id] === 'win' || src[id] === 'mixed')) done[id] = src[id]; });
    // Position = première étape non franchie : un « at » abîmé ne fait ni perdre ni sauter d'étape
    const at = ORDER.find((id) => !done[id]) || 'end'; return { at, done, tries: at === m.at ? int(m.tries, 0, 0, 1) : 0, loop: int(m.loop, 0, 0, 99) };
  }
  function clean(prof, now) {
    const p = plain(prof) ? prof : {}; if (!plain(p.game)) p.game = {}; const today = dk(now), a = plain(p.game.adv) ? p.game.adv : (p.game.adv = {});
    a.v = 1; if (!own(MODES, a.mode)) a.mode = 'aventure';
    if (typeof a.startXp !== 'number' || !isFinite(a.startXp)) { a.startXp = xpOf(p) - FREE * XP_PER; a.spent = 0; }
    a.spent = int(a.spent, 0, 0, 1e6); a.since = isDay(a.since) ? a.since : today; a.base = cleanBase(a.base);
    const maps = {}, src = plain(a.maps) ? a.maps : {}; METAS.forEach((m) => { if (own(src, m)) maps[m] = cleanMap(src[m]); }); a.maps = maps;
    const bag = {}; if (plain(a.bag)) ITEMS.forEach((i) => { if (own(a.bag, i.id)) { const q = int(a.bag[i.id], 0, 0, 99); if (q) bag[i.id] = q; } }); a.bag = bag;
    const worn = {}; if (plain(a.worn)) SLOTS.forEach((s) => { const id = own(a.worn, s) ? a.worn[s] : null; if (typeof id === 'string' && own(BY, id) && BY[id].slot === s && bag[id]) worn[s] = id; }); a.worn = worn;
    a.fx = (Array.isArray(a.fx) ? a.fx : []).filter((f) => plain(f) && own(FX, f.id) && num(f.n, 0) >= 1).map((f) => ({ id: f.id, n: int(f.n, 1, 1, FX[f.id].n) })).slice(0, 6);
    a.pity = int(a.pity, 0, 0, PITY); a.rest = plain(a.rest) && isDay(a.rest.from) && isDay(a.rest.until) && a.rest.until >= a.rest.from ? { from: a.rest.from, until: a.rest.until } : null;
    a.fate = isDay(a.fate) ? a.fate : null; a.ribbon = isDay(a.ribbon) ? a.ribbon : null; a.chestSeen = isDay(a.chestSeen) ? a.chestSeen : null; // chestSeen : lu par health.js (rappels)
    const chest = {}, opened = {}; Object.keys(plain(a.chest) ? a.chest : {}).filter((k) => isDay(k) && own(BY, a.chest[k])).sort().slice(-30).forEach((k) => { chest[k] = a.chest[k]; if (own(a.opened, k)) opened[k] = 1; }); a.chest = chest; a.opened = opened;
    a.goals = plain(a.goals) && a.goals.day === today && Array.isArray(a.goals.keys) ? { day: today, keys: a.goals.keys.filter((k) => typeof k === 'string').slice(0, 60) } : { day: today, keys: [] };
    a.log = (Array.isArray(a.log) ? a.log : []).filter((l) => plain(l) && isDay(l.d) && typeof l.k === 'string').slice(-MAX_LOG);
    a.fast = a.fast === true; a.down = plain(a.down) && isDay(a.down.day) ? { day: a.down.day, n: int(a.down.n, 0, 0, 2) } : null; if (!plain(a.last)) a.last = null;
    const max = heartsMax(p, now); a.hearts = int(a.hearts, max, 0, max);
    if (!a.hearts) { if (!a.down) a.down = { day: today, n: 0 }; if (a.down.day < today) { a.hearts = 3; a.down = null; } } else a.down = null; // camp : 3 cœurs le lendemain
    return a;
  }
  const mapOf = (a, meta) => a.maps[meta] || (a.maps[meta] = freshMap());
  const actionsOf = (prof, a) => clamp(Math.floor((xpOf(prof) - a.startXp) / XP_PER) - a.spent, 0, MAX_ACT);
  const resting = (a, day) => !!(a.rest && day >= a.rest.from && day <= a.rest.until);
  // Lecture seule (rappels) : la personne est-elle en mode Repos ce jour-là ?
  const isResting = (prof, now) => { const r = plain(prof) && plain(prof.game) && plain(prof.game.adv) ? prof.game.adv.rest : null, d = dk(now); return plain(r) && isDay(r.from) && isDay(r.until) && d >= r.from && d <= r.until; };
  // XP remise à zéro dans les réglages : le compteur d'actions repart de là, l'histoire et le sac sont gardés
  function rebase(prof, now) { const a = clean(prof, now); a.startXp = xpOf(prof) - FREE * XP_PER; a.spent = 0; return a; }
  const log = (a, e) => { a.log.push(e); if (a.log.length > MAX_LOG) a.log = a.log.slice(-MAX_LOG); };

  /* ---------- Jet de dé ---------- */
  function bonusOf(prof, stat, now) {
    const a = clean(prof, now), st = stats(prof, now)[stat], parts = [], r = a.worn.relic ? BY[a.worn.relic] : null;
    if (r && (r.stat === stat || r.stat === '*')) parts.push({ name: r.name, v: 1 }); a.fx.forEach((f) => parts.push({ name: FX[f.id].name, v: FX[f.id].v, fx: f.id }));
    return { mod: st ? st.mod : 0, bonus: parts.reduce((s, p) => s + p.v, 0), parts };
  }
  const dcOf = (prof, dc, now) => { const a = clean(prof, now), m = mapOf(a, metaOf(prof)); return clamp(int(dc, 10, 2, 25) + MODES[a.mode].dc + Math.min(3, m.loop) - (a.worn.tool === 't_lon' ? 1 : 0), 2, 25); };
  const chanceFor = (dc, total) => clamp(21 - (dc - total), 1, 19) * 5; // 20 réussit toujours, 1 échoue toujours
  function chance(prof, stat, dc, now) { const b = bonusOf(prof, stat, now), d = dcOf(prof, dc, now); return { pct: chanceFor(d, b.mod + b.bonus), mod: b.mod, bonus: b.bonus, total: b.mod + b.bonus, parts: b.parts, dc: d }; }
  const verdict = (die, sum, dc) => (die === 20 ? 'crit' : die === 1 ? 'fumble' : sum >= dc ? 'win' : 'fail');
  // dc : difficulté finale (voir dcOf)
  function check(o) { const b = bonusOf(o.prof, o.stat, o.now), die = roll(o.rng, 20), total = die + b.mod + b.bonus; return { die, stat: o.stat, mod: b.mod, bonus: b.bonus, parts: b.parts, total, dc: o.dc, result: verdict(die, total, o.dc) }; }

  /* ---------- Trésors ---------- */
  const give = (a, id) => { a.bag[id] = Math.min(99, (a.bag[id] || 0) + 1); };
  const unique = (i) => !!i.slot || i.kind === 'souvenir';
  function pick(a, rng, table) {
    const r = rng || Math.random, T = Object.assign({}, plain(table) ? table : RARITY); if (a.pity >= PITY) T.commun = 0;
    const K = Object.keys(RARITY), W = (k) => Math.max(0, num(T[k], 0)), sum = K.reduce((s, k) => s + W(k), 0) || 1; let x = r() * sum, rar = 'rare';
    for (const k of K) { if (W(k) && x < W(k)) { rar = k; break; } x -= W(k); }
    a.pity = rar === 'commun' ? Math.min(PITY, a.pity + 1) : 0;
    // Priorité aux objets uniques pas encore trouvés
    const all = ITEMS.filter((i) => i.rarity === rar), fresh = all.filter((i) => !unique(i) || !a.bag[i.id]), L = fresh.length ? fresh : all; return L[clamp(Math.floor(r() * L.length), 0, L.length - 1)];
  }
  function loot(prof, rng, table, now) { const a = clean(prof, now), it = pick(a, rng, table); give(a, it.id); return it; }
  // Pièces : toujours par l'API des récompenses (plafond quotidien commun)
  const coins = (prof, day, key, n, on) => { try { return LS.Rewards && LS.Rewards.actionCoin ? LS.Rewards.actionCoin(prof, day, key, n, on) : 0; } catch (e) { return 0; } };

  /* ---------- Avancer ---------- */
  function move(prof, now) { const a = clean(prof, now); return mapOf(a, metaOf(prof)).at; }
  function camp(prof, now) { const a = clean(prof, now); return a.hearts > 0 ? { ok: false } : { ok: true, down: a.down }; }
  function pass(prof, a, meta, m, id, how, node, now) {
    const p = parse(id), base = how === 'mixed' ? 2 : node.type === 'gardien' ? 15 + p.r * 3 : 4 + p.r; m.done[id] = how; m.tries = 0; m.at = nextId(id);
    return coins(prof, dk(now), 'adv:' + meta + ':' + m.loop + ':' + id, Math.round(base * MODES[a.mode].coins), true);
  }
  const finish = (prof, a, m, id, out, now) => { out.next = m.at; out.regionDone = !!out.passed && parse(id).n === STEPS - 1; out.ended = m.at === 'end'; out.hearts = a.hearts; out.max = heartsMax(prof, now); return out; };
  function choose(prof, index, rng, now) {
    const a = clean(prof, now), meta = metaOf(prof), m = mapOf(a, meta), id = m.at, today = dk(now); if (id === 'end') return { ok: false, reason: 'end' };
    const node = nodeOf(meta, id); if (!node) return { ok: false, reason: 'nodata' }; const c = node.choices[index]; if (!plain(c)) return { ok: false, reason: 'choice' };
    if (!a.hearts) return { ok: false, reason: 'camp' }; if (actionsOf(prof, a) < 1) return { ok: false, reason: 'actions' };
    a.spent++; const out = { ok: true, id, meta, choice: index, items: [], coins: 0, lost: 0, passed: null };
    if (!own(IS_STAT, c.stat)) { // récit, trésor, camp : pas de dé
      const max = heartsMax(prof, now); out.result = 'story'; out.text = String(c.win || ''); out.passed = 'win'; if (node.type === 'tresor') { const it = pick(a, rng); give(a, it.id); out.items.push(it.id); } if (node.type === 'camp') { out.healed = max - a.hearts; a.hearts = max; }
      out.coins = pass(prof, a, meta, m, id, 'win', node, now); a.last = null; log(a, { d: today, k: 'story', m: meta, at: id, it: out.items[0] || null });
    } else settle(prof, a, meta, m, id, node, c, index, check({ stat: c.stat, dc: dcOf(prof, c.dc, now), prof, rng, now }), rng, now, out, true);
    return finish(prof, a, mapOf(a, meta), id, out, now);
  }
  function settle(prof, a, meta, m0, id, node, c, index, ck, rng, now, out, first) {
    const m = mapOf(a, meta), today = dk(now), before = { hearts: a.hearts, tries: m.tries }; out.roll = ck; out.result = ck.result; // m relu : clean() recrée l'objet
    if (first) a.fx = a.fx.map((f) => ({ id: f.id, n: f.n - 1 })).filter((f) => f.n > 0);
    if (ck.result === 'win' || ck.result === 'crit') {
      out.text = String(c.win || ''); out.passed = 'win'; if (ck.result === 'crit') { const it = pick(a, rng); give(a, it.id); out.items.push(it.id); } if (node.type === 'gardien') { const it = pick(a, rng, GUARD); give(a, it.id); out.items.push(it.id); }
      out.coins = pass(prof, a, meta, m, id, 'win', node, now); a.last = null;
    } else {
      out.text = String(c.fail || ''); out.lost = Math.min(a.hearts, ck.result === 'fumble' && a.worn.tool !== 't_bat' ? 2 : 1); a.hearts -= out.lost; if (!a.hearts) a.down = { day: today, n: 0 }; m.tries++;
      if (m.tries >= 2) { out.passed = 'mixed'; out.coins = pass(prof, a, meta, m, id, 'mixed', node, now); }
      a.last = first ? { d: today, m: meta, id, i: index, roll: ck, hearts: before.hearts, tries: before.tries } : null; out.canReroll = first ? rerollWith(a, today) : null;
    }
    log(a, { d: today, k: ck.result, m: meta, at: id, die: ck.die, t: ck.total, dc: ck.dc, s: ck.stat, it: out.items[0] || null });
  }
  const rerollWith = (a, today) => (a.worn.charm === 'c_rub' && a.ribbon !== today ? 'c_rub' : a.bag.c_plu ? 'c_plu' : null);
  // Relancer une seule fois après un échec : défait l'échec, garde les mêmes bonus, ne coûte pas d'action
  function reroll(prof, rng, now) {
    const a = clean(prof, now), l = a.last, today = dk(now), w = rerollWith(a, today), meta = metaOf(prof), m = mapOf(a, meta); if (!l || l.d !== today || l.m !== meta || !parse(l.id) || !plain(l.roll) || (m.at !== l.id && !(m.done[l.id] === 'mixed' && m.at === nextId(l.id)))) return { ok: false, reason: 'none' }; if (!w) return { ok: false, reason: 'item' };
    const node = nodeOf(meta, l.id), c = node && node.choices[l.i]; if (!plain(c) || !own(IS_STAT, c.stat)) return { ok: false, reason: 'nodata' };
    if (w === 'c_rub') a.ribbon = today; else { a.bag.c_plu--; if (!a.bag.c_plu) delete a.bag.c_plu; }
    if (m.done[l.id] === 'mixed') { delete m.done[l.id]; coins(prof, today, 'adv:' + meta + ':' + m.loop + ':' + l.id, 0, false); } m.at = l.id; m.tries = int(l.tries, 0, 0, 1); a.hearts = int(l.hearts, 1, 1, heartsMax(prof, now)); a.down = null; if (a.log.length) a.log.pop();
    const die = roll(rng, 20), k = l.roll, mod = num(k.mod, 0), bonus = num(k.bonus, 0), total = die + mod + bonus, dc = int(k.dc, 10, 2, 25), ck = { die, die2: num(k.die, 1), stat: c.stat, mod, bonus, parts: Array.isArray(k.parts) ? k.parts : [], total, dc, result: verdict(die, total, dc) };
    const out = { ok: true, id: l.id, meta, choice: l.i, items: [], coins: 0, lost: 0, passed: null, with: w }; settle(prof, a, meta, m, l.id, node, c, l.i, ck, rng, now, out, false); return finish(prof, a, mapOf(a, meta), l.id, out, now);
  }
  // Recommencer l'histoire une fois finie : difficulté +1 (plafonnée à +3), objets gardés
  function restart(prof, now) { const a = clean(prof, now), meta = metaOf(prof), m = mapOf(a, meta); if (m.at !== 'end') return { ok: false }; a.maps[meta] = Object.assign(freshMap(), { loop: m.loop + 1 }); return { ok: true, loop: m.loop + 1 }; }

  /* ---------- Objectif réel accompli ---------- */
  function goalsOn(prof, day) { const g = plain(prof) && plain(prof.game) && plain(prof.game.days) && Array.isArray(prof.game.days[day]) ? prof.game.days[day].length : 0; return g + (plain(prof) && Array.isArray(prof.quests) ? prof.quests.filter((q) => plain(q) && qDone(q, day)).length : 0); }
  // Une clé ne compte qu'une fois par jour : cocher, décocher, recocher ne donne rien de plus.
  function goalDone(prof, key, rng, now) {
    const a = clean(prof, now), today = dk(now), out = { heart: 0, chest: null, cleared: false, revived: false }, k = String(key || ''); if (!k || a.goals.keys.includes(k)) return out; a.goals.keys.push(k); const max = heartsMax(prof, now), n = Math.max(a.goals.keys.length, goalsOn(prof, today));
    if (!a.hearts) { a.down.n++; if (a.down.n >= 2) { a.hearts = Math.min(3, max); a.down = null; out.revived = true; } } else if (a.hearts < max) { a.hearts++; out.heart = 1; }
    if (n >= 2 && a.fx.some((f) => FX[f.id].bad)) { a.fx = a.fx.filter((f) => !FX[f.id].bad); out.cleared = true; }
    if (!own(a.chest, today) && roll(rng, CHEST_ODDS) === 1) { a.chest[today] = pick(a, rng).id; out.chest = today; }
    return out;
  }
  function openChest(prof, day, now) { const a = clean(prof, now), d = day || Object.keys(a.chest).filter((k) => !a.opened[k]).sort()[0]; if (!d || !own(a.chest, d) || a.opened[d]) return { ok: false }; a.opened[d] = 1; a.chestSeen = a.chestSeen && a.chestSeen > d ? a.chestSeen : d; give(a, a.chest[d]); log(a, { d: dk(now), k: 'chest', it: a.chest[d] }); return { ok: true, item: a.chest[d], day: d }; }

  /* ---------- Dé du destin ---------- */
  const active = (prof, day) => { try { if (LS.Rewards && LS.Rewards.isDayActive) return LS.Rewards.isDayActive(prof, day); } catch (e) { /* repli */ } return goalsOn(prof, day) > 0 || (plain(prof.checkins) && plain(prof.checkins[day])); };
  const frozen = (prof, day) => { const w = plain(prof.game) ? prof.game.wallet : null; return !!(plain(w) && own(w.frozenDays, day) && w.frozenDays[day]); };
  // Jours pleins d'affilée sans objectif juste avant aujourd'hui (gel, Repos et jours d'avant le jeu : protégés)
  function gapOf(prof, a, today) { let n = 0, d = shift(today, -1); while (n < 60 && d >= a.since && !resting(a, d) && !frozen(prof, d) && !active(prof, d)) { n++; d = shift(d, -1); } return { n, from: shift(d, 1) }; }
  function fateDue(prof, now) {
    if (!plain(prof)) return null; const a = clean(prof, now), today = dk(now); if (resting(a, today)) return null;
    const g = gapOf(prof, a, today); if (g.n < 2 || (a.fate && a.fate >= g.from) || goalsOn(prof, today) >= 2) return null; // un seul lancer par absence
    return { kind: a.mode === 'doux' ? 'gift' : 'fate', gap: g.n, dice: a.mode === 'heroique' && g.n >= 4 ? 2 : 1 };
  }
  function rollFate(prof, rng, now) {
    const due = fateDue(prof, now); if (!due) return { ok: false }; const a = clean(prof, now), today = dk(now); a.fate = today;
    if (due.kind === 'gift') { const it = pick(a, rng); give(a, it.id); log(a, { d: today, k: 'gift', it: it.id }); return { ok: true, kind: 'gift', item: it.id, fx: null }; }
    const dice = [roll(rng, 6)]; if (due.dice === 2) dice.push(roll(rng, 6)); const die = Math.min(...dice), fx = die <= 2 ? 'brume' : die <= 4 ? 'sac' : die === 6 ? 'repos' : null; let n = 0;
    if (fx) { n = FX[fx].n - (FX[fx].bad && a.worn.charm === 'c_ecl' ? 1 : 0); a.fx = a.fx.filter((f) => f.id !== fx && !(FX[fx].bad && FX[f.id].bad)); if (n > 0) a.fx.push({ id: fx, n }); }
    log(a, { d: today, k: 'fate', die, fx }); return { ok: true, kind: 'fate', dice, die, fx, n };
  }

  /* ---------- Sac, options ---------- */
  function useItem(prof, id, now) {
    const a = clean(prof, now), it = own(BY, id) ? BY[id] : null; if (!it || !a.bag[id]) return { ok: false, reason: 'none' }; if (!it.use || it.use === 'reroll') return { ok: false, reason: 'later' };
    if (it.use === 'heal') { const max = heartsMax(prof, now); if (a.hearts >= max) return { ok: false, reason: 'full' }; a.hearts = Math.min(max, a.hearts + 2); a.down = null; }
    if (it.use === 'clear') { const i = a.fx.findIndex((f) => FX[f.id].bad); if (i < 0) return { ok: false, reason: 'clear' }; a.fx.splice(i, 1); }
    if (it.use === 'fx') { if (a.fx.some((f) => f.id === it.fx)) return { ok: false, reason: 'already' }; a.fx.push({ id: it.fx, n: FX[it.fx].n }); }
    a.bag[id]--; if (!a.bag[id]) delete a.bag[id]; return { ok: true, item: id, use: it.use, hearts: a.hearts };
  }
  function equip(prof, id, now) { const a = clean(prof, now), it = own(BY, id) ? BY[id] : null; if (!it || !it.slot || !a.bag[id]) return { ok: false }; if (a.worn[it.slot] === id) { delete a.worn[it.slot]; return { ok: true, on: false }; } a.worn[it.slot] = id; return { ok: true, on: true }; }
  function setMode(prof, mode, now) { const a = clean(prof, now); if (!own(MODES, mode)) return false; a.mode = mode; if (mode === 'doux') a.fx = a.fx.filter((f) => !FX[f.id].bad); return true; }
  // until : dernier jour de repos (AAAA-MM-JJ, 60 jours au plus) ; null = reprendre maintenant (les jours déjà passés restent protégés)
  function setRest(prof, until, now) {
    const a = clean(prof, now), today = dk(now), on = resting(a, today);
    // Repos précédent terminé : ses jours restent protégés dans la série (mêmes jours que les gels)
    if (a.rest && !on && LS.Rewards && LS.Rewards.ensureWallet) { const w = LS.Rewards.ensureWallet(prof); if (w && plain(w.frozenDays)) for (let d = a.rest.from, i = 0; d <= a.rest.until && d < today && i < 60; d = shift(d, 1), i++) if (!active(prof, d)) w.frozenDays[d] = true; }
    if (!until) { if (on) a.rest = a.rest.from < today ? { from: a.rest.from, until: shift(today, -1) } : null; return true; }
    if (!isDay(until) || until < today) return false; const cap = shift(today, 60); a.rest = { from: on ? a.rest.from : today, until: until > cap ? cap : until }; return true;
  }

  /* ---------- État pour l'écran ---------- */
  function state(prof, now) {
    const a = clean(prof, now), meta = metaOf(prof), m = mapOf(a, meta), st = stats(prof, now), act = actionsOf(prof, a), p = parse(m.at), today = dk(now), fate = fateDue(prof, now);
    return { adv: a, created: !!a.base, meta, map: mapOf(a, meta), at: m.at, region: p ? p.r : REGIONS - 1, step: p ? p.n : STEPS, node: nodeOf(meta, m.at), ended: m.at === 'end', doneCount: Object.keys(m.done).length, actions: act, xpToNext: act >= MAX_ACT ? 0 : (a.spent + act + 1) * XP_PER - (xpOf(prof) - a.startXp),
      hearts: a.hearts, heartsMax: heartsMax(prof, now, st), camped: !a.hearts, down: a.down, stats: st, fx: a.fx.map((f) => Object.assign({}, FX[f.id], { id: f.id, n: f.n })), worn: a.worn, bag: a.bag, chestReady: Object.keys(a.chest).filter((k) => !a.opened[k]).sort()[0] || null, fate, mode: a.mode, resting: resting(a, today), rest: a.rest, fast: a.fast, log: a.log };
  }
  LS.Adventure = { STATS, ITEMS, ITEM: BY, MODES, FX, RARITY, GUARD, METAS, ORDER, XP_PER, MAX_ACT, PITY, POINTS, clean, state, stats, startStats, create, lookOf, nextLook, heartsMax, statOfKey, bonusOf, dcOf, chance, chanceFor, check, choose, reroll, move, camp, restart, loot, goalDone, openChest, fateDue, rollFate, useItem, equip, setMode, setRest, isResting, rebase, nodeOf, metaOf, dk, shift };
})(typeof window !== 'undefined' ? window : globalThis);
