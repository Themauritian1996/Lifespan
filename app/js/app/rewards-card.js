/* Lifespan — carte de récompense (badge, niveau) et médaillon peint. APP.rewardCard({ img, kicker, title, sub, onTap }) ; APP.medal(id, obtenu) ; APP.badgeSheet(id).
   Une carte à la fois, posée au-dessus des onglets ; elle attend la fin de l'animation d'un geste. */
(function () {
  const LS = window.LS, APP = LS && LS.app;
  if (!APP || !APP.on) return;
  const esc = (s) => APP.esc(s), T = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s), Q = []; let cur = null, tm = 0;
  // Métal du cadre : or pour l'exceptionnel, argent pour le soutenu, bronze pour les premiers pas
  const GOLD = ['streak_30', 'quest_200', 'qstreak_30', 'perfect_week', 'level_10', 'gain_5', 'boss_slayer'], SILVER = ['streak_7', 'quest_50', 'qstreak_7', 'perfect_day', 'level_5', 'gain_1', 'steps_10k', 'sleep_week', 'smoke_free_7'];
  const metal = (id) => (GOLD.includes(id) || /^mon_/.test(id) ? 'or' : SILVER.includes(id) ? 'argent' : 'bronze');
  const medal = (id, got) => `<span class="md md-${metal(id)}${got ? '' : ' off'}" aria-hidden="true"><img alt="" loading="lazy" src="${esc(APP.badgeImage ? APP.badgeImage(id) : '')}"></span>`;
  function next() {
    if (cur || !Q.length) return; if (document.querySelector('.hc, .gpop, .pop, .cb')) { clearTimeout(tm); tm = setTimeout(next, 700); return; } const d = Q.shift(), el = document.createElement('button'); cur = el; el.type = 'button'; el.className = 'rwc'; el.setAttribute('role', 'status');
    el.innerHTML = `${d.html || ''}<span><small>${esc(T(d.kicker))}</small><b>${esc(T(d.title))}</b>${d.sub ? `<em>${esc(T(d.sub))}</em>` : ''}</span>`; const end = () => { if (cur !== el) return; cur = null; el.classList.remove('on'); setTimeout(() => { el.remove(); next(); }, 260); };
    el.addEventListener('click', () => { end(); if (d.onTap) d.onTap(); }); document.body.appendChild(el); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on'))); setTimeout(end, 3600);
  }
  function card(d) { if (Q.length < 4) Q.push(d); clearTimeout(tm); tm = setTimeout(next, 500); }
  function sheet(id) {
    const prof = APP.active(), b = (APP.BADGES || []).find((x) => x.id === id); if (!b || !prof) return; const at = prof.badges[id], p = !at && b.prog ? b.prog(prof) : null, lang = LS.i18n && LS.i18n.lang === 'en' ? 'en-CA' : 'fr-CA';
    APP.sheet('Badge', `<div class="md-sheet">${medal(id, !!at)}<h3>${esc(b.name)}</h3>${at ? `<p class="small muted"><span>Obtenu le</span> <span data-notr>${esc(new Date(at).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' }))}</span></p>` : p ? `<div class="meter accent"><i style="width:${Math.min(100, (p[0] / p[1]) * 100)}%"></i></div><p class="small muted" data-notr>${APP.f0(Math.min(p[0], p[1]))} / ${p[1]}</p>` : '<p class="small muted">Pas encore obtenu.</p>'}</div>`);
  }
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-badge]'); if (b) sheet(b.dataset.badge); });
  Object.assign(APP, { rewardCard: card, medal, badgeSheet: sheet });
})();
