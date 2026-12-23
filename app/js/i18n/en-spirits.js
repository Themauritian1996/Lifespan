/* Lifespan — dictionnaire anglais (Carnet de route, Défi du vent, images du lot V). Clé = texte français affiché. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  Object.assign((LS.I18N_EN = LS.I18N_EN || {}), {
    'Tension': 'Blood pressure',
    'Défi du vent': 'Wind challenge',
    'Gain obtenu': 'Gain so far',
    'Réussi': 'Done',
    'Le vent est déjà avec toi.': 'The wind is already with you.',
    'Tes habitudes sont au mieux pour l\'instant : continue ainsi, tout doucement.': 'Your habits are at their best for now: carry on gently.',
    'Défi réussi cette semaine. Explore librement.': 'Challenge done this week. Explore freely.',
    'Bouge un réglage pour lever le vent.': 'Move a setting to raise the wind.',
    'Braise': 'Ember',
    'Galet': 'Pebble',
    'Carnet de route': 'Travel log',
    'À vivre': 'Not done yet',
    'Fais ce geste une fois pour lui rendre ses couleurs.': 'Do this once to bring its colours back.',
    'Courir': 'Run',
    'Faire du vélo': 'Cycle',
    'S’étirer': 'Stretch',
    'Se renforcer': 'Build strength',
    'Bien manger': 'Eat well',
    'Cuisiner frais': 'Cook fresh',
    'Boire de l’eau': 'Drink water',
    'Sans tabac': 'Tobacco-free',
    'Suivre ma santé': 'Track my health',
    'Dormir': 'Sleep',
    'Poser l’écran, lire': 'Put the screen down, read',
    'Écrire': 'Write',
    'Respirer': 'Breathe',
    'Être dehors': 'Be outdoors',
    'Voir un proche': 'See someone close',
    'Héros': 'Hero',
    'Héroïne': 'Heroine',
    'Sans préciser': 'Prefer not to say',
    'Rien pour le moment': 'Nothing yet',
    'Dé :': 'Die:',
    'Protège ta série si tu manques un jour.': 'Protects your streak if you miss a day.',
    'Il s\'ouvre quand tes quêtes du jour sont faites.': 'It opens once today\'s quests are done.',
    ' : seulement des faits de jeu de cette semaine (objectifs faits par statistique, étapes, trésors, univers). Jamais ton nom, ton âge ni tes données de santé.': ': only this week\'s game facts (goals done per stat, stages, treasures, universe). Never your name, your age or your health data.'
  });
  (LS.I18N_EN_PATTERNS = LS.I18N_EN_PATTERNS || []).unshift(
    [/^(\d+) sur (\d+)$/, '$1 of $2'],
    [/^Gagne \+([\d.,]+) ans en bonne santé avec au plus (\d+) changements?\.$/, (m, g, k) => 'Gain +' + g + ' healthy years with at most ' + k + ' change' + (+k > 1 ? 's' : '') + '.'],
    [/^Tu en as (\d+) : reviens à (\d+) pour valider\.$/, 'You have $1: go back to $2 to validate.'],
    [/^Bravo, le vent te porte : (\S+) ans\.$/, 'Well done, the wind carries you: $1 years.'],
    [/^(\S+) ans sur (\S+)$/, '$1 of $2 years'],
    [/^Vécu (\d+) fois$/, (m, n) => (n === '1' ? 'Done once' : 'Done ' + n + ' times')]
  );
})(window);
