/* Lifespan — Suivi : calendrier et statistiques des objectifs, en tout ou par section ; valeurs du modèle à modifier ou à simuler. Calculs : LS.Suivi. */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {}, V = LS.Suivi;
  if (!APP.views || !V) return;
  const { esc, VAR, E } = APP, T = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s), g = () => (LS.Film ? LS.Film.genre() : 'x'), safe = (f, d) => { try { return f(); } catch (e) { console.error('suivi', e); return d; } };
  const loc = () => (LS.i18n && LS.i18n.lang === 'en' ? 'en-CA' : 'fr-CA'), fmt = (k, o) => new Date(k + 'T12:00:00').toLocaleDateString(loc(), o), fill = (s, o) => T(s).replace(/\{(\w+)\}/g, (m, k) => o[k]), img = (id) => LS.Scenes.image(id, g());
  const GR = { 1: 'Un peu', 2: 'À moitié', 3: 'Fait' };
  let sec = 'tout', ym = null, day = '';
  const chips = () => `<div class="sv-secs" role="group" aria-label="Section">${[{ id: 'tout', name: 'Tout', scene: 'nature' }].concat(V.SECTIONS).map((s) => `<button type="button" data-sec="${s.id}" aria-pressed="${s.id === sec}"><img alt="" src="${img(s.scene)}"><span>${s.name}</span></button>`).join('')}</div>`;
  function cal(L, today, frozen) {
    const dn = Array.from({ length: 7 }, (_, i) => fmt('2024-01-0' + (i + 1), { weekday: 'narrow' }));
    return `<div class="sv-cal" role="group" aria-label="Calendrier"><div class="sv-row" aria-hidden="true">${dn.map((x) => `<span class="sv-dn" data-notr>${esc(x)}</span>`).join('')}</div><div class="sv-row">${V.month(ym.y, ym.m).map((c) => {
      const l = L[c.d] || [], n = l.length, later = c.d > today, secs = sec === 'tout' ? V.SECTIONS.filter((s) => l.some((x) => x.sec === s.id)).slice(0, 4) : [], ice = !n && frozen[c.d];
      return `<button type="button" class="sv-d l${Math.min(4, n)}${c.out ? ' out' : ''}${c.d === today ? ' now' : ''}" data-day="${c.d}" ${later ? 'disabled' : ''} aria-pressed="${c.d === day}" aria-label="${esc(fmt(c.d, { day: 'numeric', month: 'long' }) + ', ' + fill('{n} geste(s)', { n }) + (ice ? ', ' + T('jour protégé') : ''))}" data-notr><b>${c.n}</b><i>${secs.map((s) => `<u class="s-${s.id}"></u>`).join('')}${ice ? '<u class="ice"></u>' : ''}</i></button>`; }).join('')}</div></div>`;
  }
  function dayHtml(prof, L, today) {
    if (!day) return ''; const l = L[day] || [], ci = (prof.checkins || {})[day], can = day === today || day === V.shift(today, -1), m = [];
    if (ci) [['steps', 'pas'], ['active', 'min actives'], ['sleep', 'h de sommeil']].forEach(([k, u]) => { if (ci[k] != null && ci[k] !== '') m.push(`<span><b data-notr>${esc(k === 'sleep' ? APP.f1(ci[k]) : APP.f0(ci[k]))}</b> <span>${u}</span></span>`); });
    // Hier et aujourd'hui peuvent encore être complétés
    const left = can && APP.quest ? safe(() => APP.todayItems(prof, day === today ? undefined : new Date(day + 'T12:00:00')) || [], []).filter((i) => !i.done && !l.some((x) => x.key === i.key) && (sec === 'tout' || V.sectionOf(LS.Scenes.of(prof, i)) === sec)) : [];
    const row = (scene, label, end) => `<li><img alt="" src="${img(scene)}"><span>${esc(T(label))}</span>${end}</li>`;
    return `<section class="tile sv-day" aria-live="polite"><h2 data-notr>${esc(fmt(day, { weekday: 'long', day: 'numeric', month: 'long' }))}</h2>${m.length ? `<p class="sv-m">${m.join('')}</p>` : ''}${l.length ? `<ul class="sv-l">${l.map((x) => row(x.scene, x.label, can ? `<span class="sv-end"><em class="g${x.grade}">${GR[x.grade]}</em><button type="button" class="btn ghost sm" data-unfill="${esc(x.key)}" aria-label="${esc(T('Annuler') + ' : ' + T(x.label))}">Annuler</button></span>` : `<em class="g${x.grade}">${GR[x.grade]}</em>`)).join('')}</ul>` : '<p class="small muted">Aucun geste noté ce jour-là. Ça arrive, la suite compte plus.</p>'}${left.length ? `<h3>À compléter</h3><ul class="sv-l">${left.map((i) => row(LS.Scenes.of(prof, i), i.label, `<span class="sv-fill-btns"><button type="button" class="btn sm primary" data-fill="${esc(i.key)}" data-grade="3">Fait</button><button type="button" class="btn sm" data-fill="${esc(i.key)}" data-grade="2">À moitié</button><button type="button" class="btn sm ghost" data-fill="${esc(i.key)}" data-grade="1">Un peu</button></span>`)).join('')}</ul>` : ''}</section>`;
  }
  const bars = (list, max, lab) => `<div class="sv-bars">${list.map((n, i) => `<div><i style="height:${Math.max(n ? 6 : 2, (n / max) * 100).toFixed(0)}%"></i><span data-notr>${lab(i)}</span></div>`).join('')}</div>`;
  function varsHtml(prof, s) {
    const c = APP.ctxFor(prof), rows = s.vars.filter((id) => VAR[id]).map((id) => { const v = VAR[id], l = (c.lev.list || []).find((x) => x.id === id); return `<li><span><b>${esc(v.label)}</b><span class="xs muted">${esc(APP.fmtVal(v, c.p[id]))}${l && l.dLE >= 0.05 ? ` · <span>jusqu'à</span> <span data-notr>+${APP.f1(l.dLE)}</span> <span>an(s)</span>` : ''}</span></span><button type="button" class="btn sm" data-sim="${esc(id)}">Simuler</button></li>`; });
    return rows.length ? `<section class="tile"><h2>Tes valeurs</h2><ul class="sv-v">${rows.join('')}</ul><div class="sv-act"><button type="button" class="btn" data-open="edit">Modifier mes valeurs</button><a class="btn ghost" href="#sim">Simulateur complet</a></div><p class="xs muted">Gain estimé d'espérance de vie si cette valeur devenait idéale, prise seule.</p></section>` : '';
  }
  function viewSuivi(view, prof) {
    const today = APP.todayKey(); if (!ym) ym = { y: +today.slice(0, 4), m: +today.slice(5, 7) - 1 }; if (!day) day = today;
    const all = V.log(prof, safe(() => APP.todayItems(prof), [])), L = V.only(all, sec), frozen = (prof.game && prof.game.wallet && prof.game.wallet.frozenDays) || {}, s = V.stats(L, today, ym.y, ym.m, sec === 'tout' ? frozen : {}), S = V.SECTIONS.find((x) => x.id === sec), first = dkm(ym), here = today.startsWith(first), diff = s.total - s.before, top = s.weekday.indexOf(Math.max(...s.weekday)), enough = Object.keys(L).length >= 7;
    const goals = V.goals(L, today).slice(0, 8), wk = s.weeks.map((w) => w.n), dl = (i) => fmt('2024-01-0' + (i + 1), { weekday: 'narrow' });
    view.innerHTML = `<div class="sv"><h1>Suivi</h1>${prof.example ? '<p class="small"><b>Profil exemple.</b> <span>Chiffres fictifs.</span></p>' : ''}${chips()}
      <section class="tile sv-top"><div class="sv-head"><button type="button" class="icon-btn" data-m="-1" aria-label="Mois précédent">${APP.icon('left')}</button><h2 data-notr aria-live="polite">${esc(fmt(first + '-01', { month: 'long', year: 'numeric' }))}</h2><button type="button" class="icon-btn" data-m="1" aria-label="Mois suivant" ${here ? 'disabled' : ''}>${APP.icon('right')}</button></div>${cal(L, today, frozen)}
        ${sec === 'tout' ? `<p class="sv-key">${V.SECTIONS.map((x) => `<span><u class="s-${x.id}"></u>${x.name}</span>`).join('')}</p>` : '<p class="xs muted">Plus la case est foncée, plus tu as fait de gestes.</p>'}</section>
      ${dayHtml(prof, L, today)}
      <section class="tile"><h2>Ce mois-ci en chiffres</h2><dl class="sv-n"><div><dt>Jours actifs</dt><dd data-notr>${s.active}<small> / ${s.days}</small></dd></div><div><dt>Gestes</dt><dd data-notr>${s.total}</dd><dd class="xs muted">${s.before ? `<span data-notr>${diff > 0 ? '+' : diff < 0 ? '−' : ''}${Math.abs(diff)}</span> <span>vs mois d'avant</span>` : ''}</dd></div><div><dt>Série en cours</dt><dd data-notr>${s.streak.now}<small> ${esc(T('j'))}</small></dd></div><div><dt>Meilleure série</dt><dd data-notr>${s.streak.best}<small> ${esc(T('j'))}</small></dd></div></dl></section>
      ${sec === 'tout' ? `<section class="tile"><h2>Par section</h2><ul class="sv-s">${V.SECTIONS.map((x) => { const n = V.stats(V.only(all, x.id), today, ym.y, ym.m, {}), mx = Math.max(1, s.total); return `<li><button type="button" data-sec="${x.id}"><img alt="" src="${img(x.scene)}"><span><b>${x.name}</b><i class="meter"><i class="s-${x.id}" style="width:${((n.total / mx) * 100).toFixed(0)}%"></i></i></span><em data-notr>${n.total}</em>${APP.icon('right')}</button></li>`; }).join('')}</ul></section>` : ''}
      <section class="tile"><h2>Tes 12 dernières semaines</h2>${bars(wk, Math.max(1, ...wk), (i) => (i % 3 === 2 ? esc(fmt(s.weeks[i].d, { day: 'numeric', month: 'short' })) : ''))}<h3>Jours où tu es le plus régulier</h3>${bars(s.weekday, 1, (i) => esc(dl(i)))}${enough ? `<p class="small"><span>Ton jour le plus sûr :</span> <b data-notr>${esc(fmt('2024-01-0' + (top + 1), { weekday: 'long' }))}</b></p>` : '<p class="small muted">Encore quelques jours de gestes et tes habitudes se dessineront ici.</p>'}</section>
      ${S && S.id !== 'tout' ? '<section class="tile" data-mes hidden><h2>Tes mesures</h2><div class="chart" data-mes-c></div></section>' : ''}
      ${goals.length ? `<section class="tile"><h2>Tes objectifs, 30 derniers jours</h2><ul class="sv-l">${goals.map((x) => `<li><img alt="" src="${img(x.scene)}"><span>${esc(T(x.label))}<i class="meter"><i style="width:${Math.min(100, ((x.full + x.part / 2) / 30) * 100).toFixed(0)}%"></i></i></span><em data-notr>${x.full}${x.part ? '<small> +' + x.part + '</small>' : ''}</em></li>`).join('')}</ul><p class="xs muted">Nombre de fois où l'objectif a été fait ; « + » pour « un peu » ou « à moitié ».</p></section>` : ''}
      ${S ? varsHtml(prof, S) : `<section class="tile"><h2>Calculs et simulation</h2><p class="small muted">Toutes tes variables restent modifiables, avec leur effet estimé.</p><div class="sv-act"><button type="button" class="btn" data-open="edit">Modifier mes valeurs</button><a class="btn" href="#sim">Simulateur</a><a class="btn ghost" href="#time">Évolution dans le temps</a></div></section>`}</div>`;
    measures(view, prof, S);
    view.firstElementChild.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset, again = (sel) => { const y = window.scrollY; viewSuivi(view, APP.active()); window.scrollTo(0, y); const n = sel && view.querySelector(sel); if (n) n.focus({ preventScroll: true }); };
      if (d.sec) { const list = !!b.closest('.sv-s'); sec = d.sec; again(`.sv-secs [data-sec="${sec}"]`); if (list) window.scrollTo(0, 0); const on = view.querySelector('.sv-secs [aria-pressed="true"]'); if (on) on.parentElement.scrollLeft = on.offsetLeft - 60; }
      else if (d.m) { const x = new Date(ym.y, ym.m + +d.m, 1, 12); ym = { y: x.getFullYear(), m: x.getMonth() }; again(`[data-m="${d.m}"]:not(:disabled)`); }
      else if (d.day) {
        day = d.day;
        view.querySelectorAll('.sv-d[data-day]').forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.day === day)));
        const html = dayHtml(APP.active() || prof, L, today), oldDay = view.querySelector('.sv-day');
        if (oldDay) { const tmp = document.createElement('div'); tmp.innerHTML = html; if (tmp.firstElementChild) oldDay.replaceWith(tmp.firstElementChild); else oldDay.remove(); }
        else { const topEl = view.querySelector('.sv-top'); if (topEl && html) topEl.insertAdjacentHTML('afterend', html); }
        b.focus({ preventScroll: true });
      }
      else if (d.fill) { safe(() => APP.quest.mark(d.fill, +d.grade || 3, null, { day, exact: true })); again(`[data-day="${day}"]`); }
      else if (d.unfill) { safe(() => APP.quest.mark(d.unfill, 0, null, { day, exact: true })); again(`[data-day="${day}"]`); }
      else if (d.sim) { const p = APP.active(), c = APP.ctxFor(p), st = APP.simState; st.forId = p.id; st.values = Object.assign({}, p.values); st.values[d.sim] = E.leverValue(c.p, VAR[d.sim]); if (d.sim === 'smoke') st.values.quit_years = 0; location.hash = '#sim'; }
    });
  }
  const dkm = (o) => o.y + '-' + String(o.m + 1).padStart(2, '0');
  // Courbe des mesures saisies ou synchronisées, si la section en a
  function measures(view, prof, S) {
    const m = S && { bouger: ['steps', 'Pas'], dormir: ['sleep', 'Sommeil (h)'] }[S.id], box = view.querySelector('[data-mes]'); if (!m || !box || !APP.C) return;
    const p = Object.keys(prof.checkins || {}).sort().slice(-60).filter((d) => Number(prof.checkins[d][m[0]]) > 0).map((d) => ({ x: new Date(d + 'T12:00:00').getTime(), y: Number(prof.checkins[d][m[0]]) })); if (p.length < 3) return; box.hidden = false;
    requestAnimationFrame(() => { const el = box.querySelector('[data-mes-c]'); if (el.isConnected) safe(() => APP.C.line(el, { series: [{ label: T(m[1]), color: 'var(--accent)', points: p, area: true }], xType: 'num', yFmt: (v) => APP.f0(v), xFmt: (v) => new Date(v).toLocaleDateString(loc(), { day: 'numeric', month: 'short' }), xTip: (v) => new Date(v).toLocaleDateString(loc(), { day: 'numeric', month: 'long' }), height: 200, noDirect: true, aria: T(m[1]) })); });
  }
  APP.views.suivi = viewSuivi;
})();
