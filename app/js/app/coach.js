/* Lifespan — le Coach (APP.coach) : une phrase → petits objectifs, mot du jour, version de 2 minutes, bilan de la semaine, question libre,
   réglage de l'IA. Voir docs/CONTRATS-SCENES.md (lot IA). Tout marche sans clé ; l'IA ne fait qu'améliorer.
   Données : prof.game.coach = { v: 1, mini: { id: texte }, added: { id: jour }, tuned: jour, tryDay: jour, day: { d, lang, text } }, relu avec méfiance. */
(function (root) {
  const LS = (root.LS = root.LS || {}), APP = (LS.app = LS.app || {}), AI = LS.AI;
  if (!AI) return;
  const plain = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
  const own = (o, k) => plain(o) && typeof k === 'string' && k !== '__proto__' && Object.prototype.hasOwnProperty.call(o, k);
  const T = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s), lang = () => (LS.i18n && LS.i18n.lang === 'en' ? 'en' : 'fr');
  // Phrase à trous : la phrase est traduite d'abord, les valeurs sont posées ensuite
  const F = (s, v) => { const t = T(s).replace(/\{(\w+)\}/g, (m, k) => (own(v, k) ? String(v[k]) : m)); return LS.i18n && LS.i18n.plural ? LS.i18n.plural(t) : t.replace(/\(s\)/g, 's'); };
  const isDay = (k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k);
  const noon = (d) => { const x = d == null ? new Date() : isDay(d) ? new Date(d + 'T12:00:00') : new Date(d); x.setHours(12, 0, 0, 0); return x; };
  const dk = (d) => { const x = noon(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const shift = (day, n) => { const x = noon(day); x.setDate(x.getDate() + n); return dk(x); };
  const gapDays = (a, b) => Math.round((noon(b) - noon(a)) / 864e5);
  const dow = (day) => (noon(day).getDay() + 6) % 7;
  const safe = (fn, d) => { try { const v = fn(); return v == null ? d : v; } catch (e) { return d; } };
  const DAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  const IDK = /^[A-Za-z0-9:_-]{1,60}$/;

  /* ---------- Mémoire du coach ---------- */
  function mem(prof) {
    const r = plain(prof) && plain(prof.game) && plain(prof.game.coach) ? prof.game.coach : {}, out = { v: 1, mini: {}, added: {}, tuned: isDay(r.tuned) ? r.tuned : null, tryDay: isDay(r.tryDay) ? r.tryDay : null, day: null };
    if (plain(r.mini)) Object.keys(r.mini).filter((k) => IDK.test(k) && k !== '__proto__').slice(-60).forEach((k) => { const t = AI.cleanText(r.mini[k], 80); if (t && !AI.coachBanned(t)) out.mini[k] = t; });
    if (plain(r.added)) Object.keys(r.added).filter((k) => IDK.test(k) && k !== '__proto__' && isDay(r.added[k])).slice(-60).forEach((k) => { out.added[k] = r.added[k]; });
    if (plain(r.day) && isDay(r.day.d) && ['fr', 'en'].includes(r.day.lang)) { const t = AI.cleanText(r.day.text, 200); if (t && !AI.coachBanned(t)) out.day = { d: r.day.d, lang: r.day.lang, text: t }; }
    return out;
  }
  function remember(prof, patch) { if (!plain(prof.game)) prof.game = {}; prof.game.coach = Object.assign(mem(prof), patch); }

  /* ---------- Les vrais chiffres ---------- */
  function gestures(prof, day) {
    if (LS.Quest && LS.Quest.gestures) return Object.keys(safe(() => LS.Quest.gestures(prof, day), {}));
    const l = plain(prof.game) && plain(prof.game.days) ? prof.game.days[day] : null;
    return Array.isArray(l) ? l.filter((x) => typeof x === 'string') : [];
  }
  function restOn(prof, day) {
    const g = plain(prof.game) ? prof.game : {}, r = plain(g.adv) && plain(g.adv.rest) ? g.adv.rest : null, fz = plain(g.wallet) && plain(g.wallet.frozenDays) ? g.wallet.frozenDays : {};
    return !!fz[day] || !!(r && isDay(r.from) && isDay(r.until) && day >= r.from && day <= r.until);
  }
  // items (facultatif) : objectifs du jour { key, label, done }
  function facts(prof, now, items) {
    const today = dk(now), active = (d) => gestures(prof, d).length > 0 || own(prof.checkins, d);
    const list = Array.isArray(items) ? items : [], days = Array.from({ length: 28 }, (_, i) => shift(today, -i - 1));
    const past = Array.from(new Set(Object.keys(plain(prof.game) && plain(prof.game.days) ? prof.game.days : {}).concat(Object.keys(plain(prof.checkins) ? prof.checkins : {})))).filter((d) => isDay(d) && d < today && active(d)).sort();
    const last = past.length ? past[past.length - 1] : null, first = past[0] || null;
    let gap = null;
    if (active(today)) gap = 0;
    else if (last) { gap = 0; for (let d = shift(last, 1); d < today; d = shift(d, 1)) if (!restOn(prof, d)) gap++; } // jours manqués, repos non compté
    // Jour difficile : le même jour de semaine sur 4 semaines, comparé aux autres jours
    const seen = days.filter((d) => first && d >= first && !restOn(prof, d)), same = seen.filter((d) => dow(d) === dow(today)), rest = seen.filter((d) => dow(d) !== dow(today));
    const rate = (l) => (l.length ? l.filter(active).length / l.length : 0);
    const hard = same.length >= 3 && rate(same) <= 0.5 && rate(rest) - rate(same) >= 0.3 ? { day: dow(today), done: same.filter(active).length, of: same.length } : null;
    // Point faible : un objectif du jour déjà réussi, mais plus depuis au moins 3 jours
    let weak = null;
    list.filter((i) => i && !i.done && typeof i.key === 'string' && !AI.careTitle(i.label || i.title)).forEach((i) => {
      const n = days.findIndex((d) => gestures(prof, d).includes(i.key)) + 1; // il y a n jours
      if (n >= 3 && (!weak || n > weak.ago)) weak = { key: i.key, title: String(i.label || i.title || '').slice(0, 80), ago: n, item: i };
    });
    return {
      today, resting: restOn(prof, today) && !active(today), never: !last && !active(today), gap, activeToday: active(today),
      streak: LS.Rewards && LS.Rewards.streak ? safe(() => LS.Rewards.streak(prof, noon(now)), 0) : 0, left: list.filter((i) => i && !i.done).length, total: list.length, hard, weak
    };
  }
  const MARKS = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 365];
  function lineOf(f) {
    if (f.resting) return T('Repos prévu : profites-en, ta série t\'attend.');
    if (f.never) return T('Un seul petit geste suffit pour commencer. Deux minutes, pas plus.');
    if (!f.activeToday && f.gap >= 3) return F('Bon retour ! {n} jours de pause et rien n\'est perdu. Un geste de 2 minutes relance tout.', { n: f.gap });
    if (f.total && !f.left) return f.streak > 1 ? F('Tout est fait aujourd\'hui. Série en cours : {n} jours.', { n: f.streak }) : T('Tout est fait aujourd\'hui. Savoure !');
    if (!f.activeToday && MARKS.includes(f.streak + 1)) return F('Un geste aujourd\'hui et ta série atteint {n} jours.', { n: f.streak + 1 });
    if (f.hard && !f.activeToday) return F('Le {day} est souvent plus dur : {a} sur {b} ces dernières semaines. Vise la version mini.', { day: T(DAYS[f.hard.day]), a: f.hard.done, b: f.hard.of });
    if (f.weak && f.weak.title) return F('« {title} » : la dernière fois remonte à {n} jours. Sa version mini suffit aujourd\'hui.', { title: T(f.weak.title), n: f.weak.ago });
    if (f.activeToday && f.left) return f.left === 1 ? T('C\'est lancé ! Il reste un seul objectif aujourd\'hui.') : F('C\'est lancé ! Il reste {n} objectifs aujourd\'hui.', { n: f.left });
    if (f.streak > 1) return F('Série de {n} jours. Choisis le geste le plus facile et commence par lui.', { n: f.streak });
    return T('Choisis le geste le plus facile et commence par lui.');
  }

  /* ---------- Bilan de la semaine ---------- */
  // Réussite par objectif sur 7 jours. Un objectif n'est compté qu'à partir du jour où il existait vraiment.
  function weekRates(prof, now, todayOf) {
    const today = dk(now), m = mem(prof), hunt = plain(prof.game) && plain(prof.game.hunt) && isDay(prof.game.hunt.since) ? prof.game.hunt.since : null, firstOf = {}, by = {};
    Object.keys(plain(prof.game) && plain(prof.game.days) ? prof.game.days : {}).filter(isDay).sort().forEach((d) => gestures(prof, d).forEach((k) => { if (!own(firstOf, k)) firstOf[k] = d; }));
    for (let i = 6; i >= 0; i--) {
      const d = shift(today, -i), got = gestures(prof, d);
      if (restOn(prof, d) && !got.length) continue;
      (safe(() => todayOf(noon(d)), []) || []).forEach((x) => {
        if (!x || typeof x.key !== 'string') return;
        const id = x.key.slice(2), born = own(m.added, id) ? m.added[id] : /^m:(?:p:|m:hunt-)/.test(x.key) && hunt ? hunt : own(firstOf, x.key) ? firstOf[x.key] : null, ok = got.includes(x.key);
        if (!born || d < born || (d === today && !ok)) return; // aujourd'hui n'est pas fini
        const r = by[x.key] || (by[x.key] = { key: x.key, id, m: x, planned: 0, done: 0 });
        r.planned++; if (ok) r.done++;
      });
    }
    return Object.values(by).map((r) => Object.assign(r, { rate: r.done / r.planned }));
  }
  const CAP = { min: 60, pas: 12000, steps: 12000, portions: 10, servings: 10, verres: 8, glasses: 8, pauses: 8, breaks: 8, fois: 3, times: 3, repas: 3, pages: 20 }, STEP = { min: 1, pas: 500, steps: 500 }, FEW = { force: 3, course: 5, velo: 5 };
  const LIMIT = /au plus|at most|z[ée]ro|\bsans\b|without|cigarette|repousser|attendre|alcool|alcohol/i; // une limite ne se tourne pas comme une quantité
  const fmt = (n) => { const s = String(Math.round(n * 100) / 100); return lang() === 'fr' ? s.replace('.', ',') : s; };
  // Une mission un peu plus légère (dir -1) ou un peu plus longue (dir 1), ou null si ce n'est pas possible sans risque
  function tweak(m, dir, scene) {
    if (!plain(m) || typeof m.title !== 'string' || !Array.isArray(m.days)) return null;
    if (AI.careTitle(m.title) || (dir > 0 && AI.coachBanned(m.title))) return null; // un soin ne s'allège pas ; une privation ne s'augmente pas
    const lim = LIMIT.test(m.title), t = /(\d+)(\s?)(min|pages|pauses)\b/i.exec(m.title), unit = m.amount != null ? String(m.unit || '').toLowerCase() : t ? t[3].toLowerCase() : '';
    const amount = m.amount != null ? m.amount : t ? Number(t[1]) : null;
    if (!lim && amount && own(CAP, unit)) {
      const st = STEP[unit] || 1, raw = dir > 0 ? Math.min(CAP[unit], amount + Math.max(st, Math.floor((amount * 0.2) / st) * st)) : Math.max(st, amount - Math.max(st, Math.round((amount * 0.25) / st) * st));
      if (raw !== amount && (dir > 0) === (raw > amount)) {
        const title = m.title.replace(new RegExp('(^|[^\\d.,])' + String(amount).replace('.', '[.,]') + '(?![\\d])'), (x, a) => a + fmt(raw));
        if (!AI.coachBanned(title)) return Object.assign({}, m, { title, amount: m.amount != null ? raw : m.amount, auto: undefined });
      }
    }
    const max = own(FEW, scene) ? FEW[scene] : 7, n = m.days.length;
    if (dir < 0 && n > 2) return Object.assign({}, m, { days: m.days.filter((d, i) => i !== Math.floor(n / 2)), auto: undefined });
    if (dir > 0 && n < max) { const free = [0, 1, 2, 3, 4, 5, 6].filter((d) => !m.days.includes(d)), far = free.sort((a, b) => dist(b, m.days) - dist(a, m.days))[0]; return Object.assign({}, m, { days: m.days.concat(far).sort((a, b) => a - b), auto: undefined }); }
    return null;
  }
  const dist = (d, days) => Math.min(...days.map((x) => { const g = Math.abs(x - d); return Math.min(g, 7 - g); }));
  // Une seule proposition : { kind: 'keep'|'down'|'up', key, type: 'mission'|'plan'|null, next }
  function choose(rates, m, today, sceneOf) {
    const n = rates.reduce((s, r) => s + r.planned, 0), d = rates.reduce((s, r) => s + r.done, 0), rate = n ? d / n : null, keep = (why) => ({ kind: 'keep', why, rate, planned: n, done: d });
    if (m.tuned && gapDays(m.tuned, today) < 7) return keep('recent');
    if (n < 5) return keep('few');
    const tryAll = (list, dir) => { for (const r of list) { if (r.key.startsWith('m:p:')) return { kind: dir > 0 ? 'up' : 'down', type: 'plan', key: r.key, title: r.m.title, rate, planned: n, done: d }; const next = tweak(r.m, dir, sceneOf(r)); if (next) return { kind: dir > 0 ? 'up' : 'down', type: 'mission', key: r.key, title: r.m.title, next, from: r.m, rate, planned: n, done: d }; } return null; };
    const some = rates.filter((r) => r.planned >= 2), hard = some.filter((r) => r.rate < 0.5).sort((a, b) => a.rate - b.rate), easy = some.filter((r) => r.rate >= 0.8).sort((a, b) => b.rate - a.rate);
    if (hard.length) return tryAll(hard, -1) || keep('steady');
    if (rate >= 0.85) return tryAll(easy, 1) || keep('steady');
    return keep('steady');
  }
  LS.coachLogic = { mem, facts, lineOf, weekRates, tweak, choose, gestures, DAYS };
  if (!APP.slot || typeof document === 'undefined') return; // contexte de test sans interface

  /* ---------- API ---------- */
  const esc = (s) => APP.esc(s), save = () => { try { APP.store.save(); } catch (e) { console.error('coach', e); } };
  const items = (prof) => safe(() => APP.todayItems(prof), []);
  const ready = () => { const r = safe(() => APP.aiReady(), { ready: false }); return !!(r && r.ready && APP.aiCall); };
  const consented = () => { const s = AI.load(); return AI.hasConsent(s, s.provider); };
  const refusal = (code, prof) => ({ ok: false, by: 'local', goal: null, weeks: 0, items: [], why: '', error: AI.coachHelp(code, prof && prof.country), code });

  // opts.signal : interrompre l'attente de l'IA (les règles locales répondent alors tout de suite) ; opts.local : ne jamais envoyer
  async function fromPhrase(prof, text, opts) {
    const o = opts || {}, raw = String(text || '').slice(0, 1000), risk = AI.coachRisk(raw);
    if (risk) return refusal(risk, prof); // rien n'est envoyé
    if (raw.trim().length < 3) return { ok: false, by: 'local', goal: null, weeks: 0, items: [], why: '', error: T('Écris d\'abord ce que tu aimerais changer, en quelques mots.'), code: 'phrase' };
    let code = '';
    if (!o.local && ready()) {
      const r = await safeCall('coach-goals', AI.coachData(prof, raw), { prof, signal: o.signal, timeoutMs: 30000 });
      if (r.ok && r.risk) return refusal(r.risk, prof);
      if (r.ok) return { ok: true, by: 'ai', goal: r.goal, weeks: r.weeks, items: r.items, why: r.why, error: '', code: '' };
      code = r.code || 'server';
    }
    const l = AI.coachLocal(raw, prof);
    return { ok: true, by: 'local', goal: l.goal, weeks: l.weeks, items: l.items, why: l.why, error: code ? T(AI.errorText(code)) : '', code };
  }
  async function safeCall(kind, data, extra) { try { return await APP.aiCall(kind, data, extra); } catch (e) { return { ok: false, code: 'server' }; } }

  const line = (prof) => (prof ? safe(() => lineOf(facts(prof, new Date(), items(prof))), T('Choisis le geste le plus facile et commence par lui.')) : '');
  const waiting = {};
  function dayLine(prof) {
    if (!prof) return Promise.resolve('');
    const local = line(prof), today = dk(), m = mem(prof), l = lang();
    if (m.day && m.day.d === today && m.day.lang === l) return Promise.resolve(m.day.text);
    if (waiting[prof.id]) return waiting[prof.id];
    // Un envoi automatique : seulement si la personne l'a coché, et une seule tentative par jour (même ratée)
    if (!ready() || !consented() || !AI.load().daily || m.tryDay === today) return Promise.resolve(local);
    const f = facts(prof, new Date(), items(prof)), w = f.weak && f.weak.item;
    const data = { streakDays: f.streak, pauseDays: f.gap, resting: f.resting, doneToday: f.total - f.left, plannedToday: f.total, weekday: DAYS[dow(today)],
      hardWeekday: f.hard ? { done: f.hard.done, of: f.hard.of } : null,
      waitingGoal: w ? { theme: sceneOf(prof, w), title: ownTitle(w) ? null : f.weak.title, daysAgo: f.weak.ago } : null }; // un titre écrit par la personne ne part jamais
    remember(prof, { tryDay: today }); save();
    const p = safeCall('coach-line', data, { quiet: true, timeoutMs: 20000 }).then((r) => {
      if (!r.ok) return local;
      remember(prof, { day: { d: today, lang: l, text: r.line } }); save();
      return r.line;
    }).finally(() => { delete waiting[prof.id]; });
    waiting[prof.id] = p;
    return p;
  }

  const ownTitle = (it) => (it && it.type === 'quest') || !!(it && it.m && !['app', 'ai', 'plan'].includes(it.m.from)) || !(it && (it.m || it.type === 'lever'));
  const sceneOf = (prof, it) => (it && LS.Scenes ? (LS.Scenes.has(it.scene) ? it.scene : LS.Scenes.of(prof, it)) : 'marche');
  // « Trop dur aujourd'hui ? » : la version mini déjà connue d'abord ; l'IA seulement pour un titre écrit par l'app ou l'IA
  async function shrink(prof, item) {
    const it = item || {}, m = mem(prof), id = typeof it.key === 'string' ? it.key.slice(2) : '', why = T('Deux minutes suffisent pour garder l\'habitude.');
    const known = own(m.mini, id) ? m.mini[id] : AI.cleanText(it.mini || (it.m && it.m.mini) || '', 80);
    if (known && !AI.coachBanned(known)) return { title: T(known), why, by: 'local' };
    const title = AI.cleanText(it.label || it.title || '', 80); if (AI.careTitle(title)) return { title, why: AI.coachHelp('meds'), by: 'local' };
    const local = Object.assign(AI.shrinkLocal(sceneOf(prof, it)), { by: 'local' });
    if (!title || ownTitle(it) || !ready() || !consented()) return local;
    const r = await safeCall('coach-shrink', { goal: title, theme: sceneOf(prof, it) }, { timeoutMs: 10000 });
    return r.ok ? { title: r.title, why: r.why || why, by: 'ai' } : local;
  }

  function week(prof) {
    const today = dk(), days = Array.from({ length: 7 }, (_, i) => shift(today, i - 6)), counts = days.map((d) => gestures(prof, d).length), active = days.filter((d, i) => counts[i] || own(prof.checkins, d)).length, total = counts.reduce((a, b) => a + b, 0);
    const c = choose(weekRates(prof, new Date(), (d) => APP.missions.today(prof, d)), mem(prof), today, (r) => sceneOf(prof, { key: r.key, title: r.m.title, varId: r.m.varId }));
    const text = !active ? T('Une semaine calme. La prochaine commence avec un seul geste.') : F(active >= 5 ? 'Belle semaine : {n} gestes sur {d} jours actifs.' : 'Cette semaine : {n} geste(s), {d} jour(s) actif(s) sur 7. Chaque geste compte.', { n: total, d: active });
    const say = {
      keep: { recent: 'Tu as ajusté il y a peu : laisse une semaine à ce rythme.', few: 'Encore quelques jours et je pourrai te proposer un ajustement.', steady: 'Garde ce rythme : il te va bien.' },
      down: 'Alléger un peu', up: 'Monter d\'un cran'
    };
    const detail = c.kind === 'keep' ? '' : c.type === 'plan' ? T(c.kind === 'up' ? 'Ton plan avancera un peu plus vite.' : 'Ton plan avancera un peu moins vite.')
      : c.next.title !== c.from.title || c.next.amount !== c.from.amount ? F('« {a} » devient « {b} ».', { a: label(c.from), b: label(c.next) }) : F('« {a} » : {n} jour(s) par semaine au lieu de {o}.', { a: label(c.from), n: c.next.days.length, o: c.from.days.length });
    const stored = c.type === 'mission' ? APP.missions.list(prof).find((x) => 'm:' + x.id === c.key) : null;
    const proposal = { kind: c.kind, title: c.kind === 'keep' ? T(say.keep[c.why]) : T(say[c.kind]), text: detail, key: c.key || null };
    let undoFn = null;
    return {
      active, gestures: total, counts, days, planned: c.planned, done: c.done, rate: c.rate, text, proposal,
      apply() {
        if (undoFn || c.kind === 'keep') return false;
        const before = mem(prof).tuned;
        if (c.type === 'plan') {
          const P = LS.Plan, old = P && P.planOf(prof), prev = old && JSON.parse(JSON.stringify(old));
          const next = prev && P.save(prof, Object.assign({}, prev, { speed: (typeof prev.speed === 'number' ? prev.speed : 1) * (c.kind === 'up' ? 1.15 : 0.85) }));
          if (!next) return false;
          undoFn = () => { const cur = P.planOf(prof); return !!(cur && cur.id === prev.id && P.save(prof, Object.assign({}, cur, { speed: prev.speed }))); };
        } else {
          if (!stored) return false;
          const now = APP.missions.add(prof, { id: stored.id, title: c.next.title, amount: c.next.amount, unit: stored.unit, days: c.next.days, xp: stored.xp, varId: stored.varId, from: stored.from });
          if (!now) return false;
          const same = JSON.stringify(now);
          // modifié ou supprimé entre-temps par la personne : on ne touche à rien
          undoFn = () => { const cur = APP.missions.list(prof).find((x) => x.id === stored.id); return !!(cur && JSON.stringify(cur) === same && APP.missions.add(prof, stored)); };
        }
        remember(prof, { tuned: today }); save(); redraw();
        undoFn.before = before;
        return true;
      },
      undo() {
        if (!undoFn) return false;
        const f = undoFn, ok = f(); undoFn = null;
        if (ok) { remember(prof, { tuned: f.before }); save(); redraw(); }
        return ok;
      }
    };
  }
  const label = (m) => (LS.missionsLogic ? LS.missionsLogic.labelOf(Object.assign({}, m, { title: T(m.title) })) : T(m.title));
  // L'écran sous la feuille se met à jour (les missions préviennent déjà par leur évènement)
  const redraw = () => refresh();

  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  // Ajoute les objectifs choisis aux missions du jour → { added, undo() }
  function addItems(prof, list, by) {
    const done = [], m = mem(prof), today = dk();
    list.forEach((i) => {
      const id = (by === 'ai' ? 'a' : 'm') + ':co-' + hash(i.title), had = APP.missions.list(prof).find((x) => x.id === id);
      if (had) { done.push({ id, had }); return; } // déjà là : on n'écrase rien
      const r = APP.missions.add(prof, { id, title: i.title, days: i.days.slice(), xp: 10, varId: i.varId, from: by === 'ai' ? 'ai' : 'app' });
      if (!r) return;
      done.push({ id }); m.mini[id] = i.mini; m.added[id] = today;
      if (LS.Scenes) LS.Scenes.set(prof, 'm:' + id, i.scene);
    });
    remember(prof, { mini: m.mini, added: m.added }); save(); redraw();
    return { added: done.length, undo() {
      const k = mem(prof);
      done.filter((x) => !x.had).forEach((x) => { APP.missions.remove(prof, x.id); delete k.mini[x.id]; delete k.added[x.id]; if (LS.Scenes) LS.Scenes.set(prof, 'm:' + x.id, null); });
      remember(prof, { mini: k.mini, added: k.added }); save(); redraw();
    } };
  }

  /* ---------- Carte (emplacement ai-coach) ---------- */
  function card(el, prof) {
    if (!prof) { el.innerHTML = ''; return; }
    el.innerHTML = `<section class="tile co-card" aria-labelledby="co-card-h" data-notr><h2 id="co-card-h">Coach</h2><p data-co-line>${esc(line(prof))}</p><button type="button" class="btn primary" data-co-open>${esc(T('Parler au coach'))}</button></section>`;
    if (!el._coBound) { el._coBound = true; el.addEventListener('click', (e) => { if (e.target.closest('[data-co-open]')) open(); }); }
    fillLine(el.querySelector('[data-co-line]'), prof);
  }
  function fillLine(p, prof) { dayLine(prof).then((t) => { if (p && p.isConnected && t && APP.active() === prof && p.textContent !== t) p.textContent = t; }); }
  function refresh() { const prof = APP.active && APP.active(); document.querySelectorAll('[data-slot="ai-coach"]').forEach((el) => card(el, prof)); }
  APP.slot('ai-coach', card);

  /* ---------- Feuille Coach ---------- */
  const TABS = [['goals', 'Objectifs'], ['week', 'Ma semaine'], ['ask', 'Question']];
  const EX = ['Je suis toujours fatigué·e et je grignote le soir', 'Je veux bouger plus, mais je manque de temps', 'Je stresse et je dors mal'];
  const DISC = () => `<p class="co-disc">${esc(T('Le coach peut se tromper. Il ne remplace pas un avis médical.'))}</p>`;
  let st = null; // état de la feuille ouverte
  // opts : { tab: 'goals' | 'week' | 'ask' | 'setup', phrase }
  function open(opts) {
    const o = opts || {}, prof = APP.active && APP.active();
    if (!prof) return null;
    if (st && st.ctrl) st.ctrl.abort();
    const tab = o.tab === 'setup' ? 'setup' : TABS.some((t) => t[0] === o.tab) ? o.tab : 'goals';
    const me = st = { prof, tab, back: 'goals', phrase: typeof o.phrase === 'string' ? o.phrase.slice(0, 300) : '', question: '', ai: null, step: null, prov: 'google', ctrl: null, busy: '' };
    const back = me.el = APP.sheet('Coach', '<div class="co" data-notr></div>');
    const box = me.box = back.querySelector('.co');
    box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !b.disabled) act(me, b); });
    box.addEventListener('input', (e) => { if (e.target.id === 'co-phrase') me.phrase = e.target.value; if (e.target.id === 'co-q') me.question = e.target.value; });
    box.addEventListener('submit', (e) => { e.preventDefault(); if (e.target.matches('[data-key-form]')) connect(me); });
    box.addEventListener('paste', (e) => { if (e.target.id === 'co-key') setTimeout(() => connect(me), 0); }); // coller suffit : l'essai part tout seul
    draw(me);
    APP.aiSetup.state().then((s) => { me.ai = s; if (s.consent || s.ready) me.prov = s.provider; if (live(me)) draw(me, true); });
    return back;
  }
  const live = (me) => st === me && me.box.isConnected && APP.active() === me.prof;
  const focus = (me, sel) => { const x = me.box.querySelector(sel); if (x) { x.focus({ preventScroll: true }); if (x.scrollIntoView) x.scrollIntoView({ block: 'nearest' }); } };
  // keep : garde le focus et la position du curseur (mise à jour en arrière-plan)
  function draw(me, keep) {
    const a = document.activeElement, id = keep && me.box.contains(a) ? a.id : '', sel = id && a.selectionStart != null ? [a.selectionStart, a.selectionEnd] : null, typed = id === 'co-key' ? a.value : '';
    const body = me.tab === 'setup' ? setupHtml(me) : me.tab === 'week' ? weekHtml(me) : me.tab === 'ask' ? askHtml(me) : goalsHtml(me);
    me.box.innerHTML = me.tab === 'setup' ? body : `<p class="co-line" data-co-line>${esc(line(me.prof))}</p>
      <div class="co-tabs" role="group" aria-label="${esc(T('Parties du coach'))}">${TABS.map(([k, l]) => `<button type="button" data-tab="${k}" aria-pressed="${me.tab === k}">${esc(T(l))}</button>`).join('')}</div>
      <div class="co-body">${body}</div>${stateHtml(me)}`;
    if (me.tab !== 'setup') fillLine(me.box.querySelector('[data-co-line]'), me.prof);
    if (id) { const x = me.box.querySelector('#' + id); if (x) { if (typed) x.value = typed; x.focus({ preventScroll: true }); if (sel && x.setSelectionRange) safe(() => x.setSelectionRange(sel[0], sel[1])); } }
  }
  function stateHtml(me) {
    const s = me.ai; if (!s) return '';
    const on = s.ready && s.consent;
    return `<div class="co-state"><p>${on ? `<b>${esc(T('IA prête'))}</b> · ${esc(s.model)}` : `<b>${esc(T('Sans IA'))}</b> · ${esc(T('tout est calculé sur ton appareil.'))}`}</p><button type="button" class="btn" data-setup>${esc(T(on ? 'Régler' : 'Activer l\'IA'))}</button></div>`;
  }
  const waitHtml = (txt, skip) => `<div class="co-wait" role="status"><span class="co-dot" aria-hidden="true"></span><p>${esc(T(txt))}</p><button type="button" class="btn" data-stop>${esc(T(skip))}</button></div>`;

  const dayText = (d) => (d.length === 7 ? T('Chaque jour') : d.map((x) => T(DAYS[x]).slice(0, 3)).join(', '));
  const usesAi = (me) => !!(me.ai && me.ai.ready);
  function goalsHtml(me) {
    const r = me.res;
    if (me.busy === 'goals') return waitHtml('Le coach prépare tes objectifs…', 'Continuer sans attendre');
    if (me.added) return `<div class="co-done" role="status"><h3 tabindex="-1" data-focus>${esc(T('C\'est ajouté à ta journée'))}</h3><p>${esc(T('Commence par le plus facile. La version mini compte aussi.'))}</p><div class="co-acts"><button type="button" class="btn" data-unadd>${esc(T('Annuler l\'ajout'))}</button><button type="button" class="btn primary" data-finish>${esc(T('Voir ma journée'))}</button></div></div>`;
    if (r && r.ok) {
      const g = safe(() => LS.Film.genre(), 'h'), left = r.items.filter((x) => !x.off).length;
      const why = ['key', 'credit', 'model', 'quota', 'offline'].includes(r.code) ? r.error : '';
      return `<h3 tabindex="-1" data-focus>${esc(T('Tes petits objectifs'))}</h3>${r.why ? `<p>${esc(r.why)}</p>` : ''}
        <ul class="co-items">${r.items.map((i, n) => `<li class="${i.off ? 'off' : ''}"><img src="${esc(LS.Scenes ? LS.Scenes.image(i.scene, g) : '')}" alt="" width="640" height="360" loading="lazy"><div class="co-it"><b>${esc(i.title)}</b><span>${esc(T('Mini :'))} ${esc(i.mini)}</span><span class="co-days">${esc(dayText(i.days))}</span></div>
          <button type="button" class="btn" data-keep="${n}" aria-pressed="${!i.off}" aria-label="${esc((i.off ? T('Garder') : T('Retirer')) + ' : ' + i.title)}">${esc(T(i.off ? 'Garder' : 'Retirer'))}</button></li>`).join('')}</ul>
        <p class="co-by">${esc(T(r.by === 'ai' ? 'Proposé par l\'IA, vérifié par les règles de l\'app.' : 'Calculé sur ton appareil.'))}${why ? ' ' + esc(why) : ''}</p>
        <div class="co-acts"><button type="button" class="btn" data-again>${esc(T('Changer ma phrase'))}</button><button type="button" class="btn primary" data-add ${left ? '' : 'disabled'}>${esc(T('Ajouter à ma journée'))}</button></div>${DISC()}`;
    }
    return `<label for="co-phrase">${esc(T('Qu\'aimerais-tu changer ?'))}</label>
      <textarea id="co-phrase" rows="3" maxlength="300" placeholder="${esc(T('Dis-le avec tes mots, en une phrase.'))}">${esc(me.phrase)}</textarea>
      ${r && !r.ok ? `<p class="co-msg" role="alert" tabindex="-1" data-focus>${esc(r.error)}</p>` : `<div class="co-ex">${EX.map((x, i) => `<button type="button" data-ex="${i}">${esc(T(x))}</button>`).join('')}</div>`}
      ${usesAi(me) ? `<p class="co-by">${esc(F('Envoyé à {p} : ta phrase, ton âge, ton sexe et tes habitudes liées. Jamais ton nom.', { p: me.ai.label }))}</p>` : ''}
      <button type="button" class="btn primary co-main" data-make>${esc(T('Créer mes objectifs'))}</button>
      ${APP.aiGoals ? `<button type="button" class="co-link" data-long>${esc(T('Plutôt un programme sur plusieurs semaines'))}</button>` : ''}`;
  }
  function weekHtml(me) {
    const w = me.week || (me.week = week(me.prof)), p = w.proposal, max = Math.max(1, ...w.counts);
    return `<h3>${esc(T('Tes 7 derniers jours'))}</h3><p>${esc(w.text)}</p>
      <ol class="co-week">${w.days.map((d, i) => `<li aria-label="${esc(T(DAYS[dow(d)]) + ' : ' + w.counts[i])}"><span class="co-n" aria-hidden="true">${w.counts[i] || ''}</span><i aria-hidden="true" style="height:${w.counts[i] ? Math.max(8, Math.round((w.counts[i] / max) * 56)) : 3}px"></i><span aria-hidden="true">${esc(T(DAYS[dow(d)]).slice(0, 3))}</span></li>`).join('')}</ol>
      ${w.planned ? `<p class="co-by">${esc(F('{a} objectif(s) fait(s) sur {b} prévu(s).', { a: w.done, b: w.planned }))}</p>` : ''}
      <div class="co-prop" role="status"><b>${esc(me.applied ? T('C\'est ajusté.') : p.title)}</b>${p.text ? `<p>${esc(p.text)}</p>` : ''}
      ${p.kind === 'keep' ? '' : `<div class="co-acts">${me.applied ? `<button type="button" class="btn" data-undo>${esc(T('Annuler le changement'))}</button>` : `<button type="button" class="btn primary" data-apply>${esc(T('Appliquer'))}</button>`}</div>`}</div>`;
  }
  function askHtml(me) {
    if (me.busy === 'ask') return waitHtml('Le coach réfléchit…', 'Annuler');
    const off = !usesAi(me), r = me.ans;
    return `${r ? `<div class="co-ans" ${r.ok ? '' : 'role="alert"'}><h3 tabindex="-1" data-focus>${esc(me.asked)}</h3>${r.ok ? AI.blocks(r.text).map((b) => (b.type === 'p' ? `<p>${esc(b.text)}</p>` : `<${b.type}>${b.items.map((i) => `<li>${esc(i)}</li>`).join('')}</${b.type}>`)).join('') + (r.truncated ? `<p class="co-by">${esc(T('Réponse coupée (trop longue).'))}</p>` : '') : `<p>${esc(r.error)}</p>`}</div>` : ''}
      <label for="co-q">${esc(T('Pose ta question sur tes habitudes ou tes résultats'))}</label>
      <textarea id="co-q" rows="2" maxlength="${AI.MAX_QUESTION}" placeholder="${esc(T('Ex. : par quoi commencer pour mieux dormir ?'))}">${esc(me.question)}</textarea>
      <p class="co-by">${esc(off ? T('Les questions libres demandent l\'IA. Le reste du coach marche sans elle.') : F('Envoyé à {p} : ta question, ton âge, ton sexe, ton pays, tes valeurs et tes objectifs. Jamais ton nom.', { p: me.ai.label }))}</p>
      <button type="button" class="btn primary co-main" ${off ? 'data-setup' : 'data-ask'}>${esc(T(off ? 'Activer l\'IA' : 'Demander'))}</button>${DISC()}`;
  }

  /* Réglage en 3 gestes : choisir, ouvrir la page de clé, coller */
  const PROV = { google: ['Google Gemini', 'Gratuit pour un usage normal. Recommandé.', 'Sur la page de Google : connecte-toi, touche « Create API key », puis copie la clé.', 'Avec l\'offre gratuite de Google, ces échanges peuvent servir à améliorer ses produits.'],
    anthropic: ['Claude', 'Payant à l\'usage, sur ton compte Anthropic.', 'Sur la page d\'Anthropic : ajoute un crédit, touche « Create Key », puis copie la clé.', 'Chaque demande est facturée par Anthropic, sur ton compte.'] };
  function setupHtml(me) {
    const s = me.ai, p = me.prov, step = me.step || (s && s.ready && s.consent && s.provider === p ? 'ready' : s && s.ready && s.provider === p ? 'consent' : 'key');
    const head = `<button type="button" class="co-link co-back" data-leave>${esc(T('Retour au coach'))}</button>`;
    if (me.busy === 'key') return head + waitHtml('Essai de ta clé…', 'Annuler');
    if (step === 'consent') return `${head}<h3 tabindex="-1" data-focus>${esc(T('Ta clé marche. Dernière chose :'))}</h3>
      <p>${esc(T('Quand tu demandes quelque chose, l\'app envoie ta phrase, ton âge, ton sexe, ton pays, tes habitudes chiffrées et tes objectifs. Jamais ton nom ni ton e-mail.'))}</p><p>${esc(T(PROV[p][3]))}</p>
      <label class="co-check"><input type="checkbox" id="co-daily"><span>${esc(T('Recevoir aussi un mot du jour écrit par l\'IA (un envoi automatique par jour)'))}</span></label>
      <div class="co-acts"><button type="button" class="btn" data-refuse>${esc(T('Non, retirer ma clé'))}</button><button type="button" class="btn primary" data-accept>${esc(T('J\'accepte'))}</button></div>`;
    if (step === 'ready') return `${head}<h3 tabindex="-1" data-focus>${esc(T('Prêt !'))}</h3><p>${esc(F('Le coach utilise {m}. Ta clé reste sur cet appareil.', { m: s ? s.model : '' }))}</p>
      <label class="co-check"><input type="checkbox" id="co-daily-now" ${s && s.daily ? 'checked' : ''}><span>${esc(T('Recevoir aussi un mot du jour écrit par l\'IA (un envoi automatique par jour)'))}</span></label>
      <div class="co-acts"><button type="button" class="btn" data-newkey>${esc(T('Changer de clé'))}</button><button type="button" class="btn" data-refuse>${esc(T('Retirer ma clé'))}</button><button type="button" class="btn primary" data-leave>${esc(T('Parler au coach'))}</button></div>`;
    return `${head}<ol class="co-steps"><li><h3>${esc(T('Choisis ton IA'))}</h3><div class="co-provs" role="group" aria-label="${esc(T('Choisis ton IA'))}">${Object.keys(PROV).map((k) => `<button type="button" data-prov="${k}" aria-pressed="${k === p}"><b>${esc(PROV[k][0])}</b><span>${esc(T(PROV[k][1]))}</span></button>`).join('')}</div></li>
      <li><h3>${esc(T('Prends ta clé'))}</h3><p>${esc(T(PROV[p][2]))}</p><a class="btn" href="${esc(AI.PROVIDERS[p].keyUrl)}" target="_blank" rel="noopener noreferrer">${esc(T('Ouvrir la page de clé'))}</a></li>
      <li><h3><label for="co-key">${esc(T('Colle-la ici'))}</label></h3><form data-key-form novalidate><input id="co-key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="300" aria-describedby="co-key-msg"><button type="submit" class="btn primary">${esc(T('Essayer la clé'))}</button></form>
      <p id="co-key-msg" class="${me.keyErr ? 'co-msg' : 'co-by'}" ${me.keyErr ? 'role="alert"' : ''}>${esc(me.keyErr || T('L\'essai part dès que tu colles. Ta clé reste sur cet appareil.'))}</p></li></ol>`;
  }
  async function connect(me) {
    const inp = me.box.querySelector('#co-key'), typed = inp ? inp.value.trim() : '';
    if (me.busy || !typed) { if (inp) inp.focus(); return; }
    const ctrl = me.ctrl = new AbortController(); me.busy = 'key'; me.keyErr = ''; draw(me);
    const r = await APP.aiSetup.connect(me.prov, typed, ctrl.signal);
    if (me.ctrl !== ctrl) return;
    me.ctrl = null; me.busy = '';
    if (!r.ok) { me.keyErr = r.code === 'aborted' ? '' : T(r.error); if (live(me)) { draw(me); focus(me, '#co-key'); } return; }
    me.ai = await APP.aiSetup.state(me.prov); me.step = me.ai.consent ? 'ready' : 'consent';
    if (live(me)) { draw(me); focus(me, '[data-focus]'); }
  }
  async function make(me) {
    const ctrl = me.ctrl = new AbortController(); me.busy = 'goals'; me.res = null;
    if (usesAi(me)) { draw(me); focus(me, '[data-stop]'); }
    const r = await fromPhrase(me.prof, me.phrase, { signal: ctrl.signal });
    if (me.ctrl !== ctrl) return;
    me.ctrl = null; me.busy = ''; me.res = r; me.ai = await APP.aiSetup.state();
    if (live(me)) { draw(me); focus(me, '[data-focus]'); }
  }
  async function ask(me) {
    const q = me.question.trim().slice(0, AI.MAX_QUESTION), risk = AI.coachRisk(q);
    if (!q) { focus(me, '#co-q'); return; }
    me.asked = q;
    if (risk) { me.ans = { ok: false, error: AI.coachHelp(risk, me.prof.country) }; draw(me); focus(me, '[data-focus]'); return; }
    const ctrl = me.ctrl = new AbortController(); me.busy = 'ask'; draw(me); focus(me, '[data-stop]');
    const r = await safeCall('coach-ask', Object.assign({ question: AI.cleanPhrase(q, me.prof.name, AI.MAX_QUESTION) }, APP.aiData(me.prof)), { signal: ctrl.signal, timeoutMs: 45000 });
    if (me.ctrl !== ctrl) return;
    me.ctrl = null; me.busy = ''; me.ans = r.ok ? r : ['aborted', 'declined'].includes(r.code) ? null : { ok: false, error: T(AI.errorText(r.code)) };
    if (r.ok) me.question = '';
    me.ai = await APP.aiSetup.state();
    if (live(me)) { draw(me); focus(me, me.ans ? '[data-focus]' : '#co-q'); }
  }
  function act(me, b) {
    const d = b.dataset, go = (tab) => { if (me.ctrl) { me.ctrl.abort(); me.ctrl = null; } me.busy = ''; me.tab = tab; draw(me); };
    if (d.tab) { go(d.tab); focus(me, `[data-tab="${d.tab}"]`); }
    else if (d.ex) { me.phrase = T(EX[d.ex]); draw(me); focus(me, '[data-make]'); }
    else if ('make' in d) make(me);
    else if ('ask' in d) ask(me);
    else if ('stop' in d) { if (me.ctrl) me.ctrl.abort(); }
    else if (d.keep) { const i = me.res.items[d.keep]; i.off = !i.off; draw(me); focus(me, `[data-keep="${d.keep}"]`); }
    else if ('again' in d) { me.res = null; draw(me); focus(me, '#co-phrase'); }
    else if ('add' in d) {
      const r = addItems(me.prof, me.res.items.filter((i) => !i.off), me.res.by);
      if (!r.added) { APP.toast('Ta liste est pleine : retire un objectif avant d\'en ajouter.'); return; }
      me.added = r; me.week = null; draw(me); focus(me, '[data-focus]');
    } else if ('unadd' in d) { me.added.undo(); me.added = null; draw(me); focus(me, '[data-focus]'); }
    else if ('finish' in d) APP.closeSheet();
    else if ('long' in d) APP.aiGoals.open(me.prof);
    else if ('apply' in d) { if (me.week.apply()) { me.applied = true; draw(me); focus(me, '[data-undo]'); } else APP.toast('Cet objectif a changé entre-temps.'); }
    else if ('undo' in d) { const ok = me.week.undo(); me.applied = false; me.week = null; draw(me); if (!ok) APP.toast('Cet objectif a changé entre-temps.'); focus(me, '[data-apply]'); }
    else if ('setup' in d) { me.back = me.tab; me.step = null; me.keyErr = ''; go('setup'); focus(me, 'h3[tabindex], [data-prov][aria-pressed="true"]'); }
    else if ('leave' in d) { go(me.back); focus(me, `[data-tab="${me.back}"]`); }
    else if (d.prov) { me.prov = d.prov; me.step = null; me.keyErr = ''; draw(me); focus(me, `[data-prov="${d.prov}"]`); APP.aiSetup.state(d.prov).then((s) => { me.ai = s; if (s.keyState === 'enc' || s.keyState === 'plain') { APP.aiSetup.use(d.prov); s.on = s.ready = true; if (live(me)) { draw(me); focus(me, '[data-focus]'); } } }); }
    else if ('accept' in d) { const c = me.box.querySelector('#co-daily'); APP.aiSetup.accept(me.prov, !!(c && c.checked)); after(me, 'ready'); }
    else if ('refuse' in d) { APP.aiSetup.forget(me.prov); after(me, 'key'); }
    else if ('newkey' in d) { me.step = 'key'; draw(me); focus(me, '#co-key'); }
  }
  async function after(me, step) { me.ai = await APP.aiSetup.state(me.prov); me.step = step; if (live(me)) { draw(me); focus(me, step === 'key' ? '[data-prov][aria-pressed="true"]' : '[data-focus]'); } refresh(); }
  document.addEventListener('change', (e) => { if (e.target && e.target.id === 'co-daily-now') { APP.aiSetup.daily(e.target.checked); if (st && st.ai) st.ai.daily = e.target.checked; } });

  APP.coach = { fromPhrase, line, dayLine, shrink, week, open, add: addItems, refresh };
})(typeof window !== 'undefined' ? window : globalThis);
