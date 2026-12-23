/* Lifespan — moteur « La Chasse » (LS.Quest). Contrat : docs/CONTRATS-CHASSE.md. Pur, sans DOM, testable sous Node.
   But → plan → monstre → geste → victoire → projection.
   Données : prof.game.hunt = { v, goal, weeks, since, cur, beaten, hist, part, paused, seenAt, step }.
   - cur = { mon, lvl, start, max, base, target, days, skip, won? } ; paused = combat mis de côté pendant la visite du voleur.
   - base = { [jour]: { [clé]: gradation } } : gestes déjà comptés ailleurs (monstre précédent, voleur), à ne pas recompter.
   - Les points de vie ne sont jamais stockés : ils sont recalculés depuis les gestes. Un geste du but se reconnaît
     à sa clé seule (« m:p:<variable> » ou « m:m:hunt-<stat>-… ») : changer le plan ne fait donc jamais remonter la vie. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  const plain = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
  const own = (o, k) => plain(o) && typeof k === 'string' && k !== '__proto__' && Object.prototype.hasOwnProperty.call(o, k);
  const num = (x, d) => (typeof x === 'number' && isFinite(x) ? x : d);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const isDay = (k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && !isNaN(Date.parse(k));
  const noon = (d) => { const x = isDay(d) ? new Date(d + 'T12:00:00') : d == null ? new Date() : new Date(d); if (isNaN(x)) return noon(); x.setHours(12, 0, 0, 0); return x; };
  const dk = (d) => { if (isDay(d)) return d; const x = noon(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const shift = (day, n) => { const x = noon(day); x.setDate(x.getDate() + n); return dk(x); };
  const ord = (day) => Math.floor(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) / 864e5);
  const gap = (a, b) => ord(b) - ord(a); // jours de a vers b
  const dow = (day) => (noon(day).getDay() + 6) % 7;
  const appOf = () => (plain(LS.app) ? LS.app : {});

  /* ---------- Équilibrage ---------- */
  const DMG = [0, 1, 2, 4], WEAK = 1, OFF_DMG = 1, OFF_MAX = 3; // hors plan : 1 par objectif fait, 3 par jour au plus
  const FIRST_DAYS = 3, DAYS = 7, T0 = 0.75, T_FIRST = 0.65, T_MIN = 0.45, T_MAX = 0.85, T_LESS = 0.05, WINDOW = 14, FRESH_DAYS = 14;
  const IDLE = 5, THIEF_HP = 2, ENOUGH = 5, MAX_MAIN = 3, MAX_HIST = 60, MAX_PART = 120;
  const COINS = 60, COINS_FIRST = 100, COINS_THIEF = 25;

  /* ---------- Monstres : [id, nom, but, point faible, voisins, phrases] ---------- */
  const M = (id, name, goal, weak, near, meet, half, low, win, badge) => ({ id, name, goal, weak, near, text: { meet, half, low, win, badge } });
  const LIST = [
    M('brume', 'Brume d\'inertie', 'move', 'vigueur', ['golem', 'rouille'], 'Elle s\'étale sur le chemin et te chuchote de rester là. Un pas suffit à l\'éclaircir.', 'La Brume s\'amincit : on voit déjà le sentier.', 'Il ne reste qu\'un petit nuage qui bâille.', 'La Brume s\'envole en rosée. Le chemin est à toi.', 'Brume apaisée'),
    M('golem', 'Golem du fauteuil', 'sit', 'vigueur', ['brume', 'rouille'], 'Fait de fauteuils et de mousse, il garde ta place bien au chaud. Lève-toi, il suivra.', 'Le Golem se dégourdit, un coussin après l\'autre.', 'Une première fleur pousse dans sa mousse.', 'Le Golem devient une colline fleurie où l\'on aime marcher.', 'Golem apaisé'),
    M('hibou', 'Hibou sans sommeil', 'sleep', 'esprit', ['pieuvre', 'tempete'], 'Ses bougies brûlent encore et sa montre fêlée ne sait plus l\'heure. Montre-lui comment on se couche.', 'Le Hibou souffle une bougie et cligne d\'un œil.', 'Une seule bougie brille encore, sa tête dodeline.', 'La dernière bougie s\'éteint, le Hibou s\'endort.', 'Hibou apaisé'),
    M('dragon', 'Dragon de fumée', 'smoke', 'calme', ['tempete', 'brume'], 'Tout de fumée et de braises, il s\'agite quand il est inquiet. Respire avec lui, doucement.', 'Les braises du Dragon pâlissent, il souffle moins fort.', 'Sa fumée blanchit, il devient tout léger.', 'Le Dragon devient un petit nuage blanc et flotte, tranquille.', 'Dragon apaisé'),
    M('sirop', 'Roi Sirop', 'food', 'vitalite', ['brume', 'hibou'], 'Tout de sirop rose, il offre du sucre pour se faire des amis. Invite-le plutôt à ta table.', 'Le Roi Sirop pâlit : il devient moins collant.', 'On voit presque à travers lui, comme dans l\'eau claire.', 'Le Roi Sirop devient une goutte d\'eau couronnée de feuilles.', 'Roi Sirop apaisé'),
    M('tempete', 'Tempête intérieure', 'stress', 'calme', ['hibou', 'ombre'], 'Un cerf d\'orage aux bois d\'éclairs, qui porte trop de choses. Offre-lui une pause.', 'Les éclairs de ses bois s\'espacent.', 'Son pelage s\'éclaircit, l\'orage s\'éloigne.', 'Le cerf devient tout blanc et s\'endort sous un arc-en-ciel.', 'Tempête apaisée'),
    M('ombre', 'Ombre solitaire', 'social', 'lien', ['tempete', 'brume'], 'Un grand héron de brume, sa lanterne éteinte au bec, attend qu\'on lui dise bonjour. Un petit mot suffit.', 'Une étincelle s\'allume dans sa lanterne.', 'Sa lanterne tremblote, presque rallumée.', 'La lanterne se rallume : le héron n\'est plus seul.', 'Ombre apaisée'),
    M('pieuvre', 'Pieuvre aux écrans', 'screens', 'esprit', ['hibou', 'tempete'], 'Des écrans bleus plein les bras, et bien sommeil. Aide-la à les éteindre un par un.', 'Un premier écran devient une lanterne.', 'Plus qu\'un écran bleu, et ses yeux se ferment.', 'Tous ses écrans sont devenus des lanternes. La Pieuvre rêve.', 'Pieuvre apaisée'),
    M('rouille', 'Géant de rouille', 'strength', 'force', ['brume', 'golem'], 'Une tortue géante, une épave rouillée pour carapace. Chaque effort l\'aide à se relever.', 'La carapace grince déjà moins.', 'Des bourgeons percent sous la rouille.', 'La carapace se couvre de fleurs, la tortue reprend sa route.', 'Géant apaisé'),
    M('voleur', 'Voleur de temps', null, 'lien', [], 'Ce raton en cape prune a glissé quelques jours dans son sac de sabliers. Deux petits gestes et il te les rend.', 'Le raton rouvre son sac de sabliers.', 'Il te tend déjà un sablier.', 'Le raton te rend tes sabliers et file en souriant.', 'Voleur apaisé')
  ];
  const MONSTERS = {}; LIST.forEach((m) => { MONSTERS[m.id] = m; });

  /* ---------- Buts : variables suivies, gestes sans variable, gestes de complément ---------- */
  const ALL = [0, 1, 2, 3, 4, 5, 6];
  const G = (stat, title, mini, days) => ({ stat, title, mini, days: days || ALL });
  const GEST = {
    stairs: G('vigueur', 'Prendre l\'escalier une fois', 'Monter un seul étage'),
    walk: G('vigueur', 'Marcher 10 min après un repas', 'Marcher 2 min'),
    stand: G('vigueur', 'Me lever une fois par heure', 'Me lever une fois maintenant'),
    bed: G('esprit', 'Me coucher à la même heure', 'Mettre une alarme « au lit »'),
    read: G('esprit', 'Lire quelques pages avant de dormir', 'Lire une page'),
    screens: G('esprit', 'Écrans éteints 30 min avant de dormir', 'Poser le téléphone hors de la chambre'),
    breathe: G('calme', '3 min de respiration lente', 'Trois respirations lentes'),
    cigLess: G('calme', 'Une cigarette de moins qu\'hier', 'Repousser une cigarette de 10 min'),
    smokeFree: G('calme', 'Journée sans tabac', 'Repousser l\'envie de 10 min'),
    veg: G('vitalite', 'Un légume à chaque repas', 'Ajouter un fruit à un repas'),
    water: G('vitalite', 'De l\'eau à table', 'Boire un verre d\'eau'),
    write: G('lien', 'Écrire un mot à un proche', 'Envoyer un simple bonjour'),
    call: G('lien', 'Appeler ou voir quelqu\'un', 'Proposer un moment à quelqu\'un', [0, 2, 5]),
    squat: G('force', '5 squats à côté d\'une chaise', 'Se lever deux fois d\'une chaise')
  };
  const GOALS = {
    move: { title: 'Bouger plus', mon: 'brume', vars: ['mvpa', 'steps', 'nature'], fill: ['stairs', 'walk', 'breathe'] },
    sit: { title: 'Rester moins assis', mon: 'golem', vars: ['sitting', 'steps', 'mvpa'], fill: ['stand', 'stairs', 'walk'] },
    sleep: { title: 'Mieux dormir', mon: 'hibou', vars: ['sleep', 'insomnia', 'alcohol'], fill: ['bed', 'read', 'breathe'] },
    smoke: { title: 'Fumer moins', mon: 'dragon', vars: ['smoke', 'meditation', 'mvpa'], fill: ['breathe', 'walk', 'water'] },
    food: { title: 'Mieux manger', mon: 'sirop', vars: ['ssb', 'fv', 'wg', 'meat'], fill: ['veg', 'water', 'walk'] },
    stress: { title: 'Moins de stress', mon: 'tempete', vars: ['meditation', 'nature', 'sleep'], fill: ['breathe', 'walk', 'write'] },
    social: { title: 'Plus de liens', mon: 'ombre', vars: ['nature'], first: ['write', 'call'], fill: ['walk', 'breathe'] },
    screens: { title: 'Moins d\'écrans le soir', mon: 'pieuvre', vars: ['insomnia', 'sleep'], fill: ['read', 'bed', 'breathe'] },
    strength: { title: 'Plus de force', mon: 'rouille', vars: ['strength', 'mvpa', 'steps'], fill: ['squat', 'stairs', 'walk'] },
    long: { title: 'Vivre plus longtemps en bonne santé', mon: null, vars: [], fill: ['walk', 'veg', 'breathe'] }
  };
  const goals = () => Object.keys(GOALS).map((id) => ({ id, title: GOALS[id].title, mon: GOALS[id].mon }));
  const VAR_MON = { mvpa: 'brume', steps: 'brume', nature: 'tempete', sitting: 'golem', sleep: 'hibou', insomnia: 'hibou', alcohol: 'hibou', smoke: 'dragon', ssb: 'sirop', fv: 'sirop', wg: 'sirop', meat: 'sirop', meditation: 'tempete', strength: 'rouille' };
  const VAR_STAT = { mvpa: 'vigueur', steps: 'vigueur', sitting: 'vigueur', strength: 'force', fv: 'vitalite', wg: 'vitalite', meat: 'vitalite', ssb: 'vitalite', alcohol: 'vitalite', smoke: 'vitalite', sleep: 'esprit', insomnia: 'esprit', meditation: 'calme', nature: 'calme' };
  const STATS = ['vigueur', 'force', 'vitalite', 'esprit', 'calme', 'lien'];

  /* ---------- Clés des gestes ---------- */
  const HUNT_RE = /^m:m:hunt-([a-z]+)-/;
  const planKey = (key) => typeof key === 'string' && (key.startsWith('m:p:') || HUNT_RE.test(key));
  function statOfKey(key) {
    if (typeof key !== 'string') return '';
    if (key.startsWith('m:p:')) return VAR_STAT[key.slice(4)] || 'vitalite';
    const m = HUNT_RE.exec(key);
    return m && STATS.includes(m[1]) ? m[1] : '';
  }
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  const guessStat = (title) => { const L = LS.habitsLogic; try { return L && L.statOf ? L.statOf({ type: 'mission', label: title, m: { title } }) : 'vitalite'; } catch (e) { return 'vitalite'; } };

  /* ---------- Lecture tolérante ---------- */
  function cleanBase(b) {
    const out = {};
    if (plain(b)) Object.keys(b).forEach((d) => { if (isDay(d) && plain(b[d])) { out[d] = {}; Object.keys(b[d]).forEach((k) => { const g = Math.round(num(b[d][k], 0)); if (g >= 1 && g <= 3 && k !== '__proto__') out[d][k] = g; }); } });
    return out;
  }
  function cleanCur(c, today) {
    if (!plain(c) || !own(MONSTERS, c.mon)) return null;
    const thief = c.mon === 'voleur', days = clamp(Math.round(num(c.days, DAYS)), 1, 14);
    const max = Math.round(num(c.max, 0));
    return { mon: c.mon, lvl: clamp(Math.round(num(c.lvl, 1)), 1, 99), start: isDay(c.start) ? c.start : today,
      max: thief ? THIEF_HP : max > 0 ? Math.min(max, 400) : Math.round(MAX_MAIN * days * DMG[3] * T0),
      base: cleanBase(c.base), target: clamp(num(c.target, T0), T_MIN, T_MAX), days, skip: Math.max(0, Math.round(num(c.skip, 0))), won: isDay(c.won) ? c.won : c.won ? today : null };
  }
  function cleanPart(p) {
    const out = {};
    if (plain(p)) Object.keys(p).filter(isDay).sort().slice(-MAX_PART).forEach((d) => { if (!plain(p[d])) return; const r = {}; Object.keys(p[d]).forEach((k) => { if ((p[d][k] === 1 || p[d][k] === 2) && k !== '__proto__') r[k] = p[d][k]; }); if (Object.keys(r).length) out[d] = r; });
    return out;
  }
  // Copie propre de la chasse, ou null s'il n'y en a pas. Un état abîmé garde ses monstres apaisés.
  function read(prof, now) {
    const h = plain(prof) && plain(prof.game) ? prof.game.hunt : null, today = dk(now);
    if (!plain(h)) return null;
    const beaten = {};
    if (plain(h.beaten)) Object.keys(h.beaten).forEach((id) => { const b = h.beaten[id]; if (!own(MONSTERS, id) || !b) return; const first = plain(b) && isDay(b.first) ? b.first : today; beaten[id] = { n: Math.max(1, Math.round(num(plain(b) ? b.n : 1, 1))), first, last: plain(b) && isDay(b.last) ? b.last : first }; });
    const hist = (Array.isArray(h.hist) ? h.hist : []).filter((x) => plain(x) && own(MONSTERS, x.mon) && isDay(x.from) && isDay(x.to)).map((x) => ({ mon: x.mon, lvl: Math.max(1, Math.round(num(x.lvl, 1))), from: x.from, to: x.to })).slice(-MAX_HIST);
    const goal = own(GOALS, h.goal) ? h.goal : null, weeks = [2, 4, 8].includes(h.weeks) ? h.weeks : 4;
    const out = { v: 1, goal, weeks, since: isDay(h.since) ? h.since : today, cur: goal ? cleanCur(h.cur, today) : null, beaten, hist, part: cleanPart(h.part), paused: goal ? cleanCur(h.paused, today) : null, seenAt: typeof h.seenAt === 'string' ? h.seenAt : null, step: Math.max(0, Math.round(num(h.step, 0))), head: own(MONSTERS, h.head) && h.head !== 'voleur' ? h.head : null };
    if (goal && !out.head) out.head = GOALS[goal].mon || 'brume';
    return out;
  }
  const active = (prof) => { const h = read(prof); return !!(h && h.goal); };

  /* ---------- Jours mis entre parenthèses : Repos et gels ---------- */
  function offDay(prof) {
    const g = plain(prof) && plain(prof.game) ? prof.game : {}, r = plain(g.adv) && plain(g.adv.rest) ? g.adv.rest : null, fz = plain(g.wallet) && plain(g.wallet.frozenDays) ? g.wallet.frozenDays : {};
    return (d) => !!fz[d] || !!(r && isDay(r.from) && isDay(r.until) && d >= r.from && d <= r.until);
  }
  function resting(prof, today) {
    const g = plain(prof) && plain(prof.game) ? prof.game : {}, r = plain(g.adv) && plain(g.adv.rest) ? g.adv.rest : null;
    return !!(r && isDay(r.from) && isDay(r.until) && today >= r.from && today <= r.until);
  }

  /* ---------- Gestes d'un jour : { clé: gradation 1–3 } ---------- */
  const qGoal = (q) => (q.kind === 'count' ? Math.max(1, num(q.target, 1)) : 1);
  function gestures(prof, day, part) {
    const out = {}, g = plain(prof) && plain(prof.game) ? prof.game : {};
    const p = part || (plain(g.hunt) && plain(g.hunt.part) ? g.hunt.part : {});
    if (own(p, day) && plain(p[day])) Object.keys(p[day]).forEach((k) => { if (p[day][k] === 1 || p[day][k] === 2) out[k] = p[day][k]; });
    if (own(g.days, day) && Array.isArray(g.days[day])) g.days[day].forEach((k) => { if (typeof k === 'string') out[k] = 3; });
    const ci = plain(prof) && own(prof.checkins, day) ? prof.checkins[day] : null; // défis cochés dans un ancien bilan
    if (ci && Array.isArray(ci.quests)) ci.quests.forEach((id) => { const x = String(id).split(':'); out['lv:' + (x[0] === '_' ? '_' + (x[2] || '0') : x[0])] = 3; });
    if (plain(prof) && Array.isArray(prof.quests)) prof.quests.forEach((q) => { if (q && own(q.log, day) && num(q.log[day], 0) >= qGoal(q)) out['q:' + q.id] = 3; });
    return out;
  }
  // Tous les jours connus où un geste a pu être noté
  function gestureDays(prof, part) {
    const g = plain(prof) && plain(prof.game) ? prof.game : {}, set = new Set();
    [part || (plain(g.hunt) ? g.hunt.part : null), g.days, plain(prof) ? prof.checkins : null].forEach((o) => { if (plain(o)) Object.keys(o).forEach((d) => { if (isDay(d)) set.add(d); }); });
    if (plain(prof) && Array.isArray(prof.quests)) prof.quests.forEach((q) => { if (q && plain(q.log)) Object.keys(q.log).forEach((d) => { if (isDay(d)) set.add(d); }); });
    return Array.from(set).sort();
  }
  const hasGesture = (prof, day, part) => Object.keys(gestures(prof, day, part)).length > 0;

  /* ---------- Dégâts ---------- */
  function damageOf(mon, key, grade) {
    const g = clamp(Math.round(num(grade, 0)), 0, 3);
    if (!g) return 0;
    if (mon === 'voleur') return 1;
    if (!planKey(key)) return g === 3 ? OFF_DMG : 0;
    return DMG[g] + (g === 3 && own(MONSTERS, mon) && statOfKey(key) === MONSTERS[mon].weak ? WEAK : 0);
  }
  function dayDamage(mon, got, base) {
    let plan = 0, off = 0, seen = 0;
    Object.keys(got).forEach((k) => {
      const b = base && base[k] ? base[k] : 0, d = Math.max(0, damageOf(mon, k, got[k]) - damageOf(mon, k, b));
      if (planKey(k) || mon === 'voleur') plan += d; else { off += d; }
    });
    if (base) Object.keys(base).forEach((k) => { if (!planKey(k) && base[k] === 3) seen++; }); // le plafond du jour tient compte de ce qui a déjà servi
    return plan + Math.min(off, Math.max(0, OFF_MAX - seen));
  }
  // Tous les gestes depuis le départ, y compris ceux datés « demain » par une horloge reculée depuis : la vie ne remonte pas.
  const dealt = (prof, h, cur) => gestureDays(prof, h.part).reduce((s, d) => (d < cur.start ? s : s + dayDamage(cur.mon, gestures(prof, d, h.part), cur.base[d])), 0);
  const hpOf = (prof, h, cur) => (cur.won ? 0 : Math.max(0, cur.max - dealt(prof, h, cur)));

  /* ---------- Gestes prévus ---------- */
  function customToday(prof, day) {
    const g = plain(prof) && plain(prof.game) ? prof.game : {}, l = plain(g.missions) && Array.isArray(g.missions.custom) ? g.missions.custom : [], w = dow(day);
    return l.filter((m) => plain(m) && typeof m.id === 'string' && typeof m.title === 'string' && HUNT_RE.test('m:' + m.id) && (!Array.isArray(m.days) || m.days.includes(w)));
  }
  // Clés des gestes du but prévus ce jour-là
  function planned(prof, day) {
    let ms = [];
    try { const p = LS.Plan ? LS.Plan.planOf(prof) : null; if (p) ms = LS.Plan.today(p, prof, noon(day)).map((m) => 'm:' + m.id); } catch (e) { ms = []; }
    return ms.concat(customToday(prof, day).map((m) => 'm:' + m.id));
  }

  /* ---------- Régularité des 14 derniers jours (0–1), ou null sans donnée ---------- */
  const W = [0, 0.25, 0.5, 1]; // « un peu » compte un quart, « à moitié » la moitié
  function adherence(prof, now, h, only) {
    h = h || read(prof, now); if (!h) return null;
    const today = dk(now), off = offDay(prof), from = [h.since, shift(today, -WINDOW)].sort()[1];
    const one = (d) => {
      let keys = planned(prof, d); if (only) keys = keys.filter((k) => k === only);
      const got = gestures(prof, d, h.part), v = keys.map((k) => W[got[k] || 0]).sort((a, b) => b - a), n = Math.min(MAX_MAIN, v.length);
      return { n, s: v.slice(0, n).reduce((a, b) => a + b, 0) };
    };
    let n = 0, s = 0;
    for (let d = from, i = 0; d < today && i < WINDOW + 1; d = shift(d, 1), i++) { const x = one(d); if (off(d) && !x.s) continue; n += x.n; s += x.s; }
    // La journée en cours ne peut qu'aider : elle n'est pas finie
    const t = one(today), a = n ? s / n : null, b = t.s > 0 ? (s + t.s) / (n + t.n) : null;
    return a == null ? b : b == null ? a : Math.max(a, b);
  }

  /* ---------- Combat ---------- */
  function newCur(prof, h, mon, now, opts) {
    const today = dk(now), days = opts.days, got = gestures(prof, today, h.part);
    let n = 0; for (let i = 0; i < days; i++) n += Math.min(MAX_MAIN, planned(prof, shift(today, i)).length);
    const thief = mon === 'voleur';
    return { mon, lvl: (h.beaten[mon] ? h.beaten[mon].n : 0) + 1, start: today, max: thief ? THIEF_HP : Math.max(DMG[3], Math.round(Math.max(n, days) * DMG[3] * opts.target)), base: Object.keys(got).length ? { [today]: got } : {}, target: opts.target, days, skip: 0, won: null };
  }
  function targetOf(prof, now, h) {
    const a = adherence(prof, now, h);
    return a == null ? T0 : Math.round(clamp(a - T_LESS, T_MIN, T_MAX) * 100) / 100;
  }
  function seq(h) {
    const a = h.head || GOALS[h.goal].mon || 'brume';
    return [a].concat(MONSTERS[a].near);
  }
  const lastGesture = (prof, h, today) => gestureDays(prof, h.part).filter((d) => d <= today && hasGesture(prof, d, h.part)).pop() || null;
  // Remet l'état d'accord avec la date : horloge reculée, retour après une longue absence. Travaille sur la copie h.
  function tick(prof, h, now) {
    const today = dk(now);
    if (!h.goal) return null;
    if (h.since > today) h.since = today;
    if (!h.cur) { h.cur = newCur(prof, h, seq(h)[h.step % 3], now, { days: DAYS, target: targetOf(prof, now, h) }); return 'new'; }
    if (h.cur.start > today) { // départ « dans le futur » : on repart d'aujourd'hui sans rien perdre ni recompter
      const got = gestures(prof, today, h.part);
      if (Object.keys(got).length && !h.cur.base[today]) h.cur.base[today] = got;
      h.cur.start = today;
    }
    if (h.cur.mon === 'voleur' && !h.cur.won) {
      // Un geste d'hier arrivé après coup (widget) : il n'y avait donc pas d'absence, le voleur repart
      const y = shift(h.cur.start, -1);
      if (hasGesture(prof, y, h.part) && !dealt(prof, h, h.cur)) {
        if (h.paused) h.cur = h.paused; else { h.step += 1; h.cur = newCur(prof, h, seq(h)[h.step % 3], now, { days: DAYS, target: targetOf(prof, now, h) }); }
        h.paused = null; return 'back';
      }
    }
    if (h.cur.mon === 'voleur' || resting(prof, today) || hasGesture(prof, today, h.part)) return null;
    const last = lastGesture(prof, h, today), ref = [last, h.cur.start, h.since].filter(Boolean).sort().pop(), off = offDay(prof);
    let idle = 0; for (let d = shift(ref, 1), i = 0; d < today && i < 800 && idle < IDLE; d = shift(d, 1), i++) if (!off(d)) idle++;
    if (idle < IDLE) return null;
    h.paused = h.cur.won ? null : Object.assign(h.cur, { skip: h.cur.skip + Math.max(0, gap(ref, today) - 1) });
    h.cur = newCur(prof, h, 'voleur', now, { days: 2, target: T0 });
    return 'comeback';
  }
  function battle(prof, now) {
    const h = read(prof, now);
    if (!h || !h.goal) return null;
    tick(prof, h, now);
    const c = h.cur, m = MONSTERS[c.mon], today = dk(now), hp = hpOf(prof, h, c);
    const elapsed = Math.max(1, gap(c.start, today) + 1 - c.skip);
    return { mon: c.mon, name: m.name, lvl: c.lvl, hp, max: c.max, pct: Math.round((hp / c.max) * 100), won: hp === 0, day: Math.min(elapsed, c.days), days: c.days, weak: m.weak, comeback: c.mon === 'voleur',
      elapsed, late: elapsed > c.days, resting: resting(prof, today), settled: !!c.won, text: hp === 0 ? m.text.win : hp <= c.max * 0.25 ? m.text.low : hp <= c.max * 0.5 ? m.text.half : m.text.meet };
  }
  function write(prof, h) {
    if (!plain(prof.game)) prof.game = {};
    prof.game.hunt = h;
    return h;
  }
  // Enregistre l'état à jour. Renvoie 'comeback' si le voleur vient d'arriver, 'new' si un combat manquait, sinon null.
  function sync(prof, now) {
    const h = read(prof, now);
    if (!h || !h.goal) return null;
    const r = tick(prof, h, now);
    write(prof, h);
    return r;
  }
  const nextMon = (h) => (h.cur && h.cur.mon === 'voleur' && h.paused ? h.paused.mon : seq(h)[(h.step + 1) % 3]);

  /* ---------- Victoire et suite ---------- */
  function settle(prof, now) {
    const h = read(prof, now);
    if (!h || !h.goal || !h.cur || h.cur.won || hpOf(prof, h, h.cur) > 0) return null;
    const c = h.cur, today = dk(now), first = !h.beaten[c.mon], b = h.beaten[c.mon] || { n: 0, first: today, last: today };
    h.beaten[c.mon] = { n: b.n + 1, first: b.first, last: today };
    h.hist = h.hist.concat({ mon: c.mon, lvl: c.lvl, from: c.start, to: today }).slice(-MAX_HIST);
    c.won = today;
    c.base[today] = Object.assign({}, c.base[today], gestures(prof, today, h.part)); // déjà servis : décocher puis recocher ne frappe pas le monstre suivant
    const coins = c.mon === 'voleur' ? COINS_THIEF : first ? COINS_FIRST : COINS;
    write(prof, h);
    try { if (LS.Rewards && LS.Rewards.ensureWallet) { const w = LS.Rewards.ensureWallet(prof); w.coins += coins; w.earned += coins; } } catch (e) { /* portefeuille absent */ }
    return { mon: c.mon, lvl: c.lvl, first, badge: 'mon_' + c.mon, coins, next: nextMon(h) };
  }
  // skip : clés d'aujourd'hui à compter pour le nouveau monstre (geste qui vient d'être fait)
  function advance(prof, now, skip) {
    const h = read(prof, now);
    if (!h || !h.goal || !h.cur || !h.cur.won) return null;
    const today = dk(now), thief = h.cur.mon === 'voleur', back = thief && h.paused, spent = h.cur.base[today] || {};
    const fresh = (Array.isArray(skip) ? skip : []).filter((k) => !spent[k]); // gestes tout neufs, pas déjà comptés dans la victoire
    if (back) {
      // Le combat reprend intact : les gestes offerts au voleur ne comptent pas deux fois
      const c = h.paused, from = h.cur.start;
      gestureDays(prof, h.part).forEach((d) => { if (d >= from) c.base[d] = Object.assign({}, c.base[d], h.cur.base[d], gestures(prof, d, h.part)); });
      if (c.base[today]) fresh.forEach((k) => delete c.base[today][k]);
      c.skip += Math.max(0, gap(from, today));
      h.cur = c; h.paused = null;
    } else {
      // Après un voleur venu une fois le monstre apaisé, on passe aussi au suivant
      h.step += 1;
      h.cur = newCur(prof, h, seq(h)[h.step % 3], now, { days: DAYS, target: targetOf(prof, now, h) });
      if (h.cur.base[today]) fresh.forEach((k) => delete h.cur.base[today][k]);
      if (Object.keys(spent).length) { const b = Object.assign({}, h.cur.base[today]); Object.keys(spent).forEach((k) => { b[k] = Math.max(b[k] || 0, spent[k]); }); h.cur.base[today] = b; }
      h.paused = null;
    }
    write(prof, h);
    return { mon: h.cur.mon, lvl: h.cur.lvl, comeback: false, resumed: !!back };
  }

  /* ---------- Proposition et départ ---------- */
  const PLAN_GOAL = { sleep: 'sleep', screens: 'sleep', stress: 'stress', social: 'stress', long: 'longevity', smoke: 'longevity' };
  function leverVars(prof) {
    const A = appOf(), P = LS.Plan, E = LS.engine;
    let list = [];
    try { list = A.ctxFor ? A.ctxFor(prof).lev.list : E.levers(E.flat(prof)).list; } catch (e) { list = []; }
    return (Array.isArray(list) ? list : []).map((l) => l && l.id).filter((id) => P && own(P.SPEC, id) && own(VAR_MON, id));
  }
  // Objectifs actuels du même but (titres, jours, retraits compris), pour les ajuster sans repartir de zéro
  function mine(prof, goal) {
    const h = read(prof), p = LS.Plan ? LS.Plan.planOf(prof) : null;
    if (!h || h.goal !== goal || !p) return null;
    const ms = plain(prof.game.missions) && Array.isArray(prof.game.missions.custom) ? prof.game.missions.custom.filter((m) => plain(m) && typeof m.title === 'string' && HUNT_RE.test('m:' + m.id)) : [];
    const vals = plain(prof.values) ? prof.values : {};
    if (goal === 'smoke' && vals.smoke === 'current' && !p.steps.smoke) return null; // tabac précisé depuis : l'objectif chiffré devient possible
    return Object.keys(p.steps).length + ms.length ? { steps: p.steps, ms } : null;
  }
  function propose(prof, opts) {
    const o = plain(opts) ? opts : {}, goal = own(GOALS, o.goal) ? o.goal : 'move', g = GOALS[goal], P = LS.Plan;
    const weeks = [2, 4, 8].includes(Number(o.weeks)) ? Number(o.weeks) : 4, vals = plain(prof) && plain(prof.values) ? prof.values : {};
    const ex = plain(prof) && Array.isArray(prof.excluded) ? prof.excluded : [];
    const lev = goal === 'long' ? leverVars(prof) : null;
    const old = o.keep ? mine(prof, goal) : null;
    const vars = old ? Object.keys(old.steps) : lev ? (lev.length ? lev.concat(['mvpa', 'fv', 'sleep']) : ['mvpa', 'fv', 'sleep']) : g.vars;
    // Gestes sans variable à placer d'abord
    const first = (g.first || []).slice();
    if (old) first.length = 0;
    else if (goal === 'smoke' && vals.smoke !== 'current' && !ex.includes('smoke')) first.push(vals.smoke === 'former' ? 'smokeFree' : 'cigLess');
    if (!old && goal === 'screens' && !(num(vals.insomnia, 0) > 0 && !ex.includes('insomnia'))) first.push('screens');
    const plan = P.buildFor(vars, { goal: PLAN_GOAL[goal] || 'energy', pace: o.pace, weeks, max: MAX_MAIN - first.length }, prof, isDay(o.now) ? noon(o.now) : o.now);
    if (old) Object.keys(plan.steps).forEach((id) => { const s = old.steps[id]; if (s.title) plan.steps[id].title = s.title; if (s.days) plan.steps[id].days = s.days.slice(); });
    const items = [];
    const probe = Object.keys(plan.steps);
    probe.forEach((id) => {
      let m = null;
      for (let i = 0; i < 7 && !m; i++) m = P.today(plan, prof, noon(shift(dk(o.now), i))).find((x) => x.varId === id) || null;
      if (m) items.push({ title: m.title, auto: m.title, mini: m.mini, days: m.days.slice(), varId: id, stat: VAR_STAT[id], xp: m.xp });
      else delete plan.steps[id];
    });
    const extra = first.map((k) => GEST[k]).map((x) => ({ title: x.title, mini: x.mini, days: x.days.slice(), varId: null, stat: x.stat, xp: 10 }));
    const kept = old ? old.ms.map((m) => { const x = Object.values(GEST).find((y) => y.title === m.title); return { title: m.title, mini: x ? x.mini : null, days: Array.isArray(m.days) ? m.days.slice() : ALL.slice(), varId: null, stat: statOfKey('m:' + m.id), xp: num(m.xp, 10) }; }) : [];
    const all = kept.concat(extra, items);
    if (!old || !all.length) for (const k of g.fill) { if (all.length >= MAX_MAIN) break; const x = GEST[k]; all.push({ title: x.title, mini: x.mini, days: x.days.slice(), varId: null, stat: x.stat, xp: 10 }); }
    const lead = lev && items.length ? VAR_MON[items[0].varId] : null;
    return { goal, weeks, pace: plan.pace, plan, vars: Object.keys(plan.steps), items: all.slice(0, MAX_MAIN), mon: g.mon || lead || 'brume' };
  }
  const missionId = (stat, title) => 'm:hunt-' + (STATS.includes(stat) ? stat : 'vitalite') + '-' + hash(title);
  function dropMissions(prof) {
    const ms = plain(prof.game) && plain(prof.game.missions) ? prof.game.missions : null;
    if (ms && Array.isArray(ms.custom)) ms.custom = ms.custom.filter((m) => !(plain(m) && typeof m.id === 'string' && HUNT_RE.test('m:' + m.id)));
  }
  function addMission(prof, m) {
    const x = { id: m.id, title: m.title, varId: null, amount: null, unit: null, days: m.days, xp: m.xp, from: 'app' };
    if (LS.missionsLogic && LS.missionsLogic.add) return LS.missionsLogic.add(prof, x);
    if (!plain(prof.game.missions)) prof.game.missions = { v: 1, custom: [], hidden: [] };
    if (!Array.isArray(prof.game.missions.custom)) prof.game.missions.custom = [];
    prof.game.missions.custom.push(x); return x;
  }
  function start(prof, proposal, now) {
    if (!plain(prof) || !plain(proposal) || !LS.Plan) return null;
    const goal = own(GOALS, proposal.goal) ? proposal.goal : (Object.keys(GOALS).find((g) => GOALS[g].mon && GOALS[g].mon === proposal.mon) || 'long');
    const plan = LS.Plan.sanitize(proposal.plan) || propose(prof, { goal, weeks: proposal.weeks, now }).plan;
    const mon = own(MONSTERS, proposal.mon) && proposal.mon !== 'voleur' ? proposal.mon : GOALS[goal].mon || 'brume', today = dk(now);
    const items = (Array.isArray(proposal.items) ? proposal.items : []).filter((i) => plain(i) && typeof i.title === 'string' && i.title.trim()).slice(0, MAX_MAIN);
    // Objectif retiré par la personne : sa variable sort du plan. Étape ajoutée par l'IA : gardée s'il reste de la place.
    if (items.length) (Array.isArray(proposal.vars) ? proposal.vars : Object.keys(plan.steps)).forEach((id) => { if (!items.some((i) => i.varId === id)) delete plan.steps[id]; });
    const days = (d) => { const l = Array.isArray(d) ? ALL.filter((x) => d.includes(x)) : []; return l.length ? l : ALL.slice(); };
    const custom = [], had = plain(prof.game) ? read(prof, now) : null;
    items.forEach((i) => {
      const title = i.title.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
      if (i.varId && own(plan.steps, i.varId)) {
        if (i.edited || (i.auto && title !== i.auto)) plan.steps[i.varId].title = title;
        return;
      }
      const stat = STATS.includes(i.stat) ? i.stat : guessStat(title);
      custom.push({ id: missionId(stat, title), title, days: days(i.days), xp: clamp(Math.round(num(i.xp, 10)), 5, 50) });
    });
    Object.keys(plan.steps).slice(Math.max(0, MAX_MAIN - custom.length)).forEach((id) => delete plan.steps[id]);
    (Array.isArray(proposal.missions) ? proposal.missions : []).forEach((m) => {
      if (Object.keys(plan.steps).length + custom.length >= MAX_MAIN || !plain(m) || typeof m.title !== 'string' || !m.title.trim()) return;
      const title = m.title.trim().slice(0, 80); custom.push({ id: missionId(guessStat(title), title), title, days: days(m.days), xp: clamp(Math.round(num(m.xp, 10)), 5, 50) });
    });
    if (!plain(prof.game)) prof.game = {};
    // Animation choisie avec l'objectif (LS.Scenes)
    if (LS.Scenes) items.forEach((i) => { if (!LS.Scenes.has(i.scene)) return; const title = i.title.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80); LS.Scenes.set(prof, i.varId && own(plan.steps, i.varId) ? 'm:p:' + i.varId : missionId(STATS.includes(i.stat) ? i.stat : guessStat(title), title), i.scene); });
    dropMissions(prof);
    custom.filter((c, i) => custom.findIndex((x) => x.id === c.id) === i).forEach((c) => addMission(prof, c));
    const before = LS.Plan.planOf(prof);
    const h = had || { v: 1, beaten: {}, hist: [], part: {}, paused: null, seenAt: null };
    const again = had && had.goal === goal && had.cur && !had.cur.won; // même but, quel que soit le monstre en cours (voisin, voleur)
    if (again && before && Object.keys(plan.steps).length && Object.keys(plan.steps).every((id) => own(before.steps, id))) { // le plan ajusté garde son avancée, ses bilans et sa vitesse
      plan.start = before.start; plan.created = before.created; plan.speed = before.speed; plan.reviews = before.reviews;
    }
    LS.Plan.save(prof, plan);
    Object.assign(h, { goal, head: mon, weeks: [2, 4, 8].includes(Number(proposal.weeks)) ? Number(proposal.weeks) : [2, 4, 8].includes(plan.weeks) ? plan.weeks : 4, seenAt: null });
    if (!again) { // même but ajusté en cours de route : le combat et ses dégâts restent
      const recent = h.hist.some((x) => x.mon !== 'voleur' && gap(x.to, today) < FRESH_DAYS);
      Object.assign(h, { since: today, step: 0, paused: null });
      h.cur = newCur(prof, h, mon, now, { days: recent ? DAYS : FIRST_DAYS, target: recent ? T0 : T_FIRST });
    }
    write(prof, h);
    return { prof, mon: h.cur.mon, lvl: h.cur.lvl, comeback: false, kept: !!again };
  }
  // Ce que « Commencer » remplacerait, à dire AVANT : { plan, fight, boss } ou null. Même but simplement ajusté : rien.
  function replaces(prof, goal, now) {
    const h = read(prof, now), p = LS.Plan ? LS.Plan.planOf(prof) : null, g = plain(prof) && plain(prof.game) ? prof.game : {}, W = plain(g.wallet) && plain(g.wallet.boss) ? g.wallet.boss : null;
    if (h && h.goal === goal) return p && Object.keys(p.steps).length > MAX_MAIN ? { plan: true, fight: false, boss: false } : null; // plan plus large créé ailleurs : il serait réduit à 3 objectifs
    const b = h && h.goal ? battle(prof, now) : null;
    const out = { plan: !!(p && Object.keys(p.steps).length), fight: !!(b && !b.won && b.hp < b.max), boss: !(h && h.goal) && !!(W && !W.won && num(W.max, 0) > 0 && num(W.hp, 0) < W.max) };
    return out.plan || out.fight || out.boss ? out : null;
  }

  /* ---------- Gradation (sans XP : voir quest-app.js) ---------- */
  function setPart(prof, day, key, grade, now) {
    if (!isDay(day) || typeof key !== 'string' || !key || key === '__proto__') return false;
    const h = read(prof, now) || { v: 1, goal: null, beaten: {}, hist: [], part: {} };
    if (grade === 1 || grade === 2) (h.part[day] = h.part[day] || {})[key] = grade;
    else if (h.part[day]) { delete h.part[day][key]; if (!Object.keys(h.part[day]).length) delete h.part[day]; }
    Object.keys(h.part).sort().slice(0, -MAX_PART).forEach((d) => delete h.part[d]);
    write(prof, h);
    return true;
  }

  /* ---------- Objectifs du jour ---------- */
  function rawItems(prof, now) {
    const A = appOf(), day = dk(now);
    if (typeof A.todayItems === 'function') { try { return A.todayItems(prof, isDay(now) ? noon(now) : now) || []; } catch (e) { console.error('quest', e); } }
    const got = gestures(prof, day), out = [];
    let ms = [];
    try { const p = LS.Plan ? LS.Plan.planOf(prof) : null; if (p) ms = LS.Plan.today(p, prof, noon(day)); } catch (e) { ms = []; }
    ms.concat(customToday(prof, day)).forEach((m) => { const key = 'm:' + m.id; out.push({ type: 'mission', key, m, label: m.title, xp: m.xp || 15, done: got[key] === 3 }); });
    return out;
  }
  function today(prof, now) {
    const b = battle(prof, now), got = gestures(prof, dk(now)), seen = new Set(), S = LS.habitsLogic;
    const items = rawItems(prof, now).filter((i) => i && !seen.has(i.key) && seen.add(i.key)).map((i) => {
      let stat = statOfKey(i.key); if (!stat) { try { stat = S && S.statOf ? S.statOf(i) : 'vitalite'; } catch (e) { stat = 'vitalite'; } }
      const grade = i.done ? 3 : Math.min(2, got[i.key] || 0);
      return Object.assign({}, i, { mini: (i.m && i.m.mini) || (GMINI[i.label] || null), grade, stat, weak: !!(b && planKey(i.key) && b.mon !== 'voleur' && stat === b.weak), plan: planKey(i.key) });
    });
    const mine = b ? items.filter((i) => i.plan) : [], main = (mine.length ? mine : items).slice(0, MAX_MAIN);
    return { main, more: items.filter((i) => !main.includes(i)) };
  }
  const GMINI = {}; Object.keys(GEST).forEach((k) => { GMINI[GEST[k].title] = GEST[k].mini; });

  /* ---------- Projection : estimation, jamais une promesse ---------- */
  function projection(prof, now, o) {
    const h = read(prof, now), E = LS.engine;
    if (!h || !h.goal || !E) return null;
    const A = appOf(), today = dk(now), plan = LS.Plan ? LS.Plan.planOf(prof) : null, ex = Array.isArray(prof.excluded) ? prof.excluded : [];
    let base = null;
    try { base = A.ctxFor ? A.ctxFor(prof).p : null; } catch (e) { base = null; }
    if (!base) base = E.flat(prof, prof.values, noon(now));
    const days = gestureDays(prof, h.part).filter((d) => d >= h.since && d <= today && Object.keys(gestures(prof, d, h.part)).some(planKey)).length;
    const enough = days >= ENOUGH, adh = adherence(prof, now, h), a0 = adh == null ? 0 : adh;
    const kept = Object.assign({}, base), pace = Object.assign({}, base), per = [];
    const mix = []; // variables à paliers : le gain est réparti selon la régularité au lieu d'inventer un palier
    Object.keys(plan ? plan.steps : {}).forEach((id) => {
      if (ex.includes(id) || (LS.VAR && !own(LS.VAR, id))) return;
      const st = plan.steps[id], label = LS.VAR && LS.VAR[id] ? LS.VAR[id].label : id;
      const smoke = id === 'smoke', cur = smoke ? base.cpd : base[id];
      if (smoke && base.smoke !== 'current') return;
      if (typeof cur !== 'number') return;
      // Niveau actuel déjà au-delà de la cible : rien à gagner, rien à perdre
      const dir = Math.sign(st.to - st.from), to = !dir || (st.to - cur) * dir <= 0 ? cur : st.to;
      const one = adherence(prof, now, h, 'm:p:' + id), a = clamp(one == null ? a0 : one, 0, 1), eff = cur + a * (to - cur);
      per.push({ id, label, from: cur, to, eff: enough ? Math.round(eff * 100) / 100 : null });
      if (smoke) {
        // Fumer moins sans arrêter réduit peu le risque : seul l'arrêt complet, une fois le plan tenu, est chiffré.
        // « À ton rythme » ne le compte jamais d'avance.
        if (to <= 0) { kept.smoke = 'former'; kept.quit_years = 0; }
        return;
      }
      if (id === 'insomnia') { kept[id] = Math.round(to); if (kept[id] !== cur) mix.push({ id, a, to: kept[id] }); return; }
      kept[id] = to; pace[id] = eff;
    });
    if (E.follow) { E.follow(base, kept); E.follow(base, pace); }
    const r = (x) => Math.round(x * 100) / 100, n = E.core(base), k = E.core(kept), p = E.core(pace);
    let pl = p.leTotal, ph = p.haleTotal;
    mix.forEach((m) => { const c = E.core(Object.assign({}, pace, { [m.id]: m.to })); pl += m.a * (c.leTotal - p.leTotal); ph += m.a * (c.haleTotal - p.haleTotal); });
    const tri = (now0, k0, p0) => { const lo = r(now0), hi = Math.max(lo, r(k0)); return { now: lo, kept: hi, pace: enough ? clamp(r(p0), lo, hi) : null }; };
    const out = { goal: h.goal, average: !!prof.game.quick, unsaid: h.goal === 'smoke' && !ex.includes('smoke') && base.smoke === 'never', le: tri(n.leTotal, k.leTotal, pl), hale: tri(n.haleTotal, k.haleTotal, ph), adherence: adh == null ? null : r(adh), days, enough, per };
    if (base.smoke === 'current' && !ex.includes('smoke') && (h.goal === 'smoke' || per.some((x) => x.id === 'smoke'))) { const q = E.core(Object.assign({}, base, { smoke: 'former', quit_years: 0 })); out.quit = { le: r(Math.max(0, q.leTotal - n.leTotal)), hale: r(Math.max(0, q.haleTotal - n.haleTotal)) }; }
    if (o && o.params) out.params = { now: base, pace: enough ? pace : null, kept }; // pour la page Longévité
    return out;
  }

  /* ---------- Profil exemple : une chasse déjà entamée ---------- */
  function seedExample(prof, now) {
    if (!plain(prof) || !prof.example || !LS.Plan || (plain(prof.game) && plain(prof.game.hunt))) return false;
    const today = dk(now), from = shift(today, -8);
    start(prof, propose(prof, { goal: 'move', weeks: 4, now: noon(from) }), noon(from));
    if (!plain(prof.game.days)) prof.game.days = {};
    const g = prof.game, put = (d, n, half) => planned(prof, d).slice(0, 3).forEach((k, i) => { if (i < n) { const l = Array.isArray(g.days[d]) ? g.days[d] : (g.days[d] = []); if (!l.includes(k)) l.push(k); } else if (half && i === n) setPart(prof, d, k, 2, noon(d)); });
    for (let i = 0; i < 8; i++) {
      const d = shift(from, i);
      put(d, i % 3 === 2 ? 1 : 2, i % 2 === 1);
      if (i < 5) { const c = read(prof, noon(d)); if (hpOf(prof, c, c.cur) === 0 && !c.cur.won) { const w = prof.game.wallet; settle(prof, noon(d)); if (!w) delete prof.game.wallet; advance(prof, noon(d)); if (!plain(prof.badges)) prof.badges = {}; prof.badges.mon_brume = noon(d).toISOString(); } }
    }
    return true;
  }

  LS.Quest = {
    MONSTERS, goals, propose, replaces, start, today, battle, settle, advance, projection,
    // Aides du pont et des tests
    read, sync, setPart, gestures, gestureDays, planned, adherence, damageOf, planKey, statOfKey, isActive: active, seedExample, dk, shift,
    BALANCE: Object.freeze({ DMG, WEAK, OFF_DMG, OFF_MAX, FIRST_DAYS, DAYS, T0, T_FIRST, T_MIN, T_MAX, IDLE, THIEF_HP, ENOUGH, COINS, COINS_FIRST, COINS_THIEF })
  };
})(typeof window !== 'undefined' ? window : globalThis);
