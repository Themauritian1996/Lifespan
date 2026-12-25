/* Lifespan — niveaux, titres, badges, XP, quêtes perso, rappels, défis du jour. Partie de LS.app (MASTER.md §8). */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {};
  const { LOC, esc, store } = APP;
  const $ = (...a) => APP.$(...a);
  const active = (...a) => APP.active(...a);
  const icon = (...a) => APP.icon(...a);
  const toast = (...a) => APP.toast(...a);
  const todayKey = (...a) => APP.todayKey(...a);

  /* ---------- Gamification ---------- */
  const levelOf = (xp) => Math.floor(Math.sqrt(xp / 60)) + 1;
  const xpFor = (lvl) => 60 * Math.pow(lvl - 1, 2);
  function streak(prof, now) {
    if (LS.Rewards) {
      const d = now || todayKey();
      if (prof && prof.game && prof.game.wallet && prof.game.wallet.freezes > 0) {
        const fr = LS.Rewards.applyAutoFreezes(prof, d);
        if (fr.applied.length) {
          toast('Gel de série utilisé · ta série continue !');
          if (APP.emit) APP.emit('rewards', { prof, kind: 'freeze', days: fr.applied });
        }
      }
      return LS.Rewards.streak(prof, d);
    }
    if (!prof || !prof.checkins) return 0;
    let n = 0; const d = now ? new Date(now) : new Date();
    if (!prof.checkins[todayKey(d)]) d.setDate(d.getDate() - 1);
    while (prof.checkins[todayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  const TITLES = ['Éveil', 'Initié·e', 'Explorateur·rice', 'Régulier·ère', 'Athlète du quotidien', 'Stratège', 'Architecte de vie', 'Maître du temps', 'Légende'];
  // Rangs : un palier tous les 2 niveaux (niveau 1, 3, 5…) ; les noms passent par APP.word('rank_N', …) pour l'univers actif
  const rankIdx = (lvl) => Math.min(TITLES.length - 1, Math.floor((Math.max(1, lvl) - 1) / 2));
  const rankName = (i) => { const n = APP.word('rank_' + (i + 1), TITLES[i]); return APP.accordTitle ? APP.accordTitle(n) : n; };
  const titleOf = (lvl) => rankName(rankIdx(lvl));
  // Rang, palier suivant et progression (0–1) vers le rang suivant, à partir de l'XP
  function rankInfo(xp) {
    const lvl = levelOf(xp), i = rankIdx(lvl), last = i >= TITLES.length - 1;
    const from = xpFor(i * 2 + 1), to = last ? null : xpFor((i + 1) * 2 + 1);
    return { level: lvl, index: i, name: rankName(i), next: last ? null : rankName(i + 1), nextLevel: last ? null : (i + 1) * 2 + 1, from, to, pct: last ? 1 : Math.min(1, Math.max(0, (xp - from) / (to - from))), xpLeft: last ? 0 : Math.max(0, to - xp) };
  }
  const totalDone = (prof) => prof.quests.reduce((s, q) => s + Object.keys(q.log || {}).filter((k) => (q.log[k] || 0) >= qTarget(q)).length, 0) + Object.values(prof.checkins).reduce((s, c) => s + ((c.quests || []).length), 0);
  const maxQStreak = (prof) => prof.quests.reduce((m, q) => Math.max(m, q.best || 0, qStreak(q)), 0);
  const BADGES = [
    { id: 'first_profile', name: 'Premier profil', glyph: 'person' },
    { id: 'first_sim', name: 'Première simulation', glyph: 'sliders' },
    { id: 'goal_set', name: 'Objectif fixé', glyph: 'target' },
    { id: 'checkin_1', name: 'Premier check-in', glyph: 'check' },
    { id: 'custom_1', name: 'Quête sur mesure', glyph: 'plus', prog: (p) => [Math.min(1, p.quests.length), 1] },
    { id: 'streak_7', name: '7 jours de suite', glyph: 'flame', prog: (p) => [streak(p), 7] },
    { id: 'streak_30', name: '30 jours de suite', glyph: 'crown', prog: (p) => [streak(p), 30] },
    { id: 'quest_10', name: '10 quêtes accomplies', glyph: 'star', tier: 'Bronze', prog: (p) => [totalDone(p), 10] },
    { id: 'quest_50', name: '50 quêtes accomplies', glyph: 'star', tier: 'Argent', prog: (p) => [totalDone(p), 50] },
    { id: 'quest_200', name: '200 quêtes accomplies', glyph: 'star', tier: 'Or', prog: (p) => [totalDone(p), 200] },
    { id: 'qstreak_7', name: 'Série de 7 sur une quête', glyph: 'flame', prog: (p) => [maxQStreak(p), 7] },
    { id: 'qstreak_30', name: 'Série de 30 sur une quête', glyph: 'crown', prog: (p) => [maxQStreak(p), 30] },
    { id: 'perfect_day', name: 'Journée parfaite', glyph: 'sun' },
    { id: 'perfect_week', name: 'Semaine parfaite', glyph: 'calendar', prog: (p) => [perfectStreak(p), 7] },
    { id: 'level_5', name: 'Niveau 5', glyph: 'up', prog: (p) => [levelOf(p.xp), 5] },
    { id: 'level_10', name: 'Niveau 10', glyph: 'up2', prog: (p) => [levelOf(p.xp), 10] },
    { id: 'gain_1', name: 'Projection +1 an', glyph: 'up' },
    { id: 'gain_5', name: 'Projection +5 ans', glyph: 'up2' },
    { id: 'steps_10k', name: 'Journée à 10 000 pas', glyph: 'steps' },
    { id: 'sleep_week', name: '7 nuits de 7 h', glyph: 'moon' },
    { id: 'smoke_free_7', name: '7 jours sans tabac', glyph: 'nosmoke' },
    { id: 'progress', name: 'Progrès mesuré', glyph: 'chart' },
    { id: 'reminder', name: 'Rappel activé', glyph: 'bell' },
    { id: 'secure', name: 'Coffre protégé', glyph: 'shield' },
    { id: 'backup', name: 'Données sauvegardées', glyph: 'save' },
    { id: 'scientist', name: 'Curiosité scientifique', glyph: 'flask' },
    { id: 'boss_slayer', name: 'Boss vaincu', glyph: 'trophy' }
  ];
  // La Chasse : un badge par monstre apaisé
  if (LS.Quest) Object.keys(LS.Quest.MONSTERS).forEach((id) => BADGES.push({ id: 'mon_' + id, name: LS.Quest.MONSTERS[id].text.badge, glyph: 'trophy' }));
  const GLYPHS = {
    person: ['0011100', '0011100', '0001000', '0111110', '0011100', '0010100', '0110110'],
    sliders: ['0000000', '1110111', '0001000', '1111101', '0000010', '1011111', '0000000'],
    target: ['0011100', '0100010', '1001001', '1010101', '1001001', '0100010', '0011100'],
    check: ['0000000', '0000001', '0000010', '1000100', '0101000', '0010000', '0000000'],
    flame: ['0001000', '0011000', '0011100', '0111110', '0110110', '0111110', '0011100'],
    crown: ['0000000', '1001001', '1101011', '1111111', '1111111', '0111110', '0000000'],
    up: ['0001000', '0011100', '0101010', '1001001', '0001000', '0001000', '0001000'],
    up2: ['0001000', '0011100', '0110110', '1011101', '0011100', '0110110', '1000001'],
    steps: ['0110000', '0110000', '0110011', '0000011', '0110000', '0110011', '0000011'],
    moon: ['0011100', '0110000', '1100000', '1100000', '1100001', '0110011', '0011110'],
    nosmoke: ['0011100', '0100110', '1001101', '1011001', '1110001', '0100010', '0011100'],
    chart: ['0000001', '0000011', '0000110', '1001100', '1111000', '0110000', '0000000'],
    flask: ['0011100', '0001000', '0001000', '0010100', '0100010', '1111111', '1111111'],
    plus: ['0001000', '0001000', '0001000', '1111111', '0001000', '0001000', '0001000'],
    star: ['0001000', '0001000', '1111111', '0111110', '0011100', '0110110', '1000001'],
    sun: ['1001001', '0101010', '0011100', '1111111', '0011100', '0101010', '1001001'],
    calendar: ['1111111', '1000001', '1111111', '1010101', '1000001', '1010101', '1111111'],
    bell: ['0001000', '0011100', '0111110', '0111110', '0111110', '1111111', '0001000'],
    shield: ['1111111', '1000001', '1001001', '1011101', '0101010', '0010100', '0001000'],
    save: ['1111110', '1000011', '1111111', '1000001', '1011101', '1011101', '1111111'],
    trophy: ['1111111', '1011101', '1011101', '0111110', '0011100', '0011100', '0111110']
  };
  function glyphSvg(name, on) {
    const g = GLYPHS[name] || GLYPHS.check; let s = '<svg viewBox="0 0 70 70" aria-hidden="true">';
    g.forEach((row, i) => row.split('').forEach((c, j) => { s += `<circle cx="${5 + j * 10}" cy="${5 + i * 10}" r="${c === '1' ? 3.8 : 1.6}" style="fill:${c === '1' ? (on ? 'var(--text)' : 'var(--muted)') : 'var(--surface-3)'}"/>`; }));
    return s + '</svg>';
  }
  function award(prof, id) {
    if (prof.badges[id]) return false;
    prof.badges[id] = new Date().toISOString();
    const b = BADGES.find((x) => x.id === id);
    if (b && APP.rewardCard) APP.rewardCard({ html: APP.medal(id, true), kicker: 'Badge obtenu', title: b.name, onTap: () => APP.badgeSheet(id) }); else if (b) toast('Badge débloqué · ' + b.name);
    return true;
  }
  function addXP(prof, n, why) {
    const before = levelOf(prof.xp);
    prof.xp = Math.max(0, prof.xp + n);
    const k = todayKey(); prof.xpLog[k] = Math.max(0, (prof.xpLog[k] || 0) + n);
    APP.emit('xp', { prof, n, why });
    if (n <= 0) return;
    const after = levelOf(prof.xp);
    toast(`<span class="xp-pop">+${n} ${esc(APP.word('xp', 'XP'))}</span> ${esc(why || '')}${after > before ? ' · ' + esc(APP.word('level', 'Niveau')) + ' ' + after + ' · ' + esc(titleOf(after)) : ''}`, true);
    if (after >= 5) award(prof, 'level_5');
    if (after >= 10) award(prof, 'level_10');
  }
  function burst(el) {
    if (!el || document.documentElement.getAttribute('data-motion') === 'reduce' || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    const z = parseFloat(getComputedStyle(document.body).zoom) || 1;
    const r = el.getBoundingClientRect(), cx = (r.left + r.width / 2) / z, cy = (r.top + r.height / 2) / z;
    for (let i = 0; i < 14; i++) {
      const d = document.createElement('i'); d.className = 'burst';
      const a = (i / 14) * Math.PI * 2, dist = 28 + Math.random() * 26;
      d.style.left = cx - 3 + 'px'; d.style.top = cy - 3 + 'px';
      d.style.setProperty('--dx', Math.cos(a) * dist + 'px'); d.style.setProperty('--dy', Math.sin(a) * dist + 'px');
      if (i % 3 === 0) d.style.background = 'var(--text)';
      document.body.appendChild(d); setTimeout(() => d.remove(), 850);
    }
  }

  /* ---------- Quêtes personnelles (modulables, répétables) ---------- */
  const DOW = LS.i18n.lang === 'en' ? ['M', 'T', 'W', 'T', 'F', 'S', 'S'] : ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  const DOW_LONG = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  const dowOf = (d) => (new Date(d).getDay() + 6) % 7;
  const qTarget = (q) => (q.kind === 'count' ? Math.max(1, q.target || 1) : 1);
  const qCount = (q, d) => (q.log || {})[todayKey(d)] || 0;
  const qDone = (q, d) => qCount(q, d) >= qTarget(q);
  const qEverDone = (q) => Object.keys(q.log || {}).some((k) => q.log[k] >= qTarget(q));
  const weekStart = (d) => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - dowOf(x)); return x; };
  function qWeekDone(q, d) { const s = weekStart(d); let n = 0; for (let i = 0; i < 7; i++) { const x = new Date(s); x.setDate(s.getDate() + i); if (qDone(q, x)) n++; } return n; }
  // Prévue ce jour-là selon sa fréquence (hors quota hebdomadaire)
  function qScheduled(q, d) {
    if (q.archived) return false;
    const k = todayKey(d);
    if (q.created && k < todayKey(q.created)) return false;
    if (q.freq === 'days') return (q.days || []).includes(dowOf(d));
    if (q.freq === 'once') return q.date ? k === q.date : true;
    return true;
  }
  // À afficher aujourd'hui dans la liste « à faire »
  function qDue(q, d) {
    if (q.archived) return false;
    if (q.freq === 'once') return qDone(q, d) || (!qEverDone(q) && (!q.date || todayKey(d) >= q.date));
    if (!qScheduled(q, d)) return false;
    if (q.freq === 'weekly') return qDone(q, d) || qWeekDone(q, d) < (q.perWeek || 1);
    return true;
  }
  function qStreak(q) {
    const d = new Date(); d.setHours(12, 0, 0, 0);
    if (q.freq === 'once') return 0;
    if (q.freq === 'weekly') {
      let n = 0; const w = weekStart(d);
      if (qWeekDone(q, w) < (q.perWeek || 1)) w.setDate(w.getDate() - 7);
      for (let i = 0; i < 104; i++) { if (qWeekDone(q, w) >= (q.perWeek || 1)) { n++; w.setDate(w.getDate() - 7); } else break; }
      return n;
    }
    if (!qDone(q, d)) d.setDate(d.getDate() - 1);
    let n = 0;
    for (let i = 0; i < 800; i++) {
      if (q.created && todayKey(d) < todayKey(q.created)) break;
      if (qScheduled(q, d)) { if (qDone(q, d)) n++; else break; }
      d.setDate(d.getDate() - 1);
    }
    return n;
  }
  function freqText(q) {
    if (q.freq === 'days') return (q.days || []).length === 7 ? 'Chaque jour' : (q.days || []).slice().sort().map((i) => DOW_LONG[i].slice(0, 3) + '.').join(' ');
    if (q.freq === 'weekly') return (q.perWeek || 1) + '× par semaine';
    if (q.freq === 'once') return 'Une fois' + (q.date ? ' · ' + new Date(q.date + 'T12:00').toLocaleDateString(LOC, { day: 'numeric', month: 'short' }) : '');
    return 'Chaque jour';
  }
  function perfectDay(prof, d) {
    const due = prof.quests.filter((q) => (q.freq === 'weekly' ? qDone(q, d) : qScheduled(q, d) && q.freq !== 'once'));
    return !!prof.checkins[todayKey(d)] && due.length > 0 && due.every((q) => qDone(q, d));
  }
  function perfectStreak(prof) {
    const d = new Date(); d.setHours(12, 0, 0, 0);
    if (!perfectDay(prof, d)) d.setDate(d.getDate() - 1);
    let n = 0; for (let i = 0; i < 400 && perfectDay(prof, d); i++) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  const QTPL = [
    { title: 'Boire 8 verres d\'eau', dom: 'food', kind: 'count', target: 8, unit: 'verres', freq: 'daily', xp: 10 },
    { title: 'Marcher 30 minutes', dom: 'move', kind: 'check', freq: 'daily', xp: 20 },
    { title: 'Atteindre 8 000 pas', dom: 'move', kind: 'check', freq: 'daily', xp: 20 },
    { title: 'Séance de renforcement', dom: 'move', kind: 'check', freq: 'days', days: [0, 2, 4], xp: 35 },
    { title: '5 portions de fruits et légumes', dom: 'food', kind: 'count', target: 5, unit: 'portions', freq: 'daily', xp: 20 },
    { title: 'Journée sans alcool', dom: 'subst', kind: 'check', freq: 'weekly', perWeek: 5, xp: 20 },
    { title: 'Journée sans tabac', dom: 'subst', kind: 'check', freq: 'daily', xp: 35 },
    { title: '10 minutes de méditation', dom: 'mind', kind: 'check', freq: 'daily', xp: 10 },
    { title: 'Au lit avant 23 h', dom: 'sleep', kind: 'check', freq: 'days', days: [6, 0, 1, 2, 3], xp: 20 },
    { title: 'Appeler ou voir un proche', dom: 'mind', kind: 'check', freq: 'weekly', perWeek: 2, xp: 20 },
    { title: 'Cuisiner un repas maison', dom: 'food', kind: 'check', freq: 'weekly', perWeek: 4, xp: 20 },
    { title: 'Mesurer ma tension', dom: 'clin', kind: 'check', freq: 'weekly', perWeek: 1, xp: 10 }
  ];

  /* ---------- Rappels : notifications natives (Android) ou web + agenda (.ics) ---------- */
  // Dans l'app Android, capacitor.js et le module de notifications locales sont injectés à la construction (voir .github/workflows/android.yml)
  const capCore = () => (window.capacitorExports && window.capacitorExports.Capacitor) || window.Capacitor;
  const isNative = () => { const c = capCore(); return !!(c && c.isNativePlatform && c.isNativePlatform()); };
  const nativeLN = () => (isNative() ? (window.capacitorLocalNotifications && window.capacitorLocalNotifications.LocalNotifications) || (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications) || null : null);
  function reminderItems() {
    const prof = active(), R = store.data.settings.reminders, out = [];
    if (!prof || prof.example) return out; // pas de rappels pour le profil de démonstration
    if (R.checkin.on) out.push({ id: 1, kind: 'checkin', title: 'Lifespan · check-in du jour', body: 'Note ta journée en 30 secondes (+20 XP).', time: R.checkin.time });
    prof.quests.forEach((q, i) => {
      if (q.archived || !q.reminder) return;
      const base = 100 + i * 10;
      const body = 'Quête du jour · +' + (q.xp || 15) + ' XP';
      if (q.freq === 'days') (q.days || []).forEach((d) => out.push({ id: base + d, kind: 'quest', qid: q.id, title: q.title, body, time: q.reminder, dow: d }));
      else out.push({ id: base + 9, kind: 'quest', qid: q.id, title: q.title, body, time: q.reminder });
    });
    return out;
  }
  // Mode Repos de l'Aventure : aucun rappel ne part (ils reviennent à la première ouverture après le repos)
  const resting = () => { try { return !!(LS.Adventure && LS.Adventure.isResting(active())); } catch (e) { return false; } };
  let wasResting = null;
  if (APP.on) APP.on('adv', () => { const r = resting(); if (wasResting !== null && r !== wasResting) syncReminders(false); wasResting = r; });
  async function syncReminders(ask) {
    wasResting = resting();
    const ln = nativeLN();
    if (!ln) return;
    try {
      let perm = await ln.checkPermissions();
      if (perm.display !== 'granted' && ask) perm = await ln.requestPermissions();
      const pend = await ln.getPending();
      if (pend.notifications && pend.notifications.length) { const mine = pend.notifications.filter((n) => !(n.id >= 9000 && n.id < 9100)); if (mine.length) await ln.cancel({ notifications: mine.map((n) => ({ id: n.id })) }); } // 9000–9099 : rappels intelligents (health.js)
      if (perm.display !== 'granted') return;
      const items = resting() ? [] : reminderItems();
      if (items.length) await ln.schedule({ notifications: items.map((it) => {
        const [h, m] = it.time.split(':').map(Number);
        const on = { hour: h, minute: m };
        if (it.dow != null) on.weekday = it.dow === 6 ? 1 : it.dow + 2; // Capacitor : 1 = dimanche
        return { id: it.id, title: it.title, body: it.body, schedule: { on, allowWhileIdle: true } };
      }) });
    } catch (e) { console.warn('Rappels natifs', e); }
  }
  // Web : vérification périodique tant que l'app est ouverte (ou installée et active)
  function checkWebReminders() {
    if (isNative() || !store.data || !active() || resting()) return;
    const now = new Date(), hm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0'), tk = todayKey(now);
    const fired = store.data.settings.fired || (store.data.settings.fired = {});
    const prof = active();
    reminderItems().forEach((it) => {
      if (it.dow != null && it.dow !== dowOf(now)) return;
      if (hm < it.time || fired[it.id] === tk) return;
      if (it.kind === 'checkin' && prof.checkins[tk]) return;
      if (it.kind === 'quest') { const q = prof.quests.find((x) => x.id === it.qid); if (!q || qDone(q, now) || !qDue(q, now)) return; }
      fired[it.id] = tk; store.save();
      toast(esc(it.title) + ' · ' + esc(it.body), true);
      if ('Notification' in window && Notification.permission === 'granted') {
        const opts = { body: it.body, icon: 'assets/icon-192.png', badge: 'assets/icon-192.png', tag: 'lifespan-' + it.id };
        if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) navigator.serviceWorker.getRegistration().then((reg) => (reg ? reg.showNotification(it.title, opts) : new Notification(it.title, opts))).catch(() => {});
        else try { new Notification(it.title, opts); } catch (e) { /* non pris en charge */ }
      }
    });
  }
  function icsText() {
    const pad = (n) => String(n).padStart(2, '0'), d = new Date();
    const day = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
    const BY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lifespan//Rappels//FR', 'CALSCALE:GREGORIAN'];
    const seen = {};
    reminderItems().forEach((it) => {
      const key = (it.qid || 'checkin');
      if (seen[key]) return; seen[key] = 1;
      const q = it.qid ? active().quests.find((x) => x.id === it.qid) : null;
      const rule = q && q.freq === 'days' ? 'FREQ=WEEKLY;BYDAY=' + q.days.map((i) => BY[i]).join(',') : 'FREQ=DAILY';
      const t = it.time.replace(':', '') + '00';
      lines.push('BEGIN:VEVENT', 'UID:lifespan-' + key + '-' + day + '@lifespan', 'DTSTAMP:' + day + 'T000000Z', 'DTSTART:' + day + 'T' + t, 'DURATION:PT10M', 'RRULE:' + rule,
        'SUMMARY:' + it.title.replace(/[,;]/g, ' '), 'DESCRIPTION:' + it.body.replace(/[,;]/g, ' '), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + it.title.replace(/[,;]/g, ' '), 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }
  function downloadFile(name, text, type) {
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type }));
      a.download = name; document.body.appendChild(a); a.click(); a.remove();
      return true;
    } catch (e) { return false; }
  }

  // Quêtes du jour tirées des leviers (MASTER §7)
  const QUESTS = {
    smoke: ['Journée sans tabac, ou une cigarette de moins qu\'hier', 'Remplace une cigarette par 5 min de marche'],
    steps: ['Atteins 8 000 pas aujourd\'hui', 'Descends un arrêt plus tôt et marche'],
    mvpa: ['30 min d\'activité qui essouffle un peu', 'Monte les escaliers toute la journée'],
    strength: ['10 min de renforcement : squats, pompes, gainage', '3 séries de 10 squats'],
    weight: ['Moitié de l\'assiette en légumes au dîner', 'Pas de grignotage après 20 h'],
    alcohol: ['Journée sans alcool', 'Un verre d\'eau entre chaque verre'],
    sleep: ['Au lit 30 min plus tôt', 'Écrans coupés 45 min avant de dormir'],
    insomnia: ['Même heure de lever que hier', 'Pas de café après 14 h'],
    sitting: ['Lève-toi 5 min toutes les heures', 'Un appel en marchant'],
    fv: ['5 portions de fruits et légumes', 'Un fruit au goûter'],
    wg: ['Remplace le pain blanc par du complet', 'Flocons d\'avoine au petit-déjeuner'],
    nuts: ['Une poignée de noix', 'Des lentilles ou pois chiches au repas'],
    meat: ['Journée sans viande rouge', 'Remplace la charcuterie par du poisson ou des œufs'],
    ssb: ['Zéro boisson sucrée aujourd\'hui', 'Eau pétillante + citron à la place du soda'],
    upf: ['Cuisine un repas avec des produits bruts', 'Lis une étiquette : moins de 5 ingrédients'],
    fish: ['Un repas avec du poisson', 'Sardines ou maquereau cette semaine'],
    stress: ['10 min de respiration ou méditation', 'Marche de 15 min sans téléphone'],
    phq: ['Parle à quelqu\'un de confiance', 'Note 3 choses qui se sont bien passées'],
    lonely: ['Appelle un proche', 'Propose un café à quelqu\'un'],
    social: ['Prends des nouvelles d\'un ami', 'Participe à une activité de groupe'],
    sbp: ['Moins de sel : pas de salière à table', 'Mesure ta tension ce soir'],
    ldl: ['Remplace le beurre par de l\'huile d\'olive', 'Un repas riche en fibres'],
    hba1c: ['Marche 10 min après le repas', 'Zéro boisson sucrée aujourd\'hui'],
    tg: ['Moins de sucres rapides aujourd\'hui', 'Marche 10 min après le dîner'],
    _: ['Bois 1,5 L d\'eau', 'Marche 20 min dehors', '10 min dans la nature']
  };
  function dailyQuests(prof, lev, now) {
    if (LS.Rewards) return LS.Rewards.dailyQuests(prof, now || todayKey(), { lev, QUESTS }).list;
    const day = Math.floor((now ? new Date(now).getTime() : Date.now()) / 864e5);
    const ids = ((lev && lev.list) || []).map((l) => l.id).filter((id) => QUESTS[id]).slice(0, 3);
    while (ids.length < 3) ids.push('_');
    return ids.map((id, i) => { const arr = QUESTS[id]; const text = arr[(day + i) % arr.length]; return { id: id + ':' + ((day + i) % arr.length) + ':' + i, lever: id, text }; });
  }

  /* ---------- Récompenses (G1 : pièces, boutique, gels, coffre, boss, rattrapage, compagnon) ---------- */
  const emitRewards = (data) => { if (APP.emit) APP.emit('rewards', data); };
  function rewardOpts(prof) {
    let lev = null, universe = null;
    try { if (APP.ctxFor && prof) lev = APP.ctxFor(prof).lev; } catch (e) { lev = null; }
    try { if (APP.universe) universe = APP.universe(); } catch (e) { universe = null; }
    return { lev, universe, QUESTS };
  }
  function settleRewards(prof, res) {
    if (!res) return;
    if (res.frozenDays && res.frozenDays.length) {
      toast('Gel de série utilisé · ta série continue !');
      emitRewards({ prof, kind: 'freeze', days: res.frozenDays });
    }
    if (res.boss && res.boss.defeatedNow && res.boss.reward) {
      const r = res.boss.reward;
      if (r.xp) addXP(prof, r.xp, 'Boss vaincu');
      award(prof, 'boss_slayer');
      toast('Boss de la semaine vaincu · +' + r.coins + ' pièces');
      emitRewards({ prof, kind: 'boss', week: res.boss.boss.week, reward: r });
    }
    if (res.recovery && res.recovery.completedNow && res.recovery.reward) {
      const r = res.recovery.reward;
      if (r.xp) addXP(prof, r.xp, 'Ne jamais manquer 2 fois');
      toast('Rattrapage réussi · +' + r.coins + ' pièces');
      emitRewards({ prof, kind: 'recovery', day: res.recovery.day, reward: r });
    }
    if (res.perfectWeek && res.perfectWeek.completedNow && res.perfectWeek.reward) {
      const r = res.perfectWeek.reward;
      if (r.xp) addXP(prof, r.xp, 'Semaine parfaite');
      award(prof, 'perfect_week');
      toast('Semaine parfaite · +' + r.coins + ' pièces');
      emitRewards({ prof, kind: 'perfect-week', week: res.perfectWeek.week, reward: r });
    }
  }
  function reconcileCustomQuestCoins(prof, now) {
    if (!LS.Rewards || !prof || !prof.game || !prof.game.wallet || !prof.game.wallet.coinLog) return;
    const d = now || todayKey(), k = typeof d === 'string' ? d : todayKey(d), rec = prof.game.wallet.coinLog[k];
    if (!rec || typeof rec !== 'object') return;
    let changed = false;
    Object.keys(rec).forEach((key) => {
      if (!key.startsWith('q:')) return;
      const qid = key.slice(2), q = (prof.quests || []).find((x) => x.id === qid);
      if (!q || !qDone(q, d)) {
        const back = LS.Rewards.actionCoin(prof, k, key, 0, false);
        if (back) changed = true;
      }
    });
    if (changed) {
      settleRewards(prof, LS.Rewards.sync(prof, d, rewardOpts(prof)));
      emitRewards({ prof, kind: 'revert' });
    }
  }
  const rewards = LS.Rewards ? {
    state(prof, now) {
      const d = now || todayKey();
      if (prof && prof.game && prof.game.wallet && prof.game.wallet.freezes > 0) {
        const fr = LS.Rewards.applyAutoFreezes(prof, d);
        if (fr.applied.length) {
          toast('Gel de série utilisé · ta série continue !');
          emitRewards({ prof, kind: 'freeze', days: fr.applied });
        }
      }
      return LS.Rewards.state(prof, d, Object.assign({ autoFreeze: false }, rewardOpts(prof)));
    },
    sync(prof, now) {
      const res = LS.Rewards.sync(prof, now || todayKey(), rewardOpts(prof));
      settleRewards(prof, res);
      return res;
    },
    action(prof, day, key, xp, checking) {
      const k = day || todayKey();
      const amt = checking ? LS.Rewards.coinsForXp(xp) : 0;
      const delta = LS.Rewards.actionCoin(prof, k, key, amt, !!checking);
      const res = LS.Rewards.sync(prof, k, rewardOpts(prof));
      settleRewards(prof, res);
      emitRewards({ prof, kind: checking ? 'earn' : 'revert', key, coins: delta });
      return { coins: delta, sync: res };
    },
    buy(prof, id) {
      const res = LS.Rewards.buy(prof, id);
      if (res.ok) {
        if (store && store.save) store.save();
        toast('Objet obtenu · ' + res.item.name);
        emitRewards({ prof, kind: 'buy', item: res.item });
      }
      return res;
    },
    equip(prof, id, slot) {
      const res = id == null && slot ? LS.Rewards.unequip(prof, slot) : LS.Rewards.equip(prof, id);
      if (res.ok) {
        if (store && store.save) store.save();
        emitRewards({ prof, kind: 'equip', item: res.item || null, slot: res.slot });
      }
      return res;
    },
    openChest(prof, day) {
      const d = day || todayKey();
      const res = LS.Rewards.openChest(prof, d, rewardOpts(prof));
      if (res.ok) {
        if (res.reward.xp > 0) addXP(prof, res.reward.xp, 'Coffre du jour');
        if (store && store.save) store.save();
        toast('Coffre ouvert · +' + res.reward.coins + ' pièces' + (res.reward.freeze ? ' · +1 gel de série' : ''));
        emitRewards({ prof, kind: 'chest', day: res.day, reward: res.reward });
      }
      return res;
    },
    useFreeze(prof, day) {
      const res = LS.Rewards.useFreeze(prof, day);
      if (res.ok) {
        if (store && store.save) store.save();
        toast('Gel de série appliqué');
        emitRewards({ prof, kind: 'freeze', day: res.day });
      }
      return res;
    }
  } : null;

  if (APP.on && rewards) {
    APP.on('checkin', ({ prof, day }) => {
      if (!prof) return;
      const k = day || todayKey();
      const delta = LS.Rewards.actionCoin(prof, k, 'checkin', LS.Rewards.CHECKIN_COINS, true);
      const res = LS.Rewards.sync(prof, k, rewardOpts(prof));
      settleRewards(prof, res);
      if (delta > 0) emitRewards({ prof, kind: 'earn', key: 'checkin', coins: delta });
    });
    APP.on('quest-done', ({ prof, quest }) => {
      if (!prof || !quest || !quest.id || quest.daily || quest.mission) return;
      const k = todayKey(), key = 'q:' + quest.id;
      const rec = prof.game && prof.game.wallet && prof.game.wallet.coinLog && prof.game.wallet.coinLog[k];
      if (rec && rec[key] && rec[key].a) return; // déjà traitée par habits.js
      rewards.action(prof, k, key, quest.xp || 15, true);
    });
    APP.on('xp', ({ prof, n }) => {
      if (prof && n < 0) reconcileCustomQuestCoins(prof);
    });
  }

  function checkBadges(prof) {
    const s = streak(prof);
    if (s >= 7) award(prof, 'streak_7');
    if (s >= 30) award(prof, 'streak_30');
    const recs = Object.entries(prof.checkins).sort((a, b) => (a[0] < b[0] ? 1 : -1));
    if (recs.some(([, r]) => r.steps >= 10000)) award(prof, 'steps_10k');
    const last7 = recs.slice(0, 7);
    if (last7.length === 7 && last7.every(([, r]) => r.sleep >= 7)) award(prof, 'sleep_week');
    if (last7.length === 7 && last7.every(([, r]) => r.cigs === 0) && (prof.values.smoke !== 'never')) award(prof, 'smoke_free_7');
    const td = totalDone(prof);
    if (td >= 10) award(prof, 'quest_10');
    if (td >= 50) award(prof, 'quest_50');
    if (td >= 200) award(prof, 'quest_200');
    const qs = maxQStreak(prof);
    if (qs >= 7) award(prof, 'qstreak_7');
    if (qs >= 30) award(prof, 'qstreak_30');
    if (perfectDay(prof, new Date())) award(prof, 'perfect_day');
    if (perfectStreak(prof) >= 7) award(prof, 'perfect_week');
    if (levelOf(prof.xp) >= 5) award(prof, 'level_5');
    if (levelOf(prof.xp) >= 10) award(prof, 'level_10');
  }

  Object.assign(APP, { levelOf, xpFor, streak, TITLES, titleOf, rankIdx, rankName, rankInfo, totalDone, maxQStreak, BADGES, GLYPHS, glyphSvg, award, addXP, burst, DOW, DOW_LONG, dowOf, qTarget, qCount, qDone, qEverDone, weekStart, qWeekDone, qScheduled, qDue, qStreak, freqText, perfectDay, perfectStreak, QTPL, capCore, isNative, nativeLN, reminderItems, syncReminders, checkWebReminders, icsText, downloadFile, QUESTS, dailyQuests, checkBadges, rewards });
})();
