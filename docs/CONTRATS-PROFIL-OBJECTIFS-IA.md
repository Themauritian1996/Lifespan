# Contrats « profil, objectifs du jour, IA »

Complète `docs/CONTRATS-V4.md` et `docs/CONTRATS-UNIVERS-VIVANTS.md` (règles communes toujours valables : scripts classiques, `esc()`, jetons CSS, 44 px, AA, `APP.reducedMotion()`, UTF-8 sans BOM, FR dans le code + EN dans son fichier `en-*.js`).

## Fichiers réservés

| Fichier | Propriétaire |
|---|---|
| `app/js/model.js` (section « Pays » seulement), `app/js/sources.js` (ajouts seulement), `app/js/i18n/en-countries.js`, `tests/countries.test.mjs` | A1 Pays |
| `app/js/app/core.js` (unités `U/toUi/fromUi/fmtVal`, `ctxFor`), `app/js/app/view-sim.js`, `app/js/app/sheets.js` (`sheetEdit`, onglet Préférences), `app/css/units.css`, `app/js/i18n/en-units.js`, `tests/units.test.mjs` | A2 Unités et variables |
| `app/js/app/missions.js`, `app/js/app/habits.js`, `app/css/missions.css`, `app/js/i18n/en-missions.js`, `tests/missions.test.mjs` | B Objectifs du jour |
| `app/js/app/onboarding.js`, `app/css/onboarding.css`, `app/js/i18n/en-onboarding.js`, `tests/onboarding.test.mjs` | A3 Univers et thème au départ |
| `app/js/ai.js`, `app/js/app/ai-ui.js`, `app/css/ai.css`, `app/js/i18n/en-ai.js`, `tests/ai.test.mjs` | C IA facultative |
| `app/css/styles.css`, `app/js/i18n-en.js`, `app/js/app/view-now.js`, `view-time.js`, `view-science.js` | D Finition (vague 2) |

`index.html`, `sw.js`, `engine.js` : personne (coordinateur). Le moteur de calcul (`engine.js`) ne change pas.

## Branchements déjà posés par le coordinateur

- Réglages : nouvel onglet `ia` ; `sheets.js` appelle `APP.aiPanel(el, again)` s'il existe.
- Événement `profile-created { prof }` émis après la création d'un nouveau profil (feuille déjà fermée, vue déjà rendue).
- Emplacements : `ai-coach` (Maintenant, sous `habits-today`) ; `missions-actions` (Quêtes, en-tête, à côté de « Mon héros »).
- CSP `connect-src` autorise `https://api.anthropic.com` et `https://generativelanguage.googleapis.com`.
- Balises `<link>` / `<script>` et cache hors ligne (`sw.js` v9) posés pour tous les nouveaux fichiers.

## A2 — Unités et variables facultatives

- Préférences (`LS.Prefs`) : `units: { [idVariable]: cléUnité }` (une unité par variable) et `dualUnits: true|false` (afficher aussi l'autre unité : « 70 kg (154 lb) »). Les anciens réglages `wUnit`, `hUnit`, `lab` restent lus comme valeurs par défaut (aucune perte).
- `APP.U(id)` garde sa forme `{ f, unit, step, d }` ou `null` (unité du modèle). `APP.unitsOf(id)` → liste des unités possibles `[{ key, unit, f, step, d }]`. `APP.fmtVal` gère la double unité.
- Variables retirées : `prof.excluded = [idVariable, …]` (absent = aucune). Pour le calcul, `ctxFor` remplace une variable retirée par la valeur de `LS.defaultValues()` (moyenne de population) sans toucher à `prof.values` ; la clé du cache inclut `excluded`. L'interface affiche « non renseignée » et la variable ne propose ni levier ni objectif. `APP.isExcluded(prof, id)`.
- Jauges : chaque `<input type="range">` du simulateur et de la création de profil a des boutons − et + de 44 px (pas = `step` de l'unité affichée, appui long = répétition), avec `aria-label`.

## B — Objectifs du jour (missions)

Données : `prof.game.missions` (créé à la demande, ancien profil → vide, jamais d'erreur).

```
{ v: 1,
  custom:  [ { id, title, varId|null, amount|null, unit|null, days: [0..6], xp, from: 'user'|'app'|'ai' } ],
  hidden:  [ idMissionProposée ] }
```

- Missions proposées par l'app : déduites de `prof.goal.targets` (et des leviers `ctxFor(prof).lev`), ex. objectif 300 min/sem d'activité → « 45 min d'activité aujourd'hui ». Identifiant stable `'g:' + varId`.
- Les missions du jour entrent dans `todayItems(prof)` (type `'mission'`), donc dans l'XP, les séries, le combo, la scène et les effets (événement `habit-done`).
- L'utilisateur peut accepter, masquer, modifier une proposition et créer ses propres missions (titre, quantité, unité, jours, XP plafonnée).
- API pour l'IA : `APP.missions.propose(prof)` → propositions de l'app ; `APP.missions.add(prof, m)` → valide (titre ≤ 80 car., XP 5–50, jours 0–6), enregistre, `APP.emit('missions', { prof })`, renvoie la mission ou `null`.

## C — IA facultative (clé personnelle)

- Désactivée par défaut. Fournisseurs : Anthropic (Claude) et Google (Gemini). Charge le skill `claude-api` avant d'écrire l'appel Anthropic (identifiants de modèles, en-têtes, dont l'accès direct depuis le navigateur).
- Clé : saisie par l'utilisateur, gardée **uniquement sur l'appareil** (stockage local à part, jamais dans le profil, jamais synchronisée, jamais dans un export), effaçable en 1 clic.
- Avant tout envoi : consentement explicite et aperçu exact des données envoyées. Jamais le nom, l'e-mail, ni l'identifiant ; âge arrondi, valeurs et objectifs seulement.
- Fonctions : coach du jour (3 suggestions), missions proposées (ajout en 1 clic via `APP.missions.add`, `from: 'ai'`), explication de mes résultats, plan sur 4 semaines, bilan de la semaine, questions sur les sources (`LS.SOURCES`).
- Réponse de l'IA = texte non fiable : affichée avec `esc()` (pas de HTML), JSON validé strictement. Rappel « pas un avis médical ». Erreurs réseau, clé invalide, quota : message clair, l'app continue.
- `LS.AI` (partie pure, testable sous Node) : construction des messages, lecture et validation des réponses, choix du fournisseur.

## Vérification

`bash scripts/verify.sh` (code 0) + essai réel dans Chrome sans écran (`app/index.html` et `dist/lifespan-standalone.html`, 390 et 1280 px, clair et sombre, FR et EN) : 0 erreur console. Aucun test supprimé ni affaibli ; 14 benchmarks de calibrage toujours dans la zone.
