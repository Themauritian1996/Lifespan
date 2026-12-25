/* Lifespan — Longévité : les statistiques et quatre scénarios comparés (aujourd'hui, à ton rythme, plan tenu, tous les leviers).
   Aucun calcul nouveau : LS.engine pour les chiffres, LS.Quest.projection pour les valeurs du plan. Toujours des estimations. */
(function () {
  const LS = window.LS = window.LS || {}, APP = LS.app = LS.app || {};
  const GOAL_MAP = {
    steps: 'move', mvpa: 'move', sitting: 'sit', strength: 'strength',
    sleep: 'sleep', insomnia: 'sleep', smoke: 'smoke', cpd: 'smoke',
    fv: 'food', wg: 'food', nuts: 'food', meat: 'food', ssb: 'food', upf: 'food', fish: 'food', alcohol: 'food',
    stress: 'stress', meditation: 'stress', nature: 'stress', social: 'social', lonely: 'social'
  };
  const goalForVar = (id) => (Object.prototype.hasOwnProperty.call(GOAL_MAP, id) ? GOAL_MAP[id] : 'long');
  function historyProgress(prof) {
    if (!prof || !Array.isArray(prof.history) || prof.history.length < 2 || !LS.engine || !LS.engine.core) return null;
    const flat = (vals) => (APP.flatFor ? APP.flatFor(prof, vals) : LS.engine.flat(prof, vals));
    const h0 = prof.history[0];
    if (!h0 || !h0.values) return null;
    const first = LS.engine.core(flat(h0.values)), now = LS.engine.core(flat(prof.values));
    if (!isFinite(first.leTotal) || !isFinite(now.leTotal) || !isFinite(first.haleTotal) || !isFinite(now.haleTotal)) return null;
    return {
      since: h0.date,
      snapshots: prof.history.length,
      dLE: Math.round((now.leTotal - first.leTotal) * 10) / 10,
      dHALE: Math.round((now.haleTotal - first.haleTotal) * 10) / 10,
      fromLe: first.leTotal,
      toLe: now.leTotal,
      fromHale: first.haleTotal,
      toHale: now.haleTotal
    };
  }
  LS.longLogic = { goalForVar, historyProgress };
  if (!APP.views) return;
  const { C, E, VAR, esc, clamp } = APP, f0 = (x) => APP.f0(x), f1 = (x) => APP.f1(x), pct = (x) => APP.pct(x);
  let pick = null, openD = {};
  const PROOF = { essais: 'Prouvé par des essais cliniques', cause: 'Lien de cause à effet établi', association: 'Observé dans des études de suivi' };
  const sgn = (x) => (x > 0 ? '+' + f1(x) : x < 0 ? '−' + f1(-x) : '0,0');
  const locDate = (d) => { try { return new Date(d).toLocaleDateString(LS.i18n && LS.i18n.locale || 'fr-CA', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return String(d || '').slice(0, 10); } };
  // [{ id, label, sub, ok, le, hale, p }] ; « le » et « hale » viennent de la projection pour rester identiques à Mon chemin
  function scenarios(prof) {
    const c = APP.ctxFor(prof), base = c.p, q = LS.Quest && LS.Quest.projection ? LS.Quest.projection(prof, new Date(), { params: true }) : null, best = E.applyLevers(base), b = E.core(best), k = q && q.params;
    const out = [{ id: 'now', label: 'Aujourd\'hui', sub: 'Tes habitudes actuelles', ok: true, le: c.ev.leTotal, hale: c.ev.haleTotal, p: base }];
    out.push({ id: 'pace', label: 'À ton rythme', sub: k && k.pace ? 'Ce que tu fais déjà' : q ? 'Après 5 jours de gestes' : 'Choisis un but', ok: !!(k && k.pace), le: q && q.le.pace, hale: q && q.hale.pace, p: k && k.pace });
    out.push({ id: 'kept', label: 'Plan tenu', sub: k ? 'Tes 3 gestes, dans la durée' : 'Choisis un but', ok: !!k, le: q && q.le.kept, hale: q && q.hale.kept, p: k && k.kept });
    out.push({ id: 'best', label: 'Tous tes leviers', sub: 'Le maximum du modèle', ok: true, le: Math.max(c.ev.leTotal, b.leTotal), hale: Math.max(c.ev.haleTotal, b.haleTotal), p: best });
    return { c, q, list: out };
  }
  const diff = (x, y) => (x - y >= 0.05 ? '+' + f1(x - y) : '');
  function viewLong(view, prof) {
    const S = scenarios(prof), { c, q } = S, ev = c.ev, age = ev.age, now = S.list[0], hist = historyProgress(prof);
    if (!pick || !S.list.some((s) => s.id === pick && s.ok)) pick = 'now';
    const lev = c.lev.list.slice(0, 5), unk = prof.example ? [] : ev.unknown, nEss = LS.VARS.filter((v) => v.need).length;
    const histHtml = hist ? `<section class="tile lon-hist" aria-labelledby="lon-hist-h">
      <div class="tile-head"><h2 id="lon-hist-h">Ton progrès depuis le début</h2><span class="chip" data-notr>${esc(locDate(hist.since))} · ${hist.snapshots}</span></div>
      <dl class="lon-hist-grid"><div><dt>En bonne santé (Δ)</dt><dd class="${hist.dHALE > 0 ? 'pos' : hist.dHALE < 0 ? 'neg' : ''}" data-notr>${esc(sgn(hist.dHALE))} <span>ans</span></dd></div><div><dt>Espérance de vie (Δ)</dt><dd class="${hist.dLE > 0 ? 'pos' : hist.dLE < 0 ? 'neg' : ''}" data-notr>${esc(sgn(hist.dLE))} <span>ans</span></dd></div></dl>
      <a class="btn sm ghost" href="#time">Voir l'historique</a></section>` : '';
    view.innerHTML = `<div class="lon">
      <div><h1>Longévité</h1><p class="small muted">Des estimations tirées de grandes études, pas une prédiction pour toi.</p></div>
      ${prof.example ? '<p class="small"><b>Profil exemple.</b> <span>Chiffres fictifs.</span></p>' : ''}
      ${unk.length ? `<div class="banner"><span>${unk.length === nEss ? 'Ces chiffres supposent une personne qui n\'a jamais fumé et sans maladie connue.' : '<span>Réponses essentielles qui manquent :</span> <span>' + unk.map((id) => `<span>${esc(VAR[id].short)}</span>`).join(', ') + '</span>. <span>En attendant, une valeur courante est utilisée et la fourchette est plus large.</span>'}</span><button type="button" class="btn sm" data-open="essentials">Donner mes réponses</button></div>` : ''}
      <div class="lon-pick" role="group" aria-label="Scénario">${S.list.map((s) => `<button type="button" data-sc="${s.id}" ${s.ok ? '' : 'disabled'} aria-pressed="${s.id === pick}"><b>${s.label}</b><span>${s.sub}</span></button>`).join('')}</div>
      <section class="tile" aria-live="polite" data-lon-main></section>
      <section class="tile"><h2>Courbe de survie</h2><div class="legend"><span style="color:var(--accent)"><i></i><span data-lon-name></span></span><span style="color:var(--text)" data-lon-ref><i class="dash"></i>Aujourd'hui</span><span style="color:var(--muted)"><i class="dash"></i>Moyenne du pays</span></div><div class="chart" data-lon-curve></div><p class="xs muted">Part des personnes au profil semblable encore en vie à chaque âge.</p></section>
      ${histHtml}
      <section class="tile"><h2>Comparer les scénarios</h2><table class="lon-table"><thead><tr><th scope="col"></th><th scope="col">En bonne santé</th><th scope="col">Espérance de vie</th></tr></thead><tbody>${S.list.map((s) => `<tr data-row="${s.id}"><th scope="row">${s.label}</th>${s.ok ? `<td data-notr>${f1(s.hale)}</td><td data-notr>${f1(s.le)}</td>` : '<td colspan="2" class="muted">bientôt</td>'}</tr>`).join('')}<tr><th scope="row">Moyenne du pays</th><td data-notr>${f1(ev.popHaleTotal)}</td><td data-notr>${f1(ev.popLeTotal)}</td></tr></tbody></table>
        <p class="xs muted">En années d'âge atteint. Les gains supposent que tu gardes ces habitudes dans la durée.</p></section>
      ${lev.length ? `<section class="tile"><h2>Tes meilleurs leviers</h2><ul class="lon-lev">${lev.map((l) => { const v = VAR[l.id]; return `<li><span><b>${esc(v.label)}</b><span class="xs muted">${esc(APP.fmtVal(v, l.from, c.p))} → ${esc(APP.fmtVal(v, l.to, Object.assign({}, c.p, { [l.id]: l.to })))}</span><span class="xs muted">${PROOF[l.proof]}</span></span><em><span data-notr>+${f1(l.dLE)}</span> ans<span class="lon-range"><span data-notr>${f1(l.lo)}–${f1(l.hi)}</span></span></em><div class="lon-lev-acts"><button type="button" class="btn sm primary" data-hunt-var="${esc(l.id)}">En faire mon but</button><button type="button" class="btn sm" data-lev="${esc(l.id)}">Simuler</button></div></li>`; }).join('')}</ul><p class="xs muted">Années d'espérance de vie et leur fourchette, chaque levier pris seul. Elles ne s'additionnent pas exactement.</p>${lev.some((l) => ['mvpa', 'steps', 'strength'].includes(l.id)) ? '<p class="xs muted">Les personnes actives vivent plus longtemps. Les essais n\'ont pas prouvé que l\'exercice cause tout cet écart : le gain réel est probablement plus petit.</p>' : ''}</section>` : ''}
      <details class="tile pth-fold" data-d="risk"><summary><h2>Risques de maladie</h2></summary><ul class="lon-risk" data-lon-risk></ul><p class="xs muted">Ordre de grandeur sur l'horizon indiqué, selon le scénario choisi.</p></details>
      <details class="tile pth-fold" data-d="dom"><summary><h2>Ce qui compte le plus chez toi</h2></summary><div data-lon-dom></div><p class="xs muted">Années apportées ou retirées par domaine, par rapport à un profil moyen.</p></details>
      <ul class="me-list lon-more"><li><button type="button" class="me-row" data-open="training"><span><b>Entraînement en détail</b><span class="xs muted">Intensité, musculation, VO2max, pouls</span></span>${APP.icon('right')}</button></li>${unk.length ? '' : `<li><button type="button" class="me-row" data-open="essentials"><span><b>Mes réponses essentielles</b><span class="xs muted">Les sept qui comptent le plus</span></span>${APP.icon('right')}</button></li>`}${[['sim', 'Simulateur', 'Essayer tes propres changements'], ['time', 'Dans le temps', 'Évolution, journal et calendrier'], ['health', 'Tous les chiffres', 'Ancien écran complet, bien-être compris'], ['science', 'Science et sources', 'D\'où viennent les chiffres']].map(([h, t, s]) => `<li><a class="me-row" href="#${h}"><span><b>${t}</b><span class="xs muted">${s}</span></span>${APP.icon('right')}</a></li>`).join('')}</ul>
      <p class="disclaimer">Lifespan est un outil d'éducation à la santé, pas un dispositif médical. Parle de ta santé avec un·e professionnel·le.</p></div>`;
    const $ = (s) => view.querySelector(s), memo = {};
    view.querySelectorAll('details[data-d]').forEach((d) => { d.open = !!openD[d.dataset.d]; d.addEventListener('toggle', () => { openD[d.dataset.d] = d.open; if (d.open) fold(d.dataset.d); }); });
    const evOf = (s) => memo[s.id] || (memo[s.id] = s.id === 'now' ? ev : E.evaluate(s.p, { skipOpt: true }));
    const cut = (a) => a.filter((o) => o.x <= 105).map((o) => ({ x: o.x, y: o.y * 100 }));
    function fold(k) {
      const s = S.list.find((x) => x.id === pick), e = evOf(s);
      if (k === 'risk') $('[data-lon-risk]').innerHTML = LS.CAUSES.map((z) => { const o = e.causes[z.id], o0 = ev.causes[z.id]; return `<li><span>${esc(z.label)} <span class="xs muted">${esc(z.horizon)}</span></span><b data-notr>${o.p < 0.1 ? f1(o.p * 100) : f0(o.p * 100)} %</b><div class="meter" aria-hidden="true"><i style="width:${clamp(o.p * 200, 1, 100)}%"></i></div>${s.id !== 'now' && o0.p - o.p >= 0.0005 ? `<span class="xs muted"><span>Aujourd'hui</span> <span data-notr>${o0.p < 0.1 ? f1(o0.p * 100) : f0(o0.p * 100)} %</span></span>` : ''}</li>`; }).join('');
      if (k === 'dom' && !$('[data-lon-dom]').firstChild) { const d = c.dom || (c.dom = E.domainImpact(c.p)), m = Math.max(1, ...d.map((x) => Math.abs(x.years))); $('[data-lon-dom]').innerHTML = d.map((x) => `<div class="dom-row"><span>${esc(x.label)}</span><div class="dom-track"><i class="${x.years >= 0 ? 'pos' : 'neg'}" style="width:${(Math.abs(x.years) / m) * 50}%"></i></div><span class="v" data-notr>${APP.sign(x.years)}</span></div>`).join(''); }
    }
    function show() {
      const s = S.list.find((x) => x.id === pick), e = evOf(s), top = Math.max(100, ...S.list.filter((x) => x.ok).map((x) => x.le)), w = (x) => ((Math.max(0, x) / top) * 100).toFixed(2) + '%', h = Math.max(age, s.hale), old = $('.lon-life');
      view.querySelectorAll('[data-sc]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sc === pick))); view.querySelectorAll('[data-row]').forEach((r) => r.classList.toggle('on', r.dataset.row === pick));
      const big = (t, v, v0) => `<div><span class="small muted">${t}</span><span class="lon-n"><span data-notr>${f1(v)}</span> <small>ans</small></span><span class="lon-up">${s.id !== 'now' && diff(v, v0) ? `<span data-notr>${diff(v, v0)}</span> <span>vs aujourd'hui</span>` : ''}</span></div>`;
      const W = [w(age), w(h - age), w(s.le - h)];
      $('[data-lon-main]').innerHTML = `<div class="lon-big">${big('En bonne santé jusqu\'à', s.hale, now.hale)}${big('Espérance de vie', s.le, now.le)}</div>
        <div class="lon-life" role="img" aria-label="Années vécues, années attendues en bonne santé, années avec limitations">${['a', 'b', 'c'].map((k, i) => `<i class="${k}" style="width:${old ? old.children[i].style.width : W[i]}"></i>`).join('')}</div>
        <div class="lon-key"><span><i style="background:var(--text-2)"></i>Vécu</span><span><i style="background:var(--accent)"></i>En bonne santé</span><span><i style="background:var(--warn)"></i>Avec des limites</span></div>
        <dl class="lon-stats"><div><dt>Âge de risque</dt><dd data-notr>${f1(e.riskAge)}</dd><dd><span>ton âge</span> <span data-notr>${f0(Math.floor(age))}</span></dd></div><div><dt>Risque de décès à 10 ans</dt><dd data-notr>${pct(e.mort10)}</dd><dd><span>moyenne</span> <span data-notr>${pct(E.core(c.p, { scale: 0 }).mort10)}</span></dd></div><div><dt>Fourchette</dt><dd data-notr>${f0(e.leLo)}–${f0(e.leHi)}</dd><dd>${unk.length ? 'espérance de vie, réponses manquantes' : 'espérance de vie'}</dd></div><div><dt>Potentiel exploité</dt><dd data-notr>${f0(clamp(((s.le - age) / Math.max(1, S.list[3].le - age)) * 100, 1, 100))} %</dd><dd>de tous tes leviers</dd></div></dl>
        ${q && q.unsaid && s.id !== 'now' ? '<p class="small">Ton profil dit que tu n\'as jamais fumé. Précise ton tabac : ces chiffres n\'en tiennent pas compte.</p>' : ''}`;
      if (old) requestAnimationFrame(() => requestAnimationFrame(() => { const n = $('.lon-life'); if (n) Array.from(n.children).forEach((x, i) => { x.style.width = W[i]; }); }));
      $('[data-lon-ref]').hidden = s.id === 'now';
      $('[data-lon-name]').textContent = LS.i18n ? LS.i18n.t(s.label) : s.label;
      requestAnimationFrame(() => { const el = $('[data-lon-curve]'); if (!el) return; const ser = [{ label: 'Moyenne', color: 'var(--muted)', dash: true, points: cut(E.survival(c.p, { scale: 0 })) }]; ser.push({ label: s.label, color: 'var(--accent)', points: cut(E.survival(s.p)), area: true }); if (s.id !== 'now') ser.push({ label: 'Aujourd\'hui', color: 'var(--text)', dash: true, points: cut(E.survival(c.p)) });
        C.line(el, { series: ser, xType: 'num', yMin: 0, yMax: 100, yFmt: (v) => f0(v) + ' %', xFmt: (v) => f0(v), xTip: (v) => f0(v) + ' ans', height: 230, noDirect: true, aria: 'Courbes de survie' }); });
      Object.keys(openD).forEach((k) => { if (openD[k]) fold(k); });
    }
    show();
    view.querySelector('.lon').addEventListener('click', (e) => {
      const b = e.target.closest('[data-sc]'), l = e.target.closest('[data-lev]'), hv = e.target.closest('[data-hunt-var]');
      if (b && !b.disabled) { pick = b.dataset.sc; show(); }
      if (hv && APP.pickGoal) APP.pickGoal({ goal: goalForVar(hv.dataset.huntVar) });
      if (l) { const id = l.dataset.lev, st = APP.simState; st.forId = prof.id; st.values = Object.assign({}, prof.values); st.values[id] = E.leverValue(c.p, VAR[id]); if (id === 'smoke') st.values.quit_years = 0; location.hash = '#sim'; }
    });
  }
  LS.longLogic.scenarios = scenarios;
  APP.views.longevity = viewLong;
})();
