/* Lifespan — moteur du plan guidé (P1). Contrat : docs/CONTRATS-GAMIFICATION-PLAN.md (section P1).
   Partie pure (LS.Plan), sans DOM, testable sous Node (tests/plan.test.mjs).
   Données : prof.game.plan = { v:1, id, created, from, goal, cats, minutes, pace, weeks, start, steps, speed, reviews }.
   - steps[varId] = { from, to, unit } dans l'unité du modèle (LS.VAR) ; tabac : cigarettes par jour.
   - Progression : on avance au rythme choisi (variation par semaine × speed) de from vers to, puis maintien ;
     la cible est atteinte au plus tard la dernière semaine (à vitesse ≥ 1), avec un plafond de variation
     par semaine (bornes de sécurité).
   - Semaines de bilan : clés ISO « YYYY-Www » ; le plan commence un lundi.
   Textes en français ; l'anglais passe par le dictionnaire (app/js/i18n/en-plan.js). */
(function (root) {
  const LS = (root.LS = root.LS || {});
  const own = (o, k) => o != null && typeof o === 'object' && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const num = (x) => (typeof x === 'number' && isFinite(x) ? x : null);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const plain = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
  const DAY = 864e5;
  const ALL = [0, 1, 2, 3, 4, 5, 6];
  const r5 = (x) => Math.round(x / 5) * 5;
  const roundTo = (x, s) => Math.round(x / s) * s;
  const lang = () => (LS.i18n && LS.i18n.lang === 'en' ? 'en' : 'fr');
  const fmt = (x) => { const s = String(Math.round(x * 100) / 100); return lang() === 'fr' ? s.replace('.', ',') : s; };
  const appOf = () => (LS.app && typeof LS.app === 'object' ? LS.app : null);

  /* ---------- Dates ---------- */
  const noon = (d) => { const x = new Date(d); x.setHours(12, 0, 0, 0); return x; };
  const dk = (d) => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const dow = (d) => (new Date(d).getDay() + 6) % 7; // 0 = lundi … 6 = dimanche
  const addDays = (d, n) => { const x = noon(d); x.setDate(x.getDate() + n); return x; };
  const monday = (d) => addDays(d, -dow(d));
  const parseDay = (s) => (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) ? noon(new Date(s + 'T12:00:00')) : null);
  const validDate = (d) => d instanceof Date && !isNaN(d);
  const toDate = (now) => { const d = now == null ? new Date() : new Date(now); return isNaN(d) ? null : d; };
  // Semaine ISO : « 2026-W24 »
  function weekKey(d) {
    const x = noon(d); x.setDate(x.getDate() + 3 - dow(x)); // jeudi de la semaine
    const y = x.getFullYear(), jan4 = noon(new Date(y, 0, 4));
    const w = 1 + Math.round((x - monday(jan4)) / (7 * DAY));
    return y + '-W' + String(w).padStart(2, '0');
  }
  // Lundi d'une semaine ISO (ou null)
  function weekMonday(key) {
    const m = typeof key === 'string' && /^(\d{4})-W(\d{2})$/.exec(key);
    if (!m) return null;
    const w = +m[2]; if (w < 1 || w > 53) return null;
    const d = addDays(monday(new Date(+m[1], 0, 4)), (w - 1) * 7);
    return weekKey(d) === key ? d : null;
  }
  // n jours répartis sur la semaine (0 = lundi)
  function spread(n) {
    n = clamp(Math.round(n) || 0, 1, 7);
    if (n >= 7) return ALL.slice();
    const out = [];
    for (let i = 0; i < n; i++) { const d = Math.round((i * 7) / n); if (!out.includes(d)) out.push(d); }
    return out;
  }

  /* ---------- Buts, catégories, questionnaire ---------- */
  const GOALS = ['longevity', 'energy', 'weight', 'sleep', 'stress'];
  const GOAL_LABEL = { longevity: 'Vivre plus longtemps en bonne santé', energy: 'Avoir plus d\'énergie', weight: 'Perdre du poids sans danger', sleep: 'Mieux dormir', stress: 'Moins de stress' };
  const CATS = {
    sleep: ['sleep', 'insomnia'],
    nutrition: ['fv', 'ssb', 'wg', 'meat'],
    activity: ['mvpa', 'steps', 'strength', 'sitting'],
    alcohol: ['alcohol'],
    tobacco: ['smoke'],
    stress: ['meditation', 'nature'],
    weight: ['weight']
  };
  const CAT_IDS = Object.keys(CATS);
  const CAT_LABEL = { sleep: 'Sommeil', nutrition: 'Alimentation', activity: 'Activité physique', alcohol: 'Alcool', tobacco: 'Tabac', stress: 'Stress', weight: 'Poids' };
  const GOAL_CATS = {
    longevity: ['tobacco', 'activity', 'alcohol', 'nutrition', 'weight', 'sleep'],
    energy: ['sleep', 'activity', 'nutrition'],
    weight: ['weight', 'activity', 'nutrition'],
    sleep: ['sleep', 'stress', 'alcohol'],
    stress: ['stress', 'sleep', 'activity']
  };
  const PACES = ['gentle', 'normal', 'bold'];
  const PACE_LABEL = { gentle: 'En douceur', normal: 'Normal', bold: 'Ambitieux' };
  const WEEKS = [4, 8, 12];
  const MINUTES = [10, 20, 30, 45, 60];
  const MIN_MIN = 5, MIN_MAX = 120, MAX_STEPS = 6, MAX_PER_CAT = 2;
  const SPEED_MIN = 0.5, SPEED_MAX = 1.25, SPEED_DEF = 1;

  const catOf = (varId) => CAT_IDS.find((c) => CATS[c].includes(varId)) || null;
  const valuesOf = (prof) => Object.assign({}, typeof LS.defaultValues === 'function' ? LS.defaultValues() : {}, prof && plain(prof.values) ? prof.values : {});
  const heightOf = (prof) => { const h = prof && num(prof.height); return h && h >= 100 && h <= 230 ? h : 170; };
  function excludedOf(prof) {
    const A = appOf();
    const list = prof && Array.isArray(prof.excluded) ? prof.excluded.filter((x) => typeof x === 'string') : [];
    return (id) => { if (A && typeof A.isExcluded === 'function') { try { if (A.isExcluded(prof, id)) return true; } catch (e) { /* repli */ } } return list.includes(id); };
  }
  const knownVar = (id) => !LS.VAR || own(LS.VAR, id);

  /* ---------- Variables du plan : cibles sûres, rythme, missions ---------- */
  // goal(v, prof, a) → cible (ou null si rien à faire) ; rate[pace] = variation par semaine à vitesse 1 ;
  // maxWeek(from) = variation maximale par semaine, toutes vitesses confondues ; lo/hi = bornes absolues de la cible.
  // mission(value, ctx) → { title, amount, unit, days, xp, mini }
  const num0 = (v, id, def) => { const x = num(v[id]); return x == null ? def : x; };
  const SPEC = {
    mvpa: {
      unit: 'min/sem', lo: 0, hi: 420, step: 5, rate: [35, 70, 105], maxWeek: () => 105,
      cur: (v) => num0(v, 'mvpa', 90),
      goal: (v, p, a) => { const t = Math.min(300, a.minutes * 7, 420); return v.mvpa < t ? Math.max(t, Math.min(150, a.minutes * 7)) : null; },
      mission: (x, c) => { const n = clamp(r5(x / 7), 5, Math.max(5, c.minutes)); return { title: n + ' min d\'activité aujourd\'hui', amount: n, unit: 'min', xp: 20, mini: '2 min de marche ou d\'étirements' }; }
    },
    steps: {
      unit: 'pas/j', lo: 2000, hi: 12000, step: 250, rate: [500, 1000, 1500], maxWeek: () => 1500,
      cur: (v) => num0(v, 'steps', 5500),
      goal: (v, p) => { const old = p && p.birth && (Date.now() - new Date(p.birth)) / 315569e5 >= 60; return v.steps < (old ? 6500 : 7500) ? (old ? 7000 : 9000) : null; },
      mission: (x) => { const n = clamp(Math.round(x / 500) * 500, 2000, 12000); return { title: n + ' pas aujourd\'hui', amount: n, unit: 'pas', xp: 15, mini: 'Marcher 2 min (environ 200 pas)' }; }
    },
    strength: {
      unit: 'min/sem', lo: 0, hi: 150, step: 5, rate: [10, 15, 20], maxWeek: () => 20,
      cur: (v) => num0(v, 'strength', 0),
      goal: (v) => (v.strength < 60 ? 60 : null),
      mission: (x, c) => {
        const s = clamp(Math.round(x / 30), 1, 3), n = clamp(r5(Math.max(10, x) / s), 10, Math.max(10, Math.min(60, c.minutes)));
        return { title: 'Renforcement musculaire : ' + n + ' min', amount: n, unit: 'min', days: spread(s), xp: 20, mini: '2 min de squats ou de pompes contre un mur' };
      }
    },
    sitting: {
      unit: 'h/j', lo: 4, hi: 16, step: 0.5, rate: [0.25, 0.5, 0.75], maxWeek: () => 0.75,
      cur: (v) => num0(v, 'sitting', 8.5),
      goal: (v) => (v.sitting > 8 ? 6.5 : null),
      mission: (x, c) => { const n = clamp(2 + Math.round((c.from - x) * 2), 2, 8); return { title: n + ' pauses debout de 10 min', amount: n, unit: 'pauses', xp: 15, mini: 'Se lever et marcher 2 min' }; }
    },
    sleep: {
      // Cible toujours entre 7 et 9 h ; ±15 min par semaine au rythme normal
      unit: 'h/nuit', lo: 7, hi: 9, step: 0.25, rate: [0.125, 0.25, 0.375], maxWeek: () => 0.5,
      cur: (v) => num0(v, 'sleep', 6.8),
      goal: (v) => (v.sleep < 7 ? 7.5 : v.sleep > 9 ? 8.5 : null),
      keep: (v) => clamp(v.sleep, 7, 9),
      mission: (x) => { const h = clamp(roundTo(x, 0.25), 4, 9); return { title: 'Au lit à temps pour ' + fmt(h) + ' h de sommeil', amount: h, unit: 'h', xp: 15, mini: 'Préparer sa chambre pour la nuit (2 min)' }; }
    },
    insomnia: {
      unit: '', lo: 0, hi: 2, step: 0.01, rate: [0.25, 0.5, 0.5], maxWeek: () => 0.5,
      cur: (v) => clamp(num0(v, 'insomnia', 0), 0, 2),
      goal: (v) => (v.insomnia > 0 ? 0 : null),
      mission: (x, c) => { const f = c.from > c.to ? (c.from - x) / (c.from - c.to) : 1, n = 15 + 15 * Math.round(clamp(f, 0, 1) * 2); return { title: 'Écrans éteints ' + n + ' min avant le coucher', amount: n, unit: 'min', xp: 10, mini: 'Poser le téléphone hors de la chambre' }; }
    },
    fv: {
      unit: 'portions/j', lo: 0, hi: 8, step: 0.5, rate: [0.5, 1, 1.5], maxWeek: () => 1.5,
      cur: (v) => num0(v, 'fv', 3),
      goal: (v) => (v.fv < 5 ? 5 : null),
      mission: (x) => { const n = clamp(Math.round(x), 1, 8); return { title: n > 1 ? n + ' portions de fruits et légumes aujourd\'hui' : 'Une portion de fruits ou légumes aujourd\'hui', amount: n, unit: 'portions', xp: 15, mini: 'Ajouter un fruit à un repas' }; }
    },
    wg: {
      unit: 'portions/j', lo: 0, hi: 6, step: 0.5, rate: [0.5, 1, 1], maxWeek: () => 1,
      cur: (v) => num0(v, 'wg', 1),
      goal: (v) => (v.wg < 3 ? 3 : null),
      mission: (x) => { const n = clamp(Math.round(x), 1, 6); return { title: n > 1 ? n + ' portions de céréales complètes aujourd\'hui' : 'Une portion de céréales complètes aujourd\'hui', amount: n, unit: 'portions', xp: 10, mini: 'Choisir du pain complet' }; }
    },
    ssb: {
      unit: 'verres/sem', lo: 0, hi: 35, step: 1, rate: [2, 3, 5], maxWeek: () => 7,
      cur: (v) => num0(v, 'ssb', 3),
      goal: (v) => (v.ssb > 1 ? 0 : null),
      mission: (x) => { const n = Math.max(0, Math.round(x / 7)); return n ? { title: 'Au plus ' + n + ' boisson' + (n > 1 ? 's sucrées' : ' sucrée') + ' aujourd\'hui', amount: n, unit: 'verres', xp: 10, mini: 'Remplacer un soda par de l\'eau' } : { title: 'Zéro boisson sucrée aujourd\'hui', amount: null, unit: null, xp: 10, mini: 'Remplacer un soda par de l\'eau' }; }
    },
    meat: {
      unit: 'portions/sem', lo: 0, hi: 21, step: 1, rate: [1, 1, 2], maxWeek: () => 2,
      cur: (v) => num0(v, 'meat', 6),
      goal: (v) => (v.meat > 4 ? 3 : null),
      mission: (x) => ({ title: 'Journée sans viande rouge', amount: null, unit: null, days: spread(Math.max(1, 7 - Math.round(x))), xp: 10, mini: 'Remplacer la viande par des légumineuses à un repas' })
    },
    alcohol: {
      // Réduction progressive : −1 verre par semaine en douceur, jusqu'à 2 verres par semaine au plus (repères canadiens 2023)
      unit: 'verres/sem', lo: 0, hi: 70, step: 1, rate: [1, 2, 3], maxWeek: () => 4,
      cur: (v) => num0(v, 'alcohol', 5),
      goal: (v) => (v.alcohol > 2 ? 2 : null),
      mission: (x) => { const drink = clamp(Math.ceil(Math.round(x) / 2), 0, 6); return { title: 'Journée sans alcool', amount: null, unit: null, days: spread(7 - drink), xp: 15, mini: 'Choisir une boisson sans alcool ce soir' }; }
    },
    smoke: {
      // Fumeur actuel seulement : cigarettes par jour, réduction par paliers jusqu'à 0
      unit: 'cig/j', lo: 0, hi: 60, step: 1, rate: [0.1, 0.15, 0.2], rel: true, maxWeek: (from) => Math.max(1, Math.ceil(from * 0.25)),
      cur: (v) => clamp(num0(v, 'cpd', 10), 1, 60),
      goal: (v) => (v.smoke === 'current' ? 0 : null),
      mission: (x) => { const n = Math.max(0, Math.round(x)); return n > 0 ? { title: 'Au plus ' + n + ' cigarette' + (n > 1 ? 's' : '') + ' aujourd\'hui', amount: n, unit: 'cigarettes', xp: 25, mini: 'Remplacer une cigarette par 2 min de respiration' } : { title: 'Journée sans tabac', amount: null, unit: null, xp: 25, mini: 'Remplacer une cigarette par 2 min de respiration' }; }
    },
    meditation: {
      unit: 'min/sem', lo: 0, hi: 210, step: 5, rate: [14, 21, 35], maxWeek: () => 35,
      cur: (v) => num0(v, 'meditation', 0),
      goal: (v, p, a) => { const t = Math.min(70, a.minutes * 7); return v.meditation < t ? t : null; },
      mission: (x) => { const n = clamp(Math.round(x / 7), 2, 30); return { title: n + ' min de méditation aujourd\'hui', amount: n, unit: 'min', xp: 10, mini: '2 min de respiration lente' }; }
    },
    nature: {
      unit: 'min/sem', lo: 0, hi: 600, step: 10, rate: [30, 60, 90], maxWeek: () => 90,
      cur: (v) => num0(v, 'nature', 60),
      goal: (v, p, a) => { const t = Math.min(120, a.minutes * 7); return v.nature < t ? t : null; },
      mission: (x) => { const n = clamp(r5(x / 7), 5, 60); return { title: n + ' min dans la nature aujourd\'hui', amount: n, unit: 'min', xp: 10, mini: 'Sortir 2 min à l\'air libre' }; }
    },
    weight: {
      // Perte de 0,25 à 0,75 % du poids par semaine (jamais plus de 1 %), jamais sous un IMC de 20
      unit: 'kg', lo: 35, hi: 200, step: 0.1, rate: [0.0025, 0.005, 0.0075], rel: true, maxWeek: (from) => from * 0.01,
      cur: (v) => num0(v, 'weight', 74),
      goal: (v, p) => { const h2 = Math.pow(heightOf(p) / 100, 2), bmi = v.weight / h2; return bmi > 25 ? Math.max(Math.round(24.5 * h2 * 2) / 2, 20 * h2) : null; },
      floor: (p) => 20 * Math.pow(heightOf(p) / 100, 2),
      mission: (x, c) => { const f = c.from > c.to ? (c.from - x) / (c.from - c.to) : 1, n = clamp(10 + 5 * Math.round(clamp(f, 0, 1) * 4), 10, Math.max(10, Math.min(30, c.minutes))); return { title: 'Marche de ' + n + ' min après un repas', amount: n, unit: 'min', xp: 15, mini: 'Marcher 2 min après le repas' }; }
    }
  };
  const UNIT_OF = (id) => (own(SPEC, id) ? SPEC[id].unit : '');

  /* ---------- Réponses au questionnaire ---------- */
  function guessGoal(v, prof) {
    const bmi = num(v.weight) ? v.weight / Math.pow(heightOf(prof) / 100, 2) : 0;
    if (v.smoke === 'current') return 'longevity';
    if (bmi >= 27) return 'weight';
    if (num(v.sleep) != null && v.sleep < 6.5) return 'sleep';
    if (num(v.stress) != null && v.stress >= 7) return 'stress';
    return 'longevity';
  }
  // Catégories utiles : au moins une variable non retirée a quelque chose à améliorer
  function needs(cat, v, prof, a) {
    const ex = excludedOf(prof);
    return CATS[cat].some((id) => { if (!own(SPEC, id) || ex(id) || !knownVar(id)) return false; try { return SPEC[id].goal(Object.assign({}, v, { [id]: id === 'smoke' ? v.smoke : SPEC[id].cur(v) }), prof, a) != null; } catch (e) { return false; } });
  }
  function questions(prof) {
    const v = valuesOf(prof), goal = guessGoal(v, prof), a = { minutes: 20 };
    const ex = excludedOf(prof);
    const avail = CAT_IDS.filter((c) => CATS[c].some((id) => !ex(id)));
    let cats = GOAL_CATS[goal].filter((c) => avail.includes(c) && needs(c, v, prof, a)).slice(0, 3);
    if (!cats.length) cats = GOAL_CATS[goal].filter((c) => avail.includes(c)).slice(0, 2);
    return [
      { id: 'goal', kind: 'single', label: 'Quel est ton but principal ?', options: GOALS.map((g) => ({ value: g, label: GOAL_LABEL[g] })), def: goal },
      { id: 'cats', kind: 'multi', label: 'Qu\'est-ce que tu veux améliorer ?', options: avail.map((c) => ({ value: c, label: CAT_LABEL[c] })), def: cats, max: 4 },
      { id: 'minutes', kind: 'number', label: 'Combien de minutes peux-tu y consacrer par jour ?', options: MINUTES.map((m) => ({ value: m, label: m + ' min' })), def: 20, min: MIN_MIN, max: MIN_MAX, unit: 'min' },
      { id: 'pace', kind: 'single', label: 'À quel rythme ?', options: PACES.map((p) => ({ value: p, label: PACE_LABEL[p] })), def: 'normal' },
      { id: 'weeks', kind: 'single', label: 'Sur combien de semaines ?', options: WEEKS.map((w) => ({ value: w, label: w + ' semaines' })), def: 8 }
    ];
  }
  // Réponses propres (valeurs par défaut du questionnaire si absentes ou invalides)
  function answersOf(answers, prof) {
    const q = questions(prof), def = {}; q.forEach((x) => { def[x.id] = x.def; });
    const a = plain(answers) ? answers : {};
    const goal = GOALS.includes(a.goal) ? a.goal : def.goal;
    let cats = Array.isArray(a.cats) ? Array.from(new Set(a.cats.filter((c) => typeof c === 'string' && own(CATS, c)))) : null;
    if (!cats || !cats.length) cats = Array.isArray(answers && answers.cats) ? GOAL_CATS[goal].slice(0, 3) : def.cats;
    let minutes = typeof a.minutes === 'string' ? Number(a.minutes.replace(',', '.')) : a.minutes;
    minutes = num(minutes) == null ? def.minutes : clamp(Math.round(minutes), MIN_MIN, MIN_MAX);
    const pace = PACES.includes(a.pace) ? a.pace : def.pace;
    const weeks = WEEKS.includes(Number(a.weeks)) ? Number(a.weeks) : def.weeks;
    return { goal, cats, minutes, pace, weeks };
  }

  /* ---------- Construction du plan ---------- */
  function startOf(now) {
    // Plan commencé du lundi au jeudi : semaine en cours ; vendredi à dimanche : lundi suivant
    const d = noon(now);
    return dow(d) <= 3 ? monday(d) : addDays(monday(d), 7);
  }
  function stepFor(id, v, prof, a) {
    const s = SPEC[id];
    if (id === 'smoke' && v.smoke !== 'current') return null;
    const from = s.cur(v);
    if (num(from) == null) return null;
    const vv = Object.assign({}, v, { [id]: id === 'smoke' ? v.smoke : from });
    let goal = null;
    try { goal = s.goal(vv, prof, a); } catch (e) { goal = null; }
    if (goal == null) return null;
    const rate = rateOf(a, id, from);
    const dir = goal > from ? 1 : -1;
    let to = from + dir * Math.min(Math.abs(goal - from), rate * a.weeks);
    to = clamp(to, s.lo, s.hi);
    if (s.floor) to = Math.max(to, Math.min(from, s.floor(prof)));
    to = id === 'weight' ? Math.round(to * 10) / 10 : id === 'insomnia' ? Math.round(to) : roundTo(to, s.step);
    if (id === 'sleep') to = dir > 0 ? Math.min(to, 9) : Math.max(to, 7);
    if (Math.abs(to - from) < 1e-9) return null;
    return { from: Math.round(from * 100) / 100, to: Math.round(to * 100) / 100, unit: s.unit };
  }
  function build(answers, prof, now) {
    const d = toDate(now) || new Date();
    const a = answersOf(answers, prof), v = valuesOf(prof), ex = excludedOf(prof), steps = {};
    let n = 0;
    for (const c of a.cats) {
      let inCat = 0;
      for (const id of CATS[c]) {
        if (n >= MAX_STEPS || inCat >= MAX_PER_CAT) break;
        if (!own(SPEC, id) || ex(id) || !knownVar(id) || (id === 'smoke' && ex('cpd'))) continue;
        let st = null;
        try { st = stepFor(id, v, prof, a); } catch (e) { st = null; }
        if (st) { steps[id] = st; n++; inCat++; }
      }
      // Rien à améliorer dans la catégorie : on garde le bon niveau (sommeil, activité…)
      if (!inCat && n < MAX_STEPS) {
        const id = CATS[c].find((x) => own(SPEC, x) && !ex(x) && knownVar(x) && x !== 'smoke' && x !== 'weight' && x !== 'alcohol' && x !== 'insomnia');
        if (id) { const s = SPEC[id]; let k = s.cur(v); if (s.keep) k = s.keep(v); if (num(k) != null) { k = clamp(k, s.lo, s.hi); steps[id] = { from: k, to: k, unit: s.unit }; n++; } }
      }
    }
    return {
      v: 1, id: 'plan-' + d.getTime().toString(36), created: d.toISOString(), from: 'rules',
      goal: a.goal, cats: a.cats.slice(), minutes: a.minutes, pace: a.pace, weeks: a.weeks,
      start: dk(startOf(d)), steps, speed: SPEED_DEF, reviews: {}
    };
  }

  // Plan court pour des variables précises (La Chasse, quest.js) : mêmes cibles, rythmes et bornes que build().
  // Variable déjà au bon niveau : on la maintient (from = to), sauf tabac, alcool, insomnie et poids (rien à demander).
  function buildFor(vars, opts, prof, now) {
    const o = plain(opts) ? opts : {}, d = toDate(now) || new Date();
    const pace = PACES.includes(o.pace) ? o.pace : 'gentle', wk = Math.round(num(Number(o.weeks)) || 4);
    const a = { goal: GOALS.includes(o.goal) ? o.goal : 'longevity', cats: [], pace, weeks: clamp(wk, 1, 52), minutes: num(o.minutes) == null ? { gentle: 20, normal: 30, bold: 45 }[pace] : clamp(Math.round(o.minutes), MIN_MIN, MIN_MAX) };
    const v = valuesOf(prof), ex = excludedOf(prof), steps = {}, max = clamp(Math.round(num(o.max) || 3), 1, MAX_STEPS);
    for (const id of Array.isArray(vars) ? vars : []) {
      if (Object.keys(steps).length >= max) break;
      if (!own(SPEC, id) || own(steps, id) || ex(id) || !knownVar(id) || (id === 'smoke' && ex('cpd'))) continue;
      let st = null;
      try { st = stepFor(id, v, prof, a); } catch (e) { st = null; }
      if (!st && o.keep !== false && !['smoke', 'alcohol', 'insomnia', 'weight'].includes(id)) {
        const s = SPEC[id], k = s.keep ? s.keep(v) : s.cur(v);
        if (num(k) != null) { const x = clamp(k, s.lo, s.hi); st = { from: x, to: x, unit: s.unit }; }
      }
      if (!st) continue;
      steps[id] = st;
      const c = catOf(id); if (c && !a.cats.includes(c)) a.cats.push(c);
    }
    return { v: 1, id: 'plan-' + d.getTime().toString(36), created: d.toISOString(), from: 'rules', goal: a.goal, cats: a.cats, minutes: a.minutes, pace, weeks: a.weeks, start: dk(startOf(d)), steps, speed: SPEED_DEF, reviews: {} };
  }

  /* ---------- Lecture tolérante d'un plan ---------- */
  function sanitize(plan) {
    if (!plain(plan)) return null;
    const start = parseDay(plan.start);
    if (!start) return null;
    const weeks = WEEKS.includes(Number(plan.weeks)) ? Number(plan.weeks) : clamp(Math.round(num(Number(plan.weeks)) || 8), 1, 52);
    const steps = {};
    if (plain(plan.steps)) Object.keys(plan.steps).forEach((id) => {
      const s = plan.steps[id];
      if (!own(SPEC, id) || !plain(s) || num(s.from) == null || num(s.to) == null) return;
      steps[id] = { from: s.from, to: clamp(s.to, SPEC[id].lo, SPEC[id].hi), unit: SPEC[id].unit };
      // Titre et jours choisis par la personne (facultatifs) ; la cible chiffrée ne change pas
      if (typeof s.title === 'string' && s.title.trim()) steps[id].title = s.title.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 80);
      if (Array.isArray(s.days)) { const ds = ALL.filter((x) => s.days.includes(x)); if (ds.length) steps[id].days = ds; }
    });
    const reviews = {};
    if (plain(plan.reviews)) Object.keys(plan.reviews).forEach((k) => { if (weekMonday(k) && plain(plan.reviews[k])) reviews[k] = plan.reviews[k]; });
    const speed = num(plan.speed) == null ? SPEED_DEF : clamp(plan.speed, SPEED_MIN, SPEED_MAX);
    const minutes = num(plan.minutes) == null ? 20 : clamp(Math.round(plan.minutes), MIN_MIN, MIN_MAX);
    return {
      v: 1, id: typeof plan.id === 'string' ? plan.id.slice(0, 40) : 'plan', created: typeof plan.created === 'string' ? plan.created : '',
      from: plan.from === 'ai' ? 'ai' : 'rules', goal: GOALS.includes(plan.goal) ? plan.goal : 'longevity',
      cats: Array.isArray(plan.cats) ? plan.cats.filter((c) => own(CATS, c)) : [], minutes,
      pace: PACES.includes(plan.pace) ? plan.pace : 'normal', weeks, start: dk(start), steps, speed, reviews
    };
  }
  const planOf = (prof) => (prof && plain(prof.game) && plain(prof.game.plan) ? sanitize(prof.game.plan) : null);

  /* ---------- Progression ---------- */
  function weekOf(plan, now) {
    const p = sanitize(plan), d = toDate(now);
    if (!p || !d) return 0;
    const w = Math.floor((noon(d) - parseDay(p.start)) / (7 * DAY) + 1e-9);
    return clamp(w, 0, p.weeks - 1);
  }
  // Variation par semaine à vitesse 1 selon le rythme choisi (relative au point de départ pour le poids et le tabac)
  function rateOf(p, id, from) {
    const s = SPEC[id], r = s.rate[Math.max(0, PACES.indexOf(p.pace))];
    return s.rel ? (id === 'smoke' ? Math.max(1, Math.ceil(from * r)) : from * r) : r;
  }
  function targetFor(plan, varId, week) {
    const p = sanitize(plan);
    if (!p || !own(p.steps, varId)) return null;
    const s = p.steps[varId], spec = SPEC[varId], w = clamp(Math.floor(num(week) || 0), 0, p.weeks - 1);
    // Au rythme choisi (× vitesse) jusqu'à la cible, puis maintien ; cible toujours atteinte la dernière semaine
    const gap = Math.abs(s.to - s.from), last = w === p.weeks - 1 && p.speed >= 1;
    const done = last ? gap : Math.min(gap, Math.max(rateOf(p, varId, s.from) * (w + 1) * p.speed, (gap * (w + 1) * p.speed) / p.weeks));
    let x = s.from + Math.sign(s.to - s.from) * done;
    // Plafond de sécurité : jamais plus que maxWeek par semaine écoulée
    const lim = spec.maxWeek(s.from) * (w + 1);
    x = clamp(x, s.from - lim, s.from + lim);
    return Math.round(x * 1000) / 1000;
  }

  /* ---------- Missions du jour ---------- */
  function focusOf(p) {
    const keys = Object.keys(p.reviews).sort();
    for (let i = keys.length - 1; i >= 0; i--) { const f = p.reviews[keys[i]].focus; if (typeof f === 'string' && own(CATS, f)) return f; }
    return null;
  }
  function missionsOn(p, prof, d) {
    const ex = excludedOf(prof), week = weekOf(p, d), day = dow(d), focus = focusOf(p), out = [];
    Object.keys(p.steps).forEach((id) => {
      if (ex(id) || !knownVar(id)) return;
      let x = targetFor(p, id, week);
      if (x == null) return;
      // Arrêt déjà déclaré dans le profil : journée sans tabac
      if (id === 'smoke' && prof && plain(prof.values) && typeof prof.values.smoke === 'string' && prof.values.smoke !== 'current') x = 0;
      let m = null;
      try { m = SPEC[id].mission(x, { from: p.steps[id].from, to: p.steps[id].to, minutes: p.minutes }); } catch (e) { m = null; }
      if (!m || typeof m.title !== 'string') return;
      const st = p.steps[id];
      if (st.title) m = Object.assign({}, m, { title: st.title, amount: null, unit: null });
      const days = st.days ? st.days.slice() : Array.isArray(m.days) && m.days.length ? m.days : ALL.slice();
      if (!days.includes(day)) return;
      const cat = catOf(id), isFocus = !!focus && cat === focus;
      out.push({ id: 'p:' + id, title: m.title.slice(0, 80), varId: id, amount: m.amount == null ? null : m.amount, unit: m.unit || null, xp: clamp(Math.round((m.xp || 15) + (isFocus ? 5 : 0)), 5, 50), mini: m.mini, days, cat, focus: isFocus, week });
    });
    out.sort((a, b) => (b.focus ? 1 : 0) - (a.focus ? 1 : 0));
    return out;
  }
  function today(plan, prof, now) {
    const p = sanitize(plan), d = toDate(now);
    if (!p || !d) return [];
    try { return missionsOn(p, prof, d); } catch (e) { return []; }
  }

  /* ---------- Bilan de la semaine ---------- */
  function weekStats(prof, plan, wk) {
    const p = sanitize(plan), mon = weekMonday(wk);
    if (!p || !mon) return { done: 0, total: 0, rate: 0 };
    const days = prof && plain(prof.game) && plain(prof.game.days) ? prof.game.days : {};
    let done = 0, total = 0;
    // Premier jour réellement vécu : le plus tardif entre le début du plan et sa création (plan créé un mardi)
    const cd = typeof p.created === 'string' ? new Date(p.created) : null;
    const from = cd && !isNaN(cd) && dk(cd) > p.start ? dk(cd) : p.start;
    for (let i = 0; i < 7; i++) {
      const d = addDays(mon, i), k = dk(d);
      if (k < from) continue; // le plan n'existait pas encore ce jour-là
      const checked = Array.isArray(days[k]) ? days[k] : [];
      missionsOn(p, prof, d).forEach((m) => { total++; if (checked.includes('m:' + m.id)) done++; });
    }
    const week = clamp(Math.floor((mon - parseDay(p.start)) / (7 * DAY) + 1e-9), 0, p.weeks - 1);
    return { done, total, rate: total ? Math.round((done / total) * 100) / 100 : 0, week };
  }
  const MESSAGES = {
    up: 'Bravo, semaine réussie ! On accélère un peu la suite.',
    keep: 'Belle régularité. On garde le même rythme la semaine prochaine.',
    down: 'Semaine difficile : on ralentit un peu pour que ça reste faisable.',
    repeat: 'Pas de souci : on refait cette semaine avant d\'aller plus loin.'
  };
  function review(plan, stats, answers) {
    const p = sanitize(plan) || { speed: SPEED_DEF, weeks: 8 };
    const st = plain(stats) ? stats : {};
    const a = plain(answers) ? answers : {};
    const rate = clamp(num(st.rate) == null ? (num(st.total) ? (num(st.done) || 0) / st.total : 0) : st.rate, 0, 1);
    const mood = num(a.mood) == null ? null : clamp(Math.round(a.mood), 1, 5);
    let decision = rate >= 0.85 ? 'up' : rate >= 0.5 ? 'keep' : rate >= 0.25 ? 'down' : 'repeat';
    if (decision === 'up' && mood != null && mood <= 2) decision = 'keep'; // fatigue signalée : on n'accélère pas
    if (['up', 'keep', 'down', 'repeat'].includes(a.decision)) decision = a.decision; // choix explicite du patient
    let speed = p.speed;
    if (decision === 'up') speed = p.speed * 1.15;
    else if (decision === 'down') speed = p.speed * 0.85;
    else if (decision === 'repeat') {
      // La semaine suivante reprend le palier de la semaine bilan : (w+2)/W × v' = (w+1)/W × v
      const w = num(st.week) == null ? null : clamp(Math.floor(st.week), 0, 51);
      speed = w == null ? p.speed * 0.75 : (p.speed * (w + 1)) / (w + 2);
    }
    speed = Math.round(clamp(speed, SPEED_MIN, SPEED_MAX) * 1000) / 1000;
    const focus = typeof a.focus === 'string' && own(CATS, a.focus) ? a.focus : null;
    return { decision, speed, focus, message: MESSAGES[decision], rate, done: num(st.done) || 0, total: num(st.total) || 0, mood };
  }
  function applyReview(prof, wk, result) {
    if (!prof || !plain(prof.game) || !plain(prof.game.plan) || !weekMonday(wk) || !plain(result)) return false;
    const p = sanitize(prof.game.plan);
    if (!p) return false;
    const dec = ['up', 'keep', 'down', 'repeat'].includes(result.decision) ? result.decision : 'keep';
    p.reviews[wk] = {
      done: num(result.done) || 0, total: num(result.total) || 0, rate: clamp(num(result.rate) || 0, 0, 1),
      mood: num(result.mood) == null ? null : clamp(Math.round(result.mood), 1, 5),
      focus: typeof result.focus === 'string' && own(CATS, result.focus) ? result.focus : null,
      decision: dec, at: new Date().toISOString()
    };
    if (num(result.speed) != null) p.speed = clamp(result.speed, SPEED_MIN, SPEED_MAX);
    // On ne garde que les 30 derniers bilans
    const keys = Object.keys(p.reviews).sort();
    keys.slice(0, Math.max(0, keys.length - 30)).forEach((k) => delete p.reviews[k]);
    prof.game.plan = Object.assign({}, prof.game.plan, { speed: p.speed, reviews: p.reviews });
    emit(prof);
    return true;
  }
  function reviewDue(prof, now) {
    const p = planOf(prof), d = toDate(now);
    if (!p || !d) return null;
    const start = parseDay(p.start), end = addDays(start, p.weeks * 7), day = dow(d);
    let mon = null;
    if (day === 6) mon = monday(d); // dimanche : semaine en cours
    else if (day === 0) mon = addDays(monday(d), -7); // lundi : rattrapage de la semaine passée
    if (!mon || mon < start || mon >= end) return null;
    const wk = weekKey(mon);
    return own(p.reviews, wk) ? null : wk;
  }

  /* ---------- Gain d'espérance de vie à la fin du plan ---------- */
  function gain(plan, prof) {
    const p = sanitize(plan), E = LS.engine;
    if (!p || !E || !prof) return { dLE: 0, dHALE: 0 };
    try {
      const A = appOf();
      let base = null;
      if (A && typeof A.ctxFor === 'function') { try { base = A.ctxFor(prof).p; } catch (e) { base = null; } }
      if (!base) base = E.flat(prof);
      const q = Object.assign({}, base), ex = excludedOf(prof);
      Object.keys(p.steps).forEach((id) => {
        if (ex(id) || !knownVar(id)) return;
        const to = p.steps[id].to;
        if (id === 'smoke') { if (q.smoke !== 'current') return; if (to <= 0) { q.smoke = 'former'; q.quit_years = 0; } else q.cpd = Math.max(1, Math.round(to)); }
        else q[id] = id === 'insomnia' ? Math.round(to) : to;
      });
      if (E.follow) E.follow(base, q);
      const b = E.core(base), c = E.core(q);
      const r = (x) => (isFinite(x) ? Math.round(x * 100) / 100 : 0);
      return { dLE: r(Math.max(0, c.leTotal - b.leTotal)), dHALE: r(Math.max(0, c.haleTotal - b.haleTotal)) };
    } catch (e) { return { dLE: 0, dHALE: 0 }; }
  }

  /* ---------- Enregistrement ---------- */
  function emit(prof) { const A = appOf(); if (A && typeof A.emit === 'function') { try { A.emit('plan', { prof }); } catch (e) { /* rien */ } } }
  function save(prof, plan) {
    if (!prof || typeof prof !== 'object') return null;
    const p = sanitize(plan);
    if (!p) return null;
    if (!plain(prof.game)) prof.game = {};
    prof.game.plan = p;
    emit(prof);
    return p;
  }
  function clear(prof) {
    if (!prof || !plain(prof.game) || !own(prof.game, 'plan')) return false;
    delete prof.game.plan;
    emit(prof);
    return true;
  }

  LS.Plan = {
    GOALS, CATS, CAT_LABEL, GOAL_LABEL, GOAL_CATS, PACES, PACE_LABEL, WEEKS, SPEC, SPEED_MIN, SPEED_MAX, MESSAGES,
    questions, answersOf, build, buildFor, sanitize, planOf, weekOf, targetFor, today, weekStats, review, applyReview, reviewDue, gain,
    save, clear, weekKey, weekMonday, catOf, unitOf: UNIT_OF
  };
})(typeof window !== 'undefined' ? window : globalThis);
