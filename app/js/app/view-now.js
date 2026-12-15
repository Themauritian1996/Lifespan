/* Lifespan — écran Maintenant. Partie de LS.app (MASTER.md §8). */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {};
  const { C, E, F1, F2, LOC, VAR, clamp, esc, simState, store } = APP;
  const $ = (...a) => APP.$(...a);
  const active = (...a) => APP.active(...a);
  const addXP = (...a) => APP.addXP(...a);
  const avatarParams = (...a) => APP.avatarParams(...a);
  const award = (...a) => APP.award(...a);
  const ctxFor = (...a) => APP.ctxFor(...a);
  const deltaClass = (...a) => APP.deltaClass(...a);
  const ensureSim = (...a) => APP.ensureSim(...a);
  const f0 = (...a) => APP.f0(...a);
  const f1 = (...a) => APP.f1(...a);
  const fmtVal = (...a) => APP.fmtVal(...a);
  const icon = (...a) => APP.icon(...a);
  const legendOrgans = (...a) => APP.legendOrgans(...a);
  const levelOf = (...a) => APP.levelOf(...a);
  const mountAvatar = (...a) => APP.mountAvatar(...a);
  const pct = (...a) => APP.pct(...a);
  const riskChip = (...a) => APP.riskChip(...a);
  const sign = (...a) => APP.sign(...a);
  const streak = (...a) => APP.streak(...a);
  const titleOf = (...a) => APP.titleOf(...a);
  const toast = (...a) => APP.toast(...a);
  const xpFor = (...a) => APP.xpFor(...a);

  /* =========================================================
     ÉCRAN : MAINTENANT
     ========================================================= */
  function viewNow(view, prof) {
    const c = ctxFor(prof), p = c.p, ev = c.ev, lev = c.lev;
    const dLE = ev.leTotal - ev.popLeTotal, dH = ev.haleTotal - ev.popHaleTotal, gapRisk = ev.riskAge - ev.age;
    const lvl = levelOf(prof.xp), st = streak(prof);
    const country = LS.COUNTRIES[prof.country] || LS.COUNTRIES.FR;
    const pot = ev.optLeTotal - ev.leTotal;
    const years = Math.round(ev.leTotal);
    let dots = '';
    for (let i = 0; i < 100; i++) dots += `<i class="${i < Math.floor(ev.age) ? 'on' : i < years ? '' : ''}" style="${i >= Math.floor(ev.age) && i < years ? 'background:var(--muted)' : i >= years && i < Math.round(ev.optLeTotal) ? 'background:var(--accent);opacity:.8' : ''}"></i>`;
    const pop0 = E.core(p, { scale: 0 });
    const popMort = pop0.mort10;
    const goal = prof.goal && prof.goal.targets ? Object.keys(prof.goal.targets).length : 0;

    view.innerHTML = `
      ${prof.example ? `<div class="banner"><span><b>Profil exemple.</b> Ces chiffres sont ceux d'Alex, un personnage fictif. Crée ton profil pour voir les tiens.</span><button class="btn primary sm" data-open="edit" data-new="1" type="button">${icon('plus')} Créer mon profil</button></div>` : ''}
      ${!prof.example && Object.keys(prof.checkins).length + prof.history.length > 3 && (!store.data.settings.lastBackup || Date.now() - new Date(store.data.settings.lastBackup) > 30 * 864e5) ? `<div class="banner"><span><b>Pense à sauvegarder ta progression.</b> Tes données restent sur cet appareil : une sauvegarde chiffrée te protège en cas de perte ou de changement de téléphone.</span><button class="btn sm" data-open="profiles" data-tab="sec" type="button">Sauvegarder</button></div>` : ''}
      <div class="page-head">
        <div><div class="label"><span class="live"></span>&nbsp; ${esc(new Date().toLocaleDateString(LOC, { weekday: 'long', day: 'numeric', month: 'long' }))}</div>
          <h1>${esc(prof.name)}, ${f0(Math.floor(ev.age))} ans</h1>
          <p class="sub">${prof.sex === 'F' ? 'Femme' : 'Homme'} · ${esc(country.label)} · comparé à la population ${esc(country.label === 'France' ? 'française' : 'de référence')} du même âge et du même sexe.</p></div>
        <div class="actions"><button class="btn" data-open="edit" type="button">Modifier mes valeurs</button><a class="btn primary" href="#sim">${icon('sim')} Simuler un changement</a></div>
      </div>
      <div data-slot="scene"></div>
      <div data-slot="plan-review"></div>
      <div data-slot="plan-card"></div>
      <div data-slot="rewards-bar"></div>
      <div data-slot="habits-today"></div>
      <div data-slot="ai-coach"></div>
      <div class="grid">
        <div class="tile avatar-tile span-2 c3 w4 r2">
          <canvas id="av-now" role="img" aria-label="Avatar : silhouette selon l'IMC, organes colorés selon les risques"></canvas>
          <div class="avatar-hud"><span class="chip">${prof.sex === 'F' ? 'F' : 'H'} · ${f0(Math.floor(ev.age))} ans</span><span class="chip ${gapRisk > 1 ? 'warn' : gapRisk < -1 ? 'good' : ''}">Âge de risque ${f0(ev.riskAge)}</span></div>
          <div class="avatar-foot">${legendOrgans()}<span class="label">Potentiel ${ev.score} %</span></div>
        </div>
        <div class="tile hero-le span-2 c3 w5">
          <div class="tile-head"><span class="label">Âge attendu</span><span class="chip">${sign(dLE)} ans vs moyenne</span></div>
          <div><span class="big xl">${f1(ev.leTotal)}</span><span class="unit">ANS</span></div>
          <div class="band">Fourchette ${f1(ev.leLo)} – ${f1(ev.leHi)} · moyenne ${f1(ev.popLeTotal)} ans · ${f1(ev.le)} années restantes en moyenne</div>
          <div class="dotbar" aria-label="Chaque point est une année : vécues, attendues, gagnables">${dots}</div>
          <div class="legend"><span><i style="color:var(--text)"></i>Vécu</span><span><i style="color:var(--muted)"></i>Attendu</span><span><i style="color:var(--accent)"></i>Gagnable avec tes leviers (+${f1(pot)} ans)</span></div>
        </div>
        <div class="tile c2 w3" style="align-items:center">
          <div class="tile-head" style="width:100%"><span class="label">Potentiel exploité</span></div>
          <div class="ring-wrap">${C.ring((ev.score || 0) / 100, { color: 'var(--accent)' })}<div class="ring-center"><span class="big l">${ev.score}</span><span class="label">sur 100</span></div></div>
          <p class="small muted" style="text-align:center">Ton espérance de vie restante comparée à celle que tu aurais avec tous tes leviers.</p>
        </div>
        <div class="tile c2 w3">
          <span class="label">En bonne santé</span>
          <div><span class="big l">${f1(ev.haleTotal)}</span><span class="unit">ANS</span></div>
          <p class="small muted">Âge jusqu'auquel tu vivrais sans incapacité majeure (méthode HALE de l'OMS).</p>
          <span class="delta ${deltaClass(dH)}">${sign(dH)} ans vs moyenne (${f1(ev.popHaleTotal)})</span>
        </div>
        <div class="tile c2 w2" style="align-items:center;text-align:center">
          <span class="label">Âge de risque</span>
          <div class="ring-wrap" style="max-width:130px">${C.ring(clamp(ev.riskAge / 100, 0, 1), { marker: clamp(ev.age / 100, 0, 1), color: gapRisk > 1 ? 'var(--warn)' : 'var(--text)' })}<div class="ring-center"><span class="big m">${f0(ev.riskAge)}</span></div></div>
          <span class="delta ${deltaClass(-gapRisk)}">${gapRisk > 0 ? '+' : ''}${f1(gapRisk)} an${Math.abs(gapRisk) >= 2 ? 's' : ''} vs ton âge</span><span class="xs muted">point rouge = ton âge réel</span>
        </div>
        <div class="tile c6 w3">
          <span class="label">Risque de décès à 10 ans</span>
          <div><span class="big m">${pct(ev.mort10)}</span></div>
          <span class="small muted">Moyenne à ton âge : ${pct(popMort)}</span>
          <span class="delta ${deltaClass(popMort - ev.mort10)}">${ev.mort10 > popMort ? '× ' + F1.format(ev.mort10 / popMort) + ' la moyenne' : 'Sous la moyenne'}</span>
        </div>
      </div>
      <div class="grid" style="margin-top:var(--gap)">
        <div class="tile c2 w4">
          <div class="tile-head"><span class="label">Bonheur</span><span class="chip grade-C">Indicatif</span></div>
          <div class="row" style="align-items:flex-end"><span class="big m">${f0(ev.happy * 10)}</span><span class="unit">/100</span></div>
          <div class="meter accent"><i style="width:${ev.happy * 10}%"></i></div>
          <span class="small muted">Satisfaction de vie déclarée ${f0(p.ls)}/10</span>
        </div>
        <div class="tile c2 w4">
          <div class="tile-head"><span class="label">Stress</span><span class="chip grade-C">Indicatif</span></div>
          <div class="row" style="align-items:flex-end"><span class="big m">${f0(ev.stress * 10)}</span><span class="unit">/100</span></div>
          <div class="meter"><i style="width:${ev.stress * 10}%;background:${ev.stress > 6.5 ? 'var(--warn)' : 'var(--text)'}"></i></div>
          <span class="small muted">Plus bas = mieux</span>
        </div>
        <a class="tile c2 w4" href="#quests" style="text-decoration:none">
          <div class="tile-head"><span class="label">Niveau · ${esc(titleOf(lvl))}</span><span class="chip accent">${st} j de suite</span></div>
          <div class="row" style="align-items:flex-end"><span class="big m">${lvl}</span><span class="unit">${f0(prof.xp)} XP</span></div>
          <div class="meter accent"><i style="width:${clamp(((prof.xp - xpFor(lvl)) / (xpFor(lvl + 1) - xpFor(lvl))) * 100, 0, 100)}%"></i></div>
          <span class="small muted">${goal ? 'Objectif en cours · ' + goal + ' cible' + (goal > 1 ? 's' : '') : 'Aucun objectif : fixe-en un dans Simuler'}</span>
        </a>
      </div>

      <div class="section-title"><h2>Risques de maladie</h2><span class="label">vs même âge et sexe</span></div>
      <div class="tile">
        <div class="causes">${LS.CAUSES.map((cz) => { const o = ev.causes[cz.id]; return `<div class="cause"><div class="ring-wrap">${C.ring(clamp(o.p / 0.5, 0, 1), { n: 36, color: LS.Avatar.organTone(o.rr) === 'text' ? 'var(--text)' : 'var(--' + LS.Avatar.organTone(o.rr) + ')' })}<div class="ring-center"><span class="big s">${o.p < 0.1 ? f1(o.p * 100) : f0(o.p * 100)}<span style="font-size:14px">%</span></span></div></div><div class="small">${cz.label}</div><div class="xs muted">× ${F2.format(o.rr)} · ${cz.horizon}</div>${riskChip(o.rr)}</div>`; }).join('')}</div>
        <p class="xs muted">Probabilités approximatives sur l'horizon indiqué, à partir d'incidences moyennes par âge et sexe (ordre de grandeur). Le multiplicateur × compare ton profil à la moyenne.</p>
      </div>

      <div class="grid" style="margin-top:var(--gap)">
        <div class="tile span-2 c6 w7">
          <div class="tile-head"><h2>Tes leviers</h2><span class="label">années gagnables</span></div>
          <div id="levers">${leversHTML(lev, p, 6)}</div>
          <div class="row between q-submit"><span class="small muted">Tous ensemble : <b style="color:var(--text)">${sign(lev.all.dLE)} ans</b> d'espérance de vie, ${sign(lev.all.dHALE)} en bonne santé.</span><a class="btn" href="#sim" data-preset="all">Tout simuler</a></div>
        </div>
        <div class="tile span-2 c6 w5">
          <div class="tile-head"><h2>Par domaine</h2><span class="label">vs profil moyen</span></div>
          <div id="domains"><p class="small muted">Calcul…</p></div>
          <p class="xs muted">Années d'espérance de vie apportées (vert) ou retirées (rouge) par chaque domaine par rapport à un profil moyen.</p>
        </div>
      </div>

      <div class="section-title"><h2>Courbe de survie</h2><span class="label">probabilité d'être en vie</span></div>
      <div class="tile">
        <div class="legend"><span style="color:var(--text)"><i></i>Toi</span><span style="color:var(--muted)"><i class="dash"></i>Moyenne</span><span style="color:var(--accent)"><i></i>Avec tous tes leviers</span></div>
        <div class="chart" id="surv"></div>
      </div>
      <div data-slot="wellbeing"></div>
      <p class="disclaimer">Lifespan est un outil d'éducation à la santé, pas un dispositif médical. Les résultats sont des estimations statistiques tirées d'études de population (associations, pas certitudes) et ne remplacent pas l'avis d'un·e professionnel·le de santé. <a href="#science">Voir les sources et les formules</a>.</p>`;

    mountAvatar($('#av-now'), Object.assign(avatarParams(p, ev), { callouts: true }));
    bindLevers(view);
    requestAnimationFrame(() => {
      const dom = c.dom || (c.dom = E.domainImpact(p));
      const max = Math.max(1, ...dom.map((d) => Math.abs(d.years)));
      const box = $('#domains'); if (!box) return;
      box.innerHTML = dom.map((d) => `<div class="dom-row"><span>${esc(d.label)}</span><div class="dom-track"><i class="${d.years >= 0 ? 'pos' : 'neg'}" style="width:${(Math.abs(d.years) / max) * 50}%"></i></div><span class="v">${sign(d.years)}</span></div>`).join('');
      const me = E.survival(p), pop = E.survival(p, { scale: 0 }), best = E.survival(E.applyLevers(p));
      const cut = (arr) => arr.filter((o) => o.x <= 105).map((o) => ({ x: o.x, y: o.y * 100 }));
      const el = $('#surv'); if (!el) return;
      C.line(el, { series: [{ label: 'Moyenne', color: 'var(--muted)', dash: true, points: cut(pop) }, { label: 'Avec leviers', color: 'var(--accent)', points: cut(best) }, { label: 'Toi', color: 'var(--text)', points: cut(me), area: true }],
        xType: 'num', yMin: 0, yMax: 100, yFmt: (v) => f0(v) + ' %', xFmt: (v) => f0(v), xTip: (v) => f0(v) + ' ans', height: 250, noDirect: true, aria: 'Courbes de survie' });
    });
  }

  function leversHTML(lev, p, n) {
    if (!lev.list.length) return '<p class="small muted">Tes habitudes sont déjà au niveau des cibles. Bravo : continue et explore le simulateur.</p>';
    const max = Math.max(...lev.list.map((l) => l.dLE));
    return lev.list.slice(0, n).map((l) => {
      const v = VAR[l.id];
      return `<div class="lever"><div><div class="name">${esc(v.label)}</div><div class="from-to">${esc(fmtVal(v, l.from, p))} → ${esc(fmtVal(v, l.to, Object.assign({}, p, { [l.id]: l.to })))}</div></div>
        <div class="gain">+${f1(l.dLE)}<span class="unit">ANS</span></div>
        <div class="bar"><i style="width:${(l.dLE / max) * 100}%"></i></div>
        <div class="act"><button class="btn sm ghost" type="button" data-sim-lever="${l.id}">Simuler</button><button class="btn sm ghost" type="button" data-goal-lever="${l.id}">${icon('plus')} Objectif</button></div></div>`;
    }).join('');
  }
  function bindLevers(view) {
    if (view._leversBound) return;
    view._leversBound = true;
    view.addEventListener('click', (e) => {
      const prof = active();
      const s = e.target.closest('[data-sim-lever]'), g = e.target.closest('[data-goal-lever]'), pr = e.target.closest('[data-preset]');
      if (s) { const c = ctxFor(prof), id = s.dataset.simLever; simState.forId = null; ensureSim(prof); simState.values[id] = E.leverValue(c.p, VAR[id]); if (id === 'smoke') simState.values.quit_years = 0; location.hash = '#sim'; }
      if (g) {
        const id = g.dataset.goalLever, c = ctxFor(prof), t = E.leverValue(c.p, VAR[id]);
        openGoalSheet(prof, { targets: { [id]: t }, focusId: id });
      }
      if (pr) { simState.forId = null; ensureSim(prof); simState.pendingPreset = pr.dataset.preset; }
    });
  }
  function addGoalTargets(prof, targets, months) {
    const isNew = !prof.goal || !prof.goal.targets || !Object.keys(prof.goal.targets).length;
    const dl = new Date(); dl.setMonth(dl.getMonth() + months);
    if (isNew) prof.goal = { created: new Date().toISOString(), deadline: dl.toISOString(), targets: {}, from: Object.assign({}, prof.values) };
    Object.keys(targets).forEach((id) => { if (APP.isExcluded && APP.isExcluded(prof, id)) delete targets[id]; });
    Object.assign(prof.goal.targets, targets);
    if (targets.smoke === 'former') delete prof.goal.targets.quit_years;
    if (isNew) { addXP(prof, 50, 'Objectif fixé'); award(prof, 'goal_set'); } else toast('Ajouté à ton objectif');
    const c = ctxFor(prof), q = Object.assign({}, c.p); Object.assign(q, prof.goal.targets); if (q.smoke === 'former' && c.p.smoke === 'current') q.quit_years = 0;
    const g = E.core(q).leTotal - E.core(c.p).leTotal;
    if (g >= 1) award(prof, 'gain_1');
    if (g >= 5) award(prof, 'gain_5');
    store.save();
  }

  // Parcours Objectif santé : choix des cibles → réglage juste sous la cible choisie → échéance → barre d'actions collante
  function openGoalSheet(prof, opts) {
    prof = prof || active();
    if (!prof || !APP.sheet) return null;
    opts = opts || {};
    const c = ctxFor(prof), p = c.p, base = prof.values;
    const isEx = (id) => APP.isExcluded && APP.isExcluded(prof, id);
    const hasExisting = !!(prof.goal && prof.goal.targets && Object.keys(prof.goal.targets).length);
    const existing = hasExisting ? Object.assign({}, prof.goal.targets) : {};
    const draftTargets = {};
    Object.keys(existing).forEach((id) => { if (!isEx(id) && VAR[id] && id !== 'quit_years') draftTargets[id] = existing[id]; });
    if (opts.targets) {
      Object.keys(opts.targets).forEach((id) => { if (!isEx(id) && VAR[id] && id !== 'quit_years') draftTargets[id] = opts.targets[id]; });
    }
    const leverMap = {};
    c.lev.list.forEach((l) => { leverMap[l.id] = l; });
    // Liste ordonnée : cibles déjà sélectionnées en premier, puis principaux leviers disponibles
    const ids = [];
    const pushId = (id) => { if (id && VAR[id] && id !== 'quit_years' && !isEx(id) && !ids.includes(id)) ids.push(id); };
    if (opts.focusId) pushId(opts.focusId);
    Object.keys(draftTargets).forEach(pushId);
    c.lev.list.slice(0, 7).forEach((l) => pushId(l.id));
    if (!Object.keys(draftTargets).length && ids.length) {
      const firstId = ids[0];
      draftTargets[firstId] = leverMap[firstId] ? leverMap[firstId].to : E.leverValue(p, VAR[firstId]);
    }
    let months = opts.months || 6;
    if (!opts.months && prof.goal && prof.goal.deadline) {
      const mDiff = Math.max(1, Math.round((new Date(prof.goal.deadline) - new Date()) / (30.4 * 864e5)));
      months = [3, 6, 12, 24].reduce((best, m) => (Math.abs(m - mDiff) < Math.abs(best - mDiff) ? m : best), 6);
    }
    let confirmDel = false;
    const back = APP.sheet(hasExisting ? 'Mon objectif santé' : 'Définir un objectif', '<div class="goal-sheet" data-goal-sheet></div>');
    const box = back.querySelector('[data-goal-sheet]');
    const gainOf = () => {
      const keys = Object.keys(draftTargets);
      if (!keys.length) return 0;
      const q = Object.assign({}, p, draftTargets);
      if (q.smoke === 'former' && p.smoke === 'current') q.quit_years = 0;
      return E.core(q).leTotal - c.ev.leTotal;
    };
    const modControl = (id) => {
      const v = VAR[id], val = draftTargets[id];
      if (!v) return '';
      if (v.kind === 'select') {
        return `<div class="opt-btns" role="group" aria-label="${esc(v.label)}">${v.options.map((o) => `<button type="button" data-gset="${id}" data-val='${JSON.stringify(o[0])}' aria-pressed="${o[0] === val}">${esc(o[1])}</button>`).join('')}</div>`;
      }
      if (v.kind === 'bool') {
        return `<label class="row small" for="g-b-${id}"><span class="toggle"><input type="checkbox" id="g-b-${id}" data-gbool="${id}" ${val ? 'checked' : ''}><span></span></span>${val ? 'Oui' : 'Non'}</label>`;
      }
      const u = APP.U ? APP.U(id) : null, st = u ? u.step : v.step;
      const toUi = APP.toUi || ((_, x) => x);
      const snap = APP.snapStep || ((x) => x);
      const pctP = ((val - v.min) / (v.max - v.min)) * 100;
      const rid = 'g-r-' + id;
      const txt = fmtVal(v, val, Object.assign({}, p, { [id]: val }));
      return `<div class="ctl-top"><span class="xs muted">Cible souhaitée</span><span class="ctl-val"><b data-gout="${id}">${esc(txt)}</b></span></div>
        <div class="range-row"><button type="button" class="nudge" data-nudge="-1" data-for="${rid}"><span aria-hidden="true">−</span><span class="sr-only">Diminuer : ${esc(v.label)}</span></button>
        <div class="range-wrap"><input type="range" id="${rid}" data-grange="${id}" min="${snap(toUi(id, v.min), st, 'floor')}" max="${snap(toUi(id, v.max), st, 'ceil')}" step="${st}" value="${toUi(id, val)}" style="--p:${pctP}%" class="changed" aria-valuetext="${esc(txt)}"></div>
        <button type="button" class="nudge" data-nudge="1" data-for="${rid}"><span aria-hidden="true">+</span><span class="sr-only">Augmenter : ${esc(v.label)}</span></button></div>`;
    };
    const updateBanner = () => {
      const n = Object.keys(draftTargets).length, g = gainOf();
      const cntEl = box.querySelector('[data-goal-cnt]'), gainEl = box.querySelector('[data-goal-gain]');
      if (cntEl) cntEl.textContent = n + ' cible' + (n > 1 ? 's' : '');
      if (gainEl) gainEl.textContent = (g >= 0.05 ? '+' + f1(g) : '±0,0') + ' ans';
    };
    const draw = () => {
      const n = Object.keys(draftTargets).length, g = gainOf();
      const picks = ids.length ? ids.map((id) => {
        const v = VAR[id], on = Object.prototype.hasOwnProperty.call(draftTargets, id);
        const defT = leverMap[id] ? leverMap[id].to : E.leverValue(p, v);
        const curVal = on ? draftTargets[id] : defT;
        const fromTxt = fmtVal(v, base[id], p), toTxt = fmtVal(v, curVal, Object.assign({}, p, { [id]: curVal }));
        const lGain = leverMap[id] ? `+${f1(leverMap[id].dLE)} ans` : '';
        return `<div class="goal-pick ${on ? 'is-on' : ''}">
          <button type="button" class="goal-pick-btn" data-gtoggle="${id}" aria-pressed="${on}">
            <span class="goal-pick-chk" aria-hidden="true">${on ? icon('check') : ''}</span>
            <span class="goal-pick-txt"><b>${esc(v.label)}</b><span class="xs muted"><span>${esc(fromTxt)}</span> → <span>${esc(toTxt)}</span>${lGain ? ` · <span>${esc(lGain)}</span>` : ''}</span></span>
          </button>
          ${on ? `<div class="goal-pick-mod">${modControl(id)}</div>` : ''}
        </div>`;
      }).join('') : '<p class="small muted">Tes habitudes sont déjà optimales. Tu peux explorer d\'autres scénarios dans le simulateur.</p>';
      box.innerHTML = `
        <div class="goal-banner">
          <div><span class="label">Effet estimé à terme</span><div class="big s" data-goal-gain>${g >= 0.05 ? '+' + f1(g) : '±0,0'} ans</div></div>
          <span class="chip accent" data-goal-cnt>${n} cible${n > 1 ? 's' : ''}</span>
        </div>
        <div class="field">
          <span class="label">1. Échéance</span>
          <div class="seg goal-dl" role="group" aria-label="Échéance" data-gdeadline>${[3, 6, 12, 24].map((m) => `<button type="button" data-gm="${m}" aria-pressed="${m === months}">${m} mois</button>`).join('')}</div>
        </div>
        <div class="field">
          <span class="label">2. Cibles et valeurs souhaitées</span>
          <div class="goal-picks">${picks}</div>
        </div>
        <p class="small" data-gerr role="alert" aria-live="polite" style="color:var(--bad)"></p>
        ${confirmDel ? '<div class="confirm" role="alert">Supprimer ton objectif et sa projection ? <button class="btn sm danger" type="button" data-gdel-yes>Supprimer</button><button class="btn sm" type="button" data-gdel-no>Annuler</button></div>' : ''}
        <div class="sheet-foot">
          ${hasExisting ? '<button class="btn danger" type="button" data-gdel>Supprimer</button>' : '<button class="btn ghost" type="button" data-close>Annuler</button>'}
          <div class="row">
            <a class="btn" href="#sim">Simulateur</a>
            <button class="btn primary" type="button" data-gsave>${hasExisting ? 'Enregistrer' : 'Définir l\'objectif'}</button>
          </div>
        </div>`;
    };
    if (APP.bindNudge) APP.bindNudge(back);
    box.addEventListener('input', (e) => {
      const r = e.target.closest('[data-grange]'); if (!r) return;
      const id = r.dataset.grange, v = VAR[id], val = APP.fromUi ? APP.fromUi(id, parseFloat(r.value)) : parseFloat(r.value);
      draftTargets[id] = val;
      r.style.setProperty('--p', ((val - v.min) / (v.max - v.min)) * 100 + '%');
      const txt = fmtVal(v, val, Object.assign({}, p, { [id]: val }));
      const out = box.querySelector(`[data-gout="${id}"]`); if (out) out.textContent = txt;
      r.setAttribute('aria-valuetext', txt);
      updateBanner();
    });
    box.addEventListener('change', (e) => {
      const b = e.target.closest('[data-gbool]');
      if (b) { draftTargets[b.dataset.gbool] = b.checked; draw(); }
    });
    box.addEventListener('click', (e) => {
      const t = e.target;
      const tog = t.closest('[data-gtoggle]');
      if (tog) {
        const id = tog.dataset.gtoggle;
        if (Object.prototype.hasOwnProperty.call(draftTargets, id)) delete draftTargets[id];
        else draftTargets[id] = leverMap[id] ? leverMap[id].to : E.leverValue(p, VAR[id]);
        draw(); return;
      }
      const gs = t.closest('[data-gset]');
      if (gs) { draftTargets[gs.dataset.gset] = JSON.parse(gs.dataset.val); draw(); return; }
      const gm = t.closest('[data-gm]');
      if (gm) { months = +gm.dataset.gm; box.querySelectorAll('[data-gm]').forEach((b) => b.setAttribute('aria-pressed', String(b === gm))); return; }
      if (t.closest('[data-gdel]')) { confirmDel = true; draw(); return; }
      if (t.closest('[data-gdel-no]')) { confirmDel = false; draw(); return; }
      if (t.closest('[data-gdel-yes]')) { prof.goal = null; store.save(); APP.invalidate(); APP.closeSheet(); APP.render(); toast('Objectif supprimé'); return; }
      if (t.closest('[data-gsave]')) {
        const keys = Object.keys(draftTargets);
        const err = box.querySelector('[data-gerr]');
        if (!keys.length) { if (err) err.textContent = 'Choisis au moins une cible pour définir ton objectif.'; return; }
        if (prof.goal) prof.goal = null;
        addGoalTargets(prof, draftTargets, months);
        APP.invalidate(); APP.closeSheet(); APP.render();
        toast('Objectif enregistré · vois ta projection dans Temps');
      }
    });
    draw();
    return back;
  }

  APP.views.now = viewNow;
  Object.assign(APP, { viewNow, leversHTML, bindLevers, addGoalTargets, openGoalSheet });
})();
