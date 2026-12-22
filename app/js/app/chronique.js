/* Lifespan — La Chronique : chaque semaine terminée devient un court épisode (docs/CONTRATS-CAMP.md, tâche C).
   Données : prof.game.chron = { v:1, told:'AAAA-MM-JJ', eps:[≤26 { w:lundi, by:'app'|'ai', f:faits de jeu, seen, title?, paras?, lang? }] }.
   Un épisode local ne garde que ses faits : il se relit dans la langue de l'app. Aucune donnée de santé. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  const MAX = 26, STATS = ['vigueur', 'force', 'vitalite', 'esprit', 'calme', 'lien'], METAS = ['classic', 'tower', 'trail', 'space', 'garden'];
  const plain = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
  const obj = (o) => (plain(o) ? o : {});
  const arr = (a) => (Array.isArray(a) ? a : []);
  const own = (o, k) => plain(o) && typeof k === 'string' && k !== '__proto__' && Object.prototype.hasOwnProperty.call(o, k);
  const int = (x, a, b) => Math.max(a, Math.min(b, typeof x === 'number' && isFinite(x) ? Math.floor(x) : a));
  const isDay = (k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && !isNaN(Date.parse(k));
  const dk = (d) => { const x = new Date(d == null ? Date.now() : d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const shift = (day, n) => { const x = new Date(day + 'T12:00:00'); x.setDate(x.getDate() + n); return dk(x); };
  const monday = (d) => { const k = dk(d), x = new Date(k + 'T12:00:00'); return shift(k, -((x.getDay() + 6) % 7)); };
  const lastWeek = (now) => shift(monday(now), -7);
  const weekNo = (w) => Math.round(Date.parse(w + 'T00:00:00Z') / 864e5 / 7);
  const isMonday = (w) => isDay(w) && w >= '2000' && monday(w + 'T12:00:00') === w;

  /* ---------- Faits de jeu d'une semaine ---------- */
  function cleanFacts(f) {
    const o = obj(f), st = {}; STATS.forEach((s) => { st[s] = int(obj(o.st)[s], 0, 99); });
    const A = LS.Adventure;
    return { meta: METAS.includes(o.meta) ? o.meta : 'classic', r: int(o.r, 0, 4), st, days: int(o.days, 0, 7), steps: int(o.steps, 0, 99), boss: o.boss === true,
      items: arr(o.items).filter((id) => A && own(A.ITEM, id)).slice(0, 5), spirit: typeof o.spirit === 'string' && /^[a-z]{1,12}$/.test(o.spirit) ? o.spirit : null, rest: o.rest === true, quests: int(o.quests, 0, 7) };
  }
  const spiritsOf = (prof, day) => { try { return LS.spiritsLogic ? LS.spiritsLogic.list(prof, new Date(day + 'T12:00:00')).filter((s) => s.found) : []; } catch (e) { return []; } };
  function facts(prof, w) {
    const p = obj(prof), g = obj(p.game), A = LS.Adventure, adv = obj(g.adv), end = shift(w, 6), inWeek = (d) => isDay(d) && d >= w && d <= end;
    const meta = A ? A.metaOf(p) : 'classic', st = {}, active = new Set(); STATS.forEach((s) => { st[s] = 0; });
    const add = (day, key) => { active.add(day); const s = A ? A.statOfKey(p, key) : null; if (s && own(st, s)) st[s]++; };
    Object.keys(obj(g.days)).forEach((d) => { if (inWeek(d)) arr(g.days[d]).forEach((k) => { if (typeof k === 'string') add(d, k); }); });
    arr(p.quests).forEach((q) => { if (plain(q)) Object.keys(obj(q.log)).forEach((d) => { if (inWeek(d) && Number(q.log[d]) >= (q.kind === 'count' ? Math.max(1, Number(q.target) || 1) : 1)) add(d, 'q:' + q.id); }); });
    let steps = 0, boss = false; const items = [];
    arr(adv.log).forEach((l) => {
      if (!plain(l) || !inWeek(l.d)) return;
      if (typeof l.it === 'string') items.push(l.it);
      if (l.at && ['win', 'crit', 'story'].includes(l.k)) { steps++; if (/^[0-4]-5$/.test(l.at)) boss = true; }
    });
    const at = /^([0-4])-/.exec(String(obj(obj(adv.maps)[meta]).at || '')), done = obj(obj(adv.maps)[meta]).done;
    let rest = 0; if (A) for (let i = 0; i < 7; i++) if (A.isResting(p, new Date(shift(w, i) + 'T12:00:00'))) rest++;
    const sp = spiritsOf(p, end), quests = arr(obj(g.gm).hist).filter((h) => plain(h) && inWeek(h.d)).length;
    return cleanFacts({ meta, r: at ? +at[1] : Object.keys(obj(done)).length >= 30 ? 4 : 0, st, days: active.size, steps, boss, items, spirit: sp.length ? sp[weekNo(w) % sp.length].id : null, rest: rest >= 3, quests });
  }
  // Première trace de jeu : pas d'épisode pour une semaine d'avant l'arrivée
  function firstDay(prof) {
    const p = obj(prof), g = obj(p.game), adv = obj(g.adv), days = Object.keys(obj(g.days)).filter((d) => arr(g.days[d]).length);
    days.push(adv.since, ...arr(adv.log).map((l) => obj(l).d));
    arr(p.quests).forEach((q) => days.push(...Object.keys(obj(obj(q).log))));
    return days.filter(isDay).sort()[0] || null;
  }

  /* ---------- Album ---------- */
  function read(prof) {
    const c = obj(obj(obj(prof).game).chron), seen = {};
    const eps = arr(c.eps).filter((e) => plain(e) && isMonday(e.w) && !own(seen, e.w) && (seen[e.w] = 1)).map((e) => {
      const out = { w: e.w, by: 'app', f: cleanFacts(e.f), seen: e.seen === true };
      const AI = LS.AI;
      if (e.by === 'ai' && AI) {
        const s = AI.parseStory(JSON.stringify({ title: e.title, text: arr(e.paras).join('\n') }));
        if (s) Object.assign(out, { by: 'ai', title: s.title, paras: s.paras, lang: e.lang === 'en' ? 'en' : 'fr' });
      }
      return out;
    }).sort((a, b) => (a.w < b.w ? -1 : 1)).slice(-MAX);
    return { v: 1, told: isMonday(c.told) ? c.told : null, eps };
  }
  function write(prof, chron) { if (!plain(prof.game)) prof.game = {}; prof.game.chron = chron; return chron; }
  function pending(prof, now) {
    const w = lastWeek(now), first = firstDay(prof);
    return first && first <= shift(w, 6) && !read(prof).eps.some((e) => e.w === w) ? w : null;
  }
  // story (IA, déjà validée) facultative ; sans elle l'épisode est raconté par l'app
  function add(prof, w, story, lang) {
    const c = read(prof);
    if (!isMonday(w) || c.eps.some((e) => e.w === w)) return c.eps.find((e) => e.w === w) || null;
    const ep = Object.assign({ w, by: 'app', f: facts(prof, w), seen: true }, story ? { by: 'ai', title: story.title, paras: story.paras, lang: lang === 'en' ? 'en' : 'fr' } : null);
    c.eps = c.eps.concat(ep).sort((a, b) => (a.w < b.w ? -1 : 1)).slice(-MAX);
    write(prof, c);
    return ep;
  }

  /* ---------- Récit local : [français, anglais] ; la semaine choisit, deux semaines de suite diffèrent ---------- */
  const OPEN = {
    classic: [
      ['Cette semaine, ton carnet s\'est ouvert sur une page un peu froissée qui sentait l\'herbe coupée. Oudine y avait déjà posé un brin de menthe, pour marquer l\'endroit.', 'This week your notebook fell open at a slightly creased page that smelled of cut grass. Oudine had already laid a sprig of mint there to mark the spot.'],
      ['Lundi, les cadrans ont bâillé tous ensemble, puis se sont remis à l\'heure un par un. Tu as taillé ton crayon sur le rebord de la fenêtre et la semaine a commencé.', 'On Monday the dials all yawned together, then set themselves right one by one. You sharpened your pencil on the window sill and the week began.'],
      ['Un vent tiède a fait tourner les pages de ton carnet jusqu\'à la première ligne libre. Tic a toussoté, compté jusqu\'à trois et annoncé que tout était prêt.', 'A warm wind leafed through your notebook to the first empty line. Tic cleared his throat, counted to three and announced that everything was ready.'],
      ['La table de mesure était couverte de rosée quand la semaine a débuté. Tu l\'as essuyée avec ta manche, et une petite lumière est restée dans le bois.', 'The survey table was covered in dew when the week began. You wiped it with your sleeve, and a small light stayed in the wood.']
    ],
    tower: [
      ['Au pied de la tour, les marches de pierre gardaient encore la fraîcheur de la nuit. Tu as posé la main sur la rampe et l\'escalier a semblé te reconnaître.', 'At the foot of the tower the stone steps still held the cool of the night. You laid a hand on the rail and the staircase seemed to know you.'],
      ['Cette semaine, une lucarne s\'est ouverte toute seule à l\'étage où tu te trouvais. Il en est entré une odeur de pain et un bout de ciel.', 'This week a small window opened by itself on your floor. In came the smell of bread and a piece of sky.'],
      ['La cloche du palier a sonné un seul coup, très doux, pour dire que la semaine commençait. Quelque part plus haut, quelqu\'un balayait en chantonnant.', 'The bell on the landing rang once, very softly, to say the week had started. Somewhere higher up, someone was sweeping and humming.'],
      ['Les lanternes de l\'escalier se sont allumées une à une devant toi. Aucune ne te pressait : elles attendaient ton pas pour éclairer le suivant.', 'The lanterns on the stairs lit up one by one ahead of you. None of them hurried you: they waited for your step before lighting the next.']
    ],
    trail: [
      ['La piste était encore pâle quand tu as noué tes lacets. Un corbeau t\'a regardé faire avec grand intérêt, puis il est parti devant.', 'The trail was still pale when you tied your laces. A crow watched with great interest, then went on ahead.'],
      ['Cette semaine, le chemin sentait la résine et la terre chaude. Les cailloux roulaient gentiment sous tes semelles, comme pour faire la conversation.', 'This week the path smelled of resin and warm earth. Pebbles rolled gently under your soles, as if making conversation.'],
      ['Une borne moussue t\'a indiqué la direction avec beaucoup de sérieux. Elle ne disait pas la distance, seulement : par ici, tranquillement.', 'A mossy milestone pointed the way with great seriousness. It gave no distance, only: this way, gently.'],
      ['Le brouillard s\'est levé juste assez pour montrer le prochain virage. Tu as ajusté ton sac, respiré un bon coup, et la route a repris.', 'The fog lifted just enough to show the next bend. You shifted your pack, took a good breath, and the road went on.']
    ],
    space: [
      ['Ton petit vaisseau a ronronné au réveil, comme un chat sur une couverture. Par le hublot, les étoiles faisaient semblant de ne pas te regarder.', 'Your little ship purred awake like a cat on a blanket. Through the porthole, the stars pretended not to be looking at you.'],
      ['Cette semaine, une poussière d\'étoile s\'est collée à la vitre en forme de flèche. Tu as décidé que c\'était un bon signe et tu as réglé le cap.', 'This week some star dust stuck to the glass in the shape of an arrow. You decided it was a good sign and set your course.'],
      ['La radio de bord a capté une chanson très ancienne venue d\'une lune voisine. Tu l\'as fredonnée en rangeant ta tasse, puis le voyage a continué.', 'The ship\'s radio picked up a very old song from a neighbouring moon. You hummed it while putting away your mug, and the journey went on.'],
      ['Le matin n\'existe pas vraiment là-haut, alors tu en as fabriqué un avec une lampe et un bol fumant. La semaine a trouvé cela très convaincant.', 'There is no real morning up there, so you made one with a lamp and a steaming bowl. The week found it very convincing.']
    ],
    garden: [
      ['Au jardin, la semaine a commencé par le bruit d\'une goutte tombant dans l\'arrosoir. Un escargot, très matinal pour une fois, t\'attendait près de la barrière.', 'In the garden, the week began with the sound of a drop falling into the watering can. A snail, early for once, was waiting by the gate.'],
      ['Cette semaine, la terre était souple et sentait la pluie ancienne. Tu as enlevé tes gants un instant, juste pour vérifier qu\'elle était bien tiède.', 'This week the soil was soft and smelled of old rain. You took off your gloves for a moment, just to check that it was warm.'],
      ['Les volets de la serre ont claqué deux fois pour te saluer. À l\'intérieur, les jeunes pousses se tenaient bien droites, comme à une photo de classe.', 'The greenhouse shutters banged twice to greet you. Inside, the seedlings stood very straight, as if for a class picture.'],
      ['Un merle a inspecté les rangs avant toi et n\'a rien trouvé à redire. Tu as remonté tes manches, et le jardin s\'est mis à l\'ouvrage avec toi.', 'A blackbird inspected the rows before you and found nothing to complain about. You rolled up your sleeves, and the garden set to work with you.']
    ]
  };
  // Par statistique dominante : 2 titres, 2 paragraphes, 1 écho (statistique secondaire)
  const BY = {
    vigueur: {
      t: [['Les semelles qui chantent', 'The singing soles'], ['Le vent dans le dos', 'The wind at your back']],
      p: [['Tu as beaucoup bougé. Les herbes se couchaient sur ton passage et se relevaient derrière toi en riant. À un détour, le vent a essayé de te suivre ; il a dû s\'arrêter pour reprendre son souffle, un peu vexé.', 'You moved a lot. The grass bent as you passed and sprang back laughing behind you. Around a bend the wind tried to keep up, and had to stop for breath, slightly offended.'],
        ['Tes pas ont fait l\'essentiel de l\'histoire. Un à un, sans bruit ni fanfare, ils ont relié des endroits qui ne se connaissaient pas. La boulangère du coin jure t\'avoir vu passer avec un air de vacances.', 'Your steps told most of the story. One by one, without any fanfare, they joined up places that had never met. The baker on the corner swears you went by looking like a holiday.']],
      e: ['Tes jambes ont aussi trouvé le temps de se promener.', 'Your legs found time for a wander too.']
    },
    force: {
      t: [['La pierre qu\'on déplace', 'The stone that moved'], ['Des bras de printemps', 'Spring arms']],
      p: [['Tu as travaillé ta force. Une grosse pierre barrait le passage depuis des années ; elle a bougé d\'un doigt, puis d\'une main. Sous elle dormait une petite fleur jaune, ravie de voir enfin le jour.', 'You worked on your strength. A big stone had blocked the way for years; it shifted a finger\'s width, then a hand\'s. Under it slept a small yellow flower, delighted to see daylight at last.'],
        ['Cette semaine avait des épaules. Tu as soulevé, tiré, porté, et le vieux puits a recommencé à donner de l\'eau. Personne ne s\'y attendait, surtout pas la grenouille qui habitait au fond.', 'This week had shoulders. You lifted, pulled and carried, and the old well started giving water again. Nobody expected it, least of all the frog living at the bottom.']],
      e: ['Tu as aussi pris le temps de te renforcer un peu.', 'You also took a little time to grow stronger.']
    },
    vitalite: {
      t: [['La soupe des grands jours', 'The big-day soup'], ['Le panier plein de couleurs', 'The basket full of colours']],
      p: [['Tu as pris soin de ce qui te nourrit. La marmite du camp a mijoté tout doucement et l\'odeur est montée jusqu\'aux fenêtres. Même un voyageur grognon s\'est assis, a goûté, puis a souri malgré lui.', 'You looked after what feeds you. The camp pot simmered gently and the smell rose to the windows. Even a grumpy traveller sat down, had a taste and smiled in spite of himself.'],
        ['Cette semaine avait bon goût. Des pommes roulaient sur la table, l\'eau était claire dans la cruche, et le pain craquait sous les doigts. Les moineaux ont tenu une réunion pour parler des miettes.', 'This week tasted good. Apples rolled on the table, the water in the jug was clear, and the bread crackled under your fingers. The sparrows held a meeting about the crumbs.']],
      e: ['Ta table, elle aussi, a eu droit à de belles attentions.', 'Your table got some lovely attention too.']
    },
    esprit: {
      t: [['La lampe et le livre', 'The lamp and the book'], ['Les nuits bien pliées', 'Neatly folded nights']],
      p: [['Ton esprit a eu la part belle. Le soir, la lampe baissait toute seule pour t\'inviter au repos, et le matin les idées arrivaient rangées par couleur. Une chouette a demandé ta recette, très poliment.', 'Your mind had the best of it. At night the lamp dimmed on its own to invite you to rest, and in the morning your ideas arrived sorted by colour. An owl very politely asked for your recipe.'],
        ['Tu as nourri la tête et le sommeil. Entre deux pages, la lune a glissé un signet d\'argent sous ta porte. Tu ne sais pas encore à quoi il sert, mais il tient chaud aux histoires.', 'You fed both your mind and your sleep. Between two pages, the moon slid a silver bookmark under your door. You don\'t know what it is for yet, but it keeps stories warm.']],
      e: ['Les soirées ont gardé un coin pour l\'esprit.', 'Your evenings kept a corner for the mind.']
    },
    calme: {
      t: [['L\'étang qui ne bouge pas', 'The still pond'], ['Une semaine à voix basse', 'A quiet-voiced week']],
      p: [['Tu as cherché le calme, et il est venu s\'asseoir à côté de toi. L\'étang est devenu si lisse qu\'on y voyait passer les nuages en entier. Une libellule s\'est posée sur ton genou, sans demander la permission.', 'You looked for calm, and it came to sit beside you. The pond grew so smooth that you could watch whole clouds go by in it. A dragonfly settled on your knee without asking.'],
        ['Cette semaine a appris à respirer lentement. Entre deux bruits, il y avait un petit espace, et tu l\'as trouvé. Les roseaux ont fait pareil, puis ils ont eu l\'air très contents d\'eux.', 'This week learned to breathe slowly. Between two noises there was a little space, and you found it. The reeds did the same, and then looked very pleased with themselves.']],
      e: ['Tu as aussi gardé de petits moments de calme.', 'You also kept small moments of calm.']
    },
    lien: {
      t: [['Des fenêtres allumées', 'Lit windows'], ['La table qui s\'allonge', 'The table that grew']],
      p: [['Tu as tendu la main à tes proches. Des fenêtres se sont allumées une à une de l\'autre côté de la vallée, comme des réponses. Quelqu\'un a ri très fort, et le son a mis longtemps à redescendre.', 'You reached out to the people close to you. Across the valley, windows lit up one by one like answers. Someone laughed very loudly, and the sound took a long while to come down.'],
        ['Cette semaine s\'est racontée à plusieurs voix. On a tiré une chaise, puis deux, et la table a paru s\'allonger pour faire de la place. La théière, débordée, a réclamé de l\'aide.', 'This week was told in several voices. Someone pulled up a chair, then two, and the table seemed to stretch to make room. The teapot, overwhelmed, asked for help.']],
      e: ['Et tes proches ont eu de tes nouvelles.', 'And the people close to you heard from you.']
    }
  };
  const CALM = {
    t: [['La semaine aux volets mi-clos', 'The half-shuttered week'], ['Le temps des graines', 'Seed time'], ['Une page presque blanche', 'An almost blank page']],
    p: [['La semaine a été calme. Le sentier s\'est reposé sous ses feuilles, et personne ne s\'en est plaint. Les graines, sous la terre, travaillent justement quand rien ne se voit. La bouilloire est restée tiède, au cas où.', 'It was a quiet week. The path rested under its leaves, and nobody minded. Seeds under the ground do their work precisely when nothing shows. The kettle stayed warm, just in case.'],
      ['Il n\'y avait pas grand-chose à écrire, et c\'est très bien ainsi. Un nuage a pris la forme d\'un fauteuil, puis d\'une baleine endormie. Ton sac attend près de la porte, patient comme un vieux chien.', 'There wasn\'t much to write down, and that is perfectly fine. A cloud took the shape of an armchair, then of a sleeping whale. Your pack waits by the door, patient as an old dog.'],
      ['Cette fois, l\'histoire a marché à petits pas. La pluie a tapoté le toit, quelqu\'un a somnolé, et les lanternes ont veillé sans rien demander. La route reste exactement là où tu l\'as laissée.', 'This time the story went along in small steps. Rain tapped the roof, someone dozed, and the lanterns kept watch without asking for anything. The road is exactly where you left it.']]
  };
  const REST = {
    t: [['La couverture et le thé', 'The blanket and the tea'], ['Halte près du feu', 'A halt by the fire']],
    p: [['C\'était une semaine de repos, et tout le monde l\'a respectée. On a parlé à voix basse, on a baissé les lampes, et le chat du camp s\'est installé sur ton carnet. Rien ne presse, rien ne se perd.', 'It was a week of rest, and everyone honoured it. Voices were low, lamps were dimmed, and the camp cat settled on your notebook. Nothing is urgent and nothing is lost.'],
      ['La halte s\'est faite là où il faisait bon, le temps qu\'il fallait. Les autres ont gardé le feu à tour de rôle et mis de côté la plus belle part du pain. Le chemin attend sans regarder l\'heure.', 'You stopped where it was warm, for as long as needed. The others took turns tending the fire and set aside the best of the bread. The path waits without checking the time.']]
  };
  const PEAK = [['Le jour où le géant a bâillé', 'The day the giant yawned'], ['La paix du sommet', 'Peace at the summit']];
  const LITTLE = [
    ['En chemin, une coccinelle a voyagé sur ta manche pendant tout un après-midi.', 'Along the way, a ladybird rode on your sleeve for a whole afternoon.'],
    ['Un soir, le ciel est devenu couleur d\'abricot et tout le monde a levé le nez.', 'One evening the sky turned apricot and everyone looked up.'],
    ['Quelqu\'un a laissé trois noisettes sur une pierre, sans signer.', 'Someone left three hazelnuts on a stone, unsigned.'],
    ['Au détour d\'une haie, un hérisson t\'a salué avec beaucoup de dignité.', 'Past a hedge, a hedgehog greeted you with great dignity.'],
    ['La nuit, les grillons ont répété le même refrain jusqu\'à le réussir.', 'At night the crickets rehearsed the same tune until they got it right.'],
    ['Une feuille a tourné longtemps avant de choisir où se poser.', 'A leaf spun for a long time before choosing where to land.'],
    ['Le linge claquait sur la corde et sentait le soleil.', 'The washing snapped on the line and smelled of sunshine.'],
    ['Une flaque a gardé le reflet de la lune jusqu\'au matin, par politesse.', 'A puddle kept the moon\'s reflection until morning, out of politeness.']
  ];
  const CLOSE = [
    ['La suite s\'écrira à ton rythme. Pour l\'instant, ferme le carnet et laisse l\'encre sécher près de la fenêtre.', 'The rest will be written at your own pace. For now, close the notebook and let the ink dry by the window.'],
    ['Demain est une page neuve. Il suffira d\'un seul petit geste pour que la première ligne apparaisse.', 'Tomorrow is a fresh page. One small gesture will be enough for the first line to appear.'],
    ['Le soir tombe sur cette semaine comme une couverture douce. Garde-en ce qui te plaît, le reste peut s\'envoler.', 'Evening falls on this week like a soft blanket. Keep what you like; the rest can drift away.'],
    ['Une lanterne reste allumée pour la prochaine fois. Elle n\'est pas pressée, et elle connaît ton pas.', 'A lantern stays lit for next time. It is in no hurry, and it knows your step.'],
    ['Au loin, quelque chose d\'aimable t\'attend. Tu iras voir quand tes souliers en auront envie.', 'Far off, something kind is waiting. You will go and see when your shoes feel like it.']
  ];
  const words = (s) => (s.match(/\S+/g) || []).length;
  function compose(facts0, w, lang) {
    const f = cleanFacts(facts0), i = lang === 'en' ? 1 : 0, n = weekNo(w), at = (list, k) => list[(k == null ? n : k) % list.length];
    const tx = (s) => (i && LS.I18N_EN && own(LS.I18N_EN, s) ? LS.I18N_EN[s] : s);
    const rank = STATS.filter((s) => f.st[s] > 0).sort((a, b) => f.st[b] - f.st[a]);
    const calm = !rank.length && !f.steps && !f.quests;
    const main = f.rest ? REST : calm ? CALM : rank.length ? BY[rank[0]] : null;
    const u = LS.AdventureData && LS.AdventureData[f.meta], reg = u && u.regions[f.r];
    const title = (f.boss && !f.rest ? at(PEAK) : at(main ? main.t : BY.vigueur.t))[i];
    const body = main ? at(main.p)[i] : [['Cette semaine, la route t\'a mené un peu plus loin. Chaque étape franchie a laissé un petit caillou clair derrière toi, pour le retour.', 'This week the road took you a little further. Every stage you passed left a small pale pebble behind you, for the way back.'], ['Tu as avancé dans ton aventure. Les gens du chemin parlent encore de ton passage en hochant la tête, avec l\'air de ceux qui ont vu quelque chose de bien.', 'You moved on in your adventure. The people along the road still talk about your visit, nodding like folk who saw something good.']][n % 2][i];
    const second = !f.rest && rank[1] ? BY[rank[1]].e[i] : '';
    const out = [];
    if (f.days >= 2 && !f.rest) out.push(i ? `You showed up on ${f.days} days out of seven.` : `Tu as été au rendez-vous ${f.days} jours sur sept.`);
    if (reg && f.steps) out.push(i ? `In ${tx(reg.name)}, you passed ${f.steps} stage${f.steps > 1 ? 's' : ''} of the road.` : `Dans la région « ${reg.name} », tu as franchi ${f.steps} étape${f.steps > 1 ? 's' : ''}.`);
    if (reg && f.boss) out.push(i ? `${tx(reg.boss)} finally settled down, and everyone has breathed easier since.` : `${reg.boss} a enfin trouvé la paix, et tout le monde respire mieux depuis.`);
    if (f.items.length && LS.Adventure) { const it = tx(LS.Adventure.ITEM[f.items[0]].name); out.push(i ? `Your pack also holds a new find: ${it}.` : `Ton sac garde une nouvelle trouvaille : « ${it} ».`); }
    if (f.quests) out.push(i ? (f.quests > 1 ? `The Game Master sent you on ${f.quests} little errands, all memorable.` : 'The Game Master sent you on one little errand, a memorable one.') : (f.quests > 1 ? `Le Maître du jeu t\'a confié ${f.quests} petites quêtes, toutes mémorables.` : 'Le Maître du jeu t\'a confié une petite quête, très mémorable.'));
    const sp = f.spirit && LS.spiritsLogic && LS.spiritsLogic.SPIRITS.find((s) => s.id === f.spirit);
    if (sp) out.push(i ? `${tx(sp.name)}, your spirit companion, stayed close by.` : `${sp.name}, ton esprit compagnon, n\'est jamais resté loin.`);
    const paras = [at(OPEN[f.meta])[i], [body, second].filter(Boolean).join(' '), out.join(' '), at(CLOSE)[i]].filter(Boolean);
    const little = [], total = () => words(paras.concat(little).join(' '));
    for (let k = 0; k < 5 && total() < 150; k++) { const s = LITTLE[(n + k * 3) % LITTLE.length][i]; if (total() + words(s) <= 178) little.push(s); }
    if (little.length) paras.splice(paras.length - 1, 0, little.join(' '));
    return { title, paras };
  }
  const story = (ep, lang) => (ep.by === 'ai' ? { title: ep.title, paras: ep.paras, lang: ep.lang } : Object.assign(compose(ep.f, ep.w, lang), { lang }));
  // Plans, du plus parlant au plus général (les derniers ne montrent personne : ils conviennent à tous)
  function plates(f, w) {
    const month = new Date(w + 'T12:00:00').getMonth(), season = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'][month];
    const top = STATS.slice().sort((a, b) => f.st[b] - f.st[a])[0];
    const first = f.rest ? 'act/sommeil' : f.boss ? 'act/sommet' : f.st[top] ? 'act/' + top : 'voyage/' + season;
    return [first, 'adv/' + f.meta + '/0', 'voyage/' + season, weekNo(w) % 2 ? 'tower' : 'garden', 'garden', 'tower'];
  }
  // Ce qui part vers l'IA (noms du jeu en français : le modèle écrit dans la langue demandée)
  function aiData(prof, w) {
    const f = facts(prof, w), u = LS.AdventureData && LS.AdventureData[f.meta], reg = u && u.regions[f.r], A = LS.Adventure;
    const sp = f.spirit && LS.spiritsLogic && LS.spiritsLogic.SPIRITS.find((s) => s.id === f.spirit);
    return LS.AI.storyData({ universe: u && u.title, region: reg && reg.name, goals: f.st, activeDays: f.days, steps: f.steps, boss: f.boss && reg ? reg.boss : '', treasures: f.items.map((id) => A.ITEM[id].name), spirit: sp ? sp.name : '', quests: f.quests, rest: f.rest });
  }
  LS.Chronique = { MAX, STATS, read, pending, add, facts, compose, story, plates, aiData, firstDay, lastWeek, monday, shift, weekNo };

  /* ---------- Écran ---------- */
  const APP = LS.app;
  if (!APP || !APP.camp) return;
  const esc = (s) => APP.esc(s);
  const lang = () => (LS.i18n && LS.i18n.lang === 'en' ? 'en' : 'fr');
  const still = () => !!(APP.reducedMotion && APP.reducedMotion());
  const date = (k, o) => new Date(k + 'T12:00:00').toLocaleDateString(APP.LOC, o);
  const span = (w) => (lang() === 'en' ? `Week of ${date(w, { month: 'long', day: 'numeric' })} to ${date(shift(w, 6), { month: 'long', day: 'numeric' })}` : `Semaine du ${date(w, w.slice(5, 7) === shift(w, 6).slice(5, 7) ? { day: 'numeric' } : { day: 'numeric', month: 'long' })} au ${date(shift(w, 6), { day: 'numeric', month: 'long' })}`);
  // Image d'en-tête : plan rendu, sinon le paysage dessiné en CSS reste visible
  function mountPlate(host, keys) {
    if (!host || !LS.Film) return;
    try { const p = LS.Film.pick(...keys); if (p) LS.Film.mount(host, p, { still: still() }); } catch (e) { console.error('plate', e); }
  }
  LS.Chronique.mountPlate = mountPlate;

  function page(ep) {
    const s = story(ep, lang());
    return `<article class="rc-page" aria-labelledby="rc-h"><div class="rc-plate" data-plate></div><p class="rc-date" data-notr>${esc(span(ep.w))}</p><h3 id="rc-h" class="rc-title" tabindex="-1" data-notr>${esc(s.title)}</h3>
      <div class="rc-text" data-notr lang="${s.lang === 'en' ? 'en' : 'fr'}">${s.paras.map((p) => `<p>${esc(p)}</p>`).join('')}</div></article>`;
  }
  function open(prof, sel, note) {
    let w = pending(prof);
    const ai = APP.aiReady ? APP.aiReady() : { ready: false };
    if (w && !ai.ready) { add(prof, w); APP.store.save(); APP.emit('camp'); sel = w; w = null; }
    const c = read(prof), eps = c.eps.slice().reverse(), ep = eps.find((e) => e.w === sel) || eps[0];
    const offer = w ? `<section class="rc-offer"><h3 class="rc-h">Un nouvel épisode t'attend</h3><p data-notr class="rc-date">${esc(span(w))}</p>
      <p class="rc-sent"><span>Envoyé à</span> <span data-notr>${esc(ai.provider)}</span><span> : seulement des faits de jeu de cette semaine (objectifs faits par statistique, étapes, trésors, esprit, univers). Jamais ton nom, ton âge ni tes données de santé.</span></p>
      <details class="rc-data"><summary>Voir les données exactes</summary><pre data-notr>${esc(JSON.stringify(aiData(prof, w), null, 2))}</pre></details>
      <p class="rc-msg" role="alert"></p><div class="rc-acts"><button type="button" class="gf-btn" data-write="ai">Écrire avec l'IA</button><button type="button" class="gf-btn alt" data-write="app">Sans IA</button></div></section>` : '';
    const album = eps.length > 1 ? `<nav class="rc-album" aria-label="Album des épisodes"><h3 class="rc-h">Album</h3><ul>${eps.map((e) => `<li><button type="button" data-ep="${e.w}"${ep && e.w === ep.w ? ' aria-current="true"' : ''}><span class="rc-date" data-notr>${esc(span(e.w))}</span><b data-notr>${esc(story(e, lang()).title)}</b></button></li>`).join('')}</ul></nav>` : '';
    const empty = !ep && !w ? '<div class="rc-page"><div class="rc-plate" data-plate></div><p class="rc-empty">La première page s\'écrira quand ta première semaine de jeu sera terminée. Un épisode arrive chaque lundi.</p></div>' : '';
    const back = APP.sheet('La Chronique', `<div class="gf rc">${offer}${note ? `<p class="rc-note" role="status">${esc(note)}</p>` : ''}${ep ? page(ep) : ''}${empty}${album}</div>`);
    mountPlate(back.querySelector('[data-plate]'), ep ? plates(ep.f, ep.w) : ['garden']);
    if (!back.contains(document.activeElement)) { const h = back.querySelector('#rc-h, .rc-empty'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
    back.querySelector('.rc').addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.dataset.ep) { open(prof, b.dataset.ep); const h = document.querySelector('#rc-h'); if (h) { h.focus({ preventScroll: true }); h.closest('.rc-page').scrollIntoView({ block: 'start' }); } return; }
      if (!b.dataset.write) return;
      let s = null, fail = '';
      if (b.dataset.write === 'ai') {
        b.disabled = true; back.querySelector('.rc-msg').textContent = 'La plume réfléchit…';
        const r = await APP.aiCall('chronique', aiData(prof, w), {});
        if (!back.isConnected || APP.active() !== prof) return;
        if (r.ok) s = r.story;
        else if (r.code === 'declined' || r.code === 'inflight') { b.disabled = false; back.querySelector('.rc-msg').textContent = r.error; return; }
        else fail = 'L\'IA n\'a pas pu écrire cette fois : voici le récit de l\'app.';
      }
      add(prof, w, s, lang()); APP.store.save(); APP.emit('camp'); open(prof, w, fail);
    });
  }

  APP.camp.add({
    id: 'chron', order: 10, title: 'La Chronique', icon: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14',
    sub: (p) => (pending(p) ? 'Un épisode t\'attend' : read(p).eps.length ? 'Relire ton histoire' : 'Ta semaine en récit'),
    badge: (p) => (pending(p) ? 'Nouveau' : ''),
    open: (p) => open(p)
  });
  APP.on('render', (d) => {
    const prof = (d && d.prof) || (APP.active && APP.active());
    if (!prof) return;
    const w = pending(prof);
    if (!w || read(prof).told === w) return;
    write(prof, Object.assign(read(prof), { told: w })); APP.store.save();
    setTimeout(() => APP.toast('Un nouvel épisode de ta Chronique est prêt'), 1200);
  });
})(typeof window !== 'undefined' ? window : globalThis);
