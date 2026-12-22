# Contrats — l'Aventure (jeu de rôle), objectifs précis, santé, widget, graphiques (branche `feat/anime`)

Complète `docs/CONTRATS-ANIME.md` (règles communes, jetons, dessins `LS.Anime`). Mécaniques communes au jeu de rôle papier (d20 + bonus contre difficulté) ; textes, noms et cartes 100 % originaux : aucun terme, monstre, sort ou lieu tiré d'un jeu ou d'un film existant.

## Principes non négociables
1. Une action réelle → une action de jeu. Le jeu ne rapporte **jamais d'XP** (pas de boucle) : seulement objets, pièces (via l'API existante), histoire, esprits.
2. On récompense l'effort, jamais un poids, une mesure clinique ou un résultat de santé.
3. Un malus est court, visible, réparable, et n'enlève jamais XP, série, pièces, objets ni étape franchie. Ton bienveillant, jamais culpabilisant.
4. Toujours désactivable : mode Doux (aucun malus), mode Repos (maladie, garde, vacances : rien ne se dégrade, aucune notification de relance).

## Moteur pur `LS.Adventure` (`app/js/adventure.js`) — tâche 8
Données : `prof.game.adv` créé à la demande, nettoyé à chaque lecture (`clean`), ancien profil sans erreur :
`{ v:1, mode:'doux'|'aventure'|'heroique', startXp, spent, hearts, maps:{ [metaphor]:{ at:'r-n', done:{ 'r-n':'win'|'mixed' }, tries } }, bag:{ [itemId]:qte }, worn:{ relic?, charm?, tool? }, fx:[{ id, n }], pity, rest:null|{ from, until }, fate:'AAAA-MM-JJ'|null, chest:{ [jour]:itemId }, log:[≤40] }`
- **Actions** : `floor((prof.xp − startXp) / 30) − spent`, bornées 0..12. Nouveau joueur : 3 offertes.
- **Statistiques** 6–20 : `vigueur` (bouger), `force` (renforcement), `vitalite` (manger, boire moins, tabac), `esprit` (sommeil, apprendre), `calme` (stress, méditation, nature), `lien` (social). Départ 8 ; montent avec le nombre de jours où un objectif du domaine est fait sur 28 jours, plus une part à vie (√). `stats(prof, now) → { vigueur:{ score, mod, days, next }, … }`, `mod = floor((score − 10) / 2)`. Jamais liées à une valeur de santé.
- **Jet** : `check({ stat, dc, prof, rng }) → { die, die2?, mod, bonus, total, dc, result:'crit'|'win'|'fail'|'fumble' }`. 20 naturel = réussite éclatante + trésor ; 1 naturel = complication. Affiner = relancer une fois avec l'objet adéquat. Le hasard passe toujours par `rng` injectable ; le résultat est enregistré AVANT l'animation (pas de triche en rechargeant).
- **Échec** : −1 cœur (−2 si fumble) ; on peut réessayer ou choisir une autre voie ; après 2 échecs sur une étape on passe quand même (« mixed », petite récompense). 0 cœur → retour au camp de la région, cœurs remis à 3 le lendemain ou en faisant 2 objectifs. Cœurs max 5 + mod vitalite (≥ 0). Un objectif réel fait = +1 cœur.
- **Dé du destin** (absence) : si ≥ 2 jours pleins d'affilée sans aucun objectif, hors Repos et hors mode Doux, un seul lancer au retour. 1–2 « Brume épaisse » (−2, 3 jets) ; 3–4 « Sac alourdi » (−1, 2 jets) ; 5 rien ; 6 « Repos bienfaisant » (+1, 3 jets). Héroïque et ≥ 4 jours : deux dés, on garde le plus bas. 2 objectifs faits le même jour effacent le malus. Un gel de série utilisé protège aussi ce jour. Mode Doux : cadeau de retour.
- **Trésors** : `loot(prof, rng, table)` ; commun 60 %, rare 27 %, épique 11 %, légendaire 2 % ; après 7 trésors sans rare ou mieux, rare garanti. Coffre aléatoire : 1 chance sur 6 quand un objectif est coché, au plus 1 par jour (événement `habit-done`). Environ 24 objets : reliques (+1 à une statistique portée), charmes (relance, ignorer un malus), outils (révéler la difficulté, +2 à un jet), provisions (+2 cœurs), souvenirs (pure collection).
- API : `clean, state(prof, now), stats, check, choose(prof, choiceIndex, rng, now), move, camp, loot, useItem, equip, fateDue(prof, now), rollFate, setMode, setRest, ITEMS, MODES`.

