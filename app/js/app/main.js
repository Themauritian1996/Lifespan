/* Lifespan — démarrage. Partie de LS.app (MASTER.md §8). */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {};
  const { Vault, simState, store } = APP;
  const $ = (...a) => APP.$(...a);
  const $$ = (...a) => APP.$$(...a);
  const applySettings = (...a) => APP.applySettings(...a);
  const authScreen = (...a) => APP.authScreen(...a);
  const checkWebReminders = (...a) => APP.checkWebReminders(...a);
  const closeSheet = (...a) => APP.closeSheet(...a);
  const enter = (...a) => APP.enter(...a);
  const invalidate = (...a) => APP.invalidate(...a);
  const isNative = (...a) => APP.isNative(...a);
  const localData = (...a) => APP.localData(...a);
  const lockScreen = (...a) => APP.lockScreen(...a);
  const refreshColors = (...a) => APP.refreshColors(...a);
  const render = (...a) => APP.render(...a);
  const shell = (...a) => APP.shell(...a);
  const syncReminders = (...a) => APP.syncReminders(...a);
  const toast = (...a) => APP.toast(...a);
  const welcome = (...a) => APP.welcome(...a);

  // Données d'un autre appareil. APP.pulling : attendu (4 s au plus) par le widget et Health Connect avant d'écrire (health.js).
  function pull(say) {
    APP.pulling = LS.Cloud.pullIfNewer().then((data) => { if (data) { store.load(data); invalidate(); simState.forId = null; render(); if (say) toast('Données mises à jour depuis un autre appareil'); } }).catch(() => {});
    return APP.pulling;
  }
  let started = false;
  function start() {
    applySettings();
    shell();
    render();
    if (started) return;
    started = true;
    window.addEventListener('hashchange', () => { closeSheet(); render(); const v = $('#view'); if (v) v.focus({ preventScroll: true }); window.scrollTo(0, 0); });
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', () => { if (LS.Prefs.get().theme === 'system') refreshColors(); });
    syncReminders(false);
    checkWebReminders();
    setInterval(checkWebReminders, 30000);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { store.flushAll(); return; }
      checkWebReminders();
      if (store.mode === 'account') pull(true);
    });
    LS.Cloud.onStatus(updateSyncBadge);
    updateSyncBadge();
  }
  function updateSyncBadge() {
    const st = LS.Cloud.status();
    const txt = store.mode !== 'account' ? 'Données locales' : st.state === 'saving' ? 'Synchronisation…' : st.state === 'offline' ? 'Hors ligne · en attente' : 'Synchronisé';
    $$('[data-sync]').forEach((el) => (el.textContent = txt));
  }
  async function boot() {
    if ('serviceWorker' in navigator && location.protocol === 'https:' && !isNative()) { navigator.serviceWorker.register('sw.js').then((r) => r.update()).catch(() => {}); let reloaded = false; const hadCtl = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadCtl && !reloaded) { reloaded = true; store.flushAll && Promise.resolve(store.flushAll()).finally(() => location.reload()); } }); }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    applySettings();
    LS.i18n.start();
    if (isNative()) {
      document.documentElement.classList.add('native');
      const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;top:0;height:0;padding-top:env(safe-area-inset-top,0px)';
      document.body.appendChild(probe); const sat = parseFloat(getComputedStyle(probe).paddingTop) || 0; probe.remove();
      const m = navigator.userAgent.match(/Android (\d+)/);
      if (!sat && m && +m[1] >= 15) document.documentElement.classList.add('native-fallback');
    }
    const Cl = LS.Cloud, sess = Cl.session(), vault = store.hasVault() && Vault.ok, d = sess || vault ? null : localData();
    // Page d'entrée (title.js) : elle attend un toucher ; pendant ce temps, la session se rouvre derrière.
    const gate = APP.titleGate ? APP.titleGate(!!(sess || vault || d)) : Promise.resolve('');
    if (sess) {
      if (sess.hasKey) {
        try { const r = await Cl.resume(); if (r && r.data) { await gate; enter(r.data, 'account'); pull(false); return; } }
        catch (e) { /* réseau ou cache : on redemande la connexion */ }
      }
      await gate;
      authScreen('signin', { email: sess.email });
      return;
    }
    const how = await gate;
    if (vault) { lockScreen(); return; }
    if (d) { enter(d, 'local'); return; }
    if (how === 'signin') authScreen('signin', {}); else if (how === 'signup') authScreen('signup', {}); else welcome();
  }
  Object.assign(APP, { start, updateSyncBadge, boot });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

})();
