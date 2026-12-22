# Contrats — refonte « anime peint » (branche `feat/anime`)

## Objectif
Donner à Lifespan l'allure d'un film d'animation peint à la main (gouache, grands cumulus, prairies au vent, lumière douce),
rendre la simulation vivante et la gamification plus tendre. Style original : aucun personnage, décor ou logo d'une œuvre existante,
aucun nom de studio dans l'interface.

## Critères de réussite
- `bash scripts/verify.sh` vert ; 0 erreur console ; aucun débordement horizontal à 360 px ; clair et sombre ; FR et EN ; animations réduites = image fixe.
- Aucun changement du modèle scientifique (`model.js`, `engine.js`, `sources.js`, `wellbeing.js`). Jamais « tu mourras à X ans » : on dit « âge attendu ».
- Plus de Three.js (≈ 750 Ko de moins). Polices embarquées, aucun appel externe.

## Hors périmètre
Cloud, IA, Android natif, moteur du plan. Aucune fusion dans `main` sans accord.

## Propriétaires (un fichier = un seul)
| Tâche | Fichiers |
|---|---|
| **A** Moteur, scène, Voyage, avatar (coordinateur) | `app/index.html`, `app/sw.js`, `tools/`, `app/css/fonts.css`, `app/js/anime.js`, `app/js/avatar.js`, `app/js/hero.js`, `app/js/app/scene.js`, `app/js/app/scene-anime.js`, `app/js/app/voyage.js`, `app/css/voyage.css`, `app/css/scene.css`, `app/js/i18n/en-anime.js`, `app/js/app/view-sim.js`, `app/js/app/view-quests.js`, `tests/anime.test.mjs` |
| **B** Habillage de l'interface | toutes les autres `app/css/*.css` sauf `spirits.css`, la palette `classic` de `app/js/app/univers.js`, `app/assets/*.svg`, `app/manifest.webmanifest`, `MASTER.md` §6, tests CSS/univers si une valeur attendue change |
| **C** Carnet des esprits + Défi du vent | `app/js/app/spirits.js`, `app/css/spirits.css`, `app/js/i18n/en-spirits.js`, `tests/spirits.test.mjs` |

## Direction visuelle (B)
Papier de carnet et ciel d'été, pas un tableau de bord. L'accent est le vert prairie profond ; le rouge coquelicot est rare (alerte, série).
| Jeton | Clair (`classic`) | Sombre (`classic`, nuit bleue) |
|---|---|---|
| `--bg` | `#e6f0ee` (ciel laiteux) | `#141d2e` |
| `--surface` | `#fffdf6` (papier) | `#1c2740` |
| `--surface-2` | `#f3f2e4` | `#26334f` |
| `--surface-3` | `#e5e8d6` | `#32415f` |
| `--line` / `--line-strong` | `#d6dccb` / `#a9b5a0` | `#33425f` / `#4d5f80` |
| `--text` / `--text-2` | `#23352f` / `#3c4f47` | `#f6f1e1` / `#d8d8cd` |
| `--muted` / `--faint` | `#5a6b62` / `#9aa79c` | `#a3afc2` / `#67758f` |
| `--accent` / `--accent-ink` | `#2f7048` / `#fffdf6` | `#9ed48a` / `#13210f` |
Ajuster au plus près si un test de contraste AA l'exige. Le thème par défaut du système reste respecté.
- Polices (déjà embarquées par `fonts.css`) : `--f-body` et `--f-num` = `'Zen Maru Gothic'` (400, 500, 700) ; `--f-brand` = `'Kiwi Maru'` (500), utilisée pour h1, h2 et le mot-marque. **Plus de police mono ni d'étiquettes en capitales espacées** : `--f-mono` pointe vers Zen Maru Gothic, étiquettes en casse normale, 13 px, graisse 500.
- Formes : cartes papier 22 px, filet fin, ombre douce teintée (pas noire), pas de dégradé décoratif, pas de matrice de points en fond (la remplacer par un grain de papier très léger ou rien).
- Boutons : principal vert plein ; secondaire papier avec filet ; hauteur ≥ 44 px, coins 999px. Barre d'onglets : l'onglet actif a une pastille douce derrière l'icône.
- Les 4 autres univers gardent leur palette, mais profitent des polices et des formes.

## API du moteur (`LS.Anime`, `app/js/anime.js`, fourni par A)
- `LS.Anime.spirit(ctx, id, x, y, size, t, { asleep })` : dessine l'esprit `id` centré en (x, y), taille en px CSS, `t` en secondes (0 = image fixe). `asleep: true` = silhouette endormie (non découvert).
- `LS.Anime.SPIRITS` = `['brise','rosee','braise','lune','mousse','galet','pollen','nuage','luciole','racine','echo','aurore']`.

## C — Carnet des esprits (écran Quêtes, emplacement `data-slot="spirits"`)
Douze petits esprits originaux, découverts par de vraies actions. **Aucune donnée nouvelle** pour savoir si un esprit est découvert : calculé à partir du profil (`checkins`, `quests`, `game.days`, `game.perfect`, `history`, `goal`, `xp`, `badges`…).
- Logique pure `LS.spiritsLogic` (testable sous Node) : `list(prof, now) → [{ id, name, domain, hint, story, found, cur, target }]`, `defi(...)` ci-dessous.
- Récompenser l'effort et la régularité, jamais une valeur de santé ni un poids. Les conditions doivent être atteignables (de 1 jour à ≈ 60 jours) et réparties : mouvement, sommeil, alimentation, calme, liens, régularité, simulation, objectif.
- Interface : une carte « Carnet des esprits · n sur 12 », grille de vignettes (un canvas par vignette OU un seul canvas, au choix ; animation seulement si visible et si `!APP.reducedMotion()`), bouton ≥ 44 px par esprit qui ouvre `APP.sheet` : grand dessin animé, nom, petite histoire de 2 phrases, « Comment le rencontrer » + progression. Un esprit nouvellement découvert est annoncé une seule fois par `APP.toast` (mémoriser les ids vus dans `prof.game.spiritsSeen`, seule donnée ajoutée).

## C — Défi du vent (écran Simuler, emplacement `data-slot="sim-defi"`)
Petit casse-tête pédagogique hebdomadaire : « Gagne +N ans en bonne santé avec au plus K changements ».
- Le défi de la semaine est déterministe (semaine + id du profil) et **toujours réalisable** : cible calculée depuis les leviers réels (`APP.ctxFor(prof).lev`, `LS.engine`), à ≈ 70 % du meilleur gain possible avec K leviers (K = 2 ou 3).
- Écoute `APP.on('sim', ({ prof, base, q, evBase, ev, changed }) => …)` (émis par `view-sim.js` à chaque réglage) : jauge de gain en direct, pastilles des changements utilisés, message si K est dépassé.
- Réussi : célébration (`LS.FX.burst` si présent), +40 XP une seule fois par semaine via `APP.addXP`, mémorisé dans `prof.game.defi = { [semaine]: 1 }` (garder 8 semaines). Si aucun gain réaliste n'existe (profil déjà optimal), message d'encouragement, pas de défi.

## Règles communes
Scripts classiques (IIFE, `window.LS`), CSP `script-src 'self'`, textes FR dans le code + dictionnaires EN `app/js/i18n/en-*.js`, `esc()` sur tout texte saisi, jetons CSS seulement, cibles ≥ 44 px, AA.
Voir aussi `docs/CONTRATS-V4.md`.
