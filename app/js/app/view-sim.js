/* Lifespan — écran Simuler. Partie de LS.app (MASTER.md §8). */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {};
  const { C, E, VAR, VARS, clamp, esc, simState, store } = APP;
  const $ = (...a) => APP.$(...a);
  const $$ = (...a) => APP.$$(...a);
  const U = (...a) => APP.U(...a);
  const addGoalTargets = (...a) => APP.addGoalTargets(...a);
  const award = (...a) => APP.award(...a);
  const ctxFor = (...a) => APP.ctxFor(...a);
  const deltaClass = (...a) => APP.deltaClass(...a);
  const f0 = (...a) => APP.f0(...a);
  const f1 = (...a) => APP.f1(...a);
  const fmtVal = (...a) => APP.fmtVal(...a);
  const fromUi = (...a) => APP.fromUi(...a);
  const icon = (...a) => APP.icon(...a);
  const invalidate = (...a) => APP.invalidate(...a);
  const nf = (...a) => APP.nf(...a);
  const pct = (...a) => APP.pct(...a);
  const sign = (...a) => APP.sign(...a);
  const toUi = (...a) => APP.toUi(...a);
  const toast = (...a) => APP.toast(...a);

  /* =========================================================
     ÉCRAN : SIMULER
     ========================================================= */

  function ensureSim(prof) {
    if (simState.forId !== prof.id || !simState.values) { simState.forId = prof.id; simState.values = Object.assign({}, prof.values); }
  }
  const PRESETS = [
    { id: 'smoke', label: 'Arrêter de fumer', when: (p) => p.smoke === 'current', apply: (v) => { v.smoke = 'former'; v.quit_years = 0; } },
    { id: 'walk', label: 'Marcher 8 000 pas', apply: (v) => { v.steps = Math.max(v.steps, 8000); } },
    { id: 'sport', label: '150 min de sport', apply: (v) => { v.mvpa = Math.max(v.mvpa, 150); v.strength = Math.max(v.strength, 60); } },
    { id: 'med', label: 'Assiette méditerranéenne', apply: (v) => { v.fv = Math.max(v.fv, 5); v.wg = Math.max(v.wg, 3); v.nuts = Math.max(v.nuts, 5); v.meat = Math.min(v.meat, 3); v.ssb = 0; v.upf = Math.min(v.upf, 15); v.fish = Math.max(v.fish, 2); } },
    { id: 'sleep', label: 'Dormir 7 h 30', apply: (v) => { v.sleep = 7.5; v.insomnia = 0; } },
    { id: 'alc', label: 'Moins d\'alcool', when: (p) => p.alcohol > 2, apply: (v) => { v.alcohol = Math.min(v.alcohol, 2); } },
    { id: 'zen', label: 'Moins de stress', apply: (v) => { v.stress = Math.min(v.stress, 3); v.meditation = Math.max(v.meditation, 70); v.nature = Math.max(v.nature, 120); } },
    { id: 'all', label: 'Tout optimiser', apply: (v, p) => { const q = E.applyLevers(p); LS.VARS.forEach((x) => { if (q[x.id] !== p[x.id]) v[x.id] = q[x.id]; }); if (v.smoke === 'former' && p.smoke === 'current') v.quit_years = 0; } }
  ];

  // Arrondi sur la grille d'un pas (sans dérive des décimales)
  const decOf = (st) => { const s = String(st); return s.includes('.') ? s.split('.')[1].length : 0; };
  const snap = (x, st, how) => +((Math[how || 'round'](x / st + 1e-9 * (how === 'floor' ? 1 : how === 'ceil' ? -1 : 0)) * st).toFixed(decOf(st)));
  // Interrupteur « Inclure » (44 px) : une variable retirée est calculée avec la moyenne de population
  function includeHTML(id, label, on, pre, disabled) {
    return `<label class="incl small" for="i-${pre}${id}"><span class="toggle"><input type="checkbox" id="i-${pre}${id}" data-include="${id}" ${on ? 'checked' : ''} ${disabled ? 'disabled' : ''}><span></span></span>Inclure<span class="sr-only"> ${esc(label)}</span></label>`;
  }
  // Petit sélecteur d'unité à côté de la valeur
  function unitSelHTML(id, label) {
    const list = APP.unitsOf(id);
    if (list.length < 2) return '';
    const k = APP.unitKey(id);
    return `<select class="unit-sel" data-unit-for="${id}" aria-label="Unité : ${esc(label)}">${list.map((u) => `<option value="${u.key}" ${u.key === k ? 'selected' : ''}>${esc(u.unit)}</option>`).join('')}</select>`;
  }

  function ctlHTML(v, val, base, opts) {
    opts = opts || {};
    if (v.info) return ''; // valeur d'information, réglée ailleurs
    const p = opts.p || {};
    if (v.showIf && !v.showIf(Object.assign({}, p, opts.values || {}))) return '';
    const pre = opts.pre || '';
    const help = v.help ? `<div class="ctl-help">${esc(v.help)}</div>` : '';
    const excluded = (opts.excluded || []).includes(v.id);
    const included = !excluded && !(v.opt && val == null);
    const incl = opts.plain ? '' : includeHTML(v.id, v.label, included, pre);
    if (!included) {
      return `<div class="ctl off" data-ctl="${v.id}"><div class="ctl-top"><span class="ctl-name">${esc(v.label)}</span><span class="ctl-val"><b data-out="${v.id}">non renseignée</b></span></div>
        ${incl}<p class="xs muted">Retirée : le calcul utilise la moyenne de la population, sans levier ni objectif.</p>${help}</div>`;
    }
    const changed = base !== undefined && val !== base;
    if (v.kind === 'select') {
      return `<div class="ctl" data-ctl="${v.id}"><div class="ctl-top"><span class="ctl-name">${esc(v.label)}</span></div>
        <div class="opt-btns" role="group" aria-label="${esc(v.label)}">${v.options.map((o) => `<button type="button" data-set="${v.id}" data-val='${JSON.stringify(o[0])}' aria-pressed="${o[0] === val}" class="${base !== undefined && o[0] === base ? 'base' : ''}">${esc(o[1])}</button>`).join('')}</div>${incl}${help}</div>`;
    }
    if (v.kind === 'bool') {
      return `<div class="ctl" data-ctl="${v.id}"><div class="ctl-top"><label class="ctl-name" for="c-${pre}${v.id}">${esc(v.label)}</label><span class="toggle"><input type="checkbox" id="c-${pre}${v.id}" data-bool="${v.id}" ${val ? 'checked' : ''}><span></span></span></div>${incl}${help}</div>`;
    }
    const u = U(v.id), st = u ? u.step : v.step;
    const P = ((val - v.min) / (v.max - v.min)) * 100;
    const bt = base != null && base !== undefined ? `<span class="base-tick" style="left:calc(11px + (100% - 22px) * ${(clamp(base, v.min, v.max) - v.min) / (v.max - v.min)})"></span>` : '';
    const tg = opts.target != null ? `<span class="target-tick" style="left:calc(11px + (100% - 22px) * ${(clamp(opts.target, v.min, v.max) - v.min) / (v.max - v.min)})" title="Cible"></span>` : '';
    const dv = base != null && val != null && changed ? `<span class="delta ${deltaClass(val - base)}" style="color:var(--accent)">${val > base ? '+' : '−'}${nf(u ? u.d : v.step < 0.1 ? 2 : v.step < 1 ? 1 : 0).format(Math.abs(toUi(v.id, val) - toUi(v.id, base)))}</span> ` : '';
    const txt = fmtVal(v, val, Object.assign({}, p, opts.values || {}));
    const rid = `c-${pre}${v.id}`;
    return `<div class="ctl" data-ctl="${v.id}"><div class="ctl-top"><label class="ctl-name" for="${rid}">${esc(v.label)}</label><span class="ctl-val">${dv}<b data-out="${v.id}">${esc(txt)}</b>${unitSelHTML(v.id, v.label)}</span></div>
      <div class="range-row"><button type="button" class="nudge" data-nudge="-1" data-for="${rid}"><span aria-hidden="true">−</span><span class="sr-only">Diminuer : ${esc(v.label)}</span></button>
      <div class="range-wrap">${bt}${tg}<input type="range" id="${rid}" data-range="${v.id}" min="${snap(toUi(v.id, v.min), st, 'floor')}" max="${snap(toUi(v.id, v.max), st, 'ceil')}" step="${st}" value="${toUi(v.id, val)}" style="--p:${P}%" class="${changed ? 'changed' : ''}" aria-valuetext="${esc(txt)}"></div>
      <button type="button" class="nudge" data-nudge="1" data-for="${rid}"><span aria-hidden="true">+</span><span class="sr-only">Augmenter : ${esc(v.label)}</span></button></div>
      ${incl}${help}</div>`;
  }

  // Boutons − et + : un pas de l'unité affichée, appui long = répétition ; déclenche 'input' puis 'change' sur la jauge.
  function bindNudge(root) {
    if (!root || root._nudge) return;
    root._nudge = true;
    let timer = null, fromPointer = false, target = null;
    const stepOnce = (btn) => {
      const r = root.querySelector('#' + btn.dataset.for);
      if (!r || r.disabled) return null;
      const st = parseFloat(r.step) || 1, min = parseFloat(r.min), max = parseFloat(r.max);
      const nv = Math.min(max, Math.max(min, snap(parseFloat(r.value) + parseFloat(btn.dataset.nudge) * st, st)));
      if (nv === parseFloat(r.value)) return r;
      r.value = String(nv);
      r.dispatchEvent(new Event('input', { bubbles: true }));
      return r;
    };
    const stop = () => {
      clearTimeout(timer); timer = null;
      if (target) { const r = root.querySelector('#' + target.dataset.for); target = null; if (r) r.dispatchEvent(new Event('change', { bubbles: true })); }
    };
    root.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-nudge]'); if (!b || e.button > 0) return;
      e.preventDefault(); fromPointer = true; target = b;
      stepOnce(b);
      let delay = 420;
      const rep = () => { if (!target) return; stepOnce(target); delay = Math.max(60, delay * 0.8); timer = setTimeout(rep, delay); };
      timer = setTimeout(rep, delay);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => root.addEventListener(t, (e) => { if (target && (t !== 'pointerleave' || e.target === target)) stop(); }, true));
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-nudge]'); if (!b) return;
      if (fromPointer) { fromPointer = false; return; }
      // Clavier (Entrée / Espace) : un seul pas, puis le focus revient sur le bouton redessiné
      const r = stepOnce(b);
      if (r) { const id = b.dataset.for, dir = b.dataset.nudge; r.dispatchEvent(new Event('change', { bubbles: true })); const nb = root.querySelector(`[data-nudge="${dir}"][data-for="${id}"]`); if (nb) nb.focus(); }
    });
  }

  // Valeur de départ quand une variable inconnue est incluse : défaut du modèle, sinon milieu de l'échelle (sur la grille du pas)
  const defOf = (v) => (v.def != null ? v.def : v.kind === 'select' ? v.options[0][0] : +(Math.round(((v.min + v.max) / 2) / v.step) * v.step).toFixed(decOf(v.step)));

  // Nouveau dessin de l'écran sans passer par render() : le Voyage en cours est gardé tel quel, les autres emplacements sont remplis.
  function redraw(view, prof) {
    const live = view.querySelector('[data-voyage]');
    viewSim(view, prof);
    const spot = view.querySelector('[data-voyage]');
    if (live && live.firstChild && spot) { live.removeAttribute('data-slot'); spot.replaceWith(live); }
    if (APP.fillSlots) APP.fillSlots(view, prof);
  }
  function viewSim(view, prof) {
    ensureSim(prof);
    const c = ctxFor(prof);
    const base = Object.assign({}, c.p); // variables retirées déjà remplacées par la moyenne de population
    const exc = APP.excludedOf(prof);
    const isOn = (id) => !exc.includes(id);
    if (simState.pendingPreset) { const pr = PRESETS.find((x) => x.id === simState.pendingPreset); if (pr) pr.apply(simState.values, base); simState.pendingPreset = null; }
    const goalT = (prof.goal && prof.goal.targets) || {};
    const domHTML = (d) => {
      const vars = VARS.filter((v) => v.dom === d.id);
      const nChanged = vars.filter((v) => isOn(v.id) && simState.values[v.id] !== prof.values[v.id]).length;
      return `<details class="dom" data-dom="${d.id}" ${simState.open[d.id] ? 'open' : ''}><summary><span class="t">${icon(d.icon)}${esc(d.label)}</span><span class="row">${nChanged ? `<span class="chip accent">${nChanged} modifiée${nChanged > 1 ? 's' : ''}</span>` : ''}${icon('chev', 'chev')}</span></summary>
        <div class="ctl-list">${vars.map((v) => ctlHTML(v, simState.values[v.id], prof.values[v.id], { p: base, values: simState.values, excluded: exc, target: isOn(v.id) && typeof goalT[v.id] === 'number' ? goalT[v.id] : null })).join('')}</div></details>`;
    };
    view.innerHTML = `
      <div class="page-head"><div><h1>Simulateur</h1><p class="sub">Change une habitude et vois l'effet tout de suite.</p></div>
        <div class="row"><button class="btn sm" id="sim-reset" type="button">Revenir à mes valeurs</button></div></div>
      <div class="sim-sticky" aria-live="polite">
        <div><div class="k">Âge attendu</div><div class="v" data-o="dle">±0,0</div></div>
        <div><div class="k">En santé</div><div class="v" data-o="dhale">±0,0</div></div>
        <div><div class="k">Âge de risque</div><div class="v" data-o="drisk">±0,0</div></div>
        <div class="sim-sticky-act" data-sim-sticky-act hidden><span class="xs muted" data-o="nchg">0 changement</span><button class="btn primary" id="sim-goal-quick" type="button">Définir l'objectif</button></div>
      </div>
      <div data-voyage data-slot="sim-voyage"></div>
      <div class="presets" role="group" aria-label="Scénarios rapides">${PRESETS.filter((pr) => !pr.when || pr.when(base)).map((pr) => `<button class="btn sm" type="button" data-preset-sim="${pr.id}">${esc(pr.label)}</button>`).join('')}</div>
      <div data-slot="sim-defi"></div>
      <div class="tile sim-goal-card" id="sim-goal-card">
        <div class="tile-head"><h2>En faire un objectif</h2><span class="chip accent" data-o="nchg">0 changement</span></div>
        <div class="sim-goal-summary" data-sim-summary></div>
        <div class="sim-goal-row">
          <span class="label">Échéance</span>
          <div class="seg" role="group" aria-label="Échéance" id="sim-deadline">${[3, 6, 12, 24].map((m) => `<button type="button" data-m="${m}" aria-pressed="${m === (simState.months || 6)}">${m} mois</button>`).join('')}</div>
        </div>
        <div class="sim-goal-acts">
          <button class="btn primary" id="sim-goal" type="button">Définir comme objectif</button>
          <button class="btn" id="sim-to-hunt" type="button">Lancer dans Aujourd'hui</button>
          <button class="btn" id="sim-goal-sheet" type="button">Choisir mes cibles</button>
        </div>
      </div>
      <div class="sim-layout" style="margin-top:12px">
        <div id="sim-ctls">${LS.DOMAINS.map(domHTML).join('')}</div>
        <div class="sim-panel">
          <div class="deltas" aria-live="polite">
            ${[['le', 'Âge attendu', 'ans'], ['hale', 'En bonne santé', 'ans'], ['risk', 'Âge de risque', 'ans'], ['m10', 'Décès à 10 ans', ''], ['happy', 'Bonheur', '/100'], ['stress', 'Stress', '/100']].map(([k, l]) => `<div class="dcell"><span class="label">${l}</span><span class="v" data-v="${k}">—</span><span class="delta" data-d="${k}">—</span></div>`).join('')}
          </div>
          <div class="tile"><div class="legend"><span style="color:var(--muted)"><i class="dash"></i>Aujourd'hui</span><span style="color:var(--accent)"><i></i>Simulé</span></div><div class="chart" id="sim-surv"></div></div>
        </div>
      </div>`;

    const baseSurv = E.survival(base).filter((o) => o.x <= 105).map((o) => ({ x: o.x, y: o.y * 100 }));
    let survTimer = null, raf = null;

    function simProfile() { const q = Object.assign({}, base, simState.values); exc.forEach((id) => { if (id in base) q[id] = base[id]; }); return E.follow(base, q); }
    function update() {
      raf = null;
      const q = simProfile();
      const ev = E.evaluate(q, { ref: base, skipOpt: false, refRiskGap: c.ev.riskAge - c.ev.age });
      const d = { le: ev.leTotal - c.ev.leTotal, hale: ev.haleTotal - c.ev.haleTotal, risk: ev.riskAge - c.ev.riskAge, m10: ev.mort10 - c.ev.mort10, happy: (ev.happy - c.ev.happy) * 10, stress: (ev.stress - c.ev.stress) * 10 };
      const set = (k, v, dd, good) => { const a = $(`[data-v="${k}"]`), b = $(`[data-d="${k}"]`); if (a) a.textContent = v; if (b) { b.textContent = dd; b.className = 'delta ' + good; } };
      set('le', f1(ev.leTotal), sign(d.le) + ' ans', deltaClass(d.le));
      set('hale', f1(ev.haleTotal), sign(d.hale) + ' ans', deltaClass(d.hale));
      set('risk', f0(ev.riskAge), sign(d.risk) + ' ans', deltaClass(-d.risk));
      set('m10', pct(ev.mort10), sign(d.m10 * 100, 1, ' pt'), deltaClass(-d.m10));
      set('happy', f0(ev.happy * 10), sign(d.happy, 0), deltaClass(d.happy));
      set('stress', f0(ev.stress * 10), sign(d.stress, 0), deltaClass(-d.stress));
      const o = (k, t) => $$(`[data-o="${k}"]`).forEach((el) => (el.textContent = t));
      o('dle', sign(d.le)); o('dhale', sign(d.hale)); o('drisk', sign(d.risk));
      const changed = VARS.filter((v) => isOn(v.id) && simState.values[v.id] !== prof.values[v.id] && v.id !== 'quit_years');
      const n = changed.length;
      o('nchg', n + ' changement' + (n > 1 ? 's' : ''));
      const sumEl = $('[data-sim-summary]');
      if (sumEl) {
        sumEl.innerHTML = n ? changed.slice(0, 4).map((v) => `<span class="chip">${esc(v.short || v.label)} : ${esc(fmtVal(v, simState.values[v.id], q))}</span>`).join('') + (n > 4 ? `<span class="chip">+${n - 4}</span>` : '') : '';
      }
      const stAct = $('[data-sim-sticky-act]');
      if (stAct) stAct.hidden = n === 0;
      // Le Voyage (voyage.js) et le défi (spirits.js) suivent chaque réglage en direct
      APP.emit('sim', { prof, base, q, evBase: c.ev, ev, changed: changed.map((v) => v.id) });
      clearTimeout(survTimer);
      survTimer = setTimeout(() => {
        const el = $('#sim-surv'); if (!el) return;
        const s2 = E.survival(q).filter((o2) => o2.x <= 105).map((o2) => ({ x: o2.x, y: o2.y * 100 }));
        C.line(el, { series: [{ label: 'Aujourd\'hui', color: 'var(--muted)', dash: true, points: baseSurv }, { label: 'Simulé', color: 'var(--accent)', points: s2 }], xType: 'num', yMin: 0, yMax: 100, yFmt: (v) => f0(v) + ' %', xTip: (v) => f0(v) + ' ans', height: 200, noDirect: true, aria: 'Survie aujourd\'hui et simulée' });
      }, 160);
    }
    const schedule = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();

    const ctls = $('#sim-ctls');
    const rerenderDom = (dom) => {
      const el = ctls.querySelector(`details[data-dom="${dom}"]`);
      if (!el) return;
      const fid = document.activeElement && el.contains(document.activeElement) ? document.activeElement.id : '';
      const tmp = document.createElement('div'); tmp.innerHTML = domHTML(LS.DOMAINS.find((d) => d.id === dom));
      el.replaceWith(tmp.firstElementChild);
      if (fid) { const f = document.getElementById(fid); if (f) f.focus(); } // le clavier garde sa place
    };
    const markSim = () => { if (award(prof, 'first_sim')) store.save(); };
    ctls.addEventListener('input', (e) => {
      const r = e.target.closest('[data-range]');
      if (!r) return;
      const id = r.dataset.range, v = VAR[id], val = fromUi(id, parseFloat(r.value));
      simState.values[id] = val;
      r.style.setProperty('--p', ((val - v.min) / (v.max - v.min)) * 100 + '%');
      r.classList.toggle('changed', val !== prof.values[id]);
      const out = ctls.querySelector(`[data-out="${id}"]`); if (out) out.textContent = fmtVal(v, val, simProfile());
      r.setAttribute('aria-valuetext', fmtVal(v, val, simProfile()));
      schedule();
    });
    ctls.addEventListener('change', (e) => {
      const r = e.target.closest('[data-range]'), inc = e.target.closest('[data-include]'), b = e.target.closest('[data-bool]'), us = e.target.closest('[data-unit-for]');
      if (r) { markSim(); rerenderDom(VAR[r.dataset.range].dom); }
      if (us) { APP.setUnit(us.dataset.unitFor, us.value); rerenderDom(VAR[us.dataset.unitFor].dom); }
      if (inc) {
        // Inclure / retirer : enregistré dans le profil (prof.excluded), prof.values reste intact
        const id = inc.dataset.include, v = VAR[id];
        let list = APP.excludedOf(prof).filter((x) => x !== id);
        if (inc.checked) { if (simState.values[id] == null && v.kind !== 'bool') simState.values[id] = prof.values[id] != null ? prof.values[id] : defOf(v); }
        else if (prof.values[id] != null) { list.push(id); simState.values[id] = prof.values[id]; }
        else simState.values[id] = null;
        if (list.length) prof.excluded = list; else delete prof.excluded;
        store.save(); invalidate(); redraw(view, prof);
        const f = document.getElementById(inc.id); if (f) f.focus();
        toast(inc.checked ? 'Variable incluse dans le calcul' : 'Variable retirée · moyenne de la population utilisée');
        return;
      }
      if (b) { simState.values[b.dataset.bool] = b.checked; markSim(); rerenderDom(VAR[b.dataset.bool].dom); schedule(); }
    });
    ctls.addEventListener('click', (e) => {
      const s = e.target.closest('[data-set]');
      if (!s) return;
      const id = s.dataset.set; simState.values[id] = JSON.parse(s.dataset.val);
      if (id === 'smoke' && simState.values.smoke === 'former' && prof.values.smoke === 'current') simState.values.quit_years = 0;
      markSim(); rerenderDom(VAR[id].dom); schedule();
    });
    bindNudge(ctls);
    ctls.addEventListener('toggle', (e) => { const d = e.target.closest('details[data-dom]'); if (d) simState.open[d.dataset.dom] = d.open; }, true);
    $('.presets').addEventListener('click', (e) => {
      const b = e.target.closest('[data-preset-sim]'); if (!b) return;
      const pr = PRESETS.find((x) => x.id === b.dataset.presetSim); pr.apply(simState.values, base);
      markSim(); redraw(view, prof);
    });
    $('#sim-reset').addEventListener('click', () => { simState.values = Object.assign({}, prof.values); redraw(view, prof); });
    $('#sim-deadline').addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (!b) return; simState.months = +b.dataset.m; $$('#sim-deadline button').forEach((x) => x.setAttribute('aria-pressed', x === b)); });
    const collectTargets = () => {
      const t = {};
      VARS.forEach((v) => { if (isOn(v.id) && simState.values[v.id] !== prof.values[v.id] && v.id !== 'quit_years') t[v.id] = simState.values[v.id]; });
      return t;
    };
    const saveSimGoal = () => {
      const t = collectTargets();
      if (!Object.keys(t).length) {
        if (APP.openGoalSheet) { APP.openGoalSheet(prof, { months: simState.months || 6 }); return; }
        toast('Change au moins une variable pour créer un objectif'); return;
      }
      if (prof.goal) prof.goal = null;
      addGoalTargets(prof, t, simState.months || 6);
      invalidate();
      toast('Objectif enregistré · vois ta projection dans Temps');
    };
    $('#sim-goal').addEventListener('click', saveSimGoal);
    const qGoal = $('#sim-goal-quick');
    if (qGoal) qGoal.addEventListener('click', saveSimGoal);
    const gSheet = $('#sim-goal-sheet');
    if (gSheet) gSheet.addEventListener('click', () => {
      if (APP.openGoalSheet) APP.openGoalSheet(prof, { targets: collectTargets(), months: simState.months || 6 });
    });
    const toHunt = $('#sim-to-hunt');
    if (toHunt) toHunt.addEventListener('click', () => {
      const t = collectTargets(), ids = Object.keys(t);
      if (!ids.length) { toast('Change au moins une variable d\'abord'); return; }
      const levHit = (c.lev.list || []).find((l) => ids.includes(l.id));
      const pickId = levHit ? levHit.id : ids[0];
      const goal = LS.longLogic && LS.longLogic.goalForVar ? LS.longLogic.goalForVar(pickId) : 'long';
      if (APP.pickGoal) APP.pickGoal({ goal });
    });
  }

  APP.views.sim = viewSim;
  Object.assign(APP, { ensureSim, PRESETS, ctlHTML, viewSim, bindNudge, defOf, snapStep: snap, includeHTML, unitSelHTML });
})();
