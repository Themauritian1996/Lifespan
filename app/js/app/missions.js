/* Lifespan — objectifs du jour issus des leviers (missions). Voir docs/CONTRATS-PROFIL-OBJECTIFS-IA.md (section B).
   Données : prof.game.missions = { v: 1, custom: [...], hidden: [...] } — créé à la demande, jamais d'erreur sur un ancien profil.
   Jours de la semaine : 0 = lundi … 6 = dimanche (même convention que les quêtes, APP.dowOf).
   Une proposition acceptée garde son identifiant 'g:' + varId ; tant que l'utilisateur ne la modifie pas (auto: true),
   sa quantité suit le palier du jour vers la cible. */
(function () {
  const LS = window.LS = window.LS || {}, APP = LS.app = LS.app || {};

  /* ---------- Logique pure (testée dans tests/missions.test.mjs) ---------- */
  const own = (o, k) => o != null && typeof o === 'object' && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const num = (x) => (typeof x === 'number' && isFinite(x) ? x : null);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const ALL = [0, 1, 2, 3, 4, 5, 6];
  const MAX_TITLE = 80, MAX_UNIT = 20, XP_MIN = 5, XP_MAX = 50, XP_DEF = 15, MAX_CUSTOM = 40, MAX_HIDDEN = 100, MAX_PROPOSALS = 6;
  const ID_RE = /^[gma]:[A-Za-z0-9_-]{1,40}$/;
  const VAR_RE = /^[a-z][a-z0-9_]{0,29}$/;
  const FROM = ['user', 'app', 'ai'];
  const lang = () => (LS.i18n && LS.i18n.lang === 'en' ? 'en' : 'fr');
  // Nombre lisible (virgule en français), sans zéros inutiles
  const fmt = (x) => { const s = String(Math.round(x * 100) / 100); return lang() === 'fr' ? s.replace('.', ',') : s; };
  const r5 = (x) => Math.round(x / 5) * 5;
  // n jours répartis sur la semaine (0 = lundi)
  function spread(n) {
    n = clamp(Math.round(n) || 0, 1, 7);
    if (n >= 7) return ALL.slice();
    const out = [];
    for (let i = 0; i < n; i++) { const d = Math.round((i * 7) / n); if (!out.includes(d)) out.push(d); }
    return out;
  }
  const dow = (d) => (new Date(d).getDay() + 6) % 7;
  const validVar = (id) => typeof id === 'string' && VAR_RE.test(id) && (!LS.VAR || own(LS.VAR, id)) && id !== '__proto__' && id !== 'constructor' && id !== 'prototype';

  // Progression douce : 60 % du chemin la première semaine, +10 % par semaine, cible atteinte en 4 semaines.
  function rampOf(goal, now) {
    const c = goal && typeof goal.created === 'string' ? Date.parse(goal.created) : NaN;
    const weeks = isFinite(c) ? Math.max(0, Math.floor((new Date(now || Date.now()) - c) / (7 * 864e5))) : 0;
    return Math.min(1, 0.6 + 0.1 * weeks);
  }
  const palier = (cur, tgt, ramp) => (cur == null ? tgt : cur + (tgt - cur) * ramp);

  // Gabarits : (valeur actuelle, cible, rampe, valeurs du profil) → { title, amount, unit, days, xp } ou null
  const T = {
    mvpa: (c, t, r) => { const n = clamp(r5(palier(c, t, r) / 7), 10, 120); return { title: n + ' min d\'activité aujourd\'hui', amount: n, unit: 'min', xp: 20 }; },
    steps: (c, t, r) => { const n = clamp(Math.round(palier(c, t, r) / 500) * 500, 2000, 20000); return { title: n + ' pas aujourd\'hui', amount: n, unit: 'pas', xp: 15 }; },
    strength: (c, t, r) => { const p = Math.max(20, palier(c, t, r)), s = clamp(Math.round(p / 30), 1, 4), n = clamp(r5(p / s), 10, 90); return { title: 'Renforcement musculaire : ' + n + ' min', amount: n, unit: 'min', days: spread(s), xp: 20 }; },
    sitting: (c, t, r) => { const red = c == null ? 2 : Math.max(0, c - palier(c, t, r)), n = clamp(Math.round(1 + red / 2), 2, 8); return { title: n + ' pauses debout de 10 min', amount: n, unit: 'pauses', xp: 15 }; },
    sleep: (c, t, r) => { const h = clamp(Math.round(palier(c, t, r) * 4) / 4, 6, 9.5); return { title: 'Au lit à temps pour ' + fmt(h) + ' h de sommeil', amount: h, unit: 'h', xp: 15 }; },
    insomnia: () => ({ title: 'Écrans éteints 30 min avant le coucher', amount: 30, unit: 'min', xp: 10 }),
    fv: (c, t, r) => { const n = clamp(Math.round(palier(c, t, r)), 1, 10); return { title: n + ' portions de fruits et légumes aujourd\'hui', amount: n, unit: 'portions', xp: 15 }; },
    wg: (c, t, r) => { const n = clamp(Math.round(palier(c, t, r)), 1, 6); return { title: n + ' portions de céréales complètes aujourd\'hui', amount: n, unit: 'portions', xp: 10 }; },
    nuts: (c, t, r) => ({ title: 'Une poignée de noix', amount: null, unit: null, days: spread(palier(c, t, r)), xp: 10 }),
    fish: (c, t, r) => ({ title: 'Un repas avec du poisson', amount: null, unit: null, days: spread(clamp(palier(c, t, r), 1, 4)), xp: 10 }),
    meat: (c, t, r) => ({ title: 'Journée sans viande rouge', amount: null, unit: null, days: spread(7 - Math.round(palier(c, t, r))), xp: 10 }),
    ssb: (c, t, r) => { const n = Math.max(0, Math.round(palier(c, t, r) / 7)); return n ? { title: 'Au plus ' + n + ' boisson' + (n > 1 ? 's sucrées' : ' sucrée') + ' aujourd\'hui', amount: n, unit: 'verres', xp: 10 } : { title: 'Zéro boisson sucrée aujourd\'hui', amount: null, unit: null, xp: 10 }; },
    upf: (c, t) => { const n = c != null && c - t > 20 ? 2 : 1; return { title: n > 1 ? n + ' repas faits maison aujourd\'hui' : 'Un repas fait maison aujourd\'hui', amount: n > 1 ? n : null, unit: n > 1 ? 'repas' : null, xp: 10 }; },
    alcohol: (c, t, r) => { const drink = clamp(Math.ceil(palier(c, t, r) / 2), 0, 6); return { title: 'Journée sans alcool', amount: null, unit: null, days: spread(7 - drink), xp: 15 }; },
    smoke: (c, t, r, v) => {
      if (c !== 'current' || t !== 'former') return null;
      const cpd = clamp(num(v.cpd) || 10, 1, 60), n = r >= 1 ? 0 : Math.round(cpd * (1 - r));
      return n > 0 ? { title: 'Au plus ' + n + ' cigarette' + (n > 1 ? 's' : '') + ' aujourd\'hui', amount: n, unit: 'cigarettes', xp: 25 } : { title: 'Journée sans tabac', amount: null, unit: null, xp: 25 };
    },
    cannabis: () => ({ title: 'Journée sans cannabis', amount: null, unit: null, xp: 20 }),
    weight: () => ({ title: 'Marche de 20 min après un repas', amount: 20, unit: 'min', xp: 15 }),
    waist: () => ({ title: 'Marche de 20 min après un repas', amount: 20, unit: 'min', xp: 15 }),
    sbp: () => ({ title: 'Repas sans sel ajouté', amount: null, unit: null, xp: 10 }),
    ldl: () => ({ title: 'Un repas riche en fibres', amount: null, unit: null, xp: 10 }),
    hba1c: () => ({ title: 'Marche de 10 min après le repas', amount: 10, unit: 'min', xp: 10 }),
    glucose: () => ({ title: 'Marche de 10 min après le repas', amount: 10, unit: 'min', xp: 10 }),
    tg: () => ({ title: 'Marche de 10 min après le repas', amount: 10, unit: 'min', xp: 10 }),
    rhr: () => ({ title: '20 min d\'effort qui essouffle', amount: 20, unit: 'min', days: spread(3), xp: 20 }),
    vo2max: () => ({ title: '20 min d\'effort qui essouffle', amount: 20, unit: 'min', days: spread(3), xp: 20 }),
    grip: () => ({ title: 'Exercices de force des mains et des bras', amount: 10, unit: 'min', days: spread(3), xp: 15 }),
    stress: () => ({ title: '10 min de respiration ou de méditation', amount: 10, unit: 'min', xp: 10 }),
    meditation: (c, t, r) => { const n = clamp(r5(palier(c, t, r) / 7), 5, 60); return { title: n + ' min de méditation aujourd\'hui', amount: n, unit: 'min', xp: 10 }; },
    nature: (c, t, r) => { const n = clamp(r5(palier(c, t, r) / 7), 10, 120); return { title: n + ' min dans la nature aujourd\'hui', amount: n, unit: 'min', xp: 10 }; },
    social: () => ({ title: 'Prendre des nouvelles d\'un proche', amount: null, unit: null, days: spread(3), xp: 10 }),
    lonely: () => ({ title: 'Prendre des nouvelles d\'un proche', amount: null, unit: null, days: spread(3), xp: 10 }),
    phq: () => ({ title: 'Noter 3 choses qui se sont bien passées', amount: 3, unit: 'choses', xp: 10 }),
    ls: () => ({ title: 'Noter 3 choses qui se sont bien passées', amount: 3, unit: 'choses', xp: 10 }),
    optimism: () => ({ title: 'Noter 3 choses qui se sont bien passées', amount: 3, unit: 'choses', xp: 10 }),
    purpose: () => ({ title: 'Noter 3 choses qui se sont bien passées', amount: 3, unit: 'choses', xp: 10 })
  };
  const valOk = (x) => num(x) != null || (typeof x === 'string' && x.length < 40);

  // Plan guidé (LS.Plan, plan.js) : ses missions 'p:' + varId remplacent les propositions 'g:' de la même variable
  function planIn(prof) {
    if (!LS.Plan || !prof || typeof prof !== 'object' || !prof.game || typeof prof.game !== 'object') return null;
    try { return LS.Plan.planOf(prof); } catch (e) { return null; }
  }
  function planVars(prof) {
    const p = planIn(prof);
    return new Set(p ? Object.keys(p.steps) : []);
  }
  function planToday(prof, d) {
    const p = planIn(prof);
    if (!p) return [];
    let ms = [];
    try { ms = LS.Plan.today(p, prof, d) || []; } catch (e) { ms = []; }
    return ms.filter((m) => m && typeof m.id === 'string' && /^p:[a-z][a-z0-9_]{0,29}$/.test(m.id) && typeof m.title === 'string').map((m) => {
      const xp = clamp(Math.round(num(m.xp) || XP_DEF), XP_MIN, XP_MAX);
      return { id: m.id, title: m.title.slice(0, MAX_TITLE), varId: m.varId || null, amount: num(m.amount), unit: typeof m.unit === 'string' ? m.unit : null, days: Array.isArray(m.days) ? m.days.slice() : ALL.slice(), xp, from: 'plan', mini: typeof m.mini === 'string' ? m.mini : null, focus: !!m.focus };
    });
  }

  // Propositions de l'app : objectifs fixés d'abord, puis les meilleurs leviers (jusqu'à 6). opts.all : inclut acceptées et masquées.
  function propose(prof, lev, now, opts) {
    const out = [];
    if (!prof || typeof prof !== 'object') return out;
    const values = prof.values && typeof prof.values === 'object' ? prof.values : {};
    const goal = prof.goal && typeof prof.goal === 'object' ? prof.goal : null;
    const targets = goal && goal.targets && typeof goal.targets === 'object' ? goal.targets : {};
    const excluded = Array.isArray(prof.excluded) ? prof.excluded.filter((x) => typeof x === 'string') : [];
    const ms = read(prof), taken = new Set(ms.custom.map((m) => m.id)), hidden = new Set(ms.hidden);
    const seen = planVars(prof);
    const push = (id, cur, tgt, ramp, src) => {
      if (seen.has(id) || !validVar(id) || !own(T, id) || excluded.includes(id) || !valOk(tgt)) return;
      seen.add(id);
      let s = null;
      try { s = T[id](valOk(cur) ? cur : null, tgt, ramp, values); } catch (e) { s = null; }
      if (!s) return;
      const p = { id: 'g:' + id, varId: id, title: s.title, amount: s.amount == null ? null : s.amount, unit: s.unit || null, days: s.days || ALL.slice(), xp: s.xp || XP_DEF, from: 'app', src, target: tgt };
      if (!opts || !opts.all) { if (taken.has(p.id) || hidden.has(p.id)) return; }
      out.push(p);
    };
    const r = rampOf(goal, now);
    Object.keys(targets).forEach((id) => { if (own(targets, id)) push(id, values[id], targets[id], r, 'goal'); });
    const list = lev && Array.isArray(lev.list) ? lev.list : [];
    for (const l of list) {
      if (out.length >= MAX_PROPOSALS) break;
      if (l && typeof l.id === 'string') push(l.id, own(values, l.id) ? values[l.id] : l.from, l.to, 0.6, 'lever');
    }
    return out.slice(0, opts && opts.all ? 50 : MAX_PROPOSALS);
  }

  // Validation d'une mission (titre ≤ 80, XP 5–50, jours 0–6). Renvoie une copie propre ou null.
  function validate(m) {
    if (!m || typeof m !== 'object' || Array.isArray(m)) return null;
    const g = (k) => (own(m, k) ? m[k] : undefined);
    let title = g('title');
    if (typeof title !== 'string') return null;
    title = title.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!title || title.length > MAX_TITLE) return null;
    let amount = g('amount');
    if (amount === undefined || amount === null || amount === '') amount = null;
    else { amount = typeof amount === 'string' ? Number(amount.replace(',', '.')) : amount; if (num(amount) == null || amount < 0 || amount > 100000) return null; amount = Math.round(amount * 100) / 100; }
    let unit = g('unit');
    if (unit === undefined || unit === null || unit === '') unit = null;
    else { if (typeof unit !== 'string') return null; unit = unit.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim(); if (unit.length > MAX_UNIT) return null; if (!unit) unit = null; }
    let days = g('days');
    if (days === undefined || days === null) days = ALL.slice();
    else {
      if (!Array.isArray(days) || !days.length || days.length > 7) return null;
      if (!days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) return null;
      days = Array.from(new Set(days)).sort((a, b) => a - b);
    }
    let xp = g('xp');
    if (xp === undefined || xp === null) xp = XP_DEF;
    if (num(xp) == null) return null;
    xp = Math.round(xp);
    if (xp < XP_MIN || xp > XP_MAX) return null;
    let varId = g('varId');
    if (varId === undefined || varId === null || varId === '') varId = null;
    else if (!validVar(varId)) return null;
    const from = FROM.includes(g('from')) ? g('from') : 'user';
    let id = g('id');
    if (typeof id !== 'string' || !ID_RE.test(id)) id = null;
    if (id && id.startsWith('g:') && !validVar(id.slice(2))) id = null;
    if (!id) id = (from === 'ai' ? 'a:' : 'm:') + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    const out = { id, title, varId, amount, unit, days, xp, from };
    if (g('auto') === true && from === 'app' && id.startsWith('g:')) out.auto = true;
    return out;
  }

  // Lecture tolérante (sans écrire) : ancien profil, valeurs bizarres → structure vide propre
  function read(prof) {
    const g = prof && typeof prof === 'object' && prof.game && typeof prof.game === 'object' ? prof.game : null;
    const raw = g && g.missions && typeof g.missions === 'object' && !Array.isArray(g.missions) ? g.missions : {};
    const ids = new Set(), custom = [];
    (Array.isArray(raw.custom) ? raw.custom : []).forEach((m) => { const c = validate(m); if (c && !ids.has(c.id) && custom.length < MAX_CUSTOM) { ids.add(c.id); custom.push(c); } });
    const hidden = Array.from(new Set((Array.isArray(raw.hidden) ? raw.hidden : []).filter((x) => typeof x === 'string' && ID_RE.test(x)))).slice(-MAX_HIDDEN);
    return { v: 1, custom, hidden };
  }
  // Écriture : crée prof.game.missions au besoin (structure normalisée)
  function store(prof) {
    if (!prof.game || typeof prof.game !== 'object' || Array.isArray(prof.game)) prof.game = {};
    const ms = read(prof);
    prof.game.missions = ms;
    return ms;
  }

  function add(prof, m) {
    if (!prof || typeof prof !== 'object') return null;
    const c = validate(m);
    if (!c) return null;
    const ms = store(prof), i = ms.custom.findIndex((x) => x.id === c.id);
    if (i >= 0) ms.custom[i] = c;
    else { if (ms.custom.length >= MAX_CUSTOM) return null; ms.custom.push(c); }
    ms.hidden = ms.hidden.filter((x) => x !== c.id);
    return Object.assign({}, c, { days: c.days.slice() });
  }
  function remove(prof, id) {
    if (!prof || typeof prof !== 'object' || typeof id !== 'string') return false;
    const ms = store(prof), n = ms.custom.length;
    ms.custom = ms.custom.filter((x) => x.id !== id);
    return ms.custom.length < n;
  }
  function hide(prof, id) {
    if (!prof || typeof prof !== 'object' || typeof id !== 'string' || !ID_RE.test(id)) return false;
    const ms = store(prof);
    if (!ms.hidden.includes(id)) ms.hidden.push(id);
    if (ms.hidden.length > MAX_HIDDEN) ms.hidden = ms.hidden.slice(-MAX_HIDDEN);
    return true;
  }
  function unhideAll(prof) { if (!prof || typeof prof !== 'object') return; store(prof).hidden = []; }
  const list = (prof) => read(prof).custom;

  // Texte affiché : le titre, plus « · quantité unité » si le titre ne contient pas déjà la quantité
  function labelOf(m) {
    if (m.amount == null) return m.title;
    const a = fmt(m.amount);
    if (new RegExp('(^|[^0-9,.])' + a.replace(/[.,]/g, '[.,]') + '([^0-9]|$)').test(m.title)) return m.title;
    return m.title + ' · ' + a + (m.unit ? ' ' + m.unit : '');
  }

  // Missions du jour : missions enregistrées prévues ce jour-là ; les propositions acceptées non modifiées suivent le palier
  function today(prof, lev, now) {
    const d = now ? new Date(now) : new Date();
    if (isNaN(d)) return [];
    const ms = read(prof), day = dow(d);
    const excluded = prof && Array.isArray(prof.excluded) ? prof.excluded.filter((x) => typeof x === 'string') : [];
    let fresh = null;
    const plan = planToday(prof, d), pv = planVars(prof);
    return ms.custom.filter((m) => !((m.varId && excluded.includes(m.varId)) || (m.id.startsWith('g:') && excluded.includes(m.id.slice(2))) || (m.id.startsWith('g:') && pv.has(m.id.slice(2))))).map((m) => {
      if (m.auto && m.varId) {
        if (!fresh) { fresh = {}; propose(prof, lev, d, { all: true }).forEach((p) => { fresh[p.id] = p; }); }
        const p = fresh[m.id];
        if (p) m = Object.assign({}, m, { title: p.title, amount: p.amount, unit: p.unit, days: p.days });
      }
      return m;
    }).filter((m) => m.days.includes(day)).concat(plan).map((m) => Object.assign({}, m, { key: 'm:' + m.id, label: labelOf(m) }));
  }

  LS.missionsLogic = { planToday, propose, validate, read, store, add, remove, hide, unhideAll, list, today, labelOf, rampOf, spread, dow, TEMPLATES: T, XP_MIN, XP_MAX, MAX_TITLE };

  if (!APP.slot) return; // contexte de test sans interface

  /* ---------- Interface ---------- */
  const esc = (s) => APP.esc(s);
  const w = (k, fr) => APP.word(k, fr);
  const wp = (k, fr, frPl) => { const x = APP.word(k, fr); return x === fr ? frPl : x; };
  const levOf = (prof) => { try { return APP.ctxFor(prof).lev; } catch (e) { return { list: [] }; } };
  const DOWS = () => (APP.DOW || ['L', 'M', 'M', 'J', 'V', 'S', 'D']);
  const DOW_L = () => (APP.DOW_LONG || ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']);
  const EN_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const daysText = (days) => (days.length === 7 ? 'Chaque jour' : days.map((d) => (lang() === 'en' ? EN_DAYS : DOW_L())[d]).join(', '));
  const changed = (prof) => { try { APP.store.save(); } catch (e) { console.error('missions', e); } APP.emit('missions', { prof }); };

  const api = {
    propose: (prof) => { try { return propose(prof, levOf(prof), new Date()); } catch (e) { console.error('missions', e); return []; } },
    add: (prof, m) => { const r = add(prof, m); if (r) changed(prof); return r; },
    list: (prof) => list(prof),
    today: (prof, now) => { try { return today(prof, levOf(prof), now); } catch (e) { console.error('missions', e); return []; } },
    remove: (prof, id) => { const r = remove(prof, id); if (r) changed(prof); return r; },
    hide: (prof, id) => { const r = hide(prof, id); if (r) changed(prof); return r; },
    open: (prof) => openMissions(prof)
  };
  APP.missions = api;

  // Feuille « Mes missions » : propositions, missions enregistrées, création
  function openMissions(prof) {
    prof = prof || (APP.active && APP.active());
    if (!prof) return;
    let confirmDel = null;
    const draw = () => {
      const props = api.propose(prof), mine = list(prof), nHidden = read(prof).hidden.length;
      const qw = wp('quest', 'Quête', 'Quêtes');
      const body = `<div class="ms-sheet">
        <p class="small muted">Des objectifs du jour concrets, tirés de tes objectifs et de tes leviers. Ils s'ajoutent à ta liste du jour, sur l'écran Maintenant.</p>
        <section class="ms-sec" aria-labelledby="ms-h-prop"><h3 id="ms-h-prop" class="ms-h">Propositions de l'app</h3>
          ${props.length ? `<ul class="ms-list">${props.map((p) => `<li class="ms-item ms-prop"><div class="ms-txt"><b>${esc(labelOf(p))}</b><span class="xs muted"><span>${esc(p.src === 'goal' ? 'D\'après ton objectif' : 'D\'après tes leviers')}</span> · <span>${esc(daysText(p.days))}</span> · <span>+${p.xp} ${esc(w('xp', 'XP'))}</span></span></div>
            <div class="ms-acts"><button type="button" class="btn primary sm" data-ms-accept="${esc(p.id)}" aria-label="${esc('Accepter : ' + labelOf(p))}">Accepter</button><button type="button" class="btn sm" data-ms-edit-prop="${esc(p.id)}" aria-label="${esc('Modifier : ' + labelOf(p))}">Modifier</button><button type="button" class="btn sm ghost" data-ms-hide="${esc(p.id)}" aria-label="${esc('Masquer : ' + labelOf(p))}">Masquer</button></div></li>`).join('')}</ul>`
            : `<p class="small muted">Aucune proposition pour l'instant. Fixe un objectif dans Simuler (ou avec le bouton « Objectif » d'un levier) pour en recevoir.</p>`}
          ${nHidden ? `<button type="button" class="btn sm ghost" data-ms-unhide>Réafficher les propositions masquées (${nHidden})</button>` : ''}
        </section>
        <section class="ms-sec" aria-labelledby="ms-h-mine"><h3 id="ms-h-mine" class="ms-h">Mes missions</h3>
          ${mine.length ? `<ul class="ms-list">${mine.map((m) => `<li class="ms-item"><div class="ms-txt"><b>${esc(labelOf(m))}</b><span class="xs muted"><span>${esc(daysText(m.days))}</span> · <span>+${m.xp} ${esc(w('xp', 'XP'))}</span>${m.from === 'app' ? ' · <span>proposée par l\'app</span>' : m.from === 'ai' ? ' · <span>proposée par l\'IA</span>' : ''}</span></div>
            <div class="ms-acts"><button type="button" class="btn sm" data-ms-edit="${esc(m.id)}" aria-label="${esc('Modifier : ' + m.title)}">Modifier</button>${confirmDel === m.id ? `<button type="button" class="btn sm danger" data-ms-del-yes="${esc(m.id)}">Confirmer la suppression</button>` : `<button type="button" class="btn sm ghost" data-ms-del="${esc(m.id)}" aria-label="${esc('Supprimer : ' + m.title)}">Supprimer</button>`}</div></li>`).join('')}</ul>`
            : `<p class="small muted">Tu n'as pas encore de mission. Accepte une proposition ou crée la tienne.</p>`}
        </section>
        <div class="sheet-foot"><span class="xs muted">${esc(qw)} perso : onglet ${esc(qw)}</span><button type="button" class="btn primary" data-ms-new>${APP.icon('plus')} Nouvelle mission</button></div></div>`;
      const back = APP.sheet('Mes missions', body);
      back.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b || !back.contains(b)) return;
        const d = b.dataset;
        if (d.msAccept) { const p = props.find((x) => x.id === d.msAccept); if (p && api.add(prof, Object.assign({}, p, { auto: true }))) APP.toast('Mission acceptée'); confirmDel = null; draw(); refocus('[data-ms-new]'); }
        else if (d.msEditProp) { const p = props.find((x) => x.id === d.msEditProp); if (p) form(prof, p, true); }
        else if (d.msHide) { api.hide(prof, d.msHide); confirmDel = null; draw(); refocus('[data-ms-new]'); }
        else if (d.msUnhide != null) { unhideAll(prof); changed(prof); draw(); }
        else if (d.msEdit) { const m = list(prof).find((x) => x.id === d.msEdit); if (m) form(prof, m, false); }
        else if (d.msDel) { confirmDel = d.msDel; draw(); refocus('[data-ms-del-yes]'); }
        else if (d.msDelYes) { api.remove(prof, d.msDelYes); confirmDel = null; APP.toast('Mission supprimée'); draw(); refocus('[data-ms-new]'); }
        else if (d.msNew != null) form(prof, null, false);
      });
    };
    const refocus = (sel) => { const x = document.querySelector('#sheet ' + sel); if (x) x.focus({ preventScroll: true }); };
    draw();
  }

  // Formulaire de création / modification (une proposition modifiée devient une mission « app » fixe)
  function form(prof, m, fromProp) {
    const isNew = !m || fromProp;
    const d = m ? { id: m.id, title: m.title, amount: m.amount, unit: m.unit || '', days: m.days.slice(), xp: m.xp, varId: m.varId || null, from: m.from || 'user' }
      : { id: null, title: '', amount: null, unit: '', days: ALL.slice(), xp: XP_DEF, varId: null, from: 'user' };
    let lastAmt = d.amount == null ? '' : fmt(d.amount);
    const body = `<form class="ms-form" novalidate>
      <div class="form-grid">
        <div class="field" style="grid-column:1/-1"><label for="ms-title">Intitulé</label><input type="text" id="ms-title" maxlength="${MAX_TITLE}" required value="${esc(d.title)}" placeholder="Ex. Boire un grand verre d'eau au réveil" aria-describedby="ms-err"></div>
        <div class="field"><label for="ms-amount">Quantité (facultatif)</label><input type="number" inputmode="decimal" id="ms-amount" min="0" max="100000" step="any" value="${d.amount == null ? '' : esc(d.amount)}"></div>
        <div class="field"><label for="ms-unit">Unité (facultatif)</label><input type="text" id="ms-unit" maxlength="${MAX_UNIT}" value="${esc(d.unit)}" placeholder="min, pas, verres…"></div>
      </div>
      <fieldset class="ms-fs"><legend class="lab">Jours</legend><div class="days ms-days" role="group" aria-label="Jours de la semaine">${DOWS().map((x, i) => `<button type="button" data-day="${i}" aria-pressed="${d.days.includes(i)}" aria-label="${esc(DOW_L()[i])}">${esc(x)}</button>`).join('')}</div>
        <div class="row ms-quick"><button type="button" class="btn sm ghost" data-days-all>Chaque jour</button><button type="button" class="btn sm ghost" data-days-week>En semaine</button></div></fieldset>
      <div class="field ms-xp"><label for="ms-xp"><span>Récompense en ${esc(w('xp', 'XP'))} :</span> <output id="ms-xp-out" for="ms-xp">${d.xp}</output></label><input type="range" id="ms-xp" min="${XP_MIN}" max="${XP_MAX}" step="5" value="${d.xp}"></div>
      <p id="ms-err" class="small ms-err" role="alert" aria-live="assertive"></p>
      <div class="sheet-foot"><button class="btn" type="button" data-ms-back>Retour</button><button class="btn primary" type="submit">${fromProp ? 'Accepter cette version' : isNew ? 'Créer la mission' : 'Enregistrer'}</button></div>
    </form>`;
    const back = APP.sheet(isNew && !fromProp ? 'Nouvelle mission' : 'Modifier la mission', body);
    const $ = (s) => back.querySelector(s);
    const setDays = (arr) => { d.days = arr.slice(); back.querySelectorAll('[data-day]').forEach((b) => b.setAttribute('aria-pressed', String(d.days.includes(+b.dataset.day)))); };
    $('#ms-xp').addEventListener('input', (e) => { $('#ms-xp-out').textContent = e.target.value; });
    // Le titre suit la quantité s'il la contenait (« 45 min d'activité » → « 30 min d'activité »)
    $('#ms-amount').addEventListener('input', (e) => {
      const v = e.target.value.trim(), t = $('#ms-title');
      if (lastAmt && v && t.value.includes(lastAmt)) t.value = t.value.replace(lastAmt, fmt(Number(v)));
      if (v) lastAmt = fmt(Number(v));
    });
    back.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || !back.contains(b)) return;
      if (b.dataset.day != null) { const i = +b.dataset.day; setDays(d.days.includes(i) ? d.days.filter((x) => x !== i) : d.days.concat(i).sort((a, c) => a - c)); }
      else if (b.dataset.daysAll != null) setDays(ALL);
      else if (b.dataset.daysWeek != null) setDays([0, 1, 2, 3, 4]);
      else if (b.dataset.msBack != null) openMissions(prof);
    });
    $('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const err = $('#ms-err'), title = $('#ms-title').value.trim(), amt = $('#ms-amount').value.trim();
      if (!title) { err.textContent = 'Donne un intitulé à ta mission.'; $('#ms-title').focus(); return; }
      if (!d.days.length) { err.textContent = 'Choisis au moins un jour.'; back.querySelector('[data-day]').focus(); return; }
      const r = api.add(prof, { id: d.id, title, amount: amt === '' ? null : Number(amt), unit: $('#ms-unit').value, days: d.days, xp: Number($('#ms-xp').value), varId: d.varId, from: d.from });
      if (!r) { err.textContent = 'Vérifie la quantité (nombre positif) et l\'intitulé (80 caractères au plus).'; return; }
      APP.toast(fromProp ? 'Mission acceptée' : isNew ? 'Mission créée' : 'Mission enregistrée');
      openMissions(prof);
    });
    return back;
  }

  /* Bouton « Mes missions » dans l'onglet Quêtes (emplacement missions-actions) */
  APP.slot('missions-actions', (el, prof) => {
    const n = prof ? list(prof).length : 0;
    el.innerHTML = `<button type="button" class="btn sm ms-open" data-ms-open>${APP.icon('check')}<span>Mes missions</span>${n ? `<span class="ms-badge" aria-label="${n} missions">${n}</span>` : ''}</button>`;
    el.firstChild.addEventListener('click', () => openMissions(prof));
  });
  // Rafraîchit la carte du jour après un changement (création, suppression…) sans toucher au reste
  APP.on('missions', ({ prof }) => {
    document.querySelectorAll('[data-slot="habits-today"],[data-slot="missions-actions"]').forEach((el) => (APP.slots[el.dataset.slot] || []).forEach((fn) => { try { fn(el, prof); } catch (e) { console.error('missions', e); } }));
  });
})();
