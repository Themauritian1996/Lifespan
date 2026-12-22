# Plans « film » (rendus hors de l'app)

L'animation dessinée par code sert de repli. Dès qu'un plan rendu existe, il la remplace.

1. Exporter en 16:9, sans texte ni logo, personnages et lieux originaux (aucun nom de film ou de studio dans la commande).
2. Compresser : `ffmpeg -i source.mp4 -an -vf scale=1280:-2 -c:v libx264 -crf 25 -preset slow -movflags +faststart app/assets/film/<nom>.mp4` (viser ≤ 2,5 Mo) et une affiche `.webp`.
3. Déclarer dans `app/js/film-plates.js` : `LS.FilmPlates['home'] = { src: 'assets/film/<nom>.mp4', poster: 'assets/film/<nom>.webp' }`.
4. Vérifier `scripts/verify.sh`, puis l'écran en clair, sombre, animations réduites et hors ligne.

| Clé | Où | Contenu souhaité |
|---|---|---|
| `home`, `<univers>`, `<univers>/<dawn, day, dusk, night>` | Accueil | Boucle de 8 à 10 s, prairie ou région, vent |
| `voyage/<spring, summer, autumn, winter>` | Simulateur | Une saison de la vie, plan qui avance |
| `adv/<univers>/<0..4>` | Carte d'aventure | Entrée dans la région |
| `adv/camp`, `adv/tresor`, `adv/gardien` | Étapes | Courte scène |
| `atk/<statistique>` | Combat | 6 s ; champ `impact` = seconde où le coup touche |
| `fin/{critique,reussite,echec,maladresse}` | Résultat d'un jet | Conséquence filmée |
| `coffre/{commun,rare,legendaire}`, `corps/{1,2,3}`, `humeur/{fatigue,triomphe}` | Trésors, fiche, accueil | Selon l'état réel |

## Réactions rejouées (`app/js/reel.js`)

- Rien n'est déformé : une réaction est un passage d'un vrai film, posé sur l'image fixe, qui est la dernière image de ce film.
- Monstres : `mon-<id>-scene.mp4`, rencontre entière sans fondu final. `hit` et `poke` (`[début, fin ?, vitesse ?]`, en secondes) sont dans `film-plates.js`.
- Héros : `hero-<heros|heroine>-gestes.mp4`, six gestes de 32 images bout à bout, dans l'ordre vigueur, force, vitalité, esprit, calme, lien (960 × 320).
- Encodage : une image clé toutes les 8 images, couleurs BT.709, sans son. Un film dont le contenu change prend un nouveau nom (cache `FILMS`).
