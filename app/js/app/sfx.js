/* Lifespan — bruitages : les vrais sons des films du jeu (assets/son/fx-*.mp3), découpés aux mêmes instants que les images.
   LS.Sfx.play(nom, { vol, delay }) après un geste ; .warm([noms]) prépare. Réglages : prefs.sound = 'off' coupe tout, prefs.fxVol = 0…1.
   Un son qui manque ou un appareil qui refuse ne bloque jamais rien. La musique baisse un instant pendant un bruitage. */
(function () {
  const LS = window.LS, APP = LS && LS.app;
  if (!APP || !APP.on) return;
  const MON = ['golem', 'hibou', 'dragon', 'sirop', 'tempete', 'pieuvre', 'voleur', 'ombre', 'rouille', 'brume'], NAMES = MON.reduce((l, m) => l.concat(['coup', 'touche', 'paix'].map((k) => m + '-' + k)), ['coffre-commun', 'coffre-rare', 'coffre-legendaire', 'de']).concat(LS.Scenes ? LS.Scenes.LIST.map((s) => 'sc-' + s.id) : []);
  const P = () => LS.Prefs.get(), on = () => P().sound !== 'off', vol = () => { const v = P().fxVol; return v != null && isFinite(+v) ? Math.min(1, Math.max(0, +v)) : 0.6; };
  let ac = null, out = null; const mem = new Map(), KEEP = 24;
  function ctx() { if (ac) return ac; const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; try { ac = new C(); out = ac.createDynamicsCompressor(); out.connect(ac.destination); } catch (e) { ac = null; } return ac; }
  function load(n) {
    if (mem.has(n)) { const p = mem.get(n); mem.delete(n); mem.set(n, p); return p; }
    const p = fetch('assets/son/fx-' + n + '.mp3').then((r) => { if (!r.ok) throw new Error('son'); return r.arrayBuffer(); }).then((b) => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))); p.catch(() => mem.delete(n)); mem.set(n, p); if (mem.size > KEEP) mem.delete(mem.keys().next().value); return p;
  }
  function play(n, o) {
    if (!on() || !NAMES.includes(n) || document.hidden || !ctx()) return false; const t = o || {}, asked = Date.now(); if (ac.state !== 'running') ac.resume().catch(() => {});
    load(n).then((buf) => { const late = (Date.now() - asked) / 1000; if (late > 1.2 || document.hidden || !on()) return; const s = ac.createBufferSource(), g = ac.createGain(), v = vol(); s.buffer = buf; g.gain.value = v * v * (t.vol == null ? 1 : t.vol) * 1.3; s.connect(g); g.connect(out); const skip = Math.max(0, late - (t.delay || 0)); s.start(ac.currentTime + Math.max(0, (t.delay || 0) - late), Math.min(skip, buf.duration)); if (LS.Music && LS.Music.duck) LS.Music.duck(Math.min(2.5, buf.duration)); }).catch(() => {}); return true;
  }
  const warm = (l) => { if (on() && ac) l.forEach((n) => { if (NAMES.includes(n)) load(n).catch(() => {}); }); };
  // Le son ne peut démarrer qu'après un toucher : le contexte est ouvert au premier
  const first = () => { if (on() && ctx() && ac.state !== 'running') ac.resume().catch(() => {}); }; document.addEventListener('pointerup', first, { passive: true }); document.addEventListener('keyup', first);
  document.addEventListener('visibilitychange', () => { if (ac && document.hidden) ac.suspend().catch(() => {}); });
  document.addEventListener('input', (e) => { if (e.target.matches && e.target.matches('[data-fx-vol]')) LS.Prefs.set({ fxVol: +e.target.value / 100 }); });
  document.addEventListener('change', (e) => { if (e.target.matches && e.target.matches('[data-fx-vol]')) play('golem-coup'); });
  LS.Sfx = { NAMES, MON, play, warm, on, vol, slider: () => `<label class="mu-vol"><span>Volume des bruitages</span><input type="range" min="0" max="100" step="5" value="${Math.round(vol() * 100)}" data-fx-vol></label>` };
})();
