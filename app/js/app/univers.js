/* Lifespan — T6 — univers gamifiés, thème « liquide », créateur d'univers. Partie de LS.app (docs/CONTRATS-V4.md).
   Partie pure (LS.Univers) : catalogue, couleurs et contraste, palette dérivée, validation stricte. Testée par tests/univers.test.mjs.
   Partie interface : fournisseurs APP.word / APP.universe, attribut data-universe, jetons en ligne d'un univers créé,
   panneau « Univers » des Réglages (APP.universePanel, appelé par sheets.js).
   Sécurité : aucun code saisi n'est exécuté ; seules des couleurs #rrggbb validées deviennent des jetons CSS ;
   tout texte saisi passe par esc() avant affichage. */
(function (root) {
  const LS = (root.LS = root.LS || {});

  /* =========================================================
     DONNÉES : clés du vocabulaire, métaphores, catalogue
     ========================================================= */
  const KEYS = ['xp', 'level', 'rank', 'quest', 'quests', 'streak', 'badge', 'challenge', 'perfect_day', 'habit', 'progress'];
  const KEY_LABELS = {
    xp: 'Points gagnés (XP)', level: 'Niveau', rank: 'Rang', quest: 'Quête (une)', quests: 'Quêtes (plusieurs)', streak: 'Série de jours',
    badge: 'Badge', challenge: 'Défi', perfect_day: 'Journée parfaite', habit: 'Habitude', progress: 'Nom de l\'avancée'
  };
  const METAPHORS = ['classic', 'tower', 'trail', 'space', 'garden'];
  const METAPHOR_LABELS = { classic: 'Niveaux (classique)', tower: 'Gravir une tour', trail: 'Avancer sur une piste', space: 'Monter en orbite', garden: 'Faire pousser un jardin' };
  const LIMITS = { name: 40, role: 60, decor: 80, word: 24, rank: 30, ranksMin: 1, ranksMax: 20, custom: 12, importChars: 20000 };
  const TOKENS = ['bg', 'bg-dot', 'surface', 'surface-2', 'surface-3', 'line', 'line-strong', 'text', 'text-2', 'muted', 'faint', 'accent', 'accent-ink', 'accent-soft'];
  // Ambiance : types de particules (même liste que APP.FX_PARTICLES de core.js) et valeurs par défaut selon la métaphore.
  const FX_PARTICLES = ['bubbles', 'sparks', 'dust', 'stars', 'petals', 'none'];
  const FX_PARTICLE_LABELS = { bubbles: 'Bulles', sparks: 'Étincelles', dust: 'Poussière', stars: 'Étoiles', petals: 'Pétales', none: 'Aucune' };
  const FX_INTENSITY_LABELS = ['Calme', 'Normale', 'Vive'];
  const FX_DEFAULT = { classic: 'bubbles', tower: 'sparks', trail: 'dust', space: 'stars', garden: 'petals' };
  const fxDefault = (metaphor) => ({ particles: FX_DEFAULT[metaphor] || 'bubbles', intensity: 1 });
  // Version tolérante (affichage) : toute valeur inconnue est remplacée par le défaut.
  function fxClean(f, metaphor) {
    const d = fxDefault(metaphor), o = f && typeof f === 'object' ? f : {};
    return { particles: FX_PARTICLES.includes(o.particles) ? o.particles : d.particles, intensity: o.intensity === 0 || o.intensity === 1 || o.intensity === 2 ? o.intensity : d.intensity };
  }
  const DOT = { dark: 'rgba(255, 255, 255, 0.045)', light: 'rgba(0, 0, 0, 0.06)' };

  // Palettes : mêmes valeurs que app/css/univers.css (vérifié par tests/univers.test.mjs). Classique = styles.css.
  const pal = (bg, surface, s2, s3, line, lineStrong, text, text2, muted, faint, accent, ink, soft, mode) =>
    ({ bg, 'bg-dot': DOT[mode], surface, 'surface-2': s2, 'surface-3': s3, line, 'line-strong': lineStrong, text, 'text-2': text2, muted, faint, accent, 'accent-ink': ink, 'accent-soft': soft });
  // Régions 3D nommées par univers : 5 régions couvrant les rangs 1–11 sans trou (1–2, 3–4, 5–6, 7–8, 9–11).
  const WORLD_SPANS = [[1, 2], [3, 4], [5, 6], [7, 8], [9, 11]];
  const mkWorld = (uid, idx, name, en, mood, biome, props, sky, fog, palette) => ({
    id: uid + '-' + (idx + 1), index: idx, ranks: WORLD_SPANS[idx].slice(), minRank: WORLD_SPANS[idx][0], maxRank: WORLD_SPANS[idx][1],
    name, en, mood, biome, props: props.slice(), sky: Object.assign({}, sky), fog: Object.assign({}, fog), palette: Object.assign({}, palette)
  });
  const cloneWorld = (w) => ({
    id: w.id, index: w.index, ranks: w.ranks.slice(), minRank: w.minRank, maxRank: w.maxRank,
    name: w.name, en: w.en, mood: w.mood, biome: w.biome, props: w.props.slice(),
    sky: Object.assign({}, w.sky), fog: Object.assign({}, w.fog), palette: Object.assign({}, w.palette)
  });
  const PRESETS = [
    {
      id: 'classic', name: 'Classique', metaphor: 'classic', role: 'Scientifique de ta propre vie', decor: 'Laboratoire sobre, matrice de points',
      fx: { particles: 'bubbles', intensity: 1 },
      words: { xp: 'XP', level: 'Niveau', rank: 'Titre', quest: 'Quête', quests: 'Quêtes', streak: 'Série', badge: 'Badge', challenge: 'Défi', perfect_day: 'Journée parfaite', habit: 'Habitude', progress: 'Niveau' },
      ranks: ['Éveil', 'Initié·e', 'Explorateur·rice', 'Régulier·ère', 'Athlète du quotidien', 'Stratège', 'Architecte de vie', 'Maître du temps', 'Légende', 'Légende vivante'],
      worlds: [
        mkWorld('classic', 0, 'Clairière des Premiers Relevés', 'First-Survey Clearing', 'Matin clair sur les tables de mesure', 'clearing', ['pillars', 'desk', 'grass', 'prism'],
          { top: '#5d9ce6', bot: '#d7ecff', tint: '#ffe3b3', clouds: 3 }, { color: '#cde4f8', near: 15, far: 44 },
          { ground: '#78b874', groundDeep: '#3d6d47', rock: '#98a6b8', foliage: '#56c271', accent: '#ff5247', water: '#53b8e8' }),
        mkWorld('classic', 1, 'Terrasse des Cadrans Solaires', 'Sundial Terrace', 'Dalles blanches et ombres dorées', 'terrace', ['pillars', 'sundial', 'pool', 'arches'],
          { top: '#3f87de', bot: '#f4e4c8', tint: '#ffd28a', clouds: 2 }, { color: '#eadcc6', near: 16, far: 46 },
          { ground: '#d8d2c5', groundDeep: '#8c857a', rock: '#b9b3a8', foliage: '#64b878', accent: '#ff5a36', water: '#49b6e6' }),
        mkWorld('classic', 2, 'Verrière des Équilibres', 'Equilibrium Conservatory', 'Coupoles claires et jardins suspendus', 'conservatory', ['pillars', 'dome', 'shrubs', 'rings'],
          { top: '#2f8fa8', bot: '#c9f0e8', tint: '#a8f0dc', clouds: 3 }, { color: '#bde8e0', near: 14, far: 42 },
          { ground: '#5fa882', groundDeep: '#2e5e48', rock: '#95b4b0', foliage: '#45cc8a', accent: '#ff4f5e', water: '#44c8d8' }),
        mkWorld('classic', 3, 'Promontoire des Méridiens', 'Meridian Overlook', 'Grand vent pur au-dessus des nuages', 'overlook', ['pillars', 'astrolabe', 'rings', 'cliffs'],
          { top: '#2c56b8', bot: '#f2c59b', tint: '#ffb36b', clouds: 4 }, { color: '#e2be9e', near: 15, far: 48 },
          { ground: '#9694a8', groundDeep: '#504e63', rock: '#75738a', foliage: '#68b588', accent: '#ff6240', water: '#589ce0' }),
        mkWorld('classic', 4, 'Citadelle du Temps Clair', 'Clear-Time Citadel', 'Phare cristallin entre ciel et horizon', 'citadel', ['pillars', 'dome', 'rings', 'beacon', 'pool'],
          { top: '#1f3f98', bot: '#ffe0a8', tint: '#ffd46b', clouds: 2 }, { color: '#eed3ab', near: 17, far: 52 },
          { ground: '#e4dfd6', groundDeep: '#8e8896', rock: '#c4bfd0', foliage: '#5ec996', accent: '#ff3b30', water: '#5cc8ff' })
      ],
      palette: {
        dark: pal('#141d2e', '#1c2740', '#26334f', '#32415f', '#33425f', '#4d5f80', '#f6f1e1', '#d8d8cd', '#a3afc2', '#67758f', '#9ed48a', '#13210f', 'rgba(158, 212, 138, 0.16)', 'dark'),
        light: pal('#e6f0ee', '#fffdf6', '#f3f2e4', '#e5e8d6', '#d6dccb', '#a9b5a0', '#23352f', '#3c4f47', '#55665d', '#9aa79c', '#2f7048', '#fffdf6', 'rgba(47, 112, 72, 0.12)', 'light')
      }
    },
    {
      id: 'knight', name: 'Chevalier & la Tour', metaphor: 'tower', role: 'Chevalier·ère en ascension', decor: 'Tour de pierre aux bannières dorées',
      fx: { particles: 'sparks', intensity: 1 },
      words: { xp: 'Gloire', level: 'Palier', rank: 'Grade', quest: 'Mission', quests: 'Missions', streak: 'Veille', badge: 'Blason', challenge: 'Épreuve', perfect_day: 'Journée héroïque', habit: 'Serment', progress: 'Étage' },
      ranks: ['Écuyer·ère', 'Page', 'Sentinelle', 'Garde du donjon', 'Chevalier·ère', 'Chevalier·ère errant·e', 'Gardien·ne de la tour', 'Champion·ne', 'Seigneur·e des remparts', 'Paladin', 'Légende de la Tour'],
      worlds: [
        mkWorld('knight', 0, 'Pré des Écuyers', "Squires' Meadow", 'Herbe fraîche au pied des vieilles pierres', 'meadow', ['grass', 'fence', 'targets', 'trees'],
          { top: '#5396e0', bot: '#d5ebff', tint: '#ffe3a8', clouds: 3 }, { color: '#c6dff4', near: 15, far: 44 },
          { ground: '#6cb862', groundDeep: '#366838', rock: '#8e8a9c', foliage: '#48a852', accent: '#e2b450', water: '#4fa8dc' }),
        mkWorld('knight', 1, 'Gué des Bannières', 'Banner Ford', 'Rivière vive et fanions claquant au vent', 'ford', ['stream', 'bridge', 'banners', 'rocks'],
          { top: '#4384d6', bot: '#c9e8f4', tint: '#ffd996', clouds: 3 }, { color: '#bddce8', near: 14, far: 43 },
          { ground: '#63ab6b', groundDeep: '#315c3c', rock: '#828296', foliage: '#3e9c5c', accent: '#e6b84c', water: '#38a8e8' }),
        mkWorld('knight', 2, 'Courtine des Veilleurs', "Watchers' Curtain Wall", 'Remparts dorés par la lueur des braseros', 'rampart', ['walls', 'torches', 'banners', 'pines'],
          { top: '#4b4ea8', bot: '#e8b896', tint: '#ffae68', clouds: 3 }, { color: '#d8ae98', near: 14, far: 44 },
          { ground: '#7c768c', groundDeep: '#423c52', rock: '#9890a8', foliage: '#3c7d54', accent: '#e8b84b', water: '#4c7cc0' }),
        mkWorld('knight', 3, 'Crête des Hauts Vents', 'Highwind Crest', 'Pics bleutés et nuages rapides', 'crest', ['peaks', 'banners', 'torches', 'arches'],
          { top: '#2e58b8', bot: '#cfe0f8', tint: '#ffe0b2', clouds: 4 }, { color: '#c2d4ee', near: 15, far: 48 },
          { ground: '#8c92a8', groundDeep: '#484d63', rock: '#aeb6cc', foliage: '#4b8c72', accent: '#eab848', water: '#5ca4e6' }),
        mkWorld('knight', 4, "Belvédère de la Couronne d'Or", 'Golden-Crown Belvedere', 'Sommet radieux au-dessus de la mer de brume', 'belvedere', ['walls', 'arches', 'torches', 'banners', 'spire'],
          { top: '#2b2678', bot: '#f8d28c', tint: '#ffe27a', clouds: 3 }, { color: '#ecc892', near: 16, far: 52 },
          { ground: '#c8c0d4', groundDeep: '#685e7a', rock: '#e4dcf0', foliage: '#5ca878', accent: '#f2c44e', water: '#6cb8f0' })
      ],
      palette: {
        dark: pal('#0d0b14', '#17141f', '#211d2b', '#2b2637', '#2f2a3b', '#433b52', '#f1ede4', '#cdc6b8', '#9b94a7', '#5a5368', '#e2b450', '#1a1305', 'rgba(226, 180, 80, 0.14)', 'dark'),
        light: pal('#e7e3ec', '#fbfaf7', '#f1eef4', '#e5e0ea', '#d5cfdc', '#bbb3c5', '#16121d', '#352f40', '#605a6c', '#a49cae', '#6b46b0', '#ffffff', 'rgba(107, 70, 176, 0.1)', 'light')
      }
    },
    {
      id: 'cowboy', name: 'Cowboy & la Frontière', metaphor: 'trail', role: 'Cavalier·ère de l\'Ouest', decor: 'Piste poussiéreuse au soleil couchant',
      fx: { particles: 'dust', intensity: 1 },
      words: { xp: 'Pépites', level: 'Relais', rank: 'Réputation', quest: 'Contrat', quests: 'Contrats', streak: 'Chevauchée', badge: 'Étoile', challenge: 'Duel', perfect_day: 'Journée de légende', habit: 'Routine du ranch', progress: 'Borne' },
      ranks: ['Pied-tendre', 'Garçon·ne d\'écurie', 'Convoyeur·se', 'Éclaireur·se', 'Cavalier·ère', 'Pisteur·se', 'Adjoint·e du shérif', 'Shérif', 'Ranger', 'Pionnier·ère', 'Légende de l\'Ouest'],
      worlds: [
        mkWorld('cowboy', 0, 'Plaine des Premiers Pas', 'First-Step Prairie', 'Herbes blondes sous un grand ciel ouvert', 'prairie', ['grass', 'camp', 'fence', 'trees'],
          { top: '#4a98dc', bot: '#f5dfa8', tint: '#ffd685', clouds: 3 }, { color: '#ead3a2', near: 15, far: 44 },
          { ground: '#cfa85c', groundDeep: '#7d5f2c', rock: '#b58454', foliage: '#82a84a', accent: '#ec8a45', water: '#4ca6d8' }),
        mkWorld('cowboy', 1, 'Canyon des Roches Rouges', 'Red-Rock Canyon', "Parois d'ocre chaud et ombre fraîche", 'canyon', ['mesas', 'cactus', 'rocks', 'campfire'],
          { top: '#3c7cc8', bot: '#f4b484', tint: '#ff9c59', clouds: 2 }, { color: '#e6a87c', near: 14, far: 43 },
          { ground: '#cc6e44', groundDeep: '#7c3820', rock: '#b84e2c', foliage: '#5ca058', accent: '#f08a3c', water: '#46a0c8' }),
        mkWorld('cowboy', 2, 'Vallée des Deux Rivières', 'Two-Rivers Valley', 'Eau claire bordée de pins et de cabanes', 'river_valley', ['river', 'cabins', 'pines', 'bridge'],
          { top: '#3d90d8', bot: '#d4eef0', tint: '#ffe2a4', clouds: 3 }, { color: '#c4e2e4', near: 15, far: 45 },
          { ground: '#7ea85c', groundDeep: '#466432', rock: '#987c64', foliage: '#3b8c4e', accent: '#e6863e', water: '#32b2dc' }),
        mkWorld('cowboy', 3, 'Plateau du Vent Cuivré', 'Copper-Wind Mesa', 'Hautes terres baignées de lumière ambrée', 'mesa', ['mesas', 'windmill', 'cabins', 'cactus'],
          { top: '#4e4490', bot: '#f4a268', tint: '#ff8c42', clouds: 3 }, { color: '#e49866', near: 14, far: 46 },
          { ground: '#b87642', groundDeep: '#6b3d1e', rock: '#9e542c', foliage: '#689448', accent: '#f59842', water: '#4b92be' }),
        mkWorld('cowboy', 4, "Cime de l'Étoile du Soir", 'Evening-Star Summit', "Horizon infini couronné de neige et d'or", 'summit', ['peaks', 'cabins', 'watchtower', 'flag', 'pines'],
          { top: '#273878', bot: '#f5c488', tint: '#ffd278', clouds: 2 }, { color: '#e6bc8a', near: 16, far: 50 },
          { ground: '#9c866c', groundDeep: '#544638', rock: '#8a7e86', foliage: '#3a7c52', accent: '#f6a84c', water: '#58a8dc' })
      ],
      palette: {
        dark: pal('#120c08', '#1c1510', '#261d16', '#30251c', '#352a20', '#4a3b2d', '#f5ece0', '#d8c8b4', '#a8957f', '#66553f', '#ec8a45', '#1a0d03', 'rgba(236, 138, 69, 0.14)', 'dark'),
        light: pal('#ede3d3', '#fbf7f0', '#f3ebdf', '#e8dccb', '#dccdb8', '#c4b096', '#1e140b', '#3d2f21', '#6b5945', '#ad9a82', '#a3440e', '#ffffff', 'rgba(163, 68, 14, 0.1)', 'light')
      }
    },
    {
      id: 'space', name: 'Explorateur spatial', metaphor: 'space', role: 'Explorateur·rice des étoiles', decor: 'Station orbitale et champ d\'étoiles',
      fx: { particles: 'stars', intensity: 2 },
      words: { xp: 'Énergie', level: 'Palier de vol', rank: 'Grade', quest: 'Mission', quests: 'Missions', streak: 'Propulsion', badge: 'Insigne', challenge: 'Manœuvre', perfect_day: 'Mission parfaite', habit: 'Protocole', progress: 'Orbite' },
      ranks: ['Cadet·te', 'Recrue', 'Pilote', 'Navigateur·rice', 'Spécialiste de mission', 'Commandant·e de bord', 'Capitaine', 'Explorateur·rice lointain·e', 'Amiral·e', 'Pionnier·ère des étoiles', 'Légende galactique'],
      worlds: [
        mkWorld('space', 0, "Quai d'Envol Orbital", 'Orbital Launch Quay', 'Rampe éclairée face à la courbure bleue', 'launch_quay', ['pad', 'beacons', 'antennas', 'rocks'],
          { top: '#09122e', bot: '#1e4a88', tint: '#5cc8ff', clouds: 0 }, { color: '#18386a', near: 36, far: 110 },
          { ground: '#6d7c9c', groundDeep: '#36405a', rock: '#8a98b8', foliage: '#54d2d2', accent: '#5cc8ff', water: '#3aa6ff' }),
        mkWorld('space', 1, 'Ceinture des Récifs Stellaires', 'Star-Reef Belt', 'Astéroïdes flottants aux cristaux turquoise', 'asteroid_belt', ['asteroids', 'crystals', 'modules', 'panels'],
          { top: '#081a30', bot: '#1b5c74', tint: '#5ef2d6', clouds: 0 }, { color: '#16495c', near: 34, far: 108 },
          { ground: '#5c788a', groundDeep: '#2b3e4c', rock: '#7a96a8', foliage: '#4ef0c8', accent: '#4ce0d8', water: '#3cc8e8' }),
        mkWorld('space', 2, 'Vallée de la Lune Opale', 'Opal-Moon Valley', 'Cratères nacrés sous une géante annelée', 'opal_moon', ['craters', 'crystals', 'domes', 'rovers'],
          { top: '#141038', bot: '#4c3b8a', tint: '#b896ff', clouds: 0 }, { color: '#3b2e6e', near: 34, far: 108 },
          { ground: '#8c82b4', groundDeep: '#48406b', rock: '#afa6d4', foliage: '#72e4ff', accent: '#82b8ff', water: '#66a8ff' }),
        mkWorld('space', 3, "Nébuleuse des Voiles d'Ambre", 'Amber-Sail Nebula', 'Nuées cosmiques chaudes et relais solaires', 'nebula', ['sails', 'asteroids', 'orbits', 'relays'],
          { top: '#1e0e34', bot: '#7e3660', tint: '#ff9e68', clouds: 0 }, { color: '#622b50', near: 32, far: 105 },
          { ground: '#866888', groundDeep: '#46324a', rock: '#a884a6', foliage: '#ffb866', accent: '#ffa85c', water: '#5cc8ff' }),
        mkWorld('space', 4, 'Phare du Zénith Galactique', 'Galactic-Zenith Lighthouse', "Arche stellaire baignée d'aurores célestes", 'zenith', ['arch', 'orbits', 'crystals', 'beacon', 'sails'],
          { top: '#081432', bot: '#266c8e', tint: '#7af5d8', clouds: 0 }, { color: '#1e5472', near: 36, far: 115 },
          { ground: '#94a8c8', groundDeep: '#465675', rock: '#bfd0ea', foliage: '#6cf5d4', accent: '#5cc8ff', water: '#58e0ff' })
      ],
      palette: {
        dark: pal('#05070f', '#0c1020', '#141a2e', '#1c233b', '#222a44', '#323d5e', '#eef2ff', '#c3cbe6', '#8b95b8', '#4b5475', '#5cc8ff', '#031420', 'rgba(92, 200, 255, 0.14)', 'dark'),
        light: pal('#e2e7f3', '#f8faff', '#edf1fa', '#e0e6f3', '#cfd7e8', '#b2bdd6', '#0b1020', '#283152', '#535d7c', '#9aa4c0', '#1f5fd1', '#ffffff', 'rgba(31, 95, 209, 0.1)', 'light')
      }
    },
    {
      id: 'garden', name: 'Jardin zen', metaphor: 'garden', role: 'Jardinier·ère patient·e', decor: 'Sable ratissé, mousse et pierres calmes',
      fx: { particles: 'petals', intensity: 1 },
      words: { xp: 'Graines', level: 'Saison', rank: 'Voie', quest: 'Intention', quests: 'Intentions', streak: 'Floraison', badge: 'Fleur', challenge: 'Pratique', perfect_day: 'Journée en harmonie', habit: 'Rituel', progress: 'Pousse' },
      ranks: ['Graine', 'Germe', 'Pousse', 'Bourgeon', 'Feuille', 'Fleur', 'Bonsaï', 'Arbre', 'Bosquet', 'Forêt calme', 'Maître du jardin'],
      worlds: [
        mkWorld('garden', 0, 'Cour du Sable Calme', 'Quiet-Sand Courtyard', 'Galets polis et premières pousses tendres', 'sand_court', ['stones', 'bamboo', 'sprouts', 'rake_lines'],
          { top: '#6aa8d8', bot: '#e8efd8', tint: '#ffe6b8', clouds: 2 }, { color: '#dce4cc', near: 15, far: 44 },
          { ground: '#d6cfb8', groundDeep: '#8c856e', rock: '#8c928c', foliage: '#6ebd6e', accent: '#78c888', water: '#5eb8c8' }),
        mkWorld('garden', 1, 'Sentier des Bambous Chantants', 'Singing-Bamboo Path', 'Feuilles vert tendre filtrant la lumière', 'bamboo_grove', ['bamboo', 'grass', 'lantern', 'stepping_stones'],
          { top: '#52a4c8', bot: '#d4f0d8', tint: '#c8f5be', clouds: 3 }, { color: '#c4e6ca', near: 14, far: 42 },
          { ground: '#6db86a', groundDeep: '#36683a', rock: '#849086', foliage: '#48b85c', accent: '#8fd19e', water: '#4cb8c4' }),
        mkWorld('garden', 2, 'Bassin des Nénuphars Clairs', 'Clear-Lily Pond', "Miroir d'eau fraîche et fleurs flottantes", 'lily_pond', ['pond', 'lilies', 'bridge', 'trees', 'flowers'],
          { top: '#4898d4', bot: '#cef0ec', tint: '#ffd6e0', clouds: 3 }, { color: '#c0e6e2', near: 14, far: 44 },
          { ground: '#62b074', groundDeep: '#306240', rock: '#7e8e8c', foliage: '#44aa68', accent: '#f29cb8', water: '#38b6d4' }),
        mkWorld('garden', 3, 'Colline des Cerisiers au Vent', 'Wind-Blossom Hill', 'Pétales roses dans la brise dorée', 'blossom_hill', ['blossom_trees', 'flowers', 'lantern', 'torii', 'grass'],
          { top: '#5a8cd8', bot: '#fbe0e6', tint: '#ffc4d6', clouds: 3 }, { color: '#f0d2da', near: 15, far: 46 },
          { ground: '#78bc72', groundDeep: '#3d6b3e', rock: '#8e8892', foliage: '#f49cbb', accent: '#e05a68', water: '#54b4d8' }),
        mkWorld('garden', 4, "Sanctuaire des Brumes d'Émeraude", 'Emerald-Mist Sanctuary', "Harmonie parfaite entre l'eau, l'arbre et le ciel", 'sanctuary', ['pond', 'blossom_trees', 'torii', 'pavilion', 'lantern', 'lilies'],
          { top: '#2e7898', bot: '#d8f4e4', tint: '#ffe2a8', clouds: 3 }, { color: '#c8ead8', near: 15, far: 48 },
          { ground: '#5ca876', groundDeep: '#2b5a3c', rock: '#8a948e', foliage: '#66cc8a', accent: '#8fd19e', water: '#40c4cc' })
      ],
      palette: {
        dark: pal('#0a0f0c', '#121914', '#1a231d', '#222e26', '#26322a', '#364639', '#eef3ec', '#c7d3c6', '#8fa192', '#4f5f52', '#8fd19e', '#0a1f10', 'rgba(143, 209, 158, 0.14)', 'dark'),
        light: pal('#e6ebe2', '#fafcf7', '#eff3ea', '#e2e9dc', '#d1dbc9', '#b5c4aa', '#101a12', '#2d3a2f', '#56675a', '#9fae9f', '#2c7442', '#ffffff', 'rgba(44, 116, 66, 0.1)', 'light')
      }
    }
  ];
  const PRESET = {}, BY_METAPHOR = {};
  PRESETS.forEach((p) => { PRESET[p.id] = p; BY_METAPHOR[p.metaphor] = p; });
  // Régions d'un univers (préréglage, métaphore ou univers personnalisé qui hérite de sa métaphore).
  function presetForWorlds(u) {
    if (typeof u === 'string') return PRESET[u] || BY_METAPHOR[u] || PRESET.classic;
    if (u && typeof u === 'object') {
      if (!u.custom && typeof u.id === 'string' && PRESET[u.id]) return PRESET[u.id];
      if (typeof u.metaphor === 'string' && BY_METAPHOR[u.metaphor]) return BY_METAPHOR[u.metaphor];
      if (typeof u.base === 'string' && (PRESET[u.base] || BY_METAPHOR[u.base])) return PRESET[u.base] || BY_METAPHOR[u.base];
    }
    return PRESET.classic;
  }
  const worldsOf = (u) => presetForWorlds(u).worlds.map(cloneWorld);
  // Région pour un rang 1..11 (1-indexé : rangs 1–2, 3–4, 5–6, 7–8, 9–11).
  function worldAt(u, rank1) {
    const list = presetForWorlds(u).worlds, v = +rank1;
    const r = isFinite(v) ? Math.max(1, Math.min(11, Math.floor(v))) : 1;
    return cloneWorld(list.find((w) => r >= w.minRank && r <= w.maxRank) || list[0]);
  }
  const worldForRankIdx = (u, rankIdx) => { const v = +rankIdx; return worldAt(u, (isFinite(v) ? Math.max(0, Math.floor(v)) : 0) + 1); };

  /* =========================================================
     COULEURS : format, luminance, contraste (WCAG 2.x), mélange
     ========================================================= */
  const HEX = /^#[0-9a-f]{6}$/;
  const isHex = (s) => typeof s === 'string' && HEX.test(s);
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const hex = (c) => '#' + c.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
  const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const lum = (h) => { const [r, g, b] = rgb(h); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
  const rgba = (h, al) => { const [r, g, b] = rgb(h); return `rgba(${r}, ${g}, ${b}, ${al})`; };
  const minContrast = (c, list) => Math.min(...list.map((x) => contrast(c, x)));
  const AA = 4.5;
  const TINT = { dark: 0.16, light: 0.05 }; // part d'accent du fond animé (--amb-a1 de app/css/univers.css)

  // Palette complète pour un mode à partir de deux couleurs choisies (accent + fond). Corrige si besoin et le dit.
  function derivePalette(accent, bg, mode) {
    const dark = mode === 'dark', notes = [];
    const toward = dark ? '#ffffff' : '#000000';
    let b = isHex(bg) ? bg : (dark ? '#0a0a0b' : '#e9e9e6');
    const b0 = b;
    for (let i = 0; i < 60; i++) {
      if (dark ? lum(b) <= 0.02 : lum(b) >= 0.74) break;
      b = mix(b, dark ? '#000000' : '#ffffff', 0.1);
    }
    if (b !== b0) notes.push(dark ? 'bg-dark' : 'bg-light');
    const surface = dark ? mix(b, '#ffffff', 0.05) : mix(b, '#ffffff', 0.75);
    const s2 = dark ? mix(b, '#ffffff', 0.09) : mix(b, '#ffffff', 0.45);
    const s3 = dark ? mix(b, '#ffffff', 0.14) : mix(b, '#000000', 0.04);
    const line = dark ? mix(b, '#ffffff', 0.15) : mix(b, '#000000', 0.1);
    const lineStrong = dark ? mix(b, '#ffffff', 0.24) : mix(b, '#000000', 0.2);
    const text = dark ? '#f3f3f0' : '#0c0c0d', text2 = dark ? '#c9c9c6' : '#2e2e31';
    const backs = [b, surface, s2];
    // Le fond animé teinte le fond d'une part d'accent : texte et accent restent lisibles aussi sur cette teinte.
    let a = isHex(accent) ? accent : (dark ? '#ff3b30' : '#c72018');
    const a0 = a;
    for (let i = 0; i < 80 && minContrast(a, backs.concat(mix(b, a, TINT[mode]))) < AA; i++) a = mix(a, toward, 0.05);
    if (a !== a0) notes.push(dark ? 'accent-light' : 'accent-dark');
    const tinted = backs.concat(mix(b, a, TINT[mode]));
    let muted = mix(b, toward, 0.5);
    for (let i = 0; i < 40 && minContrast(muted, tinted) < AA; i++) muted = mix(muted, toward, 0.08);
    const faint = mix(b, toward, 0.3);
    const ink = contrast(a, '#ffffff') >= contrast(a, '#0c0c0d') ? '#ffffff' : '#0c0c0d';
    return {
      tokens: { bg: b, 'bg-dot': DOT[mode], surface, 'surface-2': s2, 'surface-3': s3, line, 'line-strong': lineStrong, text, 'text-2': text2, muted, faint, accent: a, 'accent-ink': ink, 'accent-soft': rgba(a, dark ? 0.14 : 0.1) },
      notes
    };
  }
  const derivePalettes = (accent, bg) => { const d = derivePalette(accent, bg, 'dark'), l = derivePalette(accent, bg, 'light'); return { dark: d.tokens, light: l.tokens, notes: d.notes.concat(l.notes) }; };
  const NOTE_TEXT = {
    'bg-dark': 'En mode sombre, le fond a été assombri pour que le texte reste lisible.',
    'bg-light': 'En mode clair, le fond a été éclairci pour que le texte reste lisible.',
    'accent-light': 'En mode sombre, la couleur d\'accent a été éclaircie pour atteindre le contraste minimal (4,5 pour 1).',
    'accent-dark': 'En mode clair, la couleur d\'accent a été foncée pour atteindre le contraste minimal (4,5 pour 1).'
  };

  /* =========================================================
     VALIDATION STRICTE (saisie et import JSON)
     ========================================================= */
  // Texte : chaîne, sans caractères de contrôle, espaces resserrés, longueur max.
  const BAD_CHAR = (c) => c < 32 || (c >= 127 && c <= 159) || c === 0x2028 || c === 0x2029 || (c >= 0x202a && c <= 0x202e) || (c >= 0x2066 && c <= 0x2069);
  function cleanText(s, max) {
    if (typeof s !== 'string') return null;
    for (let i = 0; i < s.length; i++) if (BAD_CHAR(s.charCodeAt(i))) return null;
    const t = s.replace(/\s+/g, ' ').trim();
    return t.length <= max ? t : null;
  }
  // Objet simple (littéral ou JSON.parse), quel que soit le contexte d'exécution.
  const isPlain = (o) => { if (!o || typeof o !== 'object' || Array.isArray(o)) return false; const pr = Object.getPrototypeOf(o); return pr === null || Object.getPrototypeOf(pr) === null; };
  const FIELDS = ['id', 'name', 'role', 'decor', 'metaphor', 'accent', 'bg', 'words', 'ranks', 'base', 'fx'];

  // Renvoie { ok, value, errors } ; value = univers propre (copie), jamais l'objet reçu.
  function validateUniverse(u) {
    const errors = [];
    if (!isPlain(u)) return { ok: false, errors: ['L\'univers doit être un objet.'] };
    Object.keys(u).forEach((k) => { if (!FIELDS.includes(k)) errors.push('Champ inconnu : ' + k.slice(0, 30)); });
    const v = {};
    const txt = (k, max, required, label) => {
      if (u[k] == null || u[k] === '') { if (required) errors.push(label + ' : obligatoire.'); v[k] = ''; return; }
      const t = cleanText(u[k], max);
      if (t == null) errors.push(label + ' : texte de ' + max + ' caractères au plus, sans caractère spécial invisible.');
      else if (required && !t) errors.push(label + ' : obligatoire.');
      else v[k] = t;
    };
    txt('name', LIMITS.name, true, 'Nom');
    txt('role', LIMITS.role, false, 'Rôle');
    txt('decor', LIMITS.decor, false, 'Décor');
    if (u.id != null && !(typeof u.id === 'string' && /^u-[a-z0-9]{4,16}$/.test(u.id))) errors.push('Identifiant invalide.');
    else if (u.id) v.id = u.id;
    if (u.base != null && !(typeof u.base === 'string' && PRESET[u.base])) errors.push('Univers de départ inconnu.');
    else if (u.base) v.base = u.base;
    if (!METAPHORS.includes(u.metaphor)) errors.push('Métaphore : une valeur de la liste (' + METAPHORS.join(', ') + ').');
    else v.metaphor = u.metaphor;
    ['accent', 'bg'].forEach((k) => { if (!isHex(u[k])) errors.push((k === 'bg' ? 'Fond' : 'Accent') + ' : couleur au format #rrggbb (minuscules).'); else v[k] = u[k]; });
    // Ambiance : absente → défauts de la métaphore ; sinon objet { particles, intensity } strict.
    const fx = fxDefault(v.metaphor);
    if (u.fx != null) {
      if (!isPlain(u.fx)) errors.push('Ambiance : objet attendu.');
      else {
        Object.keys(u.fx).forEach((k) => { if (k !== 'particles' && k !== 'intensity') errors.push('Ambiance : champ inconnu : ' + k.slice(0, 30)); });
        if (u.fx.particles != null) { if (FX_PARTICLES.includes(u.fx.particles)) fx.particles = u.fx.particles; else errors.push('Particules : une valeur de la liste (' + FX_PARTICLES.join(', ') + ').'); }
        if (u.fx.intensity != null) { if (u.fx.intensity === 0 || u.fx.intensity === 1 || u.fx.intensity === 2) fx.intensity = u.fx.intensity; else errors.push('Intensité : 0, 1 ou 2.'); }
      }
    }
    v.fx = fx;
    v.words = {};
    if (u.words != null) {
      if (!isPlain(u.words)) errors.push('Vocabulaire : objet attendu.');
      else Object.keys(u.words).forEach((k) => {
        if (!KEYS.includes(k)) { errors.push('Mot inconnu : ' + k.slice(0, 30)); return; }
        const t = cleanText(u.words[k], LIMITS.word);
        if (t == null) errors.push('Mot « ' + k + ' » : ' + LIMITS.word + ' caractères au plus.');
        else if (t) v.words[k] = t;
      });
    }
    if (!Array.isArray(u.ranks)) errors.push('Rangs : liste attendue.');
    else {
      const r = [];
      u.ranks.forEach((x, i) => { const t = cleanText(x, LIMITS.rank); if (t == null) errors.push('Rang ' + (i + 1) + ' : ' + LIMITS.rank + ' caractères au plus.'); else if (t) r.push(t); });
      if (r.length < LIMITS.ranksMin) errors.push('Rangs : au moins un nom.');
      if (r.length > LIMITS.ranksMax) errors.push('Rangs : ' + LIMITS.ranksMax + ' au plus.');
      v.ranks = r;
    }
    return errors.length ? { ok: false, errors: errors.slice(0, 12) } : { ok: true, value: v, errors: [] };
  }

  // Import d'un fichier ou d'un texte collé : { kind: 'lifespan-universe', v: 1, universe: {...} }
  function parseImport(text) {
    if (typeof text !== 'string' || !text.trim()) return { ok: false, errors: ['Fichier vide.'] };
    if (text.length > LIMITS.importChars) return { ok: false, errors: ['Fichier trop volumineux pour un univers.'] };
    let o;
    try { o = JSON.parse(text); } catch (e) { return { ok: false, errors: ['Ce n\'est pas un fichier JSON valide.'] }; }
    if (!isPlain(o) || o.kind !== 'lifespan-universe' || o.v !== 1 || Object.keys(o).some((k) => !['kind', 'v', 'universe'].includes(k))) return { ok: false, errors: ['Ce fichier n\'est pas un univers Lifespan.'] };
    const r = validateUniverse(o.universe);
    if (r.ok) delete r.value.id; // un univers importé reçoit toujours un nouvel identifiant
    return r;
  }
  const exportText = (u) => { const c = Object.assign({}, u); delete c.id; return JSON.stringify({ kind: 'lifespan-universe', v: 1, universe: c }, null, 2); };

  // État d'un profil (ancien profil sans champ = Classique), sans le modifier.
  function stateOf(prof) {
    const s = prof && isPlain(prof.universe) ? prof.universe : {};
    // Lecture tolérante : un fx inconnu (ex. future version) est remis aux valeurs par défaut au lieu de perdre l'univers.
    const custom = Array.isArray(s.custom) ? s.custom.map((u) => (isPlain(u) ? Object.assign({}, u, { fx: fxClean(u.fx, u.metaphor) }) : u)).filter((u) => validateUniverse(u).ok && u.id) : [];
    const activeId = typeof s.active === 'string' ? s.active : 'classic';
    return { active: activeId, custom };
  }
  // Univers résolu (preset ou créé), toujours complet.
  function resolve(state, id) {
    const want = id || state.active;
    const c = state.custom.find((u) => u.id === want);
    if (c) return { id: c.id, custom: true, name: c.name, role: c.role || '', decor: c.decor || '', metaphor: c.metaphor, fx: fxClean(c.fx, c.metaphor), accent: c.accent, bg: c.bg, words: Object.assign({}, c.words), ranks: c.ranks.slice(), worlds: worldsOf(c), base: c.base };
    const p = PRESET[want] || PRESET.classic;
    return { id: p.id, custom: false, name: p.name, role: p.role, decor: p.decor, metaphor: p.metaphor, fx: fxClean(p.fx, p.metaphor), accent: p.palette.dark.accent, bg: p.palette.dark.bg, words: Object.assign({}, p.words), ranks: p.ranks.slice(), worlds: worldsOf(p) };
  }
  const paletteOf = (u, mode) => (u.custom ? derivePalettes(u.accent, u.bg)[mode] : PRESET[u.id].palette[mode]);

  LS.Univers = { FX_PARTICLES, FX_PARTICLE_LABELS, FX_INTENSITY_LABELS, fxDefault, fxClean, KEYS, KEY_LABELS, METAPHORS, METAPHOR_LABELS, LIMITS, TOKENS, WORLD_SPANS, PRESETS, PRESET, worldsOf, worldAt, worldForRankIdx, isHex, lum, contrast, mix, derivePalette, derivePalettes, NOTE_TEXT, cleanText, validateUniverse, parseImport, exportText, stateOf, resolve, paletteOf };

  /* =========================================================
     INTERFACE (navigateur seulement)
     ========================================================= */
  const APP = LS.app;
  if (typeof document === 'undefined' || !APP || !APP.setWordProvider) return;
  const esc = (s) => APP.esc(s);
  const $ = (s, el) => (el || document).querySelector(s);

  const current = () => { const p = APP.active && APP.store && APP.store.data ? APP.active() : null; return resolve(stateOf(p)); };
  // Clés du contrat + rank_1 … rank_N (un rang tous les 2 niveaux, voir rankName dans gamify.js).
  APP.setWordProvider((key) => {
    const u = current();
    if (u.id === 'classic') return null;
    const m = /^rank_(\d{1,3})$/.exec(key);
    if (m) { const i = +m[1]; return i >= 1 && u.ranks.length ? u.ranks[Math.min(i, u.ranks.length) - 1] : null; }
    return u.words[key] || null;
  });
  APP.setUniverseProvider(() => { const u = current(); return { id: u.id, metaphor: u.metaphor || 'custom', name: u.name, role: (APP.accordTitle ? APP.accordTitle(u.role) : u.role), decor: u.decor, ranks: u.ranks, worlds: u.worlds, custom: u.custom, fx: u.fx }; });
  // Rang n° i (0 = premier) de l'univers actif ; null pour Classique (le module de gamification garde ses titres).
  APP.universeRank = (i) => { const u = current(); if (u.id === 'classic') return null; const r = u.ranks[Math.max(0, Math.min(u.ranks.length - 1, i | 0))] || null; return r && APP.accordTitle ? APP.accordTitle(r) : r; };

  function isLight() {
    const t = document.documentElement.getAttribute('data-theme');
    if (t === 'light') return true;
    if (t === 'dark') return false;
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches);
  }
  let appliedKey = null, appliedId = null;
  // Pose data-universe / data-metaphor et, pour un univers créé, les jetons validés en style en ligne sur :root.
  function applyUniverse(force) {
    const u = current(), el = document.documentElement, mode = isLight() ? 'light' : 'dark';
    const key = u.id + '|' + (u.custom ? u.accent + u.bg + u.metaphor : '') + '|' + u.fx.particles + u.fx.intensity + '|' + mode;
    if (!force && key === appliedKey) return false;
    TOKENS.forEach((t) => el.style.removeProperty('--' + t));
    el.setAttribute('data-universe', u.custom ? 'custom' : u.id);
    el.setAttribute('data-metaphor', u.metaphor);
    el.setAttribute('data-fx', u.fx.particles); el.setAttribute('data-fx-int', String(u.fx.intensity));
    if (u.custom) { const p = paletteOf(u, mode); TOKENS.forEach((t) => el.style.setProperty('--' + t, p[t])); }
    appliedKey = key;
    const changed = appliedId !== u.id; appliedId = u.id;
    if (changed) APP.emit('universe', { universe: APP.universe() });
    return true;
  }
  // Ordre : réglages (thème) → univers → rendu. On enveloppe les fonctions de core.js sans les modifier.
  const baseApply = APP.applySettings, baseRender = APP.render;
  APP.applySettings = function () { const r = baseApply.apply(this, arguments); applyUniverse(); return r; };
  APP.render = function () { applyUniverse(); return baseRender.apply(this, arguments); };
  // Rendus internes à core.js (profil exemple) : si l'univers a changé, on re-rend une fois.
  APP.on('render', () => { if (applyUniverse()) baseRender(); });
  APP.applyUniverse = applyUniverse;

  function saveState(prof, state) {
    prof.universe = { active: state.active, custom: state.custom };
    APP.store.save();
  }
  function activate(id) {
    const prof = APP.active(); if (!prof) return;
    const st = stateOf(prof); st.active = id; saveState(prof, st);
    applyUniverse(true);
    if (APP.refreshColors) APP.refreshColors(); else APP.render();
  }

  /* ---------- Panneau « Univers » des Réglages ---------- */
  let draft = null, notesShown = [];
  const uid = () => 'u-' + Math.random().toString(36).slice(2, 10).replace(/[^a-z0-9]/g, '').padEnd(8, '0');
  const mode = () => (isLight() ? 'light' : 'dark');
  // Particules CSS légères (décor seulement) ; le mouvement est coupé en CSS si animations réduites.
  const fxLayer = (fx, n) => `<span class="univ-fx" data-fx="${esc(fx.particles)}" data-int="${fx.intensity}" aria-hidden="true">${'<i></i>'.repeat(n)}</span>`;

  function card(u, activeId) {
    const p = paletteOf(u, mode());
    const style = `--m-bg:${p.bg};--m-sf:${p.surface};--m-ac:${p.accent};--m-tx:${p.text}`;
    return `<button type="button" class="univ-card" data-uv-pick="${esc(u.id)}" aria-pressed="${u.id === activeId}"><span class="univ-mini" aria-hidden="true" style="${style}"><b></b>${fxLayer(u.fx, 3)}</span><span class="univ-card-txt"><b>${esc(u.name)}</b><span class="xs muted">${esc((APP.accordTitle ? APP.accordTitle(u.role || METAPHOR_LABELS[u.metaphor]) : u.role || METAPHOR_LABELS[u.metaphor]))}</span></span></button>`;
  }
  function preview(d) {
    const pal = derivePalettes(d.accent, d.bg)[mode()];
    const style = TOKENS.map((t) => `--${t}:${pal[t]}`).join(';');
    const w = (k) => esc(d.words[k] || PRESET.classic.words[k]);
    const rank = esc(d.ranks[2] || d.ranks[0] || '');
    return `<div class="univ-preview" data-metaphor="${d.metaphor}" style="${style}" aria-label="Aperçu de l'univers">${fxLayer(d.fx, d.fx.intensity === 0 ? 2 : d.fx.intensity === 1 ? 3 : 5)}
      <div class="univ-pv-head"><b>${esc(d.name || 'Mon univers')}</b><span class="xs">${esc(d.role || '')}</span></div>
      <p class="xs univ-pv-muted">${esc(d.decor || '')}</p>
      <div class="univ-pv-row"><span>${w('progress')} 3 · ${rank}</span><span class="univ-pv-chip">${w('streak')} · 5</span></div>
      <div class="univ-pv-bar"><i style="width:62%"></i></div>
      <div class="univ-pv-row"><span>${w('quest')} du jour</span><span class="univ-pv-accent">+20 ${w('xp')}</span></div>
      <span class="univ-pv-btn">${w('challenge')}</span>
    </div>`;
  }
  function notesHTML(d) {
    const n = derivePalettes(d.accent, d.bg).notes;
    notesShown = n;
    return n.length ? `<div class="notice">${n.map((k) => `<p class="xs" style="margin:2px 0">${esc(NOTE_TEXT[k])}</p>`).join('')}<p class="xs muted" style="margin:2px 0">Tes couleurs restent enregistrées ; la correction s'applique seulement à l'affichage.</p></div>` : '<p class="xs muted">Contraste vérifié : texte et accent lisibles en mode clair et sombre.</p>';
  }
  function ranksHTML(d) {
    return d.ranks.map((r, i) => `<li class="univ-rank"><label class="sr-only" for="uv-rank-${i}">Rang ${i + 1}</label><input type="text" id="uv-rank-${i}" data-uv-rank="${i}" maxlength="${LIMITS.rank}" value="${esc(r)}"><button type="button" class="icon-btn" data-uv-rank-del="${i}" aria-label="Retirer le rang ${i + 1}" ${d.ranks.length <= 1 ? 'disabled' : ''}>${APP.icon('close')}</button></li>`).join('');
  }
  function editorHTML(d) {
    const words = KEYS.map((k) => `<div class="field"><label for="uv-w-${k}">${esc(KEY_LABELS[k])}</label><input type="text" id="uv-w-${k}" data-uv-word="${k}" maxlength="${LIMITS.word}" value="${esc(d.words[k] || '')}" placeholder="${esc(PRESET.classic.words[k])}"></div>`).join('');
    return `<div class="univ-editor" role="group" aria-label="Créateur d'univers">
      <h3 class="univ-h">${d.id ? 'Modifier mon univers' : 'Créer mon univers'}</h3>
      <div class="form-grid">
        <div class="field"><label for="uv-name">Nom de l'univers</label><input type="text" id="uv-name" data-uv-f="name" maxlength="${LIMITS.name}" value="${esc(d.name)}" required></div>
        <div class="field"><label for="uv-role">Ton rôle</label><input type="text" id="uv-role" data-uv-f="role" maxlength="${LIMITS.role}" value="${esc(d.role)}" placeholder="Ex. : Navigatrice des mers du Sud"></div>
        <div class="field"><label for="uv-decor">Décor</label><input type="text" id="uv-decor" data-uv-f="decor" maxlength="${LIMITS.decor}" value="${esc(d.decor)}" placeholder="Ex. : Archipel turquoise"></div>
        <div class="field"><label for="uv-meta">Métaphore de progression</label><select id="uv-meta" data-uv-f="metaphor">${METAPHORS.map((m) => `<option value="${m}" ${d.metaphor === m ? 'selected' : ''}>${esc(METAPHOR_LABELS[m])}</option>`).join('')}</select></div>
        <div class="field"><label for="uv-accent">Couleur d'accent</label><input type="color" id="uv-accent" data-uv-f="accent" value="${d.accent}"></div>
        <div class="field"><label for="uv-bg">Couleur de fond</label><input type="color" id="uv-bg" data-uv-f="bg" value="${d.bg}"></div>
      </div>
      <fieldset class="univ-choice"><legend class="label">Particules</legend><div class="univ-chips">${FX_PARTICLES.map((k) => `<label class="univ-chip"><input type="radio" name="uv-fx-p" value="${k}" data-uv-fx="particles" ${d.fx.particles === k ? 'checked' : ''}><span>${esc(FX_PARTICLE_LABELS[k])}</span></label>`).join('')}</div></fieldset>
      <fieldset class="univ-choice"><legend class="label">Intensité des mouvements</legend><div class="univ-chips">${FX_INTENSITY_LABELS.map((l, i) => `<label class="univ-chip"><input type="radio" name="uv-fx-i" value="${i}" data-uv-fx="intensity" ${d.fx.intensity === i ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div></fieldset>
      <div data-uv-notes aria-live="polite">${notesHTML(d)}</div>
      <div data-uv-preview>${preview(d)}</div>
      <span class="label univ-sub">Vocabulaire des quêtes et rangs</span>
      <p class="xs muted">Laisse un champ vide pour garder le mot classique.</p>
      <div class="form-grid univ-words">${words}</div>
      <span class="label univ-sub">Noms des rangs (du premier au dernier)</span>
      <ol class="univ-ranks" data-uv-ranks>${ranksHTML(d)}</ol>
      <button class="btn sm" type="button" data-uv-rank-add ${d.ranks.length >= LIMITS.ranksMax ? 'disabled' : ''}>${APP.icon('plus')} Ajouter un rang</button>
      <p class="small" data-uv-err role="alert" style="color:var(--bad)"></p>
      <div class="row"><button class="btn primary" type="button" data-uv-save>Enregistrer et appliquer</button><button class="btn" type="button" data-uv-cancel>Annuler</button></div>
    </div>`;
  }

  // el : conteneur dans la feuille des réglages ; again() : redessine la feuille.
  function universePanel(el, again) {
    const prof = APP.active();
    if (!prof) { el.innerHTML = '<p class="small muted">Crée d\'abord un profil : l\'univers choisi est propre à chaque personne.</p>'; return; }
    const st = stateOf(prof), cur = resolve(st);
    const presets = PRESETS.map((p) => card(resolve(st, p.id), cur.id)).join('');
    const mine = st.custom.map((u) => `<div class="univ-mine">${card(resolve(st, u.id), cur.id)}<div class="row univ-mine-act"><button class="btn sm" type="button" data-uv-edit="${esc(u.id)}">Modifier</button><button class="btn sm" type="button" data-uv-export="${esc(u.id)}">Exporter</button><button class="btn sm danger" type="button" data-uv-del="${esc(u.id)}" aria-label="Supprimer l'univers ${esc(u.name)}">Supprimer</button></div><div data-uv-confirm="${esc(u.id)}"></div></div>`).join('');
    el.innerHTML = `<div class="univ">
      <p class="small muted">Choisis l'ambiance de ton aventure. Les courbes, le simulateur et l'onglet Science restent identiques et lisibles dans tous les univers.</p>
      <span class="label">Univers prêts à l'emploi</span>
      <div class="univ-grid" role="group" aria-label="Univers prêts à l'emploi">${presets}</div>
      ${mine ? `<span class="label univ-sub">Mes univers</span><div class="univ-grid univ-grid-mine">${mine}</div>` : ''}
      <div class="row univ-actions">
        <button class="btn sm" type="button" data-uv-custom>Personnaliser cet univers</button>
        <button class="btn sm" type="button" data-uv-new>${APP.icon('plus')} Créer le mien</button>
        ${cur.id !== 'classic' ? '<button class="btn sm" type="button" data-uv-classic>Revenir au Classique</button>' : ''}
      </div>
      <div class="row univ-actions">
        <label class="btn sm" for="uv-file">Importer un univers (.json)</label><input type="file" id="uv-file" accept="application/json,.json" hidden>
        <button class="btn sm ghost" type="button" data-uv-paste>Coller un univers</button>
      </div>
      <div data-uv-io></div>
      <div data-uv-editor>${draft ? editorHTML(draft) : ''}</div>
    </div>`;

    const io = $('[data-uv-io]', el), edBox = $('[data-uv-editor]', el);
    const err = (msgs) => { const e = $('[data-uv-err]', el); if (e) e.innerHTML = msgs.map(esc).join('<br>'); };
    const refreshPreview = () => {
      const pv = $('[data-uv-preview]', el), nt = $('[data-uv-notes]', el);
      if (pv) pv.innerHTML = preview(draft);
      if (nt) { const before = notesShown.join(); const h = notesHTML(draft); if (notesShown.join() !== before || !nt.innerHTML) nt.innerHTML = h; }
    };
    const redrawRanks = (focusIdx) => {
      $('[data-uv-ranks]', el).innerHTML = ranksHTML(draft);
      const add = $('[data-uv-rank-add]', el); if (add) add.disabled = draft.ranks.length >= LIMITS.ranksMax;
      if (focusIdx != null) { const i = $('#uv-rank-' + focusIdx, el); if (i) i.focus(); }
      refreshPreview();
    };
    const openEditor = (d) => { draft = d; edBox.innerHTML = editorHTML(draft); const f = $('#uv-name', el); if (f) { f.focus(); f.scrollIntoView({ block: 'nearest' }); } };
    const importResult = (text) => {
      const r = parseImport(text);
      if (!r.ok) { ($('[data-uv-imp-err]', el) || io).innerHTML = `<div class="notice warn" role="alert"><b style="font-weight:500">Import refusé</b>${r.errors.map((m) => `<p class="xs" style="margin:2px 0">${esc(m)}</p>`).join('')}</div>`; return; }
      const s = stateOf(APP.active());
      if (s.custom.length >= LIMITS.custom) { io.innerHTML = `<div class="notice warn" role="alert">Tu as déjà ${LIMITS.custom} univers : supprimes-en un avant d'importer.</div>`; return; }
      const u = Object.assign({ id: uid() }, r.value);
      s.custom.push(u); s.active = u.id; saveState(APP.active(), s);
      applyUniverse(true); if (APP.refreshColors) APP.refreshColors(); again();
      APP.toast('Univers importé et appliqué');
    };

    el.addEventListener('input', (e) => {
      if (!draft) return;
      const t = e.target;
      if (t.dataset.uvF) { draft[t.dataset.uvF] = t.dataset.uvF === 'accent' || t.dataset.uvF === 'bg' ? String(t.value).toLowerCase() : t.value; refreshPreview(); }
      else if (t.dataset.uvWord) { draft.words[t.dataset.uvWord] = t.value; refreshPreview(); }
      else if (t.dataset.uvRank != null) { draft.ranks[+t.dataset.uvRank] = t.value; refreshPreview(); }
    });
    el.addEventListener('change', (e) => {
      if (e.target.dataset.uvF === 'metaphor') { draft.metaphor = e.target.value; refreshPreview(); }
      if (e.target.dataset.uvFx && draft) { draft.fx = fxClean(Object.assign({}, draft.fx, { [e.target.dataset.uvFx]: e.target.dataset.uvFx === 'intensity' ? +e.target.value : e.target.value }), draft.metaphor); refreshPreview(); }
      if (e.target.id === 'uv-file') {
        const file = e.target.files[0]; if (!file) return;
        if (file.size > LIMITS.importChars * 4) { importResult('x'.repeat(LIMITS.importChars + 1)); return; }
        const r = new FileReader(); r.onload = () => importResult(String(r.result)); r.readAsText(file);
      }
    });
    el.addEventListener('click', (e) => {
      const t = e.target;
      const pick = t.closest('[data-uv-pick]');
      if (pick) { draft = null; activate(pick.dataset.uvPick); again(); APP.toast('Univers « ' + resolve(stateOf(APP.active())).name + ' » appliqué'); return; }
      if (t.closest('[data-uv-classic]')) { draft = null; activate('classic'); again(); APP.toast('Retour au Classique'); return; }
      if (t.closest('[data-uv-custom]')) {
        const u = resolve(stateOf(APP.active()));
        const pa = u.custom ? null : PRESET[u.id].palette[mode()];
        openEditor({ id: u.custom ? u.id : null, base: u.custom ? u.base : u.id, name: u.custom ? u.name : (u.name + ' (à ma façon)').slice(0, LIMITS.name), role: u.role, decor: u.decor, metaphor: u.metaphor, fx: Object.assign({}, u.fx), accent: pa ? pa.accent : u.accent, bg: pa ? pa.bg : u.bg, words: Object.assign({}, u.words), ranks: u.ranks.slice() });
        return;
      }
      if (t.closest('[data-uv-new]')) {
        const c = PRESET.classic, pa = c.palette[mode()];
        openEditor({ id: null, base: 'classic', name: 'Mon univers', role: '', decor: '', metaphor: 'classic', fx: fxDefault('classic'), accent: pa.accent, bg: pa.bg, words: {}, ranks: c.ranks.slice() });
        return;
      }
      const ed = t.closest('[data-uv-edit]');
      if (ed) { const u = stateOf(APP.active()).custom.find((x) => x.id === ed.dataset.uvEdit); if (u) openEditor(Object.assign(JSON.parse(JSON.stringify(u)), { fx: fxClean(u.fx, u.metaphor) })); return; }
      const ex = t.closest('[data-uv-export]');
      if (ex) {
        const u = stateOf(APP.active()).custom.find((x) => x.id === ex.dataset.uvExport); if (!u) return;
        const slug = u.name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'univers';
        APP.downloadFile('lifespan-univers-' + slug + '.json', exportText(u), 'application/json');
        APP.toast('Univers exporté');
        return;
      }
      const del = t.closest('[data-uv-del]');
      if (del) { const box = $(`[data-uv-confirm="${del.dataset.uvDel}"]`, el); if (box) box.innerHTML = `<div class="confirm">Supprimer cet univers ? <button class="btn sm danger" type="button" data-uv-del-yes="${esc(del.dataset.uvDel)}">Supprimer</button><button class="btn sm" type="button" data-uv-del-no>Annuler</button></div>`; return; }
      if (t.closest('[data-uv-del-no]')) { t.closest('.confirm').remove(); return; }
      const dy = t.closest('[data-uv-del-yes]');
      if (dy) {
        const s = stateOf(APP.active()); s.custom = s.custom.filter((u) => u.id !== dy.dataset.uvDelYes);
        if (s.active === dy.dataset.uvDelYes) s.active = 'classic';
        if (draft && draft.id === dy.dataset.uvDelYes) draft = null;
        saveState(APP.active(), s); applyUniverse(true); if (APP.refreshColors) APP.refreshColors(); again(); APP.toast('Univers supprimé');
        return;
      }
      if (t.closest('[data-uv-paste]')) { io.innerHTML = `<div class="field" style="margin-top:10px"><label for="uv-imp-text">Colle le contenu d'un univers exporté (JSON)</label><textarea id="uv-imp-text" maxlength="${LIMITS.importChars}"></textarea><button class="btn sm primary" type="button" data-uv-imp-go>Importer</button><div data-uv-imp-err></div></div>`; $('#uv-imp-text', el).focus(); return; }
      if (t.closest('[data-uv-imp-go]')) { importResult($('#uv-imp-text', el).value); return; }
      if (!draft) return;
      if (t.closest('[data-uv-rank-add]')) { if (draft.ranks.length < LIMITS.ranksMax) { draft.ranks.push(''); redrawRanks(draft.ranks.length - 1); } return; }
      const rd = t.closest('[data-uv-rank-del]');
      if (rd) { if (draft.ranks.length > 1) { draft.ranks.splice(+rd.dataset.uvRankDel, 1); redrawRanks(Math.min(+rd.dataset.uvRankDel, draft.ranks.length - 1)); } return; }
      if (t.closest('[data-uv-cancel]')) { draft = null; edBox.innerHTML = ''; return; }
      if (t.closest('[data-uv-save]')) {
        const cand = { name: draft.name, role: draft.role, decor: draft.decor, metaphor: draft.metaphor, fx: fxClean(draft.fx, draft.metaphor), accent: draft.accent, bg: draft.bg, words: {}, ranks: draft.ranks.filter((r) => String(r).trim()) };
        if (draft.base && PRESET[draft.base]) cand.base = draft.base;
        KEYS.forEach((k) => { if (draft.words[k] && String(draft.words[k]).trim()) cand.words[k] = draft.words[k]; });
        const r = validateUniverse(cand);
        if (!r.ok) { err(r.errors); return; }
        const s = stateOf(APP.active());
        let id = draft.id;
        if (id && s.custom.some((u) => u.id === id)) s.custom = s.custom.map((u) => (u.id === id ? Object.assign({ id }, r.value) : u));
        else {
          if (s.custom.length >= LIMITS.custom) { err(['Tu as déjà ' + LIMITS.custom + ' univers : supprimes-en un pour en créer un autre.']); return; }
          id = uid(); s.custom.push(Object.assign({ id }, r.value));
        }
        s.active = id; draft = null; saveState(APP.active(), s);
        applyUniverse(true); if (APP.refreshColors) APP.refreshColors(); again();
        APP.toast(notesShown.length ? 'Univers enregistré (couleurs ajustées pour rester lisibles)' : 'Univers enregistré et appliqué');
      }
    });
  }
  APP.universePanel = universePanel;
})(typeof window !== 'undefined' ? window : globalThis);
