/* Lifespan — T8 — scène de progression animée (emplacement « scene » de Maintenant). Partie de LS.app (docs/CONTRATS-V4.md).
   Canvas 2D en matrice de points (même langage visuel que avatar.js), couleurs lues sur les jetons CSS.
   Aucune donnée écrite dans le profil : seule la préférence « scène masquée » va dans LS.Prefs (sceneHidden). */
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
    const habits = st.total > 1 ? habit + 's' : habit;
    const hab = st.total
      ? st.done + '/' + st.total + ' ' + habits + (en ? ' today' : " aujourd'hui")
      : (en ? 'no ' + habit + 's today' : 'aucune ' + habit + " aujourd'hui");
    return level + ' ' + st.level + ' · ' + rank + ' ' + (rankName || '') + ' · ' + streak + ' ' + st.streak + ' ' + days + ' · ' + hab;
  }
  LS.sceneLogic = { METAPHORS, normMetaphor, sceneState, sceneText, RANK_MAX, STREAK_MAX, SLOT_MAX };

  if (!APP.slot) return; // contexte de test sans interface

  /* ---------- Dessin (matrice de points) ---------- */
  const TAU = Math.PI * 2;
  function layer() {
    const m = new Map();
    return {
      add(col, a, x, y, r) { a = Math.round(a * 100) / 100; const k = col + '|' + a; let e = m.get(k); if (!e) { e = { col, a, p: [] }; m.set(k, e); } e.p.push(x, y, r); },
      flush(g) {
        m.forEach((e) => { g.globalAlpha = e.a; g.fillStyle = e.col; g.beginPath(); for (let i = 0; i < e.p.length; i += 3) { g.moveTo(e.p[i] + e.p[i + 2], e.p[i + 1]); g.arc(e.p[i], e.p[i + 1], e.p[i + 2], 0, TAU); } g.fill(); });
        g.globalAlpha = 1;
      }
    };
  }
  const line = (L, col, a, x1, y1, x2, y2, step, r) => { const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / step)); for (let i = 0; i <= n; i++) L.add(col, a, x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n, r); };
  const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const twinkle = (t, i) => 0.6 + 0.4 * Math.sin(t * 2.2 + i * 1.7);
  // Petit personnage en points ; (x, y) = pieds
  function figure(L, col, x, y, s) {
    L.add(col, 1, x, y - 17 * s, 2.6 * s);
    L.add(col, 1, x, y - 12 * s, 2.1 * s); L.add(col, 1, x, y - 8 * s, 2.1 * s);
    L.add(col, 0.9, x - 3.8 * s, y - 11 * s, 1.5 * s); L.add(col, 0.9, x + 3.8 * s, y - 11 * s, 1.5 * s);
    L.add(col, 0.9, x - 2.5 * s, y - 3.5 * s, 1.6 * s); L.add(col, 0.9, x + 2.5 * s, y - 3.5 * s, 1.6 * s);
  }
  function flame(L, c, x, y, t, i, on, s) {
    if (!on) { L.add(c.muted, 0.4, x, y, 1.6 * s); return; }
    const f = 0.5 + 0.5 * Math.sin(t * 7 + i * 2.3);
    L.add(c.warn, 0.95, x, y, 2.2 * s); L.add(c.warn, 0.8, x, y - 3.4 * s - f * 1.2, 1.7 * s); L.add(c.accent, 0.7 + 0.3 * f, x, y - 6.4 * s - f * 1.8, 1.2 * s);
  }
  const grid = (L, c, W, H, a) => { for (let y = 12; y < H; y += 14) for (let x = 12; x < W; x += 14) L.add(c.s3, a, x, y, 0.9); };

  const SCENES = {
    // Constellation sobre : 9 étoiles-rangs sur un arc, le point lumineux avance
    classic(L, W, H, st, c, t, pulse) {
      const m = 28, X = (q) => m + ((W - 2 * m) * q) / 8, Y = (q) => H * 0.62 - Math.sin((q / 8) * Math.PI) * H * 0.3;
      for (let i = 0; i < 8; i++) for (let k = 1; k <= 5; k++) { const q = i + k / 6; L.add(q <= st.stage ? c.accent : c.muted, q <= st.stage ? 0.75 : 0.28, X(q), Y(q), 1.3); }
      for (let i = 0; i <= 8; i++) { const on = i <= st.rank; L.add(on ? c.accent : c.s3, 1, X(i), Y(i), on ? 4.2 : 3.6); if (!on) L.add(c.muted, 0.5, X(i), Y(i), 1.5); }
      for (let i = 0; i < STREAK_MAX; i++) { const on = i < st.streakLit, x = W / 2 + (i - 3) * 20, y = 24; L.add(on ? c.text : c.muted, on ? twinkle(t, i) : 0.3, x, y, on ? 2.8 : 1.8); if (on) { L.add(c.text, 0.35, x - 5, y, 1); L.add(c.text, 0.35, x + 5, y, 1); } }
      const px = X(st.stage), py = Y(st.stage) - 14;
      L.add(c.accent, 0.18 + 0.12 * Math.sin(t * 3) + pulse * 0.3, px, py, 11 + pulse * 6); L.add(c.text, 1, px, py, 4.4);
      for (let i = 0; i < st.slots; i++) L.add(i < st.lit ? c.accent : c.s3, i < st.lit ? 1 : 0.9, W / 2 + (i - (st.slots - 1) / 2) * 18, H - 18, i < st.lit ? 4.2 : 3.2);
    },
    // Tour à étages : le personnage monte d'un étage par rang, torches = série, fenêtres = habitudes
    tower(L, W, H, st, c, t, pulse) {
      const tw = Math.min(150, W * 0.42), x0 = (W - tw) / 2, base = H - 16, fh = (H - 46) / 9;
      line(L, c.muted, 0.35, 10, base + 3, W - 10, base + 3, 8, 1.1);
      const litW = st.slots ? Math.round((st.lit / st.slots) * 6) : 0, wx = [0.13, 0.25, 0.37, 0.63, 0.75, 0.87];
      for (let i = 0; i <= RANK_MAX; i++) {
        const top = base - (i + 1) * fh, bot = base - i * fh, reach = i <= st.rank, col = reach ? c.text : c.muted, a = reach ? 0.85 : 0.32;
        line(L, col, a, x0, top, x0 + tw, top, 7, 1.2); line(L, col, a, x0, top, x0, bot, 6, 1.2); line(L, col, a, x0 + tw, top, x0 + tw, bot, 6, 1.2);
        for (let k = 0; k < 6; k++) {
          const wxk = x0 + tw * wx[k], wy = top + 4.5;
          if (i < st.rank) L.add(c.warn, 0.55, wxk, wy, 2);
          else if (i === st.rank) { const on = k < litW; L.add(on ? c.accent : c.s3, 1, wxk, wy, on ? 2.4 : 1.8); } else L.add(c.s3, 0.8, wxk, wy, 1.5);
        }
      }
      const rt = base - 9 * fh;
      line(L, c.text, 0.7, x0 - 4, rt, x0 + tw / 2, rt - 14, 7, 1.2); line(L, c.text, 0.7, x0 + tw + 4, rt, x0 + tw / 2, rt - 14, 7, 1.2);
      if (st.rank >= RANK_MAX) { line(L, c.text, 0.9, x0 + tw / 2, rt - 14, x0 + tw / 2, rt - 26, 5, 1.1); L.add(c.accent, 1, x0 + tw / 2 + 5 + Math.sin(t * 4) * 1.2, rt - 25, 2.4); }
      for (let i = 0; i < STREAK_MAX; i++) { const left = i % 2 === 0, x = left ? x0 - 12 : x0 + tw + 12, y = base - i * fh - fh * 0.2; L.add(c.muted, 0.5, x, y, 1.2); flame(L, c, x, y - 3, t, i, i < st.streakLit, 0.9); }
      const fy = base - st.stage * fh - 2;
      L.add(c.accent, 0.14 + pulse * 0.3, x0 + tw / 2, fy - 7, 12 + pulse * 6); figure(L, c.accent, x0 + tw / 2, fy, 0.72);
    },
    // Piste de l'Ouest : bornes, cavalier, feux de camp (série), soleil (habitudes)
    trail(L, W, H, st, c, t, pulse) {
      const m = 28, X = (q) => m + ((W - 2 * m) * q) / 8, gy = H * 0.76;
      for (let x = 8; x < W - 6; x += 7) { const h = 10 + 16 * Math.abs(Math.sin(x * 0.021 + 1.3)) + 8 * Math.sin(x * 0.07); L.add(c.muted, 0.2, x, gy - 18 - h * 0.6, 1.1); L.add(c.muted, 0.12, x, gy - 14 - h * 0.6 + 7, 1.1); }
      line(L, c.muted, 0.4, 8, gy, W - 8, gy, 7, 1.2); line(L, c.muted, 0.18, 8, gy + 9, W - 8, gy + 9, 11, 1);
      for (let i = 0; i <= RANK_MAX; i++) { const on = i <= st.rank; line(L, on ? c.accent : c.muted, on ? 0.95 : 0.4, X(i), gy, X(i), gy - 12, 4, on ? 1.7 : 1.3); L.add(on ? c.accent : c.muted, on ? 1 : 0.5, X(i), gy - 15, on ? 2.6 : 1.8); }
      for (let i = 0; i < 7; i++) flame(L, c, (X(i) + X(i + 1)) / 2, gy + 6, t, i, i < st.streakLit, 0.8);
      const sx = W - 80, sy = 34; L.add(c.warn, 1, sx, sy, 4.4);
      for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + t * 0.2; L.add(k < st.lit ? c.accent : c.s3, k < st.lit ? 1 : 0.9, sx + Math.cos(a) * 13, sy + Math.sin(a) * 13, k < st.lit ? 2.5 : 1.8); }
      const rx = X(st.stage), bob = Math.sin(t * 6) * 0.9, lg = Math.sin(t * 6) * 2;
      L.add(c.accent, 0.12 + pulse * 0.3, rx, gy - 12, 14 + pulse * 6);
      [-6, -2, 2, 6].forEach((dx) => L.add(c.text, 0.95, rx + dx, gy - 11 + bob, 2));
      L.add(c.text, 0.9, rx - 6 + lg * 0.4, gy - 6, 1.4); L.add(c.text, 0.9, rx - 5 - lg, gy - 1, 1.4); L.add(c.text, 0.9, rx + 6 - lg * 0.4, gy - 6, 1.4); L.add(c.text, 0.9, rx + 5 + lg, gy - 1, 1.4);
      L.add(c.text, 0.95, rx + 9, gy - 15 + bob, 1.9); L.add(c.text, 0.95, rx + 11, gy - 12 + bob, 1.5);
      L.add(c.accent, 1, rx, gy - 19 + bob, 2.3); L.add(c.accent, 1, rx, gy - 24 + bob, 2.9);
    },
    // Orbites : un vaisseau passe d'orbite en orbite ; étoiles = série ; satellites = habitudes
    space(L, W, H, st, c, t, pulse) {
      const cx = W / 2, cy = H * 0.54, rx0 = 18, rx1 = Math.min(W * 0.46, 170), tilt = 0.4;
      for (let i = 0; i < 16; i++) { const lit = i < st.streakLit; L.add(lit ? c.text : c.muted, lit ? twinkle(t, i) * 0.9 : 0.22, 10 + hash(i + 3) * (W - 20), 8 + hash(i + 9) * (H - 16) * (i % 2 ? 0.55 : 1), lit ? 1.8 : 1.1); }
      L.add(c.warn, 1, cx, cy, 5); L.add(c.warn, 0.2, cx, cy, 9);
      const R = (i) => rx0 + ((rx1 - rx0) * i) / RANK_MAX;
      for (let i = 0; i <= RANK_MAX; i++) {
        const rx = R(i), ry = rx * tilt, n = Math.max(18, Math.round(rx * 0.7)), on = i <= st.rank;
        for (let k = 0; k < n; k++) { const a = (k / n) * TAU; L.add(on ? c.accent : c.muted, on ? 0.38 : 0.2, cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, 0.9); }
        const pa = i * 1.9 + t * (0.35 / (1 + i * 0.35)); L.add(on ? c.text : c.muted, on ? 0.95 : 0.45, cx + Math.cos(pa) * rx, cy + Math.sin(pa) * ry, 1.7 + (i % 3) * 0.5);
      }
      const rr = R(st.stage), sa = -0.9 + t * 0.28, sx = cx + Math.cos(sa) * rr, sy = cy + Math.sin(sa) * rr * tilt;
      L.add(c.accent, 0.14 + pulse * 0.3, sx, sy, 13 + pulse * 6);
      L.add(c.accent, 1, sx, sy, 3.6); L.add(c.text, 1, sx + 4, sy + 1.5, 2); L.add(c.text, 1, sx - 3.5, sy - 3, 1.6); L.add(c.text, 1, sx - 3.5, sy + 4, 1.6);
      for (let k = 0; k < st.slots; k++) { const a = (k / Math.max(1, st.slots)) * TAU + t * 1.1; L.add(k < st.lit ? c.good : c.s3, k < st.lit ? 1 : 0.9, sx + Math.cos(a) * 11, sy + Math.sin(a) * 11, k < st.lit ? 2 : 1.5); }
    },
    // Jardin zen : les plantes poussent avec le rang ; lucioles = série ; pétales = habitudes
    garden(L, W, H, st, c, t, pulse) {
      const m = 28, X = (q) => m + ((W - 2 * m) * q) / 8, gy = H * 0.8, maxH = H * 0.5;
      for (let r = 0; r < 3; r++) for (let x = 8; x < W - 6; x += 7) L.add(c.muted, 0.14 + r * 0.04, x, gy + 5 + r * 7 + Math.sin(x * 0.05 + r) * 1.6, 1);
      line(L, c.muted, 0.4, 8, gy, W - 8, gy, 7, 1.2);
      [[0.18, 3.2], [0.47, 2.6], [0.83, 3.4]].forEach((s) => { L.add(c.muted, 0.5, W * s[0], gy + 3, s[1]); L.add(c.muted, 0.28, W * s[0] + 3, gy + 1.5, s[1] * 0.6); });
      for (let i = 0; i <= RANK_MAX; i++) {
        const g = i < st.rank ? 1 : i === st.rank ? 0.35 + 0.65 * st.frac : 0, x0 = X(i), h = g ? 8 + (maxH - 8) * g : 0;
        if (!g) { L.add(c.muted, 0.8, x0, gy - 2, 2.2); L.add(c.muted, 0.5, x0, gy - 7, 1.4); continue; }
        const sway = Math.sin(t * 1.4 + i) * 1.8 * (h / maxH), n = Math.max(2, Math.round(h / 5));
        for (let k = 0; k <= n; k++) { const q = k / n, x = x0 + sway * q * q; L.add(c.good, 0.85, x, gy - h * q, 1.4); if (k > 0 && k < n && k % 2 === 0) { const d = (k / 2) % 2 ? -1 : 1; L.add(c.good, 0.7, x + d * 4, gy - h * q - 2, 1.7); L.add(c.good, 0.5, x + d * 7.5, gy - h * q - 4, 1.2); } }
        const fx = x0 + sway, fy = gy - h - 3;
        if (i === st.rank) {
          L.add(c.accent, 0.14 + pulse * 0.3, fx, fy, 12 + pulse * 5);
          for (let k = 0; k < SLOT_MAX; k++) { const a = (k / SLOT_MAX) * TAU - Math.PI / 2, on = k < (st.slots ? Math.round((st.lit / st.slots) * SLOT_MAX) : 0); L.add(on ? c.accent : c.s3, 1, fx + Math.cos(a) * 6.5, fy + Math.sin(a) * 6.5, on ? 2.5 : 1.8); }
          L.add(c.warn, 1, fx, fy, 2.4);
        } else if (g >= 1) { for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; L.add(c.accent, 0.8, fx + Math.cos(a) * 3.8, fy + Math.sin(a) * 3.8, 1.9); } L.add(c.warn, 1, fx, fy, 1.6); }
      }
      for (let i = 0; i < STREAK_MAX; i++) { const on = i < st.streakLit, x = 24 + hash(i + 21) * (W - 48), y = 20 + hash(i + 31) * (gy - 80) + (on ? Math.sin(t * 1.3 + i * 2) * 4 : 0); L.add(on ? c.warn : c.muted, on ? twinkle(t, i) : 0.3, x, y, on ? 2.2 : 1.4); if (on) L.add(c.warn, 0.14, x, y, 6); }
    }
  };

  /* ---------- Interface ---------- */
  const { esc } = APP;
  const T = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);
  const isEn = () => !!(LS.i18n && LS.i18n.lang === 'en');
  const mq = (q) => (window.matchMedia ? window.matchMedia(q) : { matches: false, addEventListener() {} });
  const reducedMq = mq('(prefers-reduced-motion: reduce)');
  const reduced = () => {
    let p = {}; try { p = LS.Prefs.get() || {}; } catch (e) { p = {}; }
    return !!(reducedMq.matches || p.motion === 'reduce' || document.documentElement.getAttribute('data-motion') === 'reduce');
  };
  const isHidden = () => { try { return !!LS.Prefs.get().sceneHidden; } catch (e) { return false; } };
  const setHidden = (v) => { try { LS.Prefs.set({ sceneHidden: !!v }); } catch (e) { /* préférence non enregistrée */ } };
  const readTokens = () => {
    const cs = getComputedStyle(document.documentElement), v = (n, d) => cs.getPropertyValue(n).trim() || d;
    return { accent: v('--accent', '#ff3b30'), text: v('--text', '#f3f3f0'), muted: v('--muted', '#8c8c92'), good: v('--good', '#54e39c'), warn: v('--warn', '#ffc247'), s3: v('--surface-3', '#262629') };
  };
  const EYE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/><path d="M4 4l16 16"/></svg>';
  const deps = () => ({ levelOf: APP.levelOf, rankIdx: APP.rankIdx, streak: APP.streak, todayItems: APP.todayItems });
  const words = () => {
    const en = isEn();
    return { level: APP.word('level', en ? 'Level' : 'Niveau'), rank: APP.word('rank', en ? 'rank' : 'rang'), streak: APP.word('streak', en ? 'streak' : 'série'), habit: APP.word('habit', en ? 'habit' : 'habitude') };
  };

  let cur = null; // instance affichée (une seule scène sur Maintenant)

  function create(el, prof) {
    const inst = { el, prof, alive: true, raf: 0, last: 0, visible: true, pulseUntil: 0, tipTimer: 0, tok: null, tokAge: 0, st: null, text: '', pending: 0 };
    let stage = null, cv = null, tip = null, g = null, W = 0, H = 0;

    function compute() {
      let st; try { st = sceneState(inst.prof, deps(), APP.universe()); } catch (e) { st = sceneState(null, null, null); console.error('scene', e); }
      let rn = ''; try { rn = APP.titleOf ? APP.titleOf(st.level) : ''; } catch (e) { rn = ''; }
      inst.st = st; inst.text = sceneText(st, words(), isEn() ? 'en' : 'fr', T(rn));
      if (stage) { stage.setAttribute('aria-label', inst.text); if (tip) tip.textContent = inst.text; stage.dataset.metaphor = st.metaphor; }
    }
    function size() {
      if (!cv) return;
      const w = Math.max(160, Math.round(stage.clientWidth || el.clientWidth || 320)), h = w < 420 ? 190 : 210, dpr = Math.min(2, window.devicePixelRatio || 1);
      if (w === W && h === H && cv.width === Math.round(w * dpr)) return;
      W = w; H = h; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.height = h + 'px';
      g = cv.getContext('2d'); if (g) g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function draw(ts) {
      if (!cv || !g || !inst.st) return;
      if (!inst.tok || inst.tokAge++ > 90) { inst.tok = readTokens(); inst.tokAge = 0; }
      const now = performance.now(), anim = !reduced(), t = anim ? ts : 0.8, pulse = anim && now < inst.pulseUntil ? Math.sin(((inst.pulseUntil - now) / 1400) * Math.PI) : 0;
      g.clearRect(0, 0, W, H);
      const L = layer(); grid(L, inst.tok, W, H, 0.5);
      (SCENES[inst.st.metaphor] || SCENES.classic)(L, W, H, inst.st, inst.tok, t, Math.max(0, pulse));
      L.flush(g);
    }
    function loop(now) {
      inst.raf = 0;
      if (!inst.alive) return;
      if (!el.isConnected) { inst.destroy(); return; }
      if (!reduced() && inst.visible && !document.hidden) {
        if (now - inst.last >= 33) { inst.last = now; draw(now / 1000); }
        inst.raf = requestAnimationFrame(loop);
      } else draw(now / 1000);
    }
    inst.start = () => { if (inst.alive && !inst.raf && cv && !reduced() && inst.visible && !document.hidden && el.isConnected) inst.raf = requestAnimationFrame(loop); };
    inst.redraw = () => { if (!inst.alive || !cv) return; if (!el.isConnected) { inst.destroy(); return; } size(); draw(performance.now() / 1000); inst.start(); };
    inst.refresh = (prof) => { if (prof) inst.prof = prof; compute(); inst.redraw(); };
    inst.pulse = () => { inst.pulseUntil = performance.now() + 1400; inst.start(); inst.redraw(); };
    inst.destroy = () => {
      inst.alive = false; if (inst.raf) cancelAnimationFrame(inst.raf); inst.raf = 0; clearTimeout(inst.tipTimer);
      if (inst.ro) inst.ro.disconnect(); if (inst.io) inst.io.disconnect();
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
      if (isHidden()) {
        el.innerHTML = `<div class="sc-collapsed"><button type="button" class="sc-show" data-sc-toggle>${esc(T('Afficher la scène'))}</button></div>`;
        stage = cv = tip = g = null;
        if (inst.ro) { inst.ro.disconnect(); inst.ro = null; } if (inst.io) { inst.io.disconnect(); inst.io = null; }
        if (inst.raf) { cancelAnimationFrame(inst.raf); inst.raf = 0; }
      } else {
        el.innerHTML = `<section class="tile sc" aria-label="${esc(T('Scène de progression'))}">
          <div class="sc-stage" role="img" tabindex="0"><canvas aria-hidden="true"></canvas><div class="sc-tip" aria-hidden="true"></div></div>
          <button type="button" class="sc-hide" data-sc-toggle aria-label="${esc(T('Masquer la scène'))}" title="${esc(T('Masquer la scène'))}">${EYE}</button>
        </section>`;
        stage = el.querySelector('.sc-stage'); cv = el.querySelector('canvas'); tip = el.querySelector('.sc-tip');
        compute(); size();
        stage.addEventListener('pointerdown', (e) => { const r = stage.getBoundingClientRect(); tip.classList.contains('on') && e.pointerType !== 'mouse' ? hideTip() : showTip(e.clientX - r.left); });
        stage.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { const r = stage.getBoundingClientRect(); showTip(e.clientX - r.left); } });
        stage.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hideTip(); });
        stage.addEventListener('focus', () => showTip());
        stage.addEventListener('blur', hideTip);
        stage.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideTip(); else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tip.classList.contains('on') ? hideTip() : showTip(); } });
        if (window.ResizeObserver) { inst.ro = new ResizeObserver(() => { if (!el.isConnected) inst.destroy(); else inst.redraw(); }); inst.ro.observe(stage); }
        if (window.IntersectionObserver) { inst.io = new IntersectionObserver((es) => { inst.visible = es.some((x) => x.isIntersecting); if (inst.visible) { inst.redraw(); } else if (inst.raf) { cancelAnimationFrame(inst.raf); inst.raf = 0; } }); inst.io.observe(stage); }
        draw(0.8); inst.start();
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
  ['habit-done', 'xp'].forEach((n) => APP.on(n, (d) => schedule(d && d.prof)));
  APP.on('level-up', (d) => schedule(d && d.prof, true));
  APP.on('universe', () => schedule(null));
  // Thème, accent, univers (attributs de <html>), préférence système, onglet caché : couleurs relues, animation suspendue
  const dirty = () => { if (cur) { cur.tok = null; cur.redraw(); } };
  try { new MutationObserver(dirty).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-accent', 'data-universe', 'data-motion', 'class'] }); } catch (e) { /* rien */ }
  const onMq = (m) => { if (m && m.addEventListener) m.addEventListener('change', dirty); };
  onMq(reducedMq); onMq(mq('(prefers-color-scheme: dark)'));
  document.addEventListener('visibilitychange', () => { if (cur && !document.hidden) cur.redraw(); });
})();
