/* Lifespan — moteur « anime peint » (canvas 2D, aucune dépendance). docs/CONTRATS-ANIME.md.
   LS.Anime : décors peints par couches (ciel, cumulus, lointains, collines, prairie), herbe au vent, personnage articulé,
   compagnons et esprits. Tous les dessins sont originaux et générés par le code : aucune image externe.
   Les couches sont peintes une seule fois (étape par étape, sans bloquer l'écran), puis seulement recomposées à chaque image. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  const TAU = Math.PI * 2;
  // Android WebView avant la version 99 : roundRect n'existe pas et tout le dessin s'arrêterait
  const P2 = root.CanvasRenderingContext2D && root.CanvasRenderingContext2D.prototype;
  if (P2 && !P2.roundRect) P2.roundRect = function (x, y, w, h, r) { const q = Math.max(0, Math.min(+(Array.isArray(r) ? r[0] : r) || 0, Math.abs(w) / 2, Math.abs(h) / 2)); this.moveTo(x + q, y); this.arcTo(x + w, y, x + w, y + h, q); this.arcTo(x + w, y + h, x, y + h, q); this.arcTo(x, y + h, x, y, q); this.arcTo(x, y, x + w, y, q); this.closePath(); };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rng = (seed) => { let s = (seed * 2654435761) >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const hex = (h, d) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '')); if (!m) return d || [128, 128, 128]; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const C = (c) => (Array.isArray(c) ? c : hex(c));
  const mix = (a, b, t) => { a = C(a); b = C(b); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };
  const css = (c, a) => { c = C(c); return `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a == null ? 1 : Math.round(a * 1000) / 1000})`; };
  const INK = [58, 44, 48];

  /* ---------- Heures et saisons (logique pure) ---------- */
  const TONES = {
    day: { top: '#2f86d2', mid: '#79bdec', bot: '#dcf1ec', light: '#fffdf2', cmid: '#dbe8f4', shade: '#8fb0d3', haze: '#c3e0ec', sun: '#fff6cf', k: 0, tint: '#ffffff' },
    dawn: { top: '#7ba6dc', mid: '#f1c9c2', bot: '#ffeac6', light: '#fff3df', cmid: '#f8d2c1', shade: '#a99fca', haze: '#f3d8cb', sun: '#fff0c4', k: 0.16, tint: '#f2b9a0' },
    dusk: { top: '#4b66ae', mid: '#ee9f7f', bot: '#ffdb93', light: '#ffe7b8', cmid: '#f3a585', shade: '#86699f', haze: '#f0b68d', sun: '#ffe9a6', k: 0.34, tint: '#cf7247' },
    night: { top: '#0f1d47', mid: '#28467f', bot: '#6a8fb8', light: '#9db6dd', cmid: '#5a77ab', shade: '#2b427a', haze: '#46669a', sun: '#fdf8e2', k: 0.62, tint: '#1b3160' }
  };
  const SEASONS = {
    spring: { lit: '#b9dd72', base: '#77bb58', dark: '#3f8450', leaf: ['#9fd069', '#63a94f', '#35754a'], bloom: ['#ffe3ea', '#f6b0c4', '#cd7f9f'], fl: ['#ffffff', '#ffd2df', '#ffe07a'], bloomShare: 0.55 },
    summer: { lit: '#bfe063', base: '#62ab47', dark: '#2c7042', leaf: ['#8fc957', '#4a9646', '#235c3d'], bloom: ['#8fc957', '#4a9646', '#235c3d'], fl: ['#ffffff', '#f2604f', '#ffd65c'], bloomShare: 0 },
    autumn: { lit: '#f3d574', base: '#cda64b', dark: '#84703b', leaf: ['#f6bd55', '#dd8038', '#99482f'], bloom: ['#f28d5b', '#c9503b', '#83302f'], fl: ['#fff0c9', '#e98a4b', '#b65c8b'], bloomShare: 0.45 },
    winter: { lit: '#fbfcfa', base: '#d5e2ea', dark: '#92abc3', leaf: ['#e9f1f4', '#7fa3ac', '#41697b'], bloom: ['#fbfcfa', '#b9cedb', '#6d8ca4'], fl: ['#ffffff', '#cfe0f0', '#f3d9e4'], bloomShare: 0.3 }
  };
  // Saison d'un âge (Le Voyage) : une vie comme une année, sans fin brutale.
  const seasonOfAge = (a) => (a < 36 ? 'spring' : a < 56 ? 'summer' : a < 74 ? 'autumn' : 'winter');
  const toneOfAge = (a) => (a < 30 ? 'dawn' : a < 62 ? 'day' : a < 76 ? 'dusk' : 'night');
  const seasonOfMonth = (m, south) => { const k = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'][((m % 12) + 12) % 12]; return south ? { winter: 'summer', summer: 'winter', spring: 'autumn', autumn: 'spring' }[k] : k; };
  function toned(c, T, amt) { return T.k ? mix(c, T.tint, T.k * (amt == null ? 1 : amt)) : C(c); }

  /* ---------- Outils de peinture ---------- */
  function layer(w, h, dpr) {
    const c = root.document.createElement('canvas'); c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr));
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); return { c, g };
  }
  // Dessine un motif et sa copie de l'autre côté du raccord (couches qui se répètent sans couture).
  function wrapped(g, TW, x, r, fn) { fn(x); if (x - r < 0) fn(x + TW); if (x + r > TW) fn(x - TW); }
  // Touche de gouache : petite ellipse allongée, orientée, couleur légèrement variée.
  function dab(g, x, y, l, w, a, c, al) { g.fillStyle = css(c, al); g.beginPath(); g.ellipse(x, y, l, w, a, 0, TAU); g.fill(); }
  const vary = (c, R, k) => { const v = (R() - 0.5) * 2 * k; c = C(c); return [clamp(c[0] + v * 1.1, 0, 255), clamp(c[1] + v, 0, 255), clamp(c[2] + v * 0.7, 0, 255)]; };

  function paintSky(g, W, H, T, o) {
    const hz = H * 0.72, gr = g.createLinearGradient(0, 0, 0, hz), R = rng(3);
    gr.addColorStop(0, css(T.top)); gr.addColorStop(0.52, css(T.mid)); gr.addColorStop(1, css(T.bot));
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // Lavis : larges coups de pinceau presque invisibles
    for (let i = 0; i < 46; i++) { const y = R() * hz, c = mix(T.top, T.bot, clamp(y / hz + (R() - 0.5) * 0.24, 0, 1)); dab(g, R() * W, y, 50 + R() * 120, 5 + R() * 13, (R() - 0.5) * 0.12, c, 0.13); }
    if (o.tone === 'night' || o.space) for (let i = 0; i < (o.space ? 130 : 80); i++) { const y = Math.pow(R(), 1.5) * hz * 0.85, r = 0.4 + R() * R() * 1.5; g.fillStyle = css('#fff8e0', 0.35 + R() * 0.6); g.beginPath(); g.arc(R() * W, y, r, 0, TAU); g.fill(); }
  }
  // Cumulus d'été : volumes empilés de l'arrière vers l'avant, bords nets en haut, base fondue dans la brume.
  function cumulus(g, x, y, w, h, T, seed, dpr) {
    const pad = h * 0.4, L = layer(w + pad * 2, h + pad * 2, dpr), k = L.g, R = rng(seed), puffs = [];
    const peaks = [0, 1, 2].map(() => ({ x: 0.2 + R() * 0.6, h: 0.55 + R() * 0.45, w: 0.16 + R() * 0.16 })); peaks[0].h = 1;
    const env = (u) => { let m = 0.16 * Math.sin(Math.PI * u); peaks.forEach((p) => { m = Math.max(m, p.h * Math.exp(-Math.pow((u - p.x) / p.w, 2))); }); return m * Math.pow(Math.sin(Math.PI * clamp(u, 0.02, 0.98)), 0.35); };
    const n = Math.round(clamp(w / 1.7, 90, 230));
    for (let i = 0; i < n; i++) { const u = 0.04 + R() * 0.92, e = env(u), v = Math.pow(R(), 0.75) * e; puffs.push({ x: pad + u * w, y: pad + h * (1 - v), r: h * (0.045 + 0.13 * R() * R()) * (0.7 + 0.8 * (1 - v)), v, e }); }
    for (let i = 0; i <= 46; i++) { const u = 0.03 + (i / 46) * 0.94 + (R() - 0.5) * 0.02, e = env(u); puffs.push({ x: pad + u * w, y: pad + h * (1 - e * (0.93 + R() * 0.07)), r: h * (0.03 + R() * 0.05), v: e, e }); }
    puffs.sort((a, b) => a.y - b.y);
    // Corps plein, puis volumes : lumière franche en haut à gauche, ombre bleutée très douce dessous (pas de contour)
    puffs.forEach((p) => {
      const s = clamp(1 - p.v * 1.05, 0, 1), turn = clamp((p.x - pad) / w - 0.35, 0, 0.5), lit = mix(T.light, T.cmid, clamp(s * 0.6 + turn * 0.5, 0, 1)), sh = mix(T.cmid, T.shade, clamp(0.02 + s * 0.42 + turn * 0.45, 0, 1));
      const gr = k.createRadialGradient(p.x - p.r * 0.5, p.y - p.r * 0.62, p.r * 0.12, p.x - p.r * 0.1, p.y - p.r * 0.1, p.r * 1.15);
      gr.addColorStop(0, css(lit)); gr.addColorStop(0.5, css(mix(lit, sh, 0.22))); gr.addColorStop(1, css(mix(lit, sh, 0.78)));
      k.fillStyle = gr; k.beginPath(); k.ellipse(p.x, p.y, p.r * 1.12, p.r * 0.96, 0, 0, TAU); k.fill();
    });
    k.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 150; i++) { const p = puffs[Math.floor(R() * puffs.length)], up = p.v > p.e * 0.55; dab(k, p.x + (R() - 0.6) * p.r, p.y + (R() - 0.6) * p.r, p.r * (0.3 + R() * 0.5), p.r * (0.12 + R() * 0.16), -0.4 + R() * 0.6, up ? T.light : mix(T.cmid, T.shade, 0.35), up ? 0.4 : 0.22); }
    const b = k.createLinearGradient(0, pad + h * 0.45, 0, pad + h); b.addColorStop(0, css(T.shade, 0)); b.addColorStop(1, css(T.shade, 0.42)); k.fillStyle = b; k.fillRect(0, 0, w + pad * 2, h + pad * 2);
    k.globalCompositeOperation = 'destination-out';
    const e = k.createLinearGradient(0, pad + h * 0.78, 0, pad + h * 1.12); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,1)'); k.fillStyle = e; k.fillRect(0, 0, w + pad * 2, h + pad * 2);
    g.drawImage(L.c, x - pad, y - h - pad, w + pad * 2, h + pad * 2);
  }
  function wisp(g, x, y, w, T, seed) { const R = rng(seed); for (let i = 0; i < 16; i++) { const u = R() - 0.5; dab(g, x + u * w, y + (R() - 0.5) * w * 0.05, w * (0.08 + R() * 0.12), w * (0.006 + R() * 0.012), -0.04, T.light, 0.34); } }

  // Ciel d'orage à la gouache : larges masses gris chaud, ventres sombres, bords éclairés par-derrière.
  function stormSky(g, TW, H, T, R) {
    const lt = mix(T.light, '#c4b8ab', 0.5), md = mix(T.cmid, '#8b8790', 0.72), dk = mix(T.shade, '#565764', 0.74), soft = (x, y, rx, ry, c, a) => { wrapped(g, TW, x, rx, (q) => { g.save(); g.translate(q, y); g.scale(1, ry / rx); const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, css(c, a)); gr.addColorStop(0.62, css(c, a * 0.86)); gr.addColorStop(0.86, css(c, a * 0.3)); gr.addColorStop(1, css(c, 0)); g.fillStyle = gr; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore(); }); };
    for (let i = 0; i < 7; i++) { const cx = ((i + R() * 0.6) * TW) / 7, cy = H * (0.03 + (i % 3) * 0.1), w = H * (0.36 + R() * 0.3); for (let j = 0; j < 15; j++) { const u = (R() - 0.5) * 2, v = R(); soft(cx + u * w, cy + (v - 0.5) * H * 0.1, w * (0.2 + R() * 0.24), H * (0.035 + R() * 0.045), mix(v < 0.35 ? lt : md, md, R() * 0.6), 0.62); } for (let j = 0; j < 9; j++) soft(cx + (R() - 0.5) * 1.7 * w, cy + H * (0.035 + R() * 0.035), w * (0.18 + R() * 0.2), H * (0.018 + R() * 0.018), dk, 0.5); for (let j = 0; j < 7; j++) soft(cx + (R() - 0.5) * 1.9 * w, cy - H * (0.045 + R() * 0.02), w * (0.1 + R() * 0.12), H * 0.014, lt, 0.7); }
  }

  // Ligne de crête périodique : somme de sinus de fréquences entières sur la largeur du motif.
  const crest = (TW, base, amps, seed) => { const R = rng(seed), ph = amps.map(() => R() * TAU); return (x) => { let y = base; for (let i = 0; i < amps.length; i++) y -= amps[i][1] * Math.sin((x / TW) * TAU * amps[i][0] + ph[i]); return y; }; };
  function ridgePath(g, TW, H, f) { g.beginPath(); g.moveTo(-2, H + 2); for (let x = -2; x <= TW + 2; x += 5) g.lineTo(x, f(x)); g.lineTo(TW + 2, H + 2); g.closePath(); }
  function hill(g, TW, H, f, cols, R, o) {
    g.save(); ridgePath(g, TW, H, f);
    let top = H; for (let x = 0; x <= TW; x += 20) top = Math.min(top, f(x));
    const gr = g.createLinearGradient(0, top, 0, o.bottom || H); gr.addColorStop(0, css(cols[0])); gr.addColorStop(0.45, css(cols[1])); gr.addColorStop(1, css(cols[2])); g.fillStyle = gr; g.fill(); g.clip();
    // Grandes plages d'ombre et de lumière (nuages qui passent sur la prairie)
    for (let i = 0; i < (o.patches || 0); i++) { const x = R() * TW, y = f(x) + R() * R() * (H - f(x)) * 0.8, r = 40 + R() * 110, lit = R() > 0.45; wrapped(g, TW, x, r, (q) => dab(g, q, y, r, r * 0.16, -0.06, lit ? cols[0] : cols[2], 0.2)); }
    for (let i = 0; i < o.dabs; i++) {
      const x = R() * TW, d = Math.pow(R(), 1.4), y = f(x) + d * (H - f(x)), s = (o.size || 3) * (0.5 + d * 1.2), a = Math.atan2(f(x + 4) - f(x - 4), 8);
      const c = vary(mix(cols[0], cols[2], clamp(d * 0.9 + (R() - 0.5) * 0.7, 0, 1)), R, 9); wrapped(g, TW, x, s * 3, (q) => dab(g, q, y, s * (1 + R()), s * 0.3, a + (R() - 0.5) * 0.5, c, 0.5));
    }
    // Liseré de lumière sur la crête
    g.strokeStyle = css(mix(cols[0], '#fffbe0', 0.45), 0.6); g.lineWidth = o.rim || 1.6; g.beginPath(); for (let x = -2; x <= TW + 2; x += 5) g.lineTo(x, f(x) + 0.8); g.stroke();
    g.restore();
  }
  // Arbre peint : amas de feuillage en trois tons et feuilles éparses sur la silhouette.
  function tree(g, x, y, s, cols, seed, o) {
    const R = rng(seed), kind = (o && o.kind) || 'round', trunk = (o && o.trunk) || [92, 66, 58];
    g.save(); g.lineCap = 'round';
    if (kind === 'pine') {
      g.strokeStyle = css(trunk); g.lineWidth = s * 0.06; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - s * 0.5); g.stroke();
      for (let i = 0; i < 6; i++) { const u = i / 5, yy = y - s * (0.2 + u * 0.72), ww = s * 0.3 * (1 - u * 0.82); for (let j = 0; j < 9; j++) { const v = (j / 8 - 0.5) * 2; dab(g, x + v * ww, yy + Math.abs(v) * s * 0.07, s * 0.075, s * 0.045, v * 0.7, vary(v < -0.1 ? cols[0] : v < 0.5 ? cols[1] : cols[2], R, 10), 1); } }
      g.restore(); return;
    }
    if (kind === 'cactus') {
      const seg = (x0, y0, x1, y1, w) => { g.strokeStyle = css(cols[2]); g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = css(cols[1]); g.lineWidth = w * 0.6; g.beginPath(); g.moveTo(x0 - w * 0.12, y0); g.lineTo(x1 - w * 0.12, y1); g.stroke(); };
      seg(x, y, x, y - s * 0.7, s * 0.15); seg(x, y - s * 0.3, x + s * 0.2, y - s * 0.3, s * 0.1); seg(x + s * 0.2, y - s * 0.3, x + s * 0.2, y - s * 0.5, s * 0.1); seg(x, y - s * 0.38, x - s * 0.18, y - s * 0.38, s * 0.09); seg(x - s * 0.18, y - s * 0.38, x - s * 0.18, y - s * 0.56, s * 0.09);
      g.restore(); return;
    }
    const lean = (R() - 0.5) * 0.12;
    g.strokeStyle = css(trunk); g.lineWidth = s * 0.075; g.beginPath(); g.moveTo(x, y + s * 0.02); g.quadraticCurveTo(x - s * lean, y - s * 0.25, x + s * lean, y - s * 0.55); g.stroke();
    g.lineWidth = s * 0.035; [[-0.2, -0.56], [0.2, -0.6]].forEach(([a, b]) => { g.beginPath(); g.moveTo(x, y - s * 0.3); g.quadraticCurveTo(x + a * s * 0.4, y - s * 0.42, x + a * s, y + b * s); g.stroke(); });
    const blobs = [], n = 8 + Math.floor(R() * 4);
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R() * 0.5, rr = i % 3 === 0 ? 0.08 : 0.24; blobs.push({ x: x + lean * s + Math.cos(a) * rr * s * 1.25, y: y - s * 0.66 + Math.sin(a) * rr * s * 0.85, r: s * (0.13 + R() * 0.08) }); }
    blobs.sort((a, b) => a.y - b.y);
    const leaf = (bx, by, br, c, m, k) => { for (let i = 0; i < m; i++) { const a = R() * TAU, d = Math.sqrt(R()) * br; dab(g, bx + Math.cos(a) * d, by + Math.sin(a) * d * 0.86, s * 0.021 * (0.6 + R()) * k, s * 0.0135 * k, a, vary(c, R, 13), 0.95); } };
    blobs.forEach((b) => { g.fillStyle = css(cols[2]); g.beginPath(); g.arc(b.x, b.y + b.r * 0.12, b.r * 0.94, 0, TAU); g.fill(); leaf(b.x, b.y + b.r * 0.1, b.r * 1.16, cols[2], 46, 1.1); });
    blobs.forEach((b) => leaf(b.x - b.r * 0.12, b.y - b.r * 0.14, b.r * 0.95, cols[1], 78, 1.1));
    blobs.forEach((b) => leaf(b.x - b.r * 0.34, b.y - b.r * 0.42, b.r * 0.55, cols[0], 44, 1));
    g.restore();
  }
  // Petite maison au toit coloré ; fenêtres allumées le soir.
  function house(g, x, y, s, roof, T, o) {
    const wall = toned('#fbf0d8', T, 0.8), wsh = toned('#d8c3a6', T, 0.9), rf = toned(roof, T, 0.7), lit = T === TONES.night || T === TONES.dusk;
    g.fillStyle = css(wall); g.fillRect(x - s * 0.5, y - s * 0.55, s * 0.62, s * 0.56); g.fillStyle = css(wsh); g.fillRect(x + s * 0.12, y - s * 0.55, s * 0.4, s * 0.56);
    g.fillStyle = css(rf); g.beginPath(); g.moveTo(x - s * 0.6, y - s * 0.52); g.lineTo(x - s * 0.34, y - s * 0.95); g.lineTo(x + s * 0.32, y - s * 0.95); g.lineTo(x + s * 0.16, y - s * 0.52); g.closePath(); g.fill();
    g.fillStyle = css(mix(rf, INK, 0.28)); g.beginPath(); g.moveTo(x + s * 0.16, y - s * 0.52); g.lineTo(x + s * 0.32, y - s * 0.95); g.lineTo(x + s * 0.6, y - s * 0.52); g.closePath(); g.fill();
    g.strokeStyle = css(mix(rf, '#ffffff', 0.35), 0.6); g.lineWidth = Math.max(0.6, s * 0.02); for (let i = 1; i < 4; i++) { const v = i / 4; g.beginPath(); g.moveTo(x - s * (0.6 - v * 0.26), y - s * (0.52 + v * 0.43)); g.lineTo(x + s * (0.16 + v * 0.16), y - s * (0.52 + v * 0.43)); g.stroke(); }
    g.fillStyle = lit ? css('#ffdc83') : css(toned('#6f93a8', T)); [[-0.36, -0.38], [-0.1, -0.38]].forEach(([a, b]) => g.fillRect(x + a * s, y + b * s, s * 0.14, s * 0.16));
    if (lit) { g.globalCompositeOperation = 'lighter'; glow(g, x - s * 0.16, y - s * 0.3, s * 0.7, '#ffb851', 0.3); g.globalCompositeOperation = 'source-over'; }
    if (o && o.chimney) { g.fillStyle = css(wsh); g.fillRect(x + s * 0.06, y - s * 1.08, s * 0.1, s * 0.2); }
  }
  function glow(g, x, y, r, c, a) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, css(c, a)); gr.addColorStop(0.4, css(c, a * 0.4)); gr.addColorStop(1, css(c, 0)); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }

  /* ---------- Repères de chaque univers : grandissent avec le rang (0..4) ---------- */
  function windmill(g, x, y, s, T, t) { // corps seulement ; les ailes sont animées (voir vista.draw)
    g.fillStyle = css(toned('#f7ead0', T, 0.8)); g.beginPath(); g.moveTo(x - s * 0.17, y); g.lineTo(x - s * 0.1, y - s * 0.72); g.lineTo(x + s * 0.1, y - s * 0.72); g.lineTo(x + s * 0.17, y); g.fill();
    g.fillStyle = css(toned('#d3bfa3', T, 0.9)); g.beginPath(); g.moveTo(x + s * 0.03, y); g.lineTo(x + s * 0.02, y - s * 0.72); g.lineTo(x + s * 0.1, y - s * 0.72); g.lineTo(x + s * 0.17, y); g.fill();
    g.fillStyle = css(toned('#c4573f', T, 0.7)); g.beginPath(); g.moveTo(x - s * 0.14, y - s * 0.7); g.quadraticCurveTo(x, y - s * 1.02, x + s * 0.14, y - s * 0.7); g.fill();
    g.fillStyle = css(toned('#6d5147', T)); g.beginPath(); g.arc(x - s * 0.02, y - s * 0.1, s * 0.05, Math.PI, 0); g.fillRect(x - s * 0.07, y - s * 0.1, s * 0.1, s * 0.1); g.fill();
  }
  function sails(g, x, y, s, T, a) { g.save(); g.translate(x, y - s * 0.74); g.rotate(a); for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.strokeStyle = css(toned('#7a5b4c', T)); g.lineWidth = s * 0.022; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -s * 0.52); g.stroke(); g.fillStyle = css(toned('#fff8e8', T, 0.7), 0.95); g.fillRect(s * 0.012, -s * 0.5, s * 0.1, s * 0.37); g.strokeStyle = css(toned('#b99f85', T), 0.8); g.lineWidth = s * 0.008; for (let j = 1; j < 5; j++) { g.beginPath(); g.moveTo(s * 0.012, -s * (0.13 + j * 0.074)); g.lineTo(s * 0.112, -s * (0.13 + j * 0.074)); g.stroke(); } } g.restore(); }
  function castle(g, x, y, s, T, rank) {
    const w1 = toned('#ece2d0', T, 0.85), w2 = toned('#b9aea6', T, 0.9), rf = toned('#4f79ad', T, 0.75), lit = T.k > 0.3;
    const tw = (cx, h, w) => { g.fillStyle = css(w1); g.fillRect(cx - w / 2, y - h, w * 0.6, h); g.fillStyle = css(w2); g.fillRect(cx + w * 0.1, y - h, w * 0.4, h); g.fillStyle = css(rf); g.beginPath(); g.moveTo(cx - w * 0.68, y - h); g.lineTo(cx, y - h - w * 1.5); g.lineTo(cx + w * 0.1, y - h); g.fill(); g.fillStyle = css(mix(rf, INK, 0.3)); g.beginPath(); g.moveTo(cx + w * 0.1, y - h); g.lineTo(cx, y - h - w * 1.5); g.lineTo(cx + w * 0.68, y - h); g.fill(); g.fillStyle = lit ? '#ffd97c' : css(toned('#5d6f86', T)); g.fillRect(cx - w * 0.18, y - h * 0.8, w * 0.16, w * 0.3); };
    g.fillStyle = css(w1); g.fillRect(x - s * 0.5, y - s * 0.3, s, s * 0.32); g.fillStyle = css(w2); g.fillRect(x + s * 0.1, y - s * 0.3, s * 0.4, s * 0.32);
    for (let i = 0; i < 9; i++) { g.fillStyle = css(i < 5 ? w1 : w2); g.fillRect(x - s * 0.5 + i * s * 0.116, y - s * 0.35, s * 0.07, s * 0.06); }
    [[-0.42, 0.48, 0.16], [0.42, 0.44, 0.16], [0, 0.72, 0.2], [-0.2, 0.92, 0.13], [0.2, 1.05, 0.13]].slice(0, 2 + Math.min(3, rank + 1)).forEach(([a, h, w]) => tw(x + a * s, h * s, w * s));
  }
  function pagoda(g, x, y, s, T, rank) {
    const n = 1 + Math.min(4, rank + 1), rf = toned('#3f6f6c', T, 0.8), wl = toned('#f3e5ca', T, 0.85), bm = toned('#b1503c', T, 0.8), lit = T.k > 0.3; let yy = y, w = s * 0.5;
    for (let i = 0; i < n; i++) { const h = s * 0.17; g.fillStyle = css(wl); g.fillRect(x - w * 0.36, yy - h, w * 0.72, h); g.fillStyle = css(bm); for (const a of [-0.36, -0.12, 0.1, 0.32]) g.fillRect(x + a * w, yy - h, w * 0.04, h); if (lit) { g.fillStyle = '#ffd97c'; g.fillRect(x - w * 0.07, yy - h * 0.75, w * 0.16, h * 0.55); }
      g.fillStyle = css(rf); g.beginPath(); g.moveTo(x - w * 0.72, yy - h + s * 0.015); g.quadraticCurveTo(x - w * 0.4, yy - h - s * 0.02, x - w * 0.24, yy - h - s * 0.09); g.lineTo(x + w * 0.24, yy - h - s * 0.09); g.quadraticCurveTo(x + w * 0.4, yy - h - s * 0.02, x + w * 0.72, yy - h + s * 0.015); g.quadraticCurveTo(x, yy - h - s * 0.012, x - w * 0.72, yy - h + s * 0.015); g.fill();
      yy -= h + s * 0.075; w *= 0.84; }
    g.strokeStyle = css(bm); g.lineWidth = s * 0.02; g.beginPath(); g.moveTo(x, yy); g.lineTo(x, yy - s * 0.16); g.stroke();
  }
  function dome(g, x, y, s, T) { // observatoire
    g.fillStyle = css(toned('#f4ead6', T, 0.85)); g.fillRect(x - s * 0.3, y - s * 0.32, s * 0.6, s * 0.34); g.fillStyle = css(toned('#cfc0ab', T, 0.9)); g.fillRect(x + s * 0.06, y - s * 0.32, s * 0.24, s * 0.34);
    g.fillStyle = css(toned('#5f9a96', T, 0.8)); g.beginPath(); g.arc(x, y - s * 0.32, s * 0.3, Math.PI, 0); g.fill(); g.fillStyle = css(toned('#8ec4b8', T, 0.8)); g.beginPath(); g.ellipse(x - s * 0.1, y - s * 0.42, s * 0.1, s * 0.14, 0.3, 0, TAU); g.fill();
    g.save(); g.translate(x + s * 0.08, y - s * 0.48); g.rotate(-0.8); g.fillStyle = css(toned('#c79a4f', T, 0.7)); g.fillRect(0, -s * 0.035, s * 0.36, s * 0.07); g.restore();
  }
  function rocket(g, x, y, s, T) { g.fillStyle = css(toned('#f7f0e2', T, 0.6)); g.beginPath(); g.moveTo(x, y - s); g.bezierCurveTo(x + s * 0.24, y - s * 0.7, x + s * 0.18, y - s * 0.2, x + s * 0.12, y - s * 0.08); g.lineTo(x - s * 0.12, y - s * 0.08); g.bezierCurveTo(x - s * 0.18, y - s * 0.2, x - s * 0.24, y - s * 0.7, x, y - s); g.fill(); g.fillStyle = css(toned('#d9604a', T, 0.5)); g.beginPath(); g.moveTo(x, y - s); g.quadraticCurveTo(x + s * 0.13, y - s * 0.85, x + s * 0.15, y - s * 0.72); g.lineTo(x - s * 0.15, y - s * 0.72); g.quadraticCurveTo(x - s * 0.13, y - s * 0.85, x, y - s); g.fill(); [-1, 1].forEach((d) => { g.beginPath(); g.moveTo(x + d * s * 0.13, y - s * 0.32); g.quadraticCurveTo(x + d * s * 0.32, y - s * 0.2, x + d * s * 0.28, y); g.lineTo(x + d * s * 0.1, y - s * 0.09); g.fill(); }); g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(x, y - s * 0.52, s * 0.065, 0, TAU); g.fill(); }
  function mesa(g, x, y, w, h, c, R) { g.fillStyle = css(c[1]); g.beginPath(); g.moveTo(x - w * 0.62, y); g.lineTo(x - w * 0.42, y - h * 0.5); g.lineTo(x - w * 0.36, y - h); g.lineTo(x + w * 0.34, y - h * 0.97); g.lineTo(x + w * 0.4, y - h * 0.5); g.lineTo(x + w * 0.62, y); g.fill(); g.fillStyle = css(c[2], 0.75); g.beginPath(); g.moveTo(x + w * 0.1, y - h * 0.98); g.lineTo(x + w * 0.34, y - h * 0.97); g.lineTo(x + w * 0.4, y - h * 0.5); g.lineTo(x + w * 0.62, y); g.lineTo(x + w * 0.18, y); g.fill(); for (let i = 1; i < 5; i++) { g.strokeStyle = css(i % 2 ? c[0] : c[2], 0.55); g.lineWidth = h * 0.045; const v = i / 5; g.beginPath(); g.moveTo(x - w * (0.37 + (1 - v) * 0.12), y - h * v); g.lineTo(x + w * (0.35 + (1 - v) * 0.12), y - h * v + 1); g.stroke(); } }

  /* ---------- Décor complet : couches peintes + herbe vivante ---------- */
  // o : { W, H, dpr, season, tone, metaphor, rank, world:{skyTop,skyBot,ground,foliage,…}, seed, now (peindre tout de suite) }
  function vista(o) {
    const W = o.W, H = o.H, dpr = o.dpr || 1, T0 = TONES[o.tone] || TONES.day, S = SEASONS[o.season] || SEASONS.summer, m = o.metaphor || 'classic', seed = o.seed || 7, rank = clamp(o.rank || 0, 0, 4);
    const w = o.world || null, space = m === 'space', trail = m === 'trail';
    const T = Object.assign({}, T0); if (w && w.skyTop) { const k = o.tone === 'night' ? 0.12 : 0.24; T.top = mix(T0.top, w.skyTop, k); T.mid = mix(T0.mid, mix(w.skyTop, w.skyBot, 0.6), k); T.bot = mix(T0.bot, w.skyBot, k); }
    if (o.storm) { T.top = mix(T.top, '#7f909f', 0.34); T.mid = mix(T.mid, '#b4c0c4', 0.4); T.bot = mix(T.bot, '#d9d9c6', 0.4); }
    if (space) { T.top = mix(T.top, '#23205e', 0.55); T.mid = mix(T.mid, '#6a62b4', 0.42); }
    T.k = T0.k; T.tint = T0.tint;
    const TW = Math.max(Math.round(W * 1.9), 860), R = rng(seed), gyB = H * 0.78, pathY = H * 0.885;
    const gc = trail && o.season !== 'winter' ? { lit: mix(S.lit, '#f7d98d', 0.65), base: mix(S.base, '#d9a95c', 0.62), dark: mix(S.dark, '#97683f', 0.6) } : space ? { lit: mix(S.lit, '#a9e6da', 0.5), base: mix(S.base, '#4f9aa0', 0.5), dark: mix(S.dark, '#2d4f7c', 0.55) } : S;
    const nat = (c, k) => (o.season === 'winter' ? c : mix(c, '#7f8457', k)); // verts rabattus, plus naturels
    const G = [toned(nat(gc.lit, 0.14), T, 0.8), toned(nat(gc.base, 0.2), T), toned(nat(gc.dark, 0.16), T, 1.05)];
    const hz = (c, k) => mix(c, T.haze, k), leaf = S.leaf.map((c) => toned(nat(c, 0.16), T)), bloom = (m === 'garden' && o.season === 'spring' ? SEASONS.spring.bloom : S.bloom).map((c) => toned(c, T, 0.85));
    const cact = ['#a3bf6c', '#6b9455', '#3f6a4b'].map((c) => toned(c, T));
    const near = crest(TW, gyB, [[1, H * 0.018], [3, H * 0.008]], seed + 1), midF = crest(TW, H * 0.66, [[1, H * 0.05], [2, H * 0.032], [5, H * 0.006]], seed + 2), mid2 = crest(TW, H * 0.715, [[2, H * 0.03], [3, H * 0.02]], seed + 5), farF = crest(TW, H * 0.56, [[2, H * 0.05], [3, H * 0.045], [7, H * 0.014]], seed + 3);
    const V = { W, H, TW, dpr, T, S, G, near, pathY, ready: false, alpha: 0, L: {}, blades: [], flowers: [], sails: null, tone: o.tone, season: o.season };
    const bloomS = o.bloom == null ? 1 : clamp(o.bloom, 0, 1.6);
    const steps = [
      () => { const L = layer(W, H, dpr); paintSky(L.g, W, H, T, { tone: o.tone, space }); if (space) planet(L.g, W * 0.7, H * 0.26, H * 0.17, T, rank); V.L.sky = L.c; },
      () => { const L = layer(TW, H, Math.min(dpr, 1.5)); const n = space ? 2 : 3; for (let i = 0; i < n; i++) { const cw = H * (i ? 0.6 + R() * 0.4 : 1.25), ch = H * (i ? 0.24 + R() * 0.14 : 0.47), x = (i + 0.15 + R() * 0.45) * (TW / n); wrapped(L.g, TW, x, cw, (q) => cumulus(L.g, q - cw / 2, H * (0.565 + R() * 0.03), cw, ch, T, seed + 20 + i, Math.min(dpr, 1.5))); } for (let i = 0; i < 4; i++) { const x = R() * TW, y = H * (0.07 + R() * 0.2), ww = H * (0.4 + R() * 0.4); wrapped(L.g, TW, x, ww, (q) => wisp(L.g, q, y, ww, T, seed + 40 + i)); }
        if (o.storm) stormSky(L.g, TW, H, T, R);
        V.L.cloud = L.c; },
      () => { // lointains : montagnes brumeuses, buttes ou îles flottantes
        const L = layer(TW, H, Math.min(dpr, 1.5)), g = L.g, base = mix(toned(trail ? '#c98a63' : space ? '#6a78c4' : '#4f8fc0', T), T.haze, 0.3), cols = [mix(base, T.haze, 0.35), base, mix(base, T.haze, 0.6)];
        if (trail) { const rk = [mix(cols[0], '#ffd9a8', 0.3), base, mix(base, '#7e5a72', 0.35)]; for (let i = 0; i < 5; i++) { const x = ((i + R() * 0.6) * TW) / 5, mw = H * (0.22 + R() * 0.3), mh = H * (0.12 + R() * 0.17); wrapped(g, TW, x, mw, (q) => mesa(g, q, H * 0.67, mw, mh, rk, R)); } }
        else hill(g, TW, H, farF, cols, R, { dabs: 420, size: 4, patches: 8, bottom: H * 0.7, rim: 1.2 });
        const h2 = crest(TW, H * 0.625, [[1, H * 0.022], [4, H * 0.012]], seed + 9); hill(g, TW, H, h2, [hz(G[0], 0.55), hz(G[1], 0.5), hz(G[2], 0.42)], R, { dabs: 420, size: 3, patches: 6, bottom: H * 0.74 });
        for (let i = 0; i < 34; i++) { const x = R() * TW, y = h2(x) + R() * H * 0.03, s = H * (0.02 + R() * 0.025); wrapped(g, TW, x, s, (q) => { dab(g, q, y, s, s * 0.7, 0, hz(leaf[2], 0.42), 1); dab(g, q - s * 0.25, y - s * 0.25, s * 0.6, s * 0.4, 0, hz(leaf[1], 0.4), 1); }); }
        const f = g.createLinearGradient(0, H * 0.5, 0, H * 0.75); f.addColorStop(0, css(T.haze, 0)); f.addColorStop(1, css(T.haze, 0.45)); g.globalCompositeOperation = 'source-atop'; g.fillStyle = f; g.fillRect(0, 0, TW, H); V.L.far = L.c;
      },
      () => { // collines, village et repère de l'univers
        const L = layer(TW, H, dpr), g = L.g, c1 = [hz(G[0], 0.2), hz(G[1], 0.2), hz(G[2], 0.14)]; hill(g, TW, H, midF, c1, R, { dabs: 900, size: 3, patches: 14, bottom: H * 0.84 });
        const lx = TW * 0.36, ly = midF(lx) + H * 0.012, roofs = ['#d2694b', '#4f86a6', '#d99a48', '#8c5a72'];
        for (let i = 0; i < 9; i++) { const x = R() * TW; if (Math.abs(x - lx) < H * 0.26) continue; const s = H * (0.09 + R() * 0.06), y = midF(x) + H * 0.02, kind = trail ? (i % 2 ? 'round' : 'cactus') : i % 3 === 0 ? 'pine' : 'round'; wrapped(g, TW, x, s, (q) => tree(g, q, y, s, (kind === 'round' && i % 2 && S.bloomShare ? bloom : kind === 'cactus' ? cact : leaf).map((c) => hz(c, 0.16)), seed + i * 7, { kind })); }
        const nh = 1 + rank * 2; for (let i = 0; i < nh; i++) { const x = lx + (i % 2 ? 1 : -1) * H * (0.2 + 0.085 * Math.floor(i / 2) + R() * 0.02), y = midF(x) + H * 0.024; house(g, x, y, H * 0.072, roofs[i % 4], T, { chimney: i % 3 === 0 }); }
        if (m === 'tower') castle(g, lx, ly, H * 0.3, T, rank); else if (m === 'garden') pagoda(g, lx, ly, H * 0.34, T, rank); else if (space) { rocket(g, lx, ly, H * 0.27, T); if (rank > 1) dome(g, lx + H * 0.32, midF(lx + H * 0.32) + H * 0.01, H * 0.17, T); }
        else { windmill(g, lx, ly, H * 0.25, T); V.sails = { x: lx, y: ly, s: H * 0.25 }; if (rank > 1 && !trail) dome(g, lx + H * 0.34, midF(lx + H * 0.34) + H * 0.015, H * 0.17, T); }
        hill(g, TW, H, mid2, [hz(G[0], 0.08), hz(G[1], 0.08), hz(G[2], 0.05)], R, { dabs: 900, size: 3.4, patches: 14, bottom: H * 0.9 });
        if (o.season !== 'winter') for (let i = 0; i < 260 * bloomS; i++) { const x = R() * TW, y = mid2(x) + 3 + R() * H * 0.05; dab(g, x, y, 1 + R(), 0.9, 0, toned(S.fl[i % 3], T, 0.5), 0.8); }
        V.L.mid = L.c;
      },
      () => { // grands arbres proches
        const L = layer(TW, H, dpr), g = L.g; [[0.08, 0.34], [0.6, 0.46], [0.73, 0.28]].forEach(([u, k], i) => { const x = u * TW, s = H * k, y = near(x) + H * 0.02; wrapped(g, TW, x, s * 0.6, (q) => tree(g, q, y, s, (trail && i !== 1 ? cact : i === 1 && S.bloomShare ? bloom : i === 2 && S.bloomShare > 0.4 ? bloom : leaf), seed + 90 + i, { kind: trail && i !== 1 ? 'cactus' : 'round', trunk: toned('#6b4a40', T) })); });
        hill(g, TW, H, near, G, R, { dabs: 1500, size: 4.2, patches: 20, bottom: H, rim: 2 });
        // Sentier de terre claire
        const p1 = toned(o.season === 'winter' ? '#e9e6e3' : '#ecd7a6', T, 0.85), p2 = toned(o.season === 'winter' ? '#c3cbd6' : '#c9a873', T, 0.95), ph = H * 0.036;
        g.fillStyle = css(p2); g.beginPath(); for (let x = -2; x <= TW + 2; x += 6) g.lineTo(x, pathY - ph + pathW(x, TW, 1)); for (let x = TW + 2; x >= -2; x -= 6) g.lineTo(x, pathY + ph * 1.3 + pathW(x, TW, 2)); g.fill();
        g.fillStyle = css(p1); g.beginPath(); for (let x = -2; x <= TW + 2; x += 6) g.lineTo(x, pathY - ph * 0.72 + pathW(x, TW, 1)); for (let x = TW + 2; x >= -2; x -= 6) g.lineTo(x, pathY + ph * 0.86 + pathW(x, TW, 2)); g.fill();
        for (let i = 0; i < 240; i++) dab(g, R() * TW, pathY + (R() - 0.45) * ph * 1.7, 2 + R() * 7, 0.7 + R(), 0, R() > 0.5 ? mix(p1, '#ffffff', 0.35) : p2, 0.45);
        for (let i = 0; i < 26; i++) { const x = R() * TW, y = pathY + (R() > 0.5 ? -ph * 0.95 : ph * 1.2), s = 2 + R() * 3.4; dab(g, x, y, s * 1.4, s, 0, toned('#8f8c88', T), 1); dab(g, x - s * 0.3, y - s * 0.35, s * 0.9, s * 0.5, 0, toned('#c9c6bc', T), 1); }
        V.L.near = L.c;
        // Herbes et fleurs vivantes (redessinées au vent à chaque image)
        const nb = Math.round(TW * 0.62); for (let i = 0; i < nb; i++) { const back = R() < 0.42, y = back ? pathY - ph * (1 + R() * 0.7) : pathY + ph * (1.35 + R() * 2.2); V.blades.push({ x: R() * TW, y, h: H * (0.022 + R() * 0.034) * (back ? 0.8 : 1.35), c: Math.floor(R() * 3), back, w: R() }); }
        const nf = Math.round(TW * 0.085 * bloomS * (o.season === 'winter' ? 0.25 : 1)); for (let i = 0; i < nf; i++) { const back = R() < 0.4; V.flowers.push({ x: R() * TW, y: back ? pathY - ph * (1.1 + R() * 0.6) : pathY + ph * (1.5 + R() * 1.9), h: H * (0.035 + R() * 0.03) * (back ? 0.85 : 1.25), c: toned(S.fl[Math.floor(R() * 3)], T, 0.4), back, r: H * (0.0075 + R() * 0.005) * (back ? 0.85 : 1.2), k: R() > 0.5 }); }
      },
      () => { // premier plan flou : feuillages qui passent devant la caméra
        const L = layer(TW, H, 0.5), g = L.g, R2 = rng(seed + 77); for (let i = 0; i < 5; i++) { const x = ((i + R2() * 0.7) * TW) / 5; for (let j = 0; j < 9; j++) { const a = -Math.PI / 2 + (R2() - 0.5) * 1.3, l = H * (0.08 + R2() * 0.1); wrapped(g, TW, x, H * 0.3, (q) => { g.strokeStyle = css(mix(G[2], INK, 0.18), 0.85); g.lineWidth = H * 0.013; g.lineCap = 'round'; g.beginPath(); g.moveTo(q + (j - 4) * 4, H + 6); g.quadraticCurveTo(q + (j - 4) * 4, H - l * 0.6, q + (j - 4) * 4 + Math.cos(a) * l, H - Math.abs(Math.sin(a)) * l); g.stroke(); }); } } V.L.fore = L.c;
      }
    ];
    V.step = () => { const s = steps.shift(); if (s) s(); if (!steps.length) V.ready = true; return V.ready; };
    if (o.now) while (!V.step());
    const strip = (g, c, off, al) => { if (!c) return; off = ((off % TW) + TW) % TW; for (let x = -off; x < W; x += TW) g.drawImage(c, x, 0, TW, H); };
    const wind = (x, t, k) => (Math.sin(t * 1.7 + x * 0.021) * 0.5 + Math.sin(t * 0.63 + x * 0.0065) * 0.9 + Math.sin(t * 4.3 + x * 0.11) * 0.12) * k;
    V.wind = wind;
    function grass(g, cam, t, k, back) {
      const off = ((cam % TW) + TW) % TW, cols = [G[0], G[1], G[2]];
      for (let c = 0; c < 3; c++) { g.strokeStyle = css(back ? cols[c] : mix(cols[c], c === 2 ? INK : G[0], 0.12)); g.lineWidth = back ? 1.2 : 1.7; g.lineCap = 'round'; g.beginPath(); for (const b of V.blades) { if (b.c !== c || b.back !== back) continue; let x = b.x - off; if (x < -20) x += TW; if (x > W + 20) continue; const d = (wind(b.x, t, k) + 0.5 * k + (b.w - 0.5)) * b.h * 0.5; g.moveTo(x, b.y); g.quadraticCurveTo(x + d * 0.25, b.y - b.h * 0.6, x + d, b.y - b.h); } g.stroke(); }
      for (const f of V.flowers) { if (f.back !== back) continue; let x = f.x - off; if (x < -20) x += TW; if (x > W + 20) continue; const d = (wind(f.x, t, k) + 0.4 * k) * f.h * 0.4, hx = x + d, hy = f.y - f.h; g.strokeStyle = css(G[2]); g.lineWidth = 1.1; g.beginPath(); g.moveTo(x, f.y); g.quadraticCurveTo(x + d * 0.2, f.y - f.h * 0.6, hx, hy); g.stroke(); g.fillStyle = css(f.c); if (f.k) { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + f.x; g.beginPath(); g.arc(hx + Math.cos(a) * f.r, hy + Math.sin(a) * f.r * 0.8, f.r * 0.72, 0, TAU); g.fill(); } g.fillStyle = css(toned('#ffc94f', T, 0.4)); g.beginPath(); g.arc(hx, hy, f.r * 0.6, 0, TAU); g.fill(); } else { g.beginPath(); g.moveTo(hx - f.r * 1.2, hy - f.r); g.quadraticCurveTo(hx, hy + f.r * 2.1, hx + f.r * 1.2, hy - f.r); g.quadraticCurveTo(hx, hy - f.r * 1.9, hx - f.r * 1.2, hy - f.r); g.fill(); } }
    }
    // d : { cam, t, wind, veil 0..1, sun:{x,y,moon}, actors(g), still }
    V.draw = (g, d) => {
      const cam = d.cam || 0, t = d.t || 0, k = d.wind == null ? 1 : d.wind;
      if (V.L.sky) g.drawImage(V.L.sky, 0, 0, W, H); else { g.fillStyle = css(T.mid); g.fillRect(0, 0, W, H); }
      if (d.sun) { const sx = d.sun.x * W, sy = d.sun.y * H; glow(g, sx, sy, H * 0.55, T.sun, d.sun.moon ? 0.35 : 0.75); g.fillStyle = css(T.sun, 0.97); g.beginPath(); if (d.sun.moon) { const r = H * 0.046; g.arc(sx, sy, r, -1.9, 1.05, true); g.quadraticCurveTo(sx - r * 0.28, sy + r * 0.12, sx + Math.cos(-1.9) * r, sy + Math.sin(-1.9) * r); } else g.arc(sx, sy, H * 0.05, 0, TAU); g.fill(); }
      strip(g, V.L.cloud, cam * 0.03 + t * (2.2 + k * 2)); strip(g, V.L.far, cam * 0.1); strip(g, V.L.mid, cam * 0.32);
      if (V.sails) { let x = V.sails.x - ((cam * 0.32) % TW + TW) % TW; if (x < -V.sails.s) x += TW; if (x < W + V.sails.s) sails(g, x, V.sails.y, V.sails.s, T, t * (0.25 + k * 0.35)); }
      strip(g, V.L.near, cam); if (V.L.near) grass(g, cam, t, k, true);
      if (d.actors) d.actors(g);
      if (V.L.near) grass(g, cam, t, k, false); strip(g, V.L.fore, cam * 1.6);
      // Lumière du jour qui glisse depuis l'astre, puis voile de brume éventuel
      if (d.sun && !d.sun.moon && V.L.near) { g.save(); g.globalCompositeOperation = 'soft-light'; const gr = g.createRadialGradient(d.sun.x * W, d.sun.y * H, 0, d.sun.x * W, d.sun.y * H, W * 0.95); gr.addColorStop(0, css('#fff3c4', 0.75)); gr.addColorStop(1, css('#fff3c4', 0)); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore(); }
      // Rayons qui percent les nuages
      if (d.rays > 0.01) { g.save(); g.globalCompositeOperation = 'soft-light'; for (let i = 0; i < 6; i++) { const x = W * (0.02 + i * 0.19) + Math.sin(t * 0.13 + i * 1.7) * W * 0.025, w = W * (0.035 + 0.045 * ((i * 7) % 3) / 2), a = d.rays * (0.55 + 0.35 * Math.sin(t * 0.32 + i * 2.1)), l = g.createLinearGradient(0, 0, 0, H * 0.86); l.addColorStop(0, css('#fffbe6', a)); l.addColorStop(0.6, css('#fff6d0', a * 0.7)); l.addColorStop(1, css('#fff6d0', 0)); g.fillStyle = l; g.beginPath(); g.moveTo(x + W * 0.13, 0); g.lineTo(x + W * 0.13 + w, 0); g.lineTo(x + w * 2.1 - W * 0.05, H * 0.86); g.lineTo(x - W * 0.07, H * 0.86); g.fill(); } g.restore(); }
      if (d.veil > 0.01) { const v = g.createLinearGradient(0, 0, 0, H); const c = mix(T.haze, '#8d8f9c', 0.6); v.addColorStop(0, css(c, d.veil * 0.55)); v.addColorStop(0.7, css(c, d.veil * 0.8)); v.addColorStop(1, css(c, d.veil * 0.25)); g.fillStyle = v; g.fillRect(0, 0, W, H); }
    };
    V.free = () => { Object.values(V.L).forEach((c) => { c.width = c.height = 0; }); V.L = {}; V.blades = []; V.flowers = []; };
    return V;
  }
  const pathW = (x, TW, k) => Math.sin((x / TW) * TAU * 4 + k) * 2.2 + Math.sin((x / TW) * TAU * 11 + k * 3) * 1.1;
  function planet(g, x, y, r, T, rank) {
    glow(g, x, y, r * 2.4, '#c9b8ff', 0.35); const gr = g.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r * 1.02); gr.addColorStop(0, '#ffe9c9'); gr.addColorStop(0.45, '#f2ad8d'); gr.addColorStop(0.85, '#a3628f'); gr.addColorStop(1, '#6a4688'); g.save(); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.clip(); const R = rng(5); for (let i = 0; i < 26; i++) dab(g, x + (R() - 0.5) * r * 2, y + (R() - 0.5) * r * 1.9, r * (0.3 + R() * 0.5), r * 0.04, -0.25, R() > 0.5 ? '#fff0d6' : '#8d4f86', 0.18); g.restore();
    if (rank > 0) { g.save(); g.translate(x, y); g.rotate(-0.25); g.lineWidth = r * 0.1; [[1.7, 0.6], [1.95, 0.35]].forEach(([k, a]) => { g.strokeStyle = css('#ffe3bd', a); g.beginPath(); g.ellipse(0, 0, r * k, r * k * 0.24, 0, -0.35, Math.PI + 0.35); g.stroke(); }); g.restore(); }
  }

  Object.assign(LS.Anime = LS.Anime || {}, { TONES, SEASONS, seasonOfAge, toneOfAge, seasonOfMonth, vista, tree, house, glow, cumulus, layer, dab, rng, mix, css, hex, clamp, lerp, smooth, toned, INK, TAU });
})(typeof window !== 'undefined' ? window : globalThis);
