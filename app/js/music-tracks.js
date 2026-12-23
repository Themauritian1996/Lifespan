/* Lifespan — liste des musiques. LS.MusicTracks.list() : les morceaux présents dans assets/son ; .chain(contexte) : les morceaux à essayer, du plus précis au plus général.
   READY est écrit par tools/musique/ajouter.py : un morceau absent n'y figure pas, et le suivant de la chaîne prend sa place. Aucune interface ici. */
(function (root) {
  const LS = (root.LS = root.LS || {}), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const S = (id, group, title, mood) => ({ id, group, title, mood });
  // Durée de la boucle, en secondes
  const READY = /* READY */ { 'mus-chemin': 118.85, 'mus-aube': 118.7, 'mus-veillee': 118.6, 'mus-combat': 120.5, 'mus-nuit': 113.2, 'mus-fete': 118.78, 'mus-golem': 153.6, 'mus-hibou': 114.782608, 'mus-dragon': 171.428571, 'mus-sirop': 117.692313, 'mus-tempete': 176.47059, 'mus-ombre': 170.270272, 'mus-pieuvre': 172.8, 'mus-rouille': 152, 'mus-voleur': 173.513515, 'mus-brume': 171, 'mus-monde-classique': 177.6, 'mus-monde-tour': 158.117642, 'mus-monde-piste': 180.033333, 'mus-monde-espace': 159.468435, 'mus-monde-jardin': 154.029841, 'mus-effort': 176.47059, 'mus-respire': 160, 'mus-camp': 154.666667, 'mus-suivi': 158.048776, 'mus-etude': 177.777778 } /* FIN */;
  const ALL = [
    S('mus-chemin', 'ambiance', 'Le long chemin', 'Marche tranquille, luth et flûte'), S('mus-aube', 'ambiance', 'Aube sur la plaine', 'Harpe et cordes, lumineux'), S('mus-veillee', 'ambiance', 'Veillée au coin du feu', 'Valse intime, violoncelle'),
    S('mus-combat', 'ambiance', 'L\'épreuve', 'Combat, violon et tambours'), S('mus-nuit', 'ambiance', 'Sous les étoiles', 'Très calme, boîte à musique et harpe'), S('mus-fete', 'ambiance', 'Fête au village', 'Danse enjouée, sifflet et luth'),
    S('mus-golem', 'monstre', 'Golem du fauteuil', 'Lent et lourd, tambours et basson'), S('mus-hibou', 'monstre', 'Hibou sans sommeil', 'Nocturne, célesta et clarinette'), S('mus-dragon', 'monstre', 'Dragon de fumée', 'Braises, duduk et trompette'),
    S('mus-sirop', 'monstre', 'Roi Sirop', 'Valse pompeuse, tuba et clavecin'), S('mus-tempete', 'monstre', 'Tempête intérieure', 'Orage, violons et timbales'), S('mus-ombre', 'monstre', 'Ombre solitaire', 'Valse lente, violoncelle et harpe'),
    S('mus-pieuvre', 'monstre', 'Pieuvre aux écrans', 'Sous-marin, vibraphone et kalimba'), S('mus-rouille', 'monstre', 'Géant de rouille', 'Marche, enclume et vielle'), S('mus-voleur', 'monstre', 'Voleur de temps', 'Poursuite, contrebasse et trompette'),
    S('mus-brume', 'monstre', 'Brume d\'inertie', 'Vaste, cordes et cloches'),
    S('mus-monde-classique', 'monde', 'Terrasse des Cadrans', 'Matin clair, hautbois et harpe'), S('mus-monde-tour', 'monde', 'La Tour', 'Château, luth et flûte à bec'), S('mus-monde-piste', 'monde', 'La Piste', 'Grands espaces, guitare et violon'),
    S('mus-monde-espace', 'monde', 'La Station', 'Étoiles, piano feutré et alto'), S('mus-monde-jardin', 'monde', 'La Vallée', 'Jardin de brume, flûte de bambou'),
    S('mus-effort', 'instant', 'Bouger, se renforcer', 'Entraînant, tambours et bouzouki'), S('mus-respire', 'instant', 'Respirer, dormir', 'Très calme, cordes et piano'), S('mus-camp', 'instant', 'Au camp, avec les autres', 'Feu de camp, guitares et accordéon'),
    S('mus-suivi', 'instant', 'Suivi et coach', 'Discret, marimba et clarinette'), S('mus-etude', 'instant', 'Longévité', 'Lumière douce, une mélodie qui prend son temps'), S('mus-victoire', 'instant', 'Monstre apaisé', 'Triomphe tendre, cors et cordes')
  ];
  const WORLD = { classic: 'classique', tower: 'tour', trail: 'piste', space: 'espace', garden: 'jardin' };
  const MOOD = { marche: 'effort', course: 'effort', velo: 'effort', etirement: 'effort', force: 'effort', calme: 'respire', sommeil: 'respire', ami: 'camp' }; // geste coché → morceau joué un moment
  const LONG = ['longevity', 'health', 'sim', 'time', 'science'];
  const time = (h) => (h >= 22 || h < 5 ? 'mus-nuit' : h < 10 ? 'mus-aube' : h >= 18 ? 'mus-veillee' : 'mus-chemin');
  /* c : { h, route, feast, sheet: 'aventure'|'camp'|'coach'|'', mood: 'effort'|'respire'|'camp'|'', mon, rest, world } */
  function chain(c) {
    const l = [], w = 'mus-monde-' + (own(WORLD, c.world || '') ? WORLD[c.world] : 'classique');
    if (c.feast) l.push('mus-victoire', 'mus-fete');
    if (c.sheet === 'aventure') l.push(w, 'mus-combat'); else if (c.sheet === 'camp') l.push('mus-camp', 'mus-veillee'); else if (c.sheet === 'coach') l.push('mus-suivi');
    if (c.mood) l.push('mus-' + c.mood);
    if (c.route === 'now') { if (c.rest) l.push('mus-respire'); else if (c.mon) l.push('mus-' + c.mon); }
    else if (c.route === 'quests') l.push(w, 'mus-combat'); else if (c.route === 'path') l.push(w); else if (c.route === 'suivi') l.push('mus-suivi'); else if (LONG.includes(c.route)) l.push('mus-etude');
    l.push(time(c.h)); return l;
  }
  const list = () => ALL.filter((t) => own(READY, t.id)).map((t) => Object.assign({ dur: READY[t.id] }, t)), pickOf = (c) => chain(c).find((id) => own(READY, id)) || '';
  LS.MusicTracks = { ALL, READY, MOOD, list, chain, pick: pickOf, moodOf: (scene) => (own(MOOD, scene || '') ? MOOD[scene] : '') };
})(typeof window !== 'undefined' ? window : globalThis);
