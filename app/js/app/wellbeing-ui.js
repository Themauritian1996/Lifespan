/* Lifespan — T7 — affichage des 6 dimensions de bien-être (LS.wellbeing). Partie de LS.app (docs/CONTRATS-V4.md).
   Emplacements : `wellbeing` (Maintenant), `wellbeing-time` (Temps), `science-extra` (Science).
   Les fonctions pures (meilleur levier, formatage, lignes d'horizon) sont exposées dans LS.wellbeingUI pour les tests. */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {};
  const HORIZONS = ['now', 'm3', 'y1', 'y5'];
  const HORIZON_FR = { now: 'Aujourd\'hui', m3: '+3 mois', y1: '+1 an', y5: '+5 ans' };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]));
  const isEn = () => !!(LS.i18n && LS.i18n.lang === 'en');
  const L = (fr, en) => (isEn() ? en : fr); // phrases avec valeurs : les deux langues sont écrites ici
  const T = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s); // textes fixes : dictionnaire en-wellbeing.js
  const loc = () => (isEn() ? 'en-US' : 'fr-FR');

  /* ---------- Fonctions pures ---------- */
  const fmt = (x, d) => (x == null || isNaN(x) ? '—' : Number(x).toLocaleString(loc(), { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }));
  const rangeText = (m) => (m ? fmt(m.lo) + '–' + fmt(m.hi) : '—');
  const signed = (x, d) => (x > 0 ? '+' : x < 0 ? '−' : '') + fmt(Math.abs(x), d || 0);
  const dimLabel = (d) => (isEn() ? d.label_en : d.label_fr);
  const hasGoals = (prof) => !!(prof && prof.goal && prof.goal.targets && Object.keys(prof.goal.targets).length);
  // Position (en %) de la fourchette et du repère sur la jauge 0–100.
  const gauge = (m) => ({ lo: clamp(m.lo, 0, 100), w: clamp(m.hi, 0, 100) - clamp(m.lo, 0, 100), v: clamp(m.v, 0, 100) });

  // Meilleur levier : la variable de la dimension dont la valeur « saine » (E.leverValue) fait le plus monter le score.
  // deps = { W: LS.wellbeing, E: LS.engine, VAR: LS.VAR } ; flat = profil aplati (ctx.p). Renvoie null si aucun gain.
  function bestLever(deps, flat, dimId, minGain) {
    const { W, E, VAR } = deps;
    const d = W.DIMS.filter((x) => x.id === dimId)[0];
    if (!d || !flat) return null;
    const base = W.score(null, { p: flat })[dimId].v;
    let best = null;
    d.vars.forEach((id) => {
      const v = VAR[id];
      if (!v) return;
      let t;
      try { t = E.leverValue(flat, v); } catch (e) { return; }
      if (t == null) return;
      const q = Object.assign({}, flat); q[id] = t;
      if (id === 'smoke' && t === 'former') q.quit_years = 0;
      const gain = W.score(null, { p: q })[dimId].v - base;
      if (gain >= (minGain == null ? 0.5 : minGain) && (!best || gain > best.gain)) best = { id, from: flat[id], to: t, gain: Math.round(gain * 10) / 10 };
    });
    return best;
  }

  // Lignes du tableau des horizons : maintien, objectif (ou null) et écart objectif − maintien.
  function horizonRows(keep, goal, dimId) {
    return HORIZONS.map((h) => {
      const k = keep && keep[h] ? keep[h][dimId] : null, g = goal && goal[h] ? goal[h][dimId] : null;
      return { key: h, label: HORIZON_FR[h], keep: k, goal: g, diff: k && g ? Math.round((g.v - k.v) * 10) / 10 : null };
    });
  }

  function compute(prof) {
    const W = LS.wellbeing, E = LS.engine;
    if (!W || !E || !prof || !APP.ctxFor) return null;
    const c = APP.ctxFor(prof), p = c.p, ctx = { p };
    const goals = hasGoals(prof);
    return { c, p, goals, now: W.score(null, ctx), keep: W.project(null, null, ctx), goal: goals ? W.project(null, prof.goal, ctx) : null };
  }

  LS.wellbeingUI = { HORIZONS, fmt, rangeText, signed, gauge, bestLever, horizonRows, hasGoals };
  if (typeof APP.slot !== 'function') return; // chargé hors de l'application (tests)

  /* ---------- Affichage ---------- */
  const state = { dim: 'energy' };
  const varName = (id) => { const v = LS.VAR && LS.VAR[id]; return v ? T(v.short || v.label) : id; };
  const valText = (id, x) => {
    const v = LS.VAR && LS.VAR[id];
    try { if (v && APP.fmtVal) return T(APP.fmtVal(v, x)); } catch (e) { /* repli */ }
    return String(x);
  };
  const gradeChip = (d) => `<span class="chip grade-${esc(d.grade)}">${esc(T('Grade'))} ${esc(d.grade)}${d.indicative ? ' · ' + esc(T('indicatif')) : ''}</span>`;
  const gaugeHtml = (m) => { const g = gauge(m); return `<span class="wb-gauge" aria-hidden="true"><i class="wb-band" style="left:${g.lo}%;width:${g.w}%"></i><i class="wb-mark" style="left:${g.v}%"></i></span>`; };
  const note = () => `<p class="xs muted">${esc(T('Scores indicatifs, associés à des résultats observés dans des cohortes : ce ne sont ni une promesse ni un avis médical.'))}</p>`;

  function leverText(d, lv) {
    if (!lv) return esc(T('Rien à ajuster ici : ces habitudes sont déjà au niveau visé. Bravo !'));
    return L('Meilleure action : ', 'Best action: ') + '<b>' + esc(varName(lv.id)) + '</b> → ' + esc(valText(lv.id, lv.to)) +
      ' <span class="wb-gain">' + esc(L('associé à environ ' + signed(lv.gain) + ' pts', 'associated with about ' + signed(lv.gain) + ' pts')) + '</span>';
  }

  function renderNow(el, prof) {
    const r = compute(prof);
    if (!r) { el.innerHTML = ''; return; }
    const W = LS.wellbeing;
    el.innerHTML = `<section class="tile wb" aria-labelledby="wb-h">
      <div class="tile-head"><h2 id="wb-h">${esc(T('Bien-être'))}</h2><span class="label">${esc(T('6 dimensions, sur 100'))}</span></div>
      <p class="small muted">${esc(T('Où tu en es, et le geste qui ferait le plus progresser chaque dimension.'))}</p>
      <ul class="wb-list">${W.DIMS.map((d) => {
        const m = r.now[d.id], lv = bestLever({ W, E: LS.engine, VAR: LS.VAR }, r.p, d.id);
        return `<li class="wb-row"><div class="wb-top"><span class="wb-name">${esc(dimLabel(d))}</span>${gradeChip(d)}</div>
          <div class="wb-score"><span class="big s">${fmt(m.v)}</span><span class="unit">/100</span><span class="xs muted">${esc(L('fourchette ', 'range ') + rangeText(m))}</span></div>
          ${gaugeHtml(m)}
          <p class="small wb-lever">${leverText(d, lv)}</p></li>`;
      }).join('')}</ul>
      ${note()}</section>`;
  }

  // Graphique SVG : 4 horizons répartis régulièrement (l'échelle réelle écraserait les 3 premiers).
  function chartSvg(rows, dim, hasGoal) {
    const Wd = 360, H = 210, ml = 34, mr = 14, mt = 16, mb = 30;
    const vals = [];
    rows.forEach((r) => [r.keep, r.goal].forEach((m) => { if (m) vals.push(m.lo, m.hi); }));
    let y0 = Math.floor((Math.min.apply(null, vals) - 4) / 10) * 10, y1 = Math.ceil((Math.max.apply(null, vals) + 4) / 10) * 10;
    y0 = clamp(y0, 0, 90); y1 = clamp(y1, y0 + 20, 100);
    const sx = (i) => ml + (i * (Wd - ml - mr)) / (rows.length - 1), sy = (v) => mt + (1 - (v - y0) / (y1 - y0)) * (H - mt - mb);
    const path = (k) => rows.map((r, i) => (i ? 'L' : 'M') + sx(i).toFixed(1) + ' ' + sy(r[k].v).toFixed(1)).join('');
    const bandOf = (k) => rows.map((r, i) => sx(i).toFixed(1) + ',' + sy(r[k].hi).toFixed(1)).concat(rows.map((r, i) => sx(rows.length - 1 - i).toFixed(1) + ',' + sy(rows[rows.length - 1 - i][k].lo).toFixed(1))).join(' ');
    const ticks = []; for (let v = y0; v <= y1; v += (y1 - y0) > 60 ? 20 : 10) ticks.push(v);
    const main = hasGoal ? 'goal' : 'keep';
    const desc = rows.map((r) => T(r.label) + ' : ' + fmt(r.keep.v) + (r.goal ? ' / ' + fmt(r.goal.v) : '')).join(' ; ');
    return `<svg class="wb-svg" viewBox="0 0 ${Wd} ${H}" role="img" aria-label="${esc(dimLabel(dim) + ' — ' + desc)}">
      ${ticks.map((v) => `<line class="wb-grid" x1="${ml}" x2="${Wd - mr}" y1="${sy(v).toFixed(1)}" y2="${sy(v).toFixed(1)}"/><text class="wb-tick" x="${ml - 5}" y="${(sy(v) + 3).toFixed(1)}" text-anchor="end">${v}</text>`).join('')}
      <polygon class="wb-area ${main}" points="${bandOf(main)}"/>
      <path class="wb-line keep" d="${path('keep')}"/>
      ${hasGoal ? `<path class="wb-line goal" d="${path('goal')}"/>` : ''}
      ${rows.map((r, i) => `<circle class="wb-dot keep" cx="${sx(i).toFixed(1)}" cy="${sy(r.keep.v).toFixed(1)}" r="3.5"/>${hasGoal ? `<circle class="wb-dot goal" cx="${sx(i).toFixed(1)}" cy="${sy(r.goal.v).toFixed(1)}" r="4"/>` : ''}
        <text class="wb-x" x="${sx(i).toFixed(1)}" y="${H - 9}" text-anchor="${i === 0 ? 'start' : i === rows.length - 1 ? 'end' : 'middle'}">${esc(T(r.label))}</text>`).join('')}
    </svg>`;
  }

  function renderTime(el, prof) {
    const r = compute(prof);
    if (!r) { el.innerHTML = ''; return; }
    const W = LS.wellbeing, dim = W.DIMS.filter((d) => d.id === state.dim)[0] || W.DIMS[0];
    state.dim = dim.id;
    const rows = horizonRows(r.keep, r.goal, dim.id), hasGoal = !!r.goal;
    const y1 = rows[2], y5 = rows[3];
    let msg;
    if (hasGoal && y1.diff != null && y1.diff > 0.4) msg = L('Si tu atteins tes objectifs : associé à ' + signed(y1.diff) + ' pts à 1 an et ' + signed(y5.diff) + ' pts à 5 ans par rapport au maintien.',
      'If you reach your goals: associated with ' + signed(y1.diff) + ' pts at 1 year and ' + signed(y5.diff) + ' pts at 5 years versus maintaining.');
    else if (hasGoal) msg = T('Tes objectifs actuels changent peu cette dimension : d\'autres gestes peuvent faire plus (voir « Meilleure action » dans Maintenant).');
    else msg = T('Définis un objectif dans Maintenant pour voir ce que tes efforts pourraient changer.');
    el.innerHTML = `<section class="tile wb wb-time" aria-labelledby="wbt-h">
      <div class="tile-head"><h2 id="wbt-h">${esc(T('Bien-être dans le temps'))}</h2>${gradeChip(dim)}</div>
      <div class="seg wb-seg" role="group" aria-label="${esc(T('Dimension de bien-être'))}">${W.DIMS.map((d) => `<button type="button" data-wb-dim="${esc(d.id)}" aria-pressed="${d.id === dim.id}">${esc(dimLabel(d))}</button>`).join('')}</div>
      <div class="legend"><span style="color:var(--muted)"><i class="dash"></i>${esc(T('Maintien'))}</span>${hasGoal ? `<span style="color:var(--accent)"><i></i>${esc(T('Si j\'atteins mes objectifs'))}</span>` : ''}<span class="muted">${esc(T('zone = fourchette'))}</span></div>
      ${chartSvg(rows, dim, hasGoal)}
      <p class="small wb-msg">${esc(msg)}</p>
      <details><summary class="small muted" style="cursor:pointer">${esc(T('Voir les valeurs en tableau'))}</summary><div class="scroll-x"><table class="data-table">
        <caption class="sr-only">${esc(dimLabel(dim))}</caption>
        <thead><tr><th scope="col">${esc(T('Horizon'))}</th><th scope="col">${esc(T('Maintien'))}</th>${hasGoal ? `<th scope="col">${esc(T('Objectifs atteints'))}</th><th scope="col">${esc(T('Écart'))}</th>` : ''}</tr></thead>
        <tbody>${rows.map((x) => `<tr><th scope="row">${esc(T(x.label))}</th><td>${fmt(x.keep.v)} <span class="muted">(${rangeText(x.keep)})</span></td>${hasGoal ? `<td>${fmt(x.goal.v)} <span class="muted">(${rangeText(x.goal)})</span></td><td>${x.diff == null ? '—' : signed(x.diff, 1)}</td>` : ''}</tr>`).join('')}</tbody></table></div></details>
      ${note()}</section>`;
    const seg = el.querySelector('.wb-seg');
    if (seg) seg.addEventListener('click', (e) => { const b = e.target.closest('[data-wb-dim]'); if (b) { state.dim = b.dataset.wbDim; renderTime(el, prof); const nb = el.querySelector('[data-wb-dim="' + state.dim + '"]'); if (nb) nb.focus(); } });
  }

  function renderScience(el, prof) {
    const W = LS.wellbeing;
    if (!W) { el.innerHTML = ''; return; }
    const S = LS.SOURCES || {};
    const lang = isEn() ? 'en' : 'fr';
    el.innerHTML = `<section class="wb wb-sci" aria-labelledby="wbs-h">
      <div class="section-title"><h2 id="wbs-h">${esc(T('Dimensions de bien-être'))}</h2><span class="label">${esc(T('⚠ = attribution à vérifier'))}</span></div>
      <p class="small muted">${esc(T('Les scores décrivent des associations observées dans des cohortes, avec une fourchette. Les poids sont des hypothèses de modélisation. Ce n\'est pas un dispositif médical.'))}</p>
      ${W.DIMS.map((d) => `<details class="tile wb-dim"><summary><span class="wb-name">${esc(dimLabel(d))}</span>${gradeChip(d)}</summary>
        ${d.grade === 'C' ? `<p class="small wb-c">${esc(T('Grade C : mesures auto-rapportées et preuves plus indirectes. À lire comme une indication, pas comme une mesure.'))}</p>` : ''}
        <pre class="wb-formula" data-notr>${esc(W.explain(d.id, lang))}</pre>
        <h3 class="label">${esc(T('Variables utilisées'))}</h3>
        <p class="small">${d.vars.map((id) => esc(varName(id))).join(' · ')}</p>
        <h3 class="label">${esc(T('Sources'))}</h3>
        <ul class="wb-src">${d.sources.map((k) => { const s = S[k]; return s ? `<li data-notr>${esc(s.t)} <i class="muted">${esc(s.j)}</i>${s.verify ? ' <span class="chip warn">⚠ ' + esc(T('à vérifier')) + '</span>' : ''}</li>` : ''; }).join('')}</ul>
      </details>`).join('')}
    </section>`;
  }

  const safe = (fn) => (el, prof) => { try { fn(el, prof); } catch (e) { el.innerHTML = ''; console.error('wellbeing-ui', e); } };
  // Les emplacements `wellbeing` et `science-extra` sont posés (view-now.js, view-science.js) à l'intérieur d'une boucle
  // (liste des maladies, bibliographie) : ils existent donc en plusieurs exemplaires. On remplit une seule fois, sous le
  // bloc qui les contient, et on retire les doublons.
  const once = (hostSel, render) => safe((el, prof) => {
    const host = el.closest && el.closest(hostSel);
    if (!host) { render(el, prof); return; }
    const tile = host.closest('.tile') || host;
    const next = tile.nextElementSibling;
    el.remove();
    if (next && next.classList.contains('wb-host')) return;
    const box = document.createElement('div'); box.className = 'wb-host';
    tile.insertAdjacentElement('afterend', box);
    render(box, prof);
  });
  APP.slot('wellbeing', once('.causes', renderNow));
  APP.slot('wellbeing-time', safe(renderTime));
  APP.slot('science-extra', once('.biblio', renderScience));
})();
