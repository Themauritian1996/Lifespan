// Tests du moteur du plan guidé et du bilan du dimanche (LS.Plan, tâche P1). Usage : node --test tests/plan.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLS } from './helpers/load.mjs';

const LS = loadLS(['sources.js', 'model.js', 'engine.js', 'plan.js', 'app/missions.js']);
const P = LS.Plan;
const D = (s) => new Date(s + 'T12:00:00');
const WED = D('2026-06-10'); // mercredi
const J = (x) => JSON.parse(JSON.stringify(x));

// Profil sédentaire, fumeur, buveur, en surpoids, qui dort peu, stressé
const sedentary = (extra = {}) => Object.assign({
  id: 'p1', sex: 'M', height: 177, birth: '1980-01-01', country: 'FR',
  values: Object.assign({}, LS.defaultValues(), {
    mvpa: 30, steps: 3500, strength: 0, sitting: 11, sleep: 5.75, insomnia: 2, fv: 1, wg: 0, ssb: 14, meat: 10,
    alcohol: 15, smoke: 'current', cpd: 20, meditation: 0, nature: 0, weight: 98, stress: 8
  }),
  game: {}
}, extra);
const healthy = () => ({
  id: 'p2', sex: 'F', height: 164, birth: '1990-01-01', country: 'FR',
  values: Object.assign({}, LS.defaultValues(), { mvpa: 320, steps: 10000, strength: 90, sitting: 6, sleep: 7.75, insomnia: 0, fv: 6, wg: 3, ssb: 0, meat: 2, alcohol: 1, smoke: 'never', meditation: 80, nature: 150, weight: 58 }),
  game: {}
});
const withPlan = (prof, answers, now = WED) => { prof.game.plan = P.build(answers, prof, now); return prof; };

test('le fichier se charge sans DOM et expose l\'API du contrat', () => {
  for (const k of ['questions', 'build', 'weekOf', 'targetFor', 'today', 'weekStats', 'review', 'applyReview', 'reviewDue', 'gain']) assert.equal(typeof P[k], 'function', k);
  assert.deepEqual(J(P.GOALS), ['longevity', 'energy', 'weight', 'sleep', 'stress']);
  assert.deepEqual(Object.keys(P.CATS).sort(), ['activity', 'alcohol', 'nutrition', 'sleep', 'stress', 'tobacco', 'weight']);
  for (const c of Object.keys(P.CATS)) for (const id of P.CATS[c]) assert.ok(LS.VAR[id], 'variable du modèle : ' + id);
});

test('questionnaire par défaut : 5 étapes, valeurs tirées du profil', () => {
  const q = P.questions(sedentary());
  assert.deepEqual(J(q.map((x) => x.id)), ['goal', 'cats', 'minutes', 'pace', 'weeks']);
  const by = Object.fromEntries(q.map((x) => [x.id, x]));
  assert.equal(by.goal.kind, 'single'); assert.equal(by.cats.kind, 'multi'); assert.equal(by.minutes.kind, 'number');
  assert.ok(P.GOALS.includes(by.goal.def));
  assert.ok(by.cats.def.length >= 1 && by.cats.def.every((c) => P.CATS[c]));
  assert.equal(by.pace.def, 'normal');
  assert.ok([4, 8, 12].includes(by.weeks.def));
  assert.deepEqual(J(by.weeks.options.map((o) => o.value)), [4, 8, 12]);
  // Profil vide ou ancien : aucune exception
  assert.doesNotThrow(() => P.questions(null));
  assert.doesNotThrow(() => P.questions({}));
  // Surpoids marqué, non fumeur → but « poids »
  const w = sedentary(); w.values.smoke = 'never'; w.values.weight = 105;
  assert.equal(P.questions(w)[0].def, 'weight');
  // Plan construit sans réponses = valeurs par défaut
  const p = P.build(undefined, sedentary(), WED);
  assert.equal(p.v, 1); assert.equal(p.pace, 'normal'); assert.equal(p.speed, 1); assert.deepEqual(J(p.reviews), {});
  assert.ok(Object.keys(p.steps).length > 0);
});

