/* Lifespan — une image peinte par badge. APP.badgeImage(id) → chemin, jamais vide. Voir docs/CONTRATS-SCENES.md, lot V. */
(function (root) {
  const LS = (root.LS = root.LS || {}), APP = (LS.app = LS.app || {}), A = 'assets/film/', own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  // « sc:… » : scène de LS.Scenes, dans le genre du héros ; sinon nom de fichier
  const MAP = {
    first_profile: 'portrait', first_sim: 'voyage-spring', goal_set: 'sc:journal', checkin_1: 'sc:tension', custom_1: 'sc:legumes',
    streak_7: 'act-sommet', streak_30: 'humeur-triomphe', quest_10: 'coffre-commun', quest_50: 'coffre-rare', quest_200: 'coffre-legendaire', qstreak_7: 'sc:velo', qstreak_30: 'sc:force',
    perfect_day: 'sc:nature', perfect_week: 'sc:ami', level_5: 'sc:etirement', level_10: 'sc:course', gain_1: 'voyage-summer', gain_5: 'voyage-autumn',
    steps_10k: 'sc:marche', sleep_week: 'sc:sommeil', smoke_free_7: 'sc:tabac', progress: 'sc:repas', reminder: 'sc:calme', secure: 'monde-tower', backup: 'sc:eau', scientist: 'sc:ecran', boss_slayer: 'adv-paix'
  };
  // Tableaux où l'on reconnaît le héros : pour une héroïne, une scène à son image
  const HERS = { portrait: 'hero-heroine-visage', 'voyage-spring': 'sc:marche', 'voyage-summer': 'sc:nature', 'voyage-autumn': 'sc:velo', 'act-sommet': 'sc:course', 'humeur-triomphe': 'sc:force' };
  APP.badgeImage = (id) => {
    const g = LS.Film && LS.Film.genre ? LS.Film.genre() : 'x', mon = /^mon_([a-z]+)$/.exec(String(id));
    if (mon) return A + (LS.FilmPlates && !own(LS.FilmPlates, 'mon/' + mon[1] + '/defaite') || mon[1] === 'brume' ? 'adv-paix' : 'mon-' + mon[1] + '-defaite') + '.webp';
    let k = own(MAP, id) ? MAP[id] : 'prairie'; if (g === 'f' && own(HERS, k)) k = HERS[k];
    const sc = k.startsWith('sc:') && LS.Scenes ? LS.Scenes.image(k.slice(3), g) : ''; return sc || A + (k.startsWith('sc:') ? 'prairie' : k) + '.webp';
  };
})(typeof window !== 'undefined' ? window : globalThis);
