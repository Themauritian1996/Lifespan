/* Lifespan — écrans des récompenses (G2). Contrat : docs/CONTRATS-GAMIFICATION-PLAN.md
   Consomme APP.rewards / LS.Rewards (G1). Expose APP.openShop(), APP.openBoss()
   et LS.RewardsUI (helpers purs testables sous Node). */
(function (root) {
  const LS = (root.LS = root.LS || {});

  /* ---------- Constantes & helpers purs (testables sans DOM) ---------- */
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

  // Images peintes : le coffre du jour (fermé, prêt, ouvert) et le gardien de la semaine (éveillé, apaisé)
  const chestImage = (mode) => 'assets/film/coffre-commun' + (mode === 'opened' ? '' : '-0') + '.webp';
  const bossImage = (won) => 'assets/film/' + (won ? 'adv-paix' : 'mon-brume-scene') + '.webp';

  LS.RewardsUI = { recentFrozenDay, bossRewardSummary, chestImage, bossImage };

  /* ---------- Partie navigateur ---------- */
  if (typeof document === 'undefined' || !LS.app) return;
  const APP = LS.app;
  const esc = (s) => (APP.esc ? APP.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const tr = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s);
  const reduced = () => { try { return !!(APP.reducedMotion && APP.reducedMotion()); } catch (e) { return false; } };
  const pic = (src) => `<span class="rw-pic">${APP.pic ? APP.pic(src) : ''}</span>`;

  let activeSheet = null;
  let confirmFreeze = false;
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
          ${pic(chestImage('ready'))}
          <span class="rw-chest-title">Coffre prêt !</span>
          <span class="rw-chest-sub">Ouvrir la récompense</span>
        </button>`
      : `<div class="rw-chest-card ${chestMode}${chest.opened && revealNow ? ' just-opened' : ''}">
          ${pic(chestImage(chestMode))}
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
      ${st.boss ? `<button type="button" class="rw-mini-card rw-boss-card ${boss.won ? 'won' : ''}" data-rw-boss>
          ${pic(bossImage(boss.won))}
          <div class="rw-mini-body">
            <div class="rw-mini-top"><strong>${esc(boss.name)}</strong><span class="chip ${boss.won ? 'good' : 'bad'}">${boss.won ? 'Vaincu' : `${esc(boss.hp)} / ${esc(boss.max)} PV`}</span></div>
            <span class="xs muted">${boss.won ? 'Boss de la semaine vaincu !' : `Boss de la semaine · ${esc(boss.hp)} actions restantes`}</span>
            <div class="meter rw-hp-meter" role="progressbar" aria-label="PV du boss de la semaine" aria-valuemin="0" aria-valuemax="${esc(boss.max || 1)}" aria-valuenow="${esc(boss.hp)}"><i style="width:${esc(bossPct)}%"></i></div>
          </div>
        </button>` : ''}
    </section>`;

    const shopBtn = el.querySelector('[data-rw-shop]');
    if (shopBtn) shopBtn.addEventListener('click', () => openShop());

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

  /* ---------- Feuille Boutique : pièces, gels de série, coffre du jour ---------- */
  function openShop() {
    const prof = APP.active && APP.active();
    if (!prof || !APP.rewards || !APP.sheet) return;
    activeSheet = 'shop'; confirmFreeze = false;
    renderShopSheet(prof);
  }

  function renderShopSheet(prof) {
    const st = APP.rewards.state(prof), it = st.shop.find((x) => x.kind === 'freeze'), chest = st.chest || {}, mode = chest.opened ? 'opened' : chest.ready ? 'ready' : 'closed';
    if (!it || !it.canBuy) confirmFreeze = false;
    const why = !it ? '' : it.reason === 'max_freezes' ? `Réserve pleine (${st.freezes}/${st.maxFreezes})` : it.reason === 'coins' ? `Manque ${it.price - st.coins} pièces` : 'Indisponible';
    const buy = !it ? '' : confirmFreeze
      ? `<p class="small">Solde après achat : ${esc(st.coins - it.price)} pièces</p><div class="row"><button type="button" class="btn primary" data-rw-confirm-buy>Confirmer l'achat</button><button type="button" class="btn" data-rw-cancel-buy>Annuler</button></div>`
      : it.canBuy ? `<button type="button" class="btn primary rw-act-btn" data-rw-buy>Acheter</button>` : `<button type="button" class="btn rw-act-btn" disabled>${esc(why)}</button>`;
    const back = APP.sheet('Boutique', `<div class="rw-shop">
      <div class="rw-shop-wallet">
        <span class="rw-pill rw-coins">${COIN_SVG}<span class="num">${esc(st.coins)}</span><span class="rw-pill-lbl">pièces</span></span>
        <span class="rw-pill rw-freezes">${FREEZE_SVG}<span class="num">${esc(st.freezes)}/${esc(st.maxFreezes)}</span><span class="rw-pill-lbl">gels</span></span>
      </div>
      <div class="rw-shop-grid">
        ${it ? `<article class="rw-shop-card">${pic('assets/film/voyage-winter.webp')}<h3>${esc(it.name)}</h3><p class="small">Protège ta série si tu manques un jour.</p>
          <span class="rw-price">${COIN_SVG}<span class="num">${esc(it.price)}</span> <span>pièces</span></span>${buy}</article>` : ''}
        <article class="rw-shop-card">${pic(chestImage(mode))}<h3>${chest.opened ? 'Coffre ouvert' : chest.ready ? 'Coffre prêt !' : 'Coffre du jour'}</h3>
          <p class="small">${chest.opened ? 'Reviens demain' : 'Il s\'ouvre quand tes quêtes du jour sont faites.'}</p>
          ${chest.opened ? '' : chest.ready ? '<button type="button" class="btn primary rw-act-btn" data-rw-open>Ouvrir la récompense</button>' : `<span class="rw-chest-sub">${esc(chest.done)} / ${esc(chest.total)} quêtes</span>`}</article>
      </div>
    </div>`);
    const on = (sel, fn) => { const b = back.querySelector(sel); if (b) b.addEventListener('click', () => fn(b)); };
    on('[data-rw-buy]', () => { confirmFreeze = true; renderShopSheet(prof); });
    on('[data-rw-cancel-buy]', () => { confirmFreeze = false; renderShopSheet(prof); });
    on('[data-rw-confirm-buy]', (b) => { const res = APP.rewards.buy(prof, it.id); confirmFreeze = false; if (res && res.ok) fireBurst(b, 22); renderShopSheet(prof); });
    on('[data-rw-open]', (b) => { const res = APP.rewards.openChest(prof, st.day); if (res && res.ok) { fireBurst(b, 28); lastChestReward = { day: res.day, reward: res.reward, fresh: true }; if (APP.toast) APP.toast(`+${res.reward.coins} pièces · +${res.reward.xp} XP${res.reward.freeze ? ' · +1 gel de série' : ''}`); refreshBar(prof); } renderShopSheet(prof); });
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
        ${pic(bossImage(boss.won))}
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
    if (activeSheet === 'shop' && document.querySelector('#sheet .rw-shop')) renderShopSheet(p);
    else if (activeSheet === 'boss' && document.querySelector('#sheet .rw-detail')) renderBossSheet(p);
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

  Object.assign(APP, { openShop, openBoss });
})(typeof window !== 'undefined' ? window : globalThis);
