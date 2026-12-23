# LIFESPAN — Fiche maîtresse

> Document de référence du projet. Toute modification du modèle, de l'interface ou des données
> doit respecter ces règles. En cas de doute : **ce fichier fait foi**, puis la matrice source
> (`matrice-simulateur-habitudes-vie-outcomes.pdf`), puis le code.

---

## 1. Mission

Lifespan est un simulateur public et gratuit qui montre à une personne comment ses habitudes
et paramètres de santé actuels se traduisent en outcomes de vie (espérance de vie, années en
bonne santé, risques, bonheur, stress), et **ce qui changerait si elle modifiait une variable**.
Le but est d'encourager le changement, sans culpabiliser ni faire de promesse médicale.

Trois temps, toujours présents :

| Temps | Question | Où |
|---|---|---|
| **Actuel** | Où j'en suis aujourd'hui ? | Maintenant |
| **Progrès** | Qu'est-ce que j'ai gagné depuis le début ? | Temps → historique |
| **Projection** | Qu'est-ce que je gagne si j'atteins mes objectifs ? | Simuler, Temps → projection |

---

## 2. Règles non négociables

1. **Science d'abord.** Chaque effet chiffré est rattaché à au moins une référence (`sources.js`)
   et à un grade de preuve (A, B, C). Aucune variable sans source.
2. **Transparence.** Toutes les formules sont visibles dans l'onglet Science. Une attribution de
   source non vérifiée est marquée `verify: true` et affichée avec ⚠.
3. **Associations, pas causalités.** Le texte dit « associé à », « d'après les cohortes ». Jamais
   « vous mourrez à X ans ». On affiche toujours une fourchette.
4. **Pas un dispositif médical.** Avertissement visible sur l'écran principal et dans Science.
5. **Données locales.** Aucune donnée ne quitte l'appareil (localStorage). Pas de serveur, pas de
   traceur, pas de cookie tiers. Export/import JSON manuel.
6. **Encourager, pas effrayer.** On met en avant les gains possibles (leviers) avant les risques.
   Les couleurs d'alerte restent rares.
7. **Une seule source de vérité pour les variables** : le tableau `VARS` de `model.js` alimente le
   formulaire de profil, le simulateur, les objectifs et le catalogue scientifique.

---

## 3. Modèle — pipeline de calcul

```
profil ─► log-HR par variable ─► domaines (combinaison + rétrécissement)
       ─► somme × k global ─► plafond doux ─► relatif à la population (archétypes)
       ─► × atténuation par l'âge ─► hazard individuel = h0(x) · exp(R(x))
       ─► table de survie ─► EV, EVBS, mortalité 10 ans, âge de risque
```

### 3.1 Mortalité de base
- Gompertz-Makeham par sexe : `h0(x) = A + B·e^(b·x)`.
- `b` fixé (H 0,088 ; F 0,095), `A` fixé (H 3e-4 ; F 1,5e-4), `B` résolu par bissection pour
  retrouver l'espérance de vie à la naissance du pays choisi.
- Pays : France (INSEE 2025 : H 80,3 / F 85,9), Belgique, Suisse, Canada, Québec, Royaume-Uni,
  États-Unis. Les valeurs hors France sont des approximations récentes (marquées dans le code).

### 3.2 Effets individuels
- Chaque variable renvoie un **log-HR** par outcome : `m` (mortalité toutes causes), `cvd`,
  `t2d`, `dem` (démence), `can` (cancer), `dep` (dépression).
- Courbes **non linéaires** (règle 0 de la matrice) : interpolation log-linéaire par morceaux
  entre des points tirés des méta-analyses (`curve(points, v)`), jamais un seul terme linéaire.
