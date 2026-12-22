/* Lifespan — anglais santé, rapport, défis (N1/S1). Contrat : docs/CONTRATS-GAMIFICATION-PLAN.md */
(function (root) {
  const LS = (root.LS = root.LS || {});
  const EN = (LS.I18N_EN = LS.I18N_EN || {});
  /* ---- N1 : Health Connect, widget, rappels intelligents (app/js/app/health.js) ---- */
  Object.assign(EN, {
    'Santé et rappels': 'Health and reminders',
    'Connecter Health Connect': 'Connect Health Connect',
    'Mettre à jour': 'Update',
    'Déconnecter': 'Disconnect',
    'Rappel intelligent': 'Smart reminder',
    'Programmer ce rappel': 'Schedule this reminder',
    'Arrêter ce rappel': 'Stop this reminder',
    'Passer à': 'Switch to',
    'Rappel programmé': 'Reminder scheduled',
    'Autorise les notifications pour recevoir ce rappel': 'Allow notifications to get this reminder',
    'Health Connect connecté': 'Health Connect connected',
    'Bilan mis à jour.': 'Daily log updated.',
    'Rien de nouveau à ajouter.': 'Nothing new to add.',
    'Action impossible pour le moment.': 'This action is not possible right now.',
    'Installe ou mets à jour l\'app Health Connect depuis le Play Store, puis réessaie.': 'Install or update the Health Connect app from the Play Store, then try again.',
    'Health Connect n\'est pas disponible sur ce téléphone.': 'Health Connect is not available on this phone.',
    'Accès refusé. Tu peux l\'autoriser plus tard dans Health Connect.': 'Access denied. You can allow it later in Health Connect.',
    'Connecté. Pas, sommeil et minutes actives d\'hier et d\'aujourd\'hui remplissent ton bilan du jour, sans remplacer ce que tu as saisi toi-même.': 'Connected. Steps, sleep and active minutes from yesterday and today fill in your daily log, without replacing what you entered yourself.',
    'Dernière lecture :': 'Last read:',
    'Facultatif. Avec ton accord, Lifespan lit seulement tes pas, ton sommeil et tes minutes actives (hier et aujourd\'hui) pour remplir ton bilan du jour. Rien n\'est écrit dans Health Connect et rien n\'est envoyé ailleurs : tout reste sur ce téléphone.': 'Optional. With your consent, Lifespan only reads your steps, sleep and active minutes (yesterday and today) to fill in your daily log. Nothing is written to Health Connect and nothing is sent anywhere: everything stays on this phone.',
    'Coche quelques actions : Lifespan repérera l\'heure où tu es le plus efficace et te proposera un rappel à ce moment-là.': 'Tick off a few actions: Lifespan will spot the hour when you get the most done and suggest a reminder at that time.',
    'Rappel à': 'Reminder at',
    ', ton heure la plus efficace.': ', your most productive hour.',
    'Rappel quotidien programmé à': 'Daily reminder scheduled at',
    'Le rappel quotidien se programme dans l\'app Android.': 'The daily reminder can be scheduled in the Android app.',
    'Lifespan · ton heure la plus efficace': 'Lifespan · your most productive hour',
    'C\'est le moment où tu coches le plus d\'actions. On s\'y met ?': 'This is when you tick off the most actions. Shall we?',
    'jours de série': 'day streak',
    'missions': 'missions',
    'gels': 'freezes',
    'Ensuite': 'Next',
    'actions d\'aventure': 'adventure actions',
    'Tout est fait pour aujourd\'hui': 'All done for today',
    'Ouvre l\'app pour tes objectifs du jour': 'Open the app for today\'s goals',
    'Ton héros t\'attend au bord du chemin': 'Your hero is waiting by the path',
    'Un seul petit objectif suffit pour reprendre la route, à ton rythme.': 'One small goal is enough to get back on the road, at your own pace.',
    'Un coffre t\'attend': 'A chest is waiting for you',
    'Tu l\'as trouvé en route. Viens voir ce qu\'il contient.': 'You found it on the way. Come and see what is inside.',
    'Ton aventure peut continuer': 'Your adventure can go on',
    'Tes efforts t\'ont donné des actions prêtes à jouer.': 'Your efforts earned you actions ready to play.'
  });
  /* ---- fin N1 ---- */
  /* ---- S1 : rapport soignant et défis entre amis (app/js/app/report.js, challenge.js) ---- */
  Object.assign(EN, {
    'Rapport de suivi santé': 'Health follow-up report',
    'Rapport pour mon soignant': 'Report for my caregiver',
    'Un résumé clair à imprimer ou à enregistrer en PDF : résultats, plan, progression et sources. Ton prénom n\'y figure que si tu le demandes. Pas un avis médical.': 'A clear summary to print or save as a PDF: results, plan, progress and sources. Your first name appears only if you ask for it. Not medical advice.',
    'Ouvrir l\'aperçu': 'Open the preview',
    'Aperçu du rapport': 'Report preview',
    'Inclure mon prénom': 'Include my first name',
    'Imprimer / PDF': 'Print / PDF',
    'Télécharger': 'Download',
    'Partager le rapport': 'Share the report',
    'Impression indisponible : utilise Télécharger.': 'Printing unavailable: use Download.',
    'Rapport partagé.': 'Report shared.',
    'Rapport téléchargé.': 'Report downloaded.',
    'Téléchargement impossible.': 'Download failed.',
    'Édité le': 'Issued on',
    'Profil': 'Profile',
    'ans': 'years',
    'Pas un avis médical.': 'Not medical advice.',
    'Pas un avis médical. Estimations statistiques tirées de données de population, à discuter avec un professionnel de santé. Les valeurs sont déclarées par la personne et n\'ont pas été vérifiées.': 'Not medical advice. Statistical estimates drawn from population data, to be discussed with a healthcare professional. Values are self-reported and have not been verified.',
    'Résultats du simulateur': 'Simulator results',
    'Espérance de vie estimée': 'Estimated life expectancy',
    'Fourchette': 'Range',
    'Années en bonne santé': 'Healthy years',
    'Moyenne de la population': 'Population average',
    'Potentiel avec tous les leviers': 'Potential with all levers',
    'Leviers les plus utiles': 'Most useful levers',
    'Levier': 'Lever',
    'Gain estimé': 'Estimated gain',
    'Aucun résultat disponible.': 'No result available.',
    'Valeurs saisies': 'Entered values',
    'Variable': 'Variable',
    'Valeur': 'Value',
    'Plan en cours': 'Current plan',
    'Semaine': 'Week',
    'Début': 'Start',
    'Gain d\'espérance de vie visé :': 'Targeted life expectancy gain:',
    'Cibles': 'Targets',
    'Réalisé': 'Done',
    'Bilan du dimanche': 'Sunday review',
    'Accélérer': 'Speed up',
    'Garder le rythme': 'Keep the pace',
    'Ralentir': 'Slow down',
    'Refaire la semaine': 'Redo the week',
    'humeur': 'mood',
    'Habitudes (30 derniers jours)': 'Habits (last 30 days)',
    'Série en cours :': 'Current streak:',
    'jours': 'days',
    'Jours avec au moins une habitude :': 'Days with at least one habit:',
    'Habitude': 'Habit',
    'Jours réussis': 'Successful days',
    'Taux': 'Rate',
    'Aucune habitude cochée sur la période.': 'No habit ticked over the period.',
    'Bilans du jour': 'Daily logs',
    'jours renseignés': 'days logged',
    'Mesure': 'Measure',
    'Valeur moyenne': 'Average value',
    'Sommeil moyen': 'Average sleep',
    'Pas par jour (moyenne)': 'Steps per day (average)',
    'Minutes actives par jour (moyenne)': 'Active minutes per day (average)',
    'Humeur moyenne (sur 10)': 'Average mood (out of 10)',
    'Sources': 'Sources',
    'Document généré localement par Lifespan : aucune donnée n\'a été envoyée sur Internet.': 'Document generated locally by Lifespan: no data was sent over the Internet.',
    'Défis entre amis': 'Challenges with friends',
    'Lance un défi et partage son code à tes amis. Rien n\'est envoyé sur Internet : le code ne contient aucune donnée personnelle, et chacun suit sa propre progression.': 'Start a challenge and share its code with your friends. Nothing is sent over the Internet: the code holds no personal data, and everyone tracks their own progress.',
    'Aucun défi pour le moment.': 'No challenge yet.',
    'Créer un défi': 'Create a challenge',
    'Type': 'Type',
    'Durée': 'Duration',
    'Objectif (jours réussis)': 'Goal (successful days)',
    'Créer et obtenir le code': 'Create and get the code',
    'Rejoindre avec un code': 'Join with a code',
    'Rejoindre': 'Join',
    'Objectif :': 'Goal:',
    'jours réussis': 'successful days',
    'jours restants': 'days left',
    'Progression du défi': 'Challenge progress',
    'Code du défi': 'Challenge code',
    'Code du défi à partager': 'Challenge code to share',
    'Mon résultat': 'My result',
    'Mon code de résultat': 'My result code',
    'Comparer avec le code d\'un ami': 'Compare with a friend\'s code',
    'Comparer': 'Compare',
    'Copier': 'Copy',
    'Partager': 'Share',
    'Supprimer': 'Delete',
    'En cours': 'In progress',
    'Gagné !': 'Won!',
    'Terminé': 'Finished',
    'Sommeil': 'Sleep',
    'Alcool': 'Alcohol',
    'Tabac': 'Tobacco',
    'Alimentation': 'Nutrition',
    'Activité physique': 'Physical activity',
    'Stress': 'Stress',
    'Poids': 'Weight',
    'Mission': 'Mission',
    'Défi créé. Partage le code ci-dessous à tes amis.': 'Challenge created. Share the code below with your friends.',
    'Défi rejoint. À toi de jouer !': 'Challenge joined. Your turn!',
    'Défi supprimé.': 'Challenge deleted.',
    'Code copié.': 'Code copied.',
    'Copie impossible : sélectionne le code à la main.': 'Copy failed: select the code by hand.',
    'Ce code n\'est pas valide : vérifie qu\'il est complet.': 'This code is not valid: check that it is complete.',
    'Ce code semble corrompu : vérifie chaque caractère.': 'This code looks corrupted: check every character.',
    'Ce code n\'est pas valide.': 'This code is not valid.',
    'Tu participes déjà à ce défi.': 'You are already in this challenge.',
    '5 défis actifs au maximum : termine ou supprime un défi.': 'At most 5 active challenges: finish or delete one.',
    'Ce code de résultat vient d\'un autre défi.': 'This result code comes from another challenge.',
    'Action impossible pour le moment.': 'This action is not possible right now.',
    'Égalité parfaite !': 'Perfect tie!',
    'Tu es en avance.': 'You are ahead.',
    'Ton ami a de l\'avance : accroche-toi !': 'Your friend is ahead: hang in there!',
    'Toi :': 'You:',
    'Ton ami :': 'Your friend:'
  });
  /* ---- fin S1 ---- */
})(typeof window !== 'undefined' ? window : globalThis);

