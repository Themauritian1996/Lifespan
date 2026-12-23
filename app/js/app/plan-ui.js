/* Lifespan — écrans du plan guidé et du bilan du dimanche (P2).
   Contrat : docs/CONTRATS-GAMIFICATION-PLAN.md (section P1/P2).
   Partie pure : LS.planUI (testable sous Node sans DOM).
   Interface : emplacements plan-card, plan-review, plan-actions et feuille plein écran en étapes. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  const own = (o, k) => o != null && typeof o === 'object' && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const plain = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
  const num = (x) => (typeof x === 'number' && isFinite(x) ? x : null);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const DAY = 864e5;
  const lang = () => (LS.i18n && LS.i18n.lang === 'en' ? 'en' : 'fr');
  const fmtNum = (x, d = 1) => {
    if (num(x) == null) return '0';
    const f = Math.pow(10, d);
    const s = String(Math.round(x * f) / f);
    return lang() === 'fr' ? s.replace('.', ',') : s;
  };
  const dk = (d) => {
    const x = new Date(d);
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  };
  const noon = (d) => { const x = new Date(d); x.setHours(12, 0, 0, 0); return x; };
  const addDays = (d, n) => { const x = noon(d); x.setDate(x.getDate() + n); return x; };
  const parseDay = (s) => (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) ? noon(new Date(s + 'T12:00:00')) : null);

  /* ---------- Métadonnées descriptives (FR, traduites via en-plan.js) ---------- */
  const GOAL_DESC = {
    longevity: 'Agir sur les habitudes qui ajoutent le plus d\'années en bonne santé.',
    energy: 'Retrouver du tonus au quotidien grâce au sommeil, au mouvement et à l\'assiette.',
    weight: 'Alléger durablement, sans régime brutal ni perte excessive.',
    sleep: 'S\'endormir plus sereinement et récupérer vraiment la nuit.',
    stress: 'Apaiser la tension nerveuse avec des pauses simples et régulières.'
  };
  const CAT_DESC = {
    sleep: 'Horaires réguliers et soirée sans écrans',
    nutrition: 'Fruits, légumes, fibres et moins de boissons sucrées',
    activity: 'Marche, mouvement quotidien et renforcement doux',
    alcohol: 'Jours sans alcool et diminution progressive',
    tobacco: 'Réduction par paliers jusqu\'à l\'arrêt',
    stress: 'Respiration, méditation et sorties au vert',
    weight: 'Marche active et progression sûre semaine après semaine'
  };
  const PACE_DESC = {
    gentle: 'Petits paliers très faciles à tenir dans la durée.',
    normal: 'Progression équilibrée, recommandée pour la plupart des profils.',
    bold: 'Paliers plus soutenus, toujours dans les bornes de sécurité.'
  };
  const WEEKS_DESC = {
    4: 'Idéal pour lancer un premier élan en un mois.',
    8: 'Le bon équilibre pour ancrer des habitudes solides.',
    12: 'Transformation en profondeur, étape par étape.'
  };
  const STEP_SHORT = {
    goal: 'But',
    cats: 'Domaines',
    minutes: 'Temps',
    pace: 'Rythme',
    weeks: 'Durée'
  };
  const MOODS = [
    { value: 1, label: 'Épuisé·e' },
    { value: 2, label: 'Fatigué·e' },
    { value: 3, label: 'Correct' },
    { value: 4, label: 'En forme' },
    { value: 5, label: 'Au top' }
  ];
  const WORKED_TAGS = [
    ['routine', 'Moment fixe'],
    ['mini', 'Version 2 minutes'],
    ['motivation', 'Bonne motivation'],
    ['support', 'Entourage aidant']
  ];
  const BLOCKED_TAGS = [
    ['time', 'Manque de temps'],
    ['tired', 'Fatigue'],
    ['unexpected', 'Imprévu'],
    ['hard', 'Objectif trop haut']
  ];
  const DECISION_LABEL = {
    up: 'Accélérer légèrement',
    keep: 'Garder le même rythme',
    down: 'Ralentir un peu',
    repeat: 'Refaire cette semaine'
  };
  const DECISION_EXPLAIN = {
    up: 'Tes objectifs de la semaine prochaine montent d\'un petit cran, sans jamais dépasser les seuils sûrs.',
    keep: 'La progression prévue continue telle quelle : régularité avant tout.',
    down: 'Les paliers suivants sont adoucis pour rester confortables et réalistes.',
    repeat: 'La semaine prochaine reprend les mêmes repères afin de consolider sans pression.'
  };

  /* ---------- Fonctions pures (testées dans tests/plan-ui.test.mjs) ---------- */
  function startsMonday(plan, now) {
    if (!plan || typeof plan.start !== 'string') return false;
    const d = now == null ? new Date() : new Date(now);
    if (isNaN(d)) return false;
    return plan.start > dk(d);
  }

  function fmtStepVal(varId, val, unit, app) {
    if (num(val) == null) return '—';
    if (varId === 'insomnia') {
      return val <= 0.35 ? 'Rarement' : val <= 1.35 ? 'Parfois' : 'Souvent';
    }
    if (varId === 'smoke') {
      return Math.max(0, Math.round(val)) + ' cig/j';
    }
    const v = LS.VAR && own(LS.VAR, varId) ? LS.VAR[varId] : null;
    if (app && typeof app.fmtUnit === 'function' && v && v.kind !== 'select' && v.kind !== 'bool') {
      try { return app.fmtUnit(varId, val, v); } catch (e) { /* repli */ }
    }
    const d = varId === 'sleep' ? 2 : varId === 'weight' || varId === 'sitting' || varId === 'fv' || varId === 'wg' ? 1 : 0;
    const u = unit != null ? unit : (LS.Plan && LS.Plan.unitOf ? LS.Plan.unitOf(varId) : '');
    return fmtNum(val, d) + (u ? ' ' + u : '');
  }

  function timelineOf(plan, app) {
    const P = LS.Plan;
    if (!P) return [];
    const p = P.sanitize(plan);
    if (!p) return [];
    return Object.keys(p.steps).map((varId) => {
      const s = p.steps[varId];
      const cat = P.catOf(varId);
      const catLabel = (cat && P.CAT_LABEL[cat]) || '';
      const v = LS.VAR && own(LS.VAR, varId) ? LS.VAR[varId] : null;
      const label = (v && v.label) || varId;
      const gap = Math.abs(s.to - s.from);
      const maintain = gap < 1e-9;
      const weeks = [];
      for (let w = 0; w < p.weeks; w++) {
        const val = P.targetFor(p, varId, w);
        const ratio = maintain ? 1 : clamp(Math.abs((val == null ? s.from : val) - s.from) / gap, 0, 1);
        weeks.push({
          week: w + 1,
          val,
          text: fmtStepVal(varId, val, s.unit, app),
          pct: Math.round((0.18 + 0.82 * ratio) * 100)
        });
      }
      return {
        varId,
        cat,
        catLabel,
        label,
        from: s.from,
        to: s.to,
        unit: s.unit,
        maintain,
        fromText: fmtStepVal(varId, s.from, s.unit, app),
        toText: fmtStepVal(varId, s.to, s.unit, app),
        weeks
      };
    });
  }

  function firstWeekMissions(plan, prof) {
    const P = LS.Plan;
    if (!P) return [];
    const p = P.sanitize(plan);
    if (!p) return [];
    const mon = parseDay(p.start);
    if (!mon) return [];
    const seen = new Map();
    for (let i = 0; i < 7; i++) {
      const list = P.today(p, prof, addDays(mon, i));
      list.forEach((m) => {
        if (!seen.has(m.id)) {
          const nDays = Array.isArray(m.days) ? m.days.length : 7;
          seen.set(m.id, Object.assign({}, m, {
            daysCount: nDays,
            freqLabel: nDays >= 7 ? 'Chaque jour' : nDays + ' j/sem'
          }));
        }
      });
    }
    return Array.from(seen.values());
  }

  function nextStepOf(plan, now, app) {
    const P = LS.Plan;
    if (!P) return null;
    const p = P.sanitize(plan);
    if (!p) return null;
    if (startsMonday(p, now)) {
      return { kind: 'monday', text: 'Départ officiel lundi : tu peux déjà essayer les missions du jour.' };
    }
    const w = P.weekOf(p, now);
    if (w >= p.weeks - 1) {
      return { kind: 'final', text: 'Dernière semaine du plan : consolide tes habitudes.' };
    }
    const ids = Object.keys(p.steps);
    for (const id of ids) {
      const cur = P.targetFor(p, id, w), nxt = P.targetFor(p, id, w + 1);
      if (cur != null && nxt != null && Math.abs(nxt - cur) > 1e-6) {
        const v = LS.VAR && own(LS.VAR, id) ? LS.VAR[id] : null;
        return {
          kind: 'step',
          varId: id,
          week: w + 2,
          label: (v && (v.short || v.label)) || id,
          fromText: fmtStepVal(id, cur, p.steps[id].unit, app),
          toText: fmtStepVal(id, nxt, p.steps[id].unit, app)
        };
      }
    }
    return { kind: 'keep', text: 'Semaine prochaine : maintien du cap atteint.' };
  }

  function weekBreakdown(prof, plan, wk) {
    const P = LS.Plan;
    if (!P) return { worked: [], blocked: [] };
    const p = P.sanitize(plan), mon = P.weekMonday(wk);
    if (!p || !mon) return { worked: [], blocked: [] };
    const days = prof && plain(prof.game) && plain(prof.game.days) ? prof.game.days : {};
    const byVar = new Map();
    for (let i = 0; i < 7; i++) {
      const d = addDays(mon, i), k = dk(d);
      const checked = Array.isArray(days[k]) ? days[k] : [];
      P.today(p, prof, d).forEach((m) => {
        const rec = byVar.get(m.varId) || { varId: m.varId, cat: m.cat, done: 0, total: 0 };
        rec.total++;
        if (checked.includes('m:' + m.id)) rec.done++;
        byVar.set(m.varId, rec);
      });
    }
    const worked = [], blocked = [];
    byVar.forEach((rec) => {
      if (!rec.total) return;
      const v = LS.VAR && own(LS.VAR, rec.varId) ? LS.VAR[rec.varId] : null;
      const item = {
        varId: rec.varId,
        cat: rec.cat,
        catLabel: (rec.cat && P.CAT_LABEL[rec.cat]) || '',
        label: (v && (v.short || v.label)) || rec.varId,
        done: rec.done,
        total: rec.total,
        rate: Math.round((rec.done / rec.total) * 100) / 100
      };
      if (item.rate >= 0.6) worked.push(item);
      else blocked.push(item);
    });
    return { worked, blocked };
  }

  function answersFromPlan(plan, prof) {
    const P = LS.Plan;
    if (!P) return { goal: 'longevity', cats: ['activity'], minutes: 20, pace: 'normal', weeks: 8 };
    const p = P.sanitize(plan);
    if (!p) return P.answersOf({}, prof);
    return P.answersOf({ goal: p.goal, cats: p.cats, minutes: p.minutes, pace: p.pace, weeks: p.weeks }, prof);
  }

  function currentWeekKey(plan, now) {
    const P = LS.Plan;
    if (!P) return null;
    const d = now == null ? new Date() : new Date(now);
    if (isNaN(d)) return null;
    const p = P.sanitize(plan);
    if (p && startsMonday(p, d)) return P.weekKey(parseDay(p.start));
    return P.weekKey(d);
  }

  LS.planUI = {
    GOAL_DESC, CAT_DESC, PACE_DESC, WEEKS_DESC, STEP_SHORT, MOODS, WORKED_TAGS, BLOCKED_TAGS,
    DECISION_LABEL, DECISION_EXPLAIN,
    startsMonday, fmtStepVal, timelineOf, firstWeekMissions, nextStepOf, weekBreakdown, answersFromPlan, currentWeekKey
  };

  /* ---------- Interface navigateur ---------- */
  const APP = LS.app;
  if (!APP || !APP.slot || !LS.Plan) return;
  const P = LS.Plan;
  const esc = (s) => (APP.esc ? APP.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const trn = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);
  const w = (k, fr) => (APP.word ? APP.word(k, fr) : fr);
  const nowOf = () => {
    if (APP.planNow != null) {
      const d = new Date(APP.planNow);
      if (!isNaN(d)) return d;
    }
    return new Date();
  };
  const reduced = () => { try { return !!(APP.reducedMotion && APP.reducedMotion()); } catch (e) { return true; } };
  const hasPlanAi = () => !!(APP.planAi && typeof APP.planAi.customize === 'function');

  /* ---------- Illustrations SVG simples et adaptées clair/sombre ---------- */
  const ILLUS = {
    hero: '<svg class="plan-hero-svg" viewBox="0 0 88 64" fill="none" aria-hidden="true"><rect x="4" y="10" width="80" height="46" rx="16" fill="var(--accent-soft)"/><path d="M16 44c10-2 14-14 26-14s14 8 26-10" stroke="var(--accent)" stroke-width="3" stroke-linecap="round"/><circle cx="16" cy="44" r="4" fill="var(--surface)" stroke="var(--text)" stroke-width="2"/><circle cx="42" cy="30" r="4" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.2"/><circle cx="68" cy="20" r="5" fill="var(--accent)"/><path d="M65.8 20l1.6 1.6 3.2-3.2" stroke="var(--accent-ink)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    longevity: '<svg class="plan-ill" viewBox="0 0 36 36" fill="none" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="var(--accent-soft)"/><path d="M18 27s-8-4.8-8-10.2A4.6 4.6 0 0 1 18 13.8a4.6 4.6 0 0 1 8 3C26 22.2 18 27 18 27z" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round"/><path d="M14 18h2.2l1.4-2.6 1.8 5 1.4-2.4H23" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    energy: '<svg class="plan-ill" viewBox="0 0 36 36" fill="none" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="var(--warn-soft)"/><path d="M19.5 8L12 19h5.5l-1 9L24 17h-5.5l1-9z" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round"/></svg>',
    weight: '<svg class="plan-ill" viewBox="0 0 36 36" fill="none" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="var(--good-soft)"/><rect x="10" y="11" width="16" height="15" rx="4" stroke="currentColor" stroke-width="1.8"/><path d="M14.5 16.5a3.5 3.5 0 0 1 7 0" stroke="var(--accent)" stroke-width="1.8" stroke-linecap="round"/><path d="M18 16.5l2-2.2" stroke="var(--accent)" stroke-width="1.8" stroke-linecap="round"/></svg>',
    sleep: '<svg class="plan-ill" viewBox="0 0 36 36" fill="none" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="var(--accent-soft)"/><path d="M23.5 21.2A7 7 0 0 1 14.8 12.5a7 7 0 1 0 8.7 8.7z" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round"/><path d="M23 11v3M21.5 12.5h3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    stress: '<svg class="plan-ill" viewBox="0 0 36 36" fill="none" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="var(--good-soft)"/><path d="M18 11c2.8 2.8 4 5.8 4 8.5a4 4 0 0 1-8 0c0-2.7 1.2-5.7 4-8.5z" stroke="var(--accent)" stroke-width="1.9" stroke-linejoin="round"/><path d="M11 23c2.5-.8 4.8-.2 7 1.5 2.2-1.7 4.5-2.3 7-1.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    nutrition: '<svg class="plan-ill" viewBox="0 0 36 36" fill="none" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="var(--good-soft)"/><path d="M18 26c-4.5 0-7-3.2-7-7.4 3.5 0 7 1.6 7 5 0-5 2.6-9.2 7-10.2 0 6-2.5 12.6-7 12.6z" stroke="var(--accent)" stroke-width="1.9" stroke-linejoin="round"/></svg>',
    activity: '<svg class="plan-ill" viewBox="0 0 36 36" fill="none" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="var(--accent-soft)"/><circle cx="20.5" cy="11" r="2.2" stroke="var(--accent)" stroke-width="1.8"/><path d="M13 25l3-6 3 2.5V26M12.5 16.5l3-2.5 3.5 1 2 2.5 2.5.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    alcohol: '<svg class="plan-ill" viewBox="0 0 36 36" fill="none" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="var(--warn-soft)"/><path d="M18 10.5c3.5 4.2 5.5 7.3 5.5 10a5.5 5.5 0 0 1-11 0c0-2.7 2-5.8 5.5-10z" stroke="var(--accent)" stroke-width="1.9" stroke-linejoin="round"/><path d="M15.5 21.5a2.8 2.8 0 0 0 2.5 2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    tobacco: '<svg class="plan-ill" viewBox="0 0 36 36" fill="none" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="var(--bad-soft)"/><path d="M10 18h11a3 3 0 1 0-3-3M10 21.5h14a2.5 2.5 0 1 1-2.5 2.5" stroke="var(--accent)" stroke-width="1.9" stroke-linecap="round"/></svg>',
    gentle: '<svg class="plan-ill" viewBox="0 0 36 36" fill="none" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="var(--good-soft)"/><path d="M10 21c3-3 5.5-3 8 0s5 3 8 0" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"/><circle cx="18" cy="14" r="2.5" stroke="currentColor" stroke-width="1.7"/></svg>',
    normal: '<svg class="plan-ill" viewBox="0 0 36 36" fill="none" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="var(--accent-soft)"/><path d="M11 23h4v-4h4v-4h6" stroke="var(--accent)" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="25" cy="15" r="2.2" fill="var(--accent)"/></svg>',
    bold: '<svg class="plan-ill" viewBox="0 0 36 36" fill="none" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="var(--warn-soft)"/><path d="M10 24l6-9 4 5 6-9" stroke="var(--accent)" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M22 11h4v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    weeks: '<svg class="plan-ill" viewBox="0 0 36 36" fill="none" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="var(--accent-soft)"/><rect x="10.5" y="12" width="15" height="13.5" rx="3" stroke="currentColor" stroke-width="1.7"/><path d="M14 10v3.5M22 10v3.5M10.5 16.5h15" stroke="var(--accent)" stroke-width="1.7" stroke-linecap="round"/></svg>',
    compass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="15.8 8.2 13.8 13.8 8.2 15.8 10.2 10.2 15.8 8.2"/></svg>'
  };

  function moodSvg(v) {
    const mouths = {
      1: '<path d="M13 23.5c1.5-2 4.5-2 6 0" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
      2: '<path d="M13.5 22.8c1.5-1 3.5-1 5 0" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
      3: '<path d="M13.5 22h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
      4: '<path d="M13 21.2c1.5 1.6 4.5 1.6 6 0" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
      5: '<path d="M12.5 20.5c1.8 2.8 5.2 2.8 7 0" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>'
    };
    const eyes = v === 1
      ? '<path d="M11.8 15l2 1.2M13.8 15l-2 1.2M18.2 15l2 1.2M20.2 15l-2 1.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>'
      : '<circle cx="13" cy="15.5" r="1.3" fill="currentColor"/><circle cx="19" cy="15.5" r="1.3" fill="currentColor"/>';
    return `<svg class="plan-mood-svg" viewBox="0 0 32 32" fill="none" aria-hidden="true"><circle cx="16" cy="16" r="12" stroke="currentColor" stroke-width="1.8"/>${eyes}${mouths[v] || mouths[3]}</svg>`;
  }

  function celebrate(el) {
    if (reduced()) return;
    try {
      if (APP.burst && el) { APP.burst(el); return; }
      if (LS.FX && typeof LS.FX.burst === 'function' && typeof window !== 'undefined') {
        const r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null;
        const x = r && r.width ? r.left + r.width / 2 : (window.innerWidth || 360) / 2;
        const y = r && r.height ? r.top + r.height / 2 : 120;
        LS.FX.burst(x, y, { count: 24 });
      }
    } catch (e) { /* effet facultatif */ }
  }

  function saveStore() {
    try { if (APP.store && typeof APP.store.save === 'function') APP.store.save(); } catch (e) { console.error('plan-ui save', e); }
  }

  let syncing = false;
  function refreshPlanSlots(prof, names) {
    if (syncing || typeof document === 'undefined' || !document.querySelectorAll) return;
    syncing = true;
    try {
      const p = prof || (APP.active && APP.active());
      const list = names || ['plan-review', 'plan-card', 'plan-actions', 'habits-today', 'missions-actions'];
      list.forEach((slot) => {
        const fns = (APP.slots && APP.slots[slot]) || [];
        if (!fns.length) return;
        Array.from(document.querySelectorAll(`[data-slot="${slot}"]`)).forEach((el) => {
          fns.forEach((fn) => { try { fn(el, p); } catch (e) { console.error('plan-ui slot ' + slot, e); } });
        });
      });
    } finally {
      syncing = false;
    }
  }

  // P3 : APP.planAi.customize(prof, answers, plan) → promesse { ok, plan } ou { ok:false, error }. Rien n'est enregistré ici :
  // le plan proposé n'est gardé que si la personne clique ensuite sur « Commencer le plan ».
  function invokePlanAi(prof, plan, answers, onUpdated, btn) {
    if (!hasPlanAi()) return;
    if (btn) { btn.disabled = true; if (btn.setAttribute) btn.setAttribute('aria-busy', 'true'); }
    const free = () => { if (btn && btn.isConnected !== false) { btn.disabled = false; if (btn.removeAttribute) btn.removeAttribute('aria-busy'); } };
    let pr;
    try { pr = Promise.resolve(APP.planAi.customize(prof, answers, plan)); } catch (e) { pr = Promise.resolve({ ok: false }); }
    pr.then((res) => {
      free();
      const clean = res && res.ok ? P.sanitize(res.plan) : null;
      if (clean) {
        if (typeof onUpdated === 'function') onUpdated(clean);
        if (APP.toast) APP.toast('Plan personnalisé · vérifie-le puis valide');
      } else if (APP.toast && !(res && res.code === 'declined')) {
        APP.toast(res && typeof res.error === 'string' && res.error ? res.error : "L'IA n'a pas pu personnaliser le plan");
      }
    }).catch(() => { free(); if (APP.toast) APP.toast("L'IA n'a pas pu personnaliser le plan"); });
  }

  /* ---------- Frise semaine par semaine (partagée entre l'aperçu et le détail) ---------- */
  function timelineHTML(plan, curWeek) {
    const rows = timelineOf(plan, APP);
    if (!rows.length) {
      return '<p class="small muted">Tes habitudes choisies sont déjà à un bon niveau : le plan t\'aidera à les maintenir régulièrement.</p>';
    }
    return `<div class="plan-tl-list">${rows.map((r) => `
      <div class="plan-tl-card">
        <div class="plan-tl-head">
          <div class="plan-tl-titles">
            ${r.catLabel ? `<span class="chip">${esc(r.catLabel)}</span>` : ''}
            <strong class="plan-tl-name">${esc(r.label)}</strong>
          </div>
          <div class="plan-from-to">
            <span>${esc(r.fromText)}</span>
            <span class="plan-arrow" aria-hidden="true">→</span>
            <b>${esc(r.toText)}</b>
          </div>
        </div>
        <ol class="plan-weeks-bar" aria-label="${esc(r.label)}">
          ${r.weeks.map((wk, idx) => `
            <li class="plan-wk-col ${curWeek === idx ? 'is-now' : ''} ${curWeek != null && idx < curWeek ? 'is-past' : ''}">
              <span class="plan-wk-track" aria-hidden="true"><i style="height:${wk.pct}%"></i></span>
              <span class="plan-wk-lbl">S${wk.week}</span>
              <span class="plan-wk-val">${esc(wk.text)}</span>
            </li>`).join('')}
        </ol>
      </div>`).join('')}</div>`;
  }

  function gainHTML(plan, prof) {
    const g = P.gain(plan, prof);
    const hasGain = g && (g.dLE >= 0.05 || g.dHALE >= 0.05);
    if (!hasGain) {
      return `<div class="plan-gain-box">
        <div class="plan-gain-main">
          <span class="label">Effet estimé à la fin du plan</span>
          <strong class="plan-gain-zero">Maintien de tes acquis santé</strong>
          <p class="xs muted">Tes valeurs de départ sont déjà proches des repères optimaux sur ces domaines.</p>
        </div>
      </div>`;
    }
    const f1 = (x) => (APP.f1 ? APP.f1(x) : fmtNum(x, 1));
    return `<div class="plan-gain-box">
      <div class="plan-gain-nums">
        <div class="plan-gain-stat">
          <span class="label">Espérance de vie estimée</span>
          <div class="plan-gain-big"><span class="big m">+${esc(f1(g.dLE))}</span><span class="unit">ans</span></div>
        </div>
        ${g.dHALE >= 0.05 ? `<div class="plan-gain-stat">
          <span class="label">En bonne santé</span>
          <div class="plan-gain-big"><span class="big s">+${esc(f1(g.dHALE))}</span><span class="unit">ans</span></div>
        </div>` : ''}
      </div>
      <p class="xs muted">Estimation statistique selon le modèle Lifespan si ces cibles sont maintenues.</p>
    </div>`;
  }

  /* ---------- 1 & 2. Questionnaire en étapes + Aperçu du plan ---------- */
  function openWizard(prof, initAnswers, startAtPreview) {
    prof = prof || (APP.active && APP.active());
    if (!prof || !APP.sheet) return null;
    const qs = P.questions(prof);
    const baseDef = {};
    qs.forEach((q) => { baseDef[q.id] = Array.isArray(q.def) ? q.def.slice() : q.def; });
    const draft = P.answersOf(initAnswers || baseDef, prof);
    let step = startAtPreview ? qs.length : 0;
    let aiPlan = null;

    const back = APP.sheet('Créer mon plan', '<div class="plan-wiz" data-plan-wiz></div>');
    if (back && back.classList) back.classList.add('plan-sheet');
    const rootEl = back.querySelector('[data-plan-wiz]');
    const setTitle = (txt) => {
      const h = back.querySelector('#sheet-title');
      if (h) h.textContent = LS.i18n && LS.i18n.t ? LS.i18n.t(txt) : txt;
    };

    function stepControlHTML(q) {
      if (q.id === 'goal') {
        return `<div class="plan-choice-grid" role="group" aria-label="${esc(q.label)}">
          ${q.options.map((o) => {
            const on = draft.goal === o.value;
            return `<button type="button" class="plan-choice-card ${on ? 'is-on' : ''}" data-w-single="goal" data-val="${esc(o.value)}" aria-pressed="${on}">
              ${ILLUS[o.value] || ILLUS.longevity}
              <span class="plan-choice-txt">
                <b>${esc(o.label)}</b>
                <span class="xs muted">${esc(GOAL_DESC[o.value] || '')}</span>
              </span>
              <span class="plan-radio" aria-hidden="true">${on ? APP.icon('check') : ''}</span>
            </button>`;
          }).join('')}
        </div>`;
      }
      if (q.id === 'cats') {
        const max = q.max || 4;
        return `<p class="small muted">Choisis de 1 à ${max} domaines prioritaires.</p>
        <div class="plan-cat-grid" role="group" aria-label="${esc(q.label)}">
          ${q.options.map((o) => {
            const on = draft.cats.includes(o.value);
            return `<button type="button" class="plan-cat-card ${on ? 'is-on' : ''}" data-w-cat="${esc(o.value)}" aria-pressed="${on}">
              <span class="plan-cat-top">
                ${ILLUS[o.value] || ILLUS.longevity}
                <span class="plan-check-box" aria-hidden="true">${on ? APP.icon('check') : ''}</span>
              </span>
              <b>${esc(o.label)}</b>
              <span class="xs muted">${esc(CAT_DESC[o.value] || '')}</span>
            </button>`;
          }).join('')}
        </div>`;
      }
      if (q.id === 'minutes') {
        const min = q.min || 5, max = q.max || 120;
        return `<p class="small muted">Choisis un repère réaliste même les jours chargés.</p>
        <div class="plan-min-chips" role="group" aria-label="${esc(q.label)}">
          ${q.options.map((o) => {
            const on = Number(draft.minutes) === Number(o.value);
            return `<button type="button" class="plan-pill-btn ${on ? 'is-on' : ''}" data-w-min="${o.value}" aria-pressed="${on}">${esc(o.label)}</button>`;
          }).join('')}
        </div>
        <div class="plan-min-custom">
          <div class="row between">
            <label for="plan-min-range" class="small">Ajuster librement</label>
            <output id="plan-min-out" for="plan-min-range" class="plan-min-badge">${draft.minutes} min / jour</output>
          </div>
          <input type="range" id="plan-min-range" min="${min}" max="${max}" step="5" value="${draft.minutes}">
        </div>`;
      }
      if (q.id === 'pace') {
        return `<div class="plan-choice-grid" role="group" aria-label="${esc(q.label)}">
          ${q.options.map((o) => {
            const on = draft.pace === o.value;
            return `<button type="button" class="plan-choice-card ${on ? 'is-on' : ''}" data-w-single="pace" data-val="${esc(o.value)}" aria-pressed="${on}">
              ${ILLUS[o.value] || ILLUS.normal}
              <span class="plan-choice-txt">
                <b>${esc(o.label)}</b>
                <span class="xs muted">${esc(PACE_DESC[o.value] || '')}</span>
              </span>
              <span class="plan-radio" aria-hidden="true">${on ? APP.icon('check') : ''}</span>
            </button>`;
          }).join('')}
        </div>`;
      }
      return `<div class="plan-choice-grid plan-weeks-choices" role="group" aria-label="${esc(q.label)}">
        ${q.options.map((o) => {
          const on = Number(draft.weeks) === Number(o.value);
          return `<button type="button" class="plan-choice-card ${on ? 'is-on' : ''}" data-w-single="weeks" data-val="${esc(o.value)}" aria-pressed="${on}">
            ${ILLUS.weeks}
            <span class="plan-choice-txt">
              <b>${esc(o.label)}</b>
              <span class="xs muted">${esc(WEEKS_DESC[o.value] || '')}</span>
            </span>
            <span class="plan-radio" aria-hidden="true">${on ? APP.icon('check') : ''}</span>
          </button>`;
        }).join('')}
      </div>`;
    }

    function previewHTML() {
      const now = nowOf();
      const plan = aiPlan || P.build(draft, prof, now);
      const monWait = startsMonday(plan, now);
      const w1 = firstWeekMissions(plan, prof);
      const xpWord = w('xp', 'XP');
      return `<div class="plan-preview">
        <div class="plan-prev-summary">
          <div class="row between">
            <div>
              <span class="label">Ton programme sur mesure</span>
              <h3 class="plan-h3">${esc(P.GOAL_LABEL[plan.goal] || '')}</h3>
            </div>
            ${monWait ? '<span class="chip accent">Commence lundi</span>' : '<span class="chip good">Dès cette semaine</span>'}
          </div>
          <div class="plan-meta-chips">
            <span class="chip">${plan.weeks} semaines</span>
            <span class="chip">${esc(P.PACE_LABEL[plan.pace] || plan.pace)}</span>
            <span class="chip">${plan.minutes} min / jour</span>
            ${plan.from === 'ai' ? '<span class="chip accent">Personnalisé avec l\'IA</span>' : ''}
          </div>
          ${monWait ? '<p class="xs muted">Créé en fin de semaine : la semaine 1 démarre lundi prochain pour te laisser partir sur une semaine complète.</p>' : ''}
        </div>

        ${gainHTML(plan, prof)}

        <section class="plan-sec" aria-labelledby="plan-prev-tl">
          <h3 id="plan-prev-tl" class="plan-sec-h">Progression semaine par semaine</h3>
          ${timelineHTML(plan, null)}
        </section>

        <section class="plan-sec" aria-labelledby="plan-prev-m1">
          <h3 id="plan-prev-m1" class="plan-sec-h">Missions de la 1ʳᵉ semaine</h3>
          ${w1.length ? `<ul class="plan-m1-list">${w1.map((m) => `
            <li class="plan-m1-item">
              <div class="plan-m1-main">
                <b>${esc(m.title)}</b>
                ${m.mini ? `<span class="xs muted"><span>Version 2 min :</span> <span>${esc(m.mini)}</span></span>` : ''}
              </div>
              <div class="plan-m1-tags">
                <span class="chip">${esc(m.freqLabel)}</span>
                <span class="chip accent">+${m.xp} ${esc(xpWord)}</span>
              </div>
            </li>`).join('')}</ul>`
          : '<p class="small muted">Aucune mission nouvelle à ajouter : tes habitudes actuelles couvrent déjà ces repères.</p>'}
        </section>

        <div class="plan-wiz-foot plan-prev-foot">
          <button type="button" class="btn ghost plan-sec-btn" data-wiz-modify>Modifier</button>
          ${hasPlanAi() ? '<button type="button" class="btn ghost plan-sec-btn" data-wiz-ai aria-label="Personnaliser avec l\'IA" title="Personnaliser avec l\'IA"><span class="plan-ai-short" aria-hidden="true">IA</span><span class="plan-ai-full">Personnaliser avec l\'IA</span></button>' : ''}
          <button type="button" class="btn primary plan-main-btn" data-wiz-start>Commencer le plan</button>
        </div>
      </div>`;
    }

    function draw(focusSel) {
      if (step >= qs.length) {
        setTitle('Aperçu de ton plan');
        rootEl.innerHTML = previewHTML();
      } else {
        setTitle('Créer mon plan');
        const q = qs[step];
        const pct = Math.round(((step + 1) / qs.length) * 100);
        rootEl.innerHTML = `<div class="plan-step-wrap">
          <div class="plan-prog-head">
            <div class="row between">
              <span class="label">Étape ${step + 1} sur ${qs.length}</span>
              <span class="xs muted mono">${pct} %</span>
            </div>
            <div class="meter accent plan-prog-bar" role="progressbar" aria-label="Progression du questionnaire" aria-valuemin="1" aria-valuemax="${qs.length}" aria-valuenow="${step + 1}">
              <i style="width:${pct}%"></i>
            </div>
            <div class="plan-step-pills" role="group" aria-label="Étapes du questionnaire">
              ${qs.map((item, idx) => `<button type="button" class="plan-step-pill ${idx === step ? 'is-cur' : ''} ${idx < step ? 'is-done' : ''}" data-wiz-jump="${idx}" aria-current="${idx === step ? 'step' : 'false'}">${idx + 1}. ${esc(STEP_SHORT[item.id] || item.id)}</button>`).join('')}
            </div>
          </div>

          <div class="plan-q-body">
            <h3 class="plan-q-title">${esc(q.label)}</h3>
            ${stepControlHTML(q)}
          </div>

          <p class="small plan-err" data-wiz-err role="alert" aria-live="polite"></p>

          <div class="plan-wiz-foot">
            ${step > 0
              ? '<button type="button" class="btn" data-wiz-prev>Retour</button>'
              : '<button type="button" class="btn ghost" data-close>Annuler</button>'}
            <div class="plan-wiz-foot-r">
              <button type="button" class="btn ghost" data-wiz-skip>Passer</button>
              <button type="button" class="btn primary" data-wiz-next>${step === qs.length - 1 ? 'Voir mon plan' : 'Suivant'}</button>
            </div>
          </div>
        </div>`;
      }
      const sb = back.querySelector('.sheet-body');
      if (sb && !focusSel) sb.scrollTop = 0;
      if (focusSel) {
        if (sb && (focusSel === '[data-wiz-next]' || focusSel === '[data-wiz-start]' || focusSel.startsWith('[data-wiz-jump'))) sb.scrollTop = 0;
        const f = rootEl.querySelector(focusSel);
        if (f && typeof f.focus === 'function') f.focus({ preventScroll: true });
      }
    }

    rootEl.addEventListener('input', (e) => {
      if (e.target && e.target.id === 'plan-min-range') {
        draft.minutes = clamp(Number(e.target.value) || 20, 5, 120);
        aiPlan = null;
        const out = rootEl.querySelector('#plan-min-out');
        if (out) {
          const txt = draft.minutes + ' min / jour';
          out.textContent = LS.i18n && LS.i18n.t ? LS.i18n.t(txt) : txt;
        }
        rootEl.querySelectorAll('[data-w-min]').forEach((b) => {
          const on = Number(b.dataset.wMin) === draft.minutes;
          b.classList.toggle('is-on', on);
          b.setAttribute('aria-pressed', String(on));
        });
      }
    });

    rootEl.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn || !rootEl.contains(btn)) return;
      const d = btn.dataset;

      if (d.wizJump != null) {
        step = clamp(Number(d.wizJump) || 0, 0, qs.length - 1);
        draw('[data-wiz-jump="' + step + '"]');
        return;
      }
      if (d.wSingle) {
        const key = d.wSingle;
        draft[key] = key === 'weeks' ? Number(d.val) : d.val;
        if (key === 'goal' && (!initAnswers || !initAnswers.cats)) {
          const avail = (qs.find((x) => x.id === 'cats') || { options: [] }).options.map((o) => o.value);
          const suggested = (P.GOAL_CATS[draft.goal] || []).filter((c) => avail.includes(c)).slice(0, 3);
          if (suggested.length) draft.cats = suggested;
        }
        aiPlan = null;
        draw(`[data-w-single="${key}"][data-val="${d.val}"]`);
        return;
      }
      if (d.wCat) {
        const cat = d.wCat;
        const max = (qs.find((x) => x.id === 'cats') || {}).max || 4;
        const err = rootEl.querySelector('[data-wiz-err]');
        if (draft.cats.includes(cat)) {
          if (draft.cats.length <= 1) {
            if (err) err.textContent = LS.i18n && LS.i18n.t ? LS.i18n.t('Garde au moins un domaine sélectionné.') : 'Garde au moins un domaine sélectionné.';
            return;
          }
          draft.cats = draft.cats.filter((c) => c !== cat);
        } else {
          if (draft.cats.length >= max) {
            if (err) err.textContent = LS.i18n && LS.i18n.t ? LS.i18n.t('Tu peux choisir 4 domaines au maximum.') : 'Tu peux choisir 4 domaines au maximum.';
            return;
          }
          draft.cats = draft.cats.concat(cat);
        }
        aiPlan = null;
        draw(`[data-w-cat="${cat}"]`);
        return;
      }
      if (d.wMin != null) {
        draft.minutes = Number(d.wMin);
        aiPlan = null;
        draw(`[data-w-min="${d.wMin}"]`);
        return;
      }
      if (d.wizPrev != null) {
        step = Math.max(0, step - 1);
        draw('[data-wiz-next]');
        return;
      }
      if (d.wizSkip != null) {
        const q = qs[step];
        if (q) draft[q.id] = Array.isArray(baseDef[q.id]) ? baseDef[q.id].slice() : baseDef[q.id];
        aiPlan = null;
        step = Math.min(qs.length, step + 1);
        draw(step >= qs.length ? '[data-wiz-start]' : '[data-wiz-next]');
        return;
      }
      if (d.wizNext != null) {
        step = Math.min(qs.length, step + 1);
        draw(step >= qs.length ? '[data-wiz-start]' : '[data-wiz-next]');
        return;
      }
      if (d.wizModify != null) {
        step = 0;
        draw('[data-wiz-next]');
        return;
      }
      if (d.wizAi != null) {
        const curPlan = aiPlan || P.build(draft, prof, nowOf());
        invokePlanAi(prof, curPlan, draft, (updated) => {
          aiPlan = updated;
          if (document.body.contains(back)) draw('[data-wiz-start]');
        }, btn);
        return;
      }
      if (d.wizStart != null) {
        const finalPlan = aiPlan || P.build(draft, prof, nowOf());
        P.save(prof, finalPlan);
        saveStore();
        celebrate(btn);
        if (APP.closeSheet) APP.closeSheet();
        if (APP.toast) APP.toast(startsMonday(finalPlan, nowOf()) ? 'Plan enregistré · départ lundi !' : 'Plan démarré · c\'est parti !');
        refreshPlanSlots(prof);
      }
    });

    draw();
    return back;
  }

  /* ---------- Feuille de détail d'un plan actif ---------- */
  function openPlanDetail(prof) {
    prof = prof || (APP.active && APP.active());
    if (!prof || !APP.sheet) return null;
    const plan = P.planOf(prof);
    if (!plan) return openWizard(prof);
    let confirmStop = false;

    const back = APP.sheet('Mon plan guidé', '<div class="plan-detail" data-plan-detail-box></div>');
    if (back && back.classList) back.classList.add('plan-sheet');
    const box = back.querySelector('[data-plan-detail-box]');

    function draw() {
      const now = nowOf();
      const cur = P.planOf(prof);
      if (!cur) { if (APP.closeSheet) APP.closeSheet(); return; }
      const wkIdx = P.weekOf(cur, now);
      const monWait = startsMonday(cur, now);
      const wkKey = currentWeekKey(cur, now);
      const stats = P.weekStats(prof, cur, wkKey);
      const revCount = Object.keys(cur.reviews || {}).length;
      box.innerHTML = `<div class="plan-preview">
        <div class="plan-prev-summary">
          <div class="row between">
            <div>
              <span class="label">Objectif principal</span>
              <h3 class="plan-h3">${esc(P.GOAL_LABEL[cur.goal] || '')}</h3>
            </div>
            ${monWait ? '<span class="chip accent">Commence lundi</span>' : `<span class="chip accent">Semaine ${wkIdx + 1} / ${cur.weeks}</span>`}
          </div>
          <div class="plan-meta-chips">
            <span class="chip">${cur.weeks} semaines</span>
            <span class="chip">${esc(P.PACE_LABEL[cur.pace] || cur.pace)}</span>
            <span class="chip">${cur.minutes} min / jour</span>
            <span class="chip">${stats.done} / ${stats.total} cette semaine</span>
            ${revCount ? `<span class="chip good">${revCount} bilan${revCount > 1 ? 's' : ''} fait${revCount > 1 ? 's' : ''}</span>` : ''}
          </div>
        </div>

        ${gainHTML(cur, prof)}

        <section class="plan-sec" aria-labelledby="plan-det-tl">
          <h3 id="plan-det-tl" class="plan-sec-h">Frise semaine par semaine</h3>
          ${timelineHTML(cur, monWait ? null : wkIdx)}
        </section>

        ${confirmStop ? `<div class="confirm" role="alert">
          <span>Arrêter ce plan guidé ? Tes coches et ton XP déjà gagnés sont conservés.</span>
          <div class="row">
            <button type="button" class="btn sm danger" data-det-stop-yes>Confirmer l'arrêt</button>
            <button type="button" class="btn sm" data-det-stop-no>Annuler</button>
          </div>
        </div>` : ''}

        <div class="plan-wiz-foot">
          <button type="button" class="btn danger" data-det-stop>Arrêter le plan</button>
          <div class="plan-wiz-foot-r">
            ${hasPlanAi() ? '<button type="button" class="btn" data-det-ai>Personnaliser avec l\'IA</button>' : ''}
            <button type="button" class="btn primary" data-det-edit>Modifier mon plan</button>
          </div>
        </div>
      </div>`;
    }

    box.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn || !box.contains(btn)) return;
      const d = btn.dataset;
      if (d.detEdit != null) {
        openWizard(prof, answersFromPlan(plan, prof), false);
        return;
      }
      if (d.detAi != null) {
        if (APP.closeSheet) APP.closeSheet();
        openWizard(prof, answersFromPlan(plan, prof), true);
        return;
      }
      if (d.detStop != null) {
        confirmStop = true;
        draw();
        const yes = box.querySelector('[data-det-stop-yes]');
        if (yes) { yes.scrollIntoView({ block: 'center', behavior: 'instant' }); yes.focus({ preventScroll: true }); }
        return;
      }
      if (d.detStopNo != null) {
        confirmStop = false;
        draw();
        return;
      }
      if (d.detStopYes != null) {
        P.clear(prof);
        saveStore();
        if (APP.closeSheet) APP.closeSheet();
        if (APP.toast) APP.toast('Plan arrêté');
        refreshPlanSlots(prof);
      }
    });

    draw();
    return back;
  }

  /* ---------- 3. Carte plan (emplacement plan-card de Maintenant) ---------- */
  function togglePlanMission(prof, m, btn) {
    const now = nowOf();
    const dayKey = APP.todayKey ? APP.todayKey(now) : dk(now);
    const mObj = { key: 'm:' + m.id, id: m.id, title: m.title, xp: m.xp };
    if (typeof APP.toggleMission === 'function' && (!APP.planNow)) {
      APP.toggleMission(prof, mObj, btn);
    } else {
      if (!plain(prof.game)) prof.game = {};
      if (!plain(prof.game.days)) prof.game.days = {};
      const list = Array.isArray(prof.game.days[dayKey]) ? prof.game.days[dayKey] : (prof.game.days[dayKey] = []);
      if (list.includes(mObj.key)) {
        prof.game.days[dayKey] = list.filter((x) => x !== mObj.key);
        if (APP.addXP) APP.addXP(prof, -m.xp);
      } else {
        list.push(mObj.key);
        if (APP.addXP) APP.addXP(prof, m.xp, w('quest', 'Mission') + ' · ' + (LS.i18n && LS.i18n.t ? LS.i18n.t(m.title) : m.title));
        celebrate(btn);
        if (APP.emit) APP.emit('habit-done', { prof, id: mObj.key, day: dayKey });
      }
    }
    saveStore();
    refreshPlanSlots(prof, ['plan-card', 'plan-review', 'habits-today']);
  }

  function drawPlanCard(el, prof) {
    if (!el || !prof) { if (el) el.innerHTML = ''; return; }
    const plan = P.planOf(prof);
    if (!plan) {
      el.innerHTML = `<section class="tile plan-card plan-invite" aria-labelledby="plan-inv-h">
        <div class="plan-inv-grid">
          <div class="plan-inv-art">${ILLUS.hero}</div>
          <div class="plan-inv-copy">
            <span class="label">Nouveau · accompagnement progressif</span>
            <h2 id="plan-inv-h">Un plan guidé à ton rythme</h2>
            <p class="small muted">Choisis ton objectif et quelques minutes par jour : Lifespan construit tes paliers semaine après semaine et s'adapte chaque dimanche.</p>
            <div class="plan-meta-chips">
              <span class="chip">4 à 12 semaines</span>
              <span class="chip">Versions 2 minutes</span>
              <span class="chip">Bilan du dimanche</span>
            </div>
          </div>
          <div class="plan-inv-cta">
            <button type="button" class="btn primary" data-plan-create>Créer mon plan</button>
          </div>
        </div>
      </section>`;
      const btn = el.querySelector('[data-plan-create]');
      if (btn) btn.addEventListener('click', () => openWizard(prof));
      return;
    }

    const now = nowOf();
    const monWait = startsMonday(plan, now);
    const wkIdx = P.weekOf(plan, now);
    const wkKey = currentWeekKey(plan, now);
    const stats = P.weekStats(prof, plan, wkKey);
    const pct = Math.round((stats.rate || 0) * 100);
    const ms = P.today(plan, prof, now);
    const dayKey = APP.todayKey ? APP.todayKey(now) : dk(now);
    const doneList = (prof.game && prof.game.days && Array.isArray(prof.game.days[dayKey])) ? prof.game.days[dayKey] : [];
    const next = nextStepOf(plan, now, APP);
    const xpWord = w('xp', 'XP');

    let nextHtml = '';
    if (next) {
      if (next.kind === 'step') {
        nextHtml = `<div class="plan-next">
          <span class="label">Prochaine étape · Semaine ${next.week}</span>
          <span class="small"><b>${esc(next.label)}</b> : <span>${esc(next.fromText)}</span> <span aria-hidden="true">→</span> <b>${esc(next.toText)}</b></span>
        </div>`;
      } else {
        nextHtml = `<div class="plan-next">
          <span class="label">Prochaine étape</span>
          <span class="small">${esc(next.text)}</span>
        </div>`;
      }
    }

    let segs = '';
    for (let i = 0; i < plan.weeks; i++) {
      segs += `<i class="${!monWait && i < wkIdx ? 'past' : ''} ${!monWait && i === wkIdx ? 'now' : ''}"></i>`;
    }

    // Dernier bilan « ralentir » ou « refaire » : une phrase courte explique pourquoi les repères ont baissé
    let lowerNote = '';
    try {
      const rv = plan.reviews || {}, ks = Object.keys(rv).sort(), last = ks.length ? rv[ks[ks.length - 1]] : null;
      if (last && (last.decision === 'down' || last.decision === 'repeat')) {
        lowerNote = `<p class="xs muted plan-lower-note" data-plan-lower="${esc(last.decision)}">${esc(last.decision === 'down' ? 'Objectifs adoucis suite à ton dernier bilan.' : 'Semaine refaite : tes repères reviennent au palier précédent.')}</p>`;
      }
    } catch (e) { lowerNote = ''; }
    el.innerHTML = `<section class="tile plan-card" aria-labelledby="plan-card-h">
      <div class="tile-head">
        <div>
          <span class="label">Mon plan guidé</span>
          <h2 id="plan-card-h">${esc(P.GOAL_LABEL[plan.goal] || 'Mon plan')}</h2>
        </div>
        <div class="row plan-head-chips">
          ${monWait ? '<span class="chip accent">Commence lundi</span>' : `<span class="chip accent">Semaine ${wkIdx + 1} / ${plan.weeks}</span>`}
          <button type="button" class="btn sm ghost" data-plan-see>Mon plan</button>
        </div>
      </div>

      <div class="plan-wk-strip" aria-hidden="true">${segs}</div>

      <div class="plan-prog-row">
        <div class="row between">
          <span class="small muted">Progression de la semaine</span>
          <span class="mono xs">${stats.done} / ${stats.total} · ${pct} %</span>
        </div>
        <div class="meter accent" role="progressbar" aria-label="Progression de la semaine" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
          <i style="width:${pct}%"></i>
        </div>
      </div>
      ${lowerNote}

      <div class="plan-today-list" role="group" aria-label="Missions du plan aujourd'hui">
        ${ms.length ? ms.map((m, idx) => {
          const isDone = doneList.includes('m:' + m.id);
          return `<div class="plan-m-row ${isDone ? 'is-done' : ''}">
            <button type="button" class="chk plan-m-chk" data-plan-m="${idx}" aria-pressed="${isDone}" aria-label="${esc((isDone ? trn('Décocher : ') : trn('Cocher : ')) + trn(m.title))}">${isDone ? APP.icon('check') : ''}</button>
            <div class="plan-m-body">
              <div class="plan-m-title-line">
                <span class="plan-m-title">${esc(m.title)}</span>
                ${m.focus ? '<span class="chip accent">Focus</span>' : ''}
              </div>
              ${m.mini ? `<span class="xs muted"><span>Version 2 min :</span> <span>${esc(m.mini)}</span></span>` : ''}
            </div>
            <span class="plan-m-xp mono xs muted">+${m.xp} ${esc(xpWord)}</span>
          </div>`;
        }).join('') : '<p class="small muted">Aucune mission du plan prévue aujourd\'hui : profite de cette journée plus légère.</p>'}
      </div>

      ${nextHtml}
    </section>`;

    const seeBtn = el.querySelector('[data-plan-see]');
    if (seeBtn) seeBtn.addEventListener('click', () => openPlanDetail(prof));
    el.querySelectorAll('[data-plan-m]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = ms[Number(btn.dataset.planM)];
        if (m) togglePlanMission(prof, m, btn);
      });
    });
  }

  /* ---------- 4. Bilan du dimanche (emplacement plan-review) ---------- */
  const revStates = {};
  function revStateOf(prof, wk, plan, rate) {
    const key = (prof.id || 'p') + '|' + wk;
    if (!revStates[key]) {
      revStates[key] = {
        mood: rate >= 0.75 ? 4 : rate >= 0.4 ? 3 : 2,
        focus: (Array.isArray(plan.cats) && plan.cats[0]) || Object.keys(plan.steps).map((id) => P.catOf(id)).find(Boolean) || null,
        worked: [],
        blocked: [],
        animated: false
      };
    }
    return revStates[key];
  }

  function animateRate(el, targetPct) {
    const numEl = el.querySelector('[data-rev-num]');
    const arcEl = el.querySelector('[data-rev-arc]');
    const C = 263.9; // 2 * pi * 42
    if (!numEl || reduced()) {
      if (numEl) numEl.textContent = targetPct + ' %';
      if (arcEl) arcEl.style.strokeDashoffset = String(C * (1 - targetPct / 100));
      return;
    }
    const t0 = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
    const dur = 620;
    if (arcEl) arcEl.style.strokeDashoffset = String(C);
    numEl.textContent = '0 %';
    const step = (now) => {
      if (!el.isConnected) return;
      const p = clamp(((now || Date.now()) - t0) / dur, 0, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      const cur = Math.round(targetPct * ease);
      numEl.textContent = cur + ' %';
      if (arcEl) arcEl.style.strokeDashoffset = String(C * (1 - (targetPct * ease) / 100));
      if (p < 1 && typeof requestAnimationFrame === 'function') requestAnimationFrame(step);
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(step);
    else {
      numEl.textContent = targetPct + ' %';
      if (arcEl) arcEl.style.strokeDashoffset = String(C * (1 - targetPct / 100));
    }
  }

  function drawPlanReview(el, prof) {
    if (!el || !prof) { if (el) el.innerHTML = ''; return; }
    const now = nowOf();
    const wk = P.reviewDue(prof, now);
    const plan = P.planOf(prof);
    if (!wk || !plan) {
      el.innerHTML = '';
      return;
    }

    const stats = P.weekStats(prof, plan, wk);
    const ratePct = Math.round((stats.rate || 0) * 100);
    const st = revStateOf(prof, wk, plan, stats.rate || 0);
    const brk = weekBreakdown(prof, plan, wk);
    const prop = P.review(plan, stats, { mood: st.mood, focus: st.focus });
    const C = 263.9;
    const initOffset = st.animated || reduced() ? C * (1 - ratePct / 100) : C;
    const focusCats = Array.from(new Set([
      ...(Array.isArray(plan.cats) ? plan.cats : []),
      ...Object.keys(plan.steps).map((id) => P.catOf(id)).filter(Boolean)
    ])).filter((c) => own(P.CATS, c));

    el.innerHTML = `<section class="tile plan-rev" aria-labelledby="plan-rev-h">
      <div class="tile-head">
        <div>
          <span class="label">Rendez-vous hebdomadaire</span>
          <h2 id="plan-rev-h">Bilan du dimanche</h2>
        </div>
        <span class="chip accent">Semaine ${(stats.week || 0) + 1} / ${plan.weeks}</span>
      </div>

      <div class="plan-rev-hero">
        <div class="plan-rev-ring" role="img" aria-label="${esc('Taux de réussite : ' + ratePct + ' %')}">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="42" class="plan-rev-track"/>
            <circle cx="50" cy="50" r="42" class="plan-rev-arc" data-rev-arc style="stroke-dasharray:${C};stroke-dashoffset:${initOffset}"/>
          </svg>
          <div class="plan-rev-ring-txt">
            <span class="big s" data-rev-num>${ratePct} %</span>
          </div>
        </div>
        <div class="plan-rev-score-copy">
          <span class="label">Taux de réussite</span>
          <strong class="plan-rev-count">${stats.done} / ${stats.total} missions accomplies</strong>
          <p class="small muted">Fais le point en 30 secondes pour adapter la semaine prochaine à ta vraie vie.</p>
        </div>
      </div>

      <div class="plan-rev-cols">
        <div class="plan-rev-box">
          <h3 class="plan-sec-h">Ce qui a marché</h3>
          ${brk.worked.length
            ? `<ul class="plan-brk-list">${brk.worked.map((x) => `<li><span class="chip good">${esc(x.label)} · ${x.done}/${x.total}</span></li>`).join('')}</ul>`
            : '<p class="xs muted">Chaque petite action compte, même une version 2 minutes.</p>'}
          <div class="plan-tag-row" role="group" aria-label="Ce qui a marché">
            ${WORKED_TAGS.map(([k, lbl]) => {
              const on = st.worked.includes(k);
              return `<button type="button" class="plan-tag-btn ${on ? 'is-on' : ''}" data-rev-worked="${k}" aria-pressed="${on}">${esc(lbl)}</button>`;
            }).join('')}
          </div>
        </div>

        <div class="plan-rev-box">
          <h3 class="plan-sec-h">Ce qui a bloqué</h3>
          ${brk.blocked.length
            ? `<ul class="plan-brk-list">${brk.blocked.map((x) => `<li><span class="chip warn">${esc(x.label)} · ${x.done}/${x.total}</span></li>`).join('')}</ul>`
            : '<p class="xs muted">Aucun blocage majeur détecté sur tes missions.</p>'}
          <div class="plan-tag-row" role="group" aria-label="Ce qui a bloqué">
            ${BLOCKED_TAGS.map(([k, lbl]) => {
              const on = st.blocked.includes(k);
              return `<button type="button" class="plan-tag-btn ${on ? 'is-on' : ''}" data-rev-blocked="${k}" aria-pressed="${on}">${esc(lbl)}</button>`;
            }).join('')}
          </div>
        </div>
      </div>

      <div class="plan-rev-field">
        <span class="label">Comment te sens-tu en cette fin de semaine ?</span>
        <div class="plan-moods" role="group" aria-label="Humeur de la semaine">
          ${MOODS.map((m) => {
            const on = st.mood === m.value;
            return `<button type="button" class="plan-mood-btn ${on ? 'is-on' : ''}" data-rev-mood="${m.value}" aria-pressed="${on}">
              ${moodSvg(m.value)}
              <span>${esc(m.label)}</span>
            </button>`;
          }).join('')}
        </div>
      </div>

      ${focusCats.length ? `<div class="plan-rev-field">
        <span class="label">Focus de la semaine suivante (+5 XP par mission)</span>
        <div class="plan-focus-row" role="group" aria-label="Focus de la semaine suivante">
          ${focusCats.map((c) => {
            const on = st.focus === c;
            return `<button type="button" class="plan-pill-btn ${on ? 'is-on' : ''}" data-rev-focus="${esc(c)}" aria-pressed="${on}">${esc(P.CAT_LABEL[c] || c)}</button>`;
          }).join('')}
          <button type="button" class="plan-pill-btn ${st.focus == null ? 'is-on' : ''}" data-rev-focus="" aria-pressed="${st.focus == null}">Aucun focus</button>
        </div>
      </div>` : ''}

      <div class="plan-decision-card" data-decision="${esc(prop.decision)}">
        <div class="row between">
          <span class="label">Proposition pour la semaine prochaine</span>
          <span class="chip ${prop.decision === 'up' ? 'good' : prop.decision === 'keep' ? 'accent' : 'warn'}">${esc(DECISION_LABEL[prop.decision] || prop.decision)}</span>
        </div>
        <p class="plan-dec-msg">${esc(prop.message)}</p>
        <p class="xs muted">${esc(DECISION_EXPLAIN[prop.decision] || '')}</p>
      </div>

      <div class="plan-rev-actions">
        <button type="button" class="btn primary" data-rev-submit>Valider</button>
        <button type="button" class="btn" data-rev-keep>Garder le même rythme</button>
      </div>
    </section>`;

    if (!st.animated) {
      st.animated = true;
      animateRate(el, ratePct);
    }

    el.querySelectorAll('[data-rev-worked]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.revWorked;
      st.worked = st.worked.includes(k) ? st.worked.filter((x) => x !== k) : st.worked.concat(k);
      drawPlanReview(el, prof);
      const f = el.querySelector(`[data-rev-worked="${k}"]`); if (f) f.focus({ preventScroll: true });
    }));
    el.querySelectorAll('[data-rev-blocked]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.revBlocked;
      st.blocked = st.blocked.includes(k) ? st.blocked.filter((x) => x !== k) : st.blocked.concat(k);
      drawPlanReview(el, prof);
      const f = el.querySelector(`[data-rev-blocked="${k}"]`); if (f) f.focus({ preventScroll: true });
    }));
    el.querySelectorAll('[data-rev-mood]').forEach((b) => b.addEventListener('click', () => {
      st.mood = Number(b.dataset.revMood);
      drawPlanReview(el, prof);
      const f = el.querySelector(`[data-rev-mood="${st.mood}"]`); if (f) f.focus({ preventScroll: true });
    }));
    el.querySelectorAll('[data-rev-focus]').forEach((b) => b.addEventListener('click', () => {
      const val = b.dataset.revFocus || null;
      st.focus = val;
      drawPlanReview(el, prof);
      const f = el.querySelector(`[data-rev-focus="${val || ''}"]`); if (f) f.focus({ preventScroll: true });
    }));

    const finishReview = (forcedDecision, btn) => {
      const ans = { mood: st.mood, focus: st.focus };
      if (forcedDecision) ans.decision = forcedDecision;
      const res = P.review(plan, stats, ans);
      if (P.applyReview(prof, wk, res)) {
        saveStore();
        celebrate(btn);
        if (APP.toast) APP.toast('Bilan enregistré · belle semaine !');
        refreshPlanSlots(prof);
      }
    };
    const subBtn = el.querySelector('[data-rev-submit]');
    if (subBtn) subBtn.addEventListener('click', () => finishReview(null, subBtn));
    const keepBtn = el.querySelector('[data-rev-keep]');
    if (keepBtn) keepBtn.addEventListener('click', () => finishReview('keep', keepBtn));
  }

  /* ---------- 5. Quêtes : bouton « Mon plan » dans plan-actions ---------- */
  function drawPlanActions(el, prof) {
    if (!el) return;
    const plan = prof ? P.planOf(prof) : null;
    const now = nowOf();
    const badge = plan
      ? (startsMonday(plan, now) ? 'Lundi' : 'S' + (P.weekOf(plan, now) + 1) + '/' + plan.weeks)
      : '';
    el.innerHTML = `<button type="button" class="btn sm plan-act-btn" data-plan-act>
      ${ILLUS.compass}
      <span>Mon plan</span>
      ${badge ? `<span class="plan-act-badge">${esc(badge)}</span>` : ''}
    </button>`;
    const btn = el.querySelector('[data-plan-act]');
    if (btn) btn.addEventListener('click', () => {
      if (P.planOf(prof)) openPlanDetail(prof);
      else openWizard(prof);
    });
  }

  APP.slot('plan-card', drawPlanCard);
  APP.slot('plan-review', drawPlanReview);
  APP.slot('plan-actions', drawPlanActions);

  if (APP.on) {
    APP.on('plan', ({ prof } = {}) => refreshPlanSlots(prof));
    APP.on('habit-done', ({ prof } = {}) => refreshPlanSlots(prof, ['plan-card', 'plan-review']));
    APP.on('missions', ({ prof } = {}) => refreshPlanSlots(prof, ['plan-card', 'plan-review']));
  }

  APP.planUI = {
    open: (prof) => (P.planOf(prof || (APP.active && APP.active())) ? openPlanDetail(prof) : openWizard(prof)),
    openWizard,
    openDetail: openPlanDetail,
    refresh: refreshPlanSlots
  };
  APP.openPlan = APP.planUI.open;
})(typeof window !== 'undefined' ? window : globalThis);
