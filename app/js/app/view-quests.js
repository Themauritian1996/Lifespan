/* Lifespan — écran Quêtes. Partie de LS.app (MASTER.md §8). */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {};
  const { BADGES, C, DOW, DOW_LONG, E, LOC, QTPL, VAR, clamp, esc, store } = APP;
  const $ = (...a) => APP.$(...a);
  const active = (...a) => APP.active(...a);
  const addXP = (...a) => APP.addXP(...a);
  const award = (...a) => APP.award(...a);
  const burst = (...a) => APP.burst(...a);
  const checkBadges = (...a) => APP.checkBadges(...a);
  const closeSheet = (...a) => APP.closeSheet(...a);
  const ctxFor = (...a) => APP.ctxFor(...a);
  const dailyQuests = (...a) => APP.dailyQuests(...a);
  const dayDiff = (...a) => APP.dayDiff(...a);
  const f0 = (...a) => APP.f0(...a);
  const fmtVal = (...a) => APP.fmtVal(...a);
  const freqText = (...a) => APP.freqText(...a);
  const glyphSvg = (...a) => APP.glyphSvg(...a);
  const goalApplied = (...a) => APP.goalApplied(...a);
  const habitsMet = (...a) => APP.habitsMet(...a);
  const icon = (...a) => APP.icon(...a);
  const isNative = (...a) => APP.isNative(...a);
  const levelOf = (...a) => APP.levelOf(...a);
  const qCount = (...a) => APP.qCount(...a);
  const qDone = (...a) => APP.qDone(...a);
  const qDue = (...a) => APP.qDue(...a);
  const qScheduled = (...a) => APP.qScheduled(...a);
  const qStreak = (...a) => APP.qStreak(...a);
  const qTarget = (...a) => APP.qTarget(...a);
  const qWeekDone = (...a) => APP.qWeekDone(...a);
  const render = (...a) => APP.render(...a);
  const saveValues = (...a) => APP.saveValues(...a);
  const sheet = (...a) => APP.sheet(...a);
  const sign = (...a) => APP.sign(...a);
  const streak = (...a) => APP.streak(...a);
  const syncReminders = (...a) => APP.syncReminders(...a);
  const titleOf = (...a) => APP.titleOf(...a);
  const toast = (...a) => APP.toast(...a);
  const todayKey = (...a) => APP.todayKey(...a);
  const uid = (...a) => APP.uid(...a);
  const weekStart = (...a) => APP.weekStart(...a);
  const xpFor = (...a) => APP.xpFor(...a);

  /* =========================================================
     ÉCRAN : QUÊTES
     ========================================================= */
  const W = (k, fr) => APP.word(k, fr);
  // Échelle de rangs : paliers, rang actuel et barre de progression vers le suivant
  function rankCard(prof) {
    const r = APP.rankInfo(prof.xp), n = APP.TITLES.length;
    const steps = APP.TITLES.map((_, i) => `<li class="gm-step ${i < r.index ? 'past' : ''} ${i === r.index ? 'now' : ''}" ${i === r.index ? 'aria-current="step"' : ''} title="${esc(APP.rankName(i))} · ${esc(W('level', 'Niveau'))} ${i * 2 + 1}"><span class="sr-only">${esc(APP.rankName(i))}</span></li>`).join('');
    return `<div class="gm-rank"><span class="title-chip">${esc(W('rank', 'Rang'))} ${r.index + 1} / ${n} · ${esc(r.name)}</span>
      <ol class="gm-steps" aria-label="${esc(W('rank', 'Rang'))}">${steps}</ol>
      ${r.next ? `<div class="meter accent" role="progressbar" aria-label="Progression vers ${esc(r.next)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(r.pct * 100)}"><i style="width:${r.pct * 100}%"></i></div><span class="xs muted">${esc(r.next)} au ${esc(W('level', 'niveau').toLowerCase())} ${r.nextLevel} · encore ${f0(r.xpLeft)} ${esc(W('xp', 'XP'))}</span>` : `<span class="xs muted">${esc(W('rank', 'Rang'))} maximal atteint</span>`}</div>`;
  }
  function viewQuests(view, prof) {
    try { if (APP.checkWeekly && APP.checkWeekly(prof)) store.save(); } catch (e) { console.error('défis', e); }
    const c = ctxFor(prof), lvl = levelOf(prof.xp), st = streak(prof);
    const now = new Date(), tk = todayKey(now), ci = prof.checkins[tk] || null;
    const qs = dailyQuests(prof, c.lev);
    const leverDone = (q) => APP.leverDone(prof, q);
    const into = prof.xp - xpFor(lvl), need = xpFor(lvl + 1) - xpFor(lvl);
    const g = prof.goal && prof.goal.targets ? prof.goal : null;
    const d0 = ci || { steps: '', active: '', sleep: '', drinks: '', cigs: '', stress: '', mood: '' };
    const smoker = prof.values.smoke === 'current' || (g && g.targets.smoke === 'former');
    let goalGain = 0;
    if (g) { const q = E.follow(c.p, Object.assign({}, c.p, goalApplied(prof, c.p))); goalGain = E.core(q).leTotal - c.ev.leTotal; }
    // XP de la semaine
    const ws = weekStart(now), wk = [];
    for (let i = 0; i < 7; i++) { const x = new Date(ws); x.setDate(ws.getDate() + i); wk.push({ k: todayKey(x), xp: prof.xpLog[todayKey(x)] || 0, today: todayKey(x) === tk }); }
    const wkMax = Math.max(40, ...wk.map((w) => w.xp)), wkTot = wk.reduce((s, w) => s + w.xp, 0);
    // Quêtes personnelles
    const mine = prof.quests.filter((q) => !q.archived);
    const dueNow = mine.filter((q) => qDue(q, now));
    const later = mine.filter((q) => !qDue(q, now));
    const nDone = dueNow.filter((q) => qDone(q, now)).length;
    const weekStrip = (q) => { let s = '<span class="week" aria-hidden="true">'; for (let i = 0; i < 7; i++) { const x = new Date(ws); x.setDate(ws.getDate() + i); const sch = q.freq === 'weekly' ? true : qScheduled(q, x); s += `<i class="${qDone(q, x) ? 'on' : sch ? '' : 'off'} ${todayKey(x) === tk ? 'today' : ''}"></i>`; } return s + '</span>'; };
    const qRow = (q) => {
      const cnt = qCount(q, now), tg = qTarget(q), dn = cnt >= tg, sk = qStreak(q);
      const ctl = q.kind === 'count'
        ? `<div class="ctr"><button type="button" data-qminus="${esc(q.id)}" aria-label="Retirer 1">−</button><span class="n">${cnt}/${tg}</span><button type="button" data-qplus="${esc(q.id)}" aria-label="Ajouter 1">+</button></div>`
        : `<button class="chk" type="button" data-qtoggle="${esc(q.id)}" aria-pressed="${dn}" aria-label="${dn ? 'Annuler' : 'Marquer comme faite'}">${dn ? icon('check') : ''}</button>`;
      return `<div class="myq ${dn ? 'done' : ''}">${q.kind === 'count' ? `<span class="chk" aria-hidden="true" style="${dn ? 'background:var(--accent);border-color:var(--accent);color:var(--accent-ink)' : ''}">${dn ? icon('check') : ''}</span>` : ctl}
        <div><div class="t">${esc(q.title)}</div><div class="meta"><span class="chip">${esc(freqText(q))}</span>${q.freq === 'weekly' ? `<span class="chip">${qWeekDone(q, now)}/${q.perWeek} cette semaine</span>` : ''}${sk ? `<span class="chip accent">Série ${sk}${q.freq === 'weekly' ? ' sem.' : ' j'}</span>` : ''}${q.reminder ? `<span class="chip">Rappel ${esc(q.reminder)}</span>` : ''}${weekStrip(q)}</div></div>
        <div class="row" style="gap:6px">${q.kind === 'count' ? ctl : ''}<span class="xp mono xs muted">+${q.xp || 15}</span><button class="icon-btn" type="button" data-qedit="${esc(q.id)}" aria-label="Modifier ${esc(q.title)}" >${icon('gear')}</button></div></div>`;
    };
    const badgeCard = (b) => {
      const got = !!prof.badges[b.id];
      let prog = '';
      if (!got && b.prog) { const [cur, goal] = b.prog(prof); prog = `<div class="prog"><i style="width:${clamp(cur / goal, 0, 1) * 100}%"></i></div><span class="xs muted">${f0(Math.min(cur, goal))} / ${goal}</span>`; }
      const fresh = got && (Date.now() - new Date(prof.badges[b.id]) < 3 * 864e5);
      return `<button type="button" data-badge="${esc(b.id)}" class="badge ${got ? '' : 'locked'} ${fresh ? 'new' : ''}" title="${got ? 'Obtenu le ' + new Date(prof.badges[b.id]).toLocaleDateString(LOC) : 'À débloquer'}">${APP.medal ? APP.medal(b.id, got) : glyphSvg(b.glyph, got)}<span>${esc(b.name)}</span>${b.tier ? `<span class="tier">${b.tier}</span>` : ''}${prog}</button>`;
    };
    view.innerHTML = `
      <div class="page-head"><div><h1>Quêtes</h1><p class="sub">Crée tes propres quêtes, note ta journée, gagne de l'XP et débloque des badges. Chaque petite action compte.</p></div>
        <div class="hero-head-actions actions"><span data-slot="quests-actions"></span><span data-slot="missions-actions"></span><span data-slot="plan-actions"></span><button class="btn primary" type="button" data-qnew>${icon('plus')} Nouvelle quête</button></div></div>
      <div data-slot="adventure"></div>
      <div data-slot="camp"></div>
      <div data-slot="ai-goals"></div>
      <div class="grid">
        <div class="tile q-hero c6 w5">
          <div class="q-hero-top">
            <div class="q-ring"><div class="ring-wrap" data-fill="${Math.round((into / need) * 100)}">${C.ring(into / need, { color: 'var(--accent)' })}<div class="ring-center"><span class="big l" data-count="${lvl}">${lvl}</span></div></div>
              <div class="q-ring-cap"><span class="label">${esc(W('level', 'Niveau'))}</span><span class="xs muted">${f0(into)} / ${f0(need)} ${esc(W('xp', 'XP'))}</span></div></div>
            ${rankCard(prof)}
          </div>
          <div class="row q-chips"><span class="chip accent">${st} jour${st > 1 ? 's' : ''} de suite</span><span class="chip">${Object.keys(prof.badges).length} badge${Object.keys(prof.badges).length > 1 ? 's' : ''}</span></div>
          <div class="q-week"><div class="row between"><span class="label">Cette semaine</span><span class="mono xs"><span data-count="${wkTot}">${f0(wkTot)}</span> XP</span></div>
            <div role="img" aria-label="${esc('XP par jour : ' + wk.map((w, i) => DOW_LONG[i] + ' ' + w.xp).join(', '))}" style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;align-items:end;height:64px;margin-top:8px">${wk.map((w) => `<div title="${w.xp} XP" style="height:${Math.max(4, (w.xp / wkMax) * 56)}px;border-radius:6px;background:${w.today ? 'var(--accent)' : w.xp ? 'var(--text)' : 'var(--surface-3)'};opacity:${w.xp || w.today ? 1 : 0.8}"></div>`).join('')}</div>
            <div aria-hidden="true" style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin-top:4px">${DOW.map((d) => `<span class="xs muted" style="text-align:center">${d}</span>`).join('')}</div></div>
        </div>
        <div class="tile q-list c6 w7">
          <div class="tile-head"><h2>Mes quêtes du jour</h2><span class="label">${nDone} / ${dueNow.length} faites</span></div>
          ${dueNow.length ? `<div class="meter accent" data-fill="${dueNow.length ? Math.round((nDone / dueNow.length) * 100) : 0}"><i style="width:${dueNow.length ? (nDone / dueNow.length) * 100 : 0}%"></i></div><div>${dueNow.map(qRow).join('')}</div>`
            : `<p class="small muted">Aucune quête prévue aujourd'hui. Crée ta première quête : une habitude à répéter chaque jour, certains jours ou quelques fois par semaine.</p>`}
          ${later.length ? `<details><summary class="small muted" style="cursor:pointer">Autres quêtes (${later.length}) : pas prévues aujourd'hui ou quota atteint</summary><div>${later.map(qRow).join('')}</div></details>` : ''}
          <div class="actions"><button class="btn" type="button" data-qnew>${icon('plus')} Créer une quête</button><button class="btn ghost" type="button" data-open="profiles" data-tab="rem">Régler mes rappels</button></div>
        </div>
        <div class="tile span-2 c6 w12">
          <div class="tile-head"><h2>Objectif santé</h2>${g ? `<span class="chip accent">${sign(goalGain)} ans à terme</span>` : ''}</div>
          ${g ? `<div class="xs muted">Échéance : ${new Date(g.deadline).toLocaleDateString(LOC, { day: 'numeric', month: 'long', year: 'numeric' })} · ${Math.max(0, dayDiff(new Date(), g.deadline))} jours restants</div>
            <div class="grid" style="margin-top:4px">${Object.entries(g.targets).filter(([id]) => !(APP.isExcluded && APP.isExcluded(prof, id))).map(([id, t]) => `<div class="span-2 c3 w6">${goalRow(prof, id, t)}</div>`).join('')}</div>
            <div class="actions"><button class="btn primary" type="button" id="goal-open">Modifier l'objectif</button><a class="btn" href="#sim">Simulateur</a><button class="btn danger" type="button" id="goal-del">Supprimer l'objectif</button></div><div id="goal-confirm"></div>`
            : `<p class="small muted">Choisis une ou plusieurs habitudes à améliorer et une échéance en deux touches.</p><div class="actions"><button class="btn primary" type="button" id="goal-open">${icon('plus')} Définir un objectif</button><a class="btn" href="#sim">Simulateur</a></div>`}
        </div>
        <form class="tile span-2 c6 w7" id="checkin" autocomplete="off">
          <div class="tile-head"><h2>Check-in du jour</h2><span class="label">${now.toLocaleDateString(LOC, { day: 'numeric', month: 'short' })}</span></div>
          <div class="checkin-grid">
            ${[['steps', 'Pas', 0, 50000, 100], ['active', 'Minutes actives', 0, 600, 5], ['sleep', 'Sommeil (h)', 0, 14, 0.25], ['drinks', 'Verres d\'alcool', 0, 30, 1], ...(smoker ? [['cigs', 'Cigarettes', 0, 80, 1]] : []), ['stress', 'Stress (0–10)', 0, 10, 1], ['mood', 'Humeur (0–10)', 0, 10, 1]]
              .map(([k, l, mi, ma, stp]) => `<div class="field"><label for="ci-${k}">${l}</label><input type="number" inputmode="decimal" id="ci-${k}" name="${k}" min="${mi}" max="${ma}" step="${stp}" value="${d0[k] === '' || d0[k] == null ? '' : d0[k]}"></div>`).join('')}
          </div>
          <div class="row between q-submit"><span class="xs muted">Habitudes : 8 000 pas · 30 min actives · 7–9 h de sommeil · ≤ 1 verre · 0 cigarette</span><button class="btn primary" type="submit">${ci ? 'Mettre à jour' : 'Enregistrer · +20 XP'}</button></div>
          <div class="actions"><button class="btn" type="button" id="apply-avg">Appliquer ma moyenne 7 jours au profil</button><span class="xs muted">Met à jour pas, activité, sommeil, alcool${smoker ? ', tabac' : ''} et stress.</span></div>
        </form>
        <div class="tile span-2 c6 w5">
          <div class="tile-head"><h2>${esc(APP.word('challenge', 'Défi') === 'Défi' ? 'Défis' : APP.word('challenge', 'Défi'))} du jour</h2><span class="label">+15 XP · tirés de tes leviers</span></div>
          <div>${qs.map((q) => `<div class="quest"><button class="chk" type="button" data-quest="${esc(q.id)}" aria-pressed="${leverDone(q)}" aria-label="Marquer comme fait">${leverDone(q) ? icon('check') : ''}</button><div><div>${esc(q.text)}</div><div class="xs muted">Levier : ${esc(q.lever === '_' ? 'bien-être général' : VAR[q.lever].short)} <button class="btn ghost sm" type="button" data-qadopt="${esc(q.text)}" data-dom="${q.lever === '_' ? 'mind' : VAR[q.lever].dom}">Garder chaque jour</button></div></div><span class="xp">+15</span></div>`).join('')}</div>
        </div>
        ${APP.weeklyHtml ? APP.weeklyHtml(prof) : ''}
        <div class="tile span-2 c6 w12" data-challenges-panel></div>
      </div>
      <div data-slot="spirits"></div>
      <div class="section-title"><h2>Badges</h2><span class="label">${Object.keys(prof.badges).filter((k) => BADGES.some((b) => b.id === k)).length} / ${BADGES.length}</span></div>
      <div class="badges">${BADGES.map(badgeCard).join('')}</div>`;

    const rerender = () => { store.save(); viewQuests(view, prof); };
    const findQ = (id) => prof.quests.find((q) => q.id === id);
    const setCount = (q, n, el) => {
      q.log = q.log || {};
      const was = qDone(q, now);
      if (n <= 0) delete q.log[tk]; else q.log[tk] = n;
      const is = qDone(q, now);
      if (!was && is) {
        addXP(prof, q.xp || 15, 'Quête · ' + q.title); burst(el);
        q.best = Math.max(q.best || 0, qStreak(q));
        APP.emit('quest-done', { prof, quest: q });
      } else if (was && !is) addXP(prof, -(q.xp || 15));
      checkBadges(prof); rerender();
    };
    view.querySelectorAll('[data-qtoggle]').forEach((b) => b.addEventListener('click', () => { const q = findQ(b.dataset.qtoggle); setCount(q, qDone(q, now) ? 0 : 1, b); }));
    view.querySelectorAll('[data-qplus]').forEach((b) => b.addEventListener('click', () => { const q = findQ(b.dataset.qplus); setCount(q, qCount(q, now) + 1, b); }));
    view.querySelectorAll('[data-qminus]').forEach((b) => b.addEventListener('click', () => { const q = findQ(b.dataset.qminus); setCount(q, qCount(q, now) - 1, b); }));
    view.querySelectorAll('[data-qedit]').forEach((b) => b.addEventListener('click', () => sheetQuest(prof, findQ(b.dataset.qedit))));
    view.querySelectorAll('[data-qnew]').forEach((b) => b.addEventListener('click', () => sheetQuest(prof, null)));
    view.querySelectorAll('[data-qadopt]').forEach((b) => b.addEventListener('click', () => sheetQuest(prof, null, { title: b.dataset.qadopt, dom: b.dataset.dom, kind: 'check', freq: 'daily', xp: 15 })));

    $('#checkin').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target), rec = {};
      ['steps', 'active', 'sleep', 'drinks', 'cigs', 'stress', 'mood'].forEach((k) => { const v = fd.get(k); rec[k] = v === null || v === '' ? null : parseFloat(String(v).replace(',', '.')); });
      if (rec.cigs == null && !smoker) rec.cigs = 0;
      const prev = prof.checkins[tk];
      // un check-in rempli uniquement par Health Connect ne compte pas comme un premier check-in manuel
      const first = !prev || (Array.isArray(prev.auto) && prev.auto.length > 0 && !Object.keys(prev).some((f) => f !== 'auto' && f !== 'quests' && prev[f] != null && prev[f] !== '' && !prev.auto.includes(f)) && !(prev.quests || []).length);
      rec.quests = (prof.checkins[tk] && prof.checkins[tk].quests) || [];
      prof.checkins[tk] = rec;
      APP.emit('checkin', { prof, day: tk });
      const hm = habitsMet(rec);
      if (first) { addXP(prof, 20 + hm * 10, `Check-in · ${hm} habitude${hm > 1 ? 's' : ''} tenue${hm > 1 ? 's' : ''}`); award(prof, 'checkin_1'); burst(e.submitter); } else toast('Check-in mis à jour');
      checkBadges(prof); rerender();
    });
    $('#apply-avg').addEventListener('click', () => {
      const days = []; for (let i = 0; i < 7; i++) { const d = new Date(); d.setDate(d.getDate() - i); const r = prof.checkins[todayKey(d)]; if (!r) continue; days.push(i === 0 && (r.auto || []).length ? Object.assign({}, r, { steps: r.auto.includes('steps') ? null : r.steps, active: r.auto.includes('active') ? null : r.active, today: true }) : r); } // aujourd'hui, lu en cours de journée, n'est pas complet
      if (days.length < 3) { toast('Il faut au moins 3 check-ins sur les 7 derniers jours'); return; }
      const avg = (k) => { const a = days.map((d) => d[k]).filter((x) => x != null && !isNaN(x)); return a.length ? a.reduce((s, x) => s + x, 0) / a.length : null; };
      const v = Object.assign({}, prof.values), set = (id, x) => { if (x != null) v[id] = clamp(Math.round(x / VAR[id].step) * VAR[id].step, VAR[id].min, VAR[id].max); };
      set('steps', avg('steps')); set('mvpa', LS.healthLogic ? LS.healthLogic.weekActive(days) : null); set('sleep', avg('sleep')); set('alcohol', avg('drinks') != null ? avg('drinks') * 7 : null); set('stress', avg('stress'));
      if (prof.values.smoke === 'current') { const cg = avg('cigs'); if (cg != null) { if (cg === 0 && days.length >= 7) { v.smoke = 'former'; v.quit_years = 0; } else set('cpd', Math.max(1, cg)); } }
      saveValues(prof, v); toast('Profil mis à jour avec ta moyenne sur 7 jours'); viewQuests(view, prof);
    });
    view.querySelectorAll('[data-quest]').forEach((b) => b.addEventListener('click', () => {
      const q = qs.find((x) => x.id === b.dataset.quest);
      if (q) APP.toggleDaily(prof, q, b);
      rerender();
    }));
    const cp = $('[data-challenges-panel]');
    if (cp) { try { if (APP.challengesPanel) APP.challengesPanel(cp, prof); else cp.remove(); } catch (e) { console.error('challenges', e); } }
    const gOpen = $('#goal-open');
    if (gOpen && APP.openGoalSheet) gOpen.addEventListener('click', () => APP.openGoalSheet(prof));
    const del = $('#goal-del');
    if (del) del.addEventListener('click', () => {
      $('#goal-confirm').innerHTML = `<div class="confirm">Supprimer l'objectif et sa projection ? <button class="btn sm danger" type="button" id="goal-del-yes">Supprimer</button><button class="btn sm" type="button" id="goal-del-no">Annuler</button></div>`;
      $('#goal-del-yes').addEventListener('click', () => { prof.goal = null; store.save(); toast('Objectif supprimé'); viewQuests(view, prof); });
      $('#goal-del-no').addEventListener('click', () => ($('#goal-confirm').innerHTML = ''));
    });
  }

  // Création / modification d'une quête personnelle
  function sheetQuest(prof, q, preset) {
    const isNew = !q;
    const d = Object.assign({ title: '', dom: 'move', kind: 'check', target: 5, unit: '', freq: 'daily', days: [0, 1, 2, 3, 4], perWeek: 3, date: todayKey(), xp: 20, reminder: null }, q || preset || {});
    const back = sheet(isNew ? 'Nouvelle quête' : 'Modifier la quête', '<div data-qbody></div>');
    const body = back.querySelector('[data-qbody]');
    const draw = () => {
      body.innerHTML = `
        <div class="form-grid">
          <div class="field" style="grid-column:1/-1"><label for="q-title">Nom de la quête</label><input type="text" id="q-title" maxlength="60" value="${esc(d.title)}" placeholder="Ex. Marcher après le déjeuner"></div>
        </div>
        ${isNew ? `<div class="field" style="margin-top:12px"><span class="label">Modèles rapides</span><div class="tpl-strip">${QTPL.map((t, i) => `<button class="tpl" type="button" data-tpl="${i}"><b style="font-weight:500">${esc(t.title)}</b><span class="xs muted">${esc(freqText(t))} · +${t.xp} XP</span></button>`).join('')}</div></div>` : ''}
        <div class="form-grid" style="margin-top:14px">
          <div class="field"><label for="q-dom">Catégorie</label><select id="q-dom">${LS.DOMAINS.map((x) => `<option value="${esc(x.id)}" ${d.dom === x.id ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select></div>
          <div class="field"><span class="lab">Type</span><div class="seg" data-kind>${[['check', 'Case à cocher'], ['count', 'Compteur']].map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${d.kind === k}">${l}</button>`).join('')}</div></div>
          ${d.kind === 'count' ? `<div class="field"><label for="q-target">Objectif par jour</label><input type="number" id="q-target" min="1" max="100" step="1" value="${esc(d.target)}"></div><div class="field"><label for="q-unit">Unité</label><input type="text" id="q-unit" maxlength="16" value="${esc(d.unit || '')}" placeholder="verres, portions, pages…"></div>` : ''}
        </div>
        ${APP.sceneStrip ? `<div class="field" style="margin-top:14px">${APP.sceneStrip(d.scene || LS.Scenes.of(prof, { key: q ? 'q:' + q.id : '', title: d.title, stat: LS.habitsLogic ? LS.habitsLogic.statOf({ label: d.title, q: { dom: d.dom } }) : '' }), 'q', d.scOpen)}</div>` : ''}
        <div class="field" style="margin-top:14px"><span class="lab">Fréquence</span><div class="seg" data-freq>${[['daily', 'Chaque jour'], ['days', 'Certains jours'], ['weekly', 'X fois / semaine'], ['once', 'Une seule fois']].map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${d.freq === k}">${l}</button>`).join('')}</div></div>
        ${d.freq === 'days' ? `<div class="days" style="margin-top:10px" role="group" aria-label="Jours">${DOW.map((x, i) => `<button type="button" data-day="${i}" aria-pressed="${d.days.includes(i)}" aria-label="${DOW_LONG[i]}">${x}</button>`).join('')}</div>` : ''}
        ${d.freq === 'weekly' ? `<div class="field" style="margin-top:10px;max-width:220px"><label for="q-pw">Nombre de fois par semaine</label><input type="number" id="q-pw" min="1" max="7" step="1" value="${esc(d.perWeek)}"></div>` : ''}
        ${d.freq === 'once' ? `<div class="field" style="margin-top:10px;max-width:220px"><label for="q-date">Date</label><input type="date" id="q-date" value="${esc(d.date)}"></div>` : ''}
        <div class="field" style="margin-top:14px"><span class="lab">Difficulté (XP gagnée)</span><div class="seg" data-xp>${[[10, 'Facile · 10'], [20, 'Moyen · 20'], [35, 'Difficile · 35']].map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${d.xp === k}">${l}</button>`).join('')}</div></div>
        <div class="set-row" style="margin-top:14px"><label class="row" for="q-rem-on"><span class="toggle"><input type="checkbox" id="q-rem-on" ${d.reminder ? 'checked' : ''}><span></span></span>Rappel</label>${d.reminder ? `<input type="time" id="q-rem" value="${esc(d.reminder)}">` : '<span class="xs muted">Une notification à l\'heure choisie les jours prévus</span>'}</div>
        <p class="small" data-err style="color:var(--bad)"></p>
        <div data-qconfirm></div>
        <div class="sheet-foot">${isNew ? '<span></span>' : '<button class="btn danger" type="button" data-qdel>Supprimer</button>'}<div class="row"><button class="btn" type="button" data-close>Annuler</button><button class="btn primary" type="button" data-qsave>${isNew ? 'Créer la quête' : 'Enregistrer'}</button></div></div>`;
    };
    if (APP.bindScenes) APP.bindScenes(body, (n, id) => { d.scene = id; d.scOpen = true; });
    const readInputs = () => {
      const v = (id) => { const el = body.querySelector('#' + id); return el ? el.value : null; };
      if (v('q-title') != null) d.title = v('q-title');
      if (v('q-dom')) d.dom = v('q-dom');
      if (v('q-target') != null) d.target = clamp(parseInt(v('q-target'), 10) || 1, 1, 100);
      if (v('q-unit') != null) d.unit = v('q-unit');
      if (v('q-pw') != null) d.perWeek = clamp(parseInt(v('q-pw'), 10) || 1, 1, 7);
      if (v('q-date')) d.date = v('q-date');
      if (v('q-rem')) d.reminder = v('q-rem');
    };
    body.addEventListener('click', (e) => {
      const t = e.target;
      const tpl = t.closest('[data-tpl]');
      if (tpl) { Object.assign(d, JSON.parse(JSON.stringify(QTPL[+tpl.dataset.tpl]))); draw(); return; }
      const seg = t.closest('[data-kind] [data-v], [data-freq] [data-v], [data-xp] [data-v]');
      if (seg) {
        readInputs();
        const grp = seg.parentElement;
        if (grp.hasAttribute('data-kind')) d.kind = seg.dataset.v;
        if (grp.hasAttribute('data-freq')) d.freq = seg.dataset.v;
        if (grp.hasAttribute('data-xp')) d.xp = +seg.dataset.v;
        draw(); return;
      }
      const day = t.closest('[data-day]');
      if (day) { readInputs(); const i = +day.dataset.day; d.days = d.days.includes(i) ? d.days.filter((x) => x !== i) : d.days.concat(i); draw(); return; }
      if (t.closest('[data-qsave]')) {
        readInputs();
        const err = body.querySelector('[data-err]');
        if (!d.title.trim()) { err.textContent = 'Donne un nom à ta quête.'; return; }
        if (d.freq === 'days' && !d.days.length) { err.textContent = 'Choisis au moins un jour.'; return; }
        const clean = { title: d.title.trim(), dom: d.dom, kind: d.kind, target: d.kind === 'count' ? d.target : 1, unit: d.kind === 'count' ? d.unit : '', freq: d.freq, days: d.freq === 'days' ? d.days.slice().sort() : [], perWeek: d.freq === 'weekly' ? d.perWeek : null, date: d.freq === 'once' ? d.date : null, xp: d.xp, reminder: d.reminder || null };
        if (isNew) {
          const nq = Object.assign({ id: uid(), created: new Date().toISOString(), log: {} }, clean); prof.quests.push(nq); if (d.scene && LS.Scenes) LS.Scenes.set(prof, 'q:' + nq.id, d.scene);
          addXP(prof, 10, 'Quête créée'); award(prof, 'custom_1');
        } else { Object.assign(q, clean); if (d.scene && LS.Scenes) LS.Scenes.set(prof, 'q:' + q.id, d.scene); }
        if (clean.reminder) award(prof, 'reminder');
        store.save(); syncReminders(!!clean.reminder); closeSheet(); render();
        if (clean.reminder && !isNative() && 'Notification' in window && Notification.permission === 'default') toast('Autorise les notifications dans Profil → Rappels pour recevoir ce rappel');
        return;
      }
      if (t.closest('[data-qdel]')) {
        body.querySelector('[data-qconfirm]').innerHTML = `<div class="confirm" style="margin-top:10px">Supprimer « ${esc(q.title)} » et son historique ? <button class="btn sm danger" type="button" data-qdel-yes>Supprimer</button><button class="btn sm" type="button" data-qdel-no>Annuler</button></div>`;
        return;
      }
      if (t.closest('[data-qdel-yes]')) { prof.quests = prof.quests.filter((x) => x !== q); store.save(); syncReminders(false); closeSheet(); render(); toast('Quête supprimée'); return; }
      if (t.closest('[data-qdel-no]')) { body.querySelector('[data-qconfirm]').innerHTML = ''; }
    });
    body.addEventListener('change', (e) => {
      if (e.target.id === 'q-rem-on') { readInputs(); d.reminder = e.target.checked ? d.reminder || '08:00' : null; draw(); }
    });
    draw();
  }
  function goalRow(prof, id, t) {
    const v = VAR[id]; if (!v) return '';
    const cur = prof.values[id], from = prof.goal.from ? prof.goal.from[id] : cur;
    let prog;
    if (typeof t === 'number' && typeof cur === 'number' && typeof from === 'number') prog = from === t ? 1 : clamp((cur - from) / (t - from), 0, 1);
    else prog = cur === t ? 1 : 0;
    return `<div class="goal-row"><div><div>${esc(v.label)}</div><div class="xs muted">${esc(fmtVal(v, from, prof))} → <b style="color:var(--text)">${esc(fmtVal(v, t, prof))}</b> · actuel ${esc(fmtVal(v, cur, prof))}</div><div class="meter accent" style="margin-top:6px"><i style="width:${prog * 100}%"></i></div></div><span class="label" style="align-self:center">${f0(prog * 100)} %</span></div>`;
  }

  APP.views.quests = viewQuests;
  Object.assign(APP, { viewQuests, sheetQuest, goalRow });
})();
