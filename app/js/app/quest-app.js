/* Lifespan — pont de la Chasse (APP.quest) entre le moteur pur (quest.js) et l'app. Contrat : docs/CONTRATS-CHASSE.md.
   APP.quest = { battle(), today(), projection(), mark(key, grade, el, opts), start(proposal), advance() } — profil actif.
   mark : gradation 0 (annuler), 1 (un peu), 2 (à moitié), 3 (fait). Avec un élément (toucher à l'écran), refaire la même gradation l'annule.
   opts = { day: 'AAAA-MM-JJ' (aujourd'hui ou hier), exact: true (jamais d'annulation implicite), from: 'widget' | 'health' } : ces sources ne font jamais reculer un geste
   et leurs appels rapprochés donnent un seul « hunt-hit » groupé { n, keys }.
   Les objectifs cochés ailleurs (« habit-done », « quest-done ») sont repris ici de la même façon. */
(function (root) {
  const LS = (root.LS = root.LS || {}), APP = (LS.app = LS.app || {}), Q = LS.Quest;
  if (!APP.on || !APP.store || !Q) return;
  const WIN_XP = 60, THIEF_XP = 25;
  const save = () => { try { APP.store.save(); } catch (e) { console.error('quest', e); } };
  const dayNow = () => APP.todayKey();
  const later = (fn) => setTimeout(() => { try { fn(); } catch (e) { console.error('quest', e); } }, 0);

  // Profil actif ; le profil exemple reçoit une chasse déjà entamée
  function cur() {
    const p = APP.active();
    if (p && p.example && !(p.game && p.game.hunt)) { try { if (Q.seedExample(p, dayNow())) save(); } catch (e) { console.error('quest', e); } }
    return p || null;
  }
  if (APP.makeExample) { const make = APP.makeExample; APP.makeExample = (...a) => { const p = make(...a); try { Q.seedExample(p, dayNow()); } catch (e) { console.error('quest', e); } return p; }; }

  // Voleur de temps, horloge changée… : état remis à jour, annoncé après le rendu en cours
  function refresh(prof) {
    const r = Q.sync(prof, dayNow());
    if (!r) return;
    save();
    later(() => { const b = Q.battle(prof, dayNow()); if (b) { APP.emit('hunt-start', { prof, mon: b.mon, lvl: b.lvl, comeback: b.comeback }); APP.emit('hunt', { prof }); } });
  }
  const battle = () => { const p = cur(); if (!p) return null; refresh(p); return Q.battle(p, dayNow()); };
  const today = () => { const p = cur(); return p ? Q.today(p, dayNow()) : { main: [], more: [] }; };
  const projection = () => { const p = cur(); return p ? Q.projection(p, dayNow()) : null; };

  /* ---------- Gains du geste en cours ---------- */
  let gain = { xp: 0, coins: 0 }, batch = null, busy = 0;
  const reset = () => { gain = { xp: 0, coins: 0 }; };
  const sweep = () => later(() => { if (!batch) reset(); });
  APP.on('xp', (d) => { if (d && typeof d.n === 'number') { gain.xp += d.n; if (!busy) sweep(); } });
  APP.on('rewards', (d) => {
    if (d && (d.kind === 'earn' || d.kind === 'revert') && typeof d.coins === 'number') { gain.coins += d.coins; if (!busy) sweep(); }
    if (d && d.kind === 'revert' && !busy && d.prof && Q.isActive(d.prof)) later(() => APP.emit('hunt', { prof: d.prof })); // décoché depuis un autre écran
  });

  /* ---------- Coup, victoire ---------- */
  const hpBefore = (prof) => { const b = Q.battle(prof, dayNow()); return b ? b.hp : 0; };
  // hits : [{ key, grade, day }]. Émet dans l'ordre : hunt-hit, hunt-win, hunt.
  function finish(prof, before, hits, n) {
    const now = dayNow(), b = Q.battle(prof, now), got = gain; reset();
    if (!b) { save(); if (hits.length) APP.emit('hunt', { prof }); return null; }
    const won = !b.settled && b.hp === 0 ? Q.settle(prof, now) : null;
    let hit = null;
    if (hits.length) {
      const top = hits.slice().sort((x, y) => Q.damageOf(b.mon, y.key, y.grade) - Q.damageOf(b.mon, x.key, x.grade))[0];
      hit = { prof, key: top.key, stat: top.stat, grade: top.grade, dmg: Math.max(0, before - b.hp), weak: hits.some((x) => x.grade === 3 && Q.planKey(x.key) && b.mon !== 'voleur' && x.stat === b.weak),
        xp: Math.max(0, got.xp), coins: Math.max(0, got.coins), before, after: b.hp, max: b.max, mon: b.mon, lvl: b.lvl, win: !!won, n: n || hits.length, keys: hits.map((x) => x.key) };
    }
    if (won) {
      won.xp = won.mon === 'voleur' ? THIEF_XP : WIN_XP;
      busy++; try { APP.addXP(prof, won.xp, 'Monstre apaisé'); if (APP.award) APP.award(prof, won.badge); } finally { busy--; reset(); }
    }
    save();
    if (hit) APP.emit('hunt-hit', hit);
    if (won) APP.emit('hunt-win', Object.assign({ prof }, won));
    APP.emit('hunt', { prof });
    return hit;
  }
  function flush() { const b = batch; if (!b) return; batch = null; clearTimeout(b.timer); finish(b.prof, b.before == null ? hpBefore(minus(b.prof, b.hits)) : b.before, b.hits); }
  function open(prof, before) {
    if (batch && batch.prof !== prof) flush();
    if (!batch) batch = { prof, before, hits: [], timer: setTimeout(() => { try { flush(); } catch (e) { console.error('quest', e); } }, 0) };
    return batch;
  }
  const push = (hits, x) => { const i = hits.findIndex((y) => y.key === x.key && y.day === x.day); if (i >= 0) hits[i] = x; else hits.push(x); };
  // Même profil sans ces objectifs faits (le vrai profil n'est jamais modifié)
  function minus(prof, hits) {
    const g = Object.assign({}, prof.game), days = Object.assign({}, g.days); let quests = prof.quests;
    hits.forEach(({ key, day }) => {
      if (Array.isArray(days[day])) days[day] = days[day].filter((k) => k !== key);
      if (key.startsWith('q:') && Array.isArray(quests)) quests = quests.map((q) => { if (!q || 'q:' + q.id !== key) return q; const log = Object.assign({}, q.log); delete log[day]; return Object.assign({}, q, { log }); });
    });
    return Object.assign({}, prof, { game: Object.assign(g, { days }), quests });
  }
  // Monstre apaisé et nouveau geste aujourd'hui : on enchaîne avec le suivant
  function chain(prof, skip) {
    const b = Q.battle(prof, dayNow());
    if (!b || !b.settled) return;
    const r = Q.advance(prof, dayNow(), skip);
    if (r) APP.emit('hunt-start', { prof, mon: r.mon, lvl: r.lvl, comeback: false });
  }

  // Geste d'hier arrivé après coup (widget) : le gel dépensé pour ce jour vide est rendu
  const frozen = (prof, day) => { const w = prof.game && prof.game.wallet; return !!(w && w.frozenDays && w.frozenDays[day]); };
  function unfreeze(prof, day) { const w = prof.game.wallet; delete w.frozenDays[day]; w.freezes = Math.min(2, (Number(w.freezes) || 0) + 1); }

  /* ---------- Marquer un geste ---------- */
  const statOf = (it) => { const s = Q.statOfKey(it.key); if (s) return s; try { return LS.habitsLogic.statOf(it); } catch (e) { return 'vitalite'; } };
  function mark(key, grade, el, opts) {
    const prof = cur(), o = opts && typeof opts === 'object' ? opts : {}, now = dayNow(), far = o.from === 'widget' || o.from === 'health';
    let g = Math.round(Number(grade));
    if (!prof || typeof key !== 'string' || !(g >= 0 && g <= 3)) return false;
    const day = o.day == null ? now : o.day;
    if (day !== now && day !== Q.shift(now, -1)) return false; // aujourd'hui ou hier seulement
    const items = APP.todayItems(prof, day === now ? undefined : new Date(day + 'T12:00:00')) || [], it = items.find((i) => i && i.key === key);
    if (!it) return false;
    const has = it.done ? 3 : Q.gestures(prof, day)[key] || 0;
    if (far && has >= g) return false; // déjà noté : ni double paiement, ni recul
    if (el && !o.exact && has === g) g = 0; // retoucher annule (exact : l'écran a déjà décidé)
    if (has === g) return false;
    if (!far) flush();
    refresh(prof);
    if (g > has && day === now && !(batch && batch.hits.length)) chain(prof);
    const before = hpBefore(prof);
    if (!far) reset();
    if (far) { const b = open(prof, before); if (b.before == null) b.before = hpBefore(minus(prof, b.hits)); }
    const thaw = day !== now && g > has && frozen(prof, day);
    busy++;
    try {
      if (it.done) APP.toggleItem(prof, it, el || null, far, day === now ? undefined : day); // décoche
      if (g === 3) APP.toggleItem(prof, Object.assign({}, it, { done: false }), el || null, far, day === now ? undefined : day);
      else {
        const L = LS.habitsLogic, d = L.partXp(prof.game, day, key, it.xp, g);
        Q.setPart(prof, day, key, g, now);
        if (d) APP.addXP(prof, d, d > 0 ? (g === 1 ? 'Un peu, c\'est déjà ça' : 'À moitié, bien joué') : undefined);
        if (g > has && APP.burst && el) APP.burst(el);
        if (APP.rewards && APP.rewards.sync) APP.rewards.sync(prof, now); // série et rattrapage
        if (APP.checkBadges) APP.checkBadges(prof);
      }
    } finally { busy--; }
    if (thaw) unfreeze(prof, day);
    const hit = { key, grade: g, day, stat: statOf(it) };
    if (far) { push(batch.hits, hit); save(); return true; }
    finish(prof, before, g > has ? [hit] : []);
    return true;
  }

  // Objectif coché sans passer par mark : Health Connect, écran Quêtes, plan…
  function outside(prof, key, day) {
    if (busy || !prof || typeof key !== 'string' || !Q.isActive(prof)) return;
    if (batch && batch.prof === prof && batch.hits.some((h) => h.key === key && h.day === day)) return;
    if (!batch && day === dayNow()) chain(prof, [key]);
    push(open(prof, null).hits, { key, grade: 3, day, stat: Q.statOfKey(key) || statFor(prof, key) });
  }
  const statFor = (prof, key) => { try { const it = APP.todayItems(prof).find((i) => i.key === key); return it ? statOf(it) : 'vitalite'; } catch (e) { return 'vitalite'; } };
  APP.on('habit-done', (d) => { if (d) outside(d.prof, d.id, d.day || dayNow()); });
  APP.on('quest-done', (d) => { const q = d && d.quest; if (q && q.id && !q.daily && !q.mission) outside(d.prof, 'q:' + q.id, dayNow()); });

  /* ---------- But et monstre suivant ---------- */
  function start(proposal) {
    const prof = cur(); if (!prof) return null;
    flush();
    const r = Q.start(prof, proposal, dayNow()); if (!r) return null;
    if (APP.award) APP.award(prof, 'goal_set');
    save();
    if (!r.kept) APP.emit('hunt-start', { prof, mon: r.mon, lvl: r.lvl, comeback: false });
    APP.emit('hunt', { prof });
    return Q.battle(prof, dayNow());
  }
  function advance() {
    const prof = cur(); if (!prof) return null;
    flush();
    const r = Q.advance(prof, dayNow()); if (!r) return null;
    save();
    APP.emit('hunt-start', { prof, mon: r.mon, lvl: r.lvl, comeback: false });
    APP.emit('hunt', { prof });
    return Q.battle(prof, dayNow());
  }
  APP.quest = { battle, today, projection, mark, start, advance };
})(typeof window !== 'undefined' ? window : globalThis);