- Hors des bornes des données : valeur plate (pas d'extrapolation).

### 3.3 Combinaison et anti-double comptage
- Base : **additif sur l'échelle log-HR** (= produit des HR), comme dans la matrice.
- Recouvrements gérés **par domaine** (relu le 23 déc. 2026, voir `docs/SPEC-CALCULS-SANTE.md`) :
  - Aérobie : `fort + 0,2 × faible` entre minutes d'activité et pas (corrélation 0,82, Hamaya 2024 ; 0,2 = hypothèse).
    Zéro des pas à 4 000 pas/j, le quotidien d'une personne sans séance. Pas/jour : log-HR × 0,74 (suivis ≥ 6 ans, Paluch 2022).
  - VO₂ max connue : écart de forme + 0,3 × écart d'activité avec l'adulte moyen (120 min, 6 000 pas). Montre ou test de marche : × 0,75.
    L'écart à la médiane de l'âge (VO₂ max, préhension) est gardé en vieillissant. Bouger plus fait monter la VO₂ max connue (DREW) : jamais l'inverse.
  - Force : `fort + 0,3 × faible` entre musculation et préhension ; s'ajoute au cardio.
  - Vitesse de marche (≥ 65 ans) : combinée à 30 % avec le reste du mouvement ; jamais un levier.
  - Sédentarité : atténuée par l'activité (−60 % à 35 min/j, −83 % à 70 min/j ; Ekelund 2016).
  - Nutrition : somme × 0,5, bornée à ±0,35. Café non compté.
  - Esprit : facteur le plus fort + 0,3 × autres, borné à [−0,20 ; +0,50] (décès, cœur).
  - Contexte (éducation, revenu) : somme × 0,7.
- **Médiation IMC** : effet du poids réduit de 18 % si la tension est connue, 10 % si la glycémie, 2 % si le LDL (décès) ; 40/15/5 % (cœur).
- **Diagnostics** (diabète, maladie cardiaque, reins) : ni rétrécissement ni atténuation avec l'âge (ERFC 2011, 2015).
  Sucre élevé sans diagnostic : passage progressif (HbA1c 6 → 7 %, glycémie 1,10 → 1,40 g/L), aucun saut.
- **Suites d'un changement** (`engine.follow`) : la VO₂ max connue suit l'activité, le tour de taille connu suit le poids.
- **Globale** : chaque domaine × `k` (général 0,70 ; substances 0,92 ; corps 0,80), somme, puis plafond doux
  `C·tanh(L/C)` avec `C = 2,3`. Les substances (tabac surtout) sont peu rétrécies : c'est le facteur le plus
  robuste (HR quasi constants 25–79 ans, Jha 2013).
- **Obligatoires** : âge, sexe, pays. **Essentielles** (`need`) : tabac, activité, poids, sommeil, alcool, diabète, antécédent cardiaque.
  Jamais répondues (`prof.asked`) : valeur courante utilisée, dite à l'écran, fourchette élargie. Tout le reste est facultatif et neutre si inconnu.

### 3.4 Relatif à la population
La mortalité nationale inclut déjà la distribution des facteurs de risque. On compare donc
l'individu à un **mélange d'archétypes** (sain 25 %, moyen 52 %, fumeur moyen 18 %, à risque 5 %) :
`Lpop(x) = ln Σ wᵢ(x)·exp(Lᵢ(x))`, avec **sélection par la survie** : `wᵢ(x) ∝ wᵢ·exp(−(e^(Lᵢ−L̄) − 1)·H₀(30→x))`
(les profils à risque sont moins nombreux aux âges avancés). Les variables que l'utilisateur ne connaît pas (biomarqueurs) sont
neutralisées **des deux côtés** (même masque de variables connues).
Test de contrôle : le profil « moyen » (jamais fumé, sans maladie) reste entre −0,5 et +3 ans de l'EV nationale, qui compte fumeurs et malades.

### 3.5 Âge
- Atténuation des HR avec l'âge (matrice §0) :
  - IMC, clinique : 1 jusqu'à 55 ans → 0,5 à 85 ans.
  - Substances : 1 jusqu'à 60 ans → 0,9 à 90 ans.
  - Autres : 1 jusqu'à 60 ans → 0,75 à 90 ans.
- Nadir IMC : 22 (≤ 50 ans) → 24 (≥ 70 ans).
- Éducation : −2,9 %/année < 50 ans, −1,9 % 50–69, −0,8 % ≥ 70 (Balaj 2024).
- Tabac arrêté : l'excès de risque décroît avec le temps depuis l'arrêt, et la part résiduelle
  dépend de l'âge d'arrêt (Jha 2013) — recalculé à chaque âge futur.

### 3.6 Sorties
| Sortie | Méthode |
|---|---|
| Espérance de vie (EV) | ∫ S(x) dx, pas de 0,25 an jusqu'à 115 ans ; log-HR évalué tous les 2,5 ans puis interpolé |
| Fourchette | 80 % sur la moyenne des personnes semblables : Σ (effet × √(erreur publiée² + marge²))² + dispersion des essentielles inconnues + 0,08² ; marge A 0,10, B 0,30, C 0,50 (hypothèse) ; jamais nulle |
| EV en bonne santé (EVBS) | Sullivan : prévalence d'incapacité logistique π(x + Δ), calibrée sur HALE OMS (France 2021 : H 71,3 / F 74,4) ; Δ = âge de risque morbidité |
| Mortalité à 10 ans | 1 − S(a+10)/S(a) |
| Âge de risque | a + R(a)/b |
| Risques par maladie (10 ans) | incidence moyenne âge/sexe (ordre de grandeur) → `1 − (1−p₀)^RR` |
| Bonheur (0–100) | modèle de satisfaction de vie 0–10 (grade C, indicatif) |
| Stress (0–100) | stress perçu + effets documentés (activité, sommeil, méditation, liens) |
| Score Lifespan | EV restante actuelle / EV restante avec tous les leviers optimisés |

### 3.7 Projections dans le temps
- Chaque objectif = valeur cible + échéance. La valeur suit une rampe linéaire jusqu'à l'échéance.
- L'effet biologique suit la valeur avec un délai exponentiel `τ` (activité 0,5 an, sommeil 0,25,
  alcool 1, nutrition 1,5, clinique 0,5, psychosocial 0,5, contexte 1). Le tabac utilise son
  propre modèle de décroissance.
