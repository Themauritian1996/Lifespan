/* Lifespan — scène de progression « anime peint ». Remplace la scène 3D ; même contrat d'appel (scene.js) :
   LS.SceneAnime.mount(el, state, opts) → { update, pose, celebrate, destroy, stats }.
   Le héros marche sur un sentier : une lanterne par mission du jour s'allume quand elle est faite, l'arche fleurie marque la fin. */
(function (root) {
  const LS = (root.LS = root.LS || {}), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const MAX_NODES = 8, POSE_S = { cheer: 1.5, victory: 2.6, wave: 1.6 };

  /* ---------- Logique pure ---------- */
  const nodeCount = (total) => clamp(Math.floor(+total || 0), 0, MAX_NODES);
  // 0 = départ, k = k-ième lanterne, n + 1 = arche d'arrivée (tout est fait).
  function heroIndex(done, total) {
    const t = Math.max(0, Math.floor(+total || 0)), d = clamp(Math.floor(+done || 0), 0, t), n = nodeCount(t);
    if (!t) return 0; if (d >= t) return n + 1;
    return t <= MAX_NODES ? d : Math.floor((d * n) / t);
  }
  function pathLabel(done, total) {
    const n = nodeCount(total), i = heroIndex(done, total); if (!n) return '';
    return i > n ? 'Sentier : arche atteinte, ' + n + ' lanterne' + (n > 1 ? 's' : '') + ' allumée' + (n > 1 ? 's' : '') : 'Sentier : ' + i + ' lanterne' + (i > 1 ? 's' : '') + ' sur ' + n;
  }
  function kindOf(species, metaphor) {
    const s = String(species || '').toLowerCase();
    if (/owl|lumina|orb|spark/.test(s)) return 'lumina'; if (/drag|griff|drake|wolf|falc/.test(s)) return 'griffon'; if (/fox|dog|coyot|hare/.test(s)) return 'fox';
    if (/bot|drone|robot|rover/.test(s)) return 'drone'; if (/sprout|spirit|moss|frog|koi|crane/.test(s)) return 'spirit';
    return { tower: 'griffon', trail: 'fox', space: 'drone', garden: 'spirit' }[metaphor] || 'lumina';
  }
  function bossOf(b) { if (!b || typeof b !== 'object') return null; const max = Math.max(0, +b.max || 0), hp = clamp(isFinite(+b.hp) ? +b.hp : max, 0, max), won = !!b.won || (max > 0 && hp <= 0); return max > 0 || won ? { won, hp: won ? 0 : hp, max, ratio: won || !max ? 0 : hp / max } : null; }
  function decoOf(d) { const id = String((d && d.id) || d || '').toLowerCase(); if (!id) return null; if (/fountain|pool|basin|water|pond/.test(id)) return 'fountain'; if (/bonsai|tree|plant|flower|bloom|lotus/.test(id)) return 'tree'; if (/telescop|astro|dish|holo|orb|globe|radar/.test(id)) return 'globe'; if (/banner|flag|crest|shield|arch|torii/.test(id)) return 'banner'; return 'lantern'; }
  const sunOf = (cel, w) => { const p = cel && isFinite(cel.p) ? cel.p : 0.5; return { x: 0.12 + 0.74 * p, y: (w && w < 480 ? 0.34 : 0.32) - 0.17 * Math.sin(Math.PI * clamp(p, 0, 1)), moon: !!cel && cel.body === 'moon' }; };
  const rankStage = (r) => clamp(Math.floor((+r || 0) / 2), 0, 4);
  const logic = { MAX_NODES, nodeCount, heroIndex, pathLabel, kindOf, bossOf, decoOf, sunOf, rankStage };

  let ok = null, current = null;
  function supported() { if (ok == null) { try { ok = !!(LS.Anime && LS.Anime.vista && LS.Anime.person && root.document && root.document.createElement('canvas').getContext('2d')); } catch (e) { ok = false; } } return ok; }

  /* ---------- Objets du sentier ---------- */
  function lantern(g, x, y, s, on, next, t) {
    const A = LS.Anime; g.lineCap = 'round'; g.strokeStyle = '#6d4a3b'; g.lineWidth = s * 0.075; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - s * 1.02); g.quadraticCurveTo(x, y - s * 1.16, x + s * 0.24, y - s * 1.13); g.stroke();
    const sw = Math.sin(t * 1.6 + x) * 0.06; g.save(); g.translate(x + s * 0.24, y - s * 1.12); g.rotate(sw); if (on) A.glow(g, 0, s * 0.32, s * 1.15, '#ffbe57', 0.6 + Math.sin(t * 3.1 + x) * 0.07);
    else if (next) A.glow(g, 0, s * 0.32, s * (0.7 + Math.sin(t * 2.6) * 0.1), '#fff3c0', 0.5);
    A.form(g, A.hex(on ? '#ffd978' : '#e6ded0'), s * 0.8, () => g.ellipse(0, s * 0.32, s * 0.19, s * 0.23, 0, 0, Math.PI * 2)); g.strokeStyle = on ? 'rgba(206,120,52,0.6)' : 'rgba(120,108,100,0.45)'; g.lineWidth = s * 0.02; [-0.08, 0.06].forEach((d) => { g.beginPath(); g.ellipse(0, s * (0.32 + d), s * 0.17, s * 0.045, 0, 0, Math.PI); g.stroke(); });
    g.fillStyle = '#7f4f3e'; g.fillRect(-s * 0.1, s * 0.07, s * 0.2, s * 0.05); g.fillRect(-s * 0.08, s * 0.53, s * 0.16, s * 0.04); g.restore();
  }
  function arch(g, x, y, s, t, open) { // montants de bois, guirlande de fanions et de fleurs
    g.strokeStyle = '#6d4a3b'; g.lineCap = 'round'; g.lineWidth = s * 0.05; g.beginPath(); g.moveTo(x - s * 0.42, y); g.lineTo(x - s * 0.4, y - s * 0.98); g.moveTo(x + s * 0.42, y); g.lineTo(x + s * 0.4, y - s * 0.98); g.moveTo(x - s * 0.5, y - s * 0.94); g.quadraticCurveTo(x, y - s * 1.14, x + s * 0.5, y - s * 0.94); g.stroke();
    const C = ['#e2573f', '#f6cc58', '#6fb7c9', '#f3a6bd', '#8cc466']; for (let i = 0; i < 9; i++) { const u = i / 8, px = x + (u - 0.5) * s * 0.82, py = y - s * (0.97 - Math.sin(u * Math.PI) * 0.12), w = Math.sin(t * 3 + i) * s * 0.012; g.fillStyle = C[i % 5]; g.beginPath(); g.moveTo(px - s * 0.04, py); g.lineTo(px + s * 0.04, py); g.lineTo(px + w, py + s * 0.11); g.fill(); }
    for (let i = 0; i < 16; i++) { const side = i % 2 ? 1 : -1, v = Math.floor(i / 2) / 7, px = x + side * s * (0.41 - v * 0.01) + Math.sin(i * 5) * s * 0.03, py = y - s * v * 0.92; g.fillStyle = i % 3 ? '#6fae58' : C[i % 5]; g.beginPath(); g.ellipse(px, py, s * 0.05, s * 0.034, i, 0, Math.PI * 2); g.fill(); }
    if (open) LS.Anime.glow(g, x, y - s * 0.5, s * 0.75, '#ffe59a', 0.5 + Math.sin(t * 2) * 0.08);
  }
  function chestBox(g, x, y, s, t) { const A = LS.Anime, h = Math.abs(Math.sin(t * 2.2)) * s * 0.05; A.glow(g, x, y - s * 0.3, s * 0.8, '#ffe08a', 0.55); g.save(); g.translate(x, y - h); A.form(g, A.hex('#b87545'), s * 0.8, () => g.roundRect(-s * 0.36, -s * 0.34, s * 0.72, s * 0.34, s * 0.05)); A.form(g, A.hex('#d3935a'), s * 0.8, () => { g.moveTo(-s * 0.38, -s * 0.32); g.quadraticCurveTo(-s * 0.36, -s * 0.6, 0, -s * 0.6); g.quadraticCurveTo(s * 0.36, -s * 0.6, s * 0.38, -s * 0.32); g.closePath(); }); A.form(g, A.hex('#f6cc58'), s * 0.7, () => g.roundRect(-s * 0.075, -s * 0.4, s * 0.15, s * 0.17, s * 0.03)); g.restore(); }
  function deco(g, k, x, y, s, t, T) {
    const A = LS.Anime;
    if (k === 'tree') return A.tree(g, x, y, s * 1.5, ['#ffe3ea', '#f6b0c4', '#cd7f9f'].map(A.hex), 31, {});
    if (k === 'banner') { g.strokeStyle = '#6d4a3b'; g.lineWidth = s * 0.05; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - s * 1.4); g.stroke(); const w = Math.sin(t * 2.4 + x) * s * 0.04; A.form(g, A.hex('#4f86a6'), s * 0.8, () => { g.moveTo(x, y - s * 1.36); g.quadraticCurveTo(x + s * 0.24, y - s * 1.38 + w, x + s * 0.44, y - s * 1.34); g.lineTo(x + s * 0.42 + w, y - s * 0.62); g.lineTo(x + s * 0.22, y - s * 0.76 + w); g.lineTo(x, y - s * 0.62); g.closePath(); }); g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(x + s * 0.21, y - s * 1.08, s * 0.09, 0, Math.PI * 2); g.fill(); return; }
    if (k === 'globe') { A.form(g, A.hex('#8d6245'), s * 0.7, () => { g.moveTo(x - s * 0.16, y); g.lineTo(x + s * 0.16, y); g.lineTo(x + s * 0.05, y - s * 0.4); g.lineTo(x - s * 0.05, y - s * 0.4); g.closePath(); }); A.blob(g, x, y - s * 0.66, s * 0.22, s * 0.22, A.hex('#5fa8c4'), A.hex('#d9f4f2'), s * 0.8); g.strokeStyle = '#d9a650'; g.lineWidth = s * 0.04; g.beginPath(); g.ellipse(x, y - s * 0.66, s * 0.33, s * 0.1, -0.4 + Math.sin(t * 0.6) * 0.2, 0, Math.PI * 2); g.stroke(); return; }
    if (k === 'fountain') { A.form(g, A.hex('#b9b6ac'), s * 0.8, () => g.ellipse(x, y - s * 0.12, s * 0.42, s * 0.15, 0, 0, Math.PI * 2)); g.fillStyle = '#8fd0e6'; g.beginPath(); g.ellipse(x, y - s * 0.16, s * 0.34, s * 0.1, 0, 0, Math.PI * 2); g.fill(); A.form(g, A.hex('#cfccc2'), s * 0.8, () => g.roundRect(x - s * 0.06, y - s * 0.52, s * 0.12, s * 0.38, s * 0.04)); g.strokeStyle = 'rgba(214,242,250,0.95)'; g.lineWidth = s * 0.03; for (let i = -2; i <= 2; i++) { if (!i) continue; g.beginPath(); g.moveTo(x, y - s * 0.54); g.quadraticCurveTo(x + i * s * 0.08, y - s * (0.78 + Math.sin(t * 5 + i) * 0.02), x + i * s * 0.14, y - s * 0.2); g.stroke(); } return; }
    A.form(g, A.hex('#a9a79f'), s * 0.8, () => { g.roundRect(x - s * 0.08, y - s * 0.42, s * 0.16, s * 0.42, 2); g.roundRect(x - s * 0.17, y - s * 0.07, s * 0.34, s * 0.09, 2); }); A.glow(g, x, y - s * 0.56, s * 0.55, '#ffc766', 0.55); A.form(g, A.hex('#ffe3a0'), s * 0.8, () => g.roundRect(x - s * 0.13, y - s * 0.66, s * 0.26, s * 0.24, 2)); A.form(g, A.hex('#8f8d86'), s * 0.8, () => { g.moveTo(x - s * 0.28, y - s * 0.64); g.quadraticCurveTo(x, y - s * 0.72, x, y - s * 0.86); g.quadraticCurveTo(x, y - s * 0.72, x + s * 0.28, y - s * 0.64); g.closePath(); });
  }
  // Particules d'air : graines, pétales, feuilles, braises, éclats ou lucioles.
  function motes(g, list, W, H, t, dt, kind, T) {
    const A = LS.Anime; list.forEach((p) => { p.x += (p.vx + Math.sin(t * 0.8 + p.p) * 9) * dt; p.y += (p.vy + Math.cos(t * 1.1 + p.p) * 6) * dt; p.r += dt * p.vr; if (p.x > W + 12) p.x = -10; if (p.x < -12) p.x = W + 10; if (p.y > H * 0.95) { p.y = -8; p.x = Math.random() * W; } if (p.y < -12) p.y = H * 0.8; const s = p.s;
      if (kind === 'firefly') { const a = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.3 + p.p)); A.glow(g, p.x, p.y, s * 3.6, '#dcf77a', 0.75 * a); return; }
      if (kind === 'sparks') { A.glow(g, p.x, p.y, s * 2, '#ffc26a', 0.8); return; }
      if (kind === 'stars') { g.fillStyle = 'rgba(255,250,220,' + (0.4 + 0.5 * Math.abs(Math.sin(t * 2 + p.p))).toFixed(2) + ')'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, r = i % 2 ? s * 0.3 : s * 1.1; g.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); } g.fill(); return; }
      g.save(); g.translate(p.x, p.y); g.rotate(p.r); if (kind === 'petals' || kind === 'dust') { g.scale(1, 0.45 + 0.5 * Math.abs(Math.sin(t * 1.7 + p.p))); g.fillStyle = kind === 'petals' ? '#ffd3de' : p.p > 3 ? '#e9a04c' : '#c9763f'; g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s, s, 0); g.quadraticCurveTo(0, s * 0.8, -s, 0); g.fill(); } else { g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 0.7; g.beginPath(); for (let i = 0; i < 6; i++) { const a = -Math.PI * 0.95 + i * 0.36; g.moveTo(0, 0); g.lineTo(Math.cos(a) * s * 1.2, Math.sin(a) * s * 1.2); } g.moveTo(0, 0); g.lineTo(0, s * 1.3); g.stroke(); } g.restore(); });
  }
  const birds = (g, W, H, t) => { const k = (t % 34) / 13; if (k > 1) return; g.strokeStyle = 'rgba(70,80,105,0.75)'; g.lineWidth = 1.3; g.lineCap = 'round'; for (let i = 0; i < 4; i++) { const x = -30 + k * (W + 90) - i * 17, y = H * 0.24 + Math.abs(i - 1.2) * 8 - k * 18, f = Math.sin(t * 8 + i) * 3; g.beginPath(); g.moveTo(x - 6, y - 2 - f); g.quadraticCurveTo(x - 2, y - 2, x, y); g.quadraticCurveTo(x + 2, y - 2, x + 6, y - 2 - f); g.stroke(); } };
  // Le corps du héros change avec les habitudes tenues (LS.Adventure.lookOf) ; neutre si l'Aventure n'a pas commencé.
  const look = (prof) => { try { return (prof && LS.Adventure && LS.Adventure.lookOf && LS.Adventure.lookOf(prof)) || {}; } catch (e) { return {}; } };
  const palOf = (w) => { if (!w || !w.sky) return null; return { skyTop: w.sky.top, skyBot: w.sky.bot }; };

  /* ---------- Portraits dessinés des dix monstres (repli quand le film manque ; docs/CONTRATS-CHASSE.md) ----------
     LS.Anime.monster(g, id, x, sol, hauteur, { t, ratio, asleep }) : silhouette propre à chacun, regard las plutôt que méchant. */
  const MON = {
    golem: { sky: ['#7d8fa6', '#ecd2ae'], hill: '#6f7f5c' }, hibou: { sky: ['#2c3560', '#8b83b4'], hill: '#3b4668' }, dragon: { sky: ['#6b6f86', '#e6bfa0'], hill: '#6a6660' }, sirop: { sky: ['#7fb0b4', '#f6dfae'], hill: '#7d9a5e' },
    tempete: { sky: ['#4d5d84', '#b7bfd0'], hill: '#55705f' }, ombre: { sky: ['#5a587f', '#e5b7a6'], hill: '#575a72' }, pieuvre: { sky: ['#20294d', '#5f6fa3'], hill: '#2f3a5e' }, rouille: { sky: ['#7a93a3', '#f0c998'], hill: '#87804f' }, voleur: { sky: ['#4b5f78', '#e9c79a'], hill: '#5c6d55' }, brume: { sky: ['#6f7fa8', '#e8c9a4'], hill: '#58734f' }
  };
  const TAU = Math.PI * 2;
  // Deux yeux : paupières lourdes, ou clos quand le monstre dort
  function eyes(g, x, y, d, r, s, o, col) {
    const A = LS.Anime, ink = '#2f2744'; g.lineCap = 'round';
    [-1, 1].forEach((k) => { const X = (x + k * d) * s, Y = y * s, R = r * s; if (o.asleep) { g.strokeStyle = ink; g.lineWidth = s * 0.018; g.beginPath(); g.arc(X, Y - R * 0.2, R * 0.85, 0.25, Math.PI - 0.25); g.stroke(); return; }
      g.save(); g.beginPath(); g.ellipse(X, Y, R, R * 1.05, 0, 0, TAU); g.fillStyle = col || '#fff4cf'; g.fill(); g.clip(); g.fillStyle = ink; g.beginPath(); g.ellipse(X - R * 0.12, Y + R * 0.22, R * 0.46, R * 0.56, 0, 0, TAU); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(X - R * 0.28, Y + R * 0.02, R * 0.15, 0, TAU); g.fill();
      const lid = 0.15 + 0.5 * (1 - o.ratio); g.fillStyle = A.css(A.mix(o.lid, ink, 0.18)); g.fillRect(X - R * 1.1, Y - R * 1.2, R * 2.2, R * (0.2 + 1.9 * lid)); g.restore(); g.strokeStyle = ink; g.lineWidth = s * 0.013; g.beginPath(); g.ellipse(X, Y, R, R * 1.05, 0, 0, TAU); g.stroke(); });
  }
  const mouth = (g, x, y, w, s, o) => { g.strokeStyle = '#2f2744'; g.lineWidth = s * 0.016; g.lineCap = 'round'; g.beginPath(); g.moveTo((x - w) * s, y * s); g.quadraticCurveTo(x * s, (y + (o.asleep ? 0.025 : -0.018)) * s, (x + w) * s, y * s); g.stroke(); };
  const MDRAW = {
    golem(g, s, A, o) { const c = '#a8634c', d = '#7f4637', l = '#e0a283';
      [-0.27, 0.27].forEach((x) => A.form(g, '#5b4234', s, () => g.roundRect((x - 0.06) * s, -0.09 * s, 0.12 * s, 0.09 * s, 0.02 * s)));
      A.form(g, c, s, () => { g.moveTo(-0.33 * s, -0.16 * s); g.lineTo(-0.36 * s, -0.7 * s); g.bezierCurveTo(-0.36 * s, -0.98 * s, -0.14 * s, -0.93 * s, 0, -0.96 * s); g.bezierCurveTo(0.14 * s, -0.93 * s, 0.36 * s, -0.98 * s, 0.36 * s, -0.7 * s); g.lineTo(0.33 * s, -0.16 * s); g.closePath(); }, () => { const q = g.createRadialGradient(-0.12 * s, -0.8 * s, 0, 0, -0.6 * s, 0.55 * s); q.addColorStop(0, A.css(l, 0.75)); q.addColorStop(1, A.css(d, 0.35)); g.fillStyle = q; g.fillRect(-s, -s, 2 * s, s); });
      g.fillStyle = A.css(d); [[-0.2, -0.82], [0, -0.85], [0.2, -0.82]].forEach(([x, y]) => { g.beginPath(); g.arc(x * s, y * s, 0.016 * s, 0, TAU); g.fill(); });
      A.form(g, '#c98363', s, () => g.roundRect(-0.29 * s, -0.34 * s, 0.58 * s, 0.16 * s, 0.06 * s)); A.form(g, d, s, () => g.roundRect(-0.36 * s, -0.19 * s, 0.72 * s, 0.11 * s, 0.04 * s));
      [-1, 1].forEach((k) => { A.form(g, c, s, () => g.roundRect((k > 0 ? 0.27 : -0.47) * s, -0.46 * s, 0.2 * s, 0.4 * s, 0.07 * s)); A.blob(g, k * 0.37 * s, -0.46 * s, 0.13 * s, 0.1 * s, A.hex(c), A.hex(l), s); g.strokeStyle = A.css(d); g.lineWidth = s * 0.014; g.beginPath(); g.arc(k * 0.37 * s, -0.46 * s, 0.055 * s, 0.4, 5); g.stroke(); });
      [[-0.3, -0.88, 0.07], [-0.23, -0.93, 0.05], [0.31, -0.8, 0.05]].forEach(([x, y, r]) => A.blob(g, x * s, y * s, r * 1.3 * s, r * 0.8 * s, A.hex('#7f9c55'), A.hex('#b9cf84'), s, false)); eyes(g, 0, -0.63, 0.115, 0.062, s, o); mouth(g, 0, -0.49, 0.06, s, o); },
    hibou(g, s, A, o) { const c = '#6a6ca6', d = '#474a80', l = '#a9abdc'; g.strokeStyle = '#5b4234'; g.lineWidth = 0.055 * s; g.lineCap = 'round'; g.beginPath(); g.moveTo(-0.55 * s, -0.05 * s); g.quadraticCurveTo(0, -0.1 * s, 0.55 * s, -0.03 * s); g.stroke();
      [-1, 1].forEach((k) => A.form(g, d, s, () => { g.moveTo(k * 0.13 * s, -0.84 * s); g.quadraticCurveTo(k * 0.22 * s, -0.98 * s, k * 0.36 * s, -1 * s); g.quadraticCurveTo(k * 0.35 * s, -0.86 * s, k * 0.3 * s, -0.7 * s); g.closePath(); }));
      A.form(g, c, s, () => { g.moveTo(0, -0.9 * s); g.bezierCurveTo(0.42 * s, -0.92 * s, 0.42 * s, -0.5 * s, 0.32 * s, -0.24 * s); g.quadraticCurveTo(0.2 * s, -0.05 * s, 0, -0.07 * s); g.quadraticCurveTo(-0.2 * s, -0.05 * s, -0.32 * s, -0.24 * s); g.bezierCurveTo(-0.42 * s, -0.5 * s, -0.42 * s, -0.92 * s, 0, -0.9 * s); }, () => { const q = g.createLinearGradient(-0.3 * s, -0.9 * s, 0.3 * s, 0); q.addColorStop(0, A.css(l, 0.7)); q.addColorStop(1, A.css(d, 0.6)); g.fillStyle = q; g.fillRect(-s, -s, 2 * s, s); });
      A.blob(g, 0, -0.29 * s, 0.19 * s, 0.2 * s, A.hex('#d9d2e6'), A.hex('#fbf4ee'), s, false); g.strokeStyle = A.css(d, 0.7); g.lineWidth = 0.013 * s; for (let r = 0; r < 3; r++) for (let i = -2 + (r % 2) * 0.5; i <= 2; i++) { g.beginPath(); g.arc(i * 0.07 * s, (-0.38 + r * 0.08) * s, 0.026 * s, 0.2, Math.PI - 0.2); g.stroke(); }
      [-1, 1].forEach((k) => { A.form(g, d, s, () => { g.moveTo(k * 0.33 * s, -0.56 * s); g.quadraticCurveTo(k * 0.45 * s, -0.3 * s, k * 0.27 * s, -0.12 * s); g.quadraticCurveTo(k * 0.21 * s, -0.32 * s, k * 0.33 * s, -0.56 * s); }); A.blob(g, k * 0.145 * s, -0.64 * s, 0.15 * s, 0.15 * s, A.hex('#cfc6e4'), A.hex('#f7f1fa'), s); [-0.03, 0.03].forEach((x) => A.form(g, '#e0a04c', s * 0.6, () => g.ellipse((k * 0.12 + x) * s, -0.07 * s, 0.022 * s, 0.035 * s, 0, 0, TAU))); });
      eyes(g, 0, -0.64, 0.145, 0.095, s, o, '#ffe08a'); g.strokeStyle = A.css('#8d7fb0', 0.9); g.lineWidth = 0.014 * s; [-1, 1].forEach((k) => { g.beginPath(); g.arc(k * 0.145 * s, -0.6 * s, 0.115 * s, 0.7, 2.44); g.stroke(); }); A.form(g, '#e7a94e', s * 0.8, () => { g.moveTo(-0.035 * s, -0.57 * s); g.lineTo(0.035 * s, -0.57 * s); g.lineTo(0, -0.48 * s); g.closePath(); }); },
    dragon(g, s, A, o) { const c = '#8b8798', d = '#57536b', l = '#d3cdd8', P = []; for (let i = 0; i <= 26; i++) { const u = i / 26; P.push([0.12 + Math.sin(u * 6.6 + 0.5) * (0.4 - u * 0.24), -0.09 - u * 0.62, 0.16 - Math.abs(u - 0.3) * 0.09]); }
      P.forEach(([x, y, r], i) => { A.blob(g, x * s, y * s, r * 1.15 * s, r * s, A.hex(i % 2 ? c : '#7b768c'), A.hex(l), s, i < 2); }); P.forEach(([x, y, r], i) => { if (i % 4 === 2) A.form(g, d, s * 0.7, () => { g.moveTo((x + r * 0.7) * s, (y - 0.04) * s); g.lineTo((x + r * 1.5) * s, (y - 0.1) * s); g.lineTo((x + r * 0.85) * s, (y + 0.05) * s); g.closePath(); }); });
      const X = -0.1, Y = -0.77; [-1, 1].forEach((k) => A.form(g, '#e9dcc0', s, () => { g.moveTo((X + 0.06 + k * 0.07) * s, (Y - 0.1) * s); g.quadraticCurveTo((X + 0.14 + k * 0.1) * s, (Y - 0.2) * s, (X + 0.28 + k * 0.06) * s, (Y - 0.2) * s); g.quadraticCurveTo((X + 0.18 + k * 0.06) * s, (Y - 0.1) * s, (X + 0.12 + k * 0.06) * s, (Y - 0.04) * s); g.closePath(); }));
      A.blob(g, X * s, Y * s, 0.2 * s, 0.155 * s, A.hex(c), A.hex(l), s); A.blob(g, (X - 0.15) * s, (Y + 0.06) * s, 0.14 * s, 0.085 * s, A.hex('#9c97a8'), A.hex('#e6e1e6'), s); g.fillStyle = A.css(d); [-0.22, -0.15].forEach((x) => { g.beginPath(); g.ellipse((X + x) * s, (Y + 0.03) * s, 0.013 * s, 0.018 * s, 0, 0, TAU); g.fill(); }); eyes(g, X + 0.01, Y - 0.04, 0.075, 0.047, s, o, '#ffd9a0'); mouth(g, X - 0.16, Y + 0.105, 0.06, s, o);
      for (let i = 0; i < 6; i++) A.blob(g, (X - 0.3 - i * 0.05) * s, (Y - 0.01 - i * 0.045) * s, (0.03 + i * 0.012) * s, (0.026 + i * 0.01) * s, A.hex('#c9c3cc'), A.hex('#f2edf0'), s, false); },
    sirop(g, s, A, o) { const c = '#c8642c', d = '#8d3b1c', l = '#ffc37a'; g.fillStyle = A.css(d, 0.55); g.beginPath(); g.ellipse(0, -0.03 * s, 0.52 * s, 0.07 * s, 0, 0, TAU); g.fill();
      A.form(g, c, s, () => { g.moveTo(-0.44 * s, -0.04 * s); g.bezierCurveTo(-0.46 * s, -0.24 * s, -0.33 * s, -0.24 * s, -0.33 * s, -0.42 * s); g.bezierCurveTo(-0.33 * s, -0.72 * s, -0.16 * s, -0.79 * s, 0, -0.79 * s); g.bezierCurveTo(0.16 * s, -0.79 * s, 0.33 * s, -0.72 * s, 0.33 * s, -0.42 * s); g.bezierCurveTo(0.33 * s, -0.24 * s, 0.46 * s, -0.24 * s, 0.44 * s, -0.04 * s); g.quadraticCurveTo(0.3 * s, 0.03 * s, 0.17 * s, -0.03 * s); g.quadraticCurveTo(0, 0.03 * s, -0.17 * s, -0.03 * s); g.quadraticCurveTo(-0.3 * s, 0.03 * s, -0.44 * s, -0.04 * s); }, () => { const q = g.createRadialGradient(-0.12 * s, -0.6 * s, 0, 0, -0.4 * s, 0.55 * s); q.addColorStop(0, A.css(l, 0.95)); q.addColorStop(0.5, A.css('#e08a3f', 0.6)); q.addColorStop(1, A.css(d, 0.75)); g.fillStyle = q; g.fillRect(-s, -s, 2 * s, 1.1 * s); g.fillStyle = A.css('#fff3d8', 0.85); g.beginPath(); g.ellipse(-0.2 * s, -0.58 * s, 0.03 * s, 0.09 * s, 0.45, 0, TAU); g.fill(); [[0.2, -0.2, 0.03], [-0.12, -0.14, 0.022], [0.08, -0.1, 0.016]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x * s, y * s, r * s, 0, TAU); g.fillStyle = A.css('#ffd9a0', 0.75); g.fill(); }); });
      A.form(g, '#f2c14e', s, () => { g.moveTo(-0.19 * s, -0.75 * s); g.lineTo(-0.24 * s, -0.97 * s); g.lineTo(-0.1 * s, -0.87 * s); g.lineTo(0, -1.02 * s); g.lineTo(0.1 * s, -0.87 * s); g.lineTo(0.24 * s, -0.97 * s); g.lineTo(0.19 * s, -0.75 * s); g.quadraticCurveTo(0, -0.7 * s, -0.19 * s, -0.75 * s); }); [[-0.1, '#c94f4f'], [0, '#5b9aa0'], [0.1, '#c94f4f']].forEach(([x, k]) => { g.fillStyle = k; g.beginPath(); g.arc(x * s, -0.785 * s, 0.02 * s, 0, TAU); g.fill(); }); eyes(g, 0, -0.52, 0.12, 0.062, s, o); mouth(g, 0, -0.37, 0.07, s, o); },
    tempete(g, s, A, o) { const c = '#5d6b98', d = '#3a4470', l = '#b3bfdf', P = [[-0.36, -0.55, 0.17], [0.36, -0.55, 0.17], [-0.2, -0.72, 0.2], [0.18, -0.74, 0.21], [0, -0.6, 0.26], [-0.18, -0.47, 0.19], [0.2, -0.47, 0.19]];
      g.lineCap = 'round'; for (let i = 0; i < 5; i++) { const w = 0.3 - i * 0.055, y = -0.33 + i * 0.075; g.strokeStyle = A.css(A.mix(c, l, i * 0.14)); g.lineWidth = (0.075 - i * 0.008) * s; g.beginPath(); g.ellipse(Math.sin(i * 1.5) * 0.05 * s, y * s, w * s, 0.045 * s, -0.08, 0.1, Math.PI * 1.15); g.stroke(); }
      A.form(g, c, s, () => P.forEach(([x, y, r]) => { g.moveTo((x + r) * s, y * s); g.arc(x * s, y * s, r * s, 0, TAU); })); P.forEach(([x, y, r]) => { const q = g.createRadialGradient((x - r * 0.4) * s, (y - r * 0.5) * s, 0, x * s, y * s, r * s); q.addColorStop(0, A.css(l)); q.addColorStop(0.65, A.css(c)); q.addColorStop(1, A.css(d, 0.35)); g.fillStyle = q; g.beginPath(); g.arc(x * s, y * s, r * s, 0, TAU); g.fill(); });
      if (!o.asleep) [[-0.4, 1], [0.4, -1]].forEach(([x, k]) => A.form(g, '#ffd968', s * 0.8, () => { [[0, -0.38], [0.07, -0.38], [0.035, -0.26], [0.085, -0.26], [-0.03, -0.08], [0, -0.21], [-0.045, -0.21]].forEach(([a, b]) => g.lineTo((x + a * k) * s, b * s)); g.closePath(); })); eyes(g, 0, -0.6, 0.12, 0.066, s, o); mouth(g, 0, -0.45, 0.055, s, o); },
    ombre(g, s, A, o) { const c = '#4b4670', d = '#2b2747', l = '#8f88b8'; const q = g.createLinearGradient(0, -s, 0, 0); q.addColorStop(0, A.css('#6b659a')); q.addColorStop(0.55, A.css(c)); q.addColorStop(1, A.css(d, 0.25)); g.fillStyle = q; g.beginPath(); g.moveTo(0, -0.99 * s); g.bezierCurveTo(0.3 * s, -0.98 * s, 0.26 * s, -0.62 * s, 0.31 * s, -0.4 * s); g.bezierCurveTo(0.36 * s, -0.2 * s, 0.42 * s, -0.08 * s, 0.5 * s, 0); for (let i = 1; i <= 5; i++) g.quadraticCurveTo((0.5 - i * 0.2 + 0.1) * s, (i % 2 ? -0.09 : -0.05) * s, (0.5 - i * 0.2) * s, 0); g.bezierCurveTo(-0.42 * s, -0.08 * s, -0.36 * s, -0.2 * s, -0.31 * s, -0.4 * s); g.bezierCurveTo(-0.26 * s, -0.62 * s, -0.3 * s, -0.98 * s, 0, -0.99 * s); g.fill(); g.strokeStyle = A.css(l, 0.55); g.lineWidth = 0.014 * s; g.beginPath(); g.moveTo(-0.28 * s, -0.55 * s); g.bezierCurveTo(-0.27 * s, -0.95 * s, -0.12 * s, -0.985 * s, 0.02 * s, -0.985 * s); g.stroke();
      A.form(g, d, s, () => g.ellipse(0, -0.73 * s, 0.17 * s, 0.17 * s, 0, 0, TAU)); [-1, 1].forEach((k) => { g.strokeStyle = A.css('#3c375e'); g.lineWidth = 0.085 * s; g.lineCap = 'round'; g.beginPath(); g.moveTo(k * 0.24 * s, -0.45 * s); g.quadraticCurveTo(k * 0.25 * s, -0.3 * s, k * 0.08 * s, -0.31 * s); g.stroke(); }); A.glow(g, 0, -0.31 * s, 0.26 * s, '#ffd58a', o.asleep ? 0.75 : 0.5); A.form(g, '#ffe3a0', s * 0.7, () => g.ellipse(0, -0.31 * s, 0.05 * s, 0.06 * s, 0, 0, TAU)); eyes(g, 0, -0.74, 0.07, 0.042, s, Object.assign({}, o, { asleep: false, ratio: o.asleep ? 0 : o.ratio }), '#e9e4ff'); },
    pieuvre(g, s, A, o) { const c = '#b75c86', d = '#7d3760', l = '#f2b3c8', T = [[-0.5, -0.06, -0.52], [-0.34, -0.02, -0.3], [-0.13, 0, -0.1], [0.13, 0, 0.1], [0.34, -0.02, 0.3], [0.5, -0.06, 0.52]]; g.lineCap = 'round';
      const arm = (x0, y0, cx, cy, x, y) => { [[d, 0.13], [c, 0.1]].forEach(([k, w]) => { g.strokeStyle = A.css(k); g.lineWidth = w * s; g.beginPath(); g.moveTo(x0 * s, y0 * s); g.quadraticCurveTo(cx * s, cy * s, x * s, y * s); g.stroke(); }); }; [-1, 1].forEach((k) => arm(k * 0.2, -0.4, k * 0.52, -0.28, k * 0.46, -0.62)); T.forEach(([x, y, m]) => arm(x * 0.5, -0.32, m * 1.05, -0.24, x, y - 0.05));
      [-1, 1].forEach((k) => { g.save(); g.translate(k * 0.47 * s, -0.7 * s); g.rotate(k * 0.16); A.glow(g, 0, 0, 0.22 * s, '#9fe4ff', o.asleep ? 0 : 0.55); A.form(g, '#2b3350', s, () => g.roundRect(-0.075 * s, -0.12 * s, 0.15 * s, 0.24 * s, 0.022 * s)); g.fillStyle = o.asleep ? '#46507a' : '#b9ecff'; g.fillRect(-0.057 * s, -0.095 * s, 0.114 * s, 0.18 * s); g.restore(); });
      A.form(g, c, s, () => { g.moveTo(-0.25 * s, -0.3 * s); g.bezierCurveTo(-0.24 * s, -0.42 * s, -0.36 * s, -0.5 * s, -0.34 * s, -0.68 * s); g.bezierCurveTo(-0.3 * s, -1.06 * s, 0.3 * s, -1.06 * s, 0.34 * s, -0.68 * s); g.bezierCurveTo(0.36 * s, -0.5 * s, 0.24 * s, -0.42 * s, 0.25 * s, -0.3 * s); g.quadraticCurveTo(0, -0.2 * s, -0.25 * s, -0.3 * s); }, () => { const q = g.createRadialGradient(-0.13 * s, -0.82 * s, 0, 0, -0.6 * s, 0.5 * s); q.addColorStop(0, A.css(l, 0.95)); q.addColorStop(1, A.css(d, 0.45)); g.fillStyle = q; g.fillRect(-s, -1.1 * s, 2 * s, s); g.fillStyle = A.css(l, 0.7); [[0.17, -0.83, 0.03], [0.23, -0.75, 0.018], [0.1, -0.89, 0.015]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x * s, y * s, r * s, 0, TAU); g.fill(); }); }); eyes(g, 0, -0.54, 0.12, 0.07, s, o); mouth(g, 0, -0.38, 0.045, s, o); },
    rouille(g, s, A, o) { const c = '#ab6a40', d = '#70422b', l = '#e3aa76', plate = (x, y, w, h, r, k) => A.form(g, k || c, s, () => g.roundRect(x * s, y * s, w * s, h * s, r * s), () => { const q = g.createLinearGradient(x * s, y * s, (x + w) * s, (y + h) * s); q.addColorStop(0, A.css(l, 0.65)); q.addColorStop(1, A.css(d, 0.5)); g.fillStyle = q; g.fillRect(x * s, y * s, w * s, h * s); });
      [-0.23, 0.07].forEach((x) => { plate(x, -0.26, 0.16, 0.2, 0.03, d); plate(x - 0.03, -0.09, 0.22, 0.09, 0.03); }); [-1, 1].forEach((k) => { plate(k > 0 ? 0.35 : -0.49, -0.56, 0.14, 0.24, 0.05, d); plate(k > 0 ? 0.32 : -0.52, -0.36, 0.2, 0.18, 0.06); }); plate(-0.3, -0.68, 0.6, 0.45, 0.09); [-1, 1].forEach((k) => A.blob(g, k * 0.38 * s, -0.64 * s, 0.16 * s, 0.13 * s, A.hex(c), A.hex(l), s)); plate(-0.17, -0.95, 0.34, 0.27, 0.07); A.form(g, d, s, () => g.roundRect(-0.13 * s, -0.87 * s, 0.26 * s, 0.13 * s, 0.05 * s)); eyes(g, 0, -0.805, 0.06, 0.036, s, Object.assign({}, o, { lid: d, asleep: false, ratio: o.asleep ? 0 : o.ratio }), '#ffd27a');
      g.fillStyle = A.css('#5b3522'); [[-0.25, -0.62], [0.25, -0.62], [-0.25, -0.29], [0.25, -0.29], [-0.38, -0.66], [0.38, -0.66], [-0.12, -0.92], [0.12, -0.92]].forEach(([x, y]) => { g.beginPath(); g.arc(x * s, y * s, 0.014 * s, 0, TAU); g.fill(); }); A.form(g, '#7d6a52', s, () => g.arc(0, -0.46 * s, 0.085 * s, 0, TAU)); g.strokeStyle = '#e8c48e'; g.lineWidth = 0.02 * s; g.beginPath(); g.moveTo(0, -0.46 * s); g.lineTo(-0.045 * s, -0.5 * s); g.stroke(); [[-0.44, -0.75, 0.05], [0.16, -0.97, 0.045], [-0.28, -0.03, 0.05]].forEach(([x, y, r]) => A.blob(g, x * s, y * s, r * 1.4 * s, r * 0.75 * s, A.hex('#7f9c55'), A.hex('#bcd28a'), s, false)); },
    voleur(g, s, A, o) { const c = '#46636b', d = '#2c434b', l = '#87a9a9'; A.form(g, '#a77f4d', s, () => { g.moveTo(0.12 * s, -0.42 * s); g.bezierCurveTo(0.5 * s, -0.62 * s, 0.62 * s, -0.12 * s, 0.4 * s, -0.03 * s); g.quadraticCurveTo(0.2 * s, 0.01 * s, 0.1 * s, -0.1 * s); g.closePath(); }); [[0.36, -0.3], [0.45, -0.2]].forEach(([x, y]) => { A.form(g, '#fff4d6', s * 0.7, () => g.arc(x * s, y * s, 0.05 * s, 0, TAU)); g.strokeStyle = '#5b4234'; g.lineWidth = 0.01 * s; g.beginPath(); g.moveTo(x * s, (y - 0.03) * s); g.lineTo(x * s, y * s); g.lineTo((x + 0.02) * s, y * s); g.stroke(); });
      A.form(g, c, s, () => { g.moveTo(-0.08 * s, -0.66 * s); g.bezierCurveTo(-0.36 * s, -0.5 * s, -0.38 * s, -0.16 * s, -0.36 * s, 0); g.quadraticCurveTo(-0.08 * s, 0.03 * s, 0.22 * s, 0); g.bezierCurveTo(0.22 * s, -0.2 * s, 0.24 * s, -0.5 * s, 0.03 * s, -0.66 * s); g.closePath(); }, () => { g.fillStyle = A.css(d, 0.6); g.beginPath(); g.moveTo(0.02 * s, -0.6 * s); g.quadraticCurveTo(-0.02 * s, -0.25 * s, 0.06 * s, 0.02 * s); g.lineTo(0.3 * s, 0.02 * s); g.lineTo(0.2 * s, -0.6 * s); g.fill(); });
      [-1, 1].forEach((k) => A.form(g, '#8b8078', s, () => { g.moveTo((-0.05 + k * 0.11) * s, -0.82 * s); g.quadraticCurveTo((-0.05 + k * 0.2) * s, -1.02 * s, (-0.05 + k * 0.26) * s, -0.97 * s); g.quadraticCurveTo((-0.05 + k * 0.28) * s, -0.8 * s, (-0.05 + k * 0.2) * s, -0.7 * s); g.closePath(); })); A.blob(g, -0.05 * s, -0.68 * s, 0.235 * s, 0.19 * s, A.hex('#a3978d'), A.hex('#e5dcd0'), s); A.form(g, d, s * 0.7, () => { g.moveTo(-0.27 * s, -0.74 * s); g.quadraticCurveTo(-0.05 * s, -0.81 * s, 0.17 * s, -0.74 * s); g.quadraticCurveTo(0.17 * s, -0.6 * s, 0.03 * s, -0.61 * s); g.quadraticCurveTo(-0.05 * s, -0.68 * s, -0.13 * s, -0.61 * s); g.quadraticCurveTo(-0.27 * s, -0.6 * s, -0.27 * s, -0.74 * s); }); eyes(g, -0.05, -0.69, 0.1, 0.046, s, Object.assign({}, o, { lid: d, asleep: false, ratio: o.asleep ? 0 : o.ratio })); A.form(g, '#2f2744', s * 0.5, () => g.ellipse(-0.05 * s, -0.585 * s, 0.026 * s, 0.02 * s, 0, 0, TAU)); mouth(g, -0.05, -0.545, 0.03, s, o); g.strokeStyle = A.css('#c94f4f'); g.lineWidth = 0.055 * s; g.lineCap = 'round'; g.beginPath(); g.moveTo(-0.2 * s, -0.49 * s); g.quadraticCurveTo(-0.05 * s, -0.43 * s, 0.1 * s, -0.49 * s); g.stroke(); }
  };
  const LID = { golem: '#a8634c', hibou: '#8f8cc0', dragon: '#8b8798', sirop: '#c8642c', tempete: '#5d6b98', ombre: '#2b2747', pieuvre: '#b75c86', rouille: '#70422b', voleur: '#2c434b' };
  function monster(g, id, x, y, s, o) {
    const A = LS.Anime, op = o || {}, r = clamp(op.ratio == null ? 1 : +op.ratio || 0, 0, 1); if (id === 'brume' || !MDRAW[id]) { A.brume(g, x, y, s, op.t || 0, 0.3 + 0.7 * r); return; }
    g.save(); g.translate(x, y); g.fillStyle = 'rgba(30,28,48,0.28)'; g.beginPath(); g.ellipse(0, 0, s * 0.48, s * 0.055, 0, 0, TAU); g.fill(); MDRAW[id](g, s, A, { ratio: r, asleep: !!op.asleep, lid: LID[id] }); g.restore();
  }
  // Tableau complet (ciel, collines, monstre) dans un canvas neuf, cadré pour remplir son conteneur
  function monsterCanvas(id, o) {
    const op = o || {}, W = op.w || 720, H = op.h || 480, cv = root.document.createElement('canvas'), g = cv.getContext('2d'), A = LS.Anime, m = Object.prototype.hasOwnProperty.call(MON, id) ? MON[id] : MON.brume, r = op.asleep ? 0 : op.ratio == null ? 1 : op.ratio; cv.width = W; cv.height = H; cv.setAttribute('aria-hidden', 'true'); if (!g || !A || !A.brume) return cv;
    const k = g.createLinearGradient(0, 0, 0, H * 0.85); k.addColorStop(0, m.sky[0]); k.addColorStop(1, m.sky[1]); g.fillStyle = k; g.fillRect(0, 0, W, H); A.glow(g, W * 0.72, H * 0.3, H * 0.55, '#fff1cf', 0.35);
    [[0.72, 0.1, 0.45], [0.8, 0.07, 0.75], [0.9, 0.05, 1]].forEach(([y, a, q], i) => { g.fillStyle = A.css(A.mix(m.sky[1], m.hill, q)); g.beginPath(); g.moveTo(0, H); for (let x = 0; x < W + 12; x += 12) g.lineTo(x, H * (y - a * Math.sin(x / W * (3 + i) + i * 2.1))); g.lineTo(W, H); g.fill(); });
    monster(g, id, W / 2, H * 0.94, H * (op.asleep ? 0.62 : 0.68 + 0.12 * clamp(r, 0, 1)), { ratio: r, asleep: op.asleep, t: 1 }); return cv;
  }

  function mount(el, state, opts) {
    const A = LS.Anime, o = opts || {}, doc = root.document, cv = doc.createElement('canvas'); cv.className = 'sc-anime'; cv.setAttribute('aria-hidden', 'true'); el.insertBefore(cv, el.firstChild);
    const g = cv.getContext('2d'), still = () => !!(LS.app && LS.app.reducedMotion && LS.app.reducedMotion());
    const S = { alive: true, raf: 0, last: 0, t: 0, st: null, V: null, key: '', W: 0, H: 0, dpr: Math.min(2, root.devicePixelRatio || 1), hx: null, target: 0, pose: 'idle', poseT: 0, phase: 0, fade: 1, parts: [], pk: '', visible: true, slow: 0, burst: [], wonAt: -9, bossWas: false, flash: {} };
    const gap = () => Math.max(120, S.W * 0.4), xOf = (i) => i * gap();
    function size() { const w = Math.max(200, Math.round(el.clientWidth || 340)), h = w < 480 ? Math.round(clamp(w * 0.86, 270, 330)) : w < 900 ? 340 : 400; if (w === S.W && h === S.H) return false; S.W = w; S.H = h; cv.width = Math.round(w * S.dpr); cv.height = Math.round(h * S.dpr); cv.style.height = h + 'px'; return true; }
    function rebuild() {
      const st = S.st, tod = st.tod || 'day', m = st.metaphor || 'classic', now = new Date(), key = [S.W, S.H, S.dpr, tod, m, rankStage(st.rank), st.world && st.world.id, now.getMonth(), (st.wx || {}).kind === 'overcast'].join('|'); if (key === S.key) return; S.key = key; const old = S.V;
      S.V = A.vista({ W: S.W, H: S.H, dpr: S.dpr, tone: tod, season: A.seasonOfMonth(now.getMonth()), metaphor: m, rank: rankStage(st.rank), storm: (st.wx || {}).kind === 'overcast' && tod !== 'night', world: palOf(st.world), seed: 11 + rankStage(st.rank) * 5, now: still() }); if (old) old.free(); S.fade = still() ? 0 : 1;
      const fx = st.fx || {}, L = LS.sceneLogic, n = still() || !L ? 0 : L.particleCount(fx.particles, fx.intensity, S.W); S.kind = tod === 'night' && fx.particles !== 'none' ? 'firefly' : fx.particles; S.parts = []; for (let i = 0; i < n; i++) S.parts.push({ x: Math.random() * S.W, y: Math.random() * S.H * 0.85, vx: 6 + Math.random() * 14, vy: S.kind === 'petals' || S.kind === 'dust' ? 9 + Math.random() * 9 : -2 + Math.random() * 3, r: Math.random() * 6, vr: Math.random() - 0.5, p: Math.random() * 6, s: 3 + Math.random() * 3 });
    }
    function petals(x, y, n) { if (still()) return; const C = ['#ffd3de', '#ffe08a', '#ffffff', '#f3a6bd', '#a8dcc0']; for (let i = 0; i < n; i++) { const a = -Math.PI * (0.1 + Math.random() * 0.8), v = 60 + Math.random() * 130; S.burst.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, l: 1.3 + Math.random() * 0.9, c: C[i % 5], s: 3 + Math.random() * 3.5 }); } }
    function draw(dt) {
      const st = S.st, V = S.V; if (!V || !st) return; const { W, H } = S, t = S.t, hh = H * 0.42, base = W * 0.3, y = V.pathY, n = nodeCount(st.total), idx = heroIndex(st.done, st.total), wx = st.wx || {}, moving = Math.abs(xOf(S.target) - S.hx) > 1;
      g.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); const cam = S.hx - base + V.TW * 0.02, sx = (wxx) => wxx - S.hx + base, boss = bossOf(st.boss), hero = st.hero || {}, prof = LS.app && LS.app.active ? LS.app.active() : null;
      const gear = hero.gear && LS.Hero && LS.Hero.unlocked && LS.Hero.unlocked(st.metaphor, st.rank).includes(hero.gear[st.metaphor]) ? hero.gear[st.metaphor] : null;
      V.draw(g, { cam, t, wind: 0.8, sun: sunOf(st.cel, W), rays: wx.kind === 'overcast' && st.tod !== 'night' ? 0.85 : 0, veil: 0, actors: () => {
        if (st.tod === 'day' && !still()) birds(g, W, H, t);
        // La Brume attend au loin ; elle s'efface quand le boss est vaincu
        const gone = clamp((t - S.wonAt) / 1.8, 0, 1); if (boss && (!boss.won || gone < 1)) { const r = boss.won ? 0.2 * (1 - gone) : boss.ratio, bs = H * (0.17 + 0.11 * r), bx = W * (W < 480 ? 0.83 : 0.87), by = V.pathY - H * 0.1; g.save(); if (boss.won) g.globalAlpha = 1 - gone; A.brume(g, bx, by, bs, t, 0.35 + 0.65 * r); g.restore(); if (!boss.won) { const bw = H * 0.2, yy = by - bs * 1.02 - 8; g.fillStyle = 'rgba(48,40,70,0.55)'; g.beginPath(); g.roundRect(bx - bw / 2 - 2, yy - 2, bw + 4, 9, 5); g.fill(); g.fillStyle = '#f3d06a'; g.beginPath(); g.roundRect(bx - bw / 2, yy, Math.max(5, bw * boss.ratio), 5, 3); g.fill(); } }
        const dk = decoOf(st.deco); for (let i = 0; i <= n; i++) { const X = sx(xOf(i) + gap() * 0.55); if (dk && X > -90 && X < W + 90) deco(g, dk, X, y - H * 0.052, H * 0.13, t); }
        for (let i = 1; i <= n; i++) { const X = sx(xOf(i) + hh * 0.3); if (X > -60 && X < W + 60) lantern(g, X, y - H * 0.03, H * 0.19, i <= idx && S.hx > xOf(i) - 6, i === idx + 1, t); }
        if (n) { const X = sx(xOf(n + 1) + hh * 0.35); if (X > -140 && X < W + 140) arch(g, X, y - H * 0.018, H * 0.46, t, idx > n); }
        if (st.chest && st.chest.ready && !st.chest.opened) { const X = sx(xOf(S.target) + gap() * 0.56); if (X < W + 50) chestBox(g, X, y + H * 0.018, H * 0.13, t); }
        const pose = moving ? (Math.abs(xOf(S.target) - S.hx) > gap() * 0.7 ? 'run' : 'walk') : S.pose, dir = moving && xOf(S.target) < S.hx ? -1 : 1;
        if (st.companion) A.companion(g, { kind: kindOf(st.companion.species, st.metaphor), stage: clamp(Math.floor(+st.companion.stage || 1), 1, 5), x: base - hh * 0.62 * dir, y: y - 2, s: H * 0.17, t, run: moving, dir, still: still() });
        if (gear === 'horse') A.companion(g, { kind: 'fox', pony: true, stage: 3, x: base - hh * 1.1, y: y - 5, s: H * 0.24, t, run: moving, dir, still: still() }); if (gear === 'drone') A.companion(g, { kind: 'drone', stage: 1, x: base + hh * 0.42, y: y - hh * 0.4, s: H * 0.12, t, still: still() });
        A.person(g, { ...look(prof), x: base, y: y + H * 0.012, h: hh, dir, t, phase: S.phase, pose, hero, gear, metaphor: st.metaphor, wind: 0.75, still: still(), age: prof && prof.birth ? clamp((Date.now() - new Date(prof.birth)) / 3.15576e10, 18, 100) || 30 : 30 });
      } });
      if (S.parts.length) motes(g, S.parts, W, H, t, dt, S.kind, V.T);
      S.burst = S.burst.filter((p) => (p.l -= dt) > 0); S.burst.forEach((p) => { p.vy += 150 * dt; p.vx *= 0.985; p.vy *= 0.97; p.x += p.vx * dt; p.y += p.vy * dt; g.save(); g.globalAlpha = clamp(p.l, 0, 1); g.translate(p.x, p.y); g.rotate(p.r + t * 3); g.scale(1, 0.5 + 0.5 * Math.abs(Math.sin(t * 5 + p.r))); g.fillStyle = p.c; g.beginPath(); g.ellipse(0, 0, p.s, p.s * 0.62, 0, 0, Math.PI * 2); g.fill(); g.restore(); });
      if (S.fade > 0) { if (V.ready) S.fade -= dt * 1.7; g.fillStyle = 'rgba(255,252,240,' + clamp(S.fade, 0, 1).toFixed(3) + ')'; g.fillRect(0, 0, W, H); }
    }
    function step(dt) {
      S.t += dt; if (S.V && !S.V.ready) S.V.step(); const X = xOf(S.target), d = X - S.hx;
      if (Math.abs(d) > 0.5) { const run = Math.abs(d) > gap() * 0.7, v = S.H * (run ? 0.62 : 0.36), mv = Math.sign(d) * Math.min(Math.abs(d), v * dt); S.hx += mv; S.phase += (Math.abs(mv) / (S.H * 0.36 * (run ? 0.5 : 0.36))) * Math.PI; if (Math.abs(X - S.hx) <= 0.5) { S.hx = X; if (d > 0) { S.pose = S.target > nodeCount(S.st.total) ? 'victory' : 'cheer'; S.poseT = S.t; petals(S.W * 0.36, S.H * 0.62, S.target > nodeCount(S.st.total) ? 46 : 20); } } }
      if (POSE_S[S.pose] && S.t - S.poseT > POSE_S[S.pose]) S.pose = 'idle';
    }
    function loop(now) {
      S.raf = 0; if (!S.alive) return; if (!el.isConnected) { api.destroy(); return; } const raw = S.last ? (now - S.last) / 1000 : 0.016, dt = Math.min(0.05, raw); S.last = now;
      // Appareil lent : résolution réduite après une série d'images lentes (jamais à cause d'une pause d'onglet)
      if (S.V && S.V.ready && raw < 0.5) { S.slow = raw > 0.034 ? S.slow + 1 : Math.max(0, S.slow - 2); if (S.slow > 45 && S.dpr > 1) { S.dpr = Math.max(1, S.dpr - 0.5); S.slow = 0; S.W = 0; size(); rebuild(); } }
      try { step(dt); draw(dt); } catch (e) { console.error('scène', e); api.destroy(); if (o.onLost) o.onLost(); return; }
      start();
    }
    function start() { if (S.alive && !S.film && !S.raf && S.visible && !doc.hidden && !still()) S.raf = root.requestAnimationFrame(loop); }
    function stop() { if (S.raf) root.cancelAnimationFrame(S.raf); S.raf = 0; S.last = 0; }
    // Plan rendu (film.js) : posé par-dessus le canvas, qui s'arrête ; en cas d'échec le dessin reprend.
    function plate() {
      const F = LS.Film, st = S.st; if (!F || !st) return false; const mood = (LS.app && LS.app.combat && LS.app.combat.mood(st)) || '', p = F.pick(mood, st.metaphor + '/monde' + (st.world && st.world.index), st.metaphor, st.metaphor === 'classic' ? 'home' : ''); if (!p) { if (S.film) { S.film.destroy(); S.film = null; S.filmSrc = ''; cv.style.visibility = ''; } return false; }
      if (S.film && S.filmSrc === p.src) return true; if (S.film) S.film.destroy(); S.film = F.mount(el, p, { still: still(), onFail: () => { S.film = null; S.filmSrc = ''; cv.style.visibility = ''; if (S.alive) { rebuild(); start(); } } }); S.filmSrc = S.film ? p.src : ''; cv.style.visibility = S.film ? 'hidden' : ''; if (S.film) stop(); return !!S.film;
    }
    const onVis = () => { if (doc.hidden) stop(); else start(); }, onTap = () => { if (S.pose === 'idle' && !still()) { S.pose = 'wave'; S.poseT = S.t; } };
    const api = {
      update(st) {
        if (!S.alive || !st) return; const first = !S.st, n0 = S.st ? nodeCount(S.st.total) : -1; S.st = st;
        // Boss de la semaine apaisé sous nos yeux : combat.js joue déjà ce film ; sans lui, petit film puis la scène reprend
        const bw = bossOf(st.boss), wonNow = !first && !!(bw && bw.won) && S.bossWas; if (wonNow && LS.Film && LS.app && LS.app.filmMoment && !LS.app.combat) { const p = LS.Film.pick('adv/paix'); if (p) root.setTimeout(() => LS.app.filmMoment(p, LS.i18n && LS.i18n.t ? LS.i18n.t('La Brume s’endort enfin. Le ciel te remercie.') : 'La Brume s’endort enfin. Le ciel te remercie.'), 900); }
        if (plate()) { S.bossWas = !!bw && !bw.won; return; } rebuild(); const i = heroIndex(st.done, st.total); if (first || n0 !== nodeCount(st.total) || still()) S.hx = xOf(i); S.target = i;
        const b = bossOf(st.boss), won = !!(b && b.won); if (!first && won && S.bossWas) { S.wonAt = S.t; petals(S.W * 0.8, S.H * 0.6, 40); } S.bossWas = !!b && !b.won;
        if (still()) { stop(); S.t = 2; S.pose = 'idle'; draw(0); } else start();
      },
      pose(name) { if (POSE_S[name]) { S.pose = name; S.poseT = S.t; } start(); },
      celebrate(kind) { if (still()) return; S.pose = kind === 'level' ? 'victory' : 'cheer'; S.poseT = S.t; if (kind === 'level') petals(S.W * 0.3, S.H * 0.6, 50); start(); },
      destroy() { if (!S.alive) return; S.alive = false; stop(); if (S.film) S.film.destroy(); if (S.ro) S.ro.disconnect(); if (S.io) S.io.disconnect(); doc.removeEventListener('visibilitychange', onVis); el.removeEventListener('pointerdown', onTap); if (S.V) S.V.free(); cv.remove(); if (current === api) current = null; },
      stats: () => ({ ready: !!(S.V && S.V.ready), running: !!S.raf, target: S.target, x: S.hx, dpr: S.dpr, pose: S.pose, parts: S.parts.length })
    };
    if (root.ResizeObserver) { S.ro = new root.ResizeObserver(() => { if (S.alive && S.st && size() && !S.film) { rebuild(); S.hx = xOf(S.target); if (still()) draw(0); else start(); } }); S.ro.observe(el); }
    if (root.IntersectionObserver) { S.io = new root.IntersectionObserver((es) => { S.visible = es[es.length - 1].isIntersecting; if (S.visible) start(); else stop(); }); S.io.observe(el); }
    doc.addEventListener('visibilitychange', onVis); el.addEventListener('pointerdown', onTap); current = api; api.update(state); return api;
  }
  // Repli sans vidéo (format non lu, animations réduites…) : l'image du film d'abord, le portrait dessiné seulement si elle manque aussi.
  function portraitOf(id, o) {
    const p = LS.FilmPlates && LS.FilmPlates['mon/' + id + '/' + (o && o.asleep ? 'defaite' : 'rencontre')], doc = root.document;
    if (!p || !p.poster || !doc || !LS.Film || !LS.Film.safe(p)) return monsterCanvas(id, o);
    const i = doc.createElement('img'); i.alt = ''; i.setAttribute('aria-hidden', 'true'); i.className = 'mon-img';
    i.addEventListener('error', () => { if (!i.parentNode) return; const c = monsterCanvas(id, o); c.className = i.className; i.replaceWith(c); }, { once: true });
    i.src = p.poster; return i;
  }
  if (LS.Anime) Object.assign(LS.Anime, { monster, monsterCanvas: portraitOf });
  LS.SceneAnime = { MON_IDS: Object.keys(MON), supported, mount, logic, motes, stats: () => (current ? current.stats() : null) };
})(typeof window !== 'undefined' ? window : globalThis);
