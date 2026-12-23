/* Lifespan — écran Temps. Partie de LS.app (MASTER.md §8). */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {};
  const { C, DOW, E, LOC, VARS } = APP;
  const $ = (...a) => APP.$(...a);
  const ctxFor = (...a) => APP.ctxFor(...a);
  const deltaClass = (...a) => APP.deltaClass(...a);
  const f1 = (...a) => APP.f1(...a);
  const fmtVal = (...a) => APP.fmtVal(...a);
  const icon = (...a) => APP.icon(...a);
  const sign = (...a) => APP.sign(...a);
  const todayKey = (...a) => APP.todayKey(...a);

  /* =========================================================
     ÉCRAN : TEMPS
     ========================================================= */
  // Variables retirées = moyenne de population (APP.flatFor), comme sur Maintenant. engine.js recalcule le profil à partir de profile.values :
  // on lui passe donc un profil dont les valeurs retirées sont déjà remplacées (sans toucher au profil enregistré).
  function effValues(prof, values) {
    const ex = APP.excludedOf(prof);
    const vals = Object.assign({}, values || prof.values);
    if (!ex.length) return vals;
    const fl = APP.flatFor(prof, values);
    ex.forEach((id) => { if (id !== 'height' && fl[id] !== undefined) vals[id] = fl[id]; });
    return vals;
  }
  function effProfile(prof) {
    const ex = APP.excludedOf(prof);
    if (!ex.length) return prof;
    const q = Object.assign({}, prof, { values: effValues(prof) });
    if (ex.includes('height')) q.height = APP.flatFor(prof).height;
    q.history = (prof.history || []).map((h) => Object.assign({}, h, { values: effValues(prof, h.values) }));
    return q;
  }
  const timeState = { metric: 'leTotal', years: 5, month: null };
  function viewTime(view, prof) {
    const c = ctxFor(prof);
    const METRICS = { leTotal: { label: 'Âge attendu', up: true }, haleTotal: { label: 'En bonne santé', up: true }, riskAge: { label: 'Âge de risque', up: false } };
    const M = METRICS[timeState.metric];
    const eff = effProfile(prof);
    const traj = E.trajectory(eff, { years: timeState.years });
    const hist = E.historyPoints(eff);
    const now = new Date();
    const first = hist[0], lastM = traj.maintain[traj.maintain.length - 1], lastG = traj.goal ? traj.goal[traj.goal.length - 1] : null;
    const cur = c.ev[timeState.metric];
    const dStart = first ? cur - first[timeState.metric] : 0;
    const goalGain = lastG ? lastG[timeState.metric] - lastM[timeState.metric] : 0;
    view.innerHTML = `
      <div class="page-head"><div><h1>Temps</h1><p class="sub">D'où tu viens, où tu en es, et où tu vas selon que tu gardes tes habitudes ou que tu atteins tes objectifs.</p></div>
        <div class="row"><div class="seg" id="t-metric" role="group" aria-label="Indicateur">${Object.entries(METRICS).map(([k, m]) => `<button type="button" data-k="${k}" aria-pressed="${k === timeState.metric}">${m.label}</button>`).join('')}</div>
        <div class="seg" id="t-years" role="group" aria-label="Horizon">${[1, 3, 5, 10].map((y) => `<button type="button" data-y="${y}" aria-pressed="${y === timeState.years}">${y} an${y > 1 ? 's' : ''}</button>`).join('')}</div></div></div>
      <div class="kpis">
        <div class="tile"><span class="label">Depuis le début</span><span class="big s">${first ? sign(dStart) : '—'}<span class="unit">ANS</span></span><span class="xs muted">${first ? 'depuis le ' + new Date(first.date).toLocaleDateString(LOC) : 'Enregistre ton profil pour démarrer l\'historique'}</span></div>
        <div class="tile"><span class="label">Aujourd'hui</span><span class="big s">${f1(cur)}<span class="unit">ANS</span></span><span class="xs muted">${M.label.toLowerCase()}</span></div>
        <div class="tile"><span class="label">Dans ${timeState.years} an${timeState.years > 1 ? 's' : ''} · maintien</span><span class="big s">${f1(lastM[timeState.metric])}<span class="unit">ANS</span></span><span class="xs muted">si rien ne change</span></div>
        <div class="tile"><span class="label">Dans ${timeState.years} an${timeState.years > 1 ? 's' : ''} · objectif</span><span class="big s" style="color:var(--accent)">${lastG ? f1(lastG[timeState.metric]) : '—'}<span class="unit">ANS</span></span><span class="xs muted">${lastG ? sign(goalGain) + ' ans vs maintien' : 'Aucun objectif en cours'}</span></div>
      </div>
      <div data-slot="wellbeing-time"></div>
      <div class="tile" style="margin-top:var(--gap)">
        <div class="tile-head"><h2>${M.label} dans le temps</h2><span class="chip grade-C">Projection</span></div>
        <div class="legend"><span style="color:var(--text)"><i></i>Historique</span><span style="color:var(--muted)"><i class="dash"></i>Maintien</span><span style="color:var(--accent)"><i></i>Objectif</span></div>
        <div class="chart" id="traj"></div>
        <details><summary class="small muted" style="cursor:pointer">Voir les valeurs en tableau</summary><div class="scroll-x"><table class="data-table"><thead><tr><th>Date</th><th>Historique</th><th>Maintien</th><th>Objectif</th></tr></thead><tbody>
          ${hist.map((h) => `<tr><td>${C.fmtDate(h.date)}</td><td>${f1(h[timeState.metric])}</td><td></td><td></td></tr>`).join('')}
          ${traj.maintain.map((m, i) => `<tr><td>${C.fmtDate(m.date)}</td><td></td><td>${f1(m[timeState.metric])}</td><td>${traj.goal ? f1(traj.goal[i][timeState.metric]) : ''}</td></tr>`).join('')}
        </tbody></table></div></details>
        <p class="xs muted">${M.up ? '' : 'Pour l\'âge de risque, plus bas = mieux. '}La projection « Objectif » suit une rampe jusqu'à l'échéance, puis applique le délai biologique propre à chaque habitude (ex. activité ~6 mois, nutrition ~18 mois, tabac : baisse du risque sur plusieurs années).</p>
      </div>
      <div class="grid" style="margin-top:var(--gap)">
        <div class="tile span-2 c3 w6"><div class="tile-head"><h2>Calendrier</h2><div class="row"><button class="icon-btn" id="cal-prev" type="button" aria-label="Mois précédent">${icon('left')}</button><span class="label" id="cal-title"></span><button class="icon-btn" id="cal-next" type="button" aria-label="Mois suivant">${icon('right')}</button></div></div>
          <div id="cal"></div>
          <div class="legend"><span><i style="border:0;width:10px;height:10px;border-radius:3px;background:color-mix(in srgb,var(--text) 34%,var(--surface-2))"></i>Check-in (plus foncé = plus d'habitudes tenues)</span><span><i style="border:0;width:7px;height:7px;border-radius:50%;background:var(--accent)"></i>Jalon</span></div></div>
        <div class="tile span-2 c3 w6 lifegrid"><div class="tile-head"><h2>Ta vie en mois</h2><span class="label">1 point = 1 mois</span></div>
          <canvas id="life" role="img" aria-label="Grille de vie en mois"></canvas>
          <div class="legend"><span style="color:var(--text)"><i></i>Vécu</span><span style="color:var(--muted)"><i></i>Attendu (${f1(c.ev.leTotal)} ans)</span><span style="color:var(--accent)"><i></i>Gagné avec l'objectif</span></div></div>
      </div>
      <div class="section-title"><h2>Journal</h2><span class="label">instantanés du profil</span></div>
      <div class="tile">${hist.length ? hist.slice().reverse().map((h, i, arr) => { const prev = arr[i + 1]; const d = prev ? h.leTotal - prev.leTotal : 0; return `<div class="goal-row"><div><div>${new Date(h.date).toLocaleDateString(LOC, { day: 'numeric', month: 'long', year: 'numeric' })}</div><div class="xs muted">${prev ? changesText(prof.history[prof.history.length - 1 - i - 1].values, prof.history[prof.history.length - 1 - i].values) : 'Premier instantané'}</div></div><div style="text-align:right"><div class="big s">${f1(h.leTotal)}</div>${prev ? `<span class="delta ${deltaClass(d)}">${sign(d)} an</span>` : ''}</div></div>`; }).join('') : '<p class="small muted">Chaque fois que tu enregistres ton profil, un instantané daté est ajouté ici.</p>'}</div>`;

    const mv = (arr) => arr.map((o) => ({ x: o.date, y: o[timeState.metric] }));
    const series = [];
    if (hist.length) series.push({ label: 'Historique', color: 'var(--text)', dots: true, points: hist.map((h) => ({ x: h.date, y: h[timeState.metric] })) });
    series.push({ label: 'Maintien', color: 'var(--muted)', dash: true, points: mv(traj.maintain) });
    if (traj.goal) series.push({ label: 'Objectif', color: 'var(--accent)', points: mv(traj.goal) });
    C.line($('#traj'), { series, xType: 'time', marker: { x: now, label: 'Aujourd\'hui' }, yFmt: (v) => f1(v), yTip: (v) => f1(v) + ' ans', height: 280, aria: M.label + ' : historique et projections' });

    $('#t-metric').addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) { timeState.metric = b.dataset.k; viewTime(view, prof); } });
    $('#t-years').addEventListener('click', (e) => { const b = e.target.closest('[data-y]'); if (b) { timeState.years = +b.dataset.y; viewTime(view, prof); } });
    if (!timeState.month) { timeState.month = new Date(); timeState.month.setDate(1); }
    const drawCal = () => renderCalendar(prof, timeState.month);
    $('#cal-prev').addEventListener('click', () => { timeState.month.setMonth(timeState.month.getMonth() - 1); drawCal(); });
    $('#cal-next').addEventListener('click', () => { timeState.month.setMonth(timeState.month.getMonth() + 1); drawCal(); });
    drawCal();
    const goalLE = lastG ? E.core(E.follow(c.p, Object.assign({}, c.p, goalApplied(prof, c.p)))).leTotal : c.ev.leTotal;
    drawLifeGrid($('#life'), c.ev.age, c.ev.leTotal, goalLE);
  }
  function goalApplied(prof, p) {
    const t = Object.assign({}, (prof.goal && prof.goal.targets) || {});
    // Une variable retirée par l'utilisateur ne compte plus dans l'objectif
    (APP.excludedOf ? APP.excludedOf(prof) : []).forEach((id) => { delete t[id]; if (id === 'smoke') delete t.quit_years; });
    if (t.smoke === 'former' && p.smoke === 'current') t.quit_years = 0;
    return t;
  }
  function changesText(a, b) {
    const ch = VARS.filter((v) => a[v.id] !== b[v.id] && v.lhr).slice(0, 4).map((v) => `${LS.i18n.t(v.short)} ${LS.i18n.t(fmtVal(v, a[v.id]))} → ${LS.i18n.t(fmtVal(v, b[v.id]))}`);
    return ch.length ? ch.join(' · ') : 'Aucun changement de valeur';
  }
  function habitsMet(ci) {
    let n = 0;
    if (ci.steps >= 8000) n++;
    if (ci.active >= 30) n++;
    if (ci.sleep >= 7 && ci.sleep <= 9) n++;
    if (ci.drinks <= 1) n++;
    if (ci.cigs === 0 || ci.cigs == null) n++;
    return n;
  }
  function renderCalendar(prof, month) {
    const box = $('#cal'); if (!box) return;
    $('#cal-title').textContent = month.toLocaleDateString(LOC, { month: 'long', year: 'numeric' });
    const start = new Date(month); const dow = (start.getDay() + 6) % 7; start.setDate(1 - dow);
    const milestones = new Set();
    (prof.history || []).forEach((h) => milestones.add(todayKey(h.date)));
    if (prof.goal && prof.goal.deadline) milestones.add(todayKey(prof.goal.deadline));
    const tk = todayKey();
    let s = DOW.map((d) => `<div class="dow" data-notr>${d}</div>`).join('');
    for (let i = 0; i < 42; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      const k = todayKey(d), ci = prof.checkins[k];
      const lvl = ci ? Math.min(3, Math.max(1, Math.ceil(habitsMet(ci) / 1.7))) : 0;
      const isGoal = prof.goal && k === todayKey(prof.goal.deadline);
      s += `<div class="day ${d.getMonth() !== month.getMonth() ? 'out' : ''} ${k === tk ? 'today' : ''} ${lvl ? 'lvl' + lvl : ''}" title="${ci ? habitsMet(ci) + ' habitude(s) tenue(s)' : ''}${isGoal ? ' · Échéance de l\'objectif' : ''}"><span>${d.getDate()}</span>${ci ? `<span class="sr-only">, ${habitsMet(ci)} habitude(s) tenue(s)</span>` : ''}${milestones.has(k) ? '<span class="ms"></span>' : ''}</div>`;
      if (i >= 34 && d.getMonth() !== month.getMonth() && i % 7 === 6) break;
    }
    box.innerHTML = `<div class="cal">${s}</div>`;
  }
  function drawLifeGrid(canvas, age, le, goalLe) {
    if (!canvas) return;
    const draw = () => {
      const W = canvas.clientWidth || 400, dpr = Math.min(2, window.devicePixelRatio || 1);
      const blocksPerRow = W >= 400 ? 5 : 2, rowsOfBlocks = Math.ceil(10 / blocksPerRow);
      const gapB = W >= 400 ? 8 : 12, cell = (W - gapB * (blocksPerRow - 1)) / (blocksPerRow * 12);
      const bh = cell * 10, H = rowsOfBlocks * bh + (rowsOfBlocks - 1) * gapB + 16;
      canvas.style.height = H + 'px'; canvas.width = W * dpr; canvas.height = H * dpr;
      const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const cs = getComputedStyle(document.documentElement), col = (n) => cs.getPropertyValue(n).trim();
      const cText = col('--text'), cMuted = col('--muted'), cAcc = col('--accent'), cFaint = col('--surface-3');
      const nowM = age * 12, leM = le * 12, gM = goalLe * 12;
      ctx.font = '10px ' + (col('--f-mono') || 'monospace');
      for (let dec = 0; dec < 10; dec++) {
        const bx = (dec % blocksPerRow) * (12 * cell + gapB), by = Math.floor(dec / blocksPerRow) * (bh + gapB) + 14;
        ctx.fillStyle = cMuted; ctx.fillText(dec * 10 + (LS.i18n && LS.i18n.lang === 'en' ? ' yrs' : ' ans'), bx, by - 4);
        for (let y = 0; y < 10; y++) for (let m = 0; m < 12; m++) {
          const idx = (dec * 10 + y) * 12 + m;
          let c = cFaint, r = cell * 0.26;
          if (idx < nowM) { c = cText; r = cell * 0.34; } else if (idx < leM) { c = cMuted; r = cell * 0.3; } else if (idx < gM) { c = cAcc; r = cell * 0.34; }
          ctx.fillStyle = c; ctx.beginPath(); ctx.arc(bx + m * cell + cell / 2, by + y * cell + cell / 2, Math.max(1, r), 0, 6.2832); ctx.fill();
        }
      }
    };
    draw();
    const ro = new ResizeObserver(() => { if (canvas.isConnected) draw(); else ro.disconnect(); }); ro.observe(canvas);
  }

  APP.views.time = viewTime;
  Object.assign(APP, { timeState, viewTime, goalApplied, changesText, habitsMet, renderCalendar, drawLifeGrid });
})();
