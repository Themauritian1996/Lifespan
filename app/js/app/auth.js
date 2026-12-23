/* Lifespan — bienvenue, comptes, code de récupération, verrouillage. Partie de LS.app (MASTER.md §8). */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {};
  const { E, KEY, LOGO, VKEY, FKEY, Vault, esc, store } = APP;
  const $ = (...a) => APP.$(...a);
  const $$ = (...a) => APP.$$(...a);
  const active = (...a) => APP.active(...a);
  const lsDel = (...a) => APP.lsDel(...a);
  const lsGet = (...a) => APP.lsGet(...a);
  const makeExample = (...a) => APP.makeExample(...a);
  const start = (...a) => APP.start(...a);
  const toast = (...a) => APP.toast(...a);
  const uid = (...a) => APP.uid(...a);
  const downloadFile = (...a) => APP.downloadFile(...a);
  const todayKey = (...a) => APP.todayKey(...a);

  /* ---------- Démarrage, bienvenue, comptes ---------- */
  const T = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);
  // Le carnet peint, puis un panneau plein (title.css). Au doigt, on n'ouvre pas le clavier d'office : il cacherait la page.
  function authFrame(inner) {
    document.getElementById('app').innerHTML = `<div class="lock-screen au"><div class="au-art" aria-hidden="true"></div><div class="lock-card auth-card"><div class="au-brand">${LOGO}<span class="brand-word">LIFESPAN</span></div>${inner}</div></div>`;
    window.scrollTo(0, 0);
    const f = $('.auth-card input'), touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (f && !touch) f.focus();
    $$('.au-eye').forEach((b) => b.addEventListener('click', () => {
      const i = b.previousElementSibling, on = i.type === 'password';
      i.type = on ? 'text' : 'password'; b.textContent = T(on ? 'Cacher' : 'Afficher');
      b.setAttribute('aria-label', T(on ? 'Cacher le mot de passe' : 'Afficher le mot de passe'));
    }));
  }
  const pwField = (id, label, ac) => `<div class="field"><label for="${id}">${label}</label><div class="au-pw"><input type="password" id="${id}" autocomplete="${ac}" required><button type="button" class="au-eye" aria-label="Afficher le mot de passe">Afficher</button></div></div>`;
  const emptyData = () => ({ v: 1, activeId: null, profiles: {}, settings: {} });
  function localData() { try { const d = JSON.parse(lsGet(KEY) || 'null'); return d && d.profiles ? d : null; } catch (e) { return null; } }
  function enter(data, mode) {
    store.mode = mode; store.key = null;
    store.load(data || emptyData());
    if (mode === 'local') store.save();
    start(); // sans profil, l'écran montre le départ rapide (core.js, start.js)
  }
  function welcome() {
    const P = LS.Prefs.get(), Cl = LS.Cloud;
    if (!Cl.enabled) { quickScreen(); return; }
    authFrame(`<h1 class="auth-h">Ton carnet t’attend</h1>
      <div class="au-opts">
        <button class="au-opt main" type="button" data-w="signup"><b>Créer mon compte</b><span>Retrouve ton aventure sur tous tes appareils. Tes données sont chiffrées.</span></button>
        <button class="au-opt" type="button" data-w="local"><b>Jouer sans compte</b><span>Tout reste sur cet appareil. Tu pourras créer un compte plus tard.</span></button>
      </div>
      <div class="au-more"><button class="btn ghost sm" type="button" data-w="signin">J'ai déjà un compte</button><button class="btn ghost sm" type="button" data-w="example">Explorer avec un profil exemple</button></div>
      <div class="seg" role="group" aria-label="Langue" id="w-lang" data-notr>${[['fr', 'Français'], ['en', 'English']].map(([k, l]) => `<button type="button" data-l="${k}" aria-pressed="${P.lang === k}">${l}</button>`).join('')}</div>
      <p class="xs muted">Lifespan est un outil d'éducation à la santé, pas un dispositif médical.</p>`);
    $('#w-lang').addEventListener('click', (e) => { const b = e.target.closest('[data-l]'); if (b && b.dataset.l !== P.lang) { LS.Prefs.set({ lang: b.dataset.l }); location.reload(); } });
    $$('[data-w]').forEach((b) => b.addEventListener('click', () => {
      const w = b.dataset.w;
      if (w === 'signup' || w === 'signin') authScreen(w, {});
      if (w === 'local') quickScreen();
      if (w === 'example') example();
    }));
  }
  function example() { const ex = makeExample(); enter({ v: 1, activeId: ex.id, profiles: { [ex.id]: ex }, settings: {} }, 'local'); }
  // Sans compte : âge et sexe, puis le choix du but (start.js)
  function quickScreen() {
    const Cl = LS.Cloud;
    authFrame(`<h1 class="auth-h">Ouvre ton carnet</h1>
      <p class="auth-tag">Deux réponses et tu commences. Tout reste sur cet appareil.</p>
      ${APP.quickForm ? APP.quickForm() : ''}
      <div class="au-more">${Cl.enabled ? '<button class="btn ghost sm" type="button" data-home>Retour</button>' : '<button class="btn ghost sm" type="button" data-ex>Explorer avec un profil exemple</button>'}</div>
      <p class="xs muted">Lifespan est un outil d'éducation à la santé, pas un dispositif médical.</p>`);
    if (APP.bindQuickForm) APP.bindQuickForm($('.auth-card'), (age, sex) => { enter(localData() || emptyData(), 'local'); APP.quickStart(age, sex); });
    const h = $('[data-home]'), x = $('[data-ex]');
    if (h) h.addEventListener('click', welcome);
    if (x) x.addEventListener('click', example);
  }
  function authScreen(kind, opts) {
    opts = opts || {};
    const Cl = LS.Cloud, sess = Cl.session();
    const back = `<button class="btn ghost sm" type="button" data-back>${opts.fromLocal || opts.migrate ? 'Retour à l\'app' : 'Retour'}</button>`;
    if (kind === 'signup') {
      authFrame(`<h1 class="auth-h">Créer un compte</h1>
        <ul class="au-why"><li>Ton aventure te suit sur tous tes appareils.</li><li>Tes données sont chiffrées avec ton mot de passe : personne d’autre ne peut les lire.</li></ul>
        <form class="auth-form" id="af" novalidate>
          <div class="field"><label for="a-email">E-mail</label><input type="email" id="a-email" autocomplete="email" inputmode="email" required></div>
          ${pwField('a-pw', 'Mot de passe', 'new-password')}
          <p class="au-ok" id="a-len">8 caractères minimum</p>
          ${pwField('a-pw2', 'Confirmer le mot de passe', 'new-password')}
          <p class="au-ok" id="a-same"></p>
          <label class="row small" for="a-ok" style="text-align:left"><input type="checkbox" id="a-ok"> J'ai compris que Lifespan est un outil d'éducation, pas un avis médical.</label>
          <button class="btn primary wide" type="submit">Créer mon compte</button>
          <p class="small auth-err" id="a-err" aria-live="polite"></p>
        </form>
        <p class="xs muted">Déjà un compte ? <button class="btn ghost sm" type="button" data-to="signin">Se connecter</button></p>${back}`);
      $('#af').addEventListener('submit', async (e) => {
        e.preventDefault();
        const err = $('#a-err'), email = $('#a-email').value.trim(), pw = $('#a-pw').value;
        const no = (id, msg) => { err.textContent = msg; const f = $(id); f.setAttribute('aria-invalid', 'true'); f.focus(); };
        $$('#af input').forEach((i) => i.removeAttribute('aria-invalid'));
        if (!/^\S+@\S+\.\S+$/.test(email)) { no('#a-email', 'Adresse e-mail invalide.'); return; }
        if (pw.length < 8) { no('#a-pw', 'Le mot de passe doit contenir au moins 8 caractères.'); return; }
        if (pw !== $('#a-pw2').value) { no('#a-pw2', 'Les deux mots de passe ne correspondent pas.'); return; }
        if (!$('#a-ok').checked) { no('#a-ok', 'Coche la case pour continuer.'); return; }
        const send = $('#af [type="submit"]'); if (send.disabled) return; send.disabled = true; // un double toucher ne crée pas deux comptes
        err.textContent = 'Création du compte et chiffrement…';
        const data = opts.migrate ? JSON.parse(JSON.stringify(store.data)) : (localData() || emptyData());
        Object.values(data.profiles || {}).forEach((p) => { if (p.example) delete data.profiles[p.id]; });
        if (data.activeId && !APP.own(data.profiles, data.activeId)) data.activeId = Object.keys(data.profiles)[0] || null;
        try {
          const r = await Cl.signUp(email, pw, data);
          lsDel(KEY); lsDel(VKEY);
          recoveryScreen(r.recovery, () => enter(data, 'account'));
        } catch (x) { err.textContent = x.message; send.disabled = false; }
      });
      const hint = (el, yes, a, b) => { el.textContent = yes ? '✓ ' + T(a) : T(b); el.classList.toggle('yes', yes); };
      $('#af').addEventListener('input', () => { const a = $('#a-pw').value, b = $('#a-pw2').value; hint($('#a-len'), a.length >= 8, 'Assez long', '8 caractères minimum'); hint($('#a-same'), !!b && a === b, 'Les deux mots de passe sont identiques', ''); });
    } else if (kind === 'signin') {
      authFrame(`<h1 class="auth-h">Se connecter</h1>
        ${opts.msg ? `<div class="notice" style="text-align:left">${esc(opts.msg)}</div>` : ''}
        <form class="auth-form" id="af" novalidate>
          <div class="field"><label for="a-email">E-mail</label><input type="email" id="a-email" autocomplete="email" inputmode="email" value="${esc(opts.email || (sess && sess.email) || '')}" required></div>
          ${pwField('a-pw', 'Mot de passe', 'current-password')}
          <label class="row small" for="a-keep"><input type="checkbox" id="a-keep" checked> Rester connecté·e sur cet appareil</label>
          <button class="btn primary wide" type="submit">Se connecter</button>
          <p class="small auth-err" id="a-err" aria-live="polite"></p>
        </form>
        <button class="btn ghost sm" type="button" data-forgot>Mot de passe oublié ?</button>
        <p class="xs muted">Pas encore de compte ? <button class="btn ghost sm" type="button" data-to="signup">Créer un compte</button></p>${back}`);
      $('#af').addEventListener('submit', async (e) => {
        e.preventDefault();
        const err = $('#a-err'), email = $('#a-email').value.trim(), pw = $('#a-pw').value;
        err.textContent = 'Connexion et déchiffrement…';
        try {
          const r = await Cl.signIn(email, pw, $('#a-keep').checked);
          await afterSignIn(r, opts);
        } catch (x) {
          if (x.code === 'NEED_RECOVERY') authScreen('recover', { email, fromLocal: opts.fromLocal }); else err.textContent = x.message;
        }
      });
      $('[data-forgot]').addEventListener('click', () => authScreen('reset', { email: $('#a-email').value.trim() }));
    } else if (kind === 'reset') {
      authFrame(`<h1 class="auth-h">Mot de passe oublié</h1>
        <p class="small muted">Tu vas recevoir un e-mail pour choisir un nouveau mot de passe. À la connexion suivante, ton <b style="color:var(--text);font-weight:500">code de récupération</b> te sera demandé pour déverrouiller tes données chiffrées.</p>
        <form class="auth-form" id="af" novalidate>
          <div class="field"><label for="a-email">E-mail</label><input type="email" id="a-email" autocomplete="email" value="${esc(opts.email || '')}" required></div>
          <button class="btn primary wide" type="submit">Envoyer l'e-mail</button>
          <p class="small auth-err" id="a-err" aria-live="polite"></p>
        </form><button class="btn ghost sm" type="button" data-to="signin">Retour à la connexion</button>`);
      $('#af').addEventListener('submit', async (e) => {
        e.preventDefault();
        const err = $('#a-err');
        try { await Cl.resetPassword($('#a-email').value.trim()); err.style.color = 'var(--good)'; err.textContent = 'E-mail envoyé. Vérifie ta boîte de réception (et les indésirables), puis reconnecte-toi.'; }
        catch (x) { err.textContent = x.message; }
      });
    } else if (kind === 'recover') {
      authFrame(`<h1 class="auth-h">Code de récupération</h1>
        <p class="small muted">Ton mot de passe a changé. Entre le code de récupération reçu à la création du compte (format XXXX-XXXX-XXXX-XXXX).</p>
        <form class="auth-form" id="af" novalidate>
          <div class="field"><label for="a-rc">Code de récupération</label><input type="text" id="a-rc" class="pin" autocomplete="off" autocapitalize="characters" spellcheck="false" style="letter-spacing:.12em;font-size:16px"></div>
          <button class="btn primary wide" type="submit">Déverrouiller mes données</button>
          <p class="small auth-err" id="a-err" aria-live="polite"></p>
        </form><p class="xs muted">Sans ce code, les données chiffrées ne peuvent pas être récupérées. Tu peux créer un nouveau départ en supprimant le compte depuis les réglages.</p>`);
      $('#af').addEventListener('submit', async (e) => {
        e.preventDefault();
        const err = $('#a-err'); err.textContent = 'Déchiffrement…';
        try { const r = await Cl.useRecovery($('#a-rc').value); await afterSignIn(r, opts); } catch (x) { err.textContent = x.message; }
      });
    }
    $$('[data-to]').forEach((b) => b.addEventListener('click', () => authScreen(b.dataset.to, opts)));
    const bk = $('[data-back]');
    if (bk) bk.addEventListener('click', () => { if (opts.fromLocal || opts.migrate) location.reload(); else welcome(); });
  }
  function recoveryScreen(code, then) {
    authFrame(`<h1 class="auth-h">Ton code de récupération</h1>
      <p class="small muted">Tes données sont chiffrées avec ton mot de passe. Si tu l'oublies, ce code est le <b style="color:var(--text);font-weight:500">seul moyen</b> de les récupérer. Note-le ou fais une capture d'écran, et range-le en lieu sûr.</p>
      <div class="recovery" data-notr>${esc(code)}</div>
      <button class="btn sm" type="button" id="rc-copy">Copier le code</button>
      <label class="row small" for="rc-ok"><input type="checkbox" id="rc-ok"> J'ai noté mon code en lieu sûr</label>
      <button class="btn primary wide" type="button" id="rc-go" disabled>Continuer</button>`);
    $('#rc-ok').addEventListener('change', (e) => ($('#rc-go').disabled = !e.target.checked));
    $('#rc-copy').addEventListener('click', () => { (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(() => toast('Code copié')).catch(() => toast('Sélectionne le code pour le copier')); });
    $('#rc-go').addEventListener('click', () => { toast('Compte prêt · tes données sont chiffrées'); then(); });
  }
  /* ---------- Connexion à un compte alors que des données existent sur l'appareil ---------- */
  // Profils réels (hors exemple) gardés sur cet appareil : déverrouillés en mémoire, sinon en clair dans localStorage
  function deviceData(opts) {
    const d = opts && opts.fromLocal && store.mode === 'local' && store.data ? store.data : localData();
    const profiles = d ? Object.values(d.profiles || {}).filter((p) => p && !p.example) : [];
    return profiles.length ? { data: d, profiles } : null;
  }
  // Ajoute les profils de l'appareil au compte ; même identifiant = copie renommée (rien n'est écrasé)
  function mergeData(account, local) {
    const out = JSON.parse(JSON.stringify(account || emptyData()));
    out.profiles = out.profiles || {};
    local.profiles.forEach((p) => {
      const cp = JSON.parse(JSON.stringify(p));
      if (APP.own(out.profiles, cp.id)) { cp.id = uid(); cp.name = (cp.name || 'Profil') + ' (cet appareil)'; }
      out.profiles[cp.id] = cp;
    });
    if (!APP.own(out.profiles, out.activeId)) out.activeId = APP.own(out.profiles, local.profiles[0].id) ? local.profiles[0].id : Object.keys(out.profiles)[0] || null;
    return out;
  }
  async function finishSignIn(r, local) {
    lsDel(KEY); lsDel(VKEY); lsDel(FKEY);
    if (r.data) { enter(local ? mergeData(r.data, local) : r.data, 'account'); if (local) { store.save(); toast('Profils de cet appareil ajoutés à ton compte'); } return; }
    const data = local ? mergeData(emptyData(), local) : emptyData();
    const rr = await Cl().initEmpty(data);
    recoveryScreen(rr.recovery, () => enter(data, 'account'));
  }
  const Cl = () => LS.Cloud;
  async function afterSignIn(r, opts) {
    const local = deviceData(opts);
    if (!local) return finishSignIn(r, null);
    mergeScreen(r, local, opts || {});
  }
  function mergeScreen(r, local, opts) {
    const n = local.profiles.length, inAcct = r.data ? Object.values(r.data.profiles || {}).filter((p) => !p.example).length : 0;
    authFrame(`<h1 class="auth-h">Des données existent sur cet appareil</h1>
      <p class="small muted" style="text-align:left">Cet appareil contient ${n} profil${n > 1 ? 's' : ''} (<span data-notr>${local.profiles.map((p) => esc(p.name || '?')).join(', ')}</span>) ; ton compte en contient ${inAcct}. Rien n'a encore été effacé. Que veux-tu faire ?</p>
      <button class="btn primary wide" type="button" data-m="merge">Ajouter ces profils à mon compte</button>
      <button class="btn wide" type="button" data-m="backup">Télécharger d'abord une sauvegarde chiffrée</button>
      <div data-m-backup></div>
      <button class="btn wide danger" type="button" data-m="drop">Ne garder que le compte</button>
      <div data-m-drop></div>
      <button class="btn ghost sm" type="button" data-m="cancel">Annuler la connexion</button>
      <p class="small auth-err" id="m-err" aria-live="polite"></p>`);
    const err = $('#m-err');
    const run = async (fn) => { err.textContent = 'Un instant…'; try { await fn(); } catch (x) { err.textContent = x.message || 'Opération impossible.'; } };
    $('.auth-card').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-m]'); if (!b) return;
      const m = b.dataset.m;
      if (m === 'merge') run(() => finishSignIn(r, local));
      if (m === 'drop') {
        $('[data-m-drop]').innerHTML = `<div class="confirm" role="alert" style="text-align:left">Les ${n} profil${n > 1 ? 's' : ''} de cet appareil seront effacés définitivement. <button class="btn sm danger" type="button" data-m="drop-yes">Effacer et continuer</button></div>`;
        $('[data-m="drop-yes"]').focus();
      }
      if (m === 'drop-yes') run(() => finishSignIn(r, null));
      if (m === 'cancel') { await Promise.resolve(Cl().signOut()).catch(() => {}); if (opts.fromLocal) location.reload(); else welcome(); }
      if (m === 'backup') {
        $('[data-m-backup]').innerHTML = `<div class="auth-form" style="text-align:left">
          <div class="field"><label for="m-pass">Mot de passe de la sauvegarde (au moins ${Vault.MIN_CODE} caractères)</label><input type="password" id="m-pass" autocomplete="new-password"></div>
          <div class="field"><label for="m-pass2">Confirmer le mot de passe</label><input type="password" id="m-pass2" autocomplete="new-password"></div>
          <button class="btn sm primary" type="button" data-m="backup-go">Télécharger</button></div>`;
        $('#m-pass').focus();
      }
      if (m === 'backup-go') {
        const pass = $('#m-pass').value;
        if (Vault.checkNewCode(pass)) { err.textContent = 'Le mot de passe doit contenir au moins ' + Vault.MIN_CODE + ' caractères.'; return; }
        if (pass !== $('#m-pass2').value) { err.textContent = 'Les deux mots de passe ne correspondent pas.'; return; }
        run(async () => {
          const payload = JSON.stringify(await Vault.seal(pass, JSON.stringify(local.data)));
          downloadFile('lifespan-sauvegarde-chiffree-' + todayKey() + '.json', payload, 'application/json');
          $('[data-m-backup]').innerHTML = '<div class="notice" role="status">Sauvegarde chiffrée téléchargée. Tu peux maintenant choisir.</div>';
          err.textContent = '';
        });
      }
    });
  }

  function lockScreen() {
    authFrame(`<h1 class="auth-h">Données verrouillées</h1><p class="muted small">Tes données sont chiffrées sur cet appareil. Entre ton code pour les ouvrir.</p>
      <form class="auth-form" id="unlock" autocomplete="off"><div class="field"><label for="unlock-code">Code</label><input type="password" id="unlock-code" class="pin" autocomplete="current-password"></div>
      <button class="btn primary wide" type="submit" id="unlock-go">Déverrouiller</button><p class="small auth-err" id="unlock-err" aria-live="polite"></p></form>
      <button class="btn ghost sm" type="button" id="forgot">Code oublié ?</button><div id="forgot-box"></div>`);
    let timer = null;
    const err = $('#unlock-err'), go = $('#unlock-go');
    // Après plusieurs codes faux : bouton désactivé et compte à rebours (le délai survit au rechargement)
    const waitUi = (prefix) => {
      clearInterval(timer);
      const tick = () => {
        const ms = store.unlockWait();
        if (!document.body.contains(go)) { clearInterval(timer); return; }
        if (ms <= 0) { clearInterval(timer); go.disabled = false; err.textContent = prefix || ''; return; }
        go.disabled = true;
        err.textContent = (prefix ? prefix + ' ' : '') + 'Trop d\'essais. Réessaie dans ' + Math.ceil(ms / 1000) + ' s.';
      };
      tick(); timer = setInterval(tick, 1000);
    };
    if (store.unlockWait() > 0) waitUi('');
    $('#unlock').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (store.unlockWait() > 0) { waitUi(''); return; }
      err.textContent = 'Vérification…'; go.disabled = true;
      try { await store.unlock($('#unlock-code').value); clearInterval(timer); store.mode = 'local'; start(); }
      catch (x) {
        go.disabled = false;
        if (x.code === 'WAIT' || x.ms > 0) waitUi(x.code === 'WAIT' ? '' : 'Code incorrect.');
        else err.textContent = x.code === 'VAULT_BROKEN' ? x.message + ' Utilise « Code oublié ? » pour repartir de zéro, puis importe une sauvegarde.' : 'Code incorrect.';
        $('#unlock-code').select();
      }
    });
    $('#forgot').addEventListener('click', () => {
      $('#forgot-box').innerHTML = `<div class="confirm" role="alert" style="text-align:left">Sans le code, les données chiffrées ne peuvent pas être récupérées. Tu peux tout effacer et repartir de zéro, puis importer une sauvegarde si tu en as une. <button class="btn sm danger" type="button" id="wipe">Tout effacer</button></div>`;
      $('#wipe').addEventListener('click', () => { lsDel(VKEY); lsDel(KEY); lsDel(FKEY); location.reload(); });
      $('#wipe').focus();
    });
  }

  Object.assign(APP, { authFrame, emptyData, localData, enter, welcome, authScreen, recoveryScreen, lockScreen, deviceData, mergeData, afterSignIn });
})();
