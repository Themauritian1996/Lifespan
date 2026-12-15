/* Lifespan — scène 3D temps réel : niveau de jeu en diorama (tâches S, V1 et L1). Contrats : docs/CONTRATS-UI-3D.md, docs/CONTRATS-GAMIFICATION-PLAN.md.
   LS.Scene3D = { supported(), mount(el, state, opts) → { update(state), pose(name), advance(i), celebrate(kind), destroy(), bench(n), stats() }, logic, stats(), bench() }.
   L1 : île flottante en paliers (falaises, eau / lave / mer de nuages / espace), chemin de niveau avec 1 nœud par mission du jour,
   portail d'arrivée, boss de la semaine avec ses PV en 3D, coffre du jour, héros chibi modélisé (saut en arc avec compression-étirement,
   repos, marche, joie, victoire), compagnon qui le suit, pièces et poussière, rayon de montée de niveau, cinématique du boss vaincu.
   La logique pure du niveau est dans level3d.js (LS.Level3D), chargé avant ce fichier.
   Direction artistique originale : ombrage cartoon 3 tons (MeshToonMaterial + gradientMap), contours en coque inversée (BackSide),
   ciel peint en dégradé, nuages stylisés, brume colorée, lumière chaude + lumière de contour, touffes d'herbe/feuillage instanciées
   animées par le vent, eau stylisée, régions nommées avec transition douce, héros expressif, compagnon (5 espèces × 5 stades),
   boss de la semaine qui faiblit puis se dissipe en particules, et décor équipé. */
