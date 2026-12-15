/* Lifespan — scène de progression v2 (emplacement « scene » de Maintenant). Contrats : docs/CONTRATS-V4.md et docs/CONTRATS-UNIVERS-VIVANTS.md.
   Canvas 2D en plans (ciel, décor lointain, décor intermédiaire, sol) qui défilent en parallaxe, décor qui grandit avec le rang,
   jour/nuit selon l'heure locale, météo selon les habitudes du jour, particules d'ambiance (APP.fxOf) et héros (LS.Hero).
   Couleurs dérivées des jetons CSS de l'univers actif. Aucune donnée écrite dans le profil : seule la préférence
   « scène masquée » va dans LS.Prefs (sceneHidden). */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {};

  /* ---------- Logique pure (testée dans tests/scene.test.mjs) ---------- */
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const METAPHORS = ['classic', 'tower', 'trail', 'space', 'garden'];
  const RANK_MAX = 8, STREAK_MAX = 7, SLOT_MAX = 6;
  // 'custom' (ou tout inconnu) → métaphore de base 'classic' ; un univers peut aussi donner base/baseMetaphor.
  function normMetaphor(u) {
    const m = u && typeof u === 'object' ? u.metaphor : u;
    if (METAPHORS.includes(m)) return m;
    const b = u && typeof u === 'object' ? (u.base || u.baseMetaphor) : null;
    return METAPHORS.includes(b) ? b : 'classic';
  }
  const levelOfXp = (xp) => Math.floor(Math.sqrt(Math.max(0, xp) / 60)) + 1;
  const rankOfLevel = (lvl) => Math.min(RANK_MAX, Math.floor((Math.max(1, lvl) - 1) / 2));
  // État de la scène à partir du profil. `deps` (optionnel) : { levelOf, rankIdx, streak, todayItems } fournis par LS.app.
  // Tolère un ancien profil (pas de prof.game, pas de xp…) : jamais d'exception.
  function sceneState(prof, deps, universe) {
    const d = deps || {}, p = prof || {};
    const xp = Math.max(0, +p.xp || 0);
    const level = Math.max(1, Math.floor((d.levelOf ? d.levelOf(xp) : levelOfXp(xp)) || 1));
    const rank = clamp(Math.floor(d.rankIdx ? d.rankIdx(level) : rankOfLevel(level)) || 0, 0, RANK_MAX);
    const from = 60 * Math.pow(rank * 2, 2), to = 60 * Math.pow(rank * 2 + 2, 2);
    const frac = rank >= RANK_MAX ? 1 : clamp((xp - from) / (to - from), 0, 1);
    let streak = 0; try { streak = Math.max(0, Math.floor(d.streak ? d.streak(p) : 0) || 0); } catch (e) { streak = 0; }
    let items = []; try { items = d.todayItems ? d.todayItems(p) || [] : []; } catch (e) { items = []; }
    const total = items.length, done = items.filter((i) => i && i.done).length;
    const slots = total ? Math.min(total, SLOT_MAX) : 0;
    const lit = !total ? 0 : done >= total ? slots : Math.min(Math.max(0, slots - 1), Math.floor((done / total) * slots));
    return {
      metaphor: normMetaphor(universe), level, rank, rankMax: RANK_MAX, frac, stage: Math.min(RANK_MAX, rank + frac),
      streak, streakLit: Math.min(STREAK_MAX, streak), done, total, slots, lit
    };
  }
  const lcFirst = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);
  // Phrase unique : infobulle ET aria-label. words = { level, rank, streak, habit } (mots de l'univers) ; lang 'fr' | 'en'.
  function sceneText(st, words, lang, rankName) {
    const en = lang === 'en', w = words || {};
    const level = w.level || (en ? 'Level' : 'Niveau'), rank = lcFirst(w.rank || (en ? 'rank' : 'rang'));
    const streak = lcFirst(w.streak || (en ? 'streak' : 'série')), habit = lcFirst(w.habit || (en ? 'habit' : 'habitude'));
    const days = en ? (st.streak === 1 ? 'day' : 'days') : (st.streak === 1 ? 'jour' : 'jours');
    const habits = st.total > 1 ? (w.habits ? lcFirst(w.habits) : habit + 's') : habit;
    const hab = st.total
      ? st.done + '/' + st.total + ' ' + habits + (en ? ' today' : " aujourd'hui")
      : (en ? 'no ' + (w.habits ? lcFirst(w.habits) : habit + 's') + ' today' : 'aucune ' + habit + " aujourd'hui");
    return level + ' ' + st.level + ' · ' + rank + ' ' + (rankName || '') + ' · ' + streak + ' ' + st.streak + ' ' + days + ' · ' + hab;
  }

  // Moment de la journée selon l'heure locale (0..24, décimales acceptées) : aube 5–8 h, jour 8–18 h, coucher 18–21 h, nuit sinon.
  function timeOfDay(hour) {
    const h0 = +hour;
    if (!isFinite(h0)) return 'day';
    const h = ((h0 % 24) + 24) % 24;
    return h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 18 ? 'day' : h >= 18 && h < 21 ? 'dusk' : 'night';
  }
  // Astre visible et sa course (p de 0 à 1, de gauche à droite) : soleil de 6 h à 20 h, lune sinon.
  function celestial(hour) {
    const h0 = +hour, h = isFinite(h0) ? ((h0 % 24) + 24) % 24 : 12;
    if (h >= 6 && h < 20) return { body: 'sun', p: (h - 6) / 14 };
    return { body: 'moon', p: (((h - 20) + 24) % 24) / 10 };
  }
  // Météo selon la journée : dégagé sans habitude, voilé tant qu'il en reste, lumière dorée quand tout est fait.
  function weatherOf(done, total) {
    const t = Math.max(0, Math.floor(+total || 0)), d = clamp(Math.floor(+done || 0), 0, t);
    if (!t) return { kind: 'clear', clouds: 2, veil: 0 };
    if (d >= t) return { kind: 'golden', clouds: 1, veil: 0 };
    const left = 1 - d / t;
    return { kind: 'overcast', clouds: 3 + Math.round(left * 3), veil: Math.round((0.12 + 0.33 * left) * 100) / 100 };
  }
  // Éléments du décor selon la métaphore et le rang (0..8). `parts` = nombre total d'éléments (croît avec le rang).
  const TRAIL_STEPS = ['camp', 'camp', 'hamlet', 'hamlet', 'village', 'village', 'town', 'town', 'city'];
  function decorOf(metaphor, rank) {
    const r = clamp(Math.floor(+rank || 0), 0, RANK_MAX), m = normMetaphor(metaphor);
    let d;
    if (m === 'tower') d = { floors: 2 + r, banners: Math.floor((r + 1) / 2), torches: Math.min(4, Math.floor(r / 2)), roof: r >= 4, flag: r >= 6 };
    else if (m === 'trail') d = { settlement: TRAIL_STEPS[r], tent: r < 2, houses: [0, 1, 2, 3, 3, 4, 4, 5, 5][r], tall: [0, 0, 0, 0, 1, 1, 3, 4, 6][r], steeple: r >= 4, fire: true };
    else if (m === 'space') d = { modules: 1 + r, panels: Math.min(4, Math.ceil(r / 2)), dish: r >= 3, lights: 1 + Math.floor(r / 2), ring: r >= 8 };
    else if (m === 'garden') d = { flowers: Math.min(18, 2 + r * 2), trees: Math.min(3, Math.floor((r + 1) / 3)), blossom: r >= 2, pond: r >= 3, lantern: r >= 4, torii: r >= 6 };
    else d = { flasks: Math.min(6, 1 + r), tubes: Math.min(3, Math.floor(r / 2)), antenna: r >= 2, wing: r >= 5, dome: r >= 4, dish: r >= 6, beacon: r >= 8 };
    let parts = 0;
    if (m === 'trail') parts = d.houses + d.tall + (d.steeple ? 1 : 0) + TRAIL_STEPS.indexOf(d.settlement) * 2;
    else for (const k in d) { const v = d[k]; parts += typeof v === 'number' ? v : v === true ? 1 : 0; }
    d.metaphor = m; d.rank = r; d.parts = parts;
    return d;
  }
  // Pose du héros : immobile si animations réduites, victoire après une montée de niveau, joie après une habitude, sinon marche.
  function poseOf(o) {
    const x = o || {}, now = +x.now || 0;
    if (x.reduced) return 'idle';
    if (now < (+x.victoryUntil || 0)) return 'victory';
    if (now < (+x.cheerUntil || 0)) return 'cheer';
    return 'walk';
  }
  // Nombre de particules d'ambiance : 0 si aucune ou intensité 0, sinon selon le type, l'intensité et la largeur (plafonné).
  const P_BASE = { bubbles: 10, sparks: 14, dust: 12, stars: 3, petals: 11 };
  const P_MAX = 36;
  function particleCount(kind, intensity, width) {
    const b = P_BASE[kind], i = +intensity || 0;
    if (!b || i <= 0) return 0;
    const w = clamp((+width || 360) / 420, 0.7, 1.6);
    return Math.min(P_MAX, Math.max(1, Math.round(b * (i >= 2 ? 2 : 1) * w)));
  }
  // Région nommée du rang actuel (0..10 → rang 1..11) : lit LS.Univers ou universe.worlds s'ils existent.
  function worldOf(universe, rankIdx) {
    if (LS.Univers && typeof LS.Univers.worldForRankIdx === 'function') {
      try { return LS.Univers.worldForRankIdx(universe, rankIdx); } catch (e) { /* repli ci-dessous */ }
    }
    const list = universe && Array.isArray(universe.worlds) ? universe.worlds : null;
    if (!list || !list.length) return null;
    const v = +rankIdx, r = (isFinite(v) ? Math.max(0, Math.floor(v)) : 0) + 1;
    return list.find((w) => w && r >= (w.minRank || (w.ranks && w.ranks[0]) || 1) && r <= (w.maxRank || (w.ranks && w.ranks[1]) || 11)) || list[0];
  }
  // Lecture tolérante de APP.rewards (codé en parallèle par G1) : jamais d'exception si absent ou partiel.
  function rewardsOf(prof, rewardsApi) {
    const empty = { companion: null, boss: null, deco: null, outfit: null };
    if (!rewardsApi || typeof rewardsApi.state !== 'function') return empty;
    let rs = null;
    try { rs = rewardsApi.state(prof); } catch (e) { return empty; }
    if (!rs || typeof rs !== 'object') return empty;
    const eq = (rs.equipped && typeof rs.equipped === 'object' ? rs.equipped : null) || (rs.wallet && rs.wallet.equipped && typeof rs.wallet.equipped === 'object' ? rs.wallet.equipped : null);
    return {
      companion: rs.companion && typeof rs.companion === 'object' ? rs.companion : null,
      boss: (rs.boss && typeof rs.boss === 'object' ? rs.boss : null) || (rs.wallet && rs.wallet.boss && typeof rs.wallet.boss === 'object' ? rs.wallet.boss : null),
      deco: eq && eq.deco != null ? eq.deco : (rs.deco != null ? rs.deco : null),
      outfit: eq && eq.outfit != null ? eq.outfit : null
    };
  }
  // Coffre du jour (lu dans APP.rewards.state) pour le niveau 3D : { ready, opened } ou null, jamais d'exception.
  function chestOf(prof, rewardsApi) {
    if (!rewardsApi || typeof rewardsApi.state !== 'function') return null;
    let rs = null;
    try { rs = rewardsApi.state(prof); } catch (e) { return null; }
    const c = rs && typeof rs === 'object' && rs.chest && typeof rs.chest === 'object' ? rs.chest : null;
    return c ? { ready: !!c.ready, opened: !!c.opened } : null;
  }
  LS.sceneLogic = {
    METAPHORS, normMetaphor, sceneState, sceneText, RANK_MAX, STREAK_MAX, SLOT_MAX,
    timeOfDay, celestial, weatherOf, decorOf, poseOf, particleCount, P_MAX, worldOf, rewardsOf, chestOf,
    hourOverride: null // pour les essais : une heure fixe (nombre) au lieu de l'heure locale
  };

  if (!APP.slot) return; // contexte de test sans interface

  /* ---------- Couleurs (jetons CSS → [r, g, b]) ---------- */
  const TAU = Math.PI * 2;
  const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  let pc = null;
  function rgb(s, d) {
    try {
      if (!pc) pc = document.createElement('canvas').getContext('2d');
      const str = String(s || '').trim();
      if (!str) return d ? rgb(d) : [128, 128, 128];
      pc.fillStyle = '#010203'; pc.fillStyle = str;
      const v = String(pc.fillStyle);
      if (v === '#010203' && !/^#010203$/i.test(str)) return d ? rgb(d) : [128, 128, 128];
      if (v[0] === '#') return [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16)];
      const m = v.match(/[\d.]+/g);
      return m && m.length >= 3 ? [+m[0], +m[1], +m[2]] : (d ? rgb(d) : [128, 128, 128]);
    } catch (e) { return [128, 128, 128]; }
  }
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const css = (c, a) => 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + (a == null ? 1 : Math.round(a * 1000) / 1000) + ')';
  const lum = (c) => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
  const readTokens = () => {
    const cs = getComputedStyle(document.documentElement), v = (n, d) => cs.getPropertyValue(n).trim() || d;
    const raw = { accent: v('--accent', '#ff3b30'), text: v('--text', '#f3f3f0'), muted: v('--muted', '#8c8c92'), surface: v('--surface', '#141415') };
    const k = {
      raw, accent: rgb(raw.accent, '#ff3b30'), text: rgb(raw.text, '#f3f3f0'), muted: rgb(raw.muted, '#8c8c92'), surface: rgb(raw.surface, '#141415'),
      good: rgb(v('--good', '#54e39c'), '#54e39c'), warn: rgb(v('--warn', '#ffc247'), '#ffc247'), bg: rgb(v('--bg', '#0a0a0b'), '#0a0a0b'), s3: rgb(v('--surface-3', '#262629'), '#262629')
    };
    k.key = [raw.accent, raw.text, raw.surface, k.bg.join(',')].join('|');
    return k;
  };
  const NIGHT = [14, 20, 46], DAYB = [118, 168, 224], DAWN = [255, 176, 138], DUSK = [240, 118, 92], VOID = [6, 8, 22], WHITE = [255, 255, 255];
  // Palette de la scène selon les jetons, la métaphore, le moment de la journée et la météo.
  function palette(k, m, tod, wx) {
    const dark = lum(k.bg) < 0.45;
    let top, bot;
    if (tod === 'day') { top = mix(k.bg, mix(DAYB, k.accent, 0.12), dark ? 0.34 : 0.52); bot = mix(k.bg, mix(k.surface, k.warn, 0.08), 0.6); }
    else if (tod === 'dawn') { top = mix(k.bg, mix(NIGHT, k.accent, 0.2), dark ? 0.5 : 0.45); bot = mix(k.bg, mix(DAWN, k.warn, 0.35), dark ? 0.38 : 0.5); }
    else if (tod === 'dusk') { top = mix(k.bg, mix([58, 40, 96], k.accent, 0.25), dark ? 0.55 : 0.6); bot = mix(k.bg, mix(DUSK, k.accent, 0.3), dark ? 0.42 : 0.55); }
    else { top = mix(k.bg, NIGHT, dark ? 0.55 : 0.85); bot = mix(k.bg, mix(NIGHT, k.accent, 0.14), dark ? 0.4 : 0.72); }
    if (m === 'space') { top = mix(top, VOID, 0.7); bot = mix(bot, VOID, 0.5); }
    if (wx.kind === 'overcast') { const g = mix(k.muted, k.bg, 0.45); top = mix(top, g, wx.veil); bot = mix(bot, g, wx.veil * 0.8); }
    if (wx.kind === 'golden') { bot = mix(bot, k.warn, tod === 'night' ? 0.08 : 0.24); top = mix(top, k.warn, tod === 'night' ? 0.02 : 0.06); }
    const night = tod === 'night' || m === 'space', skyDark = lum(mix(top, bot, 0.5)) < 0.42;
    const tint = { classic: k.good, tower: k.good, trail: k.warn, space: k.muted, garden: k.good }[m] || k.good;
    const dim = tod === 'night' ? (dark ? 0.15 : 0.5) : tod === 'day' ? 0 : 0.18;
    const ink = skyDark ? mix(k.text, WHITE, 0.2) : k.text;
    const far = mix(mix(bot, mix(tint, ink, 0.55), 0.2), NIGHT, dim * 0.5);
    const mid = mix(mix(bot, mix(tint, ink, 0.45), 0.36), NIGHT, dim * 0.6);
    let ground = mix(mix(k.surface, tint, m === 'space' ? 0.08 : 0.22), NIGHT, dim * 0.7);
    if (m === 'space') ground = mix(ground, mix(k.muted, k.bg, 0.5), 0.4);
    const body = mix(mix(ground, ink, 0.42), NIGHT, dim * 0.3);
    return {
      dark, skyDark, night, tod, wx, top, bot, far, mid, ground, groundDeep: mix(ground, k.bg, 0.45), groundEdge: mix(ground, ink, 0.16), body,
      bodyLight: mix(body, ink, 0.25), bodyDeep: mix(body, k.bg, 0.3), ink, accent: k.accent, warn: k.warn, good: k.good, muted: k.muted, text: k.text,
      glow: tod === 'night' || tod === 'dusk' || wx.kind === 'golden' || m === 'space', star: mix(WHITE, k.warn, 0.15)
    };
  }

  /* ---------- Plans en parallaxe (motifs périodiques de largeur W, mis en cache) ---------- */
  const per = (x, W, k, ph) => Math.sin((TAU * k * x) / W + (ph || 0)); // périodique sur W si k entier
  const aper = (x, W, k, ph) => Math.abs(Math.sin((Math.PI * k * x) / W + (ph || 0)));
  function ridge(g, W, H, col, f) {
    g.fillStyle = css(col); g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 3) g.lineTo(x, f(x)); g.lineTo(W, H); g.closePath(); g.fill();
  }
  // Décor lointain (montagnes, collines, mesas…)
  function drawFar(g, W, H, gy, m, P) {
    if (m === 'tower') {
      ridge(g, W, H, mix(P.far, P.bot, 0.45), (x) => gy - 46 - 34 * aper(x, W, 3, 0.4) - 12 * aper(x, W, 7, 1.1));
      ridge(g, W, H, P.far, (x) => gy - 22 - 30 * aper(x, W, 2, 1.3) - 9 * aper(x, W, 9, 0.2));
    } else if (m === 'trail') {
      ridge(g, W, H, mix(P.far, P.bot, 0.4), (x) => gy - 28 - 10 * per(x, W, 3, 0.7));
      ridge(g, W, H, P.far, (x) => gy - 14 - 30 * clamp(2.4 * per(x, W, 2, 0.5) - 0.6, 0, 1) - 16 * clamp(3 * per(x, W, 5, 2.1) - 1.8, 0, 1));
    } else if (m === 'space') {
      ridge(g, W, H, P.far, (x) => gy - 16 - 12 * aper(x, W, 4, 0.3) - 7 * aper(x, W, 11, 0.9));
    } else if (m === 'garden') {
      ridge(g, W, H, mix(P.far, P.bot, 0.45), (x) => gy - 40 - 16 * per(x, W, 2, 0.2) - 6 * per(x, W, 5, 1.4));
      ridge(g, W, H, P.far, (x) => gy - 20 - 14 * per(x, W, 3, 1.7));
      // pagode lointaine
      const px = W * 0.3, py = gy - 20 - 14 * per(px, W, 3, 1.7);
      g.fillStyle = css(P.far);
      for (let i = 0; i < 3; i++) { const w = 22 - i * 5, y = py - 8 - i * 9; g.beginPath(); g.moveTo(px - w / 2 - 3, y + 2); g.lineTo(px + w / 2 + 3, y + 2); g.lineTo(px + w / 2 - 2, y - 3); g.lineTo(px - w / 2 + 2, y - 3); g.fill(); g.fillRect(px - w / 2 + 3, y + 2, w - 6, 7); }
      g.fillRect(px - 0.75, py - 40, 1.5, 9);
    } else {
      ridge(g, W, H, mix(P.far, P.bot, 0.45), (x) => gy - 34 - 12 * per(x, W, 2, 1) - 6 * per(x, W, 5, 0.3));
      ridge(g, W, H, P.far, (x) => gy - 16 - 10 * per(x, W, 3, 2.2));
    }
  }
  // Décor intermédiaire : objets posés au sol, répétés sans couture
  function eachWrapped(W, n, seed, fn) {
    for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n) * W + (hash(i + seed) - 0.5) * (W / n) * 0.6; fn(x, i); if (x < 40) fn(x + W, i); if (x > W - 40) fn(x - W, i); }
  }
  function drawMid(g, W, H, gy, m, P) {
    const c = P.mid, n = Math.max(3, Math.round(W / 110));
    g.fillStyle = css(c); g.strokeStyle = css(c); g.lineCap = 'round';
    if (m === 'tower') {
      eachWrapped(W, n + 1, 11, (x, i) => { const h = 22 + hash(i + 4) * 16; for (let k = 0; k < 3; k++) { const w = (12 - k * 3) * (h / 30), y = gy + 2 - (k * h) / 3.2; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x + w, y); g.lineTo(x, y - h / 2.2); g.fill(); } g.fillRect(x - 1.2, gy - 3, 2.4, 6); });
    } else if (m === 'trail') {
      eachWrapped(W, n, 21, (x, i) => {
        if (i % 2) { g.beginPath(); g.ellipse(x, gy + 2, 9 + hash(i) * 6, 5 + hash(i + 1) * 3, 0, Math.PI, 0); g.fill(); return; }
        const h = 18 + hash(i + 2) * 10; g.lineWidth = 5; g.beginPath(); g.moveTo(x, gy + 2); g.lineTo(x, gy - h); g.stroke();
        g.lineWidth = 3.5; g.beginPath(); g.moveTo(x, gy - h * 0.45); g.lineTo(x - 7, gy - h * 0.45); g.lineTo(x - 7, gy - h * 0.75); g.stroke();
        g.beginPath(); g.moveTo(x, gy - h * 0.6); g.lineTo(x + 6, gy - h * 0.6); g.lineTo(x + 6, gy - h * 0.9); g.stroke();
      });
    } else if (m === 'space') {
      eachWrapped(W, n, 31, (x, i) => { const r = 5 + hash(i + 3) * 7; g.beginPath(); g.ellipse(x, gy + 2, r * 1.5, r, 0, Math.PI, 0); g.fill(); });
      g.lineWidth = 1.5; const ax = W * 0.62; g.beginPath(); g.moveTo(ax, gy); g.lineTo(ax, gy - 24); g.stroke(); g.beginPath(); g.arc(ax, gy - 26, 3, 0, TAU); g.fill();
    } else if (m === 'garden') {
      eachWrapped(W, n + 2, 41, (x, i) => {
        if (i % 3 === 0) { g.lineWidth = 2.2; for (let k = -1; k <= 1; k++) { const h = 28 + hash(i + k + 5) * 18; g.beginPath(); g.moveTo(x + k * 4, gy + 2); g.quadraticCurveTo(x + k * 4 + 2, gy - h / 2, x + k * 4 + 4, gy - h); g.stroke(); } return; }
        const r = 7 + hash(i + 7) * 6; g.beginPath(); g.arc(x, gy - r * 0.4, r, Math.PI, 0); g.arc(x + r * 0.9, gy - r * 0.2, r * 0.7, Math.PI, 0); g.fill();
      });
    } else {
      eachWrapped(W, n, 51, (x, i) => { const r = 8 + hash(i + 9) * 6, h = 10 + hash(i + 2) * 8; g.fillRect(x - 1.5, gy - h, 3, h + 3); g.beginPath(); g.arc(x, gy - h - r * 0.6, r, 0, TAU); g.fill(); });
    }
  }
  // Sol (premier plan) : bande, texture et chemin
  function drawGround(g, W, H, gy, m, P) {
    const gr = g.createLinearGradient(0, gy, 0, H); gr.addColorStop(0, css(P.ground)); gr.addColorStop(1, css(P.groundDeep));
    g.fillStyle = gr; g.fillRect(0, gy, W, H - gy);
    g.fillStyle = css(P.groundEdge); g.fillRect(0, gy, W, 1.5);
    const tex = css(P.groundEdge, 0.55);
    if (m === 'trail' || m === 'classic' || m === 'tower') {
      const path = mix(P.ground, m === 'trail' ? P.warn : P.ink, m === 'trail' ? 0.18 : 0.1);
      g.fillStyle = css(path); g.fillRect(0, gy + 9, W, 7);
      g.fillStyle = css(P.groundEdge, 0.4); for (let x = 0; x < W; x += 16) g.fillRect(x + hash(x) * 6, gy + 12 + hash(x + 1) * 2, 4, 1);
    }
    g.fillStyle = tex; g.strokeStyle = tex; g.lineWidth = 1;
    if (m === 'space') {
      for (let i = 0; i < 9; i++) { const x = (i / 9) * W + hash(i + 70) * 20, y = gy + 8 + hash(i + 71) * (H - gy - 14), r = 3 + hash(i + 72) * 6; g.beginPath(); g.ellipse(x, y, r * 1.6, r * 0.5, 0, 0, TAU); g.stroke(); }
    } else if (m === 'garden') {
      for (let r = 0; r < 4; r++) { g.beginPath(); for (let x = 0; x <= W; x += 4) { const y = gy + 7 + r * 7 + 1.4 * per(x, W, 8, r); x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
      for (let i = 0; i < 4; i++) { const x = (i / 4) * W + 30 + hash(i + 80) * 40, y = gy + 18 + hash(i + 81) * 14; g.fillStyle = css(P.groundEdge, 0.8); g.beginPath(); g.ellipse(x, y, 7, 4, 0, 0, TAU); g.fill(); }
    } else {
      for (let i = 0; i < Math.round(W / 22); i++) { const x = (i / Math.round(W / 22)) * W + hash(i + 60) * 12, y = gy + 3 + hash(i + 61) * 4; g.beginPath(); g.moveTo(x, y + 3); g.lineTo(x - 2, y - 1); g.moveTo(x, y + 3); g.lineTo(x + 2, y - 1.5); g.stroke(); }
    }
  }

  /* ---------- Repère qui grandit avec le rang ---------- */
  function rr(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
  function win(g, P, x, y, w, h, on) { g.fillStyle = on ? css(P.warn, P.glow ? 0.95 : 0.55) : css(P.bodyDeep); g.fillRect(x, y, w, h); }
  const LANDMARKS = {
    tower(g, d, P, cx, gy, w, top, t) {
      const n = d.floors, tw = Math.min(70, w * 0.5), fh = Math.min(17, (gy - top - 34) / n), x0 = cx - tw / 2;
      for (let i = 0; i < n; i++) {
        const y = gy - (i + 1) * fh, inset = i * 0.6;
        g.fillStyle = css(i % 2 ? P.body : P.bodyLight); g.fillRect(x0 + inset, y, tw - inset * 2, fh + 0.5);
        g.fillStyle = css(P.bodyDeep, 0.5); g.fillRect(x0 + inset, y, tw - inset * 2, 1);
        win(g, P, cx - 3, y + fh * 0.3, 6, fh * 0.45, i < n - 1 && (P.glow || i % 3 === 0));
      }
      const ty = gy - n * fh, iw = n * 0.6, x1 = x0 + iw, w1 = tw - iw * 2;
      g.fillStyle = css(P.body); for (let k = 0; k < 5; k++) g.fillRect(x1 + (k * w1) / 4.5, ty - 5, w1 / 9, 5);
      if (d.roof) { g.fillStyle = css(mix(P.accent, P.bodyDeep, 0.25)); g.beginPath(); g.moveTo(x1 - 3, ty - 5); g.lineTo(x1 + w1 + 3, ty - 5); g.lineTo(cx, ty - 5 - Math.min(26, w1 * 0.7)); g.fill(); }
      if (d.flag) {
        const py = ty - 5 - (d.roof ? Math.min(26, w1 * 0.7) : 0); g.fillStyle = css(P.ink); g.fillRect(cx - 0.75, py - 18, 1.5, 18);
        g.fillStyle = css(P.accent); g.beginPath(); g.moveTo(cx, py - 18); for (let k = 0; k <= 6; k++) g.lineTo(cx + k * 2.4, py - 18 + Math.sin(t * 4 - k * 0.8) * 1.4 * (k / 6)); for (let k = 6; k >= 0; k--) g.lineTo(cx + k * 2.4, py - 11 + Math.sin(t * 4 - k * 0.8) * 1.4 * (k / 6)); g.fill();
      }
      for (let b = 0; b < d.banners; b++) {
        const side = b % 2 ? 1 : -1, fi = Math.min(n - 1, 1 + Math.floor(b / 2) * 2), y = gy - (fi + 1) * fh + 2, bx = side < 0 ? x0 + fi * 0.6 + 4 : x0 + tw - fi * 0.6 - 12, sw = Math.sin(t * 1.6 + b) * 1.2;
        g.fillStyle = css(P.accent, 0.92); g.beginPath(); g.moveTo(bx, y); g.lineTo(bx + 8, y); g.lineTo(bx + 8 + sw, y + fh * 1.3); g.lineTo(bx + 4 + sw, y + fh * 1.05); g.lineTo(bx + sw, y + fh * 1.3); g.fill();
      }
      for (let k = 0; k < d.torches; k++) {
        const side = k % 2 ? 1 : -1, x = cx + side * (tw / 2 + 10 + Math.floor(k / 2) * 14), f = 0.5 + 0.5 * Math.sin(t * 9 + k * 2);
        g.fillStyle = css(P.bodyDeep); g.fillRect(x - 1, gy - 14, 2, 14);
        g.fillStyle = css(P.warn, 0.25 + 0.1 * f); g.beginPath(); g.arc(x, gy - 17, 6 + f, 0, TAU); g.fill();
        g.fillStyle = css(P.warn); g.beginPath(); g.ellipse(x, gy - 17 - f, 2.2, 3.6 + f, 0, 0, TAU); g.fill();
      }
      g.fillStyle = css(P.bodyDeep); rr(g, cx - 5, gy - 11, 10, 11, [5, 5, 0, 0]); g.fill();
    },
    trail(g, d, P, cx, gy, w, top, t) {
      const x0 = cx - w / 2;
      for (let i = 0; i < d.tall; i++) {
        const bw = w / 7.5, bh = 34 + hash(i + 90) * 40 + i * 4, x = x0 + w * 0.12 + (i / Math.max(1, d.tall)) * w * 0.78;
        g.fillStyle = css(P.bodyDeep); g.fillRect(x, gy - 8 - bh, bw, bh + 8);
        for (let r = 0; r < bh / 8 - 1; r++) for (let c = 0; c < 2; c++) win(g, P, x + 2 + c * (bw / 2), gy - bh - 2 + r * 8, bw / 2 - 4, 3.5, P.glow ? hash(i * 9 + r * 3 + c) > 0.35 : hash(i * 9 + r * 3 + c) > 0.85);
      }
      if (d.steeple) { const sx = x0 + w * 0.72; g.fillStyle = css(P.bodyLight); g.fillRect(sx, gy - 34, 12, 34); g.beginPath(); g.moveTo(sx - 2, gy - 34); g.lineTo(sx + 14, gy - 34); g.lineTo(sx + 6, gy - 52); g.fill(); g.fillStyle = css(P.warn, 0.9); g.fillRect(sx + 4, gy - 28, 4, 5); }
      for (let i = 0; i < d.houses; i++) {
        const hw = 20 + hash(i + 40) * 8, hh = 13 + hash(i + 41) * 7, x = x0 + (i / Math.max(1, d.houses)) * (w - hw) + 2, front = d.settlement === 'town' || d.settlement === 'city';
        g.fillStyle = css(i % 2 ? P.body : P.bodyLight); g.fillRect(x, gy - hh, hw, hh);
        if (front && i % 2) { g.fillRect(x - 1, gy - hh - 7, hw + 2, 7); }
        else { g.fillStyle = css(mix(P.accent, P.bodyDeep, 0.4)); g.beginPath(); g.moveTo(x - 2, gy - hh); g.lineTo(x + hw + 2, gy - hh); g.lineTo(x + hw / 2, gy - hh - 9); g.fill(); }
        win(g, P, x + 4, gy - hh + 4, 5, 4, P.glow || i === 0); g.fillStyle = css(P.bodyDeep); g.fillRect(x + hw - 9, gy - 8, 5, 8);
      }
      if (d.tent) { const tx = cx - 6; g.fillStyle = css(P.bodyLight); g.beginPath(); g.moveTo(tx - 20, gy); g.lineTo(tx, gy - 24); g.lineTo(tx + 20, gy); g.fill(); g.fillStyle = css(P.bodyDeep); g.beginPath(); g.moveTo(tx - 5, gy); g.lineTo(tx, gy - 12); g.lineTo(tx + 5, gy); g.fill(); }
      if (d.fire) {
        const fx = cx + (d.tent ? 24 : w / 2 - 16), f = 0.5 + 0.5 * Math.sin(t * 8);
        g.fillStyle = css(P.warn, 0.22 + 0.08 * f); g.beginPath(); g.arc(fx, gy - 4, 10 + f * 2, 0, TAU); g.fill();
        g.fillStyle = css(P.bodyDeep); g.fillRect(fx - 6, gy - 2, 12, 2.5);
        g.fillStyle = css(P.warn); g.beginPath(); g.ellipse(fx, gy - 6 - f, 3.2, 5 + f * 1.4, 0, 0, TAU); g.fill();
        g.fillStyle = css(P.accent, 0.85); g.beginPath(); g.ellipse(fx, gy - 5, 1.6, 2.8, 0, 0, TAU); g.fill();
      }
    },
    space(g, d, P, cx, gy, w, top, t) {
      const cy = top + (gy - top) * 0.42 + Math.sin(t * 0.8) * 2, span = Math.min(w * 0.95, 30 + d.modules * 16);
      if (d.ring) { g.strokeStyle = css(P.ink, 0.5); g.lineWidth = 2; g.beginPath(); g.ellipse(cx, cy, span * 0.55, 12, 0, 0, TAU); g.stroke(); }
      g.fillStyle = css(P.bodyDeep); g.fillRect(cx - span / 2, cy - 1.5, span, 3);
      for (let i = 0; i < d.panels; i++) {
        const side = i % 2 ? 1 : -1, x = cx + side * (span / 2 - 4 - Math.floor(i / 2) * 18), pw = 14, ph = 22;
        g.fillStyle = css(mix(P.accent, [40, 80, 160], 0.55)); g.fillRect(x - pw / 2, cy - ph - 4, pw, ph); g.fillRect(x - pw / 2, cy + 4, pw, ph);
        g.strokeStyle = css(P.ink, 0.35); g.lineWidth = 0.8; for (let k = 1; k < 3; k++) { g.beginPath(); g.moveTo(x - pw / 2, cy - 4 - (ph * k) / 3); g.lineTo(x + pw / 2, cy - 4 - (ph * k) / 3); g.moveTo(x - pw / 2, cy + 4 + (ph * k) / 3); g.lineTo(x + pw / 2, cy + 4 + (ph * k) / 3); g.stroke(); }
      }
      for (let i = 0; i < d.modules; i++) {
        const k = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2), x = cx + k * 15, h = i === 0 ? 20 : 13;
        g.fillStyle = css(i === 0 ? P.bodyLight : P.body); rr(g, x - 7, cy - h / 2, 14, h, 4); g.fill();
        g.fillStyle = css(P.warn, P.glow ? 0.9 : 0.5); g.fillRect(x - 2, cy - 2, 4, 3);
      }
      if (d.dish) { const dx = cx, dy = cy - 18; g.strokeStyle = css(P.bodyLight); g.lineWidth = 1.5; g.beginPath(); g.moveTo(dx, cy - 10); g.lineTo(dx, dy); g.stroke(); g.fillStyle = css(P.bodyLight); g.beginPath(); g.arc(dx, dy - 1, 7, Math.PI * 1.05, Math.PI * 1.95); g.fill(); }
      for (let i = 0; i < d.lights; i++) { const on = Math.sin(t * 3 + i * 1.7) > 0.2; if (on) { g.fillStyle = css(i % 2 ? P.good : P.accent); g.beginPath(); g.arc(cx + ((i % 2 ? 1 : -1) * span * (0.2 + i * 0.07)), cy + 1, 1.8, 0, TAU); g.fill(); } }
      // base au sol
      g.fillStyle = css(P.body); rr(g, cx - 16, gy - 9, 32, 9, [9, 9, 0, 0]); g.fill(); win(g, P, cx - 3, gy - 6, 6, 3, true);
    },
    garden(g, d, P, cx, gy, w, top, t) {
      const x0 = cx - w / 2, pink = mix(P.accent, [255, 182, 203], 0.55);
      if (d.torii) {
        const tx = x0 + w * 0.12, tw = 34, th = 42, red = mix(P.accent, [200, 50, 40], 0.4);
        g.fillStyle = css(red); g.fillRect(tx + 4, gy - th, 3.5, th); g.fillRect(tx + tw - 7.5, gy - th, 3.5, th);
        g.fillRect(tx, gy - th - 1, tw, 4); g.fillRect(tx + 2, gy - th + 7, tw - 4, 2.5); g.fillStyle = css(P.bodyDeep); g.fillRect(tx - 3, gy - th - 4, tw + 6, 3);
      }
      if (d.pond) { g.fillStyle = css(mix(P.top, P.accent, 0.12), 0.85); g.beginPath(); g.ellipse(cx + w * 0.08, gy + 10, w * 0.22, 5, 0, 0, TAU); g.fill(); g.strokeStyle = css(P.ink, 0.25); g.lineWidth = 1; g.beginPath(); g.ellipse(cx + w * 0.08 + Math.sin(t) * 3, gy + 10, 6, 1.6, 0, 0, TAU); g.stroke(); }
      for (let i = 0; i < d.trees; i++) {
        const x = x0 + w * (0.42 + i * 0.22), h = 34 + i * 6, sw = Math.sin(t * 0.9 + i) * 1.2;
        g.strokeStyle = css(P.bodyDeep); g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, gy); g.quadraticCurveTo(x - 4, gy - h / 2, x + sw, gy - h); g.stroke();
        g.fillStyle = css(d.blossom ? pink : P.good, 0.9);
        for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; g.beginPath(); g.arc(x + sw + Math.cos(a) * 10, gy - h - 2 + Math.sin(a) * 6, 8, 0, TAU); g.fill(); }
      }
      if (d.lantern) {
        const lx = x0 + w * 0.92, glow = P.glow ? 0.85 : 0.35;
        g.fillStyle = css(P.bodyLight); g.fillRect(lx - 2, gy - 12, 4, 12); g.fillRect(lx - 7, gy - 22, 14, 3); g.fillRect(lx - 5, gy - 19, 10, 7);
        g.fillStyle = css(P.warn, glow); g.fillRect(lx - 3, gy - 18, 6, 5);
        if (P.glow) { g.fillStyle = css(P.warn, 0.18); g.beginPath(); g.arc(lx, gy - 16, 12, 0, TAU); g.fill(); }
      }
      for (let i = 0; i < d.flowers; i++) {
        const x = x0 + 6 + hash(i + 300) * (w - 12), y = gy + 2 + hash(i + 301) * 10, sw = Math.sin(t * 1.5 + i) * 0.8;
        g.strokeStyle = css(P.good, 0.8); g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + sw, y - 6); g.stroke();
        g.fillStyle = css(i % 3 === 0 ? P.warn : i % 3 === 1 ? pink : P.accent, 0.95); g.beginPath(); g.arc(x + sw, y - 7, 2, 0, TAU); g.fill();
      }
      // pierre zen
      g.fillStyle = css(P.bodyLight); g.beginPath(); g.ellipse(cx - w * 0.05, gy + 2, 10, 6, 0, Math.PI, 0); g.fill();
    },
    classic(g, d, P, cx, gy, w, top, t) {
      const bw = Math.min(w * 0.6, 64 + (d.wing ? 22 : 0)), bh = 34, x0 = cx + w / 2 - bw - 4;
      g.fillStyle = css(P.bodyLight); g.fillRect(x0, gy - bh, bw, bh);
      g.fillStyle = css(P.bodyDeep); g.fillRect(x0 - 2, gy - bh - 3, bw + 4, 3);
      if (d.wing) { g.fillStyle = css(P.body); g.fillRect(x0 + bw - 20, gy - bh - 14, 20, 14); win(g, P, x0 + bw - 15, gy - bh - 10, 10, 5, P.glow); }
      for (let k = 0; k < 3; k++) win(g, P, x0 + 6 + k * 12, gy - bh + 8, 8, 8, P.glow || k === 1);
      g.fillStyle = css(P.bodyDeep); g.fillRect(x0 + bw - 16, gy - 14, 9, 14);
      if (d.dome) { const dx = x0 + 18; g.fillStyle = css(P.body); g.beginPath(); g.arc(dx, gy - bh - 3, 13, Math.PI, 0); g.fill(); g.fillStyle = css(P.bodyDeep); g.fillRect(dx - 1.5, gy - bh - 15, 3, 12); }
      if (d.antenna) { const ax = x0 + bw - 6, on = Math.sin(t * 3) > 0; g.strokeStyle = css(P.ink, 0.8); g.lineWidth = 1.2; g.beginPath(); g.moveTo(ax, gy - bh - 3); g.lineTo(ax, gy - bh - 24); g.stroke(); g.fillStyle = css(on ? P.accent : P.bodyDeep); g.beginPath(); g.arc(ax, gy - bh - 25, 2, 0, TAU); g.fill(); }
      if (d.dish) { const sx = x0 + bw * 0.55, sy = gy - bh - 8; g.fillStyle = css(P.body); g.fillRect(sx - 1, sy, 2, 6); g.beginPath(); g.arc(sx, sy, 8, Math.PI * 1.15 + Math.sin(t * 0.4) * 0.2, Math.PI * 1.95 + Math.sin(t * 0.4) * 0.2); g.fill(); }
      if (d.beacon) { const f = 0.5 + 0.5 * Math.sin(t * 2); g.fillStyle = css(P.good, 0.2 + 0.2 * f); g.beginPath(); g.arc(x0 + 18, gy - bh - 18, 7 + f * 3, 0, TAU); g.fill(); }
      // établi et fioles devant le labo
      const tw = d.flasks * 9 + 8, tx = Math.max(cx - w / 2, x0 - tw - 4);
      g.fillStyle = css(P.bodyDeep); g.fillRect(tx, gy - 9, tw, 2.5); g.fillRect(tx + 2, gy - 7, 2, 7); g.fillRect(tx + tw - 4, gy - 7, 2, 7);
      for (let i = 0; i < d.flasks; i++) {
        const fx = tx + 7 + i * 9, col = [P.accent, P.good, P.warn][i % 3], b = Math.sin(t * 3 + i * 1.3);
        g.fillStyle = css(P.ink, 0.35); g.beginPath(); g.moveTo(fx - 1.5, gy - 18); g.lineTo(fx + 1.5, gy - 18); g.lineTo(fx + 4, gy - 9.5); g.lineTo(fx - 4, gy - 9.5); g.fill();
        g.fillStyle = css(col, 0.9); g.beginPath(); g.moveTo(fx - 2.6, gy - 13.5); g.lineTo(fx + 2.6, gy - 13.5); g.lineTo(fx + 4, gy - 9.5); g.lineTo(fx - 4, gy - 9.5); g.fill();
        g.fillStyle = css(col, 0.7); g.beginPath(); g.arc(fx + b * 0.6, gy - 20 - (1 + b) * 2, 1, 0, TAU); g.fill();
      }
      for (let i = 0; i < d.tubes; i++) { g.strokeStyle = css(P.good, 0.55); g.lineWidth = 1.2; g.beginPath(); g.moveTo(x0, gy - 20 + i * 4); g.quadraticCurveTo(x0 - 10, gy - 28 + i * 4, x0 - 4 - i * 9, gy - 18); g.stroke(); }
    }
  };

  /* ---------- Héros de repli (si LS.Hero n'est pas encore chargé) ---------- */
  function fallbackHero(g, o) {
    const { x, y, h, pose, t, colors } = o, s = h / 46, ph = pose === 'walk' ? Math.sin(t / 130) : 0, up = pose === 'cheer' || pose === 'victory';
    const jump = pose === 'victory' ? Math.abs(Math.sin(t / 180)) * 5 * s : pose === 'cheer' ? Math.abs(Math.sin(t / 140)) * 3 * s : Math.abs(ph) * 1.2 * s;
    const by = y - jump;
    g.strokeStyle = colors.text; g.lineCap = 'round'; g.lineWidth = 4 * s;
    g.beginPath(); g.moveTo(x, by - 16 * s); g.lineTo(x - 5 * ph * s, by); g.moveTo(x, by - 16 * s); g.lineTo(x + 5 * ph * s, by); g.stroke();
    g.fillStyle = colors.accent; rr(g, x - 6 * s, by - 32 * s, 12 * s, 17 * s, 4 * s); g.fill();
    g.strokeStyle = colors.text; g.lineWidth = 3 * s; g.beginPath();
    if (up) { g.moveTo(x - 5 * s, by - 29 * s); g.lineTo(x - 10 * s, by - 41 * s); g.moveTo(x + 5 * s, by - 29 * s); g.lineTo(x + 10 * s, by - 41 * s); }
    else { g.moveTo(x - 5 * s, by - 29 * s); g.lineTo(x - 6 * s + 4 * ph * s, by - 19 * s); g.moveTo(x + 5 * s, by - 29 * s); g.lineTo(x + 6 * s - 4 * ph * s, by - 19 * s); }
    g.stroke();
    g.fillStyle = colors.text; g.beginPath(); g.arc(x, by - 38 * s, 6 * s, 0, TAU); g.fill();
  }

  /* ---------- Particules d'ambiance ---------- */
  function spawn(p, kind, W, gy, first, night) {
    const r = Math.random;
    p.kind = kind; p.ph = r() * TAU; p.life = 0;
    if (kind === 'bubbles') { p.x = r() * W; p.y = first ? r() * gy : gy + 6; p.vy = -(10 + r() * 16); p.vx = 0; p.s = 1.5 + r() * 2.8; p.max = 99; }
    else if (kind === 'sparks') { p.x = r() * W; p.y = first ? gy - r() * gy * 0.6 : gy - r() * 8; p.vy = -(16 + r() * 26); p.vx = (r() - 0.5) * 10; p.s = 1 + r() * 1.3; p.max = 1.6 + r() * 1.8; }
    else if (kind === 'dust') { p.x = first ? r() * W : -6; p.y = gy - 4 - r() * 46; p.vx = 8 + r() * 16; p.vy = (r() - 0.5) * 3; p.s = 0.7 + r() * 1.2; p.max = 99; }
    else if (kind === 'tumble') { p.x = -20 - r() * W * (first ? 0.3 : 1.2); p.y = gy + 4; p.vx = 30 + r() * 18; p.vy = 0; p.s = 5 + r() * 2; p.max = 99; }
    else if (kind === 'stars') { p.x = r() * W * 0.7; p.y = 6 + r() * gy * 0.35; p.vx = 210 + r() * 90; p.vy = 60 + r() * 40; p.s = 1.4; p.max = 0.7; p.wait = (first ? r() * 3 : 2 + r() * 6); }
    else if (kind === 'comet') { p.x = first ? r() * W : -30; p.y = 14 + r() * gy * 0.25; p.vx = 9 + r() * 5; p.vy = 1.2; p.s = 2; p.max = 99; }
    else if (kind === 'petals') { p.x = first ? r() * W : r() * W * 1.2 - W * 0.2; p.y = first ? r() * gy : -6; p.vx = 7 + r() * 10; p.vy = 10 + r() * 12; p.s = 2 + r() * 1.6; p.max = 99; }
    else if (kind === 'fireflies') { p.x = r() * W; p.y = gy - 6 - r() * 50; p.vx = (r() - 0.5) * 8; p.vy = (r() - 0.5) * 6; p.s = 1.3 + r() * 0.8; p.max = 99; }
    p.night = night;
    return p;
  }
  function stepParticle(p, dt, W, H, gy) {
    if (p.wait > 0) { p.wait -= dt; if (p.wait <= 0) { p.life = 0; p.x = Math.random() * W * 0.7; p.y = 6 + Math.random() * gy * 0.35; } return true; }
    p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'bubbles') p.x += Math.sin(p.life * 2 + p.ph) * 0.35;
    else if (p.kind === 'petals') { p.x += Math.sin(p.life * 1.6 + p.ph) * 0.4; }
    else if (p.kind === 'fireflies') { p.vx += (Math.random() - 0.5) * 12 * dt; p.vy += (Math.random() - 0.5) * 10 * dt; p.vx = clamp(p.vx, -8, 8); p.vy = clamp(p.vy, -6, 6); if (p.y > gy - 2 || p.y < gy - 70) p.vy = -p.vy; if (p.x < -5) p.x = W + 4; if (p.x > W + 5) p.x = -4; }
    if (p.kind === 'stars' && p.life > p.max) { p.wait = 2 + Math.random() * 6; return true; }
    if (p.life > p.max) return false;
    return p.x > -40 && p.x < W + 40 && p.y > -20 && p.y < H + 10;
  }
  function drawParticle(g, p, P) {
    if (p.wait > 0) return;
    if (p.kind === 'bubbles') { g.strokeStyle = css(P.ink, 0.45); g.lineWidth = 0.9; g.beginPath(); g.arc(p.x, p.y, p.s, 0, TAU); g.stroke(); g.fillStyle = css(WHITE, 0.5); g.fillRect(p.x - p.s * 0.45, p.y - p.s * 0.5, 1, 1); }
    else if (p.kind === 'sparks') { const a = clamp(1 - p.life / p.max, 0, 1) * (0.6 + 0.4 * Math.sin(p.life * 20 + p.ph)); g.fillStyle = css(p.ph > 3 ? P.warn : P.accent, a); g.fillRect(p.x, p.y, p.s, p.s); }
    else if (p.kind === 'dust') { g.fillStyle = css(P.ink, 0.28); g.beginPath(); g.arc(p.x, p.y, p.s, 0, TAU); g.fill(); }
    else if (p.kind === 'tumble') { const a = p.x / p.s, y = p.y - p.s - Math.abs(Math.sin(p.x / 18)) * 6; g.strokeStyle = css(mix(P.warn, P.bodyDeep, 0.5), 0.85); g.lineWidth = 1; g.beginPath(); for (let k = 0; k < 4; k++) g.ellipse(p.x, y, p.s, p.s * 0.75, a + k * 0.8, 0, TAU); g.stroke(); }
    else if (p.kind === 'stars') { const a = Math.sin((p.life / p.max) * Math.PI), gr = g.createLinearGradient(p.x, p.y, p.x - p.vx * 0.12, p.y - p.vy * 0.12); gr.addColorStop(0, css(P.star, a)); gr.addColorStop(1, css(P.star, 0)); g.strokeStyle = gr; g.lineWidth = p.s; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.12, p.y - p.vy * 0.12); g.stroke(); }
    else if (p.kind === 'comet') { const gr = g.createLinearGradient(p.x, p.y, p.x - 46, p.y - 6); gr.addColorStop(0, css(P.star, 0.85)); gr.addColorStop(1, css(P.accent, 0)); g.strokeStyle = gr; g.lineWidth = 2.4; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - 46, p.y - 6); g.stroke(); g.fillStyle = css(P.star); g.beginPath(); g.arc(p.x, p.y, p.s, 0, TAU); g.fill(); }
    else if (p.kind === 'petals') { g.fillStyle = css(mix(P.accent, [255, 182, 203], 0.55), 0.85); g.beginPath(); g.ellipse(p.x, p.y, p.s, p.s * 0.55, p.life * 2 + p.ph, 0, TAU); g.fill(); }
    else if (p.kind === 'fireflies') { const a = 0.35 + 0.65 * Math.max(0, Math.sin(p.life * 2.4 + p.ph)); g.fillStyle = css(mix(P.warn, P.good, 0.4), a * 0.25); g.beginPath(); g.arc(p.x, p.y, p.s * 3.5, 0, TAU); g.fill(); g.fillStyle = css(mix(P.warn, P.good, 0.4), a); g.beginPath(); g.arc(p.x, p.y, p.s, 0, TAU); g.fill(); }
  }

  /* ---------- Interface ---------- */
  const { esc } = APP;
  const T = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);
  const isEn = () => !!(LS.i18n && LS.i18n.lang === 'en');
  const mq = (q) => (window.matchMedia ? window.matchMedia(q) : { matches: false, addEventListener() {} });
  const reducedMq = mq('(prefers-reduced-motion: reduce)');
  const reduced = () => {
    if (APP.reducedMotion) { try { return !!APP.reducedMotion(); } catch (e) { /* repli ci-dessous */ } }
    let p = {}; try { p = LS.Prefs.get() || {}; } catch (e) { p = {}; }
    return !!(reducedMq.matches || p.motion === 'reduce' || document.documentElement.getAttribute('data-motion') === 'reduce');
  };
  const fxNow = () => { try { return APP.fxOf ? APP.fxOf() : { particles: 'none', intensity: 0 }; } catch (e) { return { particles: 'none', intensity: 0 }; } };
  const hourNow = () => { const o = LS.sceneLogic.hourOverride; if (typeof o === 'number' && isFinite(o)) return o; const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
  const isHidden = () => { try { return !!LS.Prefs.get().sceneHidden; } catch (e) { return false; } };
  const setHidden = (v) => { try { LS.Prefs.set({ sceneHidden: !!v }); } catch (e) { /* préférence non enregistrée */ } };
  const EYE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/><path d="M4 4l16 16"/></svg>';
  const HERO_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="7" r="3.2"/><path d="M4 20c0-3.6 2.7-6 6-6 1.3 0 2.5.4 3.5 1"/><path d="M17.5 13.5l.9 1.9 2.1.3-1.5 1.5.4 2.1-1.9-1-1.9 1 .4-2.1-1.5-1.5 2.1-.3z"/></svg>';
  const deps = () => ({ levelOf: APP.levelOf, rankIdx: APP.rankIdx, streak: APP.streak, todayItems: APP.todayItems });
  const words = () => {
    const en = isEn();
    const raw = (k, fr, enW) => APP.word(k, en ? enW : fr);
    const w = { level: raw('level', 'Niveau', 'Level'), rank: raw('rank', 'rang', 'rank'), streak: raw('streak', 'série', 'streak'), habit: raw('habit', 'habitude', 'habit') };
    if (!en) return w;
    // En anglais, les mots de l'univers passent par la traduction ; un mot propre à la personne (sans traduction) reste tel quel, sans « s » ajouté.
    const hRaw = w.habit;
    Object.keys(w).forEach((k) => { w[k] = T(w[k]); });
    if (hRaw !== 'habit' && w.habit === hRaw) w.habits = hRaw;
    return w;
  };
  const SPEED = { far: 4, mid: 11, ground: 24 }; // px/s, parallaxe douce
  const CHEER_MS = 1500, VICTORY_MS = 2500;
  const poseTimers = { cheerUntil: 0, victoryUntil: 0 }; // au niveau du module : survit à un nouveau rendu de la vue

  let cur = null; // instance affichée (une seule scène sur Maintenant)
  // Scène 3D (scene3d.js) : choisie si WebGL est disponible et que les animations ne sont pas réduites ; sinon repli 2D ci-dessous.
  let lost3d = false; // contexte WebGL perdu pendant la session → 2D jusqu'au rechargement
  const S3 = () => (LS.Scene3D && typeof LS.Scene3D.mount === 'function' ? LS.Scene3D : null);
  const want3d = () => {
    const s = S3(); if (!s) return false;
    let ok = false; try { ok = !!s.supported(); } catch (e) { ok = false; }
    const pick = s.logic && s.logic.rendererChoice ? s.logic.rendererChoice({ supported: ok, reduced: reduced(), lost: lost3d }) : (ok && !reduced() && !lost3d ? '3d' : '2d');
    return pick === '3d';
  };

  function create(el, prof) {
    const inst = { el, prof, alive: true, raf: 0, last: 0, visible: true, pulseUntil: 0, tipTimer: 0, veilTimer: 0, tok: null, tokAge: 0, st: null, text: '', world: null, worldName: '', prevWorldId: '', rewards: null, clock: 0, parts: [], pKey: '', cache: null, cacheKey: '' };
    let stage = null, cv = null, tip = null, wBadge = null, wBadgeName = null, veil = null, g = null, W = 0, H = 0, dpr = 1;

    function triggerRegionSwap() {
      if (reduced()) return;
      if (veil) { veil.classList.add('on'); clearTimeout(inst.veilTimer); inst.veilTimer = setTimeout(() => { if (veil) veil.classList.remove('on'); }, 220); }
      if (wBadge) { wBadge.classList.add('sc-world-swap'); setTimeout(() => { if (wBadge) wBadge.classList.remove('sc-world-swap'); }, 300); }
    }
    function compute() {
      const univ = APP.universe();
      let st; try { st = sceneState(inst.prof, deps(), univ); } catch (e) { st = sceneState(null, null, null); console.error('scene', e); }
      let rn = ''; try { rn = APP.titleOf ? APP.titleOf(st.level) : ''; } catch (e) { rn = ''; }
      inst.st = st; inst.text = sceneText(st, words(), isEn() ? 'en' : 'fr', T(rn));
      inst.world = worldOf(univ, st.rank);
      inst.worldName = inst.world ? (isEn() ? (inst.world.en || T(inst.world.name)) : inst.world.name) : '';
      const nextWid = inst.world ? inst.world.id : '';
      if (inst.prevWorldId && nextWid && inst.prevWorldId !== nextWid) triggerRegionSwap();
      inst.prevWorldId = nextWid;
      inst.rewards = rewardsOf(inst.prof, APP.rewards);
      inst.decor = decorOf(st.metaphor, st.rank);
      try { const gh = inst.prof && inst.prof.game && inst.prof.game.hero; inst.hero = LS.Hero && LS.Hero.clean ? LS.Hero.clean(gh) : gh; } catch (e) { inst.hero = null; } inst.wx = weatherOf(st.done, st.total);
      if (stage) {
        if (wBadgeName) wBadgeName.textContent = inst.worldName;
        if (wBadge) wBadge.hidden = !inst.worldName;
        label(); if (tip) tip.textContent = inst.text;
        stage.dataset.metaphor = st.metaphor; stage.dataset.world = nextWid;
      }
    }
    // aria-label : la phrase de progression, le nom de la région, plus la description du décor quand la 3D est affichée.
    function label() {
      if (!stage) return;
      const reg = inst.worldName ? ' · ' + inst.worldName : '';
      let extra = '';
      const s = S3();
      if (inst.s3 && s && s.logic) {
        try { extra = ' · ' + T(s.logic.decorLabel(s.logic.decor3d(inst.st.metaphor, inst.st.stage))); } catch (e) { extra = ''; }
        try { const lvl = s.logic.levelLabel ? s.logic.levelLabel(inst.st.done, inst.st.total) : ''; if (lvl) extra += ' · ' + T(lvl); } catch (e) { /* sans chemin */ }
      }
      stage.setAttribute('aria-label', inst.text + reg + extra);
      stage.dataset.render = inst.s3 ? '3d' : '2d';
    }
    function state3d() {
      const hour = hourNow(), tod = timeOfDay(hour), rw = inst.rewards || rewardsOf(inst.prof, APP.rewards);
      if (!inst.tok) { inst.tok = readTokens(); inst.tokAge = 0; }
      return Object.assign({}, inst.st, {
        hero: inst.hero, wx: inst.wx, fx: fxNow(), hour, tod, cel: celestial(hour),
        world: inst.world, companion: rw.companion, boss: rw.boss, deco: rw.deco, outfit: rw.outfit, chest: chestOf(inst.prof, APP.rewards),
        colors: palette(inst.tok, inst.st.metaphor, tod, inst.wx)
      });
    }
    function mount3d() {
      const s = S3();
      try {
        inst.s3 = s.mount(stage, state3d(), {
          refresh: () => { inst.tok = null; return state3d(); },
          onLost: () => { lost3d = true; inst.s3 = null; if (cv) cv.style.display = ''; label(); inst.cacheKey = ''; inst.redraw(); }
        });
        if (cv) cv.style.display = 'none';
      } catch (e) { inst.s3 = null; lost3d = true; if (cv) cv.style.display = ''; }
      label();
    }
    function unmount3d() { if (inst.s3) { try { inst.s3.destroy(); } catch (e) { /* déjà libérée */ } inst.s3 = null; } }
    function size() {
      if (!cv) return;
      const w = Math.max(160, Math.round(stage.clientWidth || el.clientWidth || 320)), h = w < 420 ? 220 : 244;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      if (w === W && h === H && cv.width === Math.round(w * dpr)) return;
      W = w; H = h; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.height = h + 'px';
      g = cv.getContext('2d'); if (g) g.setTransform(dpr, 0, 0, dpr, 0, 0);
      inst.cacheKey = ''; inst.pKey = '';
    }
    const layout = () => {
      const gy = Math.round(H * 0.74), lw = clamp(W * 0.34, 110, 210), lx = W - lw / 2 - 10;
      return { gy, lw, lx, top: 54, x0: 26, x1: Math.max(60, lx - lw / 2 - 18) };
    };
    function offscreen() { const c = document.createElement('canvas'); c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); return { c, x }; }
    // Plans statiques (ciel) et motifs périodiques (lointain, intermédiaire, sol), redessinés seulement si quelque chose change
    function ensureCache(P, hour) {
      const m = inst.st.metaphor, L = layout(), cel = celestial(hour);
      const key = [W, H, dpr, m, P.tod, inst.wx.kind, inst.wx.veil, inst.tok.key, Math.round(cel.p * 40)].join('|');
      if (key === inst.cacheKey && inst.cache) return inst.cache;
      const sky = offscreen(), far = offscreen(), mid = offscreen(), ground = offscreen(), s = sky.x;
      const gr = s.createLinearGradient(0, 0, 0, L.gy); gr.addColorStop(0, css(P.top)); gr.addColorStop(1, css(P.bot));
      s.fillStyle = gr; s.fillRect(0, 0, W, H);
      if (P.night || P.tod === 'dawn' || P.tod === 'dusk') {
        const n = P.night ? 60 : 18;
        for (let i = 0; i < n; i++) { const a = (P.night ? 0.35 : 0.18) + hash(i + 7) * 0.5; s.fillStyle = css(P.star, inst.wx.kind === 'overcast' ? a * 0.45 : a); const r = 0.5 + hash(i + 3) * 0.9; s.beginPath(); s.arc(hash(i + 1) * W, hash(i + 2) * L.gy * 0.85, r, 0, TAU); s.fill(); }
      }
      if (m === 'space') { // planète et nébuleuse
        const px = W * 0.42, py = L.gy * 0.4, pr = Math.min(34, W * 0.075);
        const ng = s.createRadialGradient(W * 0.55, L.gy * 0.3, 4, W * 0.55, L.gy * 0.3, W * 0.4); ng.addColorStop(0, css(P.accent, 0.16)); ng.addColorStop(1, css(P.accent, 0)); s.fillStyle = ng; s.fillRect(0, 0, W, L.gy);
        const pg = s.createLinearGradient(px - pr, py - pr, px + pr, py + pr); pg.addColorStop(0, css(mix(P.accent, WHITE, 0.3))); pg.addColorStop(1, css(mix(P.accent, VOID, 0.6)));
        s.fillStyle = pg; s.beginPath(); s.arc(px, py, pr, 0, TAU); s.fill();
        s.strokeStyle = css(P.ink, 0.35); s.lineWidth = 1.5; s.beginPath(); s.ellipse(px, py, pr * 1.7, pr * 0.35, -0.3, 0, TAU); s.stroke();
      }
      // soleil ou lune
      const cx = W * (0.08 + 0.84 * cel.p) * (m === 'space' ? 0.9 : 1), cy = 26 + (L.gy * 0.62) * (1 - Math.sin(Math.PI * cel.p));
      if (m === 'space' && cel.body === 'moon') { /* dans l'espace, la planète tient lieu de lune */ }
      else if (cel.body === 'sun') {
        const sun = mix([255, 210, 110], P.warn, 0.3), col = P.tod === 'day' ? mix(sun, WHITE, 0.3) : mix(sun, P.accent, 0.35), veil = inst.wx.kind === 'overcast' ? 0.55 : 1;
        const halo = s.createRadialGradient(cx, cy, 4, cx, cy, inst.wx.kind === 'golden' ? 90 : 46); halo.addColorStop(0, css(col, 0.45 * veil)); halo.addColorStop(1, css(col, 0)); s.fillStyle = halo; s.fillRect(0, 0, W, L.gy);
        s.fillStyle = css(col, veil); s.beginPath(); s.arc(cx, cy, 11, 0, TAU); s.fill();
        if (inst.wx.kind === 'golden') { s.strokeStyle = css(col, 0.22); s.lineWidth = 2; for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; s.beginPath(); s.moveTo(cx + Math.cos(a) * 16, cy + Math.sin(a) * 16); s.lineTo(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30); s.stroke(); } }
      } else {
        const mc = mix(WHITE, P.warn, 0.12);
        const halo = s.createRadialGradient(cx, cy, 4, cx, cy, 40); halo.addColorStop(0, css(mc, 0.22)); halo.addColorStop(1, css(mc, 0)); s.fillStyle = halo; s.fillRect(0, 0, W, L.gy);
        s.fillStyle = css(mc, 0.95); s.beginPath(); s.arc(cx, cy, 9, 0, TAU); s.fill();
        s.fillStyle = css(P.top, 0.9); s.beginPath(); s.arc(cx + 4, cy - 2.5, 8, 0, TAU); s.fill();
      }
      drawFar(far.x, W, H, L.gy, m, P); drawMid(mid.x, W, H, L.gy, m, P); drawGround(ground.x, W, H, L.gy, m, P);
      inst.cache = { sky: sky.c, far: far.c, mid: mid.c, ground: ground.c };
      inst.cacheKey = key;
      return inst.cache;
    }
    // Copie une bande horizontale (y0..y1) d'un motif périodique décalé de `off` px : seuls les pixels utiles sont copiés
    function blitStrip(c, off, y0, y1) {
      const o = ((off % W) + W) % W, a = Math.max(0, Math.floor(y0)), b = Math.min(H, Math.ceil(y1)), h = b - a;
      if (h <= 0) return;
      const sy = a * dpr, sh = h * dpr, ow = o * dpr, cw = c.width;
      if (cw - ow > 0.5) g.drawImage(c, ow, sy, cw - ow, sh, 0, a, W - o, h);
      if (ow > 0.5) g.drawImage(c, 0, sy, ow, sh, W - o, a, o, h);
    }
    function syncParticles(P, L, anim) {
      const fx = fxNow(), n = anim ? particleCount(fx.particles, fx.intensity, W) : 0;
      let kind = fx.particles;
      if (kind === 'petals' && P.night) kind = 'fireflies';
      const key = kind + '|' + n + '|' + W;
      if (key === inst.pKey) return;
      inst.pKey = key; inst.parts = [];
      for (let i = 0; i < n; i++) inst.parts.push(spawn({}, kind, W, L.gy, true, P.night));
      if (n && kind === 'dust') inst.parts.push(spawn({}, 'tumble', W, L.gy, true));
      if (n && kind === 'stars' && fx.intensity >= 1) inst.parts.push(spawn({}, 'comet', W, L.gy, true));
    }
    function drawHero(P, L, x, pose, ms) {
      const k = inst.tok, colors = { text: k.raw.text, accent: k.raw.accent, surface: k.raw.surface, muted: k.raw.muted };
      const h = Math.round(H * 0.21), y = L.gy + 12;
      if (LS.Hero && typeof LS.Hero.draw === 'function') {
        try {
          const hero = inst.hero;
          g.save(); LS.Hero.draw(g, { x, y, h, hero, metaphor: inst.st.metaphor, rank: inst.st.rank, pose, t: ms, colors }); g.restore();
          return;
        } catch (e) { g.restore(); }
      }
      fallbackHero(g, { x, y, h, pose, t: ms, colors: { text: css(P.skyDark ? mix(k.text, WHITE, 0.1) : k.text), accent: css(k.accent) } });
    }
    function draw(ms, dt) {
      if (inst.s3 || !cv || !g || !inst.st) return;
      if (!inst.tok || inst.tokAge++ > 120) { inst.tok = readTokens(); inst.tokAge = 0; }
      const anim = !reduced(), now = performance.now(), hour = hourNow(), tod = timeOfDay(hour), L = layout();
      const P = palette(inst.tok, inst.st.metaphor, tod, inst.wx);
      const pose = poseOf({ reduced: !anim, now, cheerUntil: poseTimers.cheerUntil, victoryUntil: poseTimers.victoryUntil });
      if (anim && pose === 'walk') inst.clock += dt || 0;
      const t = anim ? ms / 1000 : 0.8, c = inst.clock;
      const cache = ensureCache(P, hour);
      g.clearRect(0, 0, W, H);
      g.drawImage(cache.sky, 0, 0, W, H);
      // nuages (dérivent lentement)
      const cl = inst.wx.clouds, cc = P.skyDark ? mix(P.top, WHITE, inst.wx.kind === 'overcast' ? 0.22 : 0.14) : mix(P.bot, WHITE, 0.55);
      g.fillStyle = css(cc, inst.wx.kind === 'overcast' ? 0.75 : 0.55);
      for (let i = 0; i < cl; i++) {
        const span = W + 120, x = ((hash(i + 50) * span + (anim ? t * (3 + i * 0.7) : 0)) % span) - 60, y = 16 + hash(i + 51) * L.gy * 0.4, s = 0.7 + hash(i + 52) * 0.7;
        g.beginPath(); g.ellipse(x, y, 26 * s, 7 * s, 0, 0, TAU); g.ellipse(x - 10 * s, y - 4 * s, 12 * s, 7 * s, 0, 0, TAU); g.ellipse(x + 9 * s, y - 5 * s, 14 * s, 8 * s, 0, 0, TAU); g.fill();
      }
      if (inst.wx.kind === 'golden' && !P.night) { const gg = g.createLinearGradient(0, L.gy * 0.4, 0, L.gy); gg.addColorStop(0, css(P.warn, 0)); gg.addColorStop(1, css(P.warn, 0.14)); g.fillStyle = gg; g.fillRect(0, 0, W, L.gy); }
      blitStrip(cache.far, c * SPEED.far, L.gy - 110, L.gy + 2); blitStrip(cache.mid, c * SPEED.mid, L.gy - 60, L.gy + 4); blitStrip(cache.ground, c * SPEED.ground, L.gy, H);
      // repère du rang
      try { (LANDMARKS[inst.st.metaphor] || LANDMARKS.classic)(g, inst.decor, P, L.lx, L.gy + 4, L.lw, L.top, t); } catch (e) { console.error('scene', e); }
      // série : petites flammes en haut à gauche (sous le badge de région s'il est affiché)
      const sy = inst.worldName ? 46 : 22;
      for (let i = 0; i < STREAK_MAX; i++) {
        const on = i < inst.st.streakLit, x = 16 + i * 13, y = sy, f = anim ? Math.sin(t * 7 + i * 2) : 0;
        if (on) { g.fillStyle = css(P.warn, 0.95); g.beginPath(); g.ellipse(x, y - f * 0.6, 3, 4.6 + f * 0.6, 0, 0, TAU); g.fill(); g.fillStyle = css(P.accent, 0.9); g.beginPath(); g.ellipse(x, y + 1.4, 1.5, 2.2, 0, 0, TAU); g.fill(); }
        else { g.fillStyle = css(P.ink, 0.28); g.beginPath(); g.arc(x, y + 1, 2, 0, TAU); g.fill(); }
      }
      // héros : avance sur la progression
      const hx = L.x0 + (L.x1 - L.x0) * (inst.st.stage / RANK_MAX);
      const pulse = anim && now < inst.pulseUntil ? Math.max(0, Math.sin(((inst.pulseUntil - now) / 1400) * Math.PI)) : 0;
      if (pulse > 0 || pose === 'victory') { const a = Math.max(pulse, pose === 'victory' ? 0.6 : 0); const rg = g.createRadialGradient(hx, L.gy - 10, 2, hx, L.gy - 10, 40); rg.addColorStop(0, css(P.accent, 0.35 * a)); rg.addColorStop(1, css(P.accent, 0)); g.fillStyle = rg; g.fillRect(hx - 40, L.gy - 50, 80, 80); }
      g.fillStyle = css(P.bodyDeep, 0.35); g.beginPath(); g.ellipse(hx, L.gy + 12, 11, 2.6, 0, 0, TAU); g.fill();
      drawHero(P, L, hx, pose, anim ? ms : 0);
      // particules d'ambiance
      syncParticles(P, L, anim);
      if (inst.parts.length) {
        for (let i = 0; i < inst.parts.length; i++) {
          const p = inst.parts[i];
          if (!stepParticle(p, dt || 0, W, H, L.gy)) spawn(p, p.kind, W, L.gy, false, P.night);
          drawParticle(g, p, P);
        }
      }
    }
    function loop(now) {
      inst.raf = 0;
      if (!inst.alive || inst.s3) return;
      if (!el.isConnected) { inst.destroy(); return; }
      if (!reduced() && inst.visible && !document.hidden) {
        const dt = inst.last ? Math.min(0.05, (now - inst.last) / 1000) : 0.016;
        inst.last = now; draw(now, dt);
        inst.raf = requestAnimationFrame(loop);
      } else { inst.last = 0; draw(now, 0); }
    }
    inst.start = () => { if (inst.alive && !inst.s3 && !inst.raf && cv && !reduced() && inst.visible && !document.hidden && el.isConnected) { inst.last = 0; inst.raf = requestAnimationFrame(loop); } };
    inst.redraw = () => { if (!inst.alive || !cv) return; if (!el.isConnected) { inst.destroy(); return; } if (inst.s3) { inst.s3.update(state3d()); return; } size(); draw(performance.now(), 0); inst.start(); };
    inst.refresh = (prof) => { if (prof) inst.prof = prof; compute(); inst.cacheKey = ''; inst.redraw(); };
    inst.pulse = () => { if (inst.s3) return; inst.pulseUntil = performance.now() + 1400; inst.start(); inst.redraw(); };
    inst.destroy = () => {
      inst.alive = false; if (inst.raf) cancelAnimationFrame(inst.raf); inst.raf = 0; clearTimeout(inst.tipTimer); clearTimeout(inst.veilTimer); unmount3d();
      if (inst.ro) inst.ro.disconnect(); if (inst.io) inst.io.disconnect();
      inst.cache = null; inst.parts = [];
      if (cur === inst) cur = null;
    };

    function showTip(x) {
      if (!tip) return;
      tip.classList.add('on');
      const half = tip.offsetWidth / 2, w = stage.clientWidth;
      const px = x == null ? w / 2 : x;
      tip.style.left = clamp(px, half + 6, Math.max(half + 6, w - half - 6)) + 'px';
      clearTimeout(inst.tipTimer); inst.tipTimer = setTimeout(hideTip, 4500);
    }
    function hideTip() { if (tip) tip.classList.remove('on'); clearTimeout(inst.tipTimer); }

    function build() {
      unmount3d();
      // Anciens observateurs toujours déconnectés avant d'en créer de nouveaux (bascule 2D/3D, préférence de mouvement)
      if (inst.ro) { inst.ro.disconnect(); inst.ro = null; } if (inst.io) { inst.io.disconnect(); inst.io = null; }
      if (isHidden()) {
        el.innerHTML = `<div class="sc-collapsed"><button type="button" class="sc-show" data-sc-toggle>${esc(T('Afficher la scène'))}</button></div>`;
        stage = cv = tip = wBadge = wBadgeName = veil = g = null; inst.cache = null; inst.parts = []; inst.pKey = '';
        if (inst.ro) { inst.ro.disconnect(); inst.ro = null; } if (inst.io) { inst.io.disconnect(); inst.io = null; }
        if (inst.raf) { cancelAnimationFrame(inst.raf); inst.raf = 0; }
      } else {
        const heroLbl = esc(T('Personnaliser mon héros')), hideLbl = esc(T('Masquer la scène'));
        el.innerHTML = `<section class="tile sc" aria-label="${esc(T('Scène de progression'))}">
          <div class="sc-stage" role="img" tabindex="0"><canvas aria-hidden="true"></canvas><div class="sc-veil" aria-hidden="true"></div><div class="sc-world" aria-hidden="true" hidden><i class="sc-world-dot"></i><span class="sc-world-name"></span></div><div class="sc-tip" aria-hidden="true"></div></div>
          <div class="sc-tools">
            <button type="button" class="sc-btn sc-hero" data-sc-hero aria-label="${heroLbl}" title="${heroLbl}">${HERO_ICON}</button>
            <button type="button" class="sc-btn sc-hide" data-sc-toggle aria-label="${hideLbl}" title="${hideLbl}">${EYE}</button>
          </div>
        </section>`;
        stage = el.querySelector('.sc-stage'); cv = el.querySelector('canvas'); tip = el.querySelector('.sc-tip');
        wBadge = el.querySelector('.sc-world'); wBadgeName = el.querySelector('.sc-world-name'); veil = el.querySelector('.sc-veil');
        W = H = 0; inst.prevWorldId = ''; compute(); size();
        stage.addEventListener('pointerdown', (e) => { const r = stage.getBoundingClientRect(); tip.classList.contains('on') && e.pointerType !== 'mouse' ? hideTip() : showTip(e.clientX - r.left); });
        stage.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { const r = stage.getBoundingClientRect(); showTip(e.clientX - r.left); } });
        stage.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hideTip(); });
        stage.addEventListener('focus', () => showTip());
        stage.addEventListener('blur', hideTip);
        stage.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideTip(); else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tip.classList.contains('on') ? hideTip() : showTip(); } });
        const hb = el.querySelector('[data-sc-hero]');
        if (hb) hb.addEventListener('click', () => { if (APP.openHeroEditor) APP.openHeroEditor(); });
        if (window.ResizeObserver) { inst.ro = new ResizeObserver(() => { if (!el.isConnected) inst.destroy(); else inst.redraw(); }); inst.ro.observe(stage); }
        if (window.IntersectionObserver) { inst.io = new IntersectionObserver((es) => { inst.visible = es.some((x) => x.isIntersecting); if (inst.visible) { inst.redraw(); } else if (inst.raf) { cancelAnimationFrame(inst.raf); inst.raf = 0; } }); inst.io.observe(stage); }
        if (want3d()) mount3d();
        draw(performance.now(), 0); inst.start();
      }
      const b = el.querySelector('[data-sc-toggle]');
      if (b) b.addEventListener('click', () => { setHidden(!isHidden()); build(); const nb = el.querySelector('[data-sc-toggle]'); if (nb) nb.focus({ preventScroll: true }); });
    }
    inst.build = build;
    build();
    return inst;
  }

  APP.slot('scene', (el, prof) => {
    if (cur) cur.destroy();
    cur = create(el, prof);
  });

  /* ---------- Mises à jour sans re-rendre la vue (un seul abonnement pour tout le module) ---------- */
  let timer = 0, pulseNext = false;
  function schedule(prof, pulse) {
    if (pulse) pulseNext = true;
    clearTimeout(timer);
    timer = setTimeout(() => { // laisse habits.js finir d'écrire l'état avant de relire
      const c = cur; if (!c) return;
      if (!c.el.isConnected) { c.destroy(); return; }
      c.refresh(prof);
      if (pulseNext) { pulseNext = false; if (!reduced() && !isHidden()) c.pulse(); }
    }, 0);
  }
  // 3D : le héros saute vers le nœud suivant (détecté à la mise à jour) ; sinon petite joie sur place.
  const celebrate3d = (kind, pose) => { if (!cur || !cur.s3) return; if (typeof cur.s3.celebrate === 'function') cur.s3.celebrate(kind); else cur.s3.pose(pose); };
  APP.on('habit-done', (d) => { poseTimers.cheerUntil = performance.now() + CHEER_MS; celebrate3d('habit', 'cheer'); schedule(d && d.prof); });
  APP.on('xp', (d) => schedule(d && d.prof));
  APP.on('level-up', (d) => { poseTimers.victoryUntil = performance.now() + VICTORY_MS; celebrate3d('level', 'victory'); schedule(d && d.prof, true); });
  APP.on('universe', () => schedule(null));
  APP.on('hero', (d) => schedule(d && d.prof));
  APP.on('rewards', (d) => schedule(d && d.prof));
  APP.on('plan', (d) => schedule(d && d.prof));
  // Thème, accent, univers (attributs de <html>), préférence système, onglet caché : couleurs relues, animation suspendue
  const dirty = () => { if (cur && !isHidden() && !!cur.s3 !== want3d()) { cur.build(); return; } if (cur) { cur.tok = null; cur.cacheKey = ''; cur.pKey = ''; cur.redraw(); } };
  try { new MutationObserver(dirty).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-accent', 'data-universe', 'data-motion', 'class', 'style'] }); } catch (e) { /* rien */ }
  const onMq = (m) => { if (m && m.addEventListener) m.addEventListener('change', dirty); };
  onMq(reducedMq); onMq(mq('(prefers-color-scheme: dark)'));
  document.addEventListener('visibilitychange', () => { if (cur && !document.hidden) cur.redraw(); });
})();
