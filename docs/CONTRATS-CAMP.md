# Contrats — Le camp : Chronique, Maître du jeu, Expédition, Saisons, Refuge ; genre et anglais

Complète `CONTRATS-AVENTURE.md` (principes 1 à 4 toujours valables : le jeu ne rapporte jamais d'XP ; on récompense l'effort ; malus réparables ; mode Repos respecté).
Chaque mode est une tuile du camp : `APP.camp.add({ id, order, title, icon, sub, badge, open })` (`app/js/app/camp.js`), le reste dans `APP.sheet`. Habillage : classes `.gf*` de `frames.css`. Plans : `LS.Film.pick/mount` (`film-plates.js`). Tout texte : FR dans le code + dictionnaire EN. Données sous `prof.game.<clé>`, créées à la demande, nettoyées à la lecture, bornées. Écriture sans accord de genre pour le héros, ou via `APP.accord(m, f, x)`.

| Tâche | Fichiers réservés | Données |
|---|---|---|
| G Genre + anglais | `hero.js`, `app/hero-ui.js`, `app/onboarding.js`, `app/auth.js`, tous les `i18n/*` existants, `anime-cast.js` (silhouette), `app/univers.js` et `app/gamify.js` (libellés seulement), `adventure-ui.js` (libellés et étape apparence) | `prof.game.hero.g` = `'f' | 'm' | 'x'` |
| C Chronique + Maître du jeu | `app/chronique.js`, `app/maitre.js`, `css/recits.css`, `i18n/en-recits.js`, `ai.js`, `tests/recits.test.mjs` | `game.chron`, `game.gm` |
| E Expédition | `app/expedition.js`, `css/expedition.css`, `i18n/en-expedition.js`, `tests/expedition.test.mjs` | `game.exped` |
| R Saisons + Refuge | `app/saisons.js`, `app/refuge.js`, `css/refuge.css`, `i18n/en-refuge.js`, `tests/refuge.test.mjs` | `game.season`, `game.refuge` |

- **Chronique** (order 10) : chaque semaine terminée devient un court épisode (120–180 mots, titre, une « image » = plan ou dessin) dans l'univers actif, à partir des faits de jeu seulement (objectifs faits par statistique, étapes d'aventure, trésors, compagnon). Avec clé IA : texte par IA ; sans clé : récit assemblé localement, varié et déterministe. Album relisible, 26 épisodes gardés. Jamais de donnée de santé envoyée ni écrite.
- **Maître du jeu** (order 20) : une quête bonus par jour, mêmes `NODE` que l'Aventure (texte, 2–3 choix, statistique, DC), jouée avec `LS.Adventure.check`, coûte 1 action, récompense `loot`. Par IA (contexte : univers, région, 3 derniers événements, idée libre de 120 caractères) ou banque locale d'au moins 25 quêtes réparties sur les 5 univers. Réponse IA validée strictement et échappée.
- **Expédition** (order 30) : 2 à 6 personnes apaisent ensemble un gardien géant en 7 jours. Sans serveur : codes à partager comme `challenge.js` (liste fermée, somme de contrôle, aucun nom ni donnée personnelle) : code d'expédition, puis code d'effort par personne (objectifs faits par jour, bornés). Chacun colle les codes reçus ; jauge commune, paliers, récompense commune, une seule fois. Solo possible avec 2 compagnons imaginaires.
- **Saisons** (order 40) : un chapitre par mois (12 thèmes, calendrier perpétuel), 5 paliers selon les jours actifs du mois, un trésor unique à collectionner, jamais perdu si raté : il revient l'année suivante et peut s'obtenir hors saison avec plus de jours.
- **Refuge** (order 50) : hameau peint au canvas (`LS.Anime`) qui grandit avec les jours actifs cumulés : 12 constructions liées aux 6 statistiques, habitants (esprits découverts, compagnon), décor selon l'heure et la saison ; l'utilisateur choisit où placer et la couleur des toits. Ne se dégrade jamais.
- **Genre** : choix Féminin / Masculin / Neutre à la création du personnage et dans « Mon héros » ; silhouette féminine dessinée (carrure, hanches, coiffures) ; `APP.accord(m, f, x)` ; rangs et titres accordés. Un plan rendu montrant un héros de l'autre genre est déjà écarté par `film.js`.
- **Anglais** : tout écran lisible en anglais, choix de langue visible à l'accueil et dans Réglages, aucun reste de français.
