/* Lifespan — « Carnet de route » (Mon chemin, Plus de jeu) : les 16 gestes en images, en couleur une fois vécus ; et « Défi du vent » (écran Simuler).
   Lu : prof.game.sceneLog = { idScène: nombre }. Écrit : prof.game.defi = { [semaine]: 1 } (8 semaines gardées).
   L'ancien prof.game.spiritsSeen reste dans le profil, sans être affiché. */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {};

  /* ---------- Logique pure (testée dans tests/spirits.test.mjs) ---------- */
  const plain = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
  const obj = (o) => (plain(o) ? o : {});
  const arr = (a) => (Array.isArray(a) ? a : []);
  const dk = (d) => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const weekKey = (d) => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return dk(x); };
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  // Nombre de fois où chaque geste a été vécu ; toute valeur abîmée vaut 0
  function lived(prof) {
    const log = obj(obj(obj(prof).game).sceneLog);
    return (LS.Scenes ? LS.Scenes.LIST : []).map((s) => { const n = Object.prototype.hasOwnProperty.call(log, s.id) ? Number(log[s.id]) : 0; return { id: s.id, name: s.name, n: isFinite(n) && n > 0 ? Math.floor(n) : 0 }; });
  }

  /* Défi de la semaine : K = 2 ou 3 (semaine + profil), cible à ≈ 70 % du meilleur gain en bonne santé possible avec K leviers.
     p = profil aplati, levs = APP.ctxFor(prof).lev. null si aucun gain réaliste. */
  const TOP = 8, MIN_TARGET = 0.3;
  function defiFor(prof, p, levs, E, now) {
    const wk = weekKey(now || new Date());
    const ids = arr(obj(levs).list).filter((l) => l.dHALE > 0.02).sort((x, y) => y.dHALE - x.dHALE || (x.id < y.id ? -1 : 1)).slice(0, TOP).map((l) => l.id);
    if (!ids.length) return null;
    const k = Math.min(ids.length, 2 + (hash(wk + '|' + obj(prof).id) % 2));
    const base = E.core(p).haleTotal;
    let best = 0, combo = [];
    (function walk(from, pick) {
      if (pick.length === k) {
        const g = E.core(E.applyLevers(p, pick)).haleTotal - base;
        if (g > best) { best = g; combo = pick.slice(); }
        return;
      }
      for (let i = from; i < ids.length; i++) { pick.push(ids[i]); walk(i + 1, pick); pick.pop(); }
    })(0, []);
    const target = Math.floor(best * 7 + 1e-9) / 10;
    return target >= MIN_TARGET ? { wk, k, target, best, combo } : null;
  }
  const isWin = (d, gain, n) => !!d && n >= 1 && n <= d.k && gain >= d.target - 1e-9;
  // Note la réussite une seule fois par semaine ; true = la récompense est à verser
  function claim(prof, wk) {
    const g = plain(prof.game) ? prof.game : (prof.game = {});
    if (!plain(g.defi)) g.defi = {};
    if (g.defi[wk]) return false;
    g.defi[wk] = 1;
    Object.keys(g.defi).sort().slice(0, -8).forEach((x) => delete g.defi[x]);
    return true;
  }
  const XP = 40;
  LS.spiritsLogic = { lived, defi: defiFor, isWin, claim, weekKey, XP };

  if (!APP.slot) return; // contexte de test sans interface
  const { esc } = APP;

  /* ---------- Carnet de route ---------- */
  let reel = null; const drop = () => { if (reel) reel.destroy(); reel = null; };
  const times = (n) => (n ? `Vécu ${n} fois` : 'À vivre');
  function openScene(s) {
    const g = LS.Film ? LS.Film.genre() : 'x', back = APP.sheet(s.name, `<div class="sp-sheet"><div class="sp-stage ${s.n ? '' : 'todo'}">${APP.pic(LS.Scenes.image(s.id, g))}</div><p class="sp-count">${times(s.n)}</p>${s.n ? '' : '<p class="small muted">Fais ce geste une fois pour lui rendre ses couleurs.</p>'}</div>`);
    drop(); const stage = back.querySelector('.sp-stage'); if (s.n && LS.Reel && !APP.calm()) reel = LS.Reel.mount(stage, LS.Scenes.plan(s.id, g), { onReady: (p) => p.play('go') });
  }
  APP.slot('spirits', (el, prof) => {
    if (!LS.Scenes) { el.innerHTML = ''; return; }
    const items = lived(prof), n = items.filter((s) => s.n).length, g = LS.Film ? LS.Film.genre() : 'x';
    el.innerHTML = `<section class="tile sp-book" aria-label="Carnet de route">
      <div class="tile-head"><h2>Carnet de route</h2><span class="chip accent">${n} sur ${items.length}</span></div>
      <ul class="sp-grid">${items.map((s, i) => `<li><button type="button" class="sp-item ${s.n ? 'found' : ''}" data-sp="${i}"><span class="sp-vig">${APP.pic(LS.Scenes.image(s.id, g))}</span><b class="sp-name">${esc(s.name)}</b><span class="sp-state">${times(s.n)}</span></button></li>`).join('')}</ul></section>`;
    el.querySelectorAll('[data-sp]').forEach((b) => b.addEventListener('click', () => openScene(items[+b.dataset.sp])));
  });

  /* ---------- Défi du vent ---------- */
  let memo = { key: null, d: null }, last = null;
  function current(prof) {
    const wk = weekKey(new Date());
    const key = JSON.stringify([prof.id, wk, prof.values, prof.excluded, prof.sex, prof.birth, prof.country, prof.height]);
    if (memo.key !== key) {
      const c = APP.ctxFor(prof);
      memo = { key, d: defiFor(prof, c.p, c.lev, LS.engine) };
    }
    return memo.d;
  }
  const fmt = (x) => APP.nf(1).format(x);
  const label = (id) => { const v = LS.VAR[id]; return id === 'sbp' ? 'Tension' : v ? v.short || v.label : id; }; // « PAS » se lirait « pas »
  function drawDefi(el, prof) {
    const d = current(prof);
    el.innerHTML = `<section class="tile df-card" aria-label="Défi du vent">
      <div class="tile-head"><h2>Défi du vent</h2><span class="chip" data-df="xp"></span></div>
      ${d ? `<p class="df-goal">Gagne +${fmt(d.target)} ans en bonne santé avec au plus ${d.k} changement${d.k > 1 ? 's' : ''}.</p>
      <div class="meter accent" role="progressbar" aria-label="Gain obtenu" aria-valuemin="0" aria-valuemax="100"><i></i></div>
      <p class="small df-msg" data-df="msg" aria-live="polite"></p>
      <div class="df-chips" data-df="chips"></div>`
    : '<p class="df-goal">Le vent est déjà avec toi.</p><p class="small df-msg">Tes habitudes sont au mieux pour l\'instant : continue ainsi, tout doucement.</p>'}</section>`;
    const card = el.firstElementChild;
    card._d = d; card._prof = prof.id; card._sig = null;
    paintDefi(card, prof);
  }
  // Appelé jusqu'à 60 fois par seconde : ne touche au DOM que si quelque chose change
  function paintDefi(card, prof) {
    const d = card._d, won = !!(d && obj(obj(prof.game).defi)[d.wk]);
    const s = last && last.prof === prof ? last : null;
    const gain = s ? s.ev.haleTotal - s.evBase.haleTotal : 0, changed = s ? s.changed : [], n = changed.length;
    const sig = d ? [won, Math.round(gain * 100), changed.join()].join('|') : 'none';
    if (card._sig === sig) return;
    card._sig = sig;
    const q = (k) => card.querySelector('[data-df="' + k + '"]');
    const set = (k, t) => { const x = q(k); if (x && x.textContent !== t) x.textContent = t; };
    const xp = q('xp');
    xp.hidden = !d;
    set('xp', won ? 'Réussi' : '+' + XP + ' XP');
    xp.classList.toggle('good', won);
    card.classList.toggle('won', won);
    if (!d) return;
    const over = n > d.k, pct = Math.round(Math.max(0, Math.min(1, gain / d.target)) * 100);
    card.classList.toggle('over', over);
    const meter = card.querySelector('.meter');
    meter.setAttribute('aria-valuenow', pct);
    meter.firstElementChild.style.width = pct + '%';
    const g = (gain >= 0.05 ? '+' : gain <= -0.05 ? '−' : '±') + fmt(Math.abs(gain));
    set('msg', over ? 'Tu en as ' + n + ' : reviens à ' + d.k + ' pour valider.'
      : isWin(d, gain, n) ? 'Bravo, le vent te porte : ' + g + ' ans.'
        : won ? 'Défi réussi cette semaine. Explore librement.'
          : n ? g + ' ans sur +' + fmt(d.target) : 'Bouge un réglage pour lever le vent.');
    const chips = changed.slice(0, d.k).map((id) => `<span class="chip accent">${esc(label(id))}</span>`);
    for (let i = n; i < d.k; i++) chips.push('<span class="chip df-free" aria-hidden="true"></span>');
    if (over) chips.push(`<span class="chip warn">+${n - d.k}</span>`);
    const html = chips.join(''), box = q('chips');
    if (box._h !== html) { box._h = html; box.innerHTML = html; }
  }
  function celebrate(card) {
    if (!LS.FX || !LS.FX.burst || !card) return;
    const r = card.getBoundingClientRect();
    LS.FX.burst(r.left + r.width / 2, r.top + r.height / 2, { particles: 'petals', intensity: 2 });
  }
  APP.slot('sim-defi', drawDefi);
  APP.on('sim', (data) => {
    const prof = data && data.prof;
    if (!prof) return;
    last = data;
    const slot = document.querySelector('[data-slot="sim-defi"]');
    if (!slot) return;
    let card = slot.firstElementChild;
    // view-sim se redessine sans remplir les emplacements (scénarios rapides) : on repose la carte
    if (!card || card._prof !== prof.id) { drawDefi(slot, prof); card = slot.firstElementChild; }
    const d = card._d;
    if (d && isWin(d, data.ev.haleTotal - data.evBase.haleTotal, data.changed.length) && claim(prof, d.wk)) {
      APP.addXP(prof, XP, 'Défi du vent');
      APP.store.save();
      celebrate(card);
    }
    paintDefi(card, prof);
  });
})();
