/* Lifespan — écran de « L'Aventure » : carte peinte, étape avec d20, création et fiche de personnage, sac, journal, options.
   Logique : LS.Adventure (adventure.js). Textes des histoires : LS.AdventureData. docs/CONTRATS-AVENTURE.md, tâche 8.
   Règle : le résultat est écrit puis sauvegardé AVANT toute animation. */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {}, A = LS.Adventure;
  if (!A || !APP.slot) return;
  const esc = APP.esc, TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
  const tr = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s), Dw = () => LS.Anime, still = () => APP.reducedMotion(), sgn = (n) => (n < 0 ? '−' : '+') + Math.abs(n);
  const dark = () => { const t = document.documentElement.getAttribute('data-theme'); return t ? t === 'dark' : !(window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches); };
  const hashOf = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

  const STAT = {
    vigueur: { n: 'Vigueur', how: 'Bouge : une marche, du vélo, quelques étages. Chaque jour compte.', i: '<path d="M13 3L5 13h6l-1 8 8-11h-6z"/>' },
    force: { n: 'Force', how: 'Fais une séance de renforcement, même dix minutes à la maison.', i: '<path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10"/>' },
    vitalite: { n: 'Vitalité', how: 'Mange un légume de plus, bois de l\'eau, lève le pied sur l\'alcool ou le tabac.', i: '<path d="M12 20C5 20 4 12 6 6c6-1 13 1 13 8 0 4-3 6-7 6zM6 20c1-5 4-8 8-10"/>' },
    esprit: { n: 'Esprit', how: 'Couche-toi à ton heure, note ta nuit ou apprends quelque chose.', i: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.500 10.500zM17 3v4M15 5h4"/>' },
    calme: { n: 'Calme', how: 'Respire, médite ou passe un moment dans la nature.', i: '<path d="M3 9c3-3 6 3 9 0s6 3 9 0M3 15c3-3 6 3 9 0s6 3 9 0"/>' },
    lien: { n: 'Lien', how: 'Appelle ou vois un proche, même cinq minutes.', i: '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2.5 20c.5-4 3-6 5.500-6s5 2 5.500 6M15 14.500c3-.5 5.500 1.500 6 5"/>' }
  };
  const RAR = { commun: 'Commun', rare: 'Rare', epique: 'Épique', legendaire: 'Légendaire' }, KIND = { relique: 'Relique', charme: 'Charme', outil: 'Outil', provision: 'Provision', souvenir: 'Souvenir' };
  const TYPE = { recit: 'Récit', epreuve: 'Épreuve', rencontre: 'Rencontre', tresor: 'Trésor', camp: 'Halte', gardien: 'Gardien' };
  const svg = (p, c) => `<svg class="${c || 'adv-i'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const HEART = '<path d="M12 20.500C5 15.500 3 12 3 8.700A4.700 4.700 0 0 1 12 6.500a4.700 4.700 0 0 1 9 2.200c0 3.300-2 6.800-9 11.800z"/>';
  const hearts = (n, max) => `<span class="adv-hearts" role="img" aria-label="${n} cœurs sur ${max}">${Array.from({ length: max }, (_, i) => `<svg viewBox="0 0 24 24" class="${i < n ? 'on' : ''}" aria-hidden="true">${HEART}</svg>`).join('')}</span>`;

  /* =========================================================
     DESSIN : boucle, carte peinte, dé, objets
     ========================================================= */
  // Une seule boucle par canvas : s'arrête hors écran, onglet caché, ou derrière une feuille. draw(g, W, H, t, dt)
  function stage(cv, draw, o) {
    if (!cv || !cv.getContext || !Dw() || !Dw().person) return null; const op = o || {}, S = { t: 0, last: 0, raf: 0, vis: true, dead: false, W: 0, H: 0, dpr: Math.min(2, window.devicePixelRatio || 1) }, g = cv.getContext('2d'); if (!g) return null;
    const size = () => { const w = Math.round(cv.clientWidth || 300), h = Math.round(cv.clientHeight || 200); if (w !== S.W || h !== S.H) { S.W = w; S.H = h; cv.width = Math.round(w * S.dpr); cv.height = Math.round(h * S.dpr); } };
    const paint = (dt) => { size(); g.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); g.clearRect(0, 0, S.W, S.H); try { draw(g, S.W, S.H, S.t, dt, S); } catch (e) { console.error('aventure', e); S.dead = true; } };
    const behind = () => { const s = document.getElementById('sheet'); return !!s && !s.contains(cv); };
    const loop = (now) => { S.raf = 0; if (S.dead) return; if (!cv.isConnected) { S.stop(); return; } const raw = S.last ? (now - S.last) / 1000 : 0.016; if (S.last && raw < (op.slow ? 0.03 : 0.014)) { S.kick(); return; } S.last = now; if (!S.n || !behind()) { S.n = 1; const dt = Math.min(0.05, raw); S.t += dt; paint(dt); } S.kick(); };
    let io = null, ro = null; const onVis = () => { if (!cv.isConnected) { S.stop(); return; } S.last = 0; S.kick(); };
    S.kick = () => { if (!S.raf && !S.dead && S.vis && !document.hidden && !still()) S.raf = requestAnimationFrame(loop); };
    S.redraw = () => { if (S.dead) return; if (still()) { S.t = 0; paint(0); } else S.kick(); };
    S.stop = () => { S.dead = true; if (S.raf) cancelAnimationFrame(S.raf); document.removeEventListener('visibilitychange', onVis); if (io) io.disconnect(); if (ro) ro.disconnect(); };
    if (window.IntersectionObserver) { io = new IntersectionObserver((es) => { if (!cv.isConnected) { S.stop(); return; } S.vis = es[es.length - 1].isIntersecting; S.last = 0; S.kick(); }); io.observe(cv); }
    if (window.ResizeObserver) { ro = new ResizeObserver(() => { if (!cv.isConnected) S.stop(); else if (still()) S.redraw(); }); ro.observe(cv); }
    document.addEventListener('visibilitychange', onVis); if (still()) requestAnimationFrame(() => S.redraw()); else S.kick(); return S;
  }

  /* ---------- Carte de région : paysage peint vu de haut ---------- */
  const NODES = [[0.13, 0.86], [0.47, 0.82], [0.83, 0.675], [0.49, 0.545], [0.2, 0.425], [0.62, 0.325]], RIVER = [[1.08, 0.5], [0.8, 0.53], [0.63, 0.6], [0.36, 0.675], [0.12, 0.62], [-0.08, 0.68]];
  const SOFT = { ground: '#78b874', groundDeep: '#3d6d47', rock: '#98a6b8', foliage: '#56a255', water: '#5fb4d8' };
  function spline(P, k) { const out = [], n = P.length - 1; for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)]; for (let j = 0; j < k; j++) { const t = j / k, f = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); out.push([f(0), f(1)]); } } out.push(P[n].slice()); return out; }
  const K = 40, geo = {};
  function geometry(r) { if (geo[r]) return geo[r]; const R = Dw().rng(91 + r * 7), flip = r % 2, m = (p) => [flip ? 1 - p[0] : p[0], p[1]], P = NODES.map((p) => m([p[0] + (R() - 0.5) * 0.05, p[1]])); return (geo[r] = { P, path: spline(P, K), river: spline(RIVER.map(m), 24), flip }); }
  const posAt = (G, u) => { const x = clamp(u, 0, 5) * K, i = Math.min(G.path.length - 2, Math.floor(x)), t = x - i, a = G.path[i], b = G.path[i + 1]; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; };
  const persp = (y) => lerp(0.5, 1.12, clamp((y - 0.26) / 0.62, 0, 1));

  function landmark(g, m, x, y, s, r) {
    const D = Dw(), F = (c, f) => D.form(g, D.hex(c), s * 0.35, f), box = (c, a, b, w, h) => F(c, () => g.rect(x + a * s, y + b * s, w * s, h * s));
    if (m === 'tower') { [[-0.34, 0.5, 0.18], [0.34, 0.46, 0.18], [0, 0.78, 0.24]].forEach(([a, h, w]) => { box('#eadfca', a - w / 2, -h, w, h); g.fillStyle = 'rgba(90,70,90,0.28)'; g.fillRect(x + (a + w * 0.1) * s, y - h * s, w * 0.4 * s, h * s); F('#4a6fa3', () => { g.moveTo(x + (a - w * 0.72) * s, y - h * s); g.lineTo(x + a * s, y - (h + w * 1.5) * s); g.lineTo(x + (a + w * 0.72) * s, y - h * s); g.closePath(); }); g.fillStyle = '#ffd97c'; g.fillRect(x + (a - 0.02) * s, y - h * 0.72 * s, 0.045 * s, 0.09 * s); }); box('#d8ccb8', -0.4, -0.26, 0.8, 0.26); return; }
    if (m === 'garden') { let w = 0.62, yy = 0; for (let i = 0; i < 3; i++) { box('#f3e5ca', -w * 0.34, yy - 0.17, w * 0.68, 0.17); g.fillStyle = '#a34b3a'; [-0.3, -0.08, 0.14, 0.3].forEach((a) => g.fillRect(x + a * w * s, y + (yy - 0.17) * s, w * 0.05 * s, 0.17 * s)); F('#3f6f6c', () => { g.moveTo(x - w * 0.7 * s, y + (yy - 0.15) * s); g.quadraticCurveTo(x - w * 0.34 * s, y + (yy - 0.19) * s, x - w * 0.2 * s, y + (yy - 0.28) * s); g.lineTo(x + w * 0.2 * s, y + (yy - 0.28) * s); g.quadraticCurveTo(x + w * 0.34 * s, y + (yy - 0.19) * s, x + w * 0.7 * s, y + (yy - 0.15) * s); g.closePath(); }); yy -= 0.26; w *= 0.82; } return; }
    if (m === 'space') { box('#efe4cf', -0.34, -0.3, 0.68, 0.3); F('#5f9a96', () => g.arc(x, y - 0.3 * s, 0.32 * s, Math.PI, 0)); g.save(); g.translate(x + 0.06 * s, y - 0.5 * s); g.rotate(-0.85); F('#cf9f4e', () => g.rect(0, -0.045 * s, 0.42 * s, 0.09 * s)); g.restore(); g.fillStyle = '#ffd97c'; g.fillRect(x - 0.05 * s, y - 0.2 * s, 0.1 * s, 0.2 * s); return; }
    if (m === 'trail') { box('#a86f45', -0.36, -0.28, 0.72, 0.28); F('#7b4b34', () => { g.moveTo(x - 0.46 * s, y - 0.26 * s); g.lineTo(x - 0.3 * s, y - 0.5 * s); g.lineTo(x + 0.3 * s, y - 0.5 * s); g.lineTo(x + 0.46 * s, y - 0.26 * s); g.closePath(); }); [-0.42, 0.42].forEach((a) => box('#8a5a3c', a - 0.03, -0.72, 0.06, 0.72)); F('#d99a48', () => g.rect(x - 0.5 * s, y - 0.8 * s, s, 0.14 * s)); g.fillStyle = '#ffd97c'; g.fillRect(x - 0.06 * s, y - 0.2 * s, 0.12 * s, 0.2 * s); return; }
    F('#f7ead0', () => { g.moveTo(x - 0.17 * s, y); g.lineTo(x - 0.1 * s, y - 0.66 * s); g.lineTo(x + 0.1 * s, y - 0.66 * s); g.lineTo(x + 0.17 * s, y); g.closePath(); }); F('#c4573f', () => { g.moveTo(x - 0.15 * s, y - 0.64 * s); g.quadraticCurveTo(x, y - 0.94 * s, x + 0.15 * s, y - 0.64 * s); g.closePath(); }); g.save(); g.translate(x, y - 0.66 * s); g.rotate(0.35 + r); for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.strokeStyle = '#7a5b4c'; g.lineWidth = s * 0.025; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -0.46 * s); g.stroke(); g.fillStyle = '#fffaf0'; g.fillRect(0.01 * s, -0.45 * s, 0.1 * s, 0.32 * s); } g.restore();
  }
  function chestBox(g, x, y, s, open) {
    const D = Dw(), F = (c, f) => D.form(g, D.hex(c), s * 0.7, f); if (open) D.glow(g, x, y - s * 0.4, s * 1.3, '#ffe08a', 0.8);
    F('#a9683c', () => g.roundRect(x - s * 0.5, y - s * 0.44, s, s * 0.44, s * 0.05)); g.fillStyle = 'rgba(70,35,30,0.25)'; g.fillRect(x + s * 0.15, y - s * 0.42, s * 0.33, s * 0.4);
    g.save(); g.translate(x, y - s * 0.43); if (open) { g.fillStyle = '#fff1b8'; g.beginPath(); g.ellipse(0, 0, s * 0.45, s * 0.09, 0, 0, TAU); g.fill(); g.translate(0, -s * 0.16); g.scale(1, 0.55); } D.form(g, D.hex('#c9874e'), s * 0.7, () => { g.moveTo(-s * 0.52, 0); g.quadraticCurveTo(-s * 0.5, -s * 0.36, 0, -s * 0.36); g.quadraticCurveTo(s * 0.5, -s * 0.36, s * 0.52, 0); g.closePath(); }); g.restore();
    [-0.36, 0.26].forEach((a) => { g.fillStyle = '#e4b84e'; g.fillRect(x + a * s, y - s * 0.43, s * 0.1, s * 0.42); }); F('#f6cc58', () => g.roundRect(x - s * 0.09, y - s * 0.52, s * 0.18, s * 0.22, s * 0.03));
  }
  // Petit repère peint de chaque étape
  function marker(g, type, x, y, s, m) {
    const D = Dw(), F = (c, f) => D.form(g, D.hex(c), s * 0.6, f); g.fillStyle = 'rgba(40,46,60,0.24)'; g.beginPath(); g.ellipse(x + s * 0.12, y + s * 0.02, s * 0.5, s * 0.13, 0, 0, TAU); g.fill();
    if (type === 'camp') { F('#e8d2a4', () => { g.moveTo(x - 0.5 * s, y); g.lineTo(x, y - 0.68 * s); g.lineTo(x + 0.5 * s, y); g.closePath(); }); F('#a5533c', () => { g.moveTo(x - 0.12 * s, y); g.lineTo(x, y - 0.66 * s); g.lineTo(x + 0.14 * s, y); g.closePath(); }); D.glow(g, x + 0.62 * s, y - 0.1 * s, s * 0.45, '#ffb24d', 0.7); F('#ff9f45', () => { g.moveTo(x + 0.52 * s, y); g.quadraticCurveTo(x + 0.54 * s, y - 0.2 * s, x + 0.63 * s, y - 0.32 * s); g.quadraticCurveTo(x + 0.76 * s, y - 0.14 * s, x + 0.73 * s, y); g.closePath(); }); return; }
    if (type === 'tresor') { chestBox(g, x, y, s * 0.8, false); return; }
    if (type === 'rencontre') { D.house(g, x, y, s * 0.92, m === 'garden' ? '#3f6f6c' : '#d2694b', D.TONES.day, { chimney: true }); return; }
    if (type === 'gardien') { [-0.46, 0.46].forEach((a) => F('#b9b2a6', () => g.roundRect(x + a * s - 0.11 * s, y - 0.86 * s, 0.22 * s, 0.86 * s, 0.05 * s))); F('#cfc8ba', () => g.roundRect(x - 0.68 * s, y - 1.04 * s, 1.36 * s, 0.22 * s, 0.06 * s)); return; }
    if (type === 'epreuve') { [[-0.02, 0.42, 0.22], [0.03, 0.3, 0.17], [-0.03, 0.2, 0.13]].reduce((yy, [a, w, h]) => { F('#aba99f', () => g.ellipse(x + a * s, yy - h * 0.75 * s, w * s, h * s, 0, 0, TAU)); g.fillStyle = 'rgba(255,255,255,0.4)'; g.beginPath(); g.ellipse(x + (a - w * 0.3) * s, yy - h * 1.1 * s, w * 0.4 * s, h * 0.32 * s, -0.2, 0, TAU); g.fill(); return yy - h * 1.5 * s; }, y); return; }
    F('#8a5f42', () => g.rect(x - 0.05 * s, y - 0.8 * s, 0.1 * s, 0.8 * s)); F('#d9b27a', () => { g.moveTo(x - 0.34 * s, y - 0.78 * s); g.lineTo(x + 0.26 * s, y - 0.78 * s); g.lineTo(x + 0.46 * s, y - 0.63 * s); g.lineTo(x + 0.26 * s, y - 0.48 * s); g.lineTo(x - 0.34 * s, y - 0.48 * s); g.closePath(); });
  }

  // Nuages peints en grand une seule fois, puis réduits : volumes pleins, bords nets
  function cloudAt(g, x, y, w, h, T, k, tone) { const D = Dw(), c = cached('c' + tone + (k % 5), () => { const L = D.layer(420, 230, 1); D.cumulus(L.g, 90, 192, 240, 96, T, 200 + (k % 5) * 7, 1); D.cumulus(L.g, 42, 196, 336, 150, T, 60 + (k % 5) * 13, 1); return L.c; }); g.drawImage(c, x - w * 0.125, y - h * 1.31, w * 1.25, h * 1.53); }
  function paintMap(W, H, dpr, meta, r, world, types, night) {
    const D = Dw(), L = D.layer(W, H, dpr), g = L.g, R = D.rng(17 + r * 31 + (hashOf(meta) % 97)), G = geometry(r), css = D.css, mix = D.mix, pal = Object.assign({}, SOFT, world && world.palette), sky = (world && world.sky) || { top: '#5d9ce6', bot: '#d7ecff' }, trail = meta === 'trail', space = meta === 'space';
    const haze = mix(sky.bot, '#fff4e0', 0.35), ground = mix(pal.ground, trail ? '#e2bd78' : space ? '#6fb0a4' : '#9cc65e', 0.38), deep = mix(pal.groundDeep, '#2f5a48', 0.25), hy = H * 0.235;
    const sk = g.createLinearGradient(0, 0, 0, hy * 1.3); sk.addColorStop(0, css(mix(sky.top, '#3f8fd6', space ? 0.1 : 0.3))); sk.addColorStop(1, css(haze)); g.fillStyle = sk; g.fillRect(0, 0, W, hy * 1.4);
    if (space) for (let i = 0; i < 60; i++) { g.fillStyle = css('#fff8e0', 0.3 + R() * 0.6); g.beginPath(); g.arc(R() * W, R() * hy, 0.4 + R(), 0, TAU); g.fill(); }
    cloudAt(g, W * (G.flip ? 0.4 : 0), hy * 1.02, W * 0.6, hy * 0.92, D.TONES.day, r, 'day'); cloudAt(g, W * (G.flip ? -0.02 : 0.58), hy, W * 0.42, hy * 0.56, D.TONES.day, r + 2, 'day');
    // Montagnes : deux plans, faces éclairées à gauche
    [[0.5, 0.115, 8], [0.25, 0.085, 10]].forEach(([hz, amp, n], k) => {
      const c = mix(mix(pal.rock, space ? '#7a78c8' : trail ? '#c0714a' : '#5f8fb8', 0.55), haze, hz);
      for (let i = 0; i < n; i++) { const x = ((i + R() * 0.7) / n) * W * 1.1 - W * 0.05, h = H * amp * (0.55 + R() * 0.6), w = h * (trail ? 1.1 : 1.35), y = hy + H * 0.05, flat = trail ? 0.45 : 0.04;
        g.fillStyle = css(mix(c, '#fff2d8', 0.25)); g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w * flat, y - h); g.lineTo(x + w * flat * 0.6, y - h * 0.98); g.lineTo(x + w * 0.2, y); g.fill(); g.fillStyle = css(mix(c, '#3f4a7a', 0.2)); g.beginPath(); g.moveTo(x + w * 0.12, y); g.lineTo(x - w * 0.02 + w * flat * 0.4, y - h * 0.98); g.lineTo(x + w * flat * 0.6, y - h * 0.98); g.lineTo(x + w, y); g.fill();
        if (!trail && k === 0) { g.fillStyle = css('#fffdf4', 0.85); g.beginPath(); g.moveTo(x - w * 0.24, y - h * 0.77); g.lineTo(x, y - h); g.lineTo(x + w * 0.24, y - h * 0.77); g.lineTo(x + w * 0.1, y - h * 0.82); g.lineTo(x, y - h * 0.72); g.lineTo(x - w * 0.1, y - h * 0.83); g.fill(); } }
    });
    // Collines de l'arrière vers l'avant
    const ys = [0.27, 0.35, 0.445, 0.555, 0.68, 0.81, 0.93], crests = ys.map((y, i) => { const p1 = R() * TAU, p2 = R() * TAU, a = 0.022 + i * 0.004; return (x) => H * (y - 0.035 - a * Math.sin((x / W) * 4.2 + p1) - a * 0.5 * Math.sin((x / W) * 9.5 + p2)); });
    crests.forEach((f, i) => {
      const hz = 0.52 * Math.pow(1 - i / 6, 1.4), lit = mix(mix(ground, '#ffeea6', 0.42), haze, hz), mid = mix(ground, haze, hz * 0.9), dk = mix(mix(ground, deep, 0.62), haze, hz * 0.8), bot = H * (ys[i + 1] || 1.06);
      g.save(); g.beginPath(); g.moveTo(-2, H + 2); for (let x = -2; x <= W + 4; x += 5) g.lineTo(x, f(x)); g.lineTo(W + 4, H + 2); g.closePath(); const gr = g.createLinearGradient(0, f(W * 0.5) - H * 0.03, 0, bot); gr.addColorStop(0, css(lit)); gr.addColorStop(0.4, css(mid)); gr.addColorStop(1, css(dk)); g.fillStyle = gr; g.fill(); g.clip();
      for (let j = 0; j < 7; j++) { const x = R() * W, y = f(x) + R() * H * 0.12; D.dab(g, x, y, W * (0.08 + R() * 0.12), H * (0.012 + R() * 0.02), -0.05 + R() * 0.1, R() > 0.45 ? lit : dk, 0.28); }
      // Champs cultivés, en bandes
      if (i > 0 && i < 6 && !space) for (let j = 0; j < 2; j++) { const x = R() * W, y = f(x) + H * 0.035, fw = W * (0.09 + R() * 0.08), fh = H * 0.03 * (0.7 + i * 0.16), c = [mix('#f0d36a', haze, hz), mix('#c9dc74', haze, hz), mix(trail ? '#c98a52' : '#8fbf5a', haze, hz)][Math.floor(R() * 3)]; g.save(); g.translate(x, y); g.transform(1, (R() - 0.5) * 0.12, -0.5 + R(), 1, 0, 0); g.fillStyle = css(c, 0.85); g.fillRect(-fw / 2, 0, fw, fh); g.strokeStyle = css(mix(c, deep, 0.35), 0.55); g.lineWidth = Math.max(0.7, H * 0.0028); for (let q = 1; q < 6; q++) { g.beginPath(); g.moveTo(-fw / 2 + (fw * q) / 6, 0); g.lineTo(-fw / 2 + (fw * q) / 6, fh); g.stroke(); } g.restore(); }
      for (let j = 0; j < 150; j++) { const x = R() * W, y = f(x) + Math.pow(R(), 1.3) * H * 0.16, s = (1.6 + i * 0.75) * (0.6 + R()); D.dab(g, x, y, s * 1.6, s * 0.42, (R() - 0.5) * 0.5, R() > 0.5 ? lit : dk, 0.3); }
      g.strokeStyle = css(mix(lit, '#fffbe0', 0.5), 0.75); g.lineWidth = 0.8 + i * 0.2; g.beginPath(); for (let x = -2; x <= W + 4; x += 5) g.lineTo(x, f(x) + 0.6); g.stroke(); g.restore();
    });
    const strip = (P, w, c, al) => { g.fillStyle = css(c, al); P.forEach(([x, y]) => { const q = w * persp(y) * H; g.beginPath(); g.ellipse(x * W, y * H, q, q * 0.52, 0, 0, TAU); g.fill(); }); };
    const dense = (P) => { const o = []; for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < 6; j++) o.push([lerp(P[i][0], P[i + 1][0], j / 6), lerp(P[i][1], P[i + 1][1], j / 6)]); return o; };
    const rv = dense(G.river), pt = dense(G.path), water = mix(pal.water, space ? '#8ff0e0' : '#6cc3e4', 0.35);
    strip(rv, 0.04, mix(deep, ground, 0.3), 1); strip(rv, 0.034, mix(water, '#2f6fa0', 0.3), 1); strip(rv.map(([x, y]) => [x, y - 0.004]), 0.026, water, 1); for (let i = 0; i < 40; i++) { const p = rv[Math.floor(R() * rv.length)]; D.dab(g, p[0] * W + (R() - 0.5) * 8, p[1] * H + (R() - 0.5) * H * 0.02, (3 + R() * 8) * persp(p[1]), 0.8, 0, '#ffffff', 0.65); }
    const earth = trail ? '#f3dba8' : space ? '#e6dcea' : '#f1dcab', edge = trail ? '#a9713f' : space ? '#6f6a94' : '#b08a55'; strip(pt, 0.026, edge, 1); strip(pt, 0.0205, earth, 1); for (let i = 0; i < 130; i++) { const p = pt[Math.floor(R() * pt.length)], q = persp(p[1]) * H; D.dab(g, p[0] * W + (R() - 0.5) * q * 0.03, p[1] * H + (R() - 0.5) * q * 0.016, 1 + R() * 3.4, 0.7 + R() * 0.7, 0, R() > 0.5 ? '#fff6dc' : edge, 0.5); }
    // Pont où le sentier croise la rivière
    let bp = null, bd = 9; G.path.forEach((p, i) => G.river.forEach((q) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < bd && i > K && i < K * 4) { bd = d; bp = [p, G.path[i + 2] || p]; } }));
    if (bp && bd < 0.05) { const s = H * 0.075 * persp(bp[0][1]), a = Math.atan2((bp[1][1] - bp[0][1]) * H, (bp[1][0] - bp[0][0]) * W); g.save(); g.translate(bp[0][0] * W, bp[0][1] * H); g.rotate(a); D.form(g, D.hex(space ? '#b9b6d2' : '#b57f52'), s * 0.4, () => g.roundRect(-s, -s * 0.34, s * 2, s * 0.68, s * 0.1)); g.strokeStyle = 'rgba(80,50,40,0.5)'; g.lineWidth = s * 0.05; for (let i = -4; i < 5; i++) { g.beginPath(); g.moveTo(i * s * 0.22, -s * 0.34); g.lineTo(i * s * 0.22, s * 0.34); g.stroke(); } g.strokeStyle = css(space ? '#7d7aa8' : '#7f4f35'); g.lineWidth = s * 0.12; [-0.36, 0.36].forEach((k) => { g.beginPath(); g.moveTo(-s, k * s); g.lineTo(s, k * s); g.stroke(); }); g.restore(); }
    // Arbres et reliefs : lutins peints une fois, posés en bosquets
    const fb = mix(pal.foliage, space ? '#3f8f8a' : '#4c8f42', 0.55), fol = [mix(fb, '#d9e27a', 0.42), fb, mix(fb, '#1d4038', 0.55)], bloom = meta === 'garden' ? ['#ffe3ea', '#f6b0c4', '#cd7f9f'] : r === 2 ? ['#f6cf6a', '#e0903e', '#9c4b31'] : fol, SP = 90, sprites = [0, 1, 2, 3].map((k) => { const q = D.layer(SP, SP, 2); D.tree(q.g, SP / 2, SP * 0.95, SP * 0.86, k === 1 ? bloom.map((c) => D.mix(c, c, 0)) : trail && k > 1 ? ['#a3bf6c', '#6b9455', '#3f6a4b'].map((c) => D.hex(c)) : fol, 40 + k + r * 5, { kind: trail && k > 1 ? 'cactus' : !trail && k === 3 && meta !== 'garden' ? 'pine' : 'round' }); return q.c; });
    const far = (x, y, d) => pt.every((p, i) => i % 3 || Math.hypot((p[0] - x) * 1.1, (p[1] - y) * 1.6) > d * persp(y)) && rv.every((p, i) => i % 3 || Math.hypot(p[0] - x, (p[1] - y) * 1.5) > d * 0.9 * persp(y)), things = [];
    // Un arbre ne cache jamais le sentier ni une étape
    const clear = (x, y, q) => { const z = q * persp(y); return pt.every((p, i) => i % 3 || Math.abs(p[0] - x) * (W / H) > z * 0.62 || p[1] > y + 0.012 || p[1] < y - z * 1.02); };
    for (let h = 0; h < 40; h++) { const hx = R() * 1.04 - 0.02, hq = 0.29 + R() * 0.72, n = 2 + Math.floor(R() * 4); for (let i = 0; i < n; i++) { const x = hx + (R() - 0.5) * 0.13, y = hq + (R() - 0.5) * 0.05; if (y > 0.27 && y < 1.03 && far(x, y, 0.052) && clear(x, y, 0.13)) things.push({ y, x, k: R() < 0.13 ? 'rock' : 'tree', v: Math.floor(R() * 4), s: 0.095 + R() * 0.045 }); } }
    for (let i = 0; i < 14; i++) { const x = R(), y = 0.33 + R() * 0.55; if (far(x, y, 0.075) && clear(x, y, 0.08) && things.every((t) => Math.hypot(t.x - x, t.y - y) > 0.05)) things.push({ x, y, k: space ? 'gem' : 'house', s: space ? 0.09 : 0.062, v: i }); }
    const e = G.P[5]; things.push({ x: e[0] + (G.flip ? -0.16 : 0.16), y: e[1] - 0.012, k: 'mark', s: 0.24 }); G.P.forEach((p, i) => things.push({ x: p[0] + (i === 5 ? 0 : (i % 2 ? -0.066 : 0.066) * persp(p[1])), y: p[1] - 0.018, k: 'node', s: i === 5 ? 0.115 : 0.092, v: types[i] }));
    things.sort((a, b) => a.y - b.y).forEach((o) => {
      const x = o.x * W, y = o.y * H, s = o.s * H * persp(o.y), hz = clamp((0.42 - o.y) * 1.6, 0, 0.3);
      if (o.k !== 'node') { g.fillStyle = 'rgba(34,52,60,0.2)'; g.beginPath(); g.ellipse(x + s * 0.16, y, s * 0.36, s * 0.09, 0, 0, TAU); g.fill(); }
      if (o.k === 'tree') g.drawImage(sprites[o.v], x - s * 0.52, y - s, s * 1.04, s * 1.04);
      else if (o.k === 'rock') [[0, 0.26, 0.2], [0.2, 0.16, 0.12]].forEach(([a, w, h]) => { D.dab(g, x + a * s, y - h * 0.5 * s, w * s, h * s, 0, mix(pal.rock, '#4a4a60', 0.25), 1); D.dab(g, x + (a - 0.05) * s, y - h * 0.8 * s, w * 0.7 * s, h * 0.55 * s, -0.2, mix(pal.rock, '#fff6e0', 0.5), 1); });
      else if (o.k === 'gem') { const c = ['#8ff0e0', '#c9b3ff', '#ffd38a'][o.v % 3]; D.glow(g, x, y - s * 0.3, s * 0.8, c, 0.4); [[-0.16, 0.5, -0.2], [0.14, 0.62, 0.16], [0, 0.85, 0]].forEach(([a, h, t]) => D.form(g, D.hex(c), s * 0.5, () => { g.moveTo(x + (a - 0.09) * s, y); g.lineTo(x + (a - 0.1 + t * 0.3) * s, y - h * 0.75 * s); g.lineTo(x + (a + t * 0.4) * s, y - h * s); g.lineTo(x + (a + 0.1 + t * 0.3) * s, y - h * 0.7 * s); g.lineTo(x + (a + 0.09) * s, y); g.closePath(); })); }
      else if (o.k === 'house') D.house(g, x, y, s, ['#d2694b', '#4f86a6', '#d99a48', '#8c5a72'][o.v % 4], D.TONES.day, { chimney: o.v % 2 });
      else if (o.k === 'mark') landmark(g, meta, x, y, s, r); else marker(g, o.v, x, y, s, meta);
      if (hz && o.k === 'tree') D.dab(g, x, y - s * 0.4, s * 0.45, s * 0.45, 0, haze, hz * 0.35);
    });
    // Lumière du matin en haut à gauche ; nuit bleue en thème sombre
    g.save(); g.globalCompositeOperation = 'soft-light'; const li = g.createRadialGradient(W * 0.1, 0, 0, W * 0.1, 0, W * 1.1); li.addColorStop(0, 'rgba(255,240,180,0.75)'); li.addColorStop(1, 'rgba(60,70,120,0.28)'); g.fillStyle = li; g.fillRect(0, 0, W, H); if (night) { g.globalCompositeOperation = 'multiply'; g.fillStyle = '#7484bd'; g.fillRect(0, 0, W, H); } g.restore();
    // Bord irrégulier, comme une peinture sur papier
    g.save(); g.globalCompositeOperation = 'destination-out'; const rough = (x, y, a, b) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fill(); }; for (let x = 0; x < W; x += 7) { rough(x, -1, 6 + R() * 8, 2.5 + R() * 4); rough(x, H + 1, 6 + R() * 8, 2.5 + R() * 4); } for (let y = 0; y < H; y += 6) { rough(0, y, 2.5 + R() * 4, 6 + R() * 7); rough(W, y, 2.5 + R() * 4, 6 + R() * 7); } g.restore();
    return L.c;
  }
  // La suite du sentier dort sous une mer de nuages : deux nappes de cumulus peints qui dérivent
  function paintFog(W, H, dpr, r, step, night) {
    const D = Dw(), G = geometry(r), T = night ? Object.assign({}, D.TONES.night, { light: '#b9c6ea', cmid: '#7f90c4', shade: '#4d5c94' }) : Object.assign({}, D.TONES.day, { shade: '#a9bfdc' }), R = D.rng(50 + r), L = [0, 1].map(() => D.layer(W, H, Math.min(1.5, dpr))), C = [];
    for (let y = 0.34; y < 1.05; y += 0.085) for (let x = -0.02; x < 1.05; x += 0.17) { const cx = x + (R() - 0.5) * 0.09, cy = y + (R() - 0.5) * 0.03; let u = 0, bd = 9; G.path.forEach((p, j) => { const d = Math.hypot(p[0] - cx, (p[1] - cy + 0.03) * 1.7); if (d < bd) { bd = d; u = j / K; } }); const a = clamp((u - step - 0.75) * 1.6, 0, 1); if (a > 0.2) C.push([cx, cy, a, 0.3 + R() * 0.16]); }
    C.sort((a, b) => a[1] - b[1]).forEach(([x, y, a, w], i) => { const g = L[i % 2].g, z = persp(y) * 0.95; g.save(); g.globalAlpha = 0.55 + 0.4 * a; cloudAt(g, (x - (w * z) / 2) * W, y * H + H * 0.03, w * z * W, w * z * W * 0.44 * (0.7 + 0.5 * a), T, i * 3 + r, night ? 'n' : 'd'); g.restore(); });
    return L.map((l) => l.c);
  }
  const typesOf = (meta, r) => [0, 1, 2, 3, 4, 5].map((n) => { const x = A.nodeOf(meta, r + '-' + n); return x ? x.type : ['recit', 'epreuve', 'rencontre', 'tresor', 'epreuve', 'gardien'][n]; });
  const worldOf = (r) => { const u = APP.universe(); return u && Array.isArray(u.worlds) ? u.worlds[r] || null : null; };
  const rankOf = (prof) => { try { return APP.rankIdx(APP.levelOf(prof.xp || 0)); } catch (e) { return 0; } };
  const ageOf = (prof) => (prof.birth ? clamp((Date.now() - new Date(prof.birth)) / 3.15576e10, 18, 100) || 30 : 30);
  function actor(prof, x) { const h = (x && x.hero) || (LS.Hero ? LS.Hero.clean(prof.game && prof.game.hero) : {}), m = A.metaOf(prof), gid = h.gear && h.gear[m], ok = gid && LS.Hero && LS.Hero.unlocked(m, rankOf(prof)).includes(gid); return Object.assign({ gear: ok ? gid : null, metaphor: m, age: ageOf(prof), still: still(), wind: 0.6 }, A.lookOf(prof), x, { hero: h }); }

  const bases = new Map(); // cartes, nuages et nappes déjà peints : redessiner l'écran ne repeint rien
  const cached = (k, fn) => { let c = bases.get(k); if (!c) { c = fn(); bases.set(k, c); if (bases.size > 24) bases.delete(bases.keys().next().value); } return c; };
  const walk = {}; // dernière position dessinée du héros, par univers et région
  function mountMap(cv, prof, opt) {
    const s = A.state(prof), o = opt || {}, r = o.region == null ? s.region : o.region, here = r === s.region && !s.ended, past = r < s.region || s.ended, step = here ? s.step : past ? 6 : -1, key = prof.id + s.meta + r + ':' + s.map.loop, night = dark(); let base = null, fog = null, bk = '', phase = 0, moving = false;
    const target = clamp(step, 0, 5); let u = here && walk[key] != null && !o.mini ? walk[key] : target; const cloud = [[0.2, 0.55, 0.3], [0.8, 0.8, 0.24]];
    return stage(cv, (g, W, H, t, dt, S) => {
      const k = W + 'x' + H; if (k !== bk) { bk = k; const wd = worldOf(r); base = cached([k, S.dpr, s.meta, r, wd && wd.id, night].join('|'), () => paintMap(W, H, S.dpr, s.meta, r, wd, typesOf(s.meta, r), night)); fog = step < 5 && !o.mini ? cached(['f', k, S.dpr, r, step, night].join('|'), () => paintFog(W, H, S.dpr, r, step, night)) : null; }
      const D = Dw(), G = geometry(r); g.drawImage(base, 0, 0, W, H); g.globalCompositeOperation = 'source-atop';
      if (!still() && !o.mini) cloud.forEach(([x, y, w], i) => { const X = (((x + t * 0.012 * (i + 1)) % 1.6) - 0.3) * W, gr = g.createRadialGradient(X, y * H * 2.2, 0, X, y * H * 2.2, w * W); gr.addColorStop(0, 'rgba(30,50,90,0.16)'); gr.addColorStop(1, 'rgba(30,50,90,0)'); g.save(); g.scale(1, 0.45); g.fillStyle = gr; g.fillRect(X - w * W, 0, w * W * 2, H * 2.3); g.restore(); });
      // Lanternes des étapes franchies, halo de l'étape en cours
      G.P.forEach((p, i) => { const q = persp(p[1]) * H, x = p[0] * W, y = p[1] * H; if (i < step) { D.glow(g, x, y, q * 0.1, '#ffcf5c', night ? 0.85 : 0.6); [-1, 1].forEach((d) => { const lx = x + d * q * 0.034, ly = y + q * 0.008; D.glow(g, lx, ly - q * 0.03, q * 0.045, '#ffb93e', 0.7 + Math.sin(t * 3 + i + d) * 0.1); D.form(g, D.hex('#ffe08a'), q * 0.05, () => g.ellipse(lx, ly - q * 0.028, q * 0.012, q * 0.016, 0, 0, TAU)); }); } else if (i === step && !o.mini) { const a = 0.5 + 0.5 * Math.sin(t * 2.4); g.strokeStyle = D.css('#fff6c8', 0.9 - a * 0.5); g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, q * (0.05 + a * 0.02), q * (0.026 + a * 0.01), 0, 0, TAU); g.stroke(); } });
      if (step <= 5) { const e = G.P[5], q = persp(e[1]) * H; D.brume(g, e[0] * W, e[1] * H - q * 0.01, q * 0.17, t, 0.85); }
      if (fog) { g.globalAlpha = 0.95; g.drawImage(fog[0], Math.sin(t * 0.22) * W * 0.012, 0, W, H); g.globalAlpha = 0.8; g.drawImage(fog[1], Math.sin(t * 0.17 + 2) * W * 0.018, Math.cos(t * 0.2) * 2, W, H); g.globalAlpha = 1; }
      if (here && !o.mini) { const d = target - u; if (Math.abs(d) > 0.004 && !still()) { u += Math.sign(d) * Math.min(Math.abs(d), dt * 0.42); phase += dt * 7.5; moving = true; } else { u = target; moving = false; } walk[key] = u; const p = posAt(G, u), n = posAt(G, Math.min(5, u + 0.05)), h = H * 0.2 * persp(p[1]); if (night) D.glow(g, p[0] * W, p[1] * H - h * 0.4, h * 0.9, '#ffd98a', 0.45); D.person(g, actor(prof, { x: p[0] * W, y: p[1] * H + H * 0.006, h, dir: n[0] < p[0] - 0.0005 ? -1 : 1, t, phase, pose: moving ? 'walk' : s.camped ? 'sit' : 'idle' })); }
      if (step < 0) { g.fillStyle = night ? 'rgba(60,72,112,0.62)' : 'rgba(226,232,240,0.66)'; g.fillRect(0, 0, W, H); }
      g.globalCompositeOperation = 'source-over';
    }, { slow: true });
  }

  /* ---------- Dés : icosaèdre et cube, projection simple, faces ombrées et chiffres gravés ---------- */
  const V3 = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; } };
  const app3 = (M, v) => M.map((r) => V3.dot(r, v)), mul3 = (P, Q) => P.map((r) => [0, 1, 2].map((j) => r[0] * Q[0][j] + r[1] * Q[1][j] + r[2] * Q[2][j]));
  const rot = (ax, a) => { const [x, y, z] = V3.unit(ax), c = Math.cos(a), s = Math.sin(a), k = 1 - c; return [[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]]; };
  const SOLID = {};
  function solid(n) {
    if (SOLID[n]) return SOLID[n]; let V = []; const F = [];
    if (n === 20) { const p = (1 + Math.sqrt(5)) / 2; [-1, 1].forEach((a) => [-p, p].forEach((b) => { V.push([0, a, b], [a, b, 0], [b, 0, a]); })); const d = (i, j) => Math.hypot(...V3.sub(V[i], V[j])); for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (d(i, j) < 2.1 && d(j, k) < 2.1 && d(i, k) < 2.1) F.push([i, j, k]); }
    else { [-1, 1].forEach((x) => [-1, 1].forEach((y) => [-1, 1].forEach((z) => V.push([x, y, z])))); [0, 1, 2].forEach((ax) => [-1, 1].forEach((s) => { const o = [0, 1, 2].filter((q) => q !== ax); F.push([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const v = [0, 0, 0]; v[ax] = s; v[o[0]] = a; v[o[1]] = b; return V.findIndex((q) => q.join() === v.join()); })); })); }
    V = V.map(V3.unit); const faces = F.map((f) => { const c = V3.mul(f.reduce((s, i) => V3.add(s, V[i]), [0, 0, 0]), 1 / f.length), top = n === 20 ? V[f[0]] : V3.mul(V3.add(V[f[0]], V[f[1]]), 0.5); return { f, c, n: V3.unit(c), up: V3.unit(V3.sub(top, c)) }; }); let k = 1;
    faces.forEach((f) => { if (f.num) return; const o = faces.find((q) => V3.dot(q.n, f.n) < -0.99); f.num = k; o.num = n + 1 - k; k++; }); return (SOLID[n] = { V, faces });
  }
  // Orientation où la face « num » regarde vers nous, chiffre droit
  function facing(n, num) { const f = solid(n).faces.find((x) => x.num === num) || solid(n).faces[0], r = V3.cross(f.n, f.up); return mul3(rot([1, 0.25, 0], n === 20 ? 0.16 : 0.34), mul3(rot([0, 1, 0], n === 20 ? -0.12 : -0.3), [r, V3.mul(f.up, -1), f.n])); }
  const TINT = { die: ['#2f6f86', '#143c55', '#fff4d4'], crit: ['#f7c948', '#b9711c', '#4a2306'], fumble: ['#8d8f98', '#4a4b57', '#f5f4f0'], win: ['#4b9c63', '#1f5a3f', '#fff8dc'], fate: ['#8a5aa8', '#43275f', '#fff0d0'] };
  function hull(P) { P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h = (Q) => { const s = []; Q.forEach((p) => { while (s.length > 1 && c(s[s.length - 2], s[s.length - 1], p) <= 0) s.pop(); s.push(p); }); s.pop(); return s; }; return h(P).concat(h(P.slice().reverse())); }
  function drawDie(g, n, M, x, y, R, tint, main) { // main : chiffre obtenu, mis en avant une fois le dé posé
    const D = Dw(), S = solid(n), P = S.V.map((v) => app3(M, v)), [c1, c2, ink] = TINT[tint] || TINT.die, L = V3.unit([-0.5, -0.75, 0.62]), poly = (pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); };
    S.faces.map((f) => ({ f, n: app3(M, f.n), c: app3(M, f.c) })).filter((q) => q.n[2] > 0.02).sort((a, b) => a.c[2] - b.c[2]).forEach((q) => {
      const lum = clamp(V3.dot(q.n, L), -0.2, 1), base = D.mix(c2, c1, clamp(0.25 + lum * 0.85, 0, 1)), pts = q.f.f.map((i) => [x + P[i][0] * R, y + P[i][1] * R]), top = pts.reduce((a, p) => (p[1] < a[1] ? p : a)), low = pts.reduce((a, p) => (p[1] > a[1] ? p : a)), gr = g.createLinearGradient(top[0], top[1], low[0], low[1]); gr.addColorStop(0, D.css(D.mix(base, '#fff6d8', 0.12 + Math.max(0, lum) * 0.3))); gr.addColorStop(1, D.css(D.mix(base, c2, 0.3)));
      poly(pts); g.fillStyle = gr; g.fill(); g.lineJoin = 'round'; g.strokeStyle = D.css(D.mix(c1, '#fff6d8', 0.55), 0.85); g.lineWidth = Math.max(1, R * 0.028); g.stroke();
      if (q.n[2] > 0.28) { const u = app3(M, q.f.up), r = app3(M, V3.cross(q.f.n, q.f.up)), k = R * (n === 20 ? (main === q.f.num ? 0.6 : 0.4) : 0.82); g.save(); if (main && main !== q.f.num) g.globalAlpha *= 0.4; g.transform(r[0], r[1], -u[0], -u[1], x + q.c[0] * R, y + q.c[1] * R); g.fillStyle = D.css(ink, 0.35 + 0.65 * q.n[2]); g.font = '700 ' + k + 'px "Zen Maru Gothic", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(q.f.num), 0, k * 0.06); if (n === 20 && (q.f.num === 6 || q.f.num === 9)) g.fillRect(-k * 0.2, k * 0.42, k * 0.4, k * 0.07); g.restore(); }
    });
    poly(hull(P.map((p) => [x + p[0] * R, y + p[1] * R]))); g.strokeStyle = D.css(D.mix(c2, '#22141c', 0.6)); g.lineWidth = Math.max(1.6, R * 0.05); g.stroke();
  }
  // Lancer : list = [{ n, num, tint, dim }]. Le résultat est déjà connu et sauvegardé ; ici on ne fait que le montrer.
  function throwDice(list, instant, onDone) {
    const T = 1.25, S = { t: 0, over: false, sparks: [] }, fin = () => { if (S.over) return; S.over = true; onDone(); };
    if (still() || instant) { S.t = 9; setTimeout(fin, 0); } S.skip = () => { if (!S.over) { S.t = Math.max(S.t, T); fin(); } };
    S.draw = (g, W, H, dt) => {
      S.t += dt; const p = clamp(S.t / T, 0, 1), D = Dw(), n = list.length, R = Math.min(H * 0.29, 66) * (n > 1 ? 0.8 : 1), fade = clamp(S.t / 0.25, 0, 1); g.fillStyle = 'rgba(20,22,40,' + 0.5 * fade + ')'; g.fillRect(0, 0, W, H);
      list.forEach((d, i) => {
        const e = 1 - Math.pow(1 - p, 3), x = lerp(-R * 1.6 - i * 30, W / 2 + (i - (n - 1) / 2) * R * 2.5, e), gy = H * 0.52, up = Math.abs(Math.cos(p * Math.PI * 2.5)) * Math.pow(1 - p, 1.5) * H * 0.62, M = mul3(rot([0.55, 0.25 - i * 0.4, 1], -Math.pow(1 - p, 2) * (11 + i * 2)), facing(d.n, d.num)), late = clamp((S.t - T) / 0.35, 0, 1), pop = p >= 1 && late < 1 ? 1 + Math.sin(late * Math.PI) * 0.13 : 1, dim = d.dim && late > 0.4;
        g.fillStyle = 'rgba(10,12,26,' + (0.45 - (up / H) * 0.4) + ')'; g.beginPath(); g.ellipse(x + R * 0.12, gy + R * 1.02, R * (0.95 - (up / H) * 0.5), R * 0.2, 0, 0, TAU); g.fill();
        if (p >= 1 && !dim) { if (d.tint === 'crit') { g.save(); g.translate(x, gy); g.rotate(S.t * 0.35); for (let q = 0; q < 12; q++) { g.rotate(TAU / 12); g.fillStyle = 'rgba(255,222,120,' + 0.32 * late * (q % 2 ? 1 : 0.55) + ')'; g.beginPath(); g.moveTo(-R * 0.1, -R * 0.8); g.lineTo(R * 0.1, -R * 0.8); g.lineTo(R * 0.3, -R * 2.3); g.lineTo(-R * 0.3, -R * 2.3); g.fill(); } g.restore(); D.glow(g, x, gy, R * 2.2, '#ffe27a', 0.85 * late); } else if (d.tint === 'fumble') D.glow(g, x, gy, R * 1.7, '#5b5870', 0.8 * late); else if (d.tint === 'win') D.glow(g, x, gy, R * 1.9, '#d9f7a0', 0.6 * late); }
        g.save(); if (dim) g.globalAlpha = 0.4; drawDie(g, d.n, M, x, gy - up, R * pop, p >= 1 ? d.tint : d.n === 6 ? 'fate' : 'die', p >= 1 ? d.num : 0); g.restore();
        if (d.tint === 'crit' && !d.dim && p >= 1 && !S.sparks.length && !still()) for (let q = 0; q < 34; q++) { const b = Math.random() * TAU, v = 60 + Math.random() * 150; S.sparks.push({ x, y: gy, vx: Math.cos(b) * v, vy: Math.sin(b) * v - 40, l: 1 + Math.random(), s: 1.5 + Math.random() * 3 }); }
      });
      S.sparks.forEach((q) => { q.l -= dt; q.vy += 90 * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.l > 0) { g.fillStyle = 'rgba(255,226,130,' + clamp(q.l, 0, 1) + ')'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + q.l * 3, r = i % 2 ? q.s * 0.35 : q.s * 1.5; g.lineTo(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r); } g.fill(); } });
      if (S.t > T + 0.3) fin();
    };
    return S;
  }

  /* ---------- Objets peints (24) : centrés en (0, 0), taille s ---------- */
  function drawItem(g, id, s) {
    const D = Dw(), F = (c, f) => D.form(g, D.hex(c), s, f), E = (c, x, y, rx, ry) => F(c, () => g.ellipse(x * s, y * s, rx * s, ry * s, 0, 0, TAU)), B = (c, x, y, rx, ry, l) => D.blob(g, x * s, y * s, rx * s, ry * s, D.hex(c), D.hex(l), s), RR = (c, x, y, w, h, r) => F(c, () => g.roundRect(x * s, y * s, w * s, h * s, (r || 0.04) * s)), leaf = (c, x, y, l, w, a) => D.leafAt(g, x * s, y * s, l * s, w * s, a, c, s);
    const Ln = (c, w, p) => { g.strokeStyle = c; g.lineWidth = w * s; g.lineCap = g.lineJoin = 'round'; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0] * s, q[1] * s) : g.moveTo(q[0] * s, q[1] * s))); g.stroke(); }, star = (c, x, y, r) => F(c, () => { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r; g.lineTo((x + Math.cos(a) * q) * s, (y + Math.sin(a) * q) * s); } g.closePath(); });
    const feather = (c, l) => { g.save(); g.rotate(0.6); F(c, () => { g.moveTo(0, 0.42 * s); g.quadraticCurveTo(-0.26 * s, 0, 0, -0.42 * s); g.quadraticCurveTo(0.24 * s, 0, 0, 0.42 * s); }); Ln(l, 0.03, [[0, 0.46], [0, -0.36]]); [-0.15, 0, 0.15].forEach((y) => { Ln(l, 0.015, [[0, y + 0.08], [-0.11, y]]); Ln(l, 0.015, [[0, y + 0.08], [0.11, y]]); }); g.restore(); };
    const I = {
      r_vig() { [-0.17, 0.17].forEach((x) => { F('#b9774a', () => { g.moveTo((x - 0.12) * s, -0.2 * s); g.quadraticCurveTo(x * s, -0.4 * s, (x + 0.12) * s, -0.2 * s); g.quadraticCurveTo((x + 0.14) * s, 0.36 * s, x * s, 0.38 * s); g.quadraticCurveTo((x - 0.14) * s, 0.36 * s, (x - 0.12) * s, -0.2 * s); }); Ln('#ffe9c0', 0.03, [[x - 0.1, -0.02], [x + 0.1, 0.06]]); }); leaf('#cfeef2', 0.24, -0.1, 0.24, 0.09, -0.7); leaf('#cfeef2', -0.24, -0.1, 0.24, 0.09, -2.44); },
      r_for() { g.lineWidth = 0.15 * s; g.strokeStyle = '#5a3a2c'; g.beginPath(); g.ellipse(0, 0.04 * s, 0.31 * s, 0.26 * s, 0, 0, TAU); g.stroke(); g.lineWidth = 0.095 * s; g.strokeStyle = '#a9764b'; g.stroke(); leaf('#7cbb5e', 0.12, -0.22, 0.26, 0.09, -0.6); leaf('#a6d174', -0.05, -0.24, 0.24, 0.09, -2.2); },
      r_vit() { B('#6fae5c', 0, 0.12, 0.28, 0.27, '#c9ea9c'); B('#6fae5c', 0, -0.17, 0.16, 0.15, '#c9ea9c'); RR('#8a5f42', -0.05, -0.42, 0.1, 0.13, 0.02); Ln('#d9604a', 0.05, [[-0.13, -0.06], [0.13, -0.06]]); E('#aee4f2', 0.08, 0.16, 0.06, 0.08); },
      r_esp() { Ln('#8a5f42', 0.1, [[0.14, 0.16], [0.36, 0.4]]); E('#e2b04a', -0.07, -0.07, 0.29, 0.29); E('#bfe8f5', -0.07, -0.07, 0.22, 0.22); star('#ffe27a', -0.07, -0.07, 0.14); },
      r_cal() { B('#8fa3a8', 0, 0.06, 0.36, 0.25, '#e3ecea'); g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 0.03 * s; g.beginPath(); for (let i = 0; i < 30; i++) { const a = i * 0.42, r = 0.007 * i; g.lineTo(Math.cos(a) * r * s, (0.05 + Math.sin(a) * r * 0.7) * s); } g.stroke(); [-0.12, 0.1].forEach((x) => Ln('rgba(130,180,195,0.9)', 0.025, [[x, -0.28], [x + 0.06, -0.34], [x, -0.42]])); },
      r_lie() { ['#e2573f', '#f0c24e', '#4f8fa6'].forEach((c, i) => { const p = () => { g.beginPath(); for (let k = 0; k <= 24; k++) { const v = k / 24, a = v * 9 + (i * TAU) / 3; g.lineTo((-0.32 + v * 0.64 + Math.cos(a) * 0.06) * s, (0.3 - v * 0.6 + Math.cos(a) * 0.08) * s); } g.stroke(); }; g.lineCap = 'round'; g.strokeStyle = '#4a3337'; g.lineWidth = 0.12 * s; p(); g.strokeStyle = c; g.lineWidth = 0.075 * s; p(); }); },
      r_aub() { for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, q = i % 2 ? 0.34 : 0.43; Ln('#f2b13c', 0.045, [[Math.cos(a) * 0.24, Math.sin(a) * 0.24], [Math.cos(a) * q, Math.sin(a) * q]]); } B('#f5a043', 0, 0, 0.23, 0.23, '#fff0b0'); star('#fffbe6', 0, 0, 0.12); },
      c_rub() { F('#8f6cc0', () => { g.moveTo(-0.05 * s, 0); g.lineTo(-0.24 * s, 0.4 * s); g.lineTo(-0.1 * s, 0.34 * s); g.lineTo(0.02 * s, 0.42 * s); g.lineTo(0.06 * s, 0); g.lineTo(0.2 * s, 0.38 * s); g.lineTo(0.28 * s, 0.26 * s); g.lineTo(0.06 * s, -0.02 * s); }); [-1, 1].forEach((d) => F('#b08ee0', () => { g.moveTo(0, -0.06 * s); g.quadraticCurveTo(d * 0.2 * s, -0.42 * s, d * 0.4 * s, -0.18 * s); g.quadraticCurveTo(d * 0.36 * s, 0.1 * s, 0, -0.02 * s); })); E('#8f6cc0', 0, -0.04, 0.08, 0.08); },
      c_ecl() { D.glow(g, 0, 0, s * 0.5, '#dfe8ff', 0.6); F('#e9efff', () => { g.arc(0, 0, 0.34 * s, 0.6, 4.6); g.quadraticCurveTo(-0.1 * s, 0.02 * s, Math.cos(0.6) * 0.34 * s, Math.sin(0.6) * 0.34 * s); }); star('#fff3b0', 0.2, -0.16, 0.1); },
      c_plu() { feather('#f4f1e6', '#b39b6c'); }, s_plu() { feather('#5f9ed6', '#e6f4ff'); },
      c_gre() { Ln('#c0503c', 0.06, [[-0.12, -0.4], [0, -0.22], [0.12, -0.4]]); B('#e4b13f', 0, 0.06, 0.28, 0.28, '#fff0a8'); Ln('#7a4d18', 0.04, [[-0.18, 0.12], [0.18, 0.12]]); E('#7a4d18', 0, 0.2, 0.045, 0.045); },
      t_lon() { g.save(); g.rotate(-0.55); RR('#b06f3a', -0.4, -0.09, 0.26, 0.18); RR('#d99a52', -0.16, -0.12, 0.28, 0.24); RR('#efbe6d', 0.1, -0.15, 0.28, 0.3); E('#bfe8f5', 0.38, 0, 0.045, 0.14); g.restore(); },
      t_bat() { const p = () => { g.beginPath(); g.moveTo(-0.24 * s, 0.42 * s); g.quadraticCurveTo(-0.02 * s, 0.05 * s, 0.1 * s, -0.22 * s); g.quadraticCurveTo(0.18 * s, -0.46 * s, 0.3 * s, -0.24 * s); g.stroke(); }; g.lineCap = 'round'; g.strokeStyle = '#4a3337'; g.lineWidth = 0.13 * s; p(); g.strokeStyle = '#a9764b'; g.lineWidth = 0.085 * s; p(); leaf('#8cc466', 0.06, -0.1, 0.22, 0.08, 0.3); },
      t_cor() { [0, 1, 2].forEach((i) => { g.strokeStyle = '#6d4a2c'; g.lineWidth = 0.11 * s; g.beginPath(); g.ellipse(0, (0.14 - i * 0.1) * s, (0.32 - i * 0.03) * s, 0.15 * s, 0, 0, TAU); g.stroke(); g.strokeStyle = '#ddb578'; g.lineWidth = 0.07 * s; g.stroke(); }); Ln('#ddb578', 0.07, [[0.28, 0.14], [0.4, 0.32]]); },
      t_lam() { D.glow(g, 0, 0.04 * s, s * 0.5, '#ffe08a', 0.75); g.strokeStyle = '#6d4a3b'; g.lineWidth = 0.035 * s; g.beginPath(); g.arc(0, -0.24 * s, 0.13 * s, Math.PI, 0); g.stroke(); RR('#fff0b8', -0.18, -0.2, 0.36, 0.46, 0.1); E('#f7c85a', 0, 0.03, 0.11, 0.13); RR('#8a5440', -0.21, -0.26, 0.42, 0.08); RR('#8a5440', -0.21, 0.24, 0.42, 0.08); },
      p_pai() { B('#d98f45', 0, 0.08, 0.36, 0.24, '#ffd996'); F('#f7b52f', () => { g.moveTo(-0.2 * s, -0.08 * s); g.quadraticCurveTo(0, -0.22 * s, 0.22 * s, -0.06 * s); g.quadraticCurveTo(0.2 * s, 0.08 * s, 0.12 * s, 0); g.quadraticCurveTo(0.02 * s, 0.12 * s, -0.08 * s, 0); g.quadraticCurveTo(-0.18 * s, 0.08 * s, -0.2 * s, -0.08 * s); }); },
      p_the() { E('#5d8f8a', 0.29, 0.06, 0.12, 0.12); E('#f3efe2', 0.29, 0.06, 0.06, 0.06); F('#6fa8a0', () => { g.moveTo(-0.3 * s, -0.1 * s); g.lineTo(0.28 * s, -0.1 * s); g.quadraticCurveTo(0.26 * s, 0.34 * s, 0, 0.34 * s); g.quadraticCurveTo(-0.28 * s, 0.34 * s, -0.3 * s, -0.1 * s); }); E('#c98b45', -0.01, -0.1, 0.29, 0.07); [-0.1, 0.08].forEach((x) => Ln('rgba(150,165,165,0.8)', 0.03, [[x, -0.22], [x + 0.05, -0.29], [x, -0.36], [x + 0.04, -0.43]])); },
      p_con() { RR('#7a2f58', -0.25, -0.16, 0.5, 0.52, 0.1); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(-0.19 * s, -0.1 * s, 0.06 * s, 0.36 * s); RR('#fff3d8', -0.15, 0.02, 0.3, 0.2, 0.03); B('#5b2350', 0, 0.12, 0.07, 0.07, '#b365a0'); F('#e2573f', () => { g.moveTo(-0.3 * s, -0.16 * s); g.lineTo(-0.24 * s, -0.34 * s); g.lineTo(0.24 * s, -0.34 * s); g.lineTo(0.3 * s, -0.16 * s); g.closePath(); }); },
      s_bou() { B('#d9e8ea', 0, 0, 0.34, 0.34, '#ffffff'); g.strokeStyle = '#a9c0c8'; g.lineWidth = 0.03 * s; g.beginPath(); g.arc(0, 0, 0.23 * s, 0, TAU); g.stroke(); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => E('#5b6b78', a * 0.08, b * 0.08, 0.035, 0.035)); },
      s_tic() { g.save(); g.rotate(-0.25); RR('#f0c56a', -0.4, -0.2, 0.8, 0.4, 0.05); Ln('#8a5a26', 0.02, [[0.16, -0.18], [0.16, 0.18]]); Ln('#8a5a26', 0.035, [[-0.3, -0.06], [0.04, -0.06]]); Ln('#8a5a26', 0.025, [[-0.3, 0.06], [-0.06, 0.06]]); star('#c0503c', 0.28, 0, 0.08); g.restore(); },
      s_boi() { RR('#a5533c', -0.34, -0.04, 0.68, 0.38, 0.04); F('#c9774e', () => { g.moveTo(-0.34 * s, -0.04 * s); g.lineTo(-0.26 * s, -0.34 * s); g.lineTo(0.42 * s, -0.34 * s); g.lineTo(0.34 * s, -0.04 * s); g.closePath(); }); E('#f0c24e', 0.4, 0.16, 0.06, 0.06); Ln('#ffe9b8', 0.035, [[-0.06, 0.22], [-0.06, 0.06], [0.1, 0.03], [0.1, 0.19]]); g.fillStyle = '#ffe9b8'; [[-0.1, 0.22], [0.06, 0.19]].forEach(([x, y]) => { g.beginPath(); g.ellipse(x * s, y * s, 0.05 * s, 0.035 * s, 0, 0, TAU); g.fill(); }); },
      s_car() { g.save(); g.rotate(0.14); RR('#fff8e6', -0.4, -0.28, 0.8, 0.56, 0.03); g.fillStyle = '#8fcbe0'; g.fillRect(-0.35 * s, -0.23 * s, 0.4 * s, 0.46 * s); g.fillStyle = '#f7c85a'; g.beginPath(); g.arc(-0.2 * s, -0.08 * s, 0.07 * s, 0, TAU); g.fill(); g.fillStyle = '#5fa35a'; g.beginPath(); g.moveTo(-0.35 * s, 0.23 * s); g.lineTo(-0.35 * s, 0.1 * s); g.quadraticCurveTo(-0.15 * s, -0.04 * s, 0.05 * s, 0.12 * s); g.lineTo(0.05 * s, 0.23 * s); g.fill(); RR('#d9604a', 0.24, -0.22, 0.11, 0.14, 0.01); [0, 0.08, 0.16].forEach((y) => Ln('#a9977a', 0.02, [[0.11, y], [0.34, y]])); g.restore(); },
      s_eto() { RR('#a9743f', -0.15, -0.44, 0.3, 0.12, 0.03); g.fillStyle = 'rgba(206,236,246,0.75)'; g.strokeStyle = '#5c7a88'; g.lineWidth = 0.035 * s; g.beginPath(); g.roundRect(-0.28 * s, -0.33 * s, 0.56 * s, 0.72 * s, 0.14 * s); g.fill(); g.stroke(); D.glow(g, 0, 0.06 * s, 0.34 * s, '#ffe27a', 0.95); star('#ffe27a', 0, 0.06, 0.19); Ln('rgba(255,255,255,0.8)', 0.035, [[-0.19, -0.2], [-0.19, 0.12]]); }
    }; if (Object.prototype.hasOwnProperty.call(I, id)) I[id]();
  }
  const itemCv = (id, cls) => `<canvas class="adv-item ${cls || ''}" data-item="${esc(id)}" width="112" height="112" aria-hidden="true"></canvas>`;
  const paintItems = (root) => { if (!Dw() || !Dw().form) return; root.querySelectorAll('canvas[data-item]').forEach((cv) => { const g = cv.getContext && cv.getContext('2d'); if (!g) return; g.setTransform(1, 0, 0, 1, 56, 56); g.clearRect(-56, -56, 112, 112); drawItem(g, cv.dataset.item, 100); }); };

  /* ---------- Décor d'étape : plan rendu s'il existe (LS.Film), sinon scène peinte par code ---------- */
  let VC = null; // un seul décor gardé en mémoire
  function vistaFor(W, H, dpr, meta, r) {
    const D = Dw(), w = worldOf(r), tone = dark() ? 'night' : ['dawn', 'day', 'day', 'dusk', 'dusk'][r] || 'day', key = [W, H, dpr, meta, r, tone, w && w.id].join('|'); if (VC && VC.key === key) return VC; if (VC) VC.V.free();
    return (VC = { key, tone, V: D.vista({ W, H, dpr, tone, season: D.seasonOfMonth(new Date().getMonth()), metaphor: meta, rank: r, world: w && w.sky ? { skyTop: w.sky.top, skyBot: w.sky.bot } : null, seed: 23 + r * 3, now: still() }) });
  }
  const npcOf = (id) => { const h = hashOf('npc' + id); return { hero: { skin: h % 6, hair: ['short', 'long', 'curly', 'bun', 'braid'][(h >> 3) % 5], hairColor: ['#1f1a17', '#4a2f1d', '#8a5a2b', '#b8481e', '#c9c9c9'][(h >> 6) % 5], main: ['#b5553f', '#4f7a5a', '#8a5a94', '#c08a35', '#3f7f8f'][(h >> 9) % 5], body: ['a', 'b', 'c'][(h >> 12) % 3] }, age: 26 + ((h >> 14) % 48) }; };
  function paintScene(g, W, H, t, dpr, prof, o) {
    const D = Dw(), meta = A.metaOf(prof), c = vistaFor(W, H, dpr, meta, o.r || 0), V = c.V; if (!V.ready) V.step(); const y = V.pathY + H * 0.03, h = H * (o.h || 0.62), moon = c.tone === 'night', type = o.type;
    V.draw(g, { cam: V.TW * 0.12 + (type === 'recit' ? t * 9 : 0), t, wind: 0.8, sun: { x: moon ? 0.78 : 0.2, y: 0.2, moon }, actors: () => {
      if (type === 'gardien') D.brume(g, W * 0.7, y - H * 0.02, H * 0.74, t, 0.9); if (type === 'tresor') chestBox(g, W * 0.64, y, H * 0.3, !!o.open); if (type === 'epreuve') marker(g, 'epreuve', W * 0.68, y, H * 0.34, meta); if (type === 'camp') marker(g, 'camp', W * 0.64, y, H * 0.46, meta);
      if (type === 'rencontre') { const n = npcOf(meta + o.id); D.person(g, { hero: n.hero, age: n.age, metaphor: meta, x: W * 0.64, y, h: h * 0.97, dir: -1, t: t + 2, pose: t % 9 < 1.6 ? 'wave' : 'idle', still: still(), wind: 0.6 }); }
      const pr = o.who || prof, a = actor(pr, { hero: o.hero, x: W * (o.x || 0.36), y, h, dir: 1, t, phase: t * 6, pose: o.pose || (type === 'recit' ? 'walk' : type === 'camp' ? 'sit' : 'idle') }); D.person(g, a);
    } });
  }
  // host : <div class="adv-stage"><canvas></div> ; renvoie { roll(list, instant, cb) , open() }
  function mountStage(host, prof, o) {
    const cv = host.querySelector('canvas'), meta = A.metaOf(prof), X = Object.assign({}, o); let film = null, dice = null, seal = null, skipFilm = null;
    const plate = !X.drawn && LS.Film ? LS.Film.pick('adv/' + meta + '/' + (X.r || 0), 'adv/' + X.type, 'act/' + X.type, meta === 'classic' ? 'home' : '') : null;
    const lay = (pl, o2) => { try { return LS.Film.mount(host, pl, Object.assign({ still: still(), onFail: () => { film = null; if (S) S.redraw(); } }, o2)); } catch (e) { return null; } }; if (plate) film = lay(plate, X.poster ? { still: true } : null);
    const S = stage(cv, (g, W, H, t, dt, Q) => { if (!film) paintScene(g, W, H, t, Q.dpr, prof, X); if (dice) dice.draw(g, W, H, dt); if (seal) paintSeal(g, W, H, (seal.t += dt || 1), seal); });
    host.addEventListener('click', () => { if (dice) dice.skip(); else if (skipFilm) skipFilm(); });
    return { roll(list, instant, cb) { if (!S || S.dead) { cb(); return; } dice = throwDice(list, instant, cb); S.redraw(); }, fate(res, instant, cb) { // dé de bois filmé ; le jeu grave le résultat sur la face quand il s'arrête
        const pl = LS.Film ? LS.Film.pick('adv/de') : null, plan = () => this.roll(res.dice.map((d, i) => ({ n: 6, num: d, dim: i !== res.dice.indexOf(res.die), tint: d === 6 ? 'crit' : d <= 2 ? 'fumble' : 'fate' })), instant, cb); if (!pl || !S || S.dead) { plan(); return; }
        let over = false, tm = 0; const end = () => { if (over) return; over = true; skipFilm = null; clearTimeout(tm); seal = { t: 0, num: res.die }; S.redraw(); cb(); }; if (still() || instant) { end(); return; }
        const old = film; film = lay(pl, { onEnd: end, onFail: () => { film = null; if (!over) { over = true; clearTimeout(tm); skipFilm = null; plan(); } } }); if (old) old.destroy(); if (!film) { plan(); return; } skipFilm = () => { const v = film && film.node; if (v && v.duration) { v.pause(); v.currentTime = Math.max(0, v.duration - 0.06); } end(); }; tm = setTimeout(end, 7000);
      }, clear() { dice = null; seal = null; if (S) S.redraw(); }, set(k, v) { X[k] = v; if (S) S.redraw(); } };
  }
  function paintSeal(g, W, H, t, o) { // chiffre doré posé sur le dé filmé (plan 16/9 recadré en « cover »)
    const D = Dw(), k = Math.max(W / 16, H / 9), x = W / 2 + 0.02 * k * 8, y = H / 2 + 0.05 * k * 9, a = clamp(t / 0.35, 0, 1), z = (1 + (1 - a) * 0.8) * k * 3.1; g.save(); g.globalAlpha = a; D.glow(g, x, y, k * 4, o.num <= 2 ? '#c9b8e8' : '#ffd36a', 0.85); g.font = '700 ' + z + 'px "Zen Maru Gothic", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = k * 0.5; g.strokeStyle = '#3a1d10'; g.strokeText(String(o.num), x, y); g.fillStyle = o.num <= 2 ? '#efe6ff' : '#ffe7a0'; g.fillText(String(o.num), x, y); g.restore();
  }
  const stageHtml = (cls) => `<div class="adv-stage ${cls || ''}"><canvas aria-hidden="true"></canvas></div>`;
  const save = (prof) => { APP.store.save(); APP.emit('adv', { prof }); };

  /* =========================================================
     CRÉATION DU PERSONNAGE : apparence, statistiques, mode
     ========================================================= */
  const BODY = { a: 'Fine', b: 'Moyenne', c: 'Large' }, HAIR = { none: 'Aucune', short: 'Courte', long: 'Longue', curly: 'Bouclée', bun: 'Chignon', braid: 'Tresse' };
  const HAIRC = [['#1f1a17', 'Noir'], ['#4a2f1d', 'Brun'], ['#8a5a2b', 'Châtain'], ['#d9a441', 'Blond'], ['#b8481e', 'Roux'], ['#c9c9c9', 'Gris'], ['#3a5fcd', 'Bleu'], ['#c2408f', 'Rose']], MAINC = [['#3a6fd0', 'Bleu'], ['#d64545', 'Rouge'], ['#2e9e6b', 'Vert'], ['#8a5cd6', 'Violet'], ['#e08a1e', 'Orange'], ['#2a2f3a', 'Anthracite'], ['#d4b021', 'Jaune'], ['#1a9a9a', 'Turquoise']];
  function openCreate(prof) {
    const s0 = A.state(prof), again = s0.created, start = A.startStats(prof), auto = {}; A.STATS.forEach((k) => { auto[k] = again ? s0.adv.base.auto[k] : start[k].score; });
    const st = { step: 0, hero: LS.Hero.clean(Object.assign(again ? {} : { g: prof.sex === 'F' ? 'f' : prof.sex === 'M' ? 'm' : 'x' }, prof.game && prof.game.hero)), pts: Object.assign({}, again ? s0.adv.base.pts : {}), mode: s0.mode }, meta = s0.meta, rank = rankOf(prof), left = () => A.POINTS - A.STATS.reduce((x, k) => x + (st.pts[k] || 0), 0);
    const ghost = () => Object.assign({}, prof, { game: Object.assign({}, prof.game, { adv: Object.assign({}, prof.game.adv, { base: { day: again ? s0.adv.base.day : A.dk(), auto, pts: st.pts } }) }) });
    const back = APP.sheet(again ? 'Refaire mon personnage' : 'Crée ton personnage', `<div class="gf adv-wiz"><ol class="adv-dots" aria-hidden="true"><li></li><li></li><li></li></ol>${stageHtml('tall')}<div data-wiz></div></div><div class="sheet-foot"><button type="button" class="gf-btn alt" data-prev></button><button type="button" class="gf-btn" data-next></button></div>`);
    const view = { type: 'portrait', r: 0, drawn: true, hero: st.hero, who: ghost(), h: 0.86, x: 0.5, pose: 'idle' }, sc = mountStage(back.querySelector('.adv-stage'), prof, view), box = back.querySelector('[data-wiz]'), prev = back.querySelector('[data-prev]'), next = back.querySelector('[data-next]');
    const opt = (k, v, l, on) => `<button type="button" class="hero-opt" data-k="${k}" data-v="${esc(v)}" aria-pressed="${on}">${esc(l)}</button>`, sw = (k, v, hex, l, on) => `<button type="button" class="hero-sw" data-k="${k}" data-v="${esc(v)}" aria-pressed="${on}" aria-label="${esc(l)}" title="${esc(l)}" style="background:${esc(hex)}"></button>`, grp = (t, h) => `<fieldset class="hero-group"><legend>${t}</legend><div class="hero-opts">${h}</div></fieldset>`;
    let drawn = 0;
    function draw() {
      const h = st.hero, sb = back.querySelector('.sheet-body'); if (sb && drawn !== st.step) sb.scrollTop = 0; drawn = st.step; back.querySelector('.adv-stage').classList.toggle('low', st.step > 0); back.querySelectorAll('.adv-dots li').forEach((li, i) => li.classList.toggle('on', i <= st.step)); prev.textContent = st.step ? 'Retour' : 'Annuler'; next.textContent = st.step < 2 ? 'Continuer' : again ? 'Enregistrer' : 'Commencer l\'aventure';
      if (st.step === 0) { const gear = LS.Hero.GEAR[meta].filter((x) => x.rank <= rank); box.innerHTML = `<h3 class="gf-title">À quoi ressembles-tu ?</h3><div class="adv-looks">${grp('Personnage', [['f', 'Féminin'], ['m', 'Masculin'], ['x', 'Neutre']].map(([x, n]) => opt('g', x, n, h.g === x)).join(''))}${grp('Silhouette', LS.Hero.BODIES.map((b) => opt('body', b, BODY[b], h.body === b)).join(''))}${grp('Teinte de peau', LS.Hero.SKINS.map((x, i) => sw('skin', i, x, 'Teinte ' + (i + 1), h.skin === i)).join(''))}${grp('Coiffure', LS.Hero.HAIRS.map((x) => opt('hair', x, HAIR[x], h.hair === x)).join(''))}${grp('Couleur des cheveux', HAIRC.map(([x, n]) => sw('hairColor', x, x, n, h.hairColor === x)).join(''))}${grp('Tenue', MAINC.map(([x, n]) => sw('main', x, x, n, h.main === x)).join(''))}${grp('Accessoire', opt('gear', '', 'Aucun', !h.gear[meta]) + gear.map((x) => opt('gear', x.id, x.name, h.gear[meta] === x.id)).join(''))}</div>`; }
      else if (st.step === 1) box.innerHTML = `<h3 class="gf-title">Tes forces de départ</h3><p class="adv-p">${again ? 'Ton départ est gardé. Tu peux seulement répartir tes 3 points autrement.' : 'Elles viennent de tes habitudes actuelles. Ensuite, seuls tes objectifs les feront monter.'}</p><p class="adv-left" aria-live="polite"><b>${left()}</b> <span>à répartir</span></p><ul class="adv-start">${A.STATS.map((k) => { const p = st.pts[k] || 0, x = start[k]; return `<li class="gf-stat"><span class="adv-sname">${svg(STAT[k].i)}<b>${STAT[k].n}</b></span><span class="adv-pm"><button type="button" class="gf-btn alt" data-minus="${k}" ${p ? '' : 'disabled'} aria-label="${'Retirer un point : ' + STAT[k].n}">−</button><b class="adv-num">${auto[k] + p}</b><button type="button" class="gf-btn alt" data-plus="${k}" ${left() ? '' : 'disabled'} aria-label="${'Ajouter un point : ' + STAT[k].n}">+</button></span>${again ? '' : `<span class="adv-why">${x.low ? '<b>Belle marge de progression</b> ' : ''}<span>${esc(x.why)}</span></span>`}</li>`; }).join('')}</ul>`;
      else box.innerHTML = `<h3 class="gf-title">Comment veux-tu jouer ?</h3>${modesHtml(st.mode)}<p class="adv-p small">Tu pourras changer à tout moment. Maladie, garde, vacances : le mode Repos met tout en pause.</p>`;
    }
    const press = (k) => box.querySelectorAll(`[data-k="${k}"]`).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(k === 'gear' ? st.hero.gear[meta] || '' : st.hero[k]))));
    back.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || !back.contains(b)) return; const d = b.dataset;
      if (d.k) { if (d.k === 'gear') { if (d.v) st.hero.gear[meta] = d.v; else delete st.hero.gear[meta]; } else st.hero[d.k] = d.k === 'skin' ? +d.v : d.v; press(d.k); sc.set('hero', st.hero); }
      else if (d.plus || d.minus) { const k = d.plus || d.minus, v = (st.pts[k] || 0) + (d.plus ? 1 : -1); if (v >= 0 && (d.minus || left() > 0)) { st.pts[k] = v; draw(); sc.set('who', ghost()); const n = box.querySelector(`[data-${d.plus ? 'plus' : 'minus'}="${k}"]`); if (n && !n.disabled) n.focus({ preventScroll: true }); } }
      else if (d.mode) { st.mode = d.mode; box.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.mode === st.mode))); }
      else if (d.prev != null) { if (!st.step) APP.closeSheet(); else { st.step--; draw(); } }
      else if (d.next != null) {
        if (st.step < 2) { st.step++; draw(); sc.set('pose', st.step === 2 ? 'wave' : 'idle'); return; }
        A.create(prof, st.pts); A.setMode(prof, st.mode); prof.game.hero = LS.Hero.clean(st.hero); save(prof); APP.emit('hero', { prof }); APP.closeSheet(); if (again) APP.toast('Personnage enregistré'); else openStep(prof);
      }
    });
    draw(); return back;
  }
  const modesHtml = (cur) => `<div class="adv-modes" role="group" aria-label="Mode de jeu">${Object.keys(A.MODES).map((k) => `<button type="button" class="gf-btn alt adv-mode" data-mode="${k}" aria-pressed="${cur === k}"><b>${A.MODES[k].name}</b><span>${A.MODES[k].text}</span></button>`).join('')}</div>`;

  /* =========================================================
     ÉTAPE : illustration, choix, dé, résultat
     ========================================================= */
  const RES = { crit: 'Réussite éclatante !', win: 'Réussi !', fail: 'Raté', fumble: 'Complication…', story: 'La route continue' };
  const itemCard = (id, i) => { const it = A.ITEM[id]; return `<div class="adv-found" data-rarity="${it.rarity}"><span class="gf-slot" data-rarity="${it.rarity}">${itemCv(id)}</span><span><b>${it.name}</b><em>${RAR[it.rarity]}</em><span>${it.text}</span></span></div>`; };
  function notice(prof, title, html, btns, scene) { const back = APP.sheet(title, `<div class="gf adv-step">${stageHtml()}${html}<div class="adv-acts">${btns}</div></div>`); const sc = mountStage(back.querySelector('.adv-stage'), prof, scene); return { back, sc }; }
  const on = (back, sel, fn) => { const b = back.querySelector(sel); if (b) b.addEventListener('click', fn); };
  function openStep(prof) {
    const s = A.state(prof); if (!s.created) { openCreate(prof); return; } if (s.fate) { openFate(prof); return; }
    const u = LS.AdventureData && LS.AdventureData[s.meta];
    if (s.ended) { const { back } = notice(prof, u ? u.title : 'L\'Aventure', `<p class="adv-text">${esc(u && u.end ? u.end : 'Tu as traversé toutes les régions.')}</p><p class="adv-p">Tu peux repartir du début avec tes objets : la difficulté monte de 1. Un autre univers t'attend aussi, avec sa propre histoire.</p>`, '<button type="button" class="gf-btn" data-again>Repartir pour un tour</button>', { type: 'sommet', r: 4, pose: 'victory' }); on(back, '[data-again]', () => { A.restart(prof); save(prof); APP.closeSheet(); }); return; }
    if (s.camped) { const { back } = notice(prof, 'Pause au camp', `<p class="adv-text">Tu souffles près du feu. Rien n'est perdu : ta route t'attend exactement où tu l'as laissée.</p><p class="adv-p"><b>${s.down ? s.down.n : 0} / 2</b> <span>objectifs faits pour repartir tout de suite. Sinon, 3 cœurs reviennent demain matin.</span></p>`, `${Object.keys(s.bag).some((k) => A.ITEM[k].use === 'heal') ? '<button type="button" class="gf-btn" data-bag>Manger une provision</button>' : ''}<button type="button" class="gf-btn alt" data-close>D'accord</button>`, { type: 'camp', r: s.region }); on(back, '[data-bag]', () => openBook(prof, 'bag')); return; }
    if (!s.node) { APP.toast('Cette histoire arrive bientôt'); return; }
    if (!s.actions) { const { back } = notice(prof, 'Reprends ton souffle', `<p class="adv-text">Chaque petit geste réel te fait avancer ici.</p><p class="adv-p"><b>${s.xpToNext} XP</b> <span>avant ta prochaine action.</span></p>`, '<button type="button" class="gf-btn" data-go>Voir mes objectifs</button><button type="button" class="gf-btn alt" data-close>Plus tard</button>', { type: 'repos', r: s.region }); on(back, '[data-go]', () => { APP.closeSheet(); location.hash = '#now'; setTimeout(() => { const h = document.querySelector('[data-slot="habits-today"]'); if (h) h.scrollIntoView({ block: 'start', behavior: still() ? 'auto' : 'smooth' }); }, 350); }); return; }
    const n = s.node, reg = u.regions[s.region], intro = s.step === 0 ? `<p class="adv-intro">${esc(s.region === 0 ? u.intro : reg.intro)}</p>` : '';
    const choice = (c, i) => { if (!A.STATS.includes(c.stat)) return `<button type="button" class="gf-btn adv-solo" data-c="${i}">${esc(c.label)}</button>`; const k = A.chance(prof, c.stat, c.dc); return `<button type="button" class="gf-btn alt adv-choice" data-c="${i}"><span class="adv-clabel">${esc(c.label)}</span><span class="adv-odds">${svg(STAT[c.stat].i)}<b>${STAT[c.stat].n}</b> <b>${sgn(k.total)}</b> <i>·</i> <b class="adv-pct" data-lv="${k.pct >= 65 ? 'hi' : k.pct >= 40 ? 'mid' : 'lo'}">${k.pct} %</b></span></button>`; };
    const back = APP.sheet(n.title, `<div class="gf adv-step">${stageHtml()}<div class="adv-line"><span class="adv-type">${TYPE[n.type] || ''}</span><span class="adv-line-r">${hearts(s.hearts, s.heartsMax)}</span></div>${intro}<p class="adv-text">${esc(n.text)}</p>${fxHtml(s.fx)}<div data-zone class="adv-choices">${n.choices.map(choice).join('')}</div>${s.map.tries ? '<p class="adv-p small">Deuxième essai : même en cas d\'échec, tu passeras.</p>' : ''}<div class="sr-only" aria-live="assertive" data-live></div></div>`);
    const sc = mountStage(back.querySelector('.adv-stage'), prof, { type: n.type, r: s.region, id: s.at, h: n.type === 'gardien' ? 0.5 : 0.62 }), zone = back.querySelector('[data-zone]'), live = back.querySelector('[data-live]');
    let busy = false; zone.addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (!b || busy) return; busy = true; const r = A.choose(prof, +b.dataset.c); if (!r.ok) { APP.closeSheet(); openStep(prof); return; } save(prof); show(r); });
    function show(r) {
      const done = () => { if (!back.isConnected) return; if (r.result === 'story' && r.items.length) sc.set('open', true); result(r); };
      if (!r.roll) { done(); return; } zone.innerHTML = '<p class="adv-p adv-wait">Le dé roule…</p>'; back.querySelector('.adv-stage').scrollIntoView({ block: 'nearest' });
      sc.roll([{ n: 20, num: r.roll.die, tint: r.result === 'fail' ? 'die' : r.result }], A.state(prof).fast, done);
    }
    function result(r) {
      const s2 = A.state(prof), k = r.roll, sum = k ? k.mod + k.bonus : 0, good = r.passed === 'win'; const hb = back.querySelector('.adv-line-r'); if (hb) hb.innerHTML = hearts(r.hearts, r.max);
      const f = k ? `<p class="adv-sum"><b>${k.die}</b> <span>${sgn(sum).charAt(0)} ${Math.abs(sum)} (${STAT[k.stat].n})</span> <span>= ${k.total}</span> <span class="adv-need">il fallait ${k.dc}</span></p>` : '';
      const gains = [r.coins ? `<span class="adv-chip good">+${r.coins} pièces</span>` : '', r.lost ? `<span class="adv-chip bad">−${r.lost} cœur${r.lost > 1 ? 's' : ''}</span>` : '', r.healed ? '<span class="adv-chip good">Cœurs remplis</span>' : ''].join('');
      const extra = r.passed === 'mixed' ? '<p class="adv-p">Tu passes quand même, un peu de boue sur les bottes.</p>' : r.regionDone ? `<p class="adv-p"><b>Région franchie !</b> <span>${esc(r.ended ? '' : u.regions[Math.min(4, s2.region)].name)}</span></p>` : !r.hearts ? '<p class="adv-p">Plus de cœurs : retour au camp pour souffler.</p>' : '';
      const w = r.canReroll ? A.ITEM[r.canReroll] : null, more = s2.actions > 0 && !s2.camped;
      zone.innerHTML = `<div class="adv-result" data-r="${r.result}"><h3 tabindex="-1">${r.result === 'story' && r.items.length ? 'Trésor trouvé !' : RES[r.result]}</h3>${f}<p class="adv-text">${esc(r.text)}</p>${extra}${gains ? `<div class="adv-chips">${gains}</div>` : ''}${r.items.map(itemCard).join('')}<div class="adv-acts">${w ? `<button type="button" class="gf-btn" data-re>${itemCv(w.id, 'sm')}<span>Relancer le dé</span></button>` : ''}${more || r.ended ? `<button type="button" class="gf-btn ${w ? 'alt' : ''}" data-more>${r.passed ? 'Continuer' : 'Réessayer'}</button>` : ''}<button type="button" class="gf-btn alt" data-close>Voir la carte</button></div></div>`;
      paintItems(zone); live.textContent = tr(RES[r.result]) + ' ' + tr(r.text); const h = zone.querySelector('h3'); if (h) { h.focus({ preventScroll: true }); zone.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' }); }
      on(zone, '[data-re]', () => { const q = A.reroll(prof); if (!q.ok) return; save(prof); show(q); }); on(zone, '[data-more]', () => openStep(prof)); if (good && LS.FX && LS.FX.burst && r.regionDone) { const b = back.querySelector('.adv-stage').getBoundingClientRect(); LS.FX.burst(b.left + b.width / 2, b.top + b.height / 2, { particles: 'petals', intensity: 2 }); }
    }
  }
  const fxHtml = (fx) => (fx.length ? `<ul class="adv-fx">${fx.map((f) => `<li class="${f.bad ? 'bad' : 'good'}"><b>${f.name}</b> <span>${sgn(f.v)}</span> <span>encore ${f.n} jet${f.n > 1 ? 's' : ''}</span></li>`).join('')}</ul>` : '');

  /* ---------- Dé du destin, coffre ---------- */
  const FATE = { brume: ['La brume s\'est posée sur toi', 'Tes 3 prochains jets ont −2. Deux objectifs dans la même journée la chassent.'], sac: ['Ton sac pèse un peu', 'Tes 2 prochains jets ont −1. Deux objectifs dans la même journée l\'allègent.'], repos: ['Ce repos t\'a fait du bien', 'Tes 3 prochains jets ont +1.'], none: ['Rien de cassé', 'La route t\'a simplement attendu. Tu reprends où tu en étais.'] };
  function openFate(prof) {
    const s = A.state(prof), f = s.fate; if (!f) { openStep(prof); return; } const gift = f.kind === 'gift';
    const { back, sc } = notice(prof, 'Te revoilà !', `<div data-zone><p class="adv-text">${gift ? 'Quelqu\'un a laissé un paquet pour toi au bord du sentier.' : 'La route a un peu changé en ton absence. Un dé va dire comment.'}</p>${gift ? '' : `<p class="adv-p">${f.dice === 2 ? 'Mode Héroïque : deux dés, le plus bas compte.' : 'Quoi qu\'il arrive, tu ne perds ni XP, ni objets, ni étape franchie.'}</p>`}<div class="adv-acts"><button type="button" class="gf-btn" data-roll>${gift ? 'Ouvrir le cadeau' : 'Lancer le dé du destin'}</button></div></div><div class="sr-only" aria-live="assertive" data-live></div>`, '', { type: gift ? 'tresor' : 'de', r: s.region, pose: 'idle', poster: true });
    on(back, '[data-roll]', () => {
      const r = A.rollFate(prof); if (!r.ok) { APP.closeSheet(); return; } save(prof); const zone = back.querySelector('[data-zone]'), live = back.querySelector('[data-live]');
      const end = () => { if (!back.isConnected) return; const T = r.kind === 'gift' ? ['Un cadeau de bienvenue', ''] : FATE[r.fx || 'none']; zone.innerHTML = `<div class="adv-result" data-r="${r.fx && A.FX[r.fx].bad ? 'fail' : 'win'}"><h3 tabindex="-1">${T[0]}</h3>${r.dice && r.dice.length > 1 ? `<p class="adv-p">Tes deux dés : ${r.dice.join(' et ')}</p>` : ''}${T[1] ? `<p class="adv-text">${T[1]}</p>` : ''}${r.item ? itemCard(r.item) : ''}<div class="adv-acts"><button type="button" class="gf-btn" data-more>Reprendre la route</button></div></div>`; paintItems(zone); live.textContent = T.map(tr).join('. '); zone.querySelector('h3').focus({ preventScroll: true }); on(zone, '[data-more]', () => openStep(prof)); };
      if (r.kind === 'gift') { sc.set('open', true); end(); return; } zone.innerHTML = '<p class="adv-p adv-wait">Le dé roule… touche l\'image pour passer.</p>'; sc.fate(r, s.fast, end);
    });
  }
  function openChest(prof) {
    const s = A.state(prof), r = A.openChest(prof); if (!r.ok) return; save(prof); const { back } = notice(prof, 'Un coffre sur ta route', `<div class="adv-result" data-r="crit"><h3>Trésor trouvé !</h3>${itemCard(r.item)}</div>`, '<button type="button" class="gf-btn" data-close>Ranger dans mon sac</button>', { type: 'tresor', r: s.region, open: true, pose: 'cheer' }); paintItems(back);
  }

  /* =========================================================
     CARNET : carte des régions, sac, journal, options
     ========================================================= */
  const TABS = [['map', 'Carte'], ['bag', 'Sac'], ['log', 'Journal'], ['opt', 'Options']], KEY = { relic: 'Relique', charm: 'Charme', tool: 'Outil' };
  function openBook(prof, tab) {
    let cur = tab || 'map', sel = null; const back = APP.sheet('L\'Aventure', `<div class="adv-tabs" role="tablist" aria-label="Rubriques de l'aventure">${TABS.map(([k, l]) => `<button type="button" role="tab" class="gf-tab" id="adv-t-${k}" data-tab="${k}" aria-controls="adv-panel">${l}</button>`).join('')}</div><div class="gf adv-book" id="adv-panel" role="tabpanel"></div>`), box = back.querySelector('#adv-panel');
    const draw = () => {
      const s = A.state(prof), u = LS.AdventureData && LS.AdventureData[s.meta]; back.querySelectorAll('[data-tab]').forEach((b) => { const o = b.dataset.tab === cur; b.setAttribute('aria-selected', String(o)); b.tabIndex = o ? 0 : -1; }); box.setAttribute('aria-labelledby', 'adv-t-' + cur);
      if (cur === 'map') { box.innerHTML = `<h3 class="gf-title">${esc(u ? u.title : 'Carte')}</h3><ol class="adv-regions">${[0, 1, 2, 3, 4].map((r) => { const g = u && u.regions[r], n = A.ORDER.filter((id) => id[0] === String(r) && s.map.done[id]).length, open = r <= s.region, w = worldOf(r); return `<li class="${open ? '' : 'far'}"><canvas class="adv-mini" data-r="${r}" aria-hidden="true"></canvas><div><b>${esc(g ? g.name : w ? w.name : '')}</b><span class="adv-steps" role="img" aria-label="${n} étapes sur 6">${[0, 1, 2, 3, 4, 5].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span><p>${open ? esc(g ? g.intro : '') : 'Encore dans la brume'}</p>${open && g ? `<p class="adv-boss"><span>Gardien</span> <b>${esc(g.boss)}</b></p>` : ''}</div></li>`; }).join('')}</ol>`; box.querySelectorAll('.adv-mini').forEach((cv) => mountMini(cv, prof, +cv.dataset.r)); }
      else if (cur === 'bag') {
        const ids = A.ITEMS.filter((i) => s.bag[i.id]), it = sel && s.bag[sel] ? A.ITEM[sel] : null, act = it ? (it.slot ? [s.worn[it.slot] === it.id ? 'Retirer' : 'Porter', 'equip'] : it.use && it.use !== 'reroll' ? ['Utiliser', 'use'] : null) : null;
        box.innerHTML = `<h3 class="gf-title">Équipement</h3><div class="adv-worn">${Object.keys(KEY).map((k) => { const id = s.worn[k]; return `<div><span class="gf-slot" ${id ? `data-rarity="${A.ITEM[id].rarity}"` : ''}>${id ? itemCv(id) : ''}</span><span>${id ? A.ITEM[id].name : KEY[k]}</span></div>`; }).join('')}</div><div class="adv-line"><h3 class="gf-title">Sac</h3><span class="adv-cnt">${ids.length} sur ${A.ITEMS.length}</span></div>${ids.length ? `<ul class="adv-bag">${ids.map((i) => `<li><button type="button" class="gf-slot" data-it="${i.id}" data-rarity="${i.rarity}" aria-pressed="${sel === i.id}" aria-label="${esc(i.name)}">${itemCv(i.id)}${s.bag[i.id] > 1 ? `<span class="adv-q">×${s.bag[i.id]}</span>` : ''}</button></li>`).join('')}</ul>` : '<p class="adv-p">Ton sac est encore vide. Un coffre peut apparaître quand tu coches un objectif.</p>'}<div class="adv-detail" aria-live="polite">${it ? `<div><b>${it.name}</b><em>${KIND[it.kind]} · ${RAR[it.rarity]}</em><p>${it.text}</p></div>${act ? `<button type="button" class="gf-btn" data-act="${act[1]}">${act[0]}</button>` : ''}` : ids.length ? '<p class="adv-p">Touche un objet pour le voir de près.</p>' : ''}</div>`; paintItems(box);
      } else if (cur === 'log') {
        const L = s.log.slice().reverse(), day = (k) => new Date(k + 'T12:00:00').toLocaleDateString(APP.LOC, { day: 'numeric', month: 'short' }), T = { fate: 'Dé du destin', chest: 'Coffre trouvé', gift: 'Cadeau de retour' };
        box.innerHTML = `<h3 class="gf-title">Journal de route</h3>${L.length ? `<ul class="adv-log">${L.map((l) => { const n = l.at ? A.nodeOf(l.m, l.at) : null, it = A.ITEM[l.it]; return `<li data-k="${esc(l.k)}"><time>${esc(day(l.d))}</time><div><b>${esc(n ? n.title : T[l.k] || '')}</b><span>${[RES[l.k] && l.k !== 'story' ? `<span>${RES[l.k]}</span>` : '', l.die ? `<span>Dé : ${+l.die}</span>` : '', l.fx && A.FX[l.fx] ? `<span>${A.FX[l.fx].name}</span>` : '', it ? `<span>${it.name}</span>` : ''].filter(Boolean).join(' · ')}</span></div></li>`; }).join('')}</ul>` : '<p class="adv-p">La première page t\'attend.</p>'}`;
      } else {
        const nf = APP.notif ? APP.notif.get() || {} : null, tg = (k, l, v, x) => `<div class="adv-row"><label for="adv-o-${k}"><b>${l}</b>${x ? `<span>${x}</span>` : ''}</label><span class="toggle"><input type="checkbox" id="adv-o-${k}" data-o="${k}" ${v ? 'checked' : ''}><span></span></span></div>`;
        box.innerHTML = `<h3 class="gf-title">Mode de jeu</h3>${modesHtml(s.mode)}<h3 class="gf-title">Repos</h3><p class="adv-p">Maladie, garde, vacances : rien ne se dégrade et aucun rappel ne part.</p>${s.resting ? `${stageHtml()}<p class="adv-p"><b>En repos jusqu'au ${esc(new Date(s.rest.until + 'T12:00:00').toLocaleDateString(APP.LOC, { day: 'numeric', month: 'long' }))}</b></p><button type="button" class="gf-btn alt" data-wake>Reprendre maintenant</button>` : `<div class="adv-rest"><label for="adv-until">Dernier jour de repos</label><input type="date" id="adv-until" min="${A.dk()}" max="${A.shift(A.dk(), 60)}" value="${A.shift(A.dk(), 6)}"><button type="button" class="gf-btn alt" data-rest>Me reposer</button></div>`}<h3 class="gf-title">Confort</h3>${tg('fast', 'Dés rapides', s.fast, 'Montre le résultat sans animation.')}${nf ? `<h3 class="gf-title">Notifications</h3>${tg('on', 'Autoriser les notifications', nf.on, 'Deux par jour au plus, jamais la nuit.')}${nf.on ? tg('adv', 'Actions prêtes à jouer', nf.adv) + tg('chest', 'Coffre à ouvrir', nf.chest) + tg('fate', 'Rappel doux avant un dé du destin', nf.fate) : ''}` : ''}<h3 class="gf-title">Personnage</h3><button type="button" class="gf-btn alt" data-redo>${s.created ? 'Refaire mon personnage' : 'Créer mon personnage'}</button>`; const sg = box.querySelector('.adv-stage'); if (sg) mountStage(sg, prof, { type: 'repos', r: s.region });
      }
    };
    back.addEventListener('keydown', (e) => { if (!e.target.closest('[role=tab]') || !/^Arrow(Left|Right)$/.test(e.key)) return; const i = TABS.findIndex(([k]) => k === cur); cur = TABS[(i + (e.key === 'ArrowRight' ? 1 : 3)) % 4][0]; draw(); back.querySelector('#adv-t-' + cur).focus(); });
    back.addEventListener('change', async (e) => { const k = e.target.dataset && e.target.dataset.o; if (!k) return; const v = e.target.checked; if (k === 'fast') { A.clean(prof).fast = v; save(prof); return; } const r = await APP.notif.set({ [k]: v }); if (back.isConnected) { if (k === 'on') draw(); if (v && r && !r[k]) APP.toast('Notifications refusées par l\'appareil'); } });
    back.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || !back.contains(b)) return; const d = b.dataset;
      if (d.tab) { cur = d.tab; draw(); } else if (d.it) { sel = d.it; draw(); const n = box.querySelector(`[data-it="${sel}"]`); if (n) n.focus({ preventScroll: true }); const q = box.querySelector('.adv-detail'); if (q) q.scrollIntoView({ block: 'nearest' }); }
      else if (d.act === 'equip') { A.equip(prof, sel); save(prof); draw(); } else if (d.act === 'use') { const r = A.useItem(prof, sel); if (r.ok) save(prof); APP.toast(r.ok ? 'C\'est fait' : { full: 'Tes cœurs sont déjà pleins', clear: 'Aucun malus à effacer', already: 'Déjà prêt pour ton prochain jet' }[r.reason] || 'Pas maintenant'); draw(); }
      else if (d.mode) { A.setMode(prof, d.mode); save(prof); draw(); } else if (d.rest != null) { const v = box.querySelector('#adv-until').value; if (A.setRest(prof, v)) { save(prof); draw(); APP.toast('Bon repos'); } else APP.toast('Choisis une date à venir'); } else if (d.wake != null) { A.setRest(prof, null); save(prof); draw(); } else if (d.redo != null) openCreate(prof);
    });
    draw(); return back;
  }
  const mountMini = (cv, prof, r) => mountMap(cv, prof, { region: r, mini: true });

  /* =========================================================
     CARTES : « L'Aventure » (Quêtes) et fiche de personnage (Maintenant)
     ========================================================= */
  function drawCard(el, prof) {
    const s = A.state(prof), u = LS.AdventureData && LS.AdventureData[s.meta], g = u && u.regions[s.region], w = worldOf(s.region), name = g ? g.name : w ? w.name : 'L\'Aventure', off = s.created && !s.actions && !s.fate && !s.camped && !s.ended;
    const label = !s.created ? 'Créer mon personnage' : s.fate ? (s.fate.kind === 'gift' ? 'Ouvrir ton cadeau de retour' : 'Lancer le dé du destin') : s.ended ? 'Voir la fin de l\'histoire' : s.camped ? 'Au camp' : off ? 'Gagner une action' : `Jouer (${s.actions})`;
    const line = !s.created ? 'Une histoire qui avance avec tes vrais petits gestes. Commence par créer ton personnage.' : s.fate ? 'Te revoilà ! La route a un peu changé.' : s.ended ? 'Histoire terminée. Bravo !' : s.camped ? 'Tu reprends des forces près du feu.' : off ? `Encore ${s.xpToNext} XP avant ta prochaine action.` : s.node ? s.node.title : 'Cette histoire arrive bientôt.';
    el.innerHTML = `<section class="gf adv-card" aria-label="L'Aventure"><div class="adv-map"><canvas role="img" aria-label="${esc(name)}"></canvas></div><div class="adv-side"><h2 class="gf-title">${esc(name)}</h2><p class="adv-next">${s.created && !off && !s.fate && !s.camped && !s.ended && s.node ? `<span class="adv-type">${TYPE[s.node.type]}</span> ` : ''}<span>${esc(line)}</span></p>${s.created ? `<div class="adv-line">${hearts(s.hearts, s.heartsMax)}${s.resting ? '<span class="adv-chip">En repos</span>' : `<span class="adv-steps" role="img" aria-label="${s.ended ? 6 : s.step} étapes sur 6">${[0, 1, 2, 3, 4, 5].map((i) => `<i class="${i < s.step ? 'on' : ''}"></i>`).join('')}</span>`}</div>${fxHtml(s.fx)}` : ''}<div class="adv-acts">${s.chestReady && s.created ? '<button type="button" class="gf-btn adv-gold" data-chest>Ouvrir le coffre</button>' : ''}<button type="button" class="gf-btn" data-play>${label}</button><button type="button" class="gf-btn alt" data-book>Carnet</button></div></div></section>`;
    on(el, '[data-play]', () => openStep(prof)); on(el, '[data-book]', () => openBook(prof)); on(el, '[data-chest]', () => openChest(prof)); mountMap(el.querySelector('canvas'), prof);
  }
  function drawChar(el, prof) {
    const s = A.state(prof), lvl = APP.levelOf ? APP.levelOf(prof.xp || 0) : 1, title = APP.titleOf ? APP.titleOf(lvl) : '', nx = A.nextLook(prof), S0 = s.created ? null : A.startStats(prof); el.classList.add('gf', 'adv-char');
    el.innerHTML = `<div class="adv-banner"><canvas class="adv-big" aria-hidden="true"></canvas><canvas class="adv-medal" role="img" aria-label="Ton personnage"></canvas></div><div class="adv-line adv-id"><div><h2>${esc(prof.name)}</h2><span>${esc(title)} · ${esc(APP.word('level', 'Niveau'))} ${lvl}</span></div>${s.created ? hearts(s.hearts, s.heartsMax) : ''}</div>
      <div class="adv-stats">${A.STATS.map((k) => { const q = s.stats[k], sc = S0 ? S0[k].score : q.score, m = Math.floor((sc - 10) / 2), rl = s.worn.relic && [k, '*'].includes(A.ITEM[s.worn.relic].stat) ? 1 : 0; return `<button type="button" class="gf-stat" data-st="${k}" aria-pressed="false"><span class="adv-sname">${svg(STAT[k].i)}<span>${STAT[k].n}</span></span><span class="adv-sval"><b>${sc}</b><em>${sgn(m + rl)}</em></span><span class="gf-bar"><i style="width:${S0 ? 0 : q.pct}%"></i></span></button>`; }).join('')}</div>
      <p class="adv-hint" aria-live="polite">Touche une statistique pour savoir comment la faire monter.</p>
      ${s.created ? `<div class="adv-gear"><button type="button" class="adv-slots" data-bag aria-label="Ouvrir mon sac">${['relic', 'charm', 'tool'].map((k) => { const id = s.worn[k]; return `<span class="gf-slot" ${id ? `data-rarity="${A.ITEM[id].rarity}"` : ''}>${id ? itemCv(id) : `<small>${KEY[k]}</small>`}</span>`; }).join('')}</button><div>${s.fx.length ? fxHtml(s.fx) : nx ? `<p class="adv-look"><span>Prochain changement visible :</span> <b>${nx.name}</b></p>` : ''}</div></div>` : '<button type="button" class="gf-btn" data-create>Créer mon personnage</button>'}`;
    const ban = el.querySelector('.adv-banner'), big = el.querySelector('.adv-big'), plate = LS.Film ? LS.Film.pick('portrait') : null; let film = null; const paint = () => stage(big, (g, W, H, t, dt, Q) => paintScene(g, W, H, t, Q.dpr, prof, { type: 'portrait', r: s.region, h: 0.9, x: 0.4 }), { slow: true });
    if (plate) try { film = LS.Film.mount(ban, plate, { still: still(), onFail: paint }); } catch (e) { film = null; } if (!film) paint();
    stage(el.querySelector('.adv-medal'), (g, W, H, t) => { const D = Dw(), gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#7fbfe6'); gr.addColorStop(0.62, '#e4f3ec'); gr.addColorStop(0.63, '#9cc96a'); gr.addColorStop(1, '#5c9a50'); g.fillStyle = gr; g.fillRect(0, 0, W, H); const h = H * 2.5; D.person(g, actor(prof, { x: W * 0.47, y: H * 0.1 + h, h, t, noShadow: true })); }, { slow: true }); paintItems(el);
    const hint = el.querySelector('.adv-hint'); el.querySelectorAll('[data-st]').forEach((b) => b.addEventListener('click', () => { el.querySelectorAll('[data-st]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); const k = b.dataset.st, q = s.stats[k]; hint.innerHTML = `<span>${STAT[k].how}</span>${s.created && q.next ? ` <b>Encore ${q.next} jour${q.next > 1 ? 's' : ''} pour +1.</b>` : ''}`; }));
    on(el, '[data-create]', () => openCreate(prof)); on(el, '[data-bag]', () => openBook(prof, 'bag'));
  }
  APP.slot('adventure', (el, prof) => drawCard(el, prof)); APP.slot('char-sheet', (el, prof) => drawChar(el, prof));

  /* ---------- Vie de l'app : XP, objectifs cochés, coffres ---------- */
  let timer = 0; const refresh = () => { clearTimeout(timer); timer = setTimeout(() => { const p = APP.active && APP.active(); if (!p) return; const a = document.querySelector('[data-slot="adventure"]'), c = document.querySelector('[data-slot="char-sheet"]'); if (a) drawCard(a, p); if (c) drawChar(c, p); }, 250); };
  APP.on('adv', refresh); APP.on('hero', refresh); APP.on('xp', refresh);
  APP.on('habit-done', (d) => {
    const prof = d && d.prof; if (!prof) return; const r = A.goalDone(prof, d.id); APP.store.save(); if (r.heart || r.chest || r.cleared || r.revived) APP.emit('adv', { prof }); if (!A.state(prof).created) return;
    const msg = r.chest ? 'Un coffre est apparu sur ta route !' : r.cleared ? 'La brume s\'est levée' : r.revived ? 'Tu reprends la route avec 3 cœurs' : ''; if (msg) setTimeout(() => APP.toast(msg), 2900); // laisse d'abord passer le message d'XP
  });
  APP.adventure = { open: () => openStep(APP.active()), book: (t) => openBook(APP.active(), t), create: () => openCreate(APP.active()) };
})();
