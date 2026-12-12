# Contrats v4 (gamification, univers, bien-être, scène)

Ces règles permettent à plusieurs agents de travailler en parallèle sans toucher aux mêmes fichiers.
Fiche maîtresse : `MASTER.md` (règles non négociables §2 toujours valables).

## Fichiers réservés (un seul propriétaire)

| Fichier | Propriétaire |
|---|---|
| `app/js/app/habits.js`, `app/css/gamify.css`, `app/js/i18n/en-gamify.js`, `app/js/app/gamify.js`, `app/js/app/view-quests.js` | T5 Gamification |
| `app/js/app/univers.js`, `app/css/univers.css`, `app/js/i18n/en-univers.js`, `app/js/app/sheets.js` | T6 Univers |
| `app/js/app/wellbeing-ui.js`, `app/css/wellbeing.css`, `app/js/i18n/en-wellbeing.js` | T7 Bien-être |
| `app/js/app/scene.js`, `app/css/scene.css`, `app/js/i18n/en-scene.js` | T8 Scène |

`index.html`, `sw.js`, `core.js`, `styles.css`, `view-now.js`, `view-time.js`, `view-science.js` : **personne** (le coordinateur seulement). Les fichiers et balises sont déjà en place.

## API de `LS.app` (core.js)

- `APP.on(nom, fn)` → renvoie une fonction de désabonnement ; `APP.emit(nom, data)`.
- Événements existants : `render {route, prof}`, `xp {prof, n, why}`, `checkin {prof, day}`, `quest-done {prof, quest}`.
- Nouveaux événements : `habit-done {prof, id, day}` et `level-up {prof, level}` (émis par habits.js), `universe {universe}` (émis par univers.js à chaque changement).
- **Emplacements** : `APP.slot(nom, (el, prof) => { el.innerHTML = ... })`. Appelé après chaque rendu de vue (avant l'événement `render`). Un emplacement vide est masqué. Emplacements posés :
  - Maintenant : `scene` (T8), `habits-today` (T5) — en haut, sous l'en-tête.
  - Temps : `wellbeing-time` (T7) — sous les indicateurs.
  - Science : `science-extra` (T7) — en bas.
  - Maintenant : `wellbeing` (T7) — en bas de la page, résumé des 6 dimensions.
- **Vocabulaire** : `APP.word(clé, motFrançais)` renvoie le mot de l'univers actif, sinon le mot français donné. Clés : `xp`, `level`, `rank`, `quest`, `quests`, `streak`, `badge`, `challenge`, `perfect_day`, `habit`, `progress` (nom de l'avancée : « étage », « borne », « orbite »…). T6 fournit le mot via `APP.setWordProvider(fn)`.
- **Univers** : `APP.universe()` → `{ id, metaphor: 'classic'|'tower'|'trail'|'space'|'garden'|'custom', name }`. T6 fournit via `APP.setUniverseProvider(fn)`.

## Données (profil)

- T5 range tout sous `prof.game` (créé à la demande, valeurs par défaut si absent ; jamais d'erreur sur un ancien profil).
- T6 range l'univers choisi et les univers créés sous `prof.universe` (par personne, donc chiffré avec le profil).
- On ne renomme ni ne supprime aucun champ existant.

## Règles communes

- Scripts classiques (pas de modules ES), doivent marcher en `file://`, en WebView et dans `dist/` (`npm run build`).
- Texte de l'interface écrit en français ; traduction anglaise dans son fichier `app/js/i18n/en-*.js` (clé = texte français exact).
- Couleurs : uniquement les jetons CSS (`--accent`, `--good`, `--surface`…) ; un univers peut redéfinir ces jetons sous `:root[data-universe="…"]`, en clair et en sombre.
- Accessibilité : cibles ≥ 44 px, `aria-*` sur les contrôles, `prefers-reduced-motion` et le réglage « animations » respectés, contraste AA.
- Sécurité : tout texte venant de l'utilisateur (noms d'univers, de rangs, de quêtes…) passe par `esc()` avant `innerHTML`.
- Encourager, pas effrayer (MASTER §2.6) ; on récompense l'effort, pas une valeur de santé.
- Encodage : UTF-8 sans BOM. Ne pas écrire de fichiers avec `Set-Content`/`Out-File` de PowerShell 5.1.
- Vérification : `bash scripts/verify.sh` (code 0).