(function (root) {
  const LS = (root.LS = root.LS || {});

  /* ---------- Logique pure (testable sous Node sans WebGL ni DOM) ---------- */
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const METAPHORS = ['classic', 'tower', 'trail', 'space', 'garden'];
  const RANK_MAX = 8;
  const TOON_TONES = [118, 198, 255]; // 3 bandes franches d'ombrage cartoon : ombre douce, ton moyen, lumière vive
  const normStage = (s) => { const v = +s; return isFinite(v) ? clamp(v, 0, RANK_MAX) : 0; };

  // 3D, 2D ou rien : 3D seulement si WebGL est disponible, que les animations ne sont pas réduites et que le contexte n'a pas été perdu.
  function rendererChoice(o) {
    const x = o || {};
    if (x.hidden) return 'none';
    return x.supported && !x.reduced && !x.lost ? '3d' : '2d';
  }

  // Description du décor 3D selon la métaphore et le stage (rang + fraction, 0..8). Tout grandit avec le stage.
  function decor3d(metaphor, stage) {
    const m = METAPHORS.includes(metaphor) ? metaphor : 'classic';
    const s = normStage(stage), r = Math.floor(s), f = s - r, g = s / RANK_MAX;
    let d;
    if (m === 'tower') d = { floors: 2 + r, partial: r >= RANK_MAX ? 0 : Math.round(f * 100) / 100, banners: Math.min(4, Math.floor((r + 1) / 2)), torches: Math.min(4, 1 + Math.floor(r / 2)), roof: r >= 4, flag: r >= 6 };
    else if (m === 'trail') d = { summit: Math.round((1.3 + 0.16 * s) * 100) / 100, stones: 24, reached: Math.round(24 * g), peaks: 6 + Math.floor(r / 2), trees: Math.min(10, 3 + r), camp: r < 2 ? 'tent' : r < 6 ? 'hamlet' : 'village', cabins: [0, 0, 1, 1, 2, 2, 3, 3, 4][r], flag: r >= RANK_MAX };
    else if (m === 'space') d = { planet: Math.round((0.8 + 0.06 * s) * 100) / 100, orbits: Math.min(5, 1 + Math.floor(r / 2)), modules: Math.min(9, 1 + r), panels: Math.min(4, Math.ceil(r / 2)), dish: r >= 3, ring: r >= 4, stars: 140 + r * 20 };
    else if (m === 'garden') d = { flowers: Math.min(40, 6 + Math.round(s * 4)), trees: Math.min(5, 1 + Math.floor((r + 1) / 2)), treeScale: Math.round((0.6 + 0.05 * s) * 100) / 100, blossom: r >= 2, pond: r >= 3, lantern: r >= 4, torii: r >= 6 };
    else d = { pillars: Math.min(10, 3 + r), pillarH: Math.round((0.5 + 0.12 * s) * 100) / 100, tiers: 1 + Math.floor(r / 2), crystal: Math.round((0.22 + 0.035 * s) * 100) / 100, rings: 1 + (r >= 4 ? 1 : 0) + (r >= 7 ? 1 : 0), dome: r >= 6, beacon: r >= RANK_MAX };
    d.metaphor = m; d.stage = Math.round(s * 100) / 100; d.rank = r; d.growth = Math.round(g * 1000) / 1000;
    return d;
  }
  // Phrase française décrivant le décor (traduite par en-scene.js) : complète l'aria-label de la scène.
  function decorLabel(d) {
    const x = d && d.metaphor ? d : decor3d('classic', 0), pl = (n, a, b) => n + ' ' + (n > 1 ? b : a);
    if (x.metaphor === 'tower') return 'Décor : tour de ' + pl(x.floors, 'étage', 'étages');
    if (x.metaphor === 'trail') return 'Décor : sentier de montagne, ' + Math.round(x.growth * 100) + ' % du chemin';
    if (x.metaphor === 'space') return 'Décor : planète avec ' + pl(x.orbits, 'orbite', 'orbites');
    if (x.metaphor === 'garden') return 'Décor : jardin de ' + pl(x.flowers, 'fleur', 'fleurs') + ' et ' + pl(x.trees, 'arbre', 'arbres');
    return 'Décor : arène lumineuse à ' + pl(x.pillars, 'pilier', 'piliers');
  }

  // Qualité : 1 = normale (densité de pixels ≤ 2), 0 = réduite (densité 1, moitié moins de particules et sans contours secondaires).
  const QUALITY = [{ name: 'low', dprCap: 1, particles: 0.5, grass: 0.5, outlines: false }, { name: 'high', dprCap: 2, particles: 1, grass: 1, outlines: true }];
  const SLOW_MS = 33, SLOW_RUN = 8, PAUSE_MS = 250, LONG_PAUSE_MS = 1000;
  function pixelRatioFor(level, dpr) {
    const q = QUALITY[clamp(Math.floor(+level || 0), 0, QUALITY.length - 1)], d = +dpr > 0 ? +dpr : 1;
    return Math.min(q.dprCap, d, 2);
  }
  // continuous : images enchaînées sans pause d'onglet (la boucle repart de zéro après une pause) ; alors une image
  // très lente (jusqu'à 1 s) compte bien comme lente, pour que la qualité baisse aussi sur un appareil très ralenti.
  function perfStep(p, frameMs, continuous) {
    const q = { level: p && p.level != null ? p.level : QUALITY.length - 1, slow: (p && p.slow) || 0, changed: false };
    const ms = +frameMs;
    if (!(ms > 0) || ms > (continuous ? LONG_PAUSE_MS : PAUSE_MS)) return q;
    q.slow = ms > SLOW_MS ? q.slow + 1 : 0;
    if (q.slow >= SLOW_RUN && q.level > 0) { q.level -= 1; q.slow = 0; q.changed = true; }
    return q;
  }
  const P3_BASE = { bubbles: 14, sparks: 20, dust: 18, stars: 10, petals: 16 }, P3_MAX = 64;
  function particles3d(kind, intensity, width, level) {
    const b = P3_BASE[kind], i = +intensity || 0;
    if (!b || i <= 0) return 0;
    const w = clamp((+width || 360) / 420, 0.8, 1.6), q = QUALITY[clamp(Math.floor(level == null ? 1 : +level), 0, 1)].particles;
    return Math.min(P3_MAX, Math.max(1, Math.round(b * (i >= 2 ? 2 : 1) * w * q)));
  }
  function celestial(hour) {
    const h0 = +hour, h = isFinite(h0) ? ((h0 % 24) + 24) % 24 : 12;
    if (h >= 6 && h < 20) return { body: 'sun', p: (h - 6) / 14 };
    return { body: 'moon', p: (((h - 20) + 24) % 24) / 10 };
  }
  function timeOfDay(hour) {
    const h0 = +hour; if (!isFinite(h0)) return 'day';
    const h = ((h0 % 24) + 24) % 24;
    return h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 18 ? 'day' : h >= 18 && h < 21 ? 'dusk' : 'night';
  }
  function lightOf(hour, wx, metaphor) {
    const cel = celestial(hour), tod = timeOfDay(hour), w = wx || { kind: 'clear', veil: 0 };
    const a = Math.PI * clamp(cel.p, 0, 1);
    const dir = [-Math.cos(a) * 0.9, 0.12 + Math.sin(a) * 0.5, -1];
    let key = cel.body === 'sun' ? (tod === 'day' ? 0.95 : 0.72) : 0.44;
    let ambient = tod === 'day' ? 0.64 : tod === 'night' ? 0.46 : 0.54;
    if (metaphor === 'space') { ambient = Math.min(ambient, 0.42); key = Math.max(key, 0.62); }
    const veil = w.kind === 'overcast' ? clamp(+w.veil || 0, 0, 1) : 0;
    key *= 1 - veil * 0.6; ambient *= 1 - veil * 0.2;
    const golden = w.kind === 'golden';
    if (golden) key += 0.15;
    const rim = Math.round((tod === 'night' || metaphor === 'space' ? 0.52 : golden ? 0.48 : 0.36) * (1 - veil * 0.4) * 1000) / 1000;
    const fogNear = metaphor === 'space' ? 40 : veil ? 7 + (1 - veil) * 9 : 16, fogFar = metaphor === 'space' ? 120 : veil ? 24 + (1 - veil) * 14 : 48;
    return { body: cel.body, p: cel.p, tod, dir, key: Math.round(key * 1000) / 1000, ambient: Math.round(ambient * 1000) / 1000, rim, golden, veil, fogNear, fogFar, night: tod === 'night' || metaphor === 'space', space: metaphor === 'space' };
  }
  const FOV = 36, BOSS_BAR_K = 1.18;
  function cameraFit(aspect) {
    const a = +aspect > 0 ? +aspect : 16 / 9, t = Math.tan((FOV / 2) * Math.PI / 180);
    return { fov: FOV, dist: Math.round(clamp(3.9 / (t * a), 6.4, 14) * 100) / 100 };
  }
  function cameraSway(t, px, py) {
    const s = +t || 0, x = clamp(+px || 0, -1, 1), y = clamp(+py || 0, -1, 1);
    return { x: Math.sin(s * 0.21) * 0.25 + x * 0.6, y: Math.sin(s * 0.17 + 1) * 0.12 - y * 0.3, z: Math.sin(s * 0.13) * 0.15 };
  }
  // Caméra du niveau : assez proche du héros sur téléphone (poursuite), toute l'île sur grand écran.
  // Pose de la caméra du niveau (pure) : légère poursuite du héros (hx), parallaxe px (−1..1).
  function levelPose(fit, hx, px) {
    const f = fit || levelCamera(16 / 9), x = (+hx || 0) * f.follow + f.cx + clamp(+px || 0, -1, 1) * 0.18;
    return { pos: [x + 0.1, f.height, f.dist], look: [x, f.ly, -0.45] };
  }
  // Projection d'un point en coordonnées normalisées de l'écran (−1..1) pour une pose et un rapport largeur/hauteur.
  function projectNdc(pose, aspect, q) {
    const P = pose.pos, L = pose.look, t = Math.tan((FOV / 2) * Math.PI / 180);
    let fx = L[0] - P[0], fy = L[1] - P[1], fz = L[2] - P[2]; const fl = Math.hypot(fx, fy, fz); fx /= fl; fy /= fl; fz /= fl;
    let rx = -fz, rz = fx; const rl = Math.hypot(rx, rz); rx /= rl; rz /= rl; // droite = avant × haut
    const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy; // haut = droite × avant
    const dx = q[0] - P[0], dy = q[1] - P[1], dz = q[2] - P[2];
    const x = dx * rx + dz * rz, y = dx * ux + dy * uy + dz * uz, z = dx * fx + dy * fy + dz * fz;
    return { x: x / (z * t * aspect), y: y / (z * t), z };
  }
  // Points qui doivent toujours rester à l'écran : héros sur chaque point du chemin, portail et drapeau, boss et sa barre de PV.
  function levelKeyPoints() {
    const LV = LS.Level3D; if (!LV) return { heroes: [], fixed: [], bar: [] };
    const lay = LV.layout(LV.MAX_NODES, 0), g = lay.portal, b = lay.boss, barY = b.y + BOSS_BAR_K * 1.3 + 0.05;
    return {
      heroes: lay.points.map((p) => [[p.x - 0.35, p.y, p.z], [p.x + 0.35, p.y, p.z], [p.x, p.y + 1.3, p.z]]),
      fixed: [[g.x - 0.5, g.y + 1.15, g.z], [g.x + 0.5, g.y, g.z], [g.x + 0.9, g.y + 0.95, g.z + 0.12], [b.x - 0.7, b.y, b.z], [b.x + 0.75, b.y + 0.7, b.z], [b.x, b.y + 1.6, b.z]],
      bar: [[b.x - 0.45, barY + 0.3, b.z], [b.x + 0.45, barY + 0.3, b.z], [b.x + 0.45, barY - 0.06, b.z]]
    };
  }
  // Le cadrage tient si tout est à 10 % des bords au moins (parallaxe comprise) et si la barre de PV
  // ne passe pas sous les boutons en haut à droite de la scène (écrans étroits).
  function levelFits(fit, aspect) {
    const K = levelKeyPoints(), LV = LS.Level3D; if (!LV) return true;
    const lay = LV.layout(LV.MAX_NODES, 0), lim = 0.9;
    const ok = (pose, q, isBar) => { const n = projectNdc(pose, aspect, q); if (!(n.z > 0) || Math.abs(n.x) > lim || Math.abs(n.y) > lim) return false; return !(isBar && aspect < 3 && n.x > 0.3 && n.y > 0.45); };
    for (const hp of lay.points) for (const px of [-1, 0, 1]) {
      const pose = levelPose(fit, hp.x, px);
      for (const h of K.heroes) for (const q of h) if (!ok(pose, q)) return false;
      for (const q of K.fixed) if (!ok(pose, q)) return false;
      for (const q of K.bar) if (!ok(pose, q, true)) return false;
    }
    return true;
  }
  // Caméra du niveau : la plus proche possible qui garde héros, prochain nœud, portail, boss et barre de PV dans le cadre.
  const camCache = new Map();
  function levelCamera(aspect) {
    const a = +aspect > 0 ? +aspect : 16 / 9, key = Math.round(a * 100);
    if (camCache.has(key)) return camCache.get(key);
    const follow = a < 2.2 ? 0.12 : 0.06;
    let fit = null;
    search: for (let d = 5; d <= 20; d += 0.1) {
      for (const ly of [0.75, 1.05, 1.35, 1.65]) for (const hk of [0.5, 0.42, 0.58]) for (const cx of [0.25, 0.5, 0]) {
        const f = { fov: FOV, dist: Math.round(d * 100) / 100, height: Math.round(d * hk * 100) / 100, ly, cx, follow };
        if (!fit) fit = f;
        if (levelFits(f, a)) { fit = f; break search; }
      }
    }
    camCache.set(key, fit);
    return fit;
  }
  // Phrase décrivant la progression sur le chemin (traduite par en-scene.js) : complète l'aria-label de la scène.
  function levelLabel(done, total) {
    const LV = LS.Level3D, n = LV ? LV.nodeCount(total) : 0;
    if (!LV || !n) return '';
    const h = LV.heroState(done, total);
    return h.atGoal ? 'Chemin : drapeau atteint, ' + n + ' étape' + (n > 1 ? 's' : '') + ' franchie' + (n > 1 ? 's' : '') : 'Chemin : étape ' + h.lit + ' sur ' + n;
  }
  function markerLayout(slots, lit) {
    const n = clamp(Math.floor(+slots || 0), 0, 6), l = clamp(Math.floor(+lit || 0), 0, n);
    const step = n > 1 ? Math.min(0.85, 4.4 / (n - 1)) : 0, out = [];
    for (let i = 0; i < n; i++) out.push({ x: Math.round(((i - (n - 1) / 2) * step - 0.2) * 1000) / 1000, z: 1.35, lit: i < l });
    return out;
  }

  /* ---- V1 : Compagnon (5 espèces × 5 stades), Boss de la semaine, Décor équipé, Recette de région & Transition ---- */
  const COMPANION_SPECIES = ['lumina', 'griffon', 'fox', 'drone', 'spirit'];
  const DEFAULT_SPECIES = { classic: 'lumina', tower: 'griffon', trail: 'fox', space: 'drone', garden: 'spirit' };
  const STAGE_SCALES = [0.62, 0.78, 0.94, 1.08, 1.22];
  function speciesArchetype(sp, metaphor) {
    const s = typeof sp === 'string' ? sp.toLowerCase() : '';
    if (/lumina|orb|prism|owl|spark|classic|lab/.test(s)) return 'lumina';
    if (/griff|falc|hawk|eagl|drag|drake|wolf|hound|steed|knight|tower/.test(s)) return 'griffon';
    if (/fox|coyot|hors|mustang|pony|dog|hare|rabbit|cowboy|trail/.test(s)) return 'fox';
    if (/drone|bot|robot|prob|astro|comet|star|rover|space/.test(s)) return 'drone';
    if (/spirit|cran|bird|koi|turtl|frog|deer|cat|sprout|bonsai|kodama|garden/.test(s)) return 'spirit';
    return DEFAULT_SPECIES[metaphor] || 'lumina';
  }
  function normCompanion(raw, metaphor) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const m = METAPHORS.includes(metaphor) ? metaphor : 'classic';
    const archetype = speciesArchetype(raw.species, m);
    const st = +raw.stage, stage = isFinite(st) && st >= 1 ? clamp(Math.floor(st), 1, 5) : 1;
    return {
      species: typeof raw.species === 'string' && raw.species.trim() ? raw.species.trim() : archetype,
      archetype, stage, scale: STAGE_SCALES[stage - 1], care: Math.max(0, Math.floor(+raw.care || 0)),
      features: { tier2: stage >= 2, tier3: stage >= 3, tier4: stage >= 4, tier5: stage >= 5 }
    };
  }
  function normBoss(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const max = Math.max(0, +raw.max || 0), hasWon = !!raw.won;
    if (max <= 0 && !hasWon) return null;
    const hpRaw = +raw.hp, won = hasWon || (max > 0 && isFinite(hpRaw) && hpRaw <= 0);
    const hp = won ? 0 : clamp(isFinite(hpRaw) ? hpRaw : max, 0, max);
    const ratio = max > 0 && !won ? Math.round((hp / max) * 1000) / 1000 : 0;
    return {
      active: !won && hp > 0, won, hp, max, ratio,
      scale: won ? 0 : Math.round((0.52 + 0.48 * ratio) * 1000) / 1000,
      shards: won ? 0 : Math.max(1, Math.ceil(ratio * 4)),
      week: typeof raw.week === 'string' ? raw.week : ''
    };
  }
  function normDeco(raw) {
    const id = typeof raw === 'string' ? raw.trim() : (raw && typeof raw === 'object' && typeof raw.id === 'string' ? raw.id.trim() : '');
    if (!id) return null;
    const s = id.toLowerCase();
    let model = 'crystal';
    if (/lantern|lamp|torch|brazier|fire|flame/.test(s)) model = 'lantern';
    else if (/fountain|pool|basin|water|pond/.test(s)) model = 'fountain';
    else if (/bonsai|tree|plant|flower|bloom|lotus/.test(s)) model = 'bonsai';
    else if (/telescop|astro|dish|holo|orb|globe|radar/.test(s)) model = 'astrolabe';
    else if (/banner|flag|crest|shield|arch|torii/.test(s)) model = 'banner';
    return { id, model };
  }
  const hexRgb = (h, d) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '')); if (!m) return d; const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  function worldRecipe(world, metaphor, rankIdx, P0) {
    const m = METAPHORS.includes(metaphor) ? metaphor : 'classic', P = P0 || DEF_P;
    let w = world && typeof world === 'object' ? world : null;
    if (!w && LS.Univers && typeof LS.Univers.worldForRankIdx === 'function') {
      try { w = LS.Univers.worldForRankIdx(m, rankIdx); } catch (e) { w = null; }
    }
    const idx = w && typeof w.index === 'number' ? clamp(w.index, 0, 4) : clamp(Math.floor((+rankIdx || 0) / 2), 0, 4);
    const sky = (w && w.sky) || {}, fog = (w && w.fog) || {}, pal = (w && w.palette) || {};
    return {
      id: (w && w.id) || (m + '-' + (idx + 1)),
      index: idx,
      name: (w && w.name) || '',
      en: (w && w.en) || '',
      biome: (w && w.biome) || m,
      props: w && Array.isArray(w.props) ? w.props.slice() : [],
      clouds: typeof sky.clouds === 'number' ? clamp(sky.clouds, 0, 6) : (m === 'space' ? 0 : 3),
      skyTop: hexRgb(sky.top, P.top),
      skyBot: hexRgb(sky.bot, P.bot),
      skyTint: hexRgb(sky.tint, P.warn),
      fogColor: hexRgb(fog.color, P.bot),
      fogNear: typeof fog.near === 'number' ? fog.near : (m === 'space' ? 36 : 15),
      fogFar: typeof fog.far === 'number' ? fog.far : (m === 'space' ? 110 : 45),
      ground: hexRgb(pal.ground, P.ground),
      groundDeep: hexRgb(pal.groundDeep, P.groundDeep),
      rock: hexRgb(pal.rock, P.body),
      foliage: hexRgb(pal.foliage, P.good),
      accent: hexRgb(pal.accent, P.accent),
      water: hexRgb(pal.water, [64, 178, 224])
    };
  }
  const TRANS_DUR = 0.55;
  function transitionStep(tr, dt, reduced) {
    if (!tr || !tr.active) return { active: false, k: 1 };
    if (reduced) return { active: false, k: 1 };
    const t = Math.max(0, (+tr.t || 0) + Math.max(0, +dt || 0));
    const u = clamp(t / TRANS_DUR, 0, 1), k = Math.round((1 - Math.pow(1 - u, 3)) * 1000) / 1000;
    return { active: u < 1, t, k };
  }

  const WHITE = [255, 255, 255], NIGHT = [14, 20, 46];
  const SKINS = ['#f7dcc8', '#ebc29f', '#d29a6e', '#b0744b', '#8a5634', '#5e3b25'];
  const DEF_P = { top: [64, 132, 218], bot: [214, 236, 255], far: [108, 136, 168], mid: [88, 122, 136], ground: [102, 178, 108], groundDeep: [48, 96, 58], body: [164, 162, 176], bodyLight: [210, 208, 220], bodyDeep: [88, 84, 102], ink: [242, 242, 240], accent: [255, 72, 56], warn: [255, 198, 76], good: [86, 214, 138], muted: [142, 144, 156], text: [243, 243, 240], star: [255, 246, 220], dark: true };

  const logic = {
    METAPHORS, RANK_MAX, TOON_TONES, QUALITY, SLOW_MS, SLOW_RUN, P3_MAX, COMPANION_SPECIES,
    rendererChoice, decor3d, decorLabel, pixelRatioFor, perfStep, particles3d, celestial, timeOfDay, lightOf, cameraFit, cameraSway, markerLayout, levelCamera, levelLabel, levelPose, projectNdc, levelKeyPoints, levelFits,
    normCompanion, normBoss, normDeco, worldRecipe, transitionStep
  };

  /* ---------- Rendu (navigateur + Three.js r149) ---------- */
  let supportCache = null;
  function supported() {
    if (supportCache != null) return supportCache;
    let ok = false;
    try {
      if (root.THREE && root.THREE.WebGLRenderer && root.document && root.WebGLRenderingContext && LS.Level3D) {
        const c = root.document.createElement('canvas');
        const gl = c.getContext('webgl2') || c.getContext('webgl');
        ok = !!gl;
        if (gl) { const ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); }
      }
    } catch (e) { ok = false; }
    supportCache = ok;
    return ok;
  }

  const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const POSE_MS = { cheer: 1.5, victory: 2.5 };
  let current = null;

  function mount(el, state, opts) {
    const T3 = root.THREE, o = opts || {}, doc = root.document;
    const canvas = doc.createElement('canvas');
    canvas.className = 'sc-3d'; canvas.setAttribute('aria-hidden', 'true');
    const dpr0 = root.devicePixelRatio || 1;
    const renderer = new T3.WebGLRenderer({ canvas, antialias: dpr0 < 2, alpha: false, powerPreference: 'default' });
    el.insertBefore(canvas, el.firstChild);
    const scene = new T3.Scene(), camera = new T3.PerspectiveCamera(FOV, 16 / 9, 0.1, 160);
    // Éclairage cartoon : hémisphère doux + soleil chaud principal + lumière de contour (rim light) à contre-jour
    const hemi = new T3.HemisphereLight(0xffffff, 0x3a3545, 0.6);
    const sun = new T3.DirectionalLight(0xfff4dc, 0.9);
    const rim = new T3.DirectionalLight(0xa8dcff, 0.38);
    scene.add(hemi, sun, sun.target, rim, rim.target);

    const G = {
      box: new T3.BoxGeometry(1, 1, 1), cyl: new T3.CylinderGeometry(1, 1, 1, 12), cyl8: new T3.CylinderGeometry(1, 1, 1, 8),
      cylT: new T3.CylinderGeometry(0.76, 1, 1, 12), cone: new T3.ConeGeometry(1, 1, 10), cone4: new T3.ConeGeometry(1, 1, 4),
      cone7: new T3.ConeGeometry(1, 1, 7), sphere: new T3.SphereGeometry(1, 16, 12),
      cap: new T3.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      ico: new T3.IcosahedronGeometry(1, 0), ico1: new T3.IcosahedronGeometry(1, 1), ico2: new T3.IcosahedronGeometry(1, 2),
      octa: new T3.OctahedronGeometry(1, 0), coin: new T3.CylinderGeometry(1, 1, 0.22, 14), cylOpen: new T3.CylinderGeometry(1, 1, 1, 18, 1, true), ring: new T3.TorusGeometry(1, 0.014, 5, 64),
      rim: new T3.TorusGeometry(1, 0.032, 6, 64), torus: new T3.TorusGeometry(1, 0.09, 8, 28), circle: new T3.CircleGeometry(1, 32)
    };
    const self = {
      alive: true, lost: false, raf: 0, last: 0, t: 0, visible: true, perf: { level: 1, slow: 0 }, frameMs: 16, frames: 0,
      px: 0, py: 0, tx: 0, ty: 0, refreshAt: 30, poseName: 'idle', poseT: 0, idleSince: 0,
      heroIdx: null, targetIdx: null, nodesN: null, hop: null, coins: [], dust: [], litAt: {}, orbit: null, cine: null, cheerAt: 0, cx: null, cz: null, key: '', fxKey: '', worldId: '',
      trans: { active: false, t: 0, k: 1 }, hadActiveBoss: false, st: null, W: 0, H: 0
    };
    let world = null, fxGroup = null, mats = new Map(), xres = [], anims = [], hero = null, companion = null, bossObj = null, grass = null, particles = null, clouds = null, skyTex = null;
    const dummy = new T3.Object3D();
    const col = (c) => new T3.Color(clamp(c[0], 0, 255) / 255, clamp(c[1], 0, 255) / 255, clamp(c[2], 0, 255) / 255);

    // Carte de dégradé 3 tons pour MeshToonMaterial (ombrage cel-shading net, compatible WebGL1 & WebGL2)
    function texToon() {
      const c = doc.createElement('canvas'); c.width = 3; c.height = 1;
      const g = c.getContext('2d');
      TOON_TONES.forEach((v, i) => { g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(i, 0, 1, 1); });
      const t = new T3.CanvasTexture(c);
      t.minFilter = T3.NearestFilter; t.magFilter = T3.NearestFilter; t.generateMipmaps = false;
      return t;
    }
    function texDot() {
      const c = doc.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
      const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.68)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
      return new T3.CanvasTexture(c);
    }
    const toonTex = texToon(), dotTex = texDot();

    // Matériau cartoon mis en cache (MeshToonMaterial + gradientMap 3 tons, ou MeshBasicMaterial pour halos/contours)
    function M(c, x0) {
      const x = x0 || {}, k = c.map(Math.round).join(',') + JSON.stringify(x);
      if (mats.has(k)) return mats.get(k);
      const m = x.basic
        ? new T3.MeshBasicMaterial({ color: col(c) })
        : new T3.MeshToonMaterial({ color: col(c), gradientMap: toonTex });
      if (x.glow && !x.basic) { m.emissive = col(x.glowCol || c); m.emissiveIntensity = x.glow; }
      if (x.opacity != null) { m.transparent = true; m.opacity = x.opacity; m.depthWrite = !!x.depth; }
      if (x.wire) m.wireframe = true;
      if (x.add) m.blending = T3.AdditiveBlending;
      if (x.back) m.side = T3.BackSide;
      else if (x.side) m.side = T3.DoubleSide;
      if (x.nofog) m.fog = false;
      mats.set(k, m);
      return m;
    }
    const outlineMatOf = (W, L) => M(L.night ? mix([18, 16, 30], W.accent, 0.14) : mix([34, 26, 42], W.groundDeep, 0.38), { basic: 1, back: 1 });
    function mesh(geo, mat, x, y, z, sx, sy, sz, parent) {
      const m = new T3.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz);
      (parent || world).add(m);
      return m;
    }
    // Maillage avec contour cartoon en coque inversée (enfant BackSide légèrement agrandi : suit animations et rotations)
    function outlined(geo, mat, outMat, x, y, z, sx, sy, sz, thick, parent) {
      const m = mesh(geo, mat, x, y, z, sx, sy, sz, parent);
      if (outMat && QUALITY[self.perf.level].outlines) {
        const o = new T3.Mesh(geo, outMat), k = 1 + (thick || 0.06);
        o.scale.set(k, k, k);
        m.add(o);
      }
      return m;
    }
    function instanced(geo, mat, list, parent, outMat, thick) {
      if (!list || !list.length) return null;
      const im = new T3.InstancedMesh(geo, mat, list.length);
      im.count = list.length;
      list.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0);
        dummy.scale.set(p.sx, p.sy == null ? p.sx : p.sy, p.sz == null ? p.sx : p.sz);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
        if (p.c) im.setColorAt(i, col(p.c));
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      (parent || world).add(im);
      if (outMat && QUALITY[self.perf.level].outlines) {
        const om = new T3.InstancedMesh(geo, outMat, list.length), k = 1 + (thick || 0.055);
        om.count = list.length;
        list.forEach((p, i) => {
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0);
          dummy.scale.set(p.sx * k, (p.sy == null ? p.sx : p.sy) * k, (p.sz == null ? p.sx : p.sz) * k);
          dummy.updateMatrix();
          om.setMatrixAt(i, dummy.matrix);
        });
        om.instanceMatrix.needsUpdate = true;
        (parent || world).add(om);
      }
      return im;
    }

    /* ---------- Niveau en diorama (logique pure : LS.Level3D, level3d.js) ---------- */
    const LV = LS.Level3D;
    const groundY = (m, x, z) => LV.heightAt(x, z);
    const LX = -1.3, LZ = -1.62; // monument de l'univers, à l'arrière gauche de l'île
    const hasProp = (W, name) => W.props.includes(name);
    const GOLD = [255, 204, 72];
    let lv = null; // objets du niveau construits (nœuds, portail, coffre, pièces, poussière, rayon)

    function flag(x, y, z, h, C, outMat) {
      mesh(G.cyl, M(C.deep), x, y + h / 2, z, 0.026, h, 0.026);
      const f = outlined(G.box, M(C.accent, { side: 1 }), outMat, x + 0.21, y + h - 0.13, z, 0.42, 0.23, 0.025, 0.06);
      anims.push((t) => { f.rotation.y = Math.sin(t * 3.4 + x) * 0.28; f.rotation.z = Math.sin(t * 2.3 + z) * 0.05; });
      return f;
    }
    function flame(x, y, z, s, P, parent) {
      const f = mesh(G.cone, M(mix(P.warn, [255, 110, 48], 0.3), { basic: 1 }), x, y + s * 0.5, z, s * 0.38, s, s * 0.38, parent);
      const ph = hash(x * 13 + z * 7) * 6;
      anims.push((t) => { const k = 1 + Math.sin(t * 9 + ph) * 0.14; f.scale.y = s * k; f.position.y = y + s * k * 0.5; });
      if (!parent) glows.push({ x, y: y + s * 0.55, z, c: P.warn, s: 0.55 });
      return f;
    }
    // Halos lumineux additifs (faux bloom sans post-traitement) : un seul nuage de points par couleur.
    let glows = [];
    function flushGlows() {
      if (!glows.length || !QUALITY[self.perf.level].outlines) { glows = []; return; }
      const byCol = new Map();
      glows.forEach((g) => { const k = g.c.map(Math.round).join(','); if (!byCol.has(k)) byCol.set(k, []); byCol.get(k).push(g); });
      byCol.forEach((list, k) => {
        const arr = new Float32Array(list.length * 3);
        list.forEach((g, i) => { arr[i * 3] = g.x; arr[i * 3 + 1] = g.y; arr[i * 3 + 2] = g.z; });
        const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.BufferAttribute(arr, 3)); xres.push(geo);
        const mat = new T3.PointsMaterial({ color: col(list[0].c), size: list[0].s, map: dotTex, transparent: true, opacity: 0.55, depthWrite: false, blending: T3.AdditiveBlending });
        xres.push(mat);
        const pts = new T3.Points(geo, mat); world.add(pts);
        const ph = list.length;
        anims.push((t) => { mat.opacity = 0.42 + 0.16 * Math.sin(t * 2.6 + ph); });
      });
      glows = [];
    }
    function farRing(geo, mat, n, rMin, rMax, sMin, sMax, yOff, m) {
      const list = [];
      for (let i = 0; i < n; i++) {
        const a = Math.PI * (0.05 + 0.9 * (i + hash(i + 3) * 0.6) / n), rr = rMin + hash(i + 9) * (rMax - rMin), s = sMin + hash(i + 21) * (sMax - sMin);
        const x = -Math.cos(a) * rr * 1.48, z = -Math.sin(a) * rr - 2;
        list.push({ x, y: m === 'space' ? 0.6 + hash(i + 30) * 3.2 : LV.SEA_Y + yOff * s, z, sx: s * (0.85 + hash(i) * 0.5), sy: s, ry: hash(i + 5) * 3 });
      }
      return instanced(geo, mat, list);
    }

    /* ---- Île flottante en paliers : falaises au contour organique, plateaux herbeux, dessous rocheux ---- */
    function blobGeo(seed, segs, rTop, rBot, h, jitter, hSegs) {
      const g = new T3.CylinderGeometry(rTop, rBot, h, segs, hSegs || (jitter ? 3 : 1));
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i);
        if (Math.hypot(x, z) < 1e-4) continue;
        const a = Math.atan2(z, x);
        let k = LV.edgeR(seed, a);
        if (jitter) { const y = p.getY(i); if (y < h / 2 - 1e-4) k *= 1 - jitter * hash(Math.round(a * 30) * 13 + Math.round(y * 12) * 7 + seed); }
        p.setX(i, x * k); p.setZ(i, z * k);
      }
      g.translate(0, -h / 2, 0); // le haut à y = 0
      g.computeVertexNormals(); xres.push(g);
      return g;
    }
    function buildIsland(m, W, C, L, outMat, sur) {
      const T = LV.TIERS;
      T.forEach((t, i) => {
        const below = i ? T[i - 1].top : LV.SEA_Y - 0.36, H = Math.max(0.14, t.top - 0.06 - below + 0.03);
        const rockC = i === 0 ? C.rock : mix(C.rock, C.rockLight, i * 0.35);
        outlined(blobGeo(t.seed, 20, 1, 0.97, H, 0.08), M(rockC), outMat, t.x, t.top - 0.06, t.z, t.rx, 1, t.rz, 0.018);
        // Bande de strate plus sombre au pied de la falaise
        mesh(blobGeo(t.seed, 20, 0.985, 0.975, Math.min(0.1, H * 0.4), 0), M(mix(rockC, C.deep, 0.35)), t.x, t.top - 0.06 - H + Math.min(0.1, H * 0.4), t.z, t.rx, 1, t.rz);
        outlined(blobGeo(t.seed, 32, 1.025, 1.0, 0.1, 0), M(i === 2 ? mix(C.top, C.foliage, 0.15) : C.top), outMat, t.x, t.top, t.z, t.rx, 1, t.rz, 0.012);
      });
      // Dessous de l'île : cône rocheux irrégulier et rochers suspendus (visibles au-dessus du vide ou de l'espace)
      const t0 = T[0];
      const ug = new T3.ConeGeometry(1, 2.1, 16, 3); ug.rotateX(Math.PI); ug.translate(0, -1.05, 0);
      const up = ug.attributes.position;
      for (let i = 0; i < up.count; i++) { const x = up.getX(i), z = up.getZ(i), y = up.getY(i), a = Math.atan2(z, x); const k = LV.edgeR(1, a) * (1 - 0.16 * hash(Math.round(a * 20) * 5 + Math.round(y * 9))); up.setX(i, x * k); up.setZ(i, z * k); }
      ug.computeVertexNormals(); xres.push(ug);
      mesh(ug, M(mix(C.rock, C.deep, 0.45)), t0.x, LV.SEA_Y - 0.36, t0.z, t0.rx * 0.97, 1, t0.rz * 0.97);
      if (sur === 'void' || sur === 'space') {
        const hang = [[-2.4, 0.6, 0.32], [1.9, -0.4, 0.26], [0.4, 1.3, 0.22], [-0.9, -1.2, 0.3], [3.1, 0.2, 0.18]].map(([x, z, s], i) => ({ x, y: LV.SEA_Y - 0.9 - hash(i + 3) * 0.8, z, sx: s, sy: s * 1.5, sz: s, ry: i }));
        instanced(G.ico, M(mix(C.rock, C.deep, 0.3)), hang, world, outMat, 0.08);
      }
    }

    /* ---- Autour de l'île : eau ou lave animées, mer de nuages ou espace ---- */
    function buildSea(sur, W, C, L, P) {
      if (sur === 'water' || sur === 'lava') {
        const lava = sur === 'lava';
        const geo = new T3.PlaneGeometry(70, 44, 56, 34); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -9); xres.push(geo);
        const base = lava ? mix([236, 84, 34], W.accent, 0.12) : L.night ? mix(W.water, [22, 48, 92], 0.5) : mix(W.water, [24, 64, 120], 0.3);
        // Houle calculée dans le shader (aucun calcul par sommet sur le processeur)
        const seaMat = new T3.MeshToonMaterial({ color: col(base), gradientMap: toonTex });
        seaMat.emissive = col(lava ? [255, 112, 40] : base); seaMat.emissiveIntensity = lava ? 0.85 : 0.08;
        const uT = { value: 0 }, sp = lava ? 0.45 : 1;
        seaMat.onBeforeCompile = (sh) => {
          sh.uniforms.uTime = uT;
          sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader
            .replace('#include <beginnormal_vertex>', 'float wA = position.x * 0.85 + uTime * ' + (1.3 * sp).toFixed(3) + '; float wB = position.z * 1.15 - uTime * ' + sp.toFixed(3) + ';\nvec3 objectNormal = normalize(vec3(-0.034 * cos(wA), 1.0, 0.04025 * sin(wB)));')
            .replace('#include <begin_vertex>', 'vec3 transformed = vec3(position); transformed.y += sin(wA) * 0.04 + cos(wB) * 0.035;');
        };
        xres.push(seaMat);
        const sea = mesh(geo, seaMat, 0, LV.SEA_Y, 0, 1); sea.name = 'dyn';
        anims.push((t) => { uT.value = t; });
        // Écume (ou croûte) qui respire autour de l'île + vaguelette qui s'éloigne
        const t0 = LV.TIERS[0], foamC = lava ? [255, 214, 96] : mix(base, WHITE, 0.72);
        const ringGeo = (inner, outer) => {
          const g = new T3.RingGeometry(inner, outer, 64, 1); g.rotateX(-Math.PI / 2);
          const p = g.attributes.position;
          for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = LV.edgeR(1, Math.atan2(z, x)); p.setX(i, x * k); p.setZ(i, z * k); }
          xres.push(g); return g;
        };
        const foam = mesh(ringGeo(0.97, 1.09), M(foamC, { basic: 1, opacity: 0.85 }), t0.x, LV.SEA_Y + 0.05, t0.z, t0.rx, 1, t0.rz);
        const rip = mesh(ringGeo(1.0, 1.04), M(foamC, { basic: 1, opacity: 0.5 }), t0.x, LV.SEA_Y + 0.045, t0.z, t0.rx, 1, t0.rz);
        anims.push((t) => {
          const b = 1 + Math.sin(t * 1.6) * 0.012; foam.scale.set(t0.rx * b, 1, t0.rz * b);
          const p = (t * 0.32) % 1, k = 1.05 + p * 0.22; rip.scale.set(t0.rx * k, 1, t0.rz * k); rip.material.opacity = 0.5 * (1 - p);
        });
        // Reflets scintillants (eau) ou braises qui montent (lave)
        const n = Math.round(46 * QUALITY[self.perf.level].particles), arr = new Float32Array(n * 3), base0 = [];
        for (let i = 0; i < n; i++) {
          const a = hash(i + 70) * Math.PI * 2, r = 1.15 + hash(i + 71) * 1.6;
          const x = Math.cos(a) * t0.rx * r, z = Math.sin(a) * t0.rz * r * 1.4 - 0.6;
          arr[i * 3] = x; arr[i * 3 + 1] = LV.SEA_Y + 0.06; arr[i * 3 + 2] = z; base0.push(hash(i + 72));
        }
        const sg = new T3.BufferGeometry(); sg.setAttribute('position', new T3.BufferAttribute(arr, 3)); xres.push(sg);
        const sm = new T3.PointsMaterial({ color: col(lava ? [255, 170, 70] : mix(WHITE, W.water, 0.2)), size: lava ? 0.12 : 0.1, map: dotTex, transparent: true, opacity: 0.8, depthWrite: false, blending: T3.AdditiveBlending });
        xres.push(sm); world.add(new T3.Points(sg, sm));
        anims.push((t, dt) => {
          if (lava) { for (let i = 0; i < n; i++) { const j = i * 3 + 1; arr[j] += (0.25 + base0[i] * 0.3) * (dt || 0.016); if (arr[j] > LV.SEA_Y + 1.4) arr[j] = LV.SEA_Y + 0.05; } sg.attributes.position.needsUpdate = true; }
          sm.opacity = 0.55 + 0.35 * Math.sin(t * 3.1);
        });
        return sea;
      }
      if (sur === 'void') {
        // Mer de nuages sous l'île, qui dérive lentement
        const list = [], cc = L.night ? mix(W.fogColor, [60, 72, 120], 0.5) : mix(W.fogColor, WHITE, 0.5);
        for (let i = 0; i < 34; i++) {
          const a = (i / 34) * Math.PI * 2 + hash(i) * 0.3, r = 3.2 + hash(i + 1) * 7;
          list.push({ x: Math.cos(a) * r * 1.35, y: LV.SEA_Y - 0.75 - hash(i + 2) * 0.8, z: Math.sin(a) * r * 0.8 - 1.5, sx: 0.9 + hash(i + 3) * 1.3, sy: 0.4 + hash(i + 4) * 0.3, sz: 0.8 + hash(i + 5) * 0.9 });
        }
        const grp = new T3.Group(); world.add(grp);
        instanced(G.ico1, M(cc, { opacity: 0.92 }), list, grp);
        anims.push((t) => { grp.rotation.y = Math.sin(t * 0.05) * 0.12; grp.position.y = Math.sin(t * 0.4) * 0.05; });
        return null;
      }
      // Espace : petits astéroïdes qui dérivent autour de l'île
      const ast = [];
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, r = 5.6 + hash(i + 80) * 2.5; ast.push({ x: Math.cos(a) * r, y: -1.2 + hash(i + 81) * 2.0, z: Math.sin(a) * r * 0.7 - 2.2, sx: 0.15 + hash(i + 82) * 0.3, rx: i, ry: i * 2 }); }
      const grp = new T3.Group(); world.add(grp);
      instanced(G.ico, M(C.rock), ast, grp, outMat0, 0.08);
      anims.push((t) => { grp.rotation.y = t * 0.02; });
      return null;
    }
    let outMat0 = null;

    /* ---- Fusion des pièces immobiles : moins d'appels de dessin, même rendu ----
       Les maillages opaques sans lueur d'un sous-arbre sont fusionnés en un maillage à couleurs par sommet (toon ou plat)
       et un maillage de contours par matériau. `keep` : objets animés à laisser intacts (avec leurs enfants). */
    function bake(rootObj, keep) {
      const K = new Set(keep || []), buckets = new Map(), victims = [];
      rootObj.updateMatrixWorld(true);
      const inv = new T3.Matrix4().copy(rootObj.matrixWorld).invert(), rel = new T3.Matrix4();
      const kept = (o) => { for (let p = o; p && p !== rootObj; p = p.parent) if (K.has(p) || p.name === 'dyn' || p.isInstancedMesh || p.isPoints || p.isSprite) return true; return false; };
      rootObj.traverse((o) => {
        if (o === rootObj || !o.isMesh || kept(o) || !o.visible) return;
        const m = o.material;
        if (!m || Array.isArray(m) || m.transparent || m.wireframe || m.map || m.blending !== T3.NormalBlending) return;
        if (m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > 0) return;
        const out = m.side === T3.BackSide;
        if (!out && m.side !== T3.FrontSide) return;
        const key = out ? 'o' + m.uuid : (m.isMeshBasicMaterial ? 'b' : m.isMeshToonMaterial ? 't' : '') + (m.fog ? 'f' : '');
        if (key === 'f' || key === '') return;
        if (!buckets.has(key)) buckets.set(key, { out, basic: m.isMeshBasicMaterial, fog: m.fog, mat: m, parts: [] });
        buckets.get(key).parts.push(o); victims.push(o);
      });
      buckets.forEach((b) => {
        if (b.parts.length < 2) { b.parts.forEach((o) => victims.splice(victims.indexOf(o), 1)); return; }
        const pos = [], nor = [], colr = [];
        b.parts.forEach((o) => {
          const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
          rel.multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(rel);
          const P = g.attributes.position, N = g.attributes.normal, c = o.material.color;
          for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); if (N) nor.push(N.getX(i), N.getY(i), N.getZ(i)); else nor.push(0, 1, 0); colr.push(c.r, c.g, c.b); }
          g.dispose();
        });
        const geo = new T3.BufferGeometry();
        geo.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3));
        if (!b.out) geo.setAttribute('color', new T3.Float32BufferAttribute(colr, 3));
        xres.push(geo);
        let mat = b.mat;
        if (!b.out) { mat = b.basic ? new T3.MeshBasicMaterial({ vertexColors: true }) : new T3.MeshToonMaterial({ vertexColors: true, gradientMap: toonTex }); mat.fog = b.fog; xres.push(mat); }
        rootObj.add(new T3.Mesh(geo, mat));
      });
      victims.forEach((o) => { if (o.parent) o.parent.remove(o); });
    }
    // Pièces du décor qui bougent : repérées en jouant les animations à deux instants et en comparant leurs matrices.
    function dynamicOf(rootObj, skip) {
      const list = [], S0 = new Set(skip || []);
      rootObj.updateMatrixWorld(true);
      rootObj.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) list.push([o, o.matrixWorld.clone(), o.visible]); });
      const dyn = new Set();
      for (const t of [1.37, 2.71, 4.13]) {
        try { anims.forEach((a) => a(t, 0.016)); } catch (e) { /* sans effet */ }
        rootObj.updateMatrixWorld(true);
        list.forEach(([o, mw, v]) => { if (!o.matrixWorld.equals(mw) || o.visible !== v) dyn.add(o); });
      }
      S0.forEach((o) => dyn.add(o));
      return [...dyn];
    }

    /* ---- Fond : îlots flottants dans la brume et silhouettes lointaines propres à l'univers ---- */
    function buildBackdrop(m, d, P, W, C, L, outMat) {
      const isl = [], und = [], cap = [];
      for (let i = 0; i < 8; i++) {
        const a = Math.PI * (0.12 + 0.76 * (i + hash(i + 90) * 0.5) / 8), r = 13 + hash(i + 91) * 8, s = 0.6 + hash(i + 92) * 0.9;
        const x = -Math.cos(a) * r * 1.5, z = -Math.sin(a) * r - 3, y = 0.1 + hash(i + 93) * 1.3;
        isl.push({ x, y: y - 0.12 * s, z, sx: s, sy: 0.24 * s, sz: s * 0.8 });
        cap.push({ x, y, z, sx: s * 1.03, sy: 0.08 * s, sz: s * 0.82 });
        und.push({ x, y: y - 0.24 * s - 0.55 * s, z, sx: s * 0.9, sy: 1.1 * s, sz: s * 0.72, rx: Math.PI });
      }
      instanced(G.cyl8, M(C.far), isl);
      instanced(G.cyl8, M(mix(C.ground, W.fogColor, 0.4)), cap);
      instanced(G.cone7, M(mix(C.far, C.deep, 0.3)), und);
      if (m === 'tower') {
        farRing(G.cone7, M(hasProp(W, 'peaks') ? mix(C.far, WHITE, 0.35) : C.far), 12, 13, 19, 2.2, 4.8, 0.5, 'tower');
      } else if (m === 'trail') {
        const mesaMode = hasProp(W, 'mesas') || W.biome === 'canyon';
        farRing(mesaMode ? G.cylT : G.cone7, M(C.far), d.peaks, 16, 22, 2.0, 4.2, 0.4, 'trail');
        const mx = 5.5, mz = -11, h = 2.6 + d.summit, rb = 3.2;
        outlined(mesaMode ? G.cylT : G.cone7, M(mesaMode ? mix(C.rock, C.far, 0.4) : mix(C.mid, C.far, 0.4)), null, mx, LV.SEA_Y + (mesaMode ? h * 0.36 : h / 2), mz, rb, mesaMode ? h * 0.72 : h, rb);
        if (!mesaMode) mesh(G.cone7, M(mix(WHITE, C.rockLight, 0.2)), mx, LV.SEA_Y + h - h * 0.16, mz, rb * 0.33, h * 0.32, rb * 0.33);
        if (d.flag || hasProp(W, 'flag')) flag(mx, LV.SEA_Y + (mesaMode ? h * 0.72 : h) - 0.05, mz, 0.9, C, null);
      } else if (m === 'garden') {
        farRing(G.ico1, M(mix(C.foliage, C.far, 0.55)), 13, 11, 16, 1.2, 2.4, 0.1, 'garden');
      } else if (m === 'classic') {
        const sh = [];
        for (let i = 0; i < 10; i++) { const a = Math.PI * (0.1 + 0.8 * i / 9), r = 11 + hash(i + 95) * 6; sh.push({ x: -Math.cos(a) * r * 1.45, y: 1 + hash(i + 96) * 3, z: -Math.sin(a) * r - 2, sx: 0.25 + hash(i + 97) * 0.35, sy: 0.6 + hash(i + 98) * 0.6, ry: i }); }
        instanced(G.octa, M(mix(C.accent, C.far, 0.5), { glow: 0.25 }), sh);
      } else if (m === 'space') {
        const pc = [-5.2, 3.2, -15], pr = 2.4 * d.planet;
        outlined(G.sphere, M(mix(C.accent, C.rock, 0.38)), outMat, pc[0], pc[1], pc[2], pr, pr, pr, 0.04);
        if (d.ring || hasProp(W, 'orbits') || W.biome === 'opal_moon') {
          const rg = mesh(G.torus, M(mix(C.accent, WHITE, 0.42), { opacity: 0.75 }), pc[0], pc[1], pc[2], pr * 1.72, pr * 1.72, 0.26);
          rg.rotation.set(1.25, 0.25, 0);
        }
        for (let i = 0; i < d.orbits; i++) {
          const rr = pr * 2.1 + i * 0.75, tilt = 1.2 + i * 0.08;
          const ring = mesh(G.ring, M(mix(WHITE, C.accent, 0.4), { basic: 1, opacity: 0.38 }), pc[0], pc[1], pc[2], rr); ring.rotation.set(tilt, 0.2, 0);
          const moon = mesh(G.sphere, M(C.rockLight), 0, 0, 0, 0.16 + hash(i) * 0.11);
          const sp = 0.35 / (1 + i * 0.5), ph = hash(i + 11) * 6, v = new T3.Vector3();
          anims.push((t) => { const a = t * sp + ph; v.set(Math.cos(a) * rr, Math.sin(a) * rr, 0).applyEuler(ring.rotation); moon.position.set(pc[0] + v.x, pc[1] + v.y, pc[2] + v.z); });
        }
      }
    }

    /* ---- Monument de l'univers (grandit avec le rang, comme decor3d) ---- */
    const LANDMARK = {
      classic(d, P, W, C, outMat) {
        let y = groundY('classic', LX, LZ);
        for (let i = 0; i < d.tiers; i++) { const r = 0.56 - i * 0.08, h = 0.26; outlined(G.cylT, M(i % 2 ? C.rockLight : C.rock), outMat, LX, y + h / 2, LZ, r, h, r, 0.05); y += h; }
        const cy = y + d.crystal + 0.22;
        const cr = outlined(G.octa, M(C.accent, { glow: 0.45 }), outMat, LX, cy, LZ, d.crystal * 0.84, d.crystal * 1.34, d.crystal * 0.84, 0.06);
        anims.push((t) => { cr.rotation.y = t * 0.65; cr.position.y = cy + Math.sin(t * 1.3) * 0.06; });
        glows.push({ x: LX, y: cy, z: LZ, c: C.accent, s: 1.4 });
        const ringCount = Math.max(d.rings, hasProp(W, 'astrolabe') || hasProp(W, 'rings') ? 3 : 1);
        for (let i = 1; i < ringCount; i++) {
          const rg = mesh(G.ring, M(mix(C.accent, C.warn, 0.4), { basic: 1 }), LX, cy, LZ, 0.56 + i * 0.26);
          anims.push((t) => { rg.rotation.x = Math.PI / 2 + Math.sin(t * 0.55 + i) * 0.55; rg.rotation.y = t * 0.45 * (i % 2 ? 1 : -1); });
        }
        if (d.dome || hasProp(W, 'dome')) mesh(G.ico1, M(C.accent, { wire: 1, basic: 1, opacity: 0.36 }), LX, 0.22, LZ, 1.0);
        if (d.beacon || hasProp(W, 'beacon')) mesh(G.cyl, M(C.accent, { basic: 1, opacity: 0.22, add: 1 }), LX, cy + 4, LZ, 0.1, 8, 0.1);
        // Piliers en arc à l'arrière de l'île
        const n = d.pillars, pil = [], orbs = [];
        for (let i = 0; i < n; i++) {
          const a = Math.PI * (0.1 + 0.8 * (n > 1 ? i / (n - 1) : 0.5)), x = Math.cos(a) * 3.55 + 0.2, z = -Math.sin(a) * 1.75 - 0.45, g0 = LV.groundAt(x, z);
          if (g0.tier < 0 || Math.hypot(x - LX, z - LZ) < 0.8 || Math.hypot(x - 3.4, z + 1.2) < 0.75 || Math.hypot(x - 2.1, z + 0.72) < 0.6) continue;
          const h = d.pillarH * (0.85 + 0.3 * hash(i));
          pil.push({ x, y: g0.y + h / 2, z, sx: 0.11, sy: h, sz: 0.11 });
          orbs.push({ x, y: g0.y + h + 0.13, z, sx: 0.09, c: i % 2 ? C.warn : C.accent });
          glows.push({ x, y: g0.y + h + 0.13, z, c: i % 2 ? C.warn : C.accent, s: 0.55 });
        }
        instanced(G.cyl8, M(C.rockLight), pil, world, outMat, 0.07);
        instanced(G.sphere, M(WHITE, { basic: 1 }), orbs);
      },
      tower(d, P, W, C, outMat) {
        const base = groundY('tower', LX, LZ), fh = Math.min(0.42, 2.3 / (d.floors + 0.8)), winMat = M(mix(C.warn, WHITE, 0.25), { basic: 1 });
        outlined(G.cyl8, M(C.deep), outMat, LX, base + 0.06, LZ, 0.72, 0.12, 0.72, 0.05);
        const flList = [], winList = [];
        let r = 0.56;
        for (let i = 0; i < d.floors; i++) {
          r = 0.56 - i * 0.012;
          flList.push({ x: LX, y: base + 0.12 + fh * i + fh / 2, z: LZ, sx: r, sy: fh * 0.95, sz: r, c: i % 2 ? C.rockLight : C.rock });
          winList.push({ x: LX + r * 0.35, y: base + 0.12 + fh * i + fh * 0.5, z: LZ + r * 0.88, sx: 0.1, sy: fh * 0.42, sz: 0.05, ry: 0.4 });
        }
        instanced(G.cyl8, M(WHITE), flList, world, outMat, 0.045);
        instanced(G.box, winMat, winList);
        const top = base + 0.12 + fh * d.floors;
        if (d.partial > 0.04) mesh(G.cyl8, M(C.accent, { opacity: 0.38 }), LX, top + (fh * d.partial) / 2, LZ, r * 0.98, fh * d.partial, r * 0.98);
        const top2 = top + (d.partial > 0.04 ? fh * d.partial : 0), spire = hasProp(W, 'spire');
        if (d.roof || spire) outlined(G.cone, M(mix(C.accent, C.deep, 0.2)), outMat, LX, top2 + (spire ? 0.5 : 0.36), LZ, r * 1.28, spire ? 1.0 : 0.72, r * 1.28, 0.05);
        else {
          const crn = [];
          for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; crn.push({ x: LX + Math.cos(a) * r * 0.85, y: top2 + 0.08, z: LZ + Math.sin(a) * r * 0.85, sx: 0.15, sy: 0.15, sz: 0.15 }); }
          instanced(G.box, M(C.rockLight), crn, world, outMat, 0.06);
        }
        if (d.flag || spire) flag(LX, top2 + (d.roof || spire ? (spire ? 0.95 : 0.66) : 0.1), LZ, 0.7, C, outMat);
        for (let i = 0; i < Math.max(d.banners, hasProp(W, 'banners') ? 2 : 0); i++) {
          const a = -0.5 + i * 0.4, bn = mesh(G.box, M(C.accent), LX + Math.sin(a) * (r + 0.03), base + 0.12 + fh * Math.max(0.5, d.floors - 1 - i * 1.2) + fh * 0.1, LZ + Math.cos(a) * (r + 0.03), 0.15, fh * 0.8, 0.02);
          bn.rotation.y = a;
          anims.push((t) => { bn.rotation.z = Math.sin(t * 2.6 + i) * 0.08; });
        }
        for (let i = 0; i < d.torches; i++) {
          const x = LX + (i % 2 ? 1 : -1) * (0.85 + Math.floor(i / 2) * 0.36), z = LZ + 0.55;
          mesh(G.cyl, M(C.deep), x, groundY('tower', x, z) + 0.22, z, 0.026, 0.44, 0.026); flame(x, groundY('tower', x, z) + 0.44, z, 0.17, P);
        }
      },
      trail(d, P, W, C, outMat) {
        const base = groundY('trail', LX, LZ), mesa = hasProp(W, 'mesas') || W.biome === 'canyon';
        const hh = 0.7 + d.growth * 0.6;
        outlined(mesa ? G.cylT : G.cone7, M(mesa ? C.rock : C.mid), outMat, LX - 0.15, base + hh / 2 * (mesa ? 0.8 : 1), LZ - 0.25, 0.75, mesa ? hh * 0.8 : hh, 0.62, 0.035);
        if (!mesa) mesh(G.cone7, M(mix(WHITE, C.rockLight, 0.25)), LX - 0.15, base + hh * 0.86, LZ - 0.25, 0.24, hh * 0.3, 0.2);
        if (d.flag || hasProp(W, 'flag')) flag(LX - 0.15, base + (mesa ? hh * 0.8 : hh) - 0.04, LZ - 0.25, 0.5, C, outMat);
        if (d.camp === 'tent' || hasProp(W, 'camp')) outlined(G.cone4, M(C.accent), outMat, LX + 0.7, base + 0.26, LZ + 0.25, 0.4, 0.52, 0.4, 0.06).rotation.y = Math.PI / 4;
        for (let i = 0; i < d.cabins; i++) {
          const x = LX + 0.55 + (i % 2) * 0.62, z = LZ + 0.15 - Math.floor(i / 2) * 0.55, y = groundY('trail', x, z);
          outlined(G.box, M(i % 2 ? [150, 104, 64] : [170, 120, 76]), outMat, x, y + 0.16, z, 0.42, 0.32, 0.36, 0.05);
          const rf = outlined(G.cone4, M(mix(C.accent, C.deep, 0.28)), outMat, x, y + 0.44, z, 0.38, 0.26, 0.34, 0.05); rf.rotation.y = Math.PI / 4;
          winGlow(x, y + 0.17, z + 0.185, P);
        }
        const fx = LX + 0.95, fz = LZ + 0.75, fy = groundY('trail', fx, fz);
        instanced(G.cyl, M([110, 76, 50]), [0, 1, 2].map((k) => ({ x: fx, y: fy + 0.03, z: fz, sx: 0.025, sy: 0.24, sz: 0.025, rz: Math.PI / 2, ry: k * 1.05 })));
        flame(fx, fy, fz, 0.22, P);
      },
      space(d, P, W, C, outMat) {
        const base = groundY('space', LX, LZ), modList = [];
        for (let i = 0; i < d.modules; i++) {
          const cx = i % 3, cy = Math.floor(i / 3);
          modList.push({ x: LX - 0.42 + cx * 0.42, y: base + 0.2 + cy * 0.32, z: LZ, sx: 0.14, sy: 0.4, sz: 0.14, rz: Math.PI / 2, c: i % 2 ? C.rockLight : WHITE });
        }
        instanced(G.cyl, M(WHITE), modList, world, outMat, 0.06);
        const topY = base + 0.2 + Math.ceil(d.modules / 3) * 0.32;
        const sailCol = hasProp(W, 'sails') ? mix([255, 186, 82], C.accent, 0.25) : mix([58, 118, 224], C.accent, 0.25);
        for (let i = 0; i < Math.max(d.panels, hasProp(W, 'sails') || hasProp(W, 'panels') ? 3 : 0); i++) {
          const side = i % 2 ? 1 : -1, row = Math.floor(i / 2);
          outlined(G.box, M(sailCol, { glow: 0.2 }), outMat, LX + side * 0.98, base + 0.3 + row * 0.34, LZ, 0.52, 0.22, 0.025, 0.05);
        }
        if (d.dish || hasProp(W, 'antennas')) {
          const ds = mesh(G.cone, M(C.rockLight, { side: 1 }), LX + 0.4, topY + 0.16, LZ, 0.26, 0.15, 0.26); ds.rotation.z = 2.6;
          anims.push((t) => { ds.rotation.y = Math.sin(t * 0.35) * 0.8; });
        }
        if (hasProp(W, 'beacon') || hasProp(W, 'beacons')) mesh(G.cyl, M(C.accent, { basic: 1, opacity: 0.24, add: 1 }), LX, topY + 3.8, LZ, 0.1, 7.6, 0.1);
        const bl = mesh(G.sphere, M(C.accent, { basic: 1 }), LX - 0.42, topY + 0.06, LZ, 0.05);
        glows.push({ x: LX - 0.42, y: topY + 0.06, z: LZ, c: C.accent, s: 0.6 });
        anims.push((t) => { bl.visible = Math.sin(t * 4) > -0.2; });
        if (hasProp(W, 'domes')) outlined(G.cap, M(mix(C.rockLight, C.accent, 0.25), { opacity: 0.82 }), null, LX + 1.3, groundY('space', LX + 1.3, LZ + 0.2), LZ + 0.2, 0.45, 0.4, 0.45);
        if (hasProp(W, 'arch')) outlined(G.torus, M(C.rockLight, { glow: 0.2, glowCol: C.accent }), outMat, LX + 0.1, groundY('space', LX, LZ - 0.6), LZ - 0.6, 1.2, 1.2, 0.8, 0.05);
      },
      garden(d, P, W, C, outMat) {
        const base = groundY('garden', LX, LZ), s = 0.9 + d.treeScale * 0.6, blossom = d.blossom || hasProp(W, 'blossom_trees');
        outlined(G.cylT, M([116, 80, 58]), outMat, LX, base + 0.5 * s, LZ, 0.11 * s, 1.0 * s, 0.11 * s, 0.07);
        const crownC = blossom ? [248, 166, 196] : C.foliage, crowns = [[0, 1.18, 0, 0.6], [-0.36, 0.98, 0.1, 0.42], [0.38, 1.02, -0.05, 0.44], [0.05, 1.5, -0.05, 0.38]];
        const cs = crowns.map(([x, y, z, r], i) => outlined(G.ico1, M(i % 2 ? mix(crownC, WHITE, 0.12) : crownC), outMat, LX + x * s, base + y * s, LZ + z * s, r * s, r * 0.82 * s, r * s, 0.05));
        anims.push((t) => { cs.forEach((c, i) => { c.rotation.y = Math.sin(t * 0.55 + i) * 0.08; c.rotation.z = Math.sin(t * 1.1 + i) * 0.03; }); });
        if (d.lantern || hasProp(W, 'lantern')) stoneLantern(LX + 0.75, LZ + 0.35, C, P, outMat);
        if (hasProp(W, 'rake_lines')) for (let i = 0; i < 3; i++) { const rk = mesh(G.ring, M(mix(C.ground, C.groundDeep, 0.35), { basic: 1 }), LX, base + 0.012, LZ, 0.9 + i * 0.3); rk.rotation.x = -Math.PI / 2; }
        if (hasProp(W, 'pavilion')) {
          const px = LX - 1.0, pz = LZ + 0.35, py = groundY('garden', px, pz);
          outlined(G.box, M([132, 86, 58]), outMat, px, py + 0.3, pz, 0.6, 0.56, 0.52, 0.05);
          outlined(G.cone4, M(mix([204, 66, 56], C.accent, 0.25)), outMat, px, py + 0.74, pz, 0.6, 0.34, 0.6, 0.05).rotation.y = Math.PI / 4;
        }
      }
    };
    function winGlow(x, y, z, P) { mesh(G.box, M(mix(P.warn, WHITE, 0.3), { basic: 1 }), x, y, z, 0.1, 0.1, 0.02); glows.push({ x, y, z: z + 0.02, c: P.warn, s: 0.35 }); }
    function stoneLantern(x, z, C, P, outMat) {
      const y = LV.heightAt(x, z);
      mesh(G.box, M(C.rockLight), x, y + 0.05, z, 0.22, 0.1, 0.22);
      mesh(G.cyl8, M(C.rockLight), x, y + 0.24, z, 0.045, 0.28, 0.045);
      mesh(G.box, M(mix(C.warn, WHITE, 0.2), { basic: 1 }), x, y + 0.45, z, 0.15, 0.13, 0.15);
      outlined(G.cone4, M(C.rock), outMat, x, y + 0.6, z, 0.2, 0.14, 0.2, 0.06).rotation.y = Math.PI / 4;
      glows.push({ x, y: y + 0.45, z, c: P.warn, s: 0.7 });
    }

    /* ---- Végétation, rochers et accessoires de région dispersés sur l'île (instanciés) ---- */
    function floraKind(m, W, d) {
      if (m === 'space') return 'crystal';
      if (hasProp(W, 'cactus') || W.biome === 'canyon') return 'cactus';
      if (hasProp(W, 'bamboo')) return 'bamboo';
      if (hasProp(W, 'pines') || m === 'trail' || W.biome === 'summit') return 'pine';
      if (hasProp(W, 'blossom_trees') || (m === 'garden' && d.blossom)) return 'blossom';
      if (m === 'classic') return 'shrub';
      return 'round';
    }
    function buildProps(m, d, P, W, C, L, outMat) {
      const seed = String(W.id).split('').reduce((a, ch) => a + ch.charCodeAt(0), 0) % 97;
      const spots = LV.scatter(26, seed, { avoid: [{ x: -3.0, z: 0.25 }] }).filter((s) => Math.hypot(s.x - LX, s.z - LZ) > 1.05 && s.z < 1.75);
      spots.sort((a, b) => a.r - b.r);
      let k = 0;
      const take = (n) => { const out = spots.slice(k, k + n); k += out.length; return out; };
      const kind = floraKind(m, W, d), nTrees = 5 + Math.min(4, Math.floor(d.rank / 2));
      const trees = take(nTrees);
      const trunks = [], crowns = [];
      trees.forEach((s, i) => {
        const sc = 0.7 + s.r * 0.55;
        if (kind === 'pine') {
          trunks.push({ x: s.x, y: s.y + 0.1 * sc, z: s.z, sx: 0.05 * sc, sy: 0.2 * sc, sz: 0.05 * sc });
          crowns.push({ x: s.x, y: s.y + 0.42 * sc, z: s.z, sx: 0.32 * sc, sy: 0.5 * sc, sz: 0.32 * sc, ry: i });
          crowns.push({ x: s.x, y: s.y + 0.72 * sc, z: s.z, sx: 0.22 * sc, sy: 0.4 * sc, sz: 0.22 * sc, ry: i + 1 });
        } else if (kind === 'cactus') {
          crowns.push({ x: s.x, y: s.y + 0.3 * sc, z: s.z, sx: 0.08 * sc, sy: 0.6 * sc, sz: 0.08 * sc });
          crowns.push({ x: s.x + 0.1 * sc, y: s.y + 0.36 * sc, z: s.z, sx: 0.05 * sc, sy: 0.22 * sc, sz: 0.05 * sc, rz: -0.9 });
          crowns.push({ x: s.x - 0.09 * sc, y: s.y + 0.28 * sc, z: s.z, sx: 0.045 * sc, sy: 0.18 * sc, sz: 0.045 * sc, rz: 0.9 });
        } else if (kind === 'bamboo') {
          for (let j = 0; j < 4; j++) { const h = (0.8 + hash(i * 5 + j) * 0.6) * sc; crowns.push({ x: s.x + (j % 2 ? 0.08 : -0.06), y: s.y + h / 2, z: s.z + (j > 1 ? 0.07 : -0.05), sx: 0.03, sy: h, sz: 0.03 }); }
        } else if (kind === 'crystal') {
          crowns.push({ x: s.x, y: s.y + 0.22 * sc, z: s.z, sx: 0.12 * sc, sy: 0.34 * sc, sz: 0.12 * sc, ry: i });
          crowns.push({ x: s.x + 0.12 * sc, y: s.y + 0.12 * sc, z: s.z + 0.05, sx: 0.07 * sc, sy: 0.2 * sc, sz: 0.07 * sc, rz: -0.5 });
          if (i < 4) glows.push({ x: s.x, y: s.y + 0.3 * sc, z: s.z, c: C.foliage, s: 0.7 });
        } else if (kind === 'shrub') {
          crowns.push({ x: s.x, y: s.y + 0.16 * sc, z: s.z, sx: 0.24 * sc, sy: 0.2 * sc, sz: 0.24 * sc, ry: i });
          crowns.push({ x: s.x + 0.15 * sc, y: s.y + 0.1 * sc, z: s.z + 0.08, sx: 0.15 * sc, sy: 0.13 * sc, sz: 0.15 * sc });
        } else {
          trunks.push({ x: s.x, y: s.y + 0.2 * sc, z: s.z, sx: 0.06 * sc, sy: 0.4 * sc, sz: 0.06 * sc });
          crowns.push({ x: s.x, y: s.y + 0.55 * sc, z: s.z, sx: 0.32 * sc, sy: 0.28 * sc, sz: 0.32 * sc, ry: i });
          crowns.push({ x: s.x + 0.14 * sc, y: s.y + 0.45 * sc, z: s.z + 0.08, sx: 0.2 * sc, sy: 0.18 * sc, sz: 0.2 * sc, ry: i + 2 });
        }
      });
      const crownC = kind === 'blossom' ? [248, 168, 198] : kind === 'bamboo' ? [96, 188, 98] : C.foliage;
      const crownGeo = kind === 'pine' ? G.cone7 : kind === 'cactus' || kind === 'bamboo' ? G.cyl8 : kind === 'crystal' ? G.octa : G.ico1;
      instanced(G.cylT, M([118, 82, 58]), trunks, world, outMat, 0.08);
      const cim = instanced(crownGeo, M(crownC, kind === 'crystal' ? { glow: 0.4 } : {}), crowns, world, outMat, 0.06);
      if (cim && (kind === 'bamboo' || kind === 'round' || kind === 'blossom')) anims.push((t) => { cim.rotation.z = Math.sin(t * 1.2) * 0.006; });
      // Rochers
      const rocks = take(4).map((s, i) => ({ x: s.x, y: s.y + 0.06, z: s.z, sx: 0.14 + s.r * 0.12, sy: 0.1 + s.r * 0.08, sz: 0.13 + s.r * 0.1, ry: i * 1.3 }));
      instanced(G.ico, M(C.rockLight), rocks, world, outMat, 0.08);
      // Accessoires propres à la région
      const one = () => take(1)[0];
      if (hasProp(W, 'banners')) take(2).forEach((s) => { mesh(G.cyl, M(C.deep), s.x, s.y + 0.32, s.z, 0.02, 0.64, 0.02); const b = outlined(G.box, M(C.accent, { side: 1 }), outMat, s.x + 0.1, s.y + 0.5, s.z, 0.18, 0.26, 0.015, 0.06); anims.push((t) => { b.rotation.y = Math.sin(t * 2.8 + s.x) * 0.3; }); });
      if (hasProp(W, 'walls') || hasProp(W, 'fence')) {
        const fence = hasProp(W, 'fence') && !hasProp(W, 'walls');
        instanced(G.box, M(fence ? [150, 104, 62] : C.rock), take(2).map((s, i) => ({ x: s.x, y: s.y + (fence ? 0.12 : 0.18), z: s.z, sx: fence ? 0.6 : 0.62, sy: fence ? 0.06 : 0.36, sz: fence ? 0.04 : 0.18, ry: 0.3 + i * 0.5 })), world, outMat, 0.05);
      }
      if (hasProp(W, 'targets')) { const s = one(); if (s) { const tg = outlined(G.cyl, M([236, 232, 220]), outMat, s.x, s.y + 0.3, s.z, 0.2, 0.05, 0.2, 0.06); tg.rotation.x = Math.PI / 2; mesh(G.cyl, M(C.accent, { basic: 1 }), s.x, s.y + 0.3, s.z + 0.03, 0.09, 0.02, 0.09).rotation.x = Math.PI / 2; } }
      if (hasProp(W, 'windmill') || hasProp(W, 'watchtower') || hasProp(W, 'antennas') || hasProp(W, 'relays') || hasProp(W, 'sundial')) {
        const s = one();
        if (s) {
          if (hasProp(W, 'windmill')) {
            outlined(G.cylT, M([148, 98, 58]), outMat, s.x, s.y + 0.55, s.z, 0.12, 1.1, 0.12, 0.06);
            const hub = new T3.Group(); hub.position.set(s.x, s.y + 1.06, s.z + 0.12); world.add(hub);
            for (let j = 0; j < 4; j++) { const b = mesh(G.box, M(C.rockLight), 0, 0, 0, 0.06, 0.62, 0.02, hub); b.rotation.z = (j * Math.PI) / 4; }
            anims.push((t) => { hub.rotation.z = -t * 1.6; });
          } else if (m === 'space') {
            mesh(G.cyl, M(C.rockLight), s.x, s.y + 0.45, s.z, 0.02, 0.9, 0.02);
            const tip = mesh(G.sphere, M(C.accent, { basic: 1 }), s.x, s.y + 0.92, s.z, 0.04);
            glows.push({ x: s.x, y: s.y + 0.92, z: s.z, c: C.accent, s: 0.6 });
            anims.push((t) => { tip.visible = Math.sin(t * 3 + s.x) > -0.3; });
          } else {
            outlined(G.cylT, M([136, 90, 54]), outMat, s.x, s.y + 0.45, s.z, 0.17, 0.9, 0.17, 0.05);
            outlined(G.cone4, M(C.accent), outMat, s.x, s.y + 1.04, s.z, 0.28, 0.26, 0.28, 0.05).rotation.y = Math.PI / 4;
          }
        }
      }
      if (hasProp(W, 'domes') || hasProp(W, 'modules') || hasProp(W, 'rovers')) { const s = one(); if (s) outlined(G.cap, M(mix(C.rockLight, C.accent, 0.2), { opacity: 0.85 }), outMat, s.x, s.y, s.z, 0.3, 0.26, 0.3, 0.06); }
      if (hasProp(W, 'lantern') || hasProp(W, 'campfire') || hasProp(W, 'torches')) {
        const s = one();
        if (s) { if (m === 'garden') stoneLantern(s.x, s.z, C, P, outMat); else { mesh(G.cyl, M(C.deep), s.x, s.y + 0.2, s.z, 0.024, 0.4, 0.024); flame(s.x, s.y + 0.4, s.z, 0.16, P); } }
      }
      if (hasProp(W, 'pond') || hasProp(W, 'pool') || hasProp(W, 'lilies') || hasProp(W, 'stream') || hasProp(W, 'river')) {
        const s = spots.find((p, i) => i >= k && p.tier === 0 && p.z > 0.4) || one();
        if (s) {
          const disc = mesh(G.circle, M(L.night ? mix(W.water, [22, 48, 92], 0.42) : W.water, { glow: 0.12 }), s.x, s.y + 0.012, s.z, 0.42, 0.3, 1); disc.rotation.x = -Math.PI / 2;
          const rim2 = mesh(G.rim, M(mix(W.water, WHITE, 0.6), { basic: 1, opacity: 0.7 }), s.x, s.y + 0.016, s.z, 0.42, 0.3, 0.6); rim2.rotation.x = -Math.PI / 2;
          const rp = mesh(G.ring, M(WHITE, { basic: 1, opacity: 0.45 }), s.x, s.y + 0.02, s.z, 0.2, 0.14, 1); rp.rotation.x = -Math.PI / 2;
          anims.push((t) => { const p = (t * 0.45) % 1; rp.scale.set(0.42 * (0.25 + p * 0.7), 0.3 * (0.25 + p * 0.7), 1); rp.material.opacity = 0.5 * (1 - p); });
          if (hasProp(W, 'lilies')) { instanced(G.cyl, M([76, 186, 98]), [[-0.15, 0.05], [0.14, -0.06], [0.05, 0.12]].map(([dx, dz]) => ({ x: s.x + dx, y: s.y + 0.022, z: s.z + dz, sx: 0.07, sy: 0.012, sz: 0.07 }))); mesh(G.ico, M([248, 156, 188]), s.x + 0.05, s.y + 0.05, s.z + 0.12, 0.04); }
        }
      }
      if (hasProp(W, 'torii') || d.torii) {
        const s = one();
        if (s) {
          const red = M(mix([214, 62, 52], C.accent, 0.2));
          outlined(G.cyl, red, outMat, s.x - 0.32, s.y + 0.4, s.z, 0.04, 0.8, 0.04, 0.06);
          outlined(G.cyl, red, outMat, s.x + 0.32, s.y + 0.4, s.z, 0.04, 0.8, 0.04, 0.06);
          outlined(G.box, red, outMat, s.x, s.y + 0.83, s.z, 0.94, 0.07, 0.09, 0.05);
          mesh(G.box, red, s.x, s.y + 0.68, s.z, 0.76, 0.04, 0.06);
        }
      }
      // Fleurs sur le devant (prés, jardins, régions herbeuses)
      if (m === 'garden' || hasProp(W, 'flowers') || hasProp(W, 'grass') || hasProp(W, 'sprouts')) {
        const fl = [], st = [], pal = [C.accent, C.warn, [248, 162, 194], mix(C.accent, WHITE, 0.5), [255, 255, 255]];
        const n = m === 'garden' ? Math.min(30, 8 + Math.round(d.flowers * 0.6)) : 14;
        for (let i = 0, q = 0; fl.length < n && q < 300; q++) {
          const x = -4 + hash(q * 3 + 401) * 8, z = -2.2 + hash(q * 3 + 402) * 4.4, g0 = LV.groundAt(x, z);
          if (g0.tier < 0 || LV.tierDist(LV.TIERS[g0.tier], x, z) > 0.92 || nearPath(x, z, 0.36)) continue;
          const h = 0.08 + hash(q + 7) * 0.08;
          st.push({ x, y: g0.y + h / 2, z, sx: 0.011, sy: h });
          fl.push({ x, y: g0.y + h + 0.03, z, sx: 0.05 + hash(q) * 0.025, ry: q, c: pal[i++ % pal.length] });
        }
        instanced(G.cyl, M(mix(C.foliage, C.groundDeep, 0.35)), st);
        instanced(G.ico, M(WHITE), fl);
      }
    }
    let pathPts = [];
    const nearPath = (x, z, r) => pathPts.some((p) => Math.hypot(p.x - x, p.z - z) < r);

    /* ---- Herbe instanciée animée par le vent (sur l'île, jamais sur le chemin) ---- */
    function buildGrass(m, W, L) {
      grass = null;
      const arid = W.biome === 'canyon' || W.biome === 'mesa' || W.biome === 'sand_court' || m === 'space';
      const baseN = arid ? 16 : 46, n = Math.max(8, Math.round(baseN * QUALITY[self.perf.level].grass));
      const list = [], baseCol = L.night ? mix(W.foliage, [20, 42, 58], 0.45) : W.foliage;
      for (let k = 0; list.length < n && k < 400; k++) {
        const x = -4.3 + hash(k * 5 + 1) * 8.6, z = -2.4 + hash(k * 5 + 2) * 4.8, g0 = LV.groundAt(x, z);
        if (g0.tier < 0 || LV.tierDist(LV.TIERS[g0.tier], x, z) > 0.95 || nearPath(x, z, 0.3)) continue;
        if (LV.TIERS.some((t, i) => i > g0.tier && Math.abs(LV.tierDist(t, x, z) - 1) < 0.06)) continue;
        const h = arid ? 0.08 + hash(k + 9) * 0.08 : 0.12 + hash(k + 9) * 0.12;
        const c = mix(baseCol, arid ? W.accent : [238, 242, 130], hash(k + 13) * 0.32);
        list.push({ x, y: g0.y + h * 0.46, z, sx: arid ? 0.045 : 0.04, sy: h, sz: arid ? 0.045 : 0.026, ry: hash(k + 3) * Math.PI, ph: x * 0.75 + z * 0.5 + hash(k) * 2, c });
      }
      const geo = m === 'space' ? G.octa : G.cone4;
      const im = instanced(geo, M(WHITE, m === 'space' ? { glow: 0.25 } : {}), list);
      if (im && !arid) grass = { im, list };
    }
    function stepWind(t) {
      if (!grass) return;
      const list = grass.list;
      for (let i = 0; i < list.length; i++) {
        const p = list[i], sw = Math.sin(t * 2.2 + p.ph) * 0.16 + Math.sin(t * 3.7 + p.ph * 1.3) * 0.05;
        dummy.position.set(p.x + sw * 0.04, p.y, p.z);
        dummy.rotation.set(sw * 0.35, p.ry, -sw);
        dummy.scale.set(p.sx, p.sy, p.sz);
        dummy.updateMatrix();
        grass.im.setMatrixAt(i, dummy.matrix);
      }
      grass.im.instanceMatrix.needsUpdate = true;
    }

    function paletteScene(P, W, L) {
      const nightMix = L.tod === 'night' && !L.space ? 0.46 : L.tod === 'dusk' || L.tod === 'dawn' ? 0.18 : 0;
      const tint = (c, k) => mix(c, L.tod === 'night' ? NIGHT : W.skyTint, k);
      return {
        ground: tint(W.ground, nightMix),
        groundDeep: tint(W.groundDeep, nightMix * 0.8),
        rock: tint(W.rock, nightMix * 0.75),
        rockLight: mix(tint(W.rock, nightMix * 0.6), WHITE, 0.24),
        deep: mix(W.groundDeep, [22, 20, 34], 0.45),
        foliage: tint(W.foliage, nightMix * 0.7),
        accent: mix(W.accent, P.accent, 0.35),
        warn: P.warn,
        far: mix(tint(W.rock, nightMix * 0.6), W.fogColor, 0.48),
        mid: mix(tint(W.rock, nightMix * 0.6), W.foliage, 0.32),
        // Dessus des plateaux : herbe franche, sauf biomes arides (canyon, mesa, sable) et espace
        top: /canyon|mesa|sand_court|summit/.test(W.biome) || L.space ? tint(W.ground, nightMix) : tint(mix(W.ground, W.foliage, 0.42), nightMix)
      };
    }

    /* ---- Chemin du niveau : pierres, socles des missions, gemmes qui s'allument, départ et portail d'arrivée ---- */
    function buildLevel(m, st, P, W, C, L, outMat, lay) {
      const gold = mix(P.warn, GOLD, 0.5), stoneOff = mix(C.rockLight, C.ground, 0.22), stoneOn = mix(gold, WHITE, 0.35);
      const stones = instanced(G.cyl8, M(WHITE), lay.stones.map((s, i) => ({ x: s.x, y: s.y + 0.03, z: s.z, sx: 0.12, sy: 0.05, sz: 0.1, ry: i * 0.7, c: s.done ? stoneOn : stoneOff })), world, outMat, 0.1);
      const nodes = lay.points.filter((p) => p.kind === 'node');
      const pads = instanced(G.cyl8, M(C.rockLight), nodes.map((p) => ({ x: p.x, y: p.y + 0.07, z: p.z, sx: 0.3, sy: 0.14, sz: 0.3 })), world, outMat, 0.06);
      const tops = instanced(G.cyl, M(WHITE, { glow: 0.15 }), nodes.map((p) => ({ x: p.x, y: p.y + 0.145, z: p.z, sx: 0.22, sy: 0.012, sz: 0.22, c: C.groundDeep })));
      const onMat = M(mix(gold, C.accent, 0.2), { glow: 0.55 }), offMat = M(mix(P.muted, C.rock, 0.4));
      const gems = nodes.map((p) => outlined(G.octa, offMat, outMat, p.x, p.y + 0.46, p.z, 0.1, 0.15, 0.1, 0.08));
      // Halos des gemmes allumées (les nœuds allumés forment toujours le début de la liste)
      const garr = new Float32Array(Math.max(1, nodes.length) * 3);
      nodes.forEach((p, i) => { garr[i * 3] = p.x; garr[i * 3 + 1] = p.y + 0.46; garr[i * 3 + 2] = p.z; });
      const ggeo = new T3.BufferGeometry(); ggeo.setAttribute('position', new T3.BufferAttribute(garr, 3)); ggeo.setDrawRange(0, 0); xres.push(ggeo);
      const gmat = new T3.PointsMaterial({ color: col(gold), size: 0.9, map: dotTex, transparent: true, opacity: 0.6, depthWrite: false, blending: T3.AdditiveBlending }); xres.push(gmat);
      world.add(new T3.Points(ggeo, gmat));
      // Anneau qui pulse autour du prochain nœud à atteindre
      const next = mesh(G.torus, M(mix(C.accent, WHITE, 0.25), { basic: 1, opacity: 0.85 }), 0, 0, 0, 0.36, 0.36, 0.4); next.rotation.x = Math.PI / 2;
      // Départ : socle large et deux bornes propres à l'univers
      const s0 = lay.points[0];
      outlined(G.cyl8, M(mix(C.rockLight, C.accent, 0.12)), outMat, s0.x, s0.y + 0.05, s0.z, 0.4, 0.1, 0.4, 0.05);
      mesh(G.rim, M(C.accent, { basic: 1 }), s0.x, s0.y + 0.105, s0.z, 0.34, 0.34, 0.5).rotation.x = Math.PI / 2;
      for (const sd of [-1, 1]) {
        const x = s0.x + sd * 0.44, z = s0.z - 0.12, y = LV.heightAt(x, z);
        if (m === 'garden') stoneLantern(x, z, C, P, outMat);
        else if (m === 'space') { mesh(G.cyl, M(C.rockLight), x, y + 0.3, z, 0.03, 0.6, 0.03); const b = mesh(G.sphere, M(C.accent, { basic: 1 }), x, y + 0.62, z, 0.05); glows.push({ x, y: y + 0.62, z, c: C.accent, s: 0.6 }); anims.push((t) => { b.visible = Math.sin(t * 4 + sd) > -0.3; }); }
        else if (m === 'classic') { outlined(G.cyl8, M(C.rockLight), outMat, x, y + 0.25, z, 0.07, 0.5, 0.07, 0.07); mesh(G.octa, M(C.accent, { glow: 0.5 }), x, y + 0.6, z, 0.07, 0.11, 0.07); glows.push({ x, y: y + 0.6, z, c: C.accent, s: 0.6 }); }
        else { outlined(G.cyl8, M(m === 'trail' ? [128, 88, 56] : C.rock), outMat, x, y + 0.22, z, 0.05, 0.44, 0.05, 0.08); flame(x, y + 0.44, z, 0.16, P); }
      }
      // Arrivée : portail circulaire + drapeau, actif quand toutes les missions sont faites
      const gp = lay.points[lay.points.length - 1], portal = new T3.Group(); portal.position.set(gp.x, gp.y, gp.z); portal.rotation.y = -0.55; world.add(portal);
      outlined(G.cyl8, M(C.rockLight), outMat, 0, 0.06, 0, 0.42, 0.12, 0.3, 0.05, portal);
      const ring = outlined(G.torus, M(mix(C.accent, gold, 0.35), { glow: 0.35 }), outMat, 0, 0.62, 0, 0.46, 0.46, 0.8, 0.05, portal);
      const core = mesh(G.circle, M(mix(C.accent, WHITE, 0.4), { basic: 1, opacity: 0.25, add: 1, side: 1 }), 0, 0.62, 0, 0.42, 0.42, 1, portal);
      const fl = flag(gp.x + 0.42, gp.y + 0.05, gp.z + 0.12, 0.85, C, outMat);
      glows.push({ x: gp.x, y: gp.y + 0.62, z: gp.z, c: C.accent, s: 1.6 });
      lv = { nodes, stones, pads, tops, gems, onMat, offMat, ggeo, gmat, next, portal, ring, core, fl, gold, litShown: -1, lay };
    }
    // Allume les gemmes jusqu'au nœud où se tient le héros ; « pop » à l'allumage.
    function stepLevel(t, dt) {
      if (!lv) return;
      const n = lv.nodes.length, lit = clamp(self.heroIdx == null ? 0 : self.heroIdx, 0, n);
      if (lit !== lv.litShown) {
        lv.gems.forEach((g, i) => { g.material = i < lit ? lv.onMat : lv.offMat; });
        if (lv.tops) { for (let i = 0; i < n; i++) lv.tops.setColorAt(i, col(i < lit ? lv.gold : mix(self.world.groundDeep, WHITE, 0.1))); if (lv.tops.instanceColor) lv.tops.instanceColor.needsUpdate = true; }
        lv.ggeo.setDrawRange(0, lit); lv.litShown = lit;
      }
      lv.gems.forEach((g, i) => {
        const on = i < lit, pop = self.litAt && self.litAt[i + 1] != null ? clamp((t - self.litAt[i + 1]) / 0.45, 0, 1) : 1;
        const s = on ? 1 + Math.sin(pop * Math.PI) * 0.9 : 0.85;
        g.scale.set(0.1 * s, 0.15 * s, 0.1 * s);
        g.rotation.y = on ? t * 1.6 + i : 0.4;
        g.position.y = lv.nodes[i].y + 0.46 + (on ? Math.sin(t * 2.2 + i) * 0.04 : 0);
      });
      lv.gmat.opacity = 0.5 + 0.18 * Math.sin(t * 3);
      const target = self.targetIdx == null ? 0 : self.targetIdx, nx = Math.min(n + 1, (self.heroIdx || 0) + 1);
      const p = lv.lay.points[nx];
      if (n > 0 && p && (self.heroIdx || 0) <= n) {
        lv.next.visible = true;
        const k = 1 + Math.sin(t * 4) * 0.08;
        lv.next.position.set(p.x, p.y + (p.kind === 'goal' ? 0.13 : 0.16), p.z); lv.next.scale.set(0.36 * k, 0.36 * k, 0.4);
      } else lv.next.visible = false;
      const active = (self.heroIdx || 0) >= n + 1 && n > 0;
      lv.core.material.opacity = active ? 0.55 + 0.2 * Math.sin(t * 5) : 0.16;
      lv.core.rotation.z = t * (active ? 2.5 : 0.4);
      lv.ring.rotation.z = Math.sin(t * 1.2) * (active ? 0.25 : 0.05);
      void target;
    }

    /* ---- Coffre du jour : fermé, prêt (brille et sautille) ou ouvert ---- */
    function buildChest(pos, state, P, W, outMat) {
      const g = new T3.Group(); g.position.set(pos.x, pos.y, pos.z); g.rotation.y = 0.45; world.add(g);
      const wood = [146, 92, 52], gold = mix(P.warn, GOLD, 0.6);
      outlined(G.box, M(wood), outMat, 0, 0.11, 0, 0.38, 0.22, 0.26, 0.07, g);
      instanced(G.box, M(gold), [{ x: -0.13, y: 0.11, z: 0, sx: 0.04, sy: 0.225, sz: 0.27 }, { x: 0.13, y: 0.11, z: 0, sx: 0.04, sy: 0.225, sz: 0.27 }], g);
      mesh(G.box, M(gold, { glow: 0.3 }), 0, 0.17, 0.135, 0.07, 0.08, 0.02, g);
      const lid = new T3.Group(); lid.position.set(0, 0.22, -0.13); g.add(lid);
      const lm = outlined(G.cyl, M(mix(wood, WHITE, 0.08)), outMat, 0, 0, 0.13, 0.13, 0.38, 0.13, 0.07, lid); lm.rotation.z = Math.PI / 2; lm.scale.set(0.13, 0.38, 0.13);
      mesh(G.box, M(gold), 0, 0.03, 0.13, 0.4, 0.03, 0.05, lid);
      let shine = null;
      if (state !== 'closed') {
        const arr = new Float32Array([pos.x, pos.y + 0.32, pos.z]); const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.BufferAttribute(arr, 3)); xres.push(geo);
        const mat = new T3.PointsMaterial({ color: col(gold), size: state === 'ready' ? 1.4 : 0.9, map: dotTex, transparent: true, opacity: 0.7, depthWrite: false, blending: T3.AdditiveBlending }); xres.push(mat);
        shine = new T3.Points(geo, mat); world.add(shine);
      }
      if (state === 'open') instanced(G.sphere, M(gold, { glow: 0.35 }), [[-0.08, 0], [0.06, 0.03], [0, -0.04], [0.1, -0.05]].map(([x, z]) => ({ x, y: 0.22, z, sx: 0.05, sy: 0.03, sz: 0.05 })), g);
      return { g, lid, state, shine, y0: pos.y };
    }
    function stepChest(t) {
      const c = lv && lv.chest; if (!c) return;
      if (c.state === 'open') c.lid.rotation.x = -1.85;
      else if (c.state === 'ready') {
        const hop = Math.max(0, Math.sin(t * 4.2)) * 0.06;
        c.g.position.y = c.y0 + hop; c.lid.rotation.x = -0.18 - Math.max(0, Math.sin(t * 4.2 + 0.4)) * 0.25;
        c.g.scale.set(1 + hop * 0.6, 1 - hop * 0.9, 1 + hop * 0.6);
        if (c.shine) c.shine.material.opacity = 0.55 + 0.3 * Math.sin(t * 5);
      } else c.lid.rotation.x = 0;
    }

    /* ---- Effets de jeu : pièces qui jaillissent, poussière d'atterrissage, rayon de montée de niveau, éclat du boss ---- */
    function buildFx(P, W) {
      const gold = mix(P.warn, GOLD, 0.6);
      const coin = new T3.InstancedMesh(G.coin, M(gold, { glow: 0.3 }), 24); coin.count = 0; coin.frustumCulled = false; world.add(coin);
      const dust = new T3.InstancedMesh(G.ico, M(mix(W.ground, WHITE, 0.55), { opacity: 0.85 }), 12); dust.count = 0; dust.frustumCulled = false; world.add(dust);
      const beam = mesh(G.cylOpen, M(mix(P.warn, W.accent, 0.3), { basic: 1, opacity: 0, add: 1, side: 1, nofog: 1 }), 0, 3, 0, 0.42, 6.5, 0.42); beam.visible = false;
      const beam2 = mesh(G.cylOpen, M(mix(P.warn, WHITE, 0.5), { basic: 1, opacity: 0, add: 1, side: 1, nofog: 1 }), 0, 3, 0, 0.2, 6.5, 0.2); beam2.visible = false;
      const flash = new T3.Sprite(new T3.SpriteMaterial({ map: dotTex, color: col(mix(P.warn, WHITE, 0.4)), transparent: true, opacity: 0, depthWrite: false, blending: T3.AdditiveBlending, fog: false }));
      flash.visible = false; world.add(flash); xres.push(flash.material);
      lv.fx = { coin, dust, beam, beam2, flash };
    }
    function spawnCoins(p, n, seed) {
      const list = LV.coinBurst(n, seed);
      list.forEach((v) => self.coins.push({ x: p.x, y: p.y + 0.45, z: p.z, vx: v.vx, vy: v.vy, vz: v.vz, spin: v.spin, age: 0, gy: p.y, bounced: false }));
      if (self.coins.length > 24) self.coins.splice(0, self.coins.length - 24);
    }
    function spawnDust(p) {
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; self.dust.push({ x: p.x, y: p.y + 0.04, z: p.z, vx: Math.cos(a) * 0.9, vz: Math.sin(a) * 0.7, age: 0 }); }
      if (self.dust.length > 12) self.dust.splice(0, self.dust.length - 12);
    }
    function stepFx(t, dt) {
      const f = lv && lv.fx; if (!f) return;
      let k = 0;
      self.coins = self.coins.filter((c) => (c.age += dt) < 1.6);
      self.coins.forEach((c) => {
        c.vy -= 7.5 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
        if (c.y < c.gy + 0.04 && c.vy < 0) { c.y = c.gy + 0.04; c.vy = c.bounced ? 0 : -c.vy * 0.38; c.vx *= 0.5; c.vz *= 0.5; c.bounced = true; }
        const s = c.age > 1.25 ? Math.max(0, 1 - (c.age - 1.25) / 0.35) : Math.min(1, c.age * 8);
        dummy.position.set(c.x, c.y, c.z); dummy.rotation.set(Math.PI / 2, 0, c.age * c.spin); dummy.scale.set(0.1 * s, 0.1 * s, 0.1 * s); dummy.updateMatrix();
        f.coin.setMatrixAt(k++, dummy.matrix);
      });
      f.coin.count = k; f.coin.instanceMatrix.needsUpdate = true;
      k = 0;
      self.dust = self.dust.filter((d) => (d.age += dt) < 0.5);
      self.dust.forEach((d) => {
        const u = d.age / 0.5, s = 0.06 + u * 0.1, fade = 1 - u * u;
        dummy.position.set(d.x + d.vx * d.age * (1 - u * 0.5), d.y + u * 0.12, d.z + d.vz * d.age * (1 - u * 0.5)); dummy.rotation.set(0, d.age * 3, 0); dummy.scale.set(s * fade, s * 0.7 * fade, s * fade); dummy.updateMatrix();
        f.dust.setMatrixAt(k++, dummy.matrix);
      });
      f.dust.count = k; f.dust.instanceMatrix.needsUpdate = true;
      // Rayon de lumière pendant la rotation de caméra de montée de niveau
      const o = self.orbit, hp = self.heroPos;
      if (o && hp) {
        const w = Math.sin(clamp(o.t / LV.ORBIT_DUR, 0, 1) * Math.PI);
        f.beam.visible = f.beam2.visible = true;
        f.beam.position.set(hp.x, hp.y + 3.2, hp.z); f.beam2.position.copy(f.beam.position);
        f.beam.material.opacity = 0.22 * w; f.beam2.material.opacity = 0.34 * w;
        f.beam.scale.set(0.42 * (0.6 + w * 0.4), 6.5, 0.42 * (0.6 + w * 0.4)); f.beam.rotation.y = t * 2;
      } else { f.beam.visible = f.beam2.visible = false; }
      // Éclat blanc de la cinématique du boss
      const cn = self.cine;
      if (cn && lv.lay) {
        const c = LV.bossCine(cn.t), b = lv.lay.boss;
        f.flash.visible = c.flash > 0; f.flash.material.opacity = c.flash; f.flash.position.set(b.x, b.y + 0.7, b.z); f.flash.scale.setScalar(1 + (1 - c.flash) * 4);
      } else f.flash.visible = false;
    }
    /* ---- Héros chibi modélisé : grosse tête, grands yeux brillants, tenue et outil selon l'univers, contours cel ---- */
    const HERO_S = 1;
    function buildHero(m, P, W, h, rank, outfit, outMat) {
      const hr = h || {}, skin = hexRgb(SKINS[hr.skin] || SKINS[2], [210, 154, 110]), hair = hexRgb(hr.hairColor, [74, 47, 29]), main = hexRgb(hr.main, P.accent);
      const trim = outfit ? mix(W.accent, P.warn, 0.5) : mix(main, WHITE, 0.3), gold = mix(P.warn, GOLD, 0.5);
      const bw = hr.body === 'a' ? 0.92 : hr.body === 'c' ? 1.1 : 1;
      const root3 = new T3.Group(), rig = new T3.Group(); root3.add(rig); rig.scale.setScalar(HERO_S);
      const shadow = mesh(G.circle, M([0, 0, 0], { basic: 1, opacity: 0.28 }), 0, 0.016, 0, 0.3, 0.3, 1, root3); shadow.rotation.x = -Math.PI / 2;
      const body = new T3.Group(); rig.add(body);

      let pants = mix(main, [32, 30, 46], 0.58), torsoC = main, sleeve = main, bootC = [64, 44, 36];
      if (m === 'classic') { torsoC = mix(main, [52, 48, 96], 0.25); sleeve = torsoC; bootC = [52, 48, 70]; }
      else if (m === 'tower') { torsoC = mix(P.muted, WHITE, 0.45); sleeve = mix(P.muted, WHITE, 0.3); bootC = [80, 60, 46]; }
      else if (m === 'space') { torsoC = mix(WHITE, W.accent, 0.12); sleeve = torsoC; pants = mix(WHITE, P.muted, 0.2); bootC = mix(main, [40, 50, 70], 0.35); }
      else if (m === 'garden') { torsoC = mix(main, [236, 220, 180], 0.35); bootC = [100, 70, 48]; }

      // Jambes courtes et bottes arrondies (pivot à la hanche)
      const legs = [];
      for (const s of [-1, 1]) {
        const p = new T3.Group(); p.position.set(s * 0.075 * bw, 0.27, 0); body.add(p);
        mesh(G.cyl, M(pants), 0, -0.085, 0, 0.055 * bw, 0.17, 0.058, p);
        outlined(G.sphere, M(bootC), outMat, 0, -0.2, 0.025, 0.075, 0.06, 0.1, 0.1, p);
        legs.push(p);
      }
      // Buste en tunique évasée, ceinture et boucle dorée
      const torso = outlined(G.cylT, M(torsoC), outMat, 0, 0.42, 0, 0.165 * bw, 0.3, 0.135 * bw, 0.07, body);
      mesh(G.cylT, M(mix(torsoC, [20, 20, 30], 0.12)), 0, 0.29, 0, 0.19 * bw, 0.09, 0.155 * bw, body).rotation.x = Math.PI;
      mesh(G.cyl, M(m === 'garden' ? [120, 86, 54] : trim), 0, 0.32, 0, 0.17 * bw, 0.04, 0.14 * bw, body);
      mesh(G.box, M(gold, { glow: 0.2 }), 0, 0.32, 0.14 * bw, 0.05, 0.04, 0.02, body);

      // Bras (pivot à l'épaule) et mains rondes
      const arms = [], hands = [];
      for (const s of [-1, 1]) {
        const p = new T3.Group(); p.position.set(s * 0.19 * bw, 0.53, 0); body.add(p);
        mesh(G.cyl, M(sleeve), 0, -0.09, 0, 0.048, 0.18, 0.048, p);
        const hd = outlined(G.sphere, M(m === 'space' ? mix(WHITE, P.muted, 0.3) : skin), outMat, 0, -0.2, 0, 0.055, 0.055, 0.055, 0.12, p);
        arms.push(p); hands.push(hd);
      }
      const capeC = mix(main, [30, 28, 50], 0.2);
      let cape = null, jet = null;
      // Grosse tête chibi : visage, grands yeux à double reflet, sourcils, bouche, joues, oreilles
      const head = new T3.Group(); head.position.set(0, 0.84, 0); body.add(head);
      outlined(G.sphere, M(skin), outMat, 0, 0, 0, 0.29, 0.27, 0.27, 0.045, head);
      for (const s of [-1, 1]) mesh(G.sphere, M(skin), s * 0.285, -0.01, 0, 0.045, 0.065, 0.04, head);
      const eyes = [], irisC = hexRgb(hr.eyes, mix(hair, [40, 70, 140], 0.5));
      for (const s of [-1, 1]) {
        const eg = new T3.Group(); eg.position.set(s * 0.105, -0.005, 0.238); eg.rotation.y = s * 0.28; head.add(eg);
        mesh(G.sphere, M([24, 20, 32], { basic: 1 }), 0, 0, 0, 0.052, 0.072, 0.024, eg);
        mesh(G.sphere, M(mix(irisC, WHITE, 0.15), { basic: 1 }), 0, -0.018, 0.012, 0.036, 0.04, 0.016, eg);
        mesh(G.sphere, M(WHITE, { basic: 1 }), s * 0.014, 0.024, 0.022, 0.02, 0.022, 0.01, eg);
        mesh(G.sphere, M(WHITE, { basic: 1 }), -s * 0.016, -0.03, 0.024, 0.009, 0.009, 0.006, eg);
        eyes.push(eg);
        const br = mesh(G.box, M(mix(hair, [20, 16, 24], 0.3), { basic: 1 }), s * 0.105, 0.098, 0.232, 0.07, 0.014, 0.012, head); br.rotation.z = -s * 0.12; br.rotation.y = s * 0.28;
        mesh(G.sphere, M(mix(skin, [245, 110, 120], 0.45), { basic: 1 }), s * 0.17, -0.07, 0.205, 0.04, 0.022, 0.012, head).rotation.y = s * 0.5;
      }
      const mouth = mesh(G.sphere, M([150, 52, 60], { basic: 1 }), 0, -0.1, 0.262, 0.032, 0.012, 0.01, head);
      // Coiffure : calotte, mèches de frange et style choisi
      const hm = M(hair), style = hr.hair || 'short';
      if (style !== 'none' && m !== 'space') {
        const cap = outlined(G.cap, hm, outMat, 0, 0.025, -0.012, 0.302, 0.29, 0.29, 0.045, head); cap.rotation.x = -0.32;
        instanced(G.ico1, hm, [[-0.13, 0.13, 0.2, 0.08], [0, 0.16, 0.22, 0.085], [0.13, 0.13, 0.2, 0.08], [-0.22, 0.04, 0.14, 0.07], [0.22, 0.04, 0.14, 0.07]].map(([x, y, z, s], i) => ({ x, y, z, sx: s, sy: s * 0.85, sz: s * 0.7, rz: (i - 2) * 0.3 })), head);
        if (style === 'long') mesh(G.box, hm, 0, -0.15, -0.14, 0.46, 0.36, 0.12, head);
        if (style === 'bun') outlined(G.sphere, hm, outMat, 0, 0.27, -0.12, 0.1, 0.1, 0.1, 0.08, head);
        if (style === 'curly') instanced(G.ico1, hm, [0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 5) * Math.PI - Math.PI / 2; return { x: Math.sin(a) * 0.25, y: 0.12 - Math.abs(Math.sin(a)) * 0.1, z: -0.06 - Math.cos(a) * 0.1, sx: 0.095 }; }), head);
        if (style === 'braid') instanced(G.sphere, hm, [0, 1, 2].map((i) => ({ x: 0, y: -0.1 - i * 0.11, z: -0.24 - i * 0.02, sx: 0.06, sy: 0.065, sz: 0.06 })), head);
        if (style === 'pony' || style === 'ponytail') mesh(G.cone, hm, 0, 0.0, -0.3, 0.08, 0.3, 0.08, head).rotation.x = 2.6;
      }
      // Tenue et outil propres à l'univers
      const toolHand = new T3.Group(); toolHand.position.set(0, -0.2, 0.02); arms[1].add(toolHand);
      const offHand = new T3.Group(); offHand.position.set(0, -0.2, 0.03); arms[0].add(offHand);
      let tool = null;
      if (m === 'classic') {
        // Érudit des arcanes : capuche rabattue, cape, bâton à orbe
        cape = outlined(G.box, M(capeC, { side: 1 }), outMat, 0, 0.42, -0.15 * bw, 0.3 * bw, 0.4, 0.02, 0.06, body);
        mesh(G.torus, M(capeC), 0, 0.57, -0.02, 0.17, 0.17, 0.3, body).rotation.x = Math.PI / 2;
        tool = new T3.Group(); toolHand.add(tool);
        outlined(G.cyl, M([126, 88, 60]), outMat, 0, 0.12, 0, 0.022, 0.7, 0.022, 0.12, tool);
        const orb = outlined(G.octa, M(W.accent, { glow: 0.6 }), outMat, 0, 0.5, 0, 0.07, 0.1, 0.07, 0.1, tool); orb.name = 'dyn';
        mesh(G.ring, M(gold, { basic: 1 }), 0, 0.5, 0, 0.1, 0.1, 1, tool);
        anims.push((t) => { orb.rotation.y = t * 2; });
      } else if (m === 'tower') {
        // Écuyer : casque à cimier, épaulettes, épée et bouclier rond
        const helm = outlined(G.cap, M(mix(P.muted, WHITE, 0.5)), outMat, 0, 0.05, -0.02, 0.31, 0.29, 0.3, 0.045, head); helm.rotation.x = -0.5;
        mesh(G.box, M(main), 0, 0.31, -0.03, 0.05, 0.12, 0.26, head);
        for (const s of [-1, 1]) outlined(G.sphere, M(mix(P.muted, WHITE, 0.35)), outMat, s * 0.19 * bw, 0.55, 0, 0.08, 0.06, 0.08, 0.08, body);
        cape = outlined(G.box, M(main, { side: 1 }), outMat, 0, 0.4, -0.15 * bw, 0.3 * bw, 0.4, 0.02, 0.06, body);
        tool = new T3.Group(); tool.rotation.x = 1.25; toolHand.add(tool);
        outlined(G.box, M(mix(WHITE, P.muted, 0.2)), outMat, 0, 0.26, 0, 0.05, 0.36, 0.016, 0.1, tool);
        mesh(G.box, M(gold), 0, 0.07, 0, 0.16, 0.03, 0.035, tool);
        mesh(G.cyl, M([96, 64, 44]), 0, 0.0, 0, 0.018, 0.12, 0.018, tool);
        const sh = outlined(G.cyl, M(main), outMat, 0, 0, 0.05, 0.15, 0.03, 0.15, 0.08, offHand); sh.rotation.x = Math.PI / 2;
        mesh(G.cyl, M(gold), 0, 0, 0.068, 0.06, 0.01, 0.06, offHand).rotation.x = Math.PI / 2;
      } else if (m === 'trail') {
        // Éclaireuse des grands espaces : chapeau à large bord, foulard, sac à dos, bâton de marche
        const hatC = mix(P.warn, [104, 64, 38], 0.62);
        outlined(G.cyl, M(hatC), outMat, 0, 0.2, 0, 0.42, 0.03, 0.4, 0.04, head);
        outlined(G.cylT, M(mix(hatC, WHITE, 0.08)), outMat, 0, 0.29, -0.01, 0.2, 0.16, 0.19, 0.05, head);
        mesh(G.cyl, M(main), 0, 0.235, 0, 0.205, 0.03, 0.195, head);
        mesh(G.cone, M(mix(main, [220, 70, 50], 0.4)), 0, 0.555, 0.03, 0.17 * bw, 0.1, 0.15 * bw, body);
        outlined(G.box, M([132, 96, 60]), outMat, 0, 0.44, -0.17 * bw, 0.24, 0.26, 0.1, 0.07, body);
        mesh(G.cyl, M(mix(main, WHITE, 0.3)), 0, 0.6, -0.17 * bw, 0.05, 0.28, 0.05, body).rotation.z = Math.PI / 2;
        tool = new T3.Group(); toolHand.add(tool);
        outlined(G.cyl, M([140, 100, 64]), outMat, 0, 0.1, 0, 0.02, 0.66, 0.02, 0.12, tool);
        mesh(G.torus, M([178, 132, 80]), 0.09 * -1, 0.32, -0.02, 0.07, 0.07, 0.15, body);
      } else if (m === 'space') {
        // Pilote stellaire : casque bulle, sac propulseur et scanner lumineux
        outlined(G.sphere, M(mix(WHITE, P.muted, 0.15)), outMat, 0, 0, -0.02, 0.31, 0.3, 0.3, 0.04, head).scale.set(0.31, 0.3, 0.29);
        const visor = mesh(G.sphere, M(mix(W.accent, [30, 40, 80], 0.35), { glow: 0.2 }), 0, -0.01, 0.07, 0.25, 0.21, 0.22, head);
        visor.material = M(mix(W.accent, [30, 40, 80], 0.25), { opacity: 0.35 });
        mesh(G.sphere, M(WHITE, { basic: 1, opacity: 0.8 }), -0.12, 0.1, 0.26, 0.04, 0.03, 0.01, head);
        jet = new T3.Group(); jet.position.set(0, 0.44, -0.17 * bw); body.add(jet);
        for (const s of [-1, 1]) {
          outlined(G.cyl, M(mix(main, [70, 80, 110], 0.3)), outMat, s * 0.07, 0, 0, 0.05, 0.24, 0.05, 0.08, jet);
          const fl = mesh(G.cone, M(mix(P.warn, [255, 120, 50], 0.35), { basic: 1 }), s * 0.07, -0.18, 0, 0.04, 0.12, 0.04, jet); fl.rotation.x = Math.PI; fl.name = 'flame';
        }
        tool = new T3.Group(); toolHand.add(tool);
        outlined(G.box, M(mix(P.muted, WHITE, 0.4)), outMat, 0, 0.02, 0.06, 0.07, 0.05, 0.14, 0.12, tool);
        mesh(G.sphere, M(W.accent, { basic: 1 }), 0, 0.02, 0.14, 0.025, 0.025, 0.025, tool);
      } else {
        // Jardinier zen : chapeau de paille conique, tablier, arrosoir
        outlined(G.cone, M([226, 196, 120]), outMat, 0, 0.27, 0, 0.42, 0.16, 0.42, 0.04, head);
        mesh(G.box, M(mix(main, WHITE, 0.25)), 0, 0.34, 0.145 * bw, 0.2, 0.22, 0.02, body);
        tool = new T3.Group(); toolHand.add(tool);
        outlined(G.cylT, M(mix(W.accent, [80, 150, 120], 0.4)), outMat, 0, -0.04, 0.05, 0.08, 0.13, 0.08, 0.1, tool);
        const sp = mesh(G.cyl, M(mix(W.accent, [80, 150, 120], 0.4)), 0, 0.0, 0.17, 0.014, 0.16, 0.014, tool); sp.rotation.x = 1.1;
      }
      // Équipement débloqué : gemme de poitrine qui brille
      let gearOn = false;
      try { const id = hr.gear && hr.gear[m]; gearOn = !!(id && LS.Hero && LS.Hero.unlocked && LS.Hero.unlocked(m, rank).includes(id)); } catch (e) { gearOn = false; }
      if (gearOn || outfit) mesh(G.octa, M(W.accent, { glow: 0.6 }), 0, 0.47, 0.145 * bw, 0.035, 0.05, 0.02, body);
      const aura = mesh(G.torus, M(P.warn, { basic: 1, opacity: 0, add: 1 }), 0, 0.03, 0, 0.48, 0.48, 0.4, root3); aura.rotation.x = Math.PI / 2;
      world.add(root3);
      return { root: root3, rig, body, torso, head, eyes, mouth, cape, jet, tool, arms, legs, shadow, aura };
    }

    // Position et animation du héros : saut en arc avec compression-étirement, repos vivant, petite marche, joie, victoire.
    const pointOf = (i) => { const pts = lv && lv.lay ? lv.lay.points : null; return pts ? pts[clamp(i, 0, pts.length - 1)] : { x: -3.35, y: 0, z: 0.95 }; };
    function stepHero(t, dt) {
      if (!hero) return;
      let pos, J = null, yaw = 0, walking = 0;
      const idx = self.heroIdx || 0;
      if (self.hop) {
        const hp = self.hop, [a, b] = hp.plan[hp.k], A = pointOf(a), B = pointOf(b);
        J = LV.jumpAt(A, B, hp.t);
        pos = { x: J.x, y: J.y, z: J.z };
        yaw = Math.atan2(B.x - A.x, B.z - A.z) * 0.7;
      } else {
        const p = pointOf(idx), q = pointOf(idx + 1 <= (lv ? lv.lay.points.length - 1 : 0) ? idx + 1 : idx - 1);
        const dir = Math.atan2(q.x - p.x, q.z - p.z);
        pos = { x: p.x, y: p.y, z: p.z };
        // Petite marche de patrouille toutes les ~8 s quand il est au repos
        const cyc = (t - (self.idleSince || 0)) % 8.5;
        if (self.poseName === 'walk' || (self.poseName === 'idle' && cyc > 6.2)) {
          const k = self.poseName === 'walk' ? (t % 2.3) / 2.3 : (cyc - 6.2) / 2.3, off = Math.sin(k * Math.PI * 2) * 0.16;
          pos.x += Math.sin(dir) * off; pos.z += Math.cos(dir) * off; walking = 1;
          yaw = Math.cos(k * Math.PI * 2) >= 0 ? dir : dir + Math.PI;
        } else yaw = dir * 0.35;
      }
      if (pos.y < (p0y(pos))) pos.y = p0y(pos);
      self.heroPos = pos;
      const gy = LV.heightAt(pos.x, pos.z);
      hero.root.position.set(pos.x, Math.max(gy, Math.min(pos.y, gy)), pos.z);
      // Rotation douce vers la direction voulue
      let dy = yaw - hero.root.rotation.y; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
      hero.root.rotation.y += dy * Math.min(1, dt * (J ? 14 : 6));
      const lift = pos.y - hero.root.position.y;

      const br = Math.sin(t * 2.3), name = self.poseName, timed = POSE_MS[name] != null;
      const k = timed ? clamp((t - self.poseT) / POSE_MS[name], 0, 1) : 0;
      if (timed && k >= 1) { self.poseName = 'idle'; self.idleSince = t; }
      let hop = 0, armL = 0.16, armR = 0.16, armX = 0, legA = 0, spin = 0, lean = 0, aura = 0, headTilt = Math.sin(t * 0.85) * 0.06, sy = 1, sxz = 1, mouthO = 0;
      if (J) {
        sy = J.sy; sxz = J.sxz;
        if (J.phase === 'prep') { armL = armR = -0.3; armX = 0.6; legA = 0; lean = 0.15; }
        else if (J.phase === 'air') { armL = armR = 2.2 - J.u * 0.8; armX = -0.3; legA = 0.5 * Math.sin(J.u * Math.PI); lean = -0.18 + J.u * 0.3; mouthO = 1; }
        else { armL = armR = 0.9; legA = 0; lean = 0.1; }
      } else if (self.poseName === 'cheer') {
        hop = Math.abs(Math.sin(k * Math.PI * 3)) * 0.2 * (1 - k * 0.5);
        armL = armR = 2.6 + Math.sin(t * 16) * 0.22; legA = hop * 1.1; headTilt = -0.12 + Math.sin(t * 10) * 0.08; aura = Math.sin(k * Math.PI) * 0.45; mouthO = 1;
        const land = Math.abs(Math.cos(k * Math.PI * 3)); sy = 1 - 0.12 * Math.pow(land, 6); sxz = 1 / Math.sqrt(sy);
      } else if (self.poseName === 'victory') {
        hop = Math.max(0, Math.sin(Math.min(1, k * 2) * Math.PI)) * 0.4;
        spin = k < 0.45 ? (k / 0.45) * Math.PI * 2 : 0;
        armL = 2.7; armR = 2.85; legA = hop * 0.9; aura = Math.sin(k * Math.PI); mouthO = 1;
        sy = 1 + hop * 0.35 - (k > 0.48 && k < 0.6 ? 0.18 : 0); sxz = 1 / Math.sqrt(sy);
      } else if (walking) {
        const ph = t * 9, s = Math.sin(ph);
        hop = Math.abs(s) * 0.045; legA = s * 0.55; armX = -s * 0.5; armL = armR = 0.2; lean = 0.08;
        sy = 1 - Math.abs(Math.cos(ph)) * 0.05; sxz = 1 / Math.sqrt(sy);
      } else {
        // Repos : respiration, regard qui balaie, bras qui se balancent ; fier au drapeau
        hop = 0.006 * br; armL = armR = 0.14 + 0.04 * br; sy = 1 + 0.018 * br; sxz = 1 - 0.008 * br;
        if (idx > 0 && lv && idx >= lv.lay.points.length - 1) { armL = 0.4; armR = 2.6 + Math.sin(t * 3) * 0.15; aura = 0.2; }
      }
      hero.rig.position.y = hop + lift;
      hero.rig.scale.set(HERO_S * sxz, HERO_S * sy, HERO_S * sxz);
      hero.rig.rotation.y = spin; hero.rig.rotation.x = lean;
      hero.torso.scale.y = 0.3 * (1 + 0.03 * br);
      hero.head.position.y = 0.84 + 0.008 * br;
      hero.head.rotation.z = headTilt;
      hero.head.rotation.y = J ? 0 : Math.sin(t * 0.6) * 0.18;
      hero.arms[0].rotation.set(armX, 0, -armL);
      hero.arms[1].rotation.set(-armX, 0, armR);
      hero.legs[0].rotation.x = legA;
      hero.legs[1].rotation.x = -legA;
      if (hero.cape) hero.cape.rotation.x = 0.12 + Math.abs(legA) * 0.3 + (J && J.phase === 'air' ? 0.6 : 0) + hop;
      if (hero.jet) hero.jet.children.forEach((c) => { if (c.name === 'flame') { const on = J && J.phase === 'air'; c.visible = !!on; c.scale.y = 0.12 * (0.8 + Math.sin(t * 30) * 0.3); } });
      const blink = (t % 3.8) > 3.68 ? 0.12 : 1;
      hero.eyes[0].scale.y = blink; hero.eyes[1].scale.y = blink;
      hero.mouth.scale.set(0.032 + mouthO * 0.008, 0.012 + mouthO * 0.03, 0.01);
      const ss = 0.3 * clamp(1 - (hop + lift) * 0.7, 0.45, 1.05);
      hero.shadow.scale.set(ss, ss, 1);
      hero.aura.material.opacity = Math.max(self.golden ? 0.15 : 0, aura * 0.72);
      hero.aura.scale.setScalar(0.48 + aura * 0.42);
    }
    const p0y = (p) => LV.heightAt(p.x, p.z);

    /* ---- Compagnon 3D (5 espèces originales × 5 stades) qui suit le héros ---- */
    function buildCompanion(m, P, W, rawComp, outMat) {
      const c = normCompanion(rawComp, m);
      if (!c) return null;
      const g = new T3.Group(), body = new T3.Group(); g.add(body);
      const s = c.scale * 1.15, f = c.features;
      const paletteBySp = {
        lumina: [mix(W.accent, [120, 220, 255], 0.5), [255, 232, 132]],
        griffon: [[232, 178, 78], [248, 236, 208]],
        fox: [[234, 122, 54], [250, 236, 214]],
        drone: [[226, 236, 250], W.accent],
        spirit: [[134, 214, 152], [248, 162, 194]]
      }[c.archetype] || [W.accent, WHITE];
      const mainC = paletteBySp[0], secC = paletteBySp[1];
      const hover = c.archetype === 'lumina' || c.archetype === 'drone';
      const sh = mesh(G.circle, M([0, 0, 0], { basic: 1, opacity: 0.22 }), 0, 0.014, 0, 0.17 * s, 0.17 * s, 1, g); sh.rotation.x = -Math.PI / 2;
      const baseY = hover ? 0.42 : 0.17 * s;
      body.position.y = baseY;
      outlined(c.archetype === 'lumina' ? G.octa : G.sphere, M(mainC, hover ? { glow: 0.25 } : {}), outMat, 0, 0, 0, 0.15 * s, 0.15 * s, 0.16 * s, 0.07, body);
      const hd = outlined(G.sphere, M(mainC), outMat, 0, 0.17 * s, 0.05 * s, 0.14 * s, 0.13 * s, 0.13 * s, 0.07, body);
      for (const side of [-1, 1]) {
        const eyeC = c.archetype === 'drone' ? W.accent : [24, 20, 30];
        mesh(G.sphere, M(eyeC, { basic: 1 }), side * 0.055 * s, 0.18 * s, 0.168 * s, 0.026 * s, 0.032 * s, 0.015 * s, body);
        mesh(G.sphere, M(WHITE, { basic: 1 }), side * 0.06 * s, 0.192 * s, 0.18 * s, 0.009 * s, 0.009 * s, 0.006 * s, body);
      }
      let wingL = null, wingR = null;
      if (f.tier2) {
        if (c.archetype === 'fox') { for (const side of [-1, 1]) mesh(G.cone4, M(mainC), side * 0.08 * s, 0.31 * s, 0.04 * s, 0.05 * s, 0.12 * s, 0.04 * s, body); }
        else if (c.archetype === 'spirit') mesh(G.cone, M([86, 200, 98]), 0, 0.32 * s, 0.04 * s, 0.04 * s, 0.11 * s, 0.04 * s, body);
        else { wingL = mesh(G.box, M(secC), -0.18 * s, 0.03 * s, 0, 0.12 * s, 0.04 * s, 0.09 * s, body); wingR = mesh(G.box, M(secC), 0.18 * s, 0.03 * s, 0, 0.12 * s, 0.04 * s, 0.09 * s, body); }
      }
      if (f.tier3) {
        if (c.archetype === 'fox') mesh(G.torus, M(W.accent), 0, 0.09 * s, 0.03 * s, 0.11 * s, 0.11 * s, 0.11 * s, body).rotation.x = Math.PI / 2;
        else if (c.archetype === 'spirit') mesh(G.ico, M(secC), 0, 0.37 * s, 0.04 * s, 0.055 * s, 0.055 * s, 0.055 * s, body);
        else mesh(G.cone, M(secC, { glow: 0.25 }), 0, 0.33 * s, 0.02 * s, 0.045 * s, 0.11 * s, 0.045 * s, body);
      }
      let tail = null;
      if (f.tier4) { tail = mesh(G.cone, M(secC), 0, 0.02 * s, -0.18 * s, 0.07 * s, 0.18 * s, 0.07 * s, body); tail.rotation.x = -1.1; }
      let halo = null;
      if (f.tier5) { halo = mesh(G.ring, M(P.warn, { basic: 1 }), 0, 0.38 * s, 0.03 * s, 0.18 * s, 0.18 * s, 1, body); halo.rotation.x = Math.PI / 2; }
      world.add(g);
      const hp0 = pointOf(self.heroIdx || 0), start = self.compPos || { x: hp0.x - 0.58, z: hp0.z - 0.2 };
      g.position.set(start.x, LV.heightAt(start.x, start.z), start.z);
      return { root: g, body, hd, wingL, wingR, tail, halo, baseY, hover, s, sh, vx: 0 };
    }
    function stepCompanion(t, dt) {
      if (!companion) return;
      const c = companion, hp = self.heroPos || { x: -3.35, y: 0, z: 0.95 };
      // Cible : derrière et à côté du héros, côté départ du chemin
      const back = pointOf(Math.max(0, (self.heroIdx || 0) - 1)), dx = back.x - hp.x, dz = back.z - hp.z, dl = Math.hypot(dx, dz) || 1;
      const tx = hp.x + (dl > 0.05 ? (dx / dl) * 0.55 : -0.58), tz = hp.z + (dl > 0.05 ? (dz / dl) * 0.55 : 0) - 0.2;
      const k = Math.min(1, (dt || 0.016) * 2.6), ox = c.root.position.x, oz = c.root.position.z;
      c.root.position.x += (tx - ox) * k; c.root.position.z += (tz - oz) * k;
      const sp = Math.hypot(c.root.position.x - ox, c.root.position.z - oz) / Math.max(0.001, dt || 0.016);
      c.root.position.y = LV.heightAt(c.root.position.x, c.root.position.z);
      self.compPos = { x: c.root.position.x, z: c.root.position.z };
      const face = Math.atan2(hp.x - c.root.position.x, hp.z - c.root.position.z);
      let d = face - c.root.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      c.root.rotation.y += d * Math.min(1, (dt || 0.016) * 5);
      const moving = clamp(sp / 1.5, 0, 1);
      const bob = c.hover ? Math.sin(t * 3.1) * 0.055 : Math.abs(Math.sin(t * (4.2 + moving * 6) + 0.6)) * (0.045 + moving * 0.12);
      c.body.position.y = c.baseY + bob;
      c.body.rotation.z = Math.sin(t * 2.4) * 0.06;
      c.body.rotation.x = moving * 0.25;
      if (c.wingL && c.wingR) { const fl = Math.sin(t * (9 + moving * 10)) * 0.32; c.wingL.rotation.z = fl; c.wingR.rotation.z = -fl; }
      if (c.tail) c.tail.rotation.y = Math.sin(t * 6.5) * 0.35;
      if (c.halo) c.halo.rotation.z = t * 1.4;
    }

    /* ---- Boss de la semaine au bout du chemin : silhouette originale, PV visibles en 3D, cinématique de défaite ---- */
    function hpTexture(hp, max) {
      const c = doc.createElement('canvas'); c.width = 128; c.height = 40; const g = c.getContext('2d');
      const en = !!(LS.i18n && LS.i18n.lang === 'en');
      g.font = 'bold 24px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 5; g.strokeStyle = 'rgba(20,14,30,0.9)'; const s = (en ? 'HP ' : 'PV ') + Math.ceil(hp) + ' / ' + Math.ceil(max);
      g.strokeText(s, 64, 21); g.fillStyle = '#fff'; g.fillText(s, 64, 21);
      const t = new T3.CanvasTexture(c); xres.push(t); return t;
    }
    function buildBoss(m, P, W, rawBoss, outMat, pos) {
      const b = normBoss(rawBoss);
      const bx = pos.x, bz = pos.z, gy = pos.y;
      const cine = self.cine && !LV.bossCine(self.cine.t).burst;
      if (b && (b.active || cine)) {
        if (b.active) self.hadActiveBoss = true;
        const g = new T3.Group(), rig = new T3.Group(); g.add(rig);
        g.position.set(bx, gy, bz); g.rotation.y = -0.6;
        const r = b.active ? b.ratio : 0.05, sc = (b.active ? b.scale : 0.55) * 1.3;
        const darkC = mix([46, 30, 70], W.groundDeep, 0.2), eyeC = mix([255, 76, 88], P.warn, 0.3), hornC = mix([240, 226, 200], darkC, 0.2);
        const aura = mesh(G.circle, M(darkC, { basic: 1, opacity: 0.22 + 0.38 * r }), 0, 0.018, 0, 0.6 * sc, 0.6 * sc, 1, g); aura.rotation.x = -Math.PI / 2;
        const core = outlined(G.ico1, M(darkC, { glow: 0.16 * r, glowCol: eyeC }), outMat, 0, 0.6 * sc, 0, 0.42 * sc, 0.48 * sc, 0.38 * sc, 0.06, rig);
        mesh(G.ico1, M(mix(darkC, WHITE, 0.12)), 0, 0.5 * sc, 0.2 * sc, 0.26 * sc, 0.2 * sc, 0.12 * sc, rig);
        for (const side of [-1, 1]) {
          outlined(G.cone, M(hornC), outMat, side * 0.24 * sc, 1.02 * sc, 0, 0.07 * sc, 0.26 * sc, 0.07 * sc, 0.1, rig).rotation.z = -side * 0.5;
          mesh(G.sphere, M(eyeC, { basic: 1 }), side * 0.13 * sc, 0.72 * sc, 0.34 * sc, 0.065 * sc, 0.08 * sc, 0.03 * sc, rig);
          mesh(G.sphere, M(WHITE, { basic: 1 }), side * 0.14 * sc, 0.75 * sc, 0.36 * sc, 0.02 * sc, 0.02 * sc, 0.01 * sc, rig);
          mesh(G.box, M([20, 14, 30], { basic: 1 }), side * 0.13 * sc, 0.83 * sc, 0.34 * sc, 0.1 * sc, 0.025 * sc, 0.02 * sc, rig).rotation.z = side * 0.35;
          outlined(G.sphere, M(darkC), outMat, side * 0.5 * sc, 0.5 * sc, 0.06 * sc, 0.13 * sc, 0.13 * sc, 0.13 * sc, 0.08, rig);
        }
        const mouth = mesh(G.box, M([255, 240, 230], { basic: 1 }), 0, 0.52 * sc, 0.36 * sc, 0.2 * sc, 0.04 * sc, 0.02 * sc, rig);
        glows.push({ x: bx, y: gy + 0.72 * sc, z: bz + 0.1, c: eyeC, s: 0.8 + r * 0.6 });
        const shards = [];
        for (let i = 0; i < Math.max(1, b.shards); i++) shards.push(mesh(G.octa, M(mix(darkC, eyeC, 0.35), { glow: 0.2, glowCol: eyeC }), 0, 0.6 * sc, 0, 0.08 * sc, 0.15 * sc, 0.08 * sc, rig));
        rig.rotation.z = (1 - r) * 0.22;
        // Barre de PV toujours face à la caméra
        let bar = null;
        if (b.active) {
          bar = new T3.Group(); bar.position.set(bx, gy + BOSS_BAR_K * sc + 0.05, bz); bar.name = 'dyn'; world.add(bar);
          mesh(G.box, M([24, 18, 34], { basic: 1, nofog: 1 }), 0, 0, 0, 0.84, 0.11, 0.01, bar);
          mesh(G.box, M([70, 40, 60], { basic: 1, nofog: 1 }), 0, 0, 0.005, 0.78, 0.065, 0.01, bar);
          const fc = r > 0.5 ? mix([255, 90, 90], P.warn, 0.2) : r > 0.25 ? P.warn : [255, 70, 70];
          mesh(G.box, M(fc, { basic: 1, nofog: 1 }), -0.39 + 0.39 * r, 0, 0.01, Math.max(0.01, 0.78 * r), 0.065, 0.01, bar);
          const sp = new T3.Sprite(new T3.SpriteMaterial({ map: hpTexture(b.hp, b.max), transparent: true, depthWrite: false, fog: false }));
          sp.position.set(0, 0.17, 0); sp.scale.set(0.62, 0.19, 1); bar.add(sp); xres.push(sp.material);
        }
        world.add(g);
        return { kind: 'active', root: g, rig, core, shards, aura, ratio: r, sc, mouth, bar, gy };
      }
      if (b && b.won) {
        self.hadActiveBoss = false;
        const n = 28, arr = new Float32Array(n * 3), vel = [];
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2, rad = 0.12 + hash(i) * 0.28;
          arr[i * 3] = bx + Math.cos(a) * rad; arr[i * 3 + 1] = gy + 0.3 + hash(i + 4) * 0.6; arr[i * 3 + 2] = bz + Math.sin(a) * rad;
          vel.push({ vx: Math.cos(a) * (0.3 + hash(i + 9) * 0.4), vy: 0.6 + hash(i + 12) * 0.7, vz: Math.sin(a) * 0.3 });
        }
        const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.BufferAttribute(arr, 3)); xres.push(geo);
        const mat = new T3.PointsMaterial({ color: col(mix(P.warn, W.accent, 0.35)), size: 0.18, map: dotTex, transparent: true, opacity: 0.95, depthWrite: false, blending: T3.AdditiveBlending });
        xres.push(mat);
        const pts = new T3.Points(geo, mat); world.add(pts);
        // Trophée laissé par le boss vaincu
        const tro = outlined(G.octa, M(mix(P.warn, GOLD, 0.5), { glow: 0.5 }), outMat, bx, gy + 0.35, bz, 0.13, 0.2, 0.13, 0.08);
        glows.push({ x: bx, y: gy + 0.35, z: bz, c: P.warn, s: 0.9 });
        anims.push((t) => { tro.rotation.y = t * 1.3; tro.position.y = gy + 0.35 + Math.sin(t * 2) * 0.05; });
        return { kind: 'burst', pts, arr, vel, mat, age: 0, maxAge: 2.2 };
      }
      return null;
    }
    function stepBoss(t, dt) {
      if (!bossObj) return;
      if (bossObj.kind === 'active') {
        const b = bossObj, r = b.ratio, wob = r < 0.35 ? Math.sin(t * 18) * 0.035 : 0;
        const c = self.cine ? LV.bossCine(self.cine.t) : null;
        b.rig.position.y = Math.sin(t * 2.1) * 0.06 * (0.4 + 0.6 * r);
        b.rig.position.x = wob + (c ? c.shake * 2 : 0);
        const breath = 1 + Math.sin(t * 2.1) * 0.03;
        b.rig.scale.set(breath, 2 - breath, breath);
        b.mouth.scale.y = 0.04 * b.sc * (1 + Math.max(0, Math.sin(t * 1.3)) * 1.5);
        b.shards.forEach((sh, i) => {
          const a = t * (1.2 + (1 - r)) + (i / b.shards.length) * Math.PI * 2, rad = 0.66 * b.sc;
          sh.position.set(Math.cos(a) * rad, 0.66 * b.sc + Math.sin(t * 3 + i) * 0.07, Math.sin(a) * rad);
          sh.rotation.y = a;
        });
        if (b.bar) b.bar.quaternion.copy(camera.quaternion);
      } else if (bossObj.kind === 'burst') {
        bossObj.age += dt;
        if (bossObj.age >= bossObj.maxAge) { bossObj.pts.visible = false; return; }
        const k = 1 - bossObj.age / bossObj.maxAge;
        for (let i = 0; i < bossObj.vel.length; i++) {
          const v = bossObj.vel[i], j = i * 3;
          bossObj.arr[j] += v.vx * dt; bossObj.arr[j + 1] += v.vy * dt; bossObj.arr[j + 2] += v.vz * dt;
        }
        bossObj.mat.opacity = k * 0.95;
        bossObj.pts.geometry.attributes.position.needsUpdate = true;
      }
    }

    /* ---- Décor équipé (equipped.deco), posé près du départ ---- */
    function buildDeco(m, P, W, rawDeco, outMat) {
      const dc = normDeco(rawDeco);
      if (!dc) return;
      const dx = -3.05, dz = 0.2, gy = groundY(m, dx, dz);
      const g = new T3.Group(); g.position.set(dx, gy, dz); world.add(g);
      outlined(G.cyl8, M(W.rock), outMat, 0, 0.06, 0, 0.18, 0.12, 0.18, 0.06, g);
      if (dc.model === 'lantern') {
        mesh(G.cyl, M([112, 78, 54]), 0, 0.26, 0, 0.035, 0.28, 0.035, g);
        outlined(G.box, M(P.warn, { basic: 1 }), outMat, 0, 0.44, 0, 0.15, 0.16, 0.15, 0.07, g);
        mesh(G.cone4, M(W.accent), 0, 0.57, 0, 0.17, 0.12, 0.17, g).rotation.y = Math.PI / 4;
        glows.push({ x: dx, y: gy + 0.44, z: dz, c: P.warn, s: 0.8 });
      } else if (dc.model === 'fountain') {
        outlined(G.cylT, M(mix(W.rock, WHITE, 0.25)), outMat, 0, 0.18, 0, 0.26, 0.14, 0.26, 0.06, g);
        mesh(G.circle, M(W.water, { glow: 0.2 }), 0, 0.255, 0, 0.22, 0.22, 1, g).rotation.x = -Math.PI / 2;
      } else if (dc.model === 'bonsai') {
        outlined(G.cylT, M([168, 92, 66]), outMat, 0, 0.16, 0, 0.14, 0.1, 0.14, 0.06, g);
        mesh(G.cyl, M([104, 72, 52]), 0, 0.28, 0, 0.03, 0.18, 0.03, g);
        outlined(G.ico1, M(W.foliage), outMat, 0.02, 0.41, 0, 0.17, 0.13, 0.17, 0.07, g);
      } else if (dc.model === 'astrolabe') {
        const sp = outlined(G.sphere, M(W.accent, { glow: 0.25 }), outMat, 0, 0.34, 0, 0.1, 0.1, 0.1, 0.07, g);
        const rg = mesh(G.ring, M(P.warn, { basic: 1 }), 0, 0.34, 0, 0.18, 0.18, 1, g);
        anims.push((t) => { rg.rotation.y = t * 1.4; rg.rotation.x = 0.7 + Math.sin(t) * 0.3; sp.rotation.y = -t; });
      } else if (dc.model === 'banner') {
        mesh(G.cyl, M(P.warn), 0, 0.36, 0, 0.025, 0.56, 0.025, g);
        const fl = outlined(G.box, M(W.accent, { side: 1 }), outMat, 0.14, 0.52, 0, 0.26, 0.18, 0.02, 0.06, g);
        anims.push((t) => { fl.rotation.y = Math.sin(t * 3.2) * 0.25; });
      } else {
        const gem = outlined(G.octa, M(W.accent, { glow: 0.38 }), outMat, 0, 0.34, 0, 0.12, 0.2, 0.12, 0.07, g);
        glows.push({ x: dx, y: gy + 0.34, z: dz, c: W.accent, s: 0.7 });
        anims.push((t) => { gem.rotation.y = t * 1.2; gem.position.y = 0.34 + Math.sin(t * 2.2) * 0.04; });
      }
    }

    function skyColors(P, W, L) {
      let top = W.skyTop, bot = W.skyBot, tint = W.skyTint, fogC = W.fogColor;
      if (L.tod === 'dawn') { top = mix(top, [56, 62, 132], 0.45); bot = mix(bot, [255, 178, 136], 0.55); fogC = mix(fogC, [248, 186, 148], 0.45); }
      else if (L.tod === 'dusk') { top = mix(top, [58, 38, 104], 0.55); bot = mix(bot, [246, 128, 96], 0.58); fogC = mix(fogC, [232, 136, 108], 0.48); }
      else if (L.tod === 'night' && !L.space) { top = mix(top, [10, 16, 42], 0.82); bot = mix(bot, [26, 38, 82], 0.76); tint = [120, 152, 224]; fogC = mix(fogC, [22, 32, 68], 0.76); }
      if (L.veil) { const g = mix(P.muted, bot, 0.5); top = mix(top, g, L.veil * 0.65); bot = mix(bot, g, L.veil * 0.55); fogC = mix(fogC, g, L.veil * 0.6); }
      if (L.golden && !L.night) { bot = mix(bot, P.warn, 0.24); tint = mix(tint, P.warn, 0.45); fogC = mix(fogC, P.warn, 0.18); }
      return { top, mid: mix(top, bot, 0.52), bot, tint, fogC };
    }
    function skyTexture(S, L) {
      const c = doc.createElement('canvas'); c.width = 32; c.height = 256; const g = c.getContext('2d');
      const css = (a, al) => al == null ? 'rgb(' + a.map(Math.round).join(',') + ')' : 'rgba(' + a.map(Math.round).join(',') + ',' + al + ')';
      const gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, css(S.top));
      gr.addColorStop(0.46, css(S.mid));
      gr.addColorStop(0.76, css(mix(S.bot, S.tint, 0.25)));
      gr.addColorStop(1, css(S.bot));
      g.fillStyle = gr; g.fillRect(0, 0, 32, 256);
      // Touche de lumière peinte sur l'horizon du côté de l'astre
      const gx = 4 + clamp(L.p, 0, 1) * 24, rg = g.createRadialGradient(gx, 184, 1, gx, 184, 24);
      rg.addColorStop(0, css(S.tint, L.night ? 0.22 : 0.42));
      rg.addColorStop(1, css(S.tint, 0));
      g.fillStyle = rg; g.fillRect(0, 96, 32, 160);
      return new T3.CanvasTexture(c);
    }

    function buildSky(m, st, P, W, L) {
      const S = skyColors(P, W, L);
      if (skyTex) skyTex.dispose();
      skyTex = skyTexture(S, L); scene.background = skyTex;
      const fogNear = L.veil ? Math.min(L.fogNear, W.fogNear) : W.fogNear;
      const fogFar = L.veil ? Math.min(L.fogFar, W.fogFar) : W.fogFar;
      scene.fog = new T3.Fog(col(S.fogC), fogNear, fogFar);
      hemi.color = col(mix(S.top, WHITE, 0.58)); hemi.groundColor = col(mix(W.ground, NIGHT, L.night ? 0.55 : 0.22)); hemi.intensity = L.ambient * 0.62; // bandes cartoon nettes sans saturer les tons clairs
      const warm = L.body === 'sun' ? (L.tod === 'day' ? mix(WHITE, [255, 224, 158], L.golden ? 0.5 : 0.24) : mix([255, 196, 118], W.accent, 0.28)) : [172, 198, 255];
      sun.color = col(warm); sun.intensity = L.key * 0.74;
      sun.position.set(L.dir[0] * 10, Math.max(2.8, L.dir[1] * 10 + 3.2), 6.2); sun.target.position.set(0, 0.4, 0);
      // Lumière de contour opposée pour détacher les silhouettes cartoon
      rim.color = col(L.night ? mix(W.accent, [140, 210, 255], 0.5) : mix(S.tint, WHITE, 0.45));
      rim.intensity = L.rim * 0.7;
      rim.position.set(-L.dir[0] * 7, 4.2, -7.5); rim.target.position.set(0, 0.6, 0);

      const d = new T3.Vector3(L.dir[0], L.dir[1], L.dir[2]).normalize().multiplyScalar(60);
      if (!(m === 'space' && L.body === 'moon')) {
        const bc = L.body === 'sun' ? mix([255, 226, 142], WHITE, L.tod === 'day' ? 0.38 : 0.08) : mix(WHITE, [220, 232, 255], 0.3);
        mesh(G.sphere, M(bc, { basic: 1, nofog: 1, opacity: L.veil ? 1 - L.veil * 0.7 : 1 }), d.x, d.y + 3, d.z, L.body === 'sun' ? 2.3 : 1.65);
        const halo = new T3.Sprite(new T3.SpriteMaterial({ map: dotTex, color: col(bc), transparent: true, opacity: (L.golden ? 0.78 : 0.48) * (1 - L.veil * 0.6), depthWrite: false, fog: false }));
        halo.position.set(d.x, d.y + 3, d.z); halo.scale.setScalar(L.golden ? 23 : 15); world.add(halo); xres.push(halo.material);
      }
      if (L.night || L.tod !== 'day') {
        const n = m === 'space' ? decor3d('space', st.stage).stars : L.tod === 'night' ? 120 : 40, arr = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          const a = hash(i + 1) * Math.PI * 1.1 - 0.05, e = 0.05 + hash(i + 2) * 0.9, r = 70;
          arr[i * 3] = -Math.cos(a) * r * Math.cos(e); arr[i * 3 + 1] = Math.sin(e) * r * 0.7 + 2; arr[i * 3 + 2] = -Math.sin(a) * r * Math.cos(e) - 10;
        }
        const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.BufferAttribute(arr, 3)); xres.push(geo);
        const mat = new T3.PointsMaterial({ color: col(P.star), size: 2.3, sizeAttenuation: false, transparent: true, opacity: L.veil ? 0.4 : 0.92, depthWrite: false, fog: false, map: dotTex });
        xres.push(mat); world.add(new T3.Points(geo, mat));
      }
      clouds = null;
      const nClouds = m === 'space' ? 0 : Math.max(W.clouds, st.wx && st.wx.kind === 'overcast' ? 4 : 0);
      if (nClouds > 0) {
        const list = [], base = [];
        for (let i = 0; i < nClouds; i++) {
          const cx = -9.5 + hash(i + 50) * 19, cy = 3.25 + hash(i + 51) * 1.55, cz = -7.2 - hash(i + 52) * 4.2, s = 0.55 + hash(i + 53) * 0.5;
          for (const [ox, oy, sx] of [[0, 0.06, 1.05], [-0.72, -0.12, 0.74], [0.76, -0.08, 0.82], [0.22, -0.16, 0.68]]) {
            base.push({ i, ox: ox * s * 1.38, y: cy + oy * s, z: cz, sx: sx * s, cx });
            list.push({ x: cx + ox * s * 1.38, y: cy + oy * s, z: cz, sx: sx * s * 1.25, sy: sx * s * 0.58 });
          }
        }
        const cc = L.night ? mix(S.top, [160, 180, 230], 0.35) : mix(S.bot, WHITE, 0.74);
        const im = instanced(G.ico2, M(cc, { opacity: st.wx && st.wx.kind === 'overcast' ? 0.9 : 0.82, nofog: 1 }), list);
        clouds = { im, base };
      }
    }
    function stepClouds(t) {
      if (!clouds) return;
      clouds.base.forEach((b, k) => {
        const span = 23, x = ((b.cx + 11.5 + t * (0.14 + b.i * 0.03)) % span + span) % span - 11.5 + b.ox;
        dummy.position.set(x, b.y, b.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(b.sx * 1.25, b.sx * 0.58, b.sx * 1.15); dummy.updateMatrix();
        clouds.im.setMatrixAt(k, dummy.matrix);
      });
      clouds.im.instanceMatrix.needsUpdate = true;
    }

    function buildParticles(st, P, W, L) {
      if (particles && particles.mat) particles.mat.dispose();
      if (fxGroup) { scene.remove(fxGroup); disposeTree(fxGroup); }
      fxGroup = new T3.Group(); scene.add(fxGroup); particles = null;
      const fx = st.fx || {};
      let kind = fx.particles;
      const n = particles3d(kind, fx.intensity, self.W, self.perf.level);
      if (!n) return;
      if (kind === 'petals' && L.night) kind = 'fireflies';
      const pos = new Float32Array(n * 3), vel = [];
      const conf = {
        bubbles: { c: mix(W.accent, WHITE, 0.55), s: 0.13, o: 0.58, add: false },
        sparks: { c: mix(P.warn, W.accent, 0.3), s: 0.075, o: 0.95, add: true },
        dust: { c: mix(W.rock, P.warn, 0.35), s: 0.065, o: 0.62, add: false },
        stars: { c: mix(WHITE, P.warn, 0.2), s: 0.12, o: 0.95, add: true },
        petals: { c: mix([248, 168, 198], W.accent, 0.2), s: 0.11, o: 0.92, add: false },
        fireflies: { c: mix(P.warn, W.foliage, 0.4), s: 0.095, o: 0.95, add: true }
      }[kind];
      if (!conf) return;
      const reset = (i, first) => {
        const x = -5 + Math.random() * 10, z = -3 + Math.random() * 5;
        const y = kind === 'petals' ? 3.2 + Math.random() * (first ? -3 : 0.6) : kind === 'stars' ? 1.4 + Math.random() * 2.4 : kind === 'dust' || kind === 'fireflies' ? 0.1 + Math.random() * 1.4 : (first ? Math.random() * 3 : -0.1);
        pos[i * 3] = x; pos[i * 3 + 1] = y + groundY(st.metaphor, x, z) * (kind === 'stars' ? 0 : 1); pos[i * 3 + 2] = z;
        vel[i] = { vx: kind === 'dust' ? 0.18 + Math.random() * 0.22 : (Math.random() - 0.5) * 0.12, vy: kind === 'bubbles' ? 0.25 + Math.random() * 0.25 : kind === 'sparks' ? 0.5 + Math.random() * 0.5 : kind === 'petals' ? -(0.2 + Math.random() * 0.2) : 0, ph: Math.random() * 6, y0: pos[i * 3 + 1] };
      };
      for (let i = 0; i < n; i++) reset(i, true);
      const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.BufferAttribute(pos, 3));
      const mat = new T3.PointsMaterial({ color: col(conf.c), size: conf.s, map: dotTex, transparent: true, opacity: conf.o, depthWrite: false, blending: conf.add ? T3.AdditiveBlending : T3.NormalBlending });
      const pts = new T3.Points(geo, mat); fxGroup.add(pts);
      particles = { pts, pos, vel, n, kind, reset, mat, o: conf.o };
    }
    function stepParticles(t, dt) {
      const p = particles; if (!p) return;
      for (let i = 0; i < p.n; i++) {
        const v = p.vel[i], j = i * 3;
        if (p.kind === 'stars') continue;
        if (p.kind === 'fireflies') { p.pos[j] += Math.sin(t * 0.7 + v.ph) * dt * 0.3; p.pos[j + 1] = v.y0 + Math.sin(t * 1.3 + v.ph) * 0.2; continue; }
        p.pos[j] += (v.vx + (p.kind === 'petals' || p.kind === 'bubbles' ? Math.sin(t * 1.5 + v.ph) * 0.16 : 0)) * dt;
        p.pos[j + 1] += v.vy * dt;
        if (p.pos[j + 1] > 4.2 || p.pos[j + 1] < -0.6 || p.pos[j] > 5.5) p.reset(i, false);
      }
      if (p.kind === 'stars' || p.kind === 'fireflies') p.mat.opacity = p.o * (0.65 + 0.35 * Math.sin(t * 2.3));
      else p.pts.geometry.attributes.position.needsUpdate = true;
      if (p.kind === 'fireflies') p.pts.geometry.attributes.position.needsUpdate = true;
    }

    /* ---- Construction / libération ---- */
    function disposeTree(g) {
      const shared = Object.values(G);
      g.traverse((obj) => {
        if (obj.isInstancedMesh) obj.dispose(); // libère les tampons d'instances (matrices, couleurs)
        if (obj.geometry && !obj.isSprite && !shared.includes(obj.geometry)) obj.geometry.dispose();
      });
    }
    function disposeWorld() {
      if (world) { scene.remove(world); disposeTree(world); }
      mats.forEach((m) => m.dispose()); mats = new Map();
      xres.forEach((r) => { if (r && r !== dotTex && r !== toonTex && r.dispose) r.dispose(); }); xres = [];
      world = null; hero = null; companion = null; bossObj = null; grass = null; clouds = null; anims = []; lv = null; glows = [];
    }
    function palOf(st) { const c = st && st.colors; return c && c.top ? Object.assign({}, DEF_P, c) : DEF_P; }

    function build(st) {
      const m = METAPHORS.includes(st.metaphor) ? st.metaphor : 'classic';
      const P = palOf(st), L = lightOf(st.hour, st.wx, m), d = decor3d(m, st.stage), W = worldRecipe(st.world, m, st.rank, P);
      if (self.worldId && self.worldId !== W.id) self.trans = { active: true, t: 0, k: 0 };
      self.worldId = W.id; self.world = W; self.golden = L.golden; self.decor = d;
      disposeWorld();
      world = new T3.Group(); scene.add(world);
      const outMat = outlineMatOf(W, L), C = paletteScene(P, W, L), sur = LV.surroundOf(m, W.biome), lay = LV.layout(st.total, st.done);
      outMat0 = outMat; self.surround = sur;
      pathPts = []; for (let k = 0; k <= 48; k++) pathPts.push(LV.pathAt(k / 48));
      buildSky(m, st, P, W, L);
      // Chaque partie est protégée : un décor partiel vaut mieux qu'une scène vide
      const safe = (f) => { try { f(); } catch (e) { if (root.console && o.debug) root.console.error(e); } };
      safe(() => buildIsland(m, W, C, L, outMat, sur));
      safe(() => buildSea(sur, W, C, L, P));
      safe(() => buildBackdrop(m, d, P, W, C, L, outMat));
      safe(() => LANDMARK[m](d, P, W, C, outMat));
      safe(() => buildProps(m, d, P, W, C, L, outMat));
      safe(() => buildGrass(m, W, L));
      safe(() => buildLevel(m, st, P, W, C, L, outMat, lay));
      if (lv) {
        safe(() => { lv.chest = buildChest(lay.chest, LV.chestState(st.chest), P, W, outMat); });
        safe(() => buildFx(P, W));
      }
      hero = buildHero(m, P, W, st.hero, st.rank, st.outfit, outMat);
      companion = buildCompanion(m, P, W, st.companion, outMat);
      safe(() => { bossObj = buildBoss(m, P, W, st.boss, outMat, lay.boss); });
      safe(() => buildDeco(m, P, W, st.deco, outMat));
      flushGlows();
      // Fusion des pièces immobiles (personnages, coffre, décor) : bien moins d'appels de dessin
      safe(() => {
        if (hero) { hero.eyes.forEach((g) => bake(g)); hero.legs.forEach((g) => bake(g)); hero.arms.forEach((g) => bake(g)); bake(hero.head, hero.eyes.concat([hero.mouth])); bake(hero.body, [hero.torso, hero.head, hero.cape, hero.jet].concat(hero.legs, hero.arms).filter(Boolean)); }
        if (companion) bake(companion.body, [companion.wingL, companion.wingR, companion.tail, companion.halo].filter(Boolean));
        if (bossObj && bossObj.kind === 'active') bake(bossObj.rig, [bossObj.mouth].concat(bossObj.shards));
        if (lv && lv.chest) { bake(lv.chest.lid); bake(lv.chest.g, [lv.chest.lid]); }
        const skip = [hero && hero.root, companion && companion.root, bossObj && bossObj.root, bossObj && bossObj.bar, lv && lv.chest && lv.chest.g].filter(Boolean);
        const dyn = dynamicOf(world).concat(skip, lv ? lv.gems.concat([lv.ring, lv.core, lv.next]) : []);
        bake(world, dyn);
      });
      buildParticles(st, P, W, L);
      self.fxKey = fxKeyOf(st);
      if (self.trans.active) world.position.y = -0.18;
    }

    const fxKeyOf = (st) => [st.fx && st.fx.particles, st.fx && st.fx.intensity, self.perf.level, Math.round(self.W / 100), timeOfDay(st.hour) === 'night', st.world && st.world.id].join('|');
    function keyOf(st) {
      const P = palOf(st), w = st.wx || {}, comp = normCompanion(st.companion, st.metaphor), bs = normBoss(st.boss), dc = normDeco(st.deco);
      return [
        st.metaphor, st.world && st.world.id, Math.round(normStage(st.stage) * 20), st.slots, st.lit, st.streakLit, st.done, st.total,
        JSON.stringify(st.hero || null), st.outfit || '',
        comp ? comp.archetype + ':' + comp.stage : '',
        bs ? (bs.won ? 'won' : bs.hp + ':' + bs.max) : '',
        dc ? dc.id : '', LV.chestState(st.chest),
        w.kind, w.clouds, w.veil, timeOfDay(st.hour), Math.round(celestial(st.hour).p * 20),
        [P.top, P.bot, P.ground, P.accent, P.body].map((c) => c.map(Math.round).join(',')).join(';')
      ].join('|');
    }

    /* ---- Taille, caméra, boucle ---- */
    function size() {
      const w = Math.max(160, Math.round(el.clientWidth || 320)), h = w < 420 ? 220 : 244;
      const pr = pixelRatioFor(self.perf.level, root.devicePixelRatio || 1);
      if (w === self.W && h === self.H && pr === self.pr) return;
      self.W = w; self.H = h; self.pr = pr;
      renderer.setPixelRatio(pr); renderer.setSize(w, h, false); canvas.style.height = h + 'px';
      const fit = levelCamera(w / h); camera.aspect = w / h; camera.fov = fit.fov; self.fit = fit; camera.updateProjectionMatrix();
    }
    const look = new T3.Vector3();
    function placeCamera(dt0) {
      const dt = dt0 == null ? 1 : dt0, fit = self.fit || levelCamera(16 / 9), hp = self.heroPos || { x: -3.35, y: 0, z: 0.95 };
      self.px += (self.tx - self.px) * 0.06; self.py += (self.ty - self.py) * 0.06;
      const s = cameraSway(self.t, self.px, self.py);
      // Poursuite légère du héros : la pose garde tout le niveau dans le cadre (levelFits)
      const kk = Math.min(1, dt * 2.2);
      self.cx = self.cx == null ? hp.x : self.cx + (hp.x - self.cx) * kk;
      const pose = levelPose(fit, self.cx, self.px), sw = 0.25;
      let px = pose.pos[0] + (s.x - self.px * 0.6) * sw, py = pose.pos[1] + s.y * sw, pz = pose.pos[2] + s.z * sw;
      let lx = pose.look[0], ly = pose.look[1], lz = pose.look[2];
      if (self.orbit) {
        const k = clamp(self.orbit.t / LV.ORBIT_DUR, 0, 1), O = LV.orbitCam(k, { x: hp.x, y: hp.y + 0.55, z: hp.z }, { x: px, y: py, z: pz });
        px = O.x; py = O.y; pz = O.z;
        lx += (hp.x - lx) * O.w; ly += (hp.y + 0.55 - ly) * O.w; lz += (hp.z - lz) * O.w;
      }
      if (self.cine && lv && lv.lay) {
        const c = LV.bossCine(self.cine.t), b = lv.lay.boss, f = c.focus;
        lx += (b.x - lx) * f; ly += (b.y + 0.6 - ly) * f; lz += (b.z - lz) * f;
        px += (b.x + 0.4 - px) * f * 0.55; py += (b.y + 1.5 - py) * f * 0.35; pz += (b.z + 3.2 - pz) * f * 0.45;
        px += c.shake; py += c.shake * 0.6;
      }
      const tk = self.trans.active ? 1 - self.trans.k : 0;
      camera.position.set(px - tk * 0.35, py + tk * 0.18, pz + tk * 0.45);
      look.set(lx, ly, lz); camera.lookAt(look);
      if (world) world.position.y = -tk * 0.16;
    }
    function render(dt) { placeCamera(dt); renderer.render(scene, camera); }
    const isStill = () => { if (o.still) return true; const A = LS.app; if (A && typeof A.reducedMotion === 'function') { try { return !!A.reducedMotion(); } catch (e) { return false; } } return false; };
    const running = () => self.alive && !self.lost && self.visible && !(doc.hidden);

    // Avance de saut en saut ; à chaque atterrissage : poussière, nœud qui s'allume, pièces qui jaillissent.
    function stepHop(dt) {
      const hp = self.hop; if (!hp) return;
      hp.t += dt;
      const [a, b] = hp.plan[hp.k], J = LV.jumpAt(pointOf(a), pointOf(b), hp.t);
      if (J.landed && !hp.fx) {
        hp.fx = true; self.heroIdx = b;
        const p = pointOf(b); spawnDust(p);
        if (b > a) { self.litAt[b] = self.t; spawnCoins(p, p.kind === 'goal' ? 16 : 8, b * 7 + Math.round(self.t)); }
      }
      if (J.phase === 'done') {
        hp.k++; hp.t = 0; hp.fx = false;
        if (hp.k >= hp.plan.length) {
          self.hop = null; self.idleSince = self.t;
          const goal = lv && self.heroIdx >= lv.lay.points.length - 1 && self.heroIdx > 0, fwd = hp.plan[hp.plan.length - 1][1] > hp.plan[0][0];
          if (fwd) { self.poseName = goal ? 'victory' : 'cheer'; self.poseT = self.t; }
        }
      }
    }
    function advance(i) {
      const n = lv ? lv.lay.points.length - 1 : LV.nodeCount(self.st && self.st.total) + 1, to = clamp(Math.floor(+i || 0), 0, n);
      self.cheerAt = 0;
      if (isStill()) { self.hop = null; self.heroIdx = to; if (self.alive && !self.lost) { try { stepAll(self.t, 0); render(0); } catch (e) { fail(); } } return; }
      if (self.hop) {
        const hp = self.hop, cur = hp.plan[hp.k][1];
        hp.plan = hp.plan.slice(0, hp.k + 1).concat(LV.hopPlan(cur, to));
      } else {
        const plan = LV.hopPlan(self.heroIdx || 0, to);
        if (plan.length) { self.hop = { plan, k: 0, t: 0, fx: false }; self.poseName = 'idle'; }
      }
      start();
    }
    function stepAll(t, dt) {
      if (self.trans.active) self.trans = transitionStep(self.trans, dt, false);
      if (self.cheerAt && t >= self.cheerAt) { self.cheerAt = 0; if (!self.hop) { self.poseName = 'cheer'; self.poseT = t; } }
      if (self.orbit) { self.orbit.t += dt; if (self.orbit.t >= LV.ORBIT_DUR) self.orbit = null; }
      if (self.cine) {
        const before = LV.bossCine(self.cine.t).burst;
        self.cine.t += dt;
        const c = LV.bossCine(self.cine.t);
        if (c.burst && !before && self.st) { build(self.st); self.key = keyOf(self.st); if (lv && lv.lay) spawnCoins(lv.lay.boss, 14, 99); }
        if (c.done) self.cine = null;
      }
      stepHop(dt);
      for (let i = 0; i < anims.length; i++) anims[i](t, dt);
      stepWind(t); stepHero(t, dt); stepCompanion(t, dt); stepBoss(t, dt); stepClouds(t); stepParticles(t, dt);
      stepLevel(t, dt); stepChest(t); stepFx(t, dt);
    }
    function frame(now) {
      self.raf = 0;
      if (!running()) { self.last = 0; return; }
      if (!el.isConnected) { api.destroy(); return; }
      const cont = !!self.last, ms = cont ? now - self.last : 16; self.last = now;
      self.perf = perfStep(self.perf, ms, cont);
      if (ms < (cont ? LONG_PAUSE_MS : PAUSE_MS)) { self.frameMs = self.frameMs * 0.9 + ms * 0.1; self.frames++; }
      if (self.perf.changed) {
        size();
        if (self.st) build(self.st);
      }
      const dt = Math.min(0.05, ms / 1000); self.t += dt;
      if (self.t > self.refreshAt) { self.refreshAt = self.t + 30; if (typeof o.refresh === 'function') { try { api.update(o.refresh()); } catch (e) { /* heure suivante */ } } }
      stepAll(self.t, dt);
      try { render(dt); } catch (e) { fail(); return; }
      if (isStill()) return; // animations réduites : image fixe
      self.raf = root.requestAnimationFrame(frame);
    }
    // opts.manual : pas de boucle automatique (captures image par image via bench) ; opts.still : image fixe.
    function start() {
      if (self.raf || !running() || o.manual) return;
      if (isStill()) { try { stepAll(self.t, 0); render(1); } catch (e) { fail(); } return; }
      self.last = 0; self.raf = root.requestAnimationFrame(frame);
    }
    function stop() { if (self.raf) root.cancelAnimationFrame(self.raf); self.raf = 0; }

    // Parallaxe au doigt ou à la souris (touch-action: pan-y laisse le défilement vertical de la page libre)
    const onMove = (e) => { const r = el.getBoundingClientRect(); if (!r.width) return; self.tx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1); self.ty = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1); };
    const onLeave = () => { self.tx = 0; self.ty = 0; };
    const onVis = () => { if (doc.hidden) stop(); else start(); };
    function cleanup(force) {
      self.alive = false; stop();
      if (self.ro) self.ro.disconnect(); if (self.io) self.io.disconnect();
      el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerdown', onMove); el.removeEventListener('pointerleave', onLeave); el.removeEventListener('pointercancel', onLeave); el.removeEventListener('pointerup', onLeave);
      doc.removeEventListener('visibilitychange', onVis);
      canvas.removeEventListener('webglcontextlost', onLost, false);
      try {
        disposeWorld();
        if (particles && particles.mat) particles.mat.dispose(); particles = null;
        if (fxGroup) { disposeTree(fxGroup); scene.remove(fxGroup); fxGroup = null; }
        Object.values(G).forEach((g) => g.dispose());
        dotTex.dispose(); toonTex.dispose(); if (skyTex) skyTex.dispose();
        renderer.dispose(); if (force) renderer.forceContextLoss();
      } catch (e) { /* déjà libéré */ }
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      if (current === self) current = null;
    }
    function fail() { if (!self.alive) return; self.lost = true; cleanup(false); if (typeof o.onLost === 'function') root.setTimeout(() => o.onLost(), 0); }
    function onLost(e) { if (e && e.preventDefault) e.preventDefault(); fail(); }
    canvas.addEventListener('webglcontextlost', onLost, false);
    el.addEventListener('pointermove', onMove, { passive: true }); el.addEventListener('pointerdown', onMove, { passive: true });
    el.addEventListener('pointerleave', onLeave); el.addEventListener('pointercancel', onLeave); el.addEventListener('pointerup', onLeave);
    doc.addEventListener('visibilitychange', onVis);
    if (root.ResizeObserver) {
      self.ro = new root.ResizeObserver(() => {
        if (!self.alive) return;
        size();
        if (self.st && fxKeyOf(self.st) !== self.fxKey) {
          const m = METAPHORS.includes(self.st.metaphor) ? self.st.metaphor : 'classic', P = palOf(self.st);
          buildParticles(self.st, P, worldRecipe(self.st.world, m, self.st.rank, P), lightOf(self.st.hour, self.st.wx, m));
          self.fxKey = fxKeyOf(self.st);
        }
        if (!self.raf) { try { render(); } catch (e) { fail(); } }
      });
      self.ro.observe(el);
    }
    if (root.IntersectionObserver) { self.io = new root.IntersectionObserver((es) => { self.visible = es.some((x) => x.isIntersecting); if (self.visible) start(); else stop(); }); self.io.observe(el); }

    const api = {
      update(st) {
        if (!self.alive || !st) return;
        // Héros : saute vers le nouveau nœud quand une mission est cochée ; se place directement sinon
        const hs = LV.heroState(st.done, st.total);
        const bs = normBoss(st.boss);
        if (bs && bs.won && self.hadActiveBoss && !self.cine && !isStill()) { self.cine = { t: 0 }; self.hadActiveBoss = false; }
        const k = keyOf(st);
        const layoutChanged = self.nodesN !== hs.nodes;
        self.st = st;
        if (k !== self.key) { self.key = k; if (layoutChanged || self.heroIdx == null) { self.hop = null; self.heroIdx = hs.index; } build(st); }
        else if (fxKeyOf(st) !== self.fxKey) {
          const m = METAPHORS.includes(st.metaphor) ? st.metaphor : 'classic', P = palOf(st);
          buildParticles(st, P, worldRecipe(st.world, m, st.rank, P), lightOf(st.hour, st.wx, m));
          self.fxKey = fxKeyOf(st);
        }
        if (!layoutChanged && self.targetIdx != null && hs.index !== self.targetIdx) advance(hs.index);
        self.nodesN = hs.nodes; self.targetIdx = hs.index;
        if (!self.raf) { try { stepAll(self.t, 0); render(); } catch (e) { fail(); return; } }
        start();
      },
      pose(name) {
        if (!self.alive) return;
        if (name === 'idle' || name === 'walk') { self.poseName = name; self.idleSince = self.t; start(); return; }
        if (!POSE_MS[name]) return;
        self.poseName = name; self.poseT = self.t; start();
      },
      advance(i) { if (self.alive) advance(i); },
      // kind : 'habit' (joie, ou saut si une mission vient d'être cochée), 'level' (rayon + caméra qui tourne), 'boss' (cinématique)
      celebrate(kind) {
        if (!self.alive || isStill()) return;
        if (kind === 'level') { self.orbit = { t: 0 }; self.poseName = 'victory'; self.poseT = self.t; }
        else if (kind === 'boss') { if (!self.cine) self.cine = { t: 0 }; }
        else if (!self.hop) self.cheerAt = self.t + 0.25;
        start();
      },
      destroy() { if (self.alive) cleanup(true); },
      bench(n) {
        if (!self.alive) return null;
        const gl = renderer.getContext(), k = Math.max(1, Math.min(240, +n || 60)), t0 = root.performance.now();
        for (let i = 0; i < k; i++) { self.t += 1 / 60; stepAll(self.t, 1 / 60); render(1 / 60); }
        gl.finish(); const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return Math.round(((root.performance.now() - t0) / k) * 100) / 100;
      },
      stats() {
        let objects = 0; scene.traverse((x) => { if (x.isMesh || x.isPoints || x.isSprite) objects++; });
        return {
          objects, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
          quality: QUALITY[self.perf.level].name, pixelRatio: self.pr,
          frameMs: Math.round(self.frameMs * 10) / 10, fps: Math.round(1000 / Math.max(1, self.frameMs)), frames: self.frames,
          worldId: self.worldId, worldName: self.world && self.world.name, transitioning: self.trans.active,
          hasCompanion: !!companion, bossState: bossObj ? bossObj.kind : 'none',
          level: { nodes: self.nodesN, heroIndex: self.heroIdx, target: self.targetIdx, hopping: !!self.hop, surround: self.surround, chest: lv && lv.chest ? lv.chest.state : 'none', orbit: !!self.orbit, cinematic: !!self.cine },
          decor: self.decor, alive: self.alive, running: !!self.raf, visible: self.visible, still: isStill()
        };
      }
    };
    self.api = api; current = self;
    size(); placeCamera();
    api.update(state);
    return api;
  }

  LS.Scene3D = { supported, mount, logic, stats: () => (current && current.api ? current.api.stats() : null), bench: (n) => (current && current.api ? current.api.bench(n) : null) };
})(typeof window !== 'undefined' ? window : globalThis);
