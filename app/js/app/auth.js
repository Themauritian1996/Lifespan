/* Lifespan — bienvenue, comptes, code de récupération, verrouillage. Partie de LS.app (MASTER.md §8). */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {};
  const { E, KEY, LOGO, VKEY, esc, store } = APP;
  const $ = (...a) => APP.$(...a);
  const $$ = (...a) => APP.$$(...a);
  const active = (...a) => APP.active(...a);
  const lsDel = (...a) => APP.lsDel(...a);
  const lsGet = (...a) => APP.lsGet(...a);
  const makeExample = (...a) => APP.makeExample(...a);
  const sheetEdit = (...a) => APP.sheetEdit(...a);
  const start = (...a) => APP.start(...a);
  const toast = (...a) => APP.toast(...a);

  /* ---------- Démarrage, bienvenue, comptes ---------- */
  const BIGLOGO = LOGO.replace('class="brand-mark"', 'class="brand-mark" style="width:56px;height:56px"');
  function authFrame(inner) {
    document.getElementById('app').innerHTML = `<div class="lock-screen"><div class="lock-card auth-card">${BIGLOGO}<span class="brand-word" style="font-size:18px">LIFESPAN</span>${inner}</div></div>`;
    const f = $('.auth-card input'); if (f) f.focus();
  }
  const emptyData = () => ({ v: 1, activeId: null, profiles: {}, settings: {} });
  function localData() { try { const d = JSON.parse(lsGet(KEY) || 'null'); return d && d.profiles ? d : null; } catch (e) { return null; } }
  function enter(data, mode) {
    store.mode = mode; store.key = null;
    store.load(data || emptyData());
    if (mode === 'local') store.save();
    start();
    if (!active()) setTimeout(() => sheetEdit(null), 50);
  }
  function welcome() {
    const P = LS.Prefs.get(), Cl = LS.Cloud;
    authFrame(`
      <p class="auth-tag">Simule ta vie. Découvre tes leviers. Construis de meilleures habitudes.</p>
      <div class="seg" role="group" aria-label="Langue" id="w-lang">${[['fr', 'Français'], ['en', 'English']].map(([k, l]) => `<button type="button" data-l="${k}" aria-pressed="${P.lang === k}">${l}</button>`).join('')}</div>
      ${Cl.enabled ? `<button class="btn primary wide" type="button" data-w="signup">Créer un compte</button><button class="btn wide" type="button" data-w="signin">Se connecter</button><div class="or"><span>ou</span></div>` : ''}
      <button class="btn ${Cl.enabled ? 'ghost' : 'primary'} wide" type="button" data-w="local">Utiliser sans compte</button>
      <button class="btn ghost sm" type="button" data-w="example">Explorer avec un profil exemple</button>
      <p class="xs muted">${Cl.enabled ? 'Avec un compte gratuit, tes données te suivent sur tous tes appareils. Elles sont chiffrées sur ton appareil avant d\'être sauvegardées : personne d\'autre ne peut les lire.' : 'Tes données restent sur cet appareil.'} Lifespan est un outil d'éducation à la santé, pas un dispositif médical.</p>`);
    $('#w-lang').addEventListener('click', (e) => { const b = e.target.closest('[data-l]'); if (b && b.dataset.l !== P.lang) { LS.Prefs.set({ lang: b.dataset.l }); location.reload(); } });
    $$('[data-w]').forEach((b) => b.addEventListener('click', () => {
      const w = b.dataset.w;
      if (w === 'signup' || w === 'signin') authScreen(w, {});
      if (w === 'local') enter(localData() || emptyData(), 'local');
      if (w === 'example') { const ex = makeExample(); enter({ v: 1, activeId: ex.id, profiles: { [ex.id]: ex }, settings: {} }, 'local'); }
    }));
  }
  function authScreen(kind, opts) {
    opts = opts || {};
    const Cl = LS.Cloud, sess = Cl.session();
    const back = `<button class="btn ghost sm" type="button" data-back>${opts.fromLocal || opts.migrate ? 'Retour à l\'app' : 'Retour'}</button>`;
    if (kind === 'signup') {
      authFrame(`<h1 class="auth-h">Créer un compte</h1>
        <form class="auth-form" id="af" novalidate>
          <div class="field"><label for="a-email">E-mail</label><input type="email" id="a-email" autocomplete="email" inputmode="email" required></div>
          <div class="field"><label for="a-pw">Mot de passe (8 caractères minimum)</label><input type="password" id="a-pw" autocomplete="new-password" required></div>
          <div class="field"><label for="a-pw2">Confirmer le mot de passe</label><input type="password" id="a-pw2" autocomplete="new-password" required></div>
          <label class="row small" for="a-ok" style="text-align:left"><input type="checkbox" id="a-ok"> J'ai compris que Lifespan est un outil d'éducation, pas un avis médical.</label>
          <button class="btn primary wide" type="submit">Créer mon compte</button>
          <p class="small auth-err" id="a-err"></p>
        </form>
        <p class="xs muted">Déjà un compte ? <button class="btn ghost sm" type="button" data-to="signin">Se connecter</button></p>${back}`);
      $('#af').addEventListener('submit', async (e) => {
        e.preventDefault();
        const err = $('#a-err'), email = $('#a-email').value.trim(), pw = $('#a-pw').value;
        if (!/^\S+@\S+\.\S+$/.test(email)) { err.textContent = 'Adresse e-mail invalide.'; return; }
        if (pw.length < 8) { err.textContent = 'Le mot de passe doit contenir au moins 8 caractères.'; return; }
        if (pw !== $('#a-pw2').value) { err.textContent = 'Les deux mots de passe ne correspondent pas.'; return; }
        if (!$('#a-ok').checked) { err.textContent = 'Coche la case pour continuer.'; return; }
        err.textContent = 'Création du compte et chiffrement…';
        const data = opts.migrate ? JSON.parse(JSON.stringify(store.data)) : (localData() || emptyData());
        Object.values(data.profiles || {}).forEach((p) => { if (p.example) delete data.profiles[p.id]; });
        if (data.activeId && !data.profiles[data.activeId]) data.activeId = Object.keys(data.profiles)[0] || null;
        try {
          const r = await Cl.signUp(email, pw, data);
          lsDel(KEY); lsDel(VKEY);
          recoveryScreen(r.recovery, () => enter(data, 'account'));
        } catch (x) { err.textContent = x.message; }
      });
    } else if (kind === 'signin') {
      authFrame(`<h1 class="auth-h">Se connecter</h1>
        ${opts.msg ? `<div class="notice" style="text-align:left">${esc(opts.msg)}</div>` : ''}
        <form class="auth-form" id="af" novalidate>
          <div class="field"><label for="a-email">E-mail</label><input type="email" id="a-email" autocomplete="email" inputmode="email" value="${esc(opts.email || (sess && sess.email) || '')}" required></div>
          <div class="field"><label for="a-pw">Mot de passe</label><input type="password" id="a-pw" autocomplete="current-password" required></div>
          <label class="row small" for="a-keep"><input type="checkbox" id="a-keep" checked> Rester connecté·e sur cet appareil</label>
          <button class="btn primary wide" type="submit">Se connecter</button>
          <p class="small auth-err" id="a-err"></p>
        </form>
        <button class="btn ghost sm" type="button" data-forgot>Mot de passe oublié ?</button>
        <p class="xs muted">Pas encore de compte ? <button class="btn ghost sm" type="button" data-to="signup">Créer un compte</button></p>${back}`);
      $('#af').addEventListener('submit', async (e) => {
        e.preventDefault();
        const err = $('#a-err'), email = $('#a-email').value.trim(), pw = $('#a-pw').value;
        err.textContent = 'Connexion et déchiffrement…';
        try {
          const r = await Cl.signIn(email, pw, $('#a-keep').checked);
          lsDel(KEY); lsDel(VKEY);
          if (r.data) enter(r.data, 'account');
          else { const data = emptyData(); const rr = await Cl.initEmpty(data); recoveryScreen(rr.recovery, () => enter(data, 'account')); }
        } catch (x) {
          if (x.code === 'NEED_RECOVERY') authScreen('recover', { email }); else err.textContent = x.message;
        }
      });
      $('[data-forgot]').addEventListener('click', () => authScreen('reset', { email: $('#a-email').value.trim() }));
    } else if (kind === 'reset') {
      authFrame(`<h1 class="auth-h">Mot de passe oublié</h1>
        <p class="small muted">Tu vas recevoir un e-mail pour choisir un nouveau mot de passe. À la connexion suivante, ton <b style="color:var(--text);font-weight:500">code de récupération</b> te sera demandé pour déverrouiller tes données chiffrées.</p>
        <form class="auth-form" id="af" novalidate>
          <div class="field"><label for="a-email">E-mail</label><input type="email" id="a-email" autocomplete="email" value="${esc(opts.email || '')}" required></div>
          <button class="btn primary wide" type="submit">Envoyer l'e-mail</button>
          <p class="small auth-err" id="a-err"></p>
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
          <div class="field"><label for="a-rc">Code de récupération</label><input type="text" id="a-rc" class="pin" autocomplete="off" autocapitalize="characters" style="letter-spacing:.12em;font-size:16px"></div>
          <button class="btn primary wide" type="submit">Déverrouiller mes données</button>
          <p class="small auth-err" id="a-err"></p>
        </form><p class="xs muted">Sans ce code, les données chiffrées ne peuvent pas être récupérées. Tu peux créer un nouveau départ en supprimant le compte depuis les réglages.</p>`);
      $('#af').addEventListener('submit', async (e) => {
        e.preventDefault();
        const err = $('#a-err'); err.textContent = 'Déchiffrement…';
        try { const r = await Cl.useRecovery($('#a-rc').value); enter(r.data, 'account'); } catch (x) { err.textContent = x.message; }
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
  function lockScreen() {
    authFrame(`<p class="muted small">Tes données sont chiffrées sur cet appareil. Entre ton code pour les ouvrir.</p>
      <form class="auth-form" id="unlock" autocomplete="off"><input type="password" id="unlock-code" class="pin" autocomplete="current-password" aria-label="Code">
      <button class="btn primary wide" type="submit">Déverrouiller</button><p class="small auth-err" id="unlock-err"></p></form>
      <button class="btn ghost sm" type="button" id="forgot">Code oublié ?</button><div id="forgot-box"></div>`);
    $('#unlock').addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = $('#unlock-err'); err.textContent = 'Vérification…';
      try { await store.unlock($('#unlock-code').value); store.mode = 'local'; start(); }
      catch (x) { err.textContent = 'Code incorrect.'; $('#unlock-code').select(); }
    });
    $('#forgot').addEventListener('click', () => {
      $('#forgot-box').innerHTML = `<div class="confirm" style="text-align:left">Sans le code, les données chiffrées ne peuvent pas être récupérées. Tu peux tout effacer et repartir de zéro, puis importer une sauvegarde si tu en as une. <button class="btn sm danger" type="button" id="wipe">Tout effacer</button></div>`;
      $('#wipe').addEventListener('click', () => { lsDel(VKEY); lsDel(KEY); location.reload(); });
    });
  }

  Object.assign(APP, { BIGLOGO, authFrame, emptyData, localData, enter, welcome, authScreen, recoveryScreen, lockScreen });
})();
