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

  /* ---------- P2 : écrans du plan guidé et du bilan du dimanche (app/js/app/plan-ui.js) ---------- */
  Object.assign(LS.I18N_EN, {
    // Descriptions des buts
    'Agir sur les habitudes qui ajoutent le plus d\'années en bonne santé.': 'Focus on the habits that add the most healthy years.',
    'Retrouver du tonus au quotidien grâce au sommeil, au mouvement et à l\'assiette.': 'Boost everyday energy through sleep, movement and nutrition.',
    'Alléger durablement, sans régime brutal ni perte excessive.': 'Lose weight steadily, with no crash diet or unsafe pace.',
    'S\'endormir plus sereinement et récupérer vraiment la nuit.': 'Fall asleep more peacefully and recover deeply overnight.',
    'Apaiser la tension nerveuse avec des pauses simples et régulières.': 'Ease daily tension with simple, regular calming breaks.',
    // Descriptions des catégories
    'Horaires réguliers et soirée sans écrans': 'Steady bedtime and screen-free evenings',
    'Fruits, légumes, fibres et moins de boissons sucrées': 'Fruit, vegetables, fibre and fewer sugary drinks',
    'Marche, mouvement quotidien et renforcement doux': 'Walking, daily movement and gentle strength',
    'Jours sans alcool et diminution progressive': 'Alcohol-free days and gradual reduction',
    'Réduction par paliers jusqu\'à l\'arrêt': 'Step-by-step reduction down to quitting',
    'Respiration, méditation et sorties au vert': 'Breathing, meditation and time outdoors',
    'Marche active et progression sûre semaine après semaine': 'Brisk walks and safe week-by-week progress',
    // Descriptions des rythmes et durées
    'Petits paliers très faciles à tenir dans la durée.': 'Small steps that are very easy to sustain over time.',
    'Progression équilibrée, recommandée pour la plupart des profils.': 'Balanced progression, recommended for most profiles.',
    'Paliers plus soutenus, toujours dans les bornes de sécurité.': 'More ambitious steps, always within safe limits.',
    'Idéal pour lancer un premier élan en un mois.': 'Great for building initial momentum in one month.',
    'Le bon équilibre pour ancrer des habitudes solides.': 'The right balance to anchor lasting habits.',
    'Transformation en profondeur, étape par étape.': 'In-depth transformation, one step at a time.',
    // Étapes courtes
    'But': 'Goal',
    'Domaines': 'Areas',
    'Temps': 'Time',
    'Rythme': 'Pace',
    'Durée': 'Duration',
    // Humeurs et étiquettes du bilan
    'Épuisé·e': 'Exhausted',
    'Fatigué·e': 'Tired',
    'Correct': 'Okay',
    'En forme': 'Good',
    'Au top': 'Great',
    'Moment fixe': 'Fixed routine',
    'Version 2 minutes': '2-minute version',
    'Bonne motivation': 'Good motivation',
    'Entourage aidant': 'Supportive people',
    'Manque de temps': 'Lack of time',
    'Fatigue': 'Fatigue',
    'Imprévu': 'Unexpected event',
    'Objectif trop haut': 'Target too high',
    // Décisions du bilan
    'Accélérer légèrement': 'Speed up slightly',
    'Garder le même rythme': 'Keep the same pace',
    'Ralentir un peu': 'Slow down a bit',
    'Refaire cette semaine': 'Repeat this week',
    'Objectifs adoucis suite à ton dernier bilan.': 'Targets eased after your last review.',
    'Semaine refaite : tes repères reviennent au palier précédent.': 'Week repeated: your targets go back to the previous step.',
    'Tes objectifs de la semaine prochaine montent d\'un petit cran, sans jamais dépasser les seuils sûrs.': 'Next week\'s targets step up slightly, while staying strictly within safe limits.',
    'La progression prévue continue telle quelle : régularité avant tout.': 'Your planned progression continues as is: consistency comes first.',
    'Les paliers suivants sont adoucis pour rester confortables et réalistes.': 'Upcoming steps are softened so they remain comfortable and realistic.',
    'La semaine prochaine reprend les mêmes repères afin de consolider sans pression.': 'Next week keeps the same targets so you can consolidate without pressure.',
    // Valeurs et fréquences
    'Rarement': 'Rarely',
    'Parfois': 'Sometimes',
    'Souvent': 'Often',
    'Chaque jour': 'Every day',
    'Départ officiel lundi : tu peux déjà essayer les missions du jour.': 'Official start on Monday: you can already try today\'s missions.',
    'Dernière semaine du plan : consolide tes habitudes.': 'Final week of the plan: consolidate your habits.',
    'Semaine prochaine : maintien du cap atteint.': 'Next week: maintain the level you reached.',
    // Questionnaire et aperçu
    'Créer mon plan': 'Create my plan',
    'Aperçu de ton plan': 'Preview your plan',
    'Progression du questionnaire': 'Questionnaire progress',
    'Étapes du questionnaire': 'Questionnaire steps',
    'Choisis un repère réaliste même les jours chargés.': 'Pick a realistic target even on busy days.',
    'Ajuster librement': 'Adjust freely',
    'Passer': 'Skip',
    'Voir mon plan': 'See my plan',
    'Modifier': 'Edit',
    'Personnaliser avec l\'IA': 'Customize with AI',
    'Commencer le plan': 'Start plan',
    'Garde au moins un domaine sélectionné.': 'Keep at least one area selected.',
    'Tu peux choisir 4 domaines au maximum.': 'You can choose up to 4 areas.',
    'Ton programme sur mesure': 'Your tailored program',
    'Commence lundi': 'Starts Monday',
    'Dès cette semaine': 'Starts this week',
    'Personnalisé avec l\'IA': 'Customized with AI',
    'Créé en fin de semaine : la semaine 1 démarre lundi prochain pour te laisser partir sur une semaine complète.': 'Created late in the week: week 1 starts next Monday so you begin with a full week.',
    'Effet estimé à la fin du plan': 'Estimated effect by end of plan',
    'Maintien de tes acquis santé': 'Maintaining your healthy habits',
    'Tes valeurs de départ sont déjà proches des repères optimaux sur ces domaines.': 'Your starting values are already close to optimal targets in these areas.',
    'Espérance de vie estimée': 'Estimated life expectancy',
    'En bonne santé': 'In good health',
    'ans': 'yrs',
    'Estimation statistique selon le modèle Lifespan si ces cibles sont maintenues.': 'Statistical estimate from the Lifespan model if these targets are maintained.',
    'Progression semaine par semaine': 'Week-by-week progression',
    'Frise semaine par semaine': 'Week-by-week timeline',
    'Tes habitudes choisies sont déjà à un bon niveau : le plan t\'aidera à les maintenir régulièrement.': 'Your chosen habits are already at a good level: the plan will help you maintain them steadily.',
    'Missions de la 1ʳᵉ semaine': 'Week 1 missions',
    'Version 2 min :': '2-min version:',
    'Aucune mission nouvelle à ajouter : tes habitudes actuelles couvrent déjà ces repères.': 'No new missions needed: your current habits already cover these targets.',
    'Plan enregistré · départ lundi !': 'Plan saved · starts Monday!',
    'Plan personnalisé · vérifie-le puis valide': 'Plan customized · check it, then confirm',
    "L'IA n'a pas pu personnaliser le plan": "The AI couldn't customize the plan",
    'Plan démarré · c\'est parti !': 'Plan started · let\'s go!',
    // Carte Maintenant, détail et Quêtes
    'Mon plan guidé': 'My guided plan',
    'Mon plan': 'My plan',
    'Lundi': 'Monday',
    'Objectif principal': 'Main goal',
    'Nouveau · accompagnement progressif': 'New · gradual coaching',
    'Un plan guidé à ton rythme': 'A guided plan at your own pace',
    'Choisis ton objectif et quelques minutes par jour : Lifespan construit tes paliers semaine après semaine et s\'adapte chaque dimanche.': 'Pick your goal and a few minutes a day: Lifespan builds your weekly steps and adapts every Sunday.',
    '4 à 12 semaines': '4 to 12 weeks',
    'Versions 2 minutes': '2-minute versions',
    'Bilan du dimanche': 'Sunday review',
    'Progression de la semaine': 'This week\'s progress',
    'Missions du plan aujourd\'hui': 'Today\'s plan missions',
    'Focus': 'Focus',
    'Aucune mission du plan prévue aujourd\'hui : profite de cette journée plus légère.': 'No plan mission scheduled today: enjoy this lighter day.',
    'Prochaine étape': 'Next step',
    'Arrêter ce plan guidé ? Tes coches et ton XP déjà gagnés sont conservés.': 'Stop this guided plan? Your completed checkmarks and earned XP will be kept.',
    'Confirmer l\'arrêt': 'Confirm stop',
    'Arrêter le plan': 'Stop plan',
    'Modifier mon plan': 'Edit my plan',
    'Plan arrêté': 'Plan stopped',
    // Bilan du dimanche
    'Rendez-vous hebdomadaire': 'Weekly check-in',
    'Taux de réussite': 'Success rate',
    'Fais le point en 30 secondes pour adapter la semaine prochaine à ta vraie vie.': 'Take 30 seconds to review your week and adapt next week to real life.',
    'Ce qui a marché': 'What worked',
    'Chaque petite action compte, même une version 2 minutes.': 'Every small action counts, even a 2-minute version.',
    'Ce qui a bloqué': 'What got in the way',
    'Aucun blocage majeur détecté sur tes missions.': 'No major blocker detected on your missions.',
    'Comment te sens-tu en cette fin de semaine ?': 'How do you feel at the end of this week?',
    'Humeur de la semaine': 'Weekly mood',
    'Focus de la semaine suivante (+5 XP par mission)': 'Next week\'s focus (+5 XP per mission)',
    'Focus de la semaine suivante': 'Next week\'s focus',
    'Aucun focus': 'No focus',
    'Proposition pour la semaine prochaine': 'Suggestion for next week',
    'Valider': 'Confirm',
    'Bilan enregistré · belle semaine !': 'Review saved · have a great week!'
  });

  const STEP_EN = { But: 'Goal', Domaines: 'Areas', Temps: 'Time', Rythme: 'Pace', 'Durée': 'Duration' };
  const UNIT_EN = {
    'min/sem': 'min/wk', 'h/sem': 'h/wk', 'pas/j': 'steps/day', 'h/nuit': 'h/night', 'h/j': 'h/day',
    'portions/j': 'servings/day', 'portions/sem': 'servings/wk', 'verres/sem': 'drinks/wk', 'cig/j': 'cig/day'
  };
  (LS.I18N_EN_PATTERNS = LS.I18N_EN_PATTERNS || []).unshift(
    [/^Étape (\d+) sur (\d+)$/, 'Step $1 of $2'],
    [/^(\d+)\. (But|Domaines|Temps|Rythme|Durée)$/, (_, n, s) => n + '. ' + (STEP_EN[s] || s)],
    [/^Choisis de 1 à (\d+) domaines prioritaires\.$/, 'Choose 1 to $1 priority areas.'],
    [/^(\d+) min \/ jour$/, '$1 min / day'],
    [/^(\d+) j\/sem$/, '$1 d/wk'],
    [/^S(\d+)$/, 'W$1'],
    [/^S(\d+)\/(\d+)$/, 'W$1/$2'],
    [/^Semaine (\d+) \/ (\d+)$/, 'Week $1 / $2'],
    [/^Prochaine étape · Semaine (\d+)$/, 'Next step · Week $1'],
    [/^(\d+) \/ (\d+) cette semaine$/, '$1 / $2 this week'],
    [/^1 bilan fait$/, '1 review done'],
    [/^(\d+) bilans faits$/, '$1 reviews done'],
    [/^(\d+) \/ (\d+) missions accomplies$/, '$1 / $2 missions completed'],
    [/^Taux de réussite : (\d+) %$/, 'Success rate: $1%'],
    [/^([\d.,]+) (min\/sem|h\/sem|pas\/j|h\/nuit|h\/j|portions\/j|portions\/sem|verres\/sem|cig\/j)$/, (_, v, u) => v.replace(',', '.') + ' ' + (UNIT_EN[u] || u)],
    [/^(.+) · (\d+\/\d+)$/, (_, lbl, ratio) => (LS.I18N_EN[lbl] || lbl) + ' · ' + ratio]
  );
  LS.I18N_EN_PATTERNS.push(
    [/^Cocher : (.+)$/, (_, s) => 'Check: ' + (LS.I18N_EN[s] || s)],
    [/^Décocher : (.+)$/, (_, s) => 'Uncheck: ' + (LS.I18N_EN[s] || s)]
  );
  /* ---------- fin P2 ---------- */
})(typeof window !== 'undefined' ? window : globalThis);
