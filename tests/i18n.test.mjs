import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLS, readApp } from './helpers/load.mjs';

const LS = loadLS(['i18n-en.js']);
const EN = LS.I18N_EN;

test('i18n-en.js se charge', () => {
  assert.ok(EN && typeof EN === 'object');
  assert.ok(Object.keys(EN).length > 100);
  assert.ok(Array.isArray(LS.I18N_EN_PATTERNS) && LS.I18N_EN_PATTERNS.length > 0);
});

test('aucune clé ni traduction vide', () => {
  for (const [k, v] of Object.entries(EN)) {
    assert.ok(k.trim().length > 0, 'clé vide');
    assert.equal(typeof v, 'string', `traduction non texte pour « ${k} »`);
    assert.ok(v.trim().length > 0, `traduction vide pour « ${k} »`);
  }
});

test('aucun doublon de clé dans le dictionnaire', () => {
  const src = readApp('i18n-en.js');
  const body = src.slice(src.indexOf('const D = {'), src.indexOf('LS.I18N_EN = D'));
  const seen = new Map();
  const dups = [];
  // paires 'clé': 'valeur' (guillemets simples ou doubles, échappements gérés)
  const str = String.raw`(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")`;
  const re = new RegExp(str + String.raw`\s*:\s*` + str, 'g');
  for (const m of body.matchAll(re)) {
    const key = (m[1] ?? m[2]).replace(/\\(.)/g, '$1');
    if (seen.has(key)) dups.push(key); else seen.set(key, 1);
  }
  assert.deepEqual(dups, [], `clés en double : ${dups.join(' | ')}`);
});

test('les motifs sont des [RegExp, remplacement]', () => {
  for (const [re, rep] of LS.I18N_EN_PATTERNS) {
    assert.ok(re instanceof RegExp || Object.prototype.toString.call(re) === '[object RegExp]');
    assert.ok(typeof rep === 'string' || typeof rep === 'function');
  }
});

// D : les textes visibles des vues principales doivent avoir une traduction anglaise.
const ALL = loadLS(['i18n-en.js', ...['gamify', 'univers', 'wellbeing', 'scene', 'hero', 'fx', 'countries', 'units', 'missions', 'ai', 'onboarding'].map((n) => `i18n/en-${n}.js`)]);
ALL.i18n = { t: (s) => tEn(s) };
function tEn(s) {
  const D = ALL.I18N_EN, PAT = ALL.I18N_EN_PATTERNS;
  if (D[s] != null) return D[s];
  let out = s.trim(), changed = false;
  for (const [re, rep] of PAT) { const n = out.replace(re, rep); if (n !== out) { out = n; changed = true; } }
  return changed ? out : s;
}
const VISIBLE = [
  // Maintenant
  'Tes leviers', 'Simuler', 'Modifier mes valeurs', 'Simuler un changement', 'Ajouté à ton objectif',
  // Simuler, Temps, Quêtes, Science
  'Scénarios rapides', 'Revenir à mes valeurs', 'Temps', 'Calendrier', 'Ta vie en mois', 'Voir les valeurs en tableau',
  'Nouvelle quête', 'Régler mes rappels', 'Garder chaque jour', 'Retirer 1', 'Ajouter 1',
  'Ce que Lifespan calcule', "Ce que Lifespan n'est pas", 'Tests de calibration', 'Bibliographie', 'Limites',
  // libellés composés (infobulles, aria-label, tests de calibration)
  'Avatar : scénario simulé', 'Courbe dose-réponse : Alcool', 'Éveil · Niveau 1', 'Initié·e · Niveau 3', 'Accepter : Journée sans tabac', 'Masquer : Journée sans alcool',
  'Ne jamais fumer vs 20 cig/j à vie, homme de 25 ans', 'IMC 35 vs 23, homme de 40 ans', '−4 à −5 ans', 'Journée sans tabac', 'Marche de 20 min après un repas'
];
test('les textes visibles des vues principales sont traduits en anglais', () => {
  const missing = VISIBLE.filter((s) => tEn(s) === s);
  assert.deepEqual(missing, [], `sans traduction : ${missing.join(' | ')}`);
});
test('libellés composés : le mot de l\'univers et la quantité sont traduits', () => {
  assert.equal(tEn('Éveil · Niveau 1'), 'Awakening · Level 1');
  assert.equal(tEn('Courbe dose-réponse : Alcool'), 'Dose-response curve: Alcohol');
});

