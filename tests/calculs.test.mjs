// Calculs relus à la source le 23 déc. 2026 (docs/SPEC-CALCULS-SANTE.md) : sens des effets, pas de double compte, fourchette honnête.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLS } from './helpers/load.mjs';

const LS = loadLS(['sources.js', 'model.js', 'engine.js']), E = LS.engine;
const OPT = LS.VARS.filter((v) => v.opt).map((v) => v.id);
const mk = (sex, age, v = {}, country = 'FR') => {
  const height = sex === 'F' ? 164 : 177, p = Object.assign({}, LS.defaultValues(), LS.BASE_PROFILE, v, { sex, height, country, _age: age });
  p.weight = v.weight ?? (v.bmi ?? 26) * (height / 100) ** 2;
  OPT.forEach((k) => { if (!(k in v)) p[k] = null; });
  return p;
};
const LE = (...a) => E.core(mk(...a), { noHale: true }).leTotal;
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} attendu ${b} ± ${e}`);

test('chaque source citée existe ; plus aucune référence interne', () => {
  const bad = [];
  LS.VARS.forEach((v) => (v.refs || []).concat((v.effects || []).map((e) => e[3])).forEach((r) => { if (!LS.SOURCES[r]) bad.push(v.id + ':' + r); }));
  assert.deepEqual(bad, []);
  assert.ok(!LS.SOURCES.matrice && !LS.SOURCES.lang2024);
  Object.entries(LS.SOURCES).forEach(([k, s]) => assert.match(s.url, /^https:\/\//, k));
});

test('variables : entrée inchangée (âge, sexe), sept essentielles, nouvelles facultatives neutres', () => {
  assert.deepEqual([...LS.VARS.filter((v) => v.need).map((v) => v.id)].sort(), ['alcohol', 'cvd_hist', 'diabetes', 'mvpa', 'sleep', 'smoke', 'weight']);
  const base = LE('M', 50);
  for (const id of ['gait', 'egfr', 'acr', 'apnea']) assert.equal(LS.VAR[id].opt, true, id);
  // valeur normale renseignée = même résultat qu'inconnue
  near(LE('M', 50, { egfr: 95, acr: 0.5, apnea: 0 }), base, 0.05, 'examens normaux');
});

test('plus d\'activité, de pas ou de musculation n\'enlève jamais d\'années ; plateau en haut', () => {
  for (const sex of ['M', 'F']) for (const age of [30, 50, 70]) {
    for (const [id, vals] of [['mvpa', [0, 30, 75, 150, 300, 600, 900]], ['steps', [1000, 2000, 4000, 7000, 9000, 14000]], ['strength', [0, 10, 30, 60, 100]]]) {
      let prev = -Infinity;
      vals.forEach((x) => { const y = LE(sex, age, { [id]: x }); assert.ok(y >= prev - 0.06, `${sex}${age} ${id} ${x} : ${y} < ${prev}`); prev = y; });
    }
    assert.ok(LE(sex, age, { mvpa: 300, strength: 60 }) > LE(sex, age, { mvpa: 300, strength: 0 }), 'la musculation s\'ajoute au cardio');
  }
  // Ancien défaut : commencer un peu de musculation pouvait baisser le résultat chez les actifs
  assert.ok(LE('M', 40, { mvpa: 300, strength: 5 }) >= LE('M', 40, { mvpa: 300, strength: 0 }));
});

test('pas et minutes d\'activité ne se comptent pas deux fois', () => {
  const o = { mvpa: 0, steps: 4000 }, b = LE('M', 40, o), a = LE('M', 40, { ...o, mvpa: 300 }) - b, s = LE('M', 40, { ...o, steps: 9000 }) - b, both = LE('M', 40, { mvpa: 300, steps: 9000 }) - b;
  assert.ok(both > Math.max(a, s) && both < Math.max(a, s) + 0.35 * Math.min(a, s), `${a} ${s} ${both}`);
});

test('VO2max : médiane neutre, montre moins pesante, écart gardé avec l\'âge, entraînement qui la fait monter', () => {
  const med = LS.util.expectedVO2({ sex: 'M', _age: 40 });
  near(LE('M', 40, { vo2max: med, vo2_src: 'labo' }), LE('M', 40), 0.05, 'médiane');
  const lab = LE('M', 40, { vo2max: med + 10, vo2_src: 'labo' }) - LE('M', 40), watch = LE('M', 40, { vo2max: med + 10, vo2_src: 'montre' }) - LE('M', 40);
  assert.ok(lab > watch && watch > 0.6 * lab);
  // Même écart à la médiane : effet du même ordre à 40 et 60 ans (avant : l'écart gonflait en vieillissant)
  const g = E.domains(Object.assign(mk('M', 40, { vo2max: med + 7, vo2_src: 'labo' })), 40).dom.move.m;
  assert.ok(g < 0 && g > -0.5);
  const p = mk('M', 40, { vo2max: 35, mvpa: 0 }), q = E.applyLevers(p, ['mvpa']);
  near(q.vo2max / 35, 1.082, 0.0005, 'DREW');
  assert.equal(E.trainVO2(35, 300, 0), 35, 'aucune baisse inventée');
  assert.equal(E.trainVO2(null, 0, 300), null);
});

test('alcool : mêmes verres, grammes du pays ; tabac : arrêter tôt rend presque tout', () => {
  assert.ok(LE('M', 40, { alcohol: 20 }, 'QC') - LE('M', 40, { alcohol: 0 }, 'QC') < LE('M', 40, { alcohol: 20 }, 'UK') - LE('M', 40, { alcohol: 0 }, 'UK'));
  assert.equal(LS.util.drinkG('QC'), 13.45);
  const m = (q, a) => Math.exp(LS.VAR.smoke.lhr('former', { smoke: 'former', cpd: 15.5, quit_years: q, _age: a, sex: 'F' }).m);
  near(m(25, 55), 1.06, 0.06, 'arrêt à 30 ans'); near(m(12, 61), 1.5, 0.08, 'arrêt à 49 ans');
  assert.ok(LE('F', 45, { smoke: 'current', cpd: 5 }) < LE('F', 45) - 3);
});

test('diagnostics : diabète et infarctus proches des grandes cohortes, sans atténuation avec l\'âge', () => {
  near(LE('M', 50) - LE('M', 50, { diabetes: true }), 6, 1.5);
  near(LE('F', 60) - LE('F', 60, { diabetes: true, cvd_hist: true }), 12, 3.5);
  // HbA1c sous 7 % avec diabète : aucun gain promis
  const p = mk('M', 55, { diabetes: true, hba1c: 6.8 });
  assert.ok(!E.levers(p).list.some((l) => l.id === 'hba1c'));
});

test('tension : pas de traitement promis sous 140 ; mesure à la maison convertie', () => {
  assert.ok(!E.levers(mk('M', 55, { sbp: 135 })).list.some((l) => l.id === 'sbp'));
  assert.ok(E.levers(mk('M', 55, { sbp: 150 })).list.some((l) => l.id === 'sbp'));
  assert.equal(LS.util.clinicSbp({ sbp: 133.4, sbp_src: 'maison' }), 140);
  assert.ok(LE('M', 55, { sbp: 140, sbp_src: 'maison' }) < LE('M', 55, { sbp: 140, sbp_src: 'clinique' }));
  let prev = 0; for (let x = 100; x <= 205; x += 5) { const y = LS.util.clinicSbp({ sbp: x, sbp_src: 'maison' }); assert.ok(y >= prev); prev = y; }
});

test('esprit : les échelles qui se recoupent ne s\'additionnent pas', () => {
  const d = (v) => LE('F', 45) - LE('F', 45, v), one = d({ phq: 16 }), all = d({ phq: 16, stress: 9, lonely: 8, social: 1, ls: 3, optimism: 2, purpose: 2 });
  assert.ok(all > one && all < 3 * one, `${one} ${all}`);
});

test('occasionnel : rien de chiffré, mais un avertissement', () => {
  for (const id of ['stim', 'opioids']) { assert.equal(LS.VAR[id].lhr(1).m, 0, id); assert.match(LS.VAR[id].help, /surdose/); }
  assert.ok(LE('M', 30, { opioids: 2 }) < LE('M', 30) - 7);
});

test('fourchette : jamais nulle, encadre la valeur, plus large quand une essentielle manque', () => {
  for (const [s, a, v] of [['M', 40, {}], ['M', 40, { mvpa: 0, steps: 3500 }], ['F', 70, { smoke: 'current', cpd: 15 }], ['M', 60, { diabetes: true, cvd_hist: true }]]) {
    const e = E.evaluate(mk(s, a, v)); assert.ok(e.leLo < e.leTotal - 0.3 && e.leHi > e.leTotal + 0.3, JSON.stringify([s, a, v, e.leLo, e.leTotal, e.leHi]));
  }
  const p = mk('M', 40), w = (q) => { const e = E.evaluate(q); return e.leHi - e.leLo; };
  assert.ok(w({ ...p, _unknown: ['smoke'] }) > w(p) * 1.5, 'tabac inconnu');
  E.levers(mk('M', 45, { smoke: 'current', cpd: 20, mvpa: 30 })).list.forEach((l) => { assert.ok(l.lo >= 0 && l.lo < l.dLE && l.hi > l.dLE, l.id); assert.ok(['essais', 'cause', 'association'].includes(l.proof)); });
});

test('essentielles connues ou non : anciens profils, entrée rapide, réponses suivies', () => {
  assert.equal(E.unknownEssentials({ values: {} }).length, 0, 'ancien profil complet');
  assert.equal(E.unknownEssentials({ values: {}, game: { quick: true } }).length, 7);
  assert.deepEqual([...E.unknownEssentials({ asked: { smoke: 1, mvpa: 1, sleep: 1, alcohol: 1, weight: 1, diabetes: 1 } })], ['cvd_hist']);
});

test('tous les pays, âges et extrêmes donnent un nombre fini et une santé plus courte que la vie', () => {
  for (const c of Object.keys(LS.COUNTRIES)) { const e = E.core(mk('F', 40, {}, c)); assert.ok(isFinite(e.leTotal) && e.haleTotal <= e.leTotal && e.leTotal > 40, c); }
  for (const v of LS.VARS.filter((x) => x.step)) for (const x of [v.min, v.max]) for (const a of [18, 66, 95]) { const e = E.core(mk('M', a, { [v.id]: x })); assert.ok(isFinite(e.leTotal) && e.leTotal > a && e.leTotal < 116, `${v.id} ${x} ${a}`); }
});

/* Défauts trouvés à la relecture du 23 déc. */
test('aucun saut : HbA1c, glycémie, tension, IMC et les autres curseurs varient par petits pas', () => {
  const EX = new Set(['weight', 'cpd', 'edu']);
  for (const v of LS.VARS.filter((x) => x.lhr && x.step && !x.kind && !EX.has(x.id))) for (const a of [30, 68]) {
    let prev = null; const st = v.step;
    for (let x = v.min; x <= v.max + 1e-9; x += st) { const y = LE('M', a, { [v.id]: +x.toFixed(3), smoke: 'never' }); if (prev != null) assert.ok(Math.abs(y - prev) < 0.75, `${v.id} ${x} ${a} ans : ${prev} → ${y}`); prev = y; }
  }
  assert.ok(Math.abs(LE('M', 45, { hba1c: 6.4 }) - LE('M', 45, { hba1c: 6.5 })) < 0.4);
  assert.ok(Math.abs(LE('M', 45, { glucose: 1.25 }) - LE('M', 45, { glucose: 1.26 })) < 0.2);
});
test('humeur : comptée, jamais vendue comme un gain ; HbA1c après 75 ans : pas de levier', () => {
  assert.ok(LE('F', 45, { phq: 16 }) < LE('F', 45));
  assert.ok(!E.levers(mk('F', 45, { phq: 16 })).list.some((l) => l.id === 'phq'));
  assert.ok(!E.levers(mk('M', 85, { diabetes: true, hba1c: 8.5 })).list.some((l) => l.id === 'hba1c'));
  assert.equal(LS.VAR.cannabis.lhr(3).m, 0, 'aucun chiffre sans étude');
});
test('chaque essentielle inconnue élargit la fourchette du côté du risque', () => {
  const p = mk('M', 50), lo = E.evaluate(p).leLo;
  for (const v of LS.VARS.filter((x) => x.need)) assert.ok(E.evaluate({ ...p, _unknown: [v.id] }).leLo < lo - 0.02, v.id);
});
test('suites d\'un changement : la VO2max suit l\'activité, le tour de taille suit le poids, sauf choix de la personne', () => {
  const p = mk('M', 45, { vo2max: 33, vo2_src: 'labo', mvpa: 0 }), q = E.follow(p, { ...p, mvpa: 300 });
  near(E.core(q).leTotal - E.core(p).leTotal, E.levers(p).list.find((l) => l.id === 'mvpa').dLE, 0.01, 'simulateur = levier');
  assert.equal(E.follow(p, { ...p, mvpa: 300, vo2max: 40 }).vo2max, 40);
  const f = mk('F', 50, { bmi: 31, waist: 100 }), w = 27 * 1.64 ** 2, g = E.core(E.follow(f, { ...f, weight: w })).leTotal - E.core(f).leTotal;
  assert.ok(g > 0.5, 'perdre du poids rapporte aussi avec un tour de taille connu : ' + g);
});
