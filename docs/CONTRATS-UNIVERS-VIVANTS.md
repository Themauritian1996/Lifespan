# Contrats « univers vivants » (scène v2, héros, effets, ambiances)

Complète `docs/CONTRATS-V4.md` (toujours valable : règles communes, `APP.word`, `APP.universe`, emplacements, `esc()`, UTF-8 sans BOM, jetons CSS, 44 px, AA).

## Fichiers réservés (un seul propriétaire)

| Fichier | Propriétaire |
|---|---|
| `app/js/app/scene.js`, `app/css/scene.css`, `app/js/i18n/en-scene.js`, `tests/scene.test.mjs` | T1 Scène v2 |
| `app/js/hero.js`, `app/js/app/hero-ui.js`, `app/css/hero.css`, `app/js/i18n/en-hero.js`, `tests/hero.test.mjs` | T2 Héros |
| `app/js/app/fx.js`, `app/css/fx.css`, `app/js/i18n/en-fx.js`, `tests/fx.test.mjs` | T3 Effets |
| `app/js/app/univers.js`, `app/css/univers.css`, `app/js/i18n/en-univers.js`, `tests/univers.test.mjs` | T4 Ambiances |

`index.html`, `sw.js`, `core.js`, `sheets.js`, `styles.css`, `habits.js`, `gamify.js`, les vues : **personne** (coordinateur seulement). Les balises sont déjà posées.

## Ce qui existe déjà (core.js, posé par le coordinateur)

- `APP.reducedMotion()` → `true` si l'utilisateur veut moins d'animations (système, réglage « Animations : Réduites », `data-motion`). Toute animation doit le respecter : dessin fixe, aucun mouvement, aucun clignotement.
- `APP.fxOf(univers?)` → `{ particles, intensity }`.
  - `particles` ∈ `APP.FX_PARTICLES` = `bubbles | sparks | dust | stars | petals | none`. Par défaut selon la métaphore : classic → bubbles, tower → sparks, trail → dust, space → stars, garden → petals.
  - `intensity` ∈ `0 | 1 | 2` (calme, normal, vif). Vaut toujours `0` si `reducedMotion()`.
- Réglage `LS.Prefs.get().sound` : `'on'` ou absent/`'off'` (par défaut **désactivé**). Concerne sons ET vibrations.
- Événements existants : `habit-done {prof, id, day}`, `level-up {prof, level}`, `xp {prof, n, why}`, `quest-done`, `universe {universe}`, `render`.

## Héros (T2 fournit, T1 utilise)

Données : `prof.game.hero` (créé à la demande ; ancien profil sans héros → `LS.Hero.DEFAULT`, jamais d'erreur).

```
{ v: 1, body: 'a'|'b'|'c',            // trois silhouettes neutres (pas de genre imposé)
  skin: 0..5,                         // index d'une palette de 6 teintes de peau
  hair: 'none'|'short'|'long'|'curly'|'bun'|'braid',
  hairColor: '#rrggbb', main: '#rrggbb',   // couleurs validées (isHex)
  gear: { tower?: id, trail?: id, space?: id, garden?: id, classic?: id } }  // accessoire choisi par univers
```

API pure (`app/js/hero.js`, chargé avant les modules `app/`, testable sous Node sans DOM) :

- `LS.Hero.DEFAULT`, `LS.Hero.clean(h)` → héros valide (corrige ou remplace toute valeur inconnue).
- `LS.Hero.GEAR[metaphor]` → liste `{ id, name, rank }` (accessoire débloqué à partir du rang `rank`, 0..8). `LS.Hero.unlocked(metaphor, rank)` → ids débloqués.
- `LS.Hero.draw(ctx, o)` dessine le héros dans un canvas 2D. `o = { x, y, h, hero, metaphor, rank, pose, t, colors }` :
  - `x, y` : point au sol, centre des pieds ; `h` : hauteur en px CSS ; `pose` ∈ `idle | walk | cheer | victory` ; `t` : temps en ms (ignoré si `pose` fixe) ;
  - `colors` : `{ text, accent, surface, muted }` lus par l'appelant sur les jetons CSS ;
  - la tenue dépend de `metaphor` (classic → blouse, tower → armure, trail → chapeau et poncho, space → combinaison, garden → kimono) ; l'accessoire `hero.gear[metaphor]` est dessiné seulement s'il est débloqué pour `rank`.
  - Ne lit rien d'autre, n'écrit rien, ne lève jamais d'exception.

Interface (`app/js/app/hero-ui.js`) :

- `APP.openHeroEditor()` ouvre la feuille « Mon héros » (avec `APP.sheet`), aperçu animé en direct, sauvegarde dans `prof.game.hero` via `APP.store`, puis `APP.emit('hero', { prof })`.
- T1 met dans la scène un bouton de 44 px « Personnaliser mon héros » qui appelle `APP.openHeroEditor && APP.openHeroEditor()`, et redessine sur l'événement `hero`.
- Si `LS.Hero` est absent, la scène garde sa silhouette actuelle.

## Effets (T3)

- `fx.js` écoute lui-même `habit-done`, `level-up`, `quest-done` ; rien à appeler depuis les autres fichiers.
- `LS.FX.burst(x, y, opts?)` (coordonnées écran) : petite explosion de particules aux couleurs de l'univers, type selon `APP.fxOf().particles`, quantité selon `intensity` (0 → aucune particule, seulement un léger changement de couleur ou rien).
- Un seul canvas plein écran `pointer-events: none`, `aria-hidden="true"`, créé à la demande, retiré quand il n'y a plus rien à animer (pas de boucle permanente).
- Montée de niveau : courte séquence (≤ 2,5 s), passable (clic, Échap), annoncée aux lecteurs d'écran par une région `aria-live`, aucun piège de focus.
- Sons (WebAudio, sans fichier) et `navigator.vibrate` uniquement si `sound === 'on'`.

## Ambiances (T4)

- Un univers peut porter `fx: { particles, intensity }` (préréglages : valeurs par défaut adaptées ; créateur : deux nouveaux choix avec aperçu en direct, validés strictement à l'import).
- Le fournisseur `APP.setUniverseProvider` renvoie aussi `fx`.
- Fonds animés en CSS sous `:root[data-universe="…"]`, désactivés sous `prefers-reduced-motion` ET `:root[data-motion='reduce']`, contraste AA conservé.

## Vérification

`bash scripts/verify.sh` (code 0) + essai réel dans Chrome sans écran (`app/index.html` et `dist/lifespan-standalone.html`, 390 et 1280 px, clair/sombre, 5 univers, animations réduites) : 0 erreur console.
