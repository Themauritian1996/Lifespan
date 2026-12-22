/* Lifespan — les Saisons : un chapitre et un trésor par mois, calendrier perpétuel (docs/CONTRATS-CAMP.md, tâche R).
   Données : prof.game.season = { v:1, got:{ '0'..'11': 'AAAA-MM-JJ' }, peak:{ 'AAAA-MM': jours }, catch:{ m, from } | null }.
   Les jours comptent à partir des coches réelles (LS.Rewards.isDayActive). Jamais d'XP, jamais de recul. */
(function (root) {
  const LS = (root.LS = root.LS || {}), APP = (LS.app = LS.app || {});
  const TAU = Math.PI * 2, TIERS = [3, 6, 10, 14, 18], CATCH = 24, KEEP = 24;
  const plain = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
  const isDay = (k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && !isNaN(Date.parse(k));
  const dk = (d) => { const x = new Date(d == null ? Date.now() : d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const T = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);

  const CHAPTERS = [
    { title: 'Les lanternes de givre', text: 'Le vallon dort sous le givre. Chaque jour tenu rallume une petite lanterne sur le chemin.', treasure: 'Lanterne de givre' },
    { title: 'Le secret sous la neige', text: 'Sous la neige, quelque chose tinte doucement. Il faut revenir souvent pour le trouver.', treasure: 'Clochette perce-neige' },
    { title: 'Le grand dégel', text: 'Les ruisseaux reprennent la parole et le vent cherche à jouer.', treasure: 'Moulinet du dégel' },
    { title: 'Les pluies douces', text: 'La pluie tombe sans se presser. Le potager boit, et toi aussi tu prends ton temps.', treasure: 'Arrosoir de cuivre' },
    { title: 'La fête des fleurs', text: 'Tout le vallon fleurit à la fois. On tresse une arche pour fêter les retours.', treasure: 'Arche fleurie' },
    { title: 'Les longs soirs', text: 'La lumière traîne jusqu’à tard. Les lucioles se donnent rendez-vous au bord de l’eau.', treasure: 'Fontaine aux lucioles' },
    { title: 'Le vent des cerfs-volants', text: 'Un vent chaud monte des collines. Il porte tout ce qu’on ose lancer.', treasure: 'Cerf-volant rouge' },
    { title: 'La pluie d’étoiles', text: 'Les nuits d’été laissent tomber des étoiles. Une jarre en garde quelques-unes.', treasure: 'Jarre d’étoiles' },
    { title: 'La rentrée des graines', text: 'On range les graines pour l’an prochain. Un gardien de paille veille en souriant.', treasure: 'Épouvantail souriant' },
    { title: 'La veillée des citrouilles', text: 'Les feuilles roussissent, les fenêtres se réchauffent et les citrouilles sourient.', treasure: 'Citrouille-lanterne' },
    { title: 'La cloche des brumes', text: 'La brume avale le chemin. Une cloche claire aide à ne pas se perdre.', treasure: 'Cloche des brumes' },
    { title: 'La plus longue nuit', text: 'La nuit est longue, mais le hameau reste éveillé autour d’un arbre illuminé.', treasure: 'Sapin illuminé' }
  ];

  /* ---------- Logique pure ---------- */
  // Jours réellement actifs (jusqu'à aujourd'hui), triés.
  function activeDays(prof, now) {
    const p = plain(prof) ? prof : {}, today = dk(now), keys = new Set(), R = LS.Rewards;
    if (!R || !R.isDayActive) return [];
    const take = (o) => { if (plain(o)) Object.keys(o).forEach((k) => keys.add(k)); };
    take(p.checkins); take(plain(p.game) ? p.game.days : null);
    (Array.isArray(p.quests) ? p.quests : []).forEach((q) => take(plain(q) ? q.log : null));
    return Array.from(keys).filter((k) => isDay(k) && k <= today && R.isDayActive(p, k)).sort();
  }
  function clean(prof) {
    const g = plain(prof.game) ? prof.game : (prof.game = {}), s = plain(g.season) ? g.season : {};
    const got = {}, peak = {};
    if (plain(s.got)) for (let m = 0; m < 12; m++) if (isDay(s.got[m])) got[m] = s.got[m];
    if (plain(s.peak)) Object.keys(s.peak).filter((k) => /^\d{4}-\d{2}$/.test(k)).sort().slice(-KEEP).forEach((k) => { const n = Math.floor(+s.peak[k]); if (n > 0) peak[k] = Math.min(31, n); });
    const c = plain(s.catch) && Number.isInteger(s.catch.m) && s.catch.m >= 0 && s.catch.m < 12 && isDay(s.catch.from) && !got[s.catch.m] ? { m: s.catch.m, from: s.catch.from } : null;
    return (g.season = { v: 1, got, peak, catch: c });
  }
  // Met la collection à jour ; chaque trésor n'est donné qu'une fois.
  function sync(prof, now) {
    const s = clean(prof), days = activeDays(prof, now), today = dk(now), ym = today.slice(0, 7), m = +today.slice(5, 7) - 1, fresh = [];
    const per = {};
    days.forEach((k) => { const key = k.slice(0, 7); (per[key] = per[key] || []).push(k); });
    const give = (i, day) => { if (!s.got[i]) { s.got[i] = day; fresh.push(i); } };
    Object.keys(per).forEach((key) => { if (per[key].length >= TIERS[4]) give(+key.slice(5) - 1, per[key][TIERS[4] - 1]); });
    const n = Math.max((per[ym] || []).length, s.peak[ym] || 0);
    if (n) s.peak[ym] = n;
    Object.keys(s.peak).sort().slice(0, -KEEP).forEach((k) => delete s.peak[k]);
    if (n >= TIERS[4]) give(m, today);
    let caught = 0;
    if (s.catch) {
      if (s.catch.from > today) s.catch.from = today; // horloge reculée : le rattrapage repart d'aujourd'hui
      caught = days.filter((k) => k >= s.catch.from).length;
      if (caught >= CATCH) give(s.catch.m, today);
      if (s.got[s.catch.m]) s.catch = null;
    }
    return { month: m, count: n, tier: TIERS.filter((t) => n >= t).length, next: TIERS.find((t) => n < t) || null, got: Object.assign({}, s.got), catch: s.catch ? { m: s.catch.m, from: s.catch.from, count: Math.min(CATCH, caught), need: CATCH } : null, fresh };
  }
  // Rattrapage : n'importe quel chapitre manqué, un à la fois, hors de son mois.
  function startCatch(prof, m, now) {
    const st = sync(prof, now);
    if (!Number.isInteger(m) || m < 0 || m > 11 || m === st.month || st.got[m]) return false;
    prof.game.season.catch = { m, from: dk(now) };
    return true;
  }

  /* ---------- Les douze trésors, dessinés (base au point (x, y), hauteur ≈ s) ---------- */
  function art(g, m, x, y, s, t, lit) {
    const A = LS.Anime; if (!A) return;
    const F = (c, fn) => { g.beginPath(); fn(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#4a3337'; g.lineWidth = Math.max(0.8, s * 0.035); g.stroke(); g.fillStyle = c; g.fill(); };
    const rr = (c, a, b, w, h, r) => F(c, () => g.roundRect(a * s, b * s, w * s, h * s, (r || 0.02) * s));
    const el = (c, a, b, rx, ry) => F(c, () => g.ellipse(a * s, b * s, rx * s, (ry || rx) * s, 0, 0, TAU));
    const pg = (c, p) => F(c, () => { p.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](v[0] * s, v[1] * s)); g.closePath(); });
    const ln = (c, w, p) => { g.strokeStyle = c; g.lineWidth = w * s; g.lineCap = 'round'; g.beginPath(); p.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](v[0] * s, v[1] * s)); g.stroke(); };
    const gl = (a, b, r, c, al) => A.glow(g, a * s, b * s, r * s, c, al);
    const sway = Math.sin((t || 0) * 1.8 + m);
    g.save(); g.translate(x, y);
    g.fillStyle = 'rgba(30,45,55,0.22)'; g.beginPath(); g.ellipse(0, 0, s * 0.34, s * 0.06, 0, 0, TAU); g.fill();
    if (m === 0) { ln('#6d4a3b', 0.06, [[-0.18, 0], [-0.18, -0.92], [0.12, -0.92]]); gl(0.12, -0.62, 0.6, '#bfe8ff', lit ? 0.8 : 0.4); ln('#6d4a3b', 0.02, [[0.12, -0.92], [0.12, -0.82]]); pg('#dff4ff', [[0.12, -0.84], [0.3, -0.64], [0.12, -0.4], [-0.06, -0.64]]); ln('#8cc7e8', 0.025, [[0.12, -0.8], [0.12, -0.44]]); ln('#8cc7e8', 0.025, [[-0.02, -0.64], [0.26, -0.64]]); }
    else if (m === 1) { ln('#4f8a5a', 0.05, [[0, 0], [-0.04, -0.6], [0.02, -0.82], [0.2, -0.86]]); el('#8cc466', -0.16, -0.16, 0.16, 0.06); el('#8cc466', 0.15, -0.1, 0.15, 0.05); g.save(); g.translate(0.2 * s, -0.84 * s); g.rotate(sway * 0.12); F('#fdfdf6', () => { g.moveTo(-0.04 * s, 0); g.quadraticCurveTo(-0.24 * s, 0.1 * s, -0.22 * s, 0.36 * s); g.quadraticCurveTo(-0.1 * s, 0.26 * s, 0, 0.36 * s); g.quadraticCurveTo(0.1 * s, 0.26 * s, 0.22 * s, 0.36 * s); g.quadraticCurveTo(0.24 * s, 0.1 * s, 0.04 * s, 0); g.closePath(); }); el('#f6cc58', 0, 0.37, 0.05); g.restore(); }
    else if (m === 2) { ln('#8d6245', 0.06, [[0, 0], [0, -0.66]]); g.save(); g.translate(0, -0.68 * s); g.rotate((t || 0) * 1.6 + 0.3); ['#e2573f', '#f6cc58', '#6fb7c9', '#8cc466'].forEach((c) => { g.rotate(TAU / 4); F(c, () => { g.moveTo(0, 0); g.lineTo(0.34 * s, 0); g.quadraticCurveTo(0.3 * s, 0.26 * s, 0.04 * s, 0.12 * s); g.closePath(); }); }); el('#fff3d6', 0, 0, 0.055); g.restore(); }
    else if (m === 3) { rr('#c97b4d', -0.24, -0.46, 0.44, 0.46, 0.08); g.strokeStyle = '#a85d35'; g.lineWidth = s * 0.07; g.beginPath(); g.arc(-0.02 * s, -0.48 * s, 0.17 * s, Math.PI, 0); g.stroke(); pg('#d99063', [[0.18, -0.2], [0.46, -0.52], [0.52, -0.46], [0.2, -0.08]]); el('#e8ae84', 0.5, -0.5, 0.06, 0.09); rr('#f2cda8', -0.19, -0.36, 0.34, 0.06); for (let i = 0; i < 3; i++) { const u = ((t || 0) * 0.9 + i / 3) % 1; el('#9fd8ee', 0.56 + i * 0.03, -0.46 + u * 0.4, 0.02, 0.035); } }
    else if (m === 4) { ln('#8d6245', 0.06, [[-0.36, 0], [-0.36, -0.55]]); ln('#8d6245', 0.06, [[0.36, 0], [0.36, -0.55]]); g.strokeStyle = '#4f8a5a'; g.lineWidth = s * 0.09; g.beginPath(); g.arc(0, -0.55 * s, 0.36 * s, Math.PI, 0); g.stroke(); for (let i = 0; i <= 8; i++) { const a = Math.PI + (i / 8) * Math.PI; el(['#ffd2df', '#ffffff', '#f6a5b9', '#ffe07a'][i % 4], Math.cos(a) * 0.36, -0.55 + Math.sin(a) * 0.36, 0.075); el('#f3a64a', Math.cos(a) * 0.36, -0.55 + Math.sin(a) * 0.36, 0.025); } [-0.36, 0.36].forEach((a) => { el('#f6a5b9', a, -0.26, 0.055); el('#ffffff', a + 0.02, -0.09, 0.05); }); }
    else if (m === 5) { el('#b9b6ac', 0, -0.12, 0.42, 0.15); el('#8fd0e6', 0, -0.16, 0.33, 0.09); rr('#cfccc2', -0.06, -0.56, 0.12, 0.42, 0.04); el('#cfccc2', 0, -0.56, 0.17, 0.06); el('#9fdcee', 0, -0.59, 0.11, 0.03); for (let i = 0; i < 5; i++) { const a = (t || 0) * 0.7 + i * 1.3, px = Math.cos(a) * (0.24 + (i % 3) * 0.08), py = -0.55 - Math.sin(a * 1.4) * 0.16 - (i % 2) * 0.16; gl(px, py, 0.12, '#e6ff8a', lit ? 0.95 : 0.55); el('#f7ffc4', px, py, 0.016); } }
    else if (m === 6) { ln('#6d4a3b', 0.04, [[-0.28, 0], [-0.28, -0.12]]); g.strokeStyle = '#8a7468'; g.lineWidth = s * 0.012; g.beginPath(); g.moveTo(-0.28 * s, -0.1 * s); g.quadraticCurveTo(0.05 * s, -0.25 * s, (0.14 + sway * 0.03) * s, -0.66 * s); g.stroke(); g.save(); g.translate((0.14 + sway * 0.03) * s, -0.72 * s); g.rotate(0.35 + sway * 0.1); pg('#e2573f', [[0, -0.3], [0.22, -0.02], [0, 0.24], [-0.22, -0.02]]); pg('#f28a5c', [[0, -0.3], [0.22, -0.02], [0, -0.02]]); ln('#8a2f2a', 0.018, [[0, -0.3], [0, 0.24]]); ln('#8a2f2a', 0.018, [[-0.22, -0.02], [0.22, -0.02]]); for (let i = 1; i < 4; i++) el(['#f6cc58', '#6fb7c9', '#8cc466'][i - 1], Math.sin((t || 0) * 3 + i) * 0.05, 0.24 + i * 0.1, 0.045, 0.025); g.restore(); }
    else if (m === 7) { F('rgba(176,220,235,0.85)', () => { g.moveTo(-0.16 * s, -0.56 * s); g.bezierCurveTo(-0.4 * s, -0.44 * s, -0.34 * s, 0, -0.2 * s, 0); g.lineTo(0.2 * s, 0); g.bezierCurveTo(0.34 * s, 0, 0.4 * s, -0.44 * s, 0.16 * s, -0.56 * s); g.closePath(); }); rr('#b98a5a', -0.19, -0.68, 0.38, 0.13, 0.03); gl(0, -0.26, 0.55, '#ffe58a', lit ? 0.9 : 0.45); [[-0.1, -0.2, 0.09], [0.12, -0.3, 0.07], [0, -0.42, 0.055]].forEach(([a, b, r], i) => { const k = r * (1 + Math.sin((t || 0) * 3 + i * 2) * 0.12); pg('#ffe47a', Array.from({ length: 10 }, (_, j) => { const an = -Math.PI / 2 + j * Math.PI / 5, q = j % 2 ? k * 0.45 : k; return [a + Math.cos(an) * q, b + Math.sin(an) * q]; })); }); ln('rgba(255,255,255,0.8)', 0.03, [[-0.21, -0.38], [-0.24, -0.16]]); }
    else if (m === 8) { ln('#8d6245', 0.06, [[0, 0], [0, -0.66]]); ln('#8d6245', 0.05, [[-0.34, -0.52], [0.34, -0.52]]); pg('#4f86a6', [[-0.2, -0.56], [0.2, -0.56], [0.17, -0.2], [-0.17, -0.2]]); rr('#e2573f', -0.08, -0.46, 0.13, 0.11); [-0.35, 0.35].forEach((a) => ln('#e9c35f', 0.035, [[a, -0.52], [a * 1.14, -0.44]])); el('#f0d9a8', 0, -0.72, 0.15); el('#4a3337', -0.055, -0.74, 0.018); el('#4a3337', 0.055, -0.74, 0.018); ln('#4a3337', 0.02, [[-0.06, -0.67], [0, -0.645], [0.06, -0.67]]); pg('#c79a4f', [[-0.27, -0.81], [0.27, -0.81], [0.1, -0.86], [0.06, -1.0], [-0.09, -0.98], [-0.11, -0.86]]); }
    else if (m === 9) { gl(0, -0.3, 0.6, '#ffb14a', lit ? 0.75 : 0.25); el('#e9772f', -0.19, -0.28, 0.2, 0.26); el('#e9772f', 0.19, -0.28, 0.2, 0.26); el('#f58c3c', 0, -0.29, 0.22, 0.28); ln('#4f7a3a', 0.07, [[0, -0.56], [0.05, -0.68]]); const c = lit ? '#fff0a0' : '#6b3320'; pg(c, [[-0.2, -0.35], [-0.07, -0.35], [-0.135, -0.46]]); pg(c, [[0.07, -0.35], [0.2, -0.35], [0.135, -0.46]]); pg(c, [[-0.2, -0.22], [-0.08, -0.17], [-0.03, -0.21], [0.03, -0.16], [0.09, -0.21], [0.2, -0.22], [0.1, -0.08], [-0.09, -0.08]]); }
    else if (m === 10) { ln('#6d4a3b', 0.07, [[-0.34, 0], [-0.34, -0.9]]); ln('#6d4a3b', 0.07, [[0.34, 0], [0.34, -0.9]]); ln('#8d6245', 0.09, [[-0.42, -0.88], [0.42, -0.88]]); g.save(); g.translate(0, -0.84 * s); g.rotate(sway * 0.09); F('#d9a94a', () => { g.moveTo(-0.08 * s, 0.04 * s); g.bezierCurveTo(-0.22 * s, 0.1 * s, -0.14 * s, 0.34 * s, -0.27 * s, 0.46 * s); g.lineTo(0.27 * s, 0.46 * s); g.bezierCurveTo(0.14 * s, 0.34 * s, 0.22 * s, 0.1 * s, 0.08 * s, 0.04 * s); g.closePath(); }); el('#a9762f', 0, 0.5, 0.06); ln('#ffe7a0', 0.03, [[-0.08, 0.13], [-0.12, 0.34]]); g.restore(); }
    else { rr('#8a5f42', -0.05, -0.14, 0.1, 0.14); [[0.4, -0.1], [0.32, -0.34], [0.23, -0.57]].forEach(([w, b]) => pg('#2f6b52', [[-w, b], [w, b], [0, b - 0.36]])); ['#ffd65c', '#f2604f', '#8fd8ff', '#ffd65c', '#ff9fc0', '#8fd8ff', '#f2604f'].forEach((c, i) => { const px = [-0.2, 0.14, -0.03, 0.2, -0.14, 0.08, 0][i], py = [-0.17, -0.2, -0.3, -0.4, -0.43, -0.6, -0.72][i]; if (lit) gl(px, py, 0.13, c, 0.5 + 0.4 * Math.sin((t || 0) * 3 + i)); el(c, px, py, 0.034); }); gl(0, -0.94, 0.24, '#ffe58a', 0.8); pg('#ffe47a', Array.from({ length: 10 }, (_, j) => { const an = -Math.PI / 2 + j * Math.PI / 5, q = j % 2 ? 0.04 : 0.095; return [Math.cos(an) * q, -0.93 + Math.sin(an) * q]; })); }
    g.restore();
  }

  LS.saisonsLogic = { TIERS, CATCH, CHAPTERS, activeDays, clean, sync, startCatch, art };

  /* ---------- Écran ---------- */
  if (!APP.camp || !root.document) return;
  const esc = (s) => APP.esc(s);
  const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const fill = (s, v) => { const r = T(s).replace(/\{(\w+)\}/g, (_, k) => v[k]); return LS.i18n && LS.i18n.plural ? LS.i18n.plural(r) : r; };
  const save = (prof) => { if (APP.store) APP.store.save(); APP.emit('camp', { prof }); };

  function paintCanvas(cv, m, got, big) {
    const g = cv.getContext && cv.getContext('2d'); if (!g || !LS.Anime) return;
    const W = cv.width, H = cv.height;
    g.clearRect(0, 0, W, H);
    if (big) { const A = LS.Anime, sky = g.createLinearGradient(0, 0, 0, H), Tn = A.TONES[got ? 'dusk' : 'night']; sky.addColorStop(0, Tn.top); sky.addColorStop(0.65, Tn.mid); sky.addColorStop(1, Tn.bot); g.fillStyle = sky; g.fillRect(0, 0, W, H); const S = A.SEASONS[A.seasonOfMonth(m)];
      [[0.72, S.base, 0], [0.82, S.dark, 2]].forEach(([h, c, k]) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, H * h + Math.sin(x / W * 5 + k) * H * 0.04); g.lineTo(W, H); g.fill(); });
      const R = A.rng(m + 2); for (let i = 0; i < 40; i++) A.dab(g, R() * W, H * (0.84 + R() * 0.15), 3 + R() * 5, 1.5, -0.3, S.lit, 0.6);
      A.tree(g, W * 0.13, H * 0.86, H * 0.55, S.leaf.map(A.hex), 4 + m, {}); A.tree(g, W * 0.9, H * 0.84, H * 0.45, S.leaf.map(A.hex), 9 + m, { kind: 'pine' }); }
    art(g, m, W / 2, H * (big ? 0.92 : 0.93), H * (big ? 0.72 : 0.84), 0.6, got);
    if (!got && !big) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(94,86,100,0.93)'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
  }

  function open(prof) {
    const st = sync(prof, new Date()); save(prof);
    const ch = CHAPTERS[st.month], got = !!st.got[st.month], n = Object.keys(st.got).length;
    const tiers = TIERS.map((t, i) => `<li class="${st.count >= t ? 'on' : ''}${i === 4 ? ' last' : ''}"><i></i><span>${t}</span></li>`).join('');
    const status = got ? T('Trésor gagné. Il décore maintenant ton Refuge.') : fill('Encore {n} jour(s) actif(s) avant le prochain palier.', { n: st.next - st.count });
    const album = CHAPTERS.map((c, m) => `<li><button type="button" data-month="${m}" class="rf-cell${st.got[m] ? ' got' : ''}${m === st.month ? ' now' : ''}" aria-pressed="false" aria-label="${esc(T(MONTHS[m]) + ' : ' + T(c.treasure) + ' (' + T(st.got[m] ? 'gagné' : 'à découvrir') + ')')}"><canvas width="144" height="144" aria-hidden="true"></canvas><span>${esc(T(MONTHS[m]))}</span></button></li>`).join('');
    const back = APP.sheet(T('Les Saisons'), `<div class="gf sz"><p class="sz-month">${esc(T(MONTHS[st.month]))}</p><h3 class="gf-title">${esc(T(ch.title))}</h3><canvas class="sz-hero" width="640" height="360" role="img" aria-label="${esc(T(ch.treasure))}"></canvas><p class="sz-text">${esc(T(ch.text))}</p><p class="sz-count"><b>${st.count}</b> <span>${esc(T('jours actifs ce mois-ci'))}</span></p><ol class="sz-tiers" aria-label="${esc(fill('{n} paliers sur 5', { n: st.tier }))}">${tiers}</ol><p class="sz-status">${esc(status)}</p>
      <h3 class="gf-title">${esc(T('Album des trésors'))}</h3><p class="sz-status">${esc(fill('{n} sur 12', { n }))}</p><ul class="sz-album">${album}</ul><div class="sz-detail" aria-live="polite"></div></div>`);
    paintCanvas(back.querySelector('.sz-hero'), st.month, got, true);
    back.querySelectorAll('[data-month]').forEach((b) => paintCanvas(b.querySelector('canvas'), +b.dataset.month, !!st.got[b.dataset.month], false));
    const detail = back.querySelector('.sz-detail');
    const show = (m) => {
      const c = CHAPTERS[m], has = !!st.got[m], cur = st.catch && st.catch.m === m;
      let more = '';
      if (has) more = `<p>${esc(T('Trésor gagné. Il décore maintenant ton Refuge.'))}</p>`;
      else if (m === st.month) more = `<p>${esc(T('C’est le chapitre du mois : 18 jours actifs pour le trésor.'))}</p>`;
      else if (cur) more = `<p>${esc(fill('Rattrapage en cours : {n} jours actifs sur {m}.', { n: st.catch.count, m: CATCH }))}</p>`;
      else more = `<p>${esc(fill('Il reviendra en {mois}. Tu peux aussi le rattraper dès maintenant avec {m} jours actifs, sans limite de temps.', { mois: T(MONTHS[m]), m: CATCH }))}</p><button type="button" class="gf-btn" data-catch="${m}">${esc(T(st.catch ? 'Rattraper celui-ci à la place' : 'Rattraper ce chapitre'))}</button>`;
      detail.innerHTML = `<h4>${esc(T(c.title))}</h4><p><b>${esc(T(c.treasure))}</b></p><p>${esc(T(c.text))}</p>${more}`;
      back.querySelectorAll('[data-month]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.month === m)));
    };
    back.addEventListener('click', (e) => {
      const b = e.target.closest('[data-month]'), c = e.target.closest('[data-catch]');
      if (b) { show(+b.dataset.month); detail.scrollIntoView({ block: 'nearest' }); }
      if (c && startCatch(prof, +c.dataset.catch, new Date())) { save(prof); Object.assign(st, sync(prof, new Date())); show(+c.dataset.catch); back.querySelector(`[data-month="${c.dataset.catch}"]`).focus({ preventScroll: true }); }
    });
  }

  APP.camp.add({
    id: 'saisons', order: 40, title: 'Les Saisons',
    icon: 'M12 2v20M3.300 7l17.400 10M20.700 7 3.300 17',
    sub: (p) => CHAPTERS[sync(p, new Date()).month].title,
    badge: (p) => { const s = sync(p, new Date()); return s.got[s.month] ? '' : s.tier + '/5'; },
    open
  });
})(typeof window !== 'undefined' ? window : globalThis);
