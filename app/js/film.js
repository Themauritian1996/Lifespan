/* Lifespan — plans rendus (vidéos et décors peints) déposés dans app/assets/film/. Voir docs/PLANS-FILM.md.
   Le manifeste LS.FilmPlates liste ce qui existe ; un plan absent, illisible ou refusé (données réduites) laisse la scène dessinée par code.
   LS.Film.pick(clé…) → premier plan disponible ; LS.Film.mount(el, plan, { still }) → { destroy } pose la vidéo en boucle, muette. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  // clé → { src, poster, loop } ; les clés vont du plus précis au plus général : 'classic/dusk', 'classic', 'home'
  const PLATES = (LS.FilmPlates = LS.FilmPlates || {});
  const safe = (p) => !!p && typeof p.src === 'string' && /^assets\/film\/[\w-]+\.(mp4|webm|webp|jpg)$/.test(p.src) && (!p.poster || /^assets\/film\/[\w-]+\.(webp|jpg)$/.test(p.poster));
  const dead = new Set();
  /* Films gardés en mémoire (les 12 derniers) : préparés d'avance quand l'écran est calme, ils s'ouvrent sans attente. */
  const kept = new Map(), using = new Map(), queue = []; let busy = false; const KEEP = 12;
  const saving = () => !!(root.navigator && root.navigator.connection && root.navigator.connection.saveData);
  function trim() { for (const [k, u] of kept) { if (kept.size <= KEEP) return; if (!using.get(k)) { kept.delete(k); root.URL.revokeObjectURL(u); } } }
  function next() {
    if (busy || !queue.length) return; const src = queue.shift(); if (kept.has(src) || dead.has(src)) { next(); return; } busy = true;
    root.fetch(src).then((q) => (q.ok ? q.blob() : null)).then((b) => { if (b && /^video\//.test(b.type || 'video/mp4')) { kept.set(src, root.URL.createObjectURL(b)); trim(); } }).catch(() => {}).then(() => { busy = false; root.setTimeout(next, 150); });
  }
  // Prépare des plans par leurs clés, un à la fois ; rien en économie de données ou si les films sont coupés.
  function preload(...keys) {
    if (!root.fetch || !root.URL || !root.URL.createObjectURL || saving() || (LS.Prefs && LS.Prefs.get().film === 'off') || (LS.app && LS.app.reducedMotion && LS.app.reducedMotion())) return;
    keys.forEach((k) => { const p = k && pick(k); if (p && /\.(mp4|webm)$/.test(p.src) && !kept.has(p.src) && !queue.includes(p.src) && queue.length < KEEP) queue.push(p.src); }); next();
  }
  // Genre du héros : 'f' | 'm' | 'x' (neutre : tous les plans conviennent). Une clé « f:… » passe toujours avant pour un héros féminin.
  const genre = () => { try { const p = LS.app && LS.app.active && LS.app.active(), g = p && p.game && p.game.hero && p.game.hero.g; return g === 'f' || g === 'm' ? g : 'x'; } catch (e) { return 'x'; } };
  const get = (k) => (Object.prototype.hasOwnProperty.call(PLATES, k) && safe(PLATES[k]) && !dead.has(PLATES[k].src) ? PLATES[k] : null);
  function pick(...keys) { const g = genre(); for (const k of keys) { const v = g === 'f' ? get('f:' + k) : null; if (v) return v; const p = get(k); if (p && !(p.who && g !== 'x' && p.who !== g)) return p; } return null; }
  function mount(el, plate, o) {
    const op = o || {}, doc = root.document, video = /\.(mp4|webm)$/.test(plate.src), save = saving(), asImage = !video || op.still || save;
    if (asImage && video && !plate.poster) return null;
    const n = doc.createElement(asImage ? 'img' : 'video'); n.className = 'film-plate'; n.setAttribute('aria-hidden', 'true');
    let alive = true, io = null, held = false; const free = () => { if (held) { held = false; using.set(plate.src, Math.max(0, (using.get(plate.src) || 1) - 1)); trim(); } };
    const fail = () => { if (!alive) return; if (held) { const u = kept.get(plate.src); free(); kept.delete(plate.src); if (u) root.URL.revokeObjectURL(u); n.src = plate.src; return; } // copie en mémoire illisible : on reprend le fichier
      dead.add(plate.src); api.destroy(); if (op.onFail) op.onFail(); };
    const see = () => { if (!alive || asImage || n.readyState < 2) return; if (!n.isConnected) { // écran quitté ou feuille fermée : la vidéo est libérée
       api.destroy(); return; } if (doc.hidden || api.off) n.pause(); else { const p = n.play(); if (p && p.catch) p.catch(() => {}); } };
    const api = { off: false, node: n, destroy() { if (!alive) return; alive = false; if (io) io.disconnect(); doc.removeEventListener('visibilitychange', see); if (!asImage) { n.pause(); n.removeAttribute('src'); n.load(); } free(); n.remove(); } };
    n.addEventListener('error', fail);
    if (asImage) { n.alt = ''; n.src = video ? plate.poster : plate.src; }
    else { n.muted = true; const from = +plate.loopFrom || 0; n.loop = plate.loop !== false && !from; if (from) n.addEventListener('ended', () => { if (!alive) return; n.currentTime = from; see(); }); if (plate.loop === false && op.onEnd) n.addEventListener('ended', op.onEnd); n.playsInline = true; n.setAttribute('playsinline', ''); n.setAttribute('muted', ''); n.preload = 'auto'; if (plate.poster) n.poster = plate.first || plate.poster; const u = kept.get(plate.src);
      if (u) { kept.delete(plate.src); kept.set(plate.src, u); held = true; using.set(plate.src, (using.get(plate.src) || 0) + 1); } n.src = u || plate.src;
      // L'attente montre la première image du film, puis il part quand il peut aller au bout sans pause (1,2 s au plus après la première image).
      let went = false; const go = () => { if (!went) { went = true; see(); } }; n.addEventListener('canplaythrough', go, { once: true }); n.addEventListener('loadeddata', () => root.setTimeout(go, u ? 0 : 1200), { once: true }); doc.addEventListener('visibilitychange', see); if (root.IntersectionObserver) { io = new root.IntersectionObserver((e) => { api.off = !e[e.length - 1].isIntersecting; see(); }); io.observe(n); } }
    el.insertBefore(n, el.firstChild); return api;
  }
  LS.Film = { pick, mount, safe, genre, preload, stats: () => ({ kept: Array.from(kept.keys()), queue: queue.length }) };
})(typeof window !== 'undefined' ? window : globalThis);
