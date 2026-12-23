/* Lifespan — le coup porté au monstre de la chasse (docs/CONTRATS-CHASSE.md) ou, sans chasse, au gardien de la semaine (docs/CONTRATS-COMBAT.md).
   Partie pure (LS.combatLogic, testée dans tests/combat.test.mjs) puis mise en scène (APP.combat).
   On LIT les points de vie calculés par rewards.js ; rien ici ne donne d'XP, de pièces ni ne change le gardien.
   Deux déroulés : plan avec `impact` (secondes ; gardien et choc déjà filmés) ou plan du geste puis plan du gardien. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  const plain = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
  const NEAR_MS = 20000, GUARD_MS = 350; // coups rapprochés ; délai qui absorbe un double toucher
  const STATS = ['vigueur', 'force', 'vitalite', 'esprit', 'calme', 'lien'];
  const FIN = { crit: 'fin/critique', win: 'fin/reussite', fail: 'fin/echec', fumble: 'fin/maladresse' };

  /* ---------- Logique pure ---------- */
  const normStat = (s) => { const k = String((plain(s) ? s.id : s) || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return STATS.includes(k) ? k : ''; };
  // Même profil, sans l'objectif qui vient d'être coché. Le vrai profil n'est jamais modifié.
  function without(prof, id, day) {
    const g = plain(prof.game) ? prof.game : {}, days = plain(g.days) ? g.days : {}, out = Object.assign({}, prof);
    if (Array.isArray(days[day])) out.game = Object.assign({}, g, { days: Object.assign({}, days, { [day]: days[day].filter((k) => k !== id) }) });
    if (String(id).startsWith('q:') && Array.isArray(prof.quests)) out.quests = prof.quests.map((q) => { if (!q || 'q:' + q.id !== id || !plain(q.log)) return q; const log = Object.assign({}, q.log); delete log[day]; return Object.assign({}, q, { log }); });
    return out;
  }
  // boss : état réel après le coup ; fresh : la victoire vient d'avoir lieu (sinon un gardien apaisé ne reçoit plus rien).
  function damage(prof, id, day, boss, fresh, count) {
    const none = { before: 0, after: 0, max: 0, dmg: 0 };
    if (!plain(prof) || !plain(boss) || !(boss.max > 0) || typeof count !== 'function') return none;
    const after = Math.max(0, +boss.hp || 0), max = +boss.max;
    if (boss.won && !fresh) return Object.assign(none, { max });
    const before = Math.min(max, Math.max(after, max - count(without(prof, id, day), boss.week)));
    return { before, after, max, dmg: before - after };
  }
  // 'calm' : moment calme habituel · 'film' : scène complète · 'mini' : barre seule · 'still' : résumé fixe · 'paix' : le gardien s'endort
  function decide(o) {
    if (o.resting || (!o.dmg && !o.win)) return 'calm';
    if (o.still) return 'still';
    if (o.win) return 'paix';
    return o.busy || o.since < NEAR_MS ? 'mini' : 'film';
  }
  const impactOf = (plate) => { const v = plate ? +plate.impact : 0; return isFinite(v) && v > 0 ? v : 0; };
  // Quels plans jouer et quand (ms). one : le plan montre déjà le gardien et le choc, on n'en change pas.
  function timeline(plate, win) {
    const at = impactOf(plate);
    if (at) return { one: true, lead: at * 1000 + 1200, hold: win ? 1000 : 3400 }; // lead : repli si la vidéo est bloquée
    return { one: false, lead: plate ? 2300 : 0, hold: 3100 };
  }
  // Déroulé : attack → impact → (victoire : peace) → done. L'horloge et les minuteries sont injectées pour les tests.
  function sequence(o) {
    let phase = 'idle', tm = 0, at = 0;
    const go = (fn, ms) => { o.clear(tm); tm = o.later(fn, ms); };
    const end = () => { if (phase === 'done') return; const seen = phase === 'impact' || phase === 'peace'; phase = 'done'; o.clear(tm); o.close(seen); };
    const peace = () => { if (phase === 'peace' || phase === 'done') return; const hit = phase === 'impact'; phase = 'peace'; at = o.now(); go(end, 4300); o.peace(hit); };
    const impact = () => { if (phase !== 'attack') return; if (o.win && !o.one) { peace(); return; } phase = 'impact'; go(o.win ? peace : end, o.hold); o.impact(); };
    return {
      start() { if (phase !== 'idle') return; phase = 'attack'; at = o.now(); if (o.lead > 0) go(impact, o.lead); else impact(); },
      time(s) { if (o.at > 0 && s >= o.at) impact(); }, // position de lecture du plan
      cut() { o.one = false; impact(); }, // plan perdu : on passe au plan du gardien
      over() { if (phase === 'attack') impact(); else if (phase === 'impact' && o.one) go(o.win ? peace : end, o.win ? 0 : 500); },
      skip() { if (o.win && phase !== 'peace') peace(); else end(); }, // Échap : voulu, jamais filtré
      tap() { if (o.now() - at >= GUARD_MS) this.skip(); },
      phase: () => phase
    };
  }
  const combo = (prev, since) => (since < NEAR_MS ? (prev || 0) + 1 : 1);
  const finKey = (result) => (Object.prototype.hasOwnProperty.call(FIN, result) ? FIN[result] : '');
  // Plans selon l'état réel : coffre, carrure, humeur
  const chestKeys = (rarity) => (rarity === 'epique' ? ['coffre/epique', 'coffre/rare'] : ['commun', 'rare', 'legendaire'].includes(rarity) ? ['coffre/' + rarity] : []);
  const bodyTier = (v) => (!(v >= 1 / 3) ? 1 : v < 2 / 3 ? 2 : 3);
  // Jours pleins d'affilée sans objectif avant aujourd'hui ; 0 pour qui n'a encore jamais rien fait
  function idleDays(isActive, now) {
    const key = (i) => { const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    if (isActive(key(0))) return 0; for (let i = 1; i <= 60; i++) if (isActive(key(i))) return i - 1; return 0;
  }
  const moodKey = (o) => (o.total > 0 && o.done >= o.total ? 'humeur/triomphe' : o.resting || o.idle >= 2 ? 'humeur/fatigue' : '');
  /* Chasse : 'calm' rien ici · 'still' résumé fixe · 'sheet' feuille de victoire seule · 'paix' scène de victoire · 'stage' effet court sur l'écran · 'film' scène complète */
  function decideHunt(o) {
    if (o.resting || (!o.dmg && !o.win)) return 'calm';
    if (o.still) return o.win ? 'sheet' : 'still';
    if (o.win) return 'paix';
    return o.grade < 3 || o.busy || o.since < NEAR_MS ? 'stage' : 'film';
  }
  // Films d'un coup : la Brume a ses attaques filmées ; pour les autres, le geste puis le monstre touché. On y va du plus précis au plus général.
  function huntKeys(mon, stat, key) {
    const b = mon === 'brume', act = stat === 'esprit' && /sleep|insomnia|sommeil/i.test(String(key || '')) ? ['act/sommeil', 'act/esprit'] : ['act/' + stat];
    return { atk: !stat ? [] : b ? ['atk/' + stat].concat(act) : act, foe: ['mon/' + mon + '/rencontre'].concat(b ? 'adv/gardien' : []), peace: ['mon/' + mon + '/defaite'].concat(b ? 'adv/paix' : []) };
  }
  // Coup lisible à partir de l'événement hunt-hit ; toute valeur abîmée devient 0
  function huntHit(d, mon) {
    const n = (v) => (isFinite(+v) && +v > 0 ? +v : 0), m = plain(mon) ? mon : {}, x = plain(m.text) ? m.text : {}, max = Math.max(1, n(d.max)), after = Math.min(max, n(d.after)), before = Math.min(max, Math.max(after, n(d.before))), r = after / max;
    return { mon: String(d.mon || ''), name: m.name || '', max, before, after, dmg: before - after, win: !!d.win, grade: d.grade === 1 || d.grade === 2 ? d.grade : 3, stat: normStat(d.stat), key: d.key || '', weak: !!d.weak, xp: n(d.xp), coins: n(d.coins), n: Math.max(1, n(d.n)),
      line: (r <= 0.25 ? x.low : r <= 0.5 ? x.half : '') || (d.weak ? 'Touché en plein point faible.' : 'Touché : ton geste compte.'), peace: x.win || 'Il s’endort enfin, apaisé.' };
  }
  const HIT_DELAY = 140; // la coche et la barre se voient d'abord, le film ensuite
  LS.combatLogic = { decideHunt, huntKeys, huntHit, HIT_DELAY, NEAR_MS, GUARD_MS, normStat, without, damage, decide, impactOf, timeline, sequence, combo, finKey, chestKeys, bodyTier, idleDays, moodKey };

  /* ---------- Pinceau : dessiné image par image, 12 dessins par seconde ---------- */
  const CREAM = '255,247,226', SHADE = '58,44,88', MIST = ['196,176,222', '140,116,178', '104,84,146'];
  const TINT = { force: '240,150,92', vigueur: '246,204,98', vitalite: '178,212,128', esprit: '142,196,236', calme: '168,222,212', lien: '244,172,186' };
  const rgba = (c, a) => 'rgba(' + c + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')';
  const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const TAU = Math.PI * 2, FRAMES = 20;
  // Trait de pinceau sec : une gerbe de poils effilés le long d'une courbe, jamais un aplat cerné
  function brush(g, P, w, col, a, b, n, alpha, r) {
    const pt = (t) => { const u = 1 - t; return [u * u * P[0] + 2 * u * t * P[2] + t * t * P[4], u * u * P[1] + 2 * u * t * P[3] + t * t * P[5]]; };
    for (let j = 0; j < n; j++) {
      const c = n > 1 ? (j / (n - 1)) * 2 - 1 : 0, off = c * w + (r() - 0.5) * w * 0.3, wide = w * (0.07 + r() * 0.17) * (1.25 - Math.abs(c)), s = a + r() * 0.22 * (b - a), e = b - r() * 0.2 * Math.abs(c) * (b - a), L = [], R = [];
      for (let i = 0; i <= 16; i++) { const k = i / 16, t = s + (e - s) * k, p = pt(t), q = pt(t + 0.02), o = pt(t - 0.02), dx = q[0] - o[0], dy = q[1] - o[1], m = Math.hypot(dx, dy) || 1, h = wide * Math.pow(Math.sin(Math.PI * Math.min(1, k * 0.86 + 0.02)), 0.9), z = off * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, k * 0.8 + 0.12))); L.push([p[0] - (dy / m) * (z + h), p[1] + (dx / m) * (z + h)]); R.unshift([p[0] - (dy / m) * (z - h), p[1] + (dx / m) * (z - h)]); }
      g.fillStyle = rgba(col, alpha * (0.6 + r() * 0.4)); g.beginPath(); L.concat(R).forEach((p) => g.lineTo(p[0], p[1])); g.closePath(); g.fill();
    }
  }
  const soft = (g, x, y, rx, ry, col, a, core) => { if (a <= 0.01 || rx < 1) return; g.save(); g.translate(x, y); g.scale(1, ry / rx); const q = g.createRadialGradient(0, 0, 0, 0, 0, rx); q.addColorStop(0, rgba(col, a)); q.addColorStop(core || 0.35, rgba(col, a * 0.72)); q.addColorStop(1, rgba(col, 0)); g.fillStyle = q; g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill(); g.restore(); };
  const needle = (g, x, y, a, r0, r1, w, col, alpha) => { g.fillStyle = rgba(col, alpha); g.beginPath(); [[a, r0], [a + w, r0 + (r1 - r0) * 0.3], [a, r1], [a - w, r0 + (r1 - r0) * 0.3]].forEach(([b, q]) => g.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q)); g.fill(); };
  // Volute de brume peinte : ombre dessous, lumière du côté de l'éclat
  function wisp(g, x, y, q, a, k) { const dx = Math.cos(a) * q, dy = Math.sin(a) * q; for (let i = 0; i < 4; i++) { const u = i / 3, z = q * (1 - u * 0.5); soft(g, x + dx * u * 1.1, y + dy * u * 1.1, z * 1.15, z * 0.9, MIST[2], 0.5 * k); soft(g, x + dx * u * 1.1 - q * 0.1, y + dy * u * 1.1 - q * 0.14, z * 0.85, z * 0.64, i ? MIST[1] : MIST[0], 0.62 * k, 0.5); } }
  // Trajet du geste, du héros vers le front du gardien, propre à chaque statistique (coordonnées 0..1)
  const PATH = { force: [[0.3, 1.02, 0.42, 0.5, 0.56, 0.12]], vigueur: [[-0.05, 0.62, 0.45, 0.5, 1.02, 0.12]], vitalite: [[0.2, 0.98, 0.98, 0.7, 0.5, 0.14]], esprit: [[0.98, 0.9, 0.62, 0.55, 0.34, 0.06]], calme: [[0.08, 0.5, 0.5, 0.08, 0.94, 0.46]], lien: [[0.1, 0.96, 0.4, 0.42, 0.78, 0.1], [0.9, 0.96, 0.6, 0.42, 0.22, 0.1]] };
  function motif(g, stat, s) {
    g.beginPath();
    if (stat === 'force') { g.moveTo(-s, 0.2 * s); g.lineTo(-0.4 * s, -0.8 * s); g.lineTo(0.7 * s, -0.6 * s); g.lineTo(s, 0.4 * s); g.lineTo(0, 0.8 * s); }
    else if (stat === 'vitalite' || stat === 'lien') { g.moveTo(-s * 1.2, 0); g.quadraticCurveTo(0, -s, s * 1.2, 0); g.quadraticCurveTo(0, s, -s * 1.2, 0); }
    else if (stat === 'esprit') for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, q = i % 2 ? s * 0.32 : s * 1.3; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
    else if (stat === 'calme') g.arc(0, 0, s * 0.7, 0, TAU);
    else { g.moveTo(-s * 1.7, 0); g.lineTo(0, -s * 0.3); g.lineTo(s * 1.7, 0); g.lineTo(0, s * 0.3); }
    g.closePath();
  }
  // mode : 'full' (le geste et le choc sont dessinés), 'lite' (le film les montre déjà : lignes de force et éclats), 'peace' (onde et pétales)
  function inkFrame(g, W, H, f, stat, mode) {
    const r = rng(77 + f * 131), x = W * 0.5, y = H * 0.32, m = Math.min(W, H), far = Math.hypot(W, H), tint = TINT[stat] || TINT.vigueur, P = PATH[stat] || PATH.vigueur, calm = mode === 'peace', full = mode === 'full' || mode === 'clean', k = f / (FRAMES - 1);
    g.clearRect(0, 0, W, H); if (f >= FRAMES) return;
    if (calm) { soft(g, x, y, m * (0.5 + k * 0.7), m * (0.4 + k * 0.5), CREAM, 0.6 * (1 - k)); [0, 5].forEach((d) => { const v = (f - d) / 14; if (v <= 0 || v >= 1) return; g.strokeStyle = rgba(CREAM, 0.85 * (1 - v)); g.lineWidth = m * 0.014 * (1 - v) + 0.5; g.beginPath(); g.ellipse(x, y, m * (0.12 + v * 0.75), m * (0.09 + v * 0.55), 0, 0, TAU); g.stroke(); }); }
    else if (f < 3) for (let i = 0; i < 46; i++) needle(g, x, y, (i / 46) * TAU + r() * 0.13, m * (0.6 + r() * 0.35 + f * 0.12), far, 0.004 + r() * 0.009, i % 3 ? CREAM : SHADE, 0.75 - f * 0.18);
    if (full) {
      if (f >= 1 && mode === 'full') { // volutes : la Brume seulement
        const s = rng(21), v = (f - 1) / (FRAMES - 2), e = 1 - Math.pow(1 - v, 2.8); for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + s() * 0.5, d = 0.55 + s() * 0.6; wisp(g, x + Math.cos(a) * m * (0.12 + 0.52 * e * d) * 1.2, y + Math.sin(a) * m * (0.1 + 0.34 * e * d) - m * 0.07 * v, m * (0.09 + 0.07 * s() + 0.06 * e), a, Math.min(1, f / 2) * Math.pow(1 - v, 1.3)); } }
      if (f < 7) { const L = [1, 0.95, 0.7, 0.45, 0.28, 0.14, 0.06][f]; soft(g, x, y, m * (0.44 + f * 0.05), m * (0.4 + f * 0.04), tint, 0.85 * L); soft(g, x, y, m * [0.24, 0.27, 0.24, 0.18, 0.13, 0.1, 0.08][f], m * [0.2, 0.24, 0.21, 0.15, 0.1, 0.08, 0.06][f], CREAM, L, 0.55); }
      if (f < 5) for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU + r() * 0.22, z = i % 4 ? 0.6 : 1; needle(g, x, y, a, m * (0.05 + f * 0.11), m * (0.24 + f * 0.11 + r() * 0.24) * (0.5 + z * 0.6), (i % 4 ? 0.02 : 0.034) / (1 + f * 0.5), i % 5 === 1 ? tint : CREAM, 0.95 - f * 0.16); }
      if (f < 7) P.forEach((q) => { const c = q.map((v, i) => v * (i % 2 ? H : W)), w = m * 0.034, a = [0, 0.05, 0.2, 0.38, 0.52, 0.66, 0.78][f], b = f ? 1 : 0.85, L = [1, 1, 0.9, 0.75, 0.55, 0.36, 0.18][f]; brush(g, c, w * 1.5, tint, a, b, 9, 0.75 * L, r); brush(g, c, w * 0.9, CREAM, a, b, f < 2 ? 9 : 6, L, r); });
    }
    const s = rng(calm ? 63 : 40), kind = calm ? 'vitalite' : stat, N = calm ? 24 : 12, e = 1 - Math.pow(1 - k, 2);
    for (let i = 0; i < N; i++) { const a = calm ? s() * TAU : -Math.PI * (0.05 + s() * 0.9), v = 0.45 + s() * 0.75, q = m * (0.009 + s() * 0.012), sp = s() * 6; if (f < 1) continue; g.save(); g.translate(x + Math.cos(a) * m * 0.78 * e * v, y + Math.sin(a) * m * 0.5 * e * v + m * 0.42 * k * k); g.rotate(sp + f * 0.3); g.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(sp + f * 0.6))); g.fillStyle = rgba(calm ? [CREAM, '246,190,204', '250,224,150'][i % 3] : i % 3 ? tint : CREAM, k > 0.6 ? (1 - k) / 0.4 : 1); motif(g, kind, q); g.fill(); g.restore(); }
  }

  /* ---------- Mise en scène ---------- */
  const APP = LS.app, doc = root.document;
  if (!APP || !APP.on || !doc) return;
  const L = LS.combatLogic, T = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s), num = (s) => (LS.i18n && LS.i18n.plural ? LS.i18n.plural(s) : s);
  const still = () => { try { return !!APP.reducedMotion(); } catch (e) { return true; } }, filmOff = () => { try { return !!(LS.Prefs && LS.Prefs.get().film === 'off'); } catch (e) { return false; } };
  const resting = (p) => { try { return !!(LS.Adventure && LS.Adventure.isResting && LS.Adventure.isResting(p)); } catch (e) { return false; } };
  const pick = (...k) => { try { return LS.Film ? LS.Film.pick(...k) : null; } catch (e) { return null; } };
  const lay = (host, plate, o) => { try { return plate ? LS.Film.mount(host, Object.assign({}, plate, { loop: false, loopFrom: 0 }), o) : null; } catch (e) { return null; } };
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const PV = () => T('PV'), PEACE = 'La Brume s’endort enfin. Le ciel te remercie.';
  const barHtml = (cls) => `<div class="cb-bar ${cls || ''}" role="progressbar" aria-valuemin="0"><i class="cb-lag"></i><i class="cb-now"></i><span class="cb-ticks"></span></div>`;
  function setBar(box, hit, hp) {
    const b = box.querySelector('.cb-bar'); b.setAttribute('aria-label', T(hit.mon ? 'Vie du monstre' : 'PV du boss de la semaine')); b.setAttribute('aria-valuemax', hit.max); b.setAttribute('aria-valuenow', hp);
    b.querySelector('.cb-now').style.transform = b.querySelector('.cb-lag').style.transform = `scaleX(${hp / hit.max})`; b.classList.toggle('ticks', hit.max <= 30); b.style.setProperty('--n', hit.max); box.querySelector('.cb-hp').textContent = hp + ' / ' + hit.max + ' ' + PV();
  }
  const foeKeys = (hit) => (hit.mon ? L.huntKeys(hit.mon, hit.stat, hit.key) : { atk: ['atk/' + hit.stat, 'act/' + hit.stat], foe: ['adv/gardien'], peace: ['adv/paix'] }), peaceText = (hit) => T(hit.mon ? hit.peace : PEACE);
  const line = (hit) => { if (hit.mon) return T(hit.line); const r = hit.after / hit.max; return T(r > 0.66 ? 'Le gardien ouvre un œil.' : r > 0.33 ? 'Le gardien recule dans la brume.' : 'Le gardien bâille : il a presque sommeil.'); };

  /* Résumé court en haut de l'écran : coups rapprochés, animations réduites, scène passée avant l'impact */
  let mini = null;
  function dropMini() { if (!mini) return; clearTimeout(mini.tm); if (mini.film) mini.film.destroy(); mini.el.remove(); mini = null; }
  function showMini(hit, n, fixed) {
    dropMini(); const el = doc.createElement('div'); el.className = 'cb-mini gf' + (fixed ? ' fixed' : ''); el.setAttribute('role', 'status');
    el.innerHTML = `<div class="cb-thumb" hidden></div><div class="cb-mbody"><div class="cb-top"><b class="cb-name"></b><span class="cb-hp"></span></div>${barHtml()}<div class="cb-mrow"><b class="cb-hitn"></b><span class="cb-say"></span></div></div>`;
    el.querySelector('.cb-name').textContent = T(hit.name); el.querySelector('.cb-hitn').textContent = hit.dmg ? '−' + hit.dmg + ' ' + PV() : ''; el.querySelector('.cb-say').textContent = hit.win ? peaceText(hit) : hit.mon ? line(hit) : n > 1 ? n + ' ' + T('coups d’affilée') : T('Coup porté !');
    doc.body.appendChild(el); mini = { el, hit, film: null }; const th = el.querySelector('.cb-thumb');
    if (fixed) { const k = foeKeys(hit), p = pick(...(hit.win ? k.peace : k.foe)); mini.film = p ? lay(th, p, { still: true, onFail: () => { th.hidden = true; } }) : null; if (!mini.film && hit.mon && LS.Anime && LS.Anime.monsterCanvas) { th.hidden = false; th.appendChild(LS.Anime.monsterCanvas(hit.mon, { w: 200, h: 200, ratio: hit.after / hit.max })); } else th.hidden = !mini.film; setBar(el, hit, hit.after); }
    else { setBar(el, hit, hit.before); void el.offsetWidth; el.classList.add('hit'); setBar(el, hit, hit.after); bump(); }
    mini.tm = setTimeout(dropMini, fixed ? 6000 : 3200);
  }
  // La carte du gardien sur l'accueil réagit aussi
  function bump() { const c = doc.querySelector('.rw-boss-card'); if (!c || !c.animate || still()) return; c.animate([0, -5, 4, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 300, easing: 'steps(4, end)' }); }

  /* Encre dessinée sur un canvas déjà en place ; renvoie de quoi l'arrêter */
  function paint(cv, stat, mode, alive) {
    const W = cv.clientWidth, H = cv.clientHeight, d = Math.min(2, root.devicePixelRatio || 1), g = cv.getContext('2d'), t0 = performance.now(); let last = -1, raf = 0; if (!g || !W) return () => {}; cv.width = W * d; cv.height = H * d; g.scale(d, d);
    const step = (now) => { raf = 0; if (!alive()) return; const f = Math.floor(Math.max(0, now - t0) / 83); if (f !== last) { last = f; inkFrame(g, W, H, f, stat || 'vigueur', mode); } if (f < FRAMES) raf = root.requestAnimationFrame(step); }; step(t0); return () => { if (raf) root.cancelAnimationFrame(raf); raf = 0; };
  }
  /* Effet court sur la scène de l'écran Aujourd'hui : « Un peu », « À moitié » et coups rapprochés. false si la scène n'est pas assez visible. */
  const clean = (hit) => (hit.mon && hit.mon !== 'brume' ? 'clean' : 'full'); let small = null;
  function onStage(hit) {
    const st = doc.querySelector('.tdy-stage'); if (!st || doc.querySelector('#sheet')) return false; const r = st.getBoundingClientRect(), top = 56, seen = Math.min(r.bottom, root.innerHeight - 64) - Math.max(r.top, top); if (!r.height || seen < r.height * 0.55) return false;
    const land = () => {
    if (small) small(); const cv = doc.createElement('canvas'), n = doc.createElement('b'); let on = true, tm = 0; cv.className = 'cb-ink'; n.className = 'tdy-dmg'; n.textContent = '−' + hit.dmg; [cv, n].forEach((x) => { x.setAttribute('aria-hidden', 'true'); st.appendChild(x); });
      const stop = paint(cv, hit.stat, hit.grade < 3 ? 'lite' : clean(hit), () => on && cv.isConnected), cam = st.querySelector('.tdy-cam'); small = () => { if (!on) return; on = false; small = null; clearTimeout(tm); stop(); cv.remove(); n.remove(); }; tm = setTimeout(small, 1750);
    const live = still() || !APP.liveMonster ? null : APP.liveMonster(); if (live) live.hit(hit.grade < 2 ? 0.45 : 1); if (LS.Sfx && hit.mon) LS.Sfx.play(hit.mon + (hit.grade < 2 ? '-touche' : '-coup'));
    if (cam && cam.animate) cam.animate(live || hit.grade < 3 ? SHAKE.slice(3) : SHAKE, { duration: live || hit.grade < 3 ? 280 : 480 }); if (LS.FX && LS.FX.cue) LS.FX.cue('hit'); const say = doc.querySelector('[data-tdy-live]'); if (say) say.textContent = T(hit.name) + ' : −' + hit.dmg + ' ' + PV() + ', ' + hit.after + ' / ' + hit.max; };
    // Le geste choisi pour cet objectif entre d'abord en scène
    if (small) small(); if (still() || !(APP.heroEnter && APP.heroEnter(st, hit, land))) { if (APP.heroFlush) APP.heroFlush(); land(); } return true;
  }

  /* Scène complète */
  let open = null, wait = null; const busy = () => !!open || !!wait, tell = (on) => APP.emit('combat-scene', { open: on });
  const SHAKE = [[0, 0, 1.13, 0], [-15, 9, 1.12, -0.8], [13, -8, 1.1, 0.7], [-9, 6, 1.08, -0.4], [6, -3, 1.06, 0.2], [-3, 1, 1.03, 0], [0, 0, 1, 0]].map(([x, y, s, q]) => ({ transform: `translate(${x}px,${y}px) scale(${s}) rotate(${q}deg)`, easing: 'steps(1, end)' }));
  function scene(hit, rapid) {
    const el = doc.createElement('div'); el.className = 'cb'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', T(hit.mon ? 'Coup porté au monstre' : 'Coup porté au gardien'));
    el.innerHTML = `<div class="cb-in"><div class="cb-view"><div class="cb-cam"><div class="cb-shot" data-s="b"></div><div class="cb-shot" data-s="a"></div></div><canvas class="cb-ink" aria-hidden="true"></canvas><b class="cb-dmg" aria-hidden="true"></b></div>
      <div class="cb-hud gf"><div class="cb-top"><b class="cb-name"></b><span class="cb-hp"></span></div>${barHtml('lg')}<p class="cb-say"></p><div class="cb-foot"><span class="cb-gains"><span class="cb-gain" data-g="xp"></span><span class="cb-gain" data-g="coins"></span></span><button type="button" class="gf-btn cb-go"></button></div><p class="sr-only" aria-live="assertive" data-live></p></div></div>`;
    const $ = (s) => el.querySelector(s), A = $('[data-s="a"]'), B = $('[data-s="b"]'), cam = $('.cb-cam'), cv = $('.cb-ink'), btn = $('.cb-go'), keys = foeKeys(hit); let fa = null, fb = null, fake = false;
    $('.cb-name').textContent = T(hit.name); $('.cb-say').textContent = T(hit.text || ''); btn.textContent = T('Continuer'); setBar(el, hit, hit.before);
    const mine = () => !!open && open.el === el, own = hit.scene && LS.Scenes ? LS.Scenes.plan(hit.scene, LS.Film.genre()) : null, atk = rapid || !hit.dmg ? null : own && hit.mon !== 'brume' ? { src: own.src, poster: own.still, first: own.still, loop: false } : pick(...keys.atk), tl = L.timeline(atk, hit.win);
    let stopInk = () => {}; const ink = (mode) => { stopInk(); stopInk = paint(cv, hit.stat, mode, mine); };
    // Pas de plan du gardien : la Brume dessinée par code prend sa place
    const drawn = () => { if (fake || !LS.Anime || !LS.Anime.brume) return; fake = true; if (hit.mon && LS.Anime.monsterCanvas) { const c = LS.Anime.monsterCanvas(hit.mon, { ratio: hit.after / hit.max, asleep: hit.win }); c.className = 'cb-fake'; B.appendChild(c); return; } const c = doc.createElement('canvas'), W = 640, H = 480, g = c.getContext('2d'), r = hit.win ? 0 : hit.after / hit.max; c.className = 'cb-fake'; c.width = W; c.height = H; B.appendChild(c); const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#6f7fa8'); s.addColorStop(1, '#e8c9a4'); g.fillStyle = s; g.fillRect(0, 0, W, H); g.fillStyle = '#58734f'; g.beginPath(); g.ellipse(W / 2, H * 1.12, W * 0.8, H * 0.42, 0, 0, TAU); g.fill(); LS.Anime.brume(g, W / 2, H * 0.84, H * (0.6 + 0.3 * r), 1, 0.3 + 0.7 * r); };
    const layB = () => { if (fb) return; const p = pick(...(hit.win ? keys.peace : keys.foe)), from = hit.win || !p ? 0 : (p.hit && p.hit[0]) || 0; fb = lay(B, from ? Object.assign({}, p, { first: '' }) : p, { onFail: () => { fb = null; if (mine()) drawn(); } }); if (fb && fb.node) { const v = fb.node; v.preload = 'auto'; if (from && v.tagName === 'VIDEO') v.addEventListener('loadedmetadata', () => { v.currentTime = from; }, { once: true }); } }; // le monstre est déjà là : on saute son entrée
    const toB = () => { layB(); B.hidden = false; A.hidden = true; if (fa) { fa.destroy(); fa = null; } if (!fb) drawn(); };
    const strike = (say) => { // vrais points de vie, gains réels, annonce vocale
      if (hit.dmg) $('.cb-dmg').textContent = '−' + hit.dmg; el.classList.add('hit'); setBar(el, hit, hit.after); $('.cb-say').textContent = say;
      $('[data-live]').textContent = T(hit.name) + (hit.dmg ? ' : −' + hit.dmg + ' ' + PV() : '') + ', ' + hit.after + ' / ' + hit.max + ' ' + PV() + '. ' + say;
      const v = $('.cb-view').getBoundingClientRect(), from = { x: v.left + v.width / 2, y: v.top + v.height * 0.36 };
      [['xp', hit.xp, T(APP.word ? APP.word('xp', 'XP') : 'XP')], ['coins', hit.coins, num(hit.coins + ' ' + T('pièce(s)')).replace(/^\S+\s/, '')]].forEach(([k, n, w]) => { const c = $(`[data-g="${k}"]`); if (!(n > 0)) return; c.textContent = '+' + n + ' ' + w; c.classList.add('on'); if (LS.FX && LS.FX.gains) LS.FX.gains(from, c, k, k === 'xp' ? 5 : 4); });
    };
    const cue = (k) => { if (LS.FX && LS.FX.cue) LS.FX.cue(k); };
    const o = {
      now: () => Date.now(), later: (f, ms) => setTimeout(f, ms), clear: (t) => clearTimeout(t), win: hit.win, one: tl.one, at: L.impactOf(atk), lead: tl.lead, hold: tl.hold,
      impact() { if (!o.one) toB(); strike(line(hit)); ink(o.one ? 'lite' : clean(hit)); cue('hit'); if (cam.animate) cam.animate(SHAKE, { duration: 580 }); },
      peace(done) { toB(); if (LS.Sfx && hit.mon) LS.Sfx.play(hit.mon + '-paix'); if (done) $('.cb-say').textContent = $('[data-live]').textContent = peaceText(hit); else strike(peaceText(hit)); ink('peace'); cue('chest'); if (cam.animate) cam.animate([{ transform: 'scale(1.09)' }, { transform: 'scale(1)' }], { duration: 2600, easing: 'cubic-bezier(.2,.7,.2,1)' }); },
      close(seen) {
        if (!mine()) return; const p = open; open = null; doc.removeEventListener('keydown', key, true); stopInk(); if (fa) fa.destroy(); if (fb) fb.destroy(); if (LS.FX && LS.FX.clearGains) LS.FX.clearGains();
        const b = p.back && p.back.isConnected ? p.back : p.k ? Array.from(doc.querySelectorAll('[data-k]')).find((x) => x.dataset.k === p.k) : null; if (b && (el.contains(doc.activeElement) || doc.activeElement === doc.body)) b.focus({ preventScroll: true });
        el.classList.add('out'); setTimeout(() => el.remove(), 220); // reste touchable pendant le fondu : un double toucher ne décoche rien dessous
        tell(false); if (p.next) setTimeout(() => { if (open) return; const n = p.next; if (!n.mon || n.win) { scene(n, true); return; } if (hit.mon && hit.win) victory(); present(n); }, 240); else if (hit.mon && hit.win) setTimeout(victory, 230); else if (!seen && !(hit.mon && onStage(hit))) showMini(hit, 1);
      }
    }, seq = L.sequence(o);
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); seq.skip(); } else if (e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); btn.focus({ preventScroll: true }); } };
    dropMini(); if (APP.heroFlush) APP.heroFlush(); if (small) small(); doc.body.appendChild(el); open = { el, seq, hit, back: doc.activeElement, k: (doc.activeElement && doc.activeElement.dataset && doc.activeElement.dataset.k) || null, next: null }; doc.addEventListener('keydown', key, true); el.addEventListener('click', () => seq.tap()); tell(true);
    B.hidden = !!atk; if (!tl.one) layB(); // un plan avec impact se suffit : le second n'est chargé que pour la victoire ou en secours
    if (atk) {
      fa = lay(A, atk, { onFail: () => { fa = null; if (seq.phase() === 'attack') seq.cut(); else if (seq.phase() === 'impact') toB(); }, onEnd: () => seq.over() }); const v = fa && fa.node;
      if (v && !tl.one) v.addEventListener('loadedmetadata', () => { v.playbackRate = Math.min(1.7, Math.max(1, v.duration / 2.6)); });
      if (v && tl.one) { const watch = () => { if (!mine() || seq.phase() !== 'attack') return; seq.time(v.currentTime); root.requestAnimationFrame(watch); }; root.requestAnimationFrame(watch); }
    }
    btn.focus({ preventScroll: true }); setTimeout(() => { if (!mine()) return; const a = doc.activeElement; if (a && a !== doc.body && a !== btn) { open.back = a; open.k = a.dataset ? a.dataset.k : null; } btn.focus({ preventScroll: true }); }, 0); // la liste se redessine et reprend le focus
    seq.start(); if (atk && !fa) seq.cut();
  }

  /* ---------- Branchement : film-moments.js appelle hit() pour chaque objectif coché ---------- */
  let gain = null, fresh = null, lastHit = -Infinity, run = 0; const peace = new Set();
  const add = (k, n) => { if (!(n > 0)) return; if (!gain) { gain = { xp: 0, coins: 0 }; setTimeout(() => { gain = null; }, 0); } gain[k] += n; };
  const bossNow = (prof) => { try { const s = APP.rewards && APP.rewards.state ? APP.rewards.state(prof) : null; return s && s.boss ? s.boss : null; } catch (e) { return null; } };
  function play(hit, prof) {
    const now = Date.now(), since = now - lastHit, mode = L.decide({ dmg: hit.dmg, win: hit.win, resting: resting(prof), still: still() || filmOff(), since, busy: !!open });
    if (mode === 'calm') return false; if (hit.win) peace.add(prof.id + '|' + hit.week); run = L.combo(run, since); lastHit = now;
    if (mode === 'mini' && APP.popMoment && APP.popMoment(Object.assign({}, hit, { mon: '' }))) return true; if (mode === 'still' || mode === 'mini') showMini(hit, run, mode === 'still'); else if (open) open.next = hit; else scene(hit, since < L.NEAR_MS); return true;
  }
  /* ---------- La chasse : hunt-hit, hunt-win, hunt-start (quest-app.js) ---------- */
  const hunting = (p) => plain(p) && plain(p.game) && plain(p.game.hunt) && plain(p.game.hunt.cur), monster = (id) => { const M = LS.Quest && LS.Quest.MONSTERS; return M && Object.prototype.hasOwnProperty.call(M, id) ? M[id] : null; };
  let won = null, sheetFor = null;
  let pend = 0; const present = (h) => { if (!onStage(h) && !(APP.popMoment && APP.popMoment(h))) showMini(h, 1); };
  function huntStrike(d) {
    const prof = d && d.prof; if (!prof || prof !== APP.active()) return; const h = L.huntHit(d, monster(d.mon)), now = Date.now(), since = now - lastHit, st = h.stat;
    const mode = L.decideHunt({ resting: resting(prof), still: still() || filmOff(), dmg: h.dmg, win: h.win, grade: h.grade, since, busy: busy() });
    h.scene = APP.sceneOf ? APP.sceneOf(h) : ''; if (mode === 'calm') { if (APP.popMoment && !(h.grade === 3 && resting(prof))) APP.popMoment(h); return; } // en Repos, « Fait » a déjà sa carte (film-moments.js)
    h.text = h.n > 1 ? num(h.n + ' ' + T('geste(s) d’un coup.')) : APP.filmText ? APP.filmText(st) : ''; if (mode !== 'stage' || h.grade === 3) { run = L.combo(run, since); lastHit = now; }
    if (mode === 'sheet') return; // la feuille s'ouvre avec hunt-win
    if (mode === 'still') { showMini(h, run, true); return; }
    // Chaque objectif a son animation : sur la scène si elle est visible, sinon dans une petite carte
    if (!h.win) {
      const pg = doc.querySelector('.tdy'), old = pg && pg.dataset && pg.dataset.mon && pg.dataset.mon !== h.mon; // nouveau monstre : la page va être refaite, le geste attend la nouvelle scène
      if (open) open.next = h; else if (old) { pend++; setTimeout(() => { pend--; if (open) open.next = h; else present(h); }, 60); } else present(h); return;
    }
    const near = since < L.NEAR_MS; if (open) { open.next = h; return; } if (wait) clearTimeout(wait.tm); dropMini();
    wait = { win: h.win, tm: setTimeout(() => { wait = null; scene(h, near); }, L.HIT_DELAY) };
  }
  const yrs = (x) => (APP.f1 ? APP.f1(x) : String(Math.round(x * 10) / 10));
  // Avant → après : l'estimation sans changement, puis au rythme réel (ou plan tenu tant que les données manquent)
  function gainHtml() {
    let p = null; try { p = APP.quest.projection(); } catch (e) { p = null; } const h = p && p.hale; if (!h || !isFinite(h.now)) return ''; const real = p.enough && isFinite(h.pace) && h.pace != null, to = real ? h.pace : h.kept; if (!(to - h.now >= 0.05)) return '';
    return `<div class="vic-proj"><p class="label">${esc(T('Années en bonne santé (estimation)'))}</p><p class="vic-row" data-notr><span><b>${esc(yrs(h.now))}</b> ${esc(T('ans'))}<small>${esc(T('Sans changement'))}</small></span><i aria-hidden="true">→</i><span><b>${esc(yrs(to))}</b> ${esc(T('ans'))}<small>${esc(T(real ? 'À ton rythme actuel' : 'Si tu gardes ces habitudes'))}</small></span></p>${p.average ? `<p class="xs muted">${esc(T('à partir de valeurs moyennes'))}</p>` : ''}</div>`;
  }
  // LA feuille de victoire : une seule par victoire, après la scène
  function victory() {
    const w = won; if (!w || sheetFor === w || !APP.sheet) return; sheetFor = w; won = null; dropMini(); const m = monster(w.mon) || {}, x = m.text || {}, name = T(m.name || ''), next = monster(w.next && w.next.mon ? w.next.mon : w.next), coins = +w.coins || 0;
    const back = APP.sheet(T('Monstre apaisé'), `<div class="vic"><div class="vic-pic"></div><h3 data-notr>${esc(name)}</h3><p>${esc(T(x.win || 'Il s’endort enfin, apaisé.'))}</p>
      <ul class="vic-got" data-notr>${w.badge ? `<li>${APP.icon('check')}<span>${esc(T('Badge'))} · ${esc(T(x.badge || m.name || ''))}</span></li>` : ''}${coins > 0 ? `<li>${APP.icon('plus')}<span>${esc(num(coins + ' ' + T('pièce(s)')))}</span></li>` : ''}</ul>${gainHtml()}
      <button type="button" class="gf-btn vic-next">${esc(T('Monstre suivant'))}</button>${next ? `<p class="xs muted vic-who" data-notr>${esc(T('Prochaine rencontre'))} : ${esc(T(next.name))}</p>` : ''}</div>`);
    const pic = back.querySelector('.vic-pic'), pl = pick(...L.huntKeys(w.mon, '', '').peace), film = pl ? lay(pic, pl, { still: true }) : null; if (!film && LS.Anime && LS.Anime.monsterCanvas) pic.appendChild(LS.Anime.monsterCanvas(w.mon, { asleep: true }));
    const go = back.querySelector('.vic-next'); go.addEventListener('click', () => { if (go.disabled) return; go.disabled = true; shield(450); APP.closeSheet(); advance(); }); go.focus({ preventScroll: true });
  }
  // Le second toucher d'un double toucher ne doit rien activer sous la feuille qui vient de se fermer
  function shield(ms) { const f = (e) => { e.preventDefault(); e.stopPropagation(); }; doc.addEventListener('click', f, true); setTimeout(() => doc.removeEventListener('click', f, true), ms); }
  function advance() { won = null; if (root.scrollTo) root.scrollTo(0, 0); try { APP.quest.advance(); } catch (e) { console.error('chasse', e); } }
  APP.on('hunt-hit', huntStrike);
  APP.on('hunt-win', (d) => {
    if (!d || !d.mon || (d.prof && d.prof !== APP.active())) return; won = d; if (LS.Film && LS.Film.preload) LS.Film.preload('mon/' + d.mon + '/defaite');
    setTimeout(() => { if (won !== d || busy()) return; if (!resting(APP.active())) victory(); }, 0); // sinon la feuille attend la fin de la scène
  });

  /* Rencontre : film complet une seule fois par monstre, passable. Sans film, rien : le portrait de l'accueil suffit. */
  const unseen = (prof, id) => !(Array.isArray(prof.game.met) && prof.game.met.includes(id)) && !!pick('mon/' + id + '/rencontre');
  function meet(prof, id, tries) {
    if (!hunting(prof) || prof !== APP.active() || prof.game.hunt.cur.mon !== id || resting(prof) || still() || filmOff()) return; const m = monster(id), p = m && pick('mon/' + id + '/rencontre'); if (!p) return;
    const met = Array.isArray(prof.game.met) ? prof.game.met : (prof.game.met = []); if (met.includes(id)) return;
    if (busy() || pend || small || (APP.momentOn && APP.momentOn()) || doc.querySelector('#sheet, .fm')) { // l'animation du geste finit d'abord
      const n = tries || 0; if (n < 60) setTimeout(() => meet(prof, id, n + 1), 500); return; }
    met.push(id); try { APP.store.save(); } catch (e) { /* gardé en mémoire */ }
    const el = doc.createElement('div'); el.className = 'cb cb-meet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', T('Rencontre'));
    el.innerHTML = '<div class="cb-in"><div class="cb-view"></div><div class="cb-hud gf"><b class="cb-name"></b><p class="cb-say"></p><div class="cb-foot"><span></span><button type="button" class="gf-btn cb-go"></button></div></div></div>'; el.querySelector('.cb-name').textContent = T(m.name); el.querySelector('.cb-say').textContent = T((m.text && m.text.meet) || ''); const btn = el.querySelector('.cb-go'), back = doc.activeElement, t0 = Date.now(); btn.textContent = T('Continuer');
    let film = null, tm = 0; const close = () => { if (!open || open.el !== el) return; const n = open.next; open = null; if (n) setTimeout(() => { if (open) open.next = n; else present(n); }, 240); clearTimeout(tm); doc.removeEventListener('keydown', key, true); if (film) film.destroy(); const b = back && back.isConnected && back !== doc.body ? back : doc.getElementById('view'); if (b && (el.contains(doc.activeElement) || doc.activeElement === doc.body)) b.focus({ preventScroll: true }); el.classList.add('out'); setTimeout(() => el.remove(), 220); tell(false); };
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } else if (e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); btn.focus({ preventScroll: true }); } };
    dropMini(); doc.body.appendChild(el); open = { el, hit: null, next: null, seq: { phase: () => 'meet' } }; doc.addEventListener('keydown', key, true); el.addEventListener('click', () => { if (Date.now() - t0 >= L.GUARD_MS) close(); }); tell(true);
    film = lay(el.querySelector('.cb-view'), p, { onFail: () => { film = null; close(); }, onEnd: () => { clearTimeout(tm); tm = setTimeout(close, 1200); } }); if (!film) { close(); return; } tm = setTimeout(close, 14000); btn.focus({ preventScroll: true });
  }
  APP.on('hunt-start', (d) => { if (!d || !d.mon) return; won = null; const p = d.prof || APP.active(); setTimeout(() => meet(p, d.mon), 60); });

  function hit(d, info) {
    if (hunting(d && d.prof)) return !resting(d.prof); // le coup arrive par hunt-hit ; en Repos, le moment calme habituel
    const prof = d && d.prof, boss = prof && bossNow(prof); if (!boss) return false;
    const won = !!(fresh && fresh.id === prof.id && fresh.week === boss.week), count = LS.Rewards && LS.Rewards.weekDoneActions, i = info || {}; if (won) fresh = null;
    return play(Object.assign(L.damage(prof, d.id, d.day || APP.todayKey(), boss, won, count), { name: boss.name, week: boss.week, win: won && !peace.has(prof.id + '|' + boss.week), stat: L.normStat(i.stat), scene: i.scene || '', key: i.key || '', text: i.text || '', xp: gain ? gain.xp : 0, coins: gain ? gain.coins : 0 }), prof);
  }
  APP.on('xp', (d) => add('xp', d && d.n));
  APP.on('rewards', (d) => {
    if (!d) return; if (d.kind === 'earn') add('coins', d.coins);
    if (d.kind === 'revert' && mini && mini.hit.mon) dropMini(); else if (d.kind === 'revert' && mini && !mini.hit.win) { run = Math.max(0, run - 1); const b = bossNow(d.prof); if (b && b.max) setBar(mini.el, { max: b.max }, b.hp); }
    if (d.kind !== 'boss' || !d.prof || hunting(d.prof)) return;
    add('coins', d.reward && d.reward.coins); const f = (fresh = { id: d.prof.id, week: d.week }), g = Object.assign({}, gain);
    setTimeout(() => { // victoire venue d'ailleurs que d'un objectif coché
      if (fresh !== f) return; fresh = null; const b = bossNow(d.prof); if (!b || peace.has(f.id + '|' + f.week)) return;
      play({ before: 0, after: 0, max: b.max || 1, dmg: 0, name: b.name, week: f.week, win: true, stat: '', text: '', xp: g.xp || 0, coins: g.coins || 0 }, d.prof);
    }, 0);
  });

  /* ---------- Film et choix : arrêt sur image, puis plan de fin ---------- */
  // Le plan joue un instant puis se fige ; la caméra (CSS) continue d'avancer doucement. Renvoie de quoi le relancer.
  function hold(host, ms) {
    const v = host && host.querySelector('video.film-plate'); if (!v || still()) return () => {}; let on = true, t = 0;
    const stop = () => { if (on) { v.pause(); host.classList.add('cb-hold'); } }, start = () => { if (!on) return; if (host.classList.contains('cb-hold')) v.pause(); else if (!t) t = setTimeout(stop, ms || 1600); };
    v.addEventListener('playing', start); if (!v.paused && v.readyState > 2) start();
    return () => { if (!on) return; on = false; clearTimeout(t); v.removeEventListener('playing', start); host.classList.remove('cb-hold'); if (v.isConnected) { const p = v.play(); if (p && p.catch) p.catch(() => {}); } };
  }
  // Pose un plan par-dessus celui du décor ; l'ancien reste visible jusqu'à la première image. Sans plan : false, rien ne change.
  function swap(host, ...keys) {
    const p = host && keys.length ? pick(...keys) : null; if (!p) return false; const old = Array.from(host.querySelectorAll('.film-plate')), film = lay(host, p, { still: still() }); if (!film) return false;
    film.node.addEventListener(film.node.tagName === 'VIDEO' ? 'loadeddata' : 'load', () => old.forEach((n) => { if (n.pause) n.pause(); n.remove(); }), { once: true }); return true;
  }
  const fin = (host, result) => { const k = L.finKey(result); return !!k && swap(host, k); }, chest = (host, rarity) => { if (LS.Sfx) LS.Sfx.play('coffre-' + (rarity === 'epique' ? 'rare' : rarity)); return swap(host, ...L.chestKeys(rarity)); };

  /* ---------- Humeur de l'accueil et carrure ---------- */
  function mood(st) {
    const p = APP.active && APP.active(); if (!p || !st) return ''; const R = LS.Rewards, fz = (p.game && p.game.wallet && p.game.wallet.frozenDays) || {};
    let idle = 0; try { idle = R && R.isDayActive ? L.idleDays((k) => !!fz[k] || !!R.isDayActive(p, k), new Date()) : 0; } catch (e) { idle = 0; }
    return L.moodKey({ done: +st.done || 0, total: +st.total || 0, resting: resting(p), idle });
  }
  const tier = (prof) => { try { return L.bodyTier(LS.Adventure.lookOf(prof).muscle); } catch (e) { return 1; } };
  const seen = new Map(); // palier le plus haut vu pendant la session : on ne fête qu'une vraie montée
  APP.on('habit-done', (d) => {
    const p = d && d.prof; if (!p || !p.id) return; const now = tier(p), was = seen.has(p.id) ? seen.get(p.id) : tier(L.without(p, d.id, d.day || APP.todayKey())); seen.set(p.id, Math.max(was, now)); const pl = now > was ? pick('corps/' + now) : null; if (!pl) return;
    let n = 0; const go = () => { if (open) { if (n++ < 40) setTimeout(go, 500); return; } if (APP.filmMoment && APP.active() === p) APP.filmMoment(pl, T('Ton corps change : la route se voit sur toi.')); }; setTimeout(go, 600);
  });
  // Prépare d'avance les films des objectifs restants (puis ceux du dé sur l'écran Quêtes), une fois l'écran posé
  let prep = 0; APP.on('render', (d) => {
    clearTimeout(prep); if (!LS.Film || !LS.Film.preload || !d || !d.prof) return; prep = setTimeout(() => {
      const F = LS.Film; if (hunting(d.prof)) {
        const c = d.prof.game.hunt.cur; if (d.route === 'now') setTimeout(() => meet(d.prof, c.mon), 0); let it = []; try { it = APP.quest.today().main.filter((x) => x.grade !== 3 && !x.done); } catch (e) { it = []; }
        if (d.route === 'now') { const k = L.huntKeys(c.mon, '', ''); F.preload(...k.foe.slice(0, 1), ...k.peace.slice(0, 1), ...new Set(it.map((x) => { const q = L.huntKeys(c.mon, L.normStat(x.stat), x.key).atk; return q.find((y) => pick(y)) || ''; }))); return; }
      }
      let left = []; try { left = (APP.todayItems ? APP.todayItems(d.prof) : []).filter((x) => !x.done).map((x) => 'atk/' + L.normStat(LS.habitsLogic.statOf(x))); } catch (e) { left = []; }
      if (d.route === 'now') F.preload(...new Set(left)); else if (d.route === 'quests') F.preload('fin/reussite', 'fin/echec', 'fin/critique', 'fin/maladresse', ...new Set(left));
    }, 900);
  });
  APP.combat = { hit, hold, fin, chest, mood, tier, advance, meet, resting, busy, stats: () => ({ open: !!open, phase: open ? open.seq.phase() : '', mini: !!mini, run }) };
})(typeof window !== 'undefined' ? window : globalThis);
