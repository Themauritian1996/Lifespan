# Contrats — interface mobile, boutons, scène 3D et animations (PR n°4)

Branche d'intégration : `feat/ui-3d`. Trois tâches parallèles ; chaque fichier n'a qu'un propriétaire.

## Propriété des fichiers
| Tâche | Fichiers autorisés |
|---|---|
| **U** — mise en page mobile et boutons | `app/css/styles.css`, `app/css/gamify.css`, `app/css/missions.css`, `app/css/units.css`, `app/js/app/view-quests.js`, `app/js/app/view-now.js` (classes et balisage seulement), `app/js/app/habits.js` (balisage seulement), `tests/ui-layout.test.mjs` (nouveau) |
| **S** — scène 3D | `app/js/app/scene3d.js`, `app/js/app/scene.js`, `app/css/scene.css`, `app/js/i18n/en-scene.js`, `tests/scene3d.test.mjs` (nouveau) |
| **M** — animations d'interface | `app/js/app/motion.js`, `app/css/motion.css`, `app/js/app/fx.js`, `app/css/fx.css`, `tests/motion.test.mjs` (nouveau) |

Fichiers du coordinateur (ne pas toucher) : `app/index.html`, `app/sw.js` (déjà `lifespan-v10`, fichiers déjà listés), `app/js/vendor/three.min.js` (Three.js r149, licence MIT, script classique qui définit `window.THREE`), `app/js/app/core.js`, `docs/`.

Ordre de chargement : `vendor/three.min.js` → `scene.js` → `scene3d.js` … `onboarding.js` → `motion.js` → `main.js`. `motion.css` est chargé après `units.css`.

## Règles communes
- Scripts classiques (pas de modules), compatibles `file://`, WebView et Capacitor Android. CSP : `script-src 'self'` (pas d'`eval`, pas de `new Function`).
- `APP.reducedMotion()` vrai → aucune animation de mouvement (fondus courts au plus), scène 3D en image fixe ou repli 2D.
- Clair/sombre, FR/EN (`APP.word` / dictionnaires `js/i18n/`), cibles tactiles ≥ 44 px, aucun défilement horizontal à 360 px.
- Aucune donnée nouvelle dans le profil.
- `bash scripts/verify.sh` doit rester vert ; aucun test supprimé ou affaibli.

## U — système de boutons
Trois variantes seulement : `.btn.primary` (plein, couleur d'accent), `.btn` (secondaire : contour), `.btn.ghost` (discret). Tailles : par défaut 44 px, `.btn.sm` 36 px visibles (zone tactile 44 px), `.btn.wide` pleine largeur. Même rayon partout (`--r-btn`), icône 18 px alignée sur le texte, texte sur une ligne avec points de suspension si nécessaire. Dans une carte de moins de 360 px de large, les boutons d'action passent en pleine largeur (requête de conteneur `@container` sur `.tile`).

Grille : sous 720 px, toutes les cartes `.tile` occupent toute la largeur (une seule colonne), sauf les éléments explicitement marqués `.pair` qui restent deux par ligne.

## S — API de la scène 3D
`LS.Scene3D = { supported(): boolean, mount(el, state, opts) → { update(state), pose(name), destroy() } }`
- `state` : l'objet renvoyé par `sceneState` de `scene.js` (métaphore, rang, frac, stage, série, tâches faites, météo…) plus `hero` (nettoyé), `colors` (jetons CSS de l'univers), `fx` (`APP.fxOf()`).
- `scene.js` garde la logique pure et le repli 2D. Il choisit la 3D si `LS.Scene3D && LS.Scene3D.supported()` et si les animations ne sont pas réduites ; sinon il garde la scène 2D actuelle. Une préférence existante (`sceneHidden`) reste respectée.
- Rendu : une seule `WebGLRenderer`, `devicePixelRatio` plafonné à 2, rendu en pause quand la scène est hors écran (`IntersectionObserver`) ou l'onglet caché, `destroy()` libère géométries, matériaux et contexte. Perte de contexte WebGL → repli 2D sans erreur.
- Contenu : décor propre à chaque métaphore (classic, tower, trail, space, garden), qui grandit avec le rang ; lumière et ciel selon l'heure ; héros 3D construit à partir de `prof.game.hero` (couleurs, coiffure, tenue) ; caméra qui bouge doucement ; poses `cheer` et `victory` sur les événements existants.

## M — animations d'interface
- Écoute `APP.on('render', { route, prof })` : apparition en cascade des `.tile` de `#view` (décalage court, total < 400 ms).
- Chiffres et jauges : remplissage progressif des éléments portant `data-count` ou `data-fill`. Ces attributs sont optionnels : sans eux, rien ne change.
- Retour tactile des boutons (enfoncement, effet de pression) en CSS ; inclinaison 3D légère d'une carte de mission quand elle est cochée (événement `habit-done` existant).
- Rien de bloquant : une animation ne retarde jamais l'affichage ni un clic.
