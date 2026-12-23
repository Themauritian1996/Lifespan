/* Lifespan — définition des variables, courbes dose-réponse, pays et archétypes.
   Chaque variable renvoie des log-HR par outcome :
   m = mortalité toutes causes, cvd = maladies cardiovasculaires, t2d = diabète de type 2,
   dem = démence, can = cancer, dep = dépression.
   Voir MASTER.md §3 pour les règles de combinaison. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  const ln = Math.log;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const ramp = (x, a, b) => clamp((x - a) / (b - a), 0, 1);

  // Interpolation log-linéaire par morceaux : pts = [[x, HR], ...] triés. Plat hors bornes.
  function curve(pts) {
    const L = pts.map(([x, h]) => [x, ln(h)]);
    return function (v) {
      if (v <= L[0][0]) return L[0][1];
      for (let i = 1; i < L.length; i++) {
        if (v <= L[i][0]) {
          const [x0, y0] = L[i - 1], [x1, y1] = L[i];
          return y0 + ((v - x0) / (x1 - x0)) * (y1 - y0);
        }
      }
      return L[L.length - 1][1];
    };
  }
  // Interpolation linéaire simple (valeurs attendues, seuils). Plate hors bornes.
  function lin(pts) {
    return function (v) {
      if (v <= pts[0][0]) return pts[0][1];
      for (let i = 1; i < pts.length; i++) if (v <= pts[i][0]) return pts[i - 1][1] + ((v - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0])) * (pts[i][1] - pts[i - 1][1]);
      return pts[pts.length - 1][1];
    };
  }
  const O = (m = 0, cvd = 0, t2d = 0, dem = 0, can = 0, dep = 0) => ({ m, cvd, t2d, dem, can, dep });
  const OUTCOMES = ['m', 'cvd', 't2d', 'dem', 'can', 'dep'];

  const age = (p) => p._age; // injecté par le moteur (âge à l'instant évalué)
  const bmiOf = (p) => p.weight / Math.pow(p.height / 100, 2);
  const LDL_MMOL = 2.586, TG_MMOL = 1.129; // g/L -> mmol/L

  /* ---------- Courbes ---------- */
  const K = {
    // Activité : milieux des classes d'Arem 2015 (tableau 4, par sexe) ; plateau, sans remontée au-delà.
    mvpa: {
      m: curve([[0, 1], [75, 0.82], [225, 0.71], [375, 0.63], [625, 0.61]]),
      cvd: curve([[0, 1], [75, 0.83], [150, 0.73], [300, 0.67]]),
      t2d: curve([[0, 1], [150, 0.82], [300, 0.74], [600, 0.71]]),
      dem: curve([[0, 1], [150, 0.82], [300, 0.79]]),
      can: curve([[0, 1], [75, 0.93], [150, 0.88], [300, 0.85]]),
      dep: curve([[0, 1], [75, 0.82], [150, 0.75], [300, 0.72]])
    },
    mvpaF: curve([[0, 1], [75, 0.77], [225, 0.67], [375, 0.64], [625, 0.6], [1150, 0.59]]),
    // Pas : mortalité × 0,74 (études suivies ≥ 6 ans, Paluch 2022) ; maladies : 7 000 vs 2 000 (Ding 2025), plat ensuite.
    steps: {
      m: curve([[2000, 1], [4000, 0.66], [7000, 0.53], [8800, 0.49], [12000, 0.47]]),
      cvd: curve([[2000, 1], [7000, 0.75]]),
      t2d: curve([[2000, 1], [7000, 0.86]]),
      dem: curve([[2000, 1], [7000, 0.79]]),
      can: curve([[2000, 1], [7000, 0.94]]),
      dep: curve([[2000, 1], [7000, 0.78]])
    },
    strength: {
      m: curve([[0, 1], [15, 0.95], [40, 0.9], [100, 0.89]]),
      cvd: curve([[0, 1], [30, 0.94], [60, 0.9], [100, 0.87]]),
      t2d: curve([[0, 1], [60, 0.83]]),
      dem: curve([[0, 1], [60, 0.95]]),
      can: curve([[0, 1], [30, 0.92], [70, 0.96], [200, 0.96]]),
      dep: curve([[0, 1], [60, 0.9]])
    },
    sleepDev: curve([[5, 1.2], [6, 1.1], [7, 1], [9.3, 1]]), // temps endormi mesuré (Chaput 2026)
    smokeCur: {
      m: curve([[0, 1], [0.5, 1.64], [5.5, 1.87], [15.5, 2.8], [25.5, 3.73], [35.5, 4.2]]),
      cvd: curve([[0, 1], [1, 1.5], [10, 1.9], [20, 2.2], [40, 2.6]]),
      t2d: curve([[0, 1], [5, 1.2], [20, 1.45], [40, 1.57]]),
      can: curve([[0, 1], [1, 1.5], [10, 2.4], [20, 3.0], [40, 3.5]])
    },
    bmiUp: curve([[0, 1], [2.5, 1.07], [5, 1.2], [8.75, 1.45], [13.75, 1.94], [21.25, 2.76]]),
    bmiDown: curve([[0, 1], [2, 1], [3.7, 1.13], [5.5, 1.51]]),
    waistM: lin([[22, 90], [27.5, 100], [32.5, 110], [37.5, 125]]), // seuil de tour de taille selon l'IMC (Ross 2020)
    waistF: lin([[22, 80], [27.5, 90], [32.5, 105], [37.5, 115]]),
    hba1c: { // sans diabète : Selvin 2010 (milieux de classes) pour la mortalité
      m: curve([[4.5, 1.1], [5.25, 1], [5.75, 1.18], [6.25, 1.59], [7, 1.65], [8, 1.84], [9, 2.12], [10, 2.43]]),
      cvd: curve([[5.25, 1], [5.75, 1.23], [6.25, 1.78], [7, 1.95]]),
      t2d: curve([[4.75, 0.52], [5.25, 1], [5.75, 1.86], [6.25, 4.48], [6.75, 16.47]]),
      dem: curve([[5.6, 1], [6.0, 1.1], [6.5, 1.45]]),
      can: curve([[5.6, 1], [6.5, 1.15]]),
      dep: curve([[5.6, 1], [6.5, 1.3]])
    },
    hba1cDm: { // diabète connu ou HbA1c ≥ 6,5 % : 1,60 jusqu'à 7 %, puis × 1,15 (décès) et × 1,17 (MCV) par point (Zhang 2012)
      m: curve([[7, 1.6], [8, 1.84], [9, 2.12], [10, 2.43]]),
      cvd: curve([[7, 2.0], [8, 2.34], [9, 2.74], [10, 3.2]]),
      dem: curve([[7, 1.45], [8, 1.7]]), can: curve([[7, 1.25]]), dep: curve([[7, 1.3], [8, 1.45]])
    },
    glucose: curve([[1.0, 1], [1.26, 1.15], [1.8, 1.53], [2.16, 1.85]]), // à jeun, g/L (ERFC 2011)
    sbp: curve([[120, 1], [140, 1.15], [150, 1.32], [160, 1.52], [180, 2.01]]),
    home: lin([[121.4, 120], [127.4, 130], [133.4, 140], [145.4, 160]]), // maison → clinique (IDHOCO 2013)
    egfr: { m: curve([[15, 3.14], [45, 1.57], [60, 1.18], [75, 1]]), cvd: curve([[37, 2.4], [52, 1.52], [67, 1.09], [82, 1]]) },
    hdl: { // Mørland 2023
      m: curve([[0.65, 1.29], [0.91, 1.11], [1.17, 1.03], [1.42, 1], [1.68, 1.02], [1.94, 1.05], [2.2, 1.1], [2.46, 1.1], [2.72, 1.31]]),
      cvd: curve([[0.65, 1.54], [0.91, 1.26], [1.17, 1.08], [1.42, 1]])
    },
    fv: { m: curve([[0, 1.12], [2, 1], [5, 0.87]]), cvd: curve([[0, 1.15], [2, 1], [5, 0.88]]), can: curve([[0, 1.08], [2, 1], [5, 0.9]]), dep: curve([[0, 1.1], [2, 1], [5, 0.9]]) },
    wg: { m: curve([[0, 1], [3, 0.83], [7, 0.78]]), cvd: curve([[0, 1], [3, 0.78]]), t2d: curve([[0, 1], [3, 0.75]]), can: curve([[0, 1], [3, 0.89]]) },
    nuts: { m: curve([[0, 1], [3, 0.88], [5, 0.81]]), cvd: curve([[0, 1], [4, 0.81]]), can: curve([[0, 1], [7, 0.85]]) },
    meat: { m: curve([[0, 1], [2, 1], [7, 1.1], [14, 1.22]]), cvd: curve([[2, 1], [7, 1.1], [14, 1.2]]), t2d: curve([[0, 0.9], [2, 1], [7, 1.2], [14, 1.4]]), can: curve([[2, 1], [7, 1.12], [14, 1.25]]) },
    ssb: { m: curve([[0, 1], [7, 1.05], [14, 1.1], [28, 1.21]]), cvd: curve([[0, 1], [7, 1.07], [14, 1.14], [28, 1.31]]), t2d: curve([[0, 1], [7, 1.18], [28, 1.5]]) },
    upf: { m: curve([[10, 1], [60, 1.21]]), cvd: curve([[10, 1], [60, 1.2]]), t2d: curve([[10, 1], [60, 1.3]]), dep: curve([[10, 1], [60, 1.22]]) },
    fish: { m: curve([[0, 1.01], [1, 1], [7, 0.94]]) },
    social: { m: curve([[0, 1.32], [2, 1.25], [5, 1], [8, 0.93], [10, 0.9]]), cvd: curve([[0, 1.3], [5, 1], [10, 0.9]]), dem: curve([[0, 1.26], [5, 1], [10, 0.9]]), dep: curve([[0, 1.8], [5, 1], [10, 0.75]]) }
  };

  /* ---------- Attentes par âge/sexe (forme, force) ---------- */
  // VO2max médiane : FRIEND 2015 et Enquête canadienne sur les mesures de la santé (tapis roulant) ; 85 ans extrapolé.
  const VO2_M = lin([[25, 46.5], [35, 41.2], [45, 37.1], [55, 32.2], [65, 27], [75, 24.4], [85, 21.1]]);
  const VO2_F = lin([[25, 38.4], [35, 32.8], [45, 29], [55, 25.4], [65, 21.9], [75, 18.3], [85, 15.8]]);
  const expectedVO2 = (p) => (p.sex === 'F' ? VO2_F : VO2_M)(age(p));
  // Force de préhension médiane : Canada (Wong 2016), puis cohortes britanniques dès 85 ans (Dodds 2014).
  const GRIP_M = lin([[22, 42.9], [27, 45.2], [32, 46.9], [37, 47.9], [42, 48.4], [47, 48.1], [52, 47.3], [57, 45.9], [62, 43.8], [67, 41.1], [72, 37.7], [77, 33.7], [85, 29], [90, 25]]);
  const GRIP_F = lin([[22, 26.6], [27, 27.5], [32, 28.1], [37, 28.4], [42, 28.5], [47, 28.3], [52, 27.8], [57, 27], [62, 25.9], [67, 24.6], [72, 23], [77, 21.1], [85, 17], [90, 14]]);
  const expectedGrip = (p) => (p.sex === 'F' ? GRIP_F : GRIP_M)(age(p));
  function bmiNadir(p) { return 22 + 2 * ramp(age(p), 50, 70); }

  /* ---------- Tabac ---------- */
  // Fraction d'excès résiduel après l'arrêt : r + (1-r)·e^(-t/τ). r selon l'âge d'arrêt = (HR − 1)/1,80 (Thomson 2022, 551 388 adultes).
  const QUIT_R = lin([[26, 0.02], [39, 0.12], [49, 0.26], [59, 0.41], [65, 0.5]]);
  const QUIT_T2D = lin([[0, 1], [5, 1], [7, 0.49], [12, 0.3]]); // diabète : aucun gain avant 5 ans (Pan 2015)
  function quitFrac(yearsSince, quitAge, tau, rScale) {
    const r = Math.min(1, QUIT_R(quitAge) * rScale);
    return r + (1 - r) * Math.exp(-Math.max(0, yearsSince) / tau);
  }
  /* ---------- Alcool : grammes par verre standard selon le pays ---------- */
  // Canada 13,45 g (CCDUS 2023) ; États-Unis 14 (NIAAA) ; Royaume-Uni 8 ; France, Australie 10 (sites officiels) ; autres : liste OIV 2023 ; 10 par défaut.
  const DRINK_G = { CA: 13.45, QC: 13.45, US: 14, UK: 8, MT: 8, BG: 8, GR: 8, KR: 8, AT: 20, CZ: 20, JP: 20, CL: 15, MX: 13, RS: 13, NO: 12.8, DK: 12, FI: 12, IT: 12, LU: 12, ZA: 12, KZ: 12, LV: 12, PH: 12 };
  const drinkG = (country) => DRINK_G[country] || 10;
  function smokeLHR(p) {
    if (p.smoke === 'never') return O();
    const cpd = clamp(p.cpd || 10, 0.5, 60);
    const ex = (fn) => Math.exp(fn(cpd)) - 1; // excès de HR
    let f = { m: 1, cvd: 1, t2d: 1, can: 1, dem: 1, dep: 1 };
    if (p.smoke === 'former') {
      const ys = p.quit_years || 0, qa = age(p) - ys;
      f = { m: quitFrac(ys, qa, 3, 1), cvd: quitFrac(ys, qa, 4, 0.5), t2d: QUIT_T2D(ys), can: quitFrac(ys, qa, 9, 1.2), dem: quitFrac(ys, qa, 3, 0), dep: quitFrac(ys, qa, 1, 0) };
    }
    return O(
      ln(1 + ex(K.smokeCur.m) * f.m),
      ln(1 + ex(K.smokeCur.cvd) * f.cvd),
      ln(1 + ex(K.smokeCur.t2d) * f.t2d),
      ln(1 + 0.3 * f.dem),
      ln(1 + ex(K.smokeCur.can) * f.can),
      ln(1 + 0.4 * f.dep)
    );
  }

  /* ---------- Domaines ---------- */
  LS.DOMAINS = [
    { id: 'move', label: 'Mouvement', icon: 'move' },
    { id: 'sleep', label: 'Sommeil', icon: 'sleep' },
    { id: 'subst', label: 'Substances', icon: 'subst' },
    { id: 'food', label: 'Nutrition', icon: 'food' },
    { id: 'body', label: 'Corps', icon: 'body' },
    { id: 'clin', label: 'Clinique', icon: 'clin' },
    { id: 'mind', label: 'Esprit & liens', icon: 'mind' },
    { id: 'ctx', label: 'Contexte', icon: 'ctx' }
  ];

  /* ---------- Variables ----------
     kind: range | select | bool ; opt: peut être inconnue (null)
     lever: cible saine pour le calcul des leviers (fonction du profil) ou null
     att: 1 = atténuation forte avec l'âge (corps, clinique), 2 = modérée, 0 = aucune
     tau: délai de l'effet biologique (années) pour les projections */
  const V = [];
  const add = (o) => V.push(o);

  // ——— Mouvement ———
  add({ id: 'mvpa', dom: 'move', need: true, label: 'Activité physique modérée à vigoureuse', short: 'Activité', unit: 'min/sem', min: 0, max: 900, step: 10, def: 90, unc: [0.69, 0.67, 0.70], conf: 0.5,
    help: 'Minutes de séances par semaine : modérées (marche rapide) + 2 × vigoureuses (course, vélo rapide). La marche de tous les jours compte dans les pas.',
    lever: (p) => Math.max(p.mvpa, 300), att: 2, tau: 0.5, grade: 'A', refs: ['arem2015', 'garcia2023', 'moore2012', 'lee2022', 'biswas2025', 'wang2021pa', 'smith2016', 'pearce2022', 'ji2024', 'isomarkku2022', 'oyesomefun2026', 'moore2016', 'garciahermoso2020', 'dossantos2022'],
    formula: 'Courbes par sexe (Arem 2015, tableau 4). Hommes : 0 → 1,00 ; 75 → 0,82 ; 225 → 0,71 ; 375 → 0,63 ; 625 → 0,61. Femmes : 0,77 ; 0,67 ; 0,64 ; 0,60. Plateau ensuite, sans tort démontré. 1 min vigoureuse = 2 min modérées ; pas de bonus d\'intensité à volume égal (études discordantes) ; séances groupées ou réparties : même effet. La borne basse suit les essais chez les aînés (HR 0,93).',
    effects: [['< 150 min/sem', 'Mortalité', 'HR 0,80 (0,78–0,82)', 'arem2015'], ['150–300 min/sem', 'Mortalité', 'HR 0,69 (0,67–0,70)', 'arem2015'], ['300–450 min/sem', 'Mortalité', 'HR 0,63 (0,62–0,65)', 'arem2015'], ['≥ 10 fois le minimum conseillé', 'Mortalité', 'HR 0,68 (0,59–0,78), pas de tort', 'arem2015'], ['1–2 séances vs ≥ 3, même volume', 'Mortalité', 'HR 1,08 (0,97–1,20)', 'dossantos2022'], ['Essais d\'exercice ≥ 1 an, aînés', 'Mortalité', 'RR 0,93 (0,83–1,04)', 'garciahermoso2020'], ['8,75 mMET-h/sem', 'Mortalité CV', 'RR 0,71 (0,66–0,77)', 'garcia2023'], ['150 min/sem', 'DT2', 'RR 0,74 (0,69–0,80), avant ajustement sur l\'IMC', 'smith2016'], ['Haute vs basse', 'Démence', 'RR 0,75 (0,68–0,82)', 'oyesomefun2026'], ['Recommandations', 'Dépression', 'RR 0,75', 'pearce2022'], ['7,5–15 MET-h/sem', 'Espérance de vie', '+3,4 ans (3,2–3,6)', 'moore2012'], ['≥ 22,5 MET-h/sem', 'Espérance de vie', '+4,5 ans', 'moore2012']],
    lhr: (v, p) => { const o = {}; OUTCOMES.forEach((k) => (o[k] = (k === 'm' && p.sex === 'F' ? K.mvpaF : K.mvpa[k])(v))); return o; } });
  add({ id: 'vig', dom: 'move', parent: 'mvpa', label: 'Dont minutes vigoureuses', short: 'Vigoureux', unit: 'min/sem', min: 0, max: 450, step: 5, def: null, opt: true, adv: true, info: true, lever: null, grade: 'B', refs: ['lee2022', 'biswas2025'],
    help: 'Pour information : elles sont déjà comptées double dans l\'activité. Se règle dans « Entraînement en détail ».' });

  add({ id: 'steps', dom: 'move', label: 'Pas quotidiens', short: 'Pas', unit: 'pas/j', min: 500, max: 20000, step: 250, def: 5500, unc: [0.53, 0.46, 0.60], conf: 0.5,
    help: 'Moyenne sur une semaine (téléphone ou montre).', lever: (p) => Math.max(p.steps, p._age >= 60 ? 7000 : 9000), att: 2, tau: 0.5, grade: 'B', refs: ['ding2025', 'stens2023', 'paluch2022', 'hamaya2024', 'banach2023', 'liuy2022', 'jayedi2022steps', 'saintmaurice2020'],
    formula: 'Mortalité : 2 000 → 1,00 ; 4 000 → 0,66 ; 7 000 → 0,53 ; 8 800 → 0,49 ; plateau. Log-HR × 0,74 : c\'est le rapport observé dans les études suivies au moins 6 ans (Paluch 2022). Maladies : effet à 7 000 pas, plat ensuite. Zéro placé à 4 000 pas, le quotidien d\'une personne sans séance. Combiné à l\'activité : le plus protecteur + 20 % de l\'autre (hypothèse ; les deux mesurent presque la même chose). Cadence : non comptée.',
    effects: [['4 000 vs ~1 900', 'Mortalité', 'HR 0,63 (0,57–0,71)', 'liuy2022'], ['7 000 vs 2 000', 'Mortalité', 'HR 0,53 (0,46–0,60)', 'ding2025'], ['Quartile haut vs bas, suivi ≥ 6 ans', 'Mortalité', 'HR 0,57 (0,49–0,66)', 'paluch2022'], ['8 763 (optimum) vs 2 000', 'Mortalité', 'HR 0,40 (0,38–0,43)', 'stens2023'], ['+1 000 pas/j', 'Mortalité', 'HR 0,88 (0,83–0,93)', 'jayedi2022steps'], ['7 000 vs 2 000', 'MCV', 'HR 0,75 (0,67–0,85)', 'ding2025'], ['7 000 vs 2 000', 'Démence', 'HR 0,62 (0,53–0,73) ; 0,79 retenu', 'ding2025'], ['7 000 vs 2 000', 'DT2', 'HR 0,86 (0,74–0,99)', 'ding2025'], ['7 000 vs 2 000', 'Cancer', 'HR 0,94 (0,87–1,01)', 'ding2025']],
    lhr: (v) => { const o = {}; OUTCOMES.forEach((k) => (o[k] = (k === 'm' ? 0.74 : 1) * (K.steps[k](v) - K.steps[k](4000)))); return o; } });

  add({ id: 'strength', dom: 'move', label: 'Renforcement musculaire', short: 'Musculation', unit: 'min/sem', min: 0, max: 300, step: 5, def: 0, unc: [0.87, 0.81, 0.95],
    help: 'Musculation, poids du corps, élastiques, Pilates exigeant. Repère : au moins 2 séances par semaine.', lever: (p) => Math.max(p.strength, 60), att: 2, tau: 0.5, grade: 'B', refs: ['zhang2026rt', 'shailendra2024', 'momma2022', 'shailendra2022', 'zhao2020', 'gorzelitz2022'],
    formula: '0 → 1,00 ; 15 → 0,95 ; 40 → 0,90 ; 100 → 0,89, puis plateau : moyennes arrondies de Momma 2022, Zhang 2026 et Shailendra 2024, ajustées sur le cardio. S\'ajoute au cardio. Au-delà de 140 min : pas de gain supplémentaire démontré, pas de tort démontré.',
    effects: [['90–119 min/sem', 'Mortalité', 'HR 0,87 (0,81–0,95)', 'zhang2026rt'], ['≥ 120 min/sem', 'Mortalité', 'pas de gain supplémentaire', 'zhang2026rt'], ['Toute vs aucune', 'Mortalité', 'RR 0,85 (0,77–0,93)', 'shailendra2022'], ['~40 min/sem', 'Mortalité', 'RR 0,83', 'momma2022'], ['Toute', 'DT2', 'RR 0,83', 'momma2022'], ['Aérobie + force', 'Mortalité', 'RR 0,60 (0,54–0,67)', 'momma2022'], ['Aérobie + force', 'MCV', 'RR 0,54 (0,41–0,70)', 'momma2022']],
    lhr: (v) => { const o = {}; OUTCOMES.forEach((k) => (o[k] = K.strength[k](v))); return o; } });

  add({ id: 'sitting', dom: 'move', label: 'Temps assis', short: 'Assis', unit: 'h/j', min: 2, max: 16, step: 0.5, def: 8.5, unc: [1.04, 1.03, 1.05],
    help: 'Travail, écrans, transport. Atténué par l\'activité physique.', lever: (p) => Math.min(p.sitting, 6.5), att: 2, tau: 0.5, grade: 'B', refs: ['patterson2018', 'ajufo2024', 'sagelv2023', 'ekelund2016', 'oyesomefun2026'],
    formula: 'Heures déclarées. Mortalité : ln(1,04)·max(0, h−8) + ln(1,05)·max(0, h−10). MCV : ln(1,04) par heure au-dessus de 6 h ; DT2 : ln(1,01) au-dessus de 4 h. Multiplié par (1 − atténuation par l\'activité) : −60 % à 35 min/j, −83 % à 70 min/j (Ekelund 2016).',
    effects: [['+1 h/j au-delà de 8 h', 'Mortalité', 'RR 1,04 (1,03–1,05)', 'patterson2018'], ['> 10,6 h/j (capteur)', 'Mortalité CV', 'HR 1,62 (1,34–1,96)', 'ajufo2024'], ['> 12 h/j et < 22 min/j MVPA', 'Mortalité', 'HR 1,38 (1,10–1,74)', 'sagelv2023'], ['≥ 8 h/j', 'Démence', 'RR 1,27 (1,17–1,39)', 'oyesomefun2026']],
    lhr: (v, p) => {
      const day = (p.mvpa || 0) / 7;
      const f = 1 - 0.6 * ramp(day, 0, 35) - 0.23 * ramp(day, 35, 70);
      return O(f * (ln(1.04) * Math.max(0, v - 8) + ln(1.05) * Math.max(0, v - 10)), f * ln(1.04) * Math.max(0, v - 6), f * ln(1.01) * Math.max(0, v - 4), f * ln(1.27) * ramp(v, 6, 10), 0, 0);
    } });

  add({ id: 'vo2max', dom: 'move', label: 'VO2max (forme cardiorespiratoire)', short: 'VO2max', unit: 'ml/kg/min', min: 12, max: 75, step: 0.5, def: null, opt: true, adv: true, unc: [0.86, 0.83, 0.88],
    help: 'Test d\'effort, test de marche ou montre. Inconnue ? « Entraînement en détail » t\'en donne une idée.', lever: null, att: 2, tau: 0.5, grade: 'A', refs: ['singh2025', 'kodama2009', 'mandsager2018', 'tarp2019', 'kunutsor2026', 'shigdel2019', 'kaminsky2015', 'chms2019', 'molinagarcia2022', 'church2007', 'lee2011crf'],
    formula: 'Log-HR = ln(0,86) × (METs − METs médians pour l\'âge et le sexe), METs = VO2/3,5, borné à ±4 METs. Montre ou test de marche : × 0,75 (fiabilité). Remplace l\'activité : écart de forme + 30 % de l\'écart d\'activité avec la moyenne. Si tu bouges plus, la VO2max connue monte de 4,2 % à 72 min/sem, 6,0 % à 136 et 8,2 % à 192, pas davantage (essai DREW, chez des femmes ménopausées sédentaires en surpoids ; appliqué à tous, hypothèse).',
    effects: [['+1 MET', 'Mortalité', 'RR 0,86 (0,83–0,88)', 'singh2025'], ['+1 MET', 'Mortalité CV', 'RR 0,84 (0,80–0,87)', 'singh2025'], ['+1 MET', 'Mortalité', 'RR 0,87 (0,84–0,90)', 'kodama2009'], ['+1 MET', 'DT2', 'RR 0,92, à poids égal', 'tarp2019'], ['Très haute forme', 'Mortalité', 'aucune remontée du risque', 'mandsager2018'], ['Montre à l\'exercice vs test', 'Erreur', '−9,9 à +9,7 ml/kg/min', 'molinagarcia2022'], ['+1 MET gagné', 'Mortalité', '−15 %', 'lee2011crf']],
    lhr: (v, p) => { const d = clamp((v - expectedVO2(p)) / 3.5, -4, 4) * (p.vo2_src === 'labo' ? 1 : 0.75); return O(ln(0.86) * d, ln(0.84) * d, ln(0.92) * d, ln(0.93) * d, ln(0.95) * d, ln(0.93) * d); } });
  add({ id: 'vo2_src', dom: 'move', parent: 'vo2max', label: 'Origine de la VO2max', short: 'Origine VO2max', kind: 'select', def: 'montre', adv: true, lever: null, showIf: (p) => p.vo2max != null, grade: 'B', refs: ['molinagarcia2022', 'kline1987'],
    options: [['labo', 'Test d\'effort avec masque'], ['terrain', 'Test de marche'], ['montre', 'Montre ou app']], help: 'Une montre se trompe souvent de plusieurs points : sa valeur compte pour les trois quarts. Certaines montres sous-estiment.' });

  add({ id: 'grip', dom: 'move', label: 'Force de préhension', short: 'Préhension', unit: 'kg', min: 8, max: 80, step: 1, def: null, opt: true, adv: true, unc: [1.16, 1.13, 1.20],
    help: 'Dynamomètre, meilleure main.', lever: null, att: 2, tau: 0.5, grade: 'B', refs: ['leong2015', 'wu2017', 'wong2016', 'dodds2014', 'tarp2019'],
    formula: 'Log-HR = ln(1,16) × (médiane − mesurée)/5 kg, borné à ±3, plat au-dessus de 56 kg. Médianes canadiennes par âge et sexe (Wong 2016), puis britanniques dès 85 ans.',
    effects: [['−5 kg', 'Mortalité', 'HR 1,16 (1,13–1,20)', 'leong2015'], ['−5 kg', 'Mortalité CV', 'HR 1,17', 'leong2015']],
    lhr: (v, p) => { const d = clamp((expectedGrip(p) - Math.min(v, 56)) / 5, -3, 3); return O(ln(1.16) * d, ln(1.12) * d, ln(1.05) * d, 0, 0, 0); } });
  add({ id: 'gait', dom: 'move', label: 'Vitesse de marche (65 ans et plus)', short: 'Vitesse', unit: 'm/s', min: 0.2, max: 1.8, step: 0.05, def: null, opt: true, adv: true, unc: [0.90, 0.89, 0.91], showIf: (p) => p._age >= 65 || p.gait != null,
    help: 'Sur 4 mètres, à ton allure habituelle, départ arrêté : 4 divisé par les secondes. Comptée à partir de 65 ans.', lever: null, att: 2, tau: 0.5, grade: 'B', refs: ['studenski2011'],
    formula: 'À partir de 65 ans : ln(0,90) par 0,1 m/s d\'écart à 0,8 m/s, borné à ±4. Reflète l\'état général : combinée à 30 % avec le reste du mouvement, jamais proposée comme levier.',
    effects: [['+0,1 m/s', 'Mortalité', 'HR 0,88 (0,87–0,90) ; 0,90 ajusté', 'studenski2011']],
    lhr: (v, p) => (age(p) >= 65 ? O(ln(0.9) * clamp((v - 0.8) / 0.1, -4, 4)) : O()) });

  // ——— Sommeil ———
  add({ id: 'sleep', dom: 'sleep', need: true, label: 'Durée de sommeil', short: 'Sommeil', unit: 'h/nuit', min: 3.5, max: 11, step: 0.25, def: 6.8, unc: [1.06, 1.04, 1.07],
    help: 'Moyenne par nuit sur une semaine.', lever: (p) => (p.sleep < 7 ? 7.5 : p.sleep > 8.5 && p.sleep_src !== 'capteur' ? 7.5 : p.sleep), att: 2, tau: 0.25, grade: 'B', refs: ['yin2017', 'shen2016', 'liu2017', 'chaput2026', 'lauderdale2008', 'cappuccio2011', 'shan2015', 'liuh2025', 'sabia2021', 'fasokun2026'],
    formula: 'Durée déclarée : plateau 7–8 h ; sous 7 h, ln(1,06) par heure ; au-delà de 8 h, ln(1,13) par heure × 0,6 (le long sommeil signale souvent une maladie). Temps endormi mesuré par une montre : 5 h → 1,20 ; 6 h → 1,10 ; 7 h et plus → 1,00. Démence : ln(1,30) à 6 h ou moins.',
    effects: [['−1 h sous 7 h', 'Mortalité', 'RR 1,06 (1,04–1,07)', 'yin2017'], ['+1 h au-dessus de 7 h', 'Mortalité', 'RR 1,13 (1,11–1,15)', 'yin2017'], ['9 h', 'Mortalité', 'RR 1,21 (1,18–1,24)', 'shen2016'], ['Mesuré : 7 h vs 5 h endormi', 'Mortalité', 'HR 0,83 (0,78–0,89)', 'chaput2026'], ['Sommeil le plus court', 'MCV', 'RR 1,14 (1,09–1,20)', 'yin2017'], ['< 7 h', 'DT2', 'OR 1,18 (1,13–1,23)', 'liuh2025'], ['≤ 6 h à 60 ans', 'Démence', 'HR 1,37 (1,10–1,72)', 'sabia2021'], ['≥ 9 h', 'AVC', 'RR 1,65 (1,45–1,87)', 'cappuccio2011']],
    lhr: (v, p) => { const dev = p.sleep_src === 'capteur', s = Math.max(0, 7 - v), l = dev ? 0 : Math.max(0, v - 8) * 0.6;
      return O(dev ? K.sleepDev(v) : ln(1.06) * s + ln(1.13) * l, ln(1.06) * s + ln(1.126) * l, ln(1.09) * s + ln(1.13) * l, ln(1.3) * Math.min(1, s), 0, (ln(1.4) / 2) * s + ln(1.3) * l); } });
  add({ id: 'sleep_src', dom: 'sleep', parent: 'sleep', label: 'Durée de sommeil : d\'où vient-elle ?', short: 'Origine sommeil', kind: 'select', def: 'dit', adv: true, lever: null, grade: 'B', refs: ['chaput2026', 'lauderdale2008'],
    options: [['dit', 'Mon estimation'], ['capteur', 'Montre (temps endormi)']], help: 'On surestime souvent son sommeil : une durée mesurée n\'a pas la même courbe de risque.' });

  add({ id: 'insomnia', dom: 'sleep', label: 'Insomnie / mauvaise qualité', short: 'Insomnie', kind: 'select', def: 0, unc: [1.07, 0.96, 1.19],
    options: [[0, 'Rarement'], [1, 'Parfois'], [2, 'Souvent (≥ 3 nuits/sem)']], lever: () => 0, att: 2, tau: 0.5, grade: 'B', refs: ['lovato2019', 'sofi2014', 'liuh2025', 'baglioni2011'],
    formula: 'Souvent : MCV ln(1,45), DT2 ln(1,30), dépression ln(2,0), mortalité ln(1,07) (non significatif dans l\'étude). Parfois : ~⅓ de l\'effet.',
    effects: [['Insomnie', 'Mortalité', 'HR 1,07 (0,96–1,19)', 'lovato2019'], ['Insomnie', 'MCV', 'RR 1,45 (1,29–1,62)', 'sofi2014'], ['Mauvaise qualité', 'DT2', 'OR 1,50 (1,30–1,72)', 'liuh2025'], ['Insomnie', 'Dépression', 'OR 2,10 (1,86–2,38), sans les extrêmes', 'baglioni2011']],
    lhr: (v) => { const f = v === 2 ? 1 : v === 1 ? 0.33 : 0; return O(f * ln(1.07), f * ln(1.45), f * ln(1.3), 0, 0, f * ln(2.0)); } });
  add({ id: 'apnea', dom: 'sleep', label: 'Apnée du sommeil diagnostiquée', short: 'Apnée', kind: 'select', def: null, opt: true, adv: true, unc: [1.46, 1.14, 1.86],
    options: [[0, 'Non, légère ou traitée'], [1, 'Modérée, non traitée'], [2, 'Sévère, non traitée']], lever: null, att: 2, tau: 1, grade: 'B', refs: ['punjabi2009', 'pan2016apnea', 'benjafield2025'],
    help: 'Selon ton étude du sommeil. Le traitement se décide avec ton médecin : les essais n\'ont pas encore montré qu\'il allonge la vie.',
    formula: 'Modérée non traitée : mortalité ln(1,17), MCV ln(1,16). Sévère non traitée : ln(1,46) et ln(1,50). Valeurs ajustées sur l\'IMC. Aucune année promise avec le traitement : les essais ne le montrent pas encore.',
    effects: [['Modérée', 'Mortalité', 'HR 1,17 (0,97–1,42)', 'punjabi2009'], ['Sévère', 'Mortalité', 'HR 1,46 (1,14–1,86)', 'punjabi2009'], ['Pression positive, essais seuls', 'Mortalité', 'HR 0,87 (0,65–1,16)', 'benjafield2025']],
    lhr: (v) => (v === 2 ? O(ln(1.46), ln(1.5)) : v === 1 ? O(ln(1.17), ln(1.16)) : O()) });

  add({ id: 'shift', dom: 'sleep', label: 'Travail de nuit / posté', short: 'Travail posté', kind: 'bool', def: false, lever: null, att: 2, tau: 1, grade: 'B', refs: ['xi2025', 'torquati2018'],
    formula: 'MCV ln(1,13) ; mortalité ln(1,06) (via mortalité CV RR 1,27) ; DT2 ln(1,10).',
    effects: [['Travail de nuit', 'MCV', 'RR 1,13 (1,10–1,16)', 'xi2025'], ['Travail de nuit', 'Mortalité CV', 'RR 1,27 (1,18–1,36)', 'xi2025']],
    lhr: (v) => (v ? O(ln(1.06), ln(1.13), ln(1.1), 0, 0, ln(1.1)) : O()) });

  // ——— Substances ———
  add({ id: 'smoke', dom: 'subst', need: true, unc: [2.80, 2.73, 2.88], label: 'Tabac', short: 'Tabac', kind: 'select', def: 'never',
    options: [['never', 'Jamais fumé'], ['former', 'Ancien·ne fumeur·se'], ['current', 'Fumeur·se actuel·le']],
    lever: (p) => (p.smoke === 'current' ? 'former' : null), att: 2, tau: 0, grade: 'A', refs: ['thomson2022', 'carter2015', 'inoue2017', 'hackshaw2018', 'jha2013', 'doll2004', 'zhong2015', 'cho2024', 'pan2015'],
    formula: 'Actuel : moins d\'une par jour → 1,64 ; 1–10 → 1,87 ; 11–20 → 2,80 ; 21–30 → 3,73 ; plus de 30 → 4,20. Ancien : excès × [r + (1−r)·e^(−t/3)], r selon l\'âge d\'arrêt : 26 ans → 2 % ; 39 → 12 % ; 49 → 26 % ; 59 → 41 % (Thomson 2022). Diabète : aucun gain avant 5 ans. Démence : risque normalisé après arrêt (RR 1,01).',
    effects: [['Actuel vs jamais', 'Mortalité', 'RR 2,80 (2,73–2,88)', 'thomson2022'], ['1–10 cig/j', 'Mortalité', 'HR 1,87 (1,64–2,13)', 'inoue2017'], ['1 cig/j', 'Coronaropathie', 'RR ~1,48–1,57', 'hackshaw2018'], ['Actuel', 'Démence', 'RR 1,30 (1,18–1,45)', 'zhong2015'], ['Tabagisme continu', 'Espérance de vie', '≥ 10 ans perdus', 'jha2013'], ['Arrêt à 25–34 ans', 'Espérance de vie', '~ +10 ans', 'jha2013'], ['Arrêt à 45–54 ans', 'Espérance de vie', '~ +6 ans', 'jha2013'], ['Arrêt avant 35 ans', 'Mortalité vs jamais', 'RR 1,03', 'thomson2022'], ['Arrêt à 35–44 ans', 'Mortalité vs jamais', 'RR 1,21', 'thomson2022'], ['Arrêt à 45–54 ans', 'Mortalité vs jamais', 'RR 1,47', 'thomson2022'], ['Arrêt avant 40 ans', 'Surrisque de décès', '−90 %', 'jha2013']],
    lhr: (v, p) => smokeLHR(p) });
  add({ id: 'cpd', dom: 'subst', parent: 'smoke', label: 'Cigarettes par jour', short: 'Cig/j', unit: 'cig/j', min: 1, max: 60, step: 1, def: 10, lever: null, showIf: (p) => p.smoke !== 'never', grade: 'A', refs: ['inoue2017'], help: 'En moyenne sur ta vie de fumeur.' });
  add({ id: 'quit_years', dom: 'subst', parent: 'smoke', label: 'Arrêt depuis', short: 'Arrêt', unit: 'ans', min: 0, max: 70, step: 0.5, def: 5, lever: null, showIf: (p) => p.smoke === 'former', grade: 'A', refs: ['thomson2022', 'jha2013'] });
  add({ id: 'passive', dom: 'subst', label: 'Fumée des autres, presque chaque jour', short: 'Fumée passive', kind: 'bool', def: false, adv: true, lever: null, showIf: (p) => p.smoke !== 'current', att: 2, tau: 1, grade: 'C', unc: [1.18, 1.10, 1.27], refs: ['lv2015', 'pan2015'],
    help: 'À la maison ou au travail.', formula: 'Non-fumeurs exposés : mortalité ln(1,10), MCV ln(1,16), DT2 ln(1,10) : bornes basses des intervalles publiés, par prudence.',
    effects: [['Exposition', 'Mortalité', 'RR 1,18 (1,10–1,27)', 'lv2015'], ['Exposition', 'MCV', 'RR 1,23 (1,16–1,31)', 'lv2015']],
    lhr: (v, p) => (v && p.smoke !== 'current' ? O(ln(1.1), ln(1.16), ln(1.1)) : O()) });

  add({ id: 'alcohol', dom: 'subst', need: true, label: 'Alcool', short: 'Alcool', unit: 'verres/sem', min: 0, max: 70, step: 1, def: 5,
    help: 'Verre standard de ton pays. Au Canada (13,45 g d\'alcool) : 341 ml de bière, 142 ml de vin ou 43 ml de spiritueux. En France : 10 g.', lever: (p) => Math.min(p.alcohol, 2), att: 2, tau: 1, grade: 'A', refs: ['wood2018', 'ccsa2023', 'kassaw2024', 'bagnardi2015', 'floud2023', 'xu2017', 'zarezadeh2024'],
    formula: 'Aucun effet protecteur retenu (randomisation mendélienne). g = verres × grammes par verre du pays (Canada 13,45 ; États-Unis 14 ; Royaume-Uni 8 ; France 10). Mortalité : ln-HR = 0,0011 × max(0, g − 100). Cancer : ln(1,08) par 100 g/sem (hypothèse). Démence : jusqu\'à ln(1,23) au-delà de 120 g/sem. Repère canadien : 2 verres ou moins par semaine, risque faible.',
    effects: [['≤ 100 g/sem', 'Mortalité', 'Risque minimal', 'wood2018'], ['200–350 g/sem', 'Espérance de vie à 40 ans', '−1 à −2 ans', 'wood2018'], ['> 350 g/sem', 'Espérance de vie à 40 ans', '−4 à −5 ans', 'wood2018'], ['+100 g/sem', 'AVC', 'HR 1,14 (1,10–1,17)', 'wood2018'], ['Alcool génétiquement prédit', 'Mortalité', 'relation linéaire, sans protection', 'kassaw2024'], ['+1 verre/j', 'Cancer du sein', 'RR 1,12 (1,10–1,14)', 'floud2023'], ['> 17,5 g/j', 'Démence', 'RR 1,23 (1,09–1,35)', 'zarezadeh2024']],
    lhr: (v, p) => { const g = v * drinkG(p.country); return O(0.0011 * Math.max(0, g - 100), ln(1.05) * (g / 100), ln(1.1) * Math.max(0, g - 200) / 100, ln(1.23) * clamp((g - 120) / 120, 0, 1), ln(1.08) * (g / 100), ln(1.5) * ramp(g, 140, 350)); } });

  add({ id: 'cannabis', dom: 'subst', label: 'Cannabis', short: 'Cannabis', kind: 'select', def: 0, options: [[0, 'Jamais'], [1, 'Occasionnel (≤ 1/mois)'], [2, 'Hebdomadaire'], [3, 'Quotidien']],
    lever: () => 0, att: 2, tau: 1, grade: 'C', refs: ['storck2025', 'vallee2024'], formula: 'Mortalité : rien de compté, les études ne sont pas significatives. MCV : hebdomadaire ln(1,10), quotidien ln(1,29). Occasionnel : rien de compté. Pas de vraie courbe dose-réponse.',
    effects: [['Usage', 'Syndrome coronarien aigu', 'RR 1,29 (1,05–1,59)', 'storck2025'], ['Usage', 'AVC', 'RR 1,20 (1,13–1,26)', 'storck2025'], ['Usage', 'Décès CV', 'RR 2,10 (1,29–3,42)', 'storck2025']],
    lhr: (v) => O(0, [0, 0, ln(1.1), ln(1.29)][v], 0, 0, 0, [0, 0, ln(1.2), ln(1.5)][v]) });

  add({ id: 'stim', dom: 'subst', label: 'Cocaïne / stimulants', short: 'Stimulants', kind: 'select', def: 0, options: [[0, 'Jamais'], [1, 'Occasionnel'], [2, 'Régulier']], unc: [6.13, 4.15, 9.05],
    help: 'Même occasionnel, l\'usage peut provoquer un infarctus ou une surdose : ce risque n\'est pas chiffré ici.', lever: () => 0, att: 2, tau: 0.5, grade: 'C', refs: ['cocaine_smr'], formula: 'Régulier : 2,48, hypothèse prudente (racine de la SMR 6,13, issue de personnes en traitement). Occasionnel : aucun chiffre fiable, donc rien de compté.',
    effects: [['Usage régulier', 'Mortalité', 'SMR 6,13 (4,15–9,05)', 'cocaine_smr']],
    lhr: (v) => (v === 2 ? O(0.5 * ln(6.13), 0.5 * ln(7), 0, 0, 0, 0.5 * ln(3)) : O()) });

  add({ id: 'opioids', dom: 'subst', label: 'Opioïdes non prescrits', short: 'Opioïdes', kind: 'select', def: 0, options: [[0, 'Jamais'], [1, 'Occasionnel'], [2, 'Dépendance']], unc: [14.66, 12.82, 16.5],
    help: 'Même occasionnel, le risque de surdose est réel : ne consomme pas seul·e et garde de la naloxone. Ce risque n\'est pas chiffré ici.', lever: () => 0, att: 2, tau: 0.5, grade: 'C', refs: ['degenhardt2011', 'lewer2020'], formula: 'Dépendance : HR 4,8, calé sur la perte observée d\'environ 15 ans d\'espérance de vie à 18 ans (Lewer 2020). Occasionnel : aucun chiffre fiable, donc rien de compté.',
    effects: [['Dépendance', 'Mortalité', 'SMR 14,66 (12,82–16,50)', 'degenhardt2011'], ['Dépendance', 'Espérance de vie à 18 ans', '~ −15 ans', 'lewer2020']],
    lhr: (v) => (v === 2 ? O(ln(4.8), 0.5 * ln(3), 0, 0, 0, 0.5 * ln(4)) : O()) });

  // ——— Nutrition ———
  const food = (id, label, short, unit, min, max, step, def, lever, refs, formula, effects, key, help) =>
    add({ id, dom: 'food', label, short, unit, min, max, step, def, lever, att: 2, tau: 1.5, grade: 'B', refs, formula, effects, help,
      lhr: (v) => { const o = O(); Object.keys(K[key]).forEach((k) => (o[k] = K[key][k](v))); return o; } });
  food('fv', 'Fruits et légumes', 'Fruits & légumes', 'portions/j', 0, 12, 0.5, 3, (p) => Math.max(p.fv, 5), ['wang2021', 'mujcic2016'],
    'Courbe avec plateau à 5 portions/j (Wang 2021) : 0 → 1,12 ; 2 → 1,00 ; 5 et plus → 0,87.', [['5 vs 2 portions/j', 'Mortalité', 'HR 0,87 (0,85–0,90)', 'wang2021']], 'fv', '1 portion = 80 g (une pomme, une poignée de haricots verts). Sans compter les jus ni les pommes de terre.');
  food('wg', 'Céréales complètes', 'Complet', 'portions/j', 0, 8, 0.5, 1, (p) => Math.max(p.wg, 3), ['aune2016wg'],
    '90 g/j (≈ 3 portions) → RR 0,83 ; plateau 0,78.', [['90 g/j', 'Mortalité', 'RR 0,83 (0,77–0,90)', 'aune2016wg']], 'wg', 'Pain complet, flocons d\'avoine, riz brun (30 g sec).');
  food('nuts', 'Noix et oléagineux', 'Noix', 'poignées/sem', 0, 14, 1, 1, (p) => Math.max(p.nuts, 5), ['aune2016nuts'],
    '3/sem → 0,88 ; 5/sem → 0,81 ; plateau au-delà.', [['28 g/j', 'Mortalité', 'RR 0,78 (0,72–0,84)', 'aune2016nuts']], 'nuts', 'Une poignée = ~28 g.');
  food('meat', 'Viande rouge et transformée', 'Viande rouge', 'portions/sem', 0, 21, 1, 6, (p) => Math.min(p.meat, 3), ['schwingshackl2017'],
    '≤ 2/sem → 1,00 ; 7/sem → 1,10 ; 14/sem → 1,22. La charcuterie est plus nocive (RR 1,23 par portion/j) : l\'app ne la sépare pas encore.', [['Viande rouge, par portion/j', 'Mortalité', 'RR 1,10', 'schwingshackl2017'], ['Charcuterie, par portion/j', 'Mortalité', 'RR 1,23', 'schwingshackl2017']], 'meat', 'Bœuf, porc, agneau, charcuterie (100 g).');
  food('ssb', 'Boissons sucrées', 'Sodas', 'verres/sem', 0, 35, 1, 3, () => 0, ['malik2019'],
    '1 verre de 25 cl/j → 1,05 ; 2/j → 1,10 ; 4/j → 1,21 (portion de l\'étude : 355 ml).', [['≥ 2/j vs < 1/mois', 'Mortalité', 'HR 1,21 (1,13–1,28)', 'malik2019']], 'ssb', 'Sodas, jus sucrés, boissons énergisantes (25 cl).');
  food('upf', 'Aliments ultra-transformés', 'Ultra-transformés', '% calories', 0, 80, 5, 32, (p) => Math.min(p.upf, 15), ['lane2024'],
    '10 % → 1,00 ; 60 % → 1,21 ; plateau (étude : consommation la plus haute vs la plus basse).', [['Plus vs moins', 'Mortalité', 'RR 1,21 (1,15–1,27)', 'lane2024'], ['Plus vs moins', 'Troubles mentaux', 'OR 1,53', 'lane2024']], 'upf', 'France : ~30–35 % des calories en moyenne.');
  food('fish', 'Poisson', 'Poisson', 'portions/sem', 0, 7, 1, 1, (p) => Math.max(p.fish, 2), ['schwingshackl2017'],
    '0 → 1,01 ; 1/sem → 1,00 ; 7/sem → 0,94 (l\'étude donne 0,93 par portion par jour).', [['Par portion/j', 'Mortalité', 'RR 0,93', 'schwingshackl2017']], 'fish');
  add({ id: 'coffee', dom: 'food', label: 'Café', short: 'Café', unit: 'tasses/j', min: 0, max: 8, step: 0.5, def: 2, lever: null, att: 2, tau: 1.5, grade: 'C', refs: ['poole2017'],
    formula: 'Non compté : l\'association est trop mêlée aux autres habitudes pour en tirer des années.', effects: [['3–4 tasses/j', 'Mortalité', 'RR 0,83 (0,79–0,88), observationnel', 'poole2017']] });

  // ——— Corps ———
  add({ id: 'weight', dom: 'body', need: true, unc: [1.31, 1.29, 1.33], label: 'Poids (IMC)', short: 'Poids', unit: 'kg', min: 35, max: 200, step: 0.5, def: 74,
    help: 'L\'IMC est calculé avec la taille.', lever: (p) => { const b = bmiOf(p), h2 = Math.pow(p.height / 100, 2); return b > 25 ? Math.round(24.5 * h2 * 2) / 2 : b < 18.5 ? Math.round(20 * h2 * 2) / 2 : p.weight; },
    att: 1, tau: 0.5, grade: 'A', refs: ['gbmc2016', 'danaei2014', 'peeters2003', 'luppino2010', 'jayedi2022dt2'],
    formula: 'Courbe en U autour d\'un nadir de 22 (≤ 50 ans) à 24 (≥ 70 ans). Au-dessus : +2,5 → 1,07 ; +5 → 1,20 ; +8,75 → 1,45 ; +13,75 → 1,94 ; +21,25 → 2,76 ; hommes × 1,40, femmes × 0,95 (log). En dessous : −3,7 → 1,13 ; −5,5 → 1,51, × 0,5 car la maigreur révèle souvent une maladie. Réduit quand tension, HbA1c ou LDL sont connus (une partie de l\'effet passe par eux).',
    effects: [['+5 kg/m² au-dessus de 25', 'Mortalité', 'HR 1,31 (1,29–1,33)', 'gbmc2016'], ['30–35', 'Mortalité', 'HR 1,45 (1,41–1,48)', 'gbmc2016'], ['35–40', 'Mortalité', 'HR 1,94 (1,87–2,01)', 'gbmc2016'], ['40–60', 'Mortalité', 'HR 2,76 (2,60–2,92)', 'gbmc2016'], ['+5 kg/m²', 'DT2', 'RR 1,72 (1,65–1,81)', 'jayedi2022dt2'], ['IMC ≥ 30 à 40 ans', 'Espérance de vie', '−3 à −7 ans', 'peeters2003'], ['Obésité', 'Dépression', 'OR 1,55', 'luppino2010']],
    lhr: (v, p) => {
      const b = v / Math.pow(p.height / 100, 2), d = b - bmiNadir(p);
      const m = d >= 0 ? K.bmiUp(d) * (p.sex === 'F' ? 0.95 : 1.4) : K.bmiDown(-d) * 0.5;
      const a = age(p);
      return O(m, ln(1.24) * Math.max(0, d) / 5, ln(1.72) * Math.max(0, b - 21) / 5, a < 65 ? ln(1.33) * ramp(b, 25, 32) : 0, ln(1.1) * Math.max(0, d) / 5, ln(1.5) * ramp(b, 27, 35));
    } });

  add({ id: 'waist', dom: 'body', label: 'Tour de taille', short: 'Taille', unit: 'cm', min: 50, max: 170, step: 1, def: null, opt: true, adv: true, unc: [1.17, 1.13, 1.22],
    help: 'Mesuré au niveau du nombril, en expirant.', lever: (p) => (p.waist != null ? Math.min(p.waist, Math.round((p.sex === 'F' ? K.waistF : K.waistM)(bmiOf(p)))) : null), att: 1, tau: 0.5, grade: 'B', refs: ['jayedi2020', 'ross2020'],
    formula: 'Excès par rapport au seuil attendu pour ton IMC (homme : 90 cm à 22, 100 à 27,5, 110 à 32,5 ; femme : 80, 90, 105) : ln(1,17) par 10 cm, plafonné à +30 cm. L\'effet publié est déjà ajusté sur l\'IMC.',
    effects: [['+10 cm, à IMC égal', 'Mortalité', 'HR 1,17 (1,13–1,22)', 'jayedi2020'], ['+10 cm, tous modèles', 'Mortalité', 'HR 1,11 (1,08–1,13)', 'jayedi2020']],
    lhr: (v, p) => { const x = clamp(v - (p.sex === 'F' ? K.waistF : K.waistM)(bmiOf(p)), 0, 30) / 10; return O(ln(1.17) * x, ln(1.17) * x, 0.5 * ln(1.3) * x, 0, 0, 0); } });

  // ——— Clinique ———
  add({ id: 'sbp', dom: 'clin', label: 'Pression artérielle systolique', short: 'PAS', unit: 'mmHg', min: 85, max: 210, step: 1, def: null, opt: true, unc: [0.87, 0.84, 0.91],
    help: 'Moyenne de plusieurs mesures au repos.', lever: (p) => (p.sbp != null && clinicSbp(p) >= 140 ? 130 : null), att: 1, tau: 0.5, grade: 'A', refs: ['ettehad2016', 'brunstrom2018', 'bplttc2021', 'lewington2002', 'niiranen2013'],
    formula: 'Mortalité : 120 → 1,00 ; 140 → 1,15 ; 160 → 1,52 ; 180 → 2,01 (pente des essais, moitié sous 140 : traiter sous 140 n\'y réduit pas la mortalité). MCV : ln(1,25) par 10 mmHg au-dessus de 115. Mesure à la maison convertie : 127 ≈ 130, 133 ≈ 140, 145 ≈ 160 à la clinique.',
    effects: [['−10 mmHg', 'Mortalité', 'RR 0,87 (0,84–0,91)', 'ettehad2016'], ['Traiter sous 140', 'Mortalité', 'RR 0,98 (0,90–1,06)', 'brunstrom2018'], ['−10 mmHg', 'MCV majeure', 'RR 0,80 (0,77–0,83)', 'ettehad2016'], ['−10 mmHg', 'AVC', 'RR 0,73 (0,68–0,77)', 'ettehad2016'], ['+20 mmHg', 'Mortalité AVC & CI', '× 2', 'lewington2002'], ['−5 mmHg, sans antécédent CV', 'MCV majeure', 'HR 0,91 (0,89–0,94)', 'bplttc2021']],
    lhr: (v0, p) => { const v = clinicSbp(p, v0); return O(K.sbp(v), ln(1.25) * Math.max(0, v - 115) / 10, 0, (age(p) < 70 ? ln(1.15) : ln(1.05)) * Math.max(0, v - 120) / 10, 0, 0); } });
  add({ id: 'sbp_src', dom: 'clin', parent: 'sbp', label: 'Tension mesurée où ?', short: 'Lieu de mesure', kind: 'select', def: 'clinique', adv: true, lever: null, showIf: (p) => p.sbp != null, grade: 'A', refs: ['niiranen2013'],
    options: [['clinique', 'À la clinique'], ['maison', 'À la maison']], help: 'À la maison, la tension est en moyenne 7 mmHg plus basse : l\'app en tient compte.' });
  function clinicSbp(p, v) { const x = v == null ? p.sbp : v; return p.sbp_src === 'maison' && x > 120 ? Math.max(120, x > 145.4 ? 160 + (x - 145.4) * (20 / 12) : K.home(x)) : x; }

  add({ id: 'ldl', dom: 'clin', unc: [0.90, 0.87, 0.93], label: 'LDL-cholestérol', short: 'LDL', unit: 'g/L', min: 0.3, max: 3.2, step: 0.05, def: null, opt: true,
    help: 'Bilan lipidique (g/L). 1 g/L = 2,59 mmol/L.', lever: (p) => (p.ldl != null && p.ldl > 1.15 ? 1.0 : null), att: 1, tau: 1, grade: 'A', refs: ['ctt2010', 'ctt2012', 'johannesen2020'],
    formula: 'Relation monotone issue des ECR (choix interventionnel, MASTER §9) : mortalité ln(1/0,91) par mmol/L au-dessus de 2,0 (0,90 si antécédent CV) ; MCV ln(1/0,78) par mmol/L au-dessus de 1,8.',
    effects: [['−1 mmol/L (statines)', 'Événements vasculaires', 'RR 0,78 (0,76–0,80)', 'ctt2010'], ['−1 mmol/L', 'Mortalité', 'RR 0,90 (0,87–0,93)', 'ctt2010'], ['−1 mmol/L, sans maladie CV', 'Mortalité', 'RR 0,91 (0,85–0,97)', 'ctt2012'], ['LDL < 70 mg/dL (obs.)', 'Mortalité', 'HR 1,25 (1,15–1,36), confusion', 'johannesen2020'], ['Nadir observationnel', 'Mortalité', '3,4–3,9 mmol/L', 'johannesen2020']],
    lhr: (v, p) => { const mm = v * LDL_MMOL; return O(ln(1 / (p.cvd_hist ? 0.9 : 0.91)) * Math.max(0, mm - 2.0), ln(1 / 0.78) * Math.max(0, mm - 1.8), 0, 0, 0, 0); } });

  add({ id: 'hdl', dom: 'clin', label: 'HDL-cholestérol', short: 'HDL', unit: 'g/L', min: 0.2, max: 1.2, step: 0.01, def: null, opt: true, adv: true, unc: [1.11, 1.08, 1.14],
    lever: null, att: 1, tau: 1, grade: 'C', refs: ['morland2023', 'madsen2017'], formula: 'Courbe en U (Mørland 2023, 344 556 personnes), nadir ~1,4 mmol/L, poids 0,5 : marqueur, pas une cause (randomisation mendélienne).',
    effects: [['30–39 mg/dL', 'Mortalité', 'HR 1,11 (1,08–1,14)', 'morland2023'], ['80–89 mg/dL', 'Mortalité', 'HR 1,10 (1,05–1,15)', 'morland2023'], ['≥ 3,0 mmol/L (H)', 'Mortalité', 'HR 2,06 (1,44–2,95)', 'madsen2017']],
    lhr: (v) => { const mm = v * LDL_MMOL; return O(0.5 * K.hdl.m(mm), 0.5 * K.hdl.cvd(mm), 0, 0, 0, 0); } });

  add({ id: 'tg', dom: 'clin', label: 'Triglycérides', short: 'TG', unit: 'g/L', min: 0.3, max: 6, step: 0.05, def: null, opt: true, adv: true,
    lever: (p) => (p.tg != null && p.tg > 1.5 ? 1.0 : null), att: 1, tau: 0.5, grade: 'C', refs: ['hokanson1996', 'erfc2009'],
    formula: 'Risque CV seulement : 30 % de l\'effet brut (H ln 1,32, F ln 1,76 par mmol/L au-dessus de 1,7), non significatif après ajustement HDL/non-HDL. Rien de compté si LDL et HDL sont connus.',
    effects: [['+1 mmol/L (brut)', 'MCV', 'RR 1,32 (H) / 1,76 (F)', 'hokanson1996'], ['Après ajustement', 'MCV', 'Non significatif', 'erfc2009']],
    lhr: (v, p) => O(0, (p.ldl != null && p.hdl != null ? 0 : 0.3) * (p.sex === 'F' ? ln(1.76) : ln(1.32)) * Math.max(0, v * TG_MMOL - 1.7), 0, 0, 0, 0) });

  add({ id: 'hba1c', dom: 'clin', label: 'HbA1c', short: 'HbA1c', unit: '%', min: 4, max: 13, step: 0.1, def: null, opt: true, unc: [1.59, 1.34, 1.89],
    help: 'Hémoglobine glyquée. Si inconnue, la glycémie à jeun est utilisée.', lever: (p) => (p.hba1c == null ? null : p.diabetes ? (p.hba1c > 7 && p._age < 75 ? Math.max(7, p.hba1c - 1) : null) : p.hba1c > 5.7 ? Math.max(5.6, +(p.hba1c - 0.5).toFixed(1)) : null), att: 1, tau: 0.5, grade: 'A', refs: ['selvin2010', 'zhangy2012', 'zoungas2012', 'wan2020', 'cavero2017', 'cheng2011', 'stratton2000', 'erfc2011'],
    formula: 'Sans diagnostic (Selvin 2010) : 5,25 → 1,00 ; 5,75 → 1,18 ; 6,25 → 1,59 ; 7 → 1,65. Sous 5 %, l\'étude trouve 1,48, sans doute lié à d\'autres maladies : l\'app ne retient que 1,10, par prudence. Diabète diagnostiqué : 1,60 jusqu\'à 7 %, puis × 1,15 par point (Zhang 2012), sans rétrécissement. Diabète sans HbA1c : ln(1,8). Aucun gain compté sous 7 % en cas de diabète, ni après 75 ans : la cible se choisit avec le médecin.',
    effects: [['6,0–6,4 % vs 5,0–5,4 %', 'Mortalité', 'HR 1,59 (1,34–1,89)', 'selvin2010'], ['5,5–5,9 %', 'Mortalité', 'HR 1,18 (1,04–1,35)', 'selvin2010'], ['+1 %, diabète', 'Mortalité', 'RR 1,15 (1,11–1,20)', 'zhangy2012'], ['+1 % au-dessus de 7 %, DT2', 'MCV', 'HR 1,21 (1,18–1,23)', 'wan2020'], ['−1 % HbA1c', 'Infarctus', '−14 %', 'stratton2000'], ['5,5–5,9 % vs < 4,5 %', 'DT2 incident', 'OR 4,87', 'cheng2011'], ['Diabète', 'Mortalité', 'HR 1,80 (1,71–1,90)', 'erfc2011']],
    lhr: (v, p) => glyc(p) });
  add({ id: 'glucose', dom: 'clin', label: 'Glycémie à jeun', short: 'Glycémie', unit: 'g/L', min: 0.6, max: 3, step: 0.01, def: null, opt: true, adv: true, lever: (p) => (p.hba1c == null && !p.diabetes && p.glucose != null && p.glucose > 1.0 ? 0.95 : null), att: 1, tau: 0.5, grade: 'A', refs: ['erfc2011'], help: 'Utilisée seulement si l\'HbA1c est inconnue. À partir de 1,26 g/L (7,0 mmol/L), à confirmer avec un médecin.' });
  add({ id: 'diabetes', dom: 'clin', need: true, unc: [1.80, 1.71, 1.90], label: 'Diabète diagnostiqué', short: 'Diabète', kind: 'bool', def: false, lever: null, att: 1, tau: 0, grade: 'A', refs: ['erfc2011'] });
  // Seul un diabète diagnostiqué compte comme maladie. Une valeur élevée sans diagnostic suit sa propre courbe, à confirmer avec un médecin.
  const isDiab = (p) => !!p.diabetes;
  const DM = O(ln(1.8), ln(2.32), 0, ln(1.6), ln(1.25), ln(1.4));
  function glyc(p) {
    const a = p.hba1c;
    if (isDiab(p)) {
      if (a == null) return Object.assign({}, DM);
      const o = O(); Object.keys(K.hba1cDm).forEach((k) => (o[k] = K.hba1cDm[k](a))); return o;
    }
    if (a == null) return p.glucose != null ? O(K.glucose(p.glucose), K.glucose(p.glucose), K.hba1c.t2d(5.25 + clamp((p.glucose - 1) / 0.26, 0, 1) * 1.2), 0, 0, 0) : O();
    const o = {}; OUTCOMES.forEach((k) => (o[k] = K.hba1c[k](a))); return o;
  }

  add({ id: 'rhr', dom: 'clin', label: 'Fréquence cardiaque au repos', short: 'FC repos', unit: 'bpm', min: 38, max: 120, step: 1, def: null, opt: true, adv: true, unc: [1.09, 1.07, 1.12],
    help: 'Éveillé·e, assis·e et calme depuis 5 minutes, pas le minimum de la nuit.', lever: null, att: 1, tau: 0.5, grade: 'B', refs: ['zhang2016', 'aune2017rhr', 'jensen2013'], formula: 'Mortalité ln(1,09) par 10 bpm au-dessus de 45 ; MCV ln(1,08) au-dessus de 60 ; × 0,75 si la VO2max est connue (la plus grande part persiste après ajustement).',
    effects: [['+10 bpm', 'Mortalité', 'RR 1,09 (1,07–1,12)', 'zhang2016'], ['> 80 vs plus bas', 'Mortalité', 'RR 1,45 (1,34–1,57)', 'zhang2016']],
    lhr: (v, p) => { const w = p.vo2max != null || p._vo2k ? 0.75 : 1; return O(w * ln(1.09) * Math.max(0, v - 45) / 10, w * ln(1.08) * Math.max(0, v - 60) / 10, 0, 0, 0, 0); } });

  add({ id: 'cvd_hist', dom: 'clin', need: true, unc: [2.0, 1.9, 2.2], label: 'Antécédent cardiovasculaire', short: 'Antécédent CV', kind: 'bool', def: false, lever: null, att: 1, tau: 0, grade: 'A', refs: ['erfc2015'],
    help: 'Infarctus, AVC, angor, artériopathie.', formula: 'Mortalité ln(2,0), MCV ln(2,5), démence ln(1,3), dépression ln(1,5). Diagnostic : ni rétrécissement ni atténuation avec l\'âge. L\'étude porte sur l\'infarctus et l\'AVC.',
    effects: [['Infarctus', 'Mortalité', 'HR 2,0 (1,9–2,2)', 'erfc2015'], ['AVC', 'Mortalité', 'HR 2,1 (2,0–2,2)', 'erfc2015'], ['Deux maladies (diabète, infarctus, AVC) à 60 ans', 'Espérance de vie', '−12 ans', 'erfc2015']],
    lhr: (v) => (v ? O(ln(2.0), ln(2.5), 0, ln(1.3), 0, ln(1.5)) : O()) });

  add({ id: 'egfr', dom: 'clin', label: 'Fonction rénale (DFG estimé)', short: 'DFGe', unit: 'ml/min/1,73 m²', min: 10, max: 130, step: 1, def: null, opt: true, adv: true, unc: [1.57, 1.39, 1.78],
    help: 'Sur ton bilan sanguin, à côté de la créatinine. Sous 60, parles-en à ton médecin.', lever: null, att: 0, tau: 1, grade: 'A', refs: ['matsushita2010', 'grams2023'],
    formula: '75 et plus → 1,00 ; 60 → 1,18 ; 45 → 1,57 ; 15 → 3,14 (plus d\'un million de personnes ; ajusté sur diabète, tension et maladie cardiaque).',
    effects: [['60 vs 95', 'Mortalité', 'HR 1,18 (1,05–1,32)', 'matsushita2010'], ['45 vs 95', 'Mortalité', 'HR 1,57 (1,39–1,78)', 'matsushita2010'], ['15 vs 95', 'Mortalité', 'HR 3,14 (2,39–4,13)', 'matsushita2010']],
    lhr: (v) => O(K.egfr.m(v), K.egfr.cvd(v)) });
  add({ id: 'acr', dom: 'clin', label: 'Albumine dans l\'urine (ratio albumine/créatinine)', short: 'RAC', unit: 'mg/mmol', min: 0.3, max: 100, step: 0.1, def: null, opt: true, adv: true, unc: [1.63, 1.50, 1.77],
    help: 'Analyse d\'urine. 1 mg/mmol = 8,8 mg/g. Au-dessus de 3, parles-en à ton médecin.', lever: null, att: 0, tau: 1, grade: 'A', refs: ['matsushita2010'],
    formula: '0,6 → 1,00 ; 1,1 → 1,20 ; 3,4 → 1,63 ; 33,9 → 2,22 mg/mmol, interpolé sur le logarithme. S\'ajoute à la fonction rénale.',
    effects: [['1,1 vs 0,6 mg/mmol', 'Mortalité', 'HR 1,20 (1,15–1,26)', 'matsushita2010'], ['3,4 mg/mmol', 'Mortalité', 'HR 1,63 (1,50–1,77)', 'matsushita2010'], ['33,9 mg/mmol', 'Mortalité', 'HR 2,22 (1,97–2,51)', 'matsushita2010']],
    lhr: (v) => { const x = curve([[ln(0.6), 1], [ln(1.1), 1.2], [ln(3.4), 1.63], [ln(33.9), 2.22]])(ln(Math.max(0.1, v))); return O(x, x); } });

  // ——— Esprit & liens ———
  add({ id: 'stress', dom: 'mind', label: 'Stress perçu', short: 'Stress', unit: '/10', min: 0, max: 10, step: 1, def: 5, unc: [1.17, 1.06, 1.29],
    help: 'Le mois dernier, à quel point vous êtes-vous senti·e dépassé·e ? (≈ PSS-10 ÷ 4)', lever: (p) => Math.min(p.stress, 3), att: 2, tau: 0.5, grade: 'C', refs: ['santosa2021', 'russ2012', 'franks2021'],
    formula: 'Rampe de 3 à 10 : mortalité jusqu\'à ln(1,17), MCV ln(1,22), démence ln(1,44), dépression ln(2,0). Échelle 0–10 de l\'app : approximation. Domaine Esprit : le facteur le plus fort + 30 % des autres.',
    effects: [['Stress élevé (PURE)', 'Mortalité', 'HR 1,17 (1,06–1,29)', 'santosa2021'], ['Stress élevé (PURE)', 'MCV', 'HR 1,22 (1,08–1,37)', 'santosa2021'], ['Stress perçu élevé', 'Démence', 'HR 1,44 (1,07–1,95)', 'franks2021']],
    lhr: (v) => { const r = ramp(v, 3, 10); return O(r * ln(1.17), r * ln(1.22), 0, r * ln(1.44), 0, r * ln(2.0)); } });

  add({ id: 'phq', dom: 'mind', label: 'Humeur dépressive (PHQ-9)', short: 'Humeur', unit: '/27', min: 0, max: 27, step: 1, def: 4, unc: [1.38, 1.29, 1.47],
    help: 'Score PHQ-9. ≥ 10 : parles-en à un·e professionnel·le. En détresse : Canada 9-8-8 (appel ou texto), Québec 1 866 277-3553, France 3114.', lever: null, att: 2, tau: 0.5, grade: 'C', refs: ['machado2018', 'russ2012', 'cuijpers2014', 'livingston2020'],
    formula: 'Rampe de 4 à 14 (prolongée jusqu\'à 1,2×) : mortalité ln(1,38), MCV ln(1,30), démence ln(1,6), DT2 ln(1,3). Lien de cause à effet non prouvé : aucune année promise en soignant l\'humeur, c\'est important pour d\'autres raisons.',
    effects: [['Dépression, ajusté sur les maladies', 'Mortalité', 'HR 1,38 (1,29–1,47)', 'machado2018'], ['Détresse élevée vs aucune', 'Mortalité', 'HR 1,67 ajusté', 'russ2012'], ['Dépression', 'Mortalité', 'RR 1,52 (1,45–1,59), corrigé du biais de publication', 'cuijpers2014'], ['Dépression', 'Démence', 'RR ~1,9', 'livingston2020']],
    lhr: (v) => { const r = clamp((v - 4) / 10, 0, 1.2); return O(r * ln(1.38), r * ln(1.3), r * ln(1.3), r * ln(1.6), 0, ln(3) * ramp(v, 5, 15)); } });

  add({ id: 'lonely', dom: 'mind', label: 'Sentiment de solitude', short: 'Solitude', unit: '/10', min: 0, max: 10, step: 1, def: 3,
    help: '0 = jamais seul·e, 10 = seul·e en permanence.', lever: (p) => Math.min(p.lonely, 2), att: 2, tau: 0.5, grade: 'B', unc: [1.14, 1.08, 1.20], refs: ['wang2023', 'ricouribe2018', 'valtorta2016', 'wangl2025', 'wangs2023', 'shen2022'],
    formula: 'Rampe de 3 à 8 : mortalité ln(1,14), MCV ln(1,17), démence ln(1,04) (l\'essentiel passe par la dépression), dépression ln(2,0). Échelle de l\'app : approximation.',
    effects: [['Solitude', 'Mortalité', 'HR 1,14 (1,08–1,20)', 'wang2023'], ['Solitude', 'Mortalité', 'HR 1,22 (1,10–1,35)', 'ricouribe2018'], ['Isolement/solitude', 'MCV', 'HR 1,17 (1,10–1,25)', 'wangl2025'], ['Solitude', 'Démence', 'RR 1,42 (1,26–1,60)', 'wangs2023']],
    lhr: (v) => { const r = clamp((v - 3) / 5, 0, 1); return O(r * ln(1.14), r * ln(1.17), 0, r * ln(1.04), 0, r * ln(2.0)); } });

  add({ id: 'social', dom: 'mind', label: 'Liens sociaux', short: 'Liens', unit: '/10', min: 0, max: 10, step: 1, def: 5,
    help: 'Proches sur qui compter, contacts réguliers, activités de groupe. 0 = isolé·e.', lever: (p) => Math.max(p.social, 7), att: 2, tau: 0.5, grade: 'B', refs: ['wang2023', 'holtlunstad2010', 'shen2022'],
    unc: [1.32, 1.26, 1.39], formula: '0 → 1,32 (isolement) ; 2 → 1,25 ; 5 → 1,00 ; 8 → 0,93 ; 10 → 0,90. Échelle de l\'app : approximation.',
    effects: [['Isolement social', 'Mortalité', 'HR 1,32 (1,26–1,39)', 'wang2023'], ['Relations fortes', 'Survie', 'OR 1,50', 'holtlunstad2010'], ['Isolement', 'Démence', 'HR 1,26 (1,15–1,37)', 'shen2022']],
    lhr: (v) => { const o = O(); Object.keys(K.social).forEach((k) => (o[k] = K.social[k](v))); return o; } });

  add({ id: 'ls', dom: 'mind', label: 'Satisfaction de vie', short: 'Satisfaction', unit: '/10', min: 0, max: 10, step: 1, def: 7,
    help: 'Dans l\'ensemble, êtes-vous satisfait·e de votre vie ?', lever: null, att: 2, tau: 0.5, grade: 'C', refs: ['genecov2026', 'martinmaria2017', 'zaninotto2019', 'kou2025'],
    unc: [0.90, 0.85, 0.95], formula: 'ln(0,90) par écart-type (≈ 2 points, approximation), de 3 à 10. Une partie reflète simplement la santé.', effects: [['+1 ET de satisfaction', 'Mortalité', 'HR 0,82 ; 0,90 (0,85–0,95) corrigé du biais de publication', 'genecov2026'], ['Haut vs bas (ELSA)', 'EV sans incapacité (F, 50 ans)', '+10,6 ans', 'zaninotto2019'], ['Faible vs haute', 'MCV', 'HR 1,84 (1,63–2,07)', 'kou2025']],
    lhr: (v) => { const z = clamp((v - 7) / 2, -2, 1.5); return O(ln(0.9) * z, ln(0.86) * z, 0, 0, 0, ln(0.6) * z); } });

  add({ id: 'optimism', dom: 'mind', label: 'Optimisme', short: 'Optimisme', unit: '/10', min: 0, max: 10, step: 1, def: 6, lever: null, att: 2, tau: 0.5, grade: 'C', refs: ['rozanski2019'],
    unc: [0.90, 0.83, 0.97], formula: 'Mortalité ln(0,90) × (x − 5)/10 ; événements CV ln(0,77) × (x − 5)/10 (valeurs corrigées du biais de publication). Échelle de l\'app : approximation.',
    effects: [['Haut vs bas', 'Mortalité', 'RR 0,86 (0,80–0,92)', 'rozanski2019'], ['Haut vs bas', 'Événements CV', 'RR 0,65 (0,51–0,78)', 'rozanski2019']],
    lhr: (v) => O(ln(0.9) * (v - 5) / 10, ln(0.77) * (v - 5) / 10, 0, 0, 0, ln(0.8) * (v - 5) / 5) });

  add({ id: 'purpose', dom: 'mind', label: 'Sens / but dans la vie', short: 'Sens', unit: '/10', min: 0, max: 10, step: 1, def: 6, lever: null, att: 2, tau: 0.5, grade: 'C', refs: ['cohen2016', 'sutin2021'],
    unc: [0.83, 0.75, 0.91], formula: 'Mortalité ln(0,83) × (x − 5)/10 ; démence ln(0,81) × (x − 5)/10.', effects: [['Haut vs bas', 'Mortalité', 'RR 0,83 (0,75–0,91)', 'cohen2016'], ['Sens de la vie', 'Démence', 'HR 0,77 (0,73–0,81)', 'sutin2021']],
    lhr: (v) => O(ln(0.83) * (v - 5) / 10, ln(0.83) * (v - 5) / 10, 0, ln(0.81) * (v - 5) / 10, 0, ln(0.8) * (v - 5) / 10) });

  add({ id: 'meditation', dom: 'mind', label: 'Méditation / pleine conscience', short: 'Méditation', unit: 'min/sem', min: 0, max: 420, step: 10, def: 0, lever: null, wlever: 70, tau: 0.25, grade: 'C', refs: ['khoury2015'],
    formula: 'Aucun effet sur la mortalité modélisé. Stress : −1,2 point à 150 min/sem (MBSR, d ≈ 0,5).', effects: [['MBSR', 'Stress', 'Hedges g ≈ 0,5', 'khoury2015']] });
  add({ id: 'nature', dom: 'mind', label: 'Temps dans la nature', short: 'Nature', unit: 'min/sem', min: 0, max: 900, step: 10, def: 60, lever: null, wlever: 120, tau: 0.25, grade: 'C', refs: ['white2019'],
    formula: 'Bien-être : +0,2 point à ≥ 120 min/sem. Aucun effet sur la mortalité modélisé.', effects: [['≥ 120 min/sem', 'Bonne santé / bien-être', 'OR ~1,2–1,6', 'white2019']] });

  // ——— Contexte ———
  add({ id: 'edu', dom: 'ctx', label: 'Années d\'études', short: 'Études', unit: 'ans', min: 5, max: 22, step: 1, def: 13, lever: null, att: 0, tau: 1, grade: 'B', refs: ['balaj2024', 'livingston2020'],
    help: 'Depuis l\'entrée à l\'école primaire (bac = 12).',
    unc: [0.981, 0.98, 0.982], formula: 'Mortalité : ln(1 − r) × (années − 12), jusqu\'à 18 ans d\'études, r = 2,9 % (< 50 ans), 1,9 % (50–69), 0,8 % (≥ 70). Démence : ln(1,6) si études < 12 ans (proportionnel).',
    effects: [['+1 année', 'Mortalité adulte', '−1,9 % (1,8–2,0)', 'balaj2024'], ['18–49 ans', 'Mortalité', '−2,9 % par année', 'balaj2024'], ['Faible éducation', 'Démence', 'RR 1,6', 'livingston2020']],
    lhr: (v0, p) => { const v = Math.min(v0, 18), a = age(p), r = a < 50 ? 0.029 : a < 70 ? 0.019 : 0.008; return O(ln(1 - r) * (v - 12), ln(1 - r) * (v - 12), 0, ln(1.6) * clamp((12 - v) / 6, 0, 1), 0, ln(1.2) * clamp((12 - v) / 6, 0, 1)); } });

  add({ id: 'income', dom: 'ctx', label: 'Position de revenu', short: 'Revenu', unit: 'centile', min: 1, max: 99, step: 1, def: 50, lever: null, att: 2, tau: 1, grade: 'B', refs: ['stringhini2017', 'killingsworth2023'],
    help: '50 = revenu médian de votre pays.', unc: [1.26, 1.21, 1.32], formula: 'Mortalité −0,0029 × (centile − 50) (bas vs haut : HR 1,26 entièrement ajusté). L\'étude classe d\'après la profession : approximation pour le revenu.',
    effects: [['SSE bas vs haut', 'Mortalité', 'HR 1,42 (1,38–1,45) ; 1,26 ajusté', 'stringhini2017']],
    lhr: (v) => O(-0.0029 * (v - 50), -0.0025 * (v - 50), -0.003 * (v - 50), 0, 0, ln(1.5) * clamp((50 - v) / 45, 0, 1)) });

  add({ id: 'pm25', dom: 'ctx', label: 'Pollution de l\'air (PM2,5)', short: 'PM2,5', unit: 'µg/m³', min: 2, max: 60, step: 1, def: 10, lever: null, att: 2, tau: 1, grade: 'B', refs: ['chenhoek2020'],
    help: 'Moyenne annuelle de votre commune (OMS : ≤ 5). Paris ~ 11–13, campagne ~ 6–8.', unc: [1.08, 1.06, 1.09], formula: 'ln(1,08) par 10 µg/m³ au-dessus de 5.',
    effects: [['+10 µg/m³', 'Mortalité', 'RR 1,08 (1,06–1,09)', 'chenhoek2020']],
    lhr: (v) => { const x = Math.max(0, v - 5) / 10; return O(ln(1.08) * x, ln(1.11) * x, ln(1.1) * x, ln(1.1) * x, ln(1.05) * x, 0); } });

  add({ id: 'parents', dom: 'ctx', label: 'Longévité parentale', short: 'Parents', unit: 'ans', min: 40, max: 105, step: 1, def: null, opt: true, adv: true, lever: null, att: 2, tau: 0, grade: 'B', unc: [0.83, 0.78, 0.89], refs: ['pilling2016'],
    help: 'Âge atteint par le parent ayant vécu le plus longtemps (ou son âge actuel).', formula: 'ln(0,83) par décennie autour de 82 ans, de 70 à 100 ans. Un parent encore vivant ne compte qu\'à partir de 82 ans : avant, on ne sait pas. Non modifiable.',
    effects: [['+1 décennie au-delà de 70 ans', 'Mortalité', '−17 %', 'pilling2016'], ['+1 décennie', 'Mortalité cardiaque', '−20 %', 'pilling2016']],
    lhr: (v, p) => { const x = (clamp(v, 70, 100) - 82) / 10; return p.parents_alive && x < 0 ? O() : O(ln(0.83) * x, ln(0.8) * x, 0, 0, 0, 0); } });
  add({ id: 'parents_alive', dom: 'ctx', parent: 'parents', label: 'Ce parent est toujours vivant', short: 'Parent vivant', kind: 'bool', def: false, adv: true, lever: null, showIf: (p) => p.parents != null, grade: 'B', refs: ['pilling2016'] });

  LS.VARS = V;
  LS.VAR = Object.fromEntries(V.map((v) => [v.id, v]));
  LS.OUTCOMES = OUTCOMES;
  const waistRef = (p) => (p.sex === 'F' ? K.waistF : K.waistM)(bmiOf(p));
  LS.util = { waistRef, clamp, ramp, curve, lin, bmiOf, expectedVO2, expectedGrip, bmiNadir, isDiab, drinkG, clinicSbp };

  /* ---------- Pays (espérance de vie à la naissance, HALE / EV) ---------- */
  const SRC = 'OMS GHO 2021 (EV et HALE à la naissance)';
  LS.COUNTRIES = {
    FR: { label: 'France', e0: { M: 80.3, F: 85.9 }, hale: { M: 0.897, F: 0.871 }, src: 'INSEE 2025 ; OMS HALE 2021' },
    BE: { label: 'Belgique', e0: { M: 80.1, F: 84.3 }, hale: { M: 0.89, F: 0.87 }, src: 'Statbel 2024 (approx.)' },
    CH: { label: 'Suisse', e0: { M: 82.2, F: 85.8 }, hale: { M: 0.89, F: 0.87 }, src: 'OFS 2024 (approx.)' },
    CA: { label: 'Canada', e0: { M: 79.5, F: 84.0 }, hale: { M: 0.89, F: 0.87 }, src: 'Statistique Canada 2023 (approx.)' },
    QC: { label: 'Québec', e0: { M: 81.0, F: 84.7 }, hale: { M: 0.89, F: 0.87 }, src: 'ISQ 2024 (approx.)' },
    UK: { label: 'Royaume-Uni', e0: { M: 78.8, F: 82.8 }, hale: { M: 0.88, F: 0.86 }, src: 'ONS 2021–23 (approx.)' },
    US: { label: 'États-Unis', e0: { M: 76.5, F: 81.4 }, hale: { M: 0.86, F: 0.85 }, src: 'CDC 2024 (approx.)' },
    /* Pays ajoutés (A1) : OMS Global Health Observatory, estimations 2021 ; HALE exprimé en rapport HALE / EV. */
    AE: { label: 'Émirats arabes unis', e0: { M: 79.7, F: 81.9 }, hale: { M: 0.866, F: 0.832 }, src: SRC },
    AF: { label: 'Afghanistan', e0: { M: 59.4, F: 61.4 }, hale: { M: 0.833, F: 0.809 }, src: SRC },
    AG: { label: 'Antigua-et-Barbuda', e0: { M: 73.7, F: 78.6 }, hale: { M: 0.868, F: 0.845 }, src: SRC },
    AL: { label: 'Albanie', e0: { M: 74.2, F: 79.2 }, hale: { M: 0.873, F: 0.851 }, src: SRC },
    AM: { label: 'Arménie', e0: { M: 69.5, F: 76.7 }, hale: { M: 0.878, F: 0.849 }, src: SRC },
    AO: { label: 'Angola', e0: { M: 61.2, F: 65.6 }, hale: { M: 0.871, F: 0.84 }, src: SRC },
    AR: { label: 'Argentine', e0: { M: 71.1, F: 77.1 }, hale: { M: 0.88, F: 0.85 }, src: SRC },
    AT: { label: 'Autriche', e0: { M: 78.6, F: 83.3 }, hale: { M: 0.869, F: 0.844 }, src: SRC },
    AU: { label: 'Australie', e0: { M: 81.3, F: 84.9 }, hale: { M: 0.851, F: 0.824 }, src: SRC },
    AZ: { label: 'Azerbaïdjan', e0: { M: 69.3, F: 74.7 }, hale: { M: 0.883, F: 0.854 }, src: SRC },
    BA: { label: 'Bosnie-Herzégovine', e0: { M: 72.2, F: 77.2 }, hale: { M: 0.868, F: 0.848 }, src: SRC },
    BB: { label: 'Barbade', e0: { M: 75.1, F: 79 }, hale: { M: 0.871, F: 0.846 }, src: SRC },
    BD: { label: 'Bangladesh', e0: { M: 70.7, F: 73.7 }, hale: { M: 0.873, F: 0.837 }, src: SRC },
    BF: { label: 'Burkina Faso', e0: { M: 60.3, F: 65.1 }, hale: { M: 0.879, F: 0.845 }, src: SRC },
    BG: { label: 'Bulgarie', e0: { M: 68, F: 75 }, hale: { M: 0.881, F: 0.857 }, src: SRC },
    BI: { label: 'Burundi', e0: { M: 62.2, F: 66.1 }, hale: { M: 0.873, F: 0.852 }, src: SRC },
    BJ: { label: 'Bénin', e0: { M: 61.3, F: 65.5 }, hale: { M: 0.884, F: 0.852 }, src: SRC },
    BN: { label: 'Brunei', e0: { M: 75.4, F: 78.4 }, hale: { M: 0.881, F: 0.866 }, src: SRC },
    BO: { label: 'Bolivie', e0: { M: 65, F: 70.4 }, hale: { M: 0.883, F: 0.851 }, src: SRC },
    BR: { label: 'Brésil', e0: { M: 69.2, F: 75.8 }, hale: { M: 0.864, F: 0.831 }, src: SRC },
    BS: { label: 'Bahamas', e0: { M: 67.8, F: 74 }, hale: { M: 0.875, F: 0.847 }, src: SRC },
    BT: { label: 'Bhoutan', e0: { M: 73.9, F: 76.9 }, hale: { M: 0.882, F: 0.845 }, src: SRC },
    BW: { label: 'Botswana', e0: { M: 63.3, F: 67.1 }, hale: { M: 0.875, F: 0.849 }, src: SRC },
    BY: { label: 'Biélorussie', e0: { M: 68, F: 78.1 }, hale: { M: 0.882, F: 0.851 }, src: SRC },
    BZ: { label: 'Belize', e0: { M: 68.4, F: 73.9 }, hale: { M: 0.871, F: 0.844 }, src: SRC },
    CD: { label: 'République démocratique du Congo', e0: { M: 58.6, F: 63.5 }, hale: { M: 0.867, F: 0.833 }, src: SRC },
    CG: { label: 'Congo', e0: { M: 63.1, F: 64.6 }, hale: { M: 0.868, F: 0.837 }, src: SRC },
    CI: { label: 'Côte d\'Ivoire', e0: { M: 61.4, F: 65.8 }, hale: { M: 0.878, F: 0.84 }, src: SRC },
    CL: { label: 'Chili', e0: { M: 76.9, F: 81.8 }, hale: { M: 0.87, F: 0.84 }, src: SRC },
    CM: { label: 'Cameroun', e0: { M: 60.4, F: 64.2 }, hale: { M: 0.881, F: 0.847 }, src: SRC },
    CN: { label: 'Chine', e0: { M: 75.9, F: 81.4 }, hale: { M: 0.881, F: 0.861 }, src: SRC },
    CO: { label: 'Colombie', e0: { M: 71.1, F: 77.5 }, hale: { M: 0.875, F: 0.844 }, src: SRC },
    CR: { label: 'Costa Rica', e0: { M: 75.3, F: 81.6 }, hale: { M: 0.859, F: 0.826 }, src: SRC },
    CU: { label: 'Cuba', e0: { M: 70.9, F: 75.9 }, hale: { M: 0.88, F: 0.852 }, src: SRC },
    CV: { label: 'Cap-Vert', e0: { M: 70.4, F: 77.7 }, hale: { M: 0.879, F: 0.844 }, src: SRC },
    CY: { label: 'Chypre', e0: { M: 79.6, F: 83.6 }, hale: { M: 0.874, F: 0.846 }, src: SRC },
    CZ: { label: 'Tchéquie', e0: { M: 74, F: 80.3 }, hale: { M: 0.868, F: 0.842 }, src: SRC },
    DE: { label: 'Allemagne', e0: { M: 78.3, F: 82.9 }, hale: { M: 0.87, F: 0.84 }, src: SRC },
    DJ: { label: 'Djibouti', e0: { M: 63.3, F: 66.6 }, hale: { M: 0.886, F: 0.86 }, src: SRC },
    DK: { label: 'Danemark', e0: { M: 79.6, F: 83 }, hale: { M: 0.871, F: 0.847 }, src: SRC },
    DO: { label: 'République dominicaine', e0: { M: 68.9, F: 76.8 }, hale: { M: 0.869, F: 0.839 }, src: SRC },
    DZ: { label: 'Algérie', e0: { M: 73.6, F: 75.8 }, hale: { M: 0.876, F: 0.844 }, src: SRC },
    EC: { label: 'Équateur', e0: { M: 72.1, F: 78.3 }, hale: { M: 0.875, F: 0.847 }, src: SRC },
    EE: { label: 'Estonie', e0: { M: 72.8, F: 81.2 }, hale: { M: 0.876, F: 0.847 }, src: SRC },
    EG: { label: 'Égypte', e0: { M: 67, F: 70.6 }, hale: { M: 0.878, F: 0.837 }, src: SRC },
    ES: { label: 'Espagne', e0: { M: 80, F: 85.3 }, hale: { M: 0.871, F: 0.843 }, src: SRC },
    ET: { label: 'Éthiopie', e0: { M: 63.4, F: 67.1 }, hale: { M: 0.877, F: 0.852 }, src: SRC },
    FI: { label: 'Finlande', e0: { M: 79, F: 84.1 }, hale: { M: 0.866, F: 0.847 }, src: SRC },
    FJ: { label: 'Fidji', e0: { M: 64.8, F: 69.3 }, hale: { M: 0.881, F: 0.859 }, src: SRC },
    FM: { label: 'Micronésie', e0: { M: 64.5, F: 72.3 }, hale: { M: 0.871, F: 0.856 }, src: SRC },
    GA: { label: 'Gabon', e0: { M: 62.8, F: 69.3 }, hale: { M: 0.871, F: 0.827 }, src: SRC },
    GD: { label: 'Grenade', e0: { M: 69.8, F: 76 }, hale: { M: 0.868, F: 0.842 }, src: SRC },
    GE: { label: 'Géorgie', e0: { M: 67, F: 75.9 }, hale: { M: 0.878, F: 0.848 }, src: SRC },
    GH: { label: 'Ghana', e0: { M: 63.5, F: 68.7 }, hale: { M: 0.883, F: 0.849 }, src: SRC },
    GM: { label: 'Gambie', e0: { M: 62.6, F: 66.7 }, hale: { M: 0.88, F: 0.846 }, src: SRC },
    GN: { label: 'Guinée', e0: { M: 59.3, F: 61.5 }, hale: { M: 0.879, F: 0.847 }, src: SRC },
    GQ: { label: 'Guinée équatoriale', e0: { M: 61.1, F: 62.7 }, hale: { M: 0.867, F: 0.844 }, src: SRC },
    GR: { label: 'Grèce', e0: { M: 77.1, F: 82.9 }, hale: { M: 0.872, F: 0.842 }, src: SRC },
    GT: { label: 'Guatemala', e0: { M: 64.9, F: 70.9 }, hale: { M: 0.863, F: 0.839 }, src: SRC },
    GW: { label: 'Guinée-Bissau', e0: { M: 56.4, F: 61.3 }, hale: { M: 0.881, F: 0.843 }, src: SRC },
    GY: { label: 'Guyana', e0: { M: 57, F: 65.2 }, hale: { M: 0.888, F: 0.853 }, src: SRC },
    HN: { label: 'Honduras', e0: { M: 66.2, F: 68.6 }, hale: { M: 0.873, F: 0.848 }, src: SRC },
    HR: { label: 'Croatie', e0: { M: 73.3, F: 79.8 }, hale: { M: 0.87, F: 0.85 }, src: SRC },
    HT: { label: 'Haïti', e0: { M: 62.3, F: 62.9 }, hale: { M: 0.872, F: 0.839 }, src: SRC },
    HU: { label: 'Hongrie', e0: { M: 70.7, F: 77.6 }, hale: { M: 0.877, F: 0.852 }, src: SRC },
    ID: { label: 'Indonésie', e0: { M: 63.5, F: 69.8 }, hale: { M: 0.901, F: 0.871 }, src: SRC },
    IE: { label: 'Irlande', e0: { M: 79.7, F: 83.3 }, hale: { M: 0.868, F: 0.843 }, src: SRC },
    IL: { label: 'Israël', e0: { M: 80.3, F: 84.2 }, hale: { M: 0.877, F: 0.848 }, src: SRC },
    IN: { label: 'Inde', e0: { M: 66.5, F: 69.9 }, hale: { M: 0.875, F: 0.838 }, src: SRC },
    IQ: { label: 'Irak', e0: { M: 67.4, F: 72.7 }, hale: { M: 0.864, F: 0.829 }, src: SRC },
    IR: { label: 'Iran', e0: { M: 72.2, F: 77.3 }, hale: { M: 0.866, F: 0.829 }, src: SRC },
    IS: { label: 'Islande', e0: { M: 81, F: 83.6 }, hale: { M: 0.867, F: 0.84 }, src: SRC },
    IT: { label: 'Italie', e0: { M: 80, F: 84.2 }, hale: { M: 0.875, F: 0.85 }, src: SRC },
    JM: { label: 'Jamaïque', e0: { M: 70, F: 74.1 }, hale: { M: 0.879, F: 0.852 }, src: SRC },
    JO: { label: 'Jordanie', e0: { M: 80.8, F: 83.3 }, hale: { M: 0.865, F: 0.825 }, src: SRC },
    JP: { label: 'Japon', e0: { M: 81.6, F: 86.9 }, hale: { M: 0.874, F: 0.852 }, src: SRC },
    KE: { label: 'Kenya', e0: { M: 61.7, F: 68.4 }, hale: { M: 0.885, F: 0.852 }, src: SRC },
    KG: { label: 'Kirghizistan', e0: { M: 68.6, F: 75.9 }, hale: { M: 0.883, F: 0.85 }, src: SRC },
    KH: { label: 'Cambodge', e0: { M: 66.9, F: 72.2 }, hale: { M: 0.892, F: 0.866 }, src: SRC },
    KI: { label: 'Kiribati', e0: { M: 60.7, F: 68.3 }, hale: { M: 0.883, F: 0.857 }, src: SRC },
    KM: { label: 'Comores', e0: { M: 66.9, F: 69.3 }, hale: { M: 0.883, F: 0.857 }, src: SRC },
    KR: { label: 'Corée du Sud', e0: { M: 80.8, F: 86.6 }, hale: { M: 0.87, F: 0.853 }, src: SRC },
    KW: { label: 'Koweït', e0: { M: 80.9, F: 81.9 }, hale: { M: 0.853, F: 0.827 }, src: SRC },
    KZ: { label: 'Kazakhstan', e0: { M: 66.4, F: 73.9 }, hale: { M: 0.884, F: 0.858 }, src: SRC },
    LA: { label: 'Laos', e0: { M: 66.3, F: 70.7 }, hale: { M: 0.9, F: 0.876 }, src: SRC },
    LB: { label: 'Liban', e0: { M: 72.9, F: 78.7 }, hale: { M: 0.864, F: 0.83 }, src: SRC },
    LC: { label: 'Sainte-Lucie', e0: { M: 67.8, F: 75.5 }, hale: { M: 0.875, F: 0.845 }, src: SRC },
    LK: { label: 'Sri Lanka', e0: { M: 73.2, F: 79.8 }, hale: { M: 0.887, F: 0.863 }, src: SRC },
    LR: { label: 'Libéria', e0: { M: 61.1, F: 62.8 }, hale: { M: 0.867, F: 0.836 }, src: SRC },
    LT: { label: 'Lituanie', e0: { M: 69.6, F: 78.6 }, hale: { M: 0.875, F: 0.847 }, src: SRC },
    LU: { label: 'Luxembourg', e0: { M: 81.1, F: 84.9 }, hale: { M: 0.871, F: 0.842 }, src: SRC },
    LV: { label: 'Lettonie', e0: { M: 68.5, F: 77.9 }, hale: { M: 0.883, F: 0.852 }, src: SRC },
    LY: { label: 'Libye', e0: { M: 69.2, F: 75.5 }, hale: { M: 0.87, F: 0.83 }, src: SRC },
    MA: { label: 'Maroc', e0: { M: 73.9, F: 75.8 }, hale: { M: 0.874, F: 0.838 }, src: SRC },
    MD: { label: 'Moldavie', e0: { M: 64.5, F: 72.5 }, hale: { M: 0.89, F: 0.857 }, src: SRC },
    ME: { label: 'Monténégro', e0: { M: 70.8, F: 78.1 }, hale: { M: 0.877, F: 0.851 }, src: SRC },
    MG: { label: 'Madagascar', e0: { M: 61.6, F: 63.6 }, hale: { M: 0.885, F: 0.86 }, src: SRC },
    MK: { label: 'Macédoine du Nord', e0: { M: 70.9, F: 75.2 }, hale: { M: 0.876, F: 0.854 }, src: SRC },
    ML: { label: 'Mali', e0: { M: 61.7, F: 62.3 }, hale: { M: 0.87, F: 0.839 }, src: SRC },
    MM: { label: 'Birmanie', e0: { M: 64.4, F: 71.2 }, hale: { M: 0.887, F: 0.867 }, src: SRC },
    MN: { label: 'Mongolie', e0: { M: 67, F: 75.5 }, hale: { M: 0.884, F: 0.861 }, src: SRC },
    MR: { label: 'Mauritanie', e0: { M: 68.8, F: 69.5 }, hale: { M: 0.878, F: 0.847 }, src: SRC },
    MT: { label: 'Malte', e0: { M: 80.1, F: 83.8 }, hale: { M: 0.875, F: 0.847 }, src: SRC },
    MU: { label: 'Maurice', e0: { M: 69.9, F: 76.6 }, hale: { M: 0.877, F: 0.852 }, src: SRC },
    MV: { label: 'Maldives', e0: { M: 78.3, F: 80.9 }, hale: { M: 0.888, F: 0.862 }, src: SRC },
    MW: { label: 'Malawi', e0: { M: 59.1, F: 64.9 }, hale: { M: 0.887, F: 0.855 }, src: SRC },
    MX: { label: 'Mexique', e0: { M: 66.6, F: 74.1 }, hale: { M: 0.862, F: 0.83 }, src: SRC },
    MY: { label: 'Malaisie', e0: { M: 69.9, F: 74.8 }, hale: { M: 0.894, F: 0.869 }, src: SRC },
    MZ: { label: 'Mozambique', e0: { M: 54.7, F: 60.8 }, hale: { M: 0.878, F: 0.845 }, src: SRC },
    NA: { label: 'Namibie', e0: { M: 59.2, F: 65.7 }, hale: { M: 0.883, F: 0.857 }, src: SRC },
    NE: { label: 'Niger', e0: { M: 58.6, F: 60.3 }, hale: { M: 0.882, F: 0.851 }, src: SRC },
    NG: { label: 'Nigéria', e0: { M: 60.4, F: 62.7 }, hale: { M: 0.873, F: 0.841 }, src: SRC },
    NI: { label: 'Nicaragua', e0: { M: 69.7, F: 75.8 }, hale: { M: 0.869, F: 0.842 }, src: SRC },
    NL: { label: 'Pays-Bas', e0: { M: 79.6, F: 82.7 }, hale: { M: 0.864, F: 0.83 }, src: SRC },
    NO: { label: 'Norvège', e0: { M: 81.5, F: 84.2 }, hale: { M: 0.866, F: 0.841 }, src: SRC },
    NP: { label: 'Népal', e0: { M: 67.7, F: 71.6 }, hale: { M: 0.88, F: 0.849 }, src: SRC },
    NZ: { label: 'Nouvelle-Zélande', e0: { M: 79.8, F: 82.8 }, hale: { M: 0.858, F: 0.83 }, src: SRC },
    OM: { label: 'Oman', e0: { M: 75.4, F: 78.6 }, hale: { M: 0.869, F: 0.835 }, src: SRC },
    PA: { label: 'Panama', e0: { M: 73.9, F: 80.2 }, hale: { M: 0.867, F: 0.835 }, src: SRC },
    PE: { label: 'Pérou', e0: { M: 67.9, F: 74.2 }, hale: { M: 0.882, F: 0.849 }, src: SRC },
    PG: { label: 'Papouasie-Nouvelle-Guinée', e0: { M: 64.7, F: 67.7 }, hale: { M: 0.883, F: 0.866 }, src: SRC },
    PH: { label: 'Philippines', e0: { M: 63.4, F: 70.2 }, hale: { M: 0.901, F: 0.873 }, src: SRC },
    PK: { label: 'Pakistan', e0: { M: 65.2, F: 66.9 }, hale: { M: 0.87, F: 0.839 }, src: SRC },
    PL: { label: 'Pologne', e0: { M: 71.4, F: 79.3 }, hale: { M: 0.874, F: 0.85 }, src: SRC },
    PT: { label: 'Portugal', e0: { M: 78.2, F: 83.8 }, hale: { M: 0.871, F: 0.844 }, src: SRC },
    PY: { label: 'Paraguay', e0: { M: 64.7, F: 71.5 }, hale: { M: 0.879, F: 0.848 }, src: SRC },
    QA: { label: 'Qatar', e0: { M: 79.6, F: 80.6 }, hale: { M: 0.864, F: 0.834 }, src: SRC },
    RO: { label: 'Roumanie', e0: { M: 69, F: 76.5 }, hale: { M: 0.883, F: 0.86 }, src: SRC },
    RS: { label: 'Serbie', e0: { M: 70, F: 75.6 }, hale: { M: 0.883, F: 0.862 }, src: SRC },
    RU: { label: 'Russie', e0: { M: 65.5, F: 74.4 }, hale: { M: 0.881, F: 0.847 }, src: SRC },
    RW: { label: 'Rwanda', e0: { M: 65.3, F: 69.4 }, hale: { M: 0.881, F: 0.859 }, src: SRC },
    SA: { label: 'Arabie saoudite', e0: { M: 76.3, F: 77.6 }, hale: { M: 0.857, F: 0.829 }, src: SRC },
    SB: { label: 'Îles Salomon', e0: { M: 63.2, F: 67.5 }, hale: { M: 0.889, F: 0.873 }, src: SRC },
    SC: { label: 'Seychelles', e0: { M: 71.7, F: 75.7 }, hale: { M: 0.887, F: 0.869 }, src: SRC },
    SD: { label: 'Soudan', e0: { M: 67.1, F: 69.3 }, hale: { M: 0.872, F: 0.838 }, src: SRC },
    SE: { label: 'Suède', e0: { M: 81, F: 84.3 }, hale: { M: 0.864, F: 0.843 }, src: SRC },
    SG: { label: 'Singapour', e0: { M: 81.1, F: 85.5 }, hale: { M: 0.88, F: 0.867 }, src: SRC },
    SI: { label: 'Slovénie', e0: { M: 77.3, F: 83.2 }, hale: { M: 0.865, F: 0.844 }, src: SRC },
    SK: { label: 'Slovaquie', e0: { M: 71.1, F: 78 }, hale: { M: 0.878, F: 0.855 }, src: SRC },
    SL: { label: 'Sierra Leone', e0: { M: 59.9, F: 61.2 }, hale: { M: 0.875, F: 0.84 }, src: SRC },
    SN: { label: 'Sénégal', e0: { M: 65.4, F: 68.5 }, hale: { M: 0.879, F: 0.844 }, src: SRC },
    SR: { label: 'Suriname', e0: { M: 66.4, F: 72.2 }, hale: { M: 0.872, F: 0.845 }, src: SRC },
    ST: { label: 'Sao Tomé-et-Principe', e0: { M: 70.9, F: 73.5 }, hale: { M: 0.877, F: 0.852 }, src: SRC },
    SV: { label: 'Salvador', e0: { M: 65.2, F: 75.4 }, hale: { M: 0.871, F: 0.849 }, src: SRC },
    TD: { label: 'Tchad', e0: { M: 58.1, F: 60.7 }, hale: { M: 0.876, F: 0.848 }, src: SRC },
    TG: { label: 'Togo', e0: { M: 60.5, F: 65.3 }, hale: { M: 0.881, F: 0.845 }, src: SRC },
    TH: { label: 'Thaïlande', e0: { M: 73.7, F: 81.1 }, hale: { M: 0.881, F: 0.862 }, src: SRC },
    TJ: { label: 'Tadjikistan', e0: { M: 69.5, F: 74.4 }, hale: { M: 0.881, F: 0.853 }, src: SRC },
    TL: { label: 'Timor oriental', e0: { M: 66.7, F: 69.5 }, hale: { M: 0.888, F: 0.872 }, src: SRC },
    TM: { label: 'Turkménistan', e0: { M: 64.3, F: 71.7 }, hale: { M: 0.886, F: 0.859 }, src: SRC },
    TN: { label: 'Tunisie', e0: { M: 74.4, F: 79.2 }, hale: { M: 0.868, F: 0.835 }, src: SRC },
    TO: { label: 'Tonga', e0: { M: 70.9, F: 74.5 }, hale: { M: 0.882, F: 0.858 }, src: SRC },
    TR: { label: 'Turquie', e0: { M: 74, F: 79.3 }, hale: { M: 0.876, F: 0.834 }, src: SRC },
    TT: { label: 'Trinité-et-Tobago', e0: { M: 66.5, F: 74.1 }, hale: { M: 0.871, F: 0.841 }, src: SRC },
    TZ: { label: 'Tanzanie', e0: { M: 64.9, F: 68.2 }, hale: { M: 0.88, F: 0.85 }, src: SRC },
    UA: { label: 'Ukraine', e0: { M: 66.3, F: 75.3 }, hale: { M: 0.882, F: 0.849 }, src: SRC },
    UG: { label: 'Ouganda', e0: { M: 62.1, F: 68.2 }, hale: { M: 0.884, F: 0.855 }, src: SRC },
    UY: { label: 'Uruguay', e0: { M: 71.2, F: 78.6 }, hale: { M: 0.882, F: 0.849 }, src: SRC },
    UZ: { label: 'Ouzbékistan', e0: { M: 71.5, F: 75.7 }, hale: { M: 0.883, F: 0.856 }, src: SRC },
    VC: { label: 'Saint-Vincent-et-les-Grenadines', e0: { M: 69, F: 75.6 }, hale: { M: 0.87, F: 0.845 }, src: SRC },
    VE: { label: 'Venezuela', e0: { M: 67.5, F: 75.3 }, hale: { M: 0.871, F: 0.843 }, src: SRC },
    VN: { label: 'Viêt Nam', e0: { M: 69.9, F: 78.1 }, hale: { M: 0.894, F: 0.872 }, src: SRC },
    VU: { label: 'Vanuatu', e0: { M: 64.7, F: 70.4 }, hale: { M: 0.89, F: 0.872 }, src: SRC },
    WS: { label: 'Samoa', e0: { M: 71.8, F: 75.9 }, hale: { M: 0.88, F: 0.859 }, src: SRC },
    ZA: { label: 'Afrique du Sud', e0: { M: 58.4, F: 66 }, hale: { M: 0.873, F: 0.838 }, src: SRC },
    ZM: { label: 'Zambie', e0: { M: 59.9, F: 64.7 }, hale: { M: 0.873, F: 0.847 }, src: SRC },
    ZW: { label: 'Zimbabwe', e0: { M: 55.3, F: 60.1 }, hale: { M: 0.884, F: 0.852 }, src: SRC }
  };

  /* Liste triée [[code, libellé]] dans la langue active (A2 la branche dans la feuille de profil). */
  LS.countryList = function (lang) {
    const en = lang === 'en';
    const tr = en ? (LS.I18N_EN || {}) : {};
    return Object.entries(LS.COUNTRIES).map(([k, c]) => [k, tr[c.label] || c.label])
      .sort((a, b) => a[1].localeCompare(b[1], en ? 'en' : 'fr', { sensitivity: 'base' }));
  };

  /* ---------- Archétypes de population (MASTER §3.4) ---------- */
  const base = { mvpa: 120, steps: 6000, strength: 0, sitting: 8, vo2max: null, grip: null, sleep: 6.9, insomnia: 1, shift: false,
    smoke: 'never', cpd: 10, quit_years: 10, alcohol: 7, cannabis: 0, stim: 0, opioids: 0,
    fv: 3, wg: 1, nuts: 1, meat: 7, ssb: 3, upf: 33, fish: 1, coffee: 2, bmi: 26, waist: null,
    sbp: 128, ldl: 1.3, hdl: 0.55, tg: 1.2, hba1c: 5.5, glucose: 0.95, rhr: 70, diabetes: false, cvd_hist: false, egfr: 90, acr: 0.6, apnea: 0, gait: 0.8, passive: false, vig: null,
    vo2_src: 'labo', sleep_src: 'dit', sbp_src: 'clinique', parents_alive: false,
    stress: 5, phq: 4, lonely: 3, social: 5, ls: 7, optimism: 6, purpose: 6, meditation: 0, nature: 60,
    edu: 13, income: 50, pm25: 10, parents: 82 };
  LS.ARCHETYPES = [
    { w: 0.25, label: 'Sain', v: Object.assign({}, base, { mvpa: 260, steps: 9000, strength: 60, sitting: 6.5, sleep: 7.3, insomnia: 0, alcohol: 3, fv: 5, wg: 3, nuts: 4, meat: 3, ssb: 0, upf: 18, fish: 2, bmi: 23, sbp: 118, ldl: 1.15, hba1c: 5.3, rhr: 62, stress: 4, phq: 2, lonely: 2, social: 7, ls: 8, edu: 15, income: 65 }) },
    { w: 0.52, label: 'Moyen', v: Object.assign({}, base, { smoke: 'former', quit_years: 12, cpd: 10 }) },
    { w: 0.18, label: 'Fumeur moyen', v: Object.assign({}, base, { smoke: 'current', cpd: 12, alcohol: 10, mvpa: 80, fv: 2, upf: 38, edu: 12, income: 40 }) },
    { w: 0.05, label: 'À risque', v: Object.assign({}, base, { smoke: 'current', cpd: 15, bmi: 31, mvpa: 30, steps: 4000, sitting: 10, sleep: 6.2, insomnia: 2, alcohol: 18, fv: 1, wg: 0, nuts: 0, meat: 12, ssb: 10, upf: 50, fish: 0, sbp: 140, ldl: 1.5, hba1c: 5.9, rhr: 76, stress: 7, phq: 8, lonely: 5, social: 3, ls: 5, optimism: 4, purpose: 4, edu: 10, income: 25 }) }
  ];
  LS.BASE_PROFILE = base;

  /* ---------- Profil par défaut ---------- */
  LS.defaultValues = function () {
    const o = {};
    V.forEach((v) => (o[v.id] = v.def));
    return o;
  };
})(typeof window !== 'undefined' ? window : globalThis);
