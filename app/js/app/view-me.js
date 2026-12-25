/* Lifespan — Moi : personnage, statistiques et tout ce qui est rangé. Voir docs/CONTRATS-CHASSE.md. */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {};
  if (!APP.views) return;
  const esc = (s) => APP.esc(s);
  const link = (href, title, sub) => `<li><a class="me-row" href="${href}"><span><b>${title}</b><span class="xs muted">${sub}</span></span>${APP.icon('right')}</a></li>`;
  const sheet = (kind, tab, title, sub) => `<li><button type="button" class="me-row" data-open="${kind}"${tab ? ` data-tab="${tab}"` : ''}><span><b>${title}</b><span class="xs muted">${sub}</span></span>${APP.icon('right')}</button></li>`;

  function accountCard() {
    const Cl = LS.Cloud, sess = Cl && Cl.session ? Cl.session() : null;
    const isAcct = APP.store && APP.store.mode === 'account' && sess;
    if (isAcct) {
      return `<section class="tile me-acct" aria-labelledby="me-acct-h">
        <div class="tile-head"><h2 id="me-acct-h">Mon compte individuel</h2><span class="chip good" data-sync>Synchronisé</span></div>
        <p class="small muted"><b data-notr>${esc(sess.email)}</b> · données chiffrées de bout en bout</p>
        <div class="row"><button type="button" class="btn sm primary" data-acct-sync>Synchroniser</button><button type="button" class="btn sm" data-open="profiles" data-tab="account">Gérer mon compte</button></div>
      </section>`;
    }
    return `<section class="tile me-acct" aria-labelledby="me-acct-h">
      <div class="tile-head"><h2 id="me-acct-h">Mon compte individuel</h2><span class="chip">Mode local</span></div>
      <p class="small muted">Mode local · tout reste sur cet appareil.</p>
      <div class="row">${Cl && Cl.enabled ? '<button type="button" class="btn sm primary" data-acct-signup>Créer mon compte individuel</button><button type="button" class="btn sm" data-acct-signin>Se connecter</button>' : ''}<button type="button" class="btn sm ghost" data-open="profiles" data-tab="account">Protéger par code</button></div>
    </section>`;
  }

  function viewMe(view, prof) {
    const lvl = APP.levelOf(prof.xp), from = APP.xpFor(lvl), need = APP.xpFor(lvl + 1) - from;
    const streak = APP.streak(prof), badges = Object.keys(prof.badges).length;
    const quick = prof.game && prof.game.quick;
    view.innerHTML = `<div class="me">
      <h1>Moi</h1>
      <section class="tile me-card">
        <div class="me-live"></div>
        <div class="me-head"><span class="me-av" aria-hidden="true" data-notr>${esc((prof.name || '?').charAt(0).toUpperCase())}</span>
          <div><h2 data-notr>${esc(prof.name)}</h2>${APP.rankInfo ? `<span class="small muted">${esc(APP.rankInfo(prof.xp).name)}</span>` : ''}</div></div>
        <div class="meter accent" role="progressbar" aria-label="Progression vers le niveau suivant" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(((prof.xp - from) / need) * 100)}"><i style="width:${((prof.xp - from) / need) * 100}%"></i></div>
        <dl class="me-stats"><div><dt>Niveau</dt><dd data-notr>${lvl}</dd></div><div><dt>XP</dt><dd data-notr>${esc(APP.f0(prof.xp))}</dd></div><div><dt>Série (jours)</dt><dd data-notr>${streak}</dd></div><div><dt>Badges</dt><dd data-notr>${badges}</dd></div></dl>
        <div data-slot="char-sheet"></div>
      </section>
      ${accountCard()}
      ${prof.example ? '<div class="banner"><span><b>Profil exemple.</b> Personnage fictif.</span><button type="button" class="btn sm" data-open="edit">Créer mon profil</button></div>' : ''}
      <ul class="me-list">
        ${quick ? sheet('edit', '', 'Préciser mes habitudes', 'Pour une meilleure estimation') : sheet('edit', '', 'Mes habitudes', 'Modifier mes valeurs')}
        ${sheet('training', '', 'Entraînement en détail', 'Intensité, musculation, VO2max, pouls')}
        ${APP.coach ? '<li><button type="button" class="me-row" data-coach-open><span><b>Coach</b><span class="xs muted">Objectifs, bilan, question, réglage de l’IA</span></span>' + APP.icon('right') + '</button></li>' : ''}
        ${link('#widget', 'Mon widget', 'Mini-widget interactif et écran d\'accueil')}
        ${link('#quests', 'Quêtes', 'Mes quêtes et mon check-in')}
        ${sheet('profiles', 'menu', 'Réglages', 'Affichage, rappels, compte, IA, données')}
        ${sheet('privacy', '', 'Confidentialité et mentions', 'Données, chiffrement et transparence')}
      </ul></div>`;
    const co = view.querySelector('[data-coach-open]'); if (co) co.addEventListener('click', () => APP.coach.open());
    const su = view.querySelector('[data-acct-signup]'); if (su && APP.authScreen) su.addEventListener('click', () => APP.authScreen('signup', { migrate: true }));
    const si = view.querySelector('[data-acct-signin]'); if (si && APP.authScreen) si.addEventListener('click', () => APP.authScreen('signin', { fromLocal: true }));
    const sy = view.querySelector('[data-acct-sync]'); if (sy && LS.Cloud) sy.addEventListener('click', () => {
      sy.disabled = true;
      Promise.resolve(LS.Cloud.flush()).then(() => LS.Cloud.pullIfNewer()).then((data) => {
        if (data) { APP.store.load(data); APP.invalidate(); APP.simState.forId = null; APP.render(); }
        if (APP.updateSyncBadge) APP.updateSyncBadge();
        APP.toast('Synchronisé');
      }).catch(() => APP.toast('Hors ligne : synchronisation reportée')).finally(() => { sy.disabled = false; });
    });
    if (APP.updateSyncBadge) APP.updateSyncBadge();
    if (APP.heroPortrait) APP.heroPortrait(view.querySelector('.me-live'));
  }
  APP.views.me = viewMe;
})();
