/* Lifespan — « Mon héros » : deux vrais portraits au choix et un prénom (APP.openHeroEditor). Voir docs/CONTRATS-SCENES.md, lot V.
   Seul prof.game.hero.g change ; les anciens réglages (coiffure, tenue…) restent dans le profil, sans être affichés.
   APP.heroChoice : les mêmes deux portraits, réutilisés par la création du personnage de L'Aventure. */
(function () {
  const LS = window.LS, APP = LS && LS.app;
  if (!APP || !LS.Hero) return;
  const H = LS.Hero, esc = APP.esc;

  const genre = () => { try { const p = APP.active && APP.active(), g = p && p.game && p.game.hero && p.game.hero.g; return g === 'f' || g === 'm' ? g : 'x'; } catch (e) { return 'x'; } }; // avant le chargement des données : neutre
  // APP.accord(m, f, x) : choisit la forme selon le genre du héros.
  APP.accord = (m, f, x) => { const g = genre(); return g === 'f' ? f : g === 'm' ? m : x === undefined ? m : x; };
  // Accorde les titres écrits « Régulier·ère ». Neutre : forme inchangée. En anglais, les clés restent telles quelles.
  const fem = (w, s) => (s === 'ère' ? w.replace(/er$/, '') + s : s === 'rice' ? w.replace(/teur$/, '') + 'trice' : s === 'se' && /eur$/.test(w) ? w.slice(0, -1) + 'se' : w + s);
  APP.accordTitle = (s) => {
    if (typeof s !== 'string' || (LS.i18n && LS.i18n.lang === 'en') || genre() === 'x') return s;
    return s.replace(/(\p{L}+)·(\p{L}+)/gu, (all, w, suf) => APP.accord(w, fem(w, suf)));
  };

  /* ---------- Choix : portraits et prénom ---------- */
  const card = (g, file, name, on) => `<button type="button" class="hero-card" data-g="${g}" aria-pressed="${on === g}"><span class="hero-pic">${APP.pic('assets/film/' + file + '.webp')}</span><b>${name}</b></button>`;
  APP.heroChoice = {
    html: (g, name) => `<div class="hero-two" role="group" aria-label="Personnage">${card('m', 'hero-heros-visage', 'Héros', g)}${card('f', 'hero-heroine-visage', 'Héroïne', g)}</div>
      <button type="button" class="hero-none" data-g="x" aria-pressed="${g === 'x'}">Sans préciser</button>
      <div class="field"><label for="hero-name">Prénom ou pseudo</label><input type="text" id="hero-name" maxlength="30" autocomplete="off" value="${esc(name || '')}"></div>`,
    bind(root, hero) { root.querySelectorAll('[data-g]').forEach((b) => b.addEventListener('click', () => { hero.g = b.dataset.g; root.querySelectorAll('[data-g]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); })); },
    name: (root) => { const i = root.querySelector('#hero-name'); return i ? i.value.trim().slice(0, 30) : ''; },
    save(prof, hero, name) {
      if (!prof.game || typeof prof.game !== 'object') prof.game = {};
      prof.game.hero = H.clean(hero); if (name) prof.name = name;
      APP.store.save(); APP.emit('hero', { prof });
      if (APP.render) APP.render(); // rangs, titres et images suivent le genre choisi
    }
  };

  function openHeroEditor() {
    const prof = APP.active && APP.active();
    if (!prof) { APP.toast('Crée d\'abord un profil'); return null; }
    const hero = H.clean(prof.game && prof.game.hero);
    const back = APP.sheet('Mon héros', `<div class="hero-edit">${APP.heroChoice.html(hero.g, prof.name)}</div>
      <div class="sheet-foot"><button class="btn" type="button" data-close>Annuler</button><button class="btn primary" type="button" data-hero-save>Enregistrer</button></div>`);
    APP.heroChoice.bind(back, hero);
    back.querySelector('[data-hero-save]').addEventListener('click', () => { const name = APP.heroChoice.name(back); APP.closeSheet(); APP.heroChoice.save(prof, hero, name); APP.toast('Héros enregistré'); });
    return back;
  }
  APP.openHeroEditor = openHeroEditor;

  /* Bouton « Mon héros » dans l'onglet Quêtes (emplacement quests-actions de view-quests.js). */
  if (APP.slot) APP.slot('quests-actions', (el) => {
    el.innerHTML = '<button type="button" class="btn sm hero-open" data-hero-open>' + APP.icon('user') + '<span>' + (LS.i18n && LS.i18n.t ? LS.i18n.t('Mon héros') : 'Mon héros') + '</span></button>';
    el.firstChild.addEventListener('click', openHeroEditor);
  });
})();
