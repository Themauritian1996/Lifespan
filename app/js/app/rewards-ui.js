/* Lifespan — écrans des récompenses (G2). Contrat : docs/CONTRATS-GAMIFICATION-PLAN.md
   Consomme APP.rewards / LS.Rewards (G1). Expose APP.openShop(), APP.openCompanion(), APP.openBoss()
   et LS.RewardsUI (helpers purs testables sous Node). */
(function (root) {
  const LS = (root.LS = root.LS || {});

  /* ---------- Constantes & helpers purs (testables sans DOM) ---------- */
  const SHOP_TABS = Object.freeze([
    { id: 'outfit', label: 'Tenues' },
    { id: 'deco', label: 'Décors' },
    { id: 'companion', label: 'Compagnons' },
    { id: 'freeze', label: 'Gels' },
    { id: 'skin', label: 'Apparences' }
  ]);
  const UNIVERSE_LABELS = Object.freeze({
    classic: 'Classique',
    tower: 'Tour',
    trail: 'Piste',
    space: 'Espace',
    garden: 'Jardin'
  });
  const MOOD_LABELS = Object.freeze({
    radiant: 'Rayonnant',
    happy: 'En forme',
    awake: 'Éveillé',
    sleepy: 'Endormi'
  });

  function cleanCompanionName(raw) {
    if (typeof raw !== 'string') return '';
    return raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 24).trim();
  }

  function shopItemsFor(shop, kind, universe) {
    if (!Array.isArray(shop)) return [];
    const list = shop.filter((it) => it && it.kind === kind);
    return list.slice().sort((a, b) => {
      const aMatch = a.universe == null || a.universe === universe ? 0 : 1;
      const bMatch = b.universe == null || b.universe === universe ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      const aUni = a.universe === universe ? 0 : 1;
      const bUni = b.universe === universe ? 0 : 1;
      if (aUni !== bUni) return aUni - bUni;
      if (a.minRank !== b.minRank) return a.minRank - b.minRank;
      return a.price - b.price;
    });
  }

  function recentFrozenDay(frozenDays, todayStr) {
    if (!frozenDays || typeof frozenDays !== 'object' || typeof todayStr !== 'string') return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(todayStr)) return null;
    const base = new Date(todayStr + 'T12:00:00');
    for (let i = 1; i <= 2; i++) {
      const d = new Date(base);
      d.setDate(d.getDate() - i);
      const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (Object.prototype.hasOwnProperty.call(frozenDays, k) && frozenDays[k]) return k;
    }
    return null;
  }

  function bossRewardSummary(boss) {
    if (boss && boss.won && boss.reward) {
      const r = boss.reward;
      return {
        won: true,
        coins: r.coins || 0,
        xp: r.xp || 0,
        freeze: r.freeze || 0
      };
    }
    return {
      won: false,
      coinsMin: 75,
      coinsMax: 100,
      xp: (LS.Rewards && LS.Rewards.BOSS_BASE_XP) || 60,
      freeze: 1
    };
  }

  /* ---------- Illustrations SVG originales ---------- */
  const COIN_SVG = '<svg class="rw-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 9.5c0-1 1.1-1.7 2.5-1.7s2.5.7 2.5 1.7-1.1 1.6-2.5 2-2.5 1-2.5 2.1 1.1 1.7 2.5 1.7 2.5-.7 2.5-1.7"/></svg>';
  const FREEZE_SVG = '<svg class="rw-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5M5 10l2.5 1-1 2.5M19 10l-2.5 1 1 2.5"/></svg>';
  const SHOP_SVG = '<svg class="rw-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9l1.5-5h13L20 9"/><path d="M4 9h16v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-4 0V9z"/><path d="M6 13v7h12v-7"/></svg>';
  const SPARK_SVG = '<svg class="rw-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.2 6.2L20.5 11l-6.3 1.8L12 19l-2.2-6.2L3.5 11l6.3-1.8z"/></svg>';

  function chestSvg(mode) {
    const lid = mode === 'opened'
      ? '<path d="M7 22l4-10h42l4 10" fill="var(--warn-soft)" stroke="var(--warn)" stroke-width="2.2" stroke-linejoin="round"/><path d="M12 22h40" stroke="var(--warn)" stroke-width="2"/><circle cx="32" cy="14" r="4" fill="var(--good)"/>'
      : '<path d="M9 26c0-7 6-12 23-12s23 5 23 12z" fill="var(--surface-3)" stroke="var(--warn)" stroke-width="2.2" stroke-linejoin="round"/>';
    const glow = mode === 'ready'
      ? '<circle cx="32" cy="30" r="24" fill="var(--warn-soft)"/><path d="M32 4v6M12 10l4 4M52 10l-4 4" stroke="var(--warn)" stroke-width="2" stroke-linecap="round"/>'
      : '';
    const clasp = mode === 'opened'
      ? ''
      : '<rect x="27" y="25" width="10" height="10" rx="2.5" fill="var(--warn)"/><circle cx="32" cy="30" r="1.8" fill="var(--bg)"/>';
    return `<svg class="rw-chest-svg" viewBox="0 0 64 56" aria-hidden="true">${glow}<rect x="10" y="26" width="44" height="24" rx="5" fill="var(--surface-2)" stroke="var(--warn)" stroke-width="2.2"/>${lid}<path d="M10 31h44" stroke="var(--warn)" stroke-width="1.8" opacity="0.6"/>${clasp}</svg>`;
  }

  function companionSvg(comp) {
    const sp = (comp && comp.species) || 'owl';
    const st = Math.max(1, Math.min(5, (comp && comp.stage) || 1));
    const mood = (comp && comp.mood) || 'awake';
    const aura = st >= 3 ? `<circle cx="32" cy="34" r="${22 + st}" fill="var(--accent-soft)" opacity="${0.35 + st * 0.08}"/>` : '';
    const crown = st >= 5
      ? '<path d="M22 14l4 5 6-7 6 7 4-5-2 9H24z" fill="var(--warn)"/>'
      : st >= 4
        ? '<path d="M32 7l2.2 5 5.3.6-4 3.4 1.2 5.2-4.7-2.8-4.7 2.8 1.2-5.2-4-3.4 5.3-.6z" fill="var(--warn)"/>'
        : '';
    const eyes = mood === 'sleepy'
      ? '<path d="M23 32q3 2 6 0M35 32q3 2 6 0" stroke="var(--text)" stroke-width="2.2" fill="none" stroke-linecap="round"/>'
      : mood === 'radiant'
        ? '<path d="M23 33q3-4 6 0M35 33q3-4 6 0" stroke="var(--text)" stroke-width="2.2" fill="none" stroke-linecap="round"/>'
        : '<circle cx="26" cy="32" r="2.6" fill="var(--text)"/><circle cx="38" cy="32" r="2.6" fill="var(--text)"/>';
    let body = '';
    if (sp === 'dragon') {
      body = '<path d="M16 42c0-12 7-22 16-22s16 10 16 22c0 6-6 10-16 10s-16-4-16-10z" fill="var(--surface-3)" stroke="var(--accent)" stroke-width="2.2"/><path d="M20 22l-5-7 9 3M44 22l5-7-9 3" fill="var(--accent)"/><path d="M27 42q5 4 10 0" stroke="var(--warn)" stroke-width="2" fill="none" stroke-linecap="round"/>';
    } else if (sp === 'fox') {
      body = '<path d="M16 40c0-11 7-18 16-18s16 7 16 18c0 7-7 12-16 12s-16-5-16-12z" fill="var(--surface-3)" stroke="var(--warn)" stroke-width="2.2"/><path d="M18 27l-3-12 11 7M46 27l3-12-11 7" fill="var(--warn)"/><path d="M29 39l3 3 3-3" fill="var(--accent)"/>';
    } else if (sp === 'bot') {
      body = '<rect x="16" y="22" width="32" height="26" rx="10" fill="var(--surface-3)" stroke="var(--accent)" stroke-width="2.2"/><path d="M32 22v-6" stroke="var(--accent)" stroke-width="2.2"/><circle cx="32" cy="14" r="3" fill="var(--good)"/><rect x="22" y="38" width="20" height="4" rx="2" fill="var(--good)" opacity="0.75"/>';
    } else if (sp === 'sprout') {
      body = '<ellipse cx="32" cy="38" rx="17" ry="14" fill="var(--surface-3)" stroke="var(--good)" stroke-width="2.2"/><path d="M32 24c0-7 7-10 11-9-1 5-4 9-11 9z" fill="var(--good)"/><path d="M32 24c0-6-6-9-10-8 1 4 4 8 10 8z" fill="var(--good)" opacity="0.75"/>';
    } else {
      body = '<ellipse cx="32" cy="36" rx="16" ry="17" fill="var(--surface-3)" stroke="var(--accent)" stroke-width="2.2"/><path d="M19 24l-2-6 7 3M45 24l2-6-7 3" fill="var(--accent)"/><path d="M29 37l3 4 3-4z" fill="var(--warn)"/>';
    }
    return `<svg class="rw-comp-svg" viewBox="0 0 64 64" aria-hidden="true">${aura}${crown}${body}${eyes}</svg>`;
  }

  function bossSvg(boss) {
    const won = !!(boss && boss.won);
    const pct = boss && typeof boss.pct === 'number' ? boss.pct : 100;
    const opacity = won ? 0.45 : Math.max(0.55, 0.5 + (pct / 200));
    const badge = won
      ? '<circle cx="32" cy="32" r="18" fill="var(--good-soft)" stroke="var(--good)" stroke-width="2.4"/><path d="M24 32l5.5 5.5L41 26" fill="none" stroke="var(--good)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
      : `<g opacity="${opacity.toFixed(2)}"><path d="M16 48c0-16 6-28 16-28s16 12 16 28l-6-4-5 5-5-5-5 5-5-5z" fill="var(--surface-3)" stroke="var(--bad)" stroke-width="2.2" stroke-linejoin="round"/><path d="M20 22l-5-9 10 5M44 22l5-9-10 5" fill="var(--bad)"/><circle cx="26" cy="32" r="2.6" fill="var(--bad)"/><circle cx="38" cy="32" r="2.6" fill="var(--bad)"/><path d="M26 40h12" stroke="var(--bad)" stroke-width="2.2" stroke-linecap="round"/></g>`;
    return `<svg class="rw-boss-svg" viewBox="0 0 64 64" aria-hidden="true">${badge}</svg>`;
  }

  function itemArtSvg(item) {
    const kind = (item && item.kind) || 'outfit';
    const uni = (item && item.universe) || 'all';
    const tone = uni === 'tower' ? 'var(--warn)' : uni === 'garden' ? 'var(--good)' : uni === 'space' ? 'var(--accent)' : uni === 'trail' ? 'var(--warn)' : 'var(--accent)';
    if (kind === 'freeze') {
      return `<svg class="rw-art-svg" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="22" fill="var(--surface-3)" stroke="var(--accent)" stroke-width="2"/><path d="M32 14v36M16.4 23l31.2 18M47.6 23L16.4 41M27 18l5 5 5-5M27 46l5-5 5 5" stroke="var(--accent)" stroke-width="2.4" stroke-linecap="round"/></svg>`;
    }
    if (kind === 'deco') {
      return `<svg class="rw-art-svg" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="22" fill="var(--surface-3)" stroke="${tone}" stroke-width="2"/><path d="M22 46h20M26 46v-8h12v8M20 38l12-22 12 22z" fill="none" stroke="${tone}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="32" cy="30" r="3" fill="${tone}"/></svg>`;
    }
    if (kind === 'companion') {
      const spMap = { classic: 'owl', tower: 'dragon', trail: 'fox', space: 'bot', garden: 'sprout' };
      return companionSvg({ species: spMap[uni] || 'owl', stage: 3, mood: 'happy' });
    }
    if (kind === 'skin') {
      return `<svg class="rw-art-svg" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="22" fill="var(--accent-soft)" stroke="${tone}" stroke-width="2" stroke-dasharray="4 3"/><path d="M32 14l4.5 12.5L49 31l-12.5 4.5L32 48l-4.5-12.5L15 31l12.5-4.5z" fill="${tone}"/></svg>`;
    }
    return `<svg class="rw-art-svg" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="22" fill="var(--surface-3)" stroke="${tone}" stroke-width="2"/><path d="M24 19l8 5 8-5 8 7-5 7-3-3v17H24V30l-3 3-5-7z" fill="none" stroke="${tone}" stroke-width="2.4" stroke-linejoin="round"/></svg>`;
  }

  LS.RewardsUI = {
    SHOP_TABS,
    UNIVERSE_LABELS,
    MOOD_LABELS,
    cleanCompanionName,
    shopItemsFor,
    recentFrozenDay,
    bossRewardSummary,
    chestSvg,
    companionSvg,
    bossSvg,
    itemArtSvg
  };

  /* ---------- Partie navigateur ---------- */
  if (typeof document === 'undefined' || !LS.app) return;
  const APP = LS.app;
  const esc = (s) => (APP.esc ? APP.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const tr = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);
  const reduced = () => { try { return !!(APP.reducedMotion && APP.reducedMotion()); } catch (e) { return false; } };
  const rankLabel = (r) => {
    try { return APP.rankName ? APP.rankName(r) : 'Rang ' + (r + 1); } catch (e) { return 'Rang ' + (r + 1); }
  };

  let activeSheet = null;
  let shopTab = 'outfit';
  let confirmItemId = null;
  let lastChestReward = null; // { day, reward }
  let freezeNoticeDays = [];
  let dismissedFreezeKey = null;
  let bossOverlay = null;
  let bossOverlayTimer = 0;

  function sheetIsOpen() {
    return !!document.getElementById('sheet');
  }

  function fireBurst(el, count) {
    if (reduced() || !LS.FX || !LS.FX.burst) return;
    let x = window.innerWidth / 2, y = window.innerHeight / 2;
    if (el && el.getBoundingClientRect) {
      const r = el.getBoundingClientRect();
      if (r.width || r.height) { x = r.left + r.width / 2; y = r.top + r.height / 2; }
    }
    LS.FX.burst(x, y, count ? { count } : undefined);
  }

  /* ---------- Célébration victoire du boss (fx) ---------- */
  function closeBossCelebration() {
    clearTimeout(bossOverlayTimer);
    document.removeEventListener('keydown', onBossKey, true);
    if (bossOverlay) {
      const o = bossOverlay;
      bossOverlay = null;
      if (o.parentNode) o.parentNode.removeChild(o);
    }
  }
  function onBossKey(e) {
    if (e.key === 'Escape' && bossOverlay) { e.preventDefault(); closeBossCelebration(); }
  }
  function celebrateBossVictory(data) {
    const reward = data && data.reward ? data.reward : null;
    if (!reduced() && LS.FX && LS.FX.burst) {
      LS.FX.burst(window.innerWidth / 2, window.innerHeight * 0.42, { count: 44 });
    }
    closeBossCelebration();
    const wrap = document.createElement('div');
    wrap.className = 'rw-boss-win-toast' + (reduced() ? ' no-anim' : '');
    wrap.setAttribute('role', 'status');
    wrap.setAttribute('aria-live', 'polite');
    const details = reward
      ? `+${esc(reward.coins)} pièces · +${esc(reward.xp)} XP${reward.freeze ? ' · +1 gel de série' : ''}`
      : 'Badge Boss vaincu débloqué !';
    wrap.innerHTML = `<div class="rw-boss-win-card">${SPARK_SVG}<div class="rw-boss-win-txt"><strong>Boss de la semaine vaincu !</strong><span>${details}</span></div><button type="button" class="rw-dismiss" aria-label="Fermer">${APP.icon ? APP.icon('close') : '×'}</button></div>`;
    wrap.addEventListener('click', closeBossCelebration);
    document.body.appendChild(wrap);
    bossOverlay = wrap;
    document.addEventListener('keydown', onBossKey, true);
    bossOverlayTimer = setTimeout(closeBossCelebration, 4200);
  }

  /* ---------- Barre de récompenses (slot rewards-bar) ---------- */
  function drawBar(el, prof) {
    if (!el) return;
    if (!prof || !APP.rewards || !APP.rewards.state) { el.innerHTML = ''; return; }
    let st;
    try { st = APP.rewards.state(prof); } catch (e) { console.error('rewards-ui', e); el.innerHTML = ''; return; }

    const dq = st.dailyQuests || { list: [], done: 0, total: 3 };
    const chest = st.chest || { ready: false, opened: false, done: dq.done, total: dq.total };
    const boss = st.boss || { name: '', hp: 0, max: 0, pct: 0, won: false };
    const comp = st.companion || { name: '', label: '', species: 'owl', stage: 1, stageName: 'Éclosion', care: 0, mood: 'awake' };
    const rec = st.recovery || { active: false };

    const recentFr = freezeNoticeDays.length ? freezeNoticeDays[freezeNoticeDays.length - 1] : recentFrozenDay(st.frozenDays, st.day);
    const showFreeze = !!(recentFr && dismissedFreezeKey !== recentFr);
    const chestMode = chest.opened ? 'opened' : chest.ready ? 'ready' : 'closed';
    const revealNow = lastChestReward && lastChestReward.day === st.day ? lastChestReward.reward : null;

    const questsHtml = (dq.list || []).map((q) => {
      const prog = q.unit ? `${esc(q.cur)} / ${esc(q.target)} ${esc(q.unit)}` : (q.done ? 'Fait' : '0 / 1');
      return `<li class="rw-q-item ${q.done ? 'done' : ''}">
        <div class="rw-q-top">
          <span class="rw-q-txt">${esc(q.text)}</span>
          <span class="rw-q-meta"><span>${prog}</span> · +${esc(q.coins)}</span>
        </div>
        <div class="meter accent" role="progressbar" aria-label="${esc(q.text)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${esc(q.pct)}"><i style="width:${esc(q.pct)}%"></i></div>
      </li>`;
    }).join('');

    const chestCardHtml = chest.ready
      ? `<button type="button" class="rw-chest-card ready" data-rw-chest>
          ${chestSvg('ready')}
          <span class="rw-chest-title">Coffre prêt !</span>
          <span class="rw-chest-sub">Ouvrir la récompense</span>
        </button>`
      : `<div class="rw-chest-card ${chestMode}${chest.opened && revealNow ? ' just-opened' : ''}">
          ${chestSvg(chestMode)}
          <span class="rw-chest-title">${chest.opened ? 'Coffre ouvert' : 'Coffre du jour'}</span>
          <span class="rw-chest-sub">${chest.opened ? 'Reviens demain' : `${esc(chest.done)} / ${esc(chest.total)} quêtes`}</span>
        </div>`;

    const freshReveal = !!(revealNow && lastChestReward.fresh);
    if (freshReveal) lastChestReward.fresh = false;
    const revealHtml = revealNow
      ? `<div class="rw-chest-reveal${freshReveal ? ' fresh' : ''}" role="status" aria-live="polite">
          <div class="rw-reveal-head">${SPARK_SVG}<strong>Récompense du coffre !</strong></div>
          <div class="rw-reveal-chips">
            <span class="chip accent">+${esc(revealNow.coins)} pièces</span>
            <span class="chip good">+${esc(revealNow.xp)} XP</span>
            ${revealNow.freeze ? '<span class="chip warn">+1 gel de série</span>' : ''}
          </div>
          <button type="button" class="btn sm ghost rw-reveal-close" data-rw-close-reveal>Fermer</button>
        </div>`
      : '';

    const freezeNoticeHtml = showFreeze
      ? `<div class="rw-notice rw-notice-freeze" role="status">
          ${FREEZE_SVG}
          <div class="rw-notice-body"><strong>Gel de série utilisé · ta série continue !</strong><span class="xs muted">Un gel a protégé ton jour manqué.</span></div>
          <button type="button" class="rw-dismiss" data-rw-dismiss-freeze aria-label="Masquer le message">${APP.icon ? APP.icon('close') : '×'}</button>
        </div>`
      : '';

    const recoveryNoticeHtml = rec.active
      ? (rec.claimed
        ? `<div class="rw-notice rw-notice-recovery done" role="status">
            ${SPARK_SVG}
            <div class="rw-notice-body"><strong>Rattrapage réussi !</strong><span class="xs muted">Tu n'as pas manqué 2 jours de suite (+${esc(rec.bonusCoins)} pièces · +${esc(rec.bonusXp)} XP).</span></div>
          </div>`
        : `<div class="rw-notice rw-notice-recovery" role="status">
            ${SPARK_SVG}
            <div class="rw-notice-body"><strong>Ne manque pas 2 jours de suite</strong><span class="xs muted">Valide une action aujourd'hui pour gagner +${esc(rec.bonusCoins)} pièces et +${esc(rec.bonusXp)} XP.</span></div>
          </div>`)
      : '';

    const bossPct = boss.won ? 0 : Math.max(0, Math.min(100, boss.pct || 0));

    el.innerHTML = `<section class="tile rw-bar" aria-label="Récompenses">
      <div class="rw-head">
        <div class="rw-title-group">
          <h2>Récompenses</h2>
          <div class="rw-stats">
            <span class="rw-pill rw-coins" title="${esc(st.dailyCoinsUsed)} / ${esc(st.dailyCoinCap)} pièces gagnées aujourd'hui">${COIN_SVG}<span class="num">${esc(st.coins)}</span><span class="rw-pill-lbl">pièces</span></span>
            <span class="rw-pill rw-freezes" title="Gels de série en réserve">${FREEZE_SVG}<span class="num">${esc(st.freezes)}/${esc(st.maxFreezes)}</span><span class="rw-pill-lbl">gels</span></span>
          </div>
        </div>
        <button type="button" class="btn primary rw-shop-btn" data-rw-shop>${SHOP_SVG}<span>Boutique</span></button>
      </div>
      ${freezeNoticeHtml}
      ${recoveryNoticeHtml}
      <div class="rw-daily-wrap">
        <div class="rw-quests-box">
          <div class="rw-subhead"><h3>Quêtes du jour</h3><span class="label">${esc(dq.done)} / ${esc(dq.total)}</span></div>
          <ul class="rw-quests">${questsHtml}</ul>
        </div>
        ${chestCardHtml}
      </div>
      ${revealHtml}
      <div class="rw-duo">
        <button type="button" class="rw-mini-card rw-comp-card" data-rw-companion>
          ${companionSvg(comp)}
          <div class="rw-mini-body">
            <div class="rw-mini-top"><strong>${esc(comp.name)}</strong><span class="chip">${esc(comp.stageName)}</span></div>
            <span class="xs muted"><span>${esc(comp.label)}</span> · <span>${esc(MOOD_LABELS[comp.mood] || MOOD_LABELS.awake)}</span></span>
            <div class="meter accent" role="progressbar" aria-label="Soin du compagnon" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${esc(comp.care)}"><i style="width:${esc(comp.care)}%"></i></div>
          </div>
        </button>
        ${st.boss ? `<button type="button" class="rw-mini-card rw-boss-card ${boss.won ? 'won' : ''}" data-rw-boss>
          ${bossSvg(boss)}
          <div class="rw-mini-body">
            <div class="rw-mini-top"><strong>${esc(boss.name)}</strong><span class="chip ${boss.won ? 'good' : 'bad'}">${boss.won ? 'Vaincu' : `${esc(boss.hp)} / ${esc(boss.max)} PV`}</span></div>
            <span class="xs muted">${boss.won ? 'Boss de la semaine vaincu !' : `Boss de la semaine · ${esc(boss.hp)} actions restantes`}</span>
            <div class="meter rw-hp-meter" role="progressbar" aria-label="PV du boss de la semaine" aria-valuemin="0" aria-valuemax="${esc(boss.max || 1)}" aria-valuenow="${esc(boss.hp)}"><i style="width:${esc(bossPct)}%"></i></div>
          </div>
        </button>` : ''}
      </div>
    </section>`;

    const shopBtn = el.querySelector('[data-rw-shop]');
    if (shopBtn) shopBtn.addEventListener('click', () => openShop());

    const compBtn = el.querySelector('[data-rw-companion]');
    if (compBtn) compBtn.addEventListener('click', () => openCompanion());

    const bossBtn = el.querySelector('[data-rw-boss]');
    if (bossBtn) bossBtn.addEventListener('click', () => openBoss());

    const chestBtn = el.querySelector('[data-rw-chest]');
    if (chestBtn) {
      chestBtn.addEventListener('click', () => {
        if (chestBtn.dataset.rwBusy) return;
        chestBtn.dataset.rwBusy = '1';
        chestBtn.setAttribute('aria-busy', 'true');
        const doOpen = () => {
          const res = APP.rewards.openChest(prof, st.day);
          if (res && res.ok) {
            lastChestReward = { day: res.day, reward: res.reward, fresh: true };
            fireBurst(chestBtn, 28);
          }
          drawBar(el, prof);
        };
        if (reduced()) { doOpen(); return; }
        chestBtn.classList.add('opening');
        setTimeout(doOpen, 480);
      });
    }

    const closeRev = el.querySelector('[data-rw-close-reveal]');
    if (closeRev) closeRev.addEventListener('click', () => { lastChestReward = null; drawBar(el, prof); });

    const dismissFr = el.querySelector('[data-rw-dismiss-freeze]');
    if (dismissFr) dismissFr.addEventListener('click', () => { dismissedFreezeKey = recentFr; freezeNoticeDays = []; drawBar(el, prof); });
  }

  /* ---------- Feuille Boutique ---------- */
  function openShop(tab) {
    const prof = APP.active && APP.active();
    if (!prof || !APP.rewards || !APP.sheet) return;
    if (tab && SHOP_TABS.some((t) => t.id === tab)) shopTab = tab;
    activeSheet = 'shop';
    renderShopSheet(prof);
  }

  function renderShopSheet(prof) {
    const st = APP.rewards.state(prof);
    const items = shopItemsFor(st.shop, shopTab, st.universe);
    const confirmItem = confirmItemId ? st.shop.find((it) => it.id === confirmItemId) : null;
    if (confirmItemId && (!confirmItem || !confirmItem.canBuy)) confirmItemId = null;

    const tabsHtml = `<div class="seg rw-shop-tabs" role="tablist" aria-label="Catégories de la boutique">${SHOP_TABS.map((t) =>
      `<button type="button" role="tab" aria-selected="${shopTab === t.id}" aria-pressed="${shopTab === t.id}" data-rw-tab="${esc(t.id)}">${esc(t.label)}</button>`
    ).join('')}</div>`;

    const confirmHtml = confirmItem
      ? `<div class="rw-confirm" role="region" aria-label="Confirmation d'achat">
          <div class="rw-confirm-txt">
            <strong>Confirmer l'achat</strong>
            <p class="small"><b>${esc(confirmItem.name)}</b> · <span class="num">${esc(confirmItem.price)}</span> <span>pièces</span></p>
            <p class="xs muted">Solde après achat : ${esc(st.coins - confirmItem.price)} pièces</p>
          </div>
          <div class="row">
            <button type="button" class="btn primary" data-rw-confirm-buy="${esc(confirmItem.id)}">Confirmer</button>
            <button type="button" class="btn" data-rw-cancel-buy>Annuler</button>
          </div>
        </div>`
      : '';

    const cardsHtml = items.map((it) => {
      const uniTag = it.universe ? (UNIVERSE_LABELS[it.universe] || it.universe) : 'Tous univers';
      const rankNeed = it.minRank > 0 ? `<span class="xs muted">Rang : ${esc(rankLabel(it.minRank))}</span>` : '';
      let actionHtml = '';
      if (it.equipped) {
        actionHtml = `<div class="rw-item-actions"><span class="chip good">Équipé</span><button type="button" class="btn ghost rw-act-btn" data-rw-unequip="${esc(it.kind)}">Retirer</button></div>`;
      } else if (it.owned) {
        actionHtml = `<button type="button" class="btn primary rw-act-btn" data-rw-equip="${esc(it.id)}">Équiper</button>`;
      } else if (it.canBuy) {
        actionHtml = `<button type="button" class="btn primary rw-act-btn" data-rw-buy="${esc(it.id)}">Acheter</button>`;
      } else {
        let why = 'Indisponible';
        if (it.reason === 'rank') why = `Rang ${rankLabel(it.minRank)} requis`;
        else if (it.reason === 'max_freezes') why = `Réserve pleine (${st.freezes}/${st.maxFreezes})`;
        else if (it.reason === 'coins') why = `Manque ${it.price - st.coins} pièces`;
        actionHtml = `<button type="button" class="btn rw-act-btn" disabled>${esc(why)}</button>`;
      }
      return `<article class="rw-shop-card ${it.equipped ? 'equipped' : it.owned ? 'owned' : ''}">
        <div class="rw-shop-art">${itemArtSvg(it)}</div>
        <div class="rw-shop-info">
          <div class="rw-shop-top">
            <h3>${esc(it.name)}</h3>
            <span class="chip ${it.matchesUniverse ? '' : 'grade-C'}">${esc(uniTag)}</span>
          </div>
          <div class="rw-shop-meta">
            <span class="rw-price">${COIN_SVG}<span class="num">${esc(it.price)}</span> <span>pièces</span></span>
            ${rankNeed}
          </div>
        </div>
        ${actionHtml}
      </article>`;
    }).join('');

    const body = `<div class="rw-shop">
      <div class="rw-shop-wallet">
        <span class="rw-pill rw-coins">${COIN_SVG}<span class="num">${esc(st.coins)}</span><span class="rw-pill-lbl">pièces</span></span>
        <span class="rw-pill rw-freezes">${FREEZE_SVG}<span class="num">${esc(st.freezes)}/${esc(st.maxFreezes)}</span><span class="rw-pill-lbl">gels</span></span>
        <span class="chip">${esc(rankLabel(st.rank))}</span>
      </div>
      ${tabsHtml}
      ${confirmHtml}
      <div class="rw-shop-grid">${cardsHtml || '<p class="small muted">Aucun objet dans cette catégorie.</p>'}</div>
    </div>`;

    const back = APP.sheet('Boutique', body);
    back.querySelectorAll('[data-rw-tab]').forEach((b) => b.addEventListener('click', () => {
      shopTab = b.dataset.rwTab;
      confirmItemId = null;
      renderShopSheet(prof);
    }));
    back.querySelectorAll('[data-rw-buy]').forEach((b) => b.addEventListener('click', () => {
      confirmItemId = b.dataset.rwBuy;
      renderShopSheet(prof);
    }));
    const cancelBtn = back.querySelector('[data-rw-cancel-buy]');
    if (cancelBtn) cancelBtn.addEventListener('click', () => { confirmItemId = null; renderShopSheet(prof); });

    const confirmBtn = back.querySelector('[data-rw-confirm-buy]');
    if (confirmBtn) {
      confirmBtn.addEventListener('click', () => {
        const id = confirmBtn.dataset.rwConfirmBuy;
        const res = APP.rewards.buy(prof, id);
        confirmItemId = null;
        if (res && res.ok) fireBurst(confirmBtn, 22);
        renderShopSheet(prof);
      });
    }
    back.querySelectorAll('[data-rw-equip]').forEach((b) => b.addEventListener('click', () => {
      const res = APP.rewards.equip(prof, b.dataset.rwEquip);
      if (res && res.ok) {
        if (APP.toast) APP.toast('Équipé · ' + res.item.name);
        renderShopSheet(prof);
      }
    }));
    back.querySelectorAll('[data-rw-unequip]').forEach((b) => b.addEventListener('click', () => {
      const res = APP.rewards.equip(prof, null, b.dataset.rwUnequip);
      if (res && res.ok) renderShopSheet(prof);
    }));
  }

  /* ---------- Feuille Compagnon ---------- */
  function openCompanion() {
    const prof = APP.active && APP.active();
    if (!prof || !APP.rewards || !APP.sheet) return;
    activeSheet = 'companion';
    renderCompanionSheet(prof);
  }

  function renderCompanionSheet(prof) {
    const st = APP.rewards.state(prof);
    const comp = st.companion;
    const stages = (LS.Rewards && LS.Rewards.COMPANION_STAGES) || [];
    const nextStage = stages.find((s) => s.stage === comp.stage + 1) || null;
    const pct = Math.round((comp.stagePct || 0) * 100);
    const left = comp.nextScore != null ? Math.max(0, comp.nextScore - comp.score) : 0;
    const eqItem = comp.equippedVariant && LS.Rewards && LS.Rewards.SHOP_BY_ID ? LS.Rewards.SHOP_BY_ID[comp.equippedVariant] : null;

    const stepsHtml = stages.map((s) => {
      const cls = s.stage < comp.stage ? 'past' : s.stage === comp.stage ? 'now' : '';
      return `<li class="rw-stage-step ${cls}"><span class="rw-stage-dot"></span><span class="xs">${esc(s.name)}</span></li>`;
    }).join('');

    const body = `<div class="rw-detail">
      <div class="rw-hero-box">
        ${companionSvg(comp)}
        <div class="rw-hero-meta">
          <h3>${esc(comp.name)}</h3>
          <span class="small muted"><span>${esc(comp.label)}</span> · <span>${esc(UNIVERSE_LABELS[comp.universe] || comp.universe)}</span></span>
          <div class="row"><span class="chip accent">Stade ${esc(comp.stage)} / 5 · ${esc(comp.stageName)}</span><span class="chip good">${esc(MOOD_LABELS[comp.mood] || MOOD_LABELS.awake)}</span></div>
        </div>
      </div>

      <form class="rw-rename-form" data-rw-rename>
        <label class="label" for="rw-comp-name">Nom du compagnon</label>
        <div class="rw-rename-row">
          <input id="rw-comp-name" class="rw-input" type="text" maxlength="24" value="${esc(comp.name)}" autocomplete="off">
          <button type="submit" class="btn primary">Enregistrer</button>
        </div>
        <p class="xs muted rw-rename-err" data-rw-rename-err hidden></p>
      </form>

      <div class="rw-card-block">
        <div class="row between"><span class="label">Soin du jour</span><span class="mono xs">${esc(comp.care)} % · ${esc(comp.todayActions)} actions</span></div>
        <div class="meter accent" role="progressbar" aria-label="Soin du jour" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${esc(comp.care)}"><i style="width:${esc(comp.care)}%"></i></div>
        <p class="xs muted">Chaque action validée aujourd'hui prend soin de ton compagnon.</p>
      </div>

      <div class="rw-card-block">
        <div class="row between"><span class="label">Prochaine évolution</span><span class="mono xs">${nextStage ? esc(nextStage.name) : 'Stade maximal'}</span></div>
        <div class="meter accent" role="progressbar" aria-label="Progression vers la prochaine évolution" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${esc(pct)}"><i style="width:${esc(pct)}%"></i></div>
        <p class="xs muted">${nextStage ? `Encore ${esc(left)} points (XP et série) pour atteindre ${esc(nextStage.name)}.` : 'Ton compagnon a atteint son stade maximal !'}</p>
        <ol class="rw-stages">${stepsHtml}</ol>
      </div>

      <div class="rw-card-block row between">
        <div>
          <span class="label">Compagnon équipé</span>
          <p class="small">${eqItem ? esc(eqItem.name) : 'Compagnon de base'}</p>
        </div>
        <button type="button" class="btn" data-rw-open-comp-shop>Voir en boutique</button>
      </div>
    </div>`;

    const back = APP.sheet('Compagnon', body);
    const form = back.querySelector('[data-rw-rename]');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = back.querySelector('#rw-comp-name');
        const err = back.querySelector('[data-rw-rename-err]');
        const next = cleanCompanionName(inp ? inp.value : '');
        if (!next) {
          if (err) { err.textContent = tr('Choisis un nom d\'au moins 1 caractère.'); err.hidden = false; }
          return;
        }
        if (!prof.game || typeof prof.game !== 'object') prof.game = {};
        if (!prof.game.companion || typeof prof.game.companion !== 'object') {
          prof.game.companion = { v: 1, species: comp.species, name: next, stage: comp.stage, care: comp.care };
        } else {
          prof.game.companion.name = next;
        }
        if (APP.store && APP.store.save) APP.store.save();
        if (APP.toast) APP.toast('Compagnon renommé');
        if (APP.emit) APP.emit('rewards', { prof, kind: 'companion-rename', name: next });
        renderCompanionSheet(prof);
      });
    }
    const goShop = back.querySelector('[data-rw-open-comp-shop]');
    if (goShop) goShop.addEventListener('click', () => openShop('companion'));
  }

  /* ---------- Feuille Boss de la semaine ---------- */
  function openBoss() {
    const hp = APP.active && APP.active();
    if (LS.Quest && LS.Quest.isActive(hp)) { if (APP.closeSheet) APP.closeSheet(); if (typeof location !== 'undefined') location.hash = '#now'; return; } // la Chasse a son écran
    const prof = APP.active && APP.active();
    if (!prof || !APP.rewards || !APP.sheet) return;
    activeSheet = 'boss';
    renderBossSheet(prof);
  }

  function renderBossSheet(prof) {
    const st = APP.rewards.state(prof);
    const boss = st.boss;
    if (!boss) return;
    const dealt = Math.max(0, (boss.max || 0) - (boss.hp || 0));
    const hpPct = boss.won ? 0 : Math.max(0, Math.min(100, boss.pct || 0));
    const rw = bossRewardSummary(boss);

    const rewardHtml = rw.won
      ? `<div class="rw-reveal-chips">
          <span class="chip accent">+${esc(rw.coins)} pièces</span>
          <span class="chip good">+${esc(rw.xp)} XP</span>
          ${rw.freeze ? '<span class="chip warn">+1 gel de série</span>' : ''}
          <span class="chip good">Badge Boss vaincu</span>
        </div>`
      : `<div class="rw-reveal-chips">
          <span class="chip accent">${esc(rw.coinsMin)}–${esc(rw.coinsMax)} pièces</span>
          <span class="chip good">+${esc(rw.xp)} XP</span>
          <span class="chip warn">+1 gel de série</span>
          <span class="chip">Badge Boss vaincu</span>
        </div>`;

    const body = `<div class="rw-detail">
      <div class="rw-hero-box ${boss.won ? 'won' : ''}">
        ${bossSvg(boss)}
        <div class="rw-hero-meta">
          <h3>${esc(boss.name)}</h3>
          <span class="chip ${boss.won ? 'good' : 'bad'}">${boss.won ? 'Vaincu cette semaine !' : `${esc(boss.hp)} / ${esc(boss.max)} PV`}</span>
        </div>
      </div>

      <div class="rw-card-block">
        <div class="row between"><span class="label">Points de vie</span><span class="mono xs">${esc(hpPct)} %</span></div>
        <div class="meter rw-hp-meter lg" role="progressbar" aria-label="PV du boss de la semaine" aria-valuemin="0" aria-valuemax="${esc(boss.max || 1)}" aria-valuenow="${esc(boss.hp)}"><i style="width:${esc(hpPct)}%"></i></div>
        <div class="rw-boss-grid">
          <div class="rw-boss-stat"><span class="label">Actions infligées</span><strong class="num">${esc(dealt)}</strong></div>
          <div class="rw-boss-stat"><span class="label">Actions restantes</span><strong class="num">${esc(boss.hp)}</strong></div>
        </div>
        <p class="xs muted">${boss.won ? 'Bravo ! Un nouveau boss arrivera lundi prochain.' : 'Chaque action validée cette semaine retire 1 PV au boss.'}</p>
      </div>

      <div class="rw-card-block">
        <span class="label">${boss.won ? 'Récompense obtenue' : 'Récompense de victoire'}</span>
        ${rewardHtml}
      </div>
    </div>`;

    APP.sheet('Boss de la semaine', body);
  }

  /* ---------- Rafraîchissement réactif ---------- */
  const safeActive = () => { try { return APP.store && APP.store.data && APP.active ? APP.active() : null; } catch (e) { return null; } };

  function refreshBar(prof) {
    const p = prof || safeActive();
    const slotEl = document.querySelector('[data-slot="rewards-bar"]');
    if (slotEl && p) drawBar(slotEl, p);
  }

  function refreshActiveSheet(prof) {
    if (!sheetIsOpen()) { activeSheet = null; return; }
    const p = prof || safeActive();
    if (!p) return;
    if (activeSheet === 'shop') renderShopSheet(p);
    else if (activeSheet === 'boss') renderBossSheet(p);
    else if (activeSheet === 'companion') {
      const focused = document.activeElement;
      if (!focused || focused.id !== 'rw-comp-name') renderCompanionSheet(p);
    }
  }

  if (APP.slot) APP.slot('rewards-bar', drawBar);
  if (APP.on) {
    APP.on('rewards', (d) => {
      if (d && d.kind === 'freeze') {
        const days = Array.isArray(d.days) ? d.days : d.day ? [d.day] : [];
        if (days.length) {
          freezeNoticeDays = days.slice();
          dismissedFreezeKey = null;
        }
      }
      if (d && d.kind === 'boss') celebrateBossVictory(d);
      refreshBar(d && d.prof);
      refreshActiveSheet(d && d.prof);
    });
    APP.on('universe', () => {
      refreshBar();
      refreshActiveSheet();
    });
  }

  Object.assign(APP, { openShop, openCompanion, openBoss });
})(typeof window !== 'undefined' ? window : globalThis);
