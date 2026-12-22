/* Lifespan — le Refuge : un hameau peint qui grandit avec les jours réellement nourris (docs/CONTRATS-CAMP.md, tâche R).
   Données : prof.game.refuge = { v:1, peak:{stat:jours}, place:{bâtiment:emplacement 0..11}, roof:{bâtiment:0..5}, seen }.
   Rien ne se dégrade : on garde le plus haut nombre de jours atteint. Jamais d'XP. */
(function (root) {
  const LS = (root.LS = root.LS || {}), APP = (LS.app = LS.app || {});
  const TAU = Math.PI * 2, W = 400, H = 500, HZ = 140, SQUARE = [200, 334];
  const plain = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
  const isDay = (k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && !isNaN(Date.parse(k));
  const dk = (d) => { const x = new Date(d == null ? Date.now() : d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const T = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;

  const STATS = ['vigueur', 'force', 'vitalite', 'esprit', 'calme', 'lien'];
  const STAT = {
    vigueur: ['Vigueur', 'marcher, courir, pédaler ou bouger à ta façon'], force: ['Force', 'renforcer tes muscles'], vitalite: ['Vitalité', 'bien manger et prendre soin de ton corps'],
    esprit: ['Esprit', 'dormir, lire ou apprendre'], calme: ['Calme', 'respirer, méditer ou aller dans la nature'], lien: ['Lien', 'donner des nouvelles et voir tes proches']
  };
  const BUILDINGS = [
    ['piste', 'vigueur', 'Piste de course', 'Les premiers tours ont été tracés pieds nus, un matin de rosée.'],
    ['forge', 'force', 'La forge', 'Le feu de la forge se ranime à chaque effort, même tout petit.'],
    ['potager', 'vitalite', 'Le potager', 'Ce qu’on arrose un peu chaque jour finit toujours par déborder du panier.'],
    ['biblio', 'esprit', 'La bibliothèque', 'Chaque nuit bien dormie ajoute une page à ses étagères.'],
    ['bain', 'calme', 'Le bain chaud', 'L’eau vient d’une source qui ne se presse jamais.'],
    ['table', 'lien', 'La grande table', 'Il y reste toujours une place pour la personne qui arrive.'],
    ['pont', 'vigueur', 'Le pont de cordes', 'Il balance un peu, juste assez pour donner envie de traverser.'],
    ['four', 'force', 'Le four à pain', 'Pétrir réveille les bras, et l’odeur réveille tout le vallon.'],
    ['cuisine', 'vitalite', 'La cuisine', 'La marmite chante dès que le potager lui envoie des couleurs.'],
    ['observatoire', 'esprit', 'L’observatoire', 'On y monte le soir pour se souvenir que le ciel est large.'],
    ['pierres', 'calme', 'Le jardin de pierres', 'On ratisse le sable et les pensées se rangent toutes seules.'],
    ['kiosque', 'lien', 'Le kiosque à musique', 'Il joue mieux quand quelqu’un vient écouter à deux.']
  ].map((b, i) => ({ id: b[0], stat: b[1], name: b[2], story: b[3], need: i < 6 ? [3, 10, 25] : [7, 18, 40] }));
  const BY = {}; BUILDINGS.forEach((b) => { BY[b.id] = b; });
  const SLOTS = [[200, 198], [80, 210], [320, 210], [134, 268], [270, 268], [52, 322], [348, 322], [96, 388], [306, 388], [152, 470], [52, 446], [344, 466]];
  const ORDER = [3, 4, 1, 2, 7, 8, 0, 5, 6, 9, 10, 11];
  const ROOFS = [['#c9573f', 'Tuile'], ['#3f78a8', 'Ardoise bleue'], ['#4f8a6a', 'Vert mousse'], ['#d99a35', 'Miel'], ['#8a5a9a', 'Prune'], ['#d9718c', 'Rose']];
  const ROOF0 = { piste: 1, forge: 0, potager: 2, biblio: 4, bain: 2, table: 3, pont: 0, four: 0, cuisine: 3, observatoire: 1, pierres: 0, kiosque: 5 };
  const scaleAt = (y) => lerp(0.74, 1.1, clamp((y - 198) / 272, 0, 1));

  /* ---------- Logique pure ---------- */
  // Jours nourris par statistique, depuis toujours. Seul le geste compte, jamais sa valeur.
  function effort(prof, now) {
    const p = plain(prof) ? prof : {}, today = dk(now), set = {}, A = LS.Adventure;
    STATS.forEach((s) => { set[s] = new Set(); });
    const add = (s, k) => { if (s && set[s] && isDay(k) && k <= today) set[s].add(k); };
    if (A && A.statOfKey) {
      const days = plain(p.game) && plain(p.game.days) ? p.game.days : {}, memo = new Map();
      Object.keys(days).forEach((k) => (Array.isArray(days[k]) ? days[k] : []).forEach((key) => { if (typeof key !== 'string') return; if (!memo.has(key)) memo.set(key, A.statOfKey(p, key)); add(memo.get(key), k); }));
      (Array.isArray(p.quests) ? p.quests : []).forEach((q) => { if (!plain(q) || !plain(q.log)) return; const s = A.statOfKey(p, 'q:' + q.id), need = q.kind === 'count' ? Math.max(1, +q.target || 1) : 1; Object.keys(q.log).forEach((k) => { if (+q.log[k] >= need) add(s, k); }); });
    }
    const F = { steps: 'vigueur', active: 'vigueur', sleep: 'esprit', drinks: 'vitalite', cigs: 'vitalite', stress: 'calme', mood: 'calme' }, ck = plain(p.checkins) ? p.checkins : {};
    Object.keys(ck).forEach((k) => { const c = ck[k]; if (!plain(c)) return; const auto = Array.isArray(c.auto) ? c.auto : []; Object.keys(F).forEach((f) => { if (c[f] != null && c[f] !== '' && !auto.includes(f)) add(F[f], k); }); });
    const out = {}; STATS.forEach((s) => { out[s] = set[s].size; }); return out;
  }
  function clean(prof) {
    const g = plain(prof.game) ? prof.game : (prof.game = {}), r = plain(g.refuge) ? g.refuge : {}, peak = {}, place = {}, roof = {}, used = new Set();
    STATS.forEach((s) => { peak[s] = clamp(Math.floor(plain(r.peak) && +r.peak[s] || 0), 0, 36500); });
    BUILDINGS.forEach((b) => {
      const sl = plain(r.place) ? r.place[b.id] : null; if (Number.isInteger(sl) && sl >= 0 && sl < 12 && !used.has(sl)) { place[b.id] = sl; used.add(sl); }
      const c = plain(r.roof) ? r.roof[b.id] : null; if (Number.isInteger(c) && c >= 0 && c < ROOFS.length) roof[b.id] = c;
    });
    return (g.refuge = { v: 1, peak, place, roof, seen: clamp(Math.floor(+r.seen || 0), 0, 36) });
  }
  const levelOf = (b, days) => b.need.filter((n) => days >= n).length;
  function state(prof, now) {
    const r = clean(prof), e = effort(prof, now);
    STATS.forEach((s) => { r.peak[s] = Math.max(r.peak[s], Math.min(36500, e[s])); });
    const list = BUILDINGS.map((b) => { const days = r.peak[b.stat], level = levelOf(b, days); return { id: b.id, stat: b.stat, name: b.name, story: b.story, days, level, next: level < 3 ? b.need[level] : null, roof: b.id in r.roof ? r.roof[b.id] : ROOF0[b.id], slot: null }; });
    const used = new Set(Object.values(r.place));
    list.forEach((x) => { if (!x.level) return; if (!(x.id in r.place)) { const free = ORDER.find((s) => !used.has(s)); if (free != null) { r.place[x.id] = free; used.add(free); } } x.slot = r.place[x.id]; });
    const total = list.reduce((n, x) => n + x.level, 0);
    return { buildings: list, total, built: list.filter((x) => x.level).length, fresh: total > r.seen };
  }
  // Déplace une construction ; si la place est prise, les deux échangent.
  function move(prof, id, slot, now) {
    const st = state(prof, now), me = st.buildings.find((x) => x.id === id);
    if (!me || !me.level || !Number.isInteger(slot) || slot < 0 || slot > 11) return false;
    const place = prof.game.refuge.place, other = Object.keys(place).find((k) => k !== id && place[k] === slot);
    if (other) place[other] = me.slot;
    place[id] = slot; return true;
  }
  function paint(prof, id, color) { if (!BY[id] || !Number.isInteger(color) || color < 0 || color >= ROOFS.length) return false; clean(prof).roof[id] = color; return true; }
  const toneOfHour = (h) => (h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'dusk' : 'night');

  LS.refugeLogic = { STATS, BUILDINGS, SLOTS, ROOFS, effort, clean, state, move, paint, toneOfHour };

  /* ---------- Peinture des constructions ----------
     Repère local : (0, 0) = milieu de la base, largeur ≈ 96. L = niveau 1..3. fx recueille fenêtres, lampes, fumées. */
  function kit(g, fx) {
    const A = LS.Anime;
    const F = (c, fn, nl) => { g.beginPath(); fn(); g.lineJoin = g.lineCap = 'round'; if (!nl) { g.strokeStyle = 'rgba(70,45,52,0.85)'; g.lineWidth = 1.3; g.stroke(); } g.fillStyle = c; g.fill(); };
    const K = {
      F,
      box: (c, x, y, w, h, r, nl) => F(c, () => g.roundRect(x, y, w, h, r == null ? 1.5 : r), nl),
      poly: (c, p, nl) => F(c, () => { for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); g.closePath(); }, nl),
      ell: (c, x, y, rx, ry, nl) => F(c, () => g.ellipse(x, y, rx, ry == null ? rx : ry, 0, 0, TAU), nl),
      line: (c, w, p) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); g.stroke(); },
      shadow: (rx, x) => { g.fillStyle = 'rgba(28,52,48,0.24)'; g.beginPath(); g.ellipse((x || 0) + 5, 1, rx, rx * 0.2, 0, 0, TAU); g.fill(); },
      win: (x, y, w, h) => { K.box('#f6ead2', x - 1.5, y - 1.5, w + 3, h + 3, 2); K.box('#5d8ba6', x, y, w, h, 1, true); K.line('rgba(255,255,255,0.6)', 1, [x + w * 0.2, y + h * 0.7, x + w * 0.7, y + h * 0.2]); K.line('#f6ead2', 1, [x + w / 2, y, x + w / 2, y + h]); fx.win.push([x, y, w, h]); },
      lamp: (x, y) => { K.line('#6d4a3b', 1, [x, y - 7, x, y - 3]); K.ell('#ffdc85', x, y, 3, 3.8); K.box('#8a5440', x - 2.5, y - 4.6, 5, 1.8, 0.5, true); fx.lamp.push([x, y]); },
      smoke: (x, y) => fx.smoke.push([x, y]),
      bush: (x, y, r, c) => { K.ell(c || fx.leaf[2], x, y, r, r * 0.8); K.ell(fx.leaf[1], x - r * 0.2, y - r * 0.25, r * 0.7, r * 0.5, true); K.ell(fx.leaf[0], x - r * 0.35, y - r * 0.4, r * 0.32, r * 0.22, true); },
      flag: (x, y, c) => { K.line('#6d4a3b', 1.5, [x, y, x, y - 18]); K.poly(c, [x, y - 18, x + 13, y - 14.5, x, y - 10]); },
      // chaumière vue de trois quarts : façade claire, pignon dans l'ombre, toit coloré à tuiles
      house: (x, w, h, roof, o) => {
        o = o || {}; const l = x - w / 2, side = w * 0.34, rh = o.rh || h * 0.72, b = o.base || 0, ridge = -h - rh + b, eave = -h + b;
        K.box(o.wall || '#fbf0d4', l, eave, w - side, h, 1); K.poly(o.wallS || '#d9c09c', [l + w - side, b, l + w - side, eave, l + w - side / 2, ridge + 3, l + w, eave, l + w, b]);
        K.box('#a8a298', l - 1, b - 4, w + 2, 5, 2);
        K.poly(roof, [l - 6, eave + 3, l + 7, ridge, l + w - side / 2, ridge, l + w - side - 3, eave + 3]);
        K.poly(A.css(A.mix(roof, '#3a2430', 0.3)), [l + w - side / 2, ridge, l + w + 4, eave + 3, l + w - 1, eave + 4, l + w - side / 2, ridge + 6]);
        for (let i = 1; i < 4; i++) { const v = i / 4; K.line('rgba(255,255,255,0.3)', 1, [l - 6 + 13 * v + 2, eave + 3 - (rh + 3) * v, l + w - side - 3 + (side / 2 + 3) * v - 2, eave + 3 - (rh + 3) * v]); }
        K.line('rgba(70,45,52,0.35)', 2, [l, eave + 4.5, l + w - side - 2, eave + 4.5]);
        if (o.door !== false) { const dx = l + (w - side) * (o.doorAt || 0.5); K.F('#8a5a40', () => { g.moveTo(dx - 6, b); g.lineTo(dx - 6, b - 12); g.arc(dx, b - 12, 6, Math.PI, 0); g.lineTo(dx + 6, b); g.closePath(); }); K.ell('#f6cc58', dx + 3, b - 8, 1.1, 1.1, true); }
        if (o.win !== false) { const wy = eave + 9; K.win(l + 5, wy, 8, 9); if (w > 46) K.win(l + w - side - 13, wy, 8, 9); K.win(l + w - side / 2 - 4, wy + 1, 7, 8); }
        if (o.chimney) { const cx = l + w * 0.2; K.box('#b9aea0', cx, ridge - 9, 8, 18, 1); K.box('#8f857a', cx - 1.5, ridge - 11, 11, 4, 1); K.smoke(cx + 4, ridge - 13); }
      }
    };
    return K;
  }
  const PAINT = {
    piste(g, K, L, roof) {
      K.ell('#c98a5a', 0, -16, 48, 22); K.ell('#dca06c', 0, -17, 43, 19, true); g.strokeStyle = 'rgba(255,248,230,0.85)'; g.lineWidth = 0.9; [[37, 15.5], [31, 12]].forEach(([a, b]) => { g.beginPath(); g.ellipse(0, -17, a, b, 0, 0, TAU); g.stroke(); }); K.ell('#8cc466', 0, -17, 25, 8.5);
      K.line('#fff8e6', 2.5, [8, -5, 14, 2]); K.flag(-42, -10, roof);
      if (L > 1) { [-10, 6].forEach((x) => { K.line('#6d4a3b', 1.6, [x, -2, x, -12, x + 11, -12, x + 11, -2]); K.line('#e2573f', 2.4, [x, -12, x + 11, -12]); }); K.box('#8d6245', 30, -44, 3, 20); K.box('#f3e5ca', 21, -52, 22, 13); K.line('#4a3337', 1.2, [25, -47, 39, -47]); K.line('#4a3337', 1.2, [25, -43, 34, -43]); }
      if (L > 2) { [[-30, -34, 40], [-27, -40, 34], [-24, -46, 28]].forEach(([x, y, w]) => K.box('#b9845a', x, y, w, 6)); K.line('#6d4a3b', 2.4, [-32, -30, -32, -66]); K.line('#6d4a3b', 2.4, [14, -30, 14, -66]); K.poly(roof, [-38, -63, -30, -75, 12, -75, 20, -63]); ['#f6cc58', '#e2573f', '#6fb7c9', '#fff8e6'].forEach((c, i) => K.poly(c, [-25 + i * 10, -63, -17 + i * 10, -63, -21 + i * 10, -56])); K.ell('#f6d9b5', -18, -52, 3.2); K.ell('#f6d9b5', 0, -46, 3.2); }
    },
    pont(g, K, L, roof) {
      K.ell('#a89a86', 0, -8, 46, 15); K.ell('#6fc0dc', 0, -7, 38, 10); K.line('rgba(255,255,255,0.7)', 1.2, [-20, -6, -6, -5]); K.line('rgba(255,255,255,0.7)', 1.2, [6, -9, 20, -8]);
      if (L > 2) { K.line('#7a5038', 3.5, [22, -16, 27, -74]); K.line('#7a5038', 3.5, [46, -16, 41, -74]); K.line('#7a5038', 2, [24, -30, 43, -52]); K.box('#c99a66', 19, -78, 30, 6); K.line('#8d6245', 1.5, [21, -86, 47, -86]); [21, 34, 47].forEach((x) => K.line('#8d6245', 1.5, [x, -78, x, -100])); K.poly(roof, [13, -98, 34, -118, 55, -98]); K.flag(34, -116, '#f6cc58'); }
      [-42, 42].forEach((x) => { K.box('#8d6245', x - 3, -38, 6, 32); K.ell('#b98a5a', x, -38, 3.6, 2); });
      g.strokeStyle = '#8a6a48'; g.lineWidth = 1.4; [-34, -20].forEach((y) => { g.beginPath(); g.moveTo(-42, y); g.quadraticCurveTo(0, y + 14, 42, y); g.stroke(); });
      for (let i = -5; i <= 5; i++) { const x = i * 7.2, y = -13 - (i * i) * 0.28; K.box('#d0a06a', x - 3, y, 6, 4.5, 1); K.line('#8a6a48', 0.9, [x, y, x, y - 12]); }
      if (L > 1) { K.lamp(-42, -44); K.lamp(42, -44); K.bush(-48, -4, 8); K.bush(48, -2, 7); }
    },
    forge(g, K, L, roof, fx) {
      K.shadow(44);
      if (L === 1) { K.line('#7a5038', 3, [-34, 0, -34, -38]); K.line('#7a5038', 3, [10, 0, 10, -38]); K.poly(roof, [-44, -34, -28, -52, 6, -52, 18, -34]); K.box('#8f8a84', -30, -16, 22, 16, 3); }
      else K.house(-10, 56, 36, roof, { wall: '#cfc6ba', wallS: '#a79d94', door: false, win: false, chimney: true });
      K.F('#4a3337', () => { g.moveTo(-30, 0); g.lineTo(-30, -14); g.arc(-19, -14, 11, Math.PI, 0); g.lineTo(-8, 0); g.closePath(); }); K.poly('#ff9f45', [-27, -1, -24, -13, -20, -6, -17, -17, -13, -7, -11, -1], true); K.poly('#ffe07a', [-23, -1, -19, -10, -15, -1], true); fx.fire.push([-19, -8]);
      K.box('#6f6a70', 14, -9, 9, 9); K.poly('#8d8a96', [6, -15, 30, -15, 34, -18, 30, -9, 12, -9]);
      if (L > 1) { K.box('#a9683c', 30, -16, 12, 16, 4); K.line('#6d4a3b', 1.3, [30, -11, 42, -11]); K.line('#6d4a3b', 1.3, [30, -5, 42, -5]); K.line('#7a5038', 2, [24, -17, 32, -30]); K.box('#8d8a96', 28, -35, 11, 7, 2); }
      if (L > 2) { g.save(); g.translate(-44, -16); K.ell('#b98a5a', 0, 0, 13, 17); K.ell('#4a3337', 0, 0, 8.5, 12); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.line('#d0a06a', 1.8, [0, 0, Math.cos(a) * 12, Math.sin(a) * 16]); } K.ell('#6d4a3b', 0, 0, 2.5); g.restore(); K.ell('#8fd0e6', -40, 1, 15, 4); K.flag(14, -58, '#e2573f'); }
    },
    four(g, K, L, roof, fx) {
      K.shadow(44);
      if (L > 2) K.house(20, 48, 36, roof, { chimney: true, doorAt: 0.42 });
      const x = L > 2 ? -26 : -6;
      K.box('#a79d94', x - 20, -12, 40, 12, 3); K.F('#d99063', () => { g.moveTo(x - 19, -12); g.bezierCurveTo(x - 20, -44, x + 20, -44, x + 19, -12); g.closePath(); });
      for (let i = 0; i < 3; i++) K.line('rgba(110,50,35,0.45)', 1, [x - 15 + i * 3, -20 - i * 6, x + 15 - i * 3, -20 - i * 6]);
      K.F('#4a2a28', () => { g.moveTo(x - 8, -12); g.arc(x, -16, 8, Math.PI, 0); g.lineTo(x + 8, -12); g.closePath(); }); K.poly('#ff9f45', [x - 6, -13, x - 2, -21, x + 1, -15, x + 4, -20, x + 6, -13], true); fx.fire.push([x, -16]);
      K.box('#b9aea0', x + 5, -46, 7, 13); K.smoke(x + 8.5, -48);
      if (L > 1) { if (L === 2) { K.line('#7a5038', 2.6, [x - 26, 0, x - 26, -46]); K.line('#7a5038', 2.6, [x + 34, 0, x + 34, -46]); K.poly(roof, [x - 34, -43, x - 20, -62, x + 28, -62, x + 42, -43]); } K.box('#b9845a', x + 22, -18, 22, 4); K.line('#7a5038', 2, [x + 25, -14, x + 25, 0]); K.line('#7a5038', 2, [x + 41, -14, x + 41, 0]); [27, 37].forEach((d) => { K.ell('#e0a24e', x + d, -21, 5.5, 3.6); K.line('#a96a2c', 1, [x + d - 2, -23, x + d + 1, -20]); }); }
      if (L > 2) { K.ell('#c99a66', -2, -4, 9, 5); K.ell('#e0a24e', -5, -8, 4, 2.6); K.ell('#eab35c', 2, -9, 4, 2.6); K.line('#6d4a3b', 1.2, [44, -38, 52, -38, 52, -34]); K.ell('#f3e5ca', 52, -27, 7, 7); K.ell('#e0a24e', 52, -27, 4.5, 3); }
    },
    potager(g, K, L, roof, fx) {
      const beds = L > 1 ? 4 : 3;
      for (let i = 0; i < beds; i++) { const y = -4 - i * 9, x = -40 + i * 3; K.box('#9a6a48', x, y - 4, 52, 7, 3); for (let j = 0; j < 6; j++) { const px = x + 5 + j * 8.4; if (i % 3 === 0) { K.ell('#5fa35a', px, y - 5, 4, 3.4); K.ell('#b4dc83', px - 1, y - 6, 1.8, 1.4, true); } else if (i % 3 === 1) { K.poly('#f28a3c', [px - 2.4, y - 4, px + 2.4, y - 4, px, y + 1], true); K.line('#5fa35a', 1.6, [px, y - 4, px - 2, y - 10]); K.line('#5fa35a', 1.6, [px, y - 4, px + 2.4, y - 9]); } else { K.line('#4f8a5a', 1.4, [px, y - 2, px, y - 11]); K.ell('#8cc466', px - 2, y - 8, 2.6, 1.8); K.ell('#e2573f', px + 1.5, y - 6, 2, 2); } } }
      for (let x = -46; x <= 46; x += 11) K.line('#d9b27a', 2.4, [x, 4, x, -7]); K.line('#d9b27a', 2, [-46, -2, 46, -2]);
      if (L > 1) { K.ell('#e9772f', 24, -8, 8, 6.5); K.ell('#f58c3c', 30, -6, 7, 6); K.line('#4f7a3a', 2, [27, -13, 29, -17]); K.box('#c97b4d', 34, -22, 11, 11, 3); K.line('#c97b4d', 2.4, [44, -15, 51, -23]); }
      if (L > 2) { K.F('rgba(198,236,240,0.92)', () => { g.moveTo(14, -26); g.lineTo(14, -48); g.quadraticCurveTo(30, -74, 46, -48); g.lineTo(46, -26); g.closePath(); }); [[14, -48, 46, -48], [22, -26, 22, -59], [30, -26, 30, -62], [38, -26, 38, -59]].forEach((p) => K.line(roof, 1.6, p)); K.box(roof, 12, -28, 36, 4); K.bush(24, -33, 6); K.bush(36, -32, 6); K.win(27, -44, 6, 7); K.box('#f6cc58', -48, -44, 14, 18, 4); K.line('#4a3337', 1.4, [-48, -38, -34, -38]); K.line('#4a3337', 1.4, [-48, -32, -34, -32]); K.poly(roof, [-51, -44, -41, -53, -31, -44]); }
    },
    cuisine(g, K, L, roof, fx) {
      K.shadow(42);
      if (L > 1) K.house(-12, 54, 36, roof, { chimney: true, doorAt: 0.68, win: true });
      const x = L > 1 ? 28 : 4;
      K.line('#6d4a3b', 2, [x - 14, 0, x, -36, x + 14, 0]); K.line('#6d4a3b', 1, [x, -36, x, -22]); K.F('#4f4a58', () => { g.moveTo(x - 10, -19); g.quadraticCurveTo(x - 11, -4, x, -4); g.quadraticCurveTo(x + 11, -4, x + 10, -19); g.closePath(); }); K.ell('#e9a04c', x, -19, 10, 3.4); K.smoke(x, -26); fx.fire.push([x, -2]); K.poly('#ff9f45', [x - 7, 1, x - 3, -6, x, -1, x + 3, -7, x + 7, 1], true);
      if (L === 1) { K.box('#b9845a', -38, -16, 24, 4); K.line('#7a5038', 2, [-35, -12, -35, 0]); K.line('#7a5038', 2, [-17, -12, -17, 0]); K.ell('#e2573f', -31, -19, 3, 3); K.ell('#8cc466', -23, -19, 4, 3); }
      if (L > 2) { for (let i = 0; i < 6; i++) K.poly(i % 2 ? '#fff8e6' : roof, [-42 + i * 7.6, -34, -34.4 + i * 7.6, -34, -35.4 + i * 7.6, -24, -43 + i * 7.6, -24]); [[-46, '#e2573f'], [-30, '#f6cc58']].forEach(([cx, c]) => { K.box('#c99a66', cx, -9, 15, 10); [3, 7.5, 12].forEach((d) => K.ell(c, cx + d, -11, 2.8, 2.8)); }); [-2, 3, 8].forEach((d) => { K.line('#4f7a3a', 1, [d + 4, -34, d + 4, -29]); K.ell('#5fa35a', d + 4, -27, 2.2, 3.4); }); }
    },
    biblio(g, K, L, roof) {
      K.shadow(42);
      const shelf = (x, y, w) => { K.box('#8d6245', x, y, w, 24); [3, 13].forEach((dy) => { for (let i = 0, px = x + 2; px < x + w - 4; i++) { const bw = 2.4 + (i % 3); K.box(['#e2573f', '#4f86a6', '#f6cc58', '#5fa35a', '#8a5a9a'][i % 5], px, y + dy + (i % 4 === 0 ? 1.5 : 0), bw, 8 - (i % 4 === 0 ? 1.5 : 0), 0.5, true); px += bw + 0.6; } }); };
      if (L === 1) { shelf(-22, -28, 38); K.poly(roof, [-30, -27, -18, -42, 12, -42, 24, -27]); K.box('#b9845a', 24, -12, 14, 3); K.line('#7a5038', 2, [27, -9, 25, 0]); K.line('#7a5038', 2, [35, -9, 37, 0]); }
      else {
        if (L > 2) { K.box('#fbf0d4', 16, -62, 24, 62); K.box('#d9c09c', 31, -62, 9, 62); K.poly(roof, [11, -60, 28, -98, 45, -60]); K.ell('#f6cc58', 28, -100, 2.5); K.win(22, -52, 9, 11); K.win(22, -30, 9, 11); }
        K.house(-10, 56, 40, roof, { rh: 30, doorAt: 0.55 }); g.beginPath(); K.ell('#f6ead2', -18, -52, 8, 8); K.ell('#5d8ba6', -18, -52, 5.5, 5.5); K.line('#f6ead2', 1, [-18, -58, -18, -46]); K.line('#f6ead2', 1, [-24, -52, -12, -52]); g.fillStyle = '#000';
      }
      if (L > 1) { K.bush(-44, -3, 9); K.box('#b9845a', 36, -11, 16, 3); K.line('#7a5038', 2, [39, -8, 38, 0]); K.line('#7a5038', 2, [49, -8, 50, 0]); K.poly('#fff8e6', [38, -17, 44, -14, 50, -17, 50, -13, 44, -11, 38, -13]); }
      if (L > 2) { K.lamp(-44, -26); K.line('#6d4a3b', 1.6, [-44, -4, -44, -30]); }
    },
    observatoire(g, K, L, roof, fx) {
      K.shadow(40);
      const scope = (x, y, s) => { K.line('#6d4a3b', 2, [x - 7, y + 14, x, y, x + 7, y + 14]); g.save(); g.translate(x, y); g.rotate(-0.65); K.box('#d9a650', -8 * s, -4 * s, 24 * s, 8 * s, 3); K.box('#8a5a2b', 14 * s, -5 * s, 5 * s, 10 * s, 2); K.ell('#9fd8e4', 19 * s, 0, 1.8 * s, 4.4 * s); g.restore(); };
      if (L === 1) { K.box('#b9845a', -30, -12, 60, 9, 2); [-24, 0, 24].forEach((x) => K.line('#7a5038', 3, [x, -4, x, 2])); scope(2, -30, 1); K.ell('#4f86a6', -20, -16, 5, 3); }
      else {
        const top = L > 2 ? -58 : -44;
        K.box('#e8e0d0', -24, top, 34, -top, 3); K.box('#c3b9ac', 10, top, 16, -top, 3); for (let y = top + 9; y < -6; y += 10) K.line('rgba(100,85,80,0.3)', 1, [-22, y, 24, y]);
        K.F('#8a5a40', () => { g.moveTo(-13, 0); g.lineTo(-13, -14); g.arc(-6, -14, 7, Math.PI, 0); g.lineTo(1, 0); g.closePath(); }); K.win(-18, top + 9, 8, 10); K.win(13, top + 14, 7, 9); K.box('#a8a298', -29, top - 5, 60, 7, 2);
        if (L === 2) { scope(2, top - 19, 1.05); K.line('#8d6245', 1.5, [-28, top - 14, -12, top - 14]); [-28, -20, -12].forEach((x) => K.line('#8d6245', 1.5, [x, top - 14, x, top - 4])); }
        else { K.F(roof, () => { g.arc(1, top - 4, 28, Math.PI, 0); g.closePath(); }); K.F('rgba(255,255,255,0.35)', () => g.ellipse(-12, top - 18, 6, 11, 0.6, 0, TAU), true); K.box('#4a3337', 4, top - 31, 8, 24, 3); g.save(); g.translate(8, top - 20); g.rotate(-0.7); K.box('#d9a650', 0, -4.5, 30, 9, 3); K.ell('#9fd8e4', 30, 0, 2, 5); g.restore(); K.ell('#f6cc58', 1, top - 34, 3); K.lamp(-22, -22); fx.win.push([4, top - 29, 8, 20]); }
      }
      if (L > 1) { K.bush(-36, -2, 8); K.bush(36, -1, 9); }
    },
    bain(g, K, L, roof, fx) {
      if (L > 1) { for (let x = -40; x <= 38; x += 6) K.box(x % 12 ? '#c9b06a' : '#b89c58', x, -52, 5.5, 34, 2); K.line('#6d4a3b', 2.4, [-42, -44, 44, -44]); }
      if (L > 2) { K.line('#7a5038', 3.4, [-36, -18, -36, -60]); K.line('#7a5038', 3.4, [34, -18, 34, -60]); K.F(roof, () => { g.moveTo(-50, -56); g.quadraticCurveTo(-30, -62, -22, -78); g.lineTo(22, -78); g.quadraticCurveTo(30, -62, 50, -56); g.quadraticCurveTo(0, -66, -50, -56); g.closePath(); }); K.ell('#f6cc58', 0, -80, 3.5); K.lamp(-26, -50); K.lamp(24, -50); }
      K.ell('#9b968c', 0, -12, 40, 18); K.ell('#8fd6e0', 0, -14, 33, 13); K.ell('#c3eef0', -8, -17, 14, 4, true);
      for (let i = 0; i < 11; i++) { const a = 0.15 + (i / 10) * 2.85; K.ell(i % 2 ? '#c4beb2' : '#b0aa9e', Math.cos(a) * 37, -12 + Math.sin(a) * 15, 7.5, 5.5); }
      K.smoke(-10, -20); K.smoke(12, -16);
      if (L > 1) { K.box('#c99a66', 30, -8, 12, 11, 4); K.line('#6d4a3b', 1.2, [30, -3, 42, -3]); K.box('#fff8e6', -48, -7, 14, 5, 2); K.box('#e2a0a0', -47, -12, 12, 5, 2); K.bush(-46, -20, 8); }
    },
    pierres(g, K, L, roof, fx) {
      K.box('#8d6245', -47, -34, 94, 37, 10); K.box('#efe3c2', -43, -31, 86, 31, 8, true);
      g.strokeStyle = 'rgba(170,148,110,0.65)'; g.lineWidth = 0.9; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-40, -27 + i * 6); g.bezierCurveTo(-14, -32 + i * 6, 10, -20 + i * 6, 40, -26 + i * 6); g.stroke(); }
      [[-20, -13, 11, 8], [14, -20, 8, 6], [24, -7, 6, 4]].forEach(([x, y, rx, ry]) => { g.strokeStyle = 'rgba(170,148,110,0.8)'; [4, 8].forEach((d) => { g.beginPath(); g.ellipse(x, y + 2, rx + d, ry * 0.6 + d * 0.5, 0, 0, TAU); g.stroke(); }); K.ell('#8f928e', x, y - ry * 0.4, rx, ry); K.ell('#b9bcb4', x - rx * 0.3, y - ry * 0.75, rx * 0.5, ry * 0.4, true); });
      if (L > 1) { K.box('#a9a79f', 31, -42, 6, 18); K.box('#ffe3a0', 28, -51, 12, 10); K.poly('#8f8d86', [23, -50, 34, -61, 45, -50]); fx.lamp.push([34, -46]); K.box('#c2694c', -44, -38, 16, 7, 2); K.line('#7a5038', 2.4, [-36, -37, -39, -45, -33, -49]); K.bush(-40, -50, 7); K.bush(-30, -51, 6); }
      if (L > 2) { K.line(roof, 4.5, [-17, -30, -15, -74]); K.line(roof, 4.5, [17, -30, 15, -74]); K.poly(roof, [-27, -78, -25, -84, 0, -80, 25, -84, 27, -78, 0, -74]); K.line(roof, 3, [-18, -66, 18, -66]); A_tree(g, 44, -24, 54, fx.bloom, 5); }
    },
    table(g, K, L, roof, fx) {
      K.shadow(46);
      if (L > 2) { [[-44, -12], [44, -12]].forEach(([x, y]) => K.line('#7a5038', 3.4, [x, y, x, -64])); [[-30, -30], [30, -30]].forEach(([x, y]) => K.line('#7a5038', 2.6, [x, y, x, -70])); K.line('#8d6245', 4, [-48, -64, 48, -64]); K.poly(roof, [-52, -64, -32, -80, 32, -80, 52, -64]); for (let i = 0; i < 9; i++) K.bush(-40 + i * 10, -64 + (i % 2) * 3, 5); [-30, -10, 14, 32].forEach((x, i) => K.ell(['#ffd2df', '#fff8e6', '#ffe07a', '#ffd2df'][i], x, -63, 2.4, 2.4)); }
      K.box('#a9744c', -38, -28, 76, 5); K.box('#b9845a', -38, -5, 76, 5);
      K.box(L > 1 ? '#fbf3e0' : '#c99a66', -36, -20, 72, 9, 3); if (L > 1) for (let x = -34; x < 34; x += 9) K.poly(roof, [x, -11.5, x + 8, -11.5, x + 4, -6]); K.line('#7a5038', 2.5, [-30, -11, -32, 0]); K.line('#7a5038', 2.5, [30, -11, 32, 0]);
      K.ell('#e0a24e', -18, -22, 6, 3.4); K.box('#6fb7c9', 8, -27, 6, 8, 2);
      if (L > 1) { K.ell('#fff8e6', -2, -21, 7, 2.6); [-4, 0, 3].forEach((d) => K.ell('#e2573f', d, -23, 2.2, 2.2)); K.ell('#fff8e6', 24, -20, 7, 2.6); K.ell('#8cc466', 24, -22, 4, 2.4); g.strokeStyle = '#8a7468'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-46, -52); g.quadraticCurveTo(0, -36, 46, -52); g.stroke(); K.line('#7a5038', 2, [-46, -52, -46, -2]); K.line('#7a5038', 2, [46, -52, 46, -2]); [-24, 0, 24].forEach((x) => K.lamp(x, x ? -40 : -37)); }
    },
    kiosque(g, K, L, roof, fx) {
      K.shadow(42);
      K.poly('#a9744c', [-38, -14, -26, -22, 26, -22, 38, -14, 38, -4, 26, 3, -26, 3, -38, -4]); K.poly('#d0a06a', [-38, -14, -26, -22, 26, -22, 38, -14, 26, -8, -26, -8]); [-26, 26].forEach((x) => K.line('#6d4a3b', 1.4, [x, -8, x, 3]));
      const lute = (x, y) => { K.line('#6d4a3b', 2.2, [x, y - 8, x + 7, y - 20]); K.ell('#d9904c', x, y - 5, 6, 7); K.ell('#4a2a28', x, y - 6, 2, 2); };
      if (L === 1) { K.box('#8d6245', -18, -24, 12, 8); lute(10, -13); }
      else {
        [-30, -12, 12, 30].forEach((x) => K.line('#fbf0d4', 3.6, [x, -13, x, -52]));
        K.line('#d9c09c', 2, [-32, -24, 32, -24]); lute(-14, -10); K.ell('#e2573f', 14, -17, 8, 5); K.ell('#fff3d8', 14, -21, 8, 3);
        K.F(roof, () => { g.moveTo(-44, -50); g.quadraticCurveTo(-16, -60, 0, -84); g.quadraticCurveTo(16, -60, 44, -50); g.quadraticCurveTo(0, -42, -44, -50); g.closePath(); }); K.line('rgba(255,255,255,0.4)', 1.2, [0, -82, -20, -50]); K.line('rgba(70,45,52,0.35)', 1.2, [0, -82, 18, -50]); K.ell('#f6cc58', 0, -87, 3.6);
      }
      if (L > 2) { ['#f6cc58', '#e2573f', '#6fb7c9', '#fff8e6', '#8cc466', '#f3a6bd', '#f6cc58'].forEach((c, i) => K.poly(c, [-36 + i * 10.5, -48, -28 + i * 10.5, -48, -32 + i * 10.5, -40])); K.lamp(-38, -38); K.lamp(38, -38); K.flag(0, -88, '#e2573f'); K.bush(-44, -1, 8); K.bush(44, 0, 8); fx.notes.push([22, -40]); }
    }
  };
  const A_tree = (g, x, y, s, cols, seed) => LS.Anime.tree(g, x, y, s, cols, seed, {});

  // Une construction peinte dans son propre calque, avec ses lumières et fumées.
  function sprite(id, level, roofI, px, season) {
    const A = LS.Anime, S = A.SEASONS[season], L = A.layer(180, 170, px), g = L.g;
    const fx = { win: [], lamp: [], smoke: [], fire: [], notes: [], leaf: S.leaf, bloom: (season === 'summer' ? A.SEASONS.autumn.bloom : S.bloom).map(A.hex) };
    g.translate(90, 145);
    PAINT[id](g, kit(g, fx), level, ROOFS[roofI][0], fx);
    if (season === 'winter') { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const d = g.getImageData(0, 0, L.c.width, L.c.height), a = d.data, w = L.c.width, n = Math.round(3.2 * px);
      for (let x = 0; x < w; x++) for (let y = 0, air = n; y < L.c.height; y++) { const i = (y * w + x) * 4; if (a[i + 3] < 120) air = 0; else if (air < n) { a[i] = 248; a[i + 1] = 251; a[i + 2] = 255; air++; } } g.putImageData(d, 0, 0); g.restore(); }
    return { c: L.c, fx };
  }

  /* ---------- Le vallon ---------- */
  const riverPts = [[268, 150], [232, 178], [244, 232], [196, 250], [200, 300]];
  function ground(px, season, tone, st) {
    const A = LS.Anime, S = A.SEASONS[season], Tn = A.TONES[tone], L = A.layer(W, H, px), g = L.g, R = A.rng(41), css = A.css, mix = A.mix, winter = season === 'winter';
    const sky = g.createLinearGradient(0, 0, 0, HZ + 10); sky.addColorStop(0, Tn.top); sky.addColorStop(0.55, Tn.mid); sky.addColorStop(1, Tn.bot); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    if (tone === 'night') for (let i = 0; i < 70; i++) { g.fillStyle = css('#fff8e0', 0.3 + R() * 0.65); g.beginPath(); g.arc(R() * W, R() * 90, 0.4 + R(), 0, TAU); g.fill(); }
    A.cumulus(g, -30, 112, 190, 80, Tn, 7, px); A.cumulus(g, 250, 104, 170, 62, Tn, 23, px);
    // montagnes et collines lointaines
    const ridge = (y, amp, f, p, c) => { g.fillStyle = css(c); g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 6; x += 6) g.lineTo(x, y - amp * Math.abs(Math.sin(x * f + p)) - amp * 0.35 * Math.sin(x * f * 2.7 + p * 2)); g.lineTo(W, H); g.fill(); };
    ridge(128, 46, 0.014, 1.1, mix(A.toned(winter ? '#b9cbe0' : '#6f9fc8', Tn), Tn.haze, 0.35));
    ridge(146, 26, 0.021, 2.9, mix(A.toned(winter ? '#d5e2ea' : '#6f9d86', Tn), Tn.haze, 0.28));
    ridge(158, 12, 0.033, 0.4, mix(A.toned(S.base, Tn), Tn.haze, 0.22));
    for (let i = 0; i < 60; i++) { const x = R() * W, y = 150 + R() * 10; A.tree(g, x, y + 5, 14 + R() * 10, S.leaf.map((c) => mix(A.toned(c, Tn), Tn.haze, 0.18)), 100 + i, { kind: 'pine' }); }
    // fond du vallon
    const fl = g.createLinearGradient(0, 158, 0, H); fl.addColorStop(0, css(mix(S.lit, '#fff4c8', 0.25))); fl.addColorStop(0.35, S.base); fl.addColorStop(1, css(mix(S.base, S.dark, 0.6)));
    g.fillStyle = fl; g.beginPath(); g.moveTo(0, 166); for (let x = 0; x <= W; x += 8) g.lineTo(x, 162 + Math.sin(x * 0.02) * 6 + Math.sin(x * 0.071) * 2); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    for (let i = 0; i < 34; i++) { const x = R() * W, y = 172 + R() * 320; A.dab(g, x, y, 26 + R() * 50, 6 + R() * 10, -0.08 + R() * 0.16, R() > 0.5 ? S.lit : S.dark, 0.2); }
    for (let i = 0; i < 1500; i++) { const y = 168 + R() * 332, k = scaleAt(y); A.dab(g, R() * W, y, (2 + R() * 3) * k, 0.8 * k, -1.2 + R() * 0.5, R() > 0.45 ? S.lit : S.dark, 0.45); }
    // rivière
    const river = (w0, c) => { for (let i = 0; i < riverPts.length - 1; i++) { const a = riverPts[i], b = riverPts[i + 1]; g.strokeStyle = c; g.lineCap = 'round'; g.lineWidth = w0 * (0.5 + i * 0.28); g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(a[0] + (i % 2 ? -18 : 18), (a[1] + b[1]) / 2, b[0], b[1]); g.stroke(); } g.fillStyle = c; g.beginPath(); g.ellipse(196, 303, w0 * 2.4, w0 * 0.9, 0, 0, TAU); g.fill(); };
    river(13, css(winter ? '#b9cedb' : '#d9c58f')); river(9, winter ? '#a9d4e8' : '#62b8d8'); river(3, 'rgba(255,255,255,0.35)');
    // sentiers vers chaque construction
    const path = (a, b, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo((a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.18, (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.1, b[0], b[1]); g.stroke(); };
    const sand = winter ? '#e4e2e2' : '#e6cf9c', edge = winter ? '#c3cbd6' : '#c4a26c';
    const roads = st.buildings.filter((b) => b.level).map((b) => SLOTS[b.slot]); roads.push([200, 500]);
    [[11, edge], [8, sand]].forEach(([w, c]) => roads.forEach((p) => path(SQUARE, [p[0], p[1] + 2], w, c)));
    g.fillStyle = edge; g.beginPath(); g.ellipse(SQUARE[0], SQUARE[1], 56, 25, 0, 0, TAU); g.fill(); g.fillStyle = sand; g.beginPath(); g.ellipse(SQUARE[0], SQUARE[1], 52, 22, 0, 0, TAU); g.fill();
    for (let i = 0; i < 46; i++) { const a = R() * TAU, d = Math.sqrt(R()); A.dab(g, SQUARE[0] + Math.cos(a) * d * 48, SQUARE[1] + Math.sin(a) * d * 20, 2.6, 1.6, 0, R() > 0.5 ? edge : '#fff3d0', 0.7); }
    // emplacements encore libres : herbe fauchée et petit piquet
    const used = new Set(st.buildings.filter((b) => b.level).map((b) => b.slot));
    SLOTS.forEach((p, i) => { if (used.has(i)) return; const k = scaleAt(p[1]); A.dab(g, p[0], p[1] - 4 * k, 34 * k, 11 * k, 0, mix(S.lit, '#e8d8a0', 0.4), 0.55); g.strokeStyle = '#8d6245'; g.lineWidth = 2.4 * k; g.beginPath(); g.moveTo(p[0] - 14 * k, p[1]); g.lineTo(p[0] - 14 * k, p[1] - 11 * k); g.stroke(); g.fillStyle = '#d9b27a'; g.fillRect(p[0] - 20 * k, p[1] - 15 * k, 13 * k, 7 * k); });
    // fleurs, pierres
    if (!winter) for (let i = 0; i < 230; i++) { const y = 180 + R() * 318, x = R() * W, k = scaleAt(y); if (Math.hypot(x - SQUARE[0], (y - SQUARE[1]) * 2) < 70) continue; A.dab(g, x, y, 1.7 * k, 1.4 * k, 0, S.fl[i % 3], 0.95); }
    // lisière : arbres de chaque côté
    const bloom = S.bloom.map(A.hex), leaf = S.leaf.map(A.hex);
    [[14, 186, 46, 0], [388, 182, 50, 0], [6, 238, 62, 1], [396, 252, 66, 2], [378, 178, 34, 0], [142, 178, 26, 0], [4, 392, 80, 0], [398, 402, 84, 1], [2, 506, 104, 2], [400, 514, 112, 0], [258, 514, 56, 1]].forEach(([x, y, s, k], i) => A.tree(g, x, y, s, k === 2 && S.bloomShare ? bloom : leaf, 60 + i, { kind: k === 0 ? 'pine' : 'round' }));
    return L.c;
  }

  /* ---------- Habitants ---------- */
  const LANES = [[96, 176, 236], [224, 318, 238], [78, 178, 296], [228, 330, 298], [96, 180, 352], [228, 312, 356], [160, 262, 414], [112, 290, 424], [190, 290, 444]];
  function walker(i, t) { const l = LANES[i % LANES.length], w = 0.11 + (i % 4) * 0.025, a = t * w + i * 2.3; return { x: lerp(l[0], l[1], 0.5 + 0.5 * Math.sin(a)), y: l[2] + Math.sin(a * 3 + i) * 4, dir: Math.cos(a) >= 0 ? 1 : -1 }; }
  const DECO_AT = [[26, 278], [140, 228], [262, 224], [374, 288], [122, 318], [282, 318], [26, 352], [376, 360], [240, 396], [224, 488], [100, 492], [280, 496]];

  // Monde complet prêt à animer. o : { season, tone, px, state, spirits, companion, hero, gear, metaphor, seasons }
  function world(o) {
    const A = LS.Anime, st = o.state, bg = o.bg || ground(o.px, o.season, o.tone, st), night = o.tone === 'night', evening = night || o.tone === 'dusk', winter = o.season === 'winter';
    const items = st.buildings.filter((b) => b.level).map((b) => { const p = SLOTS[b.slot], k = scaleAt(p[1]); return { b, x: p[0], y: p[1], k, s: sprite(b.id, b.level, b.roof, o.px * k * 1.02, o.season) }; });
    const R = A.rng(9), parts = Array.from({ length: winter ? 80 : 30 }, () => ({ x: R() * W, y: R() * H, v: 8 + R() * 14, p: R() * 9, s: 1 + R() * 1.8 }));
    const fires = st.built < 3;
    function draw(g, t) {
      g.drawImage(bg, 0, 0, W, H);
      // reflets de la rivière, oiseaux ou astre
      g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1.2; g.lineCap = 'round';
      for (let i = 0; i < 9; i++) { const u = (t * 0.06 + i / 9) % 1, k = u * (riverPts.length - 1), j = Math.floor(k), a = riverPts[j], b = riverPts[j + 1], f = k - j, x = lerp(a[0], b[0], f) + Math.sin(i * 7) * 3, y = lerp(a[1], b[1], f); g.globalAlpha = Math.sin(u * Math.PI); g.beginPath(); g.moveTo(x - 2.5, y); g.lineTo(x + 2.5, y); g.stroke(); }
      g.globalAlpha = 1;
      // acteurs triés par profondeur
      const list = [];
      items.forEach((it) => list.push({ y: it.y, f: () => g.drawImage(it.s.c, it.x - 90 * it.k, it.y - 145 * it.k, 180 * it.k, 170 * it.k) }));
      (o.seasons || []).forEach((m) => { const p = DECO_AT[m], k = scaleAt(p[1]); list.push({ y: p[1], f: () => LS.saisonsLogic.art(g, m, p[0], p[1], 37 * k, t, evening) }); });
      (o.spirits || []).slice(0, 9).forEach((id, i) => { const w = walker(i, t), k = scaleAt(w.y); list.push({ y: w.y, f: () => { g.fillStyle = 'rgba(28,52,48,0.2)'; g.beginPath(); g.ellipse(w.x, w.y, 8 * k, 2.4 * k, 0, 0, TAU); g.fill(); A.spirit(g, id, w.x, w.y - 16 * k - Math.abs(Math.sin(t * 3 + i)) * 3, 33 * k, t || 0.01); } }); });
      if (o.companion) { const a = t * 0.34, x = 160 + Math.sin(a) * 26, y = 350 + Math.sin(a * 2) * 6; list.push({ y, f: () => A.companion(g, { kind: o.companion.kind, stage: o.companion.stage, x, y, s: 30, t, run: false, dir: Math.cos(a) >= 0 ? 1 : -1, still: !t }) }); }
      const wave = o.waveAt != null && t - o.waveAt < 2.4 || (t % 9) < 2.4;
      list.push({ y: 344, f: () => A.person(g, { x: 236, y: 344, h: 52, dir: -1, t, pose: wave ? 'wave' : 'idle', hero: o.hero, gear: o.gear, metaphor: o.metaphor, wind: 0.5, still: !t }) });
      // le feu de la place (et la tente des débuts)
      list.push({ y: 334, f: () => {
        const x = 194, y = 334; g.fillStyle = 'rgba(28,52,48,0.22)'; g.beginPath(); g.ellipse(x, y, 17, 5, 0, 0, TAU); g.fill();
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.fillStyle = i % 2 ? '#a8a298' : '#c4beb2'; g.beginPath(); g.ellipse(x + Math.cos(a) * 12, y - 1 + Math.sin(a) * 4.4, 4, 3, 0, 0, TAU); g.fill(); }
        g.strokeStyle = '#6d4a3b'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x + 8, y - 5); g.moveTo(x + 9, y); g.lineTo(x - 8, y - 5); g.stroke();
        [['#f26a3c', 9, 21], ['#ffa53c', 6.5, 15], ['#ffe27a', 3.5, 9]].forEach(([c, w, h], i) => { const f = Math.sin(t * 9 + i * 2) * 2, s = Math.sin(t * 6 + i) * 1.6; g.fillStyle = c; g.beginPath(); g.moveTo(x - w, y - 3); g.quadraticCurveTo(x - w, y - h * 0.6, x + s, y - h - f); g.quadraticCurveTo(x + w, y - h * 0.6, x + w, y - 3); g.quadraticCurveTo(x, y + 1, x - w, y - 3); g.fill(); });
      } });
      if (fires) list.push({ y: 320, f: () => {
        const x = 140, y = 326, F = (c, p) => { g.beginPath(); p.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](x + v[0], y + v[1])); g.closePath(); g.strokeStyle = '#4a3337'; g.lineWidth = 1.4; g.lineJoin = 'round'; g.stroke(); g.fillStyle = c; g.fill(); };
        g.fillStyle = 'rgba(28,52,48,0.25)'; g.beginPath(); g.ellipse(x + 8, y, 38, 7, 0, 0, TAU); g.fill();
        F('#f0ddb0', [[-34, 0], [-6, -48], [22, 0]]); F('#d9bd84', [[-6, -48], [22, 0], [38, -8], [8, -52]]); F('#7a3f3a', [[-15, 0], [-6, -32], [3, 0]]); F('#c9533f', [[-15, 0], [-6, -32], [-10, -2], [-13, 2]]);
        g.strokeStyle = '#6d4a3b'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 6, y - 48); g.lineTo(x - 6, y - 62); g.stroke(); g.fillStyle = '#e2573f'; g.beginPath(); g.moveTo(x - 6, y - 62); g.lineTo(x + 7 + Math.sin(t * 3) * 2, y - 58); g.lineTo(x - 6, y - 54); g.fill();
      } });
      list.sort((a, b) => a.y - b.y).forEach((a) => a.f());
      // lumière de l'heure sur le vallon
      if (o.tone !== 'day') { const c = night ? '88,112,194' : o.tone === 'dusk' ? '255,200,170' : '255,218,214'; g.globalCompositeOperation = 'multiply'; const gr = g.createLinearGradient(0, 130, 0, 172); gr.addColorStop(0, 'rgba(' + c + ',0)'); gr.addColorStop(1, 'rgba(' + c + ',1)'); g.fillStyle = gr; g.fillRect(0, 130, W, H - 130); g.globalCompositeOperation = 'source-over'; }
      // astre
      const sx = 318, sy = 46; A.glow(g, sx, sy, 70, Tn().sun, night ? 0.3 : 0.6); g.fillStyle = Tn().sun; g.beginPath(); g.arc(sx, sy, night ? 13 : 16, 0, TAU); g.fill(); if (night) { g.fillStyle = Tn().top; g.beginPath(); g.arc(sx + 6, sy - 4, 11, 0, TAU); g.fill(); }
      // fenêtres, lampes, feux, fumées
      items.forEach((it) => {
        const X = (v) => it.x + v * it.k, Y = (v) => it.y + v * it.k, fx = it.s.fx;
        if (evening) { fx.win.forEach(([x, y, w, h]) => { g.fillStyle = '#ffd978'; g.fillRect(X(x), Y(y), w * it.k, h * it.k); g.fillStyle = 'rgba(150,90,40,0.6)'; g.fillRect(X(x + w / 2) - 0.4, Y(y), 0.8, h * it.k); }); g.globalCompositeOperation = 'lighter'; fx.win.forEach(([x, y, w, h]) => A.glow(g, X(x + w / 2), Y(y + h / 2), 17 * it.k, '#ffab46', 0.3)); fx.lamp.forEach(([x, y], i) => { A.glow(g, X(x), Y(y), 22 * it.k, '#ffb851', 0.55 + Math.sin(t * 3 + i) * 0.05); g.fillStyle = '#fff0b8'; g.beginPath(); g.arc(X(x), Y(y), 2.4 * it.k, 0, TAU); g.fill(); }); g.globalCompositeOperation = 'source-over'; }
        fx.fire.forEach(([x, y], i) => { g.globalCompositeOperation = 'lighter'; A.glow(g, X(x), Y(y), (evening ? 30 : 15) * it.k, '#ff9a3c', (evening ? 0.5 : 0.3) + Math.sin(t * 8 + i) * 0.06); g.globalCompositeOperation = 'source-over'; });
        fx.smoke.forEach(([x, y], i) => { for (let j = 0; j < 5; j++) { const u = (t * 0.17 + j / 5 + i * 0.37) % 1; g.fillStyle = 'rgba(' + (night ? '170,185,225' : '255,252,246') + ',' + (0.62 * (1 - u)).toFixed(2) + ')'; g.beginPath(); g.arc(X(x) + Math.sin(u * 5 + j) * 4 + u * u * 14, Y(y) - u * 34 * it.k, (2 + u * 5.5) * it.k, 0, TAU); g.fill(); } });
        fx.notes.forEach(([x, y]) => { for (let j = 0; j < 3; j++) { const u = (t * 0.22 + j / 3) % 1, nx = X(x) + Math.sin(u * 7 + j) * 6 + u * 10, ny = Y(y) - u * 30; g.globalAlpha = Math.sin(u * Math.PI); g.fillStyle = g.strokeStyle = evening ? '#ffe9a6' : '#4a3a5a'; g.lineWidth = 1; g.beginPath(); g.ellipse(nx, ny, 2.4, 1.8, -0.4, 0, TAU); g.fill(); g.beginPath(); g.moveTo(nx + 2, ny); g.lineTo(nx + 2, ny - 8); g.lineTo(nx + 6, ny - 6); g.stroke(); g.globalAlpha = 1; } });
      });
      g.globalCompositeOperation = 'lighter'; A.glow(g, 194, 324, evening ? 62 : 26, '#ff9a3c', evening ? 0.42 + Math.sin(t * 7) * 0.04 : 0.25); g.globalCompositeOperation = 'source-over';
      // air de saison : neige, pétales, feuilles ou lucioles
      parts.forEach((p, i) => {
        if (night && !winter) { if (i > 24) return; const x = p.x + Math.sin(t * 0.5 + p.p) * 16, y = 200 + (p.y % 280) + Math.cos(t * 0.7 + p.p) * 10, a = 0.3 + 0.7 * Math.abs(Math.sin(t * 1.4 + p.p)); A.glow(g, x, y, 7, '#dcf77a', 0.8 * a); g.fillStyle = '#f7ffc4'; g.fillRect(x - 0.8, y - 0.8, 1.6, 1.6); return; }
        const y = (p.y + t * p.v * (winter ? 1.4 : 1)) % H, x = (p.x + Math.sin(t * 0.8 + p.p) * 14 + t * 4) % W;
        if (winter) { g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(x, y, p.s, 0, TAU); g.fill(); return; }
        if (i > (o.season === 'summer' ? 7 : 18)) return;
        if (o.season === 'summer') { const bx = p.x + Math.sin(t * 0.6 + p.p) * 34, by = 210 + (p.y % 250) + Math.sin(t * 1.1 + p.p) * 16, f = 0.35 + Math.abs(Math.sin(t * 9 + i)) * 0.65; g.fillStyle = ['#fff3a0', '#ffffff', '#f7b0c8'][i % 3]; [-1, 1].forEach((d) => { g.beginPath(); g.ellipse(bx + d * 2.6 * f, by, 2.8 * f, 2.2, d * 0.5, 0, TAU); g.fill(); }); return; }
        g.fillStyle = o.season === 'spring' ? '#ffd3de' : i % 2 ? '#e9a04c' : '#c9603f'; g.beginPath(); g.ellipse(x, y, p.s * 1.7, p.s * (0.4 + Math.abs(Math.sin(t * 2 + p.p)) * 0.6), t + p.p, 0, TAU); g.fill();
      });
    }
    const Tn = () => A.TONES[o.tone];
    return { draw, items, bg, free: (keep) => { if (!keep) bg.width = bg.height = 0; items.forEach((i) => { i.s.c.width = i.s.c.height = 0; }); } };
  }
  LS.refugeArt = { world, sprite };

  /* ---------- Écran ---------- */
  if (!APP.camp || !root.document) return;
  const esc = (s) => APP.esc(s);
  const fill = (s, v) => { const r = T(s).replace(/\{(\w+)\}/g, (_, k) => v[k]); return LS.i18n && LS.i18n.plural ? LS.i18n.plural(r) : r; };
  const save = (prof) => { if (APP.store) APP.store.save(); APP.emit('camp', { prof }); };
  const still = () => !!(APP.reducedMotion && APP.reducedMotion());

  function inhabitants(prof) {
    let spirits = [], companion = null, hero = {}, gear = null, metaphor = 'classic';
    try { spirits = LS.spiritsLogic.list(prof).filter((s) => s.found).map((s) => s.id); } catch (e) { /* sans esprits */ }
    try { hero = LS.Hero.clean(plain(prof.game) && prof.game.hero || { g: prof.sex === 'F' ? 'f' : prof.sex === 'M' ? 'm' : 'x' }); metaphor = (LS.Adventure && LS.Adventure.metaOf && LS.Adventure.metaOf(prof)) || 'classic'; const g = hero.gear && hero.gear[metaphor]; gear = g && g !== 'horse' && g !== 'drone' ? g : null; } catch (e) { /* héros neutre */ }
    try { const c = APP.rewards.state(prof).companion; if (c && LS.SceneAnime) companion = { kind: LS.SceneAnime.logic.kindOf(c.species, metaphor), stage: clamp(Math.floor(+c.stage || 1), 1, 5) }; } catch (e) { /* sans compagnon */ }
    return { spirits, companion, hero, gear, metaphor };
  }

  function open(prof, opts) {
    const A = LS.Anime, now = (opts && opts.now) || new Date();
    let st = state(prof, now); const ssn = () => (LS.saisonsLogic ? Object.keys(LS.saisonsLogic.sync(prof, now).got).map(Number) : []);
    const seasons = ssn(), season = A.seasonOfMonth(now.getMonth()), tone = toneOfHour(now.getHours()), who = inhabitants(prof);
    prof.game.refuge.seen = st.total; save(prof);
    const back = APP.sheet(T('Le Refuge'), `<div class="gf rf"><p class="rf-line"></p><div class="rf-stage"><canvas role="img"></canvas></div><p class="rf-hint"></p><div class="rf-card" aria-live="polite" hidden></div><h3 class="gf-title">${esc(T('Les constructions'))}</h3><ul class="rf-list"></ul></div>`);
    const cv = back.querySelector('.rf-stage canvas'), g = cv.getContext('2d'), card = back.querySelector('.rf-card'), list = back.querySelector('.rf-list'), line = back.querySelector('.rf-line'), hint = back.querySelector('.rf-hint');
    let V = null, px = 0, t = 0, last = 0, raf = 0, vis = true, dead = false, sel = null, moving = false;
    // Le sol n'est repeint que si un emplacement ou la taille change (pas pour une couleur de toit)
    let bgKey = '', cost = 0;
    const build = () => { const k = px + ':' + st.buildings.map((b) => (b.level ? b.slot : '-')).join(), bg = V && k === bgKey ? V.bg : null; if (V) V.free(!!bg); V = world(Object.assign({ state: st, season, tone, px, seasons, bg }, who)); bgKey = k; };
    function size() { const w = cv.clientWidth || 340, p = Math.min(2.5, (w / W) * Math.min(2, root.devicePixelRatio || 1)); if (Math.abs(p - px) > 0.02 || !V) { px = p; cv.width = Math.round(W * p); cv.height = Math.round(H * p); build(); } }
    function frame() {
      size(); g.setTransform(px, 0, 0, px, 0, 0); V.draw(g, still() ? 0 : t);
      if (moving) SLOTS.forEach((p, i) => { const k = scaleAt(p[1]); g.save(); g.setLineDash([5, 4]); g.lineWidth = 2.4; g.strokeStyle = sel && sel.slot === i ? '#ffd45c' : '#ffffff'; g.fillStyle = 'rgba(40,30,60,0.28)'; g.beginPath(); g.ellipse(p[0], p[1] - 6 * k, 32 * k, 14 * k, 0, 0, TAU); g.fill(); g.stroke(); g.setLineDash([]); g.fillStyle = '#fff'; g.font = '700 ' + Math.round(14 * k) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), p[0], p[1] - 6 * k); g.restore(); });
    }
    const gone = () => !cv.isConnected;
    function loop(n) { raf = 0; if (dead) return; if (gone()) return stop(); const raw = last ? (n - last) / 1000 : 0.033; if (!last || raw >= Math.max(0.028, Math.min(0.12, cost / 500))) { /* téléphone lent : moins d'images, l'écran reste réactif */ last = n; t += Math.min(0.12, raw); try { const a = performance.now(); frame(); cost = cost * 0.8 + (performance.now() - a) * 0.2; } catch (e) { console.error('refuge', e); return stop(); } } kick(); }
    function kick() { if (!raf && !dead && vis && !document.hidden && !still()) raf = requestAnimationFrame(loop); }
    function redraw() { if (still()) frame(); else kick(); }
    const onVis = () => { last = 0; if (gone()) stop(); else kick(); };
    let io = null, ro = null;
    function stop() { dead = true; if (raf) cancelAnimationFrame(raf); raf = 0; if (io) io.disconnect(); if (ro) ro.disconnect(); document.removeEventListener('visibilitychange', onVis); if (V) V.free(); V = null; }
    const sheetEl = back; const watch = new MutationObserver(() => { if (!sheetEl.isConnected) { watch.disconnect(); stop(); } }); watch.observe(document.body, { childList: true });

    const stars = (n) => `<span class="rf-stars" role="img" aria-label="${esc(fill('Niveau {n} sur 3', { n }))}">${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}">${i < n ? '★' : '☆'}</i>`).join('')}</span>`;
    const progress = (b) => (b.next ? fill(b.level ? '{n} jour(s) de plus pour le niveau {l}.' : '{n} jour(s) de plus pour le construire.', { n: b.next - b.days, l: b.level + 1 }) : T('Niveau maximal. Merci pour tous ces jours.'));
    function words() {
      line.textContent = st.built ? fill('{n} construction(s) sur 12. Rien ne se dégrade : chaque jour compte pour toujours.', { n: st.built }) : T('Une tente, un feu, et tout un vallon à peupler. Ta première construction arrive après 3 jours d’un même geste.');
      hint.textContent = moving ? T('Touche un emplacement pour y poser la construction.') : st.built ? T('Touche une construction pour connaître son histoire.') : '';
      cv.setAttribute('aria-label', fill('Ton hameau dans le vallon : {n} construction(s).', { n: st.built }));
    }
    function fiche() {
      if (!sel) { card.hidden = true; return; }
      const b = sel, stat = STAT[b.stat];
      card.hidden = false;
      card.innerHTML = `<div class="rf-head"><h4>${esc(T(b.name))}</h4>${stars(b.level)}</div><p>${esc(T(b.story))}</p><p class="rf-grow"><b>${esc(T(stat[0]))}</b> ${esc(T('grandit quand tu prends le temps de'))} ${esc(T(stat[1]))}.</p><p class="rf-prog">${esc(progress(b))}</p>${b.level ? `<div class="rf-roofs" role="group" aria-label="${esc(T('Couleur du toit'))}">${ROOFS.map((r, i) => `<button type="button" data-roof="${i}" style="--c:${r[0]}" aria-pressed="${b.roof === i}" aria-label="${esc(T(r[1]))}"></button>`).join('')}</div><button type="button" class="gf-btn alt" data-move aria-pressed="${moving}">${esc(T(moving ? 'Annuler le déplacement' : 'Changer d’emplacement'))}</button>${moving ? `<div class="rf-spots" role="group" aria-label="${esc(T('Emplacements'))}">${SLOTS.map((p, i) => `<button type="button" data-spot="${i}" aria-pressed="${b.slot === i}">${i + 1}</button>`).join('')}</div>` : ''}` : ''}`;
    }
    let levels = ''; const drawn = {};
    function rows() {
      const lv = st.buildings.map((b) => b.level).join();
      if (lv !== levels) { levels = lv; Object.keys(drawn).forEach((k) => delete drawn[k]); list.innerHTML = st.buildings.map((b) => `<li><button type="button" data-b="${b.id}" class="${b.level ? '' : 'locked'}"><canvas width="132" height="120" aria-hidden="true"></canvas><span><b>${esc(T(b.name))}</b>${b.level ? stars(b.level) : `<em>${esc(progress(b))}</em>`}<small>${esc(T(STAT[b.stat][0]))}</small></span></button></li>`).join(''); }
      list.querySelectorAll('[data-b]').forEach((el) => { const b = st.buildings.find((x) => x.id === el.dataset.b); if (drawn[b.id] === b.roof) return; drawn[b.id] = b.roof; const s = sprite(b.id, b.level || 3, b.roof, 1.5, season), c = el.querySelector('canvas').getContext('2d'); c.clearRect(0, 0, 132, 120); c.drawImage(s.c, 30, 40, 210, 191, 0, 0, 132, 120); s.c.width = s.c.height = 0; if (!b.level) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(94,86,100,0.9)'; c.fillRect(0, 0, 132, 140); } });
    }
    function refresh() { const id = sel && sel.id; st = state(prof, now); sel = st.buildings.find((b) => b.id === id) || null; save(prof); build(); words(); fiche(); rows(); redraw(); }
    const choose = (id) => { sel = st.buildings.find((b) => b.id === id); moving = false; words(); fiche(); redraw(); };
    const drop = (slot) => { moving = false; if (move(prof, sel.id, slot, now)) refresh(); };
    // La fiche est redessinée : le focus clavier reste sur le même bouton
    const focusIn = (q) => { const f = card.querySelector(q); if (f) f.focus({ preventScroll: true }); };
    cv.addEventListener('click', (e) => {
      if (!V) return;
      const r = cv.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
      if (moving && sel) { let best = 0, d = 1e9; SLOTS.forEach((p, i) => { const q = Math.hypot(x - p[0], y - p[1] + 8); if (q < d) { d = q; best = i; } }); if (d < 50) drop(best); return; }
      if (Math.abs(x - 236) < 18 && y > 290 && y < 350) { V.wave = t; t = Math.ceil(t / 9) * 9; redraw(); return; }
      const hit = V.items.filter((it) => Math.abs(x - it.x) < 46 * it.k && y < it.y + 8 && y > it.y - 88 * it.k).sort((a, b) => b.y - a.y)[0];
      if (hit) { choose(hit.b.id); card.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' }); } else { sel = null; fiche(); }
    });
    back.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.b) { choose(b.dataset.b); card.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' }); }
      else if (b.dataset.roof != null && sel) { if (paint(prof, sel.id, +b.dataset.roof)) refresh(); focusIn(`[data-roof="${b.dataset.roof}"]`); }
      else if (b.dataset.move != null) { moving = !moving; words(); fiche(); focusIn('[data-move]'); redraw(); if (moving) cv.scrollIntoView({ block: 'center' }); }
      else if (b.dataset.spot != null && sel) { drop(+b.dataset.spot); focusIn('[data-move]'); }
    });
    words(); rows(); line.tabIndex = -1; line.focus({ preventScroll: true });
    requestAnimationFrame(() => { if (dead || gone()) return; frame(); if (root.IntersectionObserver) { io = new IntersectionObserver((es) => { vis = es[es.length - 1].isIntersecting; last = 0; kick(); }); io.observe(cv); } if (root.ResizeObserver) { ro = new ResizeObserver(() => redraw()); ro.observe(cv); } document.addEventListener('visibilitychange', onVis); kick(); });
    return back;
  }
  APP.refuge = { open: (prof, opts) => open(prof || APP.active(), opts) };

  APP.camp.add({
    id: 'refuge', order: 50, title: 'Le Refuge',
    icon: 'M3 11l9-7 9 7M5.500 9.500V20h13V9.500M10 20v-5h4v5',
    sub: (p) => { const n = state(p).built; return n ? fill('{n} construction(s) dans ton vallon', { n }) : 'Une tente, un feu, un vallon'; },
    badge: (p) => (state(p).fresh ? 'Nouveau' : ''),
    open
  });
})(typeof window !== 'undefined' ? window : globalThis);
