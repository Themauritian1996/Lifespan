/* Lifespan — dictionnaire anglais complémentaire (scene). Clé = texte français affiché. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  Object.assign((LS.I18N_EN = LS.I18N_EN || {}), {
    'Afficher la scène': 'Show the scene',
    'Masquer la scène': 'Hide the scene',
    'Personnaliser mon héros': 'Customize my hero',
    'Scène de progression': 'Progress scene'
  });
  (LS.I18N_EN_PATTERNS = LS.I18N_EN_PATTERNS || []).push(...[
    [/^Décor : tour de (\d+) étages?$/, 'Scenery: $1-floor tower'],
    [/^Décor : sentier de montagne, (\d+) % du chemin$/, 'Scenery: mountain trail, $1% of the way'],
    [/^Décor : planète avec (\d+) orbites?$/, (m, n) => 'Scenery: planet with ' + n + (n === '1' ? ' orbit' : ' orbits')],
    [/^Décor : jardin de (\d+) fleurs? et (\d+) arbres?$/, (m, a, b) => 'Scenery: garden with ' + a + (a === '1' ? ' flower' : ' flowers') + ' and ' + b + (b === '1' ? ' tree' : ' trees')],
    [/^Décor : arène lumineuse à (\d+) piliers?$/, 'Scenery: glowing arena with $1 pillars'],
    [/^Chemin : étape (\d+) sur (\d+)$/, 'Path: step $1 of $2'],
    [/^Chemin : drapeau atteint, (\d+) étapes? franchies?$/, (m, n) => 'Path: flag reached, ' + n + (n === '1' ? ' step' : ' steps') + ' cleared'],
    [/^Région : (.+)$/, (m, n) => 'Region: ' + (((root.LS && root.LS.I18N_EN) || {})[n] || n)]
  ]);
})(typeof window !== 'undefined' ? window : globalThis);
