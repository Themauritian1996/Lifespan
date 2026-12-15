/* Lifespan — Health Connect, widget d'écran d'accueil et rappels intelligents (N1). Contrat : docs/CONTRATS-GAMIFICATION-PLAN.md
   Données (dans le profil, rien n'est envoyé ailleurs) :
   - prof.game.hours = { "0".."23": nombre de coches à cette heure } (écouté sur 'habit-done')
   - prof.game.health = { on, at } (Health Connect accepté, dernière lecture)
   - prof.game.smartRem = { on, hour } (rappel quotidien à l'heure la plus efficace, notification n° 9001)
   - prof.checkins[jour] : pas, sommeil, minutes actives lus dans Health Connect, sans jamais écraser une saisie manuelle
     (les champs remplis automatiquement sont listés dans .auto, une saisie manuelle les remplace).
   Widget Android : l'app écrit WIDGET_KEY (JSON) dans les préférences partagées « CapacitorStorage » (@capacitor/preferences),
   puis demande au widget de se redessiner (plugin natif LifespanWidget, voir android-extra/). */
(function () {
  const LS = window.LS = window.LS || {}, APP = LS.app = LS.app || {};

  /* ---------- Logique pure (testée dans tests/health.test.mjs) ---------- */
  const WIDGET_KEY = 'lifespan.widget';
  const REMINDER_ID = 9001; // identifiants réservés 9000–9099
  const HC_TYPES = ['Steps', 'SleepSession', 'ExerciseSession'];
  const FIELDS = ['steps', 'sleep', 'active'];
  const dk = (d) => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const parseDay = (k) => { const [y, m, d] = String(k).split('-').map(Number); return new Date(y, m - 1, d, 0, 0, 0, 0); };
  const ms = (v) => { const t = new Date(v && v.epochMillis != null ? v.epochMillis : v).getTime(); return isFinite(t) ? t : NaN; };

  // Bornes locales d'un jour (début inclus, fin exclue)
  function dayBounds(key) { const a = parseDay(key), b = new Date(a); b.setDate(b.getDate() + 1); return { start: a.getTime(), end: b.getTime() }; }
  // Jours lus : hier et aujourd'hui
  function syncDays(now) { const t = new Date(now || Date.now()), y = new Date(t); y.setDate(y.getDate() - 1); return [dk(y), dk(t)]; }
  // Fenêtre de lecture Health Connect pour un jour (le sommeil commence souvent la veille au soir)
  function queryRange(key) { const b = dayBounds(key); return { type: 'between', startTime: new Date(b.start - 12 * 3600e3).toISOString(), endTime: new Date(b.end).toISOString() }; }

  // Enregistrements Health Connect → bilan du jour { steps, sleep (h), active (min) } ; null si aucune donnée de ce type
  function summarize(recs, key) {
    const b = dayBounds(key), out = { steps: null, sleep: null, active: null };
    const overlap = (s, e) => Math.max(0, Math.min(e, b.end) - Math.max(s, b.start));
    (recs.Steps || []).forEach((r) => {
      const s = ms(r.startTime), e = ms(r.endTime), n = Number(r.count);
      if (!isFinite(s) || !isFinite(n) || n < 0) return;
      const len = isFinite(e) && e > s ? e - s : 0;
      const share = len ? overlap(s, e) / len : (s >= b.start && s < b.end ? 1 : 0);
      if (share > 0) out.steps = (out.steps || 0) + n * share;
    });
    // Sommeil : nuits qui se terminent ce jour-là, phases « éveillé » (1) et « hors du lit » (3) retirées
    (recs.SleepSession || []).forEach((r) => {
      const s = ms(r.startTime), e = ms(r.endTime);
      if (!isFinite(s) || !isFinite(e) || e <= s || e < b.start || e >= b.end) return;
      let awake = 0;
      (r.stages || []).forEach((st) => { if (st && (st.stage === 1 || st.stage === 3)) { const a = ms(st.startTime), z = ms(st.endTime); if (z > a) awake += Math.min(z, e) - Math.max(a, s); } });
      out.sleep = (out.sleep || 0) + Math.max(0, e - s - Math.max(0, awake)) / 3600e3;
    });
    (recs.ExerciseSession || []).forEach((r) => {
      const s = ms(r.startTime), e = ms(r.endTime);
      if (!isFinite(s) || !isFinite(e) || e <= s) return;
      const m = overlap(s, e) / 60e3;
      if (m > 0) out.active = (out.active || 0) + m;
    });
    if (out.steps != null) out.steps = Math.round(out.steps);
    if (out.sleep != null) out.sleep = Math.min(16, Math.round(out.sleep * 10) / 10);
    if (out.active != null) out.active = Math.min(1440, Math.round(out.active));
    return out;
  }

  // Fusion dans le bilan du jour : un champ n'est rempli que s'il est vide ou déjà rempli automatiquement
  function mergeCheckin(existing, data) {
    const rec = existing ? Object.assign({}, existing) : { steps: null, active: null, sleep: null, drinks: null, cigs: null, stress: null, mood: null, quests: [] };
    const auto = new Set(existing ? (existing.auto || []) : []);
    let changed = false;
    FIELDS.forEach((f) => {
      const v = data && data[f];
      if (v == null || !isFinite(v)) return;
      const manual = rec[f] != null && !auto.has(f);
      if (manual) return;
      if (rec[f] !== v) { rec[f] = v; changed = true; }
      auto.add(f);
    });
    if (!changed && existing) return { rec: existing, changed: false };
    if (!changed) return { rec: null, changed: false };
    rec.auto = FIELDS.filter((f) => auto.has(f));
    rec.quests = rec.quests || [];
    return { rec, changed: true };
  }
  // Applique les bilans lus à plusieurs jours ; renvoie les jours modifiés
  function applyDays(prof, byDay) {
    prof.checkins = prof.checkins || {};
    const days = [];
    Object.keys(byDay || {}).forEach((k) => {
      const r = mergeCheckin(prof.checkins[k], byDay[k]);
      if (r.changed) { prof.checkins[k] = r.rec; days.push(k); }
    });
    return days;
  }

  // Journal des coches par heure
  function recordHour(prof, when) {
    const g = prof.game || (prof.game = {}), h = g.hours || (g.hours = {});
    const k = String(new Date(when || Date.now()).getHours());
    h[k] = (h[k] || 0) + 1;
    return h;
  }
  // Heure (0–23) où les actions sont le plus souvent cochées ; égalité → la plus tôt ; null si moins de `min` coches
  function bestHour(hours, min = 3) {
    let best = null, top = 0, total = 0;
    for (let i = 0; i < 24; i++) { const n = Math.max(0, Number((hours || {})[String(i)]) || 0); total += n; if (n > top) { top = n; best = i; } }
    return total >= min ? best : null;
  }
  const hourText = (h) => String(h).padStart(2, '0') + ' h';

  // Données du widget (JSON écrit dans les préférences partagées)
  function widgetData({ streak = 0, items = [], freezes = 0, now = Date.now(), labels = {} } = {}) {
    const done = items.filter((i) => i && i.done).length;
    const L = Object.assign({ streak: 'jours de série', missions: 'missions', freezes: 'gels', title: 'Lifespan' }, labels);
    return { v: 1, streak: Math.max(0, streak | 0), done, total: items.length, freezes: Math.max(0, freezes | 0), day: dk(now), at: new Date(now).toISOString(), labels: L };
  }

  LS.healthLogic = { WIDGET_KEY, REMINDER_ID, HC_TYPES, dayBounds, syncDays, queryRange, summarize, mergeCheckin, applyDays, recordHour, bestHour, hourText, widgetData };

  /* ---------- Application (navigateur / Android) ---------- */
  if (typeof APP.on !== 'function') return;
  const esc = (s) => APP.esc(s);
  const t = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);
  const save = () => { try { APP.store.save(); } catch (e) { console.error('health', e); } };
  const native = () => { try { return !!APP.isNative(); } catch (e) { return false; } };
  const plugins = {};
  function plugin(name) {
    if (!native()) return null;
    if (plugins[name]) return plugins[name];
    const ex = window.capacitorExports, C = window.Capacitor;
    try {
      if (ex && typeof ex.registerPlugin === 'function') return (plugins[name] = ex.registerPlugin(name));
      if (C && C.Plugins && C.Plugins[name]) return (plugins[name] = C.Plugins[name]);
    } catch (e) { console.warn('health plugin', name, e); }
    return null;
  }

  /* Health Connect */
  const HC = () => plugin('HealthConnect');
  async function hcAvailable() {
    const hc = HC(); if (!hc) return 'none';
    try { return (await hc.checkAvailability()).availability || 'NotSupported'; } catch (e) { return 'NotSupported'; }
  }
  async function hcConnect(prof) {
    const hc = HC(); if (!hc) return false;
    const r = await hc.requestHealthPermissions({ read: HC_TYPES, write: [] });
    const ok = !!(r && (r.hasAllPermissions || (r.grantedPermissions || []).length));
    const g = prof.game || (prof.game = {});
    g.health = { on: ok, at: (g.health && g.health.at) || null };
    save();
    if (ok) await hcSync(prof, true);
    return ok;
  }
  let syncing = null;
  async function hcSync(prof, force) {
    const g = prof && prof.game, hs = g && g.health, hc = HC();
    if (!hc || !hs || !hs.on || prof.example) return [];
    if (!force && hs.at && Date.now() - new Date(hs.at) < 15 * 60e3) return [];
    if (syncing) return syncing;
    syncing = (async () => {
      const byDay = {};
      for (const k of syncDays()) {
        const recs = {};
        for (const type of HC_TYPES) {
          try { recs[type] = ((await hc.readRecords({ type, timeRangeFilter: queryRange(k) })) || {}).records || []; } catch (e) { recs[type] = []; console.warn('Health Connect', type, e); }
        }
        byDay[k] = summarize(recs, k);
      }
      const days = applyDays(prof, byDay);
      hs.at = new Date().toISOString();
      save();
      days.forEach((day) => APP.emit('health-sync', { prof, day })); // pas une action de la personne : aucune récompense
      return days;
    })();
    try { return await syncing; } finally { syncing = null; }
  }
  async function hcDisconnect(prof) {
    const hc = HC();
    try { if (hc && hc.revokeHealthPermissions) await hc.revokeHealthPermissions(); } catch (e) { console.warn('Health Connect', e); }
    if (prof.game) prof.game.health = { on: false, at: null };
    save();
  }

  /* Widget */
  let wTimer = 0;
  function widgetPush(prof) {
    clearTimeout(wTimer);
    wTimer = setTimeout(() => widgetWrite(prof || APP.active()), 400);
  }
  async function widgetWrite(prof) {
    const P = plugin('Preferences');
    if (!P || !prof || prof.example) return;
    let items = [], streak = 0, freezes = 0;
    try { items = APP.todayItems(prof) || []; } catch (e) { items = []; }
    try { streak = APP.streak(prof) || 0; } catch (e) { streak = 0; }
    try { const st = APP.rewards && APP.rewards.state && APP.rewards.state(prof); freezes = (st && (st.freezes != null ? st.freezes : st.wallet && st.wallet.freezes)) || (((prof.game || {}).wallet || {}).freezes) || 0; } catch (e) { freezes = 0; }
    const data = widgetData({ streak, items, freezes, labels: { streak: t('jours de série'), missions: t('missions'), freezes: t('gels'), title: 'Lifespan' } });
    try {
      await P.set({ key: WIDGET_KEY, value: JSON.stringify(data) });
      const W = plugin('LifespanWidget');
      if (W && W.refresh) await W.refresh();
    } catch (e) { console.warn('widget', e); }
  }

  /* Rappels intelligents */
  const smartReminder = (prof) => bestHour(((prof && prof.game) || {}).hours);
  async function remSchedule(prof) {
    const ln = APP.nativeLN && APP.nativeLN(), sr = ((prof && prof.game) || {}).smartRem;
    if (!ln) return false;
    try {
      const pend = await ln.getPending();
      const mine = ((pend && pend.notifications) || []).filter((n) => Number(n.id) >= 9000 && Number(n.id) <= 9099);
      if (!sr || !sr.on || prof.example) { if (mine.length) await ln.cancel({ notifications: mine.map((n) => ({ id: n.id })) }); return false; }
      if (mine.some((n) => Number(n.id) === REMINDER_ID && n.schedule && n.schedule.on && n.schedule.on.hour === sr.hour)) return true;
      let perm = await ln.checkPermissions();
      if (perm.display !== 'granted') perm = await ln.requestPermissions();
      if (perm.display !== 'granted') return false;
      if (mine.length) await ln.cancel({ notifications: mine.map((n) => ({ id: n.id })) });
      await ln.schedule({ notifications: [{ id: REMINDER_ID, title: t('Lifespan · ton heure la plus efficace'), body: t('C\'est le moment où tu coches le plus d\'actions. On s\'y met ?'), schedule: { on: { hour: sr.hour, minute: 0 }, allowWhileIdle: true } }] });
      return true;
    } catch (e) { console.warn('Rappel intelligent', e); return false; }
  }

  /* Carte « Santé et rappels » */
  function healthPanel(el, prof) {
    prof = prof || (APP.active && APP.active());
    if (!el || !prof) return;
    const g = prof.game || (prof.game = {}), isNat = native();
    const hs = g.health || {}, sr = g.smartRem || {}, h = smartReminder(prof);
    const last = hs.at ? new Date(hs.at) : null;
    const lastTxt = last ? last.toLocaleString(LS.i18n && LS.i18n.locale || 'fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
    const hcBlock = !isNat ? '' : `<div class="hl-sec">
        <h3 class="hl-h" id="hl-h-hc">Health Connect</h3>
        ${hs.on
          ? `<p class="small muted">Connecté. Pas, sommeil et minutes actives d'hier et d'aujourd'hui remplissent ton bilan du jour, sans remplacer ce que tu as saisi toi-même.${last ? ` <span>Dernière lecture :</span> <span data-notr>${esc(lastTxt)}</span>` : ''}</p>
             <div class="hl-acts"><button type="button" class="btn sm primary" data-hl-sync>Mettre à jour</button><button type="button" class="btn sm ghost" data-hl-off>Déconnecter</button></div>`
          : `<p class="small muted">Facultatif. Avec ton accord, Lifespan lit seulement tes pas, ton sommeil et tes minutes actives (hier et aujourd'hui) pour remplir ton bilan du jour. Rien n'est écrit dans Health Connect et rien n'est envoyé ailleurs : tout reste sur ce téléphone.</p>
             <div class="hl-acts"><button type="button" class="btn sm primary" data-hl-connect>Connecter Health Connect</button></div>`}
        <p class="small hl-msg" role="status" aria-live="polite" data-hl-msg></p>
      </div>`;
    const remBlock = `<div class="hl-sec">
        <h3 class="hl-h">Rappel intelligent</h3>
        ${h == null
          ? '<p class="small muted">Coche quelques actions : Lifespan repérera l\'heure où tu es le plus efficace et te proposera un rappel à ce moment-là.</p>'
          : `<p class="small"><b>Rappel à <span data-notr>${esc(hourText(h))}</span>, ton heure la plus efficace.</b></p>
             ${isNat
               ? (sr.on
                 ? `<p class="small muted">Rappel quotidien programmé à <span data-notr>${esc(hourText(sr.hour))}</span>.</p><div class="hl-acts">${sr.hour !== h ? `<button type="button" class="btn sm primary" data-hl-rem="${h}">Passer à <span data-notr>${esc(hourText(h))}</span></button>` : ''}<button type="button" class="btn sm ghost" data-hl-rem-off>Arrêter ce rappel</button></div>`
                 : `<div class="hl-acts"><button type="button" class="btn sm primary" data-hl-rem="${h}">Programmer ce rappel</button></div>`)
               : '<p class="small muted">Le rappel quotidien se programme dans l\'app Android.</p>'}`}
      </div>`;
    el.innerHTML = `<section class="card hl-card" aria-labelledby="hl-title"><h2 class="hl-title" id="hl-title">Santé et rappels</h2>${hcBlock}${remBlock}</section>`;
    if (LS.i18n && LS.i18n.translate) LS.i18n.translate(el);
    const msg = (s) => { const m = el.querySelector('[data-hl-msg]'); if (m) m.textContent = t(s); };
    const redraw = () => healthPanel(el, prof);
    const on = (sel, fn) => { const b = el.querySelector(sel); if (b) b.addEventListener('click', async () => { b.disabled = true; try { await fn(b); } catch (e) { console.warn('health', e); msg('Action impossible pour le moment.'); } b.disabled = false; }); };
    on('[data-hl-connect]', async () => {
      const av = await hcAvailable();
      if (av === 'NotInstalled') { msg('Installe ou mets à jour l\'app Health Connect depuis le Play Store, puis réessaie.'); return; }
      if (av !== 'Available') { msg('Health Connect n\'est pas disponible sur ce téléphone.'); return; }
      const ok = await hcConnect(prof);
      if (!ok) { msg('Accès refusé. Tu peux l\'autoriser plus tard dans Health Connect.'); return; }
      redraw(); APP.toast && APP.toast(t('Health Connect connecté'));
    });
    on('[data-hl-sync]', async () => { const days = await hcSync(prof, true); redraw(); msg(days.length ? 'Bilan mis à jour.' : 'Rien de nouveau à ajouter.'); });
    on('[data-hl-off]', async () => { await hcDisconnect(prof); redraw(); });
    on('[data-hl-rem]', async (b) => {
      g.smartRem = { on: true, hour: Number(b.dataset.hlRem) }; save();
      const ok = await remSchedule(prof);
      if (!ok) { g.smartRem.on = false; save(); }
      redraw();
      APP.toast && APP.toast(t(ok ? 'Rappel programmé' : 'Autorise les notifications pour recevoir ce rappel'));
    });
    on('[data-hl-rem-off]', async () => { g.smartRem = { on: false, hour: sr.hour }; save(); await remSchedule(prof); redraw(); });
  }

  /* Branchements */
  APP.on('habit-done', (d) => { const p = (d && d.prof) || APP.active(); if (!p || p.example) return; recordHour(p); save(); widgetPush(p); });
  ['xp', 'checkin', 'missions', 'rewards', 'quest-done'].forEach((ev) => APP.on(ev, (d) => widgetPush(d && d.prof)));
  let booted = false;
  APP.on('render', (d) => {
    const p = (d && d.prof) || APP.active();
    if (!p || booted) return;
    booted = true;
    widgetPush(p); remSchedule(p);
    hcSync(p).then((days) => { if (days && days.length && APP.render) APP.render(); }).catch(() => {});
  });
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => {
      const p = APP.active && APP.active(); if (!p) return;
      if (document.visibilityState === 'hidden') widgetWrite(p);
      else { remSchedule(p); hcSync(p).then((days) => { if (days && days.length && APP.render) APP.render(); }).catch(() => {}); }
    });
  }
  APP.slot('health', (el, prof) => healthPanel(el, prof));
  Object.assign(APP, { smartReminder, healthPanel, healthSync: (prof) => hcSync(prof || APP.active(), true), widgetRefresh: (prof) => widgetWrite(prof || APP.active()) });
})();
