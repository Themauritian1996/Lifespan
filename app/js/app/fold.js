/* Lifespan — Repli des longues listes sur téléphone.
   Au-delà de N éléments, la suite est cachée (css/fold.css, écrans étroits seulement) derrière « Tout afficher ».
   Sur ordinateur, rien ne change. Le choix d'ouverture est gardé tant que l'app reste ouverte. */
(function () {
  const LS = window.LS = window.LS || {}, APP = LS.app = LS.app || {};
  const LISTS = [['levers', '#levers', 3], ['wb', '.wb-list', 3], ['badges', '.badges', 4], ['vars', '.var-cards', 3], ['pipeline', '.pipeline', 3], ['biblio', '.biblio', 5]];
  const open = {};
  function fold(id, list, keep) {
    const kids = Array.from(list.children), extra = kids.length - keep, next = list.nextElementSibling, old = next && next.classList.contains('fold-btn') ? next : null;
    if (extra < 2) { kids.forEach((k) => k.classList.remove('fold-x')); if (old) old.remove(); return; }
    kids.forEach((k, i) => { const x = i >= keep; if (k.classList.contains('fold-x') !== x) k.classList.toggle('fold-x', x); });
    const on = !!open[id]; if (list.classList.contains('fold-open') !== on) list.classList.toggle('fold-open', on);
    const label = on ? 'Réduire' : 'Tout afficher (' + kids.length + ')';
    if (old && old.dataset.n === label) return;
    const b = old || document.createElement('button');
    b.type = 'button'; b.className = 'btn sm fold-btn'; b.dataset.n = label; b.dataset.fold = id; b.setAttribute('aria-expanded', String(on)); b.textContent = label;
    if (!old) list.after(b);
  }
  function apply() {
    const v = document.getElementById('view');
    if (!v) return;
    if (!v._foldObs && typeof MutationObserver !== 'undefined') { v._foldObs = true; new MutationObserver(later).observe(v, { childList: true, subtree: true }); }
    LISTS.forEach(([id, sel, n]) => v.querySelectorAll(sel).forEach((l) => fold(id, l, n)));
  }
  let due = false;
  const later = () => { if (due) return; due = true; requestAnimationFrame(() => { due = false; apply(); }); };
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-fold]'); if (!b) return;
    const list = b.previousElementSibling, id = b.dataset.fold; open[id] = !open[id]; apply();
    if (!open[id] && list) list.scrollIntoView({ block: 'start' });
  });
  // Un renvoi [12] vers une source repliée ouvre la liste avant d'y aller
  document.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[href^="#src-"]'); if (a && !open.biblio) { open.biblio = true; apply(); } }, true);
  if (APP.on) APP.on('render', apply);
  const start = () => { apply(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  Object.assign((LS.I18N_EN = LS.I18N_EN || {}), { 'Réduire': 'Show less' });
  (LS.I18N_EN_PATTERNS = LS.I18N_EN_PATTERNS || []).push([/^Tout afficher \((\d+)\)$/, 'Show all ($1)']);
})();
