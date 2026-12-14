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
