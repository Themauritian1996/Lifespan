/* Lifespan — T5 — habitudes du jour en 1 clic, séries/combos, défis hebdomadaires, rangs. Partie de LS.app (docs/CONTRATS-V4.md).
   Données : prof.game uniquement (days, perfect, bonus, weeks, lvl) — créées à la demande, jamais d'erreur sur un ancien profil. */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {};

  /* ---------- Logique pure (testée dans tests/gamify.test.mjs) ---------- */
  const dk = (d) => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const noon = (d) => { const x = new Date(d); x.setHours(12, 0, 0, 0); return x; };
  const addDays = (d, n) => { const x = noon(d); x.setDate(x.getDate() + n); return x; };
  const monday = (d) => addDays(d, -((noon(d).getDay() + 6) % 7));
  const weekKey = (d) => dk(monday(d));
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = (seed) => () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // Multiplicateur de combo selon le nombre de journées parfaites d'affilée (aujourd'hui compris) : ×1,1 / ×1,25 / ×1,5 plafonné
  const comboMult = (n) => (n >= 7 ? 1.5 : n >= 3 ? 1.25 : n >= 1 ? 1.1 : 1);
  // Journées parfaites consécutives avant `today` (la veille, l'avant-veille…)
  function perfectRun(perfect, today) {
    let n = 0; const d = addDays(today, -1);
    for (let i = 0; i < 400 && (perfect || {})[dk(d)]; i++) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  // Série d'une habitude : jours consécutifs où `key` figure dans days[jour] (aujourd'hui ignoré s'il n'est pas encore fait)
  function keyStreak(days, key, today) {
    const d = noon(today); const has = (x) => ((days || {})[dk(x)] || []).includes(key);
    if (!has(d)) d.setDate(d.getDate() - 1);
    let n = 0; for (let i = 0; i < 800 && has(d); i++) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  const qTarget = (q) => (q.kind === 'count' ? Math.max(1, q.target || 1) : 1);
  const qDoneOn = (q, k) => ((q.log || {})[k] || 0) >= qTarget(q);

  // Défis hebdomadaires : 3 métriques distinctes tirées de façon déterministe (semaine + profil), cible et récompense par palier
  const POOL = [
    { id: 'habits', tiers: [10, 14, 20] },
    { id: 'perfect', tiers: [1, 2, 3] },
    { id: 'active', tiers: [4, 5, 7] },
    { id: 'checkin', tiers: [3, 4, 6] },
    { id: 'quests', tiers: [4, 7, 10] },
    { id: 'xp', tiers: [150, 250, 400] }
  ];
  const REWARD = [40, 60, 90];
  function pickChallenges(wk, seed) {
    const r = rng(hash(wk + '|' + (seed || ''))), pool = POOL.slice(), out = [];
    while (out.length < 3) {
      const c = pool.splice(Math.floor(r() * pool.length), 1)[0], t = Math.floor(r() * 3);
      out.push({ id: c.id, target: c.tiers[t], xp: REWARD[t] });
    }
    return out;
  }
  function weekMetrics(prof, wk) {
    const g = prof.game || {}, start = new Date(wk + 'T12:00:00'), m = { habits: 0, perfect: 0, active: 0, checkin: 0, quests: 0, xp: 0 };
    for (let i = 0; i < 7; i++) {
      const k = dk(addDays(start, i)), lv = ((g.days || {})[k] || []).length;
      const qn = (prof.quests || []).filter((q) => qDoneOn(q, k)).length;
      m.habits += lv + qn; m.quests += qn; m.xp += (prof.xpLog || {})[k] || 0;
      if ((g.perfect || {})[k]) m.perfect++;
      if (lv + qn > 0) m.active++;
      const ci = (prof.checkins || {})[k];
      if (ci && Object.keys(ci).some((f) => f !== 'quests' && ci[f] != null)) m.checkin++;
    }
    return m;
  }
  function challengeState(prof, now) {
    const wk = weekKey(now || new Date()), m = weekMetrics(prof, wk), claimed = (((prof.game || {}).weeks || {})[wk] || {}).claimed || {};
    return { wk, list: pickChallenges(wk, prof.id).map((c) => Object.assign({ cur: Math.min(c.target, m[c.id] || 0), raw: m[c.id] || 0, claimed: !!claimed[c.id] }, c)) };
  }
  // XP des missions : montant réellement versé gardé par jour et par clé (game.mxp[jour][clé]),
  // retiré à l'identique au décochage ; plafond de MISSION_XP_CAP par jour, tous changements confondus.
  const MISSION_XP_CAP = 200;
  const plain = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
  function missionXp(g, day, key, xp, checking) {
    if (!plain(g.mxp)) g.mxp = {};
    const rec = Object.prototype.hasOwnProperty.call(g.mxp, day) && plain(g.mxp[day]) ? g.mxp[day] : (g.mxp[day] = {});
    const has = Object.prototype.hasOwnProperty.call(rec, key);
    const val = (x) => (typeof x === 'number' && isFinite(x) && x > 0 ? x : 0);
    if (!checking) { const n = has ? val(rec[key]) : 0; if (has) delete rec[key]; return -n; }
    if (has) return 0; // déjà payée aujourd'hui
    const used = Object.keys(rec).reduce((s, x) => s + val(rec[x]), 0);
    const give = Math.max(0, Math.min(Math.round(val(xp)), MISSION_XP_CAP - used));
    rec[key] = give;
    Object.keys(g.mxp).sort().slice(0, -14).forEach((x) => delete g.mxp[x]);
    return give;
  }
  LS.habitsLogic = { missionXp, MISSION_XP_CAP, dk, weekKey, hash, comboMult, perfectRun, keyStreak, pickChallenges, weekMetrics, challengeState, POOL, REWARD };

  if (!APP.slot) return; // contexte de test sans interface

  /* ---------- Interface ---------- */
  const { esc, store } = APP;
  const w = (k, fr) => APP.word(k, fr);
  // Pluriel : on garde le pluriel français tant que l'univers ne change pas le mot
  const wp = (k, fr, frPl) => { const x = APP.word(k, fr); return x === fr ? frPl : x; };
  const fmtMult = (m) => String(m).replace('.', LS.i18n && LS.i18n.lang === 'en' ? '.' : ',');
  const G = (prof) => {
    const g = prof.game || (prof.game = {});
    if (!g.days) g.days = {}; if (!g.perfect) g.perfect = {}; if (!g.bonus) g.bonus = {}; if (!g.weeks) g.weeks = {};
    return g;
  };
  const LEVER_XP = 15;
  const lvKey = (q) => 'lv:' + (q.lever === '_' ? '_' + (String(q.id).split(':')[2] || '0') : q.lever);
  function leverDone(prof, q) {
    const ci = prof.checkins[APP.todayKey()];
    return (((prof.game || {}).days || {})[APP.todayKey()] || []).includes(lvKey(q)) || !!(ci && (ci.quests || []).includes(q.id));
  }
  // Habitudes du jour : leviers principaux + quêtes perso prévues aujourd'hui
  function todayItems(prof) {
    const now = new Date(), g = G(prof), items = [];
    // Un plan actif qui couvre une variable remplace le levier du jour de cette variable (mission p:<var>)
    let covered = new Set();
    try { const pl = LS.Plan && prof && prof.game ? LS.Plan.planOf(prof) : null; if (pl && pl.steps) covered = new Set(Object.keys(pl.steps)); } catch (e) { covered = new Set(); }
    APP.dailyQuests(prof, APP.ctxFor(prof).lev).forEach((q) => {
      if (covered.has(q.lever)) return;
      items.push({ type: 'lever', key: lvKey(q), q, label: q.text, xp: LEVER_XP, done: leverDone(prof, q), streak: keyStreak(g.days, lvKey(q), now) });
    });
    (prof.quests || []).filter((q) => APP.qDue(q, now)).forEach((q) => {
      items.push({ type: 'quest', key: 'q:' + q.id, q, label: q.title, xp: q.xp || 15, done: APP.qDone(q, now), streak: APP.qStreak(q) });
    });
    // Missions du jour (missions.js) : clé 'm:' + id, cochées dans game.days comme les leviers
    let ms = [];
    try { ms = APP.missions && APP.missions.today ? APP.missions.today(prof, now) : []; } catch (e) { ms = []; console.error('habits missions', e); }
    const doneToday = g.days[APP.todayKey()] || [];
    ms.forEach((m) => {
      items.push({ type: 'mission', key: m.key, m, label: m.label, xp: m.xp, done: doneToday.includes(m.key), streak: keyStreak(g.days, m.key, now) });
    });
    return items;
  }
  const comboInfo = (prof, items) => {
    const g = G(prof), today = new Date(), run = perfectRun(g.perfect, today), allDone = items.length > 0 && items.every((i) => i.done);
    const n = run + (allDone ? 1 : 0);
    return { run, allDone, n, mult: comboMult(allDone ? n : run + 1), current: comboMult(n) };
  };
  // Journée parfaite : bonus de combo accordé une seule fois, retiré si on annule
  function settleCombo(prof) {
    const g = G(prof), k = APP.todayKey(), items = todayItems(prof), all = items.length > 0 && items.every((i) => i.done);
    if (all && !g.perfect[k]) {
      const m = comboMult(perfectRun(g.perfect, new Date()) + 1), bonus = Math.round(items.reduce((s, i) => s + i.xp, 0) * (m - 1));
      g.perfect[k] = 1; g.bonus[k] = bonus;
      if (bonus > 0) APP.addXP(prof, bonus, 'Combo ×' + fmtMult(m));
      APP.award(prof, 'perfect_day');
      if (APP.rewards && APP.rewards.sync) APP.rewards.sync(prof);
    } else if (!all && g.perfect[k]) {
      const b = g.bonus[k] || 0; delete g.perfect[k]; delete g.bonus[k];
      if (b > 0) APP.addXP(prof, -b);
      if (APP.rewards && APP.rewards.sync) APP.rewards.sync(prof);
    }
  }
  // Bascule d'une habitude « levier » (partagée avec la liste « Défis du jour » de l'onglet Quêtes)
  function toggleDaily(prof, q, el) {
    const g = G(prof), k = APP.todayKey(), key = lvKey(q), list = g.days[k] || (g.days[k] = []), ci = prof.checkins[k];
    if (leverDone(prof, q)) {
      g.days[k] = list.filter((x) => x !== key);
      if (ci && ci.quests) ci.quests = ci.quests.filter((x) => x !== q.id);
      if (APP.rewards && APP.rewards.action) APP.rewards.action(prof, k, key, 0, false);
      APP.addXP(prof, -LEVER_XP);
    } else {
      list.push(key);
      APP.addXP(prof, LEVER_XP, w('habit', 'Habitude'));
      APP.burst(el);
      if (APP.rewards && APP.rewards.action) APP.rewards.action(prof, k, key, LEVER_XP, true);
      APP.emit('habit-done', { prof, id: key, day: k });
      APP.emit('quest-done', { prof, quest: { id: q.id, daily: true } });
    }
    settleCombo(prof); checkWeekly(prof); APP.checkBadges(prof);
  }
  // Bascule d'une mission du jour (objectif issu des leviers ou mission perso)
  function toggleMission(prof, m, el) {
    const g = G(prof), k = APP.todayKey(), list = g.days[k] || (g.days[k] = []);
    if (list.includes(m.key)) {
      g.days[k] = list.filter((x) => x !== m.key);
      const back = missionXp(g, k, m.key, 0, false);
      if (APP.rewards && APP.rewards.action) APP.rewards.action(prof, k, m.key, 0, false);
      if (back) APP.addXP(prof, back);
    } else {
      list.push(m.key);
      const got = missionXp(g, k, m.key, m.xp, true);
      if (got > 0) APP.addXP(prof, got, w('quest', 'Mission') + ' · ' + m.title);
      APP.burst(el);
      if (APP.rewards && APP.rewards.action) APP.rewards.action(prof, k, m.key, m.xp, true);
      APP.emit('habit-done', { prof, id: m.key, day: k });
      APP.emit('quest-done', { prof, quest: { id: m.key, mission: true } });
    }
    settleCombo(prof); checkWeekly(prof); APP.checkBadges(prof);
  }
  function toggleQuest(prof, q, el) {
    const now = new Date(), k = APP.todayKey(); q.log = q.log || {};
    if (APP.qDone(q, now)) {
      delete q.log[k];
      if (APP.rewards && APP.rewards.action) APP.rewards.action(prof, k, 'q:' + q.id, 0, false);
      APP.addXP(prof, -(q.xp || 15));
    } else {
      q.log[k] = APP.qTarget(q);
      APP.addXP(prof, q.xp || 15, w('quest', 'Quête') + ' · ' + q.title); APP.burst(el);
      q.best = Math.max(q.best || 0, APP.qStreak(q));
      if (APP.rewards && APP.rewards.action) APP.rewards.action(prof, k, 'q:' + q.id, q.xp || 15, true);
      APP.emit('habit-done', { prof, id: 'q:' + q.id, day: k });
      APP.emit('quest-done', { prof, quest: q });
    }
    settleCombo(prof); checkWeekly(prof); APP.checkBadges(prof);
  }

  // Défis hebdomadaires : récompense versée une seule fois par défi et par semaine
  function checkWeekly(prof) {
    const g = G(prof), st = challengeState(prof), rec = g.weeks[st.wk] || (g.weeks[st.wk] = { claimed: {} });
    let got = false;
    if (!rec.claimed) rec.claimed = {};
    st.list.forEach((c) => {
      if (c.raw >= c.target && !rec.claimed[c.id]) { got = true; rec.claimed[c.id] = 1; APP.addXP(prof, c.xp, w('challenge', 'Défi') + ' · ' + challengeText(c)); }
    });
    Object.keys(g.weeks).sort().slice(0, -8).forEach((k) => delete g.weeks[k]);
    return got;
  }
  function challengeText(c) {
    const n = c.target, h = w('habit', 'habitude'), q = w('quest', 'quête');
    switch (c.id) {
      case 'habits': return n + ' ' + wp('habit', 'habitude', 'habitudes') + ' ' + (h === 'habitude' ? 'validées' : 'faites');
      case 'perfect': return n + ' ' + (n > 1 ? wp('perfect_day', 'journée parfaite', 'journées parfaites') : w('perfect_day', 'journée parfaite'));
      case 'active': return n + ' jours actifs';
      case 'checkin': return n + ' check-ins';
      case 'quests': return n + ' ' + (n > 1 ? wp('quest', 'quête', 'quêtes') : q) + ' perso accomplies';
      default: return n + ' ' + w('xp', 'XP') + ' gagnés';
    }
  }
  function weeklyHtml(prof) {
    const st = challengeState(prof), done = st.list.filter((c) => c.raw >= c.target).length;
    const wkEnd = addDays(new Date(st.wk + 'T12:00:00'), 6);
    return `<div class="tile gm-weekly span-2 c6 w12"><div class="tile-head"><h2>${esc(wp('challenge', 'Défi', 'Défis'))} de la semaine</h2><span class="label">${done} / ${st.list.length} · jusqu'au ${esc(wkEnd.toLocaleDateString(APP.LOC, { day: 'numeric', month: 'short' }))}</span></div>
      <ul class="gm-wk">${st.list.map((c) => { const ok = c.raw >= c.target; return `<li class="gm-wk-i ${ok ? 'ok' : ''}"><div class="row between"><span>${esc(challengeText(c))}</span><span class="chip ${ok ? 'good' : ''}">+${c.xp} ${esc(w('xp', 'XP'))}</span></div><div class="meter accent" role="progressbar" aria-valuemin="0" aria-valuemax="${c.target}" aria-valuenow="${c.cur}"><i style="width:${(c.cur / c.target) * 100}%"></i></div><span class="xs muted mono">${c.cur} / ${c.target}${ok ? ' · terminé' : ''}</span></li>`; }).join('')}</ul>
      <p class="xs muted">Nouveaux défis chaque lundi, selon ta semaine et ton profil.</p></div>`;
  }

  /* ---------- Emplacement « habits-today » (écran Maintenant) ---------- */
  let focusKey = null;
  function drawToday(el, prof) {
    let items;
    try { items = todayItems(prof); } catch (e) { items = []; console.error('habits', e); }
    if (!items.length) { el.innerHTML = ''; return; }
    const n = items.filter((i) => i.done).length, cb = comboInfo(prof, items), pct = Math.round((n / items.length) * 100);
    el.innerHTML = `<section class="tile gm-today" aria-label="${esc(wp('habit', 'Habitude', 'Habitudes'))} du jour">
      <div class="tile-head"><h2>${esc(wp('habit', 'Habitude', 'Habitudes'))} du jour</h2><span class="label">${n} / ${items.length}</span></div>
      <div class="gm-row" role="group" aria-label="${esc(wp('habit', 'Habitude', 'Habitudes'))} du jour">${items.map((i, idx) => `<button type="button" class="gm-hb ${i.done ? 'done' : ''}" data-hb="${idx}" data-k="${esc(i.key)}" aria-pressed="${i.done}">
        <span class="gm-chk" aria-hidden="true">${i.done ? APP.icon('check') : ''}</span><span class="gm-lab">${esc(i.label)}</span>
        <span class="gm-meta">${i.streak ? `<span class="gm-st" title="${esc(w('streak', 'Série'))}">${esc(w('streak', 'Série'))} ${i.streak} j</span>` : ''}<span class="gm-xp">+${i.xp}</span></span></button>`).join('')}</div>
      <div class="gm-foot"><div class="meter accent" role="progressbar" aria-label="Progression du jour" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>
        <span class="chip ${cb.allDone ? 'accent' : ''} gm-combo">Combo ×${fmtMult(cb.mult)}${cb.run ? ' · ' + cb.run + ' ' + (cb.run > 1 ? wp('perfect_day', 'journée parfaite', 'journées parfaites') : w('perfect_day', 'journée parfaite')) : ''}</span>
        ${APP.missions ? '<button type="button" class="btn ghost ms-link" data-ms-link>Mes missions</button>' : ''}</div>
    </section>`;
    const ml = el.querySelector('[data-ms-link]'); if (ml) ml.addEventListener('click', () => APP.missions.open(prof));
    if (focusKey) { const b = el.querySelector('[data-k="' + focusKey.replace(/"/g, '') + '"]'); if (b) { b.focus({ preventScroll: true }); if (focusKey === lastPop) b.classList.add('pop'); } focusKey = null; }
    el.querySelectorAll('[data-hb]').forEach((b) => b.addEventListener('click', () => {
      const it = items[+b.dataset.hb]; if (!it) return;
      if (it.type === 'lever') toggleDaily(prof, it.q, b); else if (it.type === 'mission') toggleMission(prof, it.m, b); else toggleQuest(prof, it.q, b);
      lastPop = it.done ? null : it.key; focusKey = it.key;
      store.save(); drawToday(el, prof);
    }));
  }
  let lastPop = null;
  APP.slot('habits-today', drawToday);

  /* ---------- Niveau / rang : événement level-up ---------- */
  APP.on('xp', ({ prof, n }) => {
    if (!prof) return;
    const g = G(prof), after = APP.levelOf(prof.xp), before = g.lvl != null ? g.lvl : APP.levelOf(Math.max(0, prof.xp - (n || 0)));
    g.lvl = after;
    if (after > before) {
      APP.emit('level-up', { prof, level: after });
      if (APP.rankIdx(after) > APP.rankIdx(before)) setTimeout(() => APP.toast(`<span class="xp-pop">${esc(w('rank', 'Rang'))}</span> · ${esc(APP.titleOf(after))}`, true), 1500);
    }
  });
  APP.on('checkin', ({ prof }) => { try { checkWeekly(prof); } catch (e) { console.error('habits', e); } });

  Object.assign(APP, { leverDone, toggleDaily, toggleMission, checkWeekly, weeklyHtml, challengeState, todayItems });
})();