// Tâche G : aucun texte accentué des modules de jeu ne reste sans traduction.
// (chronique, maitre et expedition ont leurs propres tests.)
const html = readApp('../index.html');
const FULL = loadLS([...html.matchAll(/src="js\/(i18n(?:-en\.js|\/[^"]+))"/g)].map((m) => m[1]));
// core.js ajoute ses propres textes (écrans de sécurité) au dictionnaire au démarrage.
const CORE = readApp('app/core.js');
const fullT = (s) => {
  if (CORE.includes(`'${s}': `) || CORE.includes(`"${s}": `)) return true;
  if (FULL.I18N_EN[s] != null || FULL.I18N_EN[s.trim()] != null) return true;
  return FULL.I18N_EN_PATTERNS.some(([re, rep]) => s.trim().replace(re, rep) !== s.trim());
};
// Morceaux de phrases concaténées : la phrase complète est vérifiée plus bas.
const FRAGMENTS = new Set([
  // apostrophes à l'intérieur de gabarits HTML, textes français voulus et morceaux couverts par des motifs
  'être envoyées. Le serveur ne stocke qu', 'unité d', 'affiche quand Lifespan est ouvert ou installé sur l', 'accueil. Pour un rappel garanti même téléphone verrouillé, ajoute-les à ton agenda ou utilise l', 'Français', 'Rappel du check-in activé à ', ' caractères.', 'essais. Réessaie dans (d+) s./, ', 'a encore été effacé. Que veux-tu faire ?$/, ', "Trop d'essais. Réessaie dans ", ' Utilise « Code oublié ? » pour repartir de zéro, puis importe une sauvegarde.', 'française', 'de référence', 'auquel tu vivrais sans incapacité majeure (méthode HALE de l', 'horizon indiqué, à partir d', 'éducation à la santé, pas un dispositif médical. Les résultats sont des estimations statistiques tirées d', 'défis', 'Quête · ', 'échelle log (produit des HR), avec recouvrements traités par domaine et médiation de l', 'incapacité logistique calibrée sur le HALE de l', 'effet biologique suit avec un délai propre à l', 'Badge débloqué · ', 'Quête du jour · +', 'Rattrapage réussi · +', ' caractères au plus, sans caractère spécial invisible.', 'Métaphore : une valeur de la liste (', ' caractères au plus.', 'applique seulement à l', ' » appliqué', ' (à ma façon)', 'Tu as déjà ', ' univers : supprimes-en un pour en créer un autre.', 'quête', 'validées', 'journée parfaite', 'journées parfaites', 'quêtes', ' gagnés', ' · terminé', 'associé à environ ', 'Si tu atteins tes objectifs : associé à ', 'série',
 'ère', 'objectif, la quantité, l', ' : reviens à ', 'à l', " min d'activité aujourd'hui", 'Au lit à temps pour ', " portions de fruits et légumes aujourd'hui", " portions de céréales complètes aujourd'hui", 's sucrées', ' sucrée', " min de méditation aujourd'hui", "ajoutent à ta liste du jour, sur l", ' · +1 gel de série', 'Équipé · ', 'ont pas prouvé qu', 'est écrit dans Health Connect et rien n', 'effort ou une maladie cardiaque sans l']);
const MODULES = ['app/sheets.js', 'app/core.js', 'app/auth.js', 'app/onboarding.js', 'app/view-now.js', 'app/view-sim.js', 'app/view-time.js', 'app/view-quests.js', 'app/view-science.js', 'app/gamify.js', 'app/univers.js', 'app/health.js', 'app/report.js', 'app/ai-ui.js', 'app/habits.js', 'app/wellbeing-ui.js', 'app/scene.js', 'app/fx.js', 'app/motion.js', 'app/hero-ui.js', 'app/adventure-ui.js', 'app/ai-goals.js', 'app/spirits.js', 'app/camp.js', 'app/film-moments.js', 'app/combat.js', 'app/rewards-ui.js', 'app/missions.js', 'app/plan-ui.js', 'app/voyage.js', 'app/challenge.js', 'app/training.js', 'adventure.js', 'adventure-data.js', 'hero.js'];

test('tout texte accentué des modules de jeu a une traduction', () => {
  const missing = [];
  for (const f of MODULES) {
    const src = readApp(f).replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, ' ');
    for (const m of src.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) {
      const s = (m[1] ?? m[2] ?? '').replace(/\\(.)/g, '$1');
      if (!/[àâéèêëîïôùûç]/i.test(s) || /[<>{}=[\]]/.test(s) || FRAGMENTS.has(s)) continue;
      if (!fullT(s)) missing.push(`${f} : ${s}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('phrases composées et genre traduits en anglais', () => {
  const missing = ['Féminin', 'Masculin', 'Neutre', 'Personnage', "20 min d'activité aujourd'hui", 'Au lit à temps pour 7,5 h de sommeil', "5 portions de fruits et légumes aujourd'hui", "10 min de méditation aujourd'hui", "Au plus 2 boissons sucrées aujourd'hui", 'Équipé · Lanterne', '7 Intention perso accomplies']
    .filter((s) => !fullT(s));
  assert.deepEqual(missing, []);
});
