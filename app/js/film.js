/* Lifespan — plans rendus (vidéos et décors peints) déposés dans app/assets/film/. Voir docs/PLANS-FILM.md.
   Le manifeste LS.FilmPlates liste ce qui existe ; un plan absent, illisible ou refusé (données réduites) laisse la scène dessinée par code.
   LS.Film.pick(clé…) → premier plan disponible ; LS.Film.mount(el, plan, { still }) → { destroy } pose la vidéo en boucle, muette. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  // clé → { src, poster, loop } ; les clés vont du plus précis au plus général : 'classic/dusk', 'classic', 'home'
  const PLATES = (LS.FilmPlates = LS.FilmPlates || {});
  const safe = (p) => !!p && typeof p.src === 'string' && /^assets\/film\/[\w-]+\.(mp4|webm|webp|jpg)$/.test(p.src) && (!p.poster || /^assets\/film\/[\w-]+\.(webp|jpg)$/.test(p.poster));
  const dead = new Set();
  // Genre du héros : 'f' | 'm' | 'x' (neutre : tous les plans conviennent). Une clé « f:… » passe toujours avant pour un héros féminin.
  const genre = () => { try { const p = LS.app && LS.app.active && LS.app.active(), g = p && p.game && p.game.hero && p.game.hero.g; return g === 'f' || g === 'm' ? g : 'x'; } catch (e) { return 'x'; } };
  const get = (k) => (Object.prototype.hasOwnProperty.call(PLATES, k) && safe(PLATES[k]) && !dead.has(PLATES[k].src) ? PLATES[k] : null);
  function pick(...keys) { const g = genre(); for (const k of keys) { const v = g === 'f' ? get('f:' + k) : null; if (v) return v; const p = get(k); if (p && !(p.who && g !== 'x' && p.who !== g)) return p; } return null; }
  function mount(el, plate, o) {
    const op = o || {}, doc = root.document, video = /\.(mp4|webm)$/.test(plate.src), save = !!(root.navigator && root.navigator.connection && root.navigator.connection.saveData), asImage = !video || op.still || save;
    if (asImage && video && !plate.poster) return null;
    const n = doc.createElement(asImage ? 'img' : 'video'); n.className = 'film-plate'; n.setAttribute('aria-hidden', 'true');
    let alive = true, io = null; const fail = () => { if (!alive) return; dead.add(plate.src); api.destroy(); if (op.onFail) op.onFail(); };
    const see = () => { if (!alive || asImage) return; if (!n.isConnected) { // écran quitté ou feuille fermée : la vidéo est libérée
       api.destroy(); return; } if (doc.hidden || api.off) n.pause(); else { const p = n.play(); if (p && p.catch) p.catch(() => {}); } };
    const api = { off: false, node: n, destroy() { if (!alive) return; alive = false; if (io) io.disconnect(); doc.removeEventListener('visibilitychange', see); if (!asImage) { n.pause(); n.removeAttribute('src'); n.load(); } n.remove(); } };
    n.addEventListener('error', fail);
    if (asImage) { n.alt = ''; n.src = video ? plate.poster : plate.src; }
    else { n.muted = true; const from = +plate.loopFrom || 0; n.loop = plate.loop !== false && !from; if (from) n.addEventListener('ended', () => { if (!alive) return; n.currentTime = from; see(); }); if (plate.loop === false && op.onEnd) n.addEventListener('ended', op.onEnd); n.playsInline = true; n.setAttribute('playsinline', ''); n.setAttribute('muted', ''); n.preload = 'metadata'; if (plate.poster) n.poster = plate.poster; n.src = plate.src; n.addEventListener('loadeddata', see, { once: true }); doc.addEventListener('visibilitychange', see); if (root.IntersectionObserver) { io = new root.IntersectionObserver((e) => { api.off = !e[e.length - 1].isIntersecting; see(); }); io.observe(n); } }
    el.insertBefore(n, el.firstChild); return api;
  }
  LS.Film = { pick, mount, safe, genre };
})(typeof window !== 'undefined' ? window : globalThis);
