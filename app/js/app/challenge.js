/* Lifespan — défis entre amis, sans serveur (S1). Contrat : docs/CONTRATS-GAMIFICATION-PLAN.md
   Données : prof.game.challenges = [{ v:1, id:'6 hex', kind:'habit'|'mission', cat, days:7|14|30, goal, from:'YYYY-MM-DD' }]
   (5 défis actifs au plus). Un défi se partage par un code court « LS-… » : uniquement des choix d'une liste fixe
   (type, catégorie, durée, objectif) + un identifiant aléatoire + une somme de contrôle. Aucun texte libre, aucun nom,
   aucune donnée personnelle : le décodage rejette tout ce qui n'est pas exactement un code produit par l'application.
   Progression : calculée à partir des coches existantes (prof.game.days), jamais saisie à la main.
   Le « code de résultat » (« LR-… ») donne seulement : défi + nombre de jours réussis, pour comparer entre amis. */
(function () {
  const LS = window.LS = window.LS || {}, APP = LS.app = LS.app || {};

  /* ---------- Logique pure (testée dans tests/challenge.test.mjs) ---------- */
  const own = (o, k) => o != null && typeof o === 'object' && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const plain = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
  // L'ordre de ces listes fait partie du format des codes : ne jamais les réordonner.
  const KINDS = ['habit', 'mission'];
  const CATS = ['sleep', 'nutrition', 'activity', 'alcohol', 'tobacco', 'stress', 'weight'];
  const CAT_VARS = {
    sleep: ['sleep', 'insomnia'], nutrition: ['fv', 'ssb', 'wg', 'meat'], activity: ['mvpa', 'steps', 'strength', 'sitting'],
    alcohol: ['alcohol'], tobacco: ['smoke'], stress: ['meditation', 'nature'], weight: ['weight']
  };
  const CAT_LABEL = { sleep: 'Sommeil', nutrition: 'Alimentation', activity: 'Activité physique', alcohol: 'Alcool', tobacco: 'Tabac', stress: 'Stress', weight: 'Poids' };
  const KIND_LABEL = { habit: 'Habitude', mission: 'Mission' };
  const DURATIONS = [7, 14, 30];
  const MAX_ACTIVE = 5, MAX_STORED = 20;
  const T_CHALLENGE = 0x43, T_RESULT = 0x52; // « C », « R »
  const ALPHA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // base 32 sans I, L, O, U
  const MAX_CODE_LEN = 48;

  const dk = (d) => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const noon = (d) => { const x = new Date(d); x.setHours(12, 0, 0, 0); return x; };
  const parseDay = (s) => (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) ? noon(new Date(s + 'T12:00:00')) : null);
  const dayDiff = (a, b) => Math.round((noon(b) - noon(a)) / 864e5);

  // Octets → base 32 ; base 32 → octets (bits de remplissage obligatoirement nuls, longueur exacte)
  function enc(bytes) {
    let acc = 0, bits = 0, out = '';
    bytes.forEach((b) => { acc = (acc << 8) | b; bits += 8; while (bits >= 5) { out += ALPHA[(acc >>> (bits - 5)) & 31]; bits -= 5; } acc &= (1 << bits) - 1; });
    if (bits) out += ALPHA[(acc << (5 - bits)) & 31];
    return out;
  }
  function dec(str, n) {
    if (typeof str !== 'string' || str.length !== Math.ceil((n * 8) / 5)) return null;
    let acc = 0, bits = 0; const out = [];
    for (let i = 0; i < str.length; i++) {
      const v = ALPHA.indexOf(str[i]);
      if (v < 0) return null;
      acc = (acc << 5) | v; bits += 5;
      if (bits >= 8) { out.push((acc >>> (bits - 8)) & 255); bits -= 8; }
      acc &= (1 << bits) - 1;
    }
    return acc === 0 && out.length === n ? out : null;
  }
  // Somme de contrôle sur 10 bits (FNV-1a replié) → 2 caractères
  function check(bytes) {
    let h = 2166136261;
    bytes.forEach((b) => { h ^= b; h = Math.imul(h, 16777619) >>> 0; });
    const c = (h ^ (h >>> 10) ^ (h >>> 20)) & 1023;
    return ALPHA[c >> 5] + ALPHA[c & 31];
  }
  const group = (s, n) => s.match(new RegExp('.{1,' + n + '}', 'g')).join('-');
  function pack(prefix, bytes, n) { return prefix + '-' + group(enc(bytes) + check(bytes), n); }
  // Texte saisi → { bytes } ou { error } ; jamais d'exception, aucune confiance dans l'entrée
  function unpack(code, prefix, type, n) {
    if (typeof code !== 'string' || code.length > MAX_CODE_LEN) return { error: 'format' };
    const s = code.toUpperCase().replace(/[\s-]/g, '');
    if (s.slice(0, 2) !== prefix) return { error: 'format' };
    const body = s.slice(2).replace(/O/g, '0').replace(/[IL]/g, '1');
    const dataLen = Math.ceil((n * 8) / 5);
    if (!/^[0-9A-Z]+$/.test(body) || body.length !== dataLen + 2) return { error: 'format' };
    const bytes = dec(body.slice(0, dataLen), n);
    if (!bytes || bytes[0] !== type) return { error: 'format' };
    if (check(bytes) !== body.slice(dataLen)) return { error: 'check' };
    return { bytes };
  }
  const idOf = (b) => b.map((x) => x.toString(16).padStart(2, '0')).join('');
  const ID_RE = /^[0-9a-f]{6}$/;

  function validSpec(s) {
    if (!plain(s)) return false;
    return KINDS.includes(s.kind) && CATS.includes(s.cat) && DURATIONS.includes(s.days)
      && Number.isInteger(s.goal) && s.goal >= 1 && s.goal <= s.days && typeof s.id === 'string' && ID_RE.test(s.id);
  }
  function encodeChallenge(spec) {
    if (!validSpec(spec)) return null;
    const id = [0, 2, 4].map((i) => parseInt(spec.id.slice(i, i + 2), 16));
    return pack('LS', [T_CHALLENGE, KINDS.indexOf(spec.kind), CATS.indexOf(spec.cat), DURATIONS.indexOf(spec.days), spec.goal].concat(id), 5);
  }
  function decodeChallenge(code) {
    const r = unpack(code, 'LS', T_CHALLENGE, 8);
    if (r.error) return { ok: false, error: r.error };
    const b = r.bytes;
    const spec = { kind: KINDS[b[1]], cat: CATS[b[2]], days: DURATIONS[b[3]], goal: b[4], id: idOf(b.slice(5, 8)) };
    return validSpec(spec) ? { ok: true, spec } : { ok: false, error: 'value' };
  }

  function randomId(rand) {
    const bytes = [0, 0, 0];
    try {
      const c = typeof crypto !== 'undefined' && crypto.getRandomValues ? crypto : null;
      if (c) { const a = new Uint8Array(3); c.getRandomValues(a); a.forEach((x, i) => { bytes[i] = x; }); return idOf(bytes); }
    } catch (e) { /* repli ci-dessous */ }
    const r = typeof rand === 'function' ? rand : Math.random;
    return idOf(bytes.map(() => Math.floor(r() * 256) & 255));
  }

  /* ---------- Stockage (assaini à chaque lecture : un profil importé ne peut rien casser) ---------- */
  function clean(c) {
    if (!plain(c)) return null;
    const ch = { v: 1, id: c.id, kind: c.kind, cat: c.cat, days: c.days, goal: c.goal, from: c.from };
    return validSpec(ch) && parseDay(ch.from) ? ch : null;
  }
  const rawList = (prof) => (prof && plain(prof.game) && Array.isArray(prof.game.challenges) ? prof.game.challenges : []);
  function listOf(prof) {
    const seen = {}, out = [];
    rawList(prof).forEach((c) => { const ch = clean(c); if (ch && !own(seen, ch.id)) { seen[ch.id] = 1; out.push(ch); } });
    return out.slice(0, MAX_STORED);
  }
  function progress(prof, ch, now) {
    const c = clean(ch), out = { done: 0, elapsed: 0, left: 0, days: 0, goal: 0, state: 'ended', doneDays: [] };
    if (!c) return out;
    const from = parseDay(c.from), today = noon(now || new Date());
    const elapsed = Math.max(0, Math.min(c.days, dayDiff(from, today) + 1));
    const days = prof && plain(prof.game) && plain(prof.game.days) ? prof.game.days : {};
    const vars = CAT_VARS[c.cat];
    const isMine = (k) => {
      if (typeof k !== 'string') return false;
      if (c.kind === 'habit') return k.slice(0, 3) === 'lv:' && vars.includes(k.slice(3));
      const m = /^m:[gp]:([a-z0-9_]+)$/.exec(k);
      return !!m && vars.includes(m[1]);
    };
    for (let i = 0; i < elapsed; i++) {
      const d = new Date(from); d.setDate(d.getDate() + i);
      const list = days[dk(d)];
      if (Array.isArray(list) && list.some(isMine)) { out.done++; out.doneDays.push(dk(d)); }
    }
    Object.assign(out, { elapsed, days: c.days, goal: c.goal, left: c.days - elapsed });
    out.state = out.done >= c.goal ? 'won' : elapsed >= c.days ? 'ended' : 'active';
    return out;
  }
  const activeCount = (prof, now) => listOf(prof).filter((c) => progress(prof, c, now).state === 'active').length;

  function addChallenge(prof, spec, now) {
    if (!plain(prof) || (prof.game != null && !plain(prof.game))) return { ok: false, error: 'profile' };
    const g = prof.game || (prof.game = {});
    if (!Array.isArray(g.challenges)) g.challenges = [];
    if (activeCount(prof, now) >= MAX_ACTIVE) return { ok: false, error: 'max' };
    const ch = { v: 1, id: spec.id, kind: spec.kind, cat: spec.cat, days: spec.days, goal: spec.goal, from: dk(now || new Date()) };
    g.challenges = listOf(prof);
    if (g.challenges.length >= MAX_STORED) {
      // Fait de la place en retirant le plus ancien défi terminé
      const i = g.challenges.findIndex((c) => progress(prof, c, now).state !== 'active');
      if (i < 0) return { ok: false, error: 'max' };
      g.challenges.splice(i, 1);
    }
    g.challenges.push(ch);
    return { ok: true, ch, code: encodeChallenge(ch) };
  }
  function create(prof, opts, now, rand) {
    const spec = { kind: opts && opts.kind, cat: opts && opts.cat, days: opts && Number(opts.days), goal: opts && Number(opts.goal), id: randomId(rand) };
    if (!validSpec(spec)) return { ok: false, error: 'value' };
    return addChallenge(prof, spec, now);
  }
  function join(prof, code, now) {
    const d = decodeChallenge(code);
    if (!d.ok) return d;
    if (listOf(prof).some((c) => c.id === d.spec.id)) return { ok: false, error: 'dup' };
    return addChallenge(prof, d.spec, now);
  }
  function remove(prof, id) {
    if (!prof || !plain(prof.game) || !Array.isArray(prof.game.challenges)) return false;
    const n = prof.game.challenges.length;
    prof.game.challenges = prof.game.challenges.filter((c) => !(plain(c) && c.id === id));
    return prof.game.challenges.length !== n;
  }

  /* ---------- Code de résultat et comparaison ---------- */
  function resultCode(ch, prog) {
    const c = clean(ch);
    if (!c) return null;
    const done = Math.max(0, Math.min(c.days, Math.floor(prog && Number.isFinite(prog.done) ? prog.done : 0)));
    const id = [0, 2, 4].map((i) => parseInt(c.id.slice(i, i + 2), 16));
    return pack('LR', [T_RESULT, done, DURATIONS.indexOf(c.days)].concat(id), 4);
  }
  function readResult(code) {
    const r = unpack(code, 'LR', T_RESULT, 6);
    if (r.error) return { ok: false, error: r.error };
    const b = r.bytes, days = DURATIONS[b[2]];
    if (!days || b[1] > days) return { ok: false, error: 'value' };
    return { ok: true, id: idOf(b.slice(3, 6)), done: b[1], days };
  }
  // Compare mon résultat à celui d'un ami (même défi obligatoire)
  function compare(ch, prog, code) {
    const c = clean(ch), r = readResult(code);
    if (!c) return { ok: false, error: 'value' };
    if (!r.ok) return r;
    if (r.id !== c.id || r.days !== c.days) return { ok: false, error: 'other' };
    const diff = (prog ? prog.done : 0) - r.done;
    return { ok: true, mine: prog ? prog.done : 0, theirs: r.done, days: c.days, diff, result: diff > 0 ? 'ahead' : diff < 0 ? 'behind' : 'tie' };
  }

  LS.challengeLogic = {
    KINDS, CATS, CAT_VARS, CAT_LABEL, DURATIONS, MAX_ACTIVE, ALPHA,
    encodeChallenge, decodeChallenge, validSpec, create, join, remove, listOf, progress, activeCount, resultCode, readResult, compare
  };

  /* ---------- Interface ---------- */
  if (typeof APP.on !== 'function') return;
  const esc = (s) => APP.esc(s);
  const t = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);
  const save = () => { try { APP.store.save(); } catch (e) { console.error('challenge', e); } };
  const ERR = {
    format: 'Ce code n\'est pas valide : vérifie qu\'il est complet.',
    check: 'Ce code semble corrompu : vérifie chaque caractère.',
    value: 'Ce code n\'est pas valide.',
    dup: 'Tu participes déjà à ce défi.',
    max: '5 défis actifs au maximum : termine ou supprime un défi.',
    other: 'Ce code de résultat vient d\'un autre défi.',
    profile: 'Action impossible pour le moment.'
  };
  const STATE = { active: 'En cours', won: 'Gagné !', ended: 'Terminé' };
  const opt = (v, label, sel) => `<option value="${esc(v)}"${sel ? ' selected' : ''}>${esc(label)}</option>`;

  function copyText(text, input) {
    const fallback = () => { try { input.focus(); input.select(); return document.execCommand('copy'); } catch (e) { return false; } };
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(() => true, () => fallback());
    return Promise.resolve(fallback());
  }

  function challengesPanel(el, prof) {
    prof = prof || (APP.active && APP.active());
    if (!el || !prof) return;
    const now = new Date(), list = listOf(prof), state = el._chState || (el._chState = { open: false, show: null, msg: '', ok: true });
    const items = list.map((ch) => {
      const pr = progress(prof, ch, now), pct = Math.max(0, Math.min(100, Math.round((pr.done / ch.goal) * 100)));
      const shown = state.show && state.show.id === ch.id ? state.show : null;
      let out = '';
      if (shown) {
        const val = shown.kind === 'code' ? encodeChallenge(ch) : resultCode(ch, pr);
        out = `<div class="ch-out"><label class="small" for="ch-code-${esc(ch.id)}">${shown.kind === 'code' ? 'Code du défi à partager' : 'Mon code de résultat'}</label>
          <input class="ch-code" id="ch-code-${esc(ch.id)}" type="text" readonly value="${esc(val)}" data-notr autocomplete="off" spellcheck="false">
          <div class="ch-acts"><button type="button" class="btn sm" data-ch-copy="${esc(ch.id)}">Copier</button>${navigator.share ? `<button type="button" class="btn sm" data-ch-share="${esc(ch.id)}">Partager</button>` : ''}</div>
          ${shown.kind === 'result' ? `<label class="small" for="ch-cmp-${esc(ch.id)}">Comparer avec le code d'un ami</label>
          <div class="ch-row"><input class="ch-in" id="ch-cmp-${esc(ch.id)}" type="text" maxlength="48" autocomplete="off" spellcheck="false" placeholder="LR-…" data-notr><button type="button" class="btn sm primary" data-ch-cmp="${esc(ch.id)}">Comparer</button></div>
          <p class="small" role="status" aria-live="polite" data-ch-cmpout>${shown.cmp || ''}</p>` : ''}</div>`;
      }
      return `<li class="ch-item" data-ch="${esc(ch.id)}">
        <div class="ch-head"><b>${esc(t(CAT_LABEL[ch.cat]))}</b><span class="ch-tag">${esc(t(KIND_LABEL[ch.kind]))}</span><span class="ch-state ch-${esc(pr.state)}">${esc(t(STATE[pr.state]))}</span></div>
        <p class="small muted"><span>Objectif :</span> <span data-notr>${ch.goal} / ${ch.days}</span> <span>jours</span></p>
        <div class="ch-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${ch.goal}" aria-valuenow="${Math.min(pr.done, ch.goal)}" aria-label="Progression du défi"><i style="width:${pct}%"></i></div>
        <p class="small"><span data-notr>${pr.done}</span> <span>jours réussis</span> · <span data-notr>${pr.left}</span> <span>jours restants</span></p>
        <div class="ch-acts"><button type="button" class="btn sm" data-ch-code="${esc(ch.id)}">Code du défi</button><button type="button" class="btn sm" data-ch-res="${esc(ch.id)}">Mon résultat</button><button type="button" class="btn sm ghost" data-ch-del="${esc(ch.id)}">Supprimer</button></div>
        ${out}</li>`;
    }).join('');
    el.innerHTML = `<section class="card ch-card" aria-labelledby="ch-title">
      <h2 class="ch-title" id="ch-title">Défis entre amis</h2>
      <p class="small muted">Lance un défi et partage son code à tes amis. Rien n'est envoyé sur Internet : le code ne contient aucune donnée personnelle, et chacun suit sa propre progression.</p>
      ${list.length ? `<ul class="ch-list">${items}</ul>` : '<p class="small muted">Aucun défi pour le moment.</p>'}
      <div class="ch-acts"><button type="button" class="btn primary" data-ch-new aria-expanded="${state.open ? 'true' : 'false'}">Créer un défi</button></div>
      ${state.open ? `<form class="ch-form" data-ch-form>
        <label>Type<select name="kind">${KINDS.map((k) => opt(k, t(KIND_LABEL[k]))).join('')}</select></label>
        <label>Domaine<select name="cat">${CATS.map((c) => opt(c, t(CAT_LABEL[c]))).join('')}</select></label>
        <label>Durée<select name="days">${DURATIONS.map((d) => opt(d, d + ' ' + t('jours'), d === 7)).join('')}</select></label>
        <label>Objectif (jours réussis)<input name="goal" type="number" inputmode="numeric" min="1" max="7" value="5" required></label>
        <button type="submit" class="btn primary">Créer et obtenir le code</button></form>` : ''}
      <form class="ch-join" data-ch-join>
        <label for="ch-join-in">Rejoindre avec un code</label>
        <div class="ch-row"><input class="ch-in" id="ch-join-in" name="code" type="text" maxlength="48" autocomplete="off" spellcheck="false" placeholder="LS-…" data-notr><button type="submit" class="btn">Rejoindre</button></div>
      </form>
      <p class="small ch-msg${state.ok ? '' : ' bad'}" role="status" aria-live="polite" data-ch-msg>${esc(t(state.msg))}</p>
    </section>`;
    if (LS.i18n && LS.i18n.translate) LS.i18n.translate(el);

    const redraw = () => challengesPanel(el, prof);
    const say = (msg, ok) => { state.msg = msg || ''; state.ok = ok !== false; };
    const find = (id) => list.find((c) => c.id === id);
    const on = (sel, ev, fn) => el.querySelectorAll(sel).forEach((n) => n.addEventListener(ev, fn));
    on('[data-ch-new]', 'click', () => { state.open = !state.open; redraw(); });
    const form = el.querySelector('[data-ch-form]');
    if (form) {
      const days = form.elements.days, goal = form.elements.goal;
      const sync = () => { const d = Number(days.value); goal.max = String(d); goal.value = String(Math.min(Number(goal.value) || 1, d)); };
      days.addEventListener('change', () => { goal.value = String(Math.round(Number(days.value) * 0.7)); sync(); });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const r = create(prof, { kind: form.elements.kind.value, cat: form.elements.cat.value, days: days.value, goal: goal.value }, new Date());
        if (!r.ok) { say(ERR[r.error] || ERR.value, false); redraw(); return; }
        save(); state.open = false; state.show = { id: r.ch.id, kind: 'code' }; say('Défi créé. Partage le code ci-dessous à tes amis.');
        if (APP.emit) APP.emit('challenge', { prof, id: r.ch.id });
        redraw();
      });
    }
    const joinF = el.querySelector('[data-ch-join]');
    joinF.addEventListener('submit', (e) => {
      e.preventDefault();
      const r = join(prof, joinF.elements.code.value, new Date());
      if (!r.ok) { say(ERR[r.error] || ERR.value, false); redraw(); return; }
      save(); state.show = null; say('Défi rejoint. À toi de jouer !');
      if (APP.emit) APP.emit('challenge', { prof, id: r.ch.id });
      redraw();
    });
    on('[data-ch-code]', 'click', (e) => { const id = e.currentTarget.dataset.chCode; state.show = state.show && state.show.id === id && state.show.kind === 'code' ? null : { id, kind: 'code' }; redraw(); });
    on('[data-ch-res]', 'click', (e) => { const id = e.currentTarget.dataset.chRes; state.show = state.show && state.show.id === id && state.show.kind === 'result' ? null : { id, kind: 'result' }; redraw(); });
    on('[data-ch-del]', 'click', (e) => { if (remove(prof, e.currentTarget.dataset.chDel)) { save(); state.show = null; say('Défi supprimé.'); redraw(); } });
    on('[data-ch-copy]', 'click', (e) => {
      const box = e.currentTarget.closest('.ch-out'), input = box && box.querySelector('.ch-code');
      if (input) copyText(input.value, input).then((ok) => { const m = el.querySelector('[data-ch-msg]'); if (m) { m.textContent = t(ok ? 'Code copié.' : 'Copie impossible : sélectionne le code à la main.'); } });
    });
    on('[data-ch-share]', 'click', (e) => {
      const box = e.currentTarget.closest('.ch-out'), input = box && box.querySelector('.ch-code');
      if (input && navigator.share) navigator.share({ text: input.value }).catch(() => {});
    });
    on('[data-ch-cmp]', 'click', (e) => {
      const ch = find(e.currentTarget.dataset.chCmp), box = e.currentTarget.closest('.ch-out');
      if (!ch || !box) return;
      const r = compare(ch, progress(prof, ch, new Date()), box.querySelector('.ch-in').value);
      const out = box.querySelector('[data-ch-cmpout]');
      let html;
      if (!r.ok) html = esc(t(ERR[r.error] || ERR.value));
      else {
        const head = r.result === 'tie' ? 'Égalité parfaite !' : r.result === 'ahead' ? 'Tu es en avance.' : 'Ton ami a de l\'avance : accroche-toi !';
        html = `<span>${esc(t(head))}</span> <span>Toi :</span> <span data-notr>${r.mine} / ${r.days}</span> · <span>Ton ami :</span> <span data-notr>${r.theirs} / ${r.days}</span>`;
      }
      if (state.show) state.show.cmp = html;
      if (out) { out.innerHTML = html; if (LS.i18n && LS.i18n.translate) LS.i18n.translate(out); }
    });
  }

  Object.assign(APP, { challengesPanel });
})();
