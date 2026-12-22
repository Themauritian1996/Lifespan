/* Lifespan — écran de création du héros (APP.openHeroEditor). Voir docs/CONTRATS-UNIVERS-VIVANTS.md.
   Feuille « Mon héros » : aperçu animé (une seule boucle requestAnimationFrame, arrêtée quand la feuille se ferme,
   que l'onglet est caché ou que l'aperçu sort de l'écran), choix accessibles, sauvegarde dans prof.game.hero. */
(function () {
  const LS = window.LS, APP = LS && LS.app;
  if (!APP || !LS.Hero) return;
  const H = LS.Hero, esc = APP.esc;
  const tr = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);

  const GENDER_NAMES = { f: 'Féminin', m: 'Masculin', x: 'Neutre' };
  const genre = () => { try { const p = APP.active && APP.active(), g = p && p.game && p.game.hero && p.game.hero.g; return g === 'f' || g === 'm' ? g : 'x'; } catch (e) { return 'x'; } }; // avant le chargement des données : neutre
  // APP.accord(m, f, x) : choisit la forme selon le genre du héros.
  APP.accord = (m, f, x) => { const g = genre(); return g === 'f' ? f : g === 'm' ? m : x === undefined ? m : x; };
  // Accorde les titres écrits « Régulier·ère ». Neutre : forme inchangée. En anglais, les clés restent telles quelles.
  const fem = (w, s) => (s === 'ère' ? w.replace(/er$/, '') + s : s === 'rice' ? w.replace(/teur$/, '') + 'trice' : s === 'se' && /eur$/.test(w) ? w.slice(0, -1) + 'se' : w + s);
  APP.accordTitle = (s) => {
    if (typeof s !== 'string' || (LS.i18n && LS.i18n.lang === 'en') || genre() === 'x') return s;
    return s.replace(/(\p{L}+)·(\p{L}+)/gu, (all, w, suf) => APP.accord(w, fem(w, suf)));
  };
  const BODY_NAMES = { a: 'Fine', b: 'Moyenne', c: 'Large' };
  const HAIR_NAMES = { none: 'Aucune', short: 'Courte', long: 'Longue', curly: 'Bouclée', bun: 'Chignon', braid: 'Tresse' };
  const HAIR_COLORS = [['#1f1a17', 'Noir'], ['#4a2f1d', 'Brun'], ['#8a5a2b', 'Châtain'], ['#d9a441', 'Blond'], ['#b8481e', 'Roux'], ['#c9c9c9', 'Gris'], ['#3a5fcd', 'Bleu'], ['#c2408f', 'Rose']];
  const MAIN_COLORS = [['#3a6fd0', 'Bleu'], ['#d64545', 'Rouge'], ['#2e9e6b', 'Vert'], ['#8a5cd6', 'Violet'], ['#e08a1e', 'Orange'], ['#2a2f3a', 'Anthracite'], ['#d4b021', 'Jaune'], ['#1a9a9a', 'Turquoise']];
  const OUTFIT_NAMES = { classic: 'blouse de labo', tower: 'armure et casque', trail: 'chapeau et poncho', space: 'combinaison spatiale', garden: 'kimono' };
  const POSE_NAMES = [['idle', 'Repos'], ['walk', 'Marche'], ['cheer', 'Joie'], ['victory', 'Victoire']];
  const colorName = (list, hex) => { const f = list.find((c) => c[0] === hex); return f ? f[1] : hex; };

  function tokens() {
    const cs = getComputedStyle(document.documentElement), g = (n, d) => (cs.getPropertyValue(n) || '').trim() || d;
    return { text: g('--text', '#111111'), accent: g('--accent', '#d9362b'), surface: g('--surface', '#ffffff'), muted: g('--muted', '#888888') };
  }
  function rankOf(prof) {
    try { return APP.rankIdx && APP.levelOf ? APP.rankIdx(APP.levelOf(prof.xp || 0)) : 0; } catch (e) { return 0; }
  }
  function describe(h, meta, gear) {
    const sep = LS.i18n && LS.i18n.lang === 'en' ? ': ' : ' : ';
    const parts = [
      tr('Mon héros') + sep + tr(GENDER_NAMES[h.g]).toLowerCase() + ', ' + tr('silhouette') + ' ' + tr(BODY_NAMES[h.body]).toLowerCase(),
      tr('teinte de peau') + ' ' + (h.skin + 1),
      h.hair === 'none' ? tr('sans cheveux') : tr('coiffure') + ' ' + tr(HAIR_NAMES[h.hair]).toLowerCase() + ', ' + tr(colorName(HAIR_COLORS, h.hairColor)).toLowerCase(),
      tr('tenue') + sep + tr(OUTFIT_NAMES[meta]) + ', ' + tr('couleur') + ' ' + tr(colorName(MAIN_COLORS, h.main)).toLowerCase(),
      tr('accessoire') + sep + (gear ? tr(gear.name) : tr('aucun'))
    ];
    return parts.join(', ') + '.';
  }

  /* ---------- Aperçu animé ---------- */
  function preview(canvas, state) {
    let raf = 0, visible = true, io = null;
    const t0 = performance.now();
    const paint = (now) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1), w = canvas.clientWidth || 200, hgt = canvas.clientHeight || 220;
      if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(hgt * dpr); }
      const ctx = canvas.getContext('2d'); if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, hgt);
      const still = APP.reducedMotion();
      const big = state.gear() === 'horse' || state.gear() === 'ring';
      H.draw(ctx, { x: w / 2 + (state.gear() === 'horse' ? 18 : 0), y: hgt - 14, h: Math.min(hgt * (big ? 0.62 : 0.68), w * 0.9), hero: state.hero, metaphor: state.meta, rank: state.rank, pose: state.pose, t: still ? undefined : now - t0, colors: tokens() });
    };
    const loop = (now) => {
      raf = 0;
      if (!canvas.isConnected) { stop(); return; }
      paint(now);
      if (!APP.reducedMotion() && visible && !document.hidden) raf = requestAnimationFrame(loop);
    };
    const start = () => { if (!raf && canvas.isConnected) raf = requestAnimationFrame(loop); };
    const onVis = () => { if (!canvas.isConnected) return stop(); if (!document.hidden) start(); };
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; document.removeEventListener('visibilitychange', onVis); if (io) io.disconnect(); }
    document.addEventListener('visibilitychange', onVis);
    if ('IntersectionObserver' in window) { io = new IntersectionObserver((es) => { if (!canvas.isConnected) return stop(); visible = es.some((e) => e.isIntersecting); if (visible) start(); }); io.observe(canvas); }
    start();
    return { redraw: () => { if (!canvas.isConnected) return stop(); if (APP.reducedMotion() || !raf) paint(performance.now()); start(); }, stop };
  }

  /* ---------- Feuille ---------- */
  function openHeroEditor() {
    const prof = APP.active && APP.active();
    if (!prof) { APP.toast('Crée d\'abord un profil'); return; }
    const u = APP.universe(), meta = H.metaphorOf(u), rank = rankOf(prof);
    const hero = H.clean(prof.game && prof.game.hero);
    const state = { hero, meta, rank, pose: 'idle', gear: () => hero.gear[meta] || null };
    const rankWord = APP.word('rank', 'rang');
    const gearList = H.GEAR[meta];
    const btn = (attrs, label, pressed, extra) => `<button type="button" class="hero-opt${extra || ''}" ${attrs} aria-pressed="${pressed ? 'true' : 'false'}">${label}</button>`;
    const sw = (group, val, hex, label, pressed) => `<button type="button" class="hero-sw" data-${group}="${esc(val)}" aria-pressed="${pressed ? 'true' : 'false'}" aria-label="${esc(label)}" title="${esc(label)}" style="background:${esc(hex)}"></button>`;
    const group = (title, inner, cls) => `<fieldset class="hero-group"><legend>${esc(title)}</legend><div class="${cls || 'hero-opts'}">${inner}</div></fieldset>`;
    const lockTxt = (g) => esc(tr('Débloqué au') + ' ' + String(tr(rankWord)).toLowerCase() + ' ' + (g.rank + 1) + (APP.rankName ? ' · ' + APP.rankName(g.rank) : ''));
    const gearBtns = btn('data-gear=""', esc('Aucun'), !state.gear()) + gearList.map((g) => {
      const open = g.rank <= rank;
      return open ? btn(`data-gear="${esc(g.id)}"`, esc(g.name), state.gear() === g.id)
        : `<button type="button" class="hero-opt locked" data-gear-locked="${esc(g.id)}" aria-disabled="true" aria-describedby="hero-lock-${esc(g.id)}">${esc(g.name)}<span class="hero-lock" id="hero-lock-${esc(g.id)}">${lockTxt(g)}</span></button>`;
    }).join('');
    const body = `<div class="hero-edit">
      <div class="hero-stage">
        <canvas class="hero-preview" role="img" width="200" height="230"></canvas>
        <div class="hero-poses" role="group" aria-label="Pose de l'aperçu">${POSE_NAMES.map(([id, n]) => btn(`data-pose="${id}"`, esc(n), id === 'idle', ' sm')).join('')}</div>
      </div>
      <div class="hero-choices">
        ${group('Personnage', H.GENDERS.map((k) => btn(`data-g="${k}"`, esc(GENDER_NAMES[k]), hero.g === k)).join(''))}
        ${group('Silhouette', H.BODIES.map((b) => btn(`data-body="${b}"`, esc(BODY_NAMES[b]), hero.body === b)).join(''))}
        ${group('Teinte de peau', H.SKINS.map((hex, i) => sw('skin', i, hex, 'Teinte ' + (i + 1), hero.skin === i)).join(''), 'hero-opts swatch-row')}
        ${group('Coiffure', H.HAIRS.map((k) => btn(`data-hair="${k}"`, esc(HAIR_NAMES[k]), hero.hair === k)).join(''))}
        ${group('Couleur des cheveux', HAIR_COLORS.map(([hex, n]) => sw('hcol', hex, hex, n, hero.hairColor === hex)).join(''), 'hero-opts swatch-row')}
        ${group('Couleur principale', MAIN_COLORS.map(([hex, n]) => sw('main', hex, hex, n, hero.main === hex)).join(''), 'hero-opts swatch-row')}
        ${group('Accessoire · ' + (u && u.name ? u.name : ''), gearBtns)}
        <p class="small hero-note">Les accessoires se débloquent au fil de ta progression, grâce à tes habitudes.</p>
      </div>
    </div>
    <div class="sheet-foot"><button class="btn" type="button" data-hero-cancel>Annuler</button><button class="btn primary" type="button" data-hero-save>Enregistrer</button></div>`;
    const back = APP.sheet('Mon héros', body);
    const canvas = back.querySelector('.hero-preview');
    const pv = preview(canvas, state);
    const label = () => { const g = gearList.find((x) => x.id === state.gear()); canvas.setAttribute('aria-label', describe(hero, meta, g)); };
    label();
    const press = (sel, match) => back.querySelectorAll(sel).forEach((b) => b.setAttribute('aria-pressed', match(b) ? 'true' : 'false'));
    back.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || !back.contains(b)) return;
      const d = b.dataset;
      if (d.pose) { state.pose = d.pose; press('[data-pose]', (x) => x.dataset.pose === d.pose); }
      else if (d.g) { hero.g = d.g; press('[data-g]', (x) => x.dataset.g === d.g); }
      else if (d.body) { hero.body = d.body; press('[data-body]', (x) => x.dataset.body === d.body); }
      else if (d.skin != null) { hero.skin = +d.skin; press('[data-skin]', (x) => x.dataset.skin === d.skin); }
      else if (d.hair) { hero.hair = d.hair; press('[data-hair]', (x) => x.dataset.hair === d.hair); }
      else if (d.hcol) { hero.hairColor = d.hcol; press('[data-hcol]', (x) => x.dataset.hcol === d.hcol); }
      else if (d.main) { hero.main = d.main; press('[data-main]', (x) => x.dataset.main === d.main); }
      else if (d.gear != null) { if (d.gear) hero.gear[meta] = d.gear; else delete hero.gear[meta]; press('[data-gear]', (x) => x.dataset.gear === d.gear); }
      else if (d.gearLocked) { const g = gearList.find((x) => x.id === d.gearLocked); APP.toast(tr(g ? g.name : '') + ' · ' + ((b.querySelector('.hero-lock') || {}).textContent || '')); return; }
      else if (d.heroCancel != null) { pv.stop(); APP.closeSheet(); return; }
      else if (d.heroSave != null) { save(prof, hero); pv.stop(); return; }
      else return;
      label(); pv.redraw();
    });
    return back;
  }

  function save(prof, hero) {
    const g = prof.game && typeof prof.game === 'object' ? prof.game : (prof.game = {});
    g.hero = H.clean(hero);
    APP.store.save();
    APP.closeSheet();
    APP.emit('hero', { prof });
    if (APP.render) APP.render(); // les rangs et titres suivent le genre choisi
    APP.toast('Héros enregistré');
  }

  APP.openHeroEditor = openHeroEditor;

  /* Bouton « Mon héros » dans l'onglet Quêtes (emplacement quests-actions de view-quests.js). */
  if (APP.slot) APP.slot('quests-actions', (el) => {
    el.innerHTML = '<button type="button" class="btn sm hero-open" data-hero-open>' + APP.icon('user') + '<span>' + (LS.i18n && LS.i18n.t ? LS.i18n.t('Mon héros') : 'Mon héros') + '</span></button>';
    el.firstChild.addEventListener('click', openHeroEditor);
  });
})();
