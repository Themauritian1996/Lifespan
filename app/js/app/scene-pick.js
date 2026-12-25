/* Lifespan — choisir la scène d'un objectif : bande d'images à la création (APP.sceneStrip), feuille avec aperçu animé depuis « Aujourd'hui » (APP.pickScene). */
(function () {
  const LS = window.LS, APP = LS && LS.app, S = LS && LS.Scenes;
  if (!APP || !S) return;
  const g = () => (LS.Film && LS.Film.genre ? LS.Film.genre() : 'x'), esc = (s) => APP.esc(s);
  const card = (s, on) => `<button type="button" class="sc-b" role="radio" data-scene="${s.id}" aria-checked="${on}" tabindex="${on ? 0 : -1}"><img alt="" loading="lazy" src="${S.image(s.id, g())}"><span>${esc(s.name)}</span></button>`;
  // Bande repliée : l'image choisie, puis tout le choix en la touchant
  function strip(id, name, open) { const cur = S.get(id) || S.LIST[0]; return `<details class="sc-strip" data-sc="${esc(name)}"${open ? ' open' : ''}><summary><img alt="" src="${S.image(cur.id, g())}"><span><b>${esc(cur.name)}</b><span class="xs muted">Animation de cet objectif</span></span></summary><div class="sc-row" role="radiogroup" aria-label="Animation de cet objectif">${S.LIST.map((s) => card(s, s.id === cur.id)).join('')}</div></details>`; }
  // Clics et flèches ; done(nom, id) reçoit le choix
  function bind(box, done) {
    const set = (b) => { const row = b.closest('.sc-row'), d = b.closest('.sc-strip'), s = S.get(b.dataset.scene); row.querySelectorAll('.sc-b').forEach((x) => { const on = x === b; x.setAttribute('aria-checked', String(on)); x.tabIndex = on ? 0 : -1; }); if (d) { d.querySelector('summary img').src = S.image(s.id, g()); d.querySelector('summary b').textContent = LS.i18n ? LS.i18n.t(s.name) : s.name; } done(d ? d.dataset.sc : '', s.id); };
    box.addEventListener('click', (e) => { const b = e.target.closest('.sc-b'); if (b) set(b); });
    box.addEventListener('keydown', (e) => { const b = e.target.closest && e.target.closest('.sc-b'), k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!b || !k) return; e.preventDefault(); const l = Array.from(b.parentElement.querySelectorAll('.sc-b')), n = l[(l.indexOf(b) + k + l.length) % l.length]; n.focus(); set(n); });
  }
  function pick(prof, it) {
    let id = S.of(prof, it), reel = null; const back = APP.sheet('Animation de cet objectif', `<div class="sc-pick"><div class="sc-view"><img alt=""></div><p class="small"><b data-sc-t></b></p><div class="sc-row grid" role="radiogroup" aria-label="Animation de cet objectif">${S.LIST.map((s) => card(s, s.id === id)).join('')}</div><div class="sheet-foot"><button type="button" class="btn" data-sc-auto>Choix automatique</button><button type="button" class="btn primary" data-sc-ok>Garder cette animation</button></div></div>`);
    if (!back) return; const box = back.querySelector('.sc-pick'), view = box.querySelector('.sc-view'); box.querySelector('[data-sc-t]').textContent = it.label || '';
    const show = () => { if (reel) reel.destroy(); view.querySelector('img').src = S.image(id, g()); reel = LS.Reel && !APP.reducedMotion() ? LS.Reel.mount(view, S.plan(id, g()), { onReady: (p) => p.play('go') }) : null; };
    const obs = typeof MutationObserver !== 'undefined' && document.body ? new MutationObserver(() => {
      if (back.isConnected) return;
      obs.disconnect();
      if (reel) { reel.destroy(); reel = null; }
    }) : null;
    if (obs) obs.observe(document.body, { childList: true });
    const end = (v) => { if (obs) obs.disconnect(); S.set(prof, it.key, v); APP.store.save(); if (reel) { reel.destroy(); reel = null; } APP.closeSheet(); APP.render(); };
    bind(box, (n, v) => { id = v; show(); if (LS.Sfx) LS.Sfx.play('sc-' + id); }); box.querySelector('[data-sc-ok]').addEventListener('click', () => end(id)); box.querySelector('[data-sc-auto]').addEventListener('click', () => end('')); show();
  }
  Object.assign(APP, { sceneStrip: strip, bindScenes: bind, pickScene: pick });
})();
