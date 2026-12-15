# Contrats — plan guidé, bilan du dimanche, récompenses, mondes 3D, extras (PR n°5)

Branche d'intégration : `feat/gamification-plan`. Chaque fichier n'a qu'un propriétaire. Règles communes de `docs/CONTRATS-UI-3D.md` (scripts classiques, `file://`, WebView, CSP `script-src 'self'`, FR/EN, clair/sombre, 44 px, `APP.reducedMotion()`, `esc()`, aucun test supprimé) toujours valables.

## Propriété des fichiers
| Tâche | Fichiers |
|---|---|
| **P1** moteur du plan + bilan du dimanche | `app/js/plan.js`, `app/js/app/missions.js`, `tests/plan.test.mjs` |
| **G1** moteur des récompenses | `app/js/rewards.js`, `app/js/app/gamify.js`, `app/js/app/habits.js`, `tests/rewards.test.mjs` |
| **V1** mondes 3D et direction artistique | `app/js/app/scene3d.js`, `app/js/app/scene.js`, `app/css/scene.css`, `app/js/app/univers.js` (données `worlds` seulement), `app/js/i18n/en-scene.js`, `app/js/i18n/en-univers.js`, `tests/scene3d.test.mjs`, `tests/worlds.test.mjs` |
| **N1** natif Android : Health Connect, widget, rappels intelligents | `app/js/app/health.js`, `package.json`, `package-lock.json`, `capacitor.config.json`, `.github/workflows/android.yml`, `android-extra/**` (nouveau), `tests/health.test.mjs` |
| **P2** écrans plan + bilan (vague 2) | `app/js/app/plan-ui.js`, `app/css/plan.css`, `app/js/i18n/en-plan.js` |
| **P3** plan avec l'IA (vague 2) | `app/js/ai.js`, `app/js/app/ai-ui.js`, `app/js/i18n/en-ai.js`, `tests/ai.test.mjs` |
| **G2** écrans récompenses (vague 2) | `app/js/app/rewards-ui.js`, `app/css/rewards.css`, `app/js/i18n/en-rewards.js` |
| **S1** rapport soignant + défis entre amis (vague 2) | `app/js/app/report.js`, `app/js/app/challenge.js`, `app/css/extras.css`, `app/js/i18n/en-extras.js`, `tests/report.test.mjs`, `tests/challenge.test.mjs` |
| **D1** passe de design (vague 3) | `app/css/styles.css`, `gamify.css`, `missions.css`, `units.css`, `motion.css`, `fx.css`, `hero.css`, `onboarding.css`, `ai.css`, `wellbeing.css`, `univers.css` (CSS seulement) |

Coordinateur : `app/index.html`, `app/sw.js` (v11, fichiers listés), `app/js/app/core.js`, `view-*.js`, `sheets.js`, `docs/`. Emplacements déjà posés : Maintenant `plan-review`, `plan-card`, `rewards-bar` (sous `scene`) ; Quêtes `plan-actions` (en-tête, après `missions-actions`).

Ordre de chargement : `ai.js` → `plan.js` → `rewards.js` → `core.js` … `motion.js` → `plan-ui.js` → `rewards-ui.js` → `health.js` → `report.js` → `challenge.js` → `main.js`.

## P1 — `LS.Plan` (pur, testable sous Node) et intégration missions
Données : `prof.game.plan = { v:1, id, created, from:'rules'|'ai', goal, cats:[…], minutes, pace:'gentle'|'normal'|'bold', weeks:4|8|12, start:'YYYY-MM-DD', steps:{ [varId]: { from, to, unit } }, speed:1, reviews:{ 'YYYY-Www': { done, total, rate, mood, focus, decision, at } } }` (absent = pas de plan).
- `LS.Plan.GOALS` : `longevity`, `energy`, `weight`, `sleep`, `stress`. `LS.Plan.CATS` : `sleep`, `nutrition`, `activity`, `alcohol`, `tobacco`, `stress`, `weight` → liste de variables du modèle (`LS.VAR`).
- `LS.Plan.questions(prof)` → étapes du questionnaire `[{ id, kind:'single'|'multi'|'number', options, def }]` (valeurs par défaut tirées du profil).
- `LS.Plan.build(answers, prof, now)` → plan valide (cibles réalistes et sûres, bornes par variable, jamais de cible dangereuse ; tabac/alcool : réduction progressive). Catégories retirées (`APP.isExcluded`) ignorées.
- `LS.Plan.weekOf(plan, now)` (0-based, borné), `LS.Plan.targetFor(plan, varId, week)` (progression graduelle `from → to`, accélérée/ralentie par `speed`), `LS.Plan.today(plan, prof, now)` → missions du jour `[{ id:'p:'+varId, title, varId, amount, unit, xp, mini }]` (`mini` = version « 2 minutes »).
- `LS.Plan.weekStats(prof, plan, weekKey)` → `{ done, total, rate }` à partir des coches des missions `p:`.
- `LS.Plan.review(plan, stats, answers)` → `{ decision:'up'|'keep'|'down'|'repeat', speed, focus, message }` : ≥ 85 % → accélère, 50–85 % → garde, < 50 % → ralentit ou refait la semaine. `LS.Plan.applyReview(prof, weekKey, result)` enregistre.
- `LS.Plan.reviewDue(prof, now)` → clé de semaine à faire le dimanche (ou lundi si oublié), sinon `null`.
- `LS.Plan.gain(plan, prof)` → gain d'espérance de vie à la fin du plan avec le moteur existant (`LS.Engine` / `APP.ctxFor`).
- `missions.js` : les missions du plan entrent dans `APP.missions.today()` avec `from:'plan'` (donc XP, séries, combo, scène, coffre, boss). Elles remplacent les propositions `g:` de la même variable.
- Événements : `APP.emit('plan', { prof })` à chaque changement.

