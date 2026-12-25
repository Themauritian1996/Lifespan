/* Lifespan — Mini-widget interactif (#widget) et guide d'installation sur l'écran d'accueil. */
(function () {
  const LS = window.LS = window.LS || {}, APP = LS.app = LS.app || {};
  if (!APP.views) return;
  const esc = (s) => APP.esc(s);
  const T = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);
  const safe = (fn, d) => { try { const v = fn(); return v == null ? d : v; } catch (e) { console.error('widget', e); return d; } };
  const SIZE_KEY = 'ls_widget_size';

  const getSize = () => {
    try { return localStorage.getItem(SIZE_KEY) === 'compact' ? 'compact' : 'full'; } catch (e) { return 'full'; }
  };
  const setSize = (v) => {
    try { localStorage.setItem(SIZE_KEY, v === 'compact' ? 'compact' : 'full'); } catch (e) { /* stockage indisponible */ }
  };
  const gradeOf = (it) => (LS.todayLogic && LS.todayLogic.gradeOf ? LS.todayLogic.gradeOf(it) : it && it.done ? 3 : 0);
  const nextGrade = (cur, asked) => (LS.todayLogic && LS.todayLogic.nextGrade ? LS.todayLogic.nextGrade(cur, asked) : cur === asked ? 0 : asked);
  const pctOf = (b) => (LS.todayLogic && LS.todayLogic.pctOf ? LS.todayLogic.pctOf(b) : b && b.max > 0 ? Math.max(0, Math.min(1, (+b.hp || 0) / b.max)) : 0);

  function read(prof) {
    const hunting = safe(() => LS.Quest && LS.Quest.isActive(prof), false) && !!APP.quest;
    const resting = safe(() => LS.Adventure && LS.Adventure.isResting(prof), false);
    const b = hunting ? safe(() => APP.quest.battle(), null) : null;
    const t = APP.quest && APP.quest.today ? safe(() => APP.quest.today(), null) : { main: [], more: [] };
    const mode = LS.todayLogic ? LS.todayLogic.modeOf(b, resting, hunting) : hunting ? (resting ? 'rest' : b && (b.won || b.settled) ? 'won' : 'fight') : 'none';
    const main = mode === 'none' ? [] : ((t && t.main) || []).slice(0, 3);
    const streak = safe(() => APP.streak(prof), 0);
    const lvl = safe(() => APP.levelOf(prof.xp), 1);
    return { mode, b, main, streak, lvl, resting };
  }

  function goalRowHtml(it, compact) {
    const g = gradeOf(it), canMini = !compact && !!(APP.coach && APP.coach.shrink);
    return `<li class="wdg-goal" data-key="${esc(it.key)}" data-grade="${g}">
      <div class="wdg-ghead"><span class="wdg-gname">${esc(T(it.label))}</span>${it.weak ? `<span class="wdg-weak">${esc(T('Point faible'))}</span>` : ''}</div>
      <div class="wdg-gacts">
        <button type="button" class="wdg-b main" data-wg="3" aria-pressed="${g === 3}">${esc(T('Fait'))}</button>
        <button type="button" class="wdg-b" data-wg="1" aria-pressed="${g === 1 || g === 2}">${esc(T('Un peu'))}</button>
        ${canMini ? `<button type="button" class="wdg-b mini" data-wmini="${esc(it.key)}" aria-expanded="false">${esc(T('2 min'))}</button>` : ''}
      </div>
      ${canMini ? '<div class="wdg-mini-box" hidden></div>' : ''}
    </li>`;
  }

  function viewWidget(view, prof) {
    if (!prof) return;
    const size = getSize(), compact = size === 'compact', st = read(prof), b = st.b;
    const name = st.mode === 'none' ? T('Choisis ton but') : st.mode === 'rest' ? T('Jour de repos') : (b && b.name) ? T(b.name) : T('Combat du jour');
    const hpPct = Math.round(pctOf(b) * 100);
    const hpLine = st.mode === 'fight' && b ? `${b.hp} / ${b.max} ${T('PV')}` : st.mode === 'won' ? T('Il dort, apaisé. Bravo.') : st.mode === 'rest' ? T('Rien ne presse. Ta série est protégée.') : '';
    const portrait = APP.monPortrait ? APP.monPortrait(b ? b.mon : null) : '';

    view.innerHTML = `<div class="wdg">
      <div class="wdg-top">
        <div><h1>Mon widget</h1><p class="small muted">Coche tes gestes du jour en un toucher, comme sur l'écran d'accueil.</p></div>
        <div class="seg wdg-size" role="group" aria-label="Taille du widget">
          <button type="button" data-wsize="compact" aria-pressed="${compact}">Compact (4×2)</button>
          <button type="button" data-wsize="full" aria-pressed="${!compact}">Complet (4×3)</button>
        </div>
      </div>

      <section class="wdg-card${compact ? ' compact' : ''}" aria-label="Aperçu interactif du widget">
        <div class="wdg-head">
          <div class="wdg-mon">${portrait}</div>
          <div class="wdg-meta">
            <div class="wdg-title-row"><h2 data-notr>${esc(name)}</h2></div>
            <div class="wdg-chips">
              ${st.streak > 0 ? `<span class="wdg-chip wdg-streak" data-notr>🔥 ${st.streak} ${esc(T('j'))}</span>` : ''}
              <span class="wdg-chip" data-notr>${esc(T('Niv.'))} ${st.lvl}</span>
              ${st.resting ? `<span class="wdg-chip wdg-rest">${esc(T('Mode repos'))}</span>` : ''}
            </div>
            ${st.mode === 'fight' && b ? `<div class="wdg-hp"><div class="meter accent" role="progressbar" aria-label="Vie du monstre" aria-valuemin="0" aria-valuemax="${b.max}" aria-valuenow="${b.hp}"><i style="width:${hpPct}%"></i></div><span data-notr>${esc(hpLine)}</span></div>` : hpLine ? `<p class="xs muted wdg-sub">${esc(hpLine)}</p>` : ''}
          </div>
        </div>

        ${st.mode === 'none'
          ? `<div class="wdg-empty"><p class="small muted">Aucun but actif pour le moment.</p><button type="button" class="btn primary" data-wgoal>Choisir mon but</button></div>`
          : st.main.length
            ? `<ul class="wdg-goals">${st.main.map((it) => goalRowHtml(it, compact)).join('')}</ul>`
            : `<p class="small muted wdg-empty">Tout est calme aujourd'hui.</p>`}
      </section>

      <section class="tile wdg-guide" aria-labelledby="wdg-guide-h">
        <h2 id="wdg-guide-h">Installer sur ton écran d'accueil</h2>
        <ul class="wdg-steps">
          <li><b>Android (application)</b><span class="small muted">Appui long sur l'écran d'accueil → Widgets → Lifespan (4×2 ou 4×3).</span></li>
          <li><b>Android / Chrome (web)</b><span class="small muted">Menu ⋮ → Ajouter à l'écran d'accueil, puis appui long sur l'icône pour ouvrir « Widget du jour ».</span></li>
          <li><b>iPhone / Safari</b><span class="small muted">Bouton Partager → Sur l'écran d'accueil pour un accès direct en un toucher.</span></li>
        </ul>
      </section>

      <div class="wdg-foot"><a class="btn primary" href="#now">Ouvrir Aujourd'hui</a></div>
    </div>`;

    bind(view);
  }

  function refresh() {
    const v = document.getElementById('view'), p = APP.active && APP.active();
    if (v && p && v.querySelector(':scope > .wdg')) viewWidget(v, p);
  }

  function bind(view) {
    if (view._wdg) return;
    view._wdg = true;
    view.addEventListener('click', (e) => {
      if (!view.querySelector(':scope > .wdg')) return;
      const sz = e.target.closest('[data-wsize]');
      if (sz) { setSize(sz.dataset.wsize); refresh(); return; }
      const wg = e.target.closest('[data-wgoal]');
      if (wg && APP.pickGoal) { APP.pickGoal(); return; }
      const mdo = e.target.closest('[data-wmini-do]');
      if (mdo) {
        const li = mdo.closest('.wdg-goal'), prof = APP.active();
        if (li && prof && APP.quest && APP.quest.mark) {
          const g = nextGrade(+li.dataset.grade || 0, 1);
          safe(() => APP.quest.mark(mdo.dataset.wminiDo, g, mdo, { exact: true }));
          refresh();
        }
        return;
      }
      const wm = e.target.closest('[data-wmini]');
      if (wm) {
        const li = wm.closest('.wdg-goal'), box = li && li.querySelector('.wdg-mini-box'), prof = APP.active();
        if (!box || !prof || !APP.coach || !APP.coach.shrink) return;
        const isOpen = wm.getAttribute('aria-expanded') === 'true';
        if (isOpen) { wm.setAttribute('aria-expanded', 'false'); box.hidden = true; return; }
        wm.setAttribute('aria-expanded', 'true'); box.hidden = false; box.innerHTML = `<p class="xs muted">${esc(T('Préparation…'))}</p>`;
        const key = wm.dataset.wmini, it = (APP.todayItems(prof) || []).find((x) => x.key === key) || { key, label: li.querySelector('.wdg-gname') ? li.querySelector('.wdg-gname').textContent : '' };
        Promise.resolve(safe(() => APP.coach.shrink(prof, it), null)).then((r) => {
          if (!box.isConnected || box.hidden || wm.getAttribute('aria-expanded') !== 'true') return;
          const title = r && r.title ? r.title : T('Deux minutes suffisent pour garder l’habitude.');
          box.innerHTML = `<p class="small"><b>${esc(title)}</b></p><button type="button" class="btn sm primary" data-wmini-do="${esc(key)}">${esc(T('Fait (2 min)'))}</button>`;
        });
        return;
      }
      const wb = e.target.closest('[data-wg]');
      if (wb) {
        const li = wb.closest('.wdg-goal'), prof = APP.active();
        if (!li || !prof || !APP.quest || !APP.quest.mark) return;
        const g = nextGrade(+li.dataset.grade || 0, +wb.dataset.wg);
        if (g > 0 && !APP.reducedMotion() && LS.Motion && LS.Motion.xpFloat) LS.Motion.xpFloat(wb, g === 3 ? '+XP' : '+1');
        safe(() => APP.quest.mark(li.dataset.key, g, wb, { exact: true }));
        refresh();
      }
    });
  }

  ['hunt', 'habit-done', 'quest-done', 'adv'].forEach((ev) => { if (APP.on) APP.on(ev, refresh); });
  APP.views.widget = viewWidget;
})();
