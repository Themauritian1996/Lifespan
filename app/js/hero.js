/* Lifespan — héros personnalisable : partie pure et dessin (LS.Hero). Voir docs/CONTRATS-UNIVERS-VIVANTS.md.
   Aucune lecture du DOM ni du stockage : testable sous Node. Le dessin se fait dans un repère de 100 unités
   (pieds en 0, sommet de la tête vers -100), mis à l'échelle de la hauteur demandée. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  const own = (o, k) => o != null && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
  const isHex = (s) => typeof s === 'string' && s.length === 7 && /^#[0-9a-fA-F]{6}$/.test(s);
  const num = (x, d) => (typeof x === 'number' && isFinite(x) ? x : d);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  const METAPHORS = ['classic', 'tower', 'trail', 'space', 'garden'];
  const BODIES = ['a', 'b', 'c'];
  const HAIRS = ['none', 'short', 'long', 'curly', 'bun', 'braid'];
  const GENDERS = ['f', 'm', 'x'];
  const SKINS = ['#f7dcc8', '#ebc29f', '#d29a6e', '#b0744b', '#8a5634', '#5e3b25'];
  // Accessoires : on récompense l'effort (rang atteint grâce aux habitudes), jamais une valeur de santé.
  const GEAR = {
    classic: [{ id: 'notebook', name: 'Carnet', rank: 0 }, { id: 'microscope', name: 'Microscope', rank: 2 }, { id: 'medal', name: 'Médaille', rank: 4 }, { id: 'laurel', name: 'Couronne de laurier', rank: 6 }],
    tower: [{ id: 'sword', name: 'Épée', rank: 0 }, { id: 'shield', name: 'Bouclier', rank: 2 }, { id: 'cape', name: 'Cape', rank: 4 }, { id: 'crown', name: 'Couronne', rank: 8 }],
    trail: [{ id: 'lasso', name: 'Lasso', rank: 0 }, { id: 'spurs', name: 'Éperons', rank: 2 }, { id: 'star', name: 'Étoile de shérif', rank: 4 }, { id: 'horse', name: 'Cheval', rank: 8 }],
    space: [{ id: 'jetpack', name: 'Jetpack', rank: 0 }, { id: 'drone', name: 'Drone', rank: 2 }, { id: 'flag', name: 'Drapeau', rank: 4 }, { id: 'ring', name: "Anneau d'orbite", rank: 8 }],
    garden: [{ id: 'rake', name: 'Râteau', rank: 0 }, { id: 'lantern', name: 'Lanterne', rank: 2 }, { id: 'bonsai', name: 'Bonsaï', rank: 4 }, { id: 'crane', name: 'Grue en papier', rank: 6 }]
  };
  METAPHORS.forEach((m) => { GEAR[m].forEach(Object.freeze); Object.freeze(GEAR[m]); });
  Object.freeze(GEAR);
  const DEFAULT = Object.freeze({ v: 1, g: 'x', body: 'b', skin: 2, hair: 'short', hairColor: '#4a2f1d', main: '#3a6fd0', gear: Object.freeze({}) });

  // Métaphore utilisable pour la tenue : une des 5 connues, sinon la base d'un univers créé, sinon classic.
  function metaphorOf(u) {
    if (typeof u === 'string') return METAPHORS.includes(u) ? u : 'classic';
    if (!u || typeof u !== 'object') return 'classic';
    for (const k of ['metaphor', 'base', 'baseMetaphor']) { const v = own(u, k) ? u[k] : null; if (METAPHORS.includes(v)) return v; }
    return 'classic';
  }
  const rankOf = (r) => clamp(Math.floor(num(r, 0)), 0, 8);

  function clean(h) {
    const src = h && typeof h === 'object' && !Array.isArray(h) ? h : {};
    const get = (k) => (own(src, k) ? src[k] : undefined);
    const out = { v: 1, g: DEFAULT.g, body: DEFAULT.body, skin: DEFAULT.skin, hair: DEFAULT.hair, hairColor: DEFAULT.hairColor, main: DEFAULT.main, gear: {} };
    if (GENDERS.includes(get('g'))) out.g = get('g');
    if (BODIES.includes(get('body'))) out.body = get('body');
    const s = get('skin'); if (typeof s === 'number' && Number.isInteger(s) && s >= 0 && s < SKINS.length) out.skin = s;
    if (HAIRS.includes(get('hair'))) out.hair = get('hair');
    if (isHex(get('hairColor'))) out.hairColor = get('hairColor').toLowerCase();
    if (isHex(get('main'))) out.main = get('main').toLowerCase();
    const g = get('gear');
    if (g && typeof g === 'object' && !Array.isArray(g)) {
      METAPHORS.forEach((m) => { const v = own(g, m) ? g[m] : null; if (typeof v === 'string' && GEAR[m].some((x) => x.id === v)) out.gear[m] = v; });
    }
    return out;
  }
  function unlocked(metaphor, rank) {
    const r = rankOf(rank);
    return GEAR[metaphorOf(metaphor)].filter((g) => g.rank <= r).map((g) => g.id);
  }

  /* ---------- Dessin ---------- */
  const DEF_COLORS = { text: '#1a1a1a', accent: '#d9362b', surface: '#ffffff', muted: '#8c8c92' };
  const POSES = ['idle', 'walk', 'cheer', 'victory'];
  const GOLD = '#e2b33c', WOOD = '#8b5a2b', STEEL = '#aab3bf', STEEL_D = '#7d8794', INK = '#1b1b1f';
  const SHAPE = { a: { sh: 12, hip: 10 }, b: { sh: 14, hip: 12 }, c: { sh: 16.5, hip: 15 } };

  // Mélange une couleur #rrggbb avec du blanc (k > 0) ou du noir (k < 0).
  function shade(hex, k) {
    if (!isHex(hex)) return hex;
    const n = parseInt(hex.slice(1), 16), t = k < 0 ? 0 : 255, p = Math.abs(k);
    const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (t - v) * p));
    return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  }

  function draw(ctx, o) {
    if (!ctx || !o || typeof o !== 'object') return;
    let saved = false;
    try {
      const x = num(o.x, 0), y = num(o.y, 0), h = num(o.h, 0);
      if (h <= 0 || h > 4000) return;
      const hero = clean(o.hero), meta = metaphorOf(o.metaphor), rank = rankOf(o.rank);
      const pose = POSES.includes(o.pose) ? o.pose : 'idle';
      const anim = typeof o.t === 'number' && isFinite(o.t);
      const t = anim ? o.t : 0;
      const cin = o.colors && typeof o.colors === 'object' ? o.colors : {};
      const C = {};
      Object.keys(DEF_COLORS).forEach((k) => { const v = own(cin, k) ? cin[k] : null; C[k] = typeof v === 'string' && v.length > 2 && v.length < 64 ? v : DEF_COLORS[k]; });
      const gid = own(hero.gear, meta) && unlocked(meta, rank).includes(hero.gear[meta]) ? hero.gear[meta] : null;
      // Style « anime peint » (anime-cast.js) ; l'ancien dessin ci-dessous reste le repli si le moteur est absent.
      const A = LS.Anime;
      if (A && A.person) {
        const s = t / 1000;
        if (gid === 'horse') A.companion(ctx, { kind: 'fox', stage: 3, x: x - h * 0.52, y, s: h * 0.6, t: s, still: !anim, pony: true });
        if (gid === 'drone') A.companion(ctx, { kind: 'drone', stage: 1, x: x - h * 0.42, y, s: h * 0.42, t: s, still: !anim });
        A.person(ctx, { x, y, h, t: s, still: !anim, phase: s * 5.2, pose, hero, metaphor: meta, gear: gid });
        return;
      }
      const u = h / 100;
      ctx.save(); saved = true;
      ctx.translate(x, y);
      ctx.scale(u, u);
      render(ctx, { hero, meta, pose, anim, t, C, gid, lw: Math.max(1.6, 1.1 / u) });
    } catch (e) { /* le dessin ne doit jamais faire tomber l'appelant */ }
    if (saved) { try { ctx.restore(); } catch (e) { /* rien */ } }
  }

  function render(ctx, S) {
    const { hero, meta, pose, anim, t, C, gid } = S;
    const outline = C.text, skin = SKINS[hero.skin], main = hero.main, base = SHAPE[hero.body], shp = hero.g === 'f' ? { sh: base.sh - 1.5, hip: base.hip + 1 } : hero.g === 'm' ? { sh: base.sh + 1.5, hip: base.hip } : base;
    // Pose : lift = saut (tout le corps), bob = respiration (haut du corps), aL/aR = angle des bras (0 = le long du corps, π = levés), kL/kR = genou levé
    let lift = 0, bob = 0, aL = 0.14, aR = 0.14, kL = 0, kR = 0;
    if (pose === 'idle') { const b = anim ? Math.sin(t / 650) : 0; bob = b * 0.9; aL = aR = 0.14 + b * 0.03; }
    else if (pose === 'walk') { const ph = anim ? t / 230 : 1.2, s = Math.sin(ph); kL = Math.max(0, s) * 0.22; kR = Math.max(0, -s) * 0.22; aL = 0.2 + 0.32 * s; aR = 0.2 - 0.32 * s; bob = -Math.abs(s) * 1.6; }
    else if (pose === 'cheer') { const j = anim ? Math.abs(Math.sin(t / 320)) : 0.6; lift = -j * 12; aL = aR = 2.55 + (anim ? 0.18 * Math.sin(t / 110) : 0); kL = kR = j * 0.14; }
    else { bob = anim ? Math.sin(t / 500) * 0.6 : 0; aR = 2.8; aL = 0.55; }
    const P = { lift, bob, sh: shp.sh, hip: shp.hip, headY: -80 + bob, shY: -63 + bob };
    const arm = (side, a) => { const sx = side * (P.sh - 2.5), sy = P.shY + 3, L = 25; return { sx, sy, hx: sx + side * Math.sin(a) * L, hy: sy + Math.cos(a) * L }; };
    P.armL = arm(-1, aL); P.armR = arm(1, aR);
    const legs = [[-1, kL], [1, kR]].map(([side, k]) => ({ side, hx: side * P.hip * 0.45, hy: -36, kx: side * (P.hip * 0.45 + 1 + k * 9), ky: -19 - k * 14, fx: side * 7, fy: -2 - k * 26 }));
    const sw = S.lw;
    const fillStroke = (fill) => { ctx.fillStyle = fill; ctx.fill(); ctx.globalAlpha = 0.55; ctx.strokeStyle = outline; ctx.lineWidth = sw; ctx.stroke(); ctx.globalAlpha = 1; };
    const limb = (pts, w, col) => {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const path = () => { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); };
      path(); ctx.globalAlpha = 0.55; ctx.strokeStyle = outline; ctx.lineWidth = w + sw * 2; ctx.stroke(); ctx.globalAlpha = 1;
      path(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    };
    const circle = (cx, cy, r, fill, noLine) => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); if (noLine) { ctx.fillStyle = fill; ctx.fill(); } else fillStroke(fill); };
    const poly = (pts, fill, noLine) => { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); if (noLine) { ctx.fillStyle = fill; ctx.fill(); } else fillStroke(fill); };
    const G = { ctx, S, P, C, outline, circle, poly, limb, fillStroke };

    // Tenue selon l'univers
    const O = OUTFITS[meta](main, C);
    ctx.save();
    ctx.translate(0, lift);
    // Ombre au sol (ne monte pas avec le saut)
    ctx.save(); ctx.translate(0, -lift); ctx.globalAlpha = 0.18; ctx.fillStyle = outline; ctx.beginPath(); ctx.ellipse(0, 0, 16 + lift * 0.3, 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();

    if (pose === 'victory') burst(G, t, anim);
    if (gid && GEAR_DRAW[gid] && GEAR_DRAW[gid].back) GEAR_DRAW[gid].back(G);
    // Cheveux de derrière
    hairBack(G, hero);
    // Jambes et chaussures
    legs.forEach((l) => {
      limb([l.hx, l.hy, l.kx, l.ky, l.fx, l.fy], 7.5, O.legs);
      ctx.beginPath(); ctx.ellipse(l.fx + l.side * 1.6, l.fy + 0.8, 4.8, 2.6, 0, 0, Math.PI * 2); fillStroke(O.shoes);
    });
    // Corps
    const sh = P.sh, hp = P.hip, sy = P.shY, by = O.hem;
    ctx.beginPath();
    ctx.moveTo(-sh, sy + 3); ctx.quadraticCurveTo(-sh, sy - 1, -sh + 4, sy - 1); ctx.lineTo(sh - 4, sy - 1); ctx.quadraticCurveTo(sh, sy - 1, sh, sy + 3);
    ctx.lineTo(hp + O.flare, by); ctx.lineTo(-hp - O.flare, by); ctx.closePath();
    fillStroke(O.body);
    O.details(G, sh, hp, sy, by);
    // Cou
    ctx.fillStyle = shade(skin, -0.12); ctx.fillRect(-3, sy - 5, 6, 5);
    // Bras (manche puis main)
    [[P.armL, -1], [P.armR, 1]].forEach(([a]) => {
      limb([a.sx, a.sy, a.hx, a.hy], 6.2, O.sleeve);
      circle(a.hx, a.hy, 3.4, skin);
    });
    if (O.after) O.after(G, sh, hp, sy, by);
    // Tête
    const hy = P.headY;
    circle(0, hy, 14, skin);
    face(G, pose, anim, t, hy, skin);
    hairFront(G, hero, hy, meta);
    if (O.head) O.head(G, hy);
    if (gid && GEAR_DRAW[gid] && GEAR_DRAW[gid].front) GEAR_DRAW[gid].front(G);
    ctx.restore();
  }

  function face(G, pose, anim, t, hy, skin) {
    const { ctx, circle } = G;
    const blink = anim && pose !== 'cheer' && (t % 4200) < 130;
    ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineCap = 'round';
    [-5, 5].forEach((ex) => {
      if (blink) { ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(ex - 1.8, hy + 1); ctx.lineTo(ex + 1.8, hy + 1); ctx.stroke(); }
      else { circle(ex, hy + 0.6, 1.9, INK, true); circle(ex + 0.6, hy, 0.6, '#ffffff', true); }
    });
    ctx.globalAlpha = 0.28; circle(-8.5, hy + 5, 2.2, '#ff6b6b', true); circle(8.5, hy + 5, 2.2, '#ff6b6b', true); ctx.globalAlpha = 1;
    ctx.strokeStyle = shade(skin, -0.55); ctx.lineWidth = 1.4;
    if (pose === 'cheer' || pose === 'victory') { ctx.beginPath(); ctx.arc(0, hy + 5.5, 3.6, 0.05 * Math.PI, 0.95 * Math.PI); ctx.closePath(); ctx.fillStyle = '#7a2c2c'; ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(0, hy + 4.4, 3.2, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke(); }
  }

  function hairBack(G, hero) {
    const { ctx, P, fillStroke } = G, c = hero.hairColor, hy = P.headY;
    if (hero.hair === 'long') {
      ctx.beginPath(); ctx.moveTo(-15, hy - 2); ctx.quadraticCurveTo(-17, hy + 22, -12, hy + 26); ctx.lineTo(12, hy + 26); ctx.quadraticCurveTo(17, hy + 22, 15, hy - 2); ctx.closePath(); fillStroke(c);
    } else if (hero.hair === 'braid') {
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(12 + i * 0.6, hy + 9 + i * 6, 3.6 - i * 0.3, 3.4, 0, 0, Math.PI * 2); fillStroke(c); }
      G.circle(13.6, hy + 33, 1.6, G.C.accent, true);
    }
  }
  function hairFront(G, hero, hy, meta) {
    const { ctx, fillStroke, circle } = G, c = hero.hairColor;
    const cap = () => { ctx.beginPath(); ctx.arc(0, hy, 14.8, Math.PI * 1.02, Math.PI * 1.98); ctx.quadraticCurveTo(6, hy - 9, -2, hy - 6); ctx.quadraticCurveTo(-9, hy - 4, -14.6, hy - 1); ctx.closePath(); fillStroke(c); };
    if (hero.hair === 'none') { ctx.globalAlpha = 0.25; circle(-4, hy - 8, 3, '#ffffff', true); ctx.globalAlpha = 1; return; }
    if (hero.hair === 'curly') { [[-12, -4], [-9, -10], [-3, -13], [4, -13], [10, -10], [13, -4]].forEach(([dx, dy]) => circle(dx, hy + dy, 5, c)); return; }
    if (hero.hair === 'bun' && meta !== 'tower' && meta !== 'trail') circle(0, hy - 16, 5.5, c); // caché sous casque et chapeau
    cap();
  }

  function burst(G, t, anim) {
    const { ctx, P, C } = G, cy = P.headY + 10, rot = anim ? t / 2200 : 0.3, pulse = anim ? 0.5 + 0.5 * Math.sin(t / 260) : 0.6;
    ctx.save(); ctx.translate(0, cy); ctx.rotate(rot); ctx.fillStyle = C.accent;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, r1 = 22, r2 = 44 + (i % 2 ? 6 : 0) + pulse * 4;
      ctx.globalAlpha = 0.16 + 0.12 * pulse;
      ctx.beginPath(); ctx.moveTo(Math.cos(a - 0.09) * r1, Math.sin(a - 0.09) * r1); ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); ctx.lineTo(Math.cos(a + 0.09) * r1, Math.sin(a + 0.09) * r1); ctx.closePath(); ctx.fill();
    }
    ctx.restore(); ctx.globalAlpha = 1;
    // Quelques étincelles (nombre fixe et petit)
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + (anim ? t / 900 : 0), r = 34 + 4 * Math.sin(i + (anim ? t / 300 : 0));
      star(G, Math.cos(a) * r, cy + Math.sin(a) * r * 0.8, 2.4, GOLD, true);
    }
  }
  function star(G, cx, cy, r, fill, noLine) {
    const pts = [];
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; pts.push(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    G.poly(pts, fill, noLine);
  }

  /* ---------- Tenues ---------- */
  const OUTFITS = {
    classic: (main) => ({
      body: '#f4f6f8', sleeve: '#f4f6f8', legs: '#3b4250', shoes: '#2a2d34', hem: -24, flare: 3,
      details(G, sh, hp, sy, by) {
        const { ctx, poly } = G;
        poly([-5, sy - 1, 5, sy - 1, 0, sy + 14], main);
        ctx.strokeStyle = '#c6ccd4'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, sy + 14); ctx.lineTo(0, by); ctx.stroke();
        ctx.fillStyle = '#c6ccd4'; ctx.fillRect(-sh + 4, sy + 18, 6, 1); ctx.fillStyle = main; ctx.fillRect(-sh + 5, sy + 14, 1.2, 4);
      }
    }),
    tower: (main, C) => ({
      body: STEEL, sleeve: STEEL_D, legs: STEEL_D, shoes: '#4a4f58', hem: -32, flare: 1,
      details(G, sh, hp, sy, by) {
        const { poly, ctx } = G;
        poly([-6, sy - 1, 6, sy - 1, 7, by + 6, 0, by + 10, -7, by + 6], main);
        ctx.fillStyle = C.accent; ctx.fillRect(-1, sy + 4, 2, 12); ctx.fillRect(-4, sy + 8, 8, 2);
        G.circle(-sh + 1, sy + 2, 4.5, STEEL_D); G.circle(sh - 1, sy + 2, 4.5, STEEL_D);
      },
      head(G, hy) {
        const { ctx, fillStroke } = G;
        ctx.beginPath(); ctx.arc(0, hy - 1, 15.6, Math.PI, Math.PI * 2); ctx.lineTo(15.6, hy + 2); ctx.lineTo(-15.6, hy + 2); ctx.closePath(); fillStroke(STEEL);
        ctx.fillStyle = STEEL_D; ctx.fillRect(-1.3, hy - 2, 2.6, 7);
        ctx.fillStyle = main; ctx.beginPath(); ctx.moveTo(0, hy - 17); ctx.quadraticCurveTo(7, hy - 26, 2, hy - 30); ctx.quadraticCurveTo(-1, hy - 22, 0, hy - 17); ctx.fill();
      }
    }),
    trail: (main, C) => ({
      body: '#d9c7a3', sleeve: main, legs: '#3e5c86', shoes: '#6b4226', hem: -34, flare: 0,
      details() {},
      after(G, sh, hp, sy) {
        const { poly, ctx } = G;
        poly([-sh - 5, sy + 2, 0, sy - 3, sh + 5, sy + 2, sh + 2, sy + 22, 0, sy + 26, -sh - 2, sy + 22], main);
        ctx.strokeStyle = C.surface; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-sh - 2, sy + 16); ctx.lineTo(0, sy + 20); ctx.lineTo(sh + 2, sy + 16); ctx.stroke();
        ctx.strokeStyle = GOLD; ctx.beginPath(); ctx.moveTo(-sh - 2.5, sy + 12); ctx.lineTo(0, sy + 16); ctx.lineTo(sh + 2.5, sy + 12); ctx.stroke();
      },
      head(G, hy) {
        const { ctx, fillStroke } = G;
        ctx.beginPath(); ctx.ellipse(0, hy - 9, 24, 4.6, 0, 0, Math.PI * 2); fillStroke(WOOD);
        ctx.beginPath(); ctx.moveTo(-11, hy - 10); ctx.quadraticCurveTo(-11, hy - 25, 0, hy - 23); ctx.quadraticCurveTo(11, hy - 25, 11, hy - 10); ctx.closePath(); fillStroke(WOOD);
        ctx.fillStyle = shade(WOOD, -0.4); ctx.fillRect(-10.6, hy - 13, 21.2, 2.6);
      }
    }),
    space: (main) => ({
      body: '#e9edf2', sleeve: '#dfe4ea', legs: '#dfe4ea', shoes: main, hem: -34, flare: 1,
      details(G, sh, hp, sy, by) {
        const { ctx, poly } = G;
        poly([-6, sy + 6, 6, sy + 6, 6, sy + 16, -6, sy + 16], main);
        ctx.fillStyle = '#7fd1ff'; ctx.fillRect(-4, sy + 8.5, 2.2, 2.2); ctx.fillStyle = '#ffd166'; ctx.fillRect(-0.6, sy + 8.5, 2.2, 2.2); ctx.fillStyle = '#ef476f'; ctx.fillRect(2.8, sy + 8.5, 2.2, 2.2);
        ctx.fillStyle = main; ctx.fillRect(-hp, by - 4, hp * 2, 3);
      },
      head(G, hy) {
        const { ctx, outline, S } = G;
        ctx.beginPath(); ctx.arc(0, hy, 19, 0, Math.PI * 2);
        ctx.globalAlpha = 0.18; ctx.fillStyle = '#9fd8ff'; ctx.fill(); ctx.globalAlpha = 0.9; ctx.strokeStyle = '#dfe4ea'; ctx.lineWidth = 3; ctx.stroke();
        ctx.globalAlpha = 0.55; ctx.strokeStyle = outline; ctx.lineWidth = S.lw; ctx.beginPath(); ctx.arc(0, hy, 20.6, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 0.7; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, hy, 15.5, Math.PI * 1.15, Math.PI * 1.45); ctx.stroke(); ctx.globalAlpha = 1;
      }
    }),
    garden: (main, C) => ({
      body: main, sleeve: main, legs: shade(main, -0.35), shoes: '#c9a46b', hem: -16, flare: 5,
      details(G, sh, hp, sy) {
        const { ctx, poly } = G;
        ctx.strokeStyle = '#f4f1ea'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-5, sy - 1); ctx.lineTo(3, sy + 16); ctx.moveTo(5, sy - 1); ctx.lineTo(-1, sy + 11); ctx.stroke();
        poly([-hp - 0.5, sy + 20, hp + 0.5, sy + 20, hp + 1, sy + 26, -hp - 1, sy + 26], shade(main, -0.5));
        ctx.fillStyle = C.accent; ctx.fillRect(-2, sy + 20, 4, 6);
      }
    })
  };

  /* ---------- Accessoires (back = derrière le corps, front = devant) ---------- */
  const GEAR_DRAW = {
    notebook: { front(G) { const a = G.P.armL; G.poly([a.hx - 5, a.hy - 8, a.hx + 3, a.hy - 8, a.hx + 3, a.hy + 3, a.hx - 5, a.hy + 3], G.S.hero.main); G.ctx.fillStyle = '#ffffff'; G.ctx.fillRect(a.hx - 3.6, a.hy - 6.6, 5.2, 8.2); G.circle(a.hx, a.hy, 3.4, SKINS[G.S.hero.skin]); } },
    microscope: { front(G) {
      const { ctx, poly, circle } = G; const X = 27;
      poly([X - 8, 0, X + 8, 0, X + 7, -3, X - 7, -3], '#4a4f58');
      ctx.lineCap = 'round'; ctx.strokeStyle = '#4a4f58'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X + 4, -3); ctx.quadraticCurveTo(X + 7, -14, X + 1, -22); ctx.stroke();
      poly([X - 3, -12, X - 1, -12, X + 3, -27, X + 0, -28], STEEL); circle(X - 2, -10, 1.6, G.C.accent, true);
      ctx.fillStyle = '#4a4f58'; ctx.fillRect(X - 6, -10, 9, 1.6);
    } },
    medal: { front(G) { const { ctx, P } = G; const y = P.shY; ctx.strokeStyle = G.C.accent; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-4, y - 1); ctx.lineTo(0, y + 12); ctx.lineTo(4, y - 1); ctx.stroke(); G.circle(0, y + 14, 3.8, GOLD); star(G, 0, y + 14, 2, '#fff3c4', true); } },
    laurel: { front(G) {
      const { ctx, P } = G, hy = P.headY;
      for (let s = -1; s <= 1; s += 2) for (let i = 0; i < 5; i++) {
        const a = Math.PI * (1.12 + i * 0.09); const cx = s * Math.cos(a) * 15.5 * -1, cy = hy + Math.sin(a) * 15.5;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(s * (a + Math.PI / 2)); ctx.beginPath(); ctx.ellipse(0, 0, 3.2, 1.6, 0, 0, Math.PI * 2); G.fillStroke('#4f9a4a'); ctx.restore();
      }
    } },
    sword: { front(G) {
      const { ctx, P, poly } = G, a = P.armR, lean = 0.25;
      const tipx = a.hx + lean * 30, tipy = a.hy - 30;
      poly([a.hx - 1.6, a.hy - 3, a.hx + 1.6, a.hy - 3, tipx + 1.2, tipy + 4, tipx, tipy, tipx - 1.2, tipy + 4], '#dfe6ee');
      ctx.fillStyle = GOLD; ctx.save(); ctx.translate(a.hx, a.hy - 3); ctx.rotate(lean); ctx.fillRect(-5, -1, 10, 2.4); ctx.restore();
      G.circle(a.hx, a.hy, 3.4, SKINS[G.S.hero.skin]);
    } },
    shield: { front(G) {
      const { ctx, P, poly } = G, a = P.armL, cx = a.hx - 3, cy = a.hy - 6;
      poly([cx - 8, cy - 9, cx + 8, cy - 9, cx + 8, cy + 2, cx, cy + 12, cx - 8, cy + 2], G.S.hero.main);
      ctx.fillStyle = G.C.surface; ctx.fillRect(cx - 1.2, cy - 7, 2.4, 15); ctx.fillRect(cx - 6, cy - 3, 12, 2.4);
    } },
    cape: { back(G) {
      const { ctx, P, S, fillStroke } = G, w = S.anim ? Math.sin(S.t / 380) * 2.5 : 0, sy = P.shY;
      ctx.beginPath(); ctx.moveTo(-P.sh + 1, sy); ctx.lineTo(P.sh - 1, sy); ctx.quadraticCurveTo(P.sh + 6, sy + 30, P.sh + 8 + w, -10); ctx.quadraticCurveTo(0, -6 + w, -P.sh - 8 - w, -10); ctx.quadraticCurveTo(-P.sh - 6, sy + 30, -P.sh + 1, sy); ctx.closePath();
      fillStroke(shade(isHex(G.C.accent) ? G.C.accent : '#b3261e', -0.15));
    } },
    crown: { front(G) { const hy = G.P.headY - 18; G.poly([-9, hy + 4, -9, hy - 4, -5, hy, 0, hy - 7, 5, hy, 9, hy - 4, 9, hy + 4], GOLD); G.circle(0, hy - 1, 1.5, G.C.accent, true); } },
    lasso: { front(G) {
      const { ctx, P, S } = G, a = P.armR, spin = S.anim && S.pose !== 'idle' ? S.t / 160 : 0;
      ctx.strokeStyle = '#c8a165'; ctx.lineWidth = 1.8;
      if (S.pose === 'cheer' || S.pose === 'victory') { ctx.beginPath(); ctx.ellipse(a.hx, a.hy - 9, 12, 3.8 + Math.sin(spin) * 1.2, 0, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(a.hx, a.hy); ctx.lineTo(a.hx, a.hy - 6); ctx.stroke(); }
      else { for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(a.hx + 2, a.hy + 5, 5 - i, 6 - i, 0.2, 0, Math.PI * 2); ctx.stroke(); } }
    } },
    spurs: { front(G) { [-1, 1].forEach((s) => { const x = s * 11, y = -2.5; G.ctx.strokeStyle = GOLD; G.ctx.lineWidth = 1.2; G.ctx.beginPath(); G.ctx.moveTo(s * 7, y); G.ctx.lineTo(x, y); G.ctx.stroke(); star(G, x + s * 1.5, y, 2.8, GOLD); }); } },
    star: { front(G) { star(G, -G.P.sh * 0.45, G.P.shY + 10, 4.2, GOLD); } },
    horse: { back(G) {
      const { ctx, poly, fillStroke, S } = G, X = -27, k = S.anim ? Math.sin(S.t / 300) : 0, brown = '#9a6234', dark = '#4a2e1a';
      ctx.save(); ctx.translate(0, -G.P.lift); // le cheval reste au sol
      ctx.lineCap = 'round';
      [[X - 12, 1], [X - 6, -1], [X + 8, 1], [X + 13, -1]].forEach(([lx, s]) => { ctx.strokeStyle = dark; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.moveTo(lx, -26); ctx.lineTo(lx + s * k * 1.5, -1); ctx.stroke(); });
      ctx.beginPath(); ctx.ellipse(X, -32, 19, 9, 0, 0, Math.PI * 2); fillStroke(brown);
      poly([X - 13, -36, X - 20, -55, X - 26, -56, X - 30, -50, X - 24, -48, X - 18, -30], brown);
      ctx.strokeStyle = dark; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X - 14, -38); ctx.lineTo(X - 20, -56); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(X + 18, -34); ctx.quadraticCurveTo(X + 26, -30 + k * 2, X + 23, -16); ctx.stroke();
      G.circle(X - 24, -52, 0.9, INK, true);
      ctx.restore();
    } },
    jetpack: { back(G) {
      const { ctx, P, S, poly } = G, y0 = P.shY - 1;
      [-1, 1].forEach((s) => {
        const a = s * (P.sh - 3), b = s * (P.sh + 4); poly([a, y0 + 2, b, y0 + 2, b, y0 + 24, a, y0 + 24], '#8d97a5'); ctx.fillStyle = G.C.accent; ctx.fillRect(Math.min(a, b), y0 + 6, 7, 2);
        if (S.pose === 'cheer' || S.pose === 'walk') {
          const f = 5 + (S.anim ? 3 * Math.abs(Math.sin(S.t / 70 + s)) : 3);
          poly([a + s, y0 + 24, b - s, y0 + 24, (a + b) / 2, y0 + 24 + f], '#ffb020', true);
        }
      });
    } },
    drone: { front(G) {
      const { ctx, S, circle } = G, x = 26, y = G.P.headY - 12 + (S.anim ? Math.sin(S.t / 420) * 3 : 0);
      ctx.strokeStyle = '#4a4f58'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x - 9, y - 3); ctx.lineTo(x + 9, y - 3); ctx.stroke();
      const r = S.anim ? Math.abs(Math.sin(S.t / 40)) * 4 + 1 : 4;
      [x - 9, x + 9].forEach((rx) => { ctx.beginPath(); ctx.ellipse(rx, y - 4, r, 0.9, 0, 0, Math.PI * 2); ctx.fillStyle = '#4a4f58'; ctx.fill(); });
      ctx.beginPath(); ctx.ellipse(x, y, 6, 3.6, 0, 0, Math.PI * 2); G.fillStroke('#e9edf2'); circle(x, y + 0.5, 1.4, G.C.accent, true);
    } },
    flag: { front(G) {
      const { ctx, P, S, poly } = G, a = P.armL, top = a.hy - 34, w = S.anim ? Math.sin(S.t / 260) * 1.5 : 0;
      ctx.strokeStyle = '#8d97a5'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a.hx, a.hy + 8); ctx.lineTo(a.hx, top); ctx.stroke();
      poly([a.hx, top, a.hx - 16, top + 1 + w, a.hx - 16, top + 10 + w, a.hx, top + 9], S.hero.main);
      star(G, a.hx - 8, top + 5 + w / 2, 2.4, '#ffffff', true);
      G.circle(a.hx, a.hy, 3.4, SKINS[S.hero.skin]);
    } },
    ring: {
      back(G) { ringPart(G, true); },
      front(G) { ringPart(G, false); }
    },
    rake: { front(G) {
      const { ctx, P } = G, a = P.armR, bx = a.hx + 7, by = -2;
      ctx.strokeStyle = WOOD; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a.hx - 3, a.hy - 14); ctx.lineTo(bx, by); ctx.stroke();
      ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(bx - 6, by); ctx.lineTo(bx + 6, by); for (let i = -6; i <= 6; i += 3) { ctx.moveTo(bx + i, by); ctx.lineTo(bx + i, by + 2.4); } ctx.stroke();
      G.circle(a.hx, a.hy, 3.4, SKINS[G.S.hero.skin]);
    } },
    lantern: { front(G) {
      const { ctx, P, S } = G, a = P.armL, cy = a.hy + 11, glow = S.anim ? 0.25 + 0.1 * Math.sin(S.t / 350) : 0.3;
      ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.hx, a.hy); ctx.lineTo(a.hx, cy - 6); ctx.stroke();
      ctx.globalAlpha = glow; G.circle(a.hx, cy, 11, '#ffd166', true); ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.ellipse(a.hx, cy, 5, 6.5, 0, 0, Math.PI * 2); G.fillStroke('#e4572e');
      ctx.fillStyle = INK; ctx.fillRect(a.hx - 3, cy - 7.5, 6, 1.6); ctx.fillRect(a.hx - 3, cy + 6, 6, 1.6);
    } },
    bonsai: { front(G) {
      const { ctx, poly, circle } = G, X = 27;
      poly([X - 8, -7, X + 8, -7, X + 6, 0, X - 6, 0], '#6d4c8f');
      ctx.strokeStyle = WOOD; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(X, -7); ctx.quadraticCurveTo(X - 5, -14, X + 1, -20); ctx.stroke();
      [[X - 5, -20, 5], [X + 4, -22, 5.5], [X, -27, 4.5]].forEach(([cx, cy, r]) => circle(cx, cy, r, '#4f9a4a'));
    } },
    crane: { front(G) {
      const { S, poly } = G, x = -26, y = G.P.headY - 6 + (S.anim ? Math.sin(S.t / 500) * 3 : 0), f = S.anim ? Math.sin(S.t / 300) * 3 : 0;
      poly([x - 8, y, x + 8, y, x, y + 4], '#ffffff');
      poly([x - 2, y, x + 3, y - 9 - f, x + 5, y], '#f2f2f2');
      poly([x - 8, y, x - 12, y - 6, x - 13, y - 5, x - 6, y + 1], '#ffffff');
      poly([x + 6, y + 0.5, x + 11, y - 4, x + 10, y + 1.5], '#ffffff');
    } }
  };
  function ringPart(G, back) {
    const { ctx, S, outline } = G, cy = -46, tilt = -0.18, a0 = back ? Math.PI : 0;
    ctx.save(); ctx.translate(0, cy); ctx.rotate(tilt);
    ctx.globalAlpha = 0.5; ctx.strokeStyle = outline; ctx.lineWidth = 4.2; ctx.beginPath(); ctx.ellipse(0, 0, 30, 7, 0, a0, a0 + Math.PI); ctx.stroke();
    ctx.globalAlpha = 1; ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(0, 0, 30, 7, 0, a0, a0 + Math.PI); ctx.stroke();
    const p = ((S.anim ? S.t / 1400 : 0.8) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    if ((p >= Math.PI) === back) G.circle(Math.cos(p) * 30, Math.sin(p) * 7, 2.6, S.C.accent);
    ctx.restore();
  }

  LS.Hero = { GENDERS, DEFAULT, SKINS, HAIRS, BODIES, GEAR, METAPHORS, clean, unlocked, draw, metaphorOf, isHex };
})(typeof window !== 'undefined' ? window : globalThis);
