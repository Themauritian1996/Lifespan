/* Lifespan — portraits peints des personnes rencontrées dans l'Aventure. LS.Npc.image(univers, '2-2') → chemin, ou '' ; .extra('camp' | 'conteuse'). */
(function (root) {
  const LS = (root.LS = root.LS || {}), A = 'assets/film/', own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  // Une rencontre par région (étape 2). Les deux derniers face-à-face reprennent un visage déjà connu.
  const SAME = { 'classic-4': 'mon-brume-scene', 'trail-4': 'pnj-trail-0', 'space-4': 'pnj-space-0' }, METAS = ['classic', 'tower', 'trail', 'space', 'garden'];
  function image(meta, step) { const m = /^([0-4])-2$/.exec(String(step || '')); if (!m || !METAS.includes(meta)) return ''; const k = meta + '-' + m[1]; return A + (own(SAME, k) ? SAME[k] : 'pnj-' + k) + '.webp'; }
  LS.Npc = { image, extra: (k) => (k === 'camp' || k === 'conteuse' ? A + 'pnj-' + k + '.webp' : '') };
})(typeof window !== 'undefined' ? window : globalThis);
