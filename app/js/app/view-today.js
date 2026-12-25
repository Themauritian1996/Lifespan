/* Lifespan — écran Aujourd'hui (docs/CONTRATS-CHASSE.md) : un monstre, une barre de vie, trois objectifs, un toucher.
   Tout l'état vient de APP.quest (quest-app.js). L'écran se met à jour sur place : rien ne saute, le film ne redémarre pas.
   L'ancien écran Maintenant reste disponible sous APP.views.health. */
(function () {
  const LS = window.LS = window.LS || {}, APP = LS.app = LS.app || {};
  const plain = (o) => o != null && typeof o === 'object' && !Array.isArray(o);

  /* ---------- Logique pure (tests/today.test.mjs) ---------- */
  const gradeOf = (it) => (it && [0, 1, 2, 3].includes(it.grade) ? it.grade : it && it.done ? 3 : 0);
  // Retoucher le même bouton annule ; un autre bouton change le niveau
  const nextGrade = (cur, asked) => (cur === asked ? 0 : asked);
  const pctOf = (b) => (b && b.max > 0 ? Math.max(0, Math.min(1, (+b.hp || 0) / b.max)) : 0);
  // 'none' pas de but · 'rest' Repos · 'won' monstre apaisé, suite à lancer · 'fight' combat en cours
  const modeOf = (b, resting, hunting) => (!hunting ? 'none' : resting ? 'rest' : !b ? 'none' : b.won || b.settled ? 'won' : 'fight');
  // Tant que la signature ne change pas, la page n'est pas reconstruite
  const signature = (o) => [o.day || '', o.id, o.mode, o.mon || '', o.lvl || 0, (o.main || []).map((i) => i.key).join(','), (o.more || []).map((i) => i.key).join(','), o.look || ''].join('|');
  // Une phrase d'estimation, jamais une promesse : { kind:'gain', years } · 'smoke' tabac non précisé · 'quit' seul l'arrêt complet est chiffré · 'plain' rien de chiffré
  function projLine(p) { if (p && p.unsaid) return { kind: 'smoke' }; const h = p && p.hale, g = h && isFinite(h.now) && isFinite(h.kept) ? h.kept - h.now : 0; return g >= 0.05 ? { kind: 'gain', years: Math.round(g * 10) / 10 } : p && p.goal === 'smoke' && p.quit && p.quit.hale >= 0.05 ? { kind: 'quit', years: Math.round(p.quit.hale * 10) / 10 } : { kind: 'plain' }; }
  // Saisie du jour : seules les valeurs remplies et plausibles sont écrites, le reste du bilan est gardé
  const LIM = { steps: 50000, sleep: 14, active: 600, mood: 10, stress: 10 };
  function invalidEntry(form) {
    const bad = [];
    if (!plain(form)) return bad;
    Object.keys(LIM).forEach((k) => { const raw = form[k]; if (raw == null || String(raw).trim() === '') return; const v = parseFloat(String(raw).replace(',', '.')); if (!isFinite(v) || v < 0 || v > LIM[k]) bad.push(k); });
    return bad;
  }
  function mergeEntry(prev, form) {
    const out = Object.assign({}, plain(prev) ? prev : {}); let n = 0;
    Object.keys(LIM).forEach((k) => { const raw = form[k]; if (raw == null || String(raw).trim() === '') return; const v = parseFloat(String(raw).replace(',', '.')); if (!isFinite(v) || v < 0 || v > LIM[k]) return; if (out[k] === v) return; out[k] = v; n++; if (Array.isArray(out.auto)) out.auto = out.auto.filter((x) => x !== k); });
    if (!Array.isArray(out.quests)) out.quests = []; return { rec: out, changed: n };
  }
  const LOCK_MS = 450; // un double toucher ne compte qu'une fois
  LS.todayLogic = { gradeOf, nextGrade, pctOf, modeOf, signature, projLine, mergeEntry, invalidEntry, LOCK_MS };
  if (!APP.views || !APP.on || typeof document === 'undefined') return;

  /* ---------- Outils ---------- */
  const L = LS.todayLogic, T = (s) => (LS.i18n ? LS.i18n.t(s) : s), num = (s) => (LS.i18n && LS.i18n.plural ? LS.i18n.plural(s) : s), esc = (s) => APP.esc(s);
  const safe = (fn, d) => { try { const v = fn(); return v == null ? d : v; } catch (e) { console.error('aujourd’hui', e); return d; } };
  const resting = (p) => safe(() => !!LS.Adventure.isResting(p), false), hunting = (p) => safe(() => LS.Quest.isActive(p), false);
  const monster = (id) => { const M = LS.Quest && LS.Quest.MONSTERS; return M && Object.prototype.hasOwnProperty.call(M, id) ? M[id] : {}; };
  const STAT = { force: 'Force', vigueur: 'Vigueur', vitalite: 'Vitalité', esprit: 'Esprit', calme: 'Calme', lien: 'Lien' };
  const ICON = {
    vigueur: '<path d="M13 2 5 14h6l-1 8 9-13h-6z"/>', force: '<path d="M3 9v6M6 6v12M6 12h12M18 6v12M21 9v6"/>', vitalite: '<path d="M5 19C5 9 11 4 20 4c0 10-6 15-15 15zM5 19l8-8"/>',
    esprit: '<path d="M20 15A8 8 0 0 1 9 4a8 8 0 1 0 11 11z"/>', calme: '<path d="M3 9c3-3 6 3 9 0s6-3 9 0M3 16c3-3 6 3 9 0s6-3 9 0"/>', lien: '<path d="M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z"/>'
  };
  const statId = (s) => { const k = String((s && s.id) || s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return ICON[k] ? k : 'vitalite'; };
  const statOf = (it) => statId(it.stat || safe(() => LS.habitsLogic.statOf(it), ''));

  /* ---------- Lecture de l'état ---------- */
  function read(prof) {
    const has = hunting(prof) && !!APP.quest, b = has ? safe(() => APP.quest.battle(), null) : null, rest = resting(prof); // battle() répare aussi un état abîmé
    let t = APP.quest && APP.quest.today ? safe(() => APP.quest.today(), null) : null; if (!t) t = { main: [], more: safe(() => APP.todayItems(prof), []) };
    const mode = L.modeOf(b, rest, has), all = mode === 'none' ? { main: [], more: (t.main || []).concat(t.more || []) } : { main: (t.main || []).slice(0, 3), more: t.more || [] };
    const mon = b ? b.mon : ''; const look = LS.Scenes && LS.Film ? LS.Film.genre() + all.main.map((i) => LS.Scenes.of(prof, i)).join('.') : ''; // images affichées : héros et scènes choisies
    return Object.assign({ day: APP.todayKey(), id: prof.id, mode, b, mon, lvl: b ? b.lvl : 1, look }, all);
  }

  /* ---------- Scène : film qui boucle sur sa fin, sinon portrait dessiné ---------- */
  let stage = null; // { el, film, key }
  function dropStage() { if (stage && stage.pending) stage.pending.destroy(); if (stage && stage.film) stage.film.destroy(); stage = null; }
  // Le combat fait réagir le monstre affiché ; null s'il n'est pas (encore) vivant
  APP.liveMonster = () => (stage && stage.live && !stage.busy && stage.el.isConnected && stage.live.ready() ? stage.live : null);
  function hold(on) { const f = stage && stage.film; if (!f || !f.node || f.node.tagName !== 'VIDEO') return; if (on) { f.off = true; f.node.pause(); } else { f.off = false; if (!document.hidden && f.node.isConnected) { const p = f.node.play(); if (p && p.catch) p.catch(() => {}); } } }
  function drawStage(root, st) {
    const cam = root.querySelector('.tdy-cam'); if (!cam) return; const pct = L.pctOf(st.b), asleep = st.mode === 'won' || st.mode === 'rest', key = [st.mode, st.mon, asleep ? 0 : Math.ceil(pct * 4), APP.reducedMotion()].join('|');
    const film = [st.mode, st.mon, APP.reducedMotion()].join('|'); if (APP.heroPrepare) APP.heroPrepare(st.main); if (stage && stage.el === cam && (stage.key === key || (stage.film && stage.filmKey === film))) return; dropStage(); cam.textContent = '';
    const off = safe(() => LS.Prefs.get().film === 'off', false), brume = st.mon === 'brume', keys = st.mode === 'none' ? ['home'] : st.mode === 'won' ? ['mon/' + st.mon + '/defaite', brume ? 'adv/paix' : ''] : st.mode === 'rest' ? ['repos/camp'] : ['mon/' + st.mon + '/rencontre', brume ? 'adv/gardien' : ''];
    const portrait = () => { if (!LS.Anime || !LS.Anime.monsterCanvas) return; if (st.mode === 'none') { ['golem', 'hibou', 'tempete'].forEach((m) => { const p = LS.FilmPlates && LS.FilmPlates['mon/' + m + '/rencontre']; if (p && p.poster) { const i = document.createElement('img'); i.src = p.poster; i.alt = ''; cam.appendChild(i); } else cam.appendChild(LS.Anime.monsterCanvas(m, { w: 360, h: 480 })); }); cam.classList.add('trio'); } else { const h = 480, w = Math.round(Math.max(480, Math.min(1500, (h * cam.clientWidth) / Math.max(1, cam.clientHeight)))); cam.appendChild(LS.Anime.monsterCanvas(st.mon, { w, h, ratio: pct, asleep })); } };
    cam.classList.remove('trio'); stage = { el: cam, film: null, key, filmKey: film }; const mine = stage, p = LS.Film ? LS.Film.pick(...keys.filter(Boolean)) : null; if (!p) { portrait(); return; }
    // Au repos : une image fixe (aucune vidéo en route sur la page). Un toucher rejoue le film une fois, puis l'image revient.
    const poster = () => { mine.film = safe(() => LS.Film.mount(cam, p, { still: true, onFail: () => { mine.film = null; if (stage === mine) portrait(); } }), null); if (!mine.film) portrait(); };
    poster(); const btn = root.querySelector('.tdy-play'); if (!btn) return; btn.hidden = off || !/\.(mp4|webm)$/.test(p.src);
    // Prêt pendant un film : il attend dessous la fin du film, puis repasse au-dessus de l'image
    const lift = () => { if (!mine.live) return; const n = mine.live.node; n.style.visibility = mine.busy ? 'hidden' : ''; if (!mine.busy && n !== cam.lastElementChild) cam.appendChild(n); };
    // Monstre vivant (LS.Reel) : ses réactions filmées attendent, invisibles, sur l'image ; sinon le toucher joue le film, comme avant
    if (st.mode === 'fight' && !off && LS.Reel) { const l = safe(() => LS.Reel.mount(cam, LS.Reel.monster(st.mon), { onReady: () => { if (stage === mine) { mine.live = l; lift(); } else l.destroy(); }, onFail: () => { mine.live = mine.pending = null; } }), null); mine.pending = l; }
    btn.onclick = () => {
      if (stage === mine && mine.live && !mine.busy) { if (!mine.live.busy() && !(APP.combat && APP.combat.busy())) { mine.live.poke(); if (LS.Sfx) LS.Sfx.play(st.mon + '-touche'); } return; }
      if (stage !== mine || mine.busy || (APP.combat && APP.combat.busy())) return; mine.busy = true; btn.hidden = true;
      const back = () => { if (!mine.busy) return; mine.busy = false; clearTimeout(tm); if (stage !== mine) return; const old = mine.film; poster(); const n = mine.film && mine.film.node, end = () => { if (old && old !== mine.film) old.destroy(); }; if (n && n.tagName === 'IMG' && !n.complete) { cam.appendChild(n); n.addEventListener('load', end, { once: true }); n.addEventListener('error', end, { once: true }); } else end(); lift(); btn.hidden = false; };
      const img = mine.film, tm = setTimeout(back, 14000), f = safe(() => LS.Film.mount(cam, Object.assign({}, p, { loop: false, loopFrom: 0, first: '' }), { onEnd: back, onFail: () => { mine.film = img; mine.busy = false; clearTimeout(tm); btn.hidden = !mine.live; lift(); } }), null);
      if (!f) { mine.busy = false; clearTimeout(tm); lift(); return; }
      mine.film = f; f.node.addEventListener('playing', () => { if (img && img.node !== f.node) img.destroy(); }, { once: true });
    };
  }

  /* ---------- Gabarits ---------- */
  const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;
  function goalHtml(it, i, mini) {
    const s = statOf(it), id = (mini ? 'tdm' : 'tdg') + i, b = (g, txt, cls) => `<button type="button" class="tdy-b ${cls}" id="${id}-${g}" data-g="${g}" ${g === 3 ? `data-k="${esc(it.key)}"` : ''} aria-pressed="false" aria-labelledby="${id}-${g} ${id}">${g === 3 ? '<span class="tdy-chk" aria-hidden="true">' + APP.icon('check') + '</span>' : ''}<span>${txt}</span></button>`;
    const canMini = !mini && !!(APP.coach && APP.coach.shrink);
    return `<li class="tdy-goal${mini ? ' mini' : ''}" data-key="${esc(it.key)}" data-stat="${s}">${mini || !LS.Scenes ? '' : `<button type="button" class="tdy-pic" data-pic aria-label="${esc(T('Changer l’animation'))}"><img alt="" src="${LS.Scenes.image(LS.Scenes.of(APP.active(), it), LS.Film ? LS.Film.genre() : 'x')}"></button>`}<p class="tdy-name">${mini || !LS.Scenes ? `<span class="tdy-ico">${svg(s)}</span>` : ''}<span id="${id}">${esc(it.label)}</span></p>${mini ? '' : `<p class="tdy-kind"><span class="sr-only">${STAT[s]}</span>${it.weak ? '<span class="tdy-weak">Point faible</span>' : ''}${canMini ? `<button type="button" class="tdy-mini-btn" data-mini="${esc(it.key)}" aria-expanded="false">2 min</button>` : ''}</p>`}
      <div class="tdy-btns" role="group" aria-labelledby="${id}">${b(3, 'Fait', 'main')}${mini ? '' : b(1, 'Un peu', 'part') + b(2, 'À moitié', 'part')}</div>${canMini ? '<div class="tdy-mini-box" hidden></div>' : ''}</li>`;
  }
  function headHtml(st) {
    const m = monster(st.mon), name = (st.b && st.b.name) || m.name || '';
    if (st.mode === 'none') return `<div class="tdy-foe start"><h1>Choisis ton but</h1><p>Un but, trois gestes par jour, un monstre à apaiser. Moins d’une minute pour commencer.</p><button type="button" class="gf-btn" data-t="goal">Choisir mon but</button></div>`;
    if (st.mode === 'rest') return `<div class="tdy-foe"><h1>Jour de repos</h1><p class="tdy-say">Rien ne presse. Le combat attend, ta série aussi.</p></div>`;
    if (st.mode === 'won') return `<div class="tdy-foe"><h1>${esc(name)}</h1><p class="tdy-say">Il dort, apaisé. Bravo.</p><button type="button" class="gf-btn" data-t="next">Monstre suivant</button></div>`;
    return `<div class="tdy-foe"><div class="tdy-top"><h1>${esc(name)}</h1><span class="tdy-day" data-notr></span></div>
      <div class="tdy-life"><div class="cb-bar lg" role="progressbar" aria-label="Vie du monstre" aria-valuemin="0"><i class="cb-lag"></i><i class="cb-now"></i></div><b class="tdy-hp" data-notr></b></div><p class="tdy-say tdy-talk"></p></div>`;
  }
  function entryHtml(prof) {
    const ci = (prof.checkins || {})[APP.todayKey()] || {}, v = (k) => (ci[k] == null ? '' : esc(ci[k]));
    return `<details class="tdy-fold" data-f="entry"><summary>Saisie du jour</summary><form class="tdy-form" autocomplete="off" novalidate><div class="field"><label for="tdy-steps">Pas</label><input type="number" inputmode="numeric" id="tdy-steps" name="steps" min="0" max="50000" step="100" value="${v('steps')}"></div><div class="field"><label for="tdy-sleep">Sommeil (h)</label><input type="number" inputmode="decimal" id="tdy-sleep" name="sleep" min="0" max="14" step="0.25" value="${v('sleep')}"></div><div class="field"><label for="tdy-active">Minutes actives</label><input type="number" inputmode="numeric" id="tdy-active" name="active" min="0" max="600" step="5" value="${v('active')}"></div><div class="field"><label for="tdy-mood">Humeur (0–10)</label><input type="number" inputmode="numeric" id="tdy-mood" name="mood" min="0" max="10" step="1" value="${v('mood')}"></div><div class="field"><label for="tdy-stress">Stress (0–10)</label><input type="number" inputmode="numeric" id="tdy-stress" name="stress" min="0" max="10" step="1" value="${v('stress')}"></div><button type="submit" class="btn primary">Enregistrer</button></form></details>`;
  }
  function hudHtml(prof, st) {
    const hasW = !!(prof.game && prof.game.wallet && typeof prof.game.wallet.coins === 'number');
    return `<header class="tdy-hud" aria-label="Statut du héros"><div class="tdy-hud-info"><span class="tdy-rank" data-notr></span><span class="tdy-hud-lvl" data-notr></span>${hasW ? '<span class="tdy-coins" data-notr></span>' : ''}</div><div class="tdy-hud-acts"><a class="tdy-pill" href="#widget">Widget</a><button type="button" class="tdy-pill" data-t="rest" aria-pressed="${st.mode === 'rest'}">${st.mode === 'rest' ? 'En repos' : 'Mode repos'}</button></div></header>`;
  }
  function build(view, prof, st) {
    const old = view.firstElementChild && view.firstElementChild.classList.contains('tdy') ? view.firstElementChild : null, opened = old ? Array.from(old.querySelectorAll('details[open]')).map((d) => d.dataset.f) : [];
    const a = document.activeElement, fk = old && old.contains(a) ? { k: a.closest('.tdy-goal') && a.closest('.tdy-goal').dataset.key, g: a.dataset.g, t: a.dataset.t } : null; dropStage();
    view.innerHTML = `<div class="tdy" data-sig="${esc(L.signature(st))}" data-day="${st.day}" data-mode="${st.mode}" data-mon="${esc(st.mon || '')}">
      ${hudHtml(prof, st)}
      <section class="tdy-hunt gf" aria-label="Combat du jour"><div class="tdy-stage"><div class="tdy-cam"></div><div class="tdy-ambient" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div><button type="button" class="tdy-play" aria-label="Animer la scène" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg></button></div>${headHtml(st)}</section>
      ${st.main.length ? `<section aria-label="Objectifs du jour"><h2 class="sr-only">Objectifs du jour</h2><div class="tdy-combo" aria-label="Objectifs complétés aujourd’hui"><span class="tdy-orbs" aria-hidden="true"><i></i><i></i><i></i></span><span class="tdy-combo-txt" data-notr></span></div><ul class="tdy-goals">${st.main.map((x, i) => goalHtml(x, i)).join('')}</ul></section>` : ''}
      <div class="tdy-line"><span class="tdy-streak" data-notr></span><span class="tdy-lvl" data-notr></span><div class="meter accent" role="progressbar" aria-label="Progression du niveau" aria-valuemin="0" aria-valuemax="100"><i></i></div></div>
      ${APP.coach ? '<button type="button" class="tdy-proj tdy-coach" data-t="coach"><span><b>Coach</b> <span data-notr data-coach></span></span>' + APP.icon('right') + '</button>' : ''}
      ${APP.coach && APP.coach.week ? '<section class="tdy-week" aria-label="Ma semaine"><div class="tdy-week-head"><h2>Ma semaine</h2><span class="tdy-week-badge" hidden>Bilan prêt</span><span class="tdy-week-days" data-notr></span></div><div class="tdy-wbars" aria-hidden="true"></div><p class="small muted tdy-week-txt" data-notr></p><button type="button" class="btn sm" data-t="week">Voir le bilan</button></section>' : ''}
      ${st.mode === 'none' ? '' : '<a class="tdy-proj" href="#longevity"><span data-notr></span>' + APP.icon('right') + '</a>'}
      ${st.more.length ? `<details class="tdy-fold" data-f="more"><summary><span>${st.mode === 'none' ? 'Habitudes du jour' : 'Autres habitudes'}</span><span class="tdy-count" data-notr></span></summary><ul class="tdy-goals mini">${st.more.map((x, i) => goalHtml(x, i, true)).join('')}</ul></details>` : ''}
      ${entryHtml(prof)}
      <p class="sr-only" role="status" data-tdy-live data-notr></p>
      ${prof.example ? '<p class="tdy-ex"><span>Profil exemple, chiffres fictifs.</span> <button class="btn sm" data-open="edit" data-new="1" type="button">Créer mon profil</button></p>' : ''}
    </div>`;
    const root = view.firstElementChild; opened.forEach((f) => { const d = root.querySelector(`details[data-f="${f}"]`); if (d) d.open = true; });
    if (fk) { const li = fk.k && Array.from(root.querySelectorAll('.tdy-goal')).find((x) => x.dataset.key === fk.k), b = li ? li.querySelector(`[data-g="${fk.g || 3}"]`) : fk.t ? root.querySelector('[data-t]') || root.querySelector('.tdy-b') : null; if (b) b.focus({ preventScroll: true }); }
    return root;
  }

  /* ---------- Mise à jour sur place ---------- */
  function setGrade(li, g) { if (li.dataset.grade === String(g)) return; li.dataset.grade = g; li.querySelectorAll('.tdy-b').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.g === g))); }
  const put = (el, s) => { if (el && el.dataset.v !== s) { el.dataset.v = s; el.textContent = s; } };
  // Phrase à trous : « Jour {a} sur {b} » est traduite entière, puis remplie
  const fill = (s, o) => num(T(s).replace(/\{(\w+)\}/g, (m, k) => o[k]));
  function patch(root, prof, st) {
    const items = {}; st.main.concat(st.more).forEach((i) => { items[i.key] = i; }); root.querySelectorAll('.tdy-goal').forEach((li) => { const it = items[li.dataset.key]; if (it && !locks.has(li.dataset.key + '!')) setGrade(li, L.gradeOf(it)); });
    const b = st.b; if (st.mode === 'fight') {
      const pct = L.pctOf(b), bar = root.querySelector('.cb-bar'), m = monster(st.mon), x = m.text || {}; bar.setAttribute('aria-valuemax', b.max); bar.setAttribute('aria-valuenow', b.hp); bar.querySelectorAll('i').forEach((i) => { i.style.transform = `scaleX(${pct})`; });
      put(root.querySelector('.tdy-hp'), b.hp + ' / ' + b.max + ' ' + T('PV')); put(root.querySelector('.tdy-day'), b.comeback ? T('Bon retour') : b.late || b.day > b.days ? T('Prends ton temps') : fill('Jour {a} sur {b}', { a: b.day, b: b.days })); put(root.querySelector('.tdy-say'), st.main.length && st.main.every((i) => L.gradeOf(i) === 3) ? T('C’est fait pour aujourd’hui. À demain !') : T((typeof b.text === 'string' && b.text) || (pct <= 0.25 ? x.low : pct <= 0.5 ? x.half : x.meet) || 'Chaque geste compte.'));
    }
    const n = safe(() => APP.streak(prof), 0), lvl = APP.levelOf(prof.xp), lo = APP.xpFor(lvl), pc = Math.round(Math.max(0, Math.min(1, (prof.xp - lo) / (APP.xpFor(lvl + 1) - lo))) * 100), me = root.querySelector('.tdy-line .meter');
    put(root.querySelector('.tdy-streak'), n > 0 ? fill('Série de {n} jour(s)', { n }) : T('Ta série commence aujourd’hui')); put(root.querySelector('.tdy-lvl'), T('Niveau') + ' ' + lvl); me.setAttribute('aria-valuenow', pc); me.firstElementChild.style.width = pc + '%';
    const rk = safe(() => (APP.rankInfo ? APP.rankInfo(prof.xp).name : ''), '');
    put(root.querySelector('.tdy-rank'), rk ? T(rk) : T('Héros'));
    put(root.querySelector('.tdy-hud-lvl'), T('Niv.') + ' ' + lvl);
    const coinsEl = root.querySelector('.tdy-coins');
    if (coinsEl && prof.game && prof.game.wallet) put(coinsEl, '🪙 ' + APP.f0(prof.game.wallet.coins || 0));
    const orbs = root.querySelectorAll('.tdy-orbs i'), doneMain = st.main.filter((i) => L.gradeOf(i) === 3).length;
    orbs.forEach((o, idx) => o.classList.toggle('on', idx < doneMain));
    const combo = root.querySelector('.tdy-combo-txt');
    if (combo) put(combo, st.main.length && doneMain >= st.main.length ? T('Journée complète !') : doneMain + ' / ' + st.main.length);
    const wkEl = root.querySelector('.tdy-week');
    if (wkEl && APP.coach && APP.coach.week) {
      const w = safe(() => APP.coach.week(prof), null);
      if (w) {
        const badge = wkEl.querySelector('.tdy-week-badge');
        if (badge) badge.hidden = !(new Date().getDay() === 0 || (w.proposal && w.proposal.kind !== 'keep'));
        put(wkEl.querySelector('.tdy-week-days'), w.active + ' / 7');
        put(wkEl.querySelector('.tdy-week-txt'), w.text || '');
        const barsBox = wkEl.querySelector('.tdy-wbars');
        if (barsBox && Array.isArray(w.counts)) {
          const mx = Math.max(1, ...w.counts), sig = w.counts.join(',');
          if (barsBox.dataset.v !== sig) {
            barsBox.dataset.v = sig;
            barsBox.innerHTML = w.counts.map((cnt) => `<i class="${cnt > 0 ? 'on' : ''}" style="height:${cnt ? Math.max(22, Math.round((cnt / mx) * 100)) : 14}%"></i>`).join('');
          }
        }
      }
    }
    const c = root.querySelector('.tdy-count'); if (c) c.textContent = st.more.filter((i) => L.gradeOf(i) === 3).length + ' / ' + st.more.length; drawStage(root, st);
  }
  let pjT = 0; function projection(root) { // calcul plus long : après l'affichage
    clearTimeout(pjT); const el = root.querySelector('a.tdy-proj span'); if (!el) return;
    pjT = setTimeout(() => { if (!el.isConnected || !APP.quest || !APP.quest.projection) return; const p = L.projLine(safe(() => APP.quest.projection(), null)); const y = { y: APP.f1(p.years || 0) }, avg = p.kind === 'gain' && APP.active().game.quick; put(el, p.kind === 'gain' ? fill('Si tu gardes ces habitudes : environ +{y} an(s) en bonne santé (estimation)', y) + (avg ? ' · ' + T('à partir de valeurs moyennes') : '') : p.kind === 'quit' ? fill('Avec un arrêt complet du tabac : environ +{y} an(s) en bonne santé (estimation)', y) : p.kind === 'smoke' ? T('Précise ton tabac pour voir ce qu’un arrêt changerait.') : T('Ce but compte pour ton quotidien ; le modèle ne le chiffre pas en années.')); }, el.dataset.v ? 250 : 40);
  }
  // Mot du coach : phrase locale tout de suite, version IA seulement si la personne l'a demandée
  function coach(root, prof) { const el = root.querySelector('[data-coach]'); if (!el || !APP.coach) return; const say = (s) => { if (s && el.isConnected) put(el, s); }; if (!el.dataset.v) say(safe(() => APP.coach.line(prof), '')); const p = safe(() => APP.coach.dayLine(prof), null); if (p && p.then) p.then(say, () => {}); }
  function viewToday(view, prof) {
    const st = read(prof), old = view.firstElementChild, same = old && old.classList.contains('tdy') && old.dataset.sig === L.signature(st), root = same ? old : build(view, prof, st);
    bind(view); patch(root, prof, st); projection(root); coach(root, prof);
  }
  // Rafraîchit l'écran s'il est affiché ; plusieurs événements d'affilée = une seule passe
  let rt = 0; function refresh() { clearTimeout(rt); rt = setTimeout(() => { const v = document.getElementById('view'), p = APP.active(); if (v && p && v.querySelector(':scope > .tdy')) viewToday(v, p); }, 0); }

  // Minuit passé, app restée ouverte ou revenue au premier plan : la page du nouveau jour remplace celle d'hier
  function newDay() { const r = document.querySelector('#view > .tdy'), p = APP.active(); if (!r || !p || r.dataset.day === APP.todayKey()) return false; viewToday(document.getElementById('view'), p); return true; }

  /* ---------- Gestes ---------- */
  const locks = new Set();
  function tap(btn) {
    const li = btn.closest('.tdy-goal'), key = li.dataset.key, asked = +btn.dataset.g; if (locks.has(key)) return; if (newDay()) { const k = Array.from(document.querySelectorAll('.tdy-goal')).find((x) => x.dataset.key === key), b = k && k.querySelector(`[data-g="${asked}"]`); if (b) tap(b); return; } const g = L.nextGrade(+li.dataset.grade || 0, asked), prof = APP.active(); if (!prof || !APP.quest || !APP.quest.mark) return;
    locks.add(key); locks.add(key + '!'); setTimeout(() => locks.delete(key), L.LOCK_MS); setGrade(li, g);
    if (g > 0 && !APP.reducedMotion()) {
      if (btn.animate) btn.animate([{ transform: 'scale(0.95)' }, { transform: 'scale(1)' }], { duration: 150, easing: 'ease-out' });
      if (LS.Motion && LS.Motion.xpFloat) LS.Motion.xpFloat(btn, g === 3 ? '+XP' : '+1');
      if (g === 3 && LS.Motion && LS.Motion.pulseGlow) LS.Motion.pulseGlow(li);
    }
    // Le bouton se peint d'abord, le calcul et le film suivent
    setTimeout(() => { locks.delete(key + '!'); if (APP.active() !== prof) return; safe(() => APP.quest.mark(key, g, btn, { exact: true }), null); refresh(); }, 24);
  }
  function openRestSheet(prof) {
    if (!APP.sheet || !LS.Adventure) return;
    const isRest = resting(prof), restObj = prof.game && prof.game.adv && prof.game.adv.rest, until = restObj && restObj.until ? restObj.until : '';
    const body = `<p class="small muted">${esc(T('Le mode repos protège ta série et met le combat en pause.'))}</p>`
      + (isRest
        ? `<p class="small"><b>${esc(T('Repos actif'))}</b>${until ? ` · <span data-notr>${esc(until)}</span>` : ''}</p><div class="tdy-rest-opts"><button type="button" class="btn primary" data-rest="off">${esc(T('Reprendre maintenant'))}</button></div>`
        : `<div class="tdy-rest-opts"><button type="button" class="btn" data-rest="0">${esc(T('Aujourd’hui'))}</button><button type="button" class="btn" data-rest="2">${esc(T('3 jours'))}</button><button type="button" class="btn" data-rest="6">${esc(T('7 jours'))}</button></div>`);
    const back = APP.sheet(T('Mode repos'), body);
    if (!back) return;
    back.addEventListener('click', (e) => {
      const rb = e.target.closest('[data-rest]'); if (!rb) return;
      const val = rb.dataset.rest;
      LS.Adventure.setRest(prof, val === 'off' ? null : LS.Adventure.shift(LS.Adventure.dk(), +val));
      APP.store.save(); APP.emit('adv', { prof }); APP.closeSheet(); refresh();
      APP.toast(val === 'off' ? T('De retour ! Bon courage.') : T('Mode repos activé. Ta série est protégée.'));
    });
  }
  function toggleMini(btn) {
    const li = btn.closest('.tdy-goal'), box = li && li.querySelector('.tdy-mini-box'), prof = APP.active();
    if (!box || !prof || !APP.coach || !APP.coach.shrink) return;
    const open = btn.getAttribute('aria-expanded') === 'true';
    if (open) { btn.setAttribute('aria-expanded', 'false'); box.hidden = true; return; }
    btn.setAttribute('aria-expanded', 'true'); box.hidden = false; box.innerHTML = `<p class="xs muted">${esc(T('Préparation…'))}</p>`;
    const key = btn.dataset.mini, it = (APP.todayItems(prof) || []).find((x) => x.key === key) || { key, label: li.querySelector('.tdy-name') ? li.querySelector('.tdy-name').textContent : '' };
    Promise.resolve(safe(() => APP.coach.shrink(prof, it), null)).then((r) => {
      if (!box.isConnected || box.hidden || btn.getAttribute('aria-expanded') !== 'true') return;
      const title = r && r.title ? r.title : T('Deux minutes suffisent pour garder l’habitude.');
      const why = r && r.why ? r.why : '';
      box.innerHTML = `<p class="small"><b>${esc(title)}</b>${why ? ` <span class="xs muted">${esc(why)}</span>` : ''}</p><button type="button" class="btn sm primary" data-mini-do="${esc(key)}">${esc(T('Fait (2 min)'))}</button>`;
    });
  }
  function saveEntry(form) {
    const vals = { steps: form.steps.value, sleep: form.sleep.value, active: form.active ? form.active.value : '', mood: form.mood ? form.mood.value : '', stress: form.stress ? form.stress.value : '' };
    if (L.invalidEntry(vals).length) { APP.toast(T('Certaines valeurs dépassent les limites autorisées.')); return; }
    const prof = APP.active(), k = APP.todayKey(), prev = (prof.checkins || {})[k], r = L.mergeEntry(prev, vals); if (!r.changed) { APP.toast('Rien de nouveau à enregistrer'); return; }
    const manual = plain(prev) && Object.keys(prev).some((f) => f !== 'auto' && f !== 'quests' && prev[f] != null && !(prev.auto || []).includes(f)) || !!(prev && (prev.quests || []).length); prof.checkins[k] = r.rec; APP.emit('checkin', { prof, day: k });
    if (!manual) { APP.addXP(prof, 20 + APP.habitsMet(r.rec) * 10, 'Saisie du jour'); APP.award(prof, 'checkin_1'); } else APP.toast('Saisie enregistrée'); APP.checkBadges(prof); APP.store.save(); APP.invalidate(); refresh();
  }
  function bind(view) {
    if (view._tdy) return; view._tdy = true;
    view.addEventListener('click', (e) => {
      const mdo = e.target.closest('.tdy [data-mini-do]');
      if (mdo) { const li = mdo.closest('.tdy-goal'), mbtn = li && li.querySelector('[data-mini]'), mbox = li && li.querySelector('.tdy-mini-box'), gbtn = li && li.querySelector('.tdy-b[data-g="1"]'); if (mbtn) mbtn.setAttribute('aria-expanded', 'false'); if (mbox) mbox.hidden = true; if (gbtn) tap(gbtn); return; }
      const mb = e.target.closest('.tdy [data-mini]'); if (mb) { toggleMini(mb); return; }
      const b = e.target.closest('.tdy .tdy-b'); if (b) { tap(b); return; }
      const pic = e.target.closest('.tdy [data-pic]'); if (pic) { const k = pic.closest('.tdy-goal').dataset.key, p = APP.active(), it = (APP.todayItems(p) || []).find((x) => x.key === k); if (it && APP.pickScene) APP.pickScene(p, it); return; }
      const t = e.target.closest('.tdy [data-t]'); if (!t || t.disabled) return;
      if (t.dataset.t === 'coach') { APP.coach.open(); return; }
      if (t.dataset.t === 'week') { APP.coach.open({ tab: 'week' }); return; }
      if (t.dataset.t === 'rest') { openRestSheet(APP.active()); return; }
      if (t.dataset.t === 'goal') { if (APP.pickGoal) APP.pickGoal(); else if (APP.openGoalSheet) APP.openGoalSheet(APP.active()); }
      if (t.dataset.t === 'next') { t.disabled = true; if (APP.combat) APP.combat.advance(); refresh(); setTimeout(() => { t.disabled = false; }, 600); }
    });
    view.addEventListener('submit', (e) => { const f = e.target.closest('.tdy-form'); if (f) { e.preventDefault(); saveEntry(f); } });
  }
  ['hunt', 'hunt-win', 'hunt-start', 'habit-done', 'quest-done', 'checkin', 'missions', 'rewards', 'xp', 'adv'].forEach((ev) => APP.on(ev, refresh));
  APP.on('combat-scene', (d) => hold(!!(d && d.open))); APP.on('render', (d) => { if (d && d.route !== 'now') dropStage(); });
  if (document.addEventListener) document.addEventListener('visibilitychange', () => { if (!document.hidden) newDay(); });
  if (typeof setInterval === 'function' && APP.store) setInterval(() => { if (!document.hidden) newDay(); }, 30000);
  if (APP.views.now && !APP.views.health) APP.views.health = APP.views.now;
  APP.views.now = viewToday; APP.viewToday = viewToday;
})();
