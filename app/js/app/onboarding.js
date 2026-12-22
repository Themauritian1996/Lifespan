/* Lifespan — étape univers et thème après la création du profil. Voir docs/CONTRATS-PROFIL-OBJECTIFS-IA.md (A3).
   Donnée : prof.game.onboarded = true (créée à la demande, jamais d'erreur sur un ancien profil sans `game`).
   Partie pure : LS.Onboarding (testée dans tests/onboarding.test.mjs). */
(function () {
  const LS = window.LS = window.LS || {};
  const isObj = (o) => o != null && typeof o === 'object' && !Array.isArray(o);

  /* ---------- Logique pure ---------- */
  const THEMES = [['system', 'Système'], ['dark', 'Sombre'], ['light', 'Clair']];
  // Afficher l'étape : seulement pour un profil réel, nouveau, jamais déjà traité.
  function shouldShow(prof) {
    if (!isObj(prof) || prof.example) return false;
    return !(isObj(prof.game) && prof.game.onboarded === true);
  }
  function markDone(prof) {
    if (!isObj(prof)) return false;
    if (!isObj(prof.game)) prof.game = {};
    prof.game.onboarded = true;
    return true;
  }
  const cleanTheme = (t) => (THEMES.some((x) => x[0] === t) ? t : 'system');
  LS.Onboarding = { THEMES, shouldShow, markDone, cleanTheme };

  /* ---------- Interface (navigateur seulement) ---------- */
  const APP = LS.app;
  if (typeof document === 'undefined' || !APP || !APP.on || !LS.Univers) return;
  const U = LS.Univers, esc = (s) => APP.esc(s);
  let open = null; // { prof, backUniv, backTheme, saved }

  const isLight = () => {
    const t = document.documentElement.getAttribute('data-theme');
    if (t === 'light') return true;
    if (t === 'dark') return false;
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches);
  };
  const themeNow = () => { try { return cleanTheme((LS.Prefs.get() || {}).theme); } catch (e) { return 'system'; } };

  // Applique tout de suite l'univers au profil (le panneau Univers fait de même : prof.universe + APP.applyUniverse).
  function applyUniverse(prof, id) {
    const st = U.stateOf(prof);
    st.active = U.PRESET[id] || st.custom.some((u) => u.id === id) ? id : 'classic';
    prof.universe = { active: st.active, custom: st.custom };
    if (APP.applyUniverse) APP.applyUniverse(true);
    if (APP.refreshColors) APP.refreshColors(); else APP.render();
  }
  function applyTheme(t) {
    try { LS.Prefs.set({ theme: cleanTheme(t) }); } catch (e) { /* stockage indisponible : on garde le thème courant */ }
    APP.applySettings();
    if (APP.refreshColors) APP.refreshColors();
  }

  function cardsHTML(prof) {
    const st = U.stateOf(prof), mode = isLight() ? 'light' : 'dark';
    return U.PRESETS.map((p) => {
      const u = U.resolve(st, p.id), pal = U.paletteOf(u, mode);
      const style = `--m-bg:${pal.bg};--m-sf:${pal.surface};--m-ac:${pal.accent};--m-tx:${pal.text}`;
      const fx = `<span class="univ-fx" data-fx="${esc(u.fx.particles)}" data-int="${u.fx.intensity}" aria-hidden="true">${'<i></i>'.repeat(5)}</span>`;
      return `<button type="button" class="univ-card onb-card" data-onb-pick="${esc(u.id)}" aria-pressed="${u.id === st.active}"><span class="univ-mini onb-mini" aria-hidden="true" style="${style}"><b></b>${fx}</span><span class="univ-card-txt"><b>${esc(u.name)}</b><span class="xs muted">${esc((APP.accordTitle ? APP.accordTitle(u.role) : u.role))}</span></span></button>`;
    }).join('');
  }
  const themeHTML = () => `<div class="seg onb-theme" role="group" aria-label="Thème">${THEMES.map(([k, l]) => `<button type="button" data-onb-theme="${k}" aria-pressed="${themeNow() === k}">${esc(l)}</button>`).join('')}</div>`;

  function openStep(prof) {
    const body = `<p class="muted">Choisis l'ambiance de ton aventure. Tu peux changer à tout moment dans Réglages → Univers.</p>
      <div class="onb-grid" data-onb-grid>${cardsHTML(prof)}</div>
      <span class="label">Thème</span><div data-onb-themes>${themeHTML()}</div>
      <p class="xs"><button type="button" class="btn ghost sm onb-link" data-onb-own>Créer mon propre univers</button></p>
      <div class="row onb-actions"><button type="button" class="btn ghost" data-onb-later>Plus tard</button><button type="button" class="btn primary" data-onb-go>C'est parti</button></div>`;
    const back = APP.sheet('Choisis ton univers', body);
    open = { prof, backUniv: U.stateOf(prof).active, backTheme: themeNow(), saved: false };
    const st = open;
    const redraw = () => {
      const g = back.querySelector('[data-onb-grid]'); if (g) g.innerHTML = cardsHTML(prof);
      const t = back.querySelector('[data-onb-themes]'); if (t) t.innerHTML = themeHTML();
    };
    const revert = () => { applyUniverse(prof, st.backUniv); applyTheme(st.backTheme); };
    // Fermeture par la croix ou Échap : on garde Classique et le thème d'origine, comme « Plus tard ».
    const obs = new MutationObserver(() => {
      if (document.body.contains(back)) return;
      obs.disconnect();
      if (open === st) { if (!st.saved) revert(); open = null; }
    });
    obs.observe(document.body, { childList: true });
    back.addEventListener('click', (e) => {
      const pick = e.target.closest('[data-onb-pick]');
      if (pick) { applyUniverse(prof, pick.dataset.onbPick); redraw(); const b = back.querySelector('[data-onb-pick][aria-pressed="true"]'); if (b) b.focus({ preventScroll: true }); return; }
      const th = e.target.closest('[data-onb-theme]');
      if (th) { applyTheme(th.dataset.onbTheme); redraw(); const b = back.querySelector('[data-onb-theme][aria-pressed="true"]'); if (b) b.focus({ preventScroll: true }); return; }
      if (e.target.closest('[data-onb-later]')) { revert(); st.saved = true; APP.closeSheet(); return; }
      if (e.target.closest('[data-onb-own]')) { st.saved = true; APP.closeSheet(); APP.openSheet('profiles', { tab: 'univ' }); return; }
      if (e.target.closest('[data-onb-go]')) {
        st.saved = true; APP.store.save(); APP.toast('Univers enregistré');
        if (APP.openHeroEditor) {
          const bd = back.querySelector('.sheet-body');
          if (bd) {
            bd.innerHTML = `<p>C'est enregistré. Envie de personnaliser ton héros ?</p><div class="row onb-actions"><button type="button" class="btn ghost" data-onb-end>Plus tard</button><button type="button" class="btn primary" data-onb-hero>Personnaliser mon héros</button></div>`;
            const f = bd.querySelector('[data-onb-hero]'); if (f) f.focus({ preventScroll: true });
            return;
          }
        }
        APP.closeSheet(); return;
      }
      if (e.target.closest('[data-onb-end]')) { APP.closeSheet(); return; }
      if (e.target.closest('[data-onb-hero]')) { APP.closeSheet(); APP.openHeroEditor(); }
    });
  }

  APP.on('profile-created', (d) => {
    const prof = d && d.prof;
    if (!shouldShow(prof) || !APP.sheet) return;
    markDone(prof); try { APP.store.save(); } catch (e) { console.error('onboarding', e); }
    openStep(prof);
  });
  APP.openOnboarding = (prof) => { if (prof || APP.active()) openStep(prof || APP.active()); };
})();
