/* Lifespan — anglais : scène peinte, Voyage, moments de cinéma. */
(function () {
  const LS = window.LS = window.LS || {};
  Object.assign((LS.I18N_EN = LS.I18N_EN || {}), {
    'Le Voyage': 'The Journey', 'Lancer le voyage': 'Start the journey', 'Mettre en pause': 'Pause', 'Âge dans le voyage': 'Age in the journey',
    'Le printemps': 'Spring', "L'été": 'Summer', "L'automne": 'Autumn', "L'hiver": 'Winter', 'Pas plus doux': 'Gentler pace', 'Âge attendu': 'Expected age', 'an(s) en santé': 'healthy yr(s)',
    "Trait plein : années en bonne santé. Trait clair : jusqu'à l'âge attendu. Ce sont des moyennes, pas des dates.": 'Solid line: years in good health. Light line: up to expected age. These are averages, not dates.',
    'Des années en bonne santé devant toi. Change une habitude plus bas et regarde le paysage répondre.': 'Healthy years ahead of you. Change a habit below and watch the landscape respond.',
    'Le pas ralentit un peu. Change une habitude plus bas pour prolonger la belle saison.': 'The pace slows a little. Change a habit below to make the good season last.',
    "Le temps de souffler : c'est l'âge attendu, en moyenne. Beaucoup continuent la route.": 'Time to catch your breath: this is the expected age, on average. Many people keep walking.',
    'Les deux chemins avancent ensemble. Leur écart se creuse plus loin.': 'Both paths move together. The gap widens further on.', 'Les deux chemins avancent ensemble.': 'Both paths move together.',
    "Avec ces changements, le pas reste vif ici. Avec les habitudes d'aujourd'hui, il a déjà ralenti.": "With these changes, the pace is still brisk here. With today's habits, it has already slowed.",
    'Avec ce scénario, le pas ralentit plus tôt. Essaie un autre réglage.': 'In this scenario the pace slows sooner. Try another setting.',
    'Encore du chemin : ces années-là viennent de tes nouvelles habitudes.': 'More road ahead: these years come from your new habits.', 'Le pas est plus doux, mais la route continue.': 'The pace is gentler, but the road goes on.',
    'La Brume s’endort enfin. Le ciel te remercie.': 'The Mist is asleep at last. The sky thanks you.', 'Continuer': 'Continue', 'Tes jambes te remercient.': 'Your legs thank you.', 'Un peu plus de force, pierre après pierre.': 'A little stronger, stone by stone.', 'De quoi tenir la route.': 'Fuel for the road.', 'Le repos éclaircit les idées.': 'Rest clears the mind.',
    'Une respiration, et le monde ralentit.': 'One breath, and the world slows down.', 'On avance mieux à plusieurs.': 'We go further together.', 'Tout est fait pour aujourd’hui. Regarde la vue.': 'All done for today. Enjoy the view.'
  });
  (LS.I18N_EN_PATTERNS = LS.I18N_EN_PATTERNS || []).push([/^Sentier : arche atteinte, (\d+) lanternes? allumées?$/, 'Path: arch reached, $1 lantern(s) lit'], [/^Sentier : (\d+) lanternes? sur (\d+)$/, 'Path: $1 of $2 lanterns lit']);
})();
