/* Lifespan — Health Connect, widget d'écran d'accueil et rappels intelligents (N1). Contrat : docs/CONTRATS-GAMIFICATION-PLAN.md
   Données (dans le profil, rien n'est envoyé ailleurs) :
   - prof.game.hours = { "0".."23": nombre de coches à cette heure } (écouté sur 'habit-done')
   - prof.game.health = { on, at } (Health Connect accepté, dernière lecture)
   - prof.game.smartRem = { on, hour } (rappel quotidien à l'heure la plus efficace, notification n° 9001)
   - prof.game.notif = { on, adv, chest, fate } : notifications de l'Aventure (n° 9010–9029), API APP.notif.get() / set(patch)
   - prof.checkins[jour] : pas, sommeil, minutes actives lus dans Health Connect, sans jamais écraser une saisie manuelle
     (les champs remplis automatiquement sont listés dans .auto, une saisie manuelle les remplace).
   Widget Android : l'app écrit WIDGET_KEY (JSON) dans les préférences partagées « CapacitorStorage » (@capacitor/preferences),
   puis demande au widget de se redessiner (plugin natif LifespanWidget, voir android-extra/).
   Les boutons du widget remplissent QUEUE_KEY ; l'app la vide à l'ouverture et au retour au premier plan. */
(function () {
  const LS = window.LS = window.LS || {}, APP = LS.app = LS.app || {};

  /* ---------- Logique pure (testée dans tests/health.test.mjs) ---------- */
  const WIDGET_KEY = 'lifespan.widget';
  const REMINDER_ID = 9001; // identifiants réservés 9000–9099
  const HC_TYPES = ['Steps', 'SleepSession', 'ExerciseSession'];
  // Demandés à part, quand la personne veut aussi remplir ces mesures
  const HC_MORE = ['Vo2Max', 'RestingHeartRate', 'Weight', 'BloodPressure'];
  const AVG_DAYS = 28, AVG_MIN = 7; // moyennes sur 4 semaines complètes, au moins 7 jours de données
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
    // Téléphone et montre écrivent souvent les mêmes pas et la même nuit : un total par application source, on garde le plus grand
    const src = (r) => { const o = r && r.metadata && r.metadata.dataOrigin; return String((o && o.packageName) || o || ''); };
    const sum = () => { const m = new Map(); return { add: (r, n) => m.set(src(r), (m.get(src(r)) || 0) + n), top: () => (m.size ? Math.max(...m.values()) : null) }; };
    const steps = sum(), sleep = sum(), spans = [];
    (recs.Steps || []).forEach((r) => {
      const s = ms(r.startTime), e = ms(r.endTime), n = Number(r.count);
      if (!isFinite(s) || !isFinite(n) || n < 0) return;
      const len = isFinite(e) && e > s ? e - s : 0;
      const share = len ? overlap(s, e) / len : (s >= b.start && s < b.end ? 1 : 0);
      if (share > 0) steps.add(r, n * share);
    });
    out.steps = steps.top();
    // Sommeil : nuits qui se terminent ce jour-là, phases « éveillé » (1), « hors du lit » (3) et « éveillé au lit » (7) retirées
    const kept = {}; // la même nuit notée deux fois par la même app : la plus longue compte
    (recs.SleepSession || []).slice().sort((a, z) => (ms(z.endTime) - ms(z.startTime)) - (ms(a.endTime) - ms(a.startTime))).forEach((r) => {
      const s = ms(r.startTime), e = ms(r.endTime);
      if (!isFinite(s) || !isFinite(e) || e <= s || e < b.start || e >= b.end) return;
      const l = kept[src(r)] || (kept[src(r)] = []);
      if (l.some(([x, y]) => Math.min(e, y) - Math.max(s, x) > (e - s) / 2)) return;
      l.push([s, e]);
      let awake = 0;
      (r.stages || []).forEach((st) => { if (st && (st.stage === 1 || st.stage === 3 || st.stage === 7)) { const a = ms(st.startTime), z = ms(st.endTime); if (z > a) awake += Math.min(z, e) - Math.max(a, s); } });
      sleep.add(r, Math.max(0, e - s - Math.max(0, awake)) / 3600e3);
    });
    out.sleep = sleep.top();
    (recs.ExerciseSession || []).forEach((r) => {
      const s = ms(r.startTime), e = ms(r.endTime);
      if (!isFinite(s) || !isFinite(e) || e <= s) return;
      if (overlap(s, e) > 0) spans.push([Math.max(s, b.start), Math.min(e, b.end)]);
    });
    // Séances qui se chevauchent (même effort noté deux fois) : chaque minute compte une fois
    let end = 0; spans.sort((x, y) => x[0] - y[0]).forEach(([s, e]) => { const m = (e - Math.max(s, end)) / 60e3; if (m > 0) { out.active = (out.active || 0) + m; end = e; } });
    if (out.steps != null) out.steps = Math.round(out.steps);
    if (out.sleep != null) out.sleep = Math.min(16, Math.round(out.sleep * 10) / 10);
    if (out.active != null) out.active = Math.min(1440, Math.round(out.active));
    return out;
  }

  // Codes de séance Android (androidx.health.connect.client.records.ExerciseSessionRecord)
  // vigoureux : au moins 6 fois la dépense de repos dans le Compendium des activités physiques ; le doute va à « modéré ».
  const VIG = new Set([10, 11, 36, 38, 44, 50, 51, 52, 55, 56, 57, 64, 66, 68, 69, 80]);
  const STR = new Set([13, 70, 81]); // poids du corps, musculation, haltérophilie
  const NONE = new Set([33, 47, 48, 58, 71, 83]); // respiration, parapente, Pilates, voile, étirements, yoga : pas de l'aérobie
  const kindOf = (code) => { const c = Number(code); return VIG.has(c) ? 'vig' : STR.has(c) ? 'str' : NONE.has(c) ? null : 'mod'; };
  // Jours complets avant aujourd'hui, du plus ancien au plus récent
  function lastDays(now, n) { const out = []; for (let i = n; i >= 1; i--) { const d = new Date(now || Date.now()); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); out.push(dk(d)); } return out; }
  const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
  /* Moyennes proposées au profil : { days, steps, sleep, staged, mod, vig, str (min/sem), vo2max, rhr, weight, sbp, bp }.
     - pas et sommeil : moyenne des jours qui ont des données (un jour sans téléphone n'est pas un jour à 0 pas) ;
     - séances : total ramené à la semaine sur toute la période couverte, jours sans séance compris ;
     - séances qui se chevauchent : chaque minute compte une fois, au titre de la première commencée ;
     - VO2max, poids : dernière mesure ; pouls : moyenne ; tension : moyenne d'au moins 3 mesures. */
  function averages(recs, now) {
    const keys = lastDays(now, AVG_DAYS), by = keys.map((k) => summarize(recs, k)), t0 = dayBounds(keys[0]).start, t1 = dayBounds(keys[keys.length - 1]).end;
    const st = by.map((d) => d.steps).filter((x) => x != null && x > 0), sl = by.map((d) => d.sleep).filter((x) => x != null && x > 0);
    const out = { days: 0, steps: null, sleep: null, staged: false, mod: null, vig: null, str: null, vo2max: null, rhr: null, weight: null, sbp: null, bp: 0 };
    if (st.length >= AVG_MIN) out.steps = Math.round(mean(st));
    if (sl.length >= AVG_MIN) out.sleep = Math.round(mean(sl) * 10) / 10;
    // Phases connues la plupart des nuits : la durée est un temps endormi, pas un temps au lit
    const nights = (recs.SleepSession || []).filter((r) => { const e = ms(r.endTime); return e >= t0 && e < t1; });
    out.staged = nights.length > 0 && nights.filter((r) => (r.stages || []).some((x) => x && [4, 5, 6].includes(x.stage))).length * 2 > nights.length;
    const first = by.findIndex((d) => d.steps != null || d.sleep != null || d.active != null);
    out.days = first < 0 ? 0 : keys.length - first;
    if (out.days >= AVG_MIN && (recs.ExerciseSession || []).length) {
      const a0 = dayBounds(keys[first]).start, tot = { mod: 0, vig: 0, str: 0 }; let end = 0;
      (recs.ExerciseSession || []).map((r) => [Math.max(ms(r.startTime), a0), Math.min(ms(r.endTime), t1), kindOf(r.exerciseType)]).filter(([s, e]) => isFinite(s) && isFinite(e) && e > s).sort((x, y) => x[0] - y[0])
        .forEach(([s, e, k]) => { const m = (e - Math.max(s, end)) / 60e3; if (m > 0) { if (k) tot[k] += m; end = e; } });
      Object.keys(tot).forEach((k) => { out[k] = Math.round((tot[k] / out.days) * 7); });
    }
    const inWin = (type) => (recs[type] || []).filter((r) => { const x = ms(r.time); return x >= t0 && x <= new Date(now || Date.now()).getTime(); }).sort((x, y) => ms(x.time) - ms(y.time));
    const ok = (x, a, b) => { const n = Number(x); return isFinite(n) && n >= a && n <= b ? n : null; };
    const lastOf = (type, f) => { const l = inWin(type).map(f).filter((x) => x != null); return l.length ? l[l.length - 1] : null; };
    out.vo2max = lastOf('Vo2Max', (r) => ok(r.vo2MillilitersPerMinuteKilogram, 12, 75));
    const kg = (w) => (w ? ok(w.unit === 'pound' ? w.value * 0.45359 : w.unit === 'gram' ? w.value / 1000 : w.unit === 'ounce' ? w.value * 0.02835 : w.unit && w.unit !== 'kilogram' ? NaN : w.value, 30, 250) : null);
    out.weight = lastOf('Weight', (r) => kg(r.weight));
    const hr = inWin('RestingHeartRate').map((r) => ok(r.beatsPerMinute, 38, 120)).filter((x) => x != null); if (hr.length >= 3) out.rhr = Math.round(mean(hr));
    const bp = inWin('BloodPressure').map((r) => ok(r.systolic && r.systolic.value, 85, 210)).filter((x) => x != null); out.bp = bp.length; if (bp.length >= 3) out.sbp = Math.round(mean(bp));
    return out;
  }
  // Ce qui changerait dans le profil : [{ id, from, to, set: {…} }]. Rien n'est appliqué sans l'accord de la personne.
  function proposals(sum, values) {
    const v = values || {}, out = [], V = LS.VAR || {};
    const put = (id, to, set, soft = false) => { const d = V[id]; if (to == null || !d) return; const x = +(clampN(Math.round(to / d.step) * d.step, d.min, d.max)).toFixed(2); const s = Object.assign({ [id]: x }, set); const cur = (k) => (v[k] == null ? (V[k] && V[k].def != null ? V[k].def : null) : v[k]); if (Object.keys(s).some((k) => cur(k) !== s[k])) out.push({ id, from: v[id] == null ? null : v[id], to: x, set: s, soft }); };
    if (!sum) return out;
    put('steps', sum.steps);
    if (sum.mod != null) { const vig = Math.min(sum.vig || 0, 450); put('mvpa', sum.mod + 2 * vig, { vig: vig || null }); }
    if (sum.str) put('strength', sum.str); // 0 : beaucoup de gens ne notent pas leur musculation
    put('sleep', sum.sleep, { sleep_src: sum.staged ? 'capteur' : 'dit' });
    // Un test d'effort ou une tension prise à la clinique ne sont jamais remplacés d'office
    if (v.vo2max == null || v.vo2_src !== 'labo') put('vo2max', sum.vo2max, { vo2_src: 'montre' }, v.vo2max != null && v.vo2_src === 'terrain');
    put('rhr', sum.rhr); put('weight', sum.weight); put('sbp', sum.sbp, { sbp_src: 'maison' }, v.sbp != null && v.sbp_src !== 'maison');
    return out;
  }
  const clampN = (x, a, b) => Math.min(b, Math.max(a, x));
  // Minutes actives par semaine à partir des bilans : un jour rempli par le téléphone sans séance vaut 0, un bilan à la main laissé vide ne compte pas
  function weekActive(days) {
    const past = (days || []).filter((d) => d && !d.today);
    if (!past.some((d) => d.active != null && !isNaN(d.active))) return null; // aucune séance lue : accès refusé ou jamais notée, on ne touche à rien
    const l = past.map((d) => (d.active != null && !isNaN(d.active) ? Number(d.active) : (d.auto || []).length ? 0 : null)).filter((x) => x != null);
    return l.length ? mean(l) * 7 : null;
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

  /* File des touchers du widget : [{ day, key, grade (1 un peu … 3 fait), at (ms), pid }].
     Mêmes règles côté Java (LifespanWidgetProvider) pour l'ajout et le retrait. */
  const QUEUE_KEY = 'lifespan.widget.queue';
  const QUEUE_MAX = 30;
  const QUEUE_AGE = 48 * 3600e3;
  const queueParse = (raw) => {
    try { const q = typeof raw === 'string' ? JSON.parse(raw) : raw; return Array.isArray(q) ? q.filter((e) => e && typeof e === 'object') : []; } catch (e) { return []; }
  };
  const sameSlot = (a, b) => a.day === b.day && a.key === b.key && (a.pid || '') === (b.pid || '');
  const sameEntry = (a, b) => sameSlot(a, b) && a.grade === b.grade && a.at === b.at;
  // Un toucher : même gradation = annulé ; plus forte = remplace ; plus faible = ignoré
  function queueToggle(queue, entry) {
    const q = queueParse(queue), old = q.find((e) => sameSlot(e, entry));
    if (old && old.grade > entry.grade) return q;
    const rest = q.filter((e) => !sameSlot(e, entry));
    if (!old || old.grade < entry.grade) rest.push(entry);
    return rest.slice(-QUEUE_MAX);
  }
  // Ce que l'app applique (apply) et ce qu'elle retire ensuite de la file (ack). Les touchers d'un autre profil restent.
  function queuePlan(queue, { now = Date.now(), keys = [], pid = '' } = {}) {
    const known = new Set(keys), days = syncDays(now), best = new Map(), ack = [];
    queueParse(queue).forEach((e) => {
      const age = now - e.at;
      const valid = typeof e.key === 'string' && [1, 2, 3].includes(e.grade) && days.includes(e.day) && age <= QUEUE_AGE && age >= -5 * 60e3;
      if (valid && e.pid && e.pid !== pid) return;
      ack.push(e);
      if (!valid || !known.has(e.key)) return;
      const id = e.day + ' ' + e.key, o = best.get(id);
      if (!o || e.grade > o.grade) best.set(id, e);
    });
    return { apply: Array.from(best.values()).sort((a, b) => a.at - b.at), ack };
  }
  const queueAck = (queue, ack) => queueParse(queue).filter((e) => !queueParse(ack).some((a) => sameEntry(a, e)));

  // Objectif du widget : gradation actuelle et dégâts par gradation (point faible : +1 si fait ; voleur : 1 geste = 1)
  function widgetGoal(item, hunt) {
    const grade = item.done ? 3 : Math.max(0, Math.min(3, item.grade | 0));
    const dmg = hunt && hunt.mon === 'voleur' ? [0, 1, 1, 1] : [0, 1, 2, item.weak ? 5 : 4];
    return { key: String(item.key), label: String(item.label || '').slice(0, 80), grade, dmg };
  }

  // Données du widget (JSON écrit dans les préférences partagées)
  function widgetData({ streak = 0, items = [], freezes = 0, adv = 0, now = Date.now(), labels = {}, hunt = null, goals = [], pid = '' } = {}) {
    const done = items.filter((i) => i && i.done).length, todo = items.find((i) => i && !i.done);
    const L = Object.assign({ streak: 'jours de série', missions: 'missions', freezes: 'gels', title: 'Lifespan', next: 'Ensuite', adv: 'actions d\'aventure', all: 'Tout est fait pour aujourd\'hui', open: 'Ouvre l\'app pour tes objectifs du jour' }, labels);
    return { v: 1, streak: Math.max(0, streak | 0), done, total: items.length, freezes: Math.max(0, freezes | 0), day: dk(now), at: new Date(now).toISOString(), labels: L,
      next: todo ? String(todo.label || '').slice(0, 80) : '', adv: Math.max(0, adv | 0), pct: items.length ? Math.round((done / items.length) * 100) : 0,
      pid: String(pid || ''), hunt: hunt ? { mon: String(hunt.mon || ''), name: String(hunt.name || ''), hp: Math.max(0, hunt.hp | 0), max: Math.max(1, hunt.max | 0) } : null,
      goals: (goals || []).filter((g) => g && g.key).slice(0, 3).map((g) => widgetGoal(g, hunt)) };
  }

  /* ---------- Notifications de l'Aventure (identifiants 9010–9029) ---------- */
  const NOTIF_IDS = [9010, 9029];
  const NOTIF_DEF = { on: false, adv: true, chest: true, fate: true };
  const plain = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
  function notifPrefs(prof) {
    const raw = prof && prof.game && plain(prof.game.notif) ? prof.game.notif : {}, out = {};
    Object.keys(NOTIF_DEF).forEach((k) => { out[k] = typeof raw[k] === 'boolean' ? raw[k] : NOTIF_DEF[k]; });
    return out;
  }
  // Dernier jour où au moins un objectif a été fait (null si jamais)
  function lastActiveDay(prof) {
    const days = [];
    const gd = ((prof || {}).game || {}).days || {};
    Object.keys(gd).forEach((k) => { if ((gd[k] || []).length) days.push(k); });
    ((prof || {}).quests || []).forEach((q) => Object.keys(q.log || {}).forEach((k) => { if (q.log[k] >= (q.kind === 'count' ? Math.max(1, q.target || 1) : 1)) days.push(k); }));
    Object.keys((prof || {}).checkins || {}).forEach((k) => { if (((prof.checkins[k] || {}).quests || []).length) days.push(k); });
    return days.sort().pop() || null;
  }
  const minutes = (hm) => { const [h, m] = String(hm).split(':').map(Number); return h * 60 + (m || 0); };
  // Repousse une heure tombée dans la plage calme à la fin de celle-ci
  function outOfQuiet(at, quiet) {
    const d = new Date(at), m = d.getHours() * 60 + d.getMinutes(), a = minutes(quiet.from), b = minutes(quiet.to);
    const inside = a > b ? m >= a || m < b : m >= a && m < b;
    if (!inside) return d;
    if (a > b && m >= a) d.setDate(d.getDate() + 1);
    d.setHours(Math.floor(b / 60), b % 60, 0, 0);
    return d;
  }
  // Rappels à programmer : [{ id, kind, at (ms), title, body }]. Pur : rien n'est lu ailleurs que dans les arguments.
  // opts : actions (prêtes), chest (coffre non ouvert), quiet {from,to}, max (par jour), other (autres rappels quotidiens), times.
  function planNotifs(prof, now, opts = {}) {
    const p = notifPrefs(prof);
    if (!prof || prof.example || !p.on) return [];
    const t0 = new Date(now || Date.now()), today = dk(t0), adv = plain((prof.game || {}).adv) ? prof.game.adv : {};
    const quiet = opts.quiet || { from: '21:30', to: '08:00' }, max = Math.max(0, (opts.max != null ? opts.max : 2) - (opts.other || 0));
    const times = Object.assign({ fate: '18:00', chest: '19:00', adv: '12:30' }, opts.times);
    const on = (key, hm) => { const d = parseDay(key); d.setMinutes(minutes(hm)); return outOfQuiet(d, quiet); };
    const shift = (key, n) => { const d = parseDay(key); d.setDate(d.getDate() + n); return dk(d); };
    const upcoming = (hm) => { const d = on(today, hm); return d > t0 ? d : on(shift(today, 1), hm); };
    const out = [];
    // Rappel doux au lendemain d'un jour sans objectif, avant que le dé du destin n'entre en jeu (jamais en mode Doux)
    const last = lastActiveDay(prof);
    if (p.fate && last && (adv.mode === 'aventure' || adv.mode === 'heroique')) {
      out.push({ kind: 'fate', at: on(shift(last, 2), times.fate), title: 'Ton héros t\'attend au bord du chemin', body: 'Un seul petit objectif suffit pour reprendre la route, à ton rythme.' });
    }
    const chest = opts.chest != null ? !!opts.chest : !!(plain(adv.chest) && adv.chest[today] && adv.chestSeen !== today);
    if (p.chest && chest) out.push({ kind: 'chest', at: upcoming(times.chest), title: 'Un coffre t\'attend', body: 'Tu l\'as trouvé en route. Viens voir ce qu\'il contient.' });
    if (p.adv && (opts.actions || 0) > 0) out.push({ kind: 'adv', at: upcoming(times.adv), title: 'Ton aventure peut continuer', body: 'Tes efforts t\'ont donné des actions prêtes à jouer.' });
    const rest = adv.rest;
    const day = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : v ? dk(v) : null);
    const resting = (key) => !!rest && (!day(rest.from) || key >= day(rest.from)) && (!day(rest.until) || key <= day(rest.until));
    const count = {};
    return out.filter((n) => {
      const k = dk(n.at);
      if (n.at <= t0 || resting(k) || (count[k] || 0) >= max) return false;
      count[k] = (count[k] || 0) + 1;
      return true;
    }).slice(0, NOTIF_IDS[1] - NOTIF_IDS[0] + 1).map((n, i) => Object.assign({}, n, { id: NOTIF_IDS[0] + i, at: n.at.getTime() }));
  }

  LS.healthLogic = { QUEUE_KEY, QUEUE_MAX, queueParse, queueToggle, queuePlan, queueAck, widgetGoal, NOTIF_IDS, notifPrefs, lastActiveDay, planNotifs, WIDGET_KEY, REMINDER_ID, HC_TYPES, HC_MORE, AVG_DAYS, kindOf, lastDays, averages, proposals, weekActive, dayBounds, syncDays, queryRange, summarize, mergeCheckin, applyDays, recordHour, bestHour, hourText, widgetData };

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
    if (ok) { await hcSync(prof, true); autoCheck(prof); }
    return ok;
  }
  // Lit toutes les pages (l'extension en rend 1 000 enregistrements au plus à la fois)
  async function readAll(hc, type, range) {
    const out = []; let token, n = 0;
    do {
      const r = (await hc.readRecords(Object.assign({ type, timeRangeFilter: range, pageSize: 1000 }, token ? { pageToken: token } : {}))) || {};
      out.push(...(r.records || [])); token = r.pageToken || null;
    } while (token && ++n < 60);
    return out;
  }
  // Types réellement autorisés (noms Android) ; si l'extension ne sait pas répondre, on tente tout
  const PERM = { Steps: 'READ_STEPS', SleepSession: 'READ_SLEEP', ExerciseSession: 'READ_EXERCISE', Vo2Max: 'READ_VO2_MAX', RestingHeartRate: 'READ_RESTING_HEART_RATE', Weight: 'READ_WEIGHT', BloodPressure: 'READ_BLOOD_PRESSURE' };
  const allowed = (r, types) => { const l = (r && r.grantedPermissions) || []; return r && r.hasAllPermissions && !l.length ? types.slice() : types.filter((x) => l.some((p) => String(p).endsWith(PERM[x]))); };
  async function granted(hc, types) { try { return allowed(await hc.checkHealthPermissions({ read: types, write: [] }), types); } catch (e) { return types.slice(); } }
  // Moyennes sur 4 semaines, à la demande. Gardées dans le profil (jamais appliquées seules).
  async function hcAverages(prof, more) {
    const hc = HC(), g = prof.game || (prof.game = {}), hs = g.health; if (!hc || !hs || !hs.on) return null;
    if (more && !hs.more) { const r = await hc.requestHealthPermissions({ read: HC_TYPES.concat(HC_MORE), write: [] }); hs.more = allowed(r, HC_TYPES.concat(HC_MORE)).some((x) => HC_MORE.includes(x)); }
    const keys = lastDays(Date.now(), AVG_DAYS), range = { type: 'between', startTime: new Date(dayBounds(keys[0]).start - 12 * 3600e3).toISOString(), endTime: new Date().toISOString() }, recs = {};
    let failed = false;
    await Promise.all((await granted(hc, HC_TYPES.concat(hs.more ? HC_MORE : []))).map(async (type) => { try { recs[type] = await readAll(hc, type, range); } catch (e) { failed = true; console.warn('Health Connect', type, e); } }));
    if (failed) return null; // lecture incomplète : l'ancien bilan reste
    hs.sum = Object.assign(averages(recs, Date.now()), { at: new Date().toISOString() });
    save();
    return hs.sum;
  }
  let syncing = null;
  async function hcSync(prof, force) {
    const g = prof && prof.game, hs = g && g.health, hc = HC();
    if (!hc || !hs || !hs.on || prof.example) return [];
    if (!force && hs.at && Date.now() - new Date(hs.at) < 2 * 60e3) return [];
    if (syncing) return syncing;
    syncing = (async () => {
      const byDay = {};
      for (const k of syncDays()) {
        const recs = {};
        for (const type of HC_TYPES) {
          try { recs[type] = await readAll(hc, type, queryRange(k)); } catch (e) { recs[type] = []; console.warn('Health Connect', type, e); }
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

  /* Aventure : écrite par un autre module, toujours lue avec protection */
  const advActions = (prof) => { try { return Math.max(0, Number(LS.Adventure && LS.Adventure.state(prof).actions) || 0); } catch (e) { return 0; } };
  const autoCheck = (prof) => { try { return APP.autoValidate ? APP.autoValidate(prof) : []; } catch (e) { console.error('health auto', e); return []; } };

  /* Notifications */
  async function notifSync(prof, ask) {
    const ln = APP.nativeLN && APP.nativeLN();
    if (!ln) return false;
    try {
      const pend = await ln.getPending();
      const mine = ((pend && pend.notifications) || []).filter((n) => Number(n.id) >= NOTIF_IDS[0] && Number(n.id) <= NOTIF_IDS[1]);
      if (mine.length) await ln.cancel({ notifications: mine.map((n) => ({ id: n.id })) });
      if (!prof || prof.example || !notifPrefs(prof).on) return false;
      let perm = await ln.checkPermissions();
      if (perm.display !== 'granted' && ask) perm = await ln.requestPermissions();
      if (perm.display !== 'granted') return false;
      const list = planNotifs(prof, new Date(), { actions: advActions(prof), other: ((prof.game || {}).smartRem || {}).on ? 1 : 0 });
      if (list.length) await ln.schedule({ notifications: list.map((n) => ({ id: n.id, title: t(n.title), body: t(n.body), schedule: { at: new Date(n.at), allowWhileIdle: true } })) });
      return true;
    } catch (e) { console.warn('Notifications', e); return false; }
  }
  APP.notif = {
    get: () => notifPrefs(APP.active && APP.active()),
    set: async (patch) => {
      const prof = APP.active && APP.active();
      if (!prof) return notifPrefs(null);
      const g = prof.game || (prof.game = {}), next = notifPrefs(prof);
      Object.keys(NOTIF_DEF).forEach((k) => { if (patch && typeof patch[k] === 'boolean') next[k] = patch[k]; });
      g.notif = next; save();
      await notifSync(prof, next.on);
      return next;
    }
  };

  /* Widget */
  // Libellés du widget absents des dictionnaires : anglais ajouté ici
  Object.assign((LS.I18N_EN = LS.I18N_EN || {}), {
    'Fait': 'Done', 'Un peu': 'A bit', 'Vie': 'HP', 'estimation': 'estimate', 'Choisis ton but': 'Choose your goal',
    'Portrait du monstre': 'Monster portrait', 'choisi': 'selected', 'toucher pour annuler': 'tap to undo',
    'Victoire : ouvre Lifespan': 'Victory: open Lifespan'
  });
  const pidOf = (prof) => String((prof && prof.id) || (APP.store && APP.store.data && APP.store.data.activeId) || '');
  // Chasse et objectifs du jour du profil actif (APP.quest ne connaît que lui)
  function questState(prof) {
    const out = { hunt: null, goals: [], more: [] };
    const Q = APP.quest;
    if (!Q || !prof || (APP.active && APP.active() !== prof)) return out;
    try { out.hunt = (Q.battle && Q.battle()) || null; } catch (e) { console.warn('widget battle', e); }
    try { const d = (Q.today && Q.today()) || {}; out.goals = d.main || []; out.more = d.more || []; } catch (e) { console.warn('widget today', e); }
    return out;
  }
  // Vide la file du widget : lecture, application par APP.quest.mark, puis retrait des seules entrées traitées
  // (un toucher arrivé entre-temps reste en file ; le plugin natif sérialise lecture et écriture).
  let draining = null;
  function widgetDrain(prof) {
    if (draining) return draining;
    draining = (async () => {
      const W = plugin('LifespanWidget'), P = plugin('Preferences');
      if (!W || !W.peek || !prof || prof.example || !APP.quest || !APP.quest.mark || APP.active() !== prof) return 0;
      try {
        const queue = queueParse((await W.peek() || {}).queue);
        if (!queue.length) return 0;
        const st = questState(prof);
        let items = [], shown = [];
        try { items = APP.todayItems(prof) || []; } catch (e) { items = []; }
        try { shown = (JSON.parse((await P.get({ key: WIDGET_KEY })).value).goals) || []; } catch (e) { shown = []; }
        // Les clés montrées par le widget comptent aussi : un objectif d'hier peut ne plus être dans la liste du jour
        const keys = [].concat(items, st.goals, st.more, shown).map((i) => i && i.key);
        const now = Date.now(), today = dk(now), plan = queuePlan(queue, { now, keys, pid: pidOf(prof) });
        let n = 0;
        for (const e of plan.apply) {
          const cur = e.day === today && st.goals.concat(st.more, items).find((i) => i && i.key === e.key);
          if (cur && (cur.done || cur.grade >= e.grade)) continue;
          try { await APP.quest.mark(e.key, e.grade, null, { day: e.day, from: 'widget' }); n++; } catch (err) { console.warn('widget mark', e.key, err); }
        }
        if (plan.ack.length) await W.ack({ entries: JSON.stringify(plan.ack) });
        return n;
      } catch (e) { console.warn('widget file', e); return 0; }
    })().finally(() => { draining = null; });
    return draining;
  }
  let wTimer = 0;
  function widgetPush(prof) {
    clearTimeout(wTimer);
    wTimer = setTimeout(() => { const p = prof || APP.active(); widgetWrite(p); notifSync(p); }, 400);
  }
  async function widgetWrite(prof) {
    const P = plugin('Preferences');
    if (!P || !prof || prof.example) return;
    let items = [], streak = 0, freezes = 0;
    try { items = APP.todayItems(prof) || []; } catch (e) { items = []; }
    try { streak = APP.streak(prof) || 0; } catch (e) { streak = 0; }
    try { const st = APP.rewards && APP.rewards.state && APP.rewards.state(prof); freezes = (st && (st.freezes != null ? st.freezes : st.wallet && st.wallet.freezes)) || (((prof.game || {}).wallet || {}).freezes) || 0; } catch (e) { freezes = 0; }
    const st = questState(prof);
    const hunt = st.hunt && Object.assign({}, st.hunt, { name: t(st.hunt.name) });
    const goals = st.goals.map((i) => Object.assign({}, i, { label: t(i.label) }));
    const labels = { done: t('Fait'), some: t('Un peu'), hp: t('Vie'), estimate: t('estimation'), choose: t('Choisis ton but'), portrait: t('Portrait du monstre'), marked: t('choisi'), undo: t('toucher pour annuler'), win: t('Victoire : ouvre Lifespan'), streak: t('jours de série'), missions: t('missions'), freezes: t('gels'), title: 'Lifespan', next: t('Ensuite'), adv: t('actions d\'aventure'), all: t('Tout est fait pour aujourd\'hui'), open: t('Ouvre l\'app pour tes objectifs du jour') };
    const data = widgetData({ streak, items: items.map((i) => Object.assign({}, i, { label: t(i.label) })), freezes, adv: advActions(prof), labels, hunt, goals, pid: pidOf(prof) });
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
      const mine = ((pend && pend.notifications) || []).filter((n) => Number(n.id) >= 9000 && Number(n.id) <= 9009);
      if (!sr || !sr.on || prof.example || (LS.Adventure && LS.Adventure.isResting && LS.Adventure.isResting(prof))) { if (mine.length) await ln.cancel({ notifications: mine.map((n) => ({ id: n.id })) }); return false; }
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
    const props = hs.sum ? proposals(hs.sum, prof.values) : [];
    const avgHTML = () => {
      const btns = `<div class="hl-acts"><button type="button" class="btn sm${props.length ? ' ghost' : ' primary'}" data-hl-avg>${hs.sum ? 'Recalculer' : 'Calculer mes moyennes'}</button>${hs.more ? '' : '<button type="button" class="btn sm ghost" data-hl-more>Ajouter VO2max, pouls, poids et tension</button>'}</div>`;
      if (!hs.sum) return '<p class="small muted">Lifespan peut lire tes pas, ton sommeil et tes séances des 4 dernières semaines et te proposer de les mettre dans ton profil. Tu choisis ce que tu gardes.</p>' + btns;
      if (!props.length) return `<p class="small muted">${hs.sum.days >= AVG_MIN ? 'Ton profil correspond déjà à tes moyennes.' : 'Pas encore assez de données : il faut au moins 7 jours.'}</p>` + btns;
      const val = (id, x) => esc(APP.fmtVal(LS.VAR[id], x, Object.assign({}, prof.values, { height: prof.height })));
      return `<ul class="hl-sum">${props.map((p) => `<li><label><input type="checkbox"${p.soft ? '' : ' checked'} data-hl-p="${p.id}"><span><b>${esc(LS.VAR[p.id].label)}</b><span class="xs muted">${p.from == null ? '<span>Inconnu</span>' : val(p.id, p.from)} → ${val(p.id, p.to)}</span>${p.soft ? '<span class="xs">Remplace une mesure plus précise : à cocher si tu le veux.</span>' : ''}</span></label></li>`).join('')}</ul>
        <div class="hl-acts"><button type="button" class="btn sm primary" data-hl-use>Mettre dans mon profil</button></div>` + btns;
    };
    const hcBlock = !isNat ? '' : `<div class="hl-sec">
        <h3 class="hl-h" id="hl-h-hc">Health Connect</h3>
        ${hs.on
          ? `<p class="small muted">Connecté. Pas, sommeil et minutes actives d'hier et d'aujourd'hui remplissent ton bilan du jour, sans remplacer ce que tu as saisi toi-même.${last ? ` <span>Dernière lecture :</span> <span data-notr>${esc(lastTxt)}</span>` : ''}</p>
             <div class="hl-acts"><button type="button" class="btn sm primary" data-hl-sync>Mettre à jour</button><button type="button" class="btn sm ghost" data-hl-off>Déconnecter</button></div>
             <h4 class="hl-h">Mes moyennes sur 4 semaines</h4>${avgHTML()}`
          : `<p class="small muted">Facultatif. Avec ton accord, Lifespan lit seulement tes pas, ton sommeil et tes séances (4 dernières semaines) pour remplir ton bilan du jour et te proposer tes moyennes. Rien n'est écrit dans Health Connect. Les chiffres restent dans ton profil : sur ce téléphone, et chiffrés en ligne si tu as un compte.</p>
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
    on('[data-hl-avg]', async () => { msg('Lecture en cours…'); const s = await hcAverages(prof); redraw(); if (!s) msg('La lecture a échoué. Tes moyennes d\'avant sont gardées, réessaie plus tard.'); });
    on('[data-hl-more]', async () => { const s = await hcAverages(prof, true); redraw(); if (hs.more && !s) msg('La lecture a échoué. Tes moyennes d\'avant sont gardées, réessaie plus tard.'); if (!hs.more) msg('Accès refusé. Tu peux l\'autoriser plus tard dans Health Connect.'); });
    on('[data-hl-use]', async () => {
      const keep = new Set(Array.from(el.querySelectorAll('[data-hl-p]:checked'), (x) => x.dataset.hlP)), v = Object.assign({}, prof.values), used = props.filter((p) => keep.has(p.id));
      if (!used.length) { msg('Coche au moins une ligne.'); return; }
      used.forEach((p) => Object.assign(v, p.set));
      // Mesurées et acceptées : ces réponses sont connues, même si la valeur ne change pas ; une variable retirée revient dans le calcul
      const unk = LS.engine.unknownEssentials(prof); if (unk.length) { prof.asked = Object.assign({}, prof.asked); LS.VARS.forEach((x) => { if (x.need && (!unk.includes(x.id) || keep.has(x.id))) prof.asked[x.id] = 1; }); }
      if (Array.isArray(prof.excluded)) { prof.excluded = prof.excluded.filter((id) => !keep.has(id)); if (!prof.excluded.length) delete prof.excluded; }
      APP.saveValues(prof, v); redraw(); APP.toast && APP.toast(t('Profil mis à jour avec tes moyennes'));
    });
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
  APP.on('habit-done', (d) => { const p = (d && d.prof) || APP.active(); if (!p || p.example) return; if (!d || !d.auto) { recordHour(p); save(); } widgetPush(p); });
  APP.on('adv', (d) => { const p = d && d.prof; if (p && ((p.game || {}).smartRem || {}).on) remSchedule(p); }); // mode Repos activé ou terminé
  ['xp', 'checkin', 'missions', 'rewards', 'quest-done', 'adv', 'hunt', 'hunt-hit', 'hunt-win', 'hunt-start'].forEach((ev) => APP.on(ev, (d) => widgetPush(d && d.prof)));
  // À l'ouverture et au retour au premier plan : file du widget vidée, relecture Health Connect, puis validation des cibles atteintes
  // Données d'un autre appareil d'abord : un toucher du widget écrit sur l'ancienne version serait perdu
  const pulled = () => (APP.pulling ? Promise.race([APP.pulling, new Promise((r) => setTimeout(r, 4000))]) : Promise.resolve());
  const refresh = () => pulled().then(() => { const p = APP.active(); return p ? refreshNow(p) : null; });
  const refreshNow = (p) => widgetDrain(p).then(() => hcSync(p)).catch(() => []).then((days) => { const done = autoCheck(p); widgetPush(p); if (((days && days.length) || done.length) && APP.render) APP.render(); });
  let booted = false;
  APP.on('render', (d) => {
    const p = (d && d.prof) || APP.active();
    if (!p || booted) return;
    booted = true;
    remSchedule(p);
    setTimeout(refresh, 0);
  });
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => {
      const p = APP.active && APP.active(); if (!p) return;
      if (document.visibilityState === 'hidden') { widgetWrite(p); notifSync(p); }
      else { remSchedule(p); setTimeout(refresh, 0); }
    });
  }
  APP.slot('health', (el, prof) => healthPanel(el, prof));
  Object.assign(APP, { smartReminder, healthPanel, healthConnect: hcConnect, healthAverages: hcAverages, healthSync: (prof) => hcSync(prof || APP.active(), true), widgetDrain: (prof) => widgetDrain(prof || APP.active()), widgetRefresh: (prof) => widgetWrite(prof || APP.active()) });
})();