## Histoires `LS.AdventureData` (`app/js/adventure-data.js` + `app/js/i18n/en-adventure.js`) — tâche 9
`{ [metaphor]: { title, intro, regions:[5 × { id:0..4, name, intro, boss, nodes:[6 × NODE] }], end } }` pour `classic, tower, trail, space, garden`. Les noms de région reprennent `worlds` de `univers.js`.
`NODE = { type:'recit'|'epreuve'|'rencontre'|'tresor'|'camp'|'gardien', title, text (≤ 260 caractères), choices:[1..3 × { label (≤ 46), stat, dc, win (≤ 170), fail (≤ 170) }] }`. `recit`, `tresor`, `camp` : un seul choix sans `stat`. Chaque région : récit, épreuve, rencontre, trésor ou camp, épreuve, gardien. DC : région 0 = 9–11 … région 4 = 14–17. Les 6 statistiques servent également. Chaque univers a un vrai fil (début, tournant, fin) et 2–3 personnages récurrents originaux. Français littéraire simple, tutoiement, sans genre imposé au héros (écriture qui évite l'accord).

## Écran `app/js/app/adventure-ui.js`, `app/css/adventure.css` — tâche 8
- Emplacement `data-slot="adventure"` (Quêtes, tout en haut) : carte « L'Aventure » = carte peinte de la région sur canvas (sentier sinueux, 6 étapes, position du héros `LS.Anime.person`, étapes franchies allumées, brouillard sur la suite), actions restantes, cœurs, bouton principal « Jouer (n) ». Emplacement `data-slot="char-sheet"` (Maintenant, à la place de l'ancien avatar) : fiche de personnage : héros peint, niveau, titre, cœurs, 6 statistiques en barres avec « ce qui la fait monter », équipement, effets en cours.
- Feuille d'étape (`APP.sheet`) : illustration (vista + personnages), texte, choix avec statistique, bonus et chances en %, puis le **d20 dessiné et animé** (≈ 1,2 s, passable, image fixe si animations réduites), résultat en toutes lettres (`aria-live`).
- Onglets de la feuille « Aventure » : Carte (5 régions), Sac, Journal, Options (mode, repos jusqu'au…, dés rapides, notifications).
- Événements émis : `adv` après chaque changement.

## Objectifs précis, santé, widget, notifications — tâche 11
- Chaque objectif du jour montre une cible mesurable, l'avancement (`2 900 / 6 000 pas`), le domaine/statistique qu'il nourrit, l'XP, et un premier pas concret (« 10 min de marche après le dîner ≈ 1 100 pas »). Avancement automatique depuis Health Connect (pas, sommeil, exercice) et validation automatique quand la cible est atteinte, une seule fois, annulable.
- Widget Android : anneau/barre du jour, prochain objectif, actions d'aventure prêtes, série ; clé JSON étendue de façon rétrocompatible.
- Notifications (toutes réglables, heures calmes 21 h 30–8 h, au plus 2 par jour) : actions prêtes, coffre trouvé non ouvert, rappel doux avant un dé du destin (J+1), bilan du dimanche existant. Aucune pendant le mode Repos.

## Graphiques et verre liquide — tâche 10
`charts.js` : même API publique ; rendu plus lisible (aire douce, étiquettes directes, repère d'aujourd'hui, infobulle tactile, anneaux pleins au lieu de points). Verre liquide : classe `.glass` (fond translucide, flou, reflet de bord, repli opaque si `backdrop-filter` ou transparence réduite) pour barre d'onglets, barre du haut, feuilles et étiquettes posées sur un décor — jamais sous un long texte.

## Fichiers
| Tâche | Fichiers réservés |
|---|---|
| 8 (Opus) | `app/js/adventure.js`, `app/js/app/adventure-ui.js`, `app/css/adventure.css`, `app/js/i18n/en-adventure-ui.js`, `tests/adventure.test.mjs` |
| 9 (Sonnet) | `app/js/adventure-data.js`, `app/js/i18n/en-adventure.js`, `tests/adventure-data.test.mjs` |
| 10 (Sonnet) | `app/js/charts.js`, `app/css/*.css` sauf voyage, scene, spirits, adventure, missions |
| 11 (Sonnet) | `app/js/app/missions.js`, `app/js/app/habits.js`, `app/js/app/health.js`, `app/js/app/gamify.js` (rappels seulement), `app/css/missions.css`, `app/js/i18n/en-missions.js`, `en-extras.js`, `android-extra/`, leurs tests |
| Coordinateur | tout le reste (`index.html`, `sw.js`, vues, `anime*.js`, `voyage.js`, `scene*.js`) |

## Ajouts du 2026-12-22 (2ᵉ message)
- **Pas de verre translucide.** Cadres thématiques par univers : `app/css/frames.css` (tâche 10), classes `.gf*`.
- **Personnage façonnable** à l'entrée de l'Aventure, statistiques de départ issues des habitudes actuelles, `adv.base`, apparence qui évolue (`LS.Adventure.lookOf`, `LS.Anime.person({ muscle, glowUp, upright })`). Jamais de changement négatif du corps.
- **Objectifs par IA** (tâche 12, Sonnet) : `app/js/app/ai-goals.js`, `app/css/ai-goals.css`, `app/js/i18n/en-ai-goals.js`, `app/js/ai.js`, `app/js/i18n/en-ai.js`, `tests/ai-goals.test.mjs`, emplacement `data-slot="ai-goals"` (Quêtes).
