/* Lifespan — musique : morceaux originaux en boucle (assets/son). Coupée par défaut ; part seulement après un geste, s'arrête quand l'app est cachée.
   Préférences : music = 'off' | 'auto' (selon le moment) | identifiant ; musicVol = 0…1. */
(function () {
  const LS = window.LS, APP = LS && LS.app;
  if (!APP || !APP.on) return;
  const TRACKS = [
    { id: 'mus-chemin', title: 'Le long chemin', dur: 118.85, mood: 'Marche tranquille, luth et flûte' },
    { id: 'mus-aube', title: 'Aube sur la plaine', dur: 118.7, mood: 'Harpe et cordes, lumineux' },
    { id: 'mus-veillee', title: 'Veillée au coin du feu', dur: 118.6, mood: 'Valse intime, violoncelle' },
    { id: 'mus-combat', title: 'L\'épreuve', dur: 120.5, mood: 'Combat, violon et tambours' },
    { id: 'mus-nuit', title: 'Sous les étoiles', dur: 113.2, mood: 'Très calme, boîte à musique et harpe' },
    { id: 'mus-fete', title: 'Fête au village', dur: 118.78, mood: 'Danse enjouée, sifflet et luth' }
  ];
  const ids = TRACKS.map((t) => t.id), T = (s) => (LS.i18n ? LS.i18n.t(s) : s), P = () => LS.Prefs.get();
  const mode = () => { const m = P().music; return m === 'auto' || ids.includes(m) ? m : 'off'; }, vol = () => { const v = +P().musicVol; return isFinite(v) && P().musicVol != null ? Math.min(1, Math.max(0, v)) : 0.5; };
  // Selon le moment : fête après une victoire, épreuve dans le jeu d'aventure, sinon l'heure du jour
  function moment(h, route, feast) { if (feast) return 'mus-fete'; if (route === 'quests') return 'mus-combat'; if (h >= 22 || h < 5) return 'mus-nuit'; if (h < 10) return 'mus-aube'; return h >= 18 ? 'mus-veillee' : 'mus-chemin'; }
  let ac = null, gain = null, cur = null, feast = false, feastT = 0, token = 0; const cache = new Map();
  const wanted = () => { const m = mode(); return m === 'off' ? '' : m === 'auto' ? moment(new Date().getHours(), (location.hash || '#now').slice(1), feast) : m; };
  function load(id) {
    if (cache.has(id)) { const v = cache.get(id); cache.delete(id); cache.set(id, v); return v; }
    const p = fetch('assets/son/' + id + '.mp3').then((r) => { if (!r.ok) throw new Error('son'); return r.arrayBuffer(); }).then((b) => new Promise((ok, no) => ac.decodeAudioData(b, ok, no)));
    p.catch(() => cache.delete(id)); cache.set(id, p); if (cache.size > 1) cache.delete(cache.keys().next().value); return p; // un seul morceau décodé gardé : chacun pèse environ 30 Mo en mémoire
  }
  function fade(c, to, s) { const g = c.g.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(to, t + s); }
  function drop(s) { if (!cur) return; const c = cur; cur = null; fade(c, 0, s); setTimeout(() => { try { c.src.stop(); } catch (e) { /* déjà arrêté */ } c.g.disconnect(); }, s * 1000 + 80); }
  /* Accorde ce qui joue à ce qui est voulu. gesture : appelé depuis un toucher, seul moment où le son peut démarrer. */
  function sync(gesture) {
    const id = wanted(); paint(); if (!id || document.hidden) { token++; if (cur) drop(0.5); if (ac && ac.state === 'running') setTimeout(() => { if (!cur && ac && (document.hidden || !wanted())) ac.suspend().catch(() => {}); }, 800); return; }
    if (!ac) { if (!gesture) return; const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { try { ac = new C({ sampleRate: 32000 }); } catch (e) { ac = new C(); } } catch (e) { return; } gain = ac.createGain(); gain.gain.value = vol() * vol(); gain.connect(ac.destination); }
    if (ac.state !== 'running') ac.resume().catch(() => {}); if (cur && cur.id === id) return; const my = ++token, t = TRACKS.find((x) => x.id === id);
    load(id).then((buf) => { if (my !== token || wanted() !== id || document.hidden) return; drop(1.6); const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = buf; src.loop = true; const a = Math.min(1, buf.duration / 4); src.loopStart = a; src.loopEnd = Math.min(buf.duration, a + t.dur); g.gain.value = 0; src.connect(g); g.connect(gain); src.start(0, a); cur = { id, src, g }; fade(cur, 1, 1.6); paint(); }).catch(() => { if (my === token) paint(); });
  }
  function set(patch) { LS.Prefs.set(patch); if (gain && 'musicVol' in patch) { const t = ac.currentTime; gain.gain.cancelScheduledValues(t); gain.gain.setTargetAtTime(vol() * vol(), t, 0.05); } sync(true); }
  // Un bruitage passe : la musique s'efface un instant
  function duck(s) { if (!gain || !cur) return; const t = ac.currentTime, v = vol() * vol(), g = gain.gain; g.cancelScheduledValues(t); g.setTargetAtTime(v * 0.45, t, 0.08); g.setTargetAtTime(v, t + s, 0.4); }
  const title = (id) => { const t = TRACKS.find((x) => x.id === id); return t ? T(t.title) : ''; };

  /* Bouton du haut de page */
  const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/><path class="mu-x" d="M4 4l16 16"/></svg>';
  function paint() { document.querySelectorAll('.mu-btn').forEach((b) => { const on = mode() !== 'off'; b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', T('Musique')); }); document.querySelectorAll('[data-mu-now]').forEach((e) => { const s = cur && mode() !== 'off' ? T('En lecture') + ' : ' + title(cur.id) : ''; if (e.textContent !== s) e.textContent = s; }); }
  function button() { document.querySelectorAll('.topbar .profile-chip, .rail-foot .profile-chip').forEach((c) => { if (c.parentElement.querySelector('.mu-btn')) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'mu-btn'; b.innerHTML = NOTE; b.addEventListener('click', () => { const on = mode() === 'off'; set({ music: on ? P().musicLast || 'auto' : 'off', musicLast: on ? P().musicLast : mode() }); if (on) APP.toast(T('Musique') + ' : ' + title(wanted())); }); c.parentElement.insertBefore(b, c); }); paint(); }

  /* Rubrique des réglages */
  function panel() {
    const m = mode(), row = (id, t, s) => `<li><button type="button" class="set-item mu-row" data-mu="${id}" aria-pressed="${m === id}"><span class="mu-dot" aria-hidden="true"></span><span class="grow"><b>${t}</b><span class="xs muted">${s}</span></span></button></li>`;
    return `<p class="small muted">Six morceaux créés pour le jeu avec Gemini, joués en boucle. Touche un titre pour l'écouter.</p><ul class="set-list">${row('off', 'Aucune musique', 'Silence')}${row('auto', 'Selon le moment', 'Matin, jour, soir, nuit, victoire')}${TRACKS.map((t) => row(t.id, t.title, t.mood)).join('')}</ul>
      <label class="mu-vol"><span>Volume de la musique</span><input type="range" min="0" max="100" step="5" value="${Math.round(vol() * 100)}" data-mu-vol></label>${LS.Sfx ? LS.Sfx.slider() : ''}<p class="small muted" role="status" data-mu-now data-notr></p>`;
  }
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-mu]'); if (!b) return; const id = b.dataset.mu; set(id === 'off' ? { music: 'off' } : { music: id, musicLast: id }); b.closest('ul').querySelectorAll('[data-mu]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
  document.addEventListener('input', (e) => { if (e.target.matches && e.target.matches('[data-mu-vol]')) set({ musicVol: +e.target.value / 100 }); });
  // Premier geste de la visite : la musique choisie auparavant reprend
  const first = () => { if (mode() !== 'off') sync(true); }; document.addEventListener('pointerup', first, { passive: true }); document.addEventListener('keyup', first); document.addEventListener('click', first);
  document.addEventListener('visibilitychange', () => sync(false)); window.addEventListener('hashchange', () => sync(false));
  APP.on('hunt-win', () => { feast = true; sync(false); clearTimeout(feastT); feastT = setTimeout(() => { feast = false; sync(false); }, 45000); });
  setInterval(() => { if (cur && mode() === 'auto') sync(false); }, 60000);
  if (window.MutationObserver) { const a = document.getElementById('app'); if (a) new MutationObserver(button).observe(a, { childList: true }); } button();
  LS.Music = { duck, TRACKS, moment, mode, set, panel, label: () => (mode() === 'off' ? T('Coupée') : mode() === 'auto' ? T('Selon le moment') : title(mode())), state: () => ({ id: cur && cur.id, ctx: ac && ac.state, vol: vol() }) };
})();
