/* Lifespan — Le camp : une seule carte (écran Quêtes) qui donne accès aux modes de jeu.
   Chaque module s'inscrit : APP.camp.add({ id, order, title, img(prof) → image peinte, sub(prof) → phrase courte, badge(prof) → texte ou '', open(prof) }).
   La carte se redessine sur l'événement 'camp' et sur 'adv'. */
(function () {
  const LS = window.LS = window.LS || {}, APP = LS.app = LS.app || {}, list = [];
  if (!APP.slot) return;
  const T = (s) => (LS.i18n && LS.i18n.t ? LS.i18n.t(s) : s), safe = (f, p) => { try { return f ? f(p) || '' : ''; } catch (e) { console.error('camp', e); return ''; } };
  function draw(el, prof) {
    const L = list.slice().sort((a, b) => a.order - b.order); if (!L.length) { el.innerHTML = ''; return; } const { esc } = APP;
    const html = `<section class="gf camp" aria-label="Le camp"><h2 class="gf-title">Le camp</h2><div class="camp-grid">${L.map((m) => { const b = safe(m.badge, prof); return `<button type="button" class="camp-tile" data-camp="${esc(m.id)}"><span class="camp-pic">${APP.pic ? APP.pic(safe(m.img, prof)) : ''}${b ? `<i class="camp-b">${esc(T(String(b)))}</i>` : ''}</span><span class="camp-t">${esc(T(m.title))}</span><span class="camp-s">${esc(T(safe(m.sub, prof)))}</span></button>`; }).join('')}</div></section>`;
    // Mêmes tuiles : seul leur contenu change, pour que le focus y revienne quand une feuille se ferme
    const old = el.querySelectorAll('[data-camp]'), box = document.createElement('div'); box.innerHTML = html; const fresh = box.querySelectorAll('[data-camp]');
    if (old.length && old.length === fresh.length && Array.from(old).every((b, i) => b.dataset.camp === fresh[i].dataset.camp)) old.forEach((b, i) => { if (b._h !== fresh[i].innerHTML) { b.innerHTML = b._h = fresh[i].innerHTML; } }); else el.innerHTML = html;
  }
  APP.camp = { add(m) { if (m && m.id && !list.some((x) => x.id === m.id)) list.push(Object.assign({ order: 50 }, m)); }, refresh() { const p = APP.active && APP.active(); if (p) document.querySelectorAll('[data-slot="camp"]').forEach((el) => draw(el, p)); }, open(id) { const m = list.find((x) => x.id === id), p = APP.active(); if (m && p) m.open(p); } };
  APP.slot('camp', (el, prof) => { draw(el, prof); if (!el._camp) { el._camp = true; el.addEventListener('click', (e) => { const b = e.target.closest('[data-camp]'); if (b) APP.camp.open(b.dataset.camp); }); } });
  APP.on('camp', APP.camp.refresh); APP.on('adv', APP.camp.refresh);
  Object.assign((LS.I18N_EN = LS.I18N_EN || {}), { 'Le camp': 'The camp' });
})();
