/* Lifespan — « Façonner mes objectifs avec l'IA » (emplacement ai-goals). Règles et validation : LS.AI (ai.js).
   Stockage : prof.game.aiGoals = { v:1, … }, repassé dans les règles à chaque lecture. */
(function () {
  const LS = window.LS, APP = LS && LS.app, AI = LS && LS.AI;
  if (!APP || !AI || !APP.slot) return;
  const esc = (s) => APP.esc(s);
  const DOM = { move: 'Mouvement', strength: 'Force', sleep: 'Sommeil', food: 'Alimentation', calm: 'Calme', social: 'Liens' };
  const L = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  const DAY = () => APP.DOW_LONG || ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  const DISC = '<p class="xs muted ag-disc">Cela ne remplace pas un avis médical.</p>';
  const dk = (d) => APP.todayKey(d);
  const addDays = (k, n) => { const d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + n); return dk(d); };
  const num = (x) => APP.nf(x % 1 ? 2 : 0).format(x);
  const qty = (g) => `<span data-notr>${esc(num(g.amount))}</span> <span>${esc(g.unit)}</span>`;

  const read = (prof) => AI.cleanProgram(prof && prof.game && prof.game.aiGoals);
  function write(prof, prog) {
    if (!prof.game || typeof prof.game !== 'object') prof.game = {};
    if (prog) prof.game.aiGoals = prog; else delete prof.game.aiGoals;
    APP.store.save();
    refresh(prof);
  }
  function refresh(prof) { document.querySelectorAll('[data-slot="ai-goals"]').forEach((el) => card(el, prof)); }

  /* ---------- Missions du jour ---------- */
  const PREFIX = 'a:ag';
  const idOf = (prog, i) => PREFIX + prog.id + '-' + prog.phase + '-' + i;
  function clearMissions(prof) {
    APP.missions.list(prof).filter((m) => m.id.startsWith(PREFIX)).forEach((m) => APP.missions.remove(prof, m.id));
  }
  // La phase en cours devient des missions ; renvoie le nombre qui n'ont pas pu être ajoutées
  function applyPhase(prof, prog) {
    clearMissions(prof);
    let lost = 0;
    prog.phases[prog.phase].goals.forEach((g, i) => {
      const xp = Math.max(10, Math.min(30, 10 + Math.round(g.minutes / 5) * 2));
      const varId = LS.VAR && Object.prototype.hasOwnProperty.call(LS.VAR, g.var) ? g.var : null;
      if (!APP.missions.add(prof, { id: idOf(prog, i), title: g.title, amount: g.amount, unit: g.unit || null, days: g.days, xp, varId, from: prog.from })) lost++;
    });
    return lost;
  }
  // Taux de réussite par objectif depuis le début de la phase (14 jours au plus, aujourd'hui exclu)
  function rates(prof, prog) {
    const days = (prof.game && prof.game.days) || {}, today = dk();
    return prog.phases[prog.phase].goals.map((g, i) => {
      let planned = 0, done = 0;
      for (let n = 1; n <= 14; n++) {
        const k = addDays(today, -n);
        if (k < prog.since) break;
        if (!g.days.includes((new Date(k + 'T12:00:00').getDay() + 6) % 7)) continue;
        planned++;
        if ((days[k] || []).includes('m:' + idOf(prog, i))) done++;
      }
      return planned ? done / planned : null;
    });
  }
  const daysSince = (prog) => APP.dayDiff(prog.since, dk());
  const nextDate = (prog) => addDays(prog.start, prog.phases.slice(0, prog.phase + 1).reduce((a, p) => a + p.weeks, 0) * 7);

  /* ---------- Carte (≤ 200 px) ---------- */
  function card(el, prof) {
    if (!el) return;
    if (!prof) { el.innerHTML = ''; return; }
    const prog = read(prof), today = dk();
    if (!prog && APP.coach) { el.innerHTML = ''; return; } // sans programme, l'entrée unique est la feuille Coach
    let body, acts;
    if (!prog) {
      const ai = APP.aiReady().ready;
      body = '<p class="small muted">Choisis tes domaines et une durée : un programme par phases, à ta mesure.</p>';
      acts = `<button type="button" class="btn primary" data-ag="new">Créer mon programme</button>${ai ? '' : '<button type="button" class="btn" data-open="profiles" data-tab="ia">Ma clé IA</button>'}`;
    } else {
      const last = prog.phase >= prog.phases.length - 1, due = today >= nextDate(prog) && prog.snooze !== today;
      const elapsed = Math.max(0, APP.dayDiff(prog.start, today)), week = Math.min(prog.weeks, Math.floor(elapsed / 7) + 1);
      const info = `<p class="small ag-info"><b data-notr>${esc(prog.title)}</b><span class="muted"><span>Phase ${prog.phase + 1} sur ${prog.phases.length}</span> · <span>semaine ${week} sur ${prog.weeks}</span></span></p>
        <div class="ag-bar" aria-hidden="true"><i style="width:${Math.round((week / prog.weeks) * 100)}%"></i></div>`;
      if (due && !last) {
        body = info + `<p class="small ag-ask">Passer à la phase ${prog.phase + 2} ?</p>`;
        acts = '<button type="button" class="btn primary" data-ag="next">Oui, passer</button><button type="button" class="btn" data-ag="later">Pas encore</button><button type="button" class="btn ghost" data-ag="view">Voir</button>';
      } else {
        const done = due && last;
        body = info + (done ? '<p class="small ag-ask">Programme terminé, bravo !</p>' : '');
        acts = `<button type="button" class="btn" data-ag="view">Voir le programme</button>${done ? '<button type="button" class="btn primary" data-ag="new">Nouveau programme</button>' : daysSince(prog) >= 7 ? '<button type="button" class="btn primary" data-ag="tune">Optimiser</button>' : ''}`;
      }
    }
    el.innerHTML = `<section class="tile ag-card" aria-labelledby="ag-h"><h2 id="ag-h">Façonner mes objectifs avec l'IA</h2>${body}<div class="ag-acts">${acts}</div>${DISC}</section>`;
    if (!el._agBound) {
      el._agBound = true;
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-ag]'), p = APP.active();
        if (!b || !p) return;
        const a = b.dataset.ag, cur = read(p);
        if (a === 'new') formSheet(p);
        else if (!cur) card(el, p);
        else if (a === 'view') viewSheet(p);
        else if (a === 'tune') tuneSheet(p);
        else if (a === 'later') { cur.snooze = dk(); write(p, cur); }
        else if (a === 'next') { cur.phase++; cur.since = dk(); cur.snooze = null; const lost = applyPhase(p, cur); write(p, cur); APP.toast(lost ? 'Liste de missions pleine : certains objectifs manquent.' : 'Nouvelle phase ajoutée à tes objectifs du jour'); }
      });
    }
  }

  /* ---------- Feuille 1 : les choix ---------- */
  let form = { domains: ['move'], weeks: 4, minutes: 15, days: [0, 1, 2, 3, 4, 5, 6], note: '' };
  const toggles = (name, list, on) => `<div class="ag-chips" role="group">${list.map(([v, l, aria]) => `<button type="button" class="ag-chip" data-f="${name}" data-v="${v}" aria-pressed="${on(v)}"${aria ? ` aria-label="${esc(aria)}"` : ''}>${esc(l)}</button>`).join('')}</div>`;
  function formSheet(prof) {
    const ai = APP.aiReady();
    const back = APP.sheet('Façonner mes objectifs', `<div class="ag-sheet">
      <fieldset><legend>Domaines à travailler</legend>${toggles('domains', AI.G_DOMAINS.map((d) => [d, DOM[d]]), (v) => form.domains.includes(v))}</fieldset>
      <fieldset><legend>Durée (semaines)</legend>${toggles('weeks', AI.G_WEEKS.map((w) => [w, String(w)]), (v) => form.weeks === v)}</fieldset>
      <fieldset><legend>Temps par jour (min)</legend>${toggles('minutes', AI.G_MINUTES.map((m) => [m, String(m)]), (v) => form.minutes === v)}</fieldset>
      <fieldset><legend>Tes jours libres</legend>${toggles('days', L.map((l, i) => [i, l, DAY()[i]]), (v) => form.days.includes(v))}</fieldset>
      <label class="ag-note" for="ag-note">Contraintes (facultatif)</label>
      <textarea id="ag-note" maxlength="${AI.G_NOTE}" placeholder="Ex. : genou sensible, horaires de nuit…">${esc(form.note)}</textarea>
      ${ai.ready ? `<p class="small ag-sent"><span>Envoyé à</span> <span data-notr>${esc(ai.provider)}</span><span> : âge, sexe, tes choix ci-dessus (contraintes comprises) et tes valeurs actuelles liées à ces domaines. Jamais ton nom ni ton e-mail.</span></p>
      <details class="ag-data"><summary>Voir les données exactes</summary><pre data-notr></pre></details>` : '<p class="small ag-sent">Sans clé d\'IA, le programme est calculé sur ton appareil avec les mêmes règles de sécurité. Rien n\'est envoyé.</p>'}
      <p class="small ag-msg" role="alert"></p>${DISC}
      <div class="sheet-foot ag-foot">${ai.ready ? '<button type="button" class="btn" data-go="local">Sans IA</button><button type="button" class="btn primary" data-go="ai">Créer avec l\'IA</button>' : '<button type="button" class="btn" data-open="profiles" data-tab="ia">Ajouter ma clé IA</button><button type="button" class="btn primary" data-go="local">Créer mon programme</button>'}</div></div>`);
    const q = (s) => back.querySelector(s);
    const preview = () => { const pre = q('.ag-data pre'); if (pre) pre.textContent = JSON.stringify(AI.goalData(prof, form), null, 2); };
    preview();
    q('#ag-note').addEventListener('input', (e) => { form.note = e.target.value; preview(); });
    back.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      const { f } = b.dataset;
      if (f) {
        const v = f === 'domains' ? b.dataset.v : Number(b.dataset.v);
        if (Array.isArray(form[f])) { if (form[f].includes(v)) { if (form[f].length > 1) form[f] = form[f].filter((x) => x !== v); } else form[f] = form[f].concat(v); }
        else form[f] = v;
        back.querySelectorAll(`[data-f="${f}"]`).forEach((x) => { const xv = f === 'domains' ? x.dataset.v : Number(x.dataset.v); x.setAttribute('aria-pressed', String(Array.isArray(form[f]) ? form[f].includes(xv) : form[f] === xv)); });
        preview();
        return;
      }
      if (!b.dataset.go) return;
      const request = AI.goalRequest(form);
      if (b.dataset.go === 'local') {
        const prog = AI.localGoals(request, prof);
        if (prog) reviewSheet(prof, prog, 'app'); else q('.ag-msg').textContent = 'Impossible de calculer un programme avec ces choix : essaie un autre domaine ou plus de temps.';
        return;
      }
      b.disabled = true; q('.ag-msg').textContent = 'Le coach réfléchit…';
      const r = await APP.aiCall('goals-make', AI.goalData(prof, request), { request, prof });
      if (!back.isConnected || APP.active() !== prof) return;
      b.disabled = false;
      if (r.ok) reviewSheet(prof, r.program, 'ai'); else q('.ag-msg').textContent = r.error;
    });
  }

  /* ---------- Feuille 2 : le programme, à ajuster puis activer ---------- */
  function goalHtml(g, pi, i, edit, only) {
    const days = g.days.length === 7 ? '<span>Chaque jour</span>' : `<span data-notr>${esc(g.days.map((d) => DAY()[d].slice(0, 3) + '.').join(' '))}</span>`;
    return `<li class="ag-goal"><div class="ag-gtxt"><b data-notr>${esc(g.title)}</b><span class="small muted">${days}${g.minutes ? ` · <span data-notr>${g.minutes} min</span>` : ''}</span>
      ${g.firstStep ? `<span class="small"><span>Premier pas :</span> <span data-notr>${esc(g.firstStep)}</span></span>` : ''}${g.why ? `<span class="small muted" data-notr>${esc(g.why)}</span>` : ''}</div>
      <div class="ag-qty">${edit ? `<button type="button" class="ag-step" data-dec="${pi}.${i}" aria-label="Diminuer">−</button>` : ''}<span class="ag-n">${qty(g)}</span>${edit ? `<button type="button" class="ag-step" data-inc="${pi}.${i}" aria-label="Augmenter">+</button><button type="button" class="btn sm ghost ag-del" data-del="${pi}.${i}" ${only ? 'disabled' : ''}>Retirer</button>` : ''}</div></li>`;
  }
  const phasesHtml = (prog, edit, current) => prog.phases.map((ph, pi) => `<section class="ag-phase${pi === current ? ' on' : ''}"><h3><span>Phase ${pi + 1}</span> · <span>${ph.weeks} sem.</span>${pi === current ? ' <span class="chip accent">En cours</span>' : ''}</h3>
    ${ph.focus ? `<p class="small muted" data-notr>${esc(ph.focus)}</p>` : ''}<ul>${ph.goals.map((g, i) => goalHtml(g, pi, i, edit, ph.goals.length < 2)).join('')}</ul></section>`).join('');

  function reviewSheet(prof, draft, from) {
    const prog = JSON.parse(JSON.stringify(draft));
    // Le bouton + s'arrête à +20 % de la quantité proposée
    prog.phases.forEach((ph) => ph.goals.forEach((g) => { g.max = Math.min(AI.G_VARS[g.var].hi, AI.nextCap(AI.G_VARS[g.var], g.amount)); }));
    const back = APP.sheet('Ton programme', `<div class="ag-sheet"><p class="ag-title" data-notr>${esc(prog.title)}</p>
      <p class="small muted">${from === 'ai' ? 'Proposé par l\'IA, vérifié par les règles de l\'app.' : 'Calculé sur ton appareil.'}</p>
      <div data-phases></div>${DISC}
      <div class="sheet-foot ag-foot"><button type="button" class="btn" data-redo>Recommencer</button><button type="button" class="btn primary" data-on>Activer</button></div></div>`);
    const box = back.querySelector('[data-phases]');
    const draw = () => { box.innerHTML = phasesHtml(prog, true, -1); };
    draw();
    back.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      const d = b.dataset, key = d.dec ? 'dec' : d.inc ? 'inc' : d.del ? 'del' : null;
      if (key) {
        const [pi, i] = d[key].split('.').map(Number), ph = prog.phases[pi], g = ph.goals[i], spec = AI.G_VARS[g.var];
        if (key === 'del') ph.goals.splice(i, 1);
        else {
          let hi = g.max;
          if (spec.timed) hi = Math.min(hi, prog.minutes - ph.goals.reduce((a, x, k) => a + (k === i ? 0 : x.minutes), 0));
          g.amount = Math.round(Math.max(spec.lo, Math.min(Math.max(hi, spec.lo), g.amount + (key === 'inc' ? spec.step : -spec.step))) * 100) / 100;
          if (spec.timed) g.minutes = Math.round(g.amount);
        }
        draw();
        const again = box.querySelector(`[data-${key}="${d[key]}"]:not([disabled])`); if (again) again.focus({ preventScroll: true });
        return;
      }
      if (b.hasAttribute('data-redo')) formSheet(prof);
      else if (b.hasAttribute('data-on')) {
        const today = dk();
        const next = AI.cleanProgram(Object.assign({}, prog, { v: 1, id: APP.uid().replace(/[^a-z0-9]/g, '') || 'p', from, start: today, since: today, phase: 0 }));
        if (!next) return;
        const lost = applyPhase(prof, next);
        write(prof, next);
        APP.closeSheet();
        APP.toast(lost ? 'Liste de missions pleine : certains objectifs manquent.' : 'Programme activé : tes objectifs du jour sont prêts');
      }
    });
  }

  function viewSheet(prof) {
    const prog = read(prof);
    if (!prog) return;
    let sure = false;
    const back = APP.sheet('Ton programme', `<div class="ag-sheet"><p class="ag-title" data-notr>${esc(prog.title)}</p>${phasesHtml(prog, false, prog.phase)}
      <p class="small muted">Optimiser devient possible après 7 jours dans la phase.</p>${DISC}
      <div class="sheet-foot ag-foot"><button type="button" class="btn danger" data-stop>Arrêter</button><button type="button" class="btn" data-redo>Nouveau programme</button></div></div>`);
    back.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-redo')) formSheet(prof);
      else if (b.hasAttribute('data-stop')) {
        if (!sure) { sure = true; b.textContent = 'Confirmer l\'arrêt'; return; }
        clearMissions(prof); write(prof, null); APP.closeSheet(); APP.toast('Programme arrêté');
      }
    });
  }

  /* ---------- Optimiser : le taux de réussite seulement ---------- */
  function tuneSheet(prof) {
    const prog = read(prof);
    if (!prog || daysSince(prog) < 7) return;
    const goals = prog.phases[prog.phase].goals, r = rates(prof, prog), ai = APP.aiReady();
    let amounts = null;
    const back = APP.sheet('Optimiser', `<div class="ag-sheet">
      <ul class="ag-rates">${goals.map((g, i) => `<li class="ag-goal"><div class="ag-gtxt"><b data-notr>${esc(g.title)}</b><span class="small muted">${r[i] === null ? '<span>Pas encore de données</span>' : `<span>Réussite</span> <span data-notr>${Math.round(r[i] * 100)} %</span>`}</span></div><div class="ag-qty"><span class="ag-n" data-new="${i}">${qty(g)}</span></div></li>`).join('')}</ul>
      <p class="small ag-sent">${ai.ready ? `<span>Envoyé à</span> <span data-notr>${esc(ai.provider)}</span><span> : seulement le type d'objectif, la quantité, l'unité et le taux de réussite.</span>` : 'Calculé sur ton appareil. Rien n\'est envoyé.'}</p>
      <p class="small ag-msg" role="status"></p>${DISC}
      <div class="sheet-foot ag-foot">${ai.ready ? '<button type="button" class="btn" data-go="local">Sans IA</button><button type="button" class="btn primary" data-go="ai">Optimiser avec l\'IA</button>' : '<button type="button" class="btn primary" data-go="local">Calculer l\'ajustement</button>'}<button type="button" class="btn primary" data-apply hidden>Appliquer</button></div></div>`);
    const q = (s) => back.querySelector(s);
    back.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.dataset.go) {
        if (b.dataset.go === 'ai') {
          b.disabled = true; q('.ag-msg').textContent = 'Le coach réfléchit…';
          const res = await APP.aiCall('goals-tune', AI.tuneData(goals, r), { goals, rates: r });
          if (!back.isConnected || APP.active() !== prof) return;
          b.disabled = false;
          if (!res.ok) { q('.ag-msg').textContent = res.error; return; }
          amounts = res.amounts;
        } else amounts = AI.localTune(goals, r);
        let changed = false;
        goals.forEach((g, i) => {
          if (amounts[i] === g.amount) return;
          changed = true;
          q(`[data-new="${i}"]`).innerHTML = `<s class="muted" data-notr>${esc(num(g.amount))}</s> → ${qty(Object.assign({}, g, { amount: amounts[i] }))}`;
        });
        q('.ag-msg').textContent = changed ? 'Voici l\'ajustement proposé.' : 'Rien à changer : garde ce rythme.';
        q('[data-apply]').hidden = !changed;
        back.querySelectorAll('[data-go]').forEach((x) => { x.hidden = true; });
      } else if (b.hasAttribute('data-apply') && amounts) {
        goals.forEach((g, i) => {
          const up = amounts[i] > g.amount;
          g.amount = amounts[i];
          if (AI.G_VARS[g.var].timed) g.minutes = Math.round(g.amount);
          if (up) prog.phases.slice(prog.phase + 1).forEach((ph) => ph.goals.forEach((x) => { if (x.var === g.var && x.title === g.title) x.amount = Math.max(x.amount, g.amount); }));
        });
        prog.since = dk();
        const next = AI.cleanProgram(prog);
        if (!next) return;
        applyPhase(prof, next); write(prof, next); APP.closeSheet(); APP.toast('Objectifs ajustés');
      }
    });
  }

  APP.slot('ai-goals', (el, prof) => card(el, prof));
  // Depuis la feuille Coach : le programme en cours, sinon les choix pour en créer un
  APP.aiGoals = { open(prof) { const p = prof || APP.active(); if (p) (read(p) ? viewSheet : formSheet)(p); } };
})();