- Scénario **Maintien** = mêmes valeurs, l'âge avance. Scénario **Objectif** = rampes + délais.
- Historique = instantanés datés du profil (un par jour max), recalculés à l'âge de l'époque.

### 3.8 Dimensions de bien-être
Module pur `app/js/wellbeing.js` (`LS.wellbeing`, chargé après `engine.js`). Il ne modifie pas EV, EVBS ni les risques.

| Dimension | Grade | Principales entrées (poids) | τ | Dérive/an |
|---|---|---|---|---|
| Énergie & vitalité | B | sommeil .22, activité .16, VO2max .10, stress .10, insomnie .08, IMC .08, pas .08 | 0,15 an | 0,20 |
| Sommeil & récupération | B | durée .38, insomnie .27, stress .10, alcool .09, travail posté .08, activité .08 | 0,15 an | 0,15 |
| Forme cardio-métabolique | A | VO2max .14, PAS .14, glycémie/HbA1c .14, LDL .10, IMC .10, activité .10, tabac .10 | 0,6 an | 0,30 |
| Clarté mentale & résilience | C (indicatif) | sommeil .20, stress .16, activité .14, humeur .10, insomnie .08, alcool .08, liens .08 | 0,5 an | 0,15 |
| Équilibre émotionnel | C (indicatif) | PHQ-9 .26, satisfaction de vie .18, stress .12, solitude .10, liens .08 | 0,35 an | 0 |
| Capital longévité active | B | activité .16, musculation .12, VO2max .12, pas .10, préhension .08, IMC .08, tabac .08 | 3 ans | 0,35 |

