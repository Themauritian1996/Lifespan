/* Lifespan — deux restes de l'ancienne scène dessinée, encore utiles ailleurs :
   LS.SceneAnime.motes (feuilles et flocons du Voyage) et LS.Anime.monsterCanvas(id, { asleep }) → image peinte du monstre, sans vidéo. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  // Particules d'air : graines, pétales, feuilles, braises, éclats ou lucioles.
  function motes(g, list, W, H, t, dt, kind, T) {
    const A = LS.Anime; list.forEach((p) => { p.x += (p.vx + Math.sin(t * 0.8 + p.p) * 9) * dt; p.y += (p.vy + Math.cos(t * 1.1 + p.p) * 6) * dt; p.r += dt * p.vr; if (p.x > W + 12) p.x = -10; if (p.x < -12) p.x = W + 10; if (p.y > H * 0.95) { p.y = -8; p.x = Math.random() * W; } if (p.y < -12) p.y = H * 0.8; const s = p.s;
      if (kind === 'firefly') { const a = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.3 + p.p)); A.glow(g, p.x, p.y, s * 3.6, '#dcf77a', 0.75 * a); return; }
      if (kind === 'sparks') { A.glow(g, p.x, p.y, s * 2, '#ffc26a', 0.8); return; }
      if (kind === 'stars') { g.fillStyle = 'rgba(255,250,220,' + (0.4 + 0.5 * Math.abs(Math.sin(t * 2 + p.p))).toFixed(2) + ')'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, r = i % 2 ? s * 0.3 : s * 1.1; g.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); } g.fill(); return; }
      g.save(); g.translate(p.x, p.y); g.rotate(p.r); if (kind === 'petals' || kind === 'dust') { g.scale(1, 0.45 + 0.5 * Math.abs(Math.sin(t * 1.7 + p.p))); g.fillStyle = kind === 'petals' ? '#ffd3de' : p.p > 3 ? '#e9a04c' : '#c9763f'; g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s, s, 0); g.quadraticCurveTo(0, s * 0.8, -s, 0); g.fill(); } else { g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 0.7; g.beginPath(); for (let i = 0; i < 6; i++) { const a = -Math.PI * 0.95 + i * 0.36; g.moveTo(0, 0); g.lineTo(Math.cos(a) * s * 1.2, Math.sin(a) * s * 1.2); } g.moveTo(0, 0); g.lineTo(0, s * 1.3); g.stroke(); } g.restore(); });
  }
  // Repli sans vidéo (format non lu, animations réduites…) : l'image du film ; si elle manque aussi, le fond uni du cadre reste.
  function portraitOf(id, o) {
    const p = LS.FilmPlates && LS.FilmPlates['mon/' + id + '/' + (o && o.asleep ? 'defaite' : 'rencontre')], src = p && p.poster && LS.Film && LS.Film.safe(p) ? p.poster : '', i = root.document.createElement('img');
    i.alt = ''; i.setAttribute('aria-hidden', 'true'); i.className = 'mon-img'; i.addEventListener('error', () => { i.hidden = true; });
    if (src) i.src = src; else i.hidden = true; return i;
  }
  if (LS.Anime) Object.assign(LS.Anime, { monsterCanvas: portraitOf });
  LS.SceneAnime = { motes };
})(typeof window !== 'undefined' ? window : globalThis);
