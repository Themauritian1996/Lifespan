/* Lifespan — Le Maître du jeu : une quête bonus par jour (docs/CONTRATS-CAMP.md, tâche C).
   prof.game.gm = { v:1, q:{ day, by, meta, bi? | lang,title,text,choices }, done:{ day, i, die, total, dc, result, item }, hist:[≤30 { d, r }] }.
   Coûte 1 action, se joue avec LS.Adventure.check, récompense par LS.Adventure.loot. Jamais d'XP. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  const plain = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
  const obj = (o) => (plain(o) ? o : {});
  const own = (o, k) => plain(o) && typeof k === 'string' && k !== '__proto__' && Object.prototype.hasOwnProperty.call(o, k);
  const isDay = (k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && !isNaN(Date.parse(k));
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const RESULTS = ['crit', 'win', 'fail', 'fumble'];

  /* ---------- Banque locale : [univers, [titre, texte], [choix : stat, dc, fr:[geste, réussite, échec], en:[…]]] ---------- */
  const Q = (meta, fr, en, ...c) => ({ meta, fr: { title: fr[0], text: fr[1], choices: c.map((x) => ({ label: x[2][0], stat: x[0], dc: x[1], win: x[2][1], fail: x[2][2] })) }, en: { title: en[0], text: en[1], choices: c.map((x) => ({ label: x[3][0], stat: x[0], dc: x[1], win: x[3][1], fail: x[3][2] })) } });
  const BANK = [
    Q('classic', ['La règle qui rétrécit', 'La grande règle d\'Oudine a rétréci sous la pluie. Plus rien ne mesure ce qu\'il devrait.'], ['The shrinking ruler', 'Oudine\'s long ruler shrank in the rain. Nothing measures what it should any more.'],
      ['esprit', 11, ['Calculer l\'écart', 'Ton calcul tombe juste. Oudine le recopie sur sa manchette.', 'Tu trouves une réponse en sabliers et demi. C\'est poétique, au moins.'], ['Work out the difference', 'Your sum is spot on. Oudine copies it onto her cuff.', 'Your answer comes out in egg timers and a half. Poetic, at least.']],
      ['force', 10, ['L\'étirer doucement', 'La règle soupire et reprend sa longueur.', 'Elle s\'étire d\'un côté et se tortille de l\'autre, comme un chat au réveil.'], ['Stretch it gently', 'The ruler sighs and returns to its full length.', 'It stretches at one end and curls at the other, like a waking cat.']]),
    Q('classic', ['Le nuage sur la balance', 'Un petit nuage s\'est assis sur la balance de la place et refuse d\'en descendre.'], ['A cloud on the scales', 'A small cloud has sat down on the market scales and will not get off.'],
      ['calme', 10, ['T\'asseoir près de lui', 'Au bout d\'un moment, il te confie qu\'il avait le vertige. Vous descendez ensemble.', 'Tu t\'assoupis avant lui. Il te couvre d\'un peu de brume, gentiment.'], ['Sit beside it', 'After a while it admits it was afraid of heights. You climb down together.', 'You doze off first. It kindly tucks you in with a little mist.']],
      ['lien', 11, ['Appeler ses cousins', 'Trois nuages arrivent et l\'emmènent jouer au-dessus de la colline.', 'Les cousins viennent, et s\'assoient aussi. La balance est très entourée.'], ['Call its cousins', 'Three clouds arrive and take it off to play above the hill.', 'The cousins come, and sit down too. The scales are very popular.']]),
    Q('classic', ['L\'encre envolée', 'Les chiffres du grand registre se sont envolés comme des moucherons au-dessus du pré.'], ['The runaway ink', 'The numbers in the great ledger have flown off like gnats over the meadow.'],
      ['vigueur', 11, ['Les poursuivre au filet', 'Tu les ramènes tous, même le sept, qui courait très vite.', 'Le filet revient avec un huit et beaucoup de pâquerettes.'], ['Chase them with a net', 'You bring every one back, even the seven, which was very fast.', 'The net comes back with an eight and a lot of daisies.']],
      ['calme', 12, ['Attendre qu\'ils se posent', 'Un à un, ils regagnent leurs lignes, dans le bon ordre.', 'Ils se posent sur ton nez. C\'est flatteur, mais peu pratique.'], ['Wait for them to land', 'One by one they return to their lines, in the right order.', 'They land on your nose. Flattering, but not very useful.']]),
    Q('classic', ['La pendule enrhumée', 'La pendule de la mairie éternue à chaque quart d\'heure et fait sursauter les canards.'], ['The sneezing clock', 'The town hall clock sneezes every quarter hour and startles the ducks.'],
      ['vitalite', 10, ['Lui préparer une tisane', 'La vapeur monte jusqu\'aux rouages. La pendule ronronne de contentement.', 'La tisane était trop parfumée : la pendule sonne treize, l\'air enchantée.'], ['Brew it a herbal tea', 'The steam drifts up to the cogs. The clock purrs with contentment.', 'The tea was rather strong: the clock strikes thirteen, looking delighted.']],
      ['esprit', 12, ['Chercher le courant d\'air', 'Une lucarne était restée ouverte. Tu la fermes, et tout se tait.', 'Tu fermes la mauvaise fenêtre. La pendule éternue avec plus d\'écho.'], ['Find the draught', 'A skylight had been left open. You close it and all goes quiet.', 'You close the wrong window. The clock now sneezes with more echo.']]),
    Q('tower', ['La marche qui chante', 'Au troisième palier, une marche chante faux dès qu\'on la touche. Les voisins n\'en peuvent plus.'], ['The singing step', 'On the third landing, a step sings out of tune whenever anyone touches it. The neighbours are at their wits\' end.'],
      ['lien', 10, ['Chanter avec elle', 'En duo, elle trouve la note. Les voisins ouvrent leurs portes pour écouter.', 'Vous chantez faux à deux. C\'est deux fois plus joyeux.'], ['Sing along', 'As a duet, it finds the note. Neighbours open their doors to listen.', 'Now two of you are out of tune. It is twice as cheerful.']],
      ['force', 11, ['Resserrer la pierre', 'La pierre se cale avec un « clac » satisfait.', 'La pierre glisse et chante maintenant en canon.'], ['Wedge the stone', 'The stone settles with a satisfied clack.', 'The stone slips and now sings in rounds.']]),
    Q('tower', ['Le courrier du sommet', 'Une lettre pour le dernier étage attend depuis des années au rez-de-chaussée.'], ['Mail for the top floor', 'A letter for the highest floor has been waiting downstairs for years.'],
      ['vigueur', 12, ['La monter toi-même', 'Tout en haut, une vieille dame la serre contre elle et t\'offre un biscuit.', 'Tu t\'arrêtes à mi-chemin. Une hirondelle propose de finir la tournée.'], ['Carry it up yourself', 'At the very top, an old lady holds it close and gives you a biscuit.', 'You stop halfway. A swallow offers to finish the round.']],
      ['esprit', 10, ['Réparer le monte-lettres', 'La poulie tourne, la lettre s\'envole, une clochette répond là-haut.', 'Le monte-lettres repart, à l\'envers. La lettre visite la cave.'], ['Fix the letter lift', 'The pulley turns, up goes the letter, and a little bell answers above.', 'The lift starts up, backwards. The letter tours the cellar.']]),
    Q('tower', ['Les lanternes boudeuses', 'Les lanternes de l\'escalier se sont éteintes. Elles disent qu\'on ne les regarde jamais.'], ['The sulking lanterns', 'The staircase lanterns have gone out. They say nobody ever looks at them.'],
      ['calme', 11, ['Les contempler une à une', 'Flattées, elles se rallument plus dorées qu\'avant.', 'Tu regardes si longtemps qu\'elles deviennent timides.'], ['Admire them one by one', 'Flattered, they light up more golden than before.', 'You gaze so long that they turn shy.']],
      ['lien', 11, ['Réunir l\'étage pour elles', 'Tout le monde applaudit. L\'escalier brille jusqu\'en bas.', 'Seul le chat vient. Une lanterne s\'en contente.'], ['Gather the whole floor', 'Everyone applauds. The stairs shine all the way down.', 'Only the cat turns up. One lantern settles for that.']]),
    Q('tower', ['Le géranium du palier', 'Un géranium a tant poussé qu\'il barre la porte du boulanger.'], ['The landing geranium', 'A geranium has grown so big that it blocks the baker\'s door.'],
      ['force', 10, ['Déplacer le grand pot', 'Le pot pivote, la porte s\'ouvre, l\'odeur du pain dévale les marches.', 'Le pot ne bouge pas, mais tu repars avec une fleur à l\'oreille.'], ['Shift the big pot', 'The pot swings round, the door opens, and the smell of bread tumbles down the stairs.', 'The pot stays put, but you leave with a flower behind your ear.']],
      ['vitalite', 11, ['Le tailler avec patience', 'Branche après branche, le passage se dégage. Le boulanger t\'offre une miche.', 'Tu tailles un joli cœur au milieu. On passe à quatre pattes.'], ['Trim it patiently', 'Branch by branch the way clears. The baker gives you a loaf.', 'You trim a lovely heart shape in the middle. People crawl through.']]),
    Q('trail', ['La borne perdue', 'Une borne kilométrique ne sait plus où elle habite et demande son chemin.'], ['The lost milestone', 'A milestone no longer knows where it lives and is asking for directions.'],
      ['esprit', 11, ['Lire la carte avec elle', 'Vous trouvez son trou, bien au chaud entre deux fougères.', 'Vous lisez la carte à l\'envers. La borne découvre la mer, ravie.'], ['Read the map together', 'You find her spot, snug between two ferns.', 'You read the map upside down. The milestone discovers the sea, delighted.']],
      ['force', 11, ['La porter chez elle', 'Posée, elle pousse un soupir de pierre heureuse.', 'Elle est plus lourde que prévu. Vous faites des haltes et des confidences.'], ['Carry her home', 'Set down at last, she gives a happy stony sigh.', 'She is heavier than expected. You take breaks and swap secrets.']]),
    Q('trail', ['Le pont des grenouilles', 'Les grenouilles tiennent conseil au milieu du pont et personne ne passe.'], ['The frog bridge', 'The frogs are holding a council in the middle of the bridge and nobody can cross.'],
      ['lien', 12, ['Négocier un couloir', 'Accordé, à condition de saluer la doyenne. Tu salues très bien.', 'On te nomme secrétaire de séance. La réunion est longue.'], ['Negotiate a passage', 'Granted, provided you greet the eldest. You greet her beautifully.', 'You are appointed secretary. It is a long meeting.']],
      ['vigueur', 10, ['Sauter de pierre en pierre', 'Tu traverses le ruisseau avec élégance. Ovation des grenouilles.', 'Un pied mouillé. La doyenne te prête une feuille pour l\'essuyer.'], ['Hop across the stones', 'You cross the stream with style. The frogs give an ovation.', 'One wet foot. The eldest lends you a leaf to dry it.']]),
    Q('trail', ['La gourde bavarde', 'Au refuge, une gourde oubliée raconte sans arrêt les voyages de son ancien porteur.'], ['The chatty flask', 'At the hut, a forgotten flask keeps recounting its former owner\'s travels.'],
      ['calme', 10, ['L\'écouter jusqu\'au bout', 'La dernière histoire indique un raccourci et un coin à myrtilles.', 'Tu décroches au douzième col. Elle recommence, sans rancune.'], ['Hear it out', 'The last tale reveals a shortcut and a bilberry patch.', 'You drift off at the twelfth mountain pass. It starts over, no hard feelings.']],
      ['vitalite', 11, ['La remplir à la source', 'L\'eau fraîche la calme. Elle te remercie d\'un glouglou.', 'La source est loin, la gourde commente chaque pas.'], ['Fill it at the spring', 'The cool water soothes it. It gurgles its thanks.', 'The spring is far, and the flask comments on every step.']]),
    Q('trail', ['Le cerf-volant accroché', 'Un cerf-volant rouge s\'est pris au sommet du grand pin. Une enfant attend, le fil à la main.'], ['The snagged kite', 'A red kite is caught at the top of the tall pine. A child waits, string in hand.'],
      ['vigueur', 12, ['Grimper dans le pin', 'Le voilà libre. L\'enfant court, et toute la vallée lève les yeux.', 'Tu montes à mi-hauteur. La vue est belle, le vent finit le travail demain.'], ['Climb the pine', 'Free at last. The child runs, and the whole valley looks up.', 'You get halfway. Lovely view; the wind will finish the job tomorrow.']],
      ['esprit', 11, ['Attendre le bon vent', 'Tu donnes le signal au bon instant. Le cerf-volant se détache seul.', 'Le signal était pour un autre vent. L\'enfant rit quand même.'], ['Wait for the right gust', 'You call it at just the right moment. The kite slips free on its own.', 'That was the signal for a different wind. The child laughs anyway.']]),
    Q('space', ['La comète frileuse', 'Une petite comète grelotte près de ton hublot. Sa queue fait des nœuds.'], ['The chilly comet', 'A little comet is shivering by your porthole. Its tail is all in knots.'],
      ['lien', 10, ['Lui parler à la radio', 'Réchauffée par la conversation, elle repart en filant tout droit.', 'La radio grésille. Elle comprend « bonne nuit » et s\'endort contre la coque.'], ['Chat over the radio', 'Warmed by the talk, she sails off in a straight line.', 'The radio crackles. She hears "good night" and dozes off against the hull.']],
      ['calme', 11, ['Démêler sa queue', 'Nœud après nœud, la lumière se déplie.', 'Tu inventes un nouveau nœud. Elle le trouve très chic.'], ['Untangle her tail', 'Knot by knot, the light unfurls.', 'You invent a new knot. She thinks it very smart.']]),
    Q('space', ['La lune de travers', 'Une lune minuscule penche et verse sa poussière dans l\'allée des satellites.'], ['The tilted moon', 'A tiny moon is leaning and spilling dust into satellite lane.'],
      ['force', 12, ['La redresser à l\'épaule', 'Elle retrouve son aplomb et te fait un clin de cratère.', 'Elle penche de l\'autre côté. Les satellites font le tour.'], ['Shoulder it upright', 'It finds its balance and gives you a craterly wink.', 'Now it leans the other way. The satellites go round.']],
      ['esprit', 11, ['Calculer un contrepoids', 'Un vieux bol bien placé, et la voilà droite.', 'Ton calcul est juste pour une autre lune. Tu le gardes au cas où.'], ['Calculate a counterweight', 'One old bowl in the right place, and it stands straight.', 'Your sums are right for a different moon. You keep them just in case.']]),
    Q('space', ['Le potager en apesanteur', 'Les radis de la station flottent partout, très fiers de leur liberté.'], ['The floating garden', 'The station radishes are drifting everywhere, very proud of their freedom.'],
      ['vigueur', 11, ['Les rattraper au vol', 'Douze radis, douze prises. L\'équipage applaudit à six mains.', 'Tu finis au plafond avec trois radis. La vue est instructive.'], ['Catch them in mid-air', 'Twelve radishes, twelve catches. The crew applauds with all six hands.', 'You end up on the ceiling with three radishes. An instructive view.']],
      ['vitalite', 10, ['Préparer une salade', 'Attirés par la vinaigrette, ils se posent d\'eux-mêmes.', 'La vinaigrette flotte aussi. C\'est un dîner en trois dimensions.'], ['Toss a salad', 'Lured by the dressing, they settle of their own accord.', 'The dressing floats too. Dinner in three dimensions.']]),
    Q('space', ['Le signal mystérieux', 'Ta radio répète trois notes, venues d\'une petite planète sans nom.'], ['The mystery signal', 'Your radio keeps playing three notes from a small unnamed planet.'],
      ['esprit', 12, ['Déchiffrer les notes', 'C\'est une invitation à goûter. Tu réponds oui, en trois notes.', 'Tu comprends « chaussette ». Tu en envoies une, on ne sait jamais.'], ['Decode the notes', 'It is an invitation to tea. You say yes, in three notes.', 'You make out "sock". You send one over, just in case.']],
      ['lien', 11, ['Répondre en chantant', 'La planète reprend en chœur. Te voilà membre honoraire.', 'Ta voix déraille. La planète, polie, déraille aussi.'], ['Sing back', 'The whole planet joins in. You are now an honorary member.', 'Your voice cracks. Out of politeness, the planet cracks too.']]),
    Q('garden', ['L\'escargot pressé', 'Pour la première fois de sa vie, un escargot est en retard. Il doit traverser le potager.'], ['The snail in a hurry', 'For the first time in his life a snail is running late. He has to cross the vegetable patch.'],
      ['vigueur', 10, ['Courir avec lui en paume', 'Il arrive en avance et ne sait plus quoi faire de tout ce temps.', 'Tu trébuches sur un chou. Il dit que le détour valait la peine.'], ['Run with him in your palm', 'He arrives early and has no idea what to do with all that time.', 'You trip over a cabbage. He says the detour was worth it.']],
      ['calme', 10, ['Lui apprendre à respirer', 'Il comprend qu\'on peut être en retard avec grâce.', 'Il rentre dans sa coquille pour réfléchir. Longtemps.'], ['Teach him to breathe', 'He learns that one can be late gracefully.', 'He withdraws into his shell to think it over. At length.']]),
    Q('garden', ['L\'arrosoir percé', 'Le vieil arrosoir pleure par tous ses trous et les semis attendent.'], ['The leaky watering can', 'The old watering can is weeping from every hole, and the seedlings are waiting.'],
      ['esprit', 11, ['Boucher les trous', 'Un peu de cire et de malice, et il tient. Il en fredonne.', 'Tu en bouches six. Le septième arrose tes souliers.'], ['Plug the holes', 'A bit of wax and cunning, and it holds. It hums with joy.', 'You plug six. The seventh waters your shoes.']],
      ['force', 10, ['Porter les seaux', 'Chaque rang a bu. Les feuilles se redressent pour te remercier.', 'La moitié du seau finit dans tes bottes. Les semis partagent.'], ['Carry buckets instead', 'Every row has had a drink. The leaves lift to thank you.', 'Half the bucket ends up in your boots. The seedlings share.']]),
    Q('garden', ['L\'épouvantail timide', 'L\'épouvantail n\'ose plus regarder les oiseaux dans les yeux. Il voudrait des amis.'], ['The shy scarecrow', 'The scarecrow can no longer look the birds in the eye. He would like some friends.'],
      ['lien', 11, ['Faire les présentations', 'Un rouge-gorge s\'installe sur son chapeau. C\'est le début de tout.', 'Tu confonds les prénoms. Les oiseaux rient, et lui aussi, un peu.'], ['Make introductions', 'A robin settles on his hat. It is the start of everything.', 'You mix up the names. The birds laugh, and so does he, a little.']],
      ['vitalite', 11, ['Préparer des graines à offrir', 'Le goûter fait sensation. Tout le bocage revient demain.', 'Les mulots arrivent les premiers. Ce sont des amis aussi.'], ['Put out seeds to share', 'The snack is a sensation. The whole hedgerow is coming back tomorrow.', 'The field mice get there first. They count as friends too.']]),
    Q('garden', ['La courge géante', 'Une courge a roulé contre la porte de la serre. Elle ronfle.'], ['The giant squash', 'A squash has rolled against the greenhouse door. It is snoring.'],
      ['force', 12, ['La rouler au soleil', 'Elle s\'installe au chaud et fait de beaux rêves orange.', 'Elle roule dans l\'autre sens et t\'emmène faire un tour.'], ['Roll it into the sun', 'It settles in the warmth and dreams lovely orange dreams.', 'It rolls the other way and takes you for a ride.']],
      ['calme', 10, ['La bercer pour passer', 'Elle se retourne en soupirant et libère la porte.', 'Ta berceuse endort aussi les tomates.'], ['Lull it and slip by', 'It turns over with a sigh and frees the door.', 'Your lullaby sends the tomatoes to sleep too.']]),
    Q('*', ['La chaussette voyageuse', 'Une chaussette solitaire te demande de l\'aider à retrouver sa jumelle.'], ['The travelling sock', 'A lone sock asks you to help find her twin.'],
      ['esprit', 10, ['Mener l\'enquête', 'La jumelle dormait dans une théière. Retrouvailles en laine.', 'Tu trouves un gant. Ils décident de faire connaissance.'], ['Investigate', 'The twin was asleep in a teapot. A woolly reunion.', 'You find a glove. They decide to get acquainted.']],
      ['vigueur', 10, ['Fouiller partout', 'Sous la troisième pierre, la voilà !', 'Tu retournes tout et retrouves surtout des boutons.'], ['Search everywhere', 'Under the third stone, there she is!', 'You turn everything over and mostly find buttons.']]),
    Q('*', ['Le vent qui a oublié', 'Le vent ne sait plus de quel côté souffler et tourne en rond devant ta porte.'], ['The forgetful wind', 'The wind has forgotten which way to blow and is going round in circles at your door.'],
      ['calme', 11, ['Souffler avec lui', 'Il retrouve son rythme et te salue d\'une bourrasque douce.', 'Vous tournez à deux. C\'est étourdissant et plutôt drôle.'], ['Breathe along with it', 'It finds its rhythm and thanks you with a gentle gust.', 'Now you both go in circles. Dizzying and rather funny.']],
      ['vigueur', 11, ['Lui montrer le chemin', 'Tu cours vers l\'ouest, il te suit en riant.', 'Il te suit jusque chez toi et range tes papiers à sa façon.'], ['Show it the way', 'You run west and it follows, laughing.', 'It follows you home and reorganises your papers its own way.']]),
    Q('*', ['La recette à trous', 'Une cuisinière a perdu un ingrédient de sa soupe de fête. Les invités arrivent.'], ['The recipe with a gap', 'A cook has lost an ingredient for the feast soup. The guests are on their way.'],
      ['vitalite', 11, ['Goûter et deviner', 'Du persil ! La fête est sauvée et tu as la première louche.', 'Tu proposes de la cannelle. La soupe devient un dessert audacieux.'], ['Taste and guess', 'Parsley! The feast is saved and you get the first ladle.', 'You suggest cinnamon. The soup becomes a daring dessert.']],
      ['lien', 10, ['Demander aux voisins', 'Chacun apporte un brin de quelque chose. La soupe n\'a jamais été si bonne.', 'Les voisins discutent si bien qu\'on oublie la soupe.'], ['Ask the neighbours', 'Everyone brings a sprig of something. The soup has never been better.', 'The neighbours chat so well that the soup is forgotten.']]),
    Q('*', ['Le banc qui penche', 'Le banc où les gens se confient penche tant qu\'on en glisse au milieu d\'une phrase.'], ['The wonky bench', 'The bench where people share their troubles leans so much that they slide off mid-sentence.'],
      ['force', 10, ['Caler le pied', 'Droit comme un i. Deux vieux amis s\'y retrouvent aussitôt.', 'Il penche maintenant dans les deux sens. On se tient par le bras.'], ['Prop up the leg', 'Perfectly level. Two old friends sit down at once.', 'It now wobbles both ways. People hold on to each other.']],
      ['lien', 11, ['T\'asseoir en contrepoids', 'La personne à côté de toi finit enfin son histoire, et va mieux.', 'Vous glissez ensemble, et ça fait une très bonne histoire.'], ['Sit as a counterweight', 'The person beside you finishes their story at last, and feels better.', 'You slide off together, which makes a very good story.']]),
    Q('*', ['Le rêve égaré', 'Un rêve s\'est échappé d\'une fenêtre. Il a la forme d\'un poisson doré.'], ['The stray dream', 'A dream has slipped out of a window. It is shaped like a golden fish.'],
      ['calme', 12, ['Le laisser venir à toi', 'Il se pose dans tes mains, puis rentre se coucher.', 'Il fait trois tours et repart visiter le voisinage.'], ['Let it come to you', 'It settles in your hands, then goes back to bed.', 'It circles three times and goes off to see the neighbourhood.']],
      ['esprit', 11, ['Trouver à qui il est', 'Une petite fille dormait, sourcils froncés. Elle sourit maintenant.', 'Tu frappes chez le meunier. Il garde le rêve à dîner.'], ['Find its owner', 'A little girl was frowning in her sleep. Now she smiles.', 'You knock at the miller\'s. He keeps the dream for supper.']])
  ];

  /* ---------- État ---------- */
  function read(prof) {
    const g = obj(obj(obj(prof).game).gm), AI = LS.AI, A = LS.Adventure;
    let q = null;
    const s = obj(g.q);
    if (isDay(s.day)) {
      const meta = A && A.METAS.includes(s.meta) ? s.meta : 'classic';
      if (s.by === 'ai' && AI) { const p = AI.parseQuest(JSON.stringify({ title: s.title, text: s.text, choices: s.choices })); if (p) q = Object.assign({ day: s.day, by: 'ai', meta, lang: s.lang === 'en' ? 'en' : 'fr' }, p); }
      else if (Number.isInteger(s.bi) && BANK[s.bi]) q = { day: s.day, by: 'app', meta, bi: s.bi };
    }
    const d = obj(g.done), int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
    const done = isDay(d.day) && int(d.i, 0, 2) && int(d.die, 1, 20) && int(d.total, -20, 60) && int(d.dc, 2, 25) && RESULTS.includes(d.result)
      ? { day: d.day, i: d.i, die: d.die, total: d.total, dc: d.dc, result: d.result, item: A && own(A.ITEM, d.item) ? d.item : null } : null;
    const hist = (Array.isArray(g.hist) ? g.hist : []).filter((h) => plain(h) && isDay(h.d) && RESULTS.includes(h.r)).map((h) => ({ d: h.d, r: h.r })).slice(-30);
    return { v: 1, q, done, hist };
  }
  const write = (prof, gm) => { if (!plain(prof.game)) prof.game = {}; prof.game.gm = gm; return gm; };
  const view = (q, lang) => (q.by === 'ai' ? q : BANK[q.bi][lang === 'en' ? 'en' : 'fr']);
  // Aujourd'hui : quête tirée (ou non) et résultat (ou non). Une quête par jour : jamais remplacée.
  function today(prof, now) {
    const s = read(prof), day = LS.Adventure.dk(now), played = s.hist.some((h) => h.d === day);
    // hist : horloge reculée puis remise, la journée déjà jouée ne se rejoue pas
    const done = s.done && s.done.day === day ? s.done : played ? { day } : null;
    return { q: s.q && s.q.day === day && !(played && done.i == null) ? s.q : null, done };
  }
  function bankIndex(prof, now) {
    const meta = LS.Adventure.metaOf(prof), list = BANK.map((q, i) => i).filter((i) => BANK[i].meta === meta || BANK[i].meta === '*');
    return list[(Math.round(Date.parse(LS.Adventure.dk(now) + 'T00:00:00Z') / 864e5) + hash(String(obj(prof).id || ''))) % list.length];
  }
  // story : quête de l'IA déjà validée ; sans elle, la banque locale
  function start(prof, now, story, lang) {
    const t = today(prof, now);
    if (t.q || t.done) return t.q;
    const day = LS.Adventure.dk(now), meta = LS.Adventure.metaOf(prof), s = read(prof);
    s.q = story ? { day, by: 'ai', meta, lang: lang === 'en' ? 'en' : 'fr', title: story.title, text: story.text, choices: story.choices } : { day, by: 'app', meta, bi: bankIndex(prof, now) };
    write(prof, s);
    return s.q;
  }
  // Le résultat est écrit ici, avant toute animation
  function play(prof, index, rng, now) {
    const A = LS.Adventure, t = today(prof, now);
    if (t.done) return { ok: false, reason: 'done' };
    const c = t.q && view(t.q, 'fr').choices[index];
    if (!c) return { ok: false, reason: 'choice' };
    if (A.state(prof, now).actions < 1) return { ok: false, reason: 'actions' };
    const dc = A.dcOf(prof, c.dc, now), k = A.check({ stat: c.stat, dc, prof, rng, now });
    // L'Aventure n'expose pas de dépense : même effet que dans choose() (1 action, effets en cours usés d'un jet)
    const adv = A.clean(prof, now);
    adv.spent++;
    adv.fx = adv.fx.map((f) => ({ id: f.id, n: f.n - 1 })).filter((f) => f.n > 0);
    const win = k.result === 'win' || k.result === 'crit';
    const item = k.result === 'fumble' ? null : A.loot(prof, rng, win ? undefined : { commun: 100 }, now).id;
    const s = read(prof);
    s.done = { day: A.dk(now), i: index, die: k.die, total: k.total, dc, result: k.result, item };
    s.hist = s.hist.concat({ d: s.done.day, r: k.result }).slice(-30);
    write(prof, s);
    return Object.assign({ ok: true }, s.done);
  }
  // Contexte envoyé à l'IA : univers, région, 3 derniers événements (titres du jeu), idée libre
  function aiData(prof, idea, now) {
    const A = LS.Adventure, st = A.state(prof, now), u = LS.AdventureData && LS.AdventureData[st.meta], reg = u && u.regions[st.region];
    const events = st.log.filter((l) => l.at).slice(-3).map((l) => { const n = A.nodeOf(l.m, l.at); return n ? n.title : ''; });
    return LS.AI.questData({ universe: u && u.title, region: reg && reg.name, events, idea, name: prof.name });
  }
  LS.Maitre = { BANK, read, today, start, play, view, aiData, bankIndex };

  /* ---------- Écran ---------- */
  const APP = LS.app;
  if (!APP || !APP.camp) return;
  const esc = (s) => APP.esc(s);
  const lang = () => (LS.i18n && LS.i18n.lang === 'en' ? 'en' : 'fr');
  const still = () => !!(APP.reducedMotion && APP.reducedMotion());
  const STAT = { vigueur: 'Vigueur', force: 'Force', vitalite: 'Vitalité', esprit: 'Esprit', calme: 'Calme', lien: 'Lien' };
  const RES = { crit: 'Réussite éclatante !', win: 'Réussi !', fail: 'Raté, mais en douceur', fumble: 'Complication…' };
  const D20 = '<svg viewBox="0 0 100 100" aria-hidden="true"><path class="rc-face" d="M50 4 91 27v46L50 96 9 73V27z"/><path d="M50 22 76 68H24zM50 4v18M91 27 76 68 91 73M9 27l15 41L9 73M24 68l26 28 26-28M9 27l41-5 41 5"/></svg>';
  const die = (n, result) => `<div class="rc-die" data-r="${result || ''}" data-notr>${D20}<b>${n}</b></div>`;
  let idea = '', ideaOf = null; // idée en cours, jamais montrée à un autre profil

  function resultHtml(v, d) {
    const c = v.choices[d.i] || v.choices[0], it = d.item && LS.Adventure.ITEM[d.item], win = d.result === 'win' || d.result === 'crit';
    return `<div class="rc-result" data-r="${d.result}">${die(d.die, d.result)}<h3 class="rc-h" tabindex="-1">${RES[d.result]}</h3>
      <p class="rc-sum"><span>Total</span> <b data-notr>${d.total}</b> · <span>il fallait</span> <b data-notr>${d.dc}</b></p>
      <p class="rc-story" data-notr>${esc(win ? c.win : c.fail)}</p>${it ? `<div class="rc-item"><span class="small">Dans ton sac :</span> <b>${it.name}</b> <span class="small">${it.text}</span></div>` : ''}
      <p class="rc-note">Une nouvelle quête t'attendra demain.</p></div>`;
  }
  function open(prof, note) {
    if (ideaOf !== prof.id) { idea = ''; ideaOf = prof.id; }
    const A = LS.Adventure, now = new Date(), ai = APP.aiReady ? APP.aiReady() : { ready: false };
    let t = today(prof, now);
    if (!t.q && !t.done && !ai.ready) { start(prof, now); APP.store.save(); t = today(prof, now); }
    const st = A.state(prof, now);
    let body;
    if (!t.q && !t.done) {
      body = `<p class="rc-story">Le Maître du jeu taille sa plume. Souffle-lui une idée, ou pioche dans son carnet.</p>
        <label class="rc-label" for="rc-idea">Une idée pour aujourd'hui (facultatif)</label><input id="rc-idea" type="text" maxlength="${LS.AI.IDEA_MAX}" value="${esc(idea)}" autocomplete="off" placeholder="Ex. : un phare, un renard, une fête au village">
        <p class="rc-sent"><span>Envoyé à</span> <span data-notr>${esc(ai.provider)}</span><span> : l'univers, la région, les titres de tes 3 dernières étapes et ton idée. Jamais ton nom, ton âge ni tes données de santé.</span></p>
        <details class="rc-data"><summary>Voir les données exactes</summary><pre data-notr></pre></details><p class="rc-msg" role="alert"></p>
        <div class="rc-acts"><button type="button" class="gf-btn" data-make="ai">Inventer avec l'IA</button><button type="button" class="gf-btn alt" data-make="app">Quête du carnet</button></div>`;
    } else if (!t.q) {
      body = '<p class="rc-story">La quête du jour est faite. Une nouvelle t\'attendra demain.</p>';
    } else {
      const v = view(t.q, lang());
      const choice = (c, i) => { const k = A.chance(prof, c.stat, c.dc); return `<button type="button" class="gf-btn alt rc-choice" data-c="${i}"${st.actions ? '' : ' disabled'}><span data-notr>${esc(c.label)}</span><span class="rc-odds"><b>${STAT[c.stat]}</b> <span data-notr>· ${k.pct} %</span></span></button>`; };
      body = `<div class="cb-cine"><div class="rc-plate" data-plate></div><div class="cb-panel">${note ? `<p class="rc-note" role="status">${esc(note)}</p>` : ''}<h3 class="rc-title" data-notr>${esc(v.title)}</h3><p class="rc-story" data-notr>${esc(v.text)}</p>
        <div data-zone>${t.done ? resultHtml(v, t.done) : `<div class="rc-choices">${v.choices.map(choice).join('')}</div><p class="rc-cost">${st.actions ? `<span>Coûte 1 action.</span> <span>Il t'en reste</span> <b data-notr>${st.actions}</b>` : `<span>Pas d'action pour le moment : un objectif réel t'en redonnera.</span> <b data-notr>${st.xpToNext} XP</b>`}</p>`}</div><p class="sr-only" aria-live="assertive" data-live></p></div></div>`;
    }
    const back = APP.sheet('Le Maître du jeu', `<div class="gf rc">${body}</div>`), box = back.querySelector('.rc'), q = (s) => back.querySelector(s);
    if (t.q) LS.Chronique.mountPlate(q('[data-plate]'), ['adv/' + t.q.meta + '/0', 'adv/rencontre', 'garden', 'tower']);
    const C = APP.combat, resume = C && t.q && !t.done && st.actions ? C.hold(q('[data-plate]')) : () => {}; // arrêt sur image pendant le choix
    if (!back.contains(document.activeElement)) { const h = q('.rc-h, .rc-title, .rc-story'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
    const preview = () => { const pre = q('.rc-data pre'); if (pre && !t.q) pre.textContent = JSON.stringify(aiData(prof, idea), null, 2); };
    preview();
    const input = q('#rc-idea'); if (input) input.addEventListener('input', () => { idea = input.value; preview(); });
    let busy = false;
    box.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled || busy) return;
      if (b.dataset.make) {
        let story = null, fail = '';
        if (b.dataset.make === 'ai') {
          if (LS.AI.cleanIdea(idea, prof.name) === null) { q('.rc-msg').textContent = 'Garde ton idée dans le monde du jeu : rien sur la santé, et aucun renseignement personnel.'; return; }
          busy = true; q('.rc-msg').textContent = 'La plume réfléchit…';
          const r = await APP.aiCall('maitre', aiData(prof, idea), {});
          busy = false;
          if (!back.isConnected || APP.active() !== prof) return;
          if (r.ok) story = r.quest;
          else if (r.code === 'declined' || r.code === 'inflight') { q('.rc-msg').textContent = r.error; return; }
          else fail = 'L\'IA n\'a pas pu inventer cette fois : voici une quête du carnet.';
        }
        start(prof, new Date(), story, lang()); idea = ''; APP.store.save(); APP.emit('camp'); open(prof, fail);
        return;
      }
      if (b.dataset.c == null) return;
      const r = play(prof, Number(b.dataset.c));
      if (!r.ok) { open(prof); return; }
      busy = true; APP.store.save(); APP.emit('adv', { prof }); resume(); // enregistré avant l'animation
      roll(q('[data-zone]'), r, () => {
        if (!back.isConnected) return;
        const v = view(today(prof).q || t.q, lang()), zone = q('[data-zone]');
        zone.innerHTML = resultHtml(v, r); const film = !!C && C.fin(q('[data-plate]'), r.result);
        q('[data-live]').textContent = (LS.i18n ? LS.i18n.t(RES[r.result]) : RES[r.result]) + ' ' + (r.result === 'win' || r.result === 'crit' ? v.choices[r.i].win : v.choices[r.i].fail);
        const h = zone.querySelector('h3'); h.focus({ preventScroll: true }); (film ? q('[data-plate]') : zone).scrollIntoView({ block: film ? 'start' : 'nearest' }); // plan de fin : on le montre
      });
    });
  }
  function roll(zone, r, end) {
    if (still()) { end(); return; }
    zone.innerHTML = `<div class="rc-rolling">${die(r.die)}<p>Le dé roule…</p></div>`;
    const box = zone.firstChild, n = box.querySelector('b');
    let i = 0, over = false;
    const stop = () => { if (over) return; over = true; clearInterval(tm); end(); };
    const tm = setInterval(() => { if (!box.isConnected) { clearInterval(tm); return; } n.textContent = 1 + Math.floor(Math.random() * 20); if (++i >= 14) stop(); }, 85);
    box.addEventListener('click', stop);
    box.scrollIntoView({ block: 'nearest' });
  }

  APP.camp.add({
    id: 'gm', order: 20, title: 'Le Maître du jeu', icon: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 8l4 7H8z',
    sub: (p) => (today(p).done ? 'Reviens demain' : 'Une quête du jour'),
    badge: (p) => (!today(p).done && LS.Adventure.state(p).actions > 0 ? 'Prête' : ''),
    open: (p) => open(p)
  });
})(typeof window !== 'undefined' ? window : globalThis);