- Score = `100 × Σ wᵢ·fᵢ / Σ wᵢ (données connues)`, `fᵢ ∈ [0 ; 1]` par courbe linéaire par morceaux ancrée sur les cohortes citées ; poids = hypothèses de modélisation (somme 1 par dimension), chaque composante cite au moins une référence de `sources.js`. Détail complet : `LS.wellbeing.DIMS` et `explain(id)`.
- Fourchette : demi-largeur 4 (A), 7 (B) ou 12 points (C) × (1 + 1,5 × part des poids inconnus), élargie de 12 %/an en projection. Humeur et clarté mentale étant auto-rapportées : grade C, libellé « indicatif ».
- Projection `{now, m3, y1, y5}` : les valeurs suivent les objectifs (rampe jusqu'à l'échéance, tabac comme §3.7), puis le score rejoint le niveau permis avec la constante τ ci-dessus (sommeil/énergie : semaines ; cardio : mois ; capital actif : années). Dérive d'âge (colonne « Dérive/an ») atténuée par l'activité, jusqu'à −30 % ; sans objectif = maintien des habitudes + vieillissement.
- Sources confirmées sur PubMed le 23 déc. 2026 (marque `verify` retirée) : watson2015, kredlow2015, ebrahim2013, puetz2006, lim2010, northey2018, hawkins2003.
- Tests : `node --test tests/wellbeing.test.mjs`.

---

## 4. Benchmarks de calibration (tests/calibrate.mjs)

Le modèle doit rester dans ces zones (tolérance indiquée). Lancer `node tests/calibrate.mjs`
après **toute** modification de coefficient.

| # | Cas | Cible publiée | Tolérance |
|---|---|---|---|
| B1 | Profil moyen FR (jamais fumé) | EV nationale | −0,5 à +3 ans |
| B2 | 5 facteurs sains vs 0, à 50 ans (Li 2018) | +12,2 H / +14,0 F | ±3 ans |
| B3 | 8 facteurs vs 0, à 40 ans (Nguyen 2024) | +24 H / +20,5 F | ±5 ans |
| B4 | Fumeur continu vs jamais (Jha 2013) | ≥ 10 ans perdus | 8–13 |
| B5 | MVPA 150–300 vs 0 (Moore 2012) | +3,4 ans | ±1,5 |
| B6 | Alcool > 350 g/sem à 40 ans (Wood 2018) | −4 à −5 ans | ±1,5 |
| B7 | IMC 35 vs 23 à 40 ans (Peeters 2003) | −3 à −7 ans | dans la zone |
| B8 | Arrêt du tabac à 35 ans (Jha 2013) | ~ +9–10 ans | ±2,5 |
| B9 | Diabète à 50 ans ; diabète + infarctus à 60 ans (ERFC 2011, 2015) | −6 ; −12 ans | 4–7 ; 8,5–13,5 |
| B10 | Arrêt du tabac à 50 ans (Jha 2013) | ~ +6 ans | 4–8 |
| B11 | Années sans incapacité gagnées / années gagnées | hypothèse prudente | 0,95–1,4 |

---

## 5. Grades de preuve

| Grade | Définition | Usage |
|---|---|---|
| **A** | Méta-analyses d'ECR ou de grandes cohortes concordantes, relation dose-réponse robuste, soutien causal (ECR, randomisation mendélienne) | Tabac, PAS, LDL, AP, IMC, alcool (seuil) |
| **B** | Méta-analyses de cohortes cohérentes, causalité plausible, confusion possible | Sommeil, pas, sédentarité, nutrition, solitude, dépression, PM2,5, éducation |
| **C** | Cohortes isolées, forte confusion ou causalité inverse, ou hypothèse de modélisation | Drogues (SMR), optimisme, café, bonheur, stress, EVBS |

---

## 6. Design system

**Direction** : carnet peint et ciel d'été (voir `docs/CONTRATS-ANIME.md`). Chaleureux, calme, pas un tableau de bord.
Aucun personnage, décor ou logo d'une œuvre existante.

