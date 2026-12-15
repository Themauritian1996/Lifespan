/* Lifespan — animations d'interface (tâche M). Contrat : docs/CONTRATS-UI-3D.md
   Partie pure (testée dans tests/motion.test.mjs) puis partie navigateur.
   Règles : seulement transform/opacity, jamais d'état caché posé par le CSS (Web Animations avec fill « backwards »),
   rien ne bloque un clic, animations réduites → pas de mouvement, chiffres directs. */
(function () {
  const LS = window.LS = window.LS || {};
  const MO = LS.Motion = LS.Motion || {};

  /* ---------- Logique pure ---------- */
  const CASCADE = { step: 55, maxDelay: 130, duration: 260, maxTiles: 12 }; // fin au plus tard à 390 ms (< 400)
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  // Décalages de cascade : croissants, plafonnés, 0 pour une liste vide.
  function staggerDelays(n, step, maxDelay) {
    const s = step == null ? CASCADE.step : step, cap = maxDelay == null ? CASCADE.maxDelay : maxDelay;
    const out = [], count = Math.max(0, Math.min(Math.floor(+n) || 0, 500));
    for (let i = 0; i < count; i++) out.push(Math.min(cap, i * s));
    return out;
  }
  // Durée totale d'une cascade de n éléments (dernier décalage + durée d'une apparition).
  const cascadeTotal = (n) => { const d = staggerDelays(n); return d.length ? d[d.length - 1] + CASCADE.duration : 0; };
  // Valeur intermédiaire d'un compteur (t entre 0 et 1), arrondie au nombre de décimales demandé.
  function countValue(from, to, t, decimals) {
    const a = Number.isFinite(+from) ? +from : 0, b = Number.isFinite(+to) ? +to : 0, d = clamp(decimals | 0, 0, 6);
    const v = a + (b - a) * easeOutCubic(t), k = Math.pow(10, d);
    return t >= 1 ? b : Math.round(v * k) / k;
  }
  const decimalsOf = (s) => { const m = /[.,](\d+)\s*$/.exec(String(s == null ? '' : s).trim()); return m ? Math.min(6, m[1].length) : 0; };
  const parseNum = (s) => { const n = parseFloat(String(s == null ? '' : s).replace(',', '.')); return Number.isFinite(n) ? n : null; };
  const fillValue = (s) => { const n = parseNum(s); return n == null ? null : clamp(n, 0, 1); };
  // Faut-il animer ? Jamais en animations réduites ni sans valeur de départ différente.
  const shouldAnimateCount = (reduced, from, to) => !reduced && from != null && to != null && from !== to;
  const popFrames = () => [
    { transform: 'perspective(520px) rotateX(0deg) scale(1)', offset: 0 },
    { transform: 'perspective(520px) rotateX(-16deg) rotateZ(-1deg) scale(1.07)', offset: 0.4 },
    { transform: 'perspective(520px) rotateX(5deg) scale(0.98)', offset: 0.75 },
    { transform: 'perspective(520px) rotateX(0deg) scale(1)', offset: 1 }
  ];
  Object.assign(MO, { CASCADE, easeOutCubic, staggerDelays, cascadeTotal, countValue, decimalsOf, parseNum, fillValue, shouldAnimateCount, popFrames });

  /* ---------- Partie navigateur ---------- */
  if (typeof document === 'undefined' || !LS.app) return;
  const APP = LS.app;
  const reduced = () => { try { return APP.reducedMotion(); } catch (e) { return true; } };
  const canAnimate = (el) => !!(el && el.animate);
  const lang = () => { try { return (LS.i18n && LS.i18n.lang) || document.documentElement.lang || 'fr'; } catch (e) { return 'fr'; } };
  const fmt = (v, dec) => { try { return v.toLocaleString(lang(), { minimumFractionDigits: dec, maximumFractionDigits: dec }); } catch (e) { return String(v); } };
  // Anime un élément, retire will-change à la fin, ne lève jamais d'erreur.
  function run(el, frames, opts) {
    try {
      el.style.willChange = 'transform, opacity';
      const a = el.animate(frames, opts), done = () => { el.style.willChange = ''; };
      a.onfinish = done; a.oncancel = done; return a;
    } catch (e) { try { el.style.willChange = ''; } catch (e2) { /* ignoré */ } return null; }
  }

  /* 1. Cascade des cartes à chaque rendu d'écran */
  function cascade(view) {
    const tiles = Array.prototype.slice.call(view.querySelectorAll('.tile')).slice(0, CASCADE.maxTiles);
    if (!tiles.length || !canAnimate(tiles[0])) return;
    if (reduced()) { tiles.forEach((t) => run(t, [{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' })); return; }
    const delays = staggerDelays(tiles.length);
    tiles.forEach((t, i) => run(t, [
      { opacity: 0, transform: 'perspective(900px) translate3d(0, 18px, 0) rotateX(7deg)' },
      { opacity: 1, transform: 'perspective(900px) translate3d(0, 0, 0) rotateX(0deg)' }
    ], { duration: CASCADE.duration, delay: delays[i], easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' }));
  }

  /* 2. Chiffres (data-count) et jauges (data-fill) */
  const seen = Object.create(null); // dernière valeur affichée par clé (route + data-count-key ou rang)
  function counters(view, route) {
    const els = view.querySelectorAll('[data-count]'), rm = reduced();
    Array.prototype.forEach.call(els, (el, i) => {
      const raw = el.getAttribute('data-count'), to = parseNum(raw); if (to == null) return;
      const key = route + ':' + (el.getAttribute('data-count-key') || i), from = key in seen ? seen[key] : 0;
      seen[key] = to;
      if (!shouldAnimateCount(rm, from, to)) return;
      const final = el.textContent, dec = decimalsOf(raw), t0 = performance.now(), dur = 600;
      const step = (now) => {
        if (!el.isConnected) return;
        const t = clamp((now - t0) / dur, 0, 1);
        if (t >= 1) { el.textContent = final; return; } // format d'origine rétabli à la fin
        el.textContent = fmt(countValue(from, to, t, dec), dec); requestAnimationFrame(step);
      };
      el.textContent = fmt(from, dec); requestAnimationFrame(step);
    });
    Array.prototype.forEach.call(view.querySelectorAll('[data-fill]'), (el) => {
      if (rm || !canAnimate(el) || fillValue(el.getAttribute('data-fill')) == null) return;
      const svg = el.namespaceURI === 'http://www.w3.org/2000/svg';
      if (svg) { el.style.transformBox = 'fill-box'; el.style.transformOrigin = 'center'; }
      else el.style.transformOrigin = 'left center';
      run(el, svg ? [{ opacity: 0.2, transform: 'rotate(-40deg)' }, { opacity: 1, transform: 'rotate(0deg)' }]
        : [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
      { duration: 700, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
    });
  }

  APP.on('render', (d) => {
    try {
      const view = document.getElementById('view'); if (!view) return;
      cascade(view); counters(view, (d && d.route) || '');
    } catch (e) { /* animation facultative */ }
  });

  /* 3a. Reflet de pression à l'endroit touché (élément fixe, jamais dans le bouton) */
  const PRESS = '.btn, button.chk, .gm-hb, .tile.tap, a.tile, [role="button"], .tab';
  document.addEventListener('pointerdown', (e) => {
    try {
      if (reduced() || (e.button != null && e.button > 0) || !e.target.closest || !e.target.closest(PRESS)) return;
      const d = document.createElement('span'); d.className = 'mo-ripple'; d.setAttribute('aria-hidden', 'true');
      d.style.left = e.clientX + 'px'; d.style.top = e.clientY + 'px'; document.body.appendChild(d);
      const a = d.animate([{ opacity: 0.45, transform: 'translate(-50%,-50%) scale(0.2)' }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.6)' }], { duration: 420, easing: 'ease-out' });
      const rm = () => { if (d.parentNode) d.parentNode.removeChild(d); };
      a.onfinish = rm; a.oncancel = rm; setTimeout(rm, 700);
    } catch (err) { /* ignoré */ }
  }, { passive: true, capture: true });

  /* 3b. « Pop » 3D de la ligne cochée */
  let clicked = null;
  document.addEventListener('click', (e) => { clicked = e.target && e.target.closest ? e.target.closest('[data-hb],[data-quest],[data-k],.chk') : null; }, true);
  const cssq = (s) => String(s).replace(/["\\]/g, '');
  APP.on('habit-done', (d) => {
    if (reduced()) return;
    const prev = clicked, id = d && d.id != null ? cssq(d.id) : '';
    requestAnimationFrame(() => {
      try {
        let el = id ? document.querySelector('[data-k="' + id + '"],[data-quest="' + id.replace(/^q:/, '') + '"]') : null;
        if (!el && prev && prev.isConnected) el = prev;
        const row = el && (el.closest('.quest, .mission, li') || el);
        if (row && canAnimate(row)) run(row, popFrames(), { duration: 460, easing: 'cubic-bezier(.2,1.2,.4,1)' });
      } catch (e) { /* ignoré */ }
    });
  });
})();
