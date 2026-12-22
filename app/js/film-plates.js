/* Lifespan — manifeste des plans rendus (docs/PLANS-FILM.md). Une clé absente = scène dessinée par code.
   loopFrom : après la première lecture, la boucle reprend à cette seconde (l'entrée n'est jouée qu'une fois).
   who : 'm' ou 'f' quand le héros est bien reconnaissable ; un plan de l'autre genre est alors écarté (voir film.js).
   Version féminine d'un plan : même clé précédée de « f: », fichier « f-<nom>.mp4 ». */
(function (r) {
  const LS = (r.LS = r.LS || {}), P = (n, x) => Object.assign({ src: 'assets/film/' + n + '.mp4', poster: 'assets/film/' + n + '.webp', first: 'assets/film/' + n + '-0.webp' }, x), M = { who: 'm' }, once = { who: 'm', loop: false }, hit = (t) => ({ who: 'm', loop: false, impact: t });
  LS.FilmPlates = {
    home: P('prairie', { loopFrom: 5, who: 'm' }), portrait: P('portrait', M),
    'classic/monde1': P('monde-classic', M), tower: P('monde-tower'), trail: P('monde-trail', M), space: P('monde-space', M), garden: P('monde-garden'),
    'voyage/spring': P('voyage-spring', M), 'voyage/summer': P('voyage-summer', M), 'voyage/autumn': P('voyage-autumn', M), 'voyage/winter': P('voyage-winter', M),
    'act/vigueur': P('act-vigueur', once), 'act/force': P('act-force', once), 'act/vitalite': P('act-vitalite', once), 'act/esprit': P('act-etude', once), 'act/sommeil': P('act-esprit', M),
    'act/calme': P('act-calme', once), 'act/lien': P('act-lien', once), 'act/sommet': P('act-sommet', once),
    'adv/classic/1': P('monde-classic', M), 'adv/tower/0': P('monde-tower'), 'adv/trail/0': P('monde-trail', M), 'adv/space/0': P('monde-space', M), 'adv/garden/0': P('monde-garden'),
    'adv/gardien': P('adv-gardien', { loop: false }), 'adv/paix': P('adv-paix', { loop: false }), 'adv/tresor': P('adv-tresor', once),
    'adv/de': P('adv-de', { loop: false }), // le dé s'arrête, face vierge : le jeu écrit le résultat
    // Combat : « impact » = seconde où le coup touche dans le film (secousse, dégâts, barre)
    'atk/force': P('atk-force', hit(3.55)), 'atk/vigueur': P('atk-vigueur', hit(3.5)), 'atk/vitalite': P('atk-vitalite', hit(3.35)), 'atk/esprit': P('atk-esprit', hit(3.7)), 'atk/calme': P('atk-calme', hit(3.5)), 'atk/lien': P('atk-lien', hit(3.4)),
    'fin/critique': P('fin-critique', once), 'fin/reussite': P('fin-reussite', once), 'fin/echec': P('fin-echec', once), 'fin/maladresse': P('fin-maladresse', once),
    'coffre/commun': P('coffre-commun', { loop: false }), 'coffre/rare': P('coffre-rare', { loop: false }), 'coffre/legendaire': P('coffre-legendaire', { loop: false }),
    'corps/1': P('corps-1', once), 'corps/2': P('corps-2', once), 'corps/3': P('corps-3', M), 'humeur/fatigue': P('humeur-fatigue', { who: 'm', loopFrom: 3.8 }), 'humeur/triomphe': P('humeur-triomphe', M),
    'adv/camp': P('act-vitalite', once), 'adv/epreuve': P('act-force', once), 'adv/rencontre': P('act-lien', once), 'adv/repos': P('act-esprit', M)
  };
})(typeof window !== 'undefined' ? window : globalThis);
