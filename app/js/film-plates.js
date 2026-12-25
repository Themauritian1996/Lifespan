/* Lifespan — manifeste des plans rendus (docs/PLANS-FILM.md). Une clé absente = scène dessinée par code.
   hit, poke : [début, fin ?, vitesse ?] en secondes, passages rejoués quand le monstre reçoit un coup ou est touché du doigt.
   who : 'm' ou 'f' quand le héros est bien reconnaissable ; un plan de l'autre genre est alors écarté (voir film.js).
   Version féminine d'un plan : même clé précédée de « f: », fichier « f-<nom>.mp4 ». */
// Une scène se joue une fois puis reste sur sa dernière image ; seul le Voyage tourne en boucle.
(function (r) {
  const LS = (r.LS = r.LS || {}), P = (n, x) => Object.assign({ src: 'assets/film/' + n + '.mp4', poster: 'assets/film/' + n + '.webp', first: 'assets/film/' + n + '-0.webp' }, x), M = { who: 'm', loop: false }, L = { who: 'm' }, once = { who: 'm', loop: false }, hit = (t) => ({ who: 'm', loop: false, impact: t });
  LS.FilmPlates = {
    home: P('prairie', M), portrait: P('portrait', M), 'f:portrait': P('f-act-force', { loop: false }), 'f:corps/1': P('f-act-force', { loop: false }), 'f:corps/2': P('f-act-force', { loop: false }), 'f:corps/3': P('f-act-force', { loop: false }),
    'f:act/force': P('f-act-force', { loop: false }), 'f:act/vitalite': P('f-act-vitalite', { loop: false }),
    'classic/monde1': P('monde-classic', M), tower: P('monde-tower', { loop: false }), trail: P('monde-trail', M), space: P('monde-space', M), garden: P('monde-garden', { loop: false }),
    'voyage/spring': P('voyage-spring', L), 'voyage/summer': P('voyage-summer', L), 'voyage/autumn': P('voyage-autumn', L), 'voyage/winter': P('voyage-winter', L),
    'act/vigueur': P('act-vigueur', once), 'act/force': P('act-force', once), 'act/vitalite': P('act-vitalite', once), 'act/esprit': P('act-etude', once), 'act/sommeil': P('act-esprit', M),
    'act/calme': P('act-calme', once), 'act/lien': P('act-lien', once), 'act/sommet': P('act-sommet', once),
    'adv/classic/1': P('monde-classic', M), 'adv/tower/0': P('monde-tower', { loop: false }), 'adv/trail/0': P('monde-trail', M), 'adv/space/0': P('monde-space', M), 'adv/garden/0': P('monde-garden', { loop: false }),
    'adv/gardien': P('adv-gardien', { loop: false }), 'adv/paix': P('adv-paix', { loop: false }), 'adv/tresor': P('adv-tresor', once),
    'adv/de': P('adv-de', { loop: false }), // le dé s'arrête, face vierge : le jeu écrit le résultat
    // Monstres de la Chasse : la rencontre se joue une fois et reste sur sa dernière image, celle du repos. Les réactions sont dans le même film (reel.js)
    'mon/golem/rencontre': P('mon-golem-scene', { loop: false, hit: [1.15], poke: [2.25] }), 'mon/golem/defaite': P('mon-golem-defaite', { loop: false }),
    'mon/hibou/rencontre': P('mon-hibou-scene', { loop: false, hit: [1.15], poke: [1.9] }), 'mon/hibou/defaite': P('mon-hibou-defaite', { loop: false }),
    'mon/dragon/rencontre': P('mon-dragon-scene', { loop: false, hit: [2.45], poke: [3.4] }), 'mon/dragon/defaite': P('mon-dragon-defaite', { loop: false }),
    'mon/sirop/rencontre': P('mon-sirop-scene', { loop: false, hit: [2.2], poke: [3.1] }), 'mon/sirop/defaite': P('mon-sirop-defaite', { loop: false }),
    'mon/tempete/rencontre': P('mon-tempete-scene', { loop: false, hit: [1.2], poke: [2.45] }), 'mon/tempete/defaite': P('mon-tempete-defaite', { loop: false }),
    'mon/pieuvre/rencontre': P('mon-pieuvre-scene', { loop: false, hit: [1.9], poke: [3.2] }), 'mon/pieuvre/defaite': P('mon-pieuvre-defaite', { loop: false }),
    'mon/voleur/rencontre': P('mon-voleur-scene', { loop: false, hit: [0.15, 0, 1.35], poke: [1.9] }), 'mon/voleur/defaite': P('mon-voleur-defaite', { loop: false }),
    'mon/ombre/rencontre': P('mon-ombre-scene', { loop: false, hit: [1.95], poke: [2.9] }), 'mon/ombre/defaite': P('mon-ombre-defaite', { loop: false }),
    'mon/rouille/rencontre': P('mon-rouille-scene', { loop: false, hit: [1.4], poke: [2.3] }), 'mon/rouille/defaite': P('mon-rouille-defaite', { loop: false }),
    'mon/brume/rencontre': P('mon-brume-scene', { loop: false, hit: [0, 0, 1.7], poke: [2.5] }), 'mon/brume/defaite': P('adv-paix', { loop: false }),
    // Combat : « impact » = seconde où le coup touche dans le film (secousse, dégâts, barre)
    'atk/force': P('atk-force', hit(3.55)), 'atk/vigueur': P('atk-vigueur', hit(3.5)), 'atk/vitalite': P('atk-vitalite', hit(3.35)), 'atk/esprit': P('atk-esprit', hit(3.7)), 'atk/calme': P('atk-calme', hit(3.5)), 'atk/lien': P('atk-lien', hit(3.4)),
    'fin/critique': P('fin-critique', once), 'fin/reussite': P('fin-reussite', once), 'fin/echec': P('fin-echec', once), 'fin/maladresse': P('fin-maladresse', once),
    'coffre/commun': P('coffre-commun', { loop: false }), 'coffre/rare': P('coffre-rare', { loop: false }), 'coffre/legendaire': P('coffre-legendaire', { loop: false }),
    'corps/1': P('corps-1', once), 'corps/2': P('corps-2', once), 'corps/3': P('corps-3', M), 'humeur/fatigue': P('humeur-fatigue', M), 'humeur/triomphe': P('humeur-triomphe', M),
    'adv/camp': P('act-vitalite', once), 'adv/epreuve': P('act-force', once), 'adv/rencontre': P('act-lien', once), 'adv/repos': P('act-esprit', M),
    'repos/camp': { src: 'assets/film/repos-camp.webp', poster: 'assets/film/repos-camp.webp', loop: false }
  };
})(typeof window !== 'undefined' ? window : globalThis);
