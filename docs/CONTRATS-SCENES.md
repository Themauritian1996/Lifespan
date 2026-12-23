# Contrats « Tout en vraies images » et coach IA (branche `feat/tout-anime`)

But de la personne : plus AUCUNE image « gimmicky » (personnages dessinés par code, bouille mignonne, pixels, icônes de jouet).
À la place : de vraies images peintes de personnes en lien avec le sujet, fixes ou animées. Une animation à CHAQUE objectif rempli.
Une scène choisie à la création de l'objectif. Une IA vraiment utile, simple, sûre. Rapide sur téléphone.

## Règles communes
Scripts classiques, `esc()` sur tout texte saisi, français dans le code + anglais dans un `app/js/i18n/en-*.js`, cibles ≥ 44 px, contraste AA,
clair et sombre, `APP.reducedMotion()` et film coupé (`LS.Prefs.get().film === 'off'`) → image fixe. Pas d'emoji, pas de verre translucide.
CSP `script-src 'self'`. Nouveau fichier JS/CSS → le signaler à l'orchestrateur, qui modifie `app/index.html` et `app/sw.js`.
Texte de l'app court et simple. Jamais « tu mourras à X ». Aucun conseil médical individualisé.
Vérification : `node --test tests/*.test.mjs` (adapter un test seulement si le comportement voulu change). Ne pas faire de commit.

## Images disponibles (`app/assets/film/`)
- `LS.Scenes.image(id, genre)` : 16 gestes × 2 genres (`sc-<id>-h|f.webp`, 16:9, 640 px). `LS.Film.genre()` donne le genre.
- Mondes : `monde-classic|tower|trail|space|garden.webp`. Aventure : `adv-gardien|paix|tresor|de.webp`, `coffre-*.webp`, `fin-*.webp`.
- Monstres : `mon-<id>-scene.webp` (éveillé), `mon-<id>-defaite.webp` (apaisé). Héros : `hero-heros-visage.webp`, `hero-heroine-visage.webp`.
- Personnages rencontrés : `pnj-<id>.webp`, listés dans `LS.Npc` (`app/js/npc-images.js`, écrit par l'orchestrateur) : `LS.Npc.image(meta, idÉtape)` → chemin ou ''.

## Lot V — images partout (agent V)
Fichiers réservés : `adventure-ui.js`, `camp.js`, `chronique.js`, `maitre.js`, `expedition.js`, `spirits.js`, `hero-ui.js`, `rewards-ui.js`, `scene.js`, `scene-anime.js`, `view-now.js` (tous dans `app/js/app/`), leurs CSS, `app/js/i18n/en-spirits.js`, et leurs tests.
1. Aventure, carte `drawCard` : l'image peinte du monde (`monde-*`) remplace la carte canvas et son bonhomme ; l'avancement devient 6 points simples sur l'image.
2. Fiche `drawChar` : ni médaillon dessiné, ni film. Une image fixe du geste lié à la statistique la plus forte (`LS.Scenes.image(LS.Scenes.STAT[stat], genre)`).
   IMPORTANT : ne pas reconstruire la fiche quand rien n'a changé (événements xp/hero/adv) : comparer le HTML et ne toucher que ce qui change.
3. Étapes d'aventure, Chronique, Maître du jeu, Expédition, camp : images peintes au lieu des personnes, maisons et géants dessinés. Rencontre → `LS.Npc.image` sinon `sc-ami`. Tuiles du camp → image de fond + titre lisible (bandeau opaque), pas d'icône.
4. Carnet des esprits → « Carnet de route » : grille de 16 gestes (`LS.Scenes.LIST`), image en couleur si le geste a été fait au moins une fois, sinon image très sombre + « À vivre ». Compte lu dans `prof.game.sceneLog` ({ id: n }, écrit par l'orchestrateur). Toucher une image → l'agrandir et jouer son plan (`LS.Reel.mount(el, LS.Scenes.plan(id, g), { onReady: (p) => p.play('go') })`). Les notifications « Nouvel esprit » disparaissent. Garder les données existantes sans les afficher. Le Défi du vent (`sim-defi`) reste.
5. Création du héros : deux vrais portraits (Héros, Héroïne) à choisir + prénom. Coiffures, couleurs, tenues, poses dessinées : retirées de l'écran. Garder le format `prof.game.hero` (seul `g` change ; choix neutre conservé en petit lien « Sans préciser »).
6. Compagnon et boutique : retirer compagnon dessiné, tenues et accessoires dessinés. Garder pièces, gels de série, coffres (images `coffre-*`).
7. Badges : exposer `APP.badgeImage(id)` (nouveau fichier `app/js/app/badge-images.js`) → image pour chacun des 37 badges (monstres → `-defaite`, série → `act-sommet`, pas → `sc-marche`, sommeil → `sc-sommeil`, tabac → `sc-tabac`, etc.), jamais vide.

## Lot IA — coach (agent IA)
Fichiers réservés : `app/js/ai.js`, `app/js/app/ai-ui.js`, `app/js/app/ai-goals.js`, nouveau `app/js/app/coach.js`, `app/js/i18n/en-coach.js`, `app/css/coach.css`, `tests/ai*.test.mjs`, `tests/coach.test.mjs`.
1. `APP.coach.fromPhrase(prof, texte)` → `Promise<{ ok, by: 'ai'|'local', goal, weeks, items: [{ title, mini, days, scene, stat, varId }], why, error, code }>`. Une phrase libre (« je suis toujours fatigué et je grignote le soir ») donne 1 à 3 objectifs concrets, mesurables, petits, chacun avec sa version mini et sa scène (id de `LS.Scenes`). Sans clé, refus ou panne : règles locales par mots, même forme de réponse, jamais d'échec visible.
2. `APP.coach.line(prof)` → phrase locale immédiate (chaîne) tirée des vrais chiffres (série, point faible, jour difficile, retour après pause) ; `APP.coach.dayLine(prof)` → Promise, version IA si prête et déjà consentie, mise en cache une fois par jour et par langue, sinon la phrase locale. Pas plus d'un appel par jour.
3. `APP.coach.shrink(prof, item)` → `Promise<{ title, why, by }>` : « trop dur aujourd'hui ? » donne une version de 2 minutes. Local d'abord, IA si prête.
4. `APP.coach.week(prof)` → bilan de la semaine + une seule proposition (garder / alléger / augmenter) applicable par `apply()`, réversible par `undo()`.
5. Configuration en 3 gestes : choisir (Gemini gratuit recommandé en premier), ouvrir la page de clé, coller → test automatique → « Prêt ». Le consentement explique en 2 lignes ce qui part. Une clé déjà enregistrée continue de marcher.
6. Fiabilité : sortie JSON structurée chez les deux fournisseurs, une relance si la réponse est invalide ou coupée, délai et annulation propres, messages d'erreur utiles, modèles à jour (`claude-haiku-5-5`, `claude-sonnet-5-6`, `claude-opus-5-6` ; ancien choix migré), liste blanche de données et filtres de sécurité conservés. Vérifier les formats d'API dans la documentation officielle avant de changer une requête.
7. Une seule entrée « Coach » claire : `APP.coach.open()` (feuille) réunit phrase → objectifs, bilan, question libre, réglage de la clé.

## Lot A — moments (orchestrateur)
`scenes.js`, `reel.js`, `hero-live.js`, `combat.js`, `film-moments.js`, `view-today.js`, `start.js`, `view-quests.js`, `view-me.js`, `view-path.js`, `quest*.js`, `index.html`, `sw.js`, images et plans.