### Couleurs (tokens CSS, univers Classique)
| Token | Sombre (nuit bleue) | Clair | Rôle |
|---|---|---|---|
| `--bg` | `#141D2E` | `#E6F0EE` | fond (ciel) |
| `--surface` | `#1C2740` | `#FFFDF6` | cartes (papier) |
| `--surface-2` | `#26334F` | `#F3F2E4` | contrôles, encarts |
| `--line` | `#33425F` | `#D6DCCB` | filets |
| `--text` | `#F6F1E1` | `#23352F` | texte |
| `--muted` | `#A3AFC2` | `#55665D` | texte secondaire |
| `--accent` | `#9ED48A` | `#2F7048` | vert prairie : action principale (au choix : ambre, menthe, glace, blanc/encre) |
| `--good` / `--warn` / `--bad` | menthe / miel / corail | versions foncées | états de risque, toujours avec libellé ; le coquelicot (`--bad`) reste rare (alerte, série) |

### Typographie (polices embarquées, `css/fonts.css`)
- **Zen Maru Gothic** (400, 500, 700) : texte, étiquettes (casse normale), grands chiffres (500, interlettrage normal).
- **Kiwi Maru** (500) : h1, h2 et mot-marque.
- Échelle : 12 / 13 / 15 / 17 / 22.

### Formes
- Cartes papier 22 px, filet fin, ombre douce teintée. Encarts : fond teinté seul. Ni dégradé décoratif ni motif de fond.
- Boutons en pilule, hauteur ≥ 44 px : principal vert plein, secondaire papier avec filet.
- Curseurs : rail épais, pouce en galet. Onglet actif : pastille douce derrière l'icône.
- Icône : petite colline, soleil, jeune pousse.
- Grille de widgets en 12 colonnes desktop, 2 colonnes mobile.
- Séries de graphiques : Historique = trait plein texte + points ; Maintien = pointillé gris ;
  Objectif = accent. Légende toujours présente + étiquettes directes.

### Navigation
- Mobile : barre du bas à 5 onglets (Maintenant, Simuler, Temps, Quêtes, Science), avatar-profil en haut.
- Desktop (≥ 960 px) : rail latéral gauche avec les mêmes 5 entrées.
- Deep links : `#now`, `#sim`, `#time`, `#quests`, `#science`, `#profile`.

### Univers (thème « liquide », v4)
- 5 univers prêts à l'emploi (`app/js/app/univers.js`, `app/css/univers.css`) : **Classique** (apparence ci-dessus),
  **Chevalier & la Tour** (métaphore `tower`, étages), **Cowboy & la Frontière** (`trail`, bornes), **Explorateur spatial**
  (`space`, orbites), **Jardin zen** (`garden`, pousses). Choix en 1 clic : Réglages › Univers.
- Un univers = nom, rôle, décor, métaphore, palette claire + sombre (jetons ci-dessus redéfinis sous
  `:root[data-universe='…']`), vocabulaire (`APP.word` : clés du contrat + `rank_1…rank_N`) et 10+ noms de rangs.
  `<html>` reçoit `data-universe` et `data-metaphor` (touches de décor : motif de fond `--bg-dot`, rayons). Aucune animation ajoutée.
- Créateur : personnaliser un univers ou créer le sien (rôle, décor, métaphore, accent + fond, vocabulaire, rangs), aperçu en
  direct, export/import JSON validé strictement (types, longueurs, couleurs `#rrggbb`, champs inconnus refusés). Rangé sous
  `prof.universe = { active, custom: [...] }` (par personne, chiffré avec le profil). Ancien profil sans ce champ = Classique.
- Univers créé : la palette complète est **dérivée** des deux couleurs choisies, pour le mode clair et le mode sombre, puis
  posée en style en ligne sur `:root` (valeurs hexadécimales validées seulement, jamais de CSS libre). Fond et accent sont
  corrigés automatiquement si le contraste n'atteint pas 4,5:1, et l'interface l'explique.
- Contraste AA calculé dans `tests/univers.test.mjs` (texte, texte secondaire, texte discret et accent sur fond et surfaces,
  chaque univers, chaque mode). Courbes, simulateur et Science : mêmes composants, seuls les jetons changent.

