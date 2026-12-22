# La Chasse : une seule boucle (22 décembre 2026)

**But → plan → monstre → geste → victoire → projection.** Une personne neuve doit choisir son but et porter son premier coup en moins de 60 secondes, puis revenir chaque jour pour 10 secondes : un toucher, une animation, c'est fait.
Hors périmètre : `model.js`, `engine.js`, `sources.js`, `wellbeing.js` (science intacte).

## Règles qui ne bougent pas
- Jamais « tu mourras à X ». Toute projection est une **estimation**, au conditionnel, avec sa limite. Aucun chiffre inventé : tout vient de `LS.engine`.
- Aucun recul : un monstre ne regagne jamais de vie, on ne perd ni XP, ni série, ni badge. Mode Repos : aucun combat, rien ne presse.
- 3 objectifs du jour au plus. Aucun monstre lié au poids ou au corps. Le combat apaise, il ne blesse pas (ni sang, ni mort : le monstre s'endort, rapetisse, s'envole).
- FR dans le code, EN dans `i18n/`. `LS.i18n.plural` pour « (s) ». CSP inchangée. Cibles 44 px, clavier, focus, animations réduites. Pas de verre translucide, pas d'emoji.
- Toute clé de film absente = repli dessiné, sans trou ni erreur.

## Les 10 monstres (`LS.Quest.MONSTERS`)
| id | FR / EN | But (`goal`) | Variables suivies | Point faible |
|---|---|---|---|---|
| `brume` | Brume d'inertie / Mist of Inertia | `move` Bouger plus | mvpa, steps, nature | vigueur |
| `golem` | Golem du fauteuil / Armchair Golem | `sit` Rester moins assis | sitting, steps, mvpa | vigueur |
| `hibou` | Hibou sans sommeil / Sleepless Owl | `sleep` Mieux dormir | sleep, insomnia, alcohol | esprit |
| `dragon` | Dragon de fumée / Smoke Dragon | `smoke` Fumer moins | smoke, meditation, mvpa | calme |
| `sirop` | Roi Sirop / King Syrup | `food` Mieux manger | ssb, fv, wg, meat | vitalite |
| `tempete` | Tempête intérieure / Inner Storm | `stress` Moins de stress | meditation, nature, sleep | calme |
| `ombre` | Ombre solitaire / Lonely Shadow | `social` Plus de liens | (gestes : écrire, appeler, voir quelqu'un), nature | lien |
| `pieuvre` | Pieuvre aux écrans / Screen Octopus | `screens` Moins d'écrans le soir | (geste : écrans éteints 30 min avant de dormir), insomnia, sleep | esprit |
| `rouille` | Géant de rouille / Rust Giant | `strength` Plus de force | strength, mvpa, steps | force |
| `voleur` | Voleur de temps / Time Thief | aucun : il apparaît au retour après 5 jours sans geste | tous | lien |
Onzième but : `long` Vivre plus longtemps en bonne santé → les 3 leviers les plus rentables de `LS.engine.levers`, monstre choisi d'après le premier.

## Moteur : `app/js/quest.js` (`LS.Quest`, pur, testable sous Node) — tâche A
Données : `prof.game.hunt = { v:1, goal, weeks, since, cur:{ mon, lvl, start:'AAAA-MM-JJ', max, base, target }, beaten:{ [mon]:{ n, first, last } }, hist:[{ mon, lvl, from, to }] (60 max), part:{ [jour]:{ [clé]: 1|2 } } (120 jours max), paused, seenAt }`. Lecture tolérante : tout état abîmé est réparé sans perdre `beaten`.
- `goals()` → `[{ id, title, mon }]` ; `MONSTERS[id]` → `{ id, name, goal, weak, text:{ meet, half, low, win, badge } }` (phrases courtes et tendres, FR).
- `propose(prof, { goal, weeks:2|4|8, pace })` → `{ plan, items:[{ title, mini, days }] (≤3), mon }` sans rien enregistrer. S'appuie sur `LS.Plan.build/sanitize` ; les gestes sans variable passent par les missions personnelles existantes.
- `start(prof, proposal, now)` enregistre plan, missions et premier monstre. Remplace proprement un but précédent (ses missions à lui seulement), garde `beaten`.
- `today(prof, now)` → `{ main:[item] (≤3), more:[item] }`, item de `APP.todayItems` + `{ grade:0..3, stat, weak }`.
- `battle(prof, now)` → `null` ou `{ mon, name, lvl, hp, max, pct, won, day, days, weak, comeback }`. Les points de vie sont **recalculés** depuis les gestes (décocher les fait remonter), jamais stockés.
- Dégâts : un peu 1, à moitié 2, fait 4 ; +1 si la statistique est le point faible et que c'est fait ; objectif hors plan : 1 si fait.
- `max` = gestes prévus sur la durée du combat × 4 × `target`. Premier monstre : 3 jours (victoire rapide) ; ensuite 7 jours. `target` = 0,75 au départ, puis adhérence des 14 derniers jours moins 0,05, bornée de 0,45 à 0,85. Un combat non fini reste ouvert, sans échec.
- Victoire : `settle(prof, now)` l'inscrit une seule fois, renvoie `{ mon, first, badge:'mon_<id>', coins, next }`. `advance(prof, now)` lance le monstre suivant (suite par but : monstre du but, puis deux monstres voisins, puis le même au niveau supérieur).
- Voleur : après 5 jours sans geste (hors Repos et gels), il s'intercale : 2 gestes, même partiels, suffisent. Le combat en cours est mis en pause puis reprend intact.
- `projection(prof, now)` → `{ le:{ now, kept, pace }, hale:{ now, kept, pace }, adherence, days, enough, per:[{ id, label, from, to, eff }] }`. `kept` = plan tenu jusqu'au bout ; `pace` = au rythme réel (`eff = from + adhérence × (to − from)`), `null` sous 5 jours de données. Un geste à moitié compte pour moitié. Toujours `now ≤ pace ≤ kept`, sinon on ne montre pas de gain.
- L'ancien boss hebdomadaire s'efface dès qu'une chasse existe (ni double barre, ni double récompense). Un jour avec un geste partiel compte comme actif pour la série. XP partielle : 25 % / 50 %, jamais payée deux fois.

## Pont : `app/js/app/quest-app.js` (`APP.quest`) — tâche A
`APP.quest = { battle(), today(), projection(), mark(key, grade, el), start(proposal), advance() }` (profil actif, enregistre, émet).
`mark` passe par les bascules existantes pour « fait » (XP, série, défis). Événements : `hunt` `{ prof }` à tout changement ; `hunt-hit` `{ prof, key, stat, grade, dmg, weak, xp, coins, before, after, max, mon, lvl, win }` ; `hunt-win` (résultat de `settle`) ; `hunt-start` `{ prof, mon, lvl, comeback }`. Les gestes venus de Health Connect ou du widget passent aussi par là ; plusieurs d'un coup = un seul `hunt-hit` groupé `{ n }`.

## Écran Aujourd'hui (`#now`) — tâche B
`app/js/app/view-today.js`, `css/today.css`, `i18n/en-today.js`. Tient dans 1,5 écran de téléphone (≤ 1200 px à 380 px de large) :
1. Scène : film `mon/<id>/rencontre` (boucle sur la fin), sinon affiche, sinon dessin. Nom, barre de vie, jour du combat.
2. 3 objectifs au plus : gros bouton « Fait » et deux petits « Un peu », « À moitié ». Un toucher suffit ; retoucher annule.
3. Une ligne série + niveau. Une ligne projection : « En tenant ce plan : environ +1,8 an en bonne santé (estimation) » → ouvre Mon chemin.
4. Sans chasse : une seule carte « Choisis ton but ».
5. Repliés : « Autres habitudes » et saisie du jour (pas, sommeil).
Combat (`combat.js`, `film-moments.js`) : branché sur `hunt-hit`. Coup : `atk/<stat>` (le gardien y est la Brume) seulement si le monstre est `brume` ; sinon `act/<stat>` puis impact sur `mon/<id>/rencontre`. « Un peu / à moitié » : effet court sur la scène, sans plein écran. Victoire : `mon/<id>/defaite`, puis UNE feuille : badge, trésor, projection avant → après, bouton « Monstre suivant ». Rencontre : film complet une fois par monstre, passable.

## Mon chemin (`#path`) et Moi (`#me`), départ rapide — tâche C
Onglets : Aujourd'hui, Mon chemin, Moi. Anciennes adresses (`#sim`, `#time`, `#quests`, `#science`) gardées, rangées sous Moi, plus `#health` = ancien écran Maintenant (chiffres détaillés).
- `view-path.js` : but et plan (modifier, ajuster avec l'IA), projection en graphique (aujourd'hui, à ton rythme, plan tenu), galerie des 10 monstres (vaincus, en cours, à venir = silhouette), badges repliés, « Plus de jeu » replié (Aventure, Maître du jeu, Expédition, Chronique, Carnet).
- `view-me.js` : personnage et statistiques, puis liens : Ma santé en détail, Simulateur, Dans le temps, Science et sources, Réglages, IA.
- `start.js` (`APP.pickGoal()`) : feuille en 2 étapes : cartes de but avec portrait du monstre, puis durée + 3 objectifs proposés, modifiables, « Affiner avec l'IA » si une clé existe, « Commencer ». Premier lancement : âge, sexe, but, c'est tout (le reste = valeurs moyennes, avec « Précise tes habitudes pour une meilleure estimation »).
- Badges `mon_<id>` dans la liste existante.

## Widget Android — tâche D
Portrait du monstre, barre de vie, 3 objectifs avec bouton « Fait » et « Un peu » touchables sans ouvrir l'app. Le toucher est mis en file dans les préférences partagées (`lifespan.widget.queue`, `[{ day, key, grade, at }]`), le widget s'actualise aussitôt ; à l'ouverture, l'app vide la file une seule fois par `APP.quest.mark` et joue le coup groupé. Un toucher d'hier compte pour hier s'il a moins de 48 h.

## Films (orchestrateur)
`mon/<id>/rencontre`, `mon/<id>/defaite`. Portraits : l'affiche `.webp` du plan.
