# Spécification — calculs relus aux sources et données de santé

Demande de Chris (23 déc. 2026) : lire réellement les sources, revoir les calculs, ajouter des variables obligatoires et facultatives, détailler l'entraînement (VO₂ max, etc.) et voir si les pas, le sommeil, etc. peuvent venir du téléphone.

## 1. Règles
1. Un coefficient sans étude lue ne rentre pas dans le calcul. Il est retiré ou affiché « non compté ».
2. Chaque calcul est rattaché à : étude, population, effet et intervalle, forme de la relation, ce que le code fait, niveau de lecture (texte intégral ou résumé).
3. Une association n'est pas présentée comme un gain garanti : fourchette, et niveau de preuve visible.
4. Une même information ne compte jamais deux fois (VO₂ max, activité, pas, fréquence cardiaque ; poids, tension, glycémie).
5. Pas d'extrapolation hors des doses, des âges ou de la population étudiés.
6. L'entrée dans l'app reste : âge et sexe. Tout le reste se précise plus tard.
7. Animations, sons, accueil et icône : hors de ce lot (PR 14).

## 2. État du code avant ce lot (lu le 23 déc.)
- 35 variables, 6 issues, table de survie calibrée sur l'espérance de vie du pays.
- **Manques repérés :**
  - une valeur jamais saisie est traitée comme une vraie valeur moyenne, sans élargir la fourchette ; pour une personne moyenne, la fourchette devient presque nulle ;
  - verre d'alcool fixé à 10 g partout, alors que le verre standard canadien en contient environ 13,5 ;
  - VO₂ max d'une montre traitée comme un test d'effort ;
  - si la VO₂ max est connue, bouger plus ne la fait pas monter dans le simulateur ;
  - aucune distinction entre effort modéré et vigoureux ;
  - gain d'années en bonne santé pour un mode de vie sain environ deux fois plus grand que dans l'étude citée (hommes) ;
  - « moyenne sur 7 jours » : les jours sans séance sont ignorés, donc une séance de 60 min par semaine devient 420 min ;
  - Health Connect : seule la première page de 1 000 enregistrements est lue, donc des pas peuvent manquer ; musculation, yoga et marche sont additionnés en « minutes actives ».

## 3. Variables
| Groupe | Variables | Si inconnue |
|---|---|---|
| **Obligatoires** (pour calculer) | âge, sexe, pays | pas de calcul |
| **Essentielles** (pour une estimation personnelle) | tabac, activité, taille et poids, sommeil, alcool, diabète, antécédent cardiovasculaire | moyenne utilisée, dite clairement, fourchette élargie |
| **Facultatives, déjà là** | pas, temps assis, musculation, alimentation, tension, cholestérol, HbA1c, fréquence cardiaque de repos, force de préhension, tour de taille, humeur, liens, contexte | neutres |
| **Facultatives, à ajouter si l'étude tient** | minutes vigoureuses, origine de la VO₂ max, vitesse de marche (65 ans et plus), fonction rénale, apnée du sommeil | neutres |
| **Estimée, jamais comptée** | VO₂ max calculée à partir d'âge, IMC, pouls et activité : ces données sont déjà dans le calcul | affichée pour information |

## 4. Entraînement
Lecture ciblée : VO₂ max (par MET, valeurs attendues par âge et sexe, erreur des montres, effet d'un changement de forme), intensité à volume égal, volume et plafond, musculation (courbe en J, avec ou sans cardio), pas et cadence, temps assis, vitesse de marche, équilibre, séances groupées ou réparties. Chaque élément est classé « compté », « affiché » ou « écarté », avec la raison.

## 5. Incertitude
La fourchette additionne : intervalle publié de chaque effet, part de confusion selon le niveau de preuve (hypothèse de modélisation, dite), dispersion de la population pour chaque variable essentielle inconnue. Elle ne peut plus être nulle.

## 6. Synchronisation
| Source | Téléphone (APK) | Site web |
|---|---|---|
| Health Connect (Samsung Health, Google Health / Fitbit, Garmin, etc.) | oui, avec permission par type | non, c'est propre à Android |
| Google Fit | non, service en retrait | non |
| Google Health API (ex-Fitbit) | pas nécessaire | possible en théorie : projet Google, secret côté serveur, 100 personnes au plus sans revue de sécurité externe ; l'app n'a pas de serveur |

À faire dans l'APK : pas, sommeil, séances, VO₂ max, pouls de repos, poids, tension. Permission au moment utile. Lecture de toutes les pages, sur 28 jours. Une seule source retenue par jour et par mesure. Une valeur saisie à la main n'est jamais remplacée. L'app propose les moyennes, la personne accepte. Rien ne quitte l'appareil hors du compte chiffré déjà choisi.

## 7. Découpage
Haiku et Sonnet ne sont pas offerts comme aides dans cette session : les tâches confiées le sont à Opus, et rien ne justifie Fable.

| # | Tâche | Fait par | Dépend de |
|---|---|---|---|
| 1 | Lire : activité, intensité, pas, temps assis | aide Opus A | — |
| 2 | Lire : VO₂ max, estimation, montres, pouls, préhension, vitesse de marche | aide Opus B | — |
| 3 | Lire : musculation, sommeil, apnée, bonne santé et modes de vie combinés | aide Opus C | — |
| 4 | Lire : tabac, alcool, cannabis, alimentation, poids | aide Opus D | — |
| 5 | Lire : tension, lipides, glycémie, rein, humeur, liens, contexte | aide Opus E | — |
| 6 | Revoir le moteur, les courbes et la fourchette | moi | 1 à 5 |
| 7 | Tests automatiques et avant/après sur profils types | moi | 6 |
| 8 | Health Connect : lecture, tri des sources, moyennes, permissions | moi | — |
| 9 | Écrans : entraînement détaillé, essentielles, page Science, anglais | moi | 6, 8 |
| 10 | Relecture indépendante du code et des chiffres | aide Opus F | 6 à 9 |
| 11 | APK et version d'essai, PR, journal, Notion | moi | 10 |
| 12 | Mise en ligne | seulement sur le oui de Chris | 11 |

## 8. Critères d'acceptation
- Tous les tests d'origine et les nouveaux passent ; repères publiés (MASTER §4) dans leur zone.
- Aucun gain négatif quand une habitude s'améliore, aucune fourchette nulle, aucun double comptage testé.
- Anciens profils lus sans perte.
- L'APK se construit ; ce qui n'a pas été essayé sur un vrai téléphone est dit.