---

## 6 bis. Personnage et animation
Plans animés rendus en priorité (`app/assets/film/`, `docs/PLANS-FILM.md`), dessin par code en repli (`anime.js`, `anime-cast.js`).
Le personnage se façonne à l'entrée de l'Aventure ; force, éclat et posture évoluent avec les habitudes tenues (`LS.Adventure.lookOf`), jamais en négatif.
L'Aventure (`adventure.js`, `docs/CONTRATS-AVENTURE.md`) : objectifs réels → actions → jets de d20 ; ne rapporte jamais d'XP.

## 6 ter. Données et sécurité

- Stockage local par appareil (`localStorage`), persistance demandée au navigateur.
- Coffre optionnel : AES-GCM 256, clé PBKDF2-SHA-256 dérivée du code ; sel versionné `p2.<itérations>.<sel>`
  (600 000 itérations à l'écriture ; ancien format à 310 000 lu puis réécrit au premier déverrouillage) ;
  nouveau code : 6 caractères minimum ; délai croissant après 3 codes faux (5 s, doublé, plafond 15 min) ;
  le code n'est jamais stocké ; code oublié = données irrécupérables (écran d'effacement).
- Sauvegardes exportables, **chiffrées par défaut** (mot de passe de 6 caractères minimum) ; export en clair
  seulement sur choix explicite avec avertissement ; rappel de sauvegarde tous les 30 jours.
- Connexion à un compte alors que l'appareil a des profils : choix demandé (fusion, sauvegarde chiffrée
  d'abord, ne garder que le compte, annuler) ; rien n'est effacé sans accord.
- CSP (`app/index.html`) : scripts locaux seulement, connexions limitées à Firebase (Auth, jetons, Firestore),
  polices Google ; non reprise dans `dist/` (scripts en ligne).
