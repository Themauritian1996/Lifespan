/* Lifespan — interface de l'IA facultative (APP.aiPanel, emplacement ai-coach). Voir docs/CONTRATS-PROFIL-OBJECTIFS-IA.md.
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
  const refreshCoach = () => { const prof = APP.active && APP.active(); document.querySelectorAll('[data-slot="ai-coach"]').forEach((el) => renderCoach(el, prof)); };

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
          <li>Chaque demande est facturée par le fournisseur choisi, directement sur ton compte chez lui. Lifespan ne reçoit rien et n'envoie rien sans ton clic.</li>
          <li>Données envoyées : âge arrondi, sexe, pays, valeurs et unités, variables retirées, leviers principaux, objectifs, missions de l'app et de l'IA, réussite de la semaine. Tes missions perso : seulement leur nombre et leur réussite. Jamais ton nom, ton e-mail ni ton identifiant.</li>
          <li>Les réponses sont générées automatiquement et peuvent se tromper : ce n'est pas un avis médical.</li>
        </ul>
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
        ${AI.hasConsent(s, p) ? `<div class="ai-row"><p class="xs muted ai-grow">Tu as accepté l'envoi des données à ce fournisseur.</p><button type="button" class="btn sm ghost" data-ai-revoke>Retirer mon consentement</button></div>` : ''}` : ''}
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
        if (t.hasAttribute('data-ai-revoke')) { AI.setConsent(s.provider, false); msg = 'Consentement retiré : il sera redemandé avant le prochain envoi.'; msgBad = false; await refresh(); return; }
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

  /* ---------- Carte « Coach » (Maintenant) ---------- */
  const ACTIONS = [
    ['today', 'Suggestions du jour'], ['missions', 'Propose-moi des missions'], ['explain', 'Explique mes résultats'],
    ['plan', 'Plan sur 4 semaines'], ['week', 'Bilan de la semaine']
  ];
  const TITLES = { today: 'Suggestions du jour', missions: 'Missions proposées', explain: 'Tes résultats expliqués', plan: 'Plan sur 4 semaines', week: 'Bilan de la semaine', sources: 'Réponse sur les sources' };
  const flight = AI.gate(); // une seule demande en cours, tous profils confondus
  const states = {}; // par profil : { view, kind, question, data, res, code, ctrl, added }
  const stOf = (prof) => (states[prof.id] = states[prof.id] || { view: null });

  function dataFor(prof) {
    let ev = null, lev = null;
    try { const c = APP.ctxFor(prof); ev = c.ev; lev = c.lev; } catch (e) { /* données partielles */ }
    const ms = APP.missions;
    const days = (prof.game && prof.game.days) || {};
    const week = ms ? AI.weekStats((d) => ms.today(prof, d), (k) => days[k] || [], new Date()) : { planned: 0, done: 0 };
    return AI.buildData({ prof, ev, lev, missions: ms ? ms.list(prof) : [], week });
  }
  const preHtml = (st) => `<pre class="ai-pre" data-notr tabindex="0" aria-label="Données envoyées">${esc(JSON.stringify(st.data, null, 2))}</pre>${st.kind === 'sources' && st.question ? `<p class="xs muted"><span>Question envoyée, avec une liste de références de l'app :</span></p><pre class="ai-pre" data-notr>${esc(st.question)}</pre>` : ''}`;
  const DISCLAIMER = '<p class="xs muted ai-disc">Réponse générée par une IA, à vérifier : ce n\'est pas un avis médical. Pour toute question de santé, parle à un professionnel.</p>';
  function blocksHtml(text) {
    return AI.blocks(text).map((b) => b.type === 'p' ? `<p>${esc(b.text)}</p>` : `<${b.type}>${b.items.map((i) => `<li>${esc(i)}</li>`).join('')}</${b.type}>`).join('');
  }
  function daysText(days) {
    if (days.length === 7) return lang() === 'en' ? 'Every day' : 'Chaque jour'; // carte marquée data-notr : texte déjà dans la bonne langue
    const L = lang() === 'en' ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'];
    return days.map((d) => L[d]).join(' · ');
  }
  function outHtml(st, s) {
    const prov = esc(P[s.provider].label);
    if (st.view === 'consent' || st.view === 'preview') {
      return `<div class="ai-box"><h3 class="ai-h3" tabindex="-1" data-ai-focus>${st.view === 'consent' ? 'Avant l\'envoi' : 'Données envoyées'}</h3>
        <p class="small"><span>Voici exactement les données envoyées à</span> <span>${prov}</span><span>, avec les instructions de l’application. Le fournisseur facture la demande sur ton compte. Ni nom, ni e-mail, ni identifiant.</span></p>
        ${preHtml(st)}
        <div class="ai-acts">${st.view === 'consent' ? '<button type="button" class="btn sm primary" data-ai-consent>J\'accepte et j\'envoie</button><button type="button" class="btn sm" data-ai-close>Annuler</button>' : '<button type="button" class="btn sm" data-ai-close>Fermer</button>'}</div></div>`;
    }
    if (st.view === 'loading') return `<div class="ai-box ai-loading"><span class="ai-dot" aria-hidden="true"></span><span class="small">Le coach réfléchit…</span><button type="button" class="btn sm" data-ai-abort>Annuler</button></div>`;
    if (st.view === 'error') return `<div class="ai-box ai-err" role="alert"><p class="small">${esc(AI.errorText(st.code))}</p><div class="ai-acts">${st.code === 'nokey' || st.code === 'key' || st.code === 'model' ? '<button type="button" class="btn sm" data-open="profiles" data-tab="ia">Ouvrir Réglages → IA</button>' : st.code === 'aborted' ? '' : '<button type="button" class="btn sm" data-ai-retry>Réessayer</button>'}<button type="button" class="btn sm ghost" data-ai-close>Fermer</button></div></div>`;
    if (st.view === 'result') {
      const head = `<div class="ai-row"><h3 class="ai-h3 ai-grow" tabindex="-1" data-ai-focus>${esc(TITLES[st.kind])}</h3><button type="button" class="btn sm ghost" data-ai-close>Fermer</button></div>`;
      if (st.kind === 'missions') {
        return `<div class="ai-box">${head}<ul class="ai-ms">${st.res.missions.map((m, i) => `<li class="ai-mcard"><div class="ai-mtxt" data-notr><b>${esc(m.title)}</b><span class="xs muted">${m.amount != null ? esc(String(m.amount) + (m.unit ? ' ' + m.unit : '')) + ' · ' : ''}${esc(daysText(m.days))} · +${m.xp} XP</span></div>
          <button type="button" class="btn sm ${st.added[i] ? '' : 'primary'}" data-ai-add="${i}" ${st.added[i] ? 'disabled' : ''} aria-label="${esc((st.added[i] ? 'Ajoutée : ' : 'Ajouter : ') + m.title)}">${st.added[i] ? 'Ajoutée' : 'Ajouter'}</button></li>`).join('')}</ul>${DISCLAIMER}</div>`;
      }
      return `<div class="ai-box">${head}<div class="ai-text" data-notr>${blocksHtml(st.res.text)}</div>${st.res.truncated ? '<p class="xs muted">Réponse coupée (trop longue).</p>' : ''}${DISCLAIMER}</div>`;
    }
    return '';
  }
  function renderCoach(el, prof) {
    if (!el) return;
    const s = AI.load();
    if (!s.on || !prof) { el.innerHTML = ''; return; }
    const st = stOf(prof), busy = st.view === 'loading', hasKey = !!s.keys[s.provider];
    el.innerHTML = `<section class="tile ai-coach" aria-labelledby="ai-coach-h">
      <div class="ai-row"><h2 class="ai-title ai-grow" id="ai-coach-h">Coach IA</h2><span class="chip">${esc(modelShort(s.provider, s.models[s.provider]))}</span></div>
      <p class="xs muted">Avec ta clé, facturé par le fournisseur. Rien n'est envoyé sans ton clic. Pas un avis médical.</p>
      ${hasKey ? '' : '<div class="ai-row"><p class="small ai-grow">Ajoute ta clé pour utiliser le coach.</p><button type="button" class="btn sm" data-open="profiles" data-tab="ia">Réglages → IA</button></div>'}
      <div class="ai-btns" role="group" aria-label="Demandes au coach">${ACTIONS.map(([k, l]) => `<button type="button" class="btn sm" data-ai-kind="${k}" ${busy || !hasKey ? 'disabled' : ''}>${esc(l)}</button>`).join('')}</div>
      <form class="ai-ask" data-ai-ask novalidate><label for="ai-q" class="xs muted">Une question sur les sources scientifiques de l'app</label>
        <div class="ai-keyrow"><input id="ai-q" type="text" maxlength="${AI.MAX_QUESTION}" autocomplete="off" placeholder="Ex. : d'où vient l'effet du sommeil ?" ${busy || !hasKey ? 'disabled' : ''} value="${esc(st.question || '')}">
        <button type="submit" class="btn sm" ${busy || !hasKey ? 'disabled' : ''}>Demander</button></div></form>
      <div><button type="button" class="btn sm ghost" data-ai-preview ${busy ? 'disabled' : ''}>Voir les données envoyées</button></div>
      <div class="ai-out" data-ai-out aria-live="polite">${outHtml(st, s)}</div>
    </section>`;
    if (!el._aiBound) {
      el._aiBound = true;
      el.addEventListener('click', (e) => onCoachClick(e, el));
      el.addEventListener('submit', (e) => {
        if (!e.target.matches('[data-ai-ask]')) return;
        e.preventDefault();
        const prof2 = APP.active(), q = (el.querySelector('#ai-q') || {}).value || '';
        if (!prof2) return;
        const st2 = stOf(prof2); st2.question = q.trim().slice(0, AI.MAX_QUESTION);
        if (!st2.question) { const i = el.querySelector('#ai-q'); if (i) i.focus(); return; }
        start(el, prof2, 'sources');
      });
    }
  }
  const focusOut = (el, sel) => { const f = el.querySelector(sel || '[data-ai-focus]'); if (f) f.focus(); };
  function redraw(el, prof, sel) {
    const target = el && el.isConnected ? el : document.querySelector('[data-slot="ai-coach"]');
    if (target) { renderCoach(target, prof); if (sel !== false) focusOut(target, sel); }
  }
  function start(el, prof, kind) {
    if (flight.busy()) return; // une demande est déjà en cours : on ignore
    const st = stOf(prof), s = AI.load();
    st.kind = kind; st.data = dataFor(prof);
    if (!AI.hasConsent(s, s.provider)) { st.view = 'consent'; st.consentFor = s.provider; redraw(el, prof); return; }
    send(el, prof);
  }
  async function send(el, prof) {
    const tok = flight.enter();
    if (!tok) return; // double clic : une seule demande, une seule facturation
    const st = stOf(prof), s = AI.load(), provider = s.provider;
    // Accord donné pour ce fournisseur-ci, sinon nouvel aperçu
    if (!AI.hasConsent(s, provider)) { flight.leave(tok); st.view = 'consent'; st.consentFor = provider; redraw(el, prof); return; }
    st.ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    st.view = 'loading'; redraw(el, prof, '[data-ai-abort]'); // boutons désactivés avant le premier await
    const ctrl = st.ctrl;
    try {
      const { key } = await readKey(s, provider);
      if (st.ctrl !== ctrl || st.view !== 'loading') return; // annulé pendant la lecture de la clé
      if (!key) { st.ctrl = null; st.view = 'error'; st.code = 'nokey'; redraw(el, prof, '[data-open]'); return; }
      const r = await AI.ask({ provider, model: s.models[provider], key, kind: st.kind, data: st.data, lang: lang(), question: st.question, signal: ctrl && ctrl.signal });
      if (st.ctrl !== ctrl || st.view !== 'loading') return; // fermé ou annulé entre-temps
      st.ctrl = null;
      if (r.ok) { st.view = 'result'; st.res = r; st.added = {}; }
      else { st.view = 'error'; st.code = r.code; }
      redraw(el, prof);
    } finally { flight.leave(tok); }
  }
  function onCoachClick(e, el) {
    const t = e.target.closest('button');
    const prof = APP.active && APP.active();
    if (!t || !prof || t.disabled || t.hasAttribute('data-open')) return;
    const st = stOf(prof);
    if (t.dataset.aiKind) { start(el, prof, t.dataset.aiKind); return; }
    if (t.hasAttribute('data-ai-preview')) { st.kind = null; st.data = dataFor(prof); st.view = 'preview'; redraw(el, prof); return; }
    if (t.hasAttribute('data-ai-consent')) {
      const s = AI.load();
      if (st.consentFor !== s.provider) { start(el, prof, st.kind); return; } // fournisseur changé depuis l'aperçu : nouvel aperçu
      AI.setConsent(s.provider, true); send(el, prof); return;
    }
    if (t.hasAttribute('data-ai-close')) { st.view = null; redraw(el, prof, '[data-ai-kind]'); return; }
    if (t.hasAttribute('data-ai-abort')) { if (st.ctrl) st.ctrl.abort(); st.ctrl = null; flight.leave(); st.view = 'error'; st.code = 'aborted'; redraw(el, prof, '[data-ai-kind]'); return; }
    if (t.hasAttribute('data-ai-retry')) { if (st.kind) start(el, prof, st.kind); return; }
    if (t.dataset.aiAdd != null && st.res && st.res.missions) {
      const i = Number(t.dataset.aiAdd), m = st.res.missions[i];
      if (!m || st.added[i] || !APP.missions) return;
      const r = APP.missions.add(prof, { title: m.title, amount: m.amount, unit: m.unit, days: m.days.slice(), xp: m.xp, from: 'ai' });
      if (r) { st.added[i] = true; APP.toast('Mission ajoutée à tes objectifs du jour'); }
      else APP.toast('Impossible d\'ajouter cette mission (liste pleine ou mission invalide).');
      redraw(el, prof, '[data-ai-add]:not([disabled]), [data-ai-focus]');
    }
  }
  APP.slot('ai-coach', (el, prof) => renderCoach(el, prof));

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
  async function planCall(kind, data, extra) {
    const s0 = AI.load();
    if (!s0.on) return fail('off');
    const tok = flight.enter();
    if (!tok) return fail('inflight'); // une seule demande, une seule facturation
    try {
      const s = AI.load(), provider = s.provider;
      if (!s.keys[provider]) return fail('nokey');
      if (!AI.hasConsent(s, provider)) {
        if (!(await consentDialog(provider, data))) return fail('declined');
        AI.setConsent(provider, true);
      }
      const { key } = await readKey(s, provider);
      if (!key) return fail('nokey');
      const r = await AI.ask(Object.assign({ provider, model: s.models[provider], key, kind, data, lang: lang() }, extra));
      return r.ok ? r : fail(r.code);
    } finally { flight.leave(tok); }
  }
  // Objectifs façonnés (ai-goals.js) : même consentement, même verrou
  APP.aiCall = planCall;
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
  // Les réponses sont gardées par identifiant de profil : un autre profil ne voit jamais la réponse du précédent.
})();
