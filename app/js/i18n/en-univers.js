/* Lifespan — dictionnaire anglais complémentaire (univers). Clé = texte français affiché. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  Object.assign((LS.I18N_EN = LS.I18N_EN || {}), {
    // Onglet et panneau
    'Univers': 'Universe',
    'Choisis l\'ambiance de ton aventure. Les courbes, le simulateur et l\'onglet Science restent identiques et lisibles dans tous les univers.': 'Choose the mood of your adventure. Charts, the simulator and the Science tab stay the same and readable in every universe.',
    'Univers prêts à l\'emploi': 'Ready-made universes',
    'Mes univers': 'My universes',
    'Personnaliser cet univers': 'Customize this universe',
    'Créer le mien': 'Create my own',
    'Revenir au Classique': 'Back to Classic',
    'Importer un univers (.json)': 'Import a universe (.json)',
    'Coller un univers': 'Paste a universe',
    'Colle le contenu d\'un univers exporté (JSON)': 'Paste the content of an exported universe (JSON)',
    'Importer': 'Import',
    'Modifier': 'Edit',
    'Exporter': 'Export',
    'Supprimer': 'Delete',
    'Annuler': 'Cancel',
    'Supprimer cet univers ?': 'Delete this universe?',
    'Crée d\'abord un profil : l\'univers choisi est propre à chaque personne.': 'Create a profile first: the chosen universe belongs to each person.',
    'Import refusé': 'Import rejected',
    // Créateur
    'Créateur d\'univers': 'Universe creator',
    'Créer mon univers': 'Create my universe',
    'Modifier mon univers': 'Edit my universe',
    'Nom de l\'univers': 'Universe name',
    'Ton rôle': 'Your role',
    'Décor': 'Setting',
    'Métaphore de progression': 'Progress metaphor',
    'Couleur d\'accent': 'Accent color',
    'Couleur de fond': 'Background color',
    'Ex. : Navigatrice des mers du Sud': 'E.g. Navigator of the southern seas',
    'Ex. : Archipel turquoise': 'E.g. Turquoise archipelago',
    'Vocabulaire des quêtes et rangs': 'Quest and rank vocabulary',
    'Laisse un champ vide pour garder le mot classique.': 'Leave a field empty to keep the classic word.',
    'Noms des rangs (du premier au dernier)': 'Rank names (first to last)',
    'Ajouter un rang': 'Add a rank',
    'Enregistrer et appliquer': 'Save and apply',
    'Aperçu de l\'univers': 'Universe preview',
    'Mon univers': 'My universe',
    'Points gagnés (XP)': 'Points earned (XP)',
    'Quête (une)': 'Quest (one)',
    'Quêtes (plusieurs)': 'Quests (several)',
    'Série de jours': 'Day streak',
    'Nom de l\'avancée': 'Name of the progress step',
    'Rang': 'Rank',
    'Niveaux (classique)': 'Levels (classic)',
    'Gravir une tour': 'Climb a tower',
    'Avancer sur une piste': 'Ride along a trail',
    'Monter en orbite': 'Rise into orbit',
    'Faire pousser un jardin': 'Grow a garden',
    'Contraste vérifié : texte et accent lisibles en mode clair et sombre.': 'Contrast checked: text and accent are readable in light and dark mode.',
    'En mode sombre, le fond a été assombri pour que le texte reste lisible.': 'In dark mode, the background was darkened so text stays readable.',
    'En mode clair, le fond a été éclairci pour que le texte reste lisible.': 'In light mode, the background was lightened so text stays readable.',
    'En mode sombre, la couleur d\'accent a été éclaircie pour atteindre le contraste minimal (4,5 pour 1).': 'In dark mode, the accent color was lightened to reach the minimum contrast (4.5 to 1).',
    'En mode clair, la couleur d\'accent a été foncée pour atteindre le contraste minimal (4,5 pour 1).': 'In light mode, the accent color was darkened to reach the minimum contrast (4.5 to 1).',
    'Tes couleurs restent enregistrées ; la correction s\'applique seulement à l\'affichage.': 'Your colors are kept as chosen; the correction only applies on screen.',
    'Univers importé et appliqué': 'Universe imported and applied',
    'Univers exporté': 'Universe exported',
    'Univers supprimé': 'Universe deleted',
    'Retour au Classique': 'Back to Classic',
    'Univers enregistré et appliqué': 'Universe saved and applied',
    'Univers enregistré (couleurs ajustées pour rester lisibles)': 'Universe saved (colors adjusted to stay readable)',
    // Validation
    'Fichier vide.': 'Empty file.',
    'Fichier trop volumineux pour un univers.': 'File too large for a universe.',
    'Ce n\'est pas un fichier JSON valide.': 'This is not a valid JSON file.',
    'Ce fichier n\'est pas un univers Lifespan.': 'This file is not a Lifespan universe.',
    'L\'univers doit être un objet.': 'The universe must be an object.',
    'Nom : obligatoire.': 'Name: required.',
    'Identifiant invalide.': 'Invalid identifier.',
    'Univers de départ inconnu.': 'Unknown starting universe.',
    'Vocabulaire : objet attendu.': 'Vocabulary: object expected.',
    'Rangs : liste attendue.': 'Ranks: list expected.',
    'Rangs : au moins un nom.': 'Ranks: at least one name.',
    'Fond : couleur au format #rrggbb (minuscules).': 'Background: color in #rrggbb format (lower case).',
    'Accent : couleur au format #rrggbb (minuscules).': 'Accent: color in #rrggbb format (lower case).',

    // Univers : noms, rôles, décors
    'Classique': 'Classic',
    'Scientifique de ta propre vie': 'Scientist of your own life',
    'Laboratoire sobre, matrice de points': 'Clean lab, dot matrix',
    'Chevalier & la Tour': 'Knight & the Tower',
    'Chevalier·ère en ascension': 'Knight on the rise',
    'Tour de pierre aux bannières dorées': 'Stone tower with golden banners',
    'Cowboy & la Frontière': 'Cowboy & the Frontier',
    'Cavalier·ère de l\'Ouest': 'Rider of the West',
    'Piste poussiéreuse au soleil couchant': 'Dusty trail at sunset',
    'Explorateur spatial': 'Space explorer',
    'Explorateur·rice des étoiles': 'Star explorer',
    'Station orbitale et champ d\'étoiles': 'Orbital station and star field',
    'Jardin zen': 'Zen garden',
    'Jardinier·ère patient·e': 'Patient gardener',
    'Sable ratissé, mousse et pierres calmes': 'Raked sand, moss and quiet stones',

    // Vocabulaire des univers
    'XP': 'XP', 'Niveau': 'Level', 'Titre': 'Title', 'Quête': 'Quest', 'Quêtes': 'Quests', 'Série': 'Streak', 'Badge': 'Badge', 'Défi': 'Challenge', 'Journée parfaite': 'Perfect day', 'Habitude': 'Habit',
    'Gloire': 'Glory', 'Palier': 'Tier', 'Grade': 'Grade', 'Mission': 'Mission', 'Missions': 'Missions', 'Veille': 'Watch', 'Blason': 'Crest', 'Épreuve': 'Trial', 'Journée héroïque': 'Heroic day', 'Serment': 'Oath', 'Étage': 'Floor',
    'Pépites': 'Nuggets', 'Relais': 'Relay', 'Réputation': 'Reputation', 'Contrat': 'Job', 'Contrats': 'Jobs', 'Chevauchée': 'Ride', 'Étoile': 'Star', 'Duel': 'Showdown', 'Journée de légende': 'Legendary day', 'Routine du ranch': 'Ranch routine', 'Borne': 'Milestone',
    'Énergie': 'Energy', 'Palier de vol': 'Flight tier', 'Propulsion': 'Thrust', 'Insigne': 'Insignia', 'Manœuvre': 'Maneuver', 'Mission parfaite': 'Perfect mission', 'Protocole': 'Protocol', 'Orbite': 'Orbit',
    'Graines': 'Seeds', 'Saison': 'Season', 'Voie': 'Path', 'Intention': 'Intention', 'Intentions': 'Intentions', 'Floraison': 'Bloom', 'Fleur': 'Flower', 'Pratique': 'Practice', 'Journée en harmonie': 'Day in harmony', 'Rituel': 'Ritual', 'Pousse': 'Sprout',

    // Rangs
    'Légende vivante': 'Living legend',
    'Écuyer·ère': 'Squire', 'Page': 'Page', 'Sentinelle': 'Sentinel', 'Garde du donjon': 'Keep guard', 'Chevalier·ère': 'Knight', 'Chevalier·ère errant·e': 'Knight errant', 'Gardien·ne de la tour': 'Tower warden', 'Champion·ne': 'Champion', 'Seigneur·e des remparts': 'Lord of the ramparts', 'Paladin': 'Paladin', 'Légende de la Tour': 'Legend of the Tower',
    'Pied-tendre': 'Greenhorn', 'Garçon·ne d\'écurie': 'Stable hand', 'Convoyeur·se': 'Drover', 'Éclaireur·se': 'Scout', 'Cavalier·ère': 'Rider', 'Pisteur·se': 'Tracker', 'Adjoint·e du shérif': 'Deputy', 'Shérif': 'Sheriff', 'Ranger': 'Ranger', 'Pionnier·ère': 'Pioneer', 'Légende de l\'Ouest': 'Legend of the West',
    'Cadet·te': 'Cadet', 'Recrue': 'Recruit', 'Pilote': 'Pilot', 'Navigateur·rice': 'Navigator', 'Spécialiste de mission': 'Mission specialist', 'Commandant·e de bord': 'Flight commander', 'Capitaine': 'Captain', 'Explorateur·rice lointain·e': 'Deep-space explorer', 'Amiral·e': 'Admiral', 'Pionnier·ère des étoiles': 'Star pioneer', 'Légende galactique': 'Galactic legend',
    'Graine': 'Seed', 'Germe': 'Shoot', 'Bourgeon': 'Bud', 'Feuille': 'Leaf', 'Bonsaï': 'Bonsai', 'Arbre': 'Tree', 'Bosquet': 'Grove', 'Forêt calme': 'Quiet forest', 'Maître du jardin': 'Garden master'
  });
  (LS.I18N_EN_PATTERNS = LS.I18N_EN_PATTERNS || []).push(...[
    [/^Univers « (.+) » appliqué$/, (m, n) => 'Universe “' + ((root.LS.I18N_EN || {})[n] || n) + '” applied'],
    [/^Supprimer l'univers (.+)$/, 'Delete the universe $1'],
    [/^Retirer le rang (\d+)$/, 'Remove rank $1'],
    [/^Rang (\d+)$/, 'Rank $1'],
    [/^Rang (\d+) : (\d+) caractères au plus\.$/, 'Rank $1: $2 characters at most.'],
    [/^(Nom|Rôle|Décor) : texte de (\d+) caractères au plus, sans caractère spécial invisible\.$/, (m, f, n) => ({ Nom: 'Name', 'Rôle': 'Role', 'Décor': 'Setting' }[f]) + ': text of ' + n + ' characters at most, without invisible special characters.'],
    [/^Mot « (.+) » : (\d+) caractères au plus\.$/, 'Word “$1”: $2 characters at most.'],
    [/^Mot inconnu : (.+)$/, 'Unknown word: $1'],
    [/^Champ inconnu : (.+)$/, 'Unknown field: $1'],
    [/^Rangs : (\d+) au plus\.$/, 'Ranks: $1 at most.'],
    [/^Métaphore : une valeur de la liste \((.+)\)\.$/, 'Metaphor: a value from the list ($1).'],
    [/^Tu as déjà (\d+) univers : supprimes-en un (?:avant d'importer|pour en créer un autre)\.$/, 'You already have $1 universes: delete one first.'],
    [/^(.+) \(à ma façon\)$/, '$1 (my way)'],
    // T9 : textes composés avec un mot d'univers (Rituel du jour, Floraison 3 j, +60 Pépites…).
    // Chaque motif ne traduit que si le mot d'univers est connu du dictionnaire ; sinon le texte reste tel quel.
    [/^(.+) du jour$/, (m, w) => { const e = uw(w); return e ? 'Daily ' + lc(e) : m; }],
    [/^(.+) de la semaine$/, (m, w) => { const e = uw(w); return e ? 'Weekly ' + lc(e) : m; }],
    [/^(\d+) (.+) (?:faites|faits|validées|validés)$/, (m, n, w) => { const e = uw(w); return e ? n + ' ' + lc(e) + ' done' : m; }],
    [/^(\d+) (.+) gagnés?$/, (m, n, w) => { const e = uw(w); return e ? n + ' ' + e + ' earned' : m; }],
    [/^\+(\d+) (.+)$/, (m, n, w) => { const e = uw(w); return e ? '+' + n + ' ' + e : m; }],
    [/^(\d+) \/ (\d+) (.+)$/, (m, a, b, w) => { const e = uw(w); return e ? a + ' / ' + b + ' ' + e : m; }],
    [/^(.+) (\d+) \/ (\d+) · (.+)$/, (m, w, a, b, r) => { const e = uw(w), er = uw(r); return e ? e + ' ' + a + ' / ' + b + ' · ' + (er || r) : m; }],
    [/^(.+) au (.+) (\d+) · encore (\d+) (.+)$/, (m, r, lv, n, x, xp) => { const er = uw(r), el = uw(lv), ex = uw(xp); return er && el ? er + ' at ' + lc(el) + ' ' + n + ' · ' + x + ' ' + (ex || xp) + ' to go' : m; }],
    [/^(\d+) (.+)$/, (m, n, w) => { const e = uw(w); return e ? n + ' ' + lc(e) : m; }],
    [/^(.+) (\d+) j$/, (m, w, n) => { const e = uw(w); return e ? e + ' ' + n + ' d' : m; }],
    [/^(.+) · (\d+)$/, (m, w, n) => { const e = uw(w); return e ? e + ' · ' + n : m; }]
  ]);
  // Traduction d'un mot d'univers (ou rang) connu ; null sinon. Casse du premier caractère tolérée (« au relais »).
  function uw(w) {
    const D = (root.LS && root.LS.I18N_EN) || {};
    const k = String(w).trim();
    if (D[k] != null) return D[k];
    const cap = k.charAt(0).toUpperCase() + k.slice(1);
    return D[cap] != null ? D[cap] : null;
  }
  function lc(s) { return /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s; }
})(typeof window !== 'undefined' ? window : globalThis);
