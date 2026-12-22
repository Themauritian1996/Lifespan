/* Lifespan — anglais de la Chasse (quest.js, quest-app.js). Clé = texte français exact. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  Object.assign((LS.I18N_EN = LS.I18N_EN || {}), {
    // Buts
    'Bouger plus': 'Move more', 'Rester moins assis': 'Sit less', 'Mieux dormir': 'Sleep better', 'Fumer moins': 'Smoke less', 'Mieux manger': 'Eat better',
    'Moins de stress': 'Less stress', 'Plus de liens': 'More connection', 'Moins d\'écrans le soir': 'Fewer screens at night', 'Plus de force': 'More strength',
    'Vivre plus longtemps en bonne santé': 'Live longer in good health',
    // Monstres
    'Brume d\'inertie': 'Mist of Inertia', 'Golem du fauteuil': 'Armchair Golem', 'Hibou sans sommeil': 'Sleepless Owl', 'Dragon de fumée': 'Smoke Dragon', 'Roi Sirop': 'King Syrup',
    'Tempête intérieure': 'Inner Storm', 'Ombre solitaire': 'Lonely Shadow', 'Pieuvre aux écrans': 'Screen Octopus', 'Géant de rouille': 'Rust Giant', 'Voleur de temps': 'Time Thief',
    // Rencontre
    'Elle s\'étale sur le chemin et te chuchote de rester là. Un pas suffit à l\'éclaircir.': 'It spreads across the path and whispers that you should stay put. One step is enough to thin it.',
    'Fait de fauteuils et de mousse, il garde ta place bien au chaud. Lève-toi, il suivra.': 'Made of armchairs and moss, it keeps your seat nice and warm. Stand up and it will follow.',
    'Ses bougies brûlent encore et sa montre fêlée ne sait plus l\'heure. Montre-lui comment on se couche.': 'Its candles are still burning and its cracked watch has lost the hour. Show it how bedtime works.',
    'Tout de fumée et de braises, il s\'agite quand il est inquiet. Respire avec lui, doucement.': 'All smoke and embers, it stirs when it worries. Breathe with it, gently.',
    'Tout de sirop rose, il offre du sucre pour se faire des amis. Invite-le plutôt à ta table.': 'All pink syrup, he hands out sugar to make friends. Invite him to your table instead.',
    'Un cerf d\'orage aux bois d\'éclairs, qui porte trop de choses. Offre-lui une pause.': 'A storm stag with lightning antlers, carrying too much. Offer it a break.',
    'Un grand héron de brume, sa lanterne éteinte au bec, attend qu\'on lui dise bonjour. Un petit mot suffit.': 'A tall heron of mist, an unlit lantern in its beak, is waiting for a hello. A few words are enough.',
    'Des écrans bleus plein les bras, et bien sommeil. Aide-la à les éteindre un par un.': 'Her arms are full of blue screens, and she is so sleepy. Help her switch them off one by one.',
    'Une tortue géante, une épave rouillée pour carapace. Chaque effort l\'aide à se relever.': 'A giant turtle with a rusty shipwreck for a shell. Every effort helps it rise.',
    'Ce raton en cape prune a glissé quelques jours dans son sac de sabliers. Deux petits gestes et il te les rend.': 'This raccoon in a plum cape slipped a few days into his bag of hourglasses. Two small actions and he gives them back.',
    // À mi-chemin
    'La Brume s\'amincit : on voit déjà le sentier.': 'The Mist is thinning: the trail is already showing.', 'Le Golem se dégourdit, un coussin après l\'autre.': 'The Golem loosens up, one cushion at a time.', 'Le Hibou souffle une bougie et cligne d\'un œil.': 'The Owl blows out a candle and blinks one eye.',
    'Les braises du Dragon pâlissent, il souffle moins fort.': 'The Dragon\'s embers are fading, and it puffs more softly.', 'Le Roi Sirop pâlit : il devient moins collant.': 'King Syrup is getting paler, and less sticky.', 'Les éclairs de ses bois s\'espacent.': 'The lightning in its antlers is slowing down.',
    'Une étincelle s\'allume dans sa lanterne.': 'A spark lights up in its lantern.', 'Un premier écran devient une lanterne.': 'A first screen turns into a lantern.', 'La carapace grince déjà moins.': 'The shell already creaks less.', 'Le raton rouvre son sac de sabliers.': 'The raccoon opens his bag of hourglasses again.',
    // Presque
    'Il ne reste qu\'un petit nuage qui bâille.': 'Only a small yawning cloud is left.', 'Une première fleur pousse dans sa mousse.': 'A first flower is growing in its moss.', 'Une seule bougie brille encore, sa tête dodeline.': 'One candle still glows, and its head is nodding.',
    'Sa fumée blanchit, il devient tout léger.': 'Its smoke is turning white, and it feels so light.', 'On voit presque à travers lui, comme dans l\'eau claire.': 'You can almost see through him, like clear water.', 'Son pelage s\'éclaircit, l\'orage s\'éloigne.': 'Its coat is growing lighter as the storm moves away.',
    'Sa lanterne tremblote, presque rallumée.': 'Its lantern flickers, almost lit again.', 'Plus qu\'un écran bleu, et ses yeux se ferment.': 'One blue screen left, and her eyes are closing.', 'Des bourgeons percent sous la rouille.': 'Buds are pushing through the rust.', 'Il te tend déjà un sablier.': 'He is already handing you an hourglass.',
    // Victoire
    'La Brume s\'envole en rosée. Le chemin est à toi.': 'The Mist lifts into dew. The path is yours.', 'Le Golem devient une colline fleurie où l\'on aime marcher.': 'The Golem becomes a flowering hill, lovely to walk on.', 'La dernière bougie s\'éteint, le Hibou s\'endort.': 'The last candle goes out and the Owl falls asleep.',
    'Le Dragon devient un petit nuage blanc et flotte, tranquille.': 'The Dragon becomes a little white cloud and floats in peace.', 'Le Roi Sirop devient une goutte d\'eau couronnée de feuilles.': 'King Syrup becomes a drop of water crowned with leaves.', 'Le cerf devient tout blanc et s\'endort sous un arc-en-ciel.': 'The stag turns pure white and falls asleep under a rainbow.',
    'La lanterne se rallume : le héron n\'est plus seul.': 'The lantern glows again: the heron is no longer alone.', 'Tous ses écrans sont devenus des lanternes. La Pieuvre rêve.': 'All her screens have become lanterns. The Octopus is dreaming.', 'La carapace se couvre de fleurs, la tortue reprend sa route.': 'The shell is covered in flowers, and the turtle sets off again.', 'Le raton te rend tes sabliers et file en souriant.': 'The raccoon gives your hourglasses back and slips away smiling.',
    // Badges
    'Brume apaisée': 'Mist soothed', 'Golem apaisé': 'Golem soothed', 'Hibou apaisé': 'Owl soothed', 'Dragon apaisé': 'Dragon soothed', 'Roi Sirop apaisé': 'King Syrup soothed', 'Tempête apaisée': 'Storm soothed', 'Ombre apaisée': 'Shadow soothed', 'Pieuvre apaisée': 'Octopus soothed', 'Géant apaisé': 'Giant soothed', 'Voleur apaisé': 'Thief soothed',
    'Badge débloqué · Brume apaisée': 'Badge unlocked · Mist soothed', 'Badge débloqué · Golem apaisé': 'Badge unlocked · Golem soothed', 'Badge débloqué · Hibou apaisé': 'Badge unlocked · Owl soothed', 'Badge débloqué · Dragon apaisé': 'Badge unlocked · Dragon soothed', 'Badge débloqué · Roi Sirop apaisé': 'Badge unlocked · King Syrup soothed',
    'Badge débloqué · Tempête apaisée': 'Badge unlocked · Storm soothed', 'Badge débloqué · Ombre apaisée': 'Badge unlocked · Shadow soothed', 'Badge débloqué · Pieuvre apaisée': 'Badge unlocked · Octopus soothed', 'Badge débloqué · Géant apaisé': 'Badge unlocked · Giant soothed', 'Badge débloqué · Voleur apaisé': 'Badge unlocked · Thief soothed',
    // Gestes
    'Prendre l\'escalier une fois': 'Take the stairs once', 'Monter un seul étage': 'Climb just one floor', 'Marcher 10 min après un repas': 'Walk 10 min after a meal', 'Marcher 2 min': 'Walk 2 min',
    'Me lever une fois par heure': 'Stand up once an hour', 'Me lever une fois maintenant': 'Stand up once now', 'Me coucher à la même heure': 'Go to bed at the same time', 'Mettre une alarme « au lit »': 'Set a “bedtime” alarm',
    'Lire quelques pages avant de dormir': 'Read a few pages before sleep', 'Lire une page': 'Read one page', 'Écrans éteints 30 min avant de dormir': 'Screens off 30 min before sleep', 'Poser le téléphone hors de la chambre': 'Leave your phone outside the bedroom',
    '3 min de respiration lente': '3 min of slow breathing', 'Trois respirations lentes': 'Three slow breaths', 'Une cigarette de moins qu\'hier': 'One cigarette fewer than yesterday', 'Repousser une cigarette de 10 min': 'Delay one cigarette by 10 min',
    'Journée sans tabac': 'Smoke-free day', 'Repousser l\'envie de 10 min': 'Delay the craving by 10 min', 'Un légume à chaque repas': 'A vegetable at every meal', 'Ajouter un fruit à un repas': 'Add a piece of fruit to a meal',
    'De l\'eau à table': 'Water with meals', 'Boire un verre d\'eau': 'Drink a glass of water', 'Écrire un mot à un proche': 'Write to someone close', 'Envoyer un simple bonjour': 'Send a simple hello',
    'Appeler ou voir quelqu\'un': 'Call or see someone', 'Proposer un moment à quelqu\'un': 'Suggest a moment together', '5 squats à côté d\'une chaise': '5 squats next to a chair', 'Se lever deux fois d\'une chaise': 'Stand up from a chair twice',
    // Gains
    'Monstre apaisé': 'Monster at peace', 'Un peu, c\'est déjà ça': 'A little already counts', 'À moitié, bien joué': 'Halfway, well done'
  });
})(typeof window !== 'undefined' ? window : globalThis);
