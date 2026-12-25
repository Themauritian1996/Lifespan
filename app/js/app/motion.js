/* Lifespan — animations d'interface (tâches M & A1). Contrat : docs/CONTRATS-UI-3D.md
   Partie pure (testée dans tests/motion.test.mjs) puis partie navigateur.
   Règles : seulement transform/opacity, durées 120–600 ms, courbes cubic-bezier nettes,
   jamais d'état caché posé par le CSS, rien ne bloque un clic, animations réduites → arrêt complet. */
(function () {
  const LS = window.LS = window.LS || {};
  const MO = LS.Motion = LS.Motion || {};

  /* ---------- Logique pure ---------- */
  const CASCADE = { step: 36, maxDelay: 144, duration: 240, maxTiles: 12 }; // fin au plus tard à 384 ms (< 400)
  const ROUTE_ORDER = ['now', 'suivi', 'path', 'longevity', 'health', 'sim', 'time', 'science', 'me', 'quests', 'widget'];
  const SCREEN_MS = 180; // transition d'écran courte et nette (< 250 ms), sans flou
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

  // Apparition en cascade plus franche des cartes (léger rebond net, transform/opacity seulement).
  const cascadeFrames = () => [
    { opacity: 0, transform: 'perspective(840px) translate3d(0, 24px, 0) scale3d(0.94, 0.94, 1) rotateX(10deg)', offset: 0 },
    { opacity: 1, transform: 'perspective(840px) translate3d(0, -2px, 0) scale3d(1.012, 1.012, 1) rotateX(-1.2deg)', offset: 0.68 },
    { opacity: 1, transform: 'perspective(840px) translate3d(0, 0, 0) scale3d(1, 1, 1) rotateX(0deg)', offset: 1 }
  ];

  // Transition d'écran courte (< 250 ms) et sans flou, orientée selon l'ordre des onglets.
  function screenTransition(prevRoute, nextRoute) {
    if (!prevRoute || !nextRoute || prevRoute === nextRoute) {
      return { animate: false, dir: 0, duration: SCREEN_MS, frames: [] };
    }
    const a = ROUTE_ORDER.indexOf(prevRoute), b = ROUTE_ORDER.indexOf(nextRoute);
    const dir = (a >= 0 && b >= 0 && b < a) ? -1 : 1;
    const dx = dir * 18;
    return {
      animate: true,
      dir,
      duration: SCREEN_MS,
      frames: [
        { opacity: 0, transform: 'translate3d(' + dx + 'px, 0, 0)', offset: 0 },
        { opacity: 1, transform: 'translate3d(0, 0, 0)', offset: 1 }
      ]
    };
  }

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

  // Rebond net (squash & stretch) du bouton de mission coché.
  const squashFrames = () => [
    { transform: 'scale3d(1, 1, 1)', offset: 0 },
    { transform: 'scale3d(1.26, 0.76, 1)', offset: 0.22 },
    { transform: 'scale3d(0.84, 1.2, 1) translate3d(0, -3px, 0)', offset: 0.52 },
    { transform: 'scale3d(1.07, 0.94, 1)', offset: 0.78 },
    { transform: 'scale3d(1, 1, 1)', offset: 1 }
  ];

  // « Pop » 3D de la ligne de mission cochée.
  const popFrames = () => [
    { transform: 'perspective(520px) rotateX(0deg) scale3d(1, 1, 1)', offset: 0 },
    { transform: 'perspective(520px) rotateX(-14deg) rotateZ(-0.9deg) scale3d(1.045, 1.045, 1)', offset: 0.38 },
    { transform: 'perspective(520px) rotateX(4deg) scale3d(0.985, 0.985, 1)', offset: 0.74 },
    { transform: 'perspective(520px) rotateX(0deg) scale3d(1, 1, 1)', offset: 1 }
  ];

  // Inclinaison 3D légère des cartes sur le bureau seulement (souris + hover fin, jamais tactile ni mouvement réduit).
  const shouldTiltCard = (isReduced, pointerType, fineHover) => !isReduced && pointerType === 'mouse' && !!fineHover;
  function cardTilt(nx, ny, maxDeg) {
    const x = clamp(+nx || 0, -1, 1), y = clamp(+ny || 0, -1, 1), cap = clamp(+maxDeg || 4, 0.5, 10);
    const rx = Math.round(-y * cap * 100) / 100, ry = Math.round(x * cap * 100) / 100;
    return {
      rx,
      ry,
      transform: 'perspective(900px) rotateX(' + rx + 'deg) rotateY(' + ry + 'deg) translate3d(0, -2px, 0)'
    };
  }

  // Rouleaux de chiffres pour le compteur de pièces (odomètre vertical sans reflow).
  function coinRollDigits(from, to) {
    const a = Math.max(0, Math.round(Number.isFinite(+from) ? +from : 0));
    const b = Math.max(0, Math.round(Number.isFinite(+to) ? +to : 0));
    const dir = b >= a ? 1 : -1;
    const sa = String(a), sb = String(b);
    const padA = sa.padStart(sb.length, ' ');
    const cols = [];
    for (let i = 0; i < sb.length; i++) {
      const target = sb.charCodeAt(i) - 48;
      const chA = padA[i];
      const start = (chA >= '0' && chA <= '9') ? (chA.charCodeAt(0) - 48) : 0;
      if (a === b || (chA === sb[i] && i < sb.length - String(Math.abs(b - a)).length)) {
        cols.push({ changed: false, steps: [sb[i]] });
        continue;
      }
      const rawDiff = dir > 0 ? (target - start + 10) % 10 : (start - target + 10) % 10;
      const nSteps = Math.max(1, Math.min(5, rawDiff || 4));
      const steps = [];
      for (let k = nSteps; k >= 1; k--) {
        const d = dir > 0 ? (target - k + 100) % 10 : (target + k) % 10;
        steps.push(String(d));
      }
      steps.push(String(target));
      if (dir < 0) steps.reverse();
      cols.push({ changed: true, dir, steps });
    }
    return { dir, from: a, to: b, columns: cols };
  }

  // Tremblement puis ouverture en éclat du coffre.
  const chestShakeFrames = () => [
    { transform: 'translate3d(0, 0, 0) rotateZ(0deg) scale3d(1, 1, 1)', offset: 0 },
    { transform: 'translate3d(-4px, -1px, 0) rotateZ(-6deg) scale3d(1.04, 0.96, 1)', offset: 0.16 },
    { transform: 'translate3d(4px, -2px, 0) rotateZ(7deg) scale3d(0.96, 1.05, 1)', offset: 0.34 },
    { transform: 'translate3d(-5px, -1px, 0) rotateZ(-8deg) scale3d(1.06, 0.94, 1)', offset: 0.52 },
    { transform: 'translate3d(5px, -2px, 0) rotateZ(8deg) scale3d(0.95, 1.07, 1)', offset: 0.7 },
    { transform: 'translate3d(0, 3px, 0) rotateZ(0deg) scale3d(1.18, 0.82, 1)', offset: 0.88 },
    { transform: 'translate3d(0, -2px, 0) rotateZ(0deg) scale3d(0.94, 1.1, 1)', offset: 1 }
  ];
  const chestOpenFrames = () => [
    { transform: 'scale3d(0.8, 1.24, 1) translate3d(0, -8px, 0)', offset: 0 },
    { transform: 'scale3d(1.14, 0.9, 1) translate3d(0, 2px, 0)', offset: 0.45 },
    { transform: 'scale3d(0.97, 1.04, 1) translate3d(0, -1px, 0)', offset: 0.76 },
    { transform: 'scale3d(1, 1, 1) translate3d(0, 0, 0)', offset: 1 }
  ];

  // Détection d'un jour de série gagné et animation de la flamme.
  const streakGained = (prev, next) =>
    typeof prev === 'number' && Number.isFinite(prev) && typeof next === 'number' && Number.isFinite(next) && next > 0 && next > prev;

  const flameFrames = () => [
    { transform: 'scale3d(0.72, 0.72, 1) rotateZ(0deg)', opacity: 0.85, offset: 0 },
    { transform: 'scale3d(1.42, 1.54, 1) translate3d(0, -4px, 0) rotateZ(-9deg)', opacity: 1, offset: 0.26 },
    { transform: 'scale3d(1.14, 1.28, 1) translate3d(0, -2px, 0) rotateZ(8deg)', opacity: 1, offset: 0.5 },
    { transform: 'scale3d(1.26, 1.36, 1) translate3d(0, -3px, 0) rotateZ(-5deg)', opacity: 1, offset: 0.74 },
    { transform: 'scale3d(1, 1, 1) translate3d(0, 0, 0) rotateZ(0deg)', opacity: 1, offset: 1 }
  ];

  const xpFloatFrames = () => [
    { transform: 'translate3d(-50%, 0, 0) scale3d(0.84, 0.84, 1)', opacity: 0, offset: 0 },
    { transform: 'translate3d(-50%, -10px, 0) scale3d(1.06, 1.06, 1)', opacity: 1, offset: 0.25 },
    { transform: 'translate3d(-50%, -20px, 0) scale3d(1, 1, 1)', opacity: 1, offset: 0.72 },
    { transform: 'translate3d(-50%, -26px, 0) scale3d(0.95, 0.95, 1)', opacity: 0, offset: 1 }
  ];

  Object.assign(MO, {
    CASCADE, ROUTE_ORDER, SCREEN_MS, easeOutCubic, staggerDelays, cascadeTotal, cascadeFrames,
    screenTransition, countValue, decimalsOf, parseNum, fillValue, shouldAnimateCount,
    squashFrames, popFrames, shouldTiltCard, cardTilt, coinRollDigits,
    chestShakeFrames, chestOpenFrames, streakGained, flameFrames, xpFloatFrames
  });

  /* ---------- Partie navigateur ---------- */
  if (typeof document === 'undefined' || !LS.app) return;
  const APP = LS.app;
  const reduced = () => { try { return !!APP.reducedMotion(); } catch (e) { return true; } };
  const canAnimate = (el) => !!(el && el.animate);
  const lang = () => { try { return (LS.i18n && LS.i18n.lang) || document.documentElement.lang || 'fr'; } catch (e) { return 'fr'; } };
  const fmt = (v, dec) => { try { return v.toLocaleString(lang(), { minimumFractionDigits: dec, maximumFractionDigits: dec }); } catch (e) { return String(v); } };
  const fineHover = () => { try { return !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches); } catch (e) { return false; } };
  const cssq = (s) => String(s == null ? '' : s).replace(/["\\]/g, '');

  // Anime un élément, retire will-change à la fin, ne lève jamais d'erreur.
  function run(el, frames, opts) {
    if (!canAnimate(el)) return null;
    try {
      el.style.willChange = 'transform, opacity';
      const a = el.animate(frames, opts), done = () => { try { el.style.willChange = ''; } catch (e) { /* ignoré */ } };
      a.onfinish = done; a.oncancel = done; return a;
    } catch (e) { try { el.style.willChange = ''; } catch (e2) { /* ignoré */ } return null; }
  }

  /* 1. Transition d'écran courte (< 250 ms, sans flou) et cascade franche des cartes */
  let lastRoute = null;
  function transitionView(view, route) {
    const tr = screenTransition(lastRoute, route);
    lastRoute = route || lastRoute;
    if (!tr.animate || reduced()) return;
    run(view, tr.frames, { duration: tr.duration, easing: 'cubic-bezier(.2, .9, .3, 1)' });
    const activeTabIcons = document.querySelectorAll('.tab[aria-current="page"] svg');
    Array.prototype.forEach.call(activeTabIcons, (ico) => {
      run(ico, [
        { transform: 'scale3d(0.84, 0.84, 1)', offset: 0 },
        { transform: 'scale3d(1.14, 1.14, 1)', offset: 0.55 },
        { transform: 'scale3d(1, 1, 1)', offset: 1 }
      ], { duration: 200, easing: 'cubic-bezier(.2, 1.3, .35, 1)' });
    });
  }

  function cascade(view) {
    if (reduced()) return;
    const tiles = Array.prototype.slice.call(view.querySelectorAll('.tile')).slice(0, CASCADE.maxTiles);
    if (!tiles.length || !canAnimate(tiles[0])) return;
    const delays = staggerDelays(tiles.length);
    const frames = cascadeFrames();
    tiles.forEach((t, i) => run(t, frames, {
      duration: CASCADE.duration,
      delay: delays[i],
      easing: 'cubic-bezier(.18, .92, .28, 1)',
      fill: 'backwards'
    }));
  }

  /* 2. Chiffres (data-count), jauges (data-fill) et barres d'XP / niveau avec reflet glissant */
  const seen = Object.create(null);
  const meterSeen = Object.create(null);
  const XP_BAR_SEL = 'a.tile[href="#quests"] .meter, .gm-rank .meter, .q-list .meter, .gm-today .gm-foot .meter, .plan-prog-row .meter, .tdy-line .meter, .tdy-hud .meter, .me-card .meter';

  function ensureSheen(meter) {
    let sh = meter.querySelector('.mo-bar-sheen');
    if (!sh) {
      sh = document.createElement('b');
      sh.className = 'mo-bar-sheen';
      sh.setAttribute('aria-hidden', 'true');
      meter.appendChild(sh);
    }
    return sh;
  }

  function sweepSheen(meter, delay) {
    if (reduced() || !meter) return;
    const sh = ensureSheen(meter);
    run(sh, [
      { opacity: 0, transform: 'translate3d(-115%, 0, 0)', offset: 0 },
      { opacity: 0.95, transform: 'translate3d(-20%, 0, 0)', offset: 0.35 },
      { opacity: 0.9, transform: 'translate3d(65%, 0, 0)', offset: 0.75 },
      { opacity: 0, transform: 'translate3d(125%, 0, 0)', offset: 1 }
    ], { duration: 520, delay: delay || 0, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  }

  function readBarPct(meter) {
    const nowAttr = meter.getAttribute('aria-valuenow'), maxAttr = meter.getAttribute('aria-valuemax');
    if (nowAttr != null && maxAttr != null && +maxAttr > 0) return clamp(+nowAttr / +maxAttr, 0, 1);
    const df = meter.getAttribute('data-fill');
    if (df != null) { const n = parseNum(df); if (n != null) return clamp(n > 1 ? n / 100 : n, 0, 1); }
    const fill = meter.querySelector('i');
    if (fill && fill.style && fill.style.width) {
      const m = /([\d.]+)%/.exec(fill.style.width);
      if (m) return clamp(+m[1] / 100, 0, 1);
    }
    return null;
  }

  function animateXpBars(root, routeKey, forceSheen) {
    if (reduced() || !root) return;
    const bars = root.querySelectorAll(XP_BAR_SEL);
    Array.prototype.forEach.call(bars, (meter, idx) => {
      const fill = meter.querySelector('i');
      const cur = readBarPct(meter);
      const key = (routeKey || 'ui') + ':bar:' + (meter.getAttribute('aria-label') || idx);
      const prev = key in meterSeen ? meterSeen[key] : 0;
      if (cur != null) meterSeen[key] = cur;
      if (fill && cur != null && cur > 0) {
        const startScale = prev > 0 && prev !== cur ? clamp(prev / cur, 0.08, 1) : (forceSheen ? 0.82 : 0);
        if (startScale !== 1) {
          fill.style.transformOrigin = 'left center';
          run(fill, [
            { transform: 'scaleX(' + startScale.toFixed(3) + ')' },
            { transform: 'scaleX(1)' }
          ], { duration: 480, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' });
        }
      }
      if (forceSheen || (cur != null && cur > 0 && cur !== prev)) {
        sweepSheen(meter, 40);
      }
    });
  }

  function counters(view, route) {
    const els = view.querySelectorAll('[data-count]'), rm = reduced();
    Array.prototype.forEach.call(els, (el, i) => {
      const raw = el.getAttribute('data-count'), to = parseNum(raw); if (to == null) return;
      const key = route + ':' + (el.getAttribute('data-count-key') || i), from = key in seen ? seen[key] : 0;
      seen[key] = to;
      if (!shouldAnimateCount(rm, from, to)) return;
      const final = el.textContent, dec = decimalsOf(raw), t0 = performance.now(), dur = 520;
      const step = (now) => {
        if (!el.isConnected || reduced()) { el.textContent = final; return; }
        const t = clamp((now - t0) / dur, 0, 1);
        if (t >= 1) { el.textContent = final; return; }
        el.textContent = fmt(countValue(from, to, t, dec), dec); requestAnimationFrame(step);
      };
      el.textContent = fmt(from, dec); requestAnimationFrame(step);
    });
    Array.prototype.forEach.call(view.querySelectorAll('[data-fill]'), (el) => {
      if (rm || !canAnimate(el) || fillValue(el.getAttribute('data-fill')) == null) return;
      const svg = el.namespaceURI === 'http://www.w3.org/2000/svg' || !!el.querySelector('svg');
      if (el.namespaceURI === 'http://www.w3.org/2000/svg') {
        el.style.transformBox = 'fill-box'; el.style.transformOrigin = 'center';
        run(el, [{ opacity: 0.25, transform: 'rotate(-36deg)' }, { opacity: 1, transform: 'rotate(0deg)' }],
          { duration: 480, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' });
      } else if (svg && el.classList.contains('ring-wrap')) {
        const ringSvg = el.querySelector('svg');
        if (ringSvg) run(ringSvg, [
          { opacity: 0.4, transform: 'scale3d(0.88, 0.88, 1) rotate(-18deg)' },
          { opacity: 1, transform: 'scale3d(1, 1, 1) rotate(0deg)' }
        ], { duration: 460, easing: 'cubic-bezier(.2, 1.25, .35, 1)', fill: 'backwards' });
      } else if (!el.matches(XP_BAR_SEL)) {
        const target = el.querySelector('i') || el;
        target.style.transformOrigin = 'left center';
        run(target, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
          { duration: 480, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' });
      }
    });
    animateXpBars(view, route, false);
  }

  /* 3. Compteur de pièces qui roule et coffre qui tremble puis s'ouvre en éclat */
  const coinsByProf = Object.create(null);
  function readProfCoins(prof) {
    try {
      if (prof && prof.game && prof.game.wallet && Number.isFinite(+prof.game.wallet.coins)) {
        return Math.max(0, Math.round(+prof.game.wallet.coins));
      }
    } catch (e) { /* ignoré */ }
    const el = document.querySelector('.rw-coins .num');
    const n = el ? parseNum(el.textContent) : null;
    return n == null ? null : Math.max(0, Math.round(n));
  }

  function animateCoinElement(numEl, from, to) {
    if (!numEl || !numEl.isConnected || reduced() || from === to) return;
    const finalText = numEl.textContent;
    const roll = coinRollDigits(from, to);
    numEl.setAttribute('aria-label', finalText);
    numEl.textContent = '';
    const frag = document.createDocumentFragment();
    const tracks = [];
    roll.columns.forEach((col) => {
      const wrap = document.createElement('span');
      wrap.className = 'mo-reel';
      wrap.setAttribute('aria-hidden', 'true');
      const track = document.createElement('span');
      track.className = 'mo-reel-track';
      col.steps.forEach((ch) => {
        const cell = document.createElement('span');
        cell.className = 'mo-reel-d';
        cell.textContent = ch;
        track.appendChild(cell);
      });
      wrap.appendChild(track);
      frag.appendChild(wrap);
      if (col.changed && col.steps.length > 1) tracks.push({ track, count: col.steps.length - 1, dir: col.dir });
    });
    numEl.appendChild(frag);

    let done = false;
    const restore = () => {
      if (done) return;
      done = true;
      numEl.removeAttribute('aria-label');
      if (numEl.isConnected) numEl.textContent = finalText;
    };
    if (!tracks.length) { restore(); return; }
    tracks.forEach((item, idx) => {
      const pct = ((item.count / (item.count + 1)) * 100).toFixed(3);
      const startY = item.dir > 0 ? '0%' : ('-' + pct + '%');
      const endY = item.dir > 0 ? ('-' + pct + '%') : '0%';
      const a = run(item.track, [
        { transform: 'translate3d(0, ' + startY + ', 0)' },
        { transform: 'translate3d(0, ' + endY + ', 0)' }
      ], { duration: 440, delay: Math.min(80, idx * 28), easing: 'cubic-bezier(.2, 1.15, .32, 1)', fill: 'forwards' });
      if (idx === tracks.length - 1 && a) {
        const prevFinish = a.onfinish;
        a.onfinish = () => { if (prevFinish) prevFinish(); restore(); };
      }
    });
    setTimeout(restore, 1100);

    const pill = numEl.closest('.rw-coins');
    if (pill) {
      run(pill, [
        { transform: 'scale3d(1, 1, 1)', offset: 0 },
        { transform: 'scale3d(1.12, 1.12, 1)', offset: 0.42 },
        { transform: 'scale3d(0.97, 0.97, 1)', offset: 0.76 },
        { transform: 'scale3d(1, 1, 1)', offset: 1 }
      ], { duration: 320, easing: 'cubic-bezier(.2, 1.3, .35, 1)' });
    }
  }

  function syncCoins(prof, allowAnimate) {
    const p = prof || (APP.active && APP.active());
    if (!p || !p.id) return;
    const cur = readProfCoins(p);
    if (cur == null) return;
    const prev = p.id in coinsByProf ? coinsByProf[p.id] : null;
    coinsByProf[p.id] = cur;
    if (allowAnimate && prev != null && prev !== cur && !reduced()) {
      const els = document.querySelectorAll('.rw-coins .num');
      Array.prototype.forEach.call(els, (el) => animateCoinElement(el, prev, cur));
    }
  }

  /* 4. Série : flamme décorative et animation à chaque jour gagné */
  const FLAME_SVG = '<svg viewBox="0 0 16 18" aria-hidden="true"><path class="mo-flame-out" d="M8.6 1.2C8.9 4 6 5.4 5.5 8.1c-.4 2.1.9 3.6 2.5 3.6 1.7 0 2.6-1.4 2.4-3.2 1.9 1.3 3 3.4 2.5 5.6-.5 2.2-2.4 3.4-4.9 3.4-2.8 0-5-1.9-5-4.8 0-3.1 2.2-5.4 3.8-7.4.9-1.1 1.6-2.4 1.8-4.1z"/><path class="mo-flame-in" d="M8.1 7.4c.5 1.3-.5 2.3-.4 3.5.1.9.7 1.5 1.5 1.5.9 0 1.5-.7 1.5-1.7 0-1.2-.9-2.2-2.6-3.3z"/></svg>';
  const STREAK_SEL = 'a.tile[href="#quests"] .tile-head .chip.accent, .q-hero .q-chips .chip.accent:first-child, .gm-st, .myq .meta .chip.accent, .tdy-streak, .tdy-hud-streak';
  const globalStreakByProf = Object.create(null);
  const itemStreaksByProf = Object.create(null);

  function ensureFlameIcon(el) {
    if (!el) return null;
    let fl = el.querySelector('.mo-flame');
    if (!fl) {
      fl = document.createElement('span');
      fl.className = 'mo-flame';
      fl.setAttribute('aria-hidden', 'true');
      fl.innerHTML = FLAME_SVG;
      el.insertBefore(fl, el.firstChild);
    }
    return fl;
  }

  function flareFlame(badgeEl) {
    if (!badgeEl || reduced()) return;
    const fl = ensureFlameIcon(badgeEl);
    if (fl) run(fl, flameFrames(), { duration: 520, easing: 'cubic-bezier(.2, 1.3, .35, 1)' });
    run(badgeEl, [
      { transform: 'scale3d(1, 1, 1)', offset: 0 },
      { transform: 'scale3d(1.13, 1.13, 1)', offset: 0.36 },
      { transform: 'scale3d(0.97, 0.97, 1)', offset: 0.72 },
      { transform: 'scale3d(1, 1, 1)', offset: 1 }
    ], { duration: 360, easing: 'cubic-bezier(.2, 1.3, .35, 1)' });
    if (fl && LS.FX && typeof LS.FX.flameSpark === 'function' && fl.getBoundingClientRect) {
      const r = fl.getBoundingClientRect();
      if (r.width || r.height) LS.FX.flameSpark(r.left + r.width / 2, r.top + r.height / 2);
    }
  }

  function readTrailingInt(el) {
    if (!el) return 0;
    const m = /(\d+)/.exec(el.textContent || '');
    return m ? (+m[1] || 0) : 0;
  }

  function syncStreaks(prof, allowAnimate, changedKey) {
    const badges = document.querySelectorAll(STREAK_SEL);
    Array.prototype.forEach.call(badges, ensureFlameIcon);
    const p = prof || (APP.active && APP.active());
    if (!p || !p.id) return;

    let curGlobal = 0;
    try { curGlobal = APP.streak ? APP.streak(p) : 0; } catch (e) { curGlobal = 0; }
    const prevGlobal = p.id in globalStreakByProf ? globalStreakByProf[p.id] : null;
    globalStreakByProf[p.id] = curGlobal;
    const gainedGlobal = allowAnimate && prevGlobal != null && streakGained(prevGlobal, curGlobal);
    if (gainedGlobal) {
      const gEls = document.querySelectorAll('a.tile[href="#quests"] .tile-head .chip.accent, .q-hero .q-chips .chip.accent:first-child');
      Array.prototype.forEach.call(gEls, flareFlame);
    }

    const map = itemStreaksByProf[p.id] || (itemStreaksByProf[p.id] = Object.create(null));
    Array.prototype.forEach.call(document.querySelectorAll('.gm-hb[data-k]'), (btn) => {
      const k = btn.getAttribute('data-k');
      const stEl = btn.querySelector('.gm-st');
      const val = stEl ? readTrailingInt(stEl) : 0;
      const prev = k in map ? map[k] : (allowAnimate && changedKey === k ? 0 : val);
      map[k] = val;
      if (allowAnimate && stEl && (streakGained(prev, val) || (gainedGlobal && changedKey === k))) {
        flareFlame(stEl);
      }
    });
    Array.prototype.forEach.call(document.querySelectorAll('.myq'), (row, idx) => {
      const btn = row.querySelector('[data-qtoggle],[data-qplus]');
      const k = 'myq:' + ((btn && (btn.getAttribute('data-qtoggle') || btn.getAttribute('data-qplus'))) || idx);
      const stEl = row.querySelector('.meta .chip.accent');
      const val = stEl ? readTrailingInt(stEl) : 0;
      const prev = k in map ? map[k] : (allowAnimate && changedKey === k ? 0 : val);
      map[k] = val;
      if (allowAnimate && stEl && streakGained(prev, val)) {
        flareFlame(stEl);
      }
    });
  }

  /* 5. Cartes : inclinaison 3D légère au pointeur sur le bureau seulement */
  let tilted = null, tiltRaf = 0, pendingTilt = null;
  function clearTilt() {
    if (tiltRaf) { cancelAnimationFrame(tiltRaf); tiltRaf = 0; }
    pendingTilt = null;
    if (tilted) {
      try { tilted.style.transform = ''; } catch (e) { /* ignoré */ }
      tilted = null;
    }
  }
  const NO_TILT_INSIDE = 'canvas, input[type="range"], [data-slot="scene"]';
  document.addEventListener('pointermove', (e) => {
    try {
      if (!shouldTiltCard(reduced(), e.pointerType, fineHover()) || e.buttons > 0) {
        if (tilted) clearTilt();
        return;
      }
      const t = e.target && e.target.closest ? e.target.closest('#view .tile') : null;
      if (!t || (e.target.closest && e.target.closest('#sheet')) || t.querySelector('#av-now')) {
        if (tilted) clearTilt();
        return;
      }
      if (e.target.closest && e.target.closest(NO_TILT_INSIDE)) return;
      if (tilted && tilted !== t) tilted.style.transform = '';
      tilted = t;
      pendingTilt = { el: t, x: e.clientX, y: e.clientY };
      if (!tiltRaf) {
        tiltRaf = requestAnimationFrame(() => {
          tiltRaf = 0;
          if (!pendingTilt || !pendingTilt.el.isConnected || reduced()) return;
          const r = pendingTilt.el.getBoundingClientRect();
          if (!r.width || !r.height) return;
          const nx = ((pendingTilt.x - r.left) / r.width) * 2 - 1;
          const ny = ((pendingTilt.y - r.top) / r.height) * 2 - 1;
          const cap = clamp(4.2 * Math.min(1, 340 / Math.max(r.width, r.height)), 1.6, 4.2);
          pendingTilt.el.style.transform = cardTilt(nx, ny, cap).transform;
        });
      }
    } catch (err) { clearTilt(); }
  }, { passive: true });
  document.addEventListener('pointerleave', clearTilt, { passive: true });
  window.addEventListener('blur', clearTilt);

  /* 6. Reflet de pression tactile et rebond (squash & stretch) à la coche */
  const bodyZoom = () => { try { return parseFloat(getComputedStyle(document.body).zoom) || 1; } catch (e) { return 1; } };
  const PRESS = '.btn, button.chk, .gm-hb, .tile.tap, a.tile, [role="button"], .tab, .rw-mini-card, .rw-chest-card.ready';
  document.addEventListener('pointerdown', (e) => {
    try {
      if (reduced() || (e.button != null && e.button > 0) || !e.target.closest || !e.target.closest(PRESS)) return;
      const d = document.createElement('span'), z = bodyZoom(); d.className = 'mo-ripple'; d.setAttribute('aria-hidden', 'true');
      d.style.left = (e.clientX / z) + 'px'; d.style.top = (e.clientY / z) + 'px'; document.body.appendChild(d);
      const a = d.animate([
        { opacity: 0.45, transform: 'translate3d(-50%, -50%, 0) scale3d(0.2, 0.2, 1)' },
        { opacity: 0, transform: 'translate3d(-50%, -50%, 0) scale3d(1.55, 1.55, 1)' }
      ], { duration: 340, easing: 'cubic-bezier(.2, .85, .3, 1)' });
      const rm = () => { if (d.parentNode) d.parentNode.removeChild(d); };
      a.onfinish = rm; a.oncancel = rm; setTimeout(rm, 420);
    } catch (err) { /* ignoré */ }
  }, { passive: true, capture: true });

  let clickedMeta = null, lastDoneAt = 0;
  document.addEventListener('click', (e) => {
    const t = e.target && e.target.closest ? e.target.closest('[data-rw-chest],[data-hb],[data-quest],[data-k],[data-plan-m],[data-qtoggle],[data-qplus],.chk') : null;
    if (!t) { clickedMeta = null; return; }
    if (t.hasAttribute('data-rw-chest')) {
      if (!reduced()) {
        run(t, chestShakeFrames(), { duration: 420, easing: 'cubic-bezier(.36, .07, .19, .97)' });
      }
      clickedMeta = null;
      return;
    }
    clickedMeta = {
      el: t,
      k: t.getAttribute('data-k'),
      hb: t.getAttribute('data-hb'),
      planM: t.getAttribute('data-plan-m'),
      quest: t.getAttribute('data-quest'),
      qtoggle: t.getAttribute('data-qtoggle'),
      qplus: t.getAttribute('data-qplus')
    };
  }, true);

  function findCheckedTarget(id, meta) {
    const cleanId = id ? cssq(id) : '';
    if (cleanId) {
      const byK = document.querySelector('[data-k="' + cleanId + '"],[data-quest="' + cleanId.replace(/^q:/, '') + '"],[data-qtoggle="' + cleanId.replace(/^q:/, '') + '"]');
      if (byK) return byK;
    }
    if (meta) {
      if (meta.planM != null) {
        const pm = document.querySelector('[data-plan-m="' + cssq(meta.planM) + '"]');
        if (pm) return pm;
      }
      if (meta.quest) {
        const dq = document.querySelector('[data-quest="' + cssq(meta.quest) + '"]');
        if (dq) return dq;
      }
      if (meta.qtoggle) {
        const qt = document.querySelector('[data-qtoggle="' + cssq(meta.qtoggle) + '"]');
        if (qt) return qt;
      }
      if (meta.qplus) {
        const qp = document.querySelector('[data-qplus="' + cssq(meta.qplus) + '"]');
        if (qp) return qp;
      }
      if (meta.el && meta.el.isConnected) return meta.el;
    }
    return null;
  }

  function onMissionChecked(d) {
    if (Date.now() - lastDoneAt < 60) return;
    lastDoneAt = Date.now();
    const meta = clickedMeta;
    const rawId = d && (d.id != null ? String(d.id) : (d.quest && d.quest.id ? 'q:' + d.quest.id : ''));
    const prof = (d && d.prof) || (APP.active && APP.active());
    requestAnimationFrame(() => {
      try {
        syncStreaks(prof, true, rawId);
        if (reduced()) return;
        const el = findCheckedTarget(rawId, meta);
        if (!el) return;
        const btnTarget = el.classList.contains('gm-hb') ? (el.querySelector('.gm-chk') || el) : el;
        run(btnTarget, squashFrames(), { duration: 340, easing: 'cubic-bezier(.22, 1.35, .36, 1)' });
        const row = el.closest('.plan-m-row, .quest, .myq, .gm-hb, li') || el;
        if (row && row !== btnTarget) {
          run(row, popFrames(), { duration: 380, easing: 'cubic-bezier(.2, 1.25, .35, 1)' });
        }
      } catch (e) { /* ignoré */ }
    });
  }

  /* ---------- Abonnements aux événements existants ---------- */
  APP.on('render', (d) => {
    try {
      clearTilt();
      const view = document.getElementById('view'); if (!view) return;
      const route = (d && d.route) || '';
      const prof = d && d.prof;
      transitionView(view, route);
      cascade(view);
      counters(view, route);
      syncCoins(prof, false);
      syncStreaks(prof, false);
    } catch (e) { /* animation facultative */ }
  });

  APP.on('habit-done', onMissionChecked);
  APP.on('quest-done', onMissionChecked);

  APP.on('xp', (d) => {
    if (!d || !(d.n > 0)) return;
    requestAnimationFrame(() => {
      try {
        animateXpBars(document, lastRoute || 'now', true);
        syncStreaks(d.prof, true);
      } catch (e) { /* ignoré */ }
    });
  });

  APP.on('rewards', (d) => {
    requestAnimationFrame(() => {
      try {
        const prof = d && d.prof;
        syncCoins(prof, true);
        syncStreaks(prof, true);
        if (!reduced() && d && d.kind === 'chest') {
          const chestCard = document.querySelector('.rw-chest-card.just-opened, .rw-chest-card.opened');
          if (chestCard) run(chestCard, chestOpenFrames(), { duration: 420, easing: 'cubic-bezier(.2, 1.35, .35, 1)' });
        }
      } catch (e) { /* ignoré */ }
    });
  });

  APP.on('level-up', () => {
    requestAnimationFrame(() => {
      try {
        if (reduced()) return;
        const bars = document.querySelectorAll(XP_BAR_SEL);
        Array.prototype.forEach.call(bars, (m) => sweepSheen(m, 0));
      } catch (e) { /* ignoré */ }
    });
  });

  function xpFloat(el, text) {
    if (!el || !text || reduced() || !el.getBoundingClientRect) return null;
    try {
      const r = el.getBoundingClientRect(), z = bodyZoom();
      if (!r.width && !r.height) return null;
      const chip = document.createElement('span');
      chip.className = 'mo-xp-float';
      chip.setAttribute('aria-hidden', 'true');
      chip.textContent = String(text);
      chip.style.left = ((r.left + r.width / 2) / z) + 'px';
      chip.style.top = (Math.max(12, r.top - 6) / z) + 'px';
      document.body.appendChild(chip);
      const a = run(chip, xpFloatFrames(), { duration: 760, easing: 'cubic-bezier(.22, 1, .36, 1)' });
      const rm = () => { if (chip.parentNode) chip.parentNode.removeChild(chip); };
      if (a) { const prev = a.onfinish; a.onfinish = () => { if (prev) prev(); rm(); }; const pc = a.oncancel; a.oncancel = () => { if (pc) pc(); rm(); }; }
      setTimeout(rm, 900);
      return chip;
    } catch (e) { return null; }
  }

  function pulseGlow(el) {
    if (!el || reduced() || !canAnimate(el)) return null;
    return run(el, [
      { transform: 'scale3d(1, 1, 1)', offset: 0 },
      { transform: 'scale3d(1.02, 1.02, 1)', offset: 0.45 },
      { transform: 'scale3d(1, 1, 1)', offset: 1 }
    ], { duration: 360, easing: 'cubic-bezier(.22, 1.25, .36, 1)' });
  }

  Object.assign(MO, { xpFloat, pulseGlow });
})();
