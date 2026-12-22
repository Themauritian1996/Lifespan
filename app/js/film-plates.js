/* Lifespan — manifeste des plans rendus (docs/PLANS-FILM.md). Une clé absente = scène dessinée par code.
   loopFrom : après la première lecture, la boucle reprend à cette seconde (l'entrée n'est jouée qu'une fois). */
(function (r) {
  const LS = (r.LS = r.LS || {}), P = (n, x) => Object.assign({ src: 'assets/film/' + n + '.mp4', poster: 'assets/film/' + n + '.webp' }, x);
  LS.FilmPlates = {
    home: P('prairie', { loopFrom: 5 }),
    portrait: P('portrait'),
    'act/vigueur': P('act-vigueur', { loop: false }),
    'act/force': P('act-force', { loop: false }),
    'act/vitalite': P('act-vitalite', { loop: false }),
    'act/esprit': P('act-esprit'),
    'act/calme': P('act-calme', { loop: false }),
    'adv/gardien': P('adv-gardien', { loop: false }),
    'adv/tresor': P('adv-tresor', { loop: false }),
    'adv/de': P('adv-de', { loop: false }), // le dé s'arrête, face vierge : le jeu écrit le résultat
    'adv/camp': P('act-vitalite', { loop: false }),
    'adv/epreuve': P('act-force', { loop: false }),
    'adv/repos': P('act-esprit'),
    'act/sommet': P('act-sommet', { loop: false })
  };
})(typeof window !== 'undefined' ? window : globalThis);