/* Restes relevés par le parcours en anglais. */
(function () {
  const LS = (window.LS = window.LS || {});
  const DAYS = { lundi: 'Monday', mardi: 'Tuesday', mercredi: 'Wednesday', jeudi: 'Thursday', vendredi: 'Friday', samedi: 'Saturday', dimanche: 'Sunday' };
  LS.I18N_EN = Object.assign(LS.I18N_EN || {}, {
    'Tu vas recevoir un e-mail pour choisir un nouveau mot de passe. À la connexion suivante, ton': 'You will receive an e-mail to choose a new password. The next time you sign in, your',
    'code de récupération': 'recovery code', 'te sera demandé pour déverrouiller tes données chiffrées.': 'will be asked to unlock your encrypted data.',
    'Confirmer le code': 'Confirm the code', 'Santé': 'Health', "Active d'abord un rappel (check-in ou quête)": 'Turn on a reminder first (check-in or quest)',
    'Âge attendu : historique et projections': 'Expected age: history and projections'
  });
  (LS.I18N_EN_PATTERNS = LS.I18N_EN_PATTERNS || []).push(
    [/^Niveau (\d+) · (.+)$/, (m, n, r) => 'Level ' + n + ' · ' + (LS.I18N_EN[r] || r)],
    [/^XP par jour : (.+)$/, (m, a) => 'XP per day: ' + a.replace(/lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche/g, (d) => DAYS[d])]
  );
})();

