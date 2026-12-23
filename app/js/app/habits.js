/* Lifespan — T5 — habitudes du jour en 1 clic, séries/combos, défis hebdomadaires, rangs. Partie de LS.app (docs/CONTRATS-V4.md).
   Données : prof.game uniquement (days, perfect, bonus, weeks, lvl) — créées à la demande, jamais d'erreur sur un ancien profil. */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {};

  /* ---------- Logique pure (testée dans tests/gamify.test.mjs) ---------- */
  const dk = (d) => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const noon = (d) => { const x = new Date(d); x.setHours(12, 0, 0, 0); return x; };
  const addDays = (d, n) => { const x = noon(d); x.setDate(x.getDate() + n); return x; };
  const monday = (d) => addDays(d, -((noon(d).getDay() + 6) % 7));
  const weekKey = (d) => dk(monday(d));
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = (seed) => () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // Multiplicateur de combo selon le nombre de journées parfaites d'affilée (aujourd'hui compris) : ×1,1 / ×1,25 / ×1,5 plafonné
  const comboMult = (n) => (n >= 7 ? 1.5 : n >= 3 ? 1.25 : n >= 1 ? 1.1 : 1);
  // Journées parfaites consécutives avant `today` (la veille, l'avant-veille…)
  function perfectRun(perfect, today) {
    let n = 0; const d = addDays(today, -1);
    for (let i = 0; i < 400 && (perfect || {})[dk(d)]; i++) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  // Série d'une habitude : jours consécutifs où `key` figure dans days[jour] (aujourd'hui ignoré s'il n'est pas encore fait)
  function keyStreak(days, key, today) {
    const d = noon(today); const has = (x) => ((days || {})[dk(x)] || []).includes(key);
    if (!has(d)) d.setDate(d.getDate() - 1);
    let n = 0; for (let i = 0; i < 800 && has(d); i++) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  const qTarget = (q) => (q.kind === 'count' ? Math.max(1, q.target || 1) : 1);
  const qDoneOn = (q, k) => ((q.log || {})[k] || 0) >= qTarget(q);

  // Défis hebdomadaires : 3 métriques distinctes tirées de façon déterministe (semaine + profil), cible et récompense par palier
  const POOL = [
    { id: 'habits', tiers: [10, 14, 20] },
    { id: 'perfect', tiers: [1, 2, 3] },
    { id: 'active', tiers: [4, 5, 7] },
    { id: 'checkin', tiers: [3, 4, 6] },
    { id: 'quests', tiers: [4, 7, 10] },
    { id: 'xp', tiers: [150, 250, 400] }
  ];
  const REWARD = [40, 60, 90];
  function pickChallenges(wk, seed) {
    const r = rng(hash(wk + '|' + (seed || ''))), pool = POOL.slice(), out = [];
    while (out.length < 3) {
      const c = pool.splice(Math.floor(r() * pool.length), 1)[0], t = Math.floor(r() * 3);
      out.push({ id: c.id, target: c.tiers[t], xp: REWARD[t] });
    }
    return out;
  }
  function weekMetrics(prof, wk) {
    const g = prof.game || {}, start = new Date(wk + 'T12:00:00'), m = { habits: 0, perfect: 0, active: 0, checkin: 0, quests: 0, xp: 0 };
    for (let i = 0; i < 7; i++) {
      const k = dk(addDays(start, i)), lv = ((g.days || {})[k] || []).length;
      const qn = (prof.quests || []).filter((q) => qDoneOn(q, k)).length;
      m.habits += lv + qn; m.quests += qn; m.xp += (prof.xpLog || {})[k] || 0;
      if ((g.perfect || {})[k]) m.perfect++;
      if (lv + qn > 0) m.active++;
      const ci = (prof.checkins || {})[k];
      if (ci && Object.keys(ci).some((f) => f !== 'quests' && ci[f] != null)) m.checkin++;
    }
    return m;
  }
  function challengeState(prof, now) {
    const wk = weekKey(now || new Date()), m = weekMetrics(prof, wk), claimed = (((prof.game || {}).weeks || {})[wk] || {}).claimed || {};
    return { wk, list: pickChallenges(wk, prof.id).map((c) => Object.assign({ cur: Math.min(c.target, m[c.id] || 0), raw: m[c.id] || 0, claimed: !!claimed[c.id] }, c)) };
  }
  // XP des missions : montant réellement versé gardé par jour et par clé (game.mxp[jour][clé]),
  // retiré à l'identique au décochage ; plafond de MISSION_XP_CAP par jour, tous changements confondus.
  const MISSION_XP_CAP = 200;
  const plain = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
  function missionXp(g, day, key, xp, checking) {
    if (!plain(g.mxp)) g.mxp = {};
    const rec = Object.prototype.hasOwnProperty.call(g.mxp, day) && plain(g.mxp[day]) ? g.mxp[day] : (g.mxp[day] = {});
    const has = Object.prototype.hasOwnProperty.call(rec, key);
    const val = (x) => (typeof x === 'number' && isFinite(x) && x > 0 ? x : 0);
    if (!checking) { const n = has ? val(rec[key]) : 0; if (has) delete rec[key]; return -n; }
    if (has) return 0; // déjà payée aujourd'hui
    const used = Object.keys(rec).reduce((s, x) => s + val(rec[x]), 0);
    const give = Math.max(0, Math.min(Math.round(val(xp)), MISSION_XP_CAP - used));
    rec[key] = give;
    Object.keys(g.mxp).sort().slice(0, -14).forEach((x) => delete g.mxp[x]);
    return give;
  }
  // « Un peu » et « à moitié » : 25 % puis 50 % de l'XP, notées à part ; l'objectif fait verse ensuite seulement le reste.
  const PART_XP = [0, 0.25, 0.5];
  const partPaid = (g, day, key) => { const r = plain(g) && plain(g.mxp) && plain(g.mxp[day]) ? g.mxp[day]['part:' + key] : 0; return typeof r === 'number' && isFinite(r) && r > 0 ? r : 0; };
  function partXp(g, day, key, xp, grade) {
    const back = missionXp(g, day, 'part:' + key, 0, false);
    return back + (PART_XP[grade] ? missionXp(g, day, 'part:' + key, Math.round((xp || 0) * PART_XP[grade]), true) : 0);
  }
  /* ---------- Objectifs précis : statistique nourrie, premier pas, avancement mesurable ---------- */
  const STATS = { vigueur: 'Vigueur', force: 'Force', vitalite: 'Vitalité', esprit: 'Esprit', calme: 'Calme', lien: 'Lien' };
  const VAR_STAT = {
    mvpa: 'vigueur', steps: 'vigueur', sitting: 'vigueur', rhr: 'vigueur', vo2max: 'vigueur',
    strength: 'force', grip: 'force',
    fv: 'vitalite', wg: 'vitalite', nuts: 'vitalite', fish: 'vitalite', meat: 'vitalite', ssb: 'vitalite', upf: 'vitalite', alcohol: 'vitalite', smoke: 'vitalite', cannabis: 'vitalite',
    weight: 'vitalite', waist: 'vitalite', sbp: 'vitalite', ldl: 'vitalite', hba1c: 'vitalite', glucose: 'vitalite', tg: 'vitalite',
    sleep: 'esprit', insomnia: 'esprit',
    stress: 'calme', meditation: 'calme', nature: 'calme', phq: 'calme', ls: 'calme', optimism: 'calme', purpose: 'calme',
    social: 'lien', lonely: 'lien'
  };
  const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const varOf = (item) => {
    const i = item || {}, v = i.type === 'lever' ? (i.q || {}).lever : i.type === 'mission' ? (i.m || {}).varId : (i.q || {}).varId;
    return own(VAR_STAT, v) ? v : null;
  };
  const textOf = (item) => String((item && (item.label || (item.q && (item.q.title || item.q.text)) || (item.m && item.m.title))) || '');
  // Statistique du personnage nourrie par un objectif : variable, sinon mots du titre, sinon domaine
  function statOf(item) {
    const v = varOf(item);
    if (v) return VAR_STAT[v];
    const s = textOf(item).toLowerCase(), dom = item && item.q && item.q.dom;
    if (/renforcement|squat|pompe|gainage|muscu/.test(s)) return 'force';
    if (/proche|\bami|appel|famille|quelqu'un/.test(s)) return 'lien';
    if (/méditat|respir|nature|stress|gratitude|bien passées|dehors/.test(s)) return 'calme';
    if (/sommeil|au lit|coucher|écran|\blire\b|apprendre|étudier/.test(s)) return 'esprit';
    if (/march|\bpas\b|activité|escalier|vélo|courir|nage|debout/.test(s)) return 'vigueur';
    return { move: 'vigueur', sleep: 'esprit', mind: 'calme' }[dom] || 'vitalite';
  }
  const STEP_BY_VAR = {
    steps: '10 min de marche après le repas du soir ≈ 1 100 pas.',
    mvpa: 'Enfile tes chaussures et marche d\'un bon pas pendant les 5 premières minutes.',
    sitting: 'Lève-toi maintenant et va remplir un verre d\'eau.',
    rhr: 'Choisis ton trajet et mets tes chaussures près de la porte.',
    vo2max: 'Choisis ton trajet et mets tes chaussures près de la porte.',
    strength: 'Fais une première série de squats à côté d\'une chaise.',
    grip: 'Porte tes sacs toi-même au prochain trajet.',
    fv: 'Ajoute un fruit ou un légume à ton prochain repas.',
    wg: 'Choisis le pain complet ou les flocons d\'avoine au prochain repas.',
    nuts: 'Mets un petit bol de noix bien en vue.',
    fish: 'Note le repas de poisson dans ta liste de courses.',
    meat: 'Choisis maintenant le plat sans viande rouge de ce soir.',
    ssb: 'Remplis une gourde d\'eau et garde-la près de toi.',
    upf: 'Sors un ingrédient frais pour ton prochain repas.',
    alcohol: 'Mets une boisson sans alcool au frais pour ce soir.',
    smoke: 'Range cigarettes et briquet hors de ta vue pour la prochaine heure.',
    cannabis: 'Prévois une activité pour le moment habituel de ce soir.',
    weight: 'Après le prochain repas, sors marcher avant de t\'asseoir.',
    waist: 'Après le prochain repas, sors marcher avant de t\'asseoir.',
    sbp: 'Laisse la salière dans l\'armoire avant de passer à table.',
    ldl: 'Ajoute des légumineuses ou des légumes à ta prochaine assiette.',
    hba1c: 'Après le prochain repas, sors marcher avant de t\'asseoir.',
    glucose: 'Après le prochain repas, sors marcher avant de t\'asseoir.',
    tg: 'Après le prochain repas, sors marcher avant de t\'asseoir.',
    sleep: 'Mets une alarme « au lit » 30 minutes avant l\'heure visée.',
    insomnia: 'Branche ton téléphone hors de la chambre ce soir.',
    stress: 'Assieds-toi et prends trois respirations lentes.',
    meditation: 'Assieds-toi et prends trois respirations lentes.',
    nature: 'Repère le coin de verdure le plus proche et vas-y à pied.',
    social: 'Choisis une personne et écris-lui un mot simple.',
    lonely: 'Choisis une personne et écris-lui un mot simple.',
    phq: 'Note une première bonne chose de ta journée.',
    ls: 'Note une première bonne chose de ta journée.',
    optimism: 'Note une première bonne chose de ta journée.',
    purpose: 'Note une première bonne chose de ta journée.'
  };
  const STEP_BY_STAT = {
    vigueur: 'Commence par 5 minutes de marche.',
    force: 'Fais une première série de squats à côté d\'une chaise.',
    vitalite: 'Prépare maintenant ce qu\'il te faut pour le prochain repas.',
    esprit: 'Choisis l\'heure à laquelle tu t\'y mets aujourd\'hui.',
    calme: 'Assieds-toi et prends trois respirations lentes.',
    lien: 'Choisis une personne et écris-lui un mot simple.'
  };
  const firstStep = (item) => {
    if (/mesur\w* (ma|ta) tension/i.test(textOf(item))) return 'Sors le tensiomètre et pose-le sur la table.';
    const v = varOf(item);
    return v ? STEP_BY_VAR[v] : STEP_BY_STAT[statOf(item)];
  };
  const toNum = (s) => Number(String(s).replace(/[\s\u00a0\u202f]/g, '').replace(',', '.'));
  // Donnée du bilan qui fait avancer un objectif : { metric: 'steps'|'sleep'|'active', target, unit } ou null
  function autoMetric(item) {
    if (!item) return null;
    const out = (metric, target) => (target > 0 && isFinite(target) ? { metric, target, unit: { steps: 'pas', sleep: 'h', active: 'min' }[metric] } : null);
    if (item.type === 'mission') {
      const m = item.m || {};
      if (m.unit === 'pas' && (!m.varId || m.varId === 'steps')) return out('steps', Number(m.amount));
      if (m.unit === 'h' && m.varId === 'sleep') return out('sleep', Number(m.amount));
      if (m.unit === 'min' && m.varId === 'mvpa') return out('active', Number(m.amount));
      return null;
    }
    const q = item.q || {}, s = item.type === 'lever' ? String(q.text || '') : String(q.title || '');
    const steps = /(\d[\d \u00a0\u202f]*) ?pas\b/i.exec(s), min = /(\d+) ?min/i.exec(s);
    if (item.type === 'lever') {
      if (q.lever === 'steps' && steps) return out('steps', toNum(steps[1]));
      if (q.lever === 'mvpa' && min) return out('active', Number(min[1]));
      return null;
    }
    if (q.kind === 'count') return q.unit === 'pas' ? out('steps', Number(q.target)) : null;
    if (steps) return out('steps', toNum(steps[1]));
    if (q.dom === 'move' && min && /^march/i.test(s)) return out('active', Number(min[1]));
    return null;
  }
  // Avancement affichable : { cur, target, unit, metric?, auto? } ou null (objectif à cocher simplement)
  function progressOf(item, ci, count) {
    const a = autoMetric(item);
    if (a) {
      const v = ci && typeof ci[a.metric] === 'number' && isFinite(ci[a.metric]) ? ci[a.metric] : null;
      return { metric: a.metric, target: a.target, unit: a.unit, cur: v, auto: !!(ci && (ci.auto || []).includes(a.metric)) };
    }
    const q = item && item.type === 'quest' ? item.q : null;
    if (q && q.kind === 'count' && q.target > 1) return { metric: null, target: q.target, unit: q.unit || '', cur: Number(count) || 0, auto: false };
    return null;
  }
  // Objectifs à valider d'office : cible atteinte, pas encore faits, ni déjà validés ni annulés aujourd'hui
  const autoDue = (items, ci, blocked) => (items || []).filter((i) => {
    if (!i || i.done || (Array.isArray(blocked) && blocked.includes(i.key))) return false;
    const p = progressOf(i, ci);
    return !!(p && p.metric && p.cur != null && p.cur >= p.target);
  });
  // Mémoire du jour : un objectif validé d'office ou annulé à la main n'est plus jamais recoché automatiquement ce jour-là
  function blockAuto(g, day, key) {
    if (!g.autoSeen || typeof g.autoSeen !== 'object') g.autoSeen = {};
    const l = Array.isArray(g.autoSeen[day]) ? g.autoSeen[day] : (g.autoSeen[day] = []);
    if (!l.includes(key)) l.push(key);
    Object.keys(g.autoSeen).sort().slice(0, -3).forEach((k) => delete g.autoSeen[k]);
  }
  LS.habitsLogic = { STATS, statOf, firstStep, autoMetric, progressOf, autoDue, blockAuto, missionXp, partXp, partPaid, MISSION_XP_CAP, dk, weekKey, hash, comboMult, perfectRun, keyStreak, pickChallenges, weekMetrics, challengeState, POOL, REWARD };

  if (!APP.slot) return; // contexte de test sans interface

  /* ---------- Interface ---------- */
  const { esc, store } = APP;
  const w = (k, fr) => APP.word(k, fr);
  // Pluriel : on garde le pluriel français tant que l'univers ne change pas le mot
  const wp = (k, fr, frPl) => { const x = APP.word(k, fr); return x === fr ? frPl : x; };
  const fmtMult = (m) => String(m).replace('.', LS.i18n && LS.i18n.lang === 'en' ? '.' : ',');
  const G = (prof) => {
    const g = prof.game || (prof.game = {});
    if (!plain(g.days)) g.days = {}; const td = APP.todayKey(); if (g.days[td] != null && !Array.isArray(g.days[td])) delete g.days[td]; // journée abîmée : recochable
    if (!g.perfect) g.perfect = {}; if (!g.bonus) g.bonus = {}; if (!g.weeks) g.weeks = {};
    return g;
  };
  const LEVER_XP = 15;
  const lvKey = (q) => 'lv:' + (q.lever === '_' ? '_' + (String(q.id).split(':')[2] || '0') : q.lever);
  function leverDone(prof, q, day) {
    const k = day || APP.todayKey(), ci = prof.checkins[k];
    return (((prof.game || {}).days || {})[k] || []).includes(lvKey(q)) || !!(ci && (ci.quests || []).includes(q.id));
  }
  // Habitudes du jour : leviers principaux + quêtes perso prévues aujourd'hui
  // `at` (facultatif) : un autre jour, par exemple hier pour un toucher du widget
  function todayItems(prof, at) {
    const now = at ? new Date(at) : new Date(), day = at ? dk(now) : APP.todayKey(), g = G(prof), items = [];
    // Un plan actif qui couvre une variable remplace le levier du jour de cette variable (mission p:<var>)
    let covered = new Set();
    try { const pl = LS.Plan && prof && prof.game ? LS.Plan.planOf(prof) : null; if (pl && pl.steps) covered = new Set(Object.keys(pl.steps)); } catch (e) { covered = new Set(); }
    APP.dailyQuests(prof, APP.ctxFor(prof).lev, at ? now : undefined).forEach((q) => {
      if (covered.has(q.lever)) return;
      items.push({ type: 'lever', key: lvKey(q), q, label: q.text, xp: LEVER_XP, done: leverDone(prof, q, day), streak: keyStreak(g.days, lvKey(q), now) });
    });
    (prof.quests || []).filter((q) => APP.qDue(q, now)).forEach((q) => {
      items.push({ type: 'quest', key: 'q:' + q.id, q, label: q.title, xp: q.xp || 15, done: APP.qDone(q, now), streak: APP.qStreak(q) });
    });
    // Missions du jour (missions.js) : clé 'm:' + id, cochées dans game.days comme les leviers
    let ms = [];
    try { ms = APP.missions && APP.missions.today ? APP.missions.today(prof, now) : []; } catch (e) { ms = []; console.error('habits missions', e); }
    const doneToday = Array.isArray(g.days[day]) ? g.days[day] : [];
    ms.forEach((m) => {
      items.push({ type: 'mission', key: m.key, m, label: m.label, xp: m.xp, done: doneToday.includes(m.key), streak: keyStreak(g.days, m.key, now) });
    });
    return items;
  }
  const comboInfo = (prof, items) => {
    const g = G(prof), today = new Date(), run = perfectRun(g.perfect, today), allDone = items.length > 0 && items.every((i) => i.done);
    const n = run + (allDone ? 1 : 0);
    return { run, allDone, n, mult: comboMult(allDone ? n : run + 1), current: comboMult(n) };
  };
  // Journée parfaite : bonus de combo accordé une seule fois, retiré si on annule
  function settleCombo(prof) {
    const g = G(prof), k = APP.todayKey(), items = todayItems(prof), all = items.length > 0 && items.every((i) => i.done);
    if (all && !g.perfect[k]) {
      const m = comboMult(perfectRun(g.perfect, new Date()) + 1), bonus = Math.round(items.reduce((s, i) => s + i.xp, 0) * (m - 1));
      g.perfect[k] = 1; g.bonus[k] = bonus;
      if (bonus > 0) APP.addXP(prof, bonus, 'Combo ×' + fmtMult(m));
      APP.award(prof, 'perfect_day');
      if (APP.rewards && APP.rewards.sync) APP.rewards.sync(prof);
    } else if (!all && g.perfect[k]) {
      const b = g.bonus[k] || 0; delete g.perfect[k]; delete g.bonus[k];
      if (b > 0) APP.addXP(prof, -b);
      if (APP.rewards && APP.rewards.sync) APP.rewards.sync(prof);
    }
  }
  // Bascule d'une habitude « levier » (partagée avec la liste « Défis du jour » de l'onglet Quêtes)
  // `day` (facultatif) : jour du geste, sinon aujourd'hui
  function toggleDaily(prof, q, el, auto, day) {
    const g = G(prof), k = day || APP.todayKey(), key = lvKey(q), xp = LEVER_XP - partPaid(g, k, key), list = Array.isArray(g.days[k]) ? g.days[k] : (g.days[k] = []), ci = prof.checkins[k];
    if (leverDone(prof, q, k)) {
      blockAuto(g, k, key);
      g.days[k] = list.filter((x) => x !== key);
      if (ci && ci.quests) ci.quests = ci.quests.filter((x) => x !== q.id);
      if (APP.rewards && APP.rewards.action) APP.rewards.action(prof, k, key, 0, false);
      APP.addXP(prof, -xp);
    } else {
      list.push(key);
      APP.addXP(prof, xp, w('habit', 'Habitude'));
      APP.burst(el);
      if (APP.rewards && APP.rewards.action) APP.rewards.action(prof, k, key, LEVER_XP, true);
      APP.emit('habit-done', { prof, id: key, day: k, auto: !!auto });
      APP.emit('quest-done', { prof, quest: { id: q.id, daily: true } });
    }
    settleCombo(prof); checkWeekly(prof); APP.checkBadges(prof);
  }
  // Bascule d'une mission du jour (objectif issu des leviers ou mission perso)
  function toggleMission(prof, m, el, auto, day) {
    const g = G(prof), k = day || APP.todayKey(), list = Array.isArray(g.days[k]) ? g.days[k] : (g.days[k] = []);
    if (list.includes(m.key)) {
      blockAuto(g, k, m.key);
      g.days[k] = list.filter((x) => x !== m.key);
      const back = missionXp(g, k, m.key, 0, false);
      if (APP.rewards && APP.rewards.action) APP.rewards.action(prof, k, m.key, 0, false);
      if (back) APP.addXP(prof, back);
    } else {
      list.push(m.key);
      const got = missionXp(g, k, m.key, m.xp - partPaid(g, k, m.key), true);
      if (got > 0) APP.addXP(prof, got, w('quest', 'Mission') + ' · ' + (LS.i18n && LS.i18n.t ? LS.i18n.t(m.title) : m.title));
      APP.burst(el);
      if (APP.rewards && APP.rewards.action) APP.rewards.action(prof, k, m.key, m.xp, true);
      APP.emit('habit-done', { prof, id: m.key, day: k, auto: !!auto });
      APP.emit('quest-done', { prof, quest: { id: m.key, mission: true } });
    }
    settleCombo(prof); checkWeekly(prof); APP.checkBadges(prof);
  }
  function toggleQuest(prof, q, el, auto, day) {
    const now = day ? new Date(day + 'T12:00:00') : new Date(), k = day || APP.todayKey(), xp = (q.xp || 15) - partPaid(G(prof), k, 'q:' + q.id); q.log = q.log || {};
    if (APP.qDone(q, now)) {
      blockAuto(G(prof), k, 'q:' + q.id);
      delete q.log[k];
      if (APP.rewards && APP.rewards.action) APP.rewards.action(prof, k, 'q:' + q.id, 0, false);
      APP.addXP(prof, -xp);
    } else {
      q.log[k] = APP.qTarget(q);
      APP.addXP(prof, xp, w('quest', 'Quête') + ' · ' + (LS.i18n && LS.i18n.t ? LS.i18n.t(q.title) : q.title)); APP.burst(el);
      q.best = Math.max(q.best || 0, APP.qStreak(q));
      if (APP.rewards && APP.rewards.action) APP.rewards.action(prof, k, 'q:' + q.id, q.xp || 15, true);
      APP.emit('habit-done', { prof, id: 'q:' + q.id, day: k, auto: !!auto });
      APP.emit('quest-done', { prof, quest: q });
    }
    settleCombo(prof); checkWeekly(prof); APP.checkBadges(prof);
  }

  // Défis hebdomadaires : récompense versée une seule fois par défi et par semaine
  function checkWeekly(prof) {
    const g = G(prof), st = challengeState(prof), rec = g.weeks[st.wk] || (g.weeks[st.wk] = { claimed: {} });
    let got = false;
    if (!rec.claimed) rec.claimed = {};
    st.list.forEach((c) => {
      if (c.raw >= c.target && !rec.claimed[c.id]) { got = true; rec.claimed[c.id] = 1; APP.addXP(prof, c.xp, w('challenge', 'Défi') + ' · ' + challengeText(c)); }
    });
    Object.keys(g.weeks).sort().slice(0, -8).forEach((k) => delete g.weeks[k]);
    return got;
  }
  function challengeText(c) {
    const n = c.target, h = w('habit', 'habitude'), q = w('quest', 'quête');
    switch (c.id) {
      case 'habits': return n + ' ' + wp('habit', 'habitude', 'habitudes') + ' ' + (h === 'habitude' ? 'validées' : 'faites');
      case 'perfect': return n + ' ' + (n > 1 ? wp('perfect_day', 'journée parfaite', 'journées parfaites') : w('perfect_day', 'journée parfaite'));
      case 'active': return n + ' jours actifs';
      case 'checkin': return n + ' check-ins';
      case 'quests': return n + ' ' + (n > 1 ? wp('quest', 'quête', 'quêtes') : q) + ' perso accomplies';
      default: return n + ' ' + w('xp', 'XP') + ' gagnés';
    }
  }
  function weeklyHtml(prof) {
    const st = challengeState(prof), done = st.list.filter((c) => c.raw >= c.target).length;
    const wkEnd = addDays(new Date(st.wk + 'T12:00:00'), 6);
    return `<div class="tile gm-weekly span-2 c6 w12"><div class="tile-head"><h2>${esc(wp('challenge', 'Défi', 'Défis'))} de la semaine</h2><span class="label">${done} / ${st.list.length} · jusqu'au ${esc(wkEnd.toLocaleDateString(APP.LOC, { day: 'numeric', month: 'short' }))}</span></div>
      <ul class="gm-wk">${st.list.map((c) => { const ok = c.raw >= c.target; return `<li class="gm-wk-i ${ok ? 'ok' : ''}"><div class="row between"><span>${esc(challengeText(c))}</span><span class="chip ${ok ? 'good' : ''}">+${c.xp} ${esc(w('xp', 'XP'))}</span></div><div class="meter accent" role="progressbar" aria-valuemin="0" aria-valuemax="${c.target}" aria-valuenow="${c.cur}"><i style="width:${(c.cur / c.target) * 100}%"></i></div><span class="xs muted mono">${c.cur} / ${c.target}${ok ? ' · terminé' : ''}</span></li>`; }).join('')}</ul>
      <p class="xs muted">Nouveaux défis chaque lundi, selon ta semaine et ton profil.</p></div>`;
  }

  /* ---------- Validation d'office depuis le bilan du jour (Health Connect ou saisie) ---------- */
  const toggleItem = (prof, it, el, auto, day) => (it.type === 'lever' ? toggleDaily(prof, it.q, el, auto, day) : it.type === 'mission' ? toggleMission(prof, it.m, el, auto, day) : toggleQuest(prof, it.q, el, auto, day));
  const hhmm = (at) => { const d = new Date(at); return isNaN(d) ? '' : String(d.getHours()).padStart(2, '0') + ' h ' + String(d.getMinutes()).padStart(2, '0'); };
  const sourceText = (prof, p) => {
    if (!p || !p.metric || p.cur == null) return '';
    if (!p.auto) return 'Saisie du jour';
    const at = (((prof.game || {}).health) || {}).at;
    return 'Health Connect' + (at ? ', ' + hhmm(at) : '');
  };
  function autoValidate(prof) {
    if (!prof || prof.example) return [];
    const k = APP.todayKey(), ci = (prof.checkins || {})[k];
    if (!ci) return [];
    const done = [];
    autoDue(todayItems(prof), ci, ((G(prof).autoSeen) || {})[k]).forEach((it) => {
      blockAuto(G(prof), k, it.key);
      toggleItem(prof, it, null, true);
      done.push(it);
    });
    if (done.length) {
      store.save();
      const src = sourceText(prof, progressOf(done[0], ci));
      if (APP.toast) APP.toast(`<span><span class="xp-pop">Objectif atteint</span> <span data-notr>${esc(done.map((i) => i.label).join(' · '))}</span> · <span>${esc(src)}</span></span>`, true);
      redrawToday(prof);
    }
    return done;
  }
  function redrawToday(prof) {
    if (typeof document === 'undefined' || !document.querySelectorAll) return;
    document.querySelectorAll('[data-slot="habits-today"]').forEach((el) => drawToday(el, prof));
  }

  /* ---------- Emplacement « habits-today » (écran Maintenant) ---------- */
  const STAT_ICONS = {
    vigueur: '<path d="M13 2 5 14h6l-1 8 9-13h-6z"/>',
    force: '<path d="M3 9v6M6 6v12M6 12h12M18 6v12M21 9v6"/>',
    vitalite: '<path d="M5 19C5 9 11 4 20 4c0 10-6 15-15 15zM5 19l8-8"/>',
    esprit: '<path d="M20 15A8 8 0 0 1 9 4a8 8 0 1 0 11 11z"/>',
    calme: '<path d="M3 9c3-3 6 3 9 0s6-3 9 0M3 16c3-3 6 3 9 0s6-3 9 0"/>',
    lien: '<path d="M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z"/>'
  };
  const statChip = (st) => `<span class="td-stat" data-stat="${st}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${STAT_ICONS[st]}</svg><span>${STATS[st]}</span></span>`;
  const num = (x) => Number(x).toLocaleString(APP.LOC || 'fr-FR', { maximumFractionDigits: 1 });
  function progressHtml(prof, it) {
    const k = APP.todayKey(), p = progressOf(it, (prof.checkins || {})[k], it.type === 'quest' ? (it.q.log || {})[k] : 0);
    if (!p) return '';
    const cur = p.cur == null ? (it.done ? p.target : 0) : p.cur, pct = Math.min(100, Math.round((cur / p.target) * 100));
    const text = (p.cur == null && p.metric ? '—' : num(cur)) + ' / ' + num(p.target) + (p.unit ? ' ' + p.unit : '');
    const src = sourceText(prof, p);
    return `<div class="td-prog"><div class="meter accent" role="progressbar" aria-label="Avancement" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-valuetext="${esc(text)}"><i style="width:${pct}%"></i></div>
      <span class="td-num">${esc(text)}</span>${src ? `<span class="td-src">${esc(src)}</span>` : ''}</div>`;
  }
  // Sans donnée automatique : connexion Health Connect sur Android, saisie rapide sur le Web
  function dataHtml(prof, items) {
    if (!items.some((i) => autoMetric(i))) return '';
    let nat = false;
    try { nat = !!(APP.isNative && APP.isNative()); } catch (e) { nat = false; }
    if (nat && (((prof.game || {}).health) || {}).on) return '';
    return nat
      ? '<p class="td-data"><button type="button" class="btn sm" data-td-connect>Connecter Health Connect</button><span class="xs muted">Tes pas, ton sommeil et tes minutes actives avanceront tout seuls.</span></p>'
      : '<p class="td-data"><button type="button" class="btn sm" data-td-entry>Saisir mes pas et mon sommeil</button><span class="xs muted">La saisie du jour fait avancer les objectifs.</span></p>';
  }
  let focusKey = null;
  function drawToday(el, prof) {
    let items;
    try { items = todayItems(prof); } catch (e) { items = []; console.error('habits', e); }
    if (!items.length) { el.innerHTML = ''; return; }
    const n = items.filter((i) => i.done).length, cb = comboInfo(prof, items), pct = Math.round((n / items.length) * 100);
    el.innerHTML = `<section class="tile gm-today" aria-label="${esc(wp('habit', 'Habitude', 'Habitudes'))} du jour">
      <div class="tile-head"><h2>${esc(wp('habit', 'Habitude', 'Habitudes'))} du jour</h2><span class="label">${n} / ${items.length}</span></div>
      <ul class="td-list">${items.map((i, idx) => `<li class="td-item ${i.done ? 'done' : ''}">
        <button type="button" class="gm-hb ${i.done ? 'done' : ''}" data-hb="${idx}" data-k="${esc(i.key)}" aria-pressed="${i.done}">
          <span class="gm-chk" aria-hidden="true">${i.done ? APP.icon('check') : ''}</span><span class="gm-lab">${esc(i.label)}</span></button>
        <div class="td-body">${progressHtml(prof, i)}
          <div class="td-meta">${statChip(statOf(i))}<span class="gm-xp">+${i.xp} ${esc(w('xp', 'XP'))}</span>${i.streak ? `<span class="gm-st">${esc(w('streak', 'Série'))} ${i.streak} j</span>` : ''}</div>
          ${i.done ? '' : `<p class="td-first"><b>Premier pas</b> <span>${esc(firstStep(i))}</span></p>`}</div></li>`).join('')}</ul>
      ${dataHtml(prof, items)}
      <div class="gm-foot"><div class="meter accent" role="progressbar" aria-label="Progression du jour" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>
        <span class="chip ${cb.allDone ? 'accent' : ''} gm-combo">Combo ×${fmtMult(cb.mult)}${cb.run ? ' · ' + cb.run + ' ' + (cb.run > 1 ? wp('perfect_day', 'journée parfaite', 'journées parfaites') : w('perfect_day', 'journée parfaite')) : ''}</span>
        ${APP.missions ? '<button type="button" class="btn ghost ms-link" data-ms-link>Mes missions</button>' : ''}</div>
    </section>`;
    const ml = el.querySelector('[data-ms-link]'); if (ml) ml.addEventListener('click', () => APP.missions.open(prof));
    const cx = el.querySelector('[data-td-connect]'); if (cx) cx.addEventListener('click', async () => { cx.disabled = true; try { if (APP.healthConnect) await APP.healthConnect(prof); } catch (e) { console.warn('health', e); } drawToday(el, prof); });
    const en = el.querySelector('[data-td-entry]'); if (en) en.addEventListener('click', () => {
      location.hash = '#quests';
      setTimeout(() => { const f = document.getElementById('checkin'); if (!f) return; f.scrollIntoView({ block: 'start' }); const x = f.querySelector('input'); if (x) x.focus({ preventScroll: true }); }, 250);
    });
    if (focusKey) { const b = el.querySelector('[data-k="' + focusKey.replace(/"/g, '') + '"]'); if (b) { b.focus({ preventScroll: true }); if (focusKey === lastPop) b.classList.add('pop'); } focusKey = null; }
    el.querySelectorAll('[data-hb]').forEach((b) => b.addEventListener('click', () => {
      const it = items[+b.dataset.hb]; if (!it) return;
      toggleItem(prof, it, b);
      lastPop = it.done ? null : it.key; focusKey = it.key;
      store.save(); drawToday(el, prof);
    }));
  }
  let lastPop = null;
  APP.slot('habits-today', drawToday);

  /* ---------- Niveau / rang : événement level-up ---------- */
  APP.on('xp', ({ prof, n }) => {
    if (!prof) return;
    const g = G(prof), after = APP.levelOf(prof.xp), before = g.lvl != null ? g.lvl : APP.levelOf(Math.max(0, prof.xp - (n || 0)));
    g.lvl = after;
    if (after > before) {
      APP.emit('level-up', { prof, level: after });
      if (APP.rankIdx(after) > APP.rankIdx(before)) setTimeout(() => APP.toast(`<span class="xp-pop">${esc(w('rank', 'Rang'))}</span> · ${esc(APP.titleOf(after))}`, true), 1500);
    }
  });
  APP.on('checkin', ({ prof }) => { try { checkWeekly(prof); } catch (e) { console.error('habits', e); } });
  // Saisie du jour ou nouvelle mission : une cible déjà atteinte se valide (différé : la saisie finit d'abord)
  ['checkin', 'missions'].forEach((ev) => APP.on(ev, (d) => setTimeout(() => { try { autoValidate((d && d.prof) || APP.active()); } catch (e) { console.error('habits auto', e); } }, 0)));

  Object.assign(APP, { leverDone, toggleDaily, toggleMission, checkWeekly, weeklyHtml, challengeState, todayItems, toggleItem, autoValidate });
})();
