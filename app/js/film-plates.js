/* Lifespan — manifeste des plans rendus (docs/PLANS-FILM.md). Une clé absente = scène dessinée par code.
   loopFrom : après la première lecture, la boucle reprend à cette seconde (l'entrée n'est jouée qu'une fois). */
(function (r) {
  const LS = (r.LS = r.LS || {}), P = (n, x) => Object.assign({ src: 'assets/film/' + n + '.mp4', poster: 'assets/film/' + n + '.webp' }, x);
  LS.FilmPlates = {
    home: P('prairie', { loopFrom: 5 }),
    portrait: P('portrait'),
    'act/vigueur': P('act-vigueur', { loop: false }),
    'act/force': P('act-force', { loop: false }),
    'act/sommet': P('act-sommet', { loop: false })
  };
})(typeof window !== 'undefined' ? window : globalThis);
