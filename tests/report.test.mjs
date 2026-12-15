// Tests de la logique pure du rapport soignant (S1). Usage : node --test tests/report.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLS } from './helpers/load.mjs';

const LS = loadLS(['sources.js', 'model.js', 'engine.js', 'plan.js', 'app/report.js']);
const R = LS.reportLogic;
const NOW = new Date(2026, 5, 10, 12, 0);
const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const ago = (n) => { const d = new Date(NOW); d.setDate(d.getDate() - n); return dk(d); };

function profil(extra = {}) {
  const birth = new Date(NOW); birth.setFullYear(birth.getFullYear() - 42); birth.setMonth(birth.getMonth() - 3);
  const prof = { id: 'p1', name: 'Camille Dupont', sex: 'F', country: 'FR', height: 165, birth: birth.toISOString(), values: LS.defaultValues(), checkins: {}, game: { days: {} } };
  return Object.assign(prof, extra);
}
function opts(prof, extra = {}) {
  const flat = LS.engine.flat(prof, prof.values, NOW);
  const ev = LS.engine.evaluate(flat);
  return Object.assign({ now: NOW, ev, lev: LS.engine.levers(flat), streak: 3 }, extra);
}

test('le module s\'expose sans application', () => {
  assert.ok(R && typeof R.build === 'function' && typeof R.page === 'function');
});

test('sans demande : ni prénom, ni nom, ni date de naissance, ni identifiant dans le rapport', () => {
  const prof = profil({ name: 'Camille Dupont' });
  const html = R.page(R.build(prof, opts(prof)));
  assert.ok(!/Camille|Dupont/.test(html));
  assert.ok(!html.includes(prof.birth) && !/\b19\d\d-\d\d-\d\d\b/.test(html));
  assert.ok(!html.includes('p1"') && !html.includes(prof.id + '<'));
  assert.match(html, /42 ans/);
  assert.match(html, /Femme/);
  assert.match(html, /France/);
  assert.match(html, /Pas un avis médical/);
});

test('avec « Inclure mon prénom » : le nom apparaît, échappé', () => {
  const prof = profil({ name: '<img src=x onerror=alert(1)>&"\'' });
  const html = R.page(R.build(prof, opts(prof, { includeName: true })));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;&amp;&quot;&#39;'));
});

test('page autonome : A4, clair, sans script ni ressource externe', () => {
  const prof = profil();
  const html = R.page(R.build(prof, opts(prof)));
  assert.match(html, /^<!doctype html>/);
  assert.ok(!/<script|<link|<iframe|<img|src=|@import|url\(/i.test(html));
  assert.ok(html.includes('size:A4'));
  assert.ok(/background:#fff/.test(html) && !/background:#0|#0a0a0b/.test(html));
  assert.ok(html.includes('<meta charset="utf-8">'));
});

test('résultats, leviers, valeurs saisies et sources sont présents', () => {
  const prof = profil();
  const d = R.build(prof, opts(prof));
  assert.ok(d.results.le > 60 && d.results.hale > 40);
  assert.ok(d.levers.length > 0 && d.values.length > 10 && d.sources.length > 0);
  const html = R.body(d);
  assert.ok(html.includes('Résultats du simulateur') && html.includes('Sources') && html.includes('Valeurs saisies'));
  assert.ok(d.sources.every((s) => s.url === null || s.url.startsWith('https://')));
});

test('variables retirées : absentes des valeurs, leviers et habitudes', () => {
  const prof = profil();
  prof.game.days[ago(0)] = ['lv:alcohol'];
  const d = R.build(prof, opts(prof, { isExcluded: (id) => id === 'alcohol' }));
  assert.ok(!d.values.some((v) => v.id === 'alcohol') && !d.levers.some((l) => l.id === 'alcohol') && d.habits.top.length === 0);
});

test('plan : semaine par semaine, bilans du dimanche, progression', () => {
  const prof = profil();
  const start = new Date(NOW); start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - 14); // lundi, il y a 2 semaines
  const plan = LS.Plan.build({ goal: 'energy', cats: ['activity', 'sleep'], minutes: 30, pace: 'normal', weeks: 8 }, prof, start);
  prof.game.plan = plan;
  const wk = LS.Plan.weekKey(start);
  plan.reviews[wk] = { done: 5, total: 7, rate: 0.71, mood: 4, decision: 'keep', at: '2026-05-31' };
  const mon = new Date(start);
  prof.game.days[dk(mon)] = Object.keys(plan.steps).map((id) => 'm:p:' + id);
  const d = R.build(prof, opts(prof));
  assert.ok(d.plan && d.plan.rows.length === 3, 'semaines 1 à 3');
  assert.equal(d.plan.rows[0].review.decision, 'keep');
  assert.ok(d.plan.rows[0].done > 0 && d.plan.rows[0].total >= d.plan.rows[0].done);
  assert.ok(d.plan.rows[0].targets.length > 0);
  const html = R.body(d);
  assert.ok(html.includes('Plan en cours') && html.includes('Garder le rythme') && html.includes('humeur'));
});

test('habitudes sur 30 jours : jours actifs, taux, séries ; bilans du jour : moyennes', () => {
  const prof = profil();
  for (let i = 0; i < 15; i++) prof.game.days[ago(i)] = ['lv:mvpa', 'm:p:sleep'];
  prof.game.days[ago(40)] = ['lv:mvpa']; // hors fenêtre
  prof.checkins[ago(1)] = { sleep: 7, steps: 8000, active: 30, mood: 8 };
  prof.checkins[ago(2)] = { sleep: 6, steps: 4000, active: null, mood: null };
  const d = R.build(prof, opts(prof));
  assert.equal(d.habits.activeDays, 15); assert.equal(d.habits.rate, 0.5);
  assert.equal(d.habits.top[0].n, 15);
  assert.equal(d.habits.streak, 3);
  assert.equal(d.checkins.n, 2); assert.equal(d.checkins.sleep, 6.5); assert.equal(d.checkins.steps, 6000); assert.equal(d.checkins.active, 30);
});

test('échappement : valeurs et textes dynamiques ne produisent jamais de balise', () => {
  const prof = profil({ name: '"><script>alert(1)</script>' });
  const html = R.page(R.build(prof, opts(prof, { includeName: true, fmt: () => '<script>x</script>' })));
  assert.ok(!/<script/i.test(html));
  assert.equal(R.E('<a href="x">\'&'), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;');
  assert.equal(R.E(null), '');
});

test('profil minimal ou abîmé : pas d\'exception', () => {
  for (const prof of [{ id: 'z' }, { id: 'z', values: null, game: [], checkins: 5 }, { id: 'z', birth: 'n\'importe quoi', country: '__proto__' }]) {
    const html = R.page(R.build(prof, { now: NOW }));
    assert.match(html, /Pas un avis médical/);
  }
});

test('interface : aperçu imprimable, boutons Imprimer / Télécharger, feuille @media print', () => {
  const js = readFileSync(new URL('../app/js/app/report.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../app/css/extras.css', import.meta.url), 'utf8');
  assert.ok(js.includes('window.print()') && js.includes('downloadFile') && js.includes('Inclure mon prénom'));
  assert.ok(css.includes('@media print') && css.includes('#report-preview'));
  assert.ok(!/\beval\s*\(|new Function|document\.write/.test(js));
});
