/* Lifespan — Mon chemin : but, projection, monstres, badges, plus de jeu. Voir docs/CONTRATS-CHASSE.md. */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {};
  if (!APP.views) return;
  const esc = (s) => APP.esc(s);
  const T = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);
  const open = {}; // replis ouverts, tant que l'app reste ouverte

  const huntOf = (prof) => (prof.game && prof.game.hunt && prof.game.hunt.goal ? prof.game.hunt : null);
  function projectionOf(prof) {
    let p = null;
    if (huntOf(prof) && APP.quest && APP.quest.projection) { try { p = APP.quest.projection(); } catch (e) { console.error('projection', e); } }
    if (p && p.le && p.hale) return p;
    const c = APP.ctxFor(prof), now = APP.E.core(c.p);
    return { le: { now: now.leTotal }, hale: { now: now.haleTotal }, days: 0, enough: false, none: true };
  }
  // Barres depuis zéro : les écarts restent à leur vraie taille.
  function chart(title, v, max) {
    const rows = [['now', 'Aujourd\'hui', v.now], ['pace', 'À ton rythme', v.pace], ['kept', 'Plan tenu', v.kept]];
    return `<div class="pc-group"><h3>${esc(title)}</h3>${rows.map(([k, l, x]) => {
      if (k !== 'now' && x == null) return k === 'pace' && v.kept != null ? `<div class="pc-row pc-${k}"><span>${l}</span><span class="pc-bar"></span><span class="pc-val muted">bientôt</span></div>` : '';
      const d = x - v.now;
      return `<div class="pc-row pc-${k}"><span>${l}</span><span class="pc-bar" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, (x / max) * 100)).toFixed(1)}%"></i></span><span class="pc-val"><b data-notr>${esc(APP.f1(x))}</b> <span>ans</span>${k !== 'now' && d >= 0.05 ? ` <em data-notr>+${esc(APP.f1(d))}</em>` : ''}</span></div>`;
    }).join('')}</div>`;
  }
  function projectionHTML(prof) {
    const p = projectionOf(prof);
    const shown = (v) => {
      const gain = v.kept != null && v.kept >= v.now;
      return { now: v.now, kept: gain ? v.kept : null, pace: gain && p.enough && v.pace != null && v.pace >= v.now && v.pace <= v.kept ? v.pace : null };
    };
    const hale = shown(p.hale), le = shown(p.le), max = Math.max(1, le.kept || le.now);
    const flat = !p.none && (le.kept == null || le.kept - le.now < 0.05) && (hale.kept == null || hale.kept - hale.now < 0.05);
    let msg = '';
    if (p.none) msg = 'Choisis un but pour voir ce qu\'un plan tenu pourrait changer.';
    else if (p.unsaid) msg = 'Ton profil dit que tu n\'as jamais fumé. Précise ton tabac : ces chiffres n\'en tiennent pas compte.';
    else if (flat && p.quit && p.quit.hale >= 0.05) msg = 'Réduire sans arrêter change peu le risque dans ce modèle ; c\'est un bon premier pas vers l\'arrêt.';
    else if (flat) msg = 'Le modèle ne chiffre pas de gain pour ce but. Les gestes comptent quand même.';
    else if (!p.enough) msg = 'Pas encore assez de données pour estimer « à ton rythme » : il faut 5 jours avec des gestes.';
    return `<section class="tile pth-proj" aria-labelledby="pth-proj-h"><div class="tile-head"><h2 id="pth-proj-h">Projection</h2><span class="chip">estimation</span></div>
      ${chart('Années en bonne santé', hale, max)}${chart('Espérance de vie', le, max)}
      ${!p.none && !p.enough ? `<p class="xs muted"><span>Jours avec des gestes</span> : <b data-notr>${Math.min(5, p.days || 0)} / 5</b></p>` : ''}
      ${msg ? `<p class="small muted">${msg}</p>` : ''}
      ${p.quit && p.quit.hale >= 0.05 ? `<p class="small"><span>Avec un arrêt complet du tabac, années en bonne santé (estimation) :</span> <b data-notr>+${esc(APP.f1(p.quit.hale))}</b></p>` : ''}
      ${!p.none && !flat ? '<p class="xs muted">Ces gains supposent que tu gardes ces habitudes dans la durée, bien après la fin du plan.</p>' : ''}
      ${prof.game && prof.game.quick ? '<p class="small">Tes habitudes ne sont pas encore précisées : ces chiffres partent de valeurs moyennes, pas des tiennes.</p>' : ''}
      ${p.unsaid ? '<button type="button" class="btn" data-open="edit">Préciser mes habitudes</button>' : ''}
      <p class="xs muted">Une estimation statistique à partir de moyennes de population, pas une prédiction pour toi.</p><a class="btn" style="align-self:flex-start;min-height:44px" href="#longevity">Voir ma longévité</a></section>`;
  }
  function goalHTML(prof) {
    const h = huntOf(prof);
    if (!h) return `<section class="tile pth-goal"><h2>Ton but</h2><p class="small muted">Un but, trois petits gestes par jour, et un monstre à apaiser.</p><button type="button" class="btn primary" data-pick>Choisis ton but</button></section>`;
    const g = APP.goalList().find((x) => x.id === h.goal);
    const plan = prof.game.plan && APP.openPlan;
    return `<section class="tile pth-goal"><div class="tile-head"><h2>${esc(T(g ? g.title : h.goal))}</h2><span class="chip">${esc(h.weeks)} semaines</span></div>
      <div class="pth-actions">${plan ? '<button type="button" class="btn" data-plan>Voir mon plan</button>' : ''}
      <button type="button" class="btn" data-pick="${esc(h.goal)}">Ajuster</button>
      ${APP.coach ? '<button type="button" class="btn" data-coach-week>Bilan avec le coach</button>' : ''}
      <button type="button" class="btn ghost" data-pick>Changer de but</button></div></section>`;
  }
  function galleryHTML(prof) {
    const h = huntOf(prof), beaten = (h && h.beaten) || {}, cur = h && h.cur && h.cur.mon;
    const all = APP.monsterList();
    const n = all.filter((m) => beaten[m.id]).length;
    return `<section class="tile pth-mons" aria-labelledby="pth-mons-h"><div class="tile-head"><h2 id="pth-mons-h">Monstres</h2><span class="label" data-notr>${n} / ${all.length}</span></div>
      <ul class="pth-grid">${all.map((m) => {
        const state = cur === m.id ? 'cur' : beaten[m.id] ? 'done' : 'next';
        const label = state === 'cur' ? 'En cours' : state === 'done' ? 'Apaisé' : 'À venir';
        return `<li class="pth-mon pth-${state}">${APP.monPortrait(m.id, state === 'next')}<span class="pth-name">${esc(T(m.name))}</span><span class="pth-state">${label}</span></li>`;
      }).join('')}</ul></section>`;
  }
  function badgesHTML(prof) {
    const list = APP.BADGES || [], got = list.filter((b) => prof.badges[b.id]).length;
    return `<details class="tile pth-fold" data-fold-k="badges" ${open.badges ? 'open' : ''}><summary><h2>Badges</h2><span class="label" data-notr>${got} / ${list.length}</span></summary>
      <ul class="pth-badges">${list.map((b) => `<li class="${prof.badges[b.id] ? 'got' : ''}"><button type="button" data-badge="${esc(b.id)}">${APP.medal ? APP.medal(b.id, !!prof.badges[b.id]) : ''}<span>${esc(T(b.name))}</span>${prof.badges[b.id] ? '<span class="sr-only">Obtenu</span>' : '<span class="sr-only">À débloquer</span>'}</button></li>`).join('')}</ul></details>`;
  }
  function viewPath(view, prof) {
    view.innerHTML = `<div class="pth">
      <h1>Mon chemin</h1>
      ${goalHTML(prof)}
      ${projectionHTML(prof)}
      ${prof.game && prof.game.quick && !(huntOf(prof) && huntOf(prof).goal === 'smoke') ? '<div class="pth-quick"><p class="small">Précise tes habitudes pour une meilleure estimation.</p><button type="button" class="btn" data-open="edit">Préciser mes habitudes</button></div>' : ''}
      ${galleryHTML(prof)}
      ${badgesHTML(prof)}
      <details class="tile pth-fold" data-fold-k="more" ${open.more ? 'open' : ''}><summary><h2>Plus de jeu</h2><span class="label">Aventure, récits, expédition</span></summary>
        <div class="pth-more"><div data-slot="adventure"></div><div data-slot="camp"></div><div data-slot="spirits"></div></div></details>
    </div>`;
    view.querySelectorAll('[data-fold-k]').forEach((d) => d.addEventListener('toggle', () => { open[d.dataset.foldK] = d.open; }));
    view.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => APP.pickGoal({ goal: b.dataset.pick || null })));
    const cw = view.querySelector('[data-coach-week]'); if (cw) cw.addEventListener('click', () => APP.coach.open({ tab: 'week' }));
    const pl = view.querySelector('[data-plan]');
    if (pl) pl.addEventListener('click', () => APP.openPlan(prof));
  }
  APP.views.path = viewPath;
  const again = () => { if (APP.currentRoute() === 'path' && APP.active()) APP.render(); };
  if (APP.on) { APP.on('hunt', again); APP.on('plan', again); }
})();
