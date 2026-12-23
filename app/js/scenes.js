/* Lifespan — bibliothèque de scènes : une vraie image peinte et un court plan pour chaque geste de santé. Voir docs/CONTRATS-SCENES.md.
   LS.Scenes.LIST, .has(id), .guess(objectif), .of(profil, objectif), .set(profil, clé, id), .image(id, genre), .plan(id, genre). Aucune interface ici. */
(function (root) {
  const LS = (root.LS = root.LS || {}), A = 'assets/film/', own = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k);
  const LIST = [
    { id: 'marche', name: 'Marcher', stat: 'vigueur' }, { id: 'course', name: 'Courir', stat: 'vigueur' }, { id: 'velo', name: 'Faire du vélo', stat: 'vigueur' }, { id: 'etirement', name: 'S’étirer', stat: 'vigueur' },
    { id: 'force', name: 'Se renforcer', stat: 'force' }, { id: 'repas', name: 'Bien manger', stat: 'vitalite' }, { id: 'legumes', name: 'Cuisiner frais', stat: 'vitalite' }, { id: 'eau', name: 'Boire de l’eau', stat: 'vitalite' },
    { id: 'tabac', name: 'Sans tabac', stat: 'vitalite' }, { id: 'tension', name: 'Suivre ma santé', stat: 'vitalite' }, { id: 'sommeil', name: 'Dormir', stat: 'esprit' }, { id: 'ecran', name: 'Poser l’écran, lire', stat: 'esprit' },
    { id: 'journal', name: 'Écrire', stat: 'esprit' }, { id: 'calme', name: 'Respirer', stat: 'calme' }, { id: 'nature', name: 'Être dehors', stat: 'calme' }, { id: 'ami', name: 'Voir un proche', stat: 'lien' }
  ], BY = {}; LIST.forEach((s) => { BY[s.id] = s; });
  const has = (id) => typeof id === 'string' && own(BY, id);
  const STAT = { vigueur: 'marche', force: 'force', vitalite: 'repas', esprit: 'sommeil', calme: 'calme', lien: 'ami' };
  const VAR = { steps: 'marche', mvpa: 'course', sitting: 'etirement', strength: 'force', vo2: 'course', grip: 'force', sleep: 'sommeil', insomnia: 'sommeil', smoke: 'tabac', cigs: 'tabac', alcohol: 'eau', ssb: 'eau', fv: 'legumes', wholegrain: 'legumes', nuts: 'repas', upf: 'legumes', fish: 'repas', redmeat: 'legumes', sbp: 'tension', stress: 'calme', social: 'ami' };
  // Du plus précis au plus général : le premier motif trouvé gagne
  const WORDS = [
    ['ecran', /écran|téléphone|screen|phone away/], ['tabac', /cigaret|fum|tabac|vapot|smok/], ['tension', /tension|médicament|glyc|pilule|blood pressure|medic/], ['velo', /vélo|velo|cycl|bike/], ['etirement', /étir|yoga|souples|debout|mobilité|stretch|stand/], ['force', /renfor|squat|pompe|gainage|muscu|poids lib|strength|push-?up|plank/],
    ['course', /cour(ir|se)|jog|footing|activité|cardio|nage|natation|\brun|swim/], ['nature', /nature|dehors|jardin|soleil|parc|outside|outdoor/], ['marche', /march|\d\s*pas(?![a-zà-ÿ])|nombre de pas|escalier|promen|walk|step|stairs/], ['eau', /(^|[^a-zà-ÿ])eau(?![a-zà-ÿ])|verre|hydrat|soda|sucré|alcool|water|drink/], ['legumes', /légume|fruit|cuisin|frais|salade|céréale|vegetable|cook/],
    ['repas', /repas|mange|petit.déjeuner|collation|poisson|noix|meal|eat|snack/], ['ecran', /(^|[^a-zà-ÿ])lire(?![a-zà-ÿ])|lecture|livre|\bread/], ['ami', /proche|\bami|appel|famille|quelqu.un|friend|call|family/], ['sommeil', /dorm|sommeil|coucher|au lit|sieste|sleep|bed/], ['journal', /écri|journal|gratitude|bien passées|noter|write/], ['calme', /méditat|respir|stress|calme|pause|breath|meditat/]
  ];
  const textOf = (it) => String((it && (it.label || it.title || (it.q && (it.q.title || it.q.text)) || (it.m && it.m.title))) || '').toLowerCase();
  function guess(it) { const t = textOf(it); for (const [id, re] of WORDS) if (re.test(t)) return id; const v = it && (it.varId || (it.m && it.m.varId) || it.v); if (typeof v === 'string' && own(VAR, v)) return VAR[v]; const s = it && it.stat; return typeof s === 'string' && own(STAT, s) ? STAT[s] : 'marche'; }
  const store = (p) => (p && p.game && p.game.scenes && typeof p.game.scenes === 'object' && !Array.isArray(p.game.scenes) ? p.game.scenes : {});
  // Scène choisie par la personne, sinon devinée d'après l'objectif
  function of(prof, it) { const m = store(prof), k = it && it.key; return typeof k === 'string' && own(m, k) && has(m[k]) ? m[k] : guess(it); }
  function set(prof, key, id) { if (!prof || typeof key !== 'string' || !key || ['__proto__', 'constructor', 'prototype'].includes(key)) return false; if (!prof.game) prof.game = {}; const m = (prof.game.scenes = Object.assign({}, store(prof))); if (has(id)) m[key] = id; else delete m[key]; const ks = Object.keys(m); ks.slice(0, Math.max(0, ks.length - 120)).forEach((k) => delete m[k]); return true; }
  // Gestes vus de près (mains seules) : la même image pour les deux personnages
  const COMMON = ['eau', 'legumes', 'ecran', 'tabac', 'tension', 'journal'], file = (id, g) => A + 'sc-' + id + '-' + (g === 'f' && !COMMON.includes(id) ? 'f' : 'h');
  const image = (id, g) => (has(id) ? file(id, g) + '.webp' : '');
  const plan = (id, g) => (has(id) ? { src: file(id, g) + '.mp4', still: image(id, g), segs: { go: [0, 0, 1, true] }, park: 'go' } : null);
  LS.Scenes = { LIST, STAT, has, get: (id) => (has(id) ? BY[id] : null), guess, of, set, image, plan };
})(typeof window !== 'undefined' ? window : globalThis);
