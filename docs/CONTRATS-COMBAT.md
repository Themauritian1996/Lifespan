# Combat et effets de jeu (vague du 22 décembre 2026)

But : le jeu réagit à ce que la personne fait. Chaque objectif coché = un coup visible contre le gardien de la semaine.

## Règles
- Le gardien, ses points de vie et sa victoire existent déjà (`app/js/rewards.js`, boss de la semaine). On les LIT, on ne change ni le calcul, ni l'XP, ni les récompenses. Les dégâts affichés = baisse réelle des points de vie.
- Jamais de malus nouveau. Mode Repos : aucune mise en scène de combat, le moment calme habituel reste.
- « Animations réduites » ou films coupés : un résumé fixe (coup, dégâts, barre), sans mouvement.
- Pas de verre translucide, pas d'emoji, cadres `.gf` de l'univers. Ton doux : le gardien est une créature de brume fatiguée qu'on apaise, pas de violence ni de sang.

## Déroulé d'un coup (3,5 à 6 s, passable par un toucher ou Échap)
1. Film d'attaque de la statistique : `atk/<statistique>` sinon `act/<statistique>`.
2. Au moment de l'impact : film du gardien (`adv/gardien`), secousse, éclat dessiné, chiffre de dégâts, barre de vie qui descend, XP et pièces qui volent, vibration et son si l'option existante est active.
3. Si le gardien tombe à 0 : `adv/paix` à la place, une seule fois.
Coups rapprochés (moins de 20 s) : pas de film plein écran, seulement un effet court sur la barre de l'accueil ; un compteur « combo » s'affiche.
Décocher un objectif : la barre remonte sans mise en scène.

## Choix dans le film (Maître du jeu et étapes d'épreuve)
L'image se fige avec un léger mouvement de caméra, les choix apparaissent par-dessus le bas du film dans un cadre opaque, puis le résultat lance la fin : `fin/critique`, `fin/reussite`, `fin/echec`, `fin/maladresse` ; à défaut le comportement actuel.

## Clés de films (module `film-plates.js`, déclarées plus tard par l'orchestrateur)
`atk/{force,vigueur,vitalite,esprit,calme,lien}`, `fin/{critique,reussite,echec,maladresse}`, `corps/{1,2,3}`, `coffre/{commun,rare,legendaire}`, `humeur/{fatigue,triomphe}`.
Toute clé absente doit être invisible pour la personne.
