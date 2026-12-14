/* Lifespan — dictionnaire anglais complémentaire (scene). Clé = texte français affiché. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  Object.assign((LS.I18N_EN = LS.I18N_EN || {}), {
    'Afficher la scène': 'Show the scene',
    'Masquer la scène': 'Hide the scene',
    'Personnaliser mon héros': 'Customize my hero',
    'Scène de progression': 'Progress scene'
  });
  (LS.I18N_EN_PATTERNS = LS.I18N_EN_PATTERNS || []).push(...[]);
})(typeof window !== 'undefined' ? window : globalThis);
