/* Lifespan — moments : à chaque objectif rempli, un vrai plan du geste choisi (LS.Scenes), partout dans l'app.
   APP.heroEnter(scène, coup, suite) : bande diagonale sur le combat affiché ; APP.popMoment(coup) : petite carte animée quand le combat n'est pas à l'écran
   (page défilée, autre onglet, monstre déjà apaisé, repos). Jamais bloquant : on peut continuer à cocher. APP.heroPortrait : portrait de « Moi ». */
(function () {
  const LS = window.LS, APP = LS && LS.app;
  if (!APP || !APP.on) return;
  const R = () => LS.Reel, S = () => LS.Scenes, g = () => (LS.Film && LS.Film.genre ? LS.Film.genre() : 'x'), who = () => (g() === 'f' ? 'heroine' : 'heros'), T = (s) => (LS.i18n ? LS.i18n.t(s) : s);
  const off = () => APP.reducedMotion() || !!(LS.Prefs && LS.Prefs.get().film === 'off'), num = (s) => (APP.num ? APP.num(s) : s);
  const itemOf = (prof, key) => { try { return (APP.todayItems(prof) || []).find((x) => x && x.key === key) || null; } catch (e) { return null; } };
  // Scène d'un coup : celle choisie pour cet objectif, sinon devinée
  function sceneOf(h) { if (!S()) return ''; if (h && S().has(h.scene)) return h.scene; const prof = APP.active && APP.active(), it = h && h.key && prof ? itemOf(prof, h.key) : null; return S().of(prof, Object.assign({ stat: h && h.stat }, it || { key: h && h.key })); }
  // Les plans des objectifs du jour sont préparés d'avance, un à la fois
  let warmTimer = 0;
  function prepare(items) {
    if (!R() || !S() || off()) return;
    const prof = APP.active && APP.active(), list = (items || []).slice(0, 4);
    clearTimeout(warmTimer);
    const step = (i) => {
      if (i >= list.length || off()) return;
      const scId = S().of(prof, list[i]), p = S().plan(scId, g());
      if (p) R().warm(p.src);
      if (LS.Sfx) LS.Sfx.warm(['sc-' + scId]);
      warmTimer = setTimeout(() => step(i + 1), 180);
    };
    step(0);
  }

  const BEFORE = 1000, LAST = 1900; let cut = null;
  function enter(stage, h, then) {
    const id = sceneOf(h), plan = id && S().plan(id, g()), stat = (S() && S().get(id) && S().get(id).stat) || 'vigueur'; if (!stage || !plan || off()) return false;
    if (cut) cut.end(); if (LS.Sfx) LS.Sfx.play('sc-' + id, { vol: 0.7 }); const el = document.createElement('div'), m = {}; el.className = 'hc hc-' + stat; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<div class="hc-in"><img alt=""><i></i></div>'; el.querySelector('img').src = plan.still; stage.appendChild(el);
    const reel = R() ? R().mount(el.querySelector('.hc-in'), plan, { onReady: (p) => { if (cut === m) p.play('go'); } }) : null; // le film manque : l'image peinte suffit
    // Coup suivant pendant l'entrée : le premier est porté tout de suite, rien n'est perdu
    let hit = false; const land = () => { if (!hit) { hit = true; if (stage.isConnected) then(); } }, t1 = setTimeout(land, BEFORE), t2 = setTimeout(() => m.end(), LAST);
    m.end = () => { if (cut !== m) return; cut = null; clearTimeout(t1); clearTimeout(t2); land(); if (reel) reel.destroy(); el.remove(); };
    cut = m; return true;
  }
  // Coup sans entrée ou scène complète pendant une entrée : le coup en attente est porté d'abord, dans l'ordre
  const flush = () => { if (cut) cut.end(); };

  /* ---------- Carte animée, quand le combat n'est pas sous les yeux ---------- */
  let pop = null, last = { k: '', at: 0 };
  function closePop(now) { const p = pop; if (!p) return; pop = null; flush(); p.tm.forEach(clearTimeout); if (p.reel) p.reel.destroy(); p.el.classList.add('out'); setTimeout(() => p.el.remove(), now ? 0 : 240); }
  function popMoment(h) {
    const id = sceneOf(h); if (!id || !document.body) return false; const now = Date.now(), k = (h.key || '') + '|' + (h.grade || 3); if (k === last.k && now - last.at < 400) return true; last = { k, at: now }; closePop(true);
    const still = off(), plate = h.mon && h.dmg > 0 && LS.FilmPlates ? LS.FilmPlates['mon/' + h.mon + '/rencontre'] : null, plan = S().plan(id, g()), el = document.createElement('div'), me = { el, reel: null, tm: [] }; el.className = 'gpop' + (still ? ' calm' : ''); el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<div class="pop-stage"><img alt=""></div><div class="pop-foot"><b></b><span></span>${plate ? '<i class="pop-bar"><i></i></i>' : ''}</div>`; const stage = el.firstElementChild, img = stage.firstElementChild, bar = el.querySelector('.pop-bar i');
    el.querySelector('b').textContent = plate ? T(h.name) : T(S().get(id).name); el.querySelector('span').textContent = plate ? '−' + h.dmg + ' ' + T('PV') : T(h.text || 'Ton geste compte.'); img.src = plate && !still ? plate.poster : plan.still; pop = me;
    const scale = (v) => { if (bar) bar.style.transform = `scaleX(${Math.max(0, Math.min(1, v / (h.max || 1)))})`; }; scale(h.before); document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('on'));
    if (still) scale(h.after);
    else if (plate) { const reel = me.reel = R() ? R().mount(stage, R().monster(h.mon), {}) : null; enter(stage, h, () => { scale(h.after); if (reel) reel.hit(h.grade < 2 ? 0.45 : 1); if (LS.Sfx) LS.Sfx.play(h.mon + (h.grade < 2 ? '-touche' : '-coup')); const n = document.createElement('b'); n.className = 'tdy-dmg'; n.textContent = '−' + h.dmg; stage.appendChild(n); if (LS.FX && LS.FX.cue) LS.FX.cue('hit'); }); }
    else { me.reel = R() ? R().mount(stage, plan, { onReady: (p) => { if (pop === me) p.play('go'); } }) : null; if (LS.Sfx) LS.Sfx.play('sc-' + id); if (LS.FX && LS.FX.cue) LS.FX.cue('hit'); }
    me.tm.push(setTimeout(() => { if (pop === me) closePop(); }, still ? 2200 : plate ? 3900 : 2700)); return true;
  }
  // La page change : la carte finit son geste, sauf si une feuille s'ouvre par-dessus
  /* Portrait touchable : image fixe, le plan joue au toucher. Libéré quand l'écran « Moi » est refait ou quitté */
  let drop = () => {}; APP.on('render', (d) => { if (d && d.route !== 'me') drop(); });
  function portrait(host) {
    drop(); const plan = R() && R().face(who()); if (!host || !plan) return; host.innerHTML = `<button type="button" class="hl" aria-label="${T('Animer mon personnage')}"><img alt="" src="${plan.still}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg></button>`;
    const b = host.firstElementChild; let reel = null, n = 0; drop = () => { drop = () => {}; if (reel) reel.destroy(); reel = null; }; b.querySelector('img').addEventListener('error', () => { drop(); b.remove(); });
    const go = (p) => { b.classList.add('run'); if (!p.play(n++ % 2 ? 'b' : 'a', () => { if (!p.busy()) b.classList.remove('run'); })) b.classList.remove('run'); };
    b.addEventListener('click', () => { if (reel) { if (reel.ready() && !reel.busy()) go(reel); } else reel = R().mount(b, plan, { onReady: go, onFail: () => { reel = null; b.classList.remove('run'); } }); });
  }

  /* ---------- Carnet : combien de fois chaque geste a été vécu (une fois par objectif et par jour) ---------- */
  const lived = (d) => {
    const prof = d && d.prof; if (!prof || !S() || !d.id) return; if (!prof.game) prof.game = {}; const G = prof.game, it = itemOf(prof, d.id) || (() => { try { return (APP.todayItems(prof) || []).find((x) => String(x.key).endsWith(String(d.id))); } catch (e) { return null; } })(), id = S().of(prof, it || { key: d.id }), day = d.day || APP.todayKey(), log = G.sceneLog && typeof G.sceneLog === 'object' ? G.sceneLog : (G.sceneLog = {});
    if (!G.sceneDay || G.sceneDay.day !== day) G.sceneDay = { day, keys: [] }; if (G.sceneDay.keys.includes(d.id)) return; G.sceneDay.keys.push(d.id); log[id] = (Number(log[id]) || 0) + 1; try { APP.store.save(); } catch (e) { /* gardé en mémoire */ }
  };
  APP.on('habit-done', lived);
  // Première ouverture avec le carnet : les gestes des jours passés comptent déjà
  const seed = () => {
    let prof = null; try { prof = APP.active(); } catch (e) { return; } if (!prof || !S() || (prof.game && prof.game.sceneLog)) return; const G = prof.game || (prof.game = {}), log = {}, memo = {}; let its = []; try { its = APP.todayItems(prof) || []; } catch (e) { its = []; }
    const add = (k, it) => { const id = memo[k] || (memo[k] = S().of(prof, it || its.find((x) => x.key === k) || { key: k, varId: k.replace(/^m:p:/, '') })); log[id] = (log[id] || 0) + 1; };
    Object.values(G.days && typeof G.days === 'object' ? G.days : {}).forEach((l) => { if (Array.isArray(l)) l.forEach((k) => { if (typeof k === 'string' && (memo[k] || /^m:p:/.test(k) || its.some((x) => x.key === k))) add(k); }); });
    (Array.isArray(prof.quests) ? prof.quests : []).forEach((q) => { if (q && q.log) Object.values(q.log).forEach((v) => { if (Number(v) >= (Number(q.target) || 1)) add('q:' + q.id, { key: 'q:' + q.id, title: q.title }); }); }); G.sceneLog = log;
  };
  APP.on('render', seed); if (APP.active) setTimeout(seed, 0);
  Object.assign(APP, { heroEnter: enter, heroFlush: flush, heroPortrait: portrait, heroPrepare: prepare, popMoment, momentOn: () => !!(cut || pop), sceneOf, sceneLived: lived });
})();
