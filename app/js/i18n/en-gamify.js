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
    'Stratège': 'Strategist', 'Architecte de vie': 'Life architect', 'Maître du temps': 'Master of time', 'Légende': 'Legend'
  });
  (LS.I18N_EN_PATTERNS = LS.I18N_EN_PATTERNS || []).unshift(...[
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
