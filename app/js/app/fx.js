/* Lifespan — effets et réactions « jeu » (LS.FX, tâches T3 & A1).
   Partie pure (testée dans tests/fx.test.mjs) puis partie navigateur (canvas, étoiles/pièces, arc d'XP, bannière NIVEAU !, coffre, sons).
   Règles : pointer-events: none partout, aucun calque plein écran bloquant, transform/opacity uniquement, durées 120–600 ms. */
(function () {
  const LS = window.LS = window.LS || {};
  const FX = LS.FX = LS.FX || {};

  /* ---------- Logique pure ---------- */
  const TYPES = ['bubbles', 'sparks', 'dust', 'stars', 'petals', 'none'];
  const MAX_PARTICLES = 60, MAX_LIFE = 600;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const normType = (t) => (TYPES.includes(t) ? t : 'bubbles');
  const normIntensity = (i) => (i === 0 || i === 1 || i === 2 ? i : 1);

  // Nombre de particules : 0 → aucune ; « none » → petit anneau discret (6 points) ; plafonné.
  function particleCount(type, intensity) {
    const i = normIntensity(intensity);
    if (i === 0) return 0;
    if (normType(type) === 'none') return 6;
    return Math.min(MAX_PARTICLES, [0, 14, 26][i]);
  }

  // Paramètres d'une particule. `rnd` : fonction aléatoire (0..1) injectable pour les tests.
  // Vitesses en px/s, gravité en px/s², durée en ms (120..600 ms).
  const SHAPE = { bubbles: 'circle', sparks: 'spark', dust: 'shoe', stars: 'star', petals: 'petal', none: 'ring' };
  const COLORS = {
    bubbles: ['accent', 'text'],
    sparks: ['warn', 'accent'],
    dust: ['warn', 'muted'],
    stars: ['accent', 'text', 'good'],
    petals: ['good', 'accent'],
    none: ['accent']
  };
  function particleParams(type, index, count, intensity, rnd) {
    const r = typeof rnd === 'function' ? rnd : Math.random, t = normType(type), n = Math.max(1, count | 0);
    const a = (index / n) * Math.PI * 2 + (r() - 0.5) * 0.6;
    const boost = 1 + 0.25 * normIntensity(intensity);
    const ring = t === 'none';
    const speed = (ring ? 78 : 110 + r() * 140) * boost;
    const up = t === 'bubbles' || t === 'petals';
    const cols = COLORS[t];
    return {
      shape: SHAPE[t],
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - (ring ? 0 : 48),
      gravity: ring ? 0 : up ? -55 : (t === 'stars' ? 60 : 360),
      size: ring ? 3 : 3.2 + r() * 4,
      life: clamp(ring ? 420 : 400 + r() * 200, 200, MAX_LIFE),
      spin: (r() - 0.5) * 11,
      color: cols[index % cols.length]
    };
  }

  // Jaillissement d'étoiles et de pièces à la validation d'une mission (durée ≤ 600 ms).
  function missionParticles(intensity, rnd) {
    const inten = normIntensity(intensity);
    if (inten === 0) return [];
    const r = typeof rnd === 'function' ? rnd : Math.random;
    const total = inten === 2 ? 20 : 14;
    const out = [];
    for (let i = 0; i < total; i++) {
      const isCoin = i % 2 === 1;
      const spread = -Math.PI * 0.88 + (i / Math.max(1, total - 1)) * (Math.PI * 0.76) + (r() - 0.5) * 0.22;
      const speed = (isCoin ? 155 : 175) + r() * 115;
      out.push({
        shape: isCoin ? 'coin' : 'star',
        vx: Math.cos(spread) * speed,
        vy: Math.sin(spread) * speed - 35,
        gravity: isCoin ? 460 : 210,
        size: isCoin ? 5.2 + r() * 1.8 : 4.4 + r() * 2.4,
        life: clamp(420 + r() * 180, 260, MAX_LIFE),
        spin: (r() - 0.5) * 14,
        phase: r() * Math.PI * 2,
        color: isCoin ? 'warn' : (i % 4 === 0 ? 'good' : 'accent')
      });
    }
    return out;
  }

  // Confettis festifs pour la montée de niveau (durée ≤ 600 ms).
  function confettiParticles(count, rnd) {
    const r = typeof rnd === 'function' ? rnd : Math.random;
    const n = clamp(count == null ? 32 : (count | 0), 0, MAX_PARTICLES);
    const cols = ['accent', 'warn', 'good', 'text'];
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * 0.95 + (i / Math.max(1, n - 1)) * (Math.PI * 0.9) + (r() - 0.5) * 0.35;
      const speed = 150 + r() * 190;
      out.push({
        shape: 'confetti',
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed * 0.75 + 20,
        gravity: 340,
        size: 4.5 + r() * 3,
        life: clamp(440 + r() * 160, 280, MAX_LIFE),
        spin: (r() - 0.5) * 16,
        phase: r() * Math.PI * 2,
        color: cols[i % cols.length]
      });
    }
    return out;
  }

  // Trajectoire en arc quadratique (Bézier) de l'XP vers la jauge, animée uniquement via transform/opacity.
  function xpArcPoint(from, to, t, lift) {
    const p = clamp(+t || 0, 0, 1);
    const x0 = +((from && from.x) || 0), y0 = +((from && from.y) || 0);
    const x1 = +((to && to.x) || 0), y1 = +((to && to.y) || 0);
    const h = Math.max(32, +lift || 68);
    const cx = (x0 + x1) * 0.5 + (x1 >= x0 ? -18 : 18);
    const cy = Math.min(y0, y1) - h;
    const u = 1 - p;
    return {
      x: u * u * x0 + 2 * u * p * cx + p * p * x1,
      y: u * u * y0 + 2 * u * p * cy + p * p * y1
    };
  }

  function xpArcFrames(from, to, lift, steps) {
    const n = clamp(steps == null ? 8 : (steps | 0), 3, 16);
    const x0 = +((from && from.x) || 0), y0 = +((from && from.y) || 0);
    const frames = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const pt = xpArcPoint(from, to, t, lift);
      const dx = Math.round((pt.x - x0) * 100) / 100;
      const dy = Math.round((pt.y - y0) * 100) / 100;
      const s = t < 0.2 ? 0.7 + t * 2.2 : (t > 0.85 ? 1.14 - (t - 0.85) * 2.4 : 1.14);
      const sc = Math.max(0.55, Math.round(s * 100) / 100);
      frames.push({
        opacity: t === 0 ? 0.85 : (t === 1 ? 0.95 : 1),
        transform: 'translate3d(' + dx + 'px, ' + dy + 'px, 0) scale3d(' + sc + ', ' + sc + ', 1)',
        offset: Math.round(t * 1000) / 1000
      });
    }
    frames[0].offset = 0;
    frames[frames.length - 1].offset = 1;
    return frames;
  }

  // Son choisi selon la métaphore de l'univers et l'événement.
  const SOUNDS = {
    tower: { wave: 'sine', tick: [880, 1318], combo: [660, 880, 1318], chest: [659, 988, 1318], level: [523, 659, 784, 1047] },
    trail: { wave: 'triangle', tick: [392, 494], combo: [392, 494, 587], chest: [440, 554, 659], level: [330, 392, 494, 659] },
    space: { wave: 'square', tick: [1200, 1600], combo: [900, 1200, 1800], chest: [1000, 1400, 1900], level: [600, 900, 1200, 1800] },
    garden: { wave: 'sine', tick: [1047, 1568], combo: [784, 1047, 1568], chest: [784, 1175, 1568], level: [659, 784, 988, 1319] },
    classic: { wave: 'sine', tick: [740, 988], combo: [587, 740, 988], chest: [659, 880, 1175], level: [440, 554, 659, 880] }
  };
  function soundFor(metaphor, kind) {
    if (kind === 'hit') return { wave: 'triangle', notes: [220, 147, 98], step: 0.045, dur: 0.2, vol: 0.07 }; // coup au gardien : sourd et bref
    const s = SOUNDS[SOUNDS[metaphor] ? metaphor : 'classic'];
    const k = (kind === 'level' || kind === 'combo' || kind === 'chest') ? kind : 'tick';
    return { wave: s.wave, notes: s[k].slice(), step: k === 'level' ? 0.11 : 0.07, dur: k === 'level' ? 0.28 : 0.14, vol: 0.05 };
  }

  // Extrait la valeur d'un combo depuis le libellé d'XP (« Combo ×1,5 ») ; null si ce n'en est pas un.
  function comboFromWhy(why) {
    const m = /Combo\s*[×x]\s*([0-9]+(?:[.,][0-9]+)?)/i.exec(String(why || ''));
    return m ? parseFloat(m[1].replace(',', '.')) : null;
  }
  const comboRise = (prev, next) => typeof next === 'number' && isFinite(next) && next > 1 && next > (+prev || 0);

  Object.assign(FX, {
    TYPES, MAX_PARTICLES, MAX_LIFE, particleCount, particleParams,
    missionParticles, confettiParticles, xpArcPoint, xpArcFrames,
    soundFor, comboFromWhy, comboRise
  });

  /* ---------- Partie navigateur ---------- */
  if (typeof document === 'undefined' || !LS.app) return;
  const APP = LS.app;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tr = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);
  const reduced = () => { try { return !!APP.reducedMotion(); } catch (e) { return true; } };
  const metaphor = () => { try { return (APP.universe() || {}).metaphor || 'classic'; } catch (e) { return 'classic'; } };
  const soundOn = () => { try { return !!(LS.Prefs && LS.Prefs.get().sound !== 'off'); } catch (e) { return false; } };
  const bodyZoom = () => { try { return parseFloat(getComputedStyle(document.body).zoom) || 1; } catch (e) { return 1; } };

  let canvas = null, ctx = null, parts = [], raf = 0, last = 0, colors = null;
  const readColors = () => {
    const cs = getComputedStyle(document.documentElement), g = (n, d) => (cs.getPropertyValue(n) || '').trim() || d;
    colors = {
      accent: g('--accent', '#ff3b30'),
      good: g('--good', '#54e39c'),
      warn: g('--warn', '#ffc247'),
      text: g('--text', '#ffffff'),
      muted: g('--muted', '#999999'),
      bg: g('--bg', '#0a0a0b')
    };
  };
  function stop() {
    if (raf) cancelAnimationFrame(raf); raf = 0; parts = [];
    if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
    canvas = ctx = null;
  }
  function ensureCanvas() {
    if (canvas) return true;
    try {
      canvas = document.createElement('canvas'); canvas.className = 'fx-canvas'; canvas.setAttribute('aria-hidden', 'true');
      const dpr = Math.min(2, window.devicePixelRatio || 1), w = window.innerWidth, h = window.innerHeight, z = bodyZoom();
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.width = (w / z) + 'px'; canvas.style.height = (h / z) + 'px';
      ctx = canvas.getContext('2d'); if (!ctx) { canvas = null; return false; }
      ctx.scale(dpr, dpr); document.body.appendChild(canvas); return true;
    } catch (e) { canvas = ctx = null; return false; }
  }
  function drawShape(p, life) {
    const z = p.z || 1, s = p.size * z, k = 1 - life;
    const col = colors[p.color] || colors.accent;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.globalAlpha = Math.max(0, 1 - life * life * 0.88) * Math.min(1, 0.62 + 0.38 * z);
    ctx.fillStyle = ctx.strokeStyle = col;
    ctx.rotate(p.spin * (p.age / 1000));
    switch (p.shape) {
      case 'ring':
        ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, s * (1 + (1 - k) * 2), 0, 6.283); ctx.stroke();
        break;
      case 'spark':
        ctx.fillRect(-s * 0.24, -s * 1.1, s * 0.48, s * 2.2);
        break;
      case 'star': {
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const rr = i % 2 ? s * 0.46 : s * 1.28, a = (i / 10) * 6.283 - 1.571;
          if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = colors.text; ctx.globalAlpha *= 0.55;
        ctx.beginPath(); ctx.arc(0, 0, s * 0.32, 0, 6.283); ctx.fill();
        break;
      }
      case 'coin': {
        const flip = Math.max(0.24, Math.abs(Math.cos(p.age * 0.016 + (p.phase || 0))));
        ctx.beginPath(); ctx.ellipse(0, 0, s * flip, s, 0, 0, 6.283); ctx.fill();
        ctx.strokeStyle = colors.text; ctx.lineWidth = 1.1; ctx.globalAlpha *= 0.7;
        ctx.beginPath(); ctx.ellipse(0, 0, s * flip * 0.65, s * 0.68, 0, 0, 6.283); ctx.stroke();
        break;
      }
      case 'confetti': {
        const tumble = Math.cos(p.age * 0.018 + (p.phase || 0));
        ctx.scale(1, Math.max(0.22, Math.abs(tumble)));
        ctx.fillRect(-s * 0.9, -s * 0.45, s * 1.8, s * 0.9);
        break;
      }
      case 'petal':
        ctx.beginPath(); ctx.ellipse(0, 0, s * 1.2, s * 0.6, 0, 0, 6.283); ctx.fill();
        break;
      case 'shoe':
        ctx.beginPath(); ctx.arc(0, 0, s, 0.4, 5.9); ctx.lineWidth = 1.6; ctx.stroke();
        break;
      default:
        ctx.beginPath(); ctx.arc(0, 0, s * 0.9, 0, 6.283); ctx.globalAlpha *= 0.82; ctx.fill();
    }
    ctx.restore();
  }
  function frame(now) {
    raf = 0; if (!ctx) return;
    const dt = Math.min(50, now - last || 16); last = now;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    parts = parts.filter((p) => {
      p.age += dt; if (p.age >= p.life) return false;
      const s = dt / 1000; p.vy += p.gravity * s; p.x += p.vx * s; p.y += p.vy * s;
      drawShape(p, p.age / p.life); return true;
    });
    if (!parts.length || document.hidden) { stop(); return; }
    raf = requestAnimationFrame(frame);
  }
  function pushParticles(x, y, list, spreadX) {
    if (reduced() || document.hidden || !list || !list.length || !ensureCanvas()) return;
    readColors();
    const sx = +spreadX || 0;
    for (let i = 0; i < list.length && parts.length < MAX_PARTICLES * 3; i++) {
      const p = list[i];
      p.x = x + (sx ? (i / Math.max(1, list.length - 1) - 0.5) * sx : 0);
      p.y = y;
      p.age = 0;
      p.z = p.z || (0.78 + Math.random() * 0.55);
      parts.push(p);
    }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  // Explosion de particules au point (x, y) en coordonnées écran. opts : { particles, intensity, count }.
  function burst(x, y, opts) {
    try {
      if (reduced() || document.hidden || APP.rewardCard) return; // plus d'éclats de formes : l'animation peinte suffit
      const o = opts || {}, f = APP.fxOf(), type = normType(o.particles || f.particles), inten = o.intensity != null ? o.intensity : f.intensity;
      const n = o.count != null ? clamp(o.count | 0, 0, MAX_PARTICLES) : particleCount(type, inten);
      if (!n) return;
      const list = [];
      for (let i = 0; i < n; i++) {
        const p = particleParams(type, i, n, inten);
        p.z = 0.65 + Math.random() * 0.8;
        p.vx *= p.z; p.vy *= p.z;
        list.push(p);
      }
      pushParticles(x, y, list, 0);
    } catch (e) { stop(); }
  }
  FX.burst = burst;

  // Étincelles chaudes autour de la flamme de série.
  function flameSpark(x, y) {
    try {
      if (reduced() || document.hidden) return;
      const list = [];
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI * 0.85 + (i / 7) * (Math.PI * 0.7);
        const sp = 75 + Math.random() * 65;
        list.push({
          shape: i % 2 ? 'spark' : 'star',
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 25,
          gravity: -40,
          size: 2.8 + Math.random() * 2,
          life: 360 + Math.random() * 140,
          spin: (Math.random() - 0.5) * 10,
          color: i % 3 === 0 ? 'accent' : 'warn'
        });
      }
      pushParticles(x, y, list, 0);
    } catch (e) { /* ignoré */ }
  }
  FX.flameSpark = flameSpark;

  /* ---------- Position du dernier geste, vol d'XP en arc et « +XP » en pop avec contour ---------- */
  let lastPt = null, lastChestPt = null;
  const ACTION_SEL = '[data-hb],[data-habit],[data-k],.gm-hb,.chk,[data-quest],[data-qtoggle],[data-qplus],[data-plan-m]';
  const remember = (e) => {
    const chest = e.target && e.target.closest ? e.target.closest('[data-rw-chest]') : null;
    if (chest && chest.getBoundingClientRect) {
      const cr = chest.getBoundingClientRect();
      lastChestPt = { x: cr.left + cr.width / 2, y: cr.top + cr.height / 2, at: Date.now() };
      if (!reduced()) flameSpark(lastChestPt.x, lastChestPt.y - 8);
      return;
    }
    const t = e.target && e.target.closest ? e.target.closest(ACTION_SEL) : null;
    if (t && t.getBoundingClientRect) {
      const r = t.getBoundingClientRect();
      if (r.width || r.height) lastPt = { x: r.left + r.width / 2, y: r.top + r.height / 2, at: Date.now() };
    }
  };
  document.addEventListener('click', remember, true);

  function origin() {
    if (lastPt && Date.now() - lastPt.at < 1500) return lastPt;
    const a = document.activeElement;
    if (a && a !== document.body && a.getBoundingClientRect) {
      const r = a.getBoundingClientRect();
      if (r.width) return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    return { x: window.innerWidth / 2, y: Math.min(200, window.innerHeight * 0.35) };
  }

  // Trouve la jauge d'XP / progression visible à l'écran comme destination de l'arc.
  const GAUGE_SELECTORS = [
    '.tdy-line .meter',
    '.q-hero .ring-wrap',
    'a.tile[href="#quests"] .meter',
    '.q-hero .gm-rank .meter',
    '.gm-today .gm-foot .meter',
    '.plan-prog-row .meter',
    '.q-list .meter'
  ];
  function findXpTarget(fromPt) {
    const vh = window.innerHeight || 640, vw = window.innerWidth || 360;
    for (let i = 0; i < GAUGE_SELECTORS.length; i++) {
      const el = document.querySelector(GAUGE_SELECTORS[i]);
      if (!el || !el.getBoundingClientRect) continue;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && r.top >= 64 && r.bottom <= vh - 96) {
        const tx = clamp(r.left + Math.min(r.width * 0.62, r.width - 12), 36, vw - 36);
        const ty = clamp(r.top + r.height / 2, 68, vh - 100);
        if (Math.hypot(tx - fromPt.x, ty - fromPt.y) > 22) return { x: tx, y: ty, el };
      }
    }
    return {
      x: clamp(fromPt.x + (fromPt.x > vw * 0.55 ? -68 : 68), 52, vw - 52),
      y: clamp(fromPt.y - 88, 72, vh - 110),
      el: null
    };
  }

  function popXpText(x, y, label) {
    if (reduced()) return;
    const vw = window.innerWidth || 360, z = bodyZoom();
    const d = document.createElement('div');
    d.className = 'fx-float fx-xp-pop';
    d.setAttribute('aria-hidden', 'true');
    d.textContent = label;
    d.style.left = (clamp(x, 52, vw - 52) / z) + 'px';
    d.style.top = (Math.max(24, y - 16) / z) + 'px';
    document.body.appendChild(d);
    const cleanup = () => { if (d.parentNode) d.parentNode.removeChild(d); };
    if (d.animate) {
      const a = d.animate([
        { opacity: 0, transform: 'translate3d(-50%, 6px, 0) scale3d(0.42, 0.42, 1)', easing: 'cubic-bezier(.2, 1.38, .35, 1)', offset: 0 },
        { opacity: 1, transform: 'translate3d(-50%, -10px, 0) scale3d(1.18, 1.18, 1)', offset: 0.32 },
        { opacity: 1, transform: 'translate3d(-50%, -14px, 0) scale3d(0.97, 0.97, 1)', offset: 0.54 },
        { opacity: 1, transform: 'translate3d(-50%, -18px, 0) scale3d(1, 1, 1)', offset: 0.8 },
        { opacity: 0, transform: 'translate3d(-50%, -28px, 0) scale3d(0.95, 0.95, 1)', offset: 1 }
      ], { duration: 540, easing: 'ease-out', fill: 'forwards' });
      a.onfinish = cleanup; a.oncancel = cleanup;
    }
    setTimeout(cleanup, 1100);
  }

  function flyXpArc(fromPt, xpAmount) {
    if (reduced()) return;
    const target = findXpTarget(fromPt), z = bodyZoom();
    const fromZ = { x: fromPt.x / z, y: fromPt.y / z }, toZ = { x: target.x / z, y: target.y / z };
    const label = '+' + xpAmount + ' ' + APP.word('xp', 'XP');
    const orb = document.createElement('div');
    orb.className = 'fx-xp-orb';
    orb.setAttribute('aria-hidden', 'true');
    orb.style.left = fromZ.x + 'px';
    orb.style.top = fromZ.y + 'px';
    document.body.appendChild(orb);

    let popped = false;
    const arrive = () => {
      if (popped) return;
      popped = true;
      if (orb.parentNode) orb.parentNode.removeChild(orb);
      if (target.el && target.el.animate && !reduced()) {
        try {
          target.el.animate([
            { transform: 'scale3d(1, 1, 1)', offset: 0 },
            { transform: 'scale3d(1.03, 1.24, 1)', offset: 0.4 },
            { transform: 'scale3d(1, 1, 1)', offset: 1 }
          ], { duration: 280, easing: 'cubic-bezier(.2, 1.3, .35, 1)' });
        } catch (e) { /* ignoré */ }
      }
      popXpText(target.x, target.y, label);
    };

    if (orb.animate) {
      const frames = xpArcFrames(fromZ, toZ, 68 / z, 8);
      const a = orb.animate(frames, { duration: 360, easing: 'cubic-bezier(.22, .88, .34, 1)', fill: 'forwards' });
      a.onfinish = arrive;
      a.oncancel = () => { if (orb.parentNode) orb.parentNode.removeChild(orb); };
      setTimeout(arrive, 1000);
    } else {
      arrive();
    }
  }

  // Région d'annonce vocale
  let live = null, liveTimer = 0;
  const makeLive = () => {
    live = document.createElement('div');
    live.className = 'sr-only';
    live.setAttribute('aria-live', 'polite');
    live.setAttribute('role', 'status');
    document.body.appendChild(live);
  };
  if (document.body) makeLive(); else document.addEventListener('DOMContentLoaded', makeLive);
  function announce(text) {
    if (!live) makeLive();
    live.textContent = ''; clearTimeout(liveTimer); liveTimer = setTimeout(() => { live.textContent = text; }, 60);
  }

  /* ---------- Sons et vibrations ---------- */
  let ac = null;
  function play(kind) {
    if (!soundOn() || LS.Sfx) return; // les bruitages des films remplacent les notes de synthèse
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ac = ac || new AC(); if (ac.state === 'suspended') ac.resume();
      const s = soundFor(metaphor(), kind), t0 = ac.currentTime + 0.01;
      s.notes.forEach((f, i) => {
        const o = ac.createOscillator(), g = ac.createGain(), t = t0 + i * s.step;
        o.type = s.wave; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(s.vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + s.dur);
        o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + s.dur + 0.02);
      });
    } catch (e) { /* son indisponible */ }
  }
  function vibrate(p) { if (soundOn()) { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* ignoré */ } } }

  /* ---------- Combo ---------- */
  let comboPrev = 0, comboEl = null, comboTimer = 0;
  function comboBadge(v, x, y) {
    const txt = esc(tr('Combo')) + ' ×' + esc(String(v).replace('.', LS.i18n && LS.i18n.lang === 'en' ? '.' : ','));
    announce(txt.replace(/&[^;]+;/g, ''));
    play('combo'); vibrate([10, 30, 10]);
    if (reduced()) return;
    clearTimeout(comboTimer);
    if (comboEl && comboEl.parentNode) comboEl.parentNode.removeChild(comboEl);
    comboEl = document.createElement('div');
    comboEl.className = 'fx-combo';
    comboEl.setAttribute('aria-hidden', 'true');
    comboEl.innerHTML = txt;
    document.body.appendChild(comboEl);
    const el = comboEl;
    comboTimer = setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 220);
    }, 1150);
    burst(x, y, { count: 12 });
  }

  /* ---------- Montée de niveau : bannière « NIVEAU ! » glissante + éclat + confettis (sans bloquer les clics) ---------- */
  let banner = null, bannerTimer = 0;
  const CREST_SVG = '<svg class="fx-level-ico" viewBox="0 0 28 28" aria-hidden="true"><path d="M14 2l3.4 7.1 7.8 1-5.7 5.4 1.5 7.7L14 19.4l-7 3.8 1.5-7.7-5.7-5.4 7.8-1z"/></svg>';
  function closeLevel() {
    clearTimeout(bannerTimer);
    if (banner) {
      const b = banner; banner = null;
      b.classList.add('out');
      setTimeout(() => { if (b.parentNode) b.parentNode.removeChild(b); }, 240);
    }
  }
  function levelUp(level) {
    let rank = ''; try { rank = APP.titleOf ? APP.titleOf(level) : ''; } catch (e) { rank = ''; }
    const lvlWord = APP.word('level', tr('Niveau')), msg = lvlWord + ' ' + level + (rank ? ' · ' + rank : '');
    announce(msg); play('level'); vibrate([20, 40, 20, 40, 60]);
    if (APP.rewardCard) { APP.rewardCard({ html: APP.medal(level >= 10 ? 'level_10' : 'level_5', true), kicker: lvlWord + ' ' + level, title: rank || 'Niveau supérieur' }); return; }
    if (reduced()) return;
    closeLevel();
    banner = document.createElement('div');
    banner.className = 'fx-level';
    banner.setAttribute('aria-hidden', 'true');
    banner.innerHTML =
      '<div class="fx-flash"></div>' +
      '<div class="fx-level-card">' +
        CREST_SVG +
        '<div class="fx-level-body">' +
          '<span class="fx-level-k"><span>' + esc(tr(lvlWord)) + '</span> !</span>' +
          '<span class="fx-level-row">' +
            '<span class="fx-level-n">' + esc(level) + '</span>' +
            (rank ? '<span class="fx-level-r">' + esc(tr(rank)) + '</span>' : '') +
          '</span>' +
        '</div>' +
        '<i class="fx-sheen"></i>' +
      '</div>';
    document.body.appendChild(banner);
    bannerTimer = setTimeout(closeLevel, 2100);
    const cx = (window.innerWidth || 360) / 2;
    pushParticles(cx, 74, confettiParticles(34), Math.min(260, (window.innerWidth || 360) * 0.72));
  }

  /* ---------- Éclat d'ouverture du coffre ---------- */
  function chestExplosion() {
    play('chest'); vibrate([15, 25, 35]);
    if (reduced() || APP.rewardCard) return; // le film du coffre suffit
    let pt = lastChestPt && (Date.now() - lastChestPt.at < 2000) ? lastChestPt : null;
    if (!pt) {
      const card = document.querySelector('.rw-chest-card');
      if (card && card.getBoundingClientRect) {
        const r = card.getBoundingClientRect();
        if (r.width || r.height) pt = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }
    }
    if (!pt) pt = { x: (window.innerWidth || 360) / 2, y: (window.innerHeight || 640) * 0.42 };

    const flash = document.createElement('div'), z = bodyZoom();
    flash.className = 'fx-chest-burst';
    flash.setAttribute('aria-hidden', 'true');
    flash.style.left = (pt.x / z) + 'px';
    flash.style.top = (pt.y / z) + 'px';
    flash.innerHTML = '<i class="fx-chest-ring"></i><i class="fx-chest-rays"></i>';
    document.body.appendChild(flash);
    const rmFlash = () => { if (flash.parentNode) flash.parentNode.removeChild(flash); };
    const rays = flash.querySelector('.fx-chest-rays');
    if (rays) rays.addEventListener('animationend', rmFlash, { once: true });
    setTimeout(rmFlash, 1100);

    pushParticles(pt.x, pt.y, missionParticles(2), 18);
  }

  /* ---------- Branchement sur les événements existants ---------- */
  let lastXp = 0, lastHabitFxAt = 0;
  APP.on('xp', (d) => {
    if (!d) return;
    if (d.n > 0) lastXp = d.n;
    const c = comboFromWhy(d.why);
    if (c != null && d.n > 0) {
      if (comboRise(comboPrev, c)) { const o = origin(); comboBadge(c, o.x, o.y); }
      comboPrev = c;
    }
  });

  function onActionDone() {
    if (Date.now() - lastHabitFxAt < 65) return;
    lastHabitFxAt = Date.now();
    const o = origin();
    const f = APP.fxOf ? APP.fxOf() : { intensity: 1 };
    const inten = f && f.intensity != null ? f.intensity : 1;
    if (!reduced() && inten > 0 && !APP.rewardCard) {
      pushParticles(o.x, o.y, missionParticles(inten), 0);
    }
    const n = lastXp; if (n > 0) Promise.resolve().then(() => { if (!(APP.combat && APP.combat.busy())) flyXpArc(o, n); }); // pendant un coup filmé, l'XP vole depuis l'impact (gains)
    play('tick'); vibrate(15); lastXp = 0;
  }

  // Coup au gardien : XP et pièces volent de l'impact vers leur compteur ; clearGains à la fermeture de la scène.
  let flying = [];
  FX.gains = (from, el, kind, count) => {
    if (reduced() || document.hidden || !from || !el || !el.animate || APP.rewardCard) return;
    const r = el.getBoundingClientRect(), z = bodyZoom(), n = clamp(count | 0, 1, 8); if (!r.width) return;
    const to = { x: (r.left + r.width / 2) / z, y: (r.top + r.height / 2) / z };
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + (kind === 'xp' ? 0 : 0.5), s = { x: from.x / z + Math.cos(a) * 46, y: from.y / z + Math.sin(a) * 30 }, d = document.createElement('i');
      d.className = 'fx-gain ' + (kind === 'xp' ? 'xp' : 'coin'); d.setAttribute('aria-hidden', 'true'); d.style.left = s.x + 'px'; d.style.top = s.y + 'px'; document.body.appendChild(d); flying.push(d);
      const an = d.animate(xpArcFrames(s, to, 40 + i * 9, 10), { duration: 520, delay: 420 + i * 70 + (kind === 'xp' ? 0 : 160), easing: 'cubic-bezier(.45, .05, .7, .6)' });
      an.onfinish = () => { d.remove(); if (el.isConnected) el.animate([{ transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 140 }); }; setTimeout(() => d.remove(), 2400);
    }
  };
  FX.clearGains = () => { flying.forEach((d) => d.remove()); flying = []; };
  FX.cue = (kind) => { play(kind); vibrate(kind === 'hit' ? [18, 30, 40] : [15, 25, 35]); }; // respecte l'option son et vibration

  APP.on('habit-done', onActionDone);
  APP.on('quest-done', onActionDone);
  APP.on('level-up', (d) => { if (d && d.level) levelUp(d.level); });
  APP.on('rewards', (d) => { if (d && d.kind === 'chest') chestExplosion(); });

  // Remplace l'ancienne explosion de gamify.js par celle-ci (même appel : APP.burst(élément)), sans doublon.
  APP.burst = (el) => {
    if (!el || !el.getBoundingClientRect) return;
    const r = el.getBoundingClientRect();
    lastPt = { x: r.left + r.width / 2, y: r.top + r.height / 2, at: Date.now() };
    burst(lastPt.x, lastPt.y);
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('resize', () => { if (parts.length) stop(); });
})();
