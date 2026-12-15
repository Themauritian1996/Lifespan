/* Lifespan — dictionnaire anglais complémentaire (gamify). Clé = texte français affiché. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  Object.assign((LS.I18N_EN = LS.I18N_EN || {}), {
    'Habitudes du jour': 'Today\'s habits',
    'Habitude': 'Habit', 'Série': 'Streak', 'Rang': 'Rank', 'Défi': 'Challenge', 'Défis': 'Challenges', 'Défis du jour': 'Daily challenges',
    'Progression du jour': 'Today\'s progress',
    'Défis de la semaine': 'Weekly challenges',
    'Nouveaux défis chaque lundi, selon ta semaine et ton profil.': 'New challenges every Monday, based on your week and profile.',
    'Rang maximal atteint': 'Top rank reached',
    'Éveil': 'Awakening', 'Initié·e': 'Initiate', 'Explorateur·rice': 'Explorer', 'Régulier·ère': 'Regular', 'Athlète du quotidien': 'Everyday athlete',
    'Stratège': 'Strategist', 'Architecte de vie': 'Life architect', 'Maître du temps': 'Master of time', 'Légende': 'Legend',
    'Mon objectif santé': 'My health goal',
    'Définir un objectif': 'Set a goal',
    'Modifier l\'objectif': 'Edit goal',
    'Définir l\'objectif': 'Set goal',
    'Choisir mes cibles': 'Choose targets',
    'Effet estimé à terme': 'Estimated long-term effect',
    '1. Échéance': '1. Target timeframe',
    '2. Cibles et valeurs souhaitées': '2. Targets and desired values',
    'Cible souhaitée': 'Desired target',
    'Choisis au moins une cible pour définir ton objectif.': 'Pick at least one target to set your goal.',
    'Supprimer ton objectif et sa projection ?': 'Delete your goal and its projection?',
    'Tes habitudes sont déjà optimales. Tu peux explorer d\'autres scénarios dans le simulateur.': 'Your habits are already optimal. You can explore more scenarios in the simulator.',
    'Choisis une ou plusieurs habitudes à améliorer et une échéance en deux touches.': 'Pick one or more habits to improve and a timeframe in two taps.',
    'Change une habitude et vois l\'effet tout de suite.': 'Change a habit and see the effect right away.',
    'Modèles rapides': 'Quick templates'
  });
  (LS.I18N_EN_PATTERNS = LS.I18N_EN_PATTERNS || []).unshift(...[
    [/^(\d+) cibles?$/, (m, n) => n + ' target' + (+n > 1 ? 's' : '')],
    [/^([+±−][\d.,]+) ans$/, (m, x) => x.replace(',', '.') + ' yrs'],
    [/^(\d+) \/ (\d+) · jusqu'au (.+)$/, '$1 / $2 · until $3'],
    [/^(\d+) \/ (\d+) · terminé$/, '$1 / $2 · done'],
    [/^(\d+) habitudes? (?:validées|faites)$/, '$1 habits done'],
    [/^(\d+) journées? parfaites?$/, '$1 perfect day(s)'],
    [/^(\d+) jours actifs$/, '$1 active days'],
    [/^(\d+) check-ins$/, '$1 check-ins'],
    [/^(\d+) quêtes? perso accomplies$/, '$1 custom quest(s) completed'],
    [/^(\d+) XP gagnés$/, '$1 XP earned'],
    [/^Rang (\d+) \/ (\d+) · (.+)$/, (m, a, b, n) => 'Rank ' + a + ' / ' + b + ' · ' + ((LS.I18N_EN || {})[n] || n)],
    [/^Progression vers (.+)$/, (m, n) => 'Progress to ' + ((LS.I18N_EN || {})[n] || n)],
    [/^(.+) au niveau (\d+) · encore (\d+) XP$/, (m, n, l, x) => ((LS.I18N_EN || {})[n] || n) + ' at level ' + l + ' · ' + x + ' XP to go'],
    [/^Série (\d+) j$/, 'Streak $1 d'],
    [/^Combo ×([\d.,]+)(?: · (\d+) journées? parfaites?)?$/, (m, x, n) => 'Combo ×' + x.replace(',', '.') + (n ? ' · ' + n + ' perfect day' + (n > 1 ? 's' : '') : '')],
    [/^Combo ×([\d.,]+)$/, (m, x) => 'Combo ×' + x.replace(',', '.')]
  ]);
})(typeof window !== 'undefined' ? window : globalThis);