## G1 — `LS.Rewards` (pur) et intégration
Données : `prof.game.wallet = { v:1, coins, earned, freezes, owned:[itemId], equipped:{ outfit, deco, companion }, chests:{ 'YYYY-MM-DD': true }, boss:{ week, hp, max, won }, recovery:{ day } }` ; `prof.game.companion = { v:1, species, name, stage, care }`.
- Pièces : gagnées en cochant (montants plafonnés par jour), semaine parfaite, boss vaincu, coffre. Jamais négatives.
- `LS.Rewards.SHOP` : `[{ id, kind:'outfit'|'deco'|'companion'|'freeze'|'skin', price, minRank, universe|null, name }]` (≥ 24 objets, par univers).
- Gel de série : 2 au plus en réserve ; un jour manqué consomme un gel automatiquement et la série continue (`APP.streak` en tient compte ; jamais de gel le jour même).
- 3 quêtes du jour façon Duolingo (`dailyQuests` existant étendu) avec progression, coffre quand les 3 sont faites.
- Boss de la semaine : PV = total des actions prévues de la semaine ; chaque action cochée inflige des dégâts ; vaincu → coffre + badge.
- Rattrapage : après un jour manqué, quête « ne jamais manquer 2 fois » bonus le lendemain.
- Compagnon : espèce selon l'univers, grandit en 5 stades avec la série et l'XP ; « soin » = actions du jour.
- API : `APP.rewards = { state(prof, now), buy(prof, id), equip(prof, id), openChest(prof, day), useFreeze(prof, day) }` ; événement `APP.emit('rewards', { prof, kind })`.

## V1 — mondes 3D et direction artistique
- Style : aventure stylisée **originale** en ombrage cartoon (cel-shading : `MeshToonMaterial` + dégradé 3 tons, contours inversés, ciel peint en dégradé, brume colorée, lumière douce, couleurs saturées). Aucun personnage, logo, nom ou élément repris d'un jeu existant.
- Données `worlds` par univers dans `univers.js` : 5 régions nommées (rangs 1–2, 3–4, 5–6, 7–8, 9–11), chacune avec un nom FR/EN, une ambiance et une recette 3D (`biome`, `props`, `sky`, `fog`). Les univers personnalisés héritent des régions de leur métaphore.
- `LS.Scene3D` : rend la région du rang actuel ; changement de région = transition ; héros, compagnon (`APP.rewards.state(prof).companion`), boss de la semaine (silhouette qui faiblit avec ses PV), objets équipés (`equipped.deco`) visibles. Si `APP.rewards` absent : rien de cassé.
- Performances et repli 2D comme en PR n°4.

## N1 — natif Android
- Health Connect (plugin Capacitor 7 compatible, vérifier qu'il existe et compile) : facultatif, bouton « Connecter Health Connect » ; lecture seule des pas, du sommeil, des minutes actives → remplit le bilan du jour (`prof.checkins`) après accord. Web : bouton caché. Aucune donnée envoyée ailleurs.
- Widget d'écran d'accueil Android (code natif dans `android-extra/`, copié par le workflow après `npx cap add android`) : série, missions du jour faites / total, gel de série ; données écrites par l'app via les préférences partagées (plugin `@capacitor/preferences`).
- Rappels intelligents : `APP.smartReminder(prof)` calcule l'heure où les actions sont le plus souvent cochées (journal des coches), propose un rappel à cette heure via les notifications locales existantes.
- L'APK doit toujours se construire dans GitHub Actions.

## P2 / P3 / G2 / S1 / D1 (vague 2 et 3)
Détaillés dans leurs cahiers des charges ; ils consomment les API ci-dessus sans les changer.
