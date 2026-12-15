/* Lifespan — rapport pour le soignant (S1). Contrat : docs/CONTRATS-GAMIFICATION-PLAN.md
   APP.openReport(prof) ouvre un aperçu A4 imprimable (clair, sans fond sombre) ; APP.reportButton(el, prof) pose le bouton.
   Le rapport ne contient ni nom (sauf case « Inclure mon prénom » cochée), ni date de naissance, ni identifiant :
   âge en années entières, sexe, pays. Tout texte dynamique est échappé. Le fichier téléchargé est un HTML autonome
   (aucun script, aucune ressource externe). Pas un avis médical. */
(function () {
  const LS = window.LS = window.LS || {}, APP = LS.app = LS.app || {};

  /* ---------- Logique pure (testée dans tests/report.test.mjs) ---------- */
  const tr = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);
  const isEn = () => !!(LS.i18n && LS.i18n.lang === 'en');
  const E = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]));
  const plain = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
  const num = (x) => (typeof x === 'number' && isFinite(x) ? x : null);
  const nf = (x, d) => { const s = (Math.round(x * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d); return isEn() ? s : s.replace('.', ','); };
  const dk = (d) => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const dateTxt = (d) => { try { return new Date(d).toLocaleDateString(isEn() ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return dk(d); } };
  const DECISION = { up: 'Accélérer', keep: 'Garder le rythme', down: 'Ralentir', repeat: 'Refaire la semaine' };
  const SEX = { M: 'Homme', F: 'Femme' };
  const WINDOW = 30;

  const varOf = (id) => (LS.VAR && Object.prototype.hasOwnProperty.call(LS.VAR, id) ? LS.VAR[id] : null);
  const varName = (id) => { const v = varOf(id); return v ? (v.short || v.label || id) : null; };
  function fmtPlain(v, val) {
    if (v.kind === 'select') { const o = (v.options || []).find((x) => x[0] === val); return o ? o[1] : String(val); }
    if (v.kind === 'bool') return val ? 'Oui' : 'Non';
    return String(Math.round(val * 100) / 100) + (v.unit ? ' ' + v.unit : '');
  }
  // Clé d'habitude cochée → variable (ou null)
  function keyVar(k) {
    if (typeof k !== 'string') return null;
    if (k.slice(0, 3) === 'lv:') return k.slice(3);
    const m = /^m:[gp]:([a-z0-9_]+)$/.exec(k);
    return m ? m[1] : null;
  }

  // Données du rapport. opts : { now, includeName, ev, lev, streak, fmt(v,val,prof), isExcluded(id), gain }
  function build(prof, opts) {
    opts = opts || {};
    const now = opts.now ? new Date(opts.now) : new Date();
    const g = plain(prof.game) ? prof.game : {};
    const ex = (id) => { try { return !!(opts.isExcluded && opts.isExcluded(id)); } catch (e) { return false; } };
    const d = { now, lang: isEn() ? 'en' : 'fr', includeName: !!opts.includeName };
    // Profil : âge en années entières, sexe, pays ; le nom seulement sur demande
    const ageYears = prof.birth ? Math.floor((now - new Date(prof.birth)) / (365.2425 * 864e5)) : num(prof.age);
    const country = prof.country && LS.COUNTRIES && Object.prototype.hasOwnProperty.call(LS.COUNTRIES, prof.country) ? LS.COUNTRIES[prof.country].label : null;
    d.profile = { name: d.includeName && prof.name ? String(prof.name) : null, age: ageYears != null && isFinite(ageYears) ? ageYears : null, sex: SEX[prof.sex] || null, country };
    // Résultats du simulateur
    const ev = opts.ev;
    d.results = ev ? {
      le: num(ev.leTotal), leLo: num(ev.leLo), leHi: num(ev.leHi), hale: num(ev.haleTotal), pop: num(ev.popLeTotal), opt: num(ev.optLeTotal), score: num(ev.score),
      gapRisk: num(ev.riskAge) != null && num(ev.age) != null ? ev.riskAge - ev.age : null
    } : null;
    d.levers = ((opts.lev && opts.lev.list) || []).filter((l) => !ex(l.id) && varName(l.id)).slice(0, 5).map((l) => ({ id: l.id, name: varName(l.id), dLE: num(l.dLE) }));
    // Valeurs saisies
    d.values = [];
    const vals = plain(prof.values) ? prof.values : {};
    (LS.VARS || []).forEach((v) => {
      if (!Object.prototype.hasOwnProperty.call(vals, v.id) || vals[v.id] == null || ex(v.id)) return;
      let txt; try { txt = opts.fmt ? opts.fmt(v, vals[v.id], prof) : fmtPlain(v, vals[v.id]); } catch (e) { txt = fmtPlain(v, vals[v.id]); }
      d.values.push({ id: v.id, name: v.short || v.label, text: String(txt) });
    });
    // Plan en cours et progression semaine par semaine
    d.plan = null;
    const P = LS.Plan, plan = P && P.planOf ? P.planOf(prof) : null;
    if (plan) {
      const cur = P.weekOf(plan, now), start = new Date(plan.start + 'T12:00:00'), weeks = [];
      for (let i = 0; i <= cur; i++) {
        const day = new Date(start); day.setDate(day.getDate() + 7 * i);
        const wk = P.weekKey(day), st = P.weekStats(prof, plan, wk), rv = plan.reviews && plan.reviews[wk];
        const targets = Object.keys(plan.steps).map((id) => {
          const tg = P.targetFor(plan, id, i);
          return tg == null || !varName(id) ? null : { name: varName(id), value: nf(tg, 1).replace(/[.,]0$/, ''), unit: plan.steps[id].unit || '' };
        }).filter(Boolean);
        weeks.push({ n: i + 1, key: wk, targets, done: st.done, total: st.total, rate: st.rate, review: rv ? { decision: rv.decision, mood: num(rv.mood), rate: num(rv.rate) } : null });
      }
      d.plan = {
        goal: P.GOAL_LABEL && P.GOAL_LABEL[plan.goal] || null, weeks: plan.weeks, cur: cur + 1, start: plan.start, pace: P.PACE_LABEL && P.PACE_LABEL[plan.pace] || null,
        from: plan.from === 'ai' ? 'IA' : 'règles', gain: num(opts.gain), rows: weeks
      };
    }
    // Habitudes : 30 derniers jours
    const days = plain(g.days) ? g.days : {}, counts = {};
    let active = 0;
    for (let i = 0; i < WINDOW; i++) {
      const x = new Date(now); x.setDate(x.getDate() - i);
      const list = days[dk(x)];
      if (!Array.isArray(list)) continue;
      const mine = list.map(keyVar).filter((v) => v && varName(v) && !ex(v));
      if (mine.length) active++;
      new Set(mine).forEach((v) => { counts[v] = (counts[v] || 0) + 1; });
    }
    d.habits = {
      streak: num(opts.streak) != null ? opts.streak : null, activeDays: active, rate: active / WINDOW,
      top: Object.keys(counts).sort((a, b) => counts[b] - counts[a] || (a < b ? -1 : 1)).slice(0, 6).map((id) => ({ name: varName(id), n: counts[id], rate: counts[id] / WINDOW }))
    };
    // Bilans du jour : moyennes sur 30 jours
    const ci = plain(prof.checkins) ? prof.checkins : {}, sum = { sleep: [], steps: [], active: [], mood: [] };
    for (let i = 0; i < WINDOW; i++) {
      const x = new Date(now); x.setDate(x.getDate() - i);
      const c = ci[dk(x)];
      if (!plain(c)) continue;
      Object.keys(sum).forEach((f) => { if (num(c[f]) != null) sum[f].push(c[f]); });
    }
    const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
    d.checkins = { n: Math.max(sum.sleep.length, sum.steps.length, sum.active.length, sum.mood.length), sleep: avg(sum.sleep), steps: avg(sum.steps), active: avg(sum.active), mood: avg(sum.mood) };
    // Sources : celles des leviers et des variables du plan
    const ids = d.levers.map((l) => l.id).concat(d.plan ? Object.keys(plan.steps) : []);
    const refs = [];
    ids.forEach((id) => { const v = varOf(id); ((v && v.refs) || []).forEach((r) => { if (!refs.includes(r) && LS.SOURCES && Object.prototype.hasOwnProperty.call(LS.SOURCES, r)) refs.push(r); }); });
    d.sources = refs.slice(0, 12).map((r) => ({ t: LS.SOURCES[r].t, j: LS.SOURCES[r].j, url: typeof LS.SOURCES[r].url === 'string' && /^https:\/\//.test(LS.SOURCES[r].url) ? LS.SOURCES[r].url : null }));
    return d;
  }

  const CSS = `
.rp-doc{font:13px/1.5 "Segoe UI",system-ui,-apple-system,Arial,sans-serif;color:#111;background:#fff;max-width:182mm;margin:0 auto;padding:0}
.rp-doc *{box-sizing:border-box}
.rp-doc h1{font-size:22px;margin:0 0 2px;color:#0b3b2e}
.rp-doc h2{font-size:15px;margin:18px 0 6px;padding-bottom:3px;border-bottom:2px solid #0b3b2e;color:#0b3b2e;break-after:avoid}
.rp-doc p{margin:4px 0}
.rp-doc .rp-sub{color:#444}
.rp-doc .rp-warn{margin:10px 0;padding:8px 10px;border:1px solid #b45309;background:#fffbeb;color:#5b3a05;font-weight:600;border-radius:4px}
.rp-doc table{width:100%;border-collapse:collapse;margin:6px 0;font-size:12px}
.rp-doc th,.rp-doc td{border:1px solid #bbb;padding:3px 6px;text-align:left;vertical-align:top}
.rp-doc th{background:#eef2f0;font-weight:600}
.rp-doc tr{break-inside:avoid}
.rp-doc .rp-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,38mm),1fr));gap:8px;margin:6px 0}
.rp-doc .rp-kpi{border:1px solid #bbb;border-radius:4px;padding:6px 10px;min-width:0}
.rp-doc .rp-kpi b{display:block;font-size:18px;color:#0b3b2e}
.rp-doc .rp-kpi span{font-size:11px;color:#444}
.rp-doc ol,.rp-doc ul{margin:4px 0;padding-left:20px}
.rp-doc li{margin:2px 0;break-inside:avoid;overflow-wrap:anywhere}
.rp-doc .rp-small{font-size:11px;color:#444}
.rp-doc a{color:#0b3b2e}
.rp-doc section{break-inside:auto}
@page{size:A4;margin:14mm}
@media print{.rp-doc{max-width:none}.rp-doc a{text-decoration:none}}`;

  const yrs = (x) => nf(x, 1) + ' ' + tr('ans');
  const pct = (x) => Math.round(x * 100) + ' %';
  function table(head, rows) {
    return '<table><thead><tr>' + head.map((h) => '<th>' + E(tr(h)) + '</th>').join('') + '</tr></thead><tbody>'
      + rows.map((r) => '<tr>' + r.map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
  }
  // Document HTML complet (fragment pour l'aperçu, page autonome pour le fichier)
  function body(d) {
    const out = [];
    const p = d.profile, bits = [];
    if (p.name) bits.push(E(p.name));
    if (p.age != null) bits.push(E(p.age) + ' ' + E(tr('ans')));
    if (p.sex) bits.push(E(tr(p.sex)));
    if (p.country) bits.push(E(p.country));
    out.push('<header><h1>' + E(tr('Rapport de suivi santé')) + '</h1><p class="rp-sub">' + E(tr('Édité le')) + ' ' + E(dateTxt(d.now)) + ' · Lifespan</p>'
      + (bits.length ? '<p><b>' + E(tr('Profil')) + ' :</b> ' + bits.join(' · ') + '</p>' : '') + '</header>');
    out.push('<p class="rp-warn">' + E(tr('Pas un avis médical. Estimations statistiques tirées de données de population, à discuter avec un professionnel de santé. Les valeurs sont déclarées par la personne et n\'ont pas été vérifiées.')) + '</p>');

    out.push('<section><h2>' + E(tr('Résultats du simulateur')) + '</h2>');
    if (d.results && d.results.le != null) {
      const r = d.results, k = [];
      k.push(['Espérance de vie estimée', yrs(r.le) + (r.leLo != null && r.leHi != null ? '<br><span>' + E(tr('Fourchette')) + ' ' + nf(r.leLo, 1) + ' – ' + nf(r.leHi, 1) + '</span>' : '')]);
      if (r.hale != null) k.push(['Années en bonne santé', yrs(r.hale)]);
      if (r.pop != null) k.push(['Moyenne de la population', yrs(r.pop)]);
      if (r.opt != null) k.push(['Potentiel avec tous les leviers', yrs(r.opt)]);
      out.push('<div class="rp-kpis">' + k.map((x) => '<div class="rp-kpi"><span>' + E(tr(x[0])) + '</span><b>' + x[1].split('<br>')[0] + '</b>' + (x[1].split('<br>')[1] || '') + '</div>').join('') + '</div>');
      if (d.levers.length) {
        out.push('<p><b>' + E(tr('Leviers les plus utiles')) + '</b></p>' + table(['Levier', 'Gain estimé'], d.levers.map((l) => [E(tr(l.name)), l.dLE != null ? '+' + nf(l.dLE, 1) + ' ' + E(tr('ans')) : ''])));
      }
    } else out.push('<p class="rp-small">' + E(tr('Aucun résultat disponible.')) + '</p>');
    if (d.values.length) {
      out.push('<p><b>' + E(tr('Valeurs saisies')) + '</b></p>' + table(['Variable', 'Valeur'], d.values.map((v) => [E(tr(v.name)), E(tr(v.text))])));
    }
    out.push('</section>');

    if (d.plan) {
      const pl = d.plan;
      out.push('<section><h2>' + E(tr('Plan en cours')) + '</h2><p>' + (pl.goal ? E(tr(pl.goal)) + ' · ' : '') + E(tr('Semaine')) + ' ' + E(pl.cur) + ' / ' + E(pl.weeks)
        + (pl.pace ? ' · ' + E(tr(pl.pace)) : '') + ' · ' + E(tr('Début')) + ' ' + E(dateTxt(pl.start + 'T12:00:00')) + '</p>'
        + (pl.gain != null ? '<p>' + E(tr('Gain d\'espérance de vie visé :')) + ' +' + E(nf(pl.gain, 1)) + ' ' + E(tr('ans')) + '</p>' : '')
        + table(['Semaine', 'Cibles', 'Réalisé', 'Bilan du dimanche'], pl.rows.map((w) => [
          E(w.n),
          w.targets.map((t) => E(tr(t.name)) + ' : ' + E(t.value) + (t.unit ? ' ' + E(tr(t.unit)) : '')).join('<br>'),
          w.total ? E(w.done) + ' / ' + E(w.total) + ' (' + E(pct(w.rate)) + ')' : '—',
          w.review ? E(tr(DECISION[w.review.decision] || '')) + (w.review.mood != null ? ' · ' + E(tr('humeur')) + ' ' + E(w.review.mood) + '/5' : '') : '—'
        ])) + '</section>');
    }

    const h = d.habits;
    out.push('<section><h2>' + E(tr('Habitudes (30 derniers jours)')) + '</h2><p>'
      + (h.streak != null ? E(tr('Série en cours :')) + ' ' + E(h.streak) + ' ' + E(tr('jours')) + ' · ' : '')
      + E(tr('Jours avec au moins une habitude :')) + ' ' + E(h.activeDays) + ' / 30 (' + E(pct(h.rate)) + ')</p>'
      + (h.top.length ? table(['Habitude', 'Jours réussis', 'Taux'], h.top.map((x) => [E(tr(x.name)), E(x.n) + ' / 30', E(pct(x.rate))])) : '<p class="rp-small">' + E(tr('Aucune habitude cochée sur la période.')) + '</p>'));
    const c = d.checkins;
    if (c.n) {
      const rows = [];
      if (c.sleep != null) rows.push(['Sommeil moyen', nf(c.sleep, 1) + ' h']);
      if (c.steps != null) rows.push(['Pas par jour (moyenne)', nf(c.steps, 0)]);
      if (c.active != null) rows.push(['Minutes actives par jour (moyenne)', nf(c.active, 0)]);
      if (c.mood != null) rows.push(['Humeur moyenne (sur 10)', nf(c.mood, 1)]);
      if (rows.length) out.push('<p><b>' + E(tr('Bilans du jour')) + ' (' + E(c.n) + ' ' + E(tr('jours renseignés')) + ')</b></p>' + table(['Mesure', 'Valeur moyenne'], rows.map((r) => [E(tr(r[0])), E(r[1])])));
    }
    out.push('</section>');

    if (d.sources.length) {
      out.push('<section><h2>' + E(tr('Sources')) + '</h2><ol>' + d.sources.map((s) => '<li>' + E(s.t) + ' <i>' + E(s.j || '') + '</i>' + (s.url ? ' <span class="rp-small">' + E(s.url) + '</span>' : '') + '</li>').join('') + '</ol></section>');
    }
    out.push('<p class="rp-small">' + E(tr('Pas un avis médical.')) + ' ' + E(tr('Document généré localement par Lifespan : aucune donnée n\'a été envoyée sur Internet.')) + '</p>');
    return '<div class="rp-doc" lang="' + d.lang + '">' + out.join('') + '</div>';
  }
  // Page HTML autonome (fichier téléchargé) : aucun script, aucune ressource externe
  function page(d) {
    return '<!doctype html><html lang="' + d.lang + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'
      + E(tr('Rapport de suivi santé')) + ' — Lifespan</title><style>body{margin:0;padding:16px;background:#fff}' + CSS + '</style></head><body>' + body(d) + '</body></html>';
  }

  LS.reportLogic = { build, body, page, CSS, E };

  /* ---------- Interface ---------- */
  if (typeof APP.on !== 'function') return;
  const esc = (s) => APP.esc(s);
  const fileName = (d) => 'lifespan-rapport-' + dk(d.now) + '.html';

  function optsFor(prof, includeName) {
    let ctx = null; try { ctx = APP.ctxFor(prof); } catch (e) { console.error('report', e); }
    let gain = null; try { gain = LS.Plan && LS.Plan.gain ? LS.Plan.gain(LS.Plan.planOf(prof), prof) : null; if (gain && typeof gain === 'object') gain = num(gain.dLE) != null ? gain.dLE : num(gain.years); } catch (e) { gain = null; }
    let streak = null; try { streak = APP.streak(prof); } catch (e) { streak = null; }
    return { includeName, ev: ctx && ctx.ev, lev: ctx && ctx.lev, streak, gain: num(gain), isExcluded: (id) => APP.isExcluded && APP.isExcluded(prof, id), fmt: (v, val, p) => APP.fmtVal(v, val, p) };
  }
  // Android : partage du fichier si possible, sinon téléchargement
  async function shareOrDownload(name, text) {
    const cap = window.Capacitor, pl = (cap && cap.Plugins) || {};
    try {
      if (APP.isNative && APP.isNative() && pl.Filesystem && pl.Share) {
        const r = await pl.Filesystem.writeFile({ path: name, data: text, directory: 'CACHE', encoding: 'utf8' });
        await pl.Share.share({ title: tr('Rapport de suivi santé'), url: r.uri, dialogTitle: tr('Partager le rapport') });
        return 'shared';
      }
      if (typeof File === 'function' && navigator.canShare && navigator.share) {
        const f = new File([text], name, { type: 'text/html' });
        if (navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: tr('Rapport de suivi santé') }); return 'shared'; }
      }
    } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; console.warn('report share', e); }
    return APP.downloadFile(name, text, 'text/html;charset=utf-8') ? 'downloaded' : 'failed';
  }

  let opener = null;
  function closeReport() {
    const b = document.getElementById('report-preview');
    if (b) b.remove();
    document.body.classList.remove('rp-open');
    document.removeEventListener('keydown', onKey, true);
    if (opener && opener.focus && document.contains(opener)) opener.focus();
    opener = null;
  }
  function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); closeReport(); } }

  function openReport(prof, o) {
    prof = prof || (APP.active && APP.active());
    if (!prof) return;
    closeReport();
    opener = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
    let includeName = !!(o && o.includeName);
    const back = document.createElement('div');
    back.id = 'report-preview'; back.className = 'rp-back'; back.setAttribute('role', 'dialog'); back.setAttribute('aria-modal', 'true'); back.setAttribute('aria-labelledby', 'rp-title');
    back.innerHTML = `<div class="rp-bar no-print"><h2 id="rp-title" class="rp-bar-title">Aperçu du rapport</h2>
      <label class="rp-check"><input type="checkbox" data-rp-name> <span>Inclure mon prénom</span></label>
      <div class="rp-acts"><button type="button" class="btn primary" data-rp-print>Imprimer / PDF</button><button type="button" class="btn" data-rp-dl>Télécharger</button><button type="button" class="btn ghost" data-rp-close>Fermer</button></div>
      <p class="small rp-msg" role="status" aria-live="polite" data-rp-msg></p></div>
      <div class="rp-scroll"><style>${CSS}</style><div class="rp-paper" data-rp-body></div></div>`;
    document.body.appendChild(back);
    document.body.classList.add('rp-open');
    const q = (s) => back.querySelector(s);
    const msg = (s) => { q('[data-rp-msg]').textContent = tr(s); };
    let data = null;
    const draw = () => {
      data = build(prof, optsFor(prof, includeName));
      q('[data-rp-body]').innerHTML = body(data);
      if (LS.i18n && LS.i18n.translate) LS.i18n.translate(back);
    };
    q('[data-rp-name]').checked = includeName;
    q('[data-rp-name]').addEventListener('change', (e) => { includeName = e.target.checked; draw(); });
    q('[data-rp-close]').addEventListener('click', closeReport);
    q('[data-rp-print]').addEventListener('click', () => { try { window.print(); } catch (e) { msg('Impression indisponible : utilise Télécharger.'); } });
    q('[data-rp-dl]').addEventListener('click', async () => {
      const r = await shareOrDownload(fileName(data), page(data));
      msg(r === 'shared' ? 'Rapport partagé.' : r === 'downloaded' ? 'Rapport téléchargé.' : r === 'cancel' ? '' : 'Téléchargement impossible.');
    });
    back.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const f = Array.from(back.querySelectorAll('button,input')).filter((n) => !n.disabled);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    document.addEventListener('keydown', onKey, true);
    draw();
    if (LS.i18n && LS.i18n.translate) LS.i18n.translate(back);
    q('[data-rp-close]').focus();
  }

  function reportButton(el, prof) {
    prof = prof || (APP.active && APP.active());
    if (!el || !prof) return;
    el.innerHTML = `<section class="card rp-card" aria-labelledby="rp-card-title"><h2 class="rp-card-title" id="rp-card-title">Rapport pour mon soignant</h2>
      <p class="small muted">Un résumé clair à imprimer ou à enregistrer en PDF : résultats, plan, progression et sources. Ton prénom n'y figure que si tu le demandes. Pas un avis médical.</p>
      <div class="rp-acts"><button type="button" class="btn primary" data-rp-open>Ouvrir l'aperçu</button></div></section>`;
    if (LS.i18n && LS.i18n.translate) LS.i18n.translate(el);
    el.querySelector('[data-rp-open]').addEventListener('click', () => openReport(prof));
  }

  Object.assign(APP, { openReport, closeReport, reportButton });
})();
