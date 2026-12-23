/* Lifespan — réactions en vrais plans dessinés. Un film court est garé, invisible, sur l'image fixe ; une réaction y joue un passage
   puis rend la main à l'image, qui est exactement la dernière image du film. Rien ne tourne au repos, rien n'est déformé.
   LS.Reel.mount(el, plan, { onReady, onFail }) → { node, hit(force), poke(), play(nom), busy(), ready(), destroy() } ou null.
   plan : { src, segs: { nom: [début, fin ?, vitesse ?] }, park } ; LS.Reel.monster(id), LS.Reel.face(id) et LS.Scenes.plan(id, genre) donnent ceux du jeu. */
(function (root) {
  const LS = (root.LS = root.LS || {}), A = 'assets/film/';
  /* ---------- Plans ---------- */
  // Monstres : « hit » et « poke » sont notés dans film-plates.js, à côté du film de rencontre
  function monster(id) { const k = 'mon/' + id + '/rencontre', P = LS.FilmPlates || {}, p = Object.prototype.hasOwnProperty.call(P, k) ? P[k] : null; return p && Array.isArray(p.hit) && Array.isArray(p.poke) ? { src: p.src, segs: { hit: p.hit, poke: p.poke }, park: 'hit' } : null; }
  const HERO = ['heros', 'heroine'];
  function face(id) { return HERO.includes(id) ? { src: A + 'hero-' + id + '-visage.mp4', still: A + 'hero-' + id + '-visage.webp', segs: id === 'heroine' ? { a: [2.1], b: [4.05] } : { a: [0], b: [1.6] }, park: 'a' } : null; }

  /* ---------- Films gardés en mémoire : le passage part sans attente ---------- */
  const mem = new Map(), KEEP = 7; // src → { url, n, job }
  function warm(src) {
    let m = mem.get(src); if (m) { mem.delete(src); mem.set(src, m); return m.job; } m = { url: '', n: 0, job: null }; mem.set(src, m);
    m.job = root.fetch(src).then((q) => { if (!q.ok) throw new Error(String(q.status)); return q.blob(); }).then((b) => { m.url = root.URL.createObjectURL(b); trim(); return m; }); m.job.catch(() => { if (mem.get(src) === m) mem.delete(src); }); return m.job;
  }
  function trim() { for (const [k, m] of mem) { if (mem.size <= KEEP) return; if (m.url && !m.n) { mem.delete(k); root.URL.revokeObjectURL(m.url); } } }
  const isWarm = (src) => { const m = mem.get(src); return !!(m && m.url); };
  const refused = () => !root.fetch || !root.URL || !root.URL.createObjectURL || !!(root.navigator && root.navigator.connection && root.navigator.connection.saveData) || !!(LS.Prefs && LS.Prefs.get().film === 'off');

  // Fin de passage : le geste se pose (le film ralentit sur sa dernière demi-seconde) au lieu de s'arrêter net
  const rateAt = (left, rate) => rate * (left > 0.5 ? 1 : Math.max(0.5, 0.5 + left));

  const live = new Set(); // films posés ; ceux d'une feuille fermée sont libérés au film suivant
  function mount(el, plan, o) {
    live.forEach((a) => { if (a.node.isConnected === false) a.destroy(); });
    if (!el || !plan || !root.document || refused()) return null; const op = o || {}, v = root.document.createElement('video'); let alive = true, ready = false, raf = 0, act = null, held = null, tm = 0;
    v.className = 'reel'; v.muted = true; v.playsInline = true; v.preload = 'auto'; ['muted', 'playsinline'].forEach((k) => v.setAttribute(k, '')); v.setAttribute('aria-hidden', 'true'); v.disablePictureInPicture = true;
    const fail = () => { if (!alive) return; api.destroy(); if (op.onFail) op.onFail(); }, go = (t) => { if (Math.abs(v.currentTime - t) > 0.02) v.currentTime = t; };
    const park = () => { tm = 0; if (alive && !act) go(plan.segs[plan.park][0]); };
    const end = () => { const a = act; if (!a) return; act = null; if (raf) root.cancelAnimationFrame(raf); raf = 0; v.pause(); if (!a.stay) { v.classList.remove('on'); tm = root.setTimeout(park, 420); } if (a.done) a.done(); };
    const step = (now) => {
      raf = 0; if (!alive || !act) return; if (!v.isConnected) { api.destroy(); return; } const t = v.currentTime, a = act; if (a.t0 == null) a.t0 = now;
      // On ne montre le film que lorsqu'il est vraiment sur le bon passage
      if (!a.on && !v.seeking && v.readyState > 1 && t >= a.from - 0.05 && t < a.to) { a.on = true; v.classList.add('on'); }
      if (a.on && (v.ended || t >= a.to - 0.02)) { end(); return; } if (now - a.t0 > a.max) { end(); return; } // lecture bloquée : l'image fixe reste
      if (a.on) { const r = a.stay ? a.rate : rateAt(a.to - t, a.rate); if (Math.abs(v.playbackRate - r) > 0.04) v.playbackRate = r; if (v.paused && !v.seeking) start(); } raf = root.requestAnimationFrame(step);
    };
    const start = () => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };
    const play = (name, done) => {
      const s = Object.prototype.hasOwnProperty.call(plan.segs, name) ? plan.segs[name] : null; if (!alive || !ready || !s) return false; if (tm) { root.clearTimeout(tm); tm = 0; } const old = act, to = Math.min(s[1] || Infinity, v.duration || Infinity), rate = s[2] || 1;
      act = { from: s[0], to, rate, stay: !!s[3], done, on: false, t0: null, max: ((to - s[0]) / rate) * 1000 + 2500 }; if (old && old.done) old.done(); go(s[0]); v.playbackRate = rate; start(); if (!raf) raf = root.requestAnimationFrame(step); return true;
    };
    const api = { node: v, ready: () => ready, busy: () => !!act, play, poke: (done) => play('poke', done), hit: (force, done) => play(force != null && force < 0.6 ? 'poke' : 'hit', done),
      destroy() { if (!alive) return; alive = false; live.delete(api); act = null; if (raf) root.cancelAnimationFrame(raf); if (tm) root.clearTimeout(tm); raf = tm = 0; v.pause(); v.removeAttribute('src'); v.load(); v.remove(); if (held) { held.n--; held = null; trim(); } } };
    v.addEventListener('error', fail); v.addEventListener('loadedmetadata', () => { if (!alive || ready) return; ready = true; park(); if (op.onReady) op.onReady(api); });
    el.appendChild(v); live.add(api); warm(plan.src).then((m) => { if (!alive) return; held = m; m.n++; v.src = m.url; }, fail); return api;
  }
  LS.Reel = { mount, monster, face, warm: (src) => { if (!refused()) warm(src).catch(() => {}); }, isWarm, rateAt };
})(typeof window !== 'undefined' ? window : globalThis);
