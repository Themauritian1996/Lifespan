/* Lifespan — anglais récompenses (G1/G2). Contrat : docs/CONTRATS-GAMIFICATION-PLAN.md */
(function (root) {
  const LS = (root.LS = root.LS || {});

  /* === G1 — moteur des récompenses (boutique, boss, compagnon, rattrapage, messages) === */
  Object.assign((LS.I18N_EN = LS.I18N_EN || {}), {
    // Boutique (28 objets)
    'Gel de série': 'Streak freeze',
    'Aura boréale': 'Northern aura',
    'Trophée de constance': 'Consistency trophy',
    'Blouse de chercheur': 'Researcher coat',
    'Tenue de stratège': 'Strategist outfit',
    'Sphère d\'analyse': 'Analysis sphere',
    'Hibou ambré': 'Amber owl',
    'Reflet prismatique': 'Prismatic sheen',
    'Cape de sentinelle': 'Sentinel cloak',
    'Armure solaire': 'Solar armor',
    'Bannière dorée': 'Golden banner',
    'Jeune griffon': 'Young griffin',
    'Halo de braise': 'Ember halo',
    'Gilet d\'éclaireur': 'Scout vest',
    'Poncho du couchant': 'Sunset poncho',
    'Feu de camp': 'Campfire',
    'Renard des dunes': 'Dune fox',
    'Poussière d\'or': 'Gold dust',
    'Combinaison de vol': 'Flight suit',
    'Scaphandre nébuleuse': 'Nebula suit',
    'Balise stellaire': 'Star beacon',
    'Sonde luciole': 'Firefly probe',
    'Éclat de supernova': 'Supernova glow',
    'Tunique de lin': 'Linen tunic',
    'Manteau de floraison': 'Blossom robe',
    'Lanterne de pierre': 'Stone lantern',
    'Carpe lumineuse': 'Luminous koi',
    'Brume de jade': 'Jade mist',

    // Compagnon : espèces et stades
    'Hibou curieux': 'Curious owl',
    'Dragonnet des tours': 'Tower hatchling',
    'Renard des plaines': 'Plains fox',
    'Drone compagnon': 'Companion drone',
    'Esprit de mousse': 'Moss spirit',
    'Éclosion': 'Hatchling',
    'Compagnon': 'Companion',
    'Gardien': 'Guardian',

    // Boss de la semaine
    'Brume d\'inertie': 'Mist of inertia',
    'Titan de la fatigue': 'Titan of fatigue',
    'Spectre du retard': 'Specter of delay',
    'Golem de routine': 'Routine golem',
    'Hydre des écrans': 'Screen hydra',
    'Ombre du doute': 'Shadow of doubt',
    'Colosse d\'apathie': 'Colossus of apathy',
    'Tempête de dispersion': 'Storm of distraction',

    // Quêtes, badge et messages
    'Boss vaincu': 'Boss defeated',
    'Coffre du jour': 'Daily chest',
    'Ne jamais manquer 2 fois': 'Never miss twice',
    'Gel de série utilisé · ta série continue !': 'Streak freeze used · your streak continues!',
    'Gel de série appliqué': 'Streak freeze applied'
  });

  (LS.I18N_EN_PATTERNS = LS.I18N_EN_PATTERNS || []).push(
    [/^Objet obtenu · (.+)$/, (m, n) => 'Item unlocked · ' + ((LS.I18N_EN || {})[n] || n)],
    [/^Coffre ouvert · \+(\d+) pièces · \+1 gel de série$/, 'Chest opened · +$1 coins · +1 streak freeze'],
    [/^Coffre ouvert · \+(\d+) pièces$/, 'Chest opened · +$1 coins'],
    [/^Boss de la semaine vaincu · \+(\d+) pièces$/, 'Weekly boss defeated · +$1 coins'],
    [/^Rattrapage réussi · \+(\d+) pièces$/, 'Recovery complete · +$1 coins'],
    [/^Semaine parfaite · \+(\d+) pièces$/, 'Perfect week · +$1 coins']
  );
  /* === Fin G1 === */
})(typeof window !== 'undefined' ? window : globalThis);
