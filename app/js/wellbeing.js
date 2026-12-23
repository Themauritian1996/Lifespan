/* Lifespan — dimensions de bien-être (MASTER.md §3.8). Module pur (sans DOM).
   6 scores 0–100, chacun avec une fourchette, calculés à partir des mêmes variables que le moteur.
   Chaque score = moyenne pondérée de sous-scores 0–1 (courbes par morceaux ancrées sur les cohortes citées).
   Les poids sont des hypothèses de modélisation ; chaque composante cite sa référence (sources.js).
   Ces scores décrivent des associations observées ; ils ne prédisent pas ce que la personne ressentira. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const YEAR_MS = 365.2425 * 864e5;

  // Courbe linéaire par morceaux, plate hors bornes : pts = [[x, score 0–1], ...] triés.
  const pl = (pts) => (x) => {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      if (x <= pts[i][0]) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
        return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
      }
    }
    return pts[pts.length - 1][1];
  };
  const bmiOf = (p) => p.weight / Math.pow(p.height / 100, 2);
  const isF = (p) => p.sex === 'F';

  /* ---------- Sous-scores (valeur → 0–1, 1 = très favorable). null = donnée inconnue ---------- */
  const F = {
    sleep: pl([[4, 0], [5, 0.15], [6, 0.55], [7, 0.95], [7.5, 1], [8.5, 1], [9, 0.85], [10, 0.6], [11, 0.4]]),
    insomnia: (v) => [1, 0.6, 0.1][v] != null ? [1, 0.6, 0.1][v] : 1,
    shift: (v) => (v ? 0.55 : 1),
    mvpa: pl([[0, 0.1], [75, 0.5], [150, 0.8], [300, 1]]),
    steps: pl([[2000, 0.05], [4000, 0.3], [7000, 0.75], [10000, 1]]),
    strength: pl([[0, 0.3], [60, 0.8], [120, 1]]),
    sitting: pl([[4, 1], [8, 0.6], [12, 0.2], [16, 0]]),
    vo2max: (v, p) => pl([[20, 0], [30, 0.35], [40, 0.7], [50, 1]])(isF(p) ? v + 6 : v),
    grip: (v, p) => pl([[20, 0], [30, 0.35], [40, 0.75], [50, 1]])(isF(p) ? v / 0.62 : v),
    rhr: pl([[50, 1], [60, 0.9], [70, 0.6], [85, 0.25], [100, 0]]),
    sbp: pl([[105, 1], [120, 1], [130, 0.75], [140, 0.45], [160, 0.1], [180, 0]]),
    ldl: pl([[0.7, 1], [1.0, 1], [1.3, 0.75], [1.6, 0.45], [1.9, 0.2], [2.5, 0]]),
    hba1c: pl([[5, 1], [5.4, 1], [5.7, 0.7], [6.5, 0.25], [8, 0]]),
    glucose: pl([[0.8, 1], [0.95, 1], [1.0, 0.75], [1.26, 0.25], [2, 0]]),
    bmi: pl([[16, 0.3], [18.5, 0.85], [20, 1], [24, 1], [25, 0.9], [30, 0.55], [35, 0.25], [40, 0.05]]),
    waist: (v, p) => pl([[80, 1], [94, 0.8], [102, 0.5], [120, 0.1]])(isF(p) ? v + 14 : v),
    alcohol: pl([[0, 1], [5, 0.95], [10, 0.8], [14, 0.6], [25, 0.25], [45, 0]]),
    fv: pl([[0, 0.1], [2, 0.4], [5, 0.9], [8, 1]]),
    upf: pl([[10, 1], [32, 0.65], [60, 0.2], [80, 0]]),
    stress: pl([[0, 1], [3, 0.9], [6, 0.5], [10, 0]]),
    phq: pl([[0, 1], [4, 0.9], [9, 0.55], [14, 0.25], [27, 0]]),
    lonely: pl([[0, 1], [3, 0.8], [6, 0.4], [10, 0]]),
    social: pl([[0, 0], [5, 0.6], [8, 0.9], [10, 1]]),
    ls: pl([[0, 0], [5, 0.5], [7, 0.8], [10, 1]]),
    optimism: pl([[0, 0.1], [6, 0.7], [10, 1]]),
    purpose: pl([[0, 0.1], [6, 0.7], [10, 1]]),
    meditation: pl([[0, 0.5], [70, 0.75], [150, 1]]),
    nature: pl([[0, 0.4], [60, 0.65], [120, 1]])
  };
  // Tabac : jamais = 1 ; ancien = excès de risque qui décroît avec le temps depuis l'arrêt ; actuel = bas.
  const smokeScore = (p) => {
    if (p.smoke === 'current') return clamp(0.3 - 0.01 * (p.cpd || 10), 0.05, 0.3);
    if (p.smoke === 'former') return 1 - 0.55 * Math.exp(-(p.quit_years || 0) / 8);
    return 1;
  };
  const drugsScore = (p) => ([1, 0.9, 0.75, 0.5][p.cannabis || 0] || 0.5) * ([1, 0.5, 0.1][p.opioids || 0] || 0.1) * ([1, 0.7, 0.3][p.stim || 0] || 0.3);

  // c(clé, variables VARS, poids, fonction (p) → 0–1 | null, sources)
  const g = (id, fn) => (p) => (p[id] == null ? null : fn(p[id], p));
  const C = (key, vars, w, f, src) => ({ key, vars, w, f, src });
  const glycemia = (p) => (p.diabetes ? Math.min(0.4, p.hba1c != null ? F.hba1c(p.hba1c) : 0.4)
    : p.hba1c != null ? F.hba1c(p.hba1c) : p.glucose != null ? F.glucose(p.glucose) : null);

  /* ---------- Les 6 dimensions ---------- */
  // tau : constante de temps (années) avec laquelle le score rejoint le niveau permis par les habitudes.
  // drift : perte de points par an liée à l'âge (hypothèse de modélisation, atténuée par l'activité).
  const DEFS = [
    { id: 'energy', label_fr: 'Énergie & vitalité', label_en: 'Energy & vitality', grade: 'B', tau: 0.15, drift: 0.2, indicative: false,
      comps: [
        C('sleep', ['sleep'], 0.22, g('sleep', F.sleep), ['watson2015', 'liu2017']),
        C('insomnia', ['insomnia'], 0.08, g('insomnia', F.insomnia), ['sofi2014']),
        C('mvpa', ['mvpa'], 0.16, g('mvpa', F.mvpa), ['puetz2006', 'buecker2021']),
        C('steps', ['steps'], 0.08, g('steps', F.steps), ['stens2023']),
        C('sitting', ['sitting'], 0.06, g('sitting', F.sitting), ['ekelund2016']),
        C('stress', ['stress'], 0.10, g('stress', F.stress), ['russ2012']),
        C('bmi', ['weight'], 0.08, (p) => (p.weight == null || !p.height ? null : F.bmi(bmiOf(p))), ['gbmc2016']),
        C('fv', ['fv'], 0.05, g('fv', F.fv), ['mujcic2016']),
        C('alcohol', ['alcohol'], 0.05, g('alcohol', F.alcohol), ['wood2018', 'ebrahim2013']),
        C('vo2max', ['vo2max'], 0.10, g('vo2max', F.vo2max), ['kodama2009']),
        C('upf', ['upf'], 0.02, g('upf', F.upf), ['lane2024'])
      ] },
    { id: 'sleep', label_fr: 'Sommeil & récupération', label_en: 'Sleep & recovery', grade: 'B', tau: 0.15, drift: 0.15, indicative: false,
      comps: [
        C('sleep', ['sleep'], 0.38, g('sleep', F.sleep), ['watson2015', 'liu2017', 'yin2017']),
        C('insomnia', ['insomnia'], 0.27, g('insomnia', F.insomnia), ['sofi2014', 'baglioni2011']),
        C('shift', ['shift'], 0.08, g('shift', F.shift), ['torquati2018']),
        C('alcohol', ['alcohol'], 0.09, g('alcohol', F.alcohol), ['ebrahim2013']),
        C('mvpa', ['mvpa'], 0.08, g('mvpa', F.mvpa), ['kredlow2015']),
        C('stress', ['stress'], 0.10, g('stress', F.stress), ['russ2012'])
      ] },
    { id: 'cardio', label_fr: 'Forme cardio-métabolique', label_en: 'Cardiometabolic fitness', grade: 'A', tau: 0.6, drift: 0.3, indicative: false,
      comps: [
        C('vo2max', ['vo2max'], 0.14, g('vo2max', F.vo2max), ['kodama2009', 'singh2025']),
        C('rhr', ['rhr'], 0.06, g('rhr', F.rhr), ['zhang2016']),
        C('sbp', ['sbp'], 0.14, g('sbp', F.sbp), ['lewington2002', 'ettehad2016']),
        C('ldl', ['ldl'], 0.10, g('ldl', F.ldl), ['ctt2010']),
        C('glycemia', ['hba1c', 'glucose', 'diabetes'], 0.14, glycemia, ['selvin2010', 'erfc2011']),
        C('bmi', ['weight'], 0.10, (p) => (p.weight == null || !p.height ? null : F.bmi(bmiOf(p))), ['gbmc2016', 'peeters2003']),
        C('waist', ['waist'], 0.04, g('waist', F.waist), ['jayedi2020']),
        C('mvpa', ['mvpa'], 0.10, g('mvpa', F.mvpa), ['moore2012', 'garcia2023']),
        C('steps', ['steps'], 0.05, g('steps', F.steps), ['stens2023', 'banach2023']),
        C('smoke', ['smoke', 'cpd', 'quit_years'], 0.10, smokeScore, ['jha2013', 'carter2015']),
        C('fv', ['fv'], 0.03, g('fv', F.fv), ['wang2021'])
      ] },
    { id: 'mind', label_fr: 'Clarté mentale & résilience', label_en: 'Mental clarity & resilience', grade: 'C', tau: 0.5, drift: 0.15, indicative: true,
      comps: [
        C('sleep', ['sleep'], 0.20, g('sleep', F.sleep), ['lim2010', 'watson2015']),
        C('insomnia', ['insomnia'], 0.08, g('insomnia', F.insomnia), ['baglioni2011']),
        C('stress', ['stress'], 0.16, g('stress', F.stress), ['russ2012', 'khoury2015']),
        C('mvpa', ['mvpa'], 0.14, g('mvpa', F.mvpa), ['northey2018', 'livingston2020']),
        C('alcohol', ['alcohol'], 0.08, g('alcohol', F.alcohol), ['wood2018', 'livingston2020']),
        C('social', ['social'], 0.08, g('social', F.social), ['shen2022', 'livingston2020']),
        C('meditation', ['meditation'], 0.06, g('meditation', F.meditation), ['khoury2015']),
        C('nature', ['nature'], 0.04, g('nature', F.nature), ['white2019']),
        C('drugs', ['cannabis', 'stim', 'opioids'], 0.06, drugsScore, ['degenhardt2011', 'livingston2020']),
        C('phq', ['phq'], 0.10, g('phq', F.phq), ['cuijpers2014'])
      ] },
    { id: 'mood', label_fr: 'Équilibre émotionnel', label_en: 'Emotional balance', grade: 'C', tau: 0.35, drift: 0, indicative: true,
      comps: [
        C('phq', ['phq'], 0.26, g('phq', F.phq), ['cuijpers2014', 'pearce2022']),
        C('ls', ['ls'], 0.18, g('ls', F.ls), ['martinmaria2017', 'zaninotto2019']),
        C('stress', ['stress'], 0.12, g('stress', F.stress), ['russ2012', 'khoury2015']),
        C('lonely', ['lonely'], 0.10, g('lonely', F.lonely), ['wang2023', 'ricouribe2018']),
        C('social', ['social'], 0.08, g('social', F.social), ['holtlunstad2010', 'wang2023']),
        C('optimism', ['optimism'], 0.05, g('optimism', F.optimism), ['rozanski2019']),
        C('purpose', ['purpose'], 0.05, g('purpose', F.purpose), ['cohen2016']),
        C('sleep', ['sleep'], 0.06, g('sleep', F.sleep), ['baglioni2011']),
        C('mvpa', ['mvpa'], 0.06, g('mvpa', F.mvpa), ['pearce2022', 'buecker2021']),
        C('nature', ['nature'], 0.02, g('nature', F.nature), ['white2019']),
        C('meditation', ['meditation'], 0.02, g('meditation', F.meditation), ['khoury2015'])
      ] },
    { id: 'active', label_fr: 'Capital longévité active', label_en: 'Active longevity capital', grade: 'B', tau: 3, drift: 0.35, indicative: false,
      comps: [
        C('mvpa', ['mvpa'], 0.16, g('mvpa', F.mvpa), ['moore2012', 'garcia2023']),
        C('steps', ['steps'], 0.10, g('steps', F.steps), ['stens2023', 'paluch2022']),
        C('strength', ['strength'], 0.12, g('strength', F.strength), ['momma2022', 'shailendra2022']),
        C('grip', ['grip'], 0.08, g('grip', F.grip), ['leong2015']),
        C('vo2max', ['vo2max'], 0.12, g('vo2max', F.vo2max), ['kodama2009', 'hawkins2003']),
        C('sitting', ['sitting'], 0.06, g('sitting', F.sitting), ['patterson2018', 'ekelund2016']),
        C('bmi', ['weight'], 0.08, (p) => (p.weight == null || !p.height ? null : F.bmi(bmiOf(p))), ['gbmc2016']),
        C('waist', ['waist'], 0.04, g('waist', F.waist), ['jayedi2020']),
        C('smoke', ['smoke', 'cpd', 'quit_years'], 0.08, smokeScore, ['jha2013', 'li2020']),
        C('sleep', ['sleep'], 0.05, g('sleep', F.sleep), ['liu2017']),
        C('alcohol', ['alcohol'], 0.04, g('alcohol', F.alcohol), ['wood2018']),
        C('fv', ['fv'], 0.03, g('fv', F.fv), ['wang2021']),
        C('social', ['social'], 0.04, g('social', F.social), ['holtlunstad2010', 'nyberg2020'])
      ] }
  ];
  const BASE_HALF = { A: 4, B: 7, C: 12 }; // demi-largeur de la fourchette (points) avant donnée manquante / horizon

  const DIMS = DEFS.map((d) => {
    const vars = [], sources = [];
    d.comps.forEach((c) => { c.vars.forEach((v) => vars.indexOf(v) < 0 && vars.push(v)); c.src.forEach((s) => sources.indexOf(s) < 0 && sources.push(s)); });
    return { id: d.id, label_fr: d.label_fr, label_en: d.label_en, vars, grade: d.grade, sources, weights: d.comps.map((c) => ({ key: c.key, vars: c.vars, w: c.w, sources: c.src })), tau: d.tau, drift: d.drift, indicative: d.indicative };
  });
  const DEF = {}; DEFS.forEach((d) => (DEF[d.id] = d));

  /* ---------- Entrées ---------- */
  // profile = profil complet (avec .values) ou valeurs déjà aplaties ; ctx.p = profil aplati déjà calculé par l'appli.
  function flatOf(profile, ctx) {
    if (ctx && ctx.p) return ctx.p;
    if (profile && profile.values && LS.engine) return LS.engine.flat(profile, undefined, ctx && ctx.now);
    return Object.assign({}, LS.defaultValues ? LS.defaultValues() : {}, profile || {});
  }

  function raw(p, d) {
    let s = 0, wUsed = 0, wAll = 0;
    d.comps.forEach((c) => {
      wAll += c.w;
      const f = c.f(p);
      if (f == null || isNaN(f)) return;
      s += c.w * clamp(f, 0, 1); wUsed += c.w;
    });
    return { score: wUsed > 0 ? (100 * s) / wUsed : 50, missing: wAll > 0 ? 1 - wUsed / wAll : 1 };
  }
  const band = (v, d, missing, years) => {
    const h = BASE_HALF[d.grade] * (1 + 1.5 * missing) * (1 + 0.12 * (years || 0));
    return { v: Math.round(v * 10) / 10, lo: Math.round(clamp(v - h, 0, 100) * 10) / 10, hi: Math.round(clamp(v + h, 0, 100) * 10) / 10 };
  };

  function scoreFlat(p) {
    const out = {};
    DEFS.forEach((d) => { const r = raw(p, d); out[d.id] = band(clamp(r.score, 0, 100), d, r.missing, 0); });
    return out;
  }
  function score(profile, ctx) { return scoreFlat(flatOf(profile, ctx)); }

  /* ---------- Projections ---------- */
  const HORIZONS = { now: 0, m3: 3, y1: 12, y5: 60 };
  function project(profile, goals, ctx) {
    const base = flatOf(profile, ctx);
    if (goals === undefined && profile && profile.goal) goals = profile.goal;
    const targets = goals && goals.targets ? goals.targets : {};
    const now = ctx && ctx.now ? new Date(ctx.now) : new Date();
    const dl = goals && goals.deadline ? new Date(goals.deadline) : null;
    const Dm = dl && !isNaN(dl) ? Math.max(1, Math.round((dl - now) / (YEAR_MS / 12))) : 6;
    // vieillissement atténué par l'activité (jusqu'à −40 %) ou accentué si sédentaire (jusqu'à +30 %)
    const act = (F.mvpa(base.mvpa == null ? 90 : base.mvpa) + F.strength(base.strength || 0)) / 2;
    const dragK = clamp(1.3 - 0.9 * act, 0.7, 1.3);

    const r0 = {}; const eff = {}; const res = { now: scoreFlat(base) };
    DEFS.forEach((d) => { r0[d.id] = raw(base, d); eff[d.id] = clamp(r0[d.id].score, 0, 100); });
    let quitAt = null;
    for (let m = 1; m <= 60; m++) {
      const q = Object.assign({}, base);
      if (base.smoke === 'former') q.quit_years = (base.quit_years || 0) + m / 12;
      const frac = clamp(m / Dm, 0, 1);
      Object.keys(targets).forEach((id) => {
        const tgt = targets[id], cur = base[id];
        if (id === 'smoke') {
          if (tgt === 'former' && base.smoke === 'current' && frac >= 1) { if (quitAt == null) quitAt = m; q.smoke = 'former'; q.quit_years = (m - quitAt) / 12; }
          return;
        }
        if (typeof tgt !== 'number' || typeof cur !== 'number') { if (frac >= 1) q[id] = tgt; return; }
        q[id] = cur + (tgt - cur) * frac;
      });
      DEFS.forEach((d) => {
        const r = raw(q, d);
        const target = clamp(r.score - d.drift * dragK * (m / 12), 0, 100);
        eff[d.id] += (target - eff[d.id]) * (1 - Math.exp(-1 / 12 / d.tau));
        r0[d.id] = r;
      });
      Object.keys(HORIZONS).forEach((k) => {
        if (HORIZONS[k] !== m) return;
        const o = {};
        DEFS.forEach((d) => (o[d.id] = band(clamp(eff[d.id], 0, 100), d, r0[d.id].missing, m / 12)));
        res[k] = o;
      });
    }
    return res;
  }

  /* ---------- Transparence (onglet Science) ---------- */
  function explain(dimId, lang) {
    const d = DEF[dimId], D = DIMS.filter((x) => x.id === dimId)[0];
    if (!d) return '';
    const en = lang === 'en';
    const name = en ? d.label_en : d.label_fr;
    const S = LS.SOURCES || {};
    const ref = (k) => { const s = S[k]; return s ? (s.t.split('.')[0] + ' ' + s.j.split(';')[0]).replace(/\s+/g, ' ') + (s.verify ? ' ⚠' : '') : k; };
    const lines = [];
    lines.push(name + (en ? ' — score 0–100 with a range. Grade ' : ' — score 0–100 avec fourchette. Grade ') + d.grade + (d.indicative ? (en ? ' (indicative: self-reported measures).' : ' (indicatif : mesures auto-rapportées).') : '.'));
    lines.push(en ? 'Formula: score = 100 × Σ(wᵢ·fᵢ) / Σ(wᵢ of known inputs); fᵢ ∈ [0,1] comes from a piecewise curve anchored on the cited cohorts. Unknown inputs are left out and widen the range.'
      : 'Formule : score = 100 × Σ(wᵢ·fᵢ) / Σ(wᵢ des données connues) ; fᵢ ∈ [0 ; 1] vient d\'une courbe par morceaux ancrée sur les cohortes citées. Une donnée inconnue est ignorée et élargit la fourchette.');
    D.weights.forEach((w) => lines.push('• ' + w.key + ' (' + w.vars.join(', ') + ') : w = ' + w.w.toFixed(2) + ' — ' + w.sources.map(ref).join(' ; ')));
    lines.push((en ? 'Range: ± ' : 'Fourchette : ± ') + BASE_HALF[d.grade] + (en ? ' points, × (1 + 1.5 × share of unknown weights), widened by 12 %/year in projections.' : ' points, × (1 + 1,5 × part des poids inconnus), élargie de 12 %/an en projection.'));
    lines.push((en ? 'Time course: the score moves toward the level allowed by the new habits with a time constant of ' : 'Cinétique : le score rejoint le niveau permis par les nouvelles habitudes avec une constante de temps de ') + d.tau + (en ? ' year(s); ageing drift ' : ' an(s) ; dérive liée à l\'âge ') + d.drift + (en ? ' point/year (modelling assumption, reduced by physical activity; Hawkins 2003).' : ' point/an (hypothèse de modélisation, atténuée par l\'activité ; Hawkins 2003).'));
    lines.push(en ? 'These scores describe associations observed in cohorts, not a promise of how you will feel. Not a medical device.'
      : 'Ces scores décrivent des associations observées dans les cohortes, pas une promesse de ce que vous ressentirez. Ce n\'est pas un dispositif médical.');
    return lines.join('\n');
  }

  LS.wellbeing = { DIMS, score, project, explain };
})(typeof window !== 'undefined' ? window : globalThis);
