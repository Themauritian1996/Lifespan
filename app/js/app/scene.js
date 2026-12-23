/* Lifespan — images peintes : outils communs et bandeau de progression (emplacement « scene » de Ma santé). Voir docs/CONTRATS-SCENES.md, lot V.
   APP.pic(src, classe) → <img> qui s'efface sans bruit si le fichier manque (le fond uni du conteneur reste) ;
   APP.worldImage(univers) → le monde peint, ou une scène du bon genre quand le personnage du tableau ne convient pas ;
   APP.calm() → vrai si rien ne doit bouger (animations réduites ou films coupés).
   Seule la préférence « scène masquée » est écrite, dans LS.Prefs (sceneHidden). */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {};

  /* ---------- Logique pure (testée dans tests/scene.test.mjs) ---------- */
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const METAPHORS = ['classic', 'tower', 'trail', 'space', 'garden'];
  const RANK_MAX = 8, STREAK_MAX = 7, SLOT_MAX = 6;
  // 'custom' (ou tout inconnu) → métaphore de base 'classic' ; un univers peut aussi donner base/baseMetaphor.
  function normMetaphor(u) {
    const m = u && typeof u === 'object' ? u.metaphor : u;
    if (METAPHORS.includes(m)) return m;
    const b = u && typeof u === 'object' ? (u.base || u.baseMetaphor) : null;
    return METAPHORS.includes(b) ? b : 'classic';
  }
  const levelOfXp = (xp) => Math.floor(Math.sqrt(Math.max(0, xp) / 60)) + 1;
  const rankOfLevel = (lvl) => Math.min(RANK_MAX, Math.floor((Math.max(1, lvl) - 1) / 2));
  // État de la scène à partir du profil. `deps` (optionnel) : { levelOf, rankIdx, streak, todayItems } fournis par LS.app.
  // Tolère un ancien profil (pas de prof.game, pas de xp…) : jamais d'exception.
  function sceneState(prof, deps, universe) {
    const d = deps || {}, p = prof || {};
    const xp = Math.max(0, +p.xp || 0);
    const level = Math.max(1, Math.floor((d.levelOf ? d.levelOf(xp) : levelOfXp(xp)) || 1));
    const rank = clamp(Math.floor(d.rankIdx ? d.rankIdx(level) : rankOfLevel(level)) || 0, 0, RANK_MAX);
    const from = 60 * Math.pow(rank * 2, 2), to = 60 * Math.pow(rank * 2 + 2, 2);
    const frac = rank >= RANK_MAX ? 1 : clamp((xp - from) / (to - from), 0, 1);
    let streak = 0; try { streak = Math.max(0, Math.floor(d.streak ? d.streak(p) : 0) || 0); } catch (e) { streak = 0; }
    let items = []; try { items = d.todayItems ? d.todayItems(p) || [] : []; } catch (e) { items = []; }
    const total = items.length, done = items.filter((i) => i && i.done).length;
    const slots = total ? Math.min(total, SLOT_MAX) : 0;
    const lit = !total ? 0 : done >= total ? slots : Math.min(Math.max(0, slots - 1), Math.floor((done / total) * slots));
    return {
      metaphor: normMetaphor(universe), level, rank, rankMax: RANK_MAX, frac, stage: Math.min(RANK_MAX, rank + frac),
      streak, streakLit: Math.min(STREAK_MAX, streak), done, total, slots, lit
    };
  }
  const lcFirst = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);
  // Phrase unique : infobulle ET aria-label. words = { level, rank, streak, habit } (mots de l'univers) ; lang 'fr' | 'en'.
  function sceneText(st, words, lang, rankName) {
    const en = lang === 'en', w = words || {};
    const level = w.level || (en ? 'Level' : 'Niveau'), rank = lcFirst(w.rank || (en ? 'rank' : 'rang'));
    const streak = lcFirst(w.streak || (en ? 'streak' : 'série')), habit = lcFirst(w.habit || (en ? 'habit' : 'habitude'));
    const days = en ? (st.streak === 1 ? 'day' : 'days') : (st.streak === 1 ? 'jour' : 'jours');
    const habits = st.total > 1 ? (w.habits ? lcFirst(w.habits) : habit + 's') : habit;
    const hab = st.total
      ? st.done + '/' + st.total + ' ' + habits + (en ? ' today' : " aujourd'hui")
      : (en ? 'no ' + (w.habits ? lcFirst(w.habits) : habit + 's') + ' today' : 'aucune ' + habit + " aujourd'hui");
    return level + ' ' + st.level + ' · ' + rank + ' ' + (rankName || '') + ' · ' + streak + ' ' + st.streak + ' ' + days + ' · ' + hab;
  }

  // Moment de la journée selon l'heure locale (0..24, décimales acceptées) : aube 5–8 h, jour 8–18 h, coucher 18–21 h, nuit sinon.
  function timeOfDay(hour) {
    const h0 = +hour;
    if (!isFinite(h0)) return 'day';
    const h = ((h0 % 24) + 24) % 24;
    return h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 18 ? 'day' : h >= 18 && h < 21 ? 'dusk' : 'night';
  }
  // Région nommée du rang actuel (0..10 → rang 1..11) : lit LS.Univers ou universe.worlds s'ils existent.
  function worldOf(universe, rankIdx) {
    if (LS.Univers && typeof LS.Univers.worldForRankIdx === 'function') {
      try { return LS.Univers.worldForRankIdx(universe, rankIdx); } catch (e) { /* repli ci-dessous */ }
    }
    const list = universe && Array.isArray(universe.worlds) ? universe.worlds : null;
    if (!list || !list.length) return null;
    const v = +rankIdx, r = (isFinite(v) ? Math.max(0, Math.floor(v)) : 0) + 1;
    return list.find((w) => w && r >= (w.minRank || (w.ranks && w.ranks[0]) || 1) && r <= (w.maxRank || (w.ranks && w.ranks[1]) || 11)) || list[0];
  }
  LS.sceneLogic = { METAPHORS, normMetaphor, sceneState, sceneText, RANK_MAX, STREAK_MAX, SLOT_MAX, timeOfDay, worldOf };

  if (!APP.slot) return; // contexte de test sans interface

  /* ---------- Outils communs ---------- */
  const { esc } = APP, A = 'assets/film/';
  document.addEventListener('error', (e) => { const n = e.target; if (n && n.matches && n.matches('img[data-pic]')) n.hidden = true; }, true);
  const genre = () => (LS.Film && LS.Film.genre ? LS.Film.genre() : 'x');
  APP.pic = (src, cls) => (src ? `<img class="${cls || 'pic'}" data-pic src="${esc(src)}" alt="" loading="lazy" decoding="async">` : '');
  APP.calm = () => { try { return !!APP.reducedMotion() || LS.Prefs.get().film === 'off'; } catch (e) { return false; } };
  APP.sceneImage = (id) => (LS.Scenes ? LS.Scenes.image(id, genre()) : '');
  APP.worldImage = (meta) => {
    const m = normMetaphor({ metaphor: meta }), p = LS.FilmPlates && LS.FilmPlates[m === 'classic' ? 'classic/monde1' : m];
    return genre() === 'f' && p && p.who === 'm' && LS.Scenes ? APP.sceneImage('nature') : A + 'monde-' + m + '.webp';
  };

  /* ---------- Bandeau : le monde peint et une ligne de progression ---------- */
  const T = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);
  const isEn = () => !!(LS.i18n && LS.i18n.lang === 'en');
  const isHidden = () => { try { return !!LS.Prefs.get().sceneHidden; } catch (e) { return false; } };
  const setHidden = (v) => { try { LS.Prefs.set({ sceneHidden: !!v }); } catch (e) { /* préférence non enregistrée */ } };
  const EYE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/><path d="M4 4l16 16"/></svg>';
  const deps = () => ({ levelOf: APP.levelOf, rankIdx: APP.rankIdx, streak: APP.streak, todayItems: APP.todayItems });
  const words = () => {
    const en = isEn();
    const raw = (k, fr, enW) => APP.word(k, en ? enW : fr);
    const w = { level: raw('level', 'Niveau', 'Level'), rank: raw('rank', 'rang', 'rank'), streak: raw('streak', 'série', 'streak'), habit: raw('habit', 'habitude', 'habit') };
    if (!en) return w;
    // En anglais, les mots de l'univers passent par la traduction ; un mot propre à la personne (sans traduction) reste tel quel, sans « s » ajouté.
    const hRaw = w.habit;
    Object.keys(w).forEach((k) => { w[k] = T(w[k]); });
    if (hRaw !== 'habit' && w.habit === hRaw) w.habits = hRaw;
    return w;
  };
  let cur = null; // { el, prof } : un seul bandeau à l'écran
  function draw(focus) {
    const { el, prof } = cur; let html;
    if (isHidden()) html = `<div class="sc-collapsed"><button type="button" class="sc-show" data-sc-toggle>${esc(T('Afficher la scène'))}</button></div>`;
    else {
      const univ = APP.universe(), st = sceneState(prof, deps(), univ); let rn = ''; try { rn = APP.titleOf ? APP.titleOf(st.level) : ''; } catch (e) { rn = ''; }
      const w = worldOf(univ, st.rank), name = w ? (isEn() ? w.en || T(w.name) : w.name) : '', hide = esc(T('Masquer la scène'));
      html = `<section class="tile sc" aria-label="${esc(T('Scène de progression'))}"><div class="sc-stage">${APP.pic(APP.worldImage(st.metaphor))}<button type="button" class="sc-btn" data-sc-toggle aria-label="${hide}" title="${hide}">${EYE}</button></div>
        <div class="sc-band">${name ? `<b class="sc-world-name">${esc(name)}</b>` : ''}<span class="sc-text">${esc(sceneText(st, words(), isEn() ? 'en' : 'fr', T(rn)))}</span></div></section>`;
    }
    if (el._sc === html) return; el._sc = html; // rien n'a changé : l'image reste en place
    el.innerHTML = html;
    const b = el.querySelector('[data-sc-toggle]'); if (!b) return;
    b.addEventListener('click', () => { setHidden(!isHidden()); draw(true); }); if (focus) b.focus({ preventScroll: true });
  }
  APP.slot('scene', (el, prof) => { cur = { el, prof }; el._sc = null; draw(); });
  let timer = 0;
  const later = (d) => { clearTimeout(timer); timer = setTimeout(() => { if (!cur) return; if (!cur.el.isConnected) { cur = null; return; } if (d && d.prof) cur.prof = d.prof; draw(); }, 0); }; // laisse habits.js finir d'écrire
  ['habit-done', 'xp', 'level-up', 'universe', 'hero'].forEach((n) => APP.on(n, later));
})();