test('build : chaque but donne un plan valide', () => {
  for (const goal of P.GOALS) {
    const p = P.build({ goal }, sedentary(), WED);
    assert.equal(p.goal, goal);
    assert.equal(p.from, 'rules');
    assert.match(p.start, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(Object.keys(p.steps).length >= 1, goal);
    assert.deepEqual(J(P.sanitize(p)), J(p), 'plan déjà propre : ' + goal);
  }
});

test('build : chaque catégorie produit au moins une étape (profil à améliorer)', () => {
  for (const c of Object.keys(P.CATS)) {
    const p = P.build({ cats: [c], pace: 'normal', weeks: 8, minutes: 30 }, sedentary(), WED);
    const ids = Object.keys(p.steps);
    assert.ok(ids.length >= 1 && ids.length <= 2, c + ' : ' + ids);
    assert.ok(ids.every((id) => P.CATS[c].includes(id)), c);
    for (const id of ids) assert.notEqual(p.steps[id].from, p.steps[id].to, c + '/' + id);
  }
  // Profil déjà sain : sommeil et activité gardent le bon niveau, tabac rien à faire
  const h = P.build({ cats: ['sleep', 'activity', 'tobacco'] }, healthy(), WED);
  assert.equal(h.steps.sleep.from, h.steps.sleep.to);
  assert.equal(h.steps.mvpa.from, h.steps.mvpa.to);
  assert.equal(h.steps.smoke, undefined);
});

test('le plan commence un lundi (semaine en cours, ou suivante si créé en fin de semaine)', () => {
  assert.equal(P.build({}, sedentary(), WED).start, '2026-06-08');
  assert.equal(P.build({}, sedentary(), D('2026-06-13')).start, '2026-06-15'); // samedi
});

test('bornes de sécurité : sommeil 7–9 h, activité plafonnée, poids ≤ 1 %/semaine, tabac et alcool en baisse', () => {
  const prof = sedentary();
  for (const pace of P.PACES) for (const weeks of [4, 8, 12]) for (const minutes of [5, 30, 120]) {
    const p = P.build({ cats: Object.keys(P.CATS), pace, weeks, minutes }, prof, WED);
    p.speed = P.SPEED_MAX; // pire cas : vitesse maximale
    const all = P.build({ cats: ['sleep', 'activity', 'weight', 'tobacco', 'alcohol', 'nutrition', 'stress'], pace, weeks, minutes }, prof, WED);
    all.speed = P.SPEED_MAX;
    for (const plan of [p, all]) {
      const s = plan.steps;
      if (s.sleep) assert.ok(s.sleep.to >= 7 && s.sleep.to <= 9, 'sommeil ' + s.sleep.to);
      if (s.mvpa) assert.ok(s.mvpa.to <= 420 && s.mvpa.to <= Math.max(minutes * 7, s.mvpa.from), 'activité ' + s.mvpa.to);
      if (s.alcohol) assert.ok(s.alcohol.to < s.alcohol.from && s.alcohol.to >= 0);
      if (s.smoke) assert.ok(s.smoke.to < s.smoke.from && s.smoke.to >= 0);
      if (s.weight) {
        const h2 = 1.77 * 1.77;
        assert.ok(s.weight.to / h2 >= 20, 'IMC final ≥ 20');
        let prev = s.weight.from;
        for (let w = 0; w < plan.weeks; w++) {
          const x = P.targetFor(plan, 'weight', w);
          assert.ok(prev - x <= s.weight.from * 0.01 + 1e-6, `perte ${prev - x} kg en semaine ${w}`);
          prev = x;
        }
      }
      if (s.sleep) {
        let prev = s.sleep.from;
        for (let w = 0; w < plan.weeks; w++) { const x = P.targetFor(plan, 'sleep', w); assert.ok(x - prev <= 0.5 + 1e-6, 'sommeil +' + (x - prev)); prev = x; }
      }
      // Missions : toujours entre 5 et 50 XP, titre ≤ 80 caractères, version « 2 minutes »
      for (const m of P.today(plan, prof, D('2026-06-14'))) {
        assert.ok(m.xp >= 5 && m.xp <= 50); assert.ok(m.title.length <= 80); assert.ok(m.mini && m.mini.length > 3);
        if (m.varId === 'mvpa') assert.ok(m.amount <= Math.max(5, minutes), 'activité du jour ' + m.amount);
      }
    }
  }
  // Pas de perte de poids pour un IMC normal ou bas
  const thin = sedentary(); thin.values.weight = 55;
  assert.equal(P.build({ cats: ['weight'] }, thin, WED).steps.weight, undefined);
  // Grand dormeur : la cible redescend dans 7–9 h
  const long = sedentary(); long.values.sleep = 10.5;
  const ls = P.build({ cats: ['sleep'] }, long, WED).steps.sleep;
  assert.ok(ls.to <= 9 && ls.to >= 7);
  // Plan corrompu avec cible dangereuse : bornée à la lecture
  const bad = P.build({ cats: ['sleep', 'activity'] }, sedentary(), WED);
  bad.steps.sleep.to = 14; bad.steps.mvpa.to = 5000;
  const clean = P.sanitize(bad);
  assert.ok(clean.steps.sleep.to <= 9 && clean.steps.mvpa.to <= 420);
});

test('progression graduelle et monotone vers la cible (exemple : 10 → 20 → 30 min/jour)', () => {
  const prof = sedentary();
  const p = P.build({ cats: ['activity', 'sleep', 'alcohol', 'tobacco', 'weight', 'nutrition'], pace: 'normal', weeks: 8, minutes: 45 }, prof, WED);
  for (const id of Object.keys(p.steps)) {
    const s = p.steps[id], dir = Math.sign(s.to - s.from);
    let prev = s.from;
    for (let w = 0; w < p.weeks; w++) {
      const x = P.targetFor(p, id, w);
      assert.ok(dir >= 0 ? x >= prev - 1e-9 : x <= prev + 1e-9, `${id} semaine ${w} : ${prev} → ${x}`);
      prev = x;
    }
    assert.ok(Math.abs(P.targetFor(p, id, p.weeks - 1) - s.to) < 1e-6, id + ' atteint la cible');
  }
  // Activité : environ +10 min/jour par semaine
  const mv = [0, 1, 2].map((w) => P.targetFor(p, 'mvpa', w) / 7);
  assert.ok(mv[1] - mv[0] >= 5 && mv[1] - mv[0] <= 15, 'pas hebdomadaire ' + (mv[1] - mv[0]));
  // Alcool : baisse de quelques verres par semaine au plus ; en douceur, −1 verre par semaine
  const g = P.build({ cats: ['alcohol'], pace: 'gentle', weeks: 8 }, prof, WED);
  assert.equal(g.steps.alcohol.from - g.steps.alcohol.to, 8);
  // Vitesse plus grande → cible atteinte plus tôt, jamais dépassée
  const fast = Object.assign({}, p, { speed: 1.25 });
  assert.ok(P.targetFor(fast, 'mvpa', 2) >= P.targetFor(p, 'mvpa', 2));
  assert.ok(P.targetFor(fast, 'mvpa', 7) <= p.steps.mvpa.to);
  assert.equal(P.targetFor(p, 'inconnu', 1), null);
});

test('weekOf : 0-based, borné au début et à la fin', () => {
  const p = P.build({ weeks: 4 }, sedentary(), WED); // début lundi 8 juin
  assert.equal(P.weekOf(p, D('2026-06-01')), 0);
  assert.equal(P.weekOf(p, D('2026-06-08')), 0);
  assert.equal(P.weekOf(p, D('2026-06-14')), 0);
  assert.equal(P.weekOf(p, D('2026-06-15')), 1);
  assert.equal(P.weekOf(p, D('2026-07-05')), 3);
  assert.equal(P.weekOf(p, D('2027-01-01')), 3);
  assert.equal(P.weekOf(null, WED), 0);
  assert.equal(P.weekOf(p, 'pas une date'), 0);
});

test('today : missions p:varId du jour, avec version « 2 minutes »', () => {
  const prof = withPlan(sedentary(), { cats: ['activity', 'tobacco', 'alcohol'], minutes: 30 });
  const ms = P.today(prof.game.plan, prof, WED);
  assert.ok(ms.length >= 2);
  for (const m of ms) {
    assert.match(m.id, /^p:[a-z0-9_]+$/);
    assert.equal(m.id, 'p:' + m.varId);
    assert.ok(typeof m.title === 'string' && m.title.length > 0);
    assert.ok(typeof m.mini === 'string' && m.mini.length > 0);
    assert.ok(m.xp >= 5 && m.xp <= 50);
  }
  const mv = ms.find((m) => m.varId === 'mvpa');
  assert.match(mv.title, /^\d+ min d'activité aujourd'hui$/);
  const sm = ms.find((m) => m.varId === 'smoke');
  assert.match(sm.title, /^Au plus \d+ cigarettes? aujourd'hui$/);
  assert.ok(sm.amount < 20);
  // Alcool : « Journée sans alcool » seulement certains jours
  const alcDays = [0, 1, 2, 3, 4, 5, 6].filter((i) => P.today(prof.game.plan, prof, D('2026-06-' + (15 + i))).some((m) => m.varId === 'alcohol'));
  assert.ok(alcDays.length >= 1 && alcDays.length <= 7);
  // Arrêt déclaré dans le profil : journée sans tabac
  prof.values.smoke = 'former';
  assert.equal(P.today(prof.game.plan, prof, WED).find((m) => m.varId === 'smoke').title, 'Journée sans tabac');
  assert.deepEqual(J(P.today(null, prof, WED)), []);
});

test('missions.js : missions du plan dans today(), from plan, remplacent les g: de la même variable', () => {
  const M = LS.missionsLogic;
  const prof = withPlan(sedentary({ goal: { created: WED.toISOString(), targets: { mvpa: 300, fv: 5 } } }), { cats: ['activity'], minutes: 30 });
  M.add(prof, { id: 'g:mvpa', title: '45 min d\'activité aujourd\'hui', varId: 'mvpa', amount: 45, unit: 'min', from: 'app', auto: true });
  M.add(prof, { title: 'Boire de l\'eau', xp: 10 });
  const t = M.today(prof, { list: [] }, WED);
  assert.ok(!t.some((m) => m.id === 'g:mvpa'), 'g:mvpa remplacée');
  const pm = t.find((m) => m.id === 'p:mvpa');
  assert.ok(pm); assert.equal(pm.from, 'plan'); assert.equal(pm.key, 'm:p:mvpa'); assert.ok(pm.label);
  assert.ok(t.some((m) => m.title === 'Boire de l\'eau'));
  const props = M.propose(prof, { list: [] }, WED).map((p) => p.id);
  assert.ok(!props.includes('g:mvpa')); assert.ok(props.includes('g:fv'));
  // Sans plan : comportement inchangé
  delete prof.game.plan;
  assert.ok(M.today(prof, { list: [] }, WED).some((m) => m.id === 'g:mvpa'));
});

test('weekStats : taux de réussite à partir des coches m:p:…', () => {
  const prof = withPlan(sedentary(), { cats: ['activity'], minutes: 30 });
  const wk = P.weekKey(WED);
  assert.equal(wk, '2026-W24');
  const empty = P.weekStats(prof, prof.game.plan, wk);
  assert.ok(empty.total > 0); assert.equal(empty.done, 0); assert.equal(empty.rate, 0);
  prof.game.days = {};
  for (let i = 0; i < 7; i++) {
    const d = new Date(2026, 5, 8 + i, 12), k = `2026-06-${String(8 + i).padStart(2, '0')}`;
    prof.game.days[k] = P.today(prof.game.plan, prof, d).map((m) => 'm:' + m.id);
  }
  const full = P.weekStats(prof, prof.game.plan, wk);
  assert.equal(full.done, full.total); assert.equal(full.rate, 1);
  prof.game.days['2026-06-11'] = []; // jeudi : le plan (créé le mercredi) existe déjà
  const part = P.weekStats(prof, prof.game.plan, wk);
  assert.ok(part.rate < 1 && part.rate > 0.5);
  assert.deepEqual(J(P.weekStats(prof, prof.game.plan, 'n\'importe quoi')), { done: 0, total: 0, rate: 0 });
});

test('review : les 4 décisions et la vitesse', () => {
  const prof = withPlan(sedentary(), { cats: ['activity'] });
  const plan = prof.game.plan;
  const up = P.review(plan, { done: 9, total: 10, rate: 0.9, week: 1 });
  assert.equal(up.decision, 'up'); assert.ok(up.speed > 1); assert.ok(up.message);
  const keep = P.review(plan, { done: 7, total: 10, rate: 0.7, week: 1 });
  assert.equal(keep.decision, 'keep'); assert.equal(keep.speed, 1);
  const down = P.review(plan, { done: 4, total: 10, rate: 0.4, week: 1 });
  assert.equal(down.decision, 'down'); assert.ok(down.speed < 1);
  const rep = P.review(plan, { done: 1, total: 10, rate: 0.1, week: 1 }, { focus: 'sleep' });
  assert.equal(rep.decision, 'repeat'); assert.ok(rep.speed < 1); assert.equal(rep.focus, 'sleep');
  // Refaire la semaine : le palier de la semaine suivante = celui de la semaine bilan
  const after = Object.assign({}, plan, { speed: rep.speed });
  assert.ok(Math.abs(P.targetFor(after, 'mvpa', 2) - P.targetFor(plan, 'mvpa', 1)) < 0.01);
  // Fatigue signalée : pas d'accélération ; focus invalide ignoré
  assert.equal(P.review(plan, { rate: 0.95 }, { mood: 1, focus: 'xxx' }).decision, 'keep');
  assert.equal(P.review(plan, { rate: 0.95 }, { focus: 'xxx' }).focus, null);
  // Vitesse bornée
  let p2 = Object.assign({}, plan);
  for (let i = 0; i < 10; i++) p2 = Object.assign({}, p2, { speed: P.review(p2, { rate: 1 }).speed });
  assert.ok(p2.speed <= P.SPEED_MAX);
  // Entrées farfelues : jamais d'exception
  assert.doesNotThrow(() => P.review(null, null, null));
});

test('applyReview enregistre le bilan et la vitesse ; le focus met ses missions en tête', () => {
  const prof = withPlan(sedentary(), { cats: ['activity', 'sleep'] });
  const wk = P.weekKey(WED);
  const r = P.review(prof.game.plan, P.weekStats(prof, prof.game.plan, wk), { focus: 'sleep', mood: 4 });
  assert.equal(P.applyReview(prof, wk, r), true);
  const rec = prof.game.plan.reviews[wk];
  assert.equal(rec.decision, r.decision); assert.equal(rec.focus, 'sleep'); assert.equal(rec.mood, 4); assert.ok(rec.at);
  assert.equal(prof.game.plan.speed, r.speed);
  const t = P.today(prof.game.plan, prof, D('2026-06-16'));
  assert.equal(t[0].cat, 'sleep'); assert.equal(t[0].focus, true);
  assert.equal(P.applyReview({}, wk, r), false);
  assert.equal(P.applyReview(prof, 'mauvaise-clé', r), false);
});

test('reviewDue : dimanche, lundi de rattrapage, déjà fait', () => {
  const prof = withPlan(sedentary(), { weeks: 4 }); // début lundi 8 juin
  assert.equal(P.reviewDue(prof, D('2026-06-10')), null); // mercredi
  assert.equal(P.reviewDue(prof, D('2026-06-14')), '2026-W24'); // dimanche
  assert.equal(P.reviewDue(prof, D('2026-06-15')), '2026-W24'); // lundi : rattrapage
  assert.equal(P.reviewDue(prof, D('2026-06-16')), null); // mardi : trop tard
  P.applyReview(prof, '2026-W24', P.review(prof.game.plan, { rate: 0.7 }));
  assert.equal(P.reviewDue(prof, D('2026-06-14')), null); // déjà fait
  assert.equal(P.reviewDue(prof, D('2026-06-15')), null);
  assert.equal(P.reviewDue(prof, D('2026-06-21')), '2026-W25');
  assert.equal(P.reviewDue(prof, D('2026-07-06')), '2026-W27'); // lundi après la dernière semaine
  assert.equal(P.reviewDue(prof, D('2026-07-12')), null); // plan terminé
  assert.equal(P.reviewDue(prof, D('2026-06-07')), null); // avant le début
  assert.equal(P.reviewDue(sedentary(), D('2026-06-14')), null); // pas de plan
  // Plan créé un samedi : pas de bilan le lendemain (le plan commence lundi)
  const late = withPlan(sedentary(), {}, D('2026-06-13'));
  assert.equal(P.reviewDue(late, D('2026-06-14')), null);
});

test('plan corrompu ou ancien profil : jamais d\'exception', () => {
  const junk = [null, undefined, 42, 'plan', [], {}, { start: 'hier' }, { start: '2026-06-08', steps: 'x', weeks: 'abc', speed: 'vite', reviews: [] },
    { start: '2026-06-08', weeks: 8, steps: { mvpa: { from: 'a', to: 3 }, __proto__: { from: 1, to: 2 }, sleep: null, inconnu: { from: 1, to: 2 } }, reviews: { 'x': 1, '2026-W24': 'oui' } }];
  for (const plan of junk) {
    const prof = sedentary(); prof.game = { plan, days: 'n/a' };
    assert.doesNotThrow(() => {
      P.weekOf(plan, WED); P.targetFor(plan, 'mvpa', 1); P.today(plan, prof, WED); P.weekStats(prof, plan, '2026-W24');
      P.review(plan, {}, {}); P.reviewDue(prof, D('2026-06-14')); P.gain(plan, prof); P.applyReview(prof, '2026-W24', { decision: 'up' });
      LS.missionsLogic.today(prof, { list: [] }, WED); LS.missionsLogic.propose(prof, { list: [] }, WED);
    }, JSON.stringify(plan));
  }
  const s = P.sanitize(junk[8]);
  assert.deepEqual(Object.keys(s.steps), []);
  assert.deepEqual(J(s.reviews), {});
  assert.equal(s.speed, 1);
  for (const prof of [null, {}, { game: null }, { game: { plan: null } }, { values: null, game: 5 }]) {
    assert.doesNotThrow(() => { P.reviewDue(prof, WED); P.build({}, prof, WED); P.questions(prof); LS.missionsLogic.today(prof, { list: [] }, WED); });
  }
});

test('variable retirée : ignorée à la construction et dans les missions du jour', () => {
  const prof = sedentary({ excluded: ['mvpa', 'weight'] });
  const p = P.build({ cats: ['activity', 'weight'] }, prof, WED);
  assert.equal(p.steps.mvpa, undefined);
  assert.equal(p.steps.weight, undefined);
  // Variable retirée après la création du plan
  const q = withPlan(sedentary(), { cats: ['activity'] });
  assert.ok(P.today(q.game.plan, q, WED).some((m) => m.varId === 'mvpa'));
  q.excluded = ['mvpa'];
  assert.ok(!P.today(q.game.plan, q, WED).some((m) => m.varId === 'mvpa'));
  assert.ok(!LS.missionsLogic.today(q, { list: [] }, WED).some((m) => m.id === 'p:mvpa'));
  assert.doesNotThrow(() => P.gain(q.game.plan, q));
});

test('gain : années gagnées à la fin du plan pour un profil sédentaire', () => {
  const prof = sedentary();
  const p = P.build({ goal: 'longevity', cats: ['activity', 'tobacco', 'alcohol'], weeks: 12 }, prof, WED);
  const g = P.gain(p, prof);
  assert.ok(g.dLE > 0, 'gain ' + g.dLE);
  assert.ok(g.dHALE >= 0);
  assert.ok(g.dLE < 20);
  // Profil déjà sain, plan de maintien : gain nul
  const h = healthy();
  assert.equal(P.gain(P.build({ cats: ['activity'] }, h, WED), h).dLE, 0);
  assert.deepEqual(J(P.gain(null, prof)), { dLE: 0, dHALE: 0 });
});

test('anglais : titres des missions du plan traduits', () => {
  const EN = loadLS(['i18n/en-missions.js', 'i18n/en-plan.js']);
  const tEn = (s) => { if (EN.I18N_EN[s] != null) return EN.I18N_EN[s]; let o = s; for (const [re, rep] of EN.I18N_EN_PATTERNS) o = o.replace(re, rep); return o; };
  const prof = withPlan(sedentary(), { cats: Object.keys(P.CATS), minutes: 30 });
  for (let i = 0; i < 7; i++) {
    for (const m of P.today(prof.game.plan, prof, D('2026-06-' + (15 + i)))) {
      assert.notEqual(tEn(m.title), m.title, 'sans traduction : ' + m.title);
      assert.notEqual(tEn(m.mini), m.mini, 'sans traduction : ' + m.mini);
    }
  }
  for (const msg of Object.values(P.MESSAGES)) assert.notEqual(tEn(msg), msg);
});
