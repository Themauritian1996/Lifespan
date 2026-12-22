/* Lifespan — avatar « anime peint » : la personne dans une petite prairie, dessinée par anime-cast.js.
   Silhouette : IMC et tour de taille. Posture et cheveux : âge et âge de risque. Fleurs : potentiel exploité (0 à 100).
   Lanternes d'organes (annotations) : couleur selon le risque relatif. Glisser pour la faire se retourner. */
(function (root) {
  const LS = (root.LS = root.LS || {}), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const token = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  // y : hauteur sur le corps (0 = pieds, 1 = sommet) ; side : côté de l'étiquette
  const ORGANS = [{ key: 'dem', label: 'Cerveau', y: 0.9, side: -1, at: 0.74 }, { key: 'lung', label: 'Poumons', y: 0.6, side: -1, at: 0.47 }, { key: 'cvd', label: 'Cœur', y: 0.62, side: 1, at: 0.68 }, { key: 't2d', label: 'Diabète', y: 0.46, side: 1, at: 0.4 }];
  function organTone(rr) { return rr == null ? 'text' : rr < 0.9 ? 'good' : rr < 1.15 ? 'text' : rr < 1.5 ? 'warn' : 'bad'; }
  class Avatar {
    constructor(canvas, params) {
      this.c = canvas; this.g = canvas.getContext('2d'); this.p = Object.assign({ sex: 'M', bmi: 23, waistExcess: 0, vitality: 0.8, age: 40, riskAge: 40, rhr: 66, score: 80, organs: {}, callouts: false }, params || {}); this.dir = 1; this.pose = 'idle'; this.poseT = 0;
      const A = LS.app; this.reduced = !!(A && A.reducedMotion && A.reducedMotion());
      this.ro = new ResizeObserver(() => this.build()); this.ro.observe(canvas); this.vis = true; if (root.IntersectionObserver) { this.io = new IntersectionObserver((e) => { this.vis = e[e.length - 1].isIntersecting; }); this.io.observe(canvas); }
      let x0 = null; canvas.style.touchAction = 'pan-y'; canvas.addEventListener('pointerdown', (e) => { x0 = e.clientX; this.pose = 'wave'; this.poseT = this.t || 0; }); canvas.addEventListener('pointermove', (e) => { if (x0 != null && Math.abs(e.clientX - x0) > 24) { this.dir = e.clientX > x0 ? 1 : -1; x0 = e.clientX; if (this.reduced) this.draw(1); } }); ['pointerup', 'pointercancel'].forEach((k) => canvas.addEventListener(k, () => { x0 = null; }));
      this.build(); if (!this.reduced) { const loop = (n) => { if (!canvas.isConnected) { this.ro.disconnect(); if (this.io) this.io.disconnect(); if (this.V) this.V.free(); return; } if (this.vis && !document.hidden && n - (this.last || 0) > 24) { this.last = n; this.draw(n / 1000); } requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
    }
    set(params) { Object.assign(this.p, params); if (this.reduced) this.draw(1); }
    build() {
      const c = this.c, W = c.clientWidth || 300, H = c.clientHeight || 380, d = Math.min(2, root.devicePixelRatio || 1), A = LS.Anime; if (!W || !H || !A || !A.vista || (W === this.W && H === this.H)) return; Object.assign(this, { W, H, d }); c.width = Math.round(W * d); c.height = Math.round(H * d); if (this.V) this.V.free();
      const S = LS.sceneLogic, tod = S ? S.timeOfDay(new Date().getHours()) : 'day', m = S && LS.app.universe ? S.normMetaphor(LS.app.universe()) : 'classic'; this.m = m; this.moon = tod === 'night';
      this.V = A.vista({ W, H, dpr: Math.min(d, 1.5), tone: tod, season: A.seasonOfMonth(new Date().getMonth()), metaphor: m, rank: 0, seed: 29, bloom: 0.15 + clamp(this.p.score || 0, 0, 100) / 70, now: this.reduced }); if (this.reduced) this.draw(1);
    }
    draw(t) {
      const { g, V, W, H, d, p } = this, A = LS.Anime; if (!V) return; this.t = t; if (!V.ready) V.step(); if (this.pose === 'wave' && t - this.poseT > 1.7) this.pose = 'idle'; g.setTransform(d, 0, 0, d, 0, 0);
      const h = Math.min(H * 0.6, W * 0.85), x = W / 2, y = V.pathY + H * 0.02, prof = LS.app.active && LS.app.active(), hero = (prof && prof.game && prof.game.hero && LS.Hero && LS.Hero.clean(prof.game.hero)) || (LS.Hero && LS.Hero.DEFAULT) || {};
      V.draw(g, { cam: V.TW * 0.16, t, wind: 0.6, sun: { x: 0.2, y: 0.16, moon: this.moon }, actors: () => A.person(g, { x, y, h, t, still: this.reduced, dir: this.dir, pose: this.pose, hero, age: p.age, metaphor: this.m, stoop: clamp((p.riskAge - 62) / 34, 0, 0.8), build: 1 + clamp((p.bmi - 22.5) / 22, -0.16, 0.5) + (p.waistExcess || 0) * 0.06, vitality: p.vitality, wind: 0.6 }) });
      if (!p.callouts) return; const surf = token('--surface'), text = token('--text'), beat = this.reduced ? 0 : Math.pow(Math.max(0, Math.sin((t / 60) * (p.rhr || 66) * Math.PI)), 8);
      g.font = '500 13px ' + (token('--f-body') || 'sans-serif'); g.textBaseline = 'middle';
      ORGANS.forEach((o) => { const tone = organTone(p.organs[o.key]), col = tone === 'text' ? '#8fb6c9' : token('--' + tone), lab = LS.i18n && LS.i18n.t ? LS.i18n.t(o.label) : o.label, w = g.measureText(lab).width + 34, ly = y - h * (o.at + 0.04) + (this.reduced ? 0 : Math.sin(t * 1.3 + o.at * 9) * 2), lx = o.side < 0 ? 12 : W - 12 - w, ox = x + this.dir * h * 0.02, oy = y - h * o.y, r = 4.5 + (o.key === 'cvd' ? beat * 2.4 : 0);
        g.strokeStyle = surf; g.lineWidth = 1.6; g.globalAlpha = 0.9; g.beginPath(); g.moveTo(o.side < 0 ? lx + w : lx, ly); g.quadraticCurveTo((ox + (o.side < 0 ? lx + w : lx)) / 2, ly, ox, oy); g.stroke(); g.globalAlpha = 1; A.glow(g, ox, oy, 15 + r, col, 0.75); g.fillStyle = surf; g.beginPath(); g.arc(ox, oy, r + 1.6, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(ox, oy, r, 0, 7); g.fill();
        g.fillStyle = surf; g.beginPath(); g.roundRect(lx, ly - 14, w, 28, 14); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(lx + 14, ly, 4.5, 0, 7); g.fill(); g.fillStyle = text; g.fillText(lab, lx + 24, ly + 0.5); });
    }
  }
  Avatar.organTone = organTone; LS.Avatar = Avatar;
})(typeof window !== 'undefined' ? window : globalThis);
