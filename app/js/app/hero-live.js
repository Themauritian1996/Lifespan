/* Lifespan — héros vivant : entrée en scène sur le combat du jour (une attitude par statistique) et portrait animé dans « Moi ». */
(function () {
  const LS = window.LS, APP = LS && LS.app;
  if (!APP || !APP.on) return;
  const STATS = ['vigueur', 'force', 'vitalite', 'esprit', 'calme', 'lien'], who = () => (LS.Film && LS.Film.genre && LS.Film.genre() === 'f' ? 'heroine' : 'heros');
  const img = (id) => 'assets/film/viv-' + id + '-image.webp', T = (s) => (LS.i18n ? LS.i18n.t(s) : s); let warm = '';
  function prepare() { const id = who(); if (warm === id) return; warm = id; const i = new Image(); i.src = img(id); }
  const BEFORE = 640, LAST = 1500; let cut = null;
  /* Bande diagonale sur la scène ; le coup part à BEFORE ms. Renvoie false si rien ne peut être montré. */
  function enter(stage, stat, then) {
    const id = who(); if (!stage || !LS.Puppet || !LS.Puppet.has(id) || APP.reducedMotion() || !STATS.includes(stat)) return false;
    if (cut) cut.end(); const el = document.createElement('div'), m = {}; el.className = 'hc hc-' + stat; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<div class="hc-in"><img alt=""><i></i></div>'; el.querySelector('img').src = img(id);
    const box = el.querySelector('.hc-in'), pup = LS.Puppet.mount(box, id, { onReady: (p) => { if (cut === m) p.play(stat); } }); if (pup && pup.ready()) pup.play(stat);
    const t1 = setTimeout(() => { if (stage.isConnected) then(); }, BEFORE), t2 = setTimeout(() => m.end(), LAST);
    // Coup suivant pendant l'entrée : le premier est porté tout de suite, rien n'est perdu
    let hit = false; const land = then; then = () => { if (!hit) { hit = true; land(); } };
    m.end = () => { if (cut !== m) return; cut = null; clearTimeout(t1); clearTimeout(t2); if (stage.isConnected) then(); if (pup) pup.destroy(); el.remove(); };
    cut = m; stage.appendChild(el); return true;
  }
  // Coup sans entrée ou scène complète pendant une entrée : le coup en attente est porté d'abord, dans l'ordre
  const flush = () => { if (cut) cut.end(); };
  /* Portrait touchable : image fixe, animée au toucher. Un seul contexte WebGL : libéré quand l'écran « Moi » est refait ou quitté */
  let drop = () => {}; APP.on('render', (d) => { if (d && d.route !== 'me') drop(); });
  function portrait(host) {
    drop(); const id = who(); if (!host || !LS.Puppet || !LS.Puppet.has(id)) return; host.innerHTML = `<button type="button" class="hl" aria-label="${T('Animer mon personnage')}"><img alt="" src="${img(id)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg></button>`;
    const b = host.firstElementChild; let pup = null, n = 0; drop = () => { drop = () => {}; if (pup) pup.destroy(); pup = null; }; b.querySelector('img').addEventListener('error', () => { drop(); b.remove(); }); b.addEventListener('click', () => { const go = (p) => { const k = n++ % 7; if (k === 0) p.poke(); else p.play(STATS[k - 1]); }; if (pup && pup.node.isConnected) { if (!pup.busy()) go(pup); } else if (!pup) pup = LS.Puppet.mount(b, id, { onReady: go, onFail: () => { pup = null; } }); });
  }
  APP.heroEnter = enter; APP.heroFlush = flush; APP.heroPortrait = portrait; APP.heroPrepare = prepare;
})();
