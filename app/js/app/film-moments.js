/* Lifespan — petits moments de cinéma : quand un objectif est fait, le plan rendu de l'action correspondante se joue (≈ 5 s, passable).
   Clés du manifeste : act/<statistique> (vigueur, force, vitalite, esprit, calme, lien) et act/sommet (tout est fait).
   Le coup au gardien (combat.js) passe avant : ce moment calme reste pour le mode Repos et quand le gardien est déjà apaisé.
   Rien ne s'affiche si le plan n'existe pas, si les animations sont réduites ou si l'utilisateur a coupé l'option (prefs.film = 'off'). */
(function () {
  const LS = window.LS = window.LS || {}, APP = LS.app = LS.app || {};
  if (!APP.on) return;
  let open = null, lastAt = 0;
  const T = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);
  function close() { if (!open) return; const o = open; open = null; clearTimeout(o.tm); o.el.classList.remove('on'); document.removeEventListener('keydown', o.key, true); setTimeout(() => { o.film.destroy(); o.el.remove(); }, 260); const k = o.k, b = o.back && o.back.isConnected ? o.back : k ? Array.from(document.querySelectorAll('[data-k]')).find((x) => x.dataset.k === k) : null; if (b && o.el.contains(document.activeElement)) b.focus({ preventScroll: true }); }
  function show(plate, text) {
    if (open || !plate || APP.reducedMotion() || (LS.Prefs && LS.Prefs.get().film === 'off')) return false;
    const el = document.createElement('div'); el.className = 'fm'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', text);
    el.innerHTML = '<div class="fm-card"><div class="fm-view"></div><p class="fm-text"></p><button type="button" class="btn sm fm-skip"></button></div>'; el.querySelector('.fm-text').textContent = text; const b = el.querySelector('.fm-skip'); b.textContent = T('Continuer');
    const film = LS.Film.mount(el.querySelector('.fm-view'), plate, { onFail: close, onEnd: () => {} }); if (!film) return false;
    document.body.appendChild(el); const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } else if (e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); b.focus({ preventScroll: true }); } }; open = { el, film, key, back: document.activeElement, tm: setTimeout(close, 8600) }; document.addEventListener('keydown', key, true); // capture : passe avant une feuille ouverte dessous
    el.addEventListener('click', (e) => { if (e.target === el || e.target === b) close(); }); requestAnimationFrame(() => el.classList.add('on')); b.focus({ preventScroll: true });
    // La liste des objectifs se redessine juste après et reprend le focus : sans ce rappel, « Entrée » décocherait l'objectif au lieu de continuer.
    setTimeout(() => { if (!open || open.el !== el) return; const a = document.activeElement; if (a && a !== document.body && a !== b) { open.back = a; open.k = a.dataset ? a.dataset.k : null; } b.focus({ preventScroll: true }); }, 0); return true;
  }
  const TEXT = { vigueur: 'Tes jambes te remercient.', force: 'Un peu plus de force, pierre après pierre.', vitalite: 'De quoi tenir la route.', esprit: 'Le repos éclaircit les idées.', calme: 'Une respiration, et le monde ralentit.', lien: 'On avance mieux à plusieurs.', sommet: 'Tout est fait pour aujourd’hui. Regarde la vue.' };
  // Au plus un plan toutes les 20 s, pour ne pas ralentir quelqu'un qui coche toute sa liste.
  APP.on('habit-done', (d) => {
    const F = LS.Film, now = Date.now(); let items = [], stat = ''; try { items = APP.todayItems ? APP.todayItems(d.prof) : []; const it = items.find((x) => x.key === d.id) || items.find((x) => d.id && String(x.key).endsWith(String(d.id))); stat = it && LS.habitsLogic.statOf ? LS.habitsLogic.statOf(it) : ''; } catch (e) { stat = ''; }
    if (stat && typeof stat === 'object') stat = stat.id || ''; const name = String(stat).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (APP.combat && APP.combat.hit(d, { stat: name, text: TEXT[name] || '' })) { lastAt = now; return; } if (!F || now - lastAt < 20000) return;
    const all = items.length > 0 && items.every((x) => x.done), k = all && F.pick('act/sommet') ? 'sommet' : name, p = F.pick(k === 'esprit' && d.id && /sleep|insomnia|sommeil/i.test(String(d.id)) ? 'act/sommeil' : 'act/' + k); if (p && show(p, T(TEXT[k] || ''))) lastAt = now;
  });
  // Moment calme demandé par combat.js : objectif fait alors que le monstre dort déjà
  APP.calmMoment = (stat, key) => { const F = LS.Film, now = Date.now(); if (!F || now - lastAt < 20000) return false; const p = F.pick(stat === 'esprit' && /sleep|insomnia|sommeil/i.test(String(key || '')) ? 'act/sommeil' : 'act/' + stat); if (p && show(p, T(TEXT[stat] || ''))) { lastAt = now; return true; } return false; };
  APP.filmText = (stat) => TEXT[stat] || '';
  APP.filmMoment = show;
})();
