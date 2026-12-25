/* Lifespan — page d'entrée : l'image peinte s'affiche à l'ouverture, avant le jeu. APP.titleGate(retour) rend une promesse :
   'go' (entrer), 'signin' (j'ai déjà un compte) ou '' (pas de page d'entrée cette fois).
   Une seule fois par visite ; jamais devant un lien direct (rappel, raccourci) ni si prefs.title = 'off'. */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {};
  const SEEN = 'lifespan.title', T = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);
  const seen = (v) => { try { if (v) sessionStorage.setItem(SEEN, '1'); return sessionStorage.getItem(SEEN) === '1'; } catch (e) { return !!APP.titleSeen; } };
  function wanted(hash) {
    if (LS.Prefs && LS.Prefs.get().title === 'off') return false;
    return !seen() && ['', '#', '#now'].includes(hash);
  }
  const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/></svg>';
  function gate(back) {
    if (!wanted(location.hash || '')) return Promise.resolve('');
    return new Promise((done) => {
      const app = document.getElementById('app'), el = document.createElement('section');
      el.className = 'ttl'; el.tabIndex = -1; el.setAttribute('aria-label', T('Page d’entrée'));
      el.innerHTML = `<picture class="ttl-art"><source media="(min-aspect-ratio: 1/1)" srcset="assets/film/titre-h.webp"><img src="assets/film/titre-v.webp" alt="" decoding="async"></picture>
        <div class="ttl-motes" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
        <div class="ttl-top"><h1 class="ttl-name"><img src="assets/film/titre-lifespan.webp" alt="Lifespan" width="1100" height="373"></h1><p class="ttl-tag">Change tes habitudes, un geste par jour, pour ta santé et ta longévité.</p><ul class="ttl-pills"><li>1 geste par jour</li><li>Monstres et quêtes</li><li>Données chiffrées</li></ul><p class="ttl-sci"><b>Fondé sur les données probantes (evidence-based)</b><span>174 sources scientifiques, 174 pays</span></p></div>
        <div class="ttl-act"><button type="button" class="ttl-go" data-ttl="go">${back ? 'Continuer' : 'Commencer'}</button>
          ${!back && LS.Cloud && LS.Cloud.enabled ? '<button type="button" class="ttl-alt" data-ttl="signup">Créer mon compte individuel</button><button type="button" class="ttl-link" data-ttl="signin">J\'ai déjà un compte</button>' : ''}
          ${LS.Music ? `<button type="button" class="ttl-alt ttl-mu" data-ttl="music">${NOTE}<span></span></button>` : ''}</div>`;
      const mu = el.querySelector('.ttl-mu'), P = () => LS.Prefs.get();
      const paint = () => { if (!mu) return; const on = LS.Music.mode() !== 'off'; mu.setAttribute('aria-pressed', String(on)); mu.querySelector('span').textContent = T(on ? 'Musique activée' : 'Musique coupée'); };
      paint();
      const img = el.querySelector('.ttl-art img'), show = () => el.classList.add('ready');
      if (img.complete && img.naturalWidth) show(); else { img.addEventListener('load', show); img.addEventListener('error', show); }
      if (app) app.inert = true;
      document.body.appendChild(el);
      document.documentElement.classList.add('ttl-on');
      el.focus({ preventScroll: true }); // la page entière : pas de cadre de sélection sur un bouton à l'arrivée
      let left = false;
      const leave = (how) => {
        if (left) return; left = true; seen(true); APP.titleSeen = true; // noté en sortant : un rechargement pour mise à jour garde la page
        if (app) app.inert = false;
        document.documentElement.classList.remove('ttl-on');
        done(how); el.classList.add('out');
        setTimeout(() => el.remove(), APP.reducedMotion && APP.reducedMotion() ? 0 : 460);
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-ttl]'), k = b ? b.dataset.ttl : 'go';
        if (k === 'music') { const on = LS.Music.mode() === 'off'; LS.Music.set({ music: on ? P().musicLast || 'auto' : 'off', musicLast: on ? P().musicLast : LS.Music.mode() }); paint(); return; }
        leave(k);
      });
      el.addEventListener('keydown', (e) => { if (e.target === el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); leave('go'); } });
    });
  }
  Object.assign(APP, { titleGate: gate, titleWanted: wanted });
})();
