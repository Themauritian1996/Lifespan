/* Lifespan — entraînement en détail et réponses essentielles. Partie de LS.app (MASTER.md §3.9).
   - « Mes réponses essentielles » : les sept variables qui pèsent le plus, sur une seule page.
   - « Entraînement en détail » : minutes modérées et vigoureuses, musculation, VO2max (test, montre ou marche), pouls, préhension, vitesse de marche.
   L'idée de VO2max sans test (Jurca 2005) est seulement affichée : elle vient de réponses déjà comptées, donc elle ne change jamais le calcul. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  /* ---------- Logique pure (tests/training.test.mjs) ---------- */
  // Activité hebdomadaire équivalente modérée : 1 min vigoureuse = 2 min modérées
  const mvpaOf = (mod, vig) => Math.max(0, Number(mod) || 0) + 2 * Math.max(0, Number(vig) || 0);
  const modOf = (mvpa, vig) => Math.max(0, (Number(mvpa) || 0) - 2 * Math.max(0, Number(vig) || 0));
  // Jurca 2005 : METs selon âge, sexe, IMC, pouls de repos et niveau d'activité (20–70 ans, erreur type 1,45 MET). Rend des ml/kg/min.
  const SEE_JURCA = 1.45 * 3.5;
  function vo2Guess(p) {
    const a = p._age, rhr = p.rhr;
    if (!(a >= 20 && a <= 70) || rhr == null || !(p.weight > 0) || !(p.height > 0)) return null;
    const bmi = p.weight / Math.pow(p.height / 100, 2), m = modOf(p.mvpa, p.vig) + (Number(p.vig) || 0);
    const pa = m >= 180 ? 3.03 : m >= 60 ? 1.76 : m >= 20 ? 1.06 : m > 0 ? 0.32 : 0;
    const met = 18.07 + (p.sex === 'F' ? 0 : 2.77) - 0.1 * a - 0.17 * bmi - 0.03 * rhr + pa;
    return { v: Math.round(met * 3.5), err: Math.round(SEE_JURCA) };
  }
  // Test de marche de Rockport (Kline 1987) : 1 609 m le plus vite possible en marchant ; temps en minutes, pouls à l'arrivée. 30–69 ans.
  function vo2Walk(p, min, hr) {
    const a = p._age;
    if (!(a >= 30 && a < 70) || !(min >= 8 && min <= 30) || !(hr >= 60 && hr <= 220) || !(p.weight > 0)) return null;
    const l = 6.9652 + 0.0091 * (p.weight * 2.20462) - 0.0257 * a + (p.sex === 'F' ? 0 : 0.5955) - 0.224 * min - 0.0115 * hr;
    return clamp(Math.round((l * 1000 / p.weight) * 2) / 2, 12, 75);
  }
  LS.training = { mvpaOf, modOf, vo2Guess, vo2Walk, SEE_JURCA };

  /* ---------- Écrans ---------- */
  const APP = LS.app;
  if (!APP || !APP.sheet) return;
  const { E, VAR, esc } = APP;
  const t = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);
  const num = (x) => { const v = parseFloat(String(x == null ? '' : x).replace(',', '.')); return isFinite(v) ? v : null; };
  const flat = (prof, values) => APP.flatFor(prof, values);
  const setEx = (prof, id, on) => { const l = APP.excludedOf(prof).filter((x) => x !== id); if (on) l.push(id); if (l.length) prof.excluded = l; else delete prof.excluded; };
  const years = (prof, values) => E.core(flat(prof, values), { noHale: true }).leTotal;

  // Les sept essentielles sur une page. Chaque réponse enregistrée est « connue » : la fourchette se resserre.
  function sheetEssentials(prof) {
    if (!prof) return;
    const ids = LS.VARS.filter((v) => v.need).map((v) => v.id), unk = E.unknownEssentials(prof).concat(APP.excludedOf(prof).filter((id) => ids.includes(id)));
    const vals = Object.assign({}, LS.defaultValues(), prof.values), touched = new Set(ids.filter((id) => !unk.includes(id)));
    let height = prof.height;
    const back = APP.sheet('Mes réponses essentielles', '<div class="tr"><p class="small muted">Les réponses qui changent le plus ton estimation. Touche une réponse, même si la valeur proposée est la bonne : elle comptera comme la tienne.</p><div data-tr-body></div><p class="small" data-err role="status" aria-live="polite"></p></div><div class="sheet-foot"><button type="button" class="btn" data-open="edit">Toutes mes habitudes</button><button type="button" class="btn primary" data-save>Enregistrer</button></div>');
    const body = back.querySelector('[data-tr-body]'), p = () => Object.assign(flat(prof, vals), { height });
    const kids = (id) => LS.VARS.filter((v) => v.parent === id);
    const block = (id) => [VAR[id]].concat(kids(id).filter((v) => !v.info)).map((v) => APP.ctlHTML(v, vals[v.id], undefined, { p: p(), values: vals, pre: 'z-', plain: true })).join('');
    const draw = () => {
      const ae = document.activeElement, inn = ae && body.contains(ae), f = inn ? ae.id : '', fs = inn && ae.dataset.set ? [ae.dataset.set, ae.dataset.val] : null;
      body.innerHTML = ids.map((id) => `<section class="tr-q${touched.has(id) ? ' ok' : ''}" data-q="${id}">${id === 'weight' ? `<div class="field"><label for="z-height">Taille (cm)</label><input type="number" id="z-height" inputmode="numeric" min="120" max="220" step="1" value="${esc(height)}"></div>` : ''}${block(id)}${touched.has(id) ? '' : `<button type="button" class="btn sm" data-ok="${id}">C'est ma valeur</button>`}</section>`).join('');
      if (LS.i18n && LS.i18n.translate) LS.i18n.translate(body);
      const el = f ? document.getElementById(f) : fs && Array.from(body.querySelectorAll('[data-set]')).find((x) => x.dataset.set === fs[0] && x.dataset.val === fs[1]); if (el) el.focus();
    };
    const root = (id) => (VAR[id].parent && VAR[VAR[id].parent] ? VAR[id].parent : id);
    const mark = (id) => { touched.add(root(id)); const q = body.querySelector(`[data-q="${root(id)}"]`); if (q) { q.classList.add('ok'); const b = q.querySelector('[data-ok]'); if (b) b.remove(); } };
    APP.bindNudge(back);
    back.addEventListener('input', (e) => {
      if (e.target.id === 'z-height') { height = num(e.target.value); mark('weight'); return; }
      const r = e.target.closest('[data-range]'); if (!r) return;
      const id = r.dataset.range, v = VAR[id], x = APP.fromUi(id, parseFloat(r.value)); vals[id] = x;
      r.style.setProperty('--p', ((x - v.min) / (v.max - v.min)) * 100 + '%');
      const o = body.querySelector(`[data-out="${id}"]`), txt = APP.fmtVal(v, x, p()); if (o) o.textContent = txt; r.setAttribute('aria-valuetext', txt);
      mark(id);
    });
    back.addEventListener('change', (e) => {
      const b = e.target.closest('[data-bool]'), u = e.target.closest('[data-unit-for]');
      if (b) { vals[b.dataset.bool] = b.checked; mark(b.dataset.bool); }
      if (u) { APP.setUnit(u.dataset.unitFor, u.value); draw(); }
    });
    back.addEventListener('click', (e) => {
      const s = e.target.closest('[data-set]'), ok = e.target.closest('[data-ok]');
      if (s) { vals[s.dataset.set] = JSON.parse(s.dataset.val); touched.add(root(s.dataset.set)); draw(); }
      if (ok) { const id = ok.dataset.ok; mark(id); const c = body.querySelector(`[data-q="${id}"] input, [data-q="${id}"] button`); if (c) c.focus(); }
      if (e.target.closest('[data-save]')) {
        if (!(height >= 120 && height <= 220)) { const er = back.querySelector('[data-err]'); er.textContent = t('La taille doit être comprise entre 120 et 220 cm.'); return; }
        prof.asked = Object.assign({}, prof.asked); ids.forEach((id) => { if (touched.has(id)) { prof.asked[id] = 1; setEx(prof, id, false); } else delete prof.asked[id]; });
        if (touched.has('weight')) { prof.height = height; setEx(prof, 'height', false); }
        if (prof.game && ids.every((id) => touched.has(id))) delete prof.game.quick;
        APP.saveValues(prof, vals); APP.simState.forId = null; APP.closeSheet(); APP.render(); APP.toast(t('Réponses enregistrées'));
      }
    });
    draw();
  }

  // Entraînement en détail
  function sheetTraining(prof) {
    if (!prof) return;
    const v0 = Object.assign({}, LS.defaultValues(), prof.values), p0 = flat(prof, v0), old = p0._age >= 65 || v0.gait != null, le0 = years(prof, v0);
    const vig0 = Math.min(v0.vig || 0, Math.floor((v0.mvpa || 0) / 2)); // activité baissée ailleurs : le total ne regonfle pas
    const d = { mod: modOf(v0.mvpa, vig0), vig: vig0, strength: v0.strength, vo2max: v0.vo2max, src: v0.vo2_src || 'montre', rhr: v0.rhr, grip: v0.grip, gait: v0.gait };
    const f = (k, label, unit, min, max, step, help) => `<div class="field tr-f"><label for="tr-${k}">${label} <span class="muted">(<span>${unit}</span>)</span></label><input type="number" id="tr-${k}" data-k="${k}" inputmode="decimal" min="${min}" max="${max}" step="${step}" value="${d[k] == null ? '' : esc(+(+d[k]).toFixed(2))}">${help ? `<p class="xs muted">${help}</p>` : ''}</div>`;
    const back = APP.sheet('Entraînement en détail', `<div class="tr">
      <p class="small muted">Tout est facultatif. Laisse vide ce que tu ne connais pas.</p>
      <h3>Une semaine habituelle</h3>
      <div class="tr-grid">${f('mod', 'Effort modéré', 'min/sem', 0, 900, 5, 'Tu peux parler, pas chanter : marche rapide, vélo tranquille.')}${f('vig', 'Effort vigoureux', 'min/sem', 0, 450, 5, 'Quelques mots à la fois : course, sport d\'équipe. Compte double.')}${f('strength', 'Musculation', 'min/sem', 0, 300, 5, 'Au-delà de 140 min : pas de gain supplémentaire démontré, pas de tort démontré.')}</div>
      <p class="small"><span>Total compté :</span> <b data-notr data-tr-sum></b> <span>min/sem</span></p>
      <h3>Ta forme</h3>
      <div class="tr-grid">${f('vo2max', 'VO2max', 'ml/kg/min', 12, 75, 0.5, '')}<div class="field tr-f"><label for="tr-src">D'où vient-elle ?</label><select id="tr-src">${VAR.vo2_src.options.map(([k, l]) => `<option value="${k}"${k === d.src ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select><p class="xs muted">Une montre se trompe souvent de plusieurs points : sa valeur pèse un peu moins.</p></div>${f('rhr', 'Pouls au repos', 'bpm', 38, 120, 1, 'Éveillé·e, assis·e et calme depuis 5 minutes.')}</div>
      <p class="small tr-guess" data-tr-guess></p>
      <details class="tr-walk"><summary>Mesurer avec un test de marche</summary>
        <p class="small">Marche 1,6 km (1 mile, 4 tours de piste) le plus vite possible sans courir. À l'arrivée, note ton temps et ton pouls. Entre 30 et 69 ans.</p>
        <p class="small tr-warn">Ne fais pas ce test si tu as des douleurs à la poitrine, des malaises à l'effort ou une maladie cardiaque sans l'avis de ton médecin. Arrête-toi au moindre malaise. Avec un bêtabloquant, le résultat est faux.</p>
        <div class="tr-grid"><div class="field tr-f"><label for="tr-min">Temps (minutes)</label><input type="number" id="tr-min" inputmode="numeric" min="8" max="30" step="1"></div><div class="field tr-f"><label for="tr-sec">Temps (secondes)</label><input type="number" id="tr-sec" inputmode="numeric" min="0" max="59" step="1"></div><div class="field tr-f"><label for="tr-hr">Pouls à l'arrivée (bpm)</label><input type="number" id="tr-hr" inputmode="numeric" min="60" max="220" step="1"></div></div>
        <button type="button" class="btn sm" data-walk>Calculer ma VO2max</button></details>
      <h3>Force et marche</h3>
      <div class="tr-grid">${f('grip', 'Force de préhension', 'kg', 8, 80, 1, 'Au dynamomètre, meilleure main.')}${old ? f('gait', 'Vitesse de marche', 'm/s', 0.2, 1.8, 0.05, '4 mètres à ton allure habituelle : 4 divisé par les secondes.') : ''}</div>
      <p class="tr-res" role="status" aria-live="polite" data-tr-res></p>
      <p class="small" data-err role="status" aria-live="polite"></p></div>
      <div class="sheet-foot"><button type="button" class="btn" data-close>Annuler</button><button type="button" class="btn primary" data-save>Enregistrer</button></div>`);
    const $ = (s) => back.querySelector(s), err = (s) => { $('[data-err]').textContent = s ? t(s) : ''; };
    const LIM = { mod: [0, 900], vig: [0, 450], strength: [0, 300], vo2max: [12, 75], rhr: [38, 120], grip: [8, 80], gait: [0.2, 1.8] };
    const bad = () => Object.keys(LIM).find((k) => d[k] != null && !(d[k] >= LIM[k][0] && d[k] <= LIM[k][1]));
    const values = () => Object.assign({}, v0, { mvpa: Math.min(900, mvpaOf(d.mod, d.vig)), vig: d.vig || null, strength: d.strength || 0, vo2max: d.vo2max, vo2_src: d.src, rhr: d.rhr, grip: d.grip, gait: d.gait });
    const show = () => {
      $('[data-tr-sum]').textContent = APP.f0(Math.min(900, mvpaOf(d.mod, d.vig)));
      const p = flat(prof, values()), g = d.vo2max == null ? vo2Guess(p) : null;
      $('[data-tr-guess]').innerHTML = d.vo2max != null ? '' : g ? `<span>Sans test, ta VO2max serait autour de</span> <b data-notr>${g.v} ± ${g.err}</b>. <span class="muted">Pour te situer seulement : ce chiffre ne change pas ton estimation.</span>` : p._age <= 70 && d.rhr == null ? '<span class="muted">Ajoute ton pouls au repos pour avoir une idée de ta VO2max.</span>' : '';
      if (LS.i18n && LS.i18n.translate) LS.i18n.translate($('[data-tr-guess]'));
      const k = bad(); if (k) { $('[data-tr-res]').textContent = ''; return; }
      const x = years(prof, values()) - le0;
      $('[data-tr-res]').innerHTML = Math.abs(x) < 0.05 ? '' : `<span>Ton estimation change de</span> <b data-notr>${APP.sign(x)}</b> <span>ans d'espérance de vie</span>`;
      if (LS.i18n && LS.i18n.translate) LS.i18n.translate($('[data-tr-res]'));
    };
    back.addEventListener('input', (e) => { const k = e.target.dataset.k; if (k) { d[k] = num(e.target.value); err(''); show(); } });
    back.addEventListener('change', (e) => { if (e.target.id === 'tr-src') { d.src = e.target.value; show(); } });
    back.addEventListener('click', (e) => {
      if (e.target.closest('[data-walk]')) {
        const r = vo2Walk(p0, (num($('#tr-min').value) || 0) + (num($('#tr-sec').value) || 0) / 60, num($('#tr-hr').value));
        if (r == null) { err(p0._age >= 30 && p0._age < 70 ? 'Vérifie le temps (8 à 30 min) et le pouls (60 à 220).' : 'Ce test est validé de 30 à 69 ans seulement.'); return; }
        d.vo2max = r; d.src = 'terrain'; $('#tr-vo2max').value = r; $('#tr-src').value = 'terrain'; err(''); show(); $('#tr-vo2max').focus();
      }
      if (e.target.closest('[data-save]')) {
        const k = bad(); if (k) { err('Une valeur est hors limites.'); const el = $('#tr-' + k); if (el) el.focus(); return; }
        ['mvpa', 'strength', 'vo2max', 'rhr', 'grip', 'gait'].forEach((id) => setEx(prof, id, false));
        // Le détail rempli vaut réponse, même si le total ne change pas
        const unk = E.unknownEssentials(prof);
        if (unk.length) { prof.asked = prof.asked || {}; LS.VARS.forEach((v) => { if (v.need && !unk.includes(v.id)) prof.asked[v.id] = 1; }); prof.asked.mvpa = 1; }
        APP.saveValues(prof, values()); APP.simState.forId = null; APP.closeSheet(); APP.render(); APP.toast(t('Entraînement enregistré'));
      }
    });
    show();
  }
  Object.assign(APP, { sheetEssentials, sheetTraining });
})(typeof window !== 'undefined' ? window : globalThis);
