/* Lifespan — anglais plan (P1/P2/P3). Contrat : docs/CONTRATS-GAMIFICATION-PLAN.md
   Clé = texte français exact ; motifs pour les textes avec nombres. */
(function (root) {
  const LS = (root.LS = root.LS || {});

  /* ---------- P1 : moteur du plan (app/js/plan.js) ---------- */
  Object.assign((LS.I18N_EN = LS.I18N_EN || {}), {
    // Buts
    'Vivre plus longtemps en bonne santé': 'Live longer in good health',
    'Avoir plus d\'énergie': 'Have more energy',
    'Perdre du poids sans danger': 'Lose weight safely',
    'Mieux dormir': 'Sleep better',
    'Moins de stress': 'Less stress',
    // Catégories
    'Alimentation': 'Nutrition',
    'Activité physique': 'Physical activity',
    'Stress': 'Stress',
    'Poids': 'Weight',
    // Rythme
    'En douceur': 'Gently',
    'Normal': 'Normal',
    'Ambitieux': 'Ambitious',
    // Questionnaire
    'Quel est ton but principal ?': 'What is your main goal?',
    'Qu\'est-ce que tu veux améliorer ?': 'What do you want to improve?',
    'Combien de minutes peux-tu y consacrer par jour ?': 'How many minutes can you spend on it each day?',
    'À quel rythme ?': 'At what pace?',
    'Sur combien de semaines ?': 'Over how many weeks?',
    // Bilan de la semaine
    'Bravo, semaine réussie ! On accélère un peu la suite.': 'Well done, great week! We\'ll speed things up a little.',
    'Belle régularité. On garde le même rythme la semaine prochaine.': 'Nice consistency. We\'ll keep the same pace next week.',
    'Semaine difficile : on ralentit un peu pour que ça reste faisable.': 'Tough week: we\'ll slow down a bit so it stays doable.',
    'Pas de souci : on refait cette semaine avant d\'aller plus loin.': 'No worries: we\'ll repeat this week before going further.',
    // Missions du plan et versions « 2 minutes »
    'Une portion de fruits ou légumes aujourd\'hui': 'One portion of fruit or vegetables today',
    'Une portion de céréales complètes aujourd\'hui': 'One portion of whole grains today',
    'Zéro boisson sucrée aujourd\'hui': 'Zero sugary drinks today',
    'Journée sans viande rouge': 'Red-meat-free day',
    'Journée sans alcool': 'Alcohol-free day',
    'Journée sans tabac': 'Smoke-free day',
    '2 min de marche ou d\'étirements': '2 min of walking or stretching',
    'Marcher 2 min (environ 200 pas)': 'Walk for 2 min (about 200 steps)',
    '2 min de squats ou de pompes contre un mur': '2 min of squats or wall push-ups',
    'Se lever et marcher 2 min': 'Stand up and walk for 2 min',
    'Préparer sa chambre pour la nuit (2 min)': 'Get your bedroom ready for the night (2 min)',
    'Poser le téléphone hors de la chambre': 'Leave your phone outside the bedroom',
    'Ajouter un fruit à un repas': 'Add a piece of fruit to a meal',
    'Choisir du pain complet': 'Choose wholegrain bread',
    'Remplacer un soda par de l\'eau': 'Swap a soda for water',
    'Remplacer la viande par des légumineuses à un repas': 'Swap meat for legumes at one meal',
    'Choisir une boisson sans alcool ce soir': 'Choose an alcohol-free drink tonight',
    'Remplacer une cigarette par 2 min de respiration': 'Replace one cigarette with 2 min of breathing',
    '2 min de respiration lente': '2 min of slow breathing',
    'Sortir 2 min à l\'air libre': 'Step outside for 2 min',
    'Marcher 2 min après le repas': 'Walk for 2 min after the meal'
  });
  (LS.I18N_EN_PATTERNS = LS.I18N_EN_PATTERNS || []).unshift(...[
    [/^Écrans éteints (\d+) min avant le coucher$/, 'Screens off $1 min before bed'],
    [/^Marche de (\d+) min après un repas$/, '$1-min walk after a meal'],
    [/^(\d+) semaines$/, '$1 weeks']
  ]);
  /* ---------- fin P1 ---------- */
})(typeof window !== 'undefined' ? window : globalThis);
