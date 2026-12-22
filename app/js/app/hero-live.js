/* Lifespan — héros vivant : entrée en scène sur le combat du jour (un vrai geste filmé par statistique) et portrait animé dans « Moi ». */
(function () {
  const LS = window.LS, APP = LS && LS.app;
  if (!APP || !APP.on) return;
  const R = () => LS.Reel, who = () => (LS.Film && LS.Film.genre && LS.Film.genre() === 'f' ? 'heroine' : 'heros'), T = (s) => (LS.i18n ? LS.i18n.t(s) : s);
  function prepare() { if (R() && !APP.reducedMotion()) R().warm(R().hero(who()).src); }
  const BEFORE = 1000, LAST = 1800; let cut = null;
  /* Bande diagonale sur la scène ; le coup part à BEFORE ms. Renvoie false si rien ne peut être montré tout de suite. */
  function enter(stage, stat, then) {
    const plan = R() && R().hero(who()); if (!stage || !plan || APP.reducedMotion() || !R().STATS.includes(stat)) return false; if (!R().isWarm(plan.src)) { prepare(); return false; }
    if (cut) cut.end(); const el = document.createElement('div'), m = {}; el.className = 'hc hc-' + stat; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<div class="hc-in"><i></i></div>'; stage.appendChild(el);
    const reel = R().mount(el.querySelector('.hc-in'), plan, { onReady: (p) => { if (cut === m) p.play(stat); } }); if (!reel) { el.remove(); return false; }
    // Coup suivant pendant l'entrée : le premier est porté tout de suite, rien n'est perdu
    let hit = false; const land = () => { if (!hit) { hit = true; if (stage.isConnected) then(); } }, t1 = setTimeout(land, BEFORE), t2 = setTimeout(() => m.end(), LAST);
    m.end = () => { if (cut !== m) return; cut = null; clearTimeout(t1); clearTimeout(t2); land(); reel.destroy(); el.remove(); };
    cut = m; return true;
  }
  // Coup sans entrée ou scène complète pendant une entrée : le coup en attente est porté d'abord, dans l'ordre
  const flush = () => { if (cut) cut.end(); };
  /* Portrait touchable : image fixe, le plan joue au toucher. Libéré quand l'écran « Moi » est refait ou quitté */
  let drop = () => {}; APP.on('render', (d) => { if (d && d.route !== 'me') drop(); });
  function portrait(host) {
    drop(); const plan = R() && R().face(who()); if (!host || !plan) return; host.innerHTML = `<button type="button" class="hl" aria-label="${T('Animer mon personnage')}"><img alt="" src="${plan.still}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg></button>`;
    const b = host.firstElementChild; let reel = null, n = 0; drop = () => { drop = () => {}; if (reel) reel.destroy(); reel = null; }; b.querySelector('img').addEventListener('error', () => { drop(); b.remove(); });
    const go = (p) => { b.classList.add('run'); if (!p.play(n++ % 2 ? 'b' : 'a', () => { if (!p.busy()) b.classList.remove('run'); })) b.classList.remove('run'); };
    b.addEventListener('click', () => { if (reel) { if (reel.ready() && !reel.busy()) go(reel); } else reel = R().mount(b, plan, { onReady: go, onFail: () => { reel = null; b.classList.remove('run'); } }); });
  }
  APP.heroEnter = enter; APP.heroFlush = flush; APP.heroPortrait = portrait; APP.heroPrepare = prepare;
})();
