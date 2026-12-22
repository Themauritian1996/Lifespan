/* Lifespan — « Carnet des esprits » (écran Quêtes) et « Défi du vent » (écran Simuler). Voir docs/CONTRATS-ANIME.md, tâche C.
   Les esprits se calculent depuis le profil existant. Données ajoutées : prof.game.spiritsSeen (ids déjà annoncés)
   et prof.game.defi = { [semaine]: 1 } (défis réussis, 8 semaines gardées). */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {};

  /* ---------- Logique pure (testée dans tests/spirits.test.mjs) ---------- */
  const plain = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
  const obj = (o) => (plain(o) ? o : {});
  const arr = (a) => (Array.isArray(a) ? a : []);
  const dk = (d) => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const weekKey = (d) => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return dk(x); };
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const isDay = (k) => /^\d{4}-\d{2}-\d{2}$/.test(k);

  // Domaine d'une habitude d'après la variable qu'elle travaille
  const VARDOM = {};
  Object.entries({
    move: 'steps mvpa strength sitting weight waist rhr vo2max grip hba1c glucose tg',
    food: 'fv wg nuts meat ssb upf fish coffee sbp ldl',
    sleep: 'sleep insomnia',
    calm: 'stress meditation nature phq ls optimism purpose',
    links: 'social lonely'
  }).forEach(([d, ids]) => ids.split(' ').forEach((id) => { VARDOM[id] = d; }));
  const LINKS = /proche|ami|famille|appel|nouvelles|friend|family|call|loved/i;
  const questDom = (q) => (q.dom === 'mind' ? (LINKS.test(String(q.title || '')) ? 'links' : 'calm') : q.dom);
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // Jours d'effort, au total et par domaine. Aucune valeur de santé n'est jugée : seul le geste compte.
  function activity(prof, now) {
    const p = obj(prof), g = obj(p.game), today = dk(now || new Date());
    const set = { all: new Set(), checkin: new Set(), move: new Set(), food: new Set(), sleep: new Set(), calm: new Set(), links: new Set() };
    const add = (k, dom) => {
      if (!isDay(k) || k > today) return;
      set.all.add(k);
      if (dom && own(set, dom)) set[dom].add(k);
    };
    const custom = {};
    arr(obj(g.missions).custom).forEach((m) => { if (plain(m) && typeof m.id === 'string' && typeof m.varId === 'string') custom['m:' + m.id] = m.varId; });
    Object.entries(obj(g.days)).forEach(([k, keys]) => arr(keys).forEach((key) => {
      if (typeof key !== 'string') return;
      const m = /^(?:lv:|m:[gp]:)([a-z0-9_]+)$/.exec(key), v = m ? m[1] : own(custom, key) ? custom[key] : '';
      add(k, own(VARDOM, v) ? VARDOM[v] : null);
    }));
    arr(p.quests).forEach((q) => {
      if (!plain(q)) return;
      const need = q.kind === 'count' ? Math.max(1, q.target || 1) : 1, dom = questDom(q);
      Object.entries(obj(q.log)).forEach(([k, n]) => { if (n >= need) add(k, dom); });
    });
    Object.entries(obj(p.checkins)).forEach(([k, c]) => {
      if (!plain(c)) return;
      // les champs remplis automatiquement (Health Connect) ne comptent pas comme un geste
      const auto = arr(c.auto), has = (f) => c[f] != null && c[f] !== '' && !auto.includes(f);
      const manual = ['steps', 'active', 'sleep', 'drinks', 'cigs', 'stress', 'mood'].filter(has);
      if (manual.length) { add(k, null); if (isDay(k) && k <= today) set.checkin.add(k); }
      if ((has('steps') && c.steps > 0) || (has('active') && c.active > 0)) add(k, 'move');
      if (has('sleep')) add(k, 'sleep');
      if (has('stress') || has('mood')) add(k, 'calm');
      if (arr(c.quests).length) add(k, null);
    });
    return set;
  }
  // Plus longue suite de jours consécutifs
  function bestRun(days) {
    let best = 0, run = 0, prev = null;
    Array.from(days).sort().forEach((k) => {
      const n = Math.round(Date.parse(k + 'T00:00:00Z') / 864e5);
      run = prev != null && n - prev === 1 ? run + 1 : 1; prev = n; best = Math.max(best, run);
    });
    return best;
  }

  const badge = (p, id) => (obj(p.badges)[id] ? 1 : 0);
  const SPIRITS = [
    { id: 'brise', name: 'Brise', domain: 'Mouvement', target: 1, cur: (a) => a.move.size,
      hint: 'Bouge une fois : coche une habitude de mouvement ou note tes pas.',
      story: 'Brise dort dans les herbes hautes jusqu\'à ce qu\'un pas la chatouille. Depuis, elle court devant toi pour ouvrir le chemin.' },
    { id: 'rosee', name: 'Rosée', domain: 'Alimentation', target: 3, cur: (a) => a.food.size,
      hint: '3 jours avec une habitude ou une quête côté assiette.',
      story: 'Rosée se pose sur les feuilles du potager avant que le jour se lève. Elle aime les tables simples et les couleurs qui croquent.' },
    { id: 'braise', name: 'Braise', domain: 'Régularité', target: 4, cur: (a) => bestRun(a.all),
      hint: '4 jours de suite avec au moins un petit geste.',
      story: 'Braise tient dans le creux d\'une main et ne brûle jamais. Un petit souffle chaque jour suffit à la garder rose et chaude.' },
    { id: 'lune', name: 'Lune', domain: 'Sommeil', target: 5, cur: (a) => a.sleep.size,
      hint: '5 nuits notées, ou 5 jours avec une habitude de sommeil.',
      story: 'Lune compte les fenêtres qui s\'éteignent, une à une. Elle ne gronde personne et garde une couverture pour les soirs tardifs.' },
    { id: 'mousse', name: 'Mousse', domain: 'Calme', target: 10, cur: (a) => a.calm.size,
      hint: '10 jours où tu notes ton humeur ou prends un moment calme.',
      story: 'Mousse pousse sans bruit sur les pierres que personne ne presse. Assieds-toi près d\'elle, et le temps ralentit un peu.' },
    { id: 'galet', name: 'Galet', domain: 'Régularité', target: 21, cur: (a) => a.all.size,
      hint: '21 jours avec au moins un petit geste, pas forcément de suite.',
      story: 'Galet s\'est arrondi à force de revenir avec la rivière. Il sait que les pauses font aussi partie du voyage.' },
    { id: 'pollen', name: 'Pollen', domain: 'Liens', target: 3, cur: (a) => a.links.size,
      hint: '3 jours où tu fais signe à un proche, avec une mission ou une quête.',
      story: 'Pollen voyage d\'une fleur à l\'autre pour porter les nouvelles. Chaque bonjour que tu envoies lui fait une paire d\'ailes.' },
    { id: 'nuage', name: 'Nuage', domain: 'Simulation', target: 1, cur: (a, p) => badge(p, 'first_sim'),
      hint: 'Change un réglage dans l\'écran Simuler.',
      story: 'Nuage change de forme dès qu\'on imagine autre chose. Il adore les « et si » murmurés le nez en l\'air.' },
    { id: 'luciole', name: 'Luciole', domain: 'Simulation', target: 1, cur: (a, p) => (Object.keys(obj(obj(p.game).defi)).length || badge(p, 'scientist') ? 1 : 0),
      hint: 'Réussis un Défi du vent, ou visite l\'écran Science.',
      story: 'Luciole s\'allume quand une question trouve sa réponse. Elle éclaire juste assez pour le pas suivant.' },
    { id: 'echo', name: 'Écho', domain: 'Régularité', target: 10, cur: (a) => a.checkin.size,
      hint: '10 check-ins dans ton journal.',
      story: 'Écho habite la petite vallée de ton journal. Ce que tu lui confies le soir te revient, plus clair, au matin.' },
    { id: 'racine', name: 'Racine', domain: 'Objectif', target: 7, cur: (a, p) => (plain(p.goal) ? Array.from(a.all).filter((k) => !p.goal.created || k >= dk(p.goal.created)).length : 0),
      hint: 'Fixe un objectif, puis 7 jours avec un petit geste.',
      story: 'Racine travaille sous la terre, là où personne n\'applaudit. Un jour, on s\'étonne de tenir si bien debout.' },
    { id: 'aurore', name: 'Aurore', domain: 'Régularité', target: 60, cur: (a) => a.all.size,
      hint: '60 jours avec un petit geste, à ton rythme.',
      story: 'Aurore ne se montre qu\'aux personnes qui sont revenues souvent. Elle peint le ciel avec tous les petits matins que tu as gardés.' }
  ];

  const seenOf = (prof) => arr(obj(obj(prof).game).spiritsSeen);
  // Un esprit déjà annoncé reste découvert, même si une quête est supprimée ensuite
  function list(prof, now) {
    const p = obj(prof), a = activity(p, now), seen = seenOf(p);
    return SPIRITS.map((s) => {
      const n = s.cur(a, p), found = n >= s.target || seen.includes(s.id);
      return { id: s.id, name: s.name, domain: s.domain, hint: s.hint, story: s.story, found, cur: found ? s.target : Math.min(n, s.target), target: s.target };
    });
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
  // Ids à annoncer (et mémorisés au passage). first = premier passage sur ce profil.
  function discover(prof, now) {
    const first = !Array.isArray(obj(prof.game).spiritsSeen);
    const fresh = list(prof, now).filter((s) => s.found && !seenOf(prof).includes(s.id));
    const g = plain(prof.game) ? prof.game : (prof.game = {});
    const changed = first || fresh.length > 0;
    if (changed) g.spiritsSeen = seenOf(prof).concat(fresh.map((s) => s.id));
    return { first, fresh, changed };
  }

  const XP = 40;
  LS.spiritsLogic = { list, discover, activity, bestRun, defi: defiFor, isWin, claim, weekKey, SPIRITS, XP };

  if (!APP.slot) return; // contexte de test sans interface

  /* ---------- Interface : dessin ---------- */
  const { esc } = APP;
  const reduced = () => !!APP.reducedMotion();

  function paint(cv, id, asleep, t) {
    const size = cv.clientWidth;
    if (!size) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), px = Math.round(size * dpr);
    if (cv.width !== px) { cv.width = px; cv.height = px; }
    const c = cv.getContext('2d');
    if (!c) return;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, size, size);
    c.save();
    try {
      if (LS.Anime && typeof LS.Anime.spirit === 'function') LS.Anime.spirit(c, id, size / 2, size / 2, size, t, { asleep });
      else {
        c.fillStyle = getComputedStyle(cv).color; c.globalAlpha = asleep ? 0.25 : 0.9;
        c.beginPath(); c.arc(size / 2, size / 2, size * 0.3, 0, Math.PI * 2); c.fill();
      }
    } catch (e) { console.error('spirit ' + id, e); }
    c.restore();
  }
  // Une seule boucle par conteneur (≈ 20 images/s), arrêtée dès qu'il quitte la page ; rien hors écran.
  function animate(root) {
    const all = Array.from(root.querySelectorAll('canvas[data-sp-cv]'));
    const draw = (t) => all.forEach((cv) => paint(cv, cv.dataset.spCv, cv.dataset.asleep === '1', t));
    draw(0);
    let visible = !window.IntersectionObserver, last = 0, t0 = null;
    if (window.IntersectionObserver) new IntersectionObserver((es, io) => { if (!root.isConnected) io.disconnect(); else visible = es[es.length - 1].isIntersecting; }).observe(root);
    const frame = (now) => {
      if (!root.isConnected) return;
      if (t0 == null) t0 = now;
      if (visible && !document.hidden && now - last > 48 && !reduced()) { last = now; draw((now - t0) / 1000 + 0.01); }
      requestAnimationFrame(frame);
    };
    if (!reduced()) requestAnimationFrame(frame);
  }

  /* ---------- Carnet ---------- */
  const canvas = (s, cls) => `<canvas class="${cls}" data-sp-cv="${s.id}" data-asleep="${s.found ? 0 : 1}" aria-hidden="true"></canvas>`;
  function openSpirit(s) {
    if (!APP.sheet) return;
    const back = APP.sheet(s.found ? s.name : 'Esprit endormi', `<div class="sp-sheet">
      <div class="sp-stage">${canvas(s, 'sp-big')}${s.found ? '' : '<span class="sp-q" aria-hidden="true">?</span>'}</div>
      <span class="chip ${s.found ? 'accent' : ''}">${esc(s.domain)}</span>
      <p class="sp-story">${esc(s.found ? s.story : 'Cet esprit dort encore. Il se réveillera à son heure, sans aucune hâte.')}</p>
      <div class="sp-how"><h3>Comment le rencontrer</h3><p>${esc(s.hint)}</p>
        <div class="meter accent" role="progressbar" aria-label="Progression" aria-valuemin="0" aria-valuemax="${s.target}" aria-valuenow="${s.cur}"><i style="width:${(s.cur / s.target) * 100}%"></i></div>
        <span class="small">${s.found ? 'Rencontré' : s.cur + ' sur ' + s.target}</span></div></div>`);
    animate(back);
  }
  APP.slot('spirits', (el, prof) => {
    const items = list(prof), n = items.filter((s) => s.found).length;
    el.innerHTML = `<section class="tile sp-book" aria-label="Carnet des esprits">
      <div class="tile-head"><h2>Carnet des esprits</h2><span class="chip accent">${n} sur ${items.length}</span></div>
      <ul class="sp-grid">${items.map((s, i) => `<li><button type="button" class="sp-item ${s.found ? 'found' : ''}" data-sp="${i}">
        <span class="sp-vig">${canvas(s, 'sp-cv')}${s.found ? '' : '<span class="sp-q" aria-hidden="true">?</span>'}</span>
        <span class="sp-name">${esc(s.found ? s.name : '???')}</span>${s.found ? '' : `<span class="sr-only">Esprit endormi, ${esc(s.domain)}</span>`}</button></li>`).join('')}</ul>
      <p class="small sp-note">Ils se réveillent avec tes petits gestes. Touche-en un pour savoir comment.</p></section>`;
    el.querySelectorAll('[data-sp]').forEach((b) => b.addEventListener('click', () => openSpirit(items[+b.dataset.sp])));
    animate(el.firstElementChild);
  });

  /* ---------- Annonce des découvertes : une seule fois, en un seul message ---------- */
  let timer = null, pending = null;
  function announce(prof, delay) {
    if (!prof) return;
    pending = prof;
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        if (APP.active && APP.active() !== pending) return;
        const r = discover(pending);
        if (r.changed) APP.store.save();
        if (!r.fresh.length) return;
        if (r.fresh.length === 1) APP.toast('Nouvel esprit dans ton carnet : ' + r.fresh[0].name);
        else APP.toast(r.fresh.length + ' esprits ont rejoint ton carnet');
      } catch (e) { console.error('spirits', e); }
    }, delay);
  }
  // Le délai laisse d'abord passer le message d'XP
  APP.on('render', ({ prof }) => announce(prof, 900));
  ['habit-done', 'quest-done', 'checkin', 'xp'].forEach((n) => APP.on(n, ({ prof }) => announce(prof, 2900)));
  // Un réglage du simulateur peut réveiller Nuage (badge first_sim)
  const simAnnounce = (prof) => { if (!seenOf(prof).includes('nuage') && badge(prof, 'first_sim')) announce(prof, 2900); };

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
    simAnnounce(prof);
  });
})();
