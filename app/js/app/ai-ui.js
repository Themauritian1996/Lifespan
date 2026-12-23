/* Lifespan — interface de l'IA facultative (APP.aiPanel, APP.aiSetup, APP.aiCall, APP.planAi ; la feuille Coach est dans coach.js). Voir docs/CONTRATS-PROFIL-OBJECTIFS-IA.md.
   Rien n'est envoyé sans un clic ; aperçu exact + consentement avant le premier envoi ; toute réponse est du texte non fiable
   (affiché avec esc(), blocs construits ici, jamais d'HTML venant de l'IA). */
(function () {
  const LS = window.LS, APP = LS && LS.app, AI = LS && LS.AI;
  if (!APP || !AI || !APP.slot) return;
  const esc = (s) => APP.esc(s);
  const lang = () => (LS.i18n && LS.i18n.lang === 'en' ? 'en' : 'fr');
  const P = AI.PROVIDERS;
  const modelLabel = (p, id) => { const m = P[p].models.find((x) => x.id === id); return m ? m.label : id; };
  const modelShort = (p, id) => modelLabel(p, id).replace(/\s*\(.*$/, '');

  /* ---------- Clé : chiffrée avec le coffre local s'il est actif, sinon en clair sur l'appareil ---------- */
  const vaultOn = () => !!(APP.Vault && APP.Vault.ok && APP.store && APP.store.key && APP.store.mode !== 'account');
  async function readKey(s, p) {
    const k = s.keys[p];
    if (!k) return { key: null, state: 'none' };
    if (k.plain) return { key: k.plain, state: 'plain' };
    if (!APP.store || !APP.store.key) return { key: null, state: 'unreadable' };
    try { const t = AI.cleanKey(await APP.Vault.decrypt(APP.store.key, k.iv, k.ct)); return t ? { key: t, state: 'enc' } : { key: null, state: 'unreadable' }; }
    catch (e) { return { key: null, state: 'unreadable' }; }
  }
  async function writeKey(p, key) {
    if (vaultOn()) {
      try { const e = await APP.Vault.encrypt(APP.store.key, key); AI.setKeyEntry(p, { enc: true, iv: e.iv, ct: e.ct }); return 'enc'; } catch (e) { /* repli en clair */ }
    }
    AI.setKeyEntry(p, { plain: key });
    return 'plain';
  }
  const refreshCoach = () => { if (APP.coach && APP.coach.refresh) APP.coach.refresh(); };

  /* ---------- Réglages → IA ---------- */
  const STORE_NOTE = {
    none: 'Ta clé restera seulement sur cet appareil : jamais dans ton profil, jamais synchronisée, jamais dans une sauvegarde.',
    enc: 'Ta clé est chiffrée avec le code de ton coffre et reste sur cet appareil. Elle n\'est jamais synchronisée ni exportée.',
    plain: 'Ta clé est stockée en clair sur cet appareil (active un code dans Données pour la chiffrer). Elle n\'est jamais synchronisée ni exportée.',
    unreadable: 'Ta clé chiffrée n\'est plus lisible (code du coffre changé ou retiré) : saisis-la de nouveau.'
  };
  function aiPanel(el) {
    let s = AI.load(), keyState = 'none', msg = '', msgBad = false, shown = false, busy = false;
    const refresh = async () => { s = AI.load(); keyState = (await readKey(s, s.provider)).state; draw(); };
    const say = (t, bad) => { msg = t; msgBad = !!bad; const m = el.querySelector('[data-ai-msg]'); if (m) { m.textContent = t; m.classList.toggle('bad', !!bad); } };
    function draw() {
      const p = s.provider, has = keyState === 'enc' || keyState === 'plain';
      el.innerHTML = `<div class="ai-panel">
        <div class="ai-row"><div class="ai-grow"><span class="label" id="ai-on-l">Coach IA (facultatif)</span><p class="xs muted">Désactivé par défaut. Il utilise ta propre clé d'un fournisseur d'IA.</p></div>
          <button type="button" class="ai-switch" role="switch" aria-checked="${s.on}" aria-labelledby="ai-on-l" data-ai-on><span class="ai-knob" aria-hidden="true"></span></button></div>
        <ul class="ai-facts small">
          <li>Chaque demande est facturée par le fournisseur choisi, directement sur ton compte chez lui. Lifespan ne reçoit rien et n'envoie rien sans ton clic, sauf le mot du jour si tu l'as activé.</li>
          <li>Données envoyées : âge arrondi, sexe, pays, valeurs et unités, variables retirées, leviers principaux, objectifs, missions de l'app et de l'IA, réussite de la semaine. Tes missions perso : seulement leur nombre et leur réussite. Jamais ton nom, ton e-mail ni ton identifiant.</li>
          <li>Les réponses sont générées automatiquement et peuvent se tromper : ce n'est pas un avis médical.</li>
        </ul>
        ${APP.coach ? '<div class="ai-acts"><button type="button" class="btn sm primary" data-ai-guide>Configurer en 3 étapes</button></div>' : ''}
        ${s.on ? `<fieldset class="ai-fs"><legend class="label">Fournisseur</legend>
          <div class="seg ai-seg" role="group" aria-label="Fournisseur">${AI.PROVIDER_IDS.map((k) => `<button type="button" data-ai-prov="${k}" aria-pressed="${k === p}">${esc(P[k].label)}</button>`).join('')}</div></fieldset>
        <div class="field"><label for="ai-model">Modèle</label>
          <select id="ai-model" data-ai-model>${P[p].models.map((m) => `<option value="${esc(m.id)}" ${m.id === s.models[p] ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}${P[p].models.some((m) => m.id === s.models[p]) ? '' : `<option value="${esc(s.models[p])}" selected>${esc(s.models[p])}</option>`}</select></div>
        <div class="field"><label for="ai-key">Clé API</label>
          <div class="ai-keyrow"><input id="ai-key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="300" placeholder="${has ? 'Clé enregistrée (masquée)' : 'Colle ta clé ici'}" aria-describedby="ai-key-help">
          <button type="button" class="btn sm" data-ai-show aria-controls="ai-key" aria-pressed="${shown}">${shown ? 'Masquer' : 'Afficher'}</button></div>
          <p class="xs muted" id="ai-key-help"><span>Obtenir une clé :</span> <a href="${esc(P[p].keyUrl)}" target="_blank" rel="noopener noreferrer">${esc(P[p].keyUrl.replace(/^https:\/\//, ''))}</a></p></div>
        <div class="ai-acts"><button type="button" class="btn sm primary" data-ai-save ${busy ? 'disabled' : ''}>Enregistrer la clé</button><button type="button" class="btn sm" data-ai-test ${busy ? 'disabled' : ''}>Tester la clé</button><button type="button" class="btn sm danger" data-ai-clear ${has || keyState === 'unreadable' ? '' : 'disabled'}>Effacer la clé</button></div>
        <p class="small ai-msg ${msgBad ? 'bad' : ''}" data-ai-msg role="status" aria-live="polite">${esc(msg)}</p>
        <p class="xs muted">${esc(STORE_NOTE[keyState])}</p>
        ${AI.hasConsent(s, p) ? `<div class="ai-row"><p class="xs muted ai-grow">Tu as accepté l'envoi des données à ce fournisseur.</p><button type="button" class="btn sm ghost" data-ai-revoke>Retirer mon consentement</button></div>
        <div class="ai-row"><p class="small ai-grow" id="ai-daily-l">Un mot du jour écrit par l'IA (un envoi automatique par jour)</p><button type="button" class="ai-switch" role="switch" aria-checked="${s.daily}" aria-labelledby="ai-daily-l" data-ai-daily><span class="ai-knob" aria-hidden="true"></span></button></div>` : ''}` : ''}
      </div>`;
      const inp = el.querySelector('#ai-key');
      if (inp) inp.type = shown ? 'text' : 'password';
    }
    if (!el._aiBound) {
      el._aiBound = true;
      el.addEventListener('click', async (e) => {
        const t = e.target.closest('button');
        if (!t || !el.contains(t) || t.disabled) return;
        const inp = el.querySelector('#ai-key'), typed = inp ? inp.value.trim() : '';
        if (t.hasAttribute('data-ai-guide')) { APP.coach.open({ tab: 'setup' }); return; }
        if (t.hasAttribute('data-ai-on')) { AI.update({ on: !s.on }); msg = ''; await refresh(); refreshCoach(); const b = el.querySelector('[data-ai-on]'); if (b) b.focus(); return; }
        if (t.dataset.aiProv) { AI.update({ provider: t.dataset.aiProv }); msg = ''; await refresh(); refreshCoach(); const b = el.querySelector(`[data-ai-prov="${t.dataset.aiProv}"]`); if (b) b.focus(); return; }
        if (t.hasAttribute('data-ai-show')) { shown = !shown; if (inp) inp.type = shown ? 'text' : 'password'; t.setAttribute('aria-pressed', String(shown)); t.textContent = shown ? 'Masquer' : 'Afficher'; return; }
        if (t.hasAttribute('data-ai-save')) {
          const k = AI.cleanKey(typed);
          if (!k) { say(typed ? 'Cette clé ne ressemble pas à une clé API (caractères ou longueur inattendus).' : 'Colle d\'abord ta clé dans le champ.', true); if (inp) inp.focus(); return; }
          const how = await writeKey(s.provider, k);
          msg = how === 'enc' ? 'Clé enregistrée et chiffrée sur cet appareil.' : 'Clé enregistrée sur cet appareil.'; msgBad = false;
          await refresh(); refreshCoach(); const b = el.querySelector('[data-ai-test]'); if (b) b.focus(); return;
        }
        if (t.hasAttribute('data-ai-test')) {
          const key = AI.cleanKey(typed) || (await readKey(s, s.provider)).key;
          if (!key) { say(AI.errorText('nokey'), true); return; }
          busy = true; t.disabled = true; say('Test en cours…');
          const r = await AI.testKey({ provider: s.provider, key });
          busy = false; t.disabled = false;
          say(r.ok ? 'Clé acceptée par le fournisseur.' : AI.errorText(r.code), !r.ok); return;
        }
        if (t.hasAttribute('data-ai-clear')) { AI.clearKey(s.provider); if (inp) inp.value = ''; msg = 'Clé effacée de cet appareil.'; msgBad = false; await refresh(); refreshCoach(); const b = el.querySelector('#ai-key'); if (b) b.focus(); return; }
        if (t.hasAttribute('data-ai-daily')) { AI.update({ daily: !s.daily }); await refresh(); const b = el.querySelector('[data-ai-daily]'); if (b) b.focus(); return; }
        if (t.hasAttribute('data-ai-revoke')) { AI.setConsent(s.provider, false); AI.update({ daily: false }); msg = 'Consentement retiré : il sera redemandé avant le prochain envoi.'; msgBad = false; await refresh(); return; }
      });
      el.addEventListener('change', (e) => {
        if (!e.target.matches('[data-ai-model]')) return;
        const v = e.target.value;
        if (AI.validModel(v)) { const m = Object.assign({}, s.models); m[s.provider] = v; AI.update({ models: m }); s = AI.load(); refreshCoach(); say('Modèle enregistré.'); }
      });
    }
    draw();
    refresh();
  }
  APP.aiPanel = aiPanel;

  /* ---------- Configuration en 3 gestes (coach.js) : la clé n'est jamais renvoyée à l'appelant ---------- */
  APP.aiSetup = {
    // { on, ready, consent, daily, provider, label, model, keyState }
    async state(p) {
      const s = AI.load(), id = AI.validProvider(p) ? p : s.provider, keyState = (await readKey(s, id)).state;
      return { on: s.on, ready: s.on && (keyState === 'enc' || keyState === 'plain'), consent: AI.hasConsent(s, id), daily: s.daily, provider: id, label: P[id].label, model: modelShort(id, s.models[id]), keyState };
    },
    // Clé collée → essai gratuit chez le fournisseur → rangée sur l'appareil. Une clé refusée n'est jamais gardée.
    async connect(p, typed, signal) {
      const key = AI.cleanKey(typed);
      if (!AI.validProvider(p) || !key) return { ok: false, code: 'badkey', error: 'Cette clé ne ressemble pas à une clé API (caractères ou longueur inattendus).' };
      const r = await AI.testKey({ provider: p, key, signal, timeoutMs: 20000 });
      if (signal && signal.aborted) return { ok: false, code: 'aborted', error: AI.errorText('aborted') };
      if (!r.ok && !['quota', 'busy'].includes(r.code)) return { ok: false, code: r.code, error: AI.errorText(r.code) }; // limite ou surcharge : la clé, elle, est bonne
      await writeKey(p, key);
      AI.update({ on: true, provider: p });
      return { ok: true };
    },
    accept(p, daily) { AI.setConsent(p, true); AI.update({ on: true, provider: p, daily: daily === true }); },
    use(p) { if (AI.validProvider(p)) AI.update({ on: true, provider: p }); },
    daily(on) { AI.update({ daily: on === true }); },
    forget(p) { AI.clearKey(p); AI.setConsent(p, false); AI.update({ daily: false }); }
  };

  const flight = AI.gate(), quiet = AI.gate(); // une seule demande à la fois ; le mot du jour a son propre verrou et ne bloque jamais un clic

  /* ---------- Plan guidé avec l'IA : APP.planAi (promesses) ----------
     Chaque appel : IA activée + clé, un seul envoi à la fois (verrou commun avec le coach), accord du fournisseur
     (fenêtre avec l'aperçu EXACT des données si l'accord manque), erreurs sous forme { ok:false, code, error }.
     Rien n'est enregistré ici : customize() et adjust() renvoient une proposition ; l'écran la valide puis appelle
     LS.Plan.save(prof, res.plan) ou LS.Plan.applyReview(prof, weekKey, res.review). */
  function consentDialog(provider, data) {
    return new Promise((resolve) => {
      const prev = document.activeElement, box = document.createElement('div');
      box.className = 'ai-modal-back';
      box.setAttribute('data-ai-consent-modal', '1');
      box.innerHTML = `<div class="ai-box ai-modal" role="dialog" aria-modal="true" aria-labelledby="ai-plan-h">
        <h3 class="ai-h3" id="ai-plan-h" tabindex="-1">Avant l'envoi</h3>
        <p class="small"><span>Voici exactement les données envoyées à</span> <span>${esc(P[provider].label)}</span><span>, avec les instructions de l’application. Le fournisseur facture la demande sur ton compte. Ni nom, ni e-mail, ni identifiant.</span></p>
        ${provider === 'google' ? '<p class="small">Avec l\'offre gratuite de Google, ces échanges peuvent servir à améliorer ses produits.</p>' : ''}
        <pre class="ai-pre" data-notr tabindex="0" aria-label="Données envoyées">${esc(JSON.stringify(data, null, 2))}</pre>
        <div class="ai-acts"><button type="button" class="btn sm primary" data-ok>J'accepte et j'envoie</button><button type="button" class="btn sm" data-no>Annuler</button></div></div>`;
      const done = (v) => { document.removeEventListener('keydown', onKey, true); box.remove(); if (prev && prev.focus) { try { prev.focus(); } catch (e) { /* rien */ } } resolve(v); };
      const onKey = (e) => {
        // la feuille ouverte dessous écoute aussi Tab et Échap : elle ne doit pas les recevoir
        if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); done(false); return; }
        if (e.key !== 'Tab') return;
        e.stopImmediatePropagation();
        // piège du focus : Tab / Maj+Tab restent dans la fenêtre
        const f = Array.from(box.querySelectorAll('button,[tabindex="0"],[tabindex="-1"]')).filter((n) => !n.disabled);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1], cur = document.activeElement;
        if (!box.contains(cur)) { e.preventDefault(); first.focus(); }
        else if (e.shiftKey && cur === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && cur === last) { e.preventDefault(); first.focus(); }
      };
      box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && b.hasAttribute('data-ok')) done(true); else if ((b && b.hasAttribute('data-no')) || e.target === box) done(false); });
      document.addEventListener('keydown', onKey, true);
      document.body.appendChild(box);
      const h = box.querySelector('#ai-plan-h'); if (h) h.focus();
    });
  }
  const fail = (code) => ({ ok: false, code, error: AI.errorText(code) });
  // extra.quiet : envoi automatique (mot du jour) → jamais de fenêtre, seulement si l'accord existe déjà
  async function planCall(kind, data, extra) {
    const s0 = AI.load(), gate = extra && extra.quiet ? quiet : flight;
    if (!s0.on) return fail('off');
    const tok = gate.enter();
    if (!tok) return fail('inflight'); // une seule demande, une seule facturation
    try {
      const s = AI.load(), provider = s.provider;
      if (!s.keys[provider]) return fail('nokey');
      if (!AI.hasConsent(s, provider)) {
        if (gate === quiet || !(await consentDialog(provider, data))) return fail('declined');
        AI.setConsent(provider, true);
      }
      const { key } = await readKey(s, provider);
      if (!key) return fail('nokey');
      const r = await AI.ask(Object.assign({ provider, model: s.models[provider], key, kind, data, lang: lang() }, extra));
      return r.ok ? r : fail(r.code);
    } finally { gate.leave(tok); }
  }
  // Objectifs façonnés (ai-goals.js) : même consentement, même verrou
  APP.aiCall = planCall;
  // Données chiffrées du profil pour une question libre (liste blanche de LS.AI.buildData)
  APP.aiData = (prof) => {
    let ev = null, lev = null;
    try { const c = APP.ctxFor(prof); ev = c.ev; lev = c.lev; } catch (e) { /* données partielles */ }
    const ms = APP.missions, days = (prof.game && prof.game.days) || {};
    return AI.buildData({ prof, ev, lev, missions: ms ? ms.list(prof) : [], week: ms ? AI.weekStats((d) => ms.today(prof, d), (k) => days[k] || [], new Date()) : {} });
  };
  APP.aiReady = () => { const s = AI.load(); return { ready: s.on && !!s.keys[s.provider], provider: P[s.provider].label }; };
  const P3 = () => LS.Plan;
  const answersFor = (a, plan) => (a && typeof a === 'object' ? a : plan || {});
  APP.planAi = {
    // Questionnaire + plan des règles → plan personnalisé (from:'ai', repassé dans les bornes) + missions + explication
    async customize(prof, answers, plan) {
      const P = P3();
      if (!P) return fail('request');
      const base = P.sanitize(plan) || (prof ? P.build(answers, prof, new Date()) : null);
      if (!base || !prof) return fail('noplan');
      const data = AI.planData({ prof, answers: answersFor(answers, base), plan: base });
      const r = await planCall('plan-custom', data, { plan: base });
      return r.ok ? { ok: true, plan: r.plan, missions: r.missions, explanation: r.explanation, clamped: !!r.clamped } : r;
    },
    // Texte court en langage simple
    async explain(prof, plan) {
      const P = P3(), base = P ? P.sanitize(plan) : null;
      if (!base || !prof) return fail('noplan');
      const r = await planCall('plan-explain', AI.planData({ prof, plan: base }), {});
      return r.ok ? { ok: true, text: r.text, blocks: AI.blocks(r.text), truncated: !!r.truncated } : r;
    },
    // Bilan du dimanche → décision proposée + conseils ; à valider par la personne avant LS.Plan.applyReview
    async adjust(prof, weekKey, stats) {
      const P = P3(), base = prof && P && P.planOf ? P.planOf(prof) : null;
      if (!base || !P.weekMonday(weekKey)) return fail('noplan');
      const st = Object.assign({}, P.weekStats(prof, base, weekKey), stats && typeof stats === 'object' ? stats : {});
      const data = AI.planData({ prof, plan: base, week: { key: weekKey, stats: st } });
      const r = await planCall('plan-adjust', data, { stats: st });
      if (!r.ok) return r;
      const review = P.review(base, st, { mood: st.mood, focus: st.focus, decision: r.decision });
      return { ok: true, weekKey, decision: review.decision, proposed: r.proposed, tips: r.tips, review };
    }
  };
})();
