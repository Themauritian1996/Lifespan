/* Lifespan — feuilles : réglages, profils, export/import, édition du profil. Partie de LS.app (MASTER.md §8). */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {};
  const { C, E, LOC, VAR, VARS, Vault, esc, simState, store } = APP;
  const $ = (...a) => APP.$(...a);
  const $$ = (...a) => APP.$$(...a);
  const active = (...a) => APP.active(...a);
  const applySettings = (...a) => APP.applySettings(...a);
  const authScreen = (...a) => APP.authScreen(...a);
  const award = (...a) => APP.award(...a);
  const ctlHTML = (...a) => APP.ctlHTML(...a);
  const ctxFor = (...a) => APP.ctxFor(...a);
  const downloadFile = (...a) => APP.downloadFile(...a);
  const fmtVal = (...a) => APP.fmtVal(...a);
  const fromUi = (...a) => APP.fromUi(...a);
  const hIn = (...a) => APP.hIn(...a);
  const icon = (...a) => APP.icon(...a);
  const icsText = (...a) => APP.icsText(...a);
  const invalidate = (...a) => APP.invalidate(...a);
  const lastCtx = (...a) => APP.lastCtx(...a);
  const isNative = (...a) => APP.isNative(...a);
  const levelOf = (...a) => APP.levelOf(...a);
  const nativeLN = (...a) => APP.nativeLN(...a);
  const reminderItems = (...a) => APP.reminderItems(...a);
  const render = (...a) => APP.render(...a);
  const start = (...a) => APP.start(...a);
  const syncReminders = (...a) => APP.syncReminders(...a);
  const toast = (...a) => APP.toast(...a);
  const todayKey = (...a) => APP.todayKey(...a);
  const uid = (...a) => APP.uid(...a);

  /* =========================================================
     FEUILLES : profils, édition, réglages, export
     ========================================================= */
  // Feuille modale : focus piégé dedans, Échap pour fermer, reste de la page inerte, focus rendu à l'élément d'origine.
  let opener = null;
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  function removeSheet() {
    const s = $('#sheet'); if (s) s.remove();
    document.removeEventListener('keydown', escClose);
    const app = document.getElementById('app'); if (app) { app.inert = false; app.removeAttribute('aria-hidden'); }
  }
  function closeSheet() {
    const had = !!$('#sheet');
    removeSheet();
    const o = opener; opener = null;
    if (had && o && o.isConnected && typeof o.focus === 'function') o.focus({ preventScroll: true });
  }
  function escClose(e) {
    const back = $('#sheet'); if (!back) return;
    if (e.key === 'Escape') { e.preventDefault(); closeSheet(); return; }
    if (e.key !== 'Tab') return;
    const items = Array.from(back.querySelectorAll(FOCUSABLE)).filter((el) => !el.hidden && el.offsetParent !== null);
    if (!items.length) { e.preventDefault(); return; }
    const first = items[0], last = items[items.length - 1], cur = document.activeElement;
    if (!back.contains(cur)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && cur === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && cur === last) { e.preventDefault(); first.focus(); }
  }
  function sheet(title, body) {
    // Une feuille redessinée garde l'élément d'origine ; sinon on retient celui qui a le focus
    if (!$('#sheet')) opener = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
    removeSheet();
    const back = document.createElement('div');
    back.id = 'sheet'; back.className = 'sheet-back';
    back.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title"><div class="sheet-head"><h2 id="sheet-title">${esc(title)}</h2><button class="icon-btn" type="button" data-close aria-label="Fermer">${icon('close')}</button></div><div class="sheet-body">${body}</div></div>`;
    document.body.appendChild(back);
    const app = document.getElementById('app'); if (app) { app.inert = true; app.setAttribute('aria-hidden', 'true'); }
    back.addEventListener('click', (e) => { if (e.target === back || e.target.closest('[data-close]')) closeSheet(); });
    document.addEventListener('keydown', escClose);
    const f = back.querySelector('input:not([type="hidden"]):not([hidden]), button:not([data-close])'); if (f) f.focus({ preventScroll: true });
    return back;
  }
  function openSheet(kind, ds) {
    if (kind === 'profiles') return sheetProfiles(ds);
    if (kind === 'edit') return sheetEdit(ds && ds.new ? null : active());
  }
  const SET_TABS = [['profiles', 'Profils'], ['account', 'Compte'], ['prefs', 'Préférences'], ['univ', 'Univers'], ['rem', 'Rappels'], ['ia', 'IA'], ['data', 'Données']];
  let setTab = 'profiles';
  function sheetProfiles(ds) {
    if (ds && ds.tab) setTab = ds.tab === 'sec' ? 'data' : ds.tab;
    const d = store.data, s = d.settings, R = s.reminders, P = LS.Prefs.get(), Cl = LS.Cloud, sess = Cl.session();
    const tabs = `<div class="seg set-tabs" role="group" aria-label="Rubriques des réglages">${SET_TABS.map(([k, l]) => `<button type="button" data-settab="${k}" aria-pressed="${setTab === k}">${l}</button>`).join('')}</div>`;
    let body = '';
    if (setTab === 'profiles') {
      const list = Object.values(d.profiles).map((p) => {
        const age = Math.floor(E.ageAt(p.birth, new Date()));
        return `<div class="profile-item ${p.id === d.activeId ? 'active' : ''}"><span class="avatar-dot">${esc((p.name || '?').charAt(0).toUpperCase())}</span><div class="grow"><div>${esc(p.name)} ${p.example ? '<span class="chip">Exemple</span>' : ''}</div><div class="xs muted">${p.sex === 'F' ? 'Femme' : 'Homme'} · ${age} ans · niveau ${levelOf(p.xp)}</div></div>
          ${p.id === d.activeId ? '<span class="chip accent">Actif</span>' : `<button class="btn sm" type="button" data-use="${esc(p.id)}" aria-label="Ouvrir ${esc(p.name)}">Ouvrir</button>`}
          <button class="icon-btn" type="button" data-del="${esc(p.id)}" aria-label="Supprimer ${esc(p.name)}">${icon('close')}</button></div><div data-confirm="${esc(p.id)}"></div>`;
      }).join('');
      body = `<div class="profile-list">${list || '<p class="small muted">Aucun profil pour le moment.</p>'}</div>
        <div class="row" style="margin-top:12px"><button class="btn primary sm" type="button" data-new-profile>${icon('plus')} Nouveau profil</button>${active() ? '<button class="btn sm" type="button" data-edit-active>Modifier le profil actif</button>' : ''}</div>
        <p class="xs muted" style="margin-top:8px">Plusieurs profils possibles sur un même compte ou appareil : pratique pour une famille ou un·e soignant·e. Tu peux supprimer le profil exemple à tout moment.</p>`;
    } else if (setTab === 'account') {
      if (store.mode === 'account' && sess) {
        const st = Cl.status();
        const stTxt = st.state === 'synced' ? 'Synchronisé' + (st.at ? ' · ' + new Date(st.at).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' }) : '') : st.state === 'saving' ? 'Synchronisation…' : st.state === 'offline' ? 'Hors ligne : les changements seront envoyés au retour du réseau' : 'Connecté';
        body = `<div class="notice"><div class="stack" style="gap:4px"><span class="label">Connecté·e</span><b style="font-weight:500">${esc(sess.email)}</b><span class="xs muted">${esc(stTxt)}</span></div></div>
          <p class="small muted" style="margin-top:10px">Tes données sont chiffrées sur ton appareil avant d'être envoyées. Le serveur ne stocke qu'un bloc illisible : ni nous ni personne d'autre ne peut lire ton profil.</p>
          <div class="set-row"><label class="row" for="a-keep"><span class="toggle"><input type="checkbox" id="a-keep" ${sess.keep ? 'checked' : ''}><span></span></span>Rester connecté·e sur cet appareil</label><span class="xs muted">Décoché : mot de passe demandé à chaque ouverture</span></div>
          <div class="row" style="margin-top:10px"><button class="btn sm" type="button" data-signout>Se déconnecter</button><button class="btn sm" type="button" data-chpw>Changer le mot de passe</button><button class="btn sm danger" type="button" data-delacct>Supprimer mon compte</button></div>
          <div data-acct-io></div>`;
      } else {
        body = `<p class="small muted">Tu utilises Lifespan <b style="color:var(--text);font-weight:500">sans compte</b> : tes données restent uniquement sur cet appareil.</p>
          ${Cl.enabled ? `<p class="small muted">Crée un compte (e-mail + mot de passe, gratuit) pour retrouver tes données sur tous tes appareils. Tes profils actuels seront transférés et chiffrés de bout en bout.</p>
            <div class="row"><button class="btn primary sm" type="button" data-go-signup>Créer un compte</button><button class="btn sm" type="button" data-go-signin>Se connecter</button></div>`
            : `<div class="notice">Les comptes en ligne ne sont pas encore activés sur cette version.</div>`}
          <hr class="hr" style="margin:16px 0">
          <span class="label">Verrouillage de l'appareil</span>
          ${Vault.ok ? (store.key
            ? `<div class="notice" style="margin-top:8px">Coffre activé : données chiffrées (AES-256), code demandé à chaque ouverture.</div><div class="row" style="margin-top:8px"><button class="btn sm" type="button" data-lock-now>Verrouiller maintenant</button><button class="btn sm" type="button" data-code-change>Changer le code</button><button class="btn sm danger" type="button" data-code-off>Désactiver le code</button></div>`
            : `<p class="small muted" style="margin-top:6px">Protège tes données par un code : elles seront chiffrées sur l'appareil. Garde ce code en lieu sûr, il ne peut pas être récupéré.</p><button class="btn sm" type="button" data-code-on>Protéger par un code</button>`)
            : '<p class="small muted">Le chiffrement nécessite une adresse sécurisée (https).</p>'}
          <div data-code-io></div>`;
      }
    } else if (setTab === 'prefs') {
      const seg = (name, cur, opts) => `<div class="seg" role="group" data-pref="${name}">${opts.map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${String(cur) === String(k)}">${l}</button>`).join('')}</div>`;
      body = `<div class="stack">
        <span class="label">Langue</span>${seg('lang', P.lang, [['fr', 'Français'], ['en', 'English']])}
        <span class="label" style="margin-top:8px">Thème</span>${seg('theme', P.theme, [['system', 'Système'], ['dark', 'Sombre'], ['light', 'Clair']])}
        <span class="label" style="margin-top:8px">Couleur d'accent</span>
        <div class="swatches" role="group" aria-label="Couleur d'accent">${[['signal', '#ff3b30', 'Rouge signal'], ['amber', '#ffb020', 'Ambre'], ['mint', '#3ddc97', 'Menthe'], ['ice', '#6cc5ff', 'Glace'], ['mono', '#f3f3f0', 'Blanc']].map(([k, c, l]) => `<button type="button" data-acc="${k}" aria-pressed="${P.accent === k}" style="background:${c}" aria-label="${l}" title="${l}"></button>`).join('')}</div>
        <span class="label" style="margin-top:8px">Taille du texte</span>${seg('zoom', P.zoom, [[0.92, 'Compacte'], [1, 'Normale'], [1.1, 'Grande'], [1.22, 'Très grande']])}
        <span class="label" style="margin-top:8px">Animations</span>${seg('motion', P.motion, [['auto', 'Activées'], ['reduce', 'Réduites']])}
        <span class="label" style="margin-top:8px">Sons et vibrations</span>${seg('sound', P.sound || 'off', [['off', 'Désactivés'], ['on', 'Activés']])}
        <span class="label" style="margin-top:8px">Poids</span>${seg('wUnit', P.wUnit, [['kg', 'Kilogrammes (kg)'], ['lb', 'Livres (lb)']])}
        <span class="label" style="margin-top:8px">Taille</span>${seg('hUnit', P.hUnit, [['cm', 'Centimètres'], ['in', 'Pouces']])}
        <span class="label" style="margin-top:8px">Analyses sanguines</span>${seg('lab', P.lab, [['gl', 'g/L (France)'], ['mmol', 'mmol/L (Canada, international)']])}
      </div>
      <hr class="hr" style="margin:18px 0">
      <div class="stack small muted"><span class="label">À propos</span><span>Lifespan 3.0 · outil d'éducation à la santé, pas un dispositif médical.</span><span>Code source ouvert : <a href="https://github.com/Themauritian1996/Lifespan" target="_blank" rel="noopener">github.com/Themauritian1996/Lifespan</a></span></div>`;
    } else if (setTab === 'univ') {
      body = '<div data-univ-panel></div>'; // rempli par APP.universePanel (univers.js, T6)
    } else if (setTab === 'ia') {
      body = '<div data-ai-panel></div>'; // rempli par APP.aiPanel (ai-ui.js)
    } else if (setTab === 'rem') {
      const notifState = isNative() ? 'app' : !('Notification' in window) ? 'none' : Notification.permission;
      body = `<div class="set-row"><label class="row" for="r-ci"><span class="toggle"><input type="checkbox" id="r-ci" ${R.checkin.on ? 'checked' : ''}><span></span></span>Rappel du check-in quotidien</label><input type="time" id="r-ci-time" value="${esc(R.checkin.time)}" aria-label="Heure du rappel"></div>
        <p class="xs muted">Chaque quête peut aussi avoir son propre rappel (bouton réglages de la quête).</p>
        ${notifState === 'app' ? '<div class="notice">Application Android : les rappels arrivent comme des notifications du téléphone, même app fermée.</div>'
          : notifState === 'none' ? '<div class="notice warn">Ce navigateur ne gère pas les notifications. Utilise l\'ajout à l\'agenda ci-dessous.</div>'
          : `<div class="notice ${notifState === 'denied' ? 'warn' : ''}"><div class="stack" style="gap:6px"><span>${notifState === 'granted' ? 'Notifications autorisées.' : notifState === 'denied' ? 'Notifications bloquées : réautorise-les dans les réglages du navigateur.' : 'Autorise les notifications pour recevoir les rappels.'} Sur le site, un rappel s'affiche quand Lifespan est ouvert ou installé sur l'écran d'accueil. Pour un rappel garanti même téléphone verrouillé, ajoute-les à ton agenda ou utilise l'app Android.</span>${notifState === 'default' ? '<button class="btn sm primary" type="button" data-notif style="align-self:flex-start">Autoriser les notifications</button>' : ''}</div></div>`}
        <div class="row" style="margin-top:10px"><button class="btn sm" type="button" data-ics>Ajouter mes rappels à mon agenda (.ics)</button><button class="btn sm ghost" type="button" data-test-notif>Tester une notification</button></div>
        <div data-rem-io></div>`;
    } else if (setTab === 'data') {
      const lastB = s.lastBackup ? new Date(s.lastBackup).toLocaleDateString(LOC, { day: 'numeric', month: 'long', year: 'numeric' }) : 'jamais';
      body = `<div class="set-row"><div><div>Sauvegarde</div><div class="xs muted">Dernière : ${esc(lastB)}. ${store.mode === 'account' ? 'Avec un compte, tes données sont déjà sauvegardées en ligne (chiffrées) ; un fichier reste utile comme copie de secours.' : 'Une sauvegarde permet de changer de téléphone sans rien perdre.'}</div></div></div>
        <div class="row"><button class="btn sm primary" type="button" data-export>Exporter une sauvegarde</button><button class="btn sm" type="button" data-imp-file>Importer un fichier</button><input type="file" id="imp-file" accept="application/json,.json,.lifespan" hidden aria-label="Fichier de sauvegarde"><button class="btn sm ghost" type="button" data-paste>Coller une sauvegarde</button></div>
        <div data-io></div>
        <hr class="hr" style="margin:18px 0">
        <span class="label">Remise à zéro</span>
        <div class="row" style="margin-top:8px"><button class="btn sm" type="button" data-reset-prog>Réinitialiser ma progression</button><button class="btn sm danger" type="button" data-wipe>Effacer toutes les données</button></div>
        <p class="xs muted">« Réinitialiser » remet à zéro XP, badges, quêtes et check-ins du profil actif, sans toucher à tes valeurs de santé. « Effacer » supprime tous les profils ${store.mode === 'account' ? 'de ton compte' : 'de cet appareil'}.</p>
        <div data-wipe-io></div>`;
    }
    const back = sheet('Profil et réglages', tabs + `<div class="set-body" style="margin-top:14px">${body}</div>`);
    const again = () => { const y = back.querySelector('.sheet').scrollTop; sheetProfiles(); const sh = $('#sheet .sheet'); if (sh) sh.scrollTop = y; };
    const up = back.querySelector('[data-univ-panel]');
    if (up && APP.universePanel) APP.universePanel(up, again);
    const aip = back.querySelector('[data-ai-panel]');
    if (aip) { if (APP.aiPanel) APP.aiPanel(aip, again); else aip.innerHTML = '<p class="muted small">Module IA indisponible.</p>'; }
    const codeForm = (mode) => {
      back.querySelector('[data-code-io]').innerHTML = `<div class="form-grid" style="margin-top:6px"><div class="field"><label for="code1">${mode === 'change' ? 'Nouveau code (au moins 6 caractères)' : 'Code (au moins 6 caractères)'}</label><input type="password" id="code1" class="pin" autocomplete="new-password"></div><div class="field"><label for="code2">Confirmer le code</label><input type="password" id="code2" class="pin" autocomplete="new-password"></div></div>
        <div class="row" style="margin-top:8px"><button class="btn sm primary" type="button" data-code-save>Activer</button><button class="btn sm" type="button" data-code-cancel>Annuler</button></div><p class="small" data-code-err aria-live="polite" style="color:var(--bad)"></p>`;
      back.querySelector('#code1').focus();
    };
    const pwForm = (kind) => {
      const io = back.querySelector('[data-acct-io]');
      io.innerHTML = kind === 'chpw'
        ? `<div class="form-grid" style="margin-top:12px"><div class="field"><label for="pw-cur">Mot de passe actuel</label><input type="password" id="pw-cur" autocomplete="current-password"></div><div class="field"><label for="pw-new">Nouveau mot de passe (8 caractères min.)</label><input type="password" id="pw-new" autocomplete="new-password"></div></div><div class="row" style="margin-top:8px"><button class="btn sm primary" type="button" data-chpw-go>Changer</button></div><p class="small" data-acct-err aria-live="polite" style="color:var(--bad)"></p>`
        : `<div class="confirm" style="margin-top:12px;flex-direction:column;align-items:stretch">Supprimer définitivement ton compte et toutes tes données en ligne ? Cette action est irréversible.<div class="field"><label for="pw-del">Mot de passe pour confirmer</label><input type="password" id="pw-del" autocomplete="current-password"></div><div class="row"><button class="btn sm danger" type="button" data-delacct-go>Supprimer mon compte</button></div><p class="small" data-acct-err aria-live="polite" style="color:var(--bad)"></p></div>`;
      io.querySelector('input').focus();
    };
    back.addEventListener('change', (e) => {
      if (e.target.id === 'r-ci') { R.checkin.on = e.target.checked; if (R.checkin.on && active()) { award(active(), 'reminder'); askNotif(); } store.save(); syncReminders(true); toast(R.checkin.on ? 'Rappel du check-in activé à ' + R.checkin.time : 'Rappel désactivé'); }
      if (e.target.id === 'r-ci-time') { R.checkin.time = e.target.value || '20:00'; store.save(); syncReminders(false); }
      if (e.target.id === 'a-keep') { Cl.setKeep(e.target.checked); toast(e.target.checked ? 'Tu resteras connecté·e sur cet appareil' : 'Mot de passe demandé à la prochaine ouverture'); }
    });
    back.addEventListener('click', async (e) => {
      const t = e.target;
      const tb = t.closest('[data-settab]'); if (tb) { setTab = tb.dataset.settab; sheetProfiles(); return; }
      // Profils
      const use = t.closest('[data-use]'), del = t.closest('[data-del]');
      if (use) { d.activeId = use.dataset.use; simState.forId = null; invalidate(); store.save(); syncReminders(false); closeSheet(); render(); }
      if (del) {
        const id = del.dataset.del, box = Array.from(back.querySelectorAll('[data-confirm]')).find((el) => el.dataset.confirm === id);
        if (!box || !APP.own(d.profiles, id)) return;
        box.innerHTML = `<div class="confirm" role="alert">Supprimer définitivement « ${esc(d.profiles[id].name)} » et son historique ? <button class="btn sm danger" type="button" data-del-yes="${esc(id)}">Supprimer</button><button class="btn sm" type="button" data-del-no>Annuler</button></div>`;
      }
      const yes = t.closest('[data-del-yes]');
      if (yes) {
        delete d.profiles[yes.dataset.delYes];
        if (!APP.own(d.profiles, d.activeId)) d.activeId = Object.keys(d.profiles)[0] || null;
        simState.forId = null; invalidate(); store.save(); render(); again(); toast('Profil supprimé');
      }
      if (t.closest('[data-del-no]')) t.closest('.confirm').remove();
      if (t.closest('[data-new-profile]')) sheetEdit(null);
      if (t.closest('[data-edit-active]')) sheetEdit(active());
      // Préférences
      const pr = t.closest('[data-pref] [data-v]');
      if (pr) {
        const name = pr.parentElement.dataset.pref, raw = pr.dataset.v, val = name === 'zoom' ? parseFloat(raw) : raw;
        LS.Prefs.set({ [name]: val });
        if (name === 'lang') { await store.flushAll(); location.reload(); return; }
        applySettings(); invalidate(); refreshColors(); again();
      }
      const ac = t.closest('[data-acc]');
      if (ac) { LS.Prefs.set({ accent: ac.dataset.acc }); applySettings(); refreshColors(); again(); }
      // Rappels
      if (t.closest('[data-notif]')) { await askNotif(); again(); }
      if (t.closest('[data-test-notif]')) testNotif();
      if (t.closest('[data-ics]')) {
        if (!reminderItems().length) { toast('Active d\'abord un rappel (check-in ou quête)'); return; }
        downloadFile('lifespan-rappels.ics', icsText(), 'text/calendar');
        back.querySelector('[data-rem-io]').innerHTML = '<p class="xs muted">Ouvre le fichier téléchargé : ton agenda (Google, Apple, Outlook) propose d\'ajouter les rappels récurrents.</p>';
      }
      // Compte
      if (t.closest('[data-go-signup]')) { closeSheet(); authScreen('signup', { migrate: true }); }
      if (t.closest('[data-go-signin]')) { closeSheet(); authScreen('signin', { fromLocal: true }); }
      if (t.closest('[data-signout]')) { await Cl.flush(); Cl.signOut(); location.hash = ''; location.reload(); }
      if (t.closest('[data-chpw]')) pwForm('chpw');
      if (t.closest('[data-delacct]')) pwForm('del');
      if (t.closest('[data-chpw-go]')) {
        const err = back.querySelector('[data-acct-err]'), cur = back.querySelector('#pw-cur').value, nw = back.querySelector('#pw-new').value;
        if (nw.length < 8) { err.textContent = 'Le nouveau mot de passe doit contenir au moins 8 caractères.'; return; }
        err.textContent = 'Changement…';
        try { await Cl.changePassword(cur, nw); err.textContent = ''; toast('Mot de passe changé'); again(); } catch (x) { err.textContent = x.message; }
      }
      if (t.closest('[data-delacct-go]')) {
        const err = back.querySelector('[data-acct-err]');
        err.textContent = 'Suppression…';
        try { await Cl.deleteAccount(back.querySelector('#pw-del').value); location.hash = ''; location.reload(); } catch (x) { err.textContent = x.message; }
      }
      // Coffre local
      if (t.closest('[data-code-on]') || t.closest('[data-code-change]')) codeForm(t.closest('[data-code-change]') ? 'change' : 'on');
      if (t.closest('[data-code-cancel]')) back.querySelector('[data-code-io]').innerHTML = '';
      if (t.closest('[data-code-save]')) {
        const a = back.querySelector('#code1').value, b = back.querySelector('#code2').value, err = back.querySelector('[data-code-err]');
        const weak = Vault.checkNewCode(a);
        if (weak) { err.textContent = weak; back.querySelector('#code1').focus(); return; }
        if (a !== b) { err.textContent = 'Les deux codes ne correspondent pas.'; return; }
        err.textContent = 'Chiffrement…';
        try { await store.setCode(a); if (active()) award(active(), 'secure'); store.save(); toast('Coffre activé : tes données sont chiffrées'); again(); }
        catch (x) { err.textContent = x.code === 'CODE_SHORT' ? x.message : 'Le chiffrement a échoué sur ce navigateur.'; }
      }
      if (t.closest('[data-code-off]')) back.querySelector('[data-code-io]').innerHTML = `<div class="confirm">Désactiver le code ? Tes données seront de nouveau stockées sans chiffrement. <button class="btn sm danger" type="button" data-code-off-yes>Désactiver</button><button class="btn sm" type="button" data-code-cancel>Annuler</button></div>`;
      if (t.closest('[data-code-off-yes]')) { store.removeCode(); toast('Code désactivé'); again(); }
      if (t.closest('[data-lock-now]')) { await store._chain; location.reload(); }
      // Données
      if (t.closest('[data-imp-file]')) { const fi = back.querySelector('#imp-file'); if (fi) fi.click(); }
      if (t.closest('[data-export]')) exportForm(back);
      if (t.closest('[data-do-export]')) doExport(back);
      if (t.closest('[data-paste]')) back.querySelector('[data-io]').innerHTML = `<div class="field" style="margin-top:10px"><label for="imp-text">Colle le contenu d'une sauvegarde Lifespan</label><textarea id="imp-text"></textarea><button class="btn sm primary" type="button" data-imp-text>Importer</button></div>`;
      if (t.closest('[data-imp-text]')) doImport(back.querySelector('#imp-text').value, back);
      if (t.closest('[data-imp-pass]')) doImport(back._pending, back, back.querySelector('#imp-pass').value);
      if (t.closest('[data-reset-prog]')) back.querySelector('[data-wipe-io]').innerHTML = `<div class="confirm" style="margin-top:10px">Remettre à zéro XP, badges, quêtes et check-ins de ce profil ? <button class="btn sm danger" type="button" data-reset-yes>Réinitialiser</button><button class="btn sm" type="button" data-wipe-no>Annuler</button></div>`;
      if (t.closest('[data-wipe]')) back.querySelector('[data-wipe-io]').innerHTML = `<div class="confirm" style="margin-top:10px">Effacer tous les profils et tout l'historique ? Exporte une sauvegarde avant si tu veux les garder. <button class="btn sm danger" type="button" data-wipe-yes>Tout effacer</button><button class="btn sm" type="button" data-wipe-no>Annuler</button></div>`;
      if (t.closest('[data-wipe-no]')) back.querySelector('[data-wipe-io]').innerHTML = '';
      if (t.closest('[data-reset-yes]') && active()) { const p = active(); Object.assign(p, { xp: 0, xpLog: {}, badges: {}, quests: [], checkins: {} }); store.save(); syncReminders(false); closeSheet(); render(); toast('Progression réinitialisée'); }
      if (t.closest('[data-wipe-yes]')) { d.profiles = {}; d.activeId = null; store.save(); syncReminders(false); closeSheet(); render(); toast('Toutes les données ont été effacées'); }
    });
    const f = back.querySelector('#imp-file');
    if (f) f.addEventListener('change', (e) => {
      const file = e.target.files[0]; if (!file) return;
      if (file.size > MAX_IMPORT) { e.target.value = ''; back.querySelector('[data-io]').innerHTML = '<p class="small" role="alert" style="color:var(--bad)">Fichier trop volumineux (plus de 20 Mo) : ce n’est pas une sauvegarde Lifespan.</p>'; return; }
      const r = new FileReader(); r.onload = () => doImport(String(r.result), back); r.readAsText(file);
    });
  }
  async function askNotif() {
    if (isNative()) { await syncReminders(true); return; }
    if ('Notification' in window && Notification.permission === 'default') { try { await Notification.requestPermission(); } catch (e) { /* refusé */ } }
  }
  async function testNotif() {
    const title = 'Lifespan', body = 'Voici à quoi ressemblera ton rappel.';
    const ln = nativeLN();
    if (ln) { try { await ln.requestPermissions(); await ln.schedule({ notifications: [{ id: 9999, title, body, schedule: { at: new Date(Date.now() + 3000) } }] }); toast('Notification dans 3 secondes'); } catch (e) { toast('Notifications refusées dans les réglages du téléphone'); } return; }
    if (!('Notification' in window)) { toast('Ce navigateur ne gère pas les notifications'); return; }
    if (Notification.permission !== 'granted') await askNotif();
    if (Notification.permission !== 'granted') { toast('Notifications non autorisées'); return; }
    const opts = { body, icon: 'assets/icon.svg', tag: 'lifespan-test' };
    try { const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration()); if (reg) await reg.showNotification(title, opts); else new Notification(title, opts); } catch (e) { toast(body); }
  }
  // Export chiffré par défaut ; l'export en clair demande une case à cocher et affiche un avertissement.
  function exportForm(back) {
    const io = back.querySelector('[data-io]');
    io.innerHTML = Vault.ok ? `<div class="stack" style="margin-top:10px">
      <div class="field"><label for="exp-pass">Mot de passe de la sauvegarde (au moins ${Vault.MIN_CODE} caractères)</label><input type="password" id="exp-pass" autocomplete="new-password" aria-describedby="exp-help"></div>
      <div class="field"><label for="exp-pass2">Confirmer le mot de passe</label><input type="password" id="exp-pass2" autocomplete="new-password"></div>
      <p class="xs muted" id="exp-help">Le fichier est chiffré : sans ce mot de passe, personne ne peut le lire. Il ne peut pas être récupéré, garde-le en lieu sûr.</p>
      <label class="row small" for="exp-plain"><input type="checkbox" id="exp-plain"> Exporter sans chiffrement (déconseillé)</label>
      <div class="notice warn" data-plain-warn hidden>Attention : un fichier non chiffré contient tes données de santé lisibles par n'importe qui (e-mail, cloud, ordinateur partagé). Ne le partage pas.</div>
      <button class="btn sm primary" type="button" data-do-export style="align-self:flex-start">Télécharger la sauvegarde chiffrée</button>
      <p class="small" data-exp-err aria-live="polite" style="color:var(--bad)"></p></div>`
      : `<div class="stack" style="margin-top:10px"><div class="notice warn">Le chiffrement nécessite une adresse sécurisée (https) : cette sauvegarde sera <b style="font-weight:500">non chiffrée</b> et tes données de santé y seront lisibles par n'importe qui. Ne la partage pas.</div>
      <button class="btn sm primary" type="button" data-do-export style="align-self:flex-start">Télécharger la sauvegarde non chiffrée</button></div>`;
    const plain = io.querySelector('#exp-plain');
    if (plain) plain.addEventListener('change', () => {
      io.querySelector('[data-plain-warn]').hidden = !plain.checked;
      io.querySelector('[data-exp-err]').textContent = '';
      ['#exp-pass', '#exp-pass2'].forEach((q) => { io.querySelector(q).disabled = plain.checked; });
      io.querySelector('[data-do-export]').textContent = plain.checked ? 'Télécharger la sauvegarde non chiffrée' : 'Télécharger la sauvegarde chiffrée';
    });
    const first = io.querySelector('input'); if (first) first.focus();
  }
  async function doExport(back) {
    const io = back.querySelector('[data-io]'), err = io.querySelector('[data-exp-err]');
    const plain = !Vault.ok || (io.querySelector('#exp-plain') && io.querySelector('#exp-plain').checked);
    let payload = JSON.stringify(store.data), name = 'lifespan-sauvegarde-' + todayKey() + '.json';
    if (!plain) {
      const pass = io.querySelector('#exp-pass').value, weak = Vault.checkNewCode(pass);
      if (weak) { err.textContent = 'Le mot de passe doit contenir au moins ' + Vault.MIN_CODE + ' caractères.'; io.querySelector('#exp-pass').focus(); return; }
      if (pass !== io.querySelector('#exp-pass2').value) { err.textContent = 'Les deux mots de passe ne correspondent pas.'; io.querySelector('#exp-pass2').focus(); return; }
      err.textContent = 'Chiffrement…';
      try { payload = JSON.stringify(await Vault.seal(pass, payload)); } catch (e) { err.textContent = 'Le chiffrement a échoué sur ce navigateur.'; return; }
      name = 'lifespan-sauvegarde-chiffree-' + todayKey() + '.json';
    }
    downloadFile(name, payload, 'application/json');
    store.data.settings.lastBackup = new Date().toISOString(); if (active()) award(active(), 'backup'); store.save();
    io.innerHTML = `<div class="field" style="margin-top:10px">${plain ? '<div class="notice warn">Sauvegarde non chiffrée : garde-la pour toi.</div>' : ''}<label for="exp-text">Fichier « ${esc(name)} » téléchargé. S'il n'apparaît pas, copie ce texte et garde-le précieusement :</label><textarea id="exp-text" readonly>${esc(payload)}</textarea><button class="btn sm" type="button" id="exp-copy">Copier</button></div>`;
    io.querySelector('#exp-copy').addEventListener('click', () => {
      const ta = io.querySelector('#exp-text');
      (navigator.clipboard ? navigator.clipboard.writeText(payload) : Promise.reject()).then(() => toast('Sauvegarde copiée')).catch(() => { ta.focus(); ta.select(); toast('Texte sélectionné : copie-le avec Ctrl+C'); });
    });
  }
  // Profils importés : identifiant sûr (sert de clé et d'attribut HTML), champs minimaux présents
  const own = (...a) => APP.own(...a);
  const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/, MAX_IMPORT = 20 * 1024 * 1024;
  const FORBIDDEN_ID = ['__proto__', 'constructor', 'prototype'];
  function cleanProfiles(profiles) {
    const out = {};
    Object.keys(profiles).forEach((k) => {
      const p = profiles[k];
      if (!p || typeof p !== 'object' || !SAFE_ID.test(k) || FORBIDDEN_ID.includes(k) || p.id !== k || !p.values || typeof p.values !== 'object' || !p.birth || isNaN(new Date(p.birth))) throw new Error('profil');
      // Sexe et taille servent à tous les calculs : sans eux, graphiques et avatar recevraient NaN
      if ((p.sex !== 'F' && p.sex !== 'M') || !(Number(p.height) >= 100 && Number(p.height) <= 250)) throw new Error('profil');
      p.height = Number(p.height);
      if (typeof p.country !== 'string' || !own(LS.COUNTRIES, p.country)) p.country = 'FR';
      if (typeof p.name !== 'string') p.name = String(p.name == null ? '' : p.name);
      out[k] = p;
    });
    return out;
  }
  async function doImport(text, back, pass) {
    const io = back.querySelector('[data-io]');
    const fail = (msg) => io.insertAdjacentHTML('beforeend', `<p class="small" role="alert" style="color:var(--bad)">${esc(msg)}</p>`);
    let d;
    try { d = JSON.parse(text); } catch (e) { fail('Ce fichier n\'est pas une sauvegarde Lifespan valide.'); return; }
    if (d && d.enc) {
      if (!pass) {
        back._pending = text;
        io.innerHTML = `<div class="field" style="margin-top:10px"><label for="imp-pass">Cette sauvegarde est chiffrée. Mot de passe :</label><input type="password" id="imp-pass" autocomplete="current-password"><button class="btn sm primary" type="button" data-imp-pass style="align-self:flex-start">Déchiffrer et importer</button></div>`;
        back.querySelector('#imp-pass').focus();
        return;
      }
      try { d = JSON.parse(await Vault.open(pass, d)); } catch (e) { fail('Mot de passe incorrect.'); return; }
    }
    try {
      if (!d || !d.profiles || typeof d.profiles !== 'object') throw new Error('format');
      const incoming = cleanProfiles(d.profiles);
      Object.values(store.data.profiles).forEach((p) => { if (p.example) delete store.data.profiles[p.id]; });
      Object.keys(incoming).forEach((k) => { store.data.profiles[k] = incoming[k]; });
      if (APP.own(store.data.profiles, d.activeId)) store.data.activeId = d.activeId;
      store.load(store.data); store.save(); invalidate(); simState.forId = null; syncReminders(false); closeSheet(); render(); toast('Sauvegarde importée');
    } catch (e) { fail('Ce fichier n\'est pas une sauvegarde Lifespan valide. Vérifie qu\'il vient bien de « Exporter une sauvegarde ».'); }
  }
  function refreshColors() { $$('canvas').forEach((cv) => { if (cv._av) { cv._av.readColors(); cv._av.build(); } }); render(); }

  // Édition / création de profil : assistant en étapes
  function sheetEdit(prof) {
    const isNew = !prof;
    const age0 = prof ? Math.floor(E.ageAt(prof.birth, new Date())) : 35;
    const draft = { name: prof ? (prof.example ? '' : prof.name) : '', sex: prof ? prof.sex : 'F', age: age0, height: prof ? prof.height : 168, country: prof ? prof.country : 'FR', values: Object.assign({}, prof ? prof.values : LS.defaultValues()) };
    if (isNew) draft.values.weight = 65;
    const steps = [{ id: 'id', label: 'Identité' }].concat(LS.DOMAINS.map((d) => ({ id: d.id, label: d.label })));
    let step = 0;
    const back = sheet(isNew ? 'Nouveau profil' : 'Modifier le profil', '<div class="steps" role="group" aria-label="Étapes"></div><div data-step-body></div><div class="sheet-foot"><button class="btn" type="button" data-prev>Précédent</button><div class="row"><button class="btn" type="button" data-next>Suivant</button><button class="btn primary" type="button" data-save>Enregistrer</button></div></div><p class="small" data-err aria-live="polite" style="color:var(--bad)"></p>');
    const body = back.querySelector('[data-step-body]');
    const drawSteps = () => { back.querySelector('.steps').innerHTML = steps.map((s, i) => `<button type="button" data-step="${i}" aria-current="${i === step ? 'step' : 'false'}">${i + 1}. ${esc(s.label)}</button>`).join(''); };
    const pFlat = () => Object.assign({}, draft.values, { height: draft.height, sex: draft.sex });
    const draw = () => {
      drawSteps();
      const s = steps[step];
      if (s.id === 'id') {
        body.innerHTML = `<div class="form-grid">
          <div class="field"><label for="e-name">Prénom ou pseudo</label><input type="text" id="e-name" maxlength="30" value="${esc(draft.name)}" placeholder="Ex. Camille"></div>
          <div class="field"><span class="lab">Sexe (biologique, pour les tables de mortalité)</span><div class="seg" role="group" data-sex>${[['F', 'Femme'], ['M', 'Homme']].map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${draft.sex === k}">${l}</button>`).join('')}</div></div>
          <div class="field"><label for="e-age">Âge</label><input type="number" id="e-age" min="18" max="100" step="1" value="${esc(draft.age)}"></div>
          <div class="field"><label for="e-height">Taille (${hIn() ? 'pouces' : 'cm'})</label><input type="number" id="e-height" min="${hIn() ? 47 : 120}" max="${hIn() ? 87 : 220}" step="${hIn() ? 0.5 : 1}" value="${esc(hIn() ? Math.round((draft.height / 2.54) * 2) / 2 : draft.height)}"></div>
          <div class="field"><label for="e-country">Pays de référence</label><select id="e-country">${Object.entries(LS.COUNTRIES).map(([k, c]) => `<option value="${k}" ${draft.country === k ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}</select></div>
        </div><p class="xs muted" style="margin-top:12px">Les champs suivants ont des valeurs moyennes par défaut. Ajuste ce que tu connais ; pour les analyses de sang, coche « Je ne connais pas » si tu n'as pas de résultat récent.</p>`;
        body.querySelector('[data-sex]').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { draft.sex = b.dataset.v; draw(); } });
        ['name', 'age', 'height', 'country'].forEach((k) => body.querySelector('#e-' + k).addEventListener('input', (e) => { draft[k] = k === 'name' || k === 'country' ? e.target.value : k === 'height' && hIn() ? Math.round(parseFloat(e.target.value) * 2.54) : parseFloat(e.target.value); }));
      } else {
        const vars = VARS.filter((v) => v.dom === s.id);
        body.innerHTML = `<div class="ctl-list" style="padding:0">${vars.map((v) => ctlHTML(v, draft.values[v.id], undefined, { p: pFlat(), values: draft.values, pre: 'e-' })).join('')}</div>`;
      }
      back.querySelector('[data-prev]').disabled = step === 0;
      back.querySelector('[data-next]').hidden = step === steps.length - 1;
    };
    back.addEventListener('input', (e) => {
      const r = e.target.closest('[data-range]'); if (!r) return;
      const id = r.dataset.range, v = VAR[id], val = fromUi(id, parseFloat(r.value));
      draft.values[id] = val; r.style.setProperty('--p', ((val - v.min) / (v.max - v.min)) * 100 + '%');
      const out = body.querySelector(`[data-out="${id}"]`); if (out) out.textContent = fmtVal(v, val, pFlat());
    });
    back.addEventListener('change', (e) => {
      const u = e.target.closest('[data-unknown]'), b = e.target.closest('[data-bool]');
      if (u) { const v = VAR[u.dataset.unknown]; draft.values[v.id] = u.checked ? null : (v.def != null ? v.def : Math.round(((v.min + v.max) / 2) / v.step) * v.step); draw(); }
      if (b) { draft.values[b.dataset.bool] = b.checked; }
    });
    back.addEventListener('click', (e) => {
      const st = e.target.closest('[data-step]'); if (st) { step = +st.dataset.step; draw(); body.scrollIntoView({ block: 'nearest' }); }
      const set = e.target.closest('[data-set]'); if (set) { draft.values[set.dataset.set] = JSON.parse(set.dataset.val); draw(); }
      if (e.target.closest('[data-prev]')) { step = Math.max(0, step - 1); draw(); }
      if (e.target.closest('[data-next]')) { step = Math.min(steps.length - 1, step + 1); draw(); }
      if (e.target.closest('[data-save]')) {
        const err = back.querySelector('[data-err]');
        const name = (draft.name || '').trim();
        if (!name) { step = 0; draw(); err.textContent = 'Ajoute un prénom ou un pseudo pour enregistrer le profil.'; return; }
        if (!(draft.age >= 18 && draft.age <= 100)) { step = 0; draw(); err.textContent = 'L\'âge doit être compris entre 18 et 100 ans.'; return; }
        if (!(draft.height >= 120 && draft.height <= 220)) { step = 0; draw(); err.textContent = 'La taille doit être comprise entre 120 et 220 cm.'; return; }
        const birth = new Date(); birth.setFullYear(birth.getFullYear() - draft.age); birth.setMonth(birth.getMonth() - 6);
        if (isNew || (prof && prof.example)) {
          const np = { id: uid(), name, sex: draft.sex, birth: birth.toISOString(), country: draft.country, height: draft.height, values: draft.values, history: [], checkins: {}, xp: 0, badges: {}, goal: null, created: new Date().toISOString() };
          np.history.push({ date: new Date().toISOString(), values: Object.assign({}, draft.values) });
          store.data.profiles[np.id] = np; store.data.activeId = np.id;
          award(np, 'first_profile'); np.xp += 30;
        } else {
          const keepBirth = Math.floor(E.ageAt(prof.birth, new Date())) === draft.age;
          Object.assign(prof, { name, sex: draft.sex, country: draft.country, height: draft.height });
          if (!keepBirth) prof.birth = birth.toISOString();
          saveValues(prof, draft.values);
        }
        simState.forId = null; invalidate(); store.save(); closeSheet(); render();
        toast(isNew ? 'Profil créé' : 'Profil enregistré · instantané ajouté au journal');
        if (isNew) APP.emit('profile-created', { prof: active() });
      }
    });
    draw();
  }
  function saveValues(prof, values) {
    const cache = lastCtx();
    const before = cache.key && cache.ev ? cache.ev.leTotal : null;
    prof.values = Object.assign({}, values);
    const tk = todayKey(), last = prof.history[prof.history.length - 1];
    const snap = { date: new Date().toISOString(), values: Object.assign({}, values) };
    if (last && todayKey(last.date) === tk) prof.history[prof.history.length - 1] = snap; else prof.history.push(snap);
    invalidate();
    const after = ctxFor(prof).ev.leTotal;
    if (before != null && after > before + 0.05 && prof.history.length > 1) award(prof, 'progress');
    store.save();
  }

  Object.assign(APP, { closeSheet, escClose, sheet, openSheet, SET_TABS, sheetProfiles, askNotif, testNotif, exportForm, doExport, doImport, cleanProfiles, refreshColors, sheetEdit, saveValues });
})();
