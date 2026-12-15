/* Lifespan — effets et petites réactions (LS.FX). Voir docs/CONTRATS-UNIVERS-VIVANTS.md.
   Partie pure (testée dans tests/fx.test.mjs) puis partie navigateur (canvas unique, rayons de niveau, sons WebAudio). */
(function () {
  const LS = window.LS = window.LS || {};
  const FX = LS.FX = LS.FX || {};

  /* ---------- Logique pure ---------- */
  const TYPES = ['bubbles', 'sparks', 'dust', 'stars', 'petals', 'none'];
  const MAX_PARTICLES = 60, MAX_LIFE = 900;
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
  // Vitesses en px/s, gravité en px/s², durée en ms (≤ 0,9 s).
  const SHAPE = { bubbles: 'circle', sparks: 'spark', dust: 'shoe', stars: 'star', petals: 'petal', none: 'ring' };
  const COLORS = { bubbles: ['accent', 'text'], sparks: ['warn', 'accent'], dust: ['warn', 'muted'], stars: ['accent', 'text', 'good'], petals: ['good', 'accent'], none: ['accent'] };
  function particleParams(type, index, count, intensity, rnd) {
    const r = typeof rnd === 'function' ? rnd : Math.random, t = normType(type), n = Math.max(1, count | 0);
    const a = (index / n) * Math.PI * 2 + (r() - 0.5) * 0.6;
    const boost = 1 + 0.25 * normIntensity(intensity);
    const ring = t === 'none';
    const speed = (ring ? 70 : 90 + r() * 130) * boost;
    const up = t === 'bubbles' || t === 'petals';
    const cols = COLORS[t];
    return {
      shape: SHAPE[t],
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - (ring ? 0 : 40),
      gravity: ring ? 0 : up ? -50 : (t === 'stars' ? 40 : 320),
      size: ring ? 3 : 3 + r() * 4,
      life: clamp(ring ? 500 : 550 + r() * 350, 200, MAX_LIFE),
      spin: (r() - 0.5) * 10,
      color: cols[index % cols.length]
    };
  }
  // Son choisi selon la métaphore de l'univers et l'événement.
  const SOUNDS = {
    tower: { wave: 'sine', tick: [880, 1318], combo: [660, 880, 1318], level: [523, 659, 784, 1047] },
    trail: { wave: 'triangle', tick: [392, 494], combo: [392, 494, 587], level: [330, 392, 494, 659] },
    space: { wave: 'square', tick: [1200, 1600], combo: [900, 1200, 1800], level: [600, 900, 1200, 1800] },
    garden: { wave: 'sine', tick: [1047, 1568], combo: [784, 1047, 1568], level: [659, 784, 988, 1319] },
    classic: { wave: 'sine', tick: [740, 988], combo: [587, 740, 988], level: [440, 554, 659, 880] }
  };
  function soundFor(metaphor, kind) {
    const s = SOUNDS[SOUNDS[metaphor] ? metaphor : 'classic'], k = kind === 'level' || kind === 'combo' ? kind : 'tick';
    return { wave: s.wave, notes: s[k].slice(), step: k === 'level' ? 0.11 : 0.07, dur: k === 'level' ? 0.28 : 0.14, vol: 0.05 };
  }
  // Extrait la valeur d'un combo depuis le libellé d'XP (« Combo ×1,5 ») ; null si ce n'en est pas un.
  function comboFromWhy(why) {
    const m = /Combo\s*[×x]\s*([0-9]+(?:[.,][0-9]+)?)/i.exec(String(why || ''));
    return m ? parseFloat(m[1].replace(',', '.')) : null;
  }
  const comboRise = (prev, next) => typeof next === 'number' && isFinite(next) && next > 1 && next > (+prev || 0);
  Object.assign(FX, { TYPES, MAX_PARTICLES, MAX_LIFE, particleCount, particleParams, soundFor, comboFromWhy, comboRise });

  /* ---------- Partie navigateur ---------- */
  if (typeof document === 'undefined' || !LS.app) return;
  const APP = LS.app;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tr = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);
  const reduced = () => { try { return APP.reducedMotion(); } catch (e) { return true; } };
  const metaphor = () => { try { return (APP.universe() || {}).metaphor || 'classic'; } catch (e) { return 'classic'; } };
  const soundOn = () => { try { return !!(LS.Prefs && LS.Prefs.get().sound === 'on'); } catch (e) { return false; } };

  let canvas = null, ctx = null, parts = [], raf = 0, last = 0, colors = null;
  const readColors = () => {
    const cs = getComputedStyle(document.documentElement), g = (n, d) => (cs.getPropertyValue(n) || '').trim() || d;
    colors = { accent: g('--accent', '#ff3b30'), good: g('--good', '#54e39c'), warn: g('--warn', '#ffc247'), text: g('--text', '#ffffff'), muted: g('--muted', '#999999') };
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
      const dpr = Math.min(2, window.devicePixelRatio || 1), w = window.innerWidth, h = window.innerHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx = canvas.getContext('2d'); if (!ctx) { canvas = null; return false; }
      ctx.scale(dpr, dpr); document.body.appendChild(canvas); return true;
    } catch (e) { canvas = ctx = null; return false; }
  }
  function drawShape(p, life) {
    const z = p.z || 1, s = p.size * z, k = 1 - life;
    ctx.save(); ctx.translate(p.x, p.y); ctx.globalAlpha = Math.max(0, 1 - k * k) * Math.min(1, 0.55 + 0.45 * z); ctx.fillStyle = ctx.strokeStyle = colors[p.color] || colors.accent;
    ctx.rotate(p.spin * (p.age / 1000));
    switch (p.shape) {
      case 'ring': ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, s * (1 + k * 2), 0, 6.283); ctx.stroke(); break;
      case 'spark': ctx.fillRect(-s * 0.2, -s, s * 0.4, s * 2); break;
      case 'star': ctx.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? s * 0.4 : s * 1.2, a = (i / 8) * 6.283; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); break;
      case 'petal': ctx.beginPath(); ctx.ellipse(0, 0, s * 1.2, s * 0.6, 0, 0, 6.283); ctx.fill(); break;
      case 'shoe': ctx.beginPath(); ctx.arc(0, 0, s, 0.4, 5.9); ctx.lineWidth = 1.6; ctx.stroke(); break; // fer à cheval
      default: ctx.beginPath(); ctx.arc(0, 0, s * 0.9, 0, 6.283); ctx.globalAlpha *= 0.8; ctx.fill();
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
  // Explosion de particules au point (x, y) en coordonnées écran. opts : { particles, intensity, count }.
  function burst(x, y, opts) {
    try {
      if (reduced() || document.hidden) return;
      const o = opts || {}, f = APP.fxOf(), type = normType(o.particles || f.particles), inten = o.intensity != null ? o.intensity : f.intensity;
      const n = o.count != null ? clamp(o.count | 0, 0, MAX_PARTICLES) : particleCount(type, inten);
      if (!n || !ensureCanvas()) return;
      readColors();
      for (let i = 0; i < n && parts.length < MAX_PARTICLES * 2; i++) { const p = particleParams(type, i, n, inten); p.x = x; p.y = y; p.age = 0; p.z = 0.6 + Math.random() * 0.9; p.vx *= p.z; p.vy *= p.z; parts.push(p); }
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    } catch (e) { stop(); }
  }
  FX.burst = burst;

  /* ---------- Position du dernier geste, texte flottant ---------- */
  let lastPt = null, lastBurstAt = 0;
  const remember = (e) => { const t = e.target && e.target.closest ? e.target.closest('[data-hb],[data-habit],[data-k],.gm-hb') : null; if (t) { const r = t.getBoundingClientRect(); lastPt = { x: r.left + r.width / 2, y: r.top + r.height / 2, at: Date.now() }; } };
  document.addEventListener('click', remember, true);
  function origin() {
    if (lastPt && Date.now() - lastPt.at < 1500) return lastPt;
    const a = document.activeElement;
    if (a && a !== document.body && a.getBoundingClientRect) { const r = a.getBoundingClientRect(); if (r.width) return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    return { x: window.innerWidth / 2, y: 80 };
  }
  function floatText(x, y, html, cls) {
    if (reduced()) return;
    const d = document.createElement('div'); d.className = 'fx-float ' + (cls || ''); d.innerHTML = html; d.setAttribute('aria-hidden', 'true');
    d.style.left = clamp(x, 40, window.innerWidth - 40) + 'px'; d.style.top = Math.max(20, y - 20) + 'px';
    document.body.appendChild(d); setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 1000);
  }
  // Région d'annonce vocale (toujours créée à la demande)
  let live = null, liveTimer = 0;
  // Créée vide dès le chargement : les lecteurs d'écran ignorent souvent une région ajoutée puis remplie aussitôt.
  const makeLive = () => { live = document.createElement('div'); live.className = 'sr-only'; live.setAttribute('aria-live', 'polite'); live.setAttribute('role', 'status'); document.body.appendChild(live); };
  if (document.body) makeLive(); else document.addEventListener('DOMContentLoaded', makeLive);
  function announce(text) {
    if (!live) makeLive();
    live.textContent = ''; clearTimeout(liveTimer); liveTimer = setTimeout(() => { live.textContent = text; }, 60);
  }

  /* ---------- Sons et vibrations (seulement si « sound » est sur « on », jamais au chargement) ---------- */
  let ac = null;
  function play(kind) {
    if (!soundOn()) return;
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
    } catch (e) { /* son indisponible : sans importance */ }
  }
  function vibrate(p) { if (soundOn()) { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* ignoré */ } } }

  /* ---------- Combo ---------- */
  let comboPrev = 0, comboEl = null;
  function comboBadge(v, x, y) {
    const txt = esc(tr('Combo')) + ' ×' + esc(String(v).replace('.', LS.i18n && LS.i18n.lang === 'en' ? '.' : ','));
    announce(txt.replace(/&[^;]+;/g, ''));
    play('combo'); vibrate([10, 30, 10]);
    if (reduced()) return;
    if (comboEl && comboEl.parentNode) comboEl.parentNode.removeChild(comboEl);
    comboEl = document.createElement('div'); comboEl.className = 'fx-combo'; comboEl.setAttribute('aria-hidden', 'true'); comboEl.innerHTML = txt;
    document.body.appendChild(comboEl);
    const el = comboEl; setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 1500);
    burst(x, y, { count: 10 });
  }

  /* ---------- Montée de niveau ---------- */
  let overlay = null, overlayTimer = 0, prevFocus = null;
  function closeLevel() {
    clearTimeout(overlayTimer); document.removeEventListener('keydown', onKey, true);
    if (overlay) { const o = overlay; overlay = null; o.classList.add('out'); setTimeout(() => { if (o.parentNode) o.parentNode.removeChild(o); }, 250); }
  }
  function onKey(e) { if (e.key === 'Escape' && overlay) { e.preventDefault(); e.stopPropagation(); closeLevel(); } }
  function levelUp(level) {
    let rank = ''; try { rank = APP.titleOf ? APP.titleOf(level) : ''; } catch (e) { rank = ''; }
    const lvlWord = APP.word('level', tr('Niveau')), msg = lvlWord + ' ' + level + (rank ? ' · ' + rank : '');
    announce(msg); play('level'); vibrate([20, 40, 20, 40, 60]);
    if (reduced()) return;
    closeLevel();
    overlay = document.createElement('div'); overlay.className = 'fx-level'; overlay.setAttribute('aria-hidden', 'true');
    overlay.innerHTML = '<div class="fx-rays"></div><div class="fx-halo"></div><div class="fx-halo fx-halo2"></div><div class="fx-level-card"><span class="fx-level-k">' + esc(lvlWord) + '</span><span class="fx-level-n">' + esc(level) + '</span>' + (rank ? '<span class="fx-level-r">' + esc(rank) + '</span>' : '') + '<i class="fx-sheen"></i></div>';
    overlay.addEventListener('click', closeLevel); overlay.addEventListener('touchstart', closeLevel, { passive: true });
    document.body.appendChild(overlay); document.addEventListener('keydown', onKey, true);
    overlayTimer = setTimeout(closeLevel, 2300);
    burst(window.innerWidth / 2, window.innerHeight / 2, { count: 40 });
  }

  /* ---------- Branchement sur les événements ---------- */
  let lastXp = 0;
  APP.on('xp', (d) => {
    if (!d) return;
    if (d.n > 0) lastXp = d.n;
    const c = comboFromWhy(d.why);
    if (c != null && d.n > 0) { if (comboRise(comboPrev, c)) { const o = origin(); comboBadge(c, o.x, o.y); } comboPrev = c; }
  });
  APP.on('habit-done', () => {
    const o = origin();
    if (Date.now() - lastBurstAt > 80) burst(o.x, o.y);
    if (lastXp > 0) floatText(o.x, o.y, '+' + esc(lastXp) + ' ' + esc(APP.word('xp', 'XP')), 'xp');
    play('tick'); vibrate(15); lastXp = 0;
  });
  APP.on('level-up', (d) => { if (d && d.level) levelUp(d.level); });
  APP.on('quest-done', () => { /* la coche est déjà gérée par habit-done */ });
  // Remplace l'ancienne explosion de gamify.js par celle-ci (même appel : APP.burst(élément)), sans doublon.
  APP.burst = (el) => {
    if (!el || !el.getBoundingClientRect) return;
    const r = el.getBoundingClientRect(); lastPt = { x: r.left + r.width / 2, y: r.top + r.height / 2, at: Date.now() };
    lastBurstAt = Date.now(); burst(lastPt.x, lastPt.y);
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('resize', () => { if (parts.length) stop(); });
})();