- Comptes (v3) : e-mail + mot de passe via Firebase Auth (API REST, offre gratuite), un document Firestore
  `users/{uid}` qui ne contient que des blocs chiffrés. Clé de données aléatoire (AES-256) enveloppée
  par une clé dérivée du mot de passe ET par une clé dérivée d'un code de récupération (affiché une
  fois). Le serveur ne peut rien lire (chiffrement de bout en bout) ; mot de passe oublié → e-mail de
  réinitialisation + code de récupération. Cache local chiffré, synchronisation différée hors ligne.
  - Enveloppes versionnées : `salt` / `rsalt` = `p2.<itérations>.<sel>` (PBKDF2-SHA-256, 600 000 itérations
    à l'écriture) ; ancien format (sel seul = 310 000) toujours lu. Données `iv`/`ct` : format inchangé.
  - « Rester connecté·e » : clé de données **non exportable** gardée dans IndexedDB, jamais dans
    `localStorage` ; mot de passe jamais stocké ; tout est effacé à la déconnexion.
  - Audit et points restants : `docs/SECURITE.md`.
- Sans compte : données locales, coffre optionnel par code.
- Règles Firestore : lecture (`get`)/écriture de `users/{uid}` uniquement par l'utilisateur authentifié
  `uid`, champs autorisés et obligatoires, types et tailles vérifiés ; tout le reste est refusé.
- Préférences d'appareil (`lifespan.prefs`, non sensibles) : langue FR/EN, thème, accent, taille du
  texte, animations, unités (kg/lb, cm/pouces, g/L ou mmol/L).

## 7. Gamification

| Élément | Règle |
|---|---|
| XP | check-in +20 ; chaque habitude atteinte +10 ; objectif créé +50 ; objectif atteint +200 |
| Niveau | `niveau = floor(sqrt(XP / 60)) + 1` |
| Série | jours consécutifs avec check-in |
| Quêtes du jour | 3, tirées des leviers principaux de l'utilisateur |
| Badges | 26, voir `BADGES` dans `app/js/app/gamify.js` ; paliers Bronze/Argent/Or ; barre de progression pour les badges verrouillés ; on récompense l'effort, pas une valeur de santé |
| Rangs | 9 rangs (Éveil → Légende), un palier tous les 2 niveaux (niveaux 1, 3, 5… 17) ; barre de progression vers le rang suivant ; noms via `APP.word('rank_N', …)` ; `level-up` émis à chaque niveau gagné, toast au passage de rang |
| Habitudes du jour (1 clic) | écran Maintenant : leviers principaux (3) + quêtes perso prévues ; une bascule par habitude ; XP une seule fois par habitude et par jour (levier +15, quête perso : son XP), retirés si on annule ; événement `habit-done` |
| Série par habitude | jours consécutifs où l'habitude est faite (aujourd'hui non fait ne casse pas la série) |
| Combo | journée parfaite = toutes les habitudes du jour faites ; bonus d'XP = XP du jour × (multiplicateur − 1), versé une seule fois et retiré si on annule ; multiplicateur selon les journées parfaites d'affilée (aujourd'hui compris) : 1–2 → ×1,1 ; 3–6 → ×1,25 ; 7 et plus → ×1,5 (plafond) |
| Défis hebdomadaires | 3 défis tirés chaque lundi (déterministe : semaine + profil), parmi habitudes validées, journées parfaites, jours actifs, check-ins, quêtes perso, XP gagnés ; 3 paliers de cible et de récompense : +40 / +60 / +90 XP, versée une seule fois par défi et par semaine, non retirée ensuite |
| Titres | un titre tous les 2 niveaux (Éveil → Légende), repris par les rangs |
| Quêtes personnelles | case à cocher ou compteur ; chaque jour, certains jours, N fois/semaine ou une fois ; difficulté 10/20/35 XP ; rappel horaire ; série par quête |
| Journée parfaite | check-in + toutes les quêtes prévues faites |
| Rappels | Android : notifications locales ; web : notification si l'app est ouverte + export agenda .ics |
| Score Lifespan | % du potentiel d'EV réalisé (0–100) |

---

## 8. Architecture

```
lifespan/
  MASTER.md              ← ce fichier
  README.md              ← installation, déploiement, app mobile
  app/                   ← site web + PWA (aucune étape de build)
    index.html
    manifest.webmanifest, sw.js
    css/styles.css
    js/sources.js        ← bibliographie
    js/model.js          ← VARS, pays, archétypes, courbes
    js/engine.js         ← table de survie, sorties, projections
    js/wellbeing.js      ← 6 dimensions de bien-être et projections (§3.8)
    js/avatar.js         ← avatar matrice de points (canvas)
    js/charts.js         ← graphiques SVG
    js/app/              ← application, découpée en scripts qui partagent l'objet LS.app
      core.js            ← utilitaires, formats, état + stockage (coffre), toast, coquille, routeur,
                           bus LS.app.on/emit, registre LS.app.views[route] (chargé en premier)
      gamify.js          ← niveaux, badges, XP, quêtes perso, rappels (.ics), défis du jour
      sheets.js          ← feuilles : réglages, profils, export/import, édition du profil
      auth.js            ← bienvenue, comptes, code de récupération, verrouillage
      view-now.js, view-sim.js, view-time.js, view-quests.js, view-science.js  ← un écran chacun
      main.js            ← démarrage (chargé en dernier)
  tests/calibrate.mjs    ← benchmarks du §4
  tools/serve.py         ← serveur de dev sans cache
  tools/build-artifact.mjs  ← version mono-fichier (dist/)
  capacitor.config.json, package.json  ← empaquetage Android / iOS
```

Scripts classiques (pas de modules ES) pour que l'app s'ouvre aussi en `file://` et dans une WebView.

---

## 9. Journal des décisions

| Date | Décision | Raison |
|---|---|---|
| 2026-09-27 | LDL : relation monotone issue des ECR (CTT), pas la courbe en U observationnelle | Le simulateur sert à décider d'un changement → source interventionnelle (matrice §0) |
| 2026-09-27 | Sommeil : plateau 7–8 h, branche longue × 0,6 | Recommandations 7–9 h ; causalité inverse probable pour le long sommeil |
| 2026-09-27 | Alcool : aucun effet protecteur sous 100 g/sem | Randomisation mendélienne (matrice §7) |
| 2026-09-27 | Drogues : SMR rétrécis sur l'échelle log (× 0,5 usage régulier, × 0,2 occasionnel) | SMR issus de populations en traitement, surestimés |
| 2026-09-27 | HDL : poids 0,5 ; triglycérides : risque CV seulement | Marqueurs non causaux (RM) / non significatifs après ajustement |
| 2026-09-27 | Stress, bonheur, méditation, nature : sorties « indicatives » (grade C) | Preuves plus faibles, mesures auto-rapportées |
| 2026-09-27 | Verre standard = 10 g d'alcool | Définition française / OMS |
| 2026-09-27 | k = 0,70 / 0,92 / 0,85 ; aérobie 0,4 ; archétypes 25/52/18/5 + sélection par la survie | Calibrage : les 14 benchmarks §4 passent (voir `node tests/calibrate.mjs`) |
| 2026-09-27 | Pas de décalage de morbidité supplémentaire (EVBS suit l'âge de risque) | Sinon le gain d'EVBS dépassait nettement celui d'EV (Li 2020, Nyberg 2020) |
| 2026-09-27 | Benchmark B5 : activité + pas ensemble | Dans les cohortes déclaratives, la MVPA inclut la marche : tester l'une sans l'autre sous-estime l'effet |
| 2026-09-27 | v3 : comptes chiffrés de bout en bout (Firebase gratuit), accueil/connexion, profils tous supprimables, réglages (langue, unités, texte, animations), correctif barre d'état Android | Demande utilisateur |
| 2026-09-27 | v2 : chiffres Geist fins, avatar 3D, quêtes personnelles, coffre chiffré, rappels natifs, publication GitHub | Demande utilisateur : look plus professionnel, données par personne sécurisées, gamification |
| 2026-12-12 | Dimensions de bien-être : 6 scores 0–100 avec fourchette et projections à 3 mois / 1 an / 5 ans (module `wellbeing.js`, §3.8) ; humeur et clarté mentale en grade C « indicatif » | Demande utilisateur (T4) ; moteur d'EV inchangé, benchmarks §4 intacts |
| 2026-12-12 | Univers (T6) : 5 univers prêts à l'emploi + créateur libre ; palette d'un univers créé dérivée de 2 couleurs et corrigée automatiquement à 4,5:1 ; aucune saisie exécutée (pas de CSS ni de code libre) | Demande utilisateur (« liquid coding ») ; lisibilité AA garantie et sécurité (§6, §6 ter) |
| 2026-09-27 | Arrêt du tabac dans une projection : à l'échéance de l'objectif | L'objectif s'exprime « non-fumeur d'ici telle date » ; la baisse de risque suit ensuite le modèle Jha |
| 2026-12-23 | Calculs relus à la source (231 fiches) : pas, activité par sexe, musculation, VO₂ max, sommeil mesuré, tabac, alcool par pays, poids, tension, HbA1c, humeur ; diagnostics sans rétrécissement ; kBody 0,85 → 0,80 ; fourchette fondée sur les intervalles publiés | Demande de Chris ; 21 repères sur 21 dans leur zone |
| 2026-12-23 | Drogues en usage occasionnel : plus rien de compté, avertissement de surdose affiché | Aucun chiffre fiable ; remplace « × 0,2 » |
| 2026-12-23 | Verre standard selon le pays (Canada 13,45 g), cible 2 verres/sem | Repères canadiens 2023 ; remplace « 10 g » partout |
| 2026-12-23 | Health Connect : moyennes sur 4 semaines proposées, jamais appliquées seules | Pas de saisie écrasée, pas de double compte |
