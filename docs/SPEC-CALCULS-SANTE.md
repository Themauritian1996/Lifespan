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
  - VO₂ max et préhension gardées fixes pendant que la médiane baisse avec l'âge : l'avantage gonflait en vieillissant ;
  - ajouter un peu de musculation à du cardio pouvait faire baisser le résultat ;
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

## 9. Ce qui a changé, et pourquoi
231 fiches d'étude (108 lues en texte intégral, par sections ; les autres en résumé). Toutes les références sont dans l'onglet Science.

| Calcul | Avant | Maintenant | Source |
|---|---|---|---|
| Activité | courbe commune, × 1,25 chez la femme | une courbe par sexe, plateau sans tort | Arem 2015, tableau 4 |
| Intensité | absente | 1 min vigoureuse = 2 min modérées, pas de bonus en plus | Biswas 2025, Wang 2021 (discordants) |
| Pas | × 0,85 ; + 40 % avec l'activité | × 0,74 ; + 20 % ; cible 9 000 (7 000 dès 60 ans) | Ding 2025, Paluch 2022, Hamaya 2024 |
| Musculation | remontait vite après 60 min | plateau dès 40–100 min, s'ajoute au cardio | Momma 2022, Zhang 2026, Shailendra 2024 |
| VO₂ max | une droite de référence ; montre = labo | médianes FRIEND et canadiennes, montre × 0,75, monte avec l'entraînement | Singh 2025, Kaminsky 2015, Molina-Garcia 2022, DREW 2007 |
| Vitesse de marche | absente | dès 65 ans, 10 % par 0,1 m/s | Studenski 2011 |
| Sommeil | déclaré = mesuré | courbe à part pour le temps endormi mesuré | Chaput 2026 |
| Apnée | absente | modérée ou sévère non traitée | Punjabi 2009 |
| Tabac | 20/j : 2,7 ; délai 7 ans | 2,80 ; part restante selon l'âge d'arrêt | Thomson 2022 |
| Alcool | 10 g partout | verre de ton pays, cible 2 par semaine | Wood 2018, CCDUS 2023 |
| Poids | même forme pour tous | recalé par sexe ; tour de taille selon l'IMC | GBMC 2016, Danaei 2014, Ross 2020 |
| Tension | gain promis sous 140 | gain seulement dès 140, maison convertie | Ettehad 2016, Brunström 2018, IDHOCO 2013 |
| Glycémie | diabète rétréci à 70 % | effet entier ; courbe à part sans diabète | Selvin 2010, ERFC 2011, Zhang 2012 |
| Reins | absents | DFGe et albumine dans l'urine | Matsushita 2010 |
| Humeur, liens | somme × 0,6 | le plus fort + 30 % des autres | recouvrement des échelles (hypothèse) |
| Café, régularité du sommeil, cadence, « sportif du week-end » | café compté | rien de compté | preuve trop faible ou aucun effet propre |

Avant et après, espérance de vie au Québec (âge atteint), fourchette entre parenthèses. « Moyen » = jamais fumé, 120 min et 6 000 pas ; VO₂ max d'un test en labo.

| Profil | Avant | Après | Écart | Années sans incapacité |
|---|---|---|---|---|
| Homme 40, moyen | 85,8 (84,5–86,9) | 85,7 (84,6–86,7) | −0,1 | 77,1 → 76,9 |
| Femme 40, moyenne | 88,7 (87,5–89,8) | 88,7 (87,7–89,7) | 0,0 | 78,1 → 78,0 |
| Homme 40, inactif | 83,3 (83,0–83,6) | 83,1 (81,5–84,6) | −0,2 | 74,5 → 74,2 |
| Homme 40, 225 min cardio | 86,0 (84,6–87,3) | 86,3 (85,2–87,4) | +0,3 | 77,3 → 77,6 |
| Homme 40, 300 min + muscu 60 | 87,7 (85,7–89,5) | 87,5 (86,1–88,8) | −0,2 | 79,1 → 78,8 |
| Homme 40, 300 + muscu 200 | 86,8 (85,1–88,3) | 87,5 (86,2–88,8) | +0,7 | 78,1 → 78,8 |
| Homme 40, VO2max 50 | 88,0 (85,9–89,9) | 88,7 (87,4–89,9) | +0,7 | 79,4 → 80,1 |
| Homme 40, VO2max 30 | 86,1 (84,7–87,4) | 83,2 (82,0–84,4) | −2,9 | 77,3 → 74,4 |
| Femme 55, VO2max 32 | 91,1 (89,3–92,7) | 91,1 (90,0–92,1) | 0,0 | 80,5 → 80,5 |
| Fumeur 20/j, 45 ans | 77,5 (75,5–79,6) | 76,3 (74,6–77,9) | −1,2 | 68,5 → 67,2 |
| Fumeuse 5/j, 35 ans | 83,4 (82,7–84,1) | 83,4 (82,2–84,6) | 0,0 | 72,6 → 72,5 |
| Ex-fumeur, arrêt à 40, 50 ans | 84,9 (84,3–85,5) | 84,6 (83,6–85,6) | −0,3 | 76,1 → 75,7 |
| Femme 45, IMC 34 | 87,1 (86,6–87,6) | 87,0 (85,9–88,1) | −0,1 | 76,3 → 76,1 |
| Homme 45, IMC 34 | 83,3 (83,1–83,5) | 82,8 (81,6–84,1) | −0,5 | 74,4 → 73,8 |
| Homme 55, PAS 155 | 85,2 (84,7–85,7) | 85,6 (84,5–86,6) | +0,4 | 76,4 → 76,6 |
| Homme 50, diabète | 83,7 (83,6–83,9) | 80,8 (79,0–82,7) | −2,9 | 74,8 → 71,9 |
| Homme 60, diabète + infarctus | 82,4 (81,5–83,3) | 77,5 (75,8–79,3) | −4,9 | 73,3 → 68,8 |
| Femme 60, infarctus | 87,3 (87,2–87,4) | 84,1 (82,9–85,3) | −3,2 | 76,6 → 73,5 |
| Alcool 14 verres, H 40 | 85,4 (84,3–86,4) | 84,8 (83,7–85,9) | −0,6 | 76,7 → 76,1 |
| Alcool 30 verres, H 40 | 83,8 (83,3–84,4) | 82,7 (81,2–84,2) | −1,1 | 75,1 → 73,9 |
| Dort 5 h, F 40 | 88,1 (87,1–89,0) | 88,1 (87,0–89,1) | 0,0 | 77,4 → 77,4 |
| Femme 70, active | 92,0 (90,8–93,1) | 92,1 (91,1–93,0) | +0,1 | 81,7 → 81,8 |

## 10. Limites
- Les études d'activité sont surtout observationnelles. Chez les aînés, les essais donnent RR 0,93 (0,83–1,04) : le gain réel est probablement plus petit, et l'app le dit.
- Hypothèses de l'app, non tirées d'une étude : 0,2 (pas), 0,3 (combinaisons), × 0,75 (montre), marges de la fourchette, échelles 0–10 (stress, liens, etc.).
- Aucun effet promis : traiter l'apnée, soigner l'humeur, baisser l'HbA1c sous 7 % ou après 75 ans. Cannabis : aucun effet compté sur la vie, faute d'étude concluante.
- L'entrée rapide suppose une personne jamais fumeuse et sans maladie connue, donc environ 3 ans de plus que la moyenne du pays : l'app le dit.
- Health Connect : permissions, lecture et moyennes testées avec des données simulées, pas sur un vrai téléphone. Pouls de repos absent de ce que Samsung Health partage ; Garmin ne partage pas sa VO₂ max.
