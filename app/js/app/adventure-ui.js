/* Lifespan — écran de « L'Aventure » : monde peint, étape avec dé filmé, création et fiche de personnage, sac, journal, options.
   Toutes les illustrations sont des images ou des films de app/assets/film/ (docs/CONTRATS-SCENES.md, lot V) : rien n'est dessiné ici.
   Logique : LS.Adventure (adventure.js). Textes des histoires : LS.AdventureData. docs/CONTRATS-AVENTURE.md, tâche 8.
   Règle : le résultat est écrit puis sauvegardé AVANT toute animation. */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {}, A = LS.Adventure;
  if (!A || !APP.slot) return;
  const esc = APP.esc, F = 'assets/film/', calm = () => APP.calm(), still = () => APP.reducedMotion(), sgn = (n) => (n < 0 ? '−' : '+') + Math.abs(n);
  const tr = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);

  const STAT = {
    vigueur: { n: 'Vigueur', how: 'Bouge : une marche, du vélo, quelques étages. Chaque jour compte.', i: '<path d="M13 3L5 13h6l-1 8 8-11h-6z"/>' },
    force: { n: 'Force', how: 'Fais une séance de renforcement, même dix minutes à la maison.', i: '<path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10"/>' },
    vitalite: { n: 'Vitalité', how: 'Mange un légume de plus, bois de l\'eau, lève le pied sur l\'alcool ou le tabac.', i: '<path d="M12 20C5 20 4 12 6 6c6-1 13 1 13 8 0 4-3 6-7 6zM6 20c1-5 4-8 8-10"/>' },
    esprit: { n: 'Esprit', how: 'Couche-toi à ton heure, note ta nuit ou apprends quelque chose.', i: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.500 10.500zM17 3v4M15 5h4"/>' },
    calme: { n: 'Calme', how: 'Respire, médite ou passe un moment dans la nature.', i: '<path d="M3 9c3-3 6 3 9 0s6 3 9 0M3 15c3-3 6 3 9 0s6 3 9 0"/>' },
    lien: { n: 'Lien', how: 'Appelle ou vois un proche, même cinq minutes.', i: '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2.5 20c.5-4 3-6 5.500-6s5 2 5.500 6M15 14.500c3-.5 5.500 1.500 6 5"/>' }
  };
  const RAR = { commun: 'Commun', rare: 'Rare', epique: 'Épique', legendaire: 'Légendaire' }, KIND = { relique: 'Relique', charme: 'Charme', outil: 'Outil', provision: 'Provision', souvenir: 'Souvenir' };
  const TYPE = { recit: 'Récit', epreuve: 'Épreuve', rencontre: 'Rencontre', tresor: 'Trésor', camp: 'Halte', gardien: 'Gardien' };
  const svg = (p, c) => `<svg class="${c || 'adv-i'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const HEART = '<path d="M12 20.500C5 15.500 3 12 3 8.700A4.700 4.700 0 0 1 12 6.500a4.700 4.700 0 0 1 9 2.200c0 3.300-2 6.800-9 11.800z"/>';
  const hearts = (n, max) => `<span class="adv-hearts" role="img" aria-label="${n} cœurs sur ${max}">${Array.from({ length: max }, (_, i) => `<svg viewBox="0 0 24 24" class="${i < n ? 'on' : ''}" aria-hidden="true">${HEART}</svg>`).join('')}</span>`;

  /* =========================================================
     IMAGES : une illustration par type d'étape
     ========================================================= */
  const worldOf = (r) => { const u = APP.universe(); return u && Array.isArray(u.worlds) ? u.worlds[r] || null : null; };
  const pick = (...k) => (LS.Film ? LS.Film.pick(...k.filter(Boolean)) : null), sceneOf = (stat) => APP.sceneImage(LS.Scenes ? LS.Scenes.STAT[stat] : '');
  // → { plate } (film) ou { src } (image fixe). x : { type, r, id, stat }
  function artOf(meta, x) {
    const r = x.r || 0, npc = x.id && x.type !== 'tresor' && x.type !== 'gardien' && LS.Npc && LS.Npc.image ? LS.Npc.image(meta, x.id) : ''; if (npc) return { src: npc };
    const of = (plate, src) => (plate ? { plate } : { src });
    if (x.type === 'rencontre') return { src: APP.sceneImage('ami') };
    if (x.type === 'recit') return !x.id || x.id.endsWith('-0') ? of(r === 0 && pick('adv/' + meta + '/0'), APP.worldImage(meta)) : { src: APP.sceneImage(r % 2 ? 'nature' : 'marche') };
    if (x.type === 'epreuve') return x.stat ? of(pick('act/' + x.stat), sceneOf(x.stat)) : of(pick('adv/epreuve'), APP.sceneImage('force'));
    if (x.type === 'tresor') return of(pick('adv/tresor'), F + 'coffre-commun.webp');
    if (x.type === 'gardien') return of(pick('adv/gardien'), F + 'adv-gardien.webp');
    if (x.type === 'de') return of(pick('adv/de'), F + 'adv-de.webp');
    if (x.type === 'camp') return LS.Npc && LS.Npc.extra ? { src: LS.Npc.extra('camp') } : of(pick('adv/camp'), APP.sceneImage('repas'));
    if (x.type === 'repos') return of(pick('adv/repos'), APP.sceneImage('sommeil'));
    if (x.type === 'sommet') return of(pick('act/sommet'), APP.sceneImage('nature'));
    return { src: APP.worldImage(meta) };
  }
  // host : <div class="adv-stage"></div> ; renvoie { roll(nombre, résultat, tout de suite, suite), clear() }
  function mountStage(host, prof, x) {
    const art = artOf(A.metaOf(prof), x), put = (src) => { if (src) host.insertAdjacentHTML('afterbegin', APP.pic(src, 'film-plate')); };
    const lay = (plate, o) => { try { return LS.Film.mount(host, plate, Object.assign({ still: calm() }, o)); } catch (e) { return null; } };
    let film = null, seal = null, skip = null; if (art.plate) film = lay(art.plate, Object.assign({ onFail: () => { film = null; put(art.plate.poster); } }, x.poster ? { still: true } : null)); if (!film) put(art.src || (art.plate && art.plate.poster));
    host.addEventListener('click', () => { if (skip) skip(); });
    // Chiffre posé sur le dé filmé (plan 16/9 recadré pour remplir)
    const mark = (num, result) => { const w = host.clientWidth, h = host.clientHeight, k = Math.max(w / 16, h / 9); seal = document.createElement('b'); seal.className = 'adv-seal'; seal.dataset.r = result || ''; seal.dataset.notr = ''; seal.textContent = num; seal.style.cssText = `left:${w / 2 + k * 0.16}px;top:${h / 2 + k * 0.45}px;font-size:${k * 2.9}px`; host.appendChild(seal); };
    const api = { roll(num, result, instant, cb) { if (LS.Sfx && !instant) LS.Sfx.play('de');
      const plate = pick('adv/de'), old = Array.from(host.querySelectorAll('.film-plate')), clean = () => old.forEach((n) => { if (n.pause) n.pause(); n.remove(); }); let over = false, tm = 0; api.clear();
      const end = () => { if (over) return; over = true; skip = null; clearTimeout(tm); mark(num, result); if (calm() || instant) cb(); else setTimeout(cb, 900); };
      if (calm() || instant || !plate) { clean(); put(F + 'adv-de.webp'); end(); return; }
      const die = lay(plate, { onEnd: end, onFail: () => { put(F + 'adv-de.webp'); end(); } }); if (!die) { clean(); put(F + 'adv-de.webp'); end(); return; }
      die.node.addEventListener(die.node.tagName === 'VIDEO' ? 'loadeddata' : 'load', clean, { once: true }); die.node.playbackRate = die.node.defaultPlaybackRate = 1.5;
      skip = () => { const v = die.node; if (v.duration) { v.pause(); v.currentTime = Math.max(0, v.duration - 0.06); } end(); }; tm = setTimeout(end, 7000);
    }, clear() { if (seal) seal.remove(); seal = null; } };
    return api;
  }
  const stageHtml = (cls) => `<div class="adv-stage ${cls || ''}"></div>`;
  const save = (prof) => { APP.store.save(); APP.emit('adv', { prof }); };

  /* =========================================================
     CRÉATION DU PERSONNAGE : apparence, statistiques, mode
     ========================================================= */
  function openCreate(prof) {
    const s0 = A.state(prof), again = s0.created, start = A.startStats(prof), auto = {}; A.STATS.forEach((k) => { auto[k] = again ? s0.adv.base.auto[k] : start[k].score; });
    const st = { step: 0, hero: LS.Hero.clean(Object.assign(again ? {} : { g: prof.sex === 'F' ? 'f' : prof.sex === 'M' ? 'm' : 'x' }, prof.game && prof.game.hero)), name: prof.name || '', pts: Object.assign({}, again ? s0.adv.base.pts : {}), mode: s0.mode }, left = () => A.POINTS - A.STATS.reduce((x, k) => x + (st.pts[k] || 0), 0);
    const back = APP.sheet(again ? 'Refaire mon personnage' : 'Crée ton personnage', `<div class="gf adv-wiz"><ol class="adv-dots" aria-hidden="true"><li></li><li></li><li></li></ol><div data-wiz></div></div><div class="sheet-foot"><button type="button" class="gf-btn alt" data-prev></button><button type="button" class="gf-btn" data-next></button></div>`);
    const box = back.querySelector('[data-wiz]'), prev = back.querySelector('[data-prev]'), next = back.querySelector('[data-next]');
    let drawn = 0;
    function draw() {
      const sb = back.querySelector('.sheet-body'); if (sb && drawn !== st.step) sb.scrollTop = 0; drawn = st.step; back.querySelectorAll('.adv-dots li').forEach((li, i) => li.classList.toggle('on', i <= st.step)); prev.textContent = st.step ? 'Retour' : 'Annuler'; next.textContent = st.step < 2 ? 'Continuer' : again ? 'Enregistrer' : 'Commencer l\'aventure';
      if (st.step === 0) { box.innerHTML = APP.heroChoice.html(st.hero.g, st.name); APP.heroChoice.bind(box, st.hero); }
      else if (st.step === 1) box.innerHTML = `<h3 class="gf-title">Tes forces de départ</h3><p class="adv-p">${again ? 'Ton départ est gardé. Tu peux seulement répartir tes 3 points autrement.' : 'Elles viennent de tes habitudes actuelles. Ensuite, seuls tes objectifs les feront monter.'}</p><p class="adv-left" aria-live="polite"><b>${left()}</b> <span>à répartir</span></p><ul class="adv-start">${A.STATS.map((k) => { const p = st.pts[k] || 0, x = start[k]; return `<li class="gf-stat"><span class="adv-sname">${svg(STAT[k].i)}<b>${STAT[k].n}</b></span><span class="adv-pm"><button type="button" class="gf-btn alt" data-minus="${k}" ${p ? '' : 'disabled'} aria-label="${'Retirer un point : ' + STAT[k].n}">−</button><b class="adv-num">${auto[k] + p}</b><button type="button" class="gf-btn alt" data-plus="${k}" ${left() ? '' : 'disabled'} aria-label="${'Ajouter un point : ' + STAT[k].n}">+</button></span>${again ? '' : `<span class="adv-why">${x.low ? '<b>Belle marge de progression</b> ' : ''}<span>${esc(x.why)}</span></span>`}</li>`; }).join('')}</ul>`;
      else box.innerHTML = `<h3 class="gf-title">Comment veux-tu jouer ?</h3>${modesHtml(st.mode)}<p class="adv-p small">Tu pourras changer à tout moment. Maladie, garde, vacances : le mode Repos met tout en pause.</p>`;
    }
    back.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || !back.contains(b)) return; const d = b.dataset;
      if (d.plus || d.minus) { const k = d.plus || d.minus, v = (st.pts[k] || 0) + (d.plus ? 1 : -1); if (v >= 0 && (d.minus || left() > 0)) { st.pts[k] = v; draw(); const n = box.querySelector(`[data-${d.plus ? 'plus' : 'minus'}="${k}"]`); if (n && !n.disabled) n.focus({ preventScroll: true }); } }
      else if (d.mode) { st.mode = d.mode; box.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.mode === st.mode))); }
      else if (d.prev != null) { if (!st.step) APP.closeSheet(); else { st.step--; draw(); } }
      else if (d.next != null) {
        if (st.step === 0) st.name = APP.heroChoice.name(box); if (st.step < 2) { st.step++; draw(); return; }
        A.create(prof, st.pts); A.setMode(prof, st.mode); APP.closeSheet(); APP.heroChoice.save(prof, st.hero, st.name); save(prof); if (again) APP.toast('Personnage enregistré'); else openStep(prof);
      }
    });
    draw(); return back;
  }
  const modesHtml = (cur) => `<div class="adv-modes" role="group" aria-label="Mode de jeu">${Object.keys(A.MODES).map((k) => `<button type="button" class="gf-btn alt adv-mode" data-mode="${k}" aria-pressed="${cur === k}"><b>${A.MODES[k].name}</b><span>${A.MODES[k].text}</span></button>`).join('')}</div>`;

  /* =========================================================
     ÉTAPE : illustration, choix, dé, résultat
     ========================================================= */
  const RES = { crit: 'Réussite éclatante !', win: 'Réussi !', fail: 'Raté', fumble: 'Complication…', story: 'La route continue' };
  const itemCard = (id) => { const it = A.ITEM[id]; return `<div class="adv-found" data-rarity="${it.rarity}"><em>${RAR[it.rarity]}</em><b>${it.name}</b><span>${it.text}</span></div>`; };
  function notice(prof, title, html, btns, scene) { const back = APP.sheet(title, `<div class="gf adv-step">${stageHtml()}${html}<div class="adv-acts">${btns}</div></div>`); const sc = mountStage(back.querySelector('.adv-stage'), prof, scene); return { back, sc }; }
  const on = (back, sel, fn) => { const b = back.querySelector(sel); if (b) b.addEventListener('click', fn); };
  function openStep(prof) {
    const s = A.state(prof); if (!s.created) { openCreate(prof); return; } if (s.fate) { openFate(prof); return; }
    const u = LS.AdventureData && LS.AdventureData[s.meta];
    if (s.ended) { const { back } = notice(prof, u ? u.title : 'L\'Aventure', `<p class="adv-text">${esc(u && u.end ? u.end : 'Tu as traversé toutes les régions.')}</p><p class="adv-p">Tu peux repartir du début avec tes objets : la difficulté monte de 1. Un autre univers t'attend aussi, avec sa propre histoire.</p>`, '<button type="button" class="gf-btn" data-again>Repartir pour un tour</button>', { type: 'sommet' }); on(back, '[data-again]', () => { A.restart(prof); save(prof); APP.closeSheet(); }); return; }
    if (s.camped) { const { back } = notice(prof, 'Pause au camp', `<p class="adv-text">Tu souffles près du feu. Rien n'est perdu : ta route t'attend exactement où tu l'as laissée.</p><p class="adv-p"><b>${s.down ? s.down.n : 0} / 2</b> <span>objectifs faits pour repartir tout de suite. Sinon, 3 cœurs reviennent demain matin.</span></p>`, `${Object.keys(s.bag).some((k) => A.ITEM[k].use === 'heal') ? '<button type="button" class="gf-btn" data-bag>Manger une provision</button>' : ''}<button type="button" class="gf-btn alt" data-close>D'accord</button>`, { type: 'camp', r: s.region }); on(back, '[data-bag]', () => openBook(prof, 'bag')); return; }
    if (!s.node) { APP.toast('Cette histoire arrive bientôt'); return; }
    if (!s.actions) { const { back } = notice(prof, 'Reprends ton souffle', `<p class="adv-text">Chaque petit geste réel te fait avancer ici.</p><p class="adv-p"><b>${s.xpToNext} XP</b> <span>avant ta prochaine action.</span></p>`, '<button type="button" class="gf-btn" data-go>Voir mes objectifs</button><button type="button" class="gf-btn alt" data-close>Plus tard</button>', { type: 'repos', r: s.region }); on(back, '[data-go]', () => { APP.closeSheet(); location.hash = '#now'; setTimeout(() => { const h = document.querySelector('.tdy-goals, [data-slot="habits-today"]'); if (h) h.scrollIntoView({ block: 'start', behavior: still() ? 'auto' : 'smooth' }); }, 350); }); return; }
    const n = s.node, reg = u.regions[s.region], intro = s.step === 0 ? `<p class="adv-intro">${esc(s.region === 0 ? u.intro : reg.intro)}</p>` : '';
    const choice = (c, i) => { if (!A.STATS.includes(c.stat)) return `<button type="button" class="gf-btn adv-solo" data-c="${i}">${esc(c.label)}</button>`; const k = A.chance(prof, c.stat, c.dc); return `<button type="button" class="gf-btn alt adv-choice" data-c="${i}"><span class="adv-clabel">${esc(c.label)}</span><span class="adv-odds">${svg(STAT[c.stat].i)}<b>${STAT[c.stat].n}</b> <b>${sgn(k.total)}</b> <i>·</i> <b class="adv-pct" data-lv="${k.pct >= 65 ? 'hi' : k.pct >= 40 ? 'mid' : 'lo'}">${k.pct} %</b></span></button>`; };
    const back = APP.sheet(n.title, `<div class="gf adv-step"><div class="cb-cine">${stageHtml()}<div class="cb-panel"><div class="adv-line"><span class="adv-type">${TYPE[n.type] || ''}</span><span class="adv-line-r">${hearts(s.hearts, s.heartsMax)}</span></div>${intro}<p class="adv-text">${esc(n.text)}</p>${fxHtml(s.fx)}<div data-zone class="adv-choices">${n.choices.map(choice).join('')}</div>${s.map.tries ? '<p class="adv-p small">Deuxième essai : même en cas d\'échec, tu passeras.</p>' : ''}<div class="sr-only" aria-live="assertive" data-live></div></div></div></div>`);
    const sc = mountStage(back.querySelector('.adv-stage'), prof, { type: n.type, r: s.region, id: s.at, stat: (n.choices.find((c) => A.STATS.includes(c.stat)) || {}).stat }), zone = back.querySelector('[data-zone]'), live = back.querySelector('[data-live]');
    const host = back.querySelector('.adv-stage'), C = APP.combat, resume = C ? C.hold(host) : () => {}; // arrêt sur image pendant le choix
    let busy = false; zone.addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (!b || busy) return; busy = true; resume(); const r = A.choose(prof, +b.dataset.c); if (!r.ok) { APP.closeSheet(); openStep(prof); return; } save(prof); show(r); });
    function show(r) {
      const done = () => { if (!back.isConnected) return; let film = false; if (C) { if (r.roll) { film = C.fin(host, r.result); if (film) sc.clear(); } else if (r.items.length && A.ITEM[r.items[0]]) film = C.chest(host, A.ITEM[r.items[0]].rarity); } result(r); if (film) host.scrollIntoView({ block: 'start' }); };
      if (!r.roll) { done(); return; } zone.innerHTML = '<p class="adv-p adv-wait">Le dé roule… touche l\'image pour passer.</p>'; back.querySelector('.adv-stage').scrollIntoView({ block: 'nearest' });
      sc.roll(r.roll.die, r.result, A.state(prof).fast, done);
    }
    function result(r) {
      const s2 = A.state(prof), k = r.roll, sum = k ? k.mod + k.bonus : 0, good = r.passed === 'win'; const hb = back.querySelector('.adv-line-r'); if (hb) hb.innerHTML = hearts(r.hearts, r.max);
      const f = k ? `<p class="adv-sum"><b>${k.die}</b> <span>${sgn(sum).charAt(0)} ${Math.abs(sum)} (${STAT[k.stat].n})</span> <span>= ${k.total}</span> <span class="adv-need">il fallait ${k.dc}</span></p>` : '';
      const gains = [r.coins ? `<span class="adv-chip good">+${r.coins} pièces</span>` : '', r.lost ? `<span class="adv-chip bad">−${r.lost} cœur${r.lost > 1 ? 's' : ''}</span>` : '', r.healed ? '<span class="adv-chip good">Cœurs remplis</span>' : ''].join('');
      const extra = r.passed === 'mixed' ? '<p class="adv-p">Tu passes quand même, un peu de boue sur les bottes.</p>' : r.regionDone ? `<p class="adv-p"><b>Région franchie !</b> <span>${esc(r.ended ? '' : u.regions[Math.min(4, s2.region)].name)}</span></p>` : !r.hearts ? '<p class="adv-p">Plus de cœurs : retour au camp pour souffler.</p>' : '';
      const w = r.canReroll ? A.ITEM[r.canReroll] : null, more = s2.actions > 0 && !s2.camped;
      zone.innerHTML = `<div class="adv-result" data-r="${r.result}"><h3 tabindex="-1">${r.result === 'story' && r.items.length ? 'Trésor trouvé !' : RES[r.result]}</h3>${f}<p class="adv-text">${esc(r.text)}</p>${extra}${gains ? `<div class="adv-chips">${gains}</div>` : ''}${r.items.map(itemCard).join('')}<div class="adv-acts">${w ? `<button type="button" class="gf-btn" data-re>Relancer le dé</button>` : ''}${more || r.ended ? `<button type="button" class="gf-btn ${w ? 'alt' : ''}" data-more>${r.passed ? 'Continuer' : 'Réessayer'}</button>` : ''}<button type="button" class="gf-btn alt" data-close>Voir la carte</button></div></div>`;
      live.textContent = tr(RES[r.result]) + ' ' + tr(r.text); const h = zone.querySelector('h3'); if (h) { h.focus({ preventScroll: true }); zone.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' }); }
      on(zone, '[data-re]', () => { const q = A.reroll(prof); if (!q.ok) return; save(prof); show(q); }); on(zone, '[data-more]', () => openStep(prof)); if (good && LS.FX && LS.FX.burst && r.regionDone) { const b = back.querySelector('.adv-stage').getBoundingClientRect(); LS.FX.burst(b.left + b.width / 2, b.top + b.height / 2, { particles: 'petals', intensity: 2 }); }
    }
  }
  const fxHtml = (fx) => (fx.length ? `<ul class="adv-fx">${fx.map((f) => `<li class="${f.bad ? 'bad' : 'good'}"><b>${f.name}</b> <span>${sgn(f.v)}</span> <span>encore ${f.n} jet${f.n > 1 ? 's' : ''}</span></li>`).join('')}</ul>` : '');

  /* ---------- Dé du destin, coffre ---------- */
  const FATE = { brume: ['La brume s\'est posée sur toi', 'Tes 3 prochains jets ont −2. Deux objectifs dans la même journée la chassent.'], sac: ['Ton sac pèse un peu', 'Tes 2 prochains jets ont −1. Deux objectifs dans la même journée l\'allègent.'], repos: ['Ce repos t\'a fait du bien', 'Tes 3 prochains jets ont +1.'], none: ['Rien de cassé', 'La route t\'a simplement attendu. Tu reprends où tu en étais.'] };
  function openFate(prof) {
    const s = A.state(prof), f = s.fate; if (!f) { openStep(prof); return; } const gift = f.kind === 'gift';
    const { back, sc } = notice(prof, 'Te revoilà !', `<div data-zone><p class="adv-text">${gift ? 'Quelqu\'un a laissé un paquet pour toi au bord du sentier.' : 'La route a un peu changé en ton absence. Un dé va dire comment.'}</p>${gift ? '' : `<p class="adv-p">${f.dice === 2 ? 'Mode Héroïque : deux dés, le plus bas compte.' : 'Quoi qu\'il arrive, tu ne perds ni XP, ni objets, ni étape franchie.'}</p>`}<div class="adv-acts"><button type="button" class="gf-btn" data-roll>${gift ? 'Ouvrir le cadeau' : 'Lancer le dé du destin'}</button></div></div><div class="sr-only" aria-live="assertive" data-live></div>`, '', { type: gift ? 'tresor' : 'de', poster: true });
    on(back, '[data-roll]', () => {
      const r = A.rollFate(prof); if (!r.ok) { APP.closeSheet(); return; } save(prof); const zone = back.querySelector('[data-zone]'), live = back.querySelector('[data-live]');
      const end = () => { if (!back.isConnected) return; const T = r.kind === 'gift' ? ['Un cadeau de bienvenue', ''] : FATE[r.fx || 'none']; zone.innerHTML = `<div class="adv-result" data-r="${r.fx && A.FX[r.fx].bad ? 'fail' : 'win'}"><h3 tabindex="-1">${T[0]}</h3>${r.dice && r.dice.length > 1 ? `<p class="adv-p">Tes deux dés : ${r.dice.join(' et ')}</p>` : ''}${T[1] ? `<p class="adv-text">${T[1]}</p>` : ''}${r.item ? itemCard(r.item) : ''}<div class="adv-acts"><button type="button" class="gf-btn" data-more>Reprendre la route</button></div></div>`; live.textContent = T.map(tr).join('. '); zone.querySelector('h3').focus({ preventScroll: true }); on(zone, '[data-more]', () => openStep(prof)); };
      if (r.kind === 'gift') { end(); return; } zone.innerHTML = '<p class="adv-p adv-wait">Le dé roule… touche l\'image pour passer.</p>'; sc.roll(r.die, r.fx && A.FX[r.fx].bad ? 'fail' : 'win', s.fast, end);
    });
  }
  function openChest(prof) {
    const s = A.state(prof), r = A.openChest(prof); if (!r.ok) return; save(prof); const { back } = notice(prof, 'Un coffre sur ta route', `<div class="adv-result" data-r="crit"><h3>Trésor trouvé !</h3>${itemCard(r.item)}</div>`, '<button type="button" class="gf-btn" data-close>Ranger dans mon sac</button>', { type: 'tresor' }); if (APP.combat && A.ITEM[r.item]) APP.combat.chest(back.querySelector('.adv-stage'), A.ITEM[r.item].rarity);
  }

  /* =========================================================
     CARNET : carte des régions, sac, journal, options
     ========================================================= */
  const TABS = [['map', 'Carte'], ['bag', 'Sac'], ['log', 'Journal'], ['opt', 'Options']], KEY = { relic: 'Relique', charm: 'Charme', tool: 'Outil' };
  const wornHtml = (s, only) => Object.keys(KEY).filter((k) => !only || s.worn[k]).map((k) => `<div><dt>${KEY[k]}</dt><dd>${s.worn[k] ? A.ITEM[s.worn[k]].name : 'Rien pour le moment'}</dd></div>`).join('');
  const regionImg = (meta, r) => (r === 0 ? APP.worldImage(meta) : APP.sceneImage(['', 'nature', 'marche', 'course', 'calme'][r]));
  function openBook(prof, tab) {
    let cur = tab || 'map', sel = null; const back = APP.sheet('L\'Aventure', `<div class="adv-tabs" role="tablist" aria-label="Rubriques de l'aventure">${TABS.map(([k, l]) => `<button type="button" role="tab" class="gf-tab" id="adv-t-${k}" data-tab="${k}" aria-controls="adv-panel">${l}</button>`).join('')}</div><div class="gf adv-book" id="adv-panel" role="tabpanel"></div>`), box = back.querySelector('#adv-panel');
    const draw = () => {
      const s = A.state(prof), u = LS.AdventureData && LS.AdventureData[s.meta]; back.querySelectorAll('[data-tab]').forEach((b) => { const o = b.dataset.tab === cur; b.setAttribute('aria-selected', String(o)); b.tabIndex = o ? 0 : -1; }); box.setAttribute('aria-labelledby', 'adv-t-' + cur);
      if (cur === 'map') { box.innerHTML = `<h3 class="gf-title">${esc(u ? u.title : 'Carte')}</h3><ol class="adv-regions">${[0, 1, 2, 3, 4].map((r) => { const g = u && u.regions[r], n = A.ORDER.filter((id) => id[0] === String(r) && s.map.done[id]).length, open = r <= s.region, w = worldOf(r); return `<li class="${open ? '' : 'far'}"><span class="adv-mini">${APP.pic(regionImg(s.meta, r))}</span><div><b>${esc(g ? g.name : w ? w.name : '')}</b><span class="adv-steps" role="img" aria-label="${n} étapes sur 6">${[0, 1, 2, 3, 4, 5].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span><p>${open ? esc(g ? g.intro : '') : 'Encore dans la brume'}</p>${open && g ? `<p class="adv-boss"><span>Gardien</span> <b>${esc(g.boss)}</b></p>` : ''}</div></li>`; }).join('')}</ol>`; }
      else if (cur === 'bag') {
        const ids = A.ITEMS.filter((i) => s.bag[i.id]), it = sel && s.bag[sel] ? A.ITEM[sel] : null, act = it ? (it.slot ? [s.worn[it.slot] === it.id ? 'Retirer' : 'Porter', 'equip'] : it.use && it.use !== 'reroll' ? ['Utiliser', 'use'] : null) : null;
        box.innerHTML = `<h3 class="gf-title">Équipement</h3><dl class="adv-worn">${wornHtml(s)}</dl><div class="adv-line"><h3 class="gf-title">Sac</h3><span class="adv-cnt">${ids.length} sur ${A.ITEMS.length}</span></div>${ids.length ? `<ul class="adv-bag">${ids.map((i) => `<li><button type="button" data-it="${i.id}" data-rarity="${i.rarity}" aria-pressed="${sel === i.id}"><b>${esc(i.name)}</b>${s.bag[i.id] > 1 ? `<span data-notr>×${s.bag[i.id]}</span>` : ''}<em>${RAR[i.rarity]}</em></button></li>`).join('')}</ul>` : '<p class="adv-p">Ton sac est encore vide. Un coffre peut apparaître quand tu coches un objectif.</p>'}<div class="adv-detail" aria-live="polite">${it ? `<div><b>${it.name}</b><em>${KIND[it.kind]} · ${RAR[it.rarity]}</em><p>${it.text}</p></div>${act ? `<button type="button" class="gf-btn" data-act="${act[1]}">${act[0]}</button>` : ''}` : ids.length ? '<p class="adv-p">Touche un objet pour le voir de près.</p>' : ''}</div>`;
      } else if (cur === 'log') {
        const L = s.log.slice().reverse(), day = (k) => new Date(k + 'T12:00:00').toLocaleDateString(APP.LOC, { day: 'numeric', month: 'short' }), T = { fate: 'Dé du destin', chest: 'Coffre trouvé', gift: 'Cadeau de retour' };
        box.innerHTML = `<h3 class="gf-title">Journal de route</h3>${L.length ? `<ul class="adv-log">${L.map((l) => { const n = l.at ? A.nodeOf(l.m, l.at) : null, it = A.ITEM[l.it]; return `<li data-k="${esc(l.k)}"><time>${esc(day(l.d))}</time><div><b>${esc(n ? n.title : T[l.k] || '')}</b><span>${[RES[l.k] && l.k !== 'story' ? `<span>${RES[l.k]}</span>` : '', l.die ? `<span>Dé : ${+l.die}</span>` : '', l.fx && A.FX[l.fx] ? `<span>${A.FX[l.fx].name}</span>` : '', it ? `<span>${it.name}</span>` : ''].filter(Boolean).join(' · ')}</span></div></li>`; }).join('')}</ul>` : '<p class="adv-p">La première page t\'attend.</p>'}`;
      } else {
        const nf = APP.notif ? APP.notif.get() || {} : null, tg = (k, l, v, x) => `<div class="adv-row"><label for="adv-o-${k}"><b>${l}</b>${x ? `<span>${x}</span>` : ''}</label><span class="toggle"><input type="checkbox" id="adv-o-${k}" data-o="${k}" ${v ? 'checked' : ''}><span></span></span></div>`;
        box.innerHTML = `<h3 class="gf-title">Mode de jeu</h3>${modesHtml(s.mode)}<h3 class="gf-title">Repos</h3><p class="adv-p">Maladie, garde, vacances : rien ne se dégrade et aucun rappel ne part.</p>${s.resting ? `${stageHtml()}<p class="adv-p"><b>En repos jusqu'au ${esc(new Date(s.rest.until + 'T12:00:00').toLocaleDateString(APP.LOC, { day: 'numeric', month: 'long' }))}</b></p><button type="button" class="gf-btn alt" data-wake>Reprendre maintenant</button>` : `<div class="adv-rest"><label for="adv-until">Dernier jour de repos</label><input type="date" id="adv-until" min="${A.dk()}" max="${A.shift(A.dk(), 60)}" value="${A.shift(A.dk(), 6)}"><button type="button" class="gf-btn alt" data-rest>Me reposer</button></div>`}<h3 class="gf-title">Confort</h3>${tg('fast', 'Dés rapides', s.fast, 'Montre le résultat sans animation.')}${nf ? `<h3 class="gf-title">Notifications</h3>${tg('on', 'Autoriser les notifications', nf.on, 'Deux par jour au plus, jamais la nuit.')}${nf.on ? tg('adv', 'Actions prêtes à jouer', nf.adv) + tg('chest', 'Coffre à ouvrir', nf.chest) + tg('fate', 'Rappel doux avant un dé du destin', nf.fate) : ''}` : ''}<h3 class="gf-title">Personnage</h3><button type="button" class="gf-btn alt" data-redo>${s.created ? 'Refaire mon personnage' : 'Créer mon personnage'}</button>`; const sg = box.querySelector('.adv-stage'); if (sg) mountStage(sg, prof, { type: 'repos' });
      }
    };
    back.addEventListener('keydown', (e) => { if (!e.target.closest('[role=tab]') || !/^Arrow(Left|Right)$/.test(e.key)) return; const i = TABS.findIndex(([k]) => k === cur); cur = TABS[(i + (e.key === 'ArrowRight' ? 1 : 3)) % 4][0]; draw(); back.querySelector('#adv-t-' + cur).focus(); });
    back.addEventListener('change', async (e) => { const k = e.target.dataset && e.target.dataset.o; if (!k) return; const v = e.target.checked; if (k === 'fast') { A.clean(prof).fast = v; save(prof); return; } const r = await APP.notif.set({ [k]: v }); if (back.isConnected) { if (k === 'on') draw(); if (v && r && !r[k]) APP.toast('Notifications refusées par l\'appareil'); } });
    back.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || !back.contains(b)) return; const d = b.dataset;
      if (d.tab) { cur = d.tab; draw(); } else if (d.it) { sel = d.it; draw(); const n = box.querySelector(`[data-it="${sel}"]`); if (n) n.focus({ preventScroll: true }); const q = box.querySelector('.adv-detail'); if (q) q.scrollIntoView({ block: 'nearest' }); }
      else if (d.act === 'equip') { A.equip(prof, sel); save(prof); draw(); } else if (d.act === 'use') { const r = A.useItem(prof, sel); if (r.ok) save(prof); APP.toast(r.ok ? 'C\'est fait' : { full: 'Tes cœurs sont déjà pleins', clear: 'Aucun malus à effacer', already: 'Déjà prêt pour ton prochain jet' }[r.reason] || 'Pas maintenant'); draw(); }
      else if (d.mode) { A.setMode(prof, d.mode); save(prof); draw(); } else if (d.rest != null) { const v = box.querySelector('#adv-until').value; if (A.setRest(prof, v)) { save(prof); draw(); APP.toast('Bon repos'); } else APP.toast('Choisis une date à venir'); } else if (d.wake != null) { A.setRest(prof, null); save(prof); draw(); } else if (d.redo != null) openCreate(prof);
    });
    draw(); return back;
  }

  /* =========================================================
     CARTES : « L'Aventure » (Quêtes) et fiche de personnage (Maintenant)
     ========================================================= */
  function drawCard(el, prof) {
    const s = A.state(prof), u = LS.AdventureData && LS.AdventureData[s.meta], g = u && u.regions[s.region], w = worldOf(s.region), name = g ? g.name : w ? w.name : 'L\'Aventure', off = s.created && !s.actions && !s.fate && !s.camped && !s.ended;
    const label = !s.created ? 'Créer mon personnage' : s.fate ? (s.fate.kind === 'gift' ? 'Ouvrir ton cadeau de retour' : 'Lancer le dé du destin') : s.ended ? 'Voir la fin de l\'histoire' : s.camped ? 'Au camp' : off ? 'Gagner une action' : `Jouer (${s.actions})`;
    const line = !s.created ? 'Une histoire qui avance avec tes vrais petits gestes. Commence par créer ton personnage.' : s.fate ? 'Te revoilà ! La route a un peu changé.' : s.ended ? 'Histoire terminée. Bravo !' : s.camped ? 'Tu reprends des forces près du feu.' : off ? `Encore ${s.xpToNext} XP avant ta prochaine action.` : s.node ? s.node.title : 'Cette histoire arrive bientôt.';
    const step = s.ended ? 6 : s.step, html = `<section class="gf adv-card" aria-label="L'Aventure"><div class="adv-map">${APP.pic(regionImg(s.meta, s.region))}${s.created ? `<span class="adv-steps" role="img" aria-label="${step} étapes sur 6">${[0, 1, 2, 3, 4, 5].map((i) => `<i class="${i < step ? 'on' : ''}"></i>`).join('')}</span>` : ''}</div><div class="adv-side"><h2 class="gf-title">${esc(name)}</h2><p class="adv-next">${s.created && !off && !s.fate && !s.camped && !s.ended && s.node ? `<span class="adv-type">${TYPE[s.node.type]}</span> ` : ''}<span>${esc(line)}</span></p>${s.created ? `<div class="adv-line">${hearts(s.hearts, s.heartsMax)}${s.resting ? '<span class="adv-chip">En repos</span>' : ''}</div>${fxHtml(s.fx)}` : ''}<div class="adv-acts">${s.chestReady && s.created ? '<button type="button" class="gf-btn adv-gold" data-chest>Ouvrir le coffre</button>' : ''}<button type="button" class="gf-btn" data-play>${label}</button><button type="button" class="gf-btn alt" data-book>Carnet</button></div></div></section>`;
    if (el._adv === html) return; el._adv = html; el.innerHTML = html; // rien n'a changé : on ne touche à rien
    on(el, '[data-play]', () => openStep(APP.active())); on(el, '[data-book]', () => openBook(APP.active())); on(el, '[data-chest]', () => openChest(APP.active()));
  }
  // Fiche : quatre morceaux comparés un à un ; seul celui qui a changé est réécrit (l'image et la statistique choisie restent en place)
  function drawChar(el, prof) {
    const s = A.state(prof), lvl = APP.levelOf ? APP.levelOf(prof.xp || 0) : 1, title = APP.titleOf ? APP.titleOf(lvl) : '', S0 = s.created ? null : A.startStats(prof), score = (k) => (S0 ? S0[k].score : s.stats[k].score);
    if (!el._char) {
      el.classList.add('gf', 'adv-char'); el.innerHTML = '<div class="adv-banner"></div><div class="adv-line adv-id"></div><div class="adv-stats"></div><p class="adv-hint" aria-live="polite">Touche une statistique pour savoir comment la faire monter.</p><div class="adv-gear"></div>'; el._char = {};
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button'), p = APP.active(); if (!b || !p) return; const k = b.dataset.st;
        if (k) { const q = A.state(p); el.querySelectorAll('[data-st]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); el.querySelector('.adv-hint').innerHTML = `<span>${STAT[k].how}</span>${q.created && q.stats[k].next ? ` <b>Encore ${q.stats[k].next} jour${q.stats[k].next > 1 ? 's' : ''} pour +1.</b>` : ''}`; }
        else if (b.dataset.create != null) openCreate(p); else if (b.dataset.bag != null) openBook(p, 'bag');
      });
    }
    const put = (sel, html) => { if (el._char[sel] === html) return false; el._char[sel] = html; el.querySelector(sel).innerHTML = html; return true; }, held = el.querySelector('[data-st][aria-pressed="true"]'), top = A.STATS.reduce((a, k) => (score(k) > score(a) ? k : a));
    put('.adv-banner', APP.pic(sceneOf(top)));
    put('.adv-id', `<div><h2>${esc(prof.name)}</h2><span>${esc(title)} · ${esc(APP.word('level', 'Niveau'))} ${lvl}</span></div>${s.created ? hearts(s.hearts, s.heartsMax) : ''}`);
    if (put('.adv-stats', A.STATS.map((k) => { const m = Math.floor((score(k) - 10) / 2), rl = s.worn.relic && [k, '*'].includes(A.ITEM[s.worn.relic].stat) ? 1 : 0; return `<button type="button" class="gf-stat" data-st="${k}" aria-pressed="false"><span class="adv-sname">${svg(STAT[k].i)}<span>${STAT[k].n}</span></span><span class="adv-sval"><b>${score(k)}</b><em>${sgn(m + rl)}</em></span><span class="gf-bar"><i style="width:${S0 ? 0 : s.stats[k].pct}%"></i></span></button>`; }).join('')) && held) el.querySelector(`[data-st="${held.dataset.st}"]`).setAttribute('aria-pressed', 'true');
    put('.adv-gear', s.created ? `${fxHtml(s.fx)}${wornHtml(s, true) ? `<dl class="adv-worn">${wornHtml(s, true)}</dl>` : ''}<button type="button" class="gf-btn alt" data-bag>Ouvrir mon sac</button>` : '<button type="button" class="gf-btn" data-create>Créer mon personnage</button>');
  }
  APP.slot('adventure', (el, prof) => drawCard(el, prof)); APP.slot('char-sheet', (el, prof) => drawChar(el, prof));

  /* ---------- Vie de l'app : XP, objectifs cochés, coffres ---------- */
  let timer = 0; const refresh = () => { clearTimeout(timer); timer = setTimeout(() => { const p = APP.active && APP.active(); if (!p) return; const a = document.querySelector('[data-slot="adventure"]'), c = document.querySelector('[data-slot="char-sheet"]'); if (a) drawCard(a, p); if (c) drawChar(c, p); }, 250); };
  APP.on('adv', refresh); APP.on('hero', refresh); APP.on('xp', refresh);
  APP.on('habit-done', (d) => {
    const prof = d && d.prof; if (!prof) return; const r = A.goalDone(prof, d.id); APP.store.save(); if (r.heart || r.chest || r.cleared || r.revived) APP.emit('adv', { prof }); if (!A.state(prof).created) return;
    const msg = r.chest ? 'Un coffre est apparu sur ta route !' : r.cleared ? 'La brume s\'est levée' : r.revived ? 'Tu reprends la route avec 3 cœurs' : ''; if (msg) setTimeout(() => APP.toast(msg), 2900); // laisse d'abord passer le message d'XP
  });
  APP.adventure = { open: () => openStep(APP.active()), book: (t) => openBook(APP.active(), t), create: () => openCreate(APP.active()), stage: mountStage };
})();