(function () {
  const LS = (window.LS = window.LS || {});
  const d = (w) => (LS.I18N_EN && LS.I18N_EN[w]) || w;
  Object.assign(LS.I18N_EN, { 'Arrêt': 'Time quit', 'PM2,5': 'PM2.5' });
  LS.I18N_EN_PATTERNS.push(
    [/^(\S+) (\d+) · (\S+)$/, (m, a, n, b) => d(a) + ' ' + n + ' · ' + d(b)],
    [/^(\d+) (.+) accomplies$/, (m, n, a) => n + ' ' + d(a) + ' completed'],
    [/^, (\d+) habitude\(s\) tenue\(s\)$/, ', $1 habit(s) kept'],
    [/^Jardin zen \(my way\)$/, 'Zen garden (my way)'],
    [/^Accessory · (.+)$/, (m, a) => 'Accessory · ' + d(a)],
    [/(\d) %/g, '$1%'] // format anglais : pas d'espace avant %
  );
})();

/* Messages et boîtes de confirmation des réglages, quêtes et univers. */
(function () {
  const LS = (window.LS = window.LS || {});
  const d = (w) => LS.I18N_EN[w] || w;
  Object.assign(LS.I18N_EN, {
    'Hors ligne : les changements seront envoyés au retour du réseau': 'Offline: changes will be sent when the network is back', 'Connecté': 'Signed in',
    'Notifications autorisées.': 'Notifications allowed.', 'Notifications bloquées : réautorise-les dans les réglages du navigateur.': 'Notifications blocked: allow them again in your browser settings.',
    'Une sauvegarde permet de changer de téléphone sans rien perdre.': 'A backup lets you change phones without losing anything.',
    'Avec un compte, tes données sont déjà sauvegardées en ligne (chiffrées) ; un fichier reste utile comme copie de secours.': 'With an account your data is already backed up online (encrypted); a file is still useful as a spare copy.',
    'Tu resteras connecté·e sur cet appareil': 'You will stay signed in on this device', 'Mot de passe demandé à la prochaine ouverture': 'Password required next time you open the app',
    'Le nouveau mot de passe doit contenir au moins 8 caractères.': 'The new password must be at least 8 characters long.',
    'Coffre activé : tes données sont chiffrées': 'Vault on: your data is encrypted', 'Code désactivé': 'Code turned off',
    'Voici à quoi ressemblera ton rappel.': 'This is what your reminder will look like.', 'Notifications refusées dans les réglages du téléphone': 'Notifications denied in the phone settings',
    'Ce navigateur ne gère pas les notifications': 'This browser does not support notifications', 'Notifications non autorisées': 'Notifications not allowed',
    'Texte sélectionné : copie-le avec Ctrl+C': 'Text selected: copy it with Ctrl+C', "Colle le contenu d'une sauvegarde Lifespan": 'Paste the contents of a Lifespan backup',
    "Ce fichier n'est pas une sauvegarde Lifespan valide.": 'This file is not a valid Lifespan backup.',
    "Ce fichier n'est pas une sauvegarde Lifespan valide. Vérifie qu'il vient bien de « Exporter une sauvegarde ».": 'This file is not a valid Lifespan backup. Check that it comes from “Export a backup”.',
    'Enregistrement chiffré impossible sur ce navigateur': 'Encrypted saving is not possible in this browser',
    'Coffre illisible : les données chiffrées de cet appareil sont abîmées.': 'Unreadable vault: the encrypted data on this device is damaged.',
    'Sélectionne le code pour le copier': 'Select the code to copy it', 'Note ta journée en 30 secondes (+20 XP).': 'Rate your day in 30 seconds (+20 XP).',
    'Rôle': 'Role', 'règles': 'rules',
    'Remettre à zéro XP, badges, quêtes, check-ins, pièces et compagnon de ce profil ? Le plan et les défis sont gardés.': 'Reset XP, badges, quests, check-ins, coins and companion for this profile? The plan and challenges are kept.'
  });
  LS.I18N_EN_PATTERNS.unshift(
    [/^Supprimer définitivement « (.+) » et son historique \?$/, 'Permanently delete “$1” and their history?'],
    [/^Univers « (.+) » appliqué$/, (m, a) => 'Universe “' + d(a) + '” applied'],
    [/^Tu as déjà (\d+) univers : supprimes-en un pour en créer un autre\.$/, 'You already have $1 universes: delete one to create another.'],
    [/^Métaphore : une valeur de la liste \((.+)\)\.?$/, 'Metaphor: one value from the list ($1).'],
    [/^(.+) : texte de (\d+) caractères au plus, sans caractère spécial invisible\.$/, (m, a, n) => d(a) + ': at most ' + n + ' characters, with no invisible special characters.'],
    [/^Mot « (.+) » : (\d+) caractères au plus\.$/, 'Word “$1”: at most $2 characters.'],
    [/^Rang (\d+) : (\d+) caractères au plus\.$/, 'Rank $1: at most $2 characters.'],
    [/^(Quête du jour|Rattrapage réussi) · \+(.+)$/, (m, a, b) => (a === 'Quête du jour' ? 'Daily quest' : 'Caught up') + ' · +' + b],
    [/^(\d+) (habitudes?|quêtes?) (validées|faites)$/, (m, n, a) => n + ' ' + (a.startsWith('quête') ? 'quest(s)' : 'habit(s)') + ' done'],
    [/^(\d+) journées? parfaites?$/, '$1 perfect day(s)'],
    [/^(\d+) (\S+) gagnés$/, (m, n, a) => n + ' ' + d(a) + ' earned'],
    [/^(\d+) \/ (\d+) · terminé$/, '$1 / $2 · done']
  );
})();
