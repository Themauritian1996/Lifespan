/* Lifespan — départ rapide (âge, sexe) et choix du but (APP.pickGoal). Voir docs/CONTRATS-CHASSE.md. */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {};
  if (!APP.store) return;
  const esc = (s) => APP.esc(s);
  const T = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);

  // Repli si le moteur n'est pas chargé : les noms du contrat.
  const FALLBACK = [
    ['brume', 'Brume d\'inertie', 'move', 'Bouger plus'], ['golem', 'Golem du fauteuil', 'sit', 'Rester moins assis'],
    ['hibou', 'Hibou sans sommeil', 'sleep', 'Mieux dormir'], ['dragon', 'Dragon de fumée', 'smoke', 'Fumer moins'],
    ['sirop', 'Roi Sirop', 'food', 'Mieux manger'], ['tempete', 'Tempête intérieure', 'stress', 'Moins de stress'],
    ['ombre', 'Ombre solitaire', 'social', 'Plus de liens'], ['pieuvre', 'Pieuvre aux écrans', 'screens', 'Moins d\'écrans le soir'],
    ['rouille', 'Géant de rouille', 'strength', 'Plus de force'], ['voleur', 'Voleur de temps', null, '']
  ];
  const Q = () => LS.Quest || {};
  const monsters = () => FALLBACK.map(([id, name, goal]) => Object.assign({ id, name, goal, text: {} }, (Q().MONSTERS || {})[id] || {}));
  const monster = (id) => monsters().find((m) => m.id === id) || null;
  function goals() {
    let list = null;
    try { list = Q().goals && Q().goals(); } catch (e) { console.error('goals', e); }
    if (!list || !list.length) list = FALLBACK.filter((f) => f[2]).map(([mon, , id, title]) => ({ id, title, mon }));
    return list.some((g) => g.id === 'long') ? list : list.concat({ id: 'long', title: 'Vivre plus longtemps en bonne santé', mon: null });
  }
  // Portrait : affiche du film de rencontre, sinon initiale dans un cadre. `shade` = silhouette (à venir).
  function monPortrait(id, shade) {
    const m = id && monster(id), plate = id && LS.FilmPlates && LS.FilmPlates['mon/' + id + '/rencontre'];
    const inner = plate && plate.poster ? `<img src="${esc(plate.poster)}" alt="" loading="lazy">` : !id && LS.Scenes ? `<img src="${LS.Scenes.image('nature', LS.Film ? LS.Film.genre() : 'x')}" alt="" loading="lazy">` : `<b data-notr>${esc(m ? T(m.name).replace(/^(The|Le|La|L') ?/i, '').charAt(0) : '★')}</b>`;
    return `<span class="mon-p${shade ? ' mon-shade' : ''}" aria-hidden="true">${inner}</span>`;
  }

  // Les badges des monstres rejoignent la liste existante.
  if (APP.BADGES) FALLBACK.forEach(([id, name]) => {
    if (!APP.BADGES.some((b) => b.id === 'mon_' + id)) APP.BADGES.push({ id: 'mon_' + id, name, glyph: 'star' });
  });

  /* ---------- Premier lancement : âge, sexe ---------- */
  const quickForm = () => `<form class="qs" novalidate>
    <div class="field"><label for="qs-age">Ton âge</label><input type="number" id="qs-age" inputmode="numeric" min="18" max="100" step="1" autocomplete="off"></div>
    <div class="qs-sex" role="group" aria-label="Sexe (pour les calculs)"><span class="label">Sexe (pour les calculs)</span>
      <button class="btn primary" type="button" data-sex="F">Femme</button><button class="btn primary" type="button" data-sex="M">Homme</button></div>
    <p class="small qs-err" aria-live="polite"></p></form>`;
  function bindQuickForm(root, done) {
    const form = root && root.querySelector('.qs');
    if (!form) return;
    const go = (sex) => {
      const age = Math.floor(Number(form.querySelector('#qs-age').value));
      if (!(age >= 18 && age <= 100)) { form.querySelector('.qs-err').textContent = 'L\'âge doit être compris entre 18 et 100 ans.'; form.querySelector('#qs-age').focus(); return; }
      if (sex) (done || quickStart)(age, sex);
    };
    form.addEventListener('click', (e) => { const b = e.target.closest('[data-sex]'); if (b) go(b.dataset.sex); });
    form.addEventListener('submit', (e) => { e.preventDefault(); go(); });
  }
  function country() {
    const m = /-([A-Za-z]{2})\b/.exec((navigator && navigator.language) || '');
    const c = m && m[1].toUpperCase();
    return c && APP.own(LS.COUNTRIES, c) ? c : 'FR';
  }
  // Profil minimal : tout le reste prend les valeurs moyennes (prof.game.quick jusqu'à « Préciser mes habitudes »).
  function quickStart(age, sex) {
    const store = APP.store;
    if (APP.active()) return;
    const birth = new Date(); birth.setFullYear(birth.getFullYear() - age); birth.setMonth(birth.getMonth() - 6);
    const values = LS.defaultValues(), now = new Date().toISOString();
    const height = (APP.POP_HEIGHT && APP.POP_HEIGHT[sex]) || 170;
    if (LS.BASE_PROFILE) values.weight = Math.round(LS.BASE_PROFILE.bmi * Math.pow(height / 100, 2) * 2) / 2; // IMC moyen, pas le même poids pour toutes les tailles
    const p = { id: APP.uid(), name: T('Moi'), sex, birth: birth.toISOString(), country: country(), height, values, history: [{ date: now, values: Object.assign({}, values) }], checkins: {}, xpLog: {}, quests: [], xp: 0, badges: {}, goal: null, created: now, game: { quick: true, onboarded: true, hero: { g: sex === 'F' ? 'f' : 'm' } } }; // le personnage suit, modifiable dans Moi
    store.data.profiles[p.id] = p; store.data.activeId = p.id;
    if (APP.award) APP.award(p, 'first_profile');
    APP.invalidate(); store.save(); APP.render();
    pickGoal({ first: true });
  }

  /* ---------- Choix du but : cartes, puis durée et objectifs ---------- */
  function propose(prof, goal, weeks, keep) {
    try { return Q().propose ? Q().propose(prof, { goal, weeks, keep }) : null; } catch (e) { console.error('propose', e); return null; }
  }
  // Le plan revu par l'IA et ses missions deviennent les objectifs affichés (3 au plus) : ce qu'on voit est ce qui démarre.
  function mergeAi(prop, res) {
    const steps = res.plan.steps || {}, items = (prop.items || []).filter((i) => !i.varId || steps[i.varId]);
    items.forEach((i) => { const s = i.varId && steps[i.varId]; if (s && s.title && !i.edited) { i.title = i.auto = s.title; if (s.mini) i.mini = s.mini; } });
    Object.keys(steps).forEach((id) => { if (items.length < 3 && steps[id].title && !items.some((i) => i.varId === id)) items.push({ title: steps[id].title, auto: steps[id].title, mini: steps[id].mini, days: steps[id].days, varId: id }); });
    (res.missions || []).forEach((m) => { if (items.length < 3 && m && m.title && !items.some((i) => i.title === m.title)) items.push({ title: m.title, days: m.days, xp: m.xp, varId: null }); });
    Object.assign(prop, { plan: res.plan, items, vars: Object.keys(steps), missions: [], ai: true });
  }
  // Durée changée : titres réécrits et objectifs retirés à l'écran sont gardés ; un plan revu par l'IA garde ses étapes.
  function reweek(old, next, weeks) {
    if (!old || !next) return next;
    if (old.ai) { old.weeks = weeks; old.plan.weeks = weeks; return old; }
    const src = (i) => i.varId || i.src || i.title, was = new Map((old.items || []).map((i) => [src(i), i]));
    const items = next.items.filter((i) => was.has(src(i)));
    if (items.length) next.items = items;
    next.items.forEach((i) => { const o = was.get(src(i)); if (o && o.edited) Object.assign(i, { src: src(i), title: o.title, edited: true }); });
    return next;
  }
  function warning(prof, goal) {
    let r = null; try { r = Q().replaces ? Q().replaces(prof, goal) : null; } catch (e) { console.error('replaces', e); }
    if (!r) return '';
    return `<div class="pg-warn" role="note">${r.plan ? '<p>Commencer remplace ton plan actuel par ces objectifs.</p>' : ''}${r.fight ? '<p>Le combat en cours s\'arrête là.</p>' : ''}${r.boss ? '<p>Le gardien de la semaine laisse sa place au monstre.</p>' : ''}<p>Tes quêtes, tes missions, tes badges et ta série restent.</p></div>`;
  }
  function pickGoal(opts) {
    const prof = APP.active();
    if (!prof || !APP.sheet) return null;
    const o = opts || {};
    const hunt = (prof.game && prof.game.hunt) || null;
    let goal = o.goal || null, weeks = (hunt && hunt.weeks) || 4, prop = null, note = '';
    const keep = !!o.goal;
    const back = APP.sheet('Choisis ton but', '<div class="pg" data-pg></div>');
    const box = back.querySelector('[data-pg]');
    const top = () => { const sc = back.querySelector('.sheet-body'); if (sc) sc.scrollTop = 0; };

    const cards = () => {
      box.innerHTML = `${APP.coach ? '<button type="button" class="pg-say" data-say><b>Dis-le en une phrase</b><span class="xs muted">Le coach en fait 1 à 3 petits objectifs.</span></button>' : ''}<div class="pg-grid">${goals().map((g) => `<button type="button" class="pg-card" data-goal="${esc(g.id)}" aria-pressed="${!!hunt && hunt.goal === g.id}">${monPortrait(g.mon)}<span class="pg-t">${esc(T(g.title))}</span>${g.mon && monster(g.mon) ? `<span class="xs muted">${esc(T(monster(g.mon).name))}</span>` : '<span class="xs muted">Tes 3 leviers les plus rentables</span>'}</button>`).join('')}</div>`;
      top();
    };
    const plan = () => {
      const g = goals().find((x) => x.id === goal) || { title: '' };
      const mon = (prop && (typeof prop.mon === 'string' ? prop.mon : prop.mon && prop.mon.id)) || g.mon;
      const m = mon && monster(mon);
      const items = (prop && prop.items) || [];
      const ai = APP.aiReady && APP.aiReady().ready && APP.planAi && APP.planAi.customize, warn = warning(prof, goal);
      box.innerHTML = `
        <div class="pg-head">${monPortrait(mon)}<div><b>${esc(T(g.title))}</b>${m ? `<div class="small">${esc(T(m.name))}</div>` : ''}${m && m.text && m.text.meet ? `<div class="xs muted">${esc(T(m.text.meet))}</div>` : ''}</div></div>
        <div class="seg pg-weeks" role="group" aria-label="Durée">${[2, 4, 8].map((w) => `<button type="button" data-weeks="${w}" aria-pressed="${weeks === w}">${w} semaines</button>`).join('')}</div>
        <ul class="pg-items">${items.map((it, i) => `<li><div class="pg-item"><input type="text" maxlength="60" data-title="${i}" aria-label="Objectif" value="${esc(T(it.title || ''))}">${it.mini ? `<span class="xs muted"><span>Version mini :</span> <span>${esc(T(it.mini))}</span></span>` : ''}${APP.sceneStrip ? APP.sceneStrip(it.scene || LS.Scenes.guess(it), String(i), it.scOpen) : ''}</div>${items.length > 1 ? `<button type="button" class="icon-btn" data-drop="${i}" aria-label="Retirer">${APP.icon('close')}</button>` : ''}</li>`).join('')}</ul>
        ${items.length ? '' : '<p class="small muted">Impossible de préparer des objectifs pour ce but.</p>'}
        ${warn}
        <p class="xs muted pg-note" role="status">${esc(note)}</p>
        ${ai ? '<button type="button" class="btn pg-ai" data-ai>Affiner avec l\'IA</button>' : ''}
        <div class="sheet-foot"><button type="button" class="btn" data-back>Retour</button><button type="button" class="btn primary" data-go ${items.length ? '' : 'disabled'}>${warn ? 'Remplacer et commencer' : 'Commencer'}</button></div>`;
    };
    const load = () => { note = ''; prop = propose(prof, goal, weeks, keep && goal === o.goal); plan(); };
    const focus = (sel) => { const b = box.querySelector(sel); if (b) b.focus({ preventScroll: true }); };

    if (APP.bindScenes) APP.bindScenes(box, (n, id) => { if (prop && prop.items[n]) { prop.items[n].scene = id; prop.items[n].scOpen = true; } });
    box.addEventListener('input', (e) => {
      const i = e.target.dataset && e.target.dataset.title;
      if (i != null && prop && prop.items[i]) { const v = e.target.value.trim(); if (v) { if (!prop.items[i].src) prop.items[i].src = prop.items[i].title; prop.items[i].title = v; prop.items[i].edited = true; } }
    });
    box.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.hasAttribute('data-say')) { APP.closeSheet(); setTimeout(() => APP.coach.open({ tab: 'goals' }), 60); return; }
      if (b.dataset.goal) { goal = b.dataset.goal; load(); top(); focus('[data-go]'); }
      else if (b.dataset.weeks) { weeks = Number(b.dataset.weeks); prop = reweek(prop, propose(prof, goal, weeks, keep && goal === o.goal), weeks); plan(); focus(`[data-weeks="${weeks}"]`); }
      else if (b.dataset.drop != null) { prop.items.splice(Number(b.dataset.drop), 1); plan(); focus('[data-go]'); }
      else if (b.hasAttribute('data-back')) { cards(); focus(`[data-goal="${goal}"]`); }
      else if (b.hasAttribute('data-ai')) {
        b.disabled = true; box.querySelector('.pg-note').textContent = 'Le coach réfléchit…';
        const asked = prop;
        let res = null;
        try { res = await APP.planAi.customize(prof, null, asked.plan); } catch (x) { res = null; }
        if (!back.isConnected || prop !== asked) return;
        if (res && res.ok && res.plan) { mergeAi(asked, res); note = res.explanation || T('Plan personnalisé · vérifie-le puis valide'); }
        else note = res && res.code === 'declined' ? '' : (res && res.error) || T('L\'IA n\'a pas pu personnaliser le plan');
        plan();
      } else if (b.hasAttribute('data-go')) {
        if (!APP.quest || !APP.quest.start) { APP.toast('La chasse n\'est pas disponible'); return; }
        b.disabled = true;
        APP.quest.start(prop);
        APP.closeSheet();
        if (APP.currentRoute() === 'now') APP.render(); else location.hash = '#now';
      }
    });
    if (goal) load(); else cards();
    focus(goal ? '[data-go]' : '[data-goal]');
    return back;
  }

  Object.assign(APP, { pickGoal, goalReweek: reweek, quickForm, bindQuickForm, quickStart, monPortrait, monsterList: monsters, goalList: goals });
})();
