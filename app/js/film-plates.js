/* Lifespan — manifeste des plans rendus (docs/PLANS-FILM.md). Une clé absente = scène dessinée par code.
   loopFrom : après la première lecture, la boucle reprend à cette seconde (l'entrée n'est jouée qu'une fois).
   who : 'm' ou 'f' quand le héros est bien reconnaissable ; un plan de l'autre genre est alors écarté (voir film.js).
   Version féminine d'un plan : même clé précédée de « f: », fichier « f-<nom>.mp4 ». */
// Une scène se joue une fois puis reste sur sa dernière image ; seul le Voyage tourne en boucle.
(function (r) {
  const LS = (r.LS = r.LS || {}), P = (n, x) => Object.assign({ src: 'assets/film/' + n + '.mp4', poster: 'assets/film/' + n + '.webp', first: 'assets/film/' + n + '-0.webp' }, x), M = { who: 'm', loop: false }, L = { who: 'm' }, once = { who: 'm', loop: false }, hit = (t) => ({ who: 'm', loop: false, impact: t });
  LS.FilmPlates = {
    home: P('prairie', M), portrait: P('portrait', M),
    'classic/monde1': P('monde-classic', M), tower: P('monde-tower', { loop: false }), trail: P('monde-trail', M), space: P('monde-space', M), garden: P('monde-garden', { loop: false }),
    'voyage/spring': P('voyage-spring', L), 'voyage/summer': P('voyage-summer', L), 'voyage/autumn': P('voyage-autumn', L), 'voyage/winter': P('voyage-winter', L),
    'act/vigueur': P('act-vigueur', once), 'act/force': P('act-force', once), 'act/vitalite': P('act-vitalite', once), 'act/esprit': P('act-etude', once), 'act/sommeil': P('act-esprit', M),
    'act/calme': P('act-calme', once), 'act/lien': P('act-lien', once), 'act/sommet': P('act-sommet', once),
    'adv/classic/1': P('monde-classic', M), 'adv/tower/0': P('monde-tower', { loop: false }), 'adv/trail/0': P('monde-trail', M), 'adv/space/0': P('monde-space', M), 'adv/garden/0': P('monde-garden', { loop: false }),
    'adv/gardien': P('adv-gardien', { loop: false }), 'adv/paix': P('adv-paix', { loop: false }), 'adv/tresor': P('adv-tresor', once),
    'adv/de': P('adv-de', { loop: false }), // le dé s'arrête, face vierge : le jeu écrit le résultat
    // Monstres de la Chasse : la rencontre finit sur une boucle de repos (loopFrom)
    'mon/golem/rencontre': P('mon-golem-rencontre', { loopFrom: 3.13 }), 'mon/golem/defaite': P('mon-golem-defaite', { loop: false }),
    'mon/hibou/rencontre': P('mon-hibou-rencontre', { loopFrom: 3.79 }), 'mon/hibou/defaite': P('mon-hibou-defaite', { loop: false }),
    'mon/dragon/rencontre': P('mon-dragon-rencontre', { loopFrom: 3.79 }), 'mon/dragon/defaite': P('mon-dragon-defaite', { loop: false }),
    'mon/sirop/rencontre': P('mon-sirop-rencontre', { loopFrom: 3.59 }), 'mon/sirop/defaite': P('mon-sirop-defaite', { loop: false }),
    'mon/tempete/rencontre': P('mon-tempete-rencontre', { loopFrom: 3.71 }), 'mon/tempete/defaite': P('mon-tempete-defaite', { loop: false }),
    'mon/pieuvre/rencontre': P('mon-pieuvre-rencontre', { loopFrom: 2.75 }), 'mon/pieuvre/defaite': P('mon-pieuvre-defaite', { loop: false }),
    'mon/voleur/rencontre': P('mon-voleur-rencontre', { loopFrom: 3.05 }), 'mon/voleur/defaite': P('mon-voleur-defaite', { loop: false }),
    'mon/ombre/rencontre': P('mon-ombre-rencontre', { loopFrom: 3.92 }), 'mon/ombre/defaite': P('mon-ombre-defaite', { loop: false }),
    'mon/rouille/rencontre': P('mon-rouille-rencontre', { loopFrom: 3.8 }), 'mon/rouille/defaite': P('mon-rouille-defaite', { loop: false }),
    'mon/brume/rencontre': P('mon-brume-rencontre', { loopFrom: 3.75 }), 'mon/brume/defaite': P('adv-paix', { loop: false }),
    // Combat : « impact » = seconde où le coup touche dans le film (secousse, dégâts, barre)
    'atk/force': P('atk-force', hit(3.55)), 'atk/vigueur': P('atk-vigueur', hit(3.5)), 'atk/vitalite': P('atk-vitalite', hit(3.35)), 'atk/esprit': P('atk-esprit', hit(3.7)), 'atk/calme': P('atk-calme', hit(3.5)), 'atk/lien': P('atk-lien', hit(3.4)),
    'fin/critique': P('fin-critique', once), 'fin/reussite': P('fin-reussite', once), 'fin/echec': P('fin-echec', once), 'fin/maladresse': P('fin-maladresse', once),
    'coffre/commun': P('coffre-commun', { loop: false }), 'coffre/rare': P('coffre-rare', { loop: false }), 'coffre/legendaire': P('coffre-legendaire', { loop: false }),
    'corps/1': P('corps-1', once), 'corps/2': P('corps-2', once), 'corps/3': P('corps-3', M), 'humeur/fatigue': P('humeur-fatigue', M), 'humeur/triomphe': P('humeur-triomphe', M),
    'adv/camp': P('act-vitalite', once), 'adv/epreuve': P('act-force', once), 'adv/rencontre': P('act-lien', once), 'adv/repos': P('act-esprit', M)
  };
})(typeof window !== 'undefined' ? window : globalThis);
