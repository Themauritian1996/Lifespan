/* Lifespan — tâche 9 : histoires de l'Aventure (docs/CONTRATS-AVENTURE.md). Textes originaux ; traduction dans i18n/en-adventure.js. */
(function (root) {
  const LS = (root.LS = root.LS || {});

  LS.AdventureData = {
    classic: {
      title: "Les Carnets du Temps Clair",
      intro: "Une Brume s'étire sur le pays des mesures. Les cadrans bâillent, les balances penchent. La vieille Oudine te tend un carnet vierge : quelqu'un doit aller voir ce qui fatigue le monde.",
      regions: [
        {
          id: 0, name: "Clairière des Premiers Relevés",
          intro: "Les herbes sont humides et les piquets de mesure ont glissé. Ton carnet attend sa première ligne.",
          boss: "Le Héron-Compas",
          nodes: [
            { type: "recit", title: "Le sablier à pattes",
              text: "Un petit sablier trotte jusqu'à toi. Il s'appelle Tic, compte à voix haute et perd le fil à sept. « La Brume m'a soufflé dans les grains », dit-il d'un air vexé.",
              choices: [
                { label: "Glisser Tic dans ta poche", win: "Tic s'installe, se plaint des miettes, puis déclare que la poche fera l'affaire. Vous partez à deux." },
              ] },
            { type: "epreuve", title: "La table couchée",
              text: "La grande table de mesure d'Oudine gît dans la rosée, les quatre pieds en l'air. Les plans s'envolent un à un.",
              choices: [
                { label: "Redresser la table d'un coup", stat: "force", dc: 9, win: "La table retombe sur ses pieds avec un grand « poum ». Oudine applaudit du bout de sa canne.", fail: "La table pivote et te transforme en porte-parapluie. Oudine rit, puis soulève l'autre bout avec toi." },
                { label: "Courir après les plans envolés", stat: "vigueur", dc: 10, win: "Tu rattrapes la dernière feuille au sommet d'une butte. Tic compte : douze. Il y en avait douze !", fail: "Tu reviens avec onze feuilles et une grenouille. La douzième servira de nid à quelqu'un." },
              ] },
            { type: "rencontre", title: "Oudine l'arpenteuse",
              text: "Une dame très vieille porte ses lunettes au bout d'un bâton. « Depuis que la Brume est là, personne ne finit ses phrases. Moi la première, quand je… » Elle s'arrête, les yeux dans le vague.",
              choices: [
                { label: "Lui demander de raconter sa jeunesse", stat: "lien", dc: 9, win: "Oudine retrouve le fil et parle une heure. Au passage, elle te montre le bon chemin.", fail: "Tu poses la question au moment où elle s'assoupit. Tu attends la réponse auprès de son chapeau avec une grande politesse." },
                { label: "Attendre la fin de sa phrase", stat: "calme", dc: 10, win: "« … quand je me presse », finit-elle. Elle te sourit comme à une vieille connaissance et t'offre un crayon.", fail: "Le silence dure si longtemps que Tic récite l'alphabet. Oudine sursaute et reprend une tout autre phrase." },
              ] },
            { type: "tresor", title: "La boîte sous la souche",
              text: "Une boîte en fer dépasse des racines. Sur le couvercle, on a gravé : « Pour la personne qui passera après moi. »",
              choices: [
                { label: "Ouvrir la boîte", win: "Le couvercle grince. Tu découvres un petit présent emballé dans une carte à demi effacée." },
              ] },
            { type: "epreuve", title: "Les piquets perdus",
              text: "Les piquets qui marquaient le sentier se sont promenés pendant la nuit. Certains pointent vers le ciel, l'air très sûrs d'eux.",
              choices: [
                { label: "Lire leurs ombres", stat: "esprit", dc: 10, win: "Les ombres disent vrai, elles. Tu replantes le sentier et la clairière reprend sa forme.", fail: "Ton tracé est magnifique et mène droit à un terrier. Le blaireau t'indique la sortie en bougonnant." },
                { label: "Tous les replanter jusqu'au soir", stat: "vitalite", dc: 11, win: "Piquet après piquet, tu tiens bon. Quand le soleil se couche, la ligne est droite.", fail: "Au quarantième piquet, tu fais une sieste avec le maillet en oreiller. Tic finit le compte à sa façon." },
              ] },
            { type: "gardien", title: "Le Héron-Compas",
              text: "Un grand héron aux pattes de compas trace des ronds sans pouvoir s'arrêter. Il a les paupières lourdes. « Encore un cercle, dit-il, et il sera parfait. »",
              choices: [
                { label: "Respirer au rythme de ses tours", stat: "calme", dc: 10, win: "Ton souffle ralentit, ses cercles aussi. Il replie une patte, puis l'autre, et s'endort debout, content.", fail: "Tu respires si fort qu'il croit à un coup de vent et ajoute un rond par précaution. Vous recommencez plus doucement." },
                { label: "Lui montrer que son rond est fermé", stat: "esprit", dc: 11, win: "Il examine le trait, cligne des yeux et reconnaît que c'est fini. Quel soulagement !", fail: "Ta démonstration est si savante qu'il veut la dessiner. En cercle. La discussion reprend plus tard." },
                { label: "Lui dire que son œuvre te plaît", stat: "lien", dc: 9, win: "Personne ne le lui avait dit. Le héron rougit jusqu'au bec et consent à se reposer.", fail: "Ton compliment l'émeut tant qu'il t'en dessine un deuxième. Puis un troisième, jusqu'à bâiller enfin." },
              ] },
          ]
        },
        {
          id: 1, name: "Terrasse des Cadrans Solaires",
          intro: "Sur les dalles blanches, toutes les ombres indiquent midi. Il est midi depuis trois jours.",
          boss: "La Tortue-Cadran",
          nodes: [
            { type: "recit", title: "Midi sans fin",
              text: "Les gens de la terrasse mangent leur cinquième dîner. « On ne sait plus quand se coucher », soupire un horloger en repliant sa serviette.",
              choices: [
                { label: "Promettre d'aller voir", win: "L'horloger te donne un quignon pour la route. Tic note : un midi de trop, peut-être quatre." },
              ] },
            { type: "epreuve", title: "Le grand cadran coincé",
              text: "Le cadran central ne tourne plus. De la Brume s'est tassée dans son engrenage comme de la laine.",
              choices: [
                { label: "Pousser le disque de pierre", stat: "force", dc: 10, win: "La pierre cède d'un quart d'heure. Toute la terrasse soupire d'aise.", fail: "Tu pousses, le cadran ne bouge pas, tes souliers oui. L'horloger vient t'aider en pantoufles." },
                { label: "Étudier l'engrenage", stat: "esprit", dc: 11, win: "Une seule dent retient tout. Tu la dégages avec ton crayon et le mécanisme ronronne.", fail: "Tu démontes trois pièces très intéressantes. Il en reste une dans ta main, et personne ne sait d'où elle vient." },
              ] },
            { type: "rencontre", title: "Le marchand d'ombres",
              text: "Un marchand propose des ombres roulées comme des tapis. « La Brume en achète beaucoup. Elle cherche un coin frais pour s'allonger, la pauvre. »",
              choices: [
                { label: "Parler de la Brume avec lui", stat: "lien", dc: 10, win: "Il baisse la voix : elle demandait seulement si quelqu'un pouvait la relayer un moment. Tu notes ça.", fail: "Vous parlez beaucoup, surtout du prix des tapis. Tu repars avec une petite ombre pour chapeau." },
                { label: "T'asseoir à l'ombre un moment", stat: "calme", dc: 11, win: "Au frais, tu aperçois des traces de Brume qui montent vers les cuisines. Elle avait faim de repos.", fail: "L'ombre est si bonne que tu dors. Le marchand te facture la sieste en boutons." },
              ] },
            { type: "camp", title: "La cuisine sous les arches",
              text: "Une soupe mijote, et un banc t'attend. Oudine est là, les pieds dans une bassine.",
              choices: [
                { label: "Partager la soupe", win: "Oudine raconte comment la Brume l'aidait jadis à s'endormir. Le bol est chaud, la nuit imaginaire aussi." },
              ] },
            { type: "epreuve", title: "L'escalier des heures",
              text: "Douze marches, une par heure. Celle de midi a tant grossi qu'elle bouche le passage.",
              choices: [
                { label: "Escalader la marche de midi", stat: "vigueur", dc: 11, win: "Un appui, deux appuis, et te voilà de l'autre côté. La marche maigrit de surprise.", fail: "Tu glisses trois fois, très dignement. À la quatrième, Tic te fait la courte échelle avec tout son sable." },
                { label: "Tenir sous le soleil jusqu'au passage", stat: "vitalite", dc: 12, win: "Tu gardes ton coin d'ombre et ta bonne humeur. La marche s'ennuie la première et rétrécit.", fail: "La chaleur te change en crêpe philosophe. Une voisine t'évente avec un plan, et vous passez par le côté." },
              ] },
            { type: "gardien", title: "La Tortue-Cadran",
              text: "Une tortue immense porte un cadran sur son dos. Elle n'ose plus avancer : « Si je bouge, l'après-midi commence, et je n'ai pas fini le matin. »",
              choices: [
                { label: "L'aider à choisir ce qui peut attendre", stat: "lien", dc: 12, win: "Vous faites la liste à deux. Presque tout peut attendre. La tortue fait un pas, et l'ombre aussi.", fail: "Sa liste contient huit cents articles. Au troisième, elle s'endort de biais, et l'ombre glisse toute seule." },
                { label: "La porter jusqu'à l'ombre", stat: "force", dc: 11, win: "Elle pèse comme un buffet, mais tu y arrives. Au frais, elle ferme les yeux et laisse le soleil filer.", fail: "Tu la soulèves d'un doigt d'épaisseur. Flattée de l'effort, elle fait elle-même le reste du trajet." },
                { label: "Admirer le matin avec elle", stat: "calme", dc: 10, win: "Vous regardez la lumière sur les dalles, sans hâte. « Là, je l'ai bien vu », dit-elle. Midi passe enfin.", fail: "Un moustique gâche la contemplation. La tortue en rit si fort que son cadran avance d'un coup." },
              ] },
          ]
        },
        {
          id: 2, name: "Verrière des Équilibres",
          intro: "Sous les coupoles, les jardins suspendus penchent tous du même côté. La Brume y est plus épaisse.",
          boss: "La Biche aux Balances",
          nodes: [
            { type: "recit", title: "Ce que porte la Brume",
              text: "Entre les fougères, la Brume te frôle. Tu y entends des bribes : une lettre à répondre, un toit à réparer. Elle garde les soucis que les gens lui ont confiés.",
              choices: [
                { label: "Écrire cela dans le carnet", win: "Ta main tremble un peu. La Brume n'a rien volé à personne : elle a tout porté, et elle n'en peut plus." },
              ] },
            { type: "epreuve", title: "Le bassin qui penche",
              text: "Un jardin suspendu verse son eau sur les passants. Il faut rétablir l'équilibre avant que les poissons ne déménagent.",
              choices: [
                { label: "Retenir la chaîne du contrepoids", stat: "force", dc: 11, win: "Tu tiens ferme le temps que le bassin se redresse. Un poisson te salue d'une nageoire.", fail: "La chaîne t'emmène faire un tour en hauteur. La vue est superbe, l'atterrissage a lieu dans la fougère." },
                { label: "Grimper déplacer les pots", stat: "vigueur", dc: 12, win: "De liane en liane, tu portes les géraniums à bâbord. Tout se remet d'aplomb.", fail: "Un géranium te reste sur la tête. Avec cette coiffe rouge, tu fais contrepoids sans le vouloir." },
              ] },
            { type: "rencontre", title: "Le jardinier endormi",
              text: "Un jardinier dort debout, l'arrosoir à la main. Il parle en rêvant : « Pas tout porter… pas tout porter… »",
              choices: [
                { label: "Lui prendre doucement l'arrosoir", stat: "calme", dc: 11, win: "Il soupire, s'allonge dans la mousse et dort pour de bon. Les fleurs boiront demain.", fail: "L'arrosoir t'échappe et arrose son oreille. Il se réveille, te remercie pour la toilette et se recouche." },
                { label: "Comprendre ce qu'il rêve", stat: "esprit", dc: 12, win: "Il rêve de la Biche, qui veut tout peser à parts égales. Tu sais maintenant quoi lui dire.", fail: "Tu conclus qu'il rêve de brouettes. C'est faux, mais ton croquis de brouette est très réussi." },
              ] },
            { type: "tresor", title: "Le tiroir des graines",
              text: "Un meuble à cent tiroirs occupe le fond de la serre. Un seul porte une étiquette avec un point d'exclamation.",
              choices: [
                { label: "Tirer le tiroir étiqueté", win: "Au milieu des graines de courge repose un objet que quelqu'un avait mis de côté pour les jours spéciaux." },
              ] },
            { type: "epreuve", title: "Les miroirs embués",
              text: "Des miroirs renvoient la lumière vers les plantes. Embués de Brume, ils éclairent surtout le plafond.",
              choices: [
                { label: "Retrouver le bon angle", stat: "esprit", dc: 12, win: "Un miroir, puis l'autre : le rayon fait le tour de la serre et réveille les fraisiers.", fail: "Le rayon finit sur le nez du jardinier. Il éternue, et l'éternuement désembue la moitié des vitres." },
                { label: "Les essuyer l'un après l'autre", stat: "vitalite", dc: 13, win: "Ton bras chauffe, ton courage tient. Les miroirs brillent comme des assiettes neuves.", fail: "Tu essuies le même miroir trois fois. Ton reflet finit par te faire signe d'aller au suivant." },
              ] },
            { type: "gardien", title: "La Biche aux Balances",
              text: "Ses bois portent des plateaux chargés de cailloux. Elle en ajoute d'un côté, puis de l'autre, sans jamais trouver le milieu. Ses jambes tremblent.",
              choices: [
                { label: "Vider les deux plateaux", stat: "esprit", dc: 13, win: "Rien d'un côté, rien de l'autre : c'est l'équilibre parfait. La biche en reste bouche bée, puis se couche.", fail: "Tu calcules le poids de chaque caillou. Au douzième, la biche s'assoupit sur tes notes, ce qui règle presque tout." },
                { label: "Proposer de tenir un plateau", stat: "lien", dc: 12, win: "Elle hésite, puis te confie le gauche. À deux, ça pèse moitié moins. Elle pleure un peu, de soulagement.", fail: "Tu reçois le plateau sur l'orteil. Ton « aïe » chantant la fait rire, et elle pose l'autre." },
                { label: "Rester près d'elle toute la veille", stat: "vitalite", dc: 14, win: "Tu tiens compagnie aux cailloux jusqu'à l'aube. Elle comprend que rien ne s'écroule quand elle cligne des yeux.", fail: "Tu t'endors avant elle. La voyant veiller sur toi, la biche trouve enfin une bonne raison de s'allonger." },
              ] },
          ]
        },
        {
          id: 3, name: "Promontoire des Méridiens",
          intro: "Au-dessus des nuages, de longs fils dorés relient les heures du monde. Le vent les emmêle.",
          boss: "La Baleine des Méridiens",
          nodes: [
            { type: "recit", title: "La confidence de Tic",
              text: "Tic ne compte plus. « C'est moi qui ai dit à tout le monde de lui donner ses soucis. Elle disait oui à chaque fois. Je croyais qu'elle aimait ça. »",
              choices: [
                { label: "Garder Tic contre toi", win: "« On va réparer ça ensemble », dis-tu. Le sablier renifle un grain et recommence à compter, depuis un." },
              ] },
            { type: "epreuve", title: "Le pont de fils",
              text: "Pour atteindre le bout du promontoire, il faut marcher sur les méridiens. Ils vibrent comme des cordes.",
              choices: [
                { label: "Avancer au rythme du vent", stat: "calme", dc: 13, win: "Tu attends chaque accalmie, puis tu poses le pied. La traversée devient presque une promenade.", fail: "Une rafale joue un accord et tu restes à califourchon sur un fil. Une mouette te raccompagne." },
                { label: "Traverser d'un élan", stat: "vigueur", dc: 14, win: "Tes pas sont si légers que les fils n'ont pas le temps de protester.", fail: "À mi-chemin, le fil fait « boïng » et te renvoie au départ. La deuxième fois, il se laisse faire." },
              ] },
            { type: "rencontre", title: "Le facteur des hauteurs",
              text: "Un facteur en cerf-volant rapporte des sacs de courrier. « Des mercis pour la Brume. Jamais réussi à les livrer, elle ne s'arrête pas. »",
              choices: [
                { label: "Te charger de livrer les mercis", stat: "lien", dc: 14, win: "Il te confie le plus petit sac, le plus lourd de tendresse. Tu le serres contre toi.", fail: "Tu promets avec tant d'ardeur que le vent ouvre le sac. Vous ramassez les mercis en les lisant tout haut." },
                { label: "Retenir son cerf-volant", stat: "force", dc: 13, win: "Il peut enfin trier son courrier et te glisse la lettre d'Oudine pour la Brume.", fail: "Le cerf-volant t'emporte avec le facteur. Vous triez le courrier à deux, les pieds dans le vide." },
              ] },
            { type: "camp", title: "La hutte du vent",
              text: "Une cabane ronde tient au bord du vide, avec une couverture et une bouilloire. Dehors, les fils fredonnent.",
              choices: [
                { label: "Dormir au chant des fils", win: "Tu rêves d'une grande forme grise qui demande l'heure. Au réveil, Tic la lui donne tout bas." },
              ] },
            { type: "epreuve", title: "Le nœud des fuseaux",
              text: "Les fils ont formé un nœud gros comme une maison. Il est à la fois hier soir et demain matin à l'intérieur.",
              choices: [
                { label: "Chercher le fil qui commande", stat: "esprit", dc: 14, win: "Un fil plus pâle mène tous les autres. Tu le tires et le nœud se défait comme une natte.", fail: "Tu tires le mauvais fil. Partout, c'est jeudi. Personne ne s'en plaint, et tu réessaies vendredi." },
                { label: "Écarter les boucles à bras-le-corps", stat: "force", dc: 15, win: "Boucle après boucle, le nœud desserre sa prise. Un matin tout frais s'en échappe.", fail: "Te voilà dans le nœud, à prendre le déjeuner d'hier. Le facteur te repêche avec sa sacoche." },
              ] },
            { type: "gardien", title: "La Baleine des Méridiens",
              text: "Une baleine de vent flotte, empêtrée dans les fils. Elle chante pour réveiller chaque pays à son heure, tous les jours, depuis toujours. Sa voix s'éraille.",
              choices: [
                { label: "Grimper la démêler", stat: "vigueur", dc: 15, win: "Du museau à la queue, tu décroches les fils. Elle s'étire de tout son long et le ciel paraît plus grand.", fail: "Tu te prends dans les mêmes fils. Côte à côte dans les fils, vous faites connaissance, puis elle vous dégage d'un coup de queue." },
                { label: "Chanter à sa place, tout doucement", stat: "calme", dc: 14, win: "Ta voix n'a rien d'une voix de baleine, mais le monde se réveille quand même. Elle écoute, émerveillée, et se tait.", fail: "Ta note réveille un pays à minuit. La baleine pouffe, corrige la mélodie et accepte de te l'apprendre." },
                { label: "Lui lire les mercis du courrier", stat: "lien", dc: 13, win: "Elle entend que les pays savent aussi se lever sans elle, et qu'ils l'aiment. Elle ferme un œil immense.", fail: "Tu lis par mégarde une facture de boulangerie. La baleine veut savoir la suite, et s'endort au milieu des petits pains." },
              ] },
          ]
        },
        {
          id: 4, name: "Citadelle du Temps Clair",
          intro: "Au bout du chemin, un phare de cristal brille jour et nuit. Sous lui, la Brume tourne sans trouver le sommeil.",
          boss: "La Veilleuse",
          nodes: [
            { type: "recit", title: "Les portes de lumière",
              text: "Tout est blanc et net dans la Citadelle. Aucune ombre, aucun recoin. « Comment veux-tu fermer l'œil là-dedans ? » murmure Oudine, qui n'a rien manqué de ton voyage depuis en bas.",
              choices: [
                { label: "Franchir le seuil", win: "Tu entres avec le sac de mercis, le crayon et Tic. La Brume te reconnaît et s'écarte à peine." },
              ] },
            { type: "epreuve", title: "Les volets géants",
              text: "De hauts volets pourraient faire un peu de nuit. La rouille les tient ouverts depuis des années.",
              choices: [
                { label: "Tirer les volets", stat: "force", dc: 14, win: "Les gonds crient, puis cèdent. Une première ombre s'installe, et la Brume s'y glisse.", fail: "Un volet se détache et tu le tiens comme un grand parapluie. À défaut de nuit, voilà un coin d'ombre." },
                { label: "Monter les décrocher par le haut", stat: "vigueur", dc: 15, win: "Trois cents marches plus loin, le loquet saute et les volets se ferment tout seuls.", fail: "À la marche deux cent, tu découvres qu'il y avait un monte-charge. Il accepte de te finir le trajet." },
              ] },
            { type: "rencontre", title: "La Brume parle",
              text: "Pour la première fois, elle prend une voix. « Si je me pose, qui gardera tout ça ? » Autour d'elle flottent des milliers de petits soucis.",
              choices: [
                { label: "Offrir de les rendre, un à un", stat: "lien", dc: 14, win: "« Les gens peuvent reprendre chacun le leur. Un seul, c'est léger. » La Brume te regarde longtemps, puis hoche la tête.", fail: "Tu t'emmêles et rends à Tic le souci d'un boulanger. La Brume rit pour la première fois depuis des mois." },
                { label: "Rester en silence à ses côtés", stat: "calme", dc: 15, win: "Aucun conseil, aucune question. Peu à peu, elle s'alourdit contre ton épaule, confiante.", fail: "Ton ventre gargouille au milieu du silence. Elle s'inquiète, tu la rassures, et vous recommencez." },
              ] },
            { type: "camp", title: "La dernière veillée",
              text: "Oudine, le facteur, le jardinier : les gens montent un à un avec des coussins. Chacun vient reprendre son souci.",
              choices: [
                { label: "Distribuer les soucis", win: "Personne ne grogne. Oudine dit que le sien avait rapetissé. La Brume devient fine comme un drap." },
              ] },
            { type: "epreuve", title: "Le souci sans propriétaire",
              text: "Il en reste un, énorme et poilu, que personne ne réclame. Il grogne dès qu'on approche.",
              choices: [
                { label: "L'examiner de près", stat: "esprit", dc: 15, win: "Ce sont cent miettes collées : « et si » et « peut-être ». Démêlées, elles tiennent dans un dé à coudre.", fail: "Tu l'étudies si longtemps qu'il t'en pousse un petit. Oudine le chasse avec sa canne et vous reprenez." },
                { label: "Lui cuisiner une soupe", stat: "vitalite", dc: 16, win: "Au troisième bol, le souci ronronne et rétrécit. Il se couche sous le banc.", fail: "La soupe colle au fond. Le souci, vexé, goûte quand même, fait la grimace et oublie de grogner." },
              ] },
            { type: "gardien", title: "La Veilleuse",
              text: "La lampe du phare a un visage fatigué. « Le monde a besoin de clarté. Je n'ai jamais éteint. » Sous elle, la Brume attend, les yeux mi-clos.",
              choices: [
                { label: "Compter avec elle jusqu'à la pénombre", stat: "calme", dc: 17, win: "Dix, neuf, huit… Tic ne saute aucun chiffre. À un, la lampe n'est plus qu'une braise, et la nuit arrive.", fail: "Tic perd le fil à sept. La Veilleuse reprend le compte à sa place et s'endort toute seule à trois." },
                { label: "Lui promettre de prendre le relais", stat: "lien", dc: 16, win: "Chacun gardera une petite chandelle, un soir à la fois. Elle vérifie la liste, sourit et baisse sa flamme.", fail: "Tu inscris Oudine deux fois et un chat une fois. La Veilleuse corrige la liste, rassurée de vous voir essayer." },
                { label: "Tourner la grande molette", stat: "force", dc: 15, win: "La molette résiste, puis obéit. La lumière devient douce comme une fin de jour, et la lampe soupire : « Enfin. »", fail: "La molette te fait tourner avec elle comme un manège. La Veilleuse, amusée, baisse elle-même la flamme." },
              ] },
          ]
        },
      ],
      end: "La Citadelle baisse enfin sa lampe. La Brume s'y roule en boule et s'endort en ronflant tout doux. Au matin, Tic compte les heures sans se tromper, et Oudine écrit la dernière page avec toi."
    },
    tower: {
      title: "La Tour qui bâillait",
      intro: "La grande tour bâille si fort que ses bannières s'envolent. Une Brume coule de ses fenêtres. Brida la forgeronne cherche quelqu'un pour monter voir, et le petit héraut Pépin a déjà annoncé ton nom.",
      regions: [
        {
          id: 0, name: "Pré des Écuyers",
          intro: "Au pied des vieilles pierres, les apprentis dorment sur leurs boucliers. L'herbe sent bon et personne ne s'entraîne.",
          boss: "Maître Sac-de-Paille",
          nodes: [
            { type: "recit", title: "Un héraut très sonore",
              text: "« OYEZ ! » Pépin souffle dans une trompe plus grande que lui. Trois écuyers ronflent sans bouger d'un cil. « Depuis la Brume, plus moyen de réveiller quelqu'un », boude-t-il.",
              choices: [
                { label: "Prendre Pépin comme guide", win: "Il accepte à condition d'annoncer chacun de tes pas. Tu négocies : un pas sur dix." },
              ] },
            { type: "epreuve", title: "La herse endormie",
              text: "La grille du pré s'est affaissée en travers du chemin. Elle soupire comme un vieux chien.",
              choices: [
                { label: "Soulever la grille", stat: "force", dc: 9, win: "Tu la montes assez haut pour que Pépin passe, puis sa trompe, puis toi.", fail: "La grille remonte de trois doigts et redescend avec un « merci pour le massage ». Brida apporte une cale." },
                { label: "Grimper par-dessus", stat: "vigueur", dc: 10, win: "Barreau après barreau, te voilà de l'autre côté, les joues roses et le sourire large.", fail: "Ta ceinture reste accrochée à la pointe. Tu te balances un moment pendant que Pépin sonne l'alerte." },
              ] },
            { type: "rencontre", title: "Brida à l'enclume",
              text: "La forgeronne parle à ses marteaux. « Ils sont mous, ces jours-ci. Et moi aussi. La reine là-haut ne dort plus, à ce qu'on raconte, et la Brume descend de chez elle. »",
              choices: [
                { label: "Demander ce qu'elle sait de la reine", stat: "lien", dc: 9, win: "Brida a forgé sa couronne. « Trop lourde, je lui ai dit. Elle voulait la garder jour et nuit. » Tu retiens ça.", fail: "Tu demandes l'âge de la reine. Le marteau le plus proche se sent visé, et la conversation dévie une heure." },
                { label: "Actionner le soufflet pour elle", stat: "force", dc: 10, win: "Le feu reprend, les marteaux se réveillent et Brida te forge une petite boucle porte-bonheur.", fail: "Tu souffles si fort que toute la suie s'envole. Brida a désormais une moustache, et elle la trouve seyante." },
              ] },
            { type: "tresor", title: "Le coffre des apprentis",
              text: "Sous un tas de boucliers, un coffre cabossé attend. Une étiquette dit : « Objets perdus, ou trouvés, on ne sait plus. »",
              choices: [
                { label: "Fouiller le coffre", win: "Entre deux chaussettes dépareillées, tu déniches un objet qui mérite mieux." },
              ] },
            { type: "epreuve", title: "La cible vagabonde",
              text: "Une cible sur roulettes dévale le pré, emportant la clé de la tour accrochée à son centre.",
              choices: [
                { label: "Courir derrière à toutes jambes", stat: "vigueur", dc: 10, win: "Tu la dépasses, tu te retournes et tu l'accueilles à bras ouverts. La clé est à toi.", fail: "La cible t'attend poliment au bas de la pente. Toi, tu arrives en roulant." },
                { label: "Deviner où la pente l'amène", stat: "esprit", dc: 11, win: "Tu coupes par la mare, tu attends près du puits. La cible vient mourir à tes pieds.", fail: "Ton calcul était juste, mais pour une autre colline. Pépin te rapporte la clé, l'air modeste, ce qui est nouveau." },
              ] },
            { type: "gardien", title: "Maître Sac-de-Paille",
              text: "Le mannequin d'entraînement s'est mis debout. Il n'a pas eu un jour de congé en vingt ans de coups. « Un duel, dit-il. C'est tout ce que je sais faire. »",
              choices: [
                { label: "Lui proposer de parler à la place", stat: "lien", dc: 10, win: "Il n'a jamais eu de conversation. Au bout d'une heure, il veut apprendre le jardinage.", fail: "Tu lui demandes s'il a de la famille. Le balai là-bas, répond-il, et la brouille dure depuis des années." },
                { label: "Le prendre à bras-le-corps et l'asseoir", stat: "force", dc: 11, win: "Assis pour la première fois, le mannequin découvre que c'est très agréable. Il y reste.", fail: "Vous valsez à travers le pré. Il perd de la paille, toi ton souffle, et vous vous asseyez en même temps." },
                { label: "Tenir bon jusqu'à ce qu'il se lasse", stat: "vitalite", dc: 9, win: "Tu pares, tu reparais, sans te presser. À la tombée du jour, il bâille et réclame une couverture.", fail: "Tu grignotes une pomme entre deux assauts. Il en veut une, s'aperçoit qu'il n'a pas de bouche, et réfléchit longtemps." },
              ] },
          ]
        },
        {
          id: 1, name: "Gué des Bannières",
          intro: "La rivière file sous les fanions. De l'autre côté, la route monte vers les remparts.",
          boss: "Barnabé le Passeur",
          nodes: [
            { type: "recit", title: "Le pont replié",
              text: "Le pont s'est replié comme une chaise de jardin. Sur la berge, une grenouille en bonnet tricote et fait semblant de ne pas te voir.",
              choices: [
                { label: "Saluer la grenouille", win: "« Barnabé, passeur. En grève de fatigue. » Il te tend pourtant un coussin pour attendre." },
              ] },
            { type: "epreuve", title: "Le gué aux pierres rondes",
              text: "Des galets lisses dépassent de l'eau. Certains sont des tortues et changent d'avis.",
              choices: [
                { label: "Repérer les vraies pierres", stat: "esprit", dc: 10, win: "Les vraies ont de la mousse, les tortues des narines. Ta traversée est impeccable.", fail: "Une tortue t'emmène trois mètres en aval. Elle s'excuse : c'était sur son chemin." },
                { label: "Attendre que les tortues s'endorment", stat: "calme", dc: 11, win: "Le courant chante, les tortues ferment l'œil et le chemin devient sûr.", fail: "Tu t'assoupis avant elles. Pépin te réveille à la trompe et les tortues s'enfuient, vexées." },
              ] },
            { type: "rencontre", title: "La lavandière des fanions",
              text: "Une femme frotte des bannières délavées. « La Brume les rend grises. La mienne portait un soleil. Je n'arrive plus à me souvenir de sa couleur. »",
              choices: [
                { label: "L'inviter à parler de ce soleil", stat: "lien", dc: 10, win: "En le décrivant, elle le retrouve : jaune de beurre, avec un sourire de travers. Elle se remet à chanter.", fail: "Tu proposes le vert. Elle te regarde longuement, puis peint un soleil vert sur ta manche, pour voir." },
                { label: "Courir étendre le linge au vent", stat: "vigueur", dc: 11, win: "Les fanions claquent sur la colline et la Brume s'en détache en flocons.", fail: "Une bannière t'enveloppe et tu galopes à l'aveugle. La lavandière applaudit ce nouveau style." },
              ] },
            { type: "camp", title: "Le feu du passeur",
              text: "Barnabé fait griller des châtaignes et tricote une écharpe longue comme la rivière. Il y a de la place sur la souche.",
              choices: [
                { label: "T'asseoir avec Barnabé", win: "Il confie qu'il fait passer les gens depuis quarante printemps sans que personne lui demande comment il va." },
              ] },
            { type: "epreuve", title: "La crue bavarde",
              text: "L'eau monte en racontant des potins. Les caisses de Brida, restées sur la berge, commencent à flotter.",
              choices: [
                { label: "Hisser les caisses au sec", stat: "force", dc: 11, win: "Une, deux, cinq caisses à l'abri. La rivière, à court d'audience, redescend.", fail: "La dernière caisse est pleine d'enclumes. Elle reste où elle est, et la rivière en fait le tour avec respect." },
                { label: "Faire la chaîne sans t'arrêter", stat: "vitalite", dc: 12, win: "Tu passes les caisses à Barnabé jusqu'à la dernière, les bras cuits et le cœur content.", fail: "À mi-chemin vous faites une pause châtaignes. La rivière, curieuse, en oublie de monter." },
              ] },
            { type: "gardien", title: "Barnabé le Passeur",
              text: "Enflé par la Brume, Barnabé devient gros comme une grange et s'assied au milieu du gué. « Plus personne ne passe. Plus personne. Je ferme. »",
              choices: [
                { label: "Laisser passer sa mauvaise humeur", stat: "calme", dc: 12, win: "Tu attends sur la berge sans un mot. Il dégonfle peu à peu et finit par te faire de la place.", fail: "Il boude plus longtemps que tu ne patientes. Tu éternues, il rit malgré lui, et perd la moitié de sa taille." },
                { label: "Lui demander comment il va, pour de vrai", stat: "lien", dc: 11, win: "Il ouvre la bouche, hésite, puis raconte tout. Chaque phrase le rapetisse d'un pouce.", fail: "Il répond « ça va » et grossit encore. Tu reposes la question, et cette fois il y a une réponse." },
                { label: "Inventer un tour de rôle au bac", stat: "esprit", dc: 10, win: "Ta grille de tours est claire : la lavandière, le meunier, Pépin le jeudi. Barnabé lit et soupire d'aise.", fail: "Tu as mis Pépin tous les jours. Barnabé, horrifié pour les oreilles des voyageurs, corrige lui-même." },
              ] },
          ]
        },
        {
          id: 2, name: "Courtine des Veilleurs",
          intro: "Sur les remparts, les braseros fument. Les sentinelles veillent les yeux ouverts, immobiles, depuis des nuits.",
          boss: "Mère Suie",
          nodes: [
            { type: "recit", title: "Ceux qui ne clignent plus",
              text: "« La reine a ordonné : personne ne dort tant qu'elle veille », chuchote une sentinelle, Gaudry, sans remuer les lèvres. Brida serre les poings. « Ça, je vais lui en parler. »",
              choices: [
                { label: "Promettre à Gaudry de monter", win: "Il te tend son mot de passe : « Édredon ». Il rougit un peu en le disant." },
              ] },
            { type: "epreuve", title: "Le chemin de ronde",
              text: "La Brume noie les créneaux. On ne voit ni ses pieds, ni le bord.",
              choices: [
                { label: "Avancer pas à pas en soufflant", stat: "calme", dc: 11, win: "Une main sur la pierre, un souffle par créneau. Tu arrives à la porte sans un faux pas.", fail: "Tu comptes les créneaux, puis tu te perds à trente. Une chouette te souffle : « trente et un »." },
                { label: "Te guider aux braseros", stat: "esprit", dc: 12, win: "Trois lueurs alignées : voilà la porte. Ton raisonnement épate même Pépin.", fail: "Tu suis une lueur qui se déplace. C'était la pipe du cuisinier, qui t'offre un bol." },
              ] },
            { type: "rencontre", title: "Gaudry vacille",
              text: "La sentinelle tient debout par habitude. Sa lance penche. Il jure qu'il n'a pas sommeil, au milieu d'un bâillement.",
              choices: [
                { label: "Lui dire qu'il a le droit de dormir", stat: "lien", dc: 11, win: "Il n'attendait qu'une voix pour le dire. Il s'endort contre ton épaule avec un sourire.", fail: "Il répond que le règlement, article huit, l'interdit. Vous le relisez ensemble, et l'article huit parle de poireaux." },
                { label: "Prendre son tour de garde", stat: "vitalite", dc: 12, win: "Tu tiens la lance toute la nuit. Elle pèse, mais l'aube est belle et Gaudry ronfle.", fail: "Au petit matin, tu gardes surtout les braises et un reste de tarte. Personne n'a attaqué la tarte." },
              ] },
            { type: "tresor", title: "La niche derrière la bannière",
              text: "Un courant d'air soulève une tapisserie. Derrière, quelqu'un a caché ses trésors d'enfance.",
              choices: [
                { label: "Écarter la tapisserie", win: "Des billes, un dessin de couronne, et un objet que la cachette semblait garder pour toi." },
              ] },
            { type: "epreuve", title: "Les braseros qui s'étouffent",
              text: "Sans feu, les veilleurs auront froid pendant leur première vraie nuit. La Brume a mouillé les bûches.",
              choices: [
                { label: "Aller chercher du bois sec en bas", stat: "vigueur", dc: 12, win: "Huit allers-retours dans l'escalier. Les flammes repartent et les dormeurs remontent leur cape.", fail: "Au dernier voyage, tu rates une marche et les bûches descendent sans toi. Le cuisinier les rattrape dans son tablier." },
                { label: "Cuire un ragoût sur la dernière braise", stat: "vitalite", dc: 13, win: "L'odeur réchauffe tout le rempart mieux qu'une forêt entière.", fail: "Le ragoût est surtout de l'eau et une carotte héroïque. Les sentinelles déclarent que c'est la meilleure de leur vie." },
              ] },
            { type: "gardien", title: "Mère Suie",
              text: "Une chouette couverte de cendre surveille tout le rempart. « Si je ferme un œil, un malheur arrive. Je ne sais plus lequel. Un grand. »",
              choices: [
                { label: "Chercher ce fameux malheur", stat: "esprit", dc: 13, win: "Vous remontez ses souvenirs : un jour, une soupe a débordé. Elle en rit, et ses paupières tombent.", fail: "Ton enquête aboutit à un parapluie oublié. Mère Suie s'en inquiète un moment, puis bâille d'ennui." },
                { label: "Fermer les yeux à côté d'elle", stat: "calme", dc: 12, win: "Rien n'arrive. Elle vérifie, attend encore, et tente un œil, puis l'autre.", fail: "Une bûche claque et vous sursautez comme deux crêpes. Puis vous riez, et vous réessayez." },
                { label: "Monter un tour de veille avec les gens", stat: "lien", dc: 14, win: "Gaudry, Brida et Pépin lèvent la main. La chouette compte les volontaires et plie ses ailes.", fail: "Pépin s'engage pour crier chaque quart d'heure. La chouette préfère dormir avant que ça commence." },
              ] },
          ]
        },
        {
          id: 3, name: "Crête des Hauts Vents",
          intro: "Les pics bleus percent les nuages. Un vent brutal secoue la crête, avec un drôle de bruit, comme un éternuement.",
          boss: "Ouragelin le Griffon",
          nodes: [
            { type: "recit", title: "La lettre de la reine",
              text: "Brida déplie un billet jauni. « Je garderai tout le royaume moi-même, pour que personne n'ait peur. » La reine Aubeline l'a signé à huit ans, avec un pâté d'encre.",
              choices: [
                { label: "Ranger le billet près du cœur", win: "Pépin se tait tout un quart d'heure. C'est la première fois." },
              ] },
            { type: "epreuve", title: "La corniche aux rafales",
              text: "Le sentier se réduit à une planche de pierre. Le vent pousse comme une foule pressée.",
              choices: [
                { label: "Foncer entre deux rafales", stat: "vigueur", dc: 13, win: "Tu comptes, tu bondis, tu arrives. Le vent souffle dans le vide, très contrarié.", fail: "La rafale te cueille et te dépose dans un nid vide, douillet. Tu repars avec une plume au chapeau." },
                { label: "Tendre une corde et tirer", stat: "force", dc: 14, win: "La corde tient, les autres passent, et Pépin traverse en jurant qu'il n'a pas eu peur.", fail: "Tu attaches la corde à un rocher qui roule. Vous le suivez jusqu'au bon endroit par pur hasard." },
              ] },
            { type: "rencontre", title: "L'ermite aux pantoufles",
              text: "Un vieux sonneur de cloches vit là. « J'ai sonné le réveil de la reine pendant des années. Jamais son coucher. Personne n'a fondu de cloche pour ça. »",
              choices: [
                { label: "Imaginer une cloche du soir", stat: "esprit", dc: 14, win: "Avec une marmite et une cuillère de bois, vous obtenez un son rond et tendre. Il en a les larmes aux yeux.", fail: "Ton prototype fait « blong ». L'ermite assure que les reines adorent ça, et le garde quand même." },
                { label: "L'écouter jusqu'au bout", stat: "calme", dc: 13, win: "Quand il se tait, il a l'air plus léger. Il te confie sa petite clochette.", fail: "Son récit a onze chapitres. Au septième, tu dors les yeux ouverts, avec le talent d'une sentinelle." },
              ] },
            { type: "camp", title: "La grotte tiède",
              text: "Une source fume au fond d'une grotte. Les pieds dans l'eau, on entend le vent sans le sentir.",
              choices: [
                { label: "Tremper les pieds", win: "Brida chante faux, Pépin chante fort. La Brume, à l'entrée, se balance en mesure." },
              ] },
            { type: "epreuve", title: "L'éboulis",
              text: "Des blocs bouchent le passage. En dessous, une famille de marmottes attend qu'on lui ouvre.",
              choices: [
                { label: "Déplacer le plus gros bloc", stat: "force", dc: 14, win: "Il bascule avec un grondement. Six marmottes sortent en file, très dignes.", fail: "Le bloc ne bouge pas. Les marmottes, qui avaient une porte de derrière, viennent t'encourager." },
                { label: "Déblayer pierre après pierre", stat: "vitalite", dc: 15, win: "Des heures de petits cailloux, une collation, encore des cailloux. Le passage s'ouvre.", fail: "La nuit tombe au milieu du travail. Les marmottes prennent la relève, avec une efficacité vexante." },
              ] },
            { type: "gardien", title: "Ouragelin le Griffon",
              text: "Le griffon qui porte les messages de la reine a attrapé un rhume. Chaque éternuement déclenche une tempête. Il n'a pas osé s'arrêter : « Elle compte sur moi. »",
              choices: [
                { label: "Porter son dernier message", stat: "vigueur", dc: 15, win: "Tu dévales la pente et tu remontes avant son prochain « atchoum ». Rassuré, il se roule en boule.", fail: "Tu reviens sans la réponse, mais avec un fromage. Le griffon juge l'échange acceptable." },
                { label: "Lui préparer un grand bouillon", stat: "vitalite", dc: 14, win: "Une marmite entière, mijotée sans compter les heures. Le griffon boit, soupire et s'assoupit.", fail: "Il éternue dans la marmite. Tu recommences, stoïque, avec un couvercle cette fois." },
                { label: "Lui dire que d'autres peuvent porter", stat: "lien", dc: 13, win: "Les marmottes proposent de faire la poste. Il hésite, confie sa sacoche et ferme les yeux.", fail: "Il demande qui sait voler. Silence. Les marmottes promettent de marcher très vite, et il éclate de rire." },
              ] },
          ]
        },
        {
          id: 4, name: "Belvédère de la Couronne d'Or",
          intro: "Au sommet, au-dessus d'une mer de brume, une reine veille à sa fenêtre. Sa couronne brille plus que le soleil.",
          boss: "La Reine Aubeline",
          nodes: [
            { type: "recit", title: "La dernière volée de marches",
              text: "Gaudry, Barnabé, l'ermite : ils ont monté derrière toi avec des coussins. « On ne venait jamais jusqu'ici, dit Brida. On la croyait très bien là-haut. »",
              choices: [
                { label: "Frapper à la porte", win: "Une petite voix demande qui est là. Pépin, pour une fois, te laisse répondre." },
              ] },
            { type: "epreuve", title: "La porte aux sept verrous",
              text: "Pour n'être jamais surprise, la reine a posé sept verrous. Ils sont tous rouillés de fatigue.",
              choices: [
                { label: "Comprendre leur ordre", stat: "esprit", dc: 14, win: "Le quatrième commande les autres. Tu commences par lui et la porte s'ouvre en chantant.", fail: "Tu ouvres six verrous et en refermes cinq. Une voix derrière la porte te conseille le quatrième." },
                { label: "Faire jouer les verrous rouillés", stat: "force", dc: 15, win: "Sept grincements, sept victoires. La porte cède avec un long soupir.", fail: "La poignée te reste dans la main. La reine, gênée pour toi, ouvre de l'intérieur." },
              ] },
            { type: "rencontre", title: "La reine à la fenêtre",
              text: "Aubeline a les yeux rouges. « Si je retire cette couronne, qui veillera ? Si quelqu'un a peur en bas, ce sera ma faute. »",
              choices: [
                { label: "Lui montrer qui a monté les marches", stat: "lien", dc: 14, win: "Elle reconnaît chaque visage. Gaudry lui fait un signe ; elle le lui rend, la lèvre tremblante.", fail: "Pépin crie les noms de tout le monde d'un coup. La reine se bouche les oreilles, puis demande à les réentendre un par un." },
                { label: "Regarder la brume avec elle", stat: "calme", dc: 15, win: "La mer grise monte et descend, comme une poitrine endormie. Elle cale son souffle dessus.", fail: "La contemplation dure jusqu'à ce que sa couronne glisse sur son nez. Vous en riez toutes les deux minutes." },
              ] },
            { type: "camp", title: "Le dîner sur le balcon",
              text: "Chacun sort ce qu'il a : châtaignes, ragoût, fromage de griffon. La reine n'avait pas mangé assise depuis longtemps.",
              choices: [
                { label: "Passer le plat à la reine", win: "Elle pose la couronne pour mieux mâcher. Personne ne dit rien, par délicatesse." },
              ] },
            { type: "epreuve", title: "La couronne qui rappelle",
              text: "Posée sur la table, la couronne sonne et clignote pour qu'on la reprenne. La reine tend déjà la main.",
              choices: [
                { label: "L'emporter au fond du jardin", stat: "vigueur", dc: 15, win: "Tu files avec le vacarme sous le bras. Au loin, faute de public, la couronne se calme.", fail: "La couronne se met sur ta tête. Te voilà monarque trois minutes, le temps de décréter la sieste." },
                { label: "La tenir toute la nuit", stat: "vitalite", dc: 16, win: "Elle pèse, elle sonne, tu ne lâches pas. Vers l'aube, elle s'éteint d'épuisement.", fail: "Au milieu de la nuit, Brida prend la relève, puis Gaudry. La couronne, passée de main en main, n'y comprend rien." },
              ] },
            { type: "gardien", title: "La Reine Aubeline",
              text: "La Brume s'enroule autour d'elle, immense. « Une heure de sommeil, et tout s'écroulera », dit la reine, qui ne croit plus tout à fait ce qu'elle dit.",
              choices: [
                { label: "Partager la couronne en tours de garde", stat: "lien", dc: 17, win: "Barnabé prend lundi, la lavandière mardi. Aubeline écoute la semaine entière se remplir et pleure de soulagement.", fail: "Deux personnes réclament le samedi. La reine arbitre, s'aperçoit qu'on s'en sort sans elle, et rit." },
                { label: "Compter avec elle les toits paisibles", stat: "calme", dc: 16, win: "En bas, chaque fenêtre est sage. Au trentième toit, sa tête penche sur ton épaule.", fail: "Un toit a un chat qui miaule. Elle veut descendre le secourir ; le chat rentre seul, et elle se rassied." },
                { label: "Lui relire son billet d'enfant", stat: "esprit", dc: 15, win: "« Pour que personne n'ait peur. » Elle réfléchit. Toi aussi, tu comptes dans personne, dis-tu. Elle retire la couronne.", fail: "Tu lis le pâté d'encre comme un mot. Elle corrige, relit la phrase elle-même, et se tait longuement." },
              ] },
          ]
        },
      ],
      end: "La couronne dort sur un coussin, et la reine dans son lit. Chaque soir, quelqu'un d'autre veille une heure. La Brume ronfle au pied de l'escalier, et Pépin annonce la nuit à voix basse, pour la toute première fois."
    },
    trail: {
      title: "La Piste des Lanternes",
      intro: "Depuis des semaines, l'Étoile du Soir ne se lève plus. La Brume traîne le long de la piste. Mamie Chicorée attelle sa roulotte, la mule Biscotte refuse d'avancer, et il reste une place sur le banc.",
      regions: [
        {
          id: 0, name: "Plaine des Premiers Pas",
          intro: "Les herbes blondes ondulent jusqu'à l'horizon. La Brume y a couché de longues traînées grises.",
          boss: "Grosse-Houppe le Bison",
          nodes: [
            { type: "recit", title: "La roulotte aux casseroles",
              text: "Mamie Chicorée pend ses casseroles en comptant les bosses. « L'Étoile du Soir disait à tout le monde quand s'arrêter. Sans elle, on marche jusqu'à tomber. »",
              choices: [
                { label: "Monter sur le banc", win: "Elle te tend les rênes et un biscuit dur comme une tuile. Biscotte, elle, réfléchit encore." },
              ] },
            { type: "epreuve", title: "La mule plantée",
              text: "Biscotte s'est assise au milieu de la piste. Ses oreilles disent non, ses yeux disent peut-être.",
              choices: [
                { label: "La pousser par la croupe", stat: "force", dc: 9, win: "Un bon coup d'épaule et la mule se relève, surprise qu'on insiste autant.", fail: "Elle recule. La roulotte, Mamie et toi faites trois mètres dans le mauvais sens, avec beaucoup d'élan." },
                { label: "Lui parler à l'oreille", stat: "lien", dc: 10, win: "Tu lui racontes la route, les trèfles, la suite. Elle écoute jusqu'au bout et se met en marche.", fail: "Elle bâille au nez de ton discours. Puis elle repart, parce que c'était son idée." },
              ] },
            { type: "rencontre", title: "Firmin Quatre-Vents",
              text: "Un vieil éclaireur chante faux à côté d'un piquet. « La piste ? Je l'ai connue par cœur. La Brume me l'a embrouillée, et j'ose plus le dire à personne. »",
              choices: [
                { label: "Lui dire que ça arrive", stat: "lien", dc: 9, win: "Son chapeau se relève d'un cran. Il se joint à vous et retrouve un repère dès le premier virage.", fail: "Tu veux le consoler et lui offres un biscuit de Mamie. Il y laisse une dent en bois, puis rit de bon cœur." },
                { label: "Comparer sa carte au paysage", stat: "esprit", dc: 10, win: "La colline ronde, le saule fendu : la carte était juste, elle était à l'envers. Il pousse un cri de joie.", fail: "D'après ton étude, vous êtes au milieu d'un lac. Firmin vérifie ses bottes et propose de continuer quand même." },
              ] },
            { type: "camp", title: "Le premier bivouac",
              text: "Le feu crépite entre trois pierres. Biscotte monte la garde en dormant debout.",
              choices: [
                { label: "Réchauffer le café de chicorée", win: "Firmin raconte que l'Allumeur d'étoiles habite la Cime et n'a pas pris de congé depuis que sa barbe était noire." },
              ] },
            { type: "epreuve", title: "La rivière de poussière",
              text: "Un vent soulève la terre en un torrent sec. Les lanternes de la roulotte menacent de s'envoler.",
              choices: [
                { label: "Courir après les lanternes", stat: "vigueur", dc: 10, win: "Tu les rattrapes l'une après l'autre, comme des poules. Mamie compte : le compte est bon.", fail: "Tu rattrapes une lanterne, deux chapeaux et le slip de Firmin. La dernière lampe attendait sous la roulotte." },
                { label: "T'accroupir et laisser passer", stat: "calme", dc: 11, win: "Le dos au vent, le foulard sur le nez, tu attends. La poussière retombe et tout est là.", fail: "L'attente est longue. Tu émerges avec une dune sur chaque épaule, mais les lanternes vont bien." },
              ] },
            { type: "gardien", title: "Grosse-Houppe le Bison",
              text: "Le meneur du troupeau marche en dormant, les yeux clos, et ses bêtes le suivent en rond. « Pas le droit de m'arrêter, grommelle-t-il. Ils comptent sur ma houppe. »",
              choices: [
                { label: "Trotter devant lui et l'emmener", stat: "vigueur", dc: 10, win: "Il suit tes talons jusqu'à un creux d'herbe douce. Là, tu t'arrêtes, et tout le troupeau avec toi.", fail: "Le bison te dépasse. Te voilà au milieu du troupeau, à tourner avec les autres jusqu'au creux." },
                { label: "Fredonner une berceuse", stat: "calme", dc: 11, win: "Sa houppe s'affaisse au deuxième couplet. Cent bisons se couchent comme des collines.", fail: "Firmin reprend le refrain. Le bison ouvre un œil, indigné, puis vous demande de chanter plus loin et s'allonge." },
                { label: "Planter tes talons devant lui", stat: "force", dc: 9, win: "Front contre mains, tu freines. Il ralentit, ouvre les yeux et s'étonne : « Déjà le soir ? »", fail: "Tu laboures deux sillons avec tes bottes. Mamie y sèmera des haricots. Au bout, il s'arrête tout de même." },
              ] },
          ]
        },
        {
          id: 1, name: "Canyon des Roches Rouges",
          intro: "Les parois d'ocre renvoient chaque son trois fois. La nuit, quelque chose y jappe sans arrêt.",
          boss: "Sifflelune le Coyote",
          nodes: [
            { type: "recit", title: "L'écho qui ne dort pas",
              text: "« Houhou ! » fait le canyon, puis « houhou », puis « houhou ». Firmin bouche ses oreilles. « C'est le coyote. Il appelle l'Étoile toute la nuit. »",
              choices: [
                { label: "Suivre les jappements", win: "Vous avancez entre les roches rouges. Biscotte répond une fois au coyote et paraît très satisfaite." },
              ] },
            { type: "epreuve", title: "La corniche des cactus",
              text: "Des cactus bras ouverts occupent le passage. La Brume les a rendus affectueux.",
              choices: [
                { label: "Étudier leurs mouvements", stat: "esprit", dc: 10, win: "Ils penchent toujours vers l'ombre. Vous passez côté soleil, sans une piqûre.", fail: "Ta théorie a une faille, et elle pique. Mamie retire les épines à la pince à sucre." },
                { label: "Sauter de rocher en rocher", stat: "vigueur", dc: 11, win: "Au-dessus des bras tendus, tu files, puis tu guides la roulotte par le haut.", fail: "Un saut trop court et te voilà dans une étreinte épineuse. Le cactus ne veut plus te lâcher, par tendresse." },
              ] },
            { type: "rencontre", title: "Le prospecteur de silence",
              text: "Un petit homme fouille la roche, un cornet à l'oreille. « Je cherche un coin sans écho. Ma femme et moi, on s'est fâchés à force de tout entendre trois fois. »",
              choices: [
                { label: "Porter un message à sa femme", stat: "lien", dc: 10, win: "Ton message dit « pardon », une seule fois. Elle arrive avec deux couvertures et un sourire.", fail: "L'écho le livre avant toi, en trois exemplaires. La dame arrive quand même, flattée d'en recevoir autant." },
                { label: "Trouver le coin sans écho", stat: "esprit", dc: 11, win: "Une alcôve tapissée de mousse avale tous les sons. Il s'y assied, bouche ouverte de bonheur.", fail: "Tu lui désignes une alcôve : c'est celle d'une chauve-souris. Elle partage, à condition qu'il chuchote." },
              ] },
            { type: "tresor", title: "La mine abandonnée",
              text: "Une lampe rouillée marque une galerie. Au fond, des rails s'arrêtent devant un coffre.",
              choices: [
                { label: "Soulever le couvercle", win: "Sous des chiffons, un objet soigneusement emballé, avec ces mots : « Pour la route du retour. »" },
              ] },
            { type: "epreuve", title: "La roue enlisée",
              text: "La roulotte penche dans un sable rouge, fin comme de la farine. Mamie protège la soupe à deux mains.",
              choices: [
                { label: "Soulever l'essieu", stat: "force", dc: 11, win: "La roue sort avec un bruit de bouchon. Pas une goutte de soupe perdue.", fail: "Toi aussi, tu t'enlises, jusqu'aux genoux. Biscotte tire tout le monde dehors en prenant son temps." },
                { label: "Creuser autour jusqu'au bout", stat: "vitalite", dc: 12, win: "À la petite cuillère s'il le faut, tu dégages la roue. Mamie te verse le premier bol.", fail: "Le trou devient si beau qu'un lézard l'achète. Avec la place gagnée, la roue ressort toute seule." },
              ] },
            { type: "gardien", title: "Sifflelune le Coyote",
              text: "Maigre, la voix cassée, le coyote hurle vers un ciel vide. « Si j'arrête, l'Étoile croira qu'on l'a oubliée. » Ses jappements reviennent sur lui trois fois.",
              choices: [
                { label: "Lui proposer d'appeler à tour de rôle", stat: "lien", dc: 12, win: "Il te laisse un « houhou ». Puis Firmin, puis Mamie. Rassuré, il roule en boule sur la roche tiède.", fail: "Ton hurlement est si étrange qu'il te regarde, inquiet pour ta santé. Au moins, il a cessé." },
                { label: "T'asseoir près de lui sans un bruit", stat: "calme", dc: 11, win: "L'écho s'éteint faute de matière. Dans le silence, il entend son propre bâillement.", fail: "Une casserole de la roulotte tombe : bang, bang, bang. Il soupire, puis pose quand même son museau sur ta botte." },
                { label: "Grimper accrocher une lanterne", stat: "vigueur", dc: 10, win: "Tout en haut de la paroi, la lampe brille pour l'Étoile. Elle veillera à sa place.", fail: "La lanterne est lourde, la paroi lisse. Tu l'accroches à mi-hauteur, et il juge que c'est très bien comme ça." },
              ] },
          ]
        },
        {
          id: 2, name: "Vallée des Deux Rivières",
          intro: "Deux rivières se rejoignent sous les pins. Elles se disputent à gros bouillons.",
          boss: "Dame Loutre Mirabelle",
          nodes: [
            { type: "recit", title: "La brouille des eaux",
              text: "La rivière claire accuse la brune de prendre toute la place. Au confluent, une loutre en tablier court de l'une à l'autre, à bout de souffle.",
              choices: [
                { label: "Arrêter la roulotte au bord", win: "Mamie met la bouilloire. « Quand des gens courent comme ça, dit-elle, on fait du thé et on attend. »" },
              ] },
            { type: "epreuve", title: "Le radeau capricieux",
              text: "Pour traverser, il n'y a qu'un radeau. Chaque rivière le tire de son côté.",
              choices: [
                { label: "Tenir la perche contre le courant", stat: "force", dc: 11, win: "Tu gardes le cap entre les deux. La roulotte accoste, seulement un peu mouillée.", fail: "La perche se plante et le radeau continue sans elle. Toi, tu restes au bout un instant, très haut." },
                { label: "Ramer jusqu'à l'autre rive", stat: "vitalite", dc: 12, win: "Coup après coup, sans faiblir, tu gagnes la berge. Biscotte n'a pas levé un sabot.", fail: "Au milieu, tu poses la rame et manges un quignon. Les rivières, intriguées, vous déposent elles-mêmes." },
              ] },
            { type: "rencontre", title: "La boulangère des deux rives",
              text: "Une boulangère pétrit en bâillant. « Ma voisine d'en face faisait le levain, moi le four. La rivière monte, on se voit plus, et je fais tout. »",
              choices: [
                { label: "Aller chercher la voisine", stat: "lien", dc: 11, win: "La voisine attendait un signe. Les deux femmes tombent dans les bras l'une de l'autre, pleines de farine.", fail: "La voisine demande si on parle encore de sa recette de brioche. Tu dis oui au hasard, et elle accourt." },
                { label: "Pétrir à côté d'elle", stat: "vitalite", dc: 12, win: "À quatre mains, la pâte lève et la fatigue baisse. Elle te glisse une miche chaude.", fail: "Ta miche a la forme et la densité d'un galet. La boulangère rit tant qu'elle s'assied enfin." },
              ] },
            { type: "camp", title: "Le thé au confluent",
              text: "La bouilloire chante. Les pieds sous la table pliante, personne ne prend parti.",
              choices: [
                { label: "Servir le thé à la loutre", win: "Mirabelle refuse, faute de temps, puis en boit trois tasses en parlant des rivières comme de ses deux enfants." },
              ] },
            { type: "epreuve", title: "Le barrage de branches",
              text: "Des troncs bouchent le confluent. Les eaux s'y cognent et s'énervent davantage.",
              choices: [
                { label: "Trouver la branche qui retient tout", stat: "esprit", dc: 12, win: "Une seule fourche coince le reste. Tu la retires et les deux eaux s'arrangent.", fail: "Tu retires la branche la plus jolie. Elle ne retenait rien, mais Mirabelle la garde en bouquet." },
                { label: "Tirer les troncs sur la berge", stat: "force", dc: 13, win: "Tronc après tronc, le passage s'ouvre. Firmin en fait un banc, et s'assied aussitôt.", fail: "Le gros tronc habite un castor qui refuse de déménager. Vous le portez avec ses meubles, très lentement." },
              ] },
            { type: "gardien", title: "Dame Loutre Mirabelle",
              text: "La loutre tremble de fatigue entre ses deux rivières. « Si je cesse de courir, elles vont croire que j'en préfère une. » La Brume s'enroule à ses pattes.",
              choices: [
                { label: "L'inviter à flotter sans rien faire", stat: "calme", dc: 13, win: "Elle se met sur le dos, pile au milieu. Les deux rivières la bercent ensemble, en silence.", fail: "Elle essaie, mais bat des pattes par habitude et tourne comme une toupie. Au dixième tour, elle dort." },
                { label: "Faire se parler les deux rivières", stat: "lien", dc: 12, win: "Tu portes les reproches et tu rapportes les excuses. Elles se mêlent enfin, couleur de thé au lait.", fail: "Tu inverses les messages. Les deux rivières découvrent qu'elles se plaignaient de la même chose et pouffent." },
                { label: "Creuser une petite mare commune", stat: "esprit", dc: 14, win: "Ton plan donne à chacune la moitié d'un bassin rond. La loutre le relit et s'endort dessus.", fail: "Ton bassin est carré. Les rivières l'arrondissent à leur goût, d'accord pour la première fois." },
              ] },
          ]
        },
        {
          id: 3, name: "Plateau du Vent Cuivré",
          intro: "Sur le plateau ambré, un moulin tourne à toute vitesse. Ses ailes brassent la Brume sans la laisser retomber.",
          boss: "Aïeul Grince le Moulin",
          nodes: [
            { type: "recit", title: "La confidence de Firmin",
              text: "Firmin retire son chapeau. « C'est moi qui ai demandé à Basile de laisser l'Étoile allumée plus tard. Pour finir une étape. Puis une autre. Il a plus jamais osé l'éteindre ni dormir. »",
              choices: [
                { label: "Lui tendre son chapeau", win: "« Tu le lui diras là-haut », répond Mamie à ta place. Firmin hoche la tête, les yeux brillants." },
              ] },
            { type: "epreuve", title: "La montée au grand vent",
              text: "Le sentier grimpe en lacets, face aux rafales. La bâche de la roulotte claque comme une voile.",
              choices: [
                { label: "Avancer sans lâcher le rythme", stat: "vitalite", dc: 13, win: "Un lacet après l'autre, avec des pauses bien placées, vous arrivez au sommet de la côte.", fail: "Au dixième lacet, vous découvrez que le vent pousse aussi la bâche. Vous montez à la voile, en hurlant de rire." },
                { label: "Arrimer la bâche", stat: "force", dc: 14, win: "Tes nœuds tiennent bon et la roulotte monte tête haute, casseroles comprises.", fail: "La bâche t'emporte en cerf-volant. Firmin te ramène par la cheville, au bout d'une corde." },
              ] },
            { type: "rencontre", title: "La potière du plateau",
              text: "Une potière tourne des jarres qui sortent toutes de travers. « J'en fais cent par jour, pour oublier qu'il fait jamais nuit. »",
              choices: [
                { label: "Tourner une jarre très lentement", stat: "calme", dc: 14, win: "Elle regarde tes mains, ralentit les siennes. Sa jarre sort droite, et elle s'arrête à celle-là.", fail: "Ta jarre a l'air d'une botte. La potière en rit aux larmes et ferme boutique pour l'après-midi." },
                { label: "Admirer une jarre de travers", stat: "lien", dc: 13, win: "Celle-là penche comme sa grand-mère, dit-elle. La voilà partie à raconter, et la roue s'arrête.", fail: "Tu la prends pour un arrosoir. « C'est un portrait de mon mari. » Elle te pardonne contre une heure de bavardage." },
              ] },
            { type: "tresor", title: "La cache de l'éclaireur",
              text: "Firmin s'arrête devant une pierre marquée d'une croix. « J'ai enterré ça quand mes genoux étaient neufs. »",
              choices: [
                { label: "Déterrer le paquet", win: "La toile cirée a tenu bon. Firmin pose le contenu dans tes mains : « Toi, tu en feras meilleur usage. »" },
              ] },
            { type: "epreuve", title: "La roue à eau muette",
              text: "Sans eau, pas de thé, et sans thé, Mamie s'inquiète. La pompe du plateau refuse de couiner.",
              choices: [
                { label: "Suivre le tuyau jusqu'à la panne", stat: "esprit", dc: 14, win: "Un nid de brindilles bouche le coude. Tu le déplaces à l'ombre, et l'eau chante.", fail: "Tu répares avec brio un tuyau qui allait très bien. L'autre, vexé, se débouche de lui-même." },
                { label: "Pomper à la main", stat: "vitalite", dc: 15, win: "Cent coups, puis cent autres. L'eau arrive, fraîche, et tout le monde boit.", fail: "Le premier seau est plein de sable, le deuxième aussi. Au troisième, l'eau vient, et tu la savoures comme un festin." },
              ] },
            { type: "gardien", title: "Aïeul Grince le Moulin",
              text: "Le moulin a un visage de planches. « Moudre, moudre ! Il fait toujours jour, alors il est toujours l'heure ! » Ses ailes fument. Il n'y a plus de grain depuis lundi.",
              choices: [
                { label: "Retenir une aile au passage", stat: "force", dc: 15, win: "Tu freines la grande roue de toutes tes forces. Elle grince, ralentit, et le vieux pousse un « ouf ».", fail: "L'aile t'offre un tour complet, puis un deuxième. Ton poids suffit à le ralentir, très agréablement." },
                { label: "Lui montrer sa meule vide", stat: "esprit", dc: 14, win: "Il regarde, regarde encore. « J'ai moulu de l'air toute la semaine ? » Il baisse les ailes, hilare.", fail: "Il répond que l'air moulu fin est très demandé. Vous en discutez si longtemps qu'il s'endort au milieu." },
                { label: "Attendre que le vent tombe", stat: "calme", dc: 13, win: "Vous buvez le thé au pied du mur. Le vent finit par se lasser, et les ailes se posent.", fail: "Le vent ne tombe pas avant trois théières. Grince, jaloux, demande une tasse et s'arrête pour la boire." },
              ] },
          ]
        },
        {
          id: 4, name: "Cime de l'Étoile du Soir",
          intro: "La neige dore au sommet. Une cabane penche sous un énorme fanal vide, et une bougie y brûle.",
          boss: "Basile Crépuscule",
          nodes: [
            { type: "recit", title: "La cabane de l'Allumeur",
              text: "Des mégots de chandelle couvrent la table. Un vieil homme en chemise de nuit, jamais portée, secoue une allumette. « Encore une étape ? Qui voyage ? »",
              choices: [
                { label: "Répondre que la piste se repose", win: "Il ne te croit pas. Il y a toujours quelqu'un, assure-t-il, et il reprend son briquet." },
              ] },
            { type: "epreuve", title: "La neige jusqu'aux essieux",
              text: "La roulotte ne passe pas le dernier col. Il faut porter les provisions jusqu'à la cabane.",
              choices: [
                { label: "Porter la marmite sans faiblir", stat: "vitalite", dc: 14, win: "Le couvercle tinte à chaque pas. La soupe arrive chaude, et Basile lève le nez.", fail: "Tu poses la marmite pour souffler et elle part en luge. Elle s'arrête pile devant sa porte." },
                { label: "Ouvrir la trace devant Biscotte", stat: "vigueur", dc: 15, win: "Tu cours devant, la neige cède, la mule suit. Firmin n'en revient pas.", fail: "Tu disparais dans une congère. Biscotte, pour la première fois de sa vie, prend les devants et te sort de là." },
              ] },
            { type: "rencontre", title: "Firmin parle à Basile",
              text: "L'éclaireur triture son chapeau sur le seuil. Les mots restent coincés quelque part sous sa moustache.",
              choices: [
                { label: "Lui souffler le premier mot", stat: "lien", dc: 14, win: "« Pardon », dit-il, et le reste coule. Basile l'écoute, puis lui sert une chaise.", fail: "Tu souffles « Pardon », Firmin entend « Jambon ». Basile en avait justement. Les excuses viennent après la tartine." },
                { label: "Laisser le silence faire son travail", stat: "calme", dc: 15, win: "La bougie grésille longtemps. Puis Firmin parle, et les deux vieux pleurent dans la même écharpe.", fail: "Le silence endort Firmin debout. Basile le couvre d'un plaid : « Celui-là, au moins, il sait faire. »" },
              ] },
            { type: "camp", title: "La veillée sur la Cime",
              text: "La Brume s'est glissée par la fenêtre et s'allonge près du poêle. Basile la regarde avec envie.",
              choices: [
                { label: "Manger la soupe en famille", win: "Chacun dit son meilleur bivouac. Basile en cherche un, n'en trouve pas, et se gratte la barbe." },
              ] },
            { type: "epreuve", title: "Le fanal grippé",
              text: "Pour que l'Étoile se repose entre deux nuits, le fanal doit pouvoir se fermer. Son volet est soudé de givre.",
              choices: [
                { label: "Briser le givre à la main", stat: "force", dc: 15, win: "Le volet claque pour la première fois depuis des années. Basile sursaute, puis sourit.", fail: "Tes moufles restent collées au métal. Mamie les libère à la bouilloire, ce qui dégivre aussi le volet." },
                { label: "Escalader le mât", stat: "vigueur", dc: 16, win: "Tout là-haut, tu décroches le loquet. La piste entière te voit et agite ses chapeaux.", fail: "Tu montes, tu glisses, tu montes, tu glisses. À la cinquième fois, le mât secoué perd son givre." },
              ] },
            { type: "gardien", title: "Basile Crépuscule",
              text: "Le vieil Allumeur serre son briquet contre lui. « Si j'éteins et que quelqu'un marche encore dans le noir ? » Ses yeux se ferment tout seuls entre chaque mot.",
              choices: [
                { label: "Regarder la nuit venir avec lui", stat: "calme", dc: 17, win: "Il éteint la bougie. La vallée ne crie pas : une à une, de petites lampes s'allument en bas.", fail: "Il rallume aussitôt, par réflexe. Trois fois. La quatrième, il s'endort avant d'atteindre le briquet." },
                { label: "Lui lire les noms de qui veille", stat: "lien", dc: 16, win: "La potière, la boulangère, le prospecteur et sa femme. Chaque nom lui ôte un poids. Il te donne le briquet.", fail: "Tu ajoutes Biscotte à la liste. Basile doute, la mule éternue, et il décide que cela vaut un serment." },
                { label: "Tenir sa flamme la première nuit", stat: "vitalite", dc: 15, win: "Il se couche enfin. Toi, tu veilles la petite lueur avec un bol de soupe, tranquille.", fail: "Tu piques du nez vers minuit. Mamie prend la suite, puis Firmin : personne n'a tenu seul, et ça marche." },
              ] },
          ]
        },
      ],
      end: "L'Étoile monte au-dessus de la Cime, un peu chiffonnée, et toute la piste allume ses lanternes. La Brume dort dans la roulotte de Mamie Chicorée. Basile ronfle enfin, et Biscotte, pour fêter ça, avance d'un pas entier."
    },
    space: {
      title: "Le Phare qui clignotait",
      intro: "Au fond du ciel, le grand phare galactique clignote de travers. Les vaisseaux tournent en rond et la Brume dérive entre les mondes. POM, un robot de ménage armé d'une théière, demande un équipage.",
      regions: [
        {
          id: 0, name: "Quai d'Envol Orbital",
          intro: "La rampe est éclairée et personne ne décolle. La Brume s'est posée sur les réacteurs.",
          boss: "La Grue Amarrine",
          nodes: [
            { type: "recit", title: "Le robot à la théière",
              text: "« Équipage requis », bipe POM en balayant autour de tes pieds. « Capitaine Noor tricote et refuse de piloter tant que le phare bégaie. » Il te verse un thé, un peu à côté.",
              choices: [
                { label: "Accepter le thé et le poste", win: "POM imprime un badge à ton nom avec deux fautes. La capitaine lève un œil de son écharpe." },
              ] },
            { type: "epreuve", title: "Les amarres nouées",
              text: "Le petit vaisseau de Noor est retenu par des câbles emmêlés comme une pelote oubliée.",
              choices: [
                { label: "Suivre chaque câble jusqu'au bout", stat: "esprit", dc: 9, win: "Un seul nœud commandait les autres. Tu le défais et Noor hoche la tête en experte.", fail: "Tu obtiens un nœud neuf, d'une rare élégance. La capitaine le photographie, puis te passe les ciseaux." },
                { label: "Tirer le plus gros câble", stat: "force", dc: 10, win: "Il cède d'un coup sec et le vaisseau se balance, libre, comme un canard.", fail: "Le câble est plus têtu que toi. Sous la faible pesanteur, c'est toi qui viens à lui, les pieds les premiers." },
              ] },
            { type: "rencontre", title: "Capitaine Noor",
              text: "La vieille pilote tricote dans son fauteuil. « J'ai volé quarante ans sur la foi de ce phare. Lui fatigue, moi aussi. Pourquoi est-ce que je repartirais ? »",
              choices: [
                { label: "Lui demander son plus beau voyage", stat: "lien", dc: 9, win: "Elle parle d'une nuit d'aurores et d'un gardien qui lui souhaitait bonne route. Ses aiguilles s'arrêtent : elle veut le revoir.", fail: "Tu demandes combien de mailles compte l'écharpe. Elle les recompte avec toi, puis avoue qu'elle tricote par inquiétude." },
                { label: "T'asseoir et tenir la pelote", stat: "calme", dc: 10, win: "Rang après rang, elle se détend. Au bout de l'écheveau, elle met sa casquette.", fail: "La pelote s'échappe en apesanteur. Vous la repêchez avec une épuisette, et Noor retrouve son rire de pilote." },
              ] },
            { type: "tresor", title: "Le casier oublié",
              text: "Au bout du quai, un casier porte une étiquette : « Équipage précédent. Servez-vous. »",
              choices: [
                { label: "Ouvrir le casier", win: "La porte flotte vers toi avec une chaussette et, derrière, quelque chose de bien plus utile." },
              ] },
            { type: "epreuve", title: "La rampe engourdie",
              text: "La Brume endort les rails de lancement. Il faut les réveiller avant le départ.",
              choices: [
                { label: "Courir le long des rails", stat: "vigueur", dc: 10, win: "Tes pas sonnent comme un réveil. Une à une, les lampes s'allument jusqu'au bout.", fail: "Faute de pesanteur, tu cours surtout dans le vide avec beaucoup de conviction. POM te remorque, et ça compte." },
                { label: "Dégivrer les rails un par un", stat: "vitalite", dc: 11, win: "Chiffon, souffle chaud, patience. La rampe entière brille et le moteur ronronne.", fail: "Au troisième rail, tu fais une pause nouilles. L'odeur réveille le mécanicien, qui termine en chantant." },
              ] },
            { type: "gardien", title: "La Grue Amarrine",
              text: "La grande grue du quai serre tous les vaisseaux dans ses bras. « Sans lumière, ils vont se perdre. Personne ne part. » Ses vérins tremblent.",
              choices: [
                { label: "Compter les départs avec elle", stat: "calme", dc: 10, win: "Vous laissez filer une simple navette et vous la suivez des yeux. Elle revient. La grue desserre un doigt, puis tous.", fail: "La navette d'essai part à reculons. La grue pouffe, et pendant qu'elle rit, ses bras s'ouvrent tout seuls." },
                { label: "Lui promettre des nouvelles", stat: "lien", dc: 11, win: "Tu jures d'envoyer un signe de chaque escale. Elle range ce serment dans sa cabine et ouvre la voie.", fail: "Tu promets une carte postale. Elle exige qu'il y ait un timbre. POM en dessine un, et l'affaire est conclue." },
                { label: "Soutenir son bras fatigué", stat: "force", dc: 9, win: "Sous ton étai, elle sent son propre poids diminuer. Elle soupire et laisse partir.", fail: "Le bras t'emporte en balançoire au-dessus du quai. Ta joie est si communicative qu'elle oublie de s'inquiéter." },
              ] },
          ]
        },
        {
          id: 1, name: "Ceinture des Récifs Stellaires",
          intro: "Les astéroïdes dérivent, hérissés de cristaux turquoise. Ça tinte comme un vaisselier.",
          boss: "Quartzibul le Crabe",
          nodes: [
            { type: "recit", title: "La petite méduse interprète",
              text: "Une méduse grosse comme un bonnet se colle au hublot. Zibe parle toutes les langues, surtout en même temps. « Quelqu'un pince le courant des balises ! »",
              choices: [
                { label: "Laisser entrer Zibe", win: "La méduse prend la place du copilote et s'attache avec un tentacule, très à cheval sur la sécurité." },
              ] },
            { type: "epreuve", title: "Le champ de cailloux",
              text: "Des rochers en pagaille bouchent la route. Noor te confie les commandes le temps d'un rang de tricot.",
              choices: [
                { label: "Glisser au rythme des rochers", stat: "calme", dc: 10, win: "Tu attends les ouvertures, tu laisses dériver. Pas une égratignure.", fail: "Un caillou s'invite sur le pare-brise et vous regarde pendant tout le trajet. Zibe l'a baptisé." },
                { label: "Calculer leur danse", stat: "esprit", dc: 11, win: "Toutes les sept mesures, un couloir s'ouvre. Ton tracé est limpide et la capitaine lève le pouce.", fail: "Ton calcul prévoit un couloir en plein dans le gros rocher. Il se pousse, par politesse." },
              ] },
            { type: "rencontre", title: "Les mineuses de cristal",
              text: "Une équipe de mineuses bâille autour d'un établi. « On chante pour tailler. Depuis la Brume, plus de voix, et les cristaux poussent de travers. »",
              choices: [
                { label: "Lancer la chanson", stat: "lien", dc: 10, win: "Ta voix craque, les leurs viennent au secours. Bientôt tout l'astéroïde chante juste.", fail: "Tu confonds les paroles avec une recette de crêpes. Elles adorent et l'adoptent comme nouveau refrain." },
                { label: "Courir chercher de l'eau chaude", stat: "vigueur", dc: 11, win: "La théière pleine, tu traverses la galerie en bonds de lune. Les gorges se réchauffent.", fail: "Le thé part en boules flottantes. Les mineuses les gobent une à une, ravies du nouveau service." },
              ] },
            { type: "camp", title: "La pause sous les prismes",
              text: "POM déplie une nappe magnétique. La lumière des cristaux danse sur les bols.",
              choices: [
                { label: "Souper avec l'équipage", win: "Noor raconte que le gardien du phare, Lumen-Treize, devait être relayé par Lumen-Quatorze. Personne n'a jamais passé la commande." },
              ] },
            { type: "epreuve", title: "La balise éteinte",
              text: "Une balise s'est tue au sommet d'une aiguille de roche. Les cargos tournent autour sans savoir où aller.",
              choices: [
                { label: "Grimper l'aiguille", stat: "vigueur", dc: 11, win: "Prise après prise, tu atteins la lampe et tu la rallumes. Les cargos klaxonnent de joie.", fail: "Tu te propulses un peu fort et dépasses la balise. Zibe te ramène au bout d'un tentacule, comme un ballon." },
                { label: "Arracher le bouchon de Brume", stat: "force", dc: 12, win: "Elle s'était roulée dans la prise. Tu la tires doucement, elle s'excuse, la lumière revient.", fail: "Le bouchon résiste puis cède, et tu pars en vrille. Au retour, ton élan suffit à secouer le contact." },
              ] },
            { type: "gardien", title: "Quartzibul le Crabe",
              text: "Un crabe de cristal amasse les piles des balises sous son ventre. « J'ai froid quand le phare baisse. Il m'en faut encore. Et encore. » Il grelotte.",
              choices: [
                { label: "Fabriquer un radiateur à cristaux", stat: "esprit", dc: 12, win: "Trois prismes face au soleil, et voilà une tiédeur gratuite. Il lâche les piles une à une.", fail: "Ton engin fait surtout de la lumière disco. Le crabe danse, se réchauffe et oublie ses piles." },
                { label: "Lui mijoter un potage brûlant", stat: "vitalite", dc: 11, win: "Il boit à la louche, rosit jusqu'aux pinces et rend tout le courant.", fail: "En apesanteur, le potage forme une grosse bulle. Il entre dedans, y trouve le bonheur, et n'en sort qu'au matin." },
                { label: "Ouvrir ses pinces avec douceur", stat: "force", dc: 10, win: "Il résiste, puis se laisse faire. Au fond, il voulait qu'on lui prenne la main.", fail: "La pince se referme sur ta manche. Vous voilà liés pour l'après-midi ; vous faites connaissance et il rend les piles." },
              ] },
          ]
        },
        {
          id: 2, name: "Vallée de la Lune Opale",
          intro: "Sous une géante annelée, les cratères luisent comme des coquillages. On marche sur du silence.",
          boss: "Dame Opaline",
          nodes: [
            { type: "recit", title: "La lune qui ne se couche plus",
              text: "Depuis que le phare faiblit, la lune Opaline brille double pour compenser. Ses habitants vivent les rideaux tirés, les yeux cernés.",
              choices: [
                { label: "Poser le vaisseau en douceur", win: "POM sort un parasol. Zibe traduit les plaintes des cratères, qui sont nombreuses." },
              ] },
            { type: "epreuve", title: "Les dunes de nacre",
              text: "La poussière opale cède sous les bottes. La colline de l'observatoire est de l'autre côté.",
              choices: [
                { label: "Avancer à pas réguliers", stat: "vitalite", dc: 11, win: "Sans t'épuiser, tu traverses toute la mer de nacre. Au sommet, il reste du souffle et un biscuit.", fail: "À mi-route, tu t'installes pour grignoter. Une dune, curieuse, vous porte le reste du chemin." },
                { label: "Bondir de cratère en cratère", stat: "vigueur", dc: 12, win: "Six sauts de lune et te voilà au pied de la colline, les joues en feu.", fail: "Un bond trop haut te met en orbite pour une minute. La vue est magnifique, POM agite son balai." },
              ] },
            { type: "rencontre", title: "L'astronome en bigoudis",
              text: "Une astronome dort sous son télescope, des bigoudis sur la tête. « Ma lune parle. Elle dit qu'elle n'a pas le droit de baisser. Qui a fait ce règlement ? »",
              choices: [
                { label: "Fouiller les vieux registres", stat: "esprit", dc: 11, win: "La règle n'existe nulle part. La lune se l'est donnée un soir d'inquiétude. L'astronome en reste saisie.", fail: "Tu trouves un règlement sur le stationnement des fusées. Il est passionnant, et vous recommencez au bon tome." },
                { label: "Observer la lune avec elle", stat: "calme", dc: 12, win: "Une heure à l'oculaire, sans parler. Tu vois la lune cligner quand elle se croit seule.", fail: "L'œil collé au mauvais bout, tu admires ton propre soulier. L'astronome retourne la lunette, très patiente." },
              ] },
            { type: "tresor", title: "Le cratère aux coffrets",
              text: "Au fond d'un petit cratère, des voyageurs ont laissé des boîtes les uns pour les autres.",
              choices: [
                { label: "Choisir une boîte nacrée", win: "Elle s'ouvre avec un son de clochette et te livre un cadeau venu d'un équipage inconnu." },
              ] },
            { type: "epreuve", title: "Les volets de la ville",
              text: "Tout le village veut faire la nuit, mais le grand auvent solaire est bloqué à mi-course.",
              choices: [
                { label: "Tirer le câble de l'auvent", stat: "force", dc: 12, win: "La toile se déploie et une ombre douce couvre les toits. On entend mille soupirs.", fail: "Tu tires, l'auvent t'enroule. Te voilà en saucisse de toile, et la ville te déroule avec des applaudissements." },
                { label: "Rallier les voisins", stat: "lien", dc: 13, win: "Chacun prend un bout de corde. Ce qui était trop lourd devient une fête de quartier.", fail: "Les voisins arrivent en pyjama et débattent d'abord de la couleur. L'auvent glisse pendant la dispute." },
              ] },
            { type: "gardien", title: "Dame Opaline",
              text: "La lune a un visage pâle et crispé. « Si je baisse d'un cran, les voyageurs seront dans le noir. » Ses anciens cratères se creusent de fatigue.",
              choices: [
                { label: "Lui montrer la nuit sans frayeur", stat: "calme", dc: 13, win: "Tu couvres ta lanterne et tu attends. Les étoiles apparaissent. Elle découvre qu'elle n'a jamais été la seule lumière.", fail: "Zibe, qui luit dans le noir, gâche un peu la démonstration. La lune rit et reconnaît le principe." },
                { label: "Lui faire entendre les habitants", stat: "lien", dc: 12, win: "« On aimerait dormir », disent-ils avec tendresse. Elle rougit, et passe au croissant.", fail: "Ils chantent tous en même temps. La lune comprend « encore », puis « dormir », et choisit dormir après vérification." },
                { label: "Dresser un calendrier de phases", stat: "esprit", dc: 14, win: "Pleine, demie, nouvelle : chaque soir a sa part. Devant un si joli tableau, elle accepte.", fail: "Ton calendrier a quarante-deux jours par mois. Opaline corrige, ravie d'avoir son mot à dire, et l'adopte." },
              ] },
          ]
        },
        {
          id: 3, name: "Nébuleuse des Voiles d'Ambre",
          intro: "Des nuées chaudes roulent autour de grands relais solaires. La Brume y est dense comme de la mousse de bain.",
          boss: "Sirocelle la Raie",
          nodes: [
            { type: "recit", title: "Le message de Lumen",
              text: "La radio crachote : « Ici Lumen-Treize. Tout va bien. Tout va bien. Tout va… » La phrase s'arrête sur un long ronflement, puis un sursaut.",
              choices: [
                { label: "Répondre que vous arrivez", win: "Silence. Puis une petite voix : « Pour moi ? » Noor pose son tricot et pousse les moteurs." },
              ] },
            { type: "epreuve", title: "La voile déchirée",
              text: "Le vent stellaire a ouvert la voile du vaisseau. Il faut la recoudre en plein ciel.",
              choices: [
                { label: "Courir le long de la vergue", stat: "vigueur", dc: 13, win: "Au bout du mât, tu attrapes le pan qui claque. Noor te lance l'aiguille.", fail: "La voile t'enveloppe comme un bonbon. Zibe te déballe, et la déchirure se retrouve du bon côté pour coudre." },
                { label: "Coudre sans lâcher", stat: "vitalite", dc: 14, win: "Trois cents points au fil d'écharpe. La voile gonfle, rayée et splendide.", fail: "Tu as cousu ta manche avec. Tu navigues une heure au bout de la voile, puis Noor découd le superflu." },
              ] },
            { type: "rencontre", title: "Lumen-Quatorze en caisse",
              text: "Une caisse dérive, étiquetée « relève, urgent », oubliée depuis des siècles. À l'intérieur, un petit gardien tout neuf n'ose pas sortir.",
              choices: [
                { label: "Le rassurer en bavardant", stat: "lien", dc: 14, win: "Tu lui parles de soupe, de méduses, de tricot. Il sort la tête, puis le reste.", fail: "Zibe traduit ton bavardage en sept langues à la fois. Le petit choisit la huitième : sortir pour fuir le bruit." },
                { label: "Ouvrir la caisse rouillée", stat: "force", dc: 13, win: "Le couvercle saute. Une petite lampe cligne, deux fois, ce qui veut dire merci.", fail: "Tu forces le mauvais côté. Le fond cède, le petit gardien glisse dehors et trouve l'expérience très instructive." },
              ] },
            { type: "camp", title: "L'escale sur le relais",
              text: "Une plateforme tiède, des coussins magnétiques et la théière de POM qui chuchote.",
              choices: [
                { label: "Apprendre à Quatorze la théière", win: "Il verse à côté, comme son maître. POM en a les circuits tout retournés de fierté." },
              ] },
            { type: "epreuve", title: "Le relais désaccordé",
              text: "Sans ce relais, Quatorze ne pourra pas parler aux balises. Ses antennes pointent n'importe où.",
              choices: [
                { label: "Résoudre la grille des fréquences", stat: "esprit", dc: 14, win: "Les chiffres s'alignent, les antennes se tournent d'un bloc. Cent balises répondent « présentes ».", fail: "Tu captes une émission de cuisine venue d'ailleurs. POM note la recette avant de te rendre le cadran." },
                { label: "Tourner la molette avec patience", stat: "calme", dc: 15, win: "Un cran, on écoute. Un autre cran. Le grésillement devient une voix claire.", fail: "La molette te reste entre les doigts. Zibe la remplace par un tentacule, et ça marche encore mieux." },
              ] },
            { type: "gardien", title: "Sirocelle la Raie",
              text: "Une immense raie bat des ailes pour chasser la Brume loin du phare. Elle n'a pas cessé depuis des années. Ses voiles s'effilochent.",
              choices: [
                { label: "Voler à ses côtés et la relayer", stat: "vigueur", dc: 15, win: "Avec la petite voile, tu brasses la nuée à sa place. Elle plane, stupéfaite, puis ferme les yeux.", fail: "Tes battements ne déplacent rien du tout. Elle est si touchée qu'elle s'arrête pour te consoler, et reste arrêtée." },
                { label: "Laisser la Brume venir près", stat: "calme", dc: 14, win: "Tu restes au milieu de la nuée, paisible. La raie voit que rien ne t'arrive, et ralentit.", fail: "La Brume te chatouille le nez. Ton éternuement la disperse plus que dix ailes, et la raie se tord de rire." },
                { label: "Arrimer une voile de repos", stat: "force", dc: 13, win: "Tendue entre deux relais, la toile fait paravent. Sirocelle s'y couche comme dans un hamac.", fail: "Le premier nœud lâche et la voile t'emballe avec la raie. Coincée contre toi, elle découvre qu'on est bien sans bouger." },
              ] },
          ]
        },
        {
          id: 4, name: "Phare du Zénith Galactique",
          intro: "Une arche baignée d'aurores, et au sommet une lampe qui clignote au rythme d'une paupière.",
          boss: "Lumen-Treize",
          nodes: [
            { type: "recit", title: "Le gardien sans relève",
              text: "Lumen-Treize marche autour de sa lampe avec des rustines partout. Sur le mur : mille ans de petits traits, un par nuit.",
              choices: [
                { label: "Amarrer le vaisseau", win: "Noor reconnaît la voix qui lui souhaitait bonne route. Elle serre son écharpe contre elle." },
              ] },
            { type: "epreuve", title: "L'escalier sans pesanteur",
              text: "L'ascenseur dort. Reste un puits de mille étages, avec une rampe.",
              choices: [
                { label: "Te hisser à toute vitesse", stat: "vigueur", dc: 14, win: "La rampe file sous tes mains. Tu arrives avant le thé de POM.", fail: "Tu dépasses le dernier étage et cognes la coupole avec un « dong » majestueux. Au moins, c'est annoncé." },
                { label: "Monter étage par étage", stat: "vitalite", dc: 15, win: "Petites pauses, gorgées d'eau, encore un palier. Le millième arrive presque sans prévenir.", fail: "Au cinq centième, tu dors en flottant. Le courant d'air du puits te monte jusqu'en haut." },
              ] },
            { type: "rencontre", title: "Noor et le gardien",
              text: "Il ne la reconnaît pas d'abord, les optiques troubles. « Une voyageuse ? Il faut que j'allume plus fort. » La lampe siffle.",
              choices: [
                { label: "Raconter pourquoi vous venez", stat: "lien", dc: 14, win: "« Pour vous », dis-tu. Personne n'était jamais venu pour lui. Ses optiques s'embuent.", fail: "Tu déroules toute l'aventure depuis la théière. Au chapitre du crabe, il s'assied, ce qui est un début." },
                { label: "Vérifier les circuits de la lampe", stat: "esprit", dc: 15, win: "Elle tournait au maximum pour rien. Tu baisses un fusible et le sifflement s'arrête.", fail: "Tu éteins la machine à café du gardien. Il remarque aussitôt, proteste, puis admet qu'elle chauffait depuis mille ans." },
              ] },
            { type: "camp", title: "La dernière théière",
              text: "Tout le monde s'est rassemblé sous la coupole. La Brume, à la vitre, attend son tour.",
              choices: [
                { label: "Verser le thé, juste à côté", win: "POM applaudit. Le gardien rit pour la première fois, un rire rouillé qui tinte." },
              ] },
            { type: "epreuve", title: "Le grand interrupteur",
              text: "Il est soudé par mille ans sans usage. Au-dessus, une plaque : « Ne jamais toucher. Sauf pour dormir. »",
              choices: [
                { label: "Abaisser le levier", stat: "force", dc: 15, win: "Il claque enfin. La grande lampe passe en veilleuse et les petites balises prennent le relais.", fail: "Tu te suspends au levier sans effet, faute de pesanteur. POM, Zibe et Noor s'accrochent à tes pieds, et il descend." },
                { label: "Lire la plaque jusqu'au bout", stat: "esprit", dc: 16, win: "En petits caractères : « tirer avant de baisser ». Tu tires, tu baisses, c'est fait.", fail: "Tu lis le numéro de série, le nom du fabricant et sa devise. Zibe traduit enfin la bonne ligne." },
              ] },
            { type: "gardien", title: "Lumen-Treize",
              text: "Devant la lampe assoupie, il hésite. « Si je ferme les yeux et qu'un vaisseau appelle ? » Quatorze lui prend la main sans rien dire.",
              choices: [
                { label: "Écouter la nuit avec lui", stat: "calme", dc: 17, win: "Une heure sans un appel de détresse. Seulement des balises qui murmurent « tout va bien ». Il s'endort.", fail: "Un appel arrive : la boulangerie orbitale demande l'heure. Quatorze répond, parfaitement. Le vieux sourit et ferme les yeux." },
                { label: "Lui présenter toute la relève", stat: "lien", dc: 16, win: "La grue, le crabe, la lune, la raie envoient chacun un bonsoir. Il n'a plus d'excuse, et n'en veut plus.", fail: "La grue envoie son bonsoir en morse, très long. Il s'endort avant la fin, ce qui revient au même." },
                { label: "Veiller jusqu'à son réveil", stat: "vitalite", dc: 15, win: "Toute la nuit, soupe en main, tu gardes le quart avec Quatorze. Au matin, il dit : « J'ai rêvé. »", fail: "Tu pars chercher des biscuits et reviens en voyant Noor à ton poste. La veille à plusieurs, ça fonctionne." },
              ] },
          ]
        },
      ],
      end: "Le Phare éteint sa lampe pour la première nuit depuis mille ans. Cent petites balises prennent le relais, la Brume dort contre la coupole, et POM sert le thé à un gardien en chaussettes."
    },
    garden: {
      title: "Le Jardin qui retenait son souffle",
      intro: "Dans le jardin, rien ne fane et rien ne fleurit. La Brume pèse sur les allées. Grand-père Sauge, entre deux siestes, te tend un petit arrosoir : « Va voir ce qui l'empêche de respirer. »",
      regions: [
        {
          id: 0, name: "Cour du Sable Calme",
          intro: "Le sable ratissé porte des traces de pas qui tournent en rond. Les premières pousses hésitent à sortir.",
          boss: "Roc-Ronchon",
          nodes: [
            { type: "recit", title: "La grenouille poète",
              text: "Une grenouille minuscule récite à un galet : « Ô caillou, toi qui… » Elle s'appelle Nim et cherche la suite depuis le printemps. « La Brume m'a pris la rime », dit-elle.",
              choices: [
                { label: "Emporter Nim dans l'arrosoir", win: "L'arrosoir résonne bien, la grenouille s'en réjouit. Tu as désormais de la compagnie et de l'écho." },
              ] },
            { type: "epreuve", title: "Les sillons brouillés",
              text: "Les lignes du sable se sont emmêlées pendant la nuit. Les pousses dessous ne trouvent plus le haut.",
              choices: [
                { label: "Ratisser en suivant ton souffle", stat: "calme", dc: 9, win: "Une inspiration par sillon. Les vagues de sable redeviennent lisses et trois pousses pointent leur nez.", fail: "Tu traces une très belle spirale autour de tes propres pieds. Tu en sors d'un saut, et les pousses applaudissent." },
                { label: "Déplacer le râteau géant", stat: "force", dc: 10, win: "Le grand râteau obéit. D'un seul passage, toute la cour se remet en ordre.", fail: "Le râteau gagne le bras de fer. Il traîne ta silhouette dans le sable, ce qui fait un sillon tout à fait correct." },
              ] },
            { type: "rencontre", title: "Grand-père Sauge fait la sieste",
              text: "Le vieux jardinier ronfle sous son chapeau, puis parle sans ouvrir les yeux. « Le jardin retient son souffle. Quelqu'un l'a prié de rester beau. Toujours. »",
              choices: [
                { label: "Chercher qui a pu dire ça", stat: "esprit", dc: 9, win: "Sur une pierre, une ligne gravée : « Que rien ne tombe. » L'écriture ressemble fort à celle de Sauge.", fail: "Tu soupçonnes un escargot, sur la foi de sa trace. Il a un alibi solide : il n'est pas encore arrivé." },
                { label: "Lui demander pourquoi il dort tant", stat: "lien", dc: 10, win: "« Je jardine en rêve, c'est moins salissant. » Puis, plus bas : « Et j'ai peur de voir les feuilles tomber. » Tu restes un moment.", fail: "Il répond par une recette de cornichons, longue et précise. Tu la retiendras toute ta vie, malgré toi." },
              ] },
            { type: "tresor", title: "La jarre sous la mousse",
              text: "Une petite jarre affleure au pied d'une pierre levée. Elle porte le sceau d'un coquillage.",
              choices: [
                { label: "Soulever le couvercle", win: "Ça sent la menthe sèche. Au fond repose un présent que la mousse a gardé au frais." },
              ] },
            { type: "epreuve", title: "Le bassin vide",
              text: "La fontaine de pierre est à sec. Les seaux attendent près du puits, à l'autre bout de la cour.",
              choices: [
                { label: "Porter l'eau seau après seau", stat: "vitalite", dc: 10, win: "Sans te presser ni lâcher, tu remplis le bassin. Nim y fait le premier plongeon.", fail: "Le sable boit la moitié du trajet. Des pâquerettes poussent derrière toi, et le bassin finit par se remplir aussi." },
                { label: "Faire l'aller-retour au pas de course", stat: "vigueur", dc: 11, win: "Les seaux dansent, l'eau gicle, la fontaine chante avant midi.", fail: "Tu arrives à toute allure avec un seau vide et des chaussettes pleines. Au second essai, c'est l'inverse." },
              ] },
            { type: "gardien", title: "Roc-Ronchon",
              text: "Un rocher rond roule à travers la cour en grognant. « J'étais une pierre tranquille ! Depuis qu'il faut rester parfait, je me replace toutes les cinq minutes ! »",
              choices: [
                { label: "L'arrêter de tes deux mains", stat: "force", dc: 10, win: "Il freine contre tes paumes. Calé, il goûte l'immobilité et pousse un soupir de gravier.", fail: "Il te pousse en marche arrière sur trois mètres, puis s'arrête de lui-même pour s'excuser. Il reste là." },
                { label: "Faire la pierre à côté de lui", stat: "calme", dc: 11, win: "Tu t'assois sans bouger. Il t'observe, t'imite, et s'endort de travers avec un bonheur évident.", fail: "Une coccinelle te chatouille et tu gigotes. Roc-Ronchon te donne des conseils d'immobilité, et s'immobilise en les donnant." },
                { label: "Lui prouver que de travers est joli", stat: "esprit", dc: 9, win: "Tu lui montres son reflet penché dans le bassin. Il se trouve un charme fou.", fail: "Ta théorie de l'asymétrie l'ennuie si profondément qu'il s'endort. Techniquement, ça marche." },
              ] },
          ]
        },
        {
          id: 1, name: "Sentier des Bambous Chantants",
          intro: "Les tiges vertes devraient siffler au vent. Elles se taisent, et une flûte aigre les remplace.",
          boss: "La Grue Flûtiste",
          nodes: [
            { type: "recit", title: "Le silence des bambous",
              text: "« Une grue joue sans arrêt, explique Nim, pour couvrir le bruit des feuilles qui voudraient tomber. » Une note fausse fait trembler l'arrosoir.",
              choices: [
                { label: "Suivre le son de la flûte", win: "Plus vous avancez, plus la mélodie s'essouffle. La pauvre n'a pas repris haleine depuis des semaines." },
              ] },
            { type: "epreuve", title: "Les tiges croisées",
              text: "Des bambous couchés barrent le sentier comme une partie de mikado oubliée.",
              choices: [
                { label: "Te faufiler et grimper", stat: "vigueur", dc: 10, win: "Par-dessus, par-dessous, te voilà de l'autre côté avec une feuille dans les cheveux.", fail: "Tu te retrouves à califourchon sur une tige souple qui se redresse. Le panorama est splendide." },
                { label: "Trouver la tige qui libère les autres", stat: "esprit", dc: 11, win: "Une seule tient tout l'assemblage. Tu la soulèves et le sentier s'ouvre comme un éventail.", fail: "Tu tires la mauvaise, et le tas fait une jolie cabane. Vous la traversez par la porte." },
              ] },
            { type: "rencontre", title: "Tante Ombelle",
              text: "Une dame coud des lanternes sur un tabouret. « Sauge et moi, on s'est promis un jardin sans hiver. Depuis, on ose plus se parler : faudrait avouer qu'on est fatigués. »",
              choices: [
                { label: "Offrir de porter un mot à Sauge", stat: "lien", dc: 10, win: "Elle écrit trois mots, les raye, en garde un seul : « Viens. » Tu le plies avec soin.", fail: "Elle dicte une lettre de neuf pages sur ses rhumatismes. Le mot « viens » se cache à la huitième." },
                { label: "Enfiler les perles avec elle", stat: "calme", dc: 11, win: "Perle après perle, ses épaules descendent. Elle finit par dire ce qu'elle voulait dire.", fail: "Le fil casse et les perles filent dans la mousse. La chasse dure une heure et vous riez du début à la fin." },
              ] },
            { type: "camp", title: "La clairière aux lanternes",
              text: "Une natte, des boulettes de riz et la première lanterne neuve. Nim cherche une rime à « boulette ».",
              choices: [
                { label: "Partager les boulettes", win: "Ombelle raconte le jardin d'avant, avec ses feuilles mortes où l'on sautait à pieds joints." },
              ] },
            { type: "epreuve", title: "Le portique grinçant",
              text: "Une arche de bambou menace de s'écrouler sur le chemin. Ses ligatures ont lâché.",
              choices: [
                { label: "Soutenir l'arche pendant la réparation", stat: "force", dc: 11, win: "Bras tendus, tu tiens bon. Ombelle noue les liens et l'arche se redresse fièrement.", fail: "L'arche descend doucement jusqu'à tes épaules. Tu la portes en collier le temps d'un nœud très long." },
                { label: "Retresser les liens sans lâcher", stat: "vitalite", dc: 12, win: "Fibre après fibre, avec une patience de grenouille, tout est solide.", fail: "Tu tresses ton pouce dans le troisième nœud. Il fait désormais partie de l'architecture, un petit moment." },
              ] },
            { type: "gardien", title: "La Grue Flûtiste",
              text: "Elle souffle, les yeux cernés. « Si je m'arrête, on entendra une feuille tomber. Et le jardin sera abîmé. » Sa flûte fait « couac ».",
              choices: [
                { label: "Écouter une feuille tomber", stat: "calme", dc: 12, win: "La feuille descend en tournant. Le bruit est minuscule et très joli. La grue baisse sa flûte.", fail: "La première feuille tombe sur ton nez. La grue glousse, rate sa note et découvre que le jardin tient toujours." },
                { label: "Courir attraper la feuille avec elle", stat: "vigueur", dc: 11, win: "Vous filez entre les tiges. Essoufflée de joie, elle oublie la flûte et s'affale dans les fougères.", fail: "Vos têtes se cognent sous la feuille. Assise par terre à côté de toi, elle avoue que ça fait du bien." },
                { label: "Lui proposer un duo, avec des pauses", stat: "lien", dc: 10, win: "Nim chante pendant qu'elle respire. À la troisième pause, elle dort sur une patte.", fail: "Nim coasse tellement faux que la grue pose sa flûte pour lui donner une leçon, assise, lentement." },
              ] },
          ]
        },
        {
          id: 2, name: "Bassin des Nénuphars Clairs",
          intro: "L'eau devrait être un miroir. Elle est couverte d'une peau grise, et les fleurs restent fermées.",
          boss: "La Doyenne Vase-Claire",
          nodes: [
            { type: "recit", title: "Le reflet qui manque",
              text: "Nim se penche : pas de grenouille dans l'eau. « Sans reflet, comment savoir si ma rime me va ? » La Brume s'est étalée sur toute la surface pour se reposer.",
              choices: [
                { label: "Parler tout bas à la Brume", win: "Elle entrouvre une paupière de vapeur. « Cinq minutes », demande-t-elle. Tu les lui donnes, puis cinq autres." },
              ] },
            { type: "epreuve", title: "La traversée des nénuphars",
              text: "Le pavillon est au milieu de l'eau. Les feuilles rondes s'enfoncent quand on hésite.",
              choices: [
                { label: "Bondir sans t'arrêter", stat: "vigueur", dc: 11, win: "Floc, floc, floc : te voilà sur le perron avec les semelles à peine humides.", fail: "La cinquième feuille avait d'autres projets. Tu finis à la nage, escorte de têtards comprise." },
                { label: "Poser chaque pied avec douceur", stat: "calme", dc: 12, win: "La feuille te reçoit sans frémir. Tu traverses comme une libellule qui aurait tout son temps.", fail: "Tu hésites juste assez pour couler jusqu'aux genoux. L'eau est tiède, tu finis le trajet en pataugeant." },
              ] },
            { type: "rencontre", title: "Sauge au bord de l'eau",
              text: "Il a fini par se lever. Il tient le mot d'Ombelle et le relit. « Qu'est-ce qu'on dit, après tant de silence ? »",
              choices: [
                { label: "L'aider à trouver ses mots", stat: "lien", dc: 11, win: "Ensemble, vous en trouvez six. Il les répète en marchant, et Ombelle n'en attendait qu'un.", fail: "Ta suggestion est très fleurie. Il la récite à un héron par erreur, puis retrouve ses propres mots." },
                { label: "Relire le mot avec lui", stat: "esprit", dc: 12, win: "Au dos, un petit dessin : deux tasses. La réponse est là, il suffit d'apporter le thé.", fail: "Tu analyses la pliure et conclus à une grue en papier. Il rit, et ça lui débloque la gorge." },
              ] },
            { type: "tresor", title: "Le coquillage du pavillon",
              text: "Sous une latte, un grand coquillage sert de boîte. Il tinte quand on le secoue.",
              choices: [
                { label: "Ouvrir le coquillage", win: "Il s'entrouvre sur un trésor nacré, laissé là par quelqu'un qui aimait les surprises." },
              ] },
            { type: "epreuve", title: "La vanne envasée",
              text: "L'eau ne circule plus. La vanne est prise dans la vase et dans la fatigue.",
              choices: [
                { label: "Tourner la vanne à deux mains", stat: "force", dc: 12, win: "Elle grince puis tourne. L'eau fraîche arrive en glougloutant et les nénuphars s'étirent.", fail: "La poignée gagne la première manche. Nim propose de l'huile, vous en mettez partout, et elle cède." },
                { label: "Curer la vase jusqu'au bout", stat: "vitalite", dc: 13, win: "Les manches retroussées, tu vides le canal à la louche. L'eau repart, claire.", fail: "Tu as de la vase jusqu'aux sourcils. Les grenouilles te prennent pour un parent et viennent aider." },
              ] },
            { type: "gardien", title: "La Doyenne Vase-Claire",
              text: "Une très vieille carpe tourne en rond pour chasser la moindre ride. « Un miroir doit rester lisse. Toujours. » Ses nageoires sont usées comme des éventails.",
              choices: [
                { label: "Lui montrer le reflet d'une ride", stat: "esprit", dc: 13, win: "Dans l'eau qui tremble, la lune se multiplie par douze. La carpe en reste bouche ronde, et cesse de tourner.", fail: "Ton exposé sur les vagues fait des postillons sur le bassin. Elle observe les ronds, et les trouve jolis." },
                { label: "Lui demander qui elle voyait dedans", stat: "lien", dc: 12, win: "Elle parle d'une petite carpe partie vers la rivière. Après, elle pleure un peu, et l'eau a le droit de bouger.", fail: "Elle répond : « Une carpe. » Tu insistes avec tact, et l'histoire sort, longue comme une anguille." },
                { label: "Flotter près d'elle, les yeux au ciel", stat: "calme", dc: 14, win: "Vous dérivez sans rien lisser. Les rides viennent, passent, et le miroir revient tout seul.", fail: "Nim saute au milieu avec un énorme plouf. La Doyenne attend la catastrophe, qui ne vient pas." },
              ] },
          ]
        },
        {
          id: 3, name: "Colline des Cerisiers au Vent",
          intro: "Les arbres sont en fleurs depuis un an. Pas un pétale au sol, et les branches ploient.",
          boss: "Brindillon le Renard",
          nodes: [
            { type: "recit", title: "Les fleurs épuisées",
              text: "De près, les corolles ont les bords froissés. Sous chacune, un petit fil de soie la retient à sa branche. Quelqu'un a tout recousu.",
              choices: [
                { label: "Toucher une fleur", win: "Elle chuchote « merci » comme si tu venais la délivrer, puis attend que tu aies compris." },
              ] },
            { type: "epreuve", title: "La pente au vent",
              text: "La colline est raide et la bourrasque joueuse. Ton chapeau a déjà pris de l'avance.",
              choices: [
                { label: "Monter à grandes enjambées", stat: "vigueur", dc: 13, win: "Tu arrives au sommet avant le chapeau et tu le cueilles au passage.", fail: "La bourrasque te fait redescendre en courant plus vite que prévu. Tu remontes, le chapeau sous le bras cette fois." },
                { label: "Monter lentement jusqu'au bout", stat: "vitalite", dc: 14, win: "Un pas, une pause, un pas. Le sommet arrive, et il te reste même de quoi sourire.", fail: "Tu t'allonges à mi-pente pour regarder les fleurs. Le vent te pousse gentiment le reste du chemin." },
              ] },
            { type: "rencontre", title: "L'araignée couturière",
              text: "Une araignée à lunettes recoud chaque pétale qui lâche. « Commande de la maison, soupire-t-elle. J'ai pas fermé mes huit yeux depuis l'été. »",
              choices: [
                { label: "Demander à voir le bon de commande", stat: "lien", dc: 14, win: "La signature dit « Sauge et Ombelle ». Elle serait ravie, avoue-t-elle, d'un contre-ordre.", fail: "Elle cherche le papier parmi huit poches. Vous trouvez des boutons, un dé, un sandwich, puis enfin la signature." },
                { label: "La regarder coudre sans la presser", stat: "calme", dc: 13, win: "Son aiguille ralentit sous ton regard paisible. Au dernier point, elle pose ses lunettes.", fail: "Elle croit à une inspection et coud deux fois plus vite. Tu bâilles, elle bâille, et tout s'arrête." },
              ] },
            { type: "camp", title: "Le pique-nique sous les branches",
              text: "Sauge et Ombelle arrivent avec deux tasses et une natte. Ils parlent d'abord du temps, très prudemment.",
              choices: [
                { label: "Verser le thé entre eux", win: "À la deuxième tasse, Sauge dit qu'il est fatigué. Ombelle répond « moi aussi » et lui prend la main." },
              ] },
            { type: "epreuve", title: "La branche trop lourde",
              text: "Une grosse branche craque sous le poids des fleurs qui ne partent pas. Elle ne tiendra pas la nuit.",
              choices: [
                { label: "La soutenir avec un étai", stat: "force", dc: 14, win: "Tu cales le poteau d'un coup. La branche se repose dessus avec gratitude.", fail: "Le poteau glisse et tu fais l'étai en personne, le temps que Sauge en taille un autre." },
                { label: "Couper les bons fils", stat: "esprit", dc: 15, win: "Trois fils au bon endroit, une pluie rose, et la branche remonte toute seule.", fail: "Tu coupes la ficelle du pique-nique. La nappe s'envole, les tasses restent, et le deuxième coup est le bon." },
              ] },
            { type: "gardien", title: "Brindillon le Renard",
              text: "Le renard aux pétales monte la garde et rattrape chaque fleur au vol. « Une par terre, et ils seront tristes. Je les connais. » Il halète.",
              choices: [
                { label: "Jouer à chat jusqu'à plus soif", stat: "vigueur", dc: 15, win: "Il court, tu cours, les fleurs tombent derrière. Il s'en aperçoit, roule dedans, et c'est exquis.", fail: "Il est plus rapide que toi, de très loin. Au quinzième tour, il revient voir si ça va, et s'affale à tes côtés." },
                { label: "Amener Sauge lui parler", stat: "lien", dc: 14, win: "« Laisse tomber, mon grand », dit Sauge en lui grattant l'oreille. Le renard n'attendait que ça.", fail: "Sauge commence par la recette de cornichons. Le renard s'endort au vinaigre, et une fleur tombe sans drame." },
                { label: "Rattraper à sa place un moment", stat: "vitalite", dc: 13, win: "Tu prends le panier. Il t'observe d'un œil, puis de zéro. Tu laisses alors les fleurs tomber.", fail: "Ton panier est percé. Les pétales passent au travers, Brindillon regarde, et rien de triste ne se produit." },
              ] },
          ]
        },
        {
          id: 4, name: "Sanctuaire des Brumes d'Émeraude",
          intro: "Entre l'eau, l'arbre et le ciel, la Brume s'est ramassée en une seule nuée verte. C'est là que le jardin retient tout.",
          boss: "Ouate, la Grande Brume",
          nodes: [
            { type: "recit", title: "Le seuil du pavillon",
              text: "Une cloche sans battant pend à l'entrée. Sauge ôte son chapeau, Ombelle aussi. « C'est ici qu'on a fait notre vœu », disent-ils d'une seule voix.",
              choices: [
                { label: "Entrer avec eux", win: "La Brume s'écarte à peine. Au centre, un bouton de fleur énorme attend depuis un an de s'ouvrir." },
              ] },
            { type: "epreuve", title: "Le pont de pierre moussu",
              text: "Le dernier pont disparaît dans le vert. La mousse est glissante et la nuée tourne.",
              choices: [
                { label: "Avancer au son de ton souffle", stat: "calme", dc: 14, win: "La nuée se balance au même rythme que toi et ouvre un couloir clair jusqu'à l'autre rive.", fail: "Tu avances à quatre pattes, avec beaucoup de dignité. Nim, sur ton dos, donne la direction." },
                { label: "Guider Sauge et Ombelle au bras", stat: "force", dc: 15, win: "Chacun à un coude, vous passez d'un bloc. Aucun faux pas.", fail: "Vous glissez à trois et traversez sur les fesses. C'est plus rapide, et ils n'avaient pas ri ainsi depuis des années." },
              ] },
            { type: "rencontre", title: "Le vœu à défaire",
              text: "Sauge triture son chapeau devant le bouton. « Si on retire notre vœu, il y aura l'hiver. Et nous deux, on a moins de printemps devant que derrière. »",
              choices: [
                { label: "Les inviter à se dire ce qu'ils voient", stat: "lien", dc: 14, win: "Ils se racontent chaque saison vécue. À la fin, l'hiver leur manque presque : ils le passaient à deux.", fail: "Ils se disputent sur la date d'une grosse neige. La dispute dure, ravit tout le monde, et l'hiver gagne en charme." },
                { label: "Retrouver le carnet de semis", stat: "esprit", dc: 15, win: "À chaque page de printemps répond une page de gel. Sans l'un, aucune graine ne s'est levée. Ils relisent, émus.", fail: "Tu ouvres le carnet des cornichons. Toujours ces cornichons. Ombelle sort le bon de sa manche en riant." },
              ] },
            { type: "camp", title: "La dernière veille",
              text: "Tous les gardiens sont venus : le rocher, la grue, la carpe, le renard. On étale les nattes.",
              choices: [
                { label: "Attendre avec tout le monde", win: "Personne ne fait rien, et c'est très réussi. Nim trouve enfin sa rime et la garde pour demain." },
              ] },
            { type: "epreuve", title: "La cloche muette",
              text: "Il faut une note pour dire au jardin qu'il peut souffler. La cloche n'a plus de battant.",
              choices: [
                { label: "Improviser un battant", stat: "esprit", dc: 15, win: "Un galet, un fil de soie de l'araignée : le son est rond, long, parfait.", fail: "La cuillère à cornichons fait « tchac ». Au deuxième essai, avec le galet, c'est la bonne note." },
                { label: "La faire chanter à coups répétés", stat: "vitalite", dc: 16, win: "Du poing enveloppé d'un torchon, tu frappes avec patience. La cloche se réchauffe et chante.", fail: "Au trentième coup, tu as surtout faim. Ombelle te nourrit d'une boulette, et le trente et unième sonne." },
              ] },
            { type: "gardien", title: "Ouate, la Grande Brume",
              text: "La Brume enveloppe le bouton. « J'ai aidé à tout tenir. Si je lâche, ça tombe. » Sa voix traîne, lourde d'un an sans repos.",
              choices: [
                { label: "Souffler lentement devant elle", stat: "calme", dc: 17, win: "Elle t'imite. Son premier long soupir fait tomber un pétale, puis mille, et rien ne se brise.", fail: "Nim imite ton souffle et gonfle comme un ballon. La Brume pouffe, et le soupir sort tout seul." },
                { label: "Faire dire merci et au revoir aux aînés", stat: "lien", dc: 16, win: "« Tu peux poser ça, on s'en arrange à deux. » La Brume les regarde longtemps, puis s'étale comme un chat.", fail: "Sauge s'endort pendant son propre discours. La Brume le trouve très convaincant et l'imite." },
                { label: "Tenir le bouton pendant qu'elle lâche", stat: "force", dc: 15, win: "Tes mains prennent le relais, le temps qu'elle se retire. La fleur pèse moins qu'on croyait.", fail: "La fleur s'ouvre d'un coup et te coiffe d'un pétale géant. La Brume, rassurée de te voir rire, se couche." },
              ] },
          ]
        },
      ],
      end: "Le jardin souffle d'un coup, et tout fleurit de travers, en même temps. La Brume s'endort au creux d'un nénuphar, Sauge aussi, un peu plus loin. Nim compose un poème sur toi ; il a trois vers, et une faute."
    },
  };
})(window);
