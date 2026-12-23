// Tests de la logique pure de health.js (N1). Usage : node --test tests/health.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { loadLS } from './helpers/load.mjs';

const LS = loadLS(['app/health.js']);
const H = LS.healthLogic;
const at = (day, hh, mm = 0) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, hh, mm).toISOString(); };

test('le module s\'expose sans application (pas d\'erreur hors navigateur)', () => {
  assert.ok(H && typeof H.summarize === 'function');
  assert.equal(H.REMINDER_ID >= 9000 && H.REMINDER_ID <= 9099, true);
  assert.deepEqual([...H.HC_TYPES], ['Steps', 'SleepSession', 'ExerciseSession']);
});

test('Health Connect → bilan du jour : pas, sommeil (fin de nuit ce jour-là), minutes actives', () => {
  const day = '2026-06-10';
  const recs = {
    Steps: [
      { startTime: at(day, 8), endTime: at(day, 9), count: 3000 },
      { startTime: at(day, 18), endTime: at(day, 19), count: 2500 },
      { startTime: at('2026-06-09', 23), endTime: at(day, 1), count: 400 }, // moitié dans la journée
      { startTime: at('2026-06-09', 10), endTime: at('2026-06-09', 11), count: 9999 } // autre jour
    ],
    SleepSession: [
      { startTime: at('2026-06-09', 23), endTime: at(day, 7), stages: [{ startTime: at(day, 3), endTime: at(day, 3, 30), stage: 1 }] },
      { startTime: at(day, 22), endTime: at('2026-06-11', 6) } // compte pour le lendemain
    ],
    ExerciseSession: [{ startTime: at(day, 12), endTime: at(day, 12, 45) }, { startTime: at('2026-06-09', 23, 50), endTime: at(day, 0, 20) }]
  };
  const s = H.summarize(recs, day);
  assert.equal(s.steps, 5700);
  assert.equal(s.sleep, 7.5);
  assert.equal(s.active, 65);
  assert.deepEqual({ ...H.summarize({}, day) }, { steps: null, sleep: null, active: null });
  assert.deepEqual(H.summarize({ Steps: [{ startTime: 'x', count: 5 }, { startTime: at(day, 9), endTime: at(day, 10), count: -3 }] }, day).steps, null);
});

test('fusion du bilan : jamais d\'écrasement d\'une saisie manuelle, mise à jour des champs automatiques', () => {
  const manual = { steps: 4000, active: null, sleep: 6, drinks: 1, cigs: 0, stress: 4, mood: 7, quests: ['x'] };
  const r = H.mergeCheckin(manual, { steps: 9000, sleep: 8, active: 30 });
  assert.equal(r.changed, true);
  assert.equal(r.rec.steps, 4000);
  assert.equal(r.rec.sleep, 6);
  assert.equal(r.rec.active, 30);
  assert.deepEqual([...r.rec.auto], ['active']);
  assert.deepEqual(r.rec.quests, ['x']);
  assert.equal(manual.active, null, 'entrée intacte');
  const r2 = H.mergeCheckin(r.rec, { active: 50, steps: 1 });
  assert.equal(r2.rec.active, 50);
  assert.equal(r2.rec.steps, 4000);
  const same = H.mergeCheckin(r2.rec, { active: 50 });
  assert.equal(same.changed, false);
  assert.equal(same.rec, r2.rec);
  const fresh = H.mergeCheckin(undefined, { steps: 1200, sleep: null });
  assert.equal(fresh.rec.steps, 1200);
  assert.equal(fresh.rec.drinks, null);
  assert.deepEqual([...fresh.rec.auto], ['steps']);
  assert.deepEqual({ ...H.mergeCheckin(undefined, { steps: null }) }, { rec: null, changed: false });
});

test('applyDays : seuls les jours modifiés sont renvoyés, la saisie manuelle reste', () => {
  const prof = { checkins: { '2026-06-09': { steps: 3000, active: 20, sleep: 7, quests: [] } } };
  const days = H.applyDays(prof, { '2026-06-09': { steps: 8000, active: 40, sleep: 8 }, '2026-06-10': { steps: 500, active: null, sleep: 6.5 } });
  assert.deepEqual([...days], ['2026-06-10']);
  assert.equal(prof.checkins['2026-06-09'].steps, 3000);
  assert.equal(prof.checkins['2026-06-10'].sleep, 6.5);
});

test('jours lus et fenêtre de lecture : hier et aujourd\'hui, sommeil depuis la veille à midi', () => {
  const now = new Date(2026, 0, 1, 10);
  assert.deepEqual([...H.syncDays(now)], ['2025-12-31', '2026-01-01']);
  const q = H.queryRange('2026-01-01');
  assert.equal(q.type, 'between');
  assert.equal(new Date(q.startTime).getTime(), new Date(2025, 11, 31, 12).getTime());
  assert.equal(new Date(q.endTime).getTime(), new Date(2026, 0, 2).getTime());
});

test('heure la plus efficace : la plus fréquente, égalité → la plus tôt, trop peu de coches → null', () => {
  assert.equal(H.bestHour({ 7: 2, 18: 5, 21: 1 }), 18);
  assert.equal(H.bestHour({ '9': 3, '20': 3 }), 9);
  assert.equal(H.bestHour({ 8: 2 }), null);
  assert.equal(H.bestHour(undefined), null);
  assert.equal(H.bestHour({ 0: 4 }), 0);
  assert.equal(H.hourText(7), '07 h');
  const prof = {};
  H.recordHour(prof, new Date(2026, 5, 1, 19, 30));
  H.recordHour(prof, new Date(2026, 5, 2, 19, 5));
  H.recordHour(prof, new Date(2026, 5, 2, 8, 5));
  assert.deepEqual({ ...prof.game.hours }, { 19: 2, 8: 1 });
  assert.equal(H.bestHour(prof.game.hours), 19);
});

test('données du widget : série, missions faites / total, gels', () => {
  const w = H.widgetData({ streak: 12, items: [{ done: true }, { done: false }, { done: true }], freezes: 2, now: new Date(2026, 5, 3, 9) });
  assert.equal(w.v, 1);
  assert.equal(w.streak, 12);
  assert.equal(w.done, 2);
  assert.equal(w.total, 3);
  assert.equal(w.freezes, 2);
  assert.equal(w.day, '2026-06-03');
  assert.equal(typeof w.labels.streak, 'string');
  const z = H.widgetData();
  assert.deepEqual([z.streak, z.done, z.total, z.freezes], [0, 0, 0, 0]);
  assert.equal(H.WIDGET_KEY, 'lifespan.widget');
});

test('widget natif : lit la même clé dans les préférences Capacitor et ouvre l\'app', () => {
  const java = 'android-extra/java/app/lifespan/simulator/LifespanWidgetProvider.java';
  assert.ok(existsSync(java), java);
  const src = readFileSync(java, 'utf8');
  assert.match(src, /"CapacitorStorage"/);
  assert.match(src, /"lifespan\.widget"/);
  assert.match(src, /FLAG_IMMUTABLE/);
  const wf = readFileSync('.github/workflows/android.yml', 'utf8');
  assert.match(wf, /node android-extra\/patch-android\.mjs/);
  assert.match(wf, /Publier dans Releases\r?\n\s+if: github\.ref == 'refs\/heads\/main'/, 'la release n\'est publiée que depuis main');
});

test('manifeste Android : permissions Health Connect en lecture seule, widget, idempotent ; minSdk 26', async () => {
  const { patchManifest, patchVariables, patchRootBuild } = await import('../android-extra/patch-android.mjs');
  const base = '<?xml version="1.0" encoding="utf-8"?>\n<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n\n    <application android:label="@string/app_name">\n\n        <activity android:name=".MainActivity" android:exported="true">\n            <intent-filter>\n                <action android:name="android.intent.action.MAIN" />\n            </intent-filter>\n        </activity>\n    </application>\n\n    <uses-permission android:name="android.permission.INTERNET" />\n</manifest>\n';
  const once = patchManifest(base);
  for (const p of ['READ_STEPS', 'READ_SLEEP', 'READ_EXERCISE', 'READ_VO2_MAX', 'READ_RESTING_HEART_RATE', 'READ_WEIGHT', 'READ_BLOOD_PRESSURE']) assert.ok(once.includes('android.permission.health.' + p), p);
  assert.doesNotMatch(once, /permission\.health\.WRITE_/);
  assert.match(once, /com\.google\.android\.apps\.healthdata/);
  assert.match(once, /ACTION_SHOW_PERMISSIONS_RATIONALE[\s\S]*<\/activity>/);
  assert.match(once, /VIEW_PERMISSION_USAGE/);
  assert.match(once, /<receiver[\s\S]*LifespanWidgetProvider[\s\S]*@xml\/lifespan_widget_info[\s\S]*<\/receiver>\s*<\/application>/);
  assert.match(once, /android:windowSoftInputMode="adjustResize"/, 'clavier tactile redimensionne la vue');
  assert.equal(patchManifest(once), once, 'idempotent');
  assert.equal(patchVariables('ext {\n    minSdkVersion = 23\n}'), 'ext {\n    minSdkVersion = 26\n}');
  assert.equal(patchVariables('    minSdkVersion = 28'), '    minSdkVersion = 28');
  assert.equal(patchVariables('    compileSdkVersion = 35\n    targetSdkVersion = 35'), '    compileSdkVersion = 36\n    targetSdkVersion = 35');
  assert.equal(patchRootBuild("classpath 'com.android.tools.build:gradle:8.7.2'"), "classpath 'com.android.tools.build:gradle:8.9.1'");
  assert.equal(patchRootBuild("classpath 'com.android.tools.build:gradle:8.10.0'"), "classpath 'com.android.tools.build:gradle:8.10.0'");
});

const prof = (over = {}) => ({ game: { notif: { on: true }, adv: { mode: 'aventure' }, days: { '2026-06-10': ['x'] }, ...over }, quests: [], checkins: {} });
const NOW = new Date(2026, 5, 10, 9, 0);
const day = (n) => new Date(n.at).getDate();

test('planNotifs : éteint par défaut, identifiants 9010–9029, au plus 2 par jour, hors heures calmes', () => {
  assert.equal(H.planNotifs({ game: {} }, NOW, { actions: 3, chest: true }).length, 0);
  const l = H.planNotifs(prof(), NOW, { actions: 3, chest: true });
  assert.deepEqual(Array.from(l, (n) => n.kind).sort(), ['adv', 'chest', 'fate']);
  assert.ok(l.every((n) => n.id >= 9010 && n.id <= 9029 && n.at > NOW.getTime()));
  assert.equal(day(l.find((n) => n.kind === 'fate')), 12, 'J+1 : après un jour complet sans objectif');
  const one = H.planNotifs(prof(), NOW, { actions: 3, chest: true, other: 1 });
  assert.equal(one.filter((n) => day(n) === 10).length, 1);
  const q = H.planNotifs(prof(), NOW, { actions: 1, times: { adv: '23:00' } }).find((n) => n.kind === 'adv');
  assert.deepEqual([day(q), new Date(q.at).getHours()], [11, 8]);
  assert.ok(l.every((n) => !/perdu|échec|raté|manqu/i.test(n.title + n.body)), 'jamais culpabilisant');
});

test('planNotifs : Repos, mode Doux, préférences et profil d\'exemple', () => {
  const o = { actions: 2, chest: true };
  assert.equal(H.planNotifs(prof({ adv: { mode: 'aventure', rest: { from: '2026-06-10', until: '2026-06-30' } } }), NOW, o).length, 0);
  assert.ok(!H.planNotifs(prof({ adv: { mode: 'doux' } }), NOW, o).some((n) => n.kind === 'fate'));
  assert.deepEqual(Array.from(H.planNotifs(prof({ notif: { on: true, adv: false, chest: false } }), NOW, o), (n) => n.kind), ['fate']);
  assert.equal(H.planNotifs({ ...prof(), example: true }, NOW, o).length, 0);
});

test('widget : prochain objectif, actions et pourcentage en plus des champs d\'origine', () => {
  const w = H.widgetData({ items: [{ done: true, label: 'a' }, { done: false, label: 'Marcher' }], adv: 4 });
  assert.deepEqual([w.next, w.adv, w.pct], ['Marcher', 4, 50]);
  const xml = readFileSync('android-extra/res/layout/lifespan_widget.xml', 'utf8');
  const java = readFileSync('android-extra/java/app/lifespan/simulator/LifespanWidgetProvider.java', 'utf8');
  for (const m of java.matchAll(/R\.id\.(\w+)/g)) assert.ok(xml.includes('@+id/' + m[1]), m[1]);
});

test('Health Connect : deux applications sources ne doublent ni les pas, ni la nuit, ni les séances', () => {
  const day = '2026-06-10', from = (o, r) => Object.assign({ metadata: { dataOrigin: o } }, r);
  const night = { startTime: at('2026-06-09', 23), endTime: at(day, 7) };
  const r = H.summarize({
    Steps: [from('tel', { startTime: at(day, 8), endTime: at(day, 9), count: 3500 }), from('montre', { startTime: at(day, 8), endTime: at(day, 9), count: 3000 }), from('montre', { startTime: at(day, 10), endTime: at(day, 11), count: 1000 })],
    SleepSession: [from('tel', night), from('montre', night)],
    ExerciseSession: [from('tel', { startTime: at(day, 12), endTime: at(day, 12, 30) }), from('montre', { startTime: at(day, 12, 10), endTime: at(day, 12, 40) }), from('montre', { startTime: at(day, 18), endTime: at(day, 18, 20) })]
  }, day);
  assert.deepEqual({ ...r }, { steps: 4000, sleep: 8, active: 60 });
});

test('moyennes sur 4 semaines : jours sans téléphone ignorés, semaines sans séance comptées, aucun double compte', () => {
  const now = new Date(2026, 5, 30, 15, 0), keys = H.lastDays(now, 28);
  assert.equal(keys.length, 28); assert.equal(keys[27], '2026-06-29', 'aujourd\'hui, incomplet, est exclu');
  const S = (o, k, h1, h2, x) => Object.assign({ metadata: { dataOrigin: o }, startTime: at(k, h1), endTime: at(k, h2) }, x);
  const recs = { Steps: [], SleepSession: [], ExerciseSession: [], Vo2Max: [], RestingHeartRate: [], Weight: [], BloodPressure: [] };
  keys.forEach((k, i) => {
    if (i % 7 !== 0) { recs.Steps.push(S('tel', k, 8, 20, { count: 7000 }), S('montre', k, 8, 20, { count: 8000 })); }
    recs.SleepSession.push(S('montre', k, 0, 7, { stages: [{ stage: 4, startTime: at(k, 0), endTime: at(k, 6, 30) }, { stage: 7, startTime: at(k, 6, 30), endTime: at(k, 7) }] }));
    if (i % 7 === 1) recs.ExerciseSession.push(S('montre', k, 18, 19, { exerciseType: 56 }), S('tel', k, 18, 19, { exerciseType: 0 })); // la même course, notée deux fois
    if (i % 7 === 3) recs.ExerciseSession.push(S('montre', k, 12, 13, { exerciseType: 70 }));
    if (i % 7 === 5) recs.ExerciseSession.push(S('montre', k, 12, 14, { exerciseType: 79 }), S('montre', k, 20, 21, { exerciseType: 83 }));
  });
  recs.Steps.push(S('tel', '2026-06-30', 8, 12, { count: 90000 }));
  recs.Vo2Max.push({ time: at(keys[3], 9), vo2MillilitersPerMinuteKilogram: 40 }, { time: at(keys[20], 9), vo2MillilitersPerMinuteKilogram: 42.2 });
  recs.Weight.push({ time: at(keys[20], 9), weight: { unit: 'gram', value: 80200 } });
  [58, 60, 62].forEach((b, i) => recs.RestingHeartRate.push({ time: at(keys[i], 6), beatsPerMinute: b }));
  [128, 130].forEach((b, i) => recs.BloodPressure.push({ time: at(keys[i], 6), systolic: { unit: 'mmHg', value: b } }));
  const a = H.averages(recs, now);
  assert.equal(a.steps, 8000); assert.equal(a.sleep, 6.5); assert.equal(a.staged, true);
  assert.deepEqual([a.vig, a.str, a.mod], [60, 60, 120], 'course comptée une fois, yoga ignoré');
  assert.deepEqual([a.vo2max, a.weight, a.rhr, a.sbp], [42.2, 80.2, 60, null], 'deux tensions ne suffisent pas');
  assert.equal(H.averages({}, now).days, 0);
  const few = H.averages({ Steps: recs.Steps.slice(-9, -1) }, now); assert.equal(few.steps, null, 'moins de 7 jours : rien');
});

test('moyennes proposées, jamais imposées : seulement ce qui change', () => {
  const L = loadLS(['sources.js', 'model.js', 'engine.js', 'app/health.js']), v = { steps: 5500, mvpa: 90, vig: null, sleep: 6.8, sleep_src: 'dit', strength: 90 };
  const p = L.healthLogic.proposals({ steps: 8010, sleep: 6.5, staged: true, mod: 120, vig: 60, str: 0, vo2max: 42.2, rhr: null }, v);
  assert.deepEqual([...p.map((x) => x.id)], ['steps', 'mvpa', 'sleep', 'vo2max'], 'musculation non notée : rien de proposé');
  assert.equal(p[1].to, 240); assert.equal(p[1].set.vig, 60); assert.equal(p[2].set.sleep_src, 'capteur'); assert.equal(p[3].set.vo2_src, 'montre');
  const same = L.healthLogic.proposals({ steps: 8000, sleep: null, mod: null }, { ...v, steps: 8000 }); assert.equal(same.length, 0);
});

test('« Utiliser mes 7 derniers jours » : un jour sans séance vaut 0, pas la moyenne des seuls jours de sport', () => {
  const d = (active, auto) => ({ active, auto });
  assert.equal(H.weekActive([d(60, ['active', 'steps']), d(null, ['steps']), d(null, ['steps']), d(null, ['steps']), d(null, ['steps']), d(null, ['steps']), d(null, ['steps'])]), 60);
  assert.equal(H.weekActive([d(30), d(null), d(30)]), 210, 'bilan à la main laissé vide : ne compte pas');
  assert.equal(H.weekActive([]), null);
});

test('relecture : séances jamais notées, test en labo, tension en clinique et ancien profil', () => {
  assert.equal(H.weekActive([1, 2, 3, 4].map(() => ({ steps: 6000, active: null, auto: ['steps'] }))), null, 'l\'activité saisie n\'est pas mise à 0');
  const P = loadLS(['sources.js', 'model.js', 'engine.js', 'app/health.js']).healthLogic.proposals;
  assert.equal(P({ vo2max: 35 }, { vo2max: 48, vo2_src: 'labo' }).length, 0);
  assert.equal(P({ sbp: 128 }, { sbp: 141, sbp_src: 'clinique' })[0].soft, true);
  assert.equal(P({ mod: 120, vig: 0, sleep: 7 }, { mvpa: 120, sleep: 7 }).length, 0, 'champs absents d\'un ancien profil');
  assert.equal(P({ mod: 0, vig: 700 }, {})[0].set.vig, 450);
  const day = '2026-06-10', n = { metadata: { dataOrigin: 'montre' }, startTime: at('2026-06-09', 23), endTime: at(day, 7) };
  assert.equal(H.summarize({ SleepSession: [n, { ...n, startTime: at('2026-06-09', 23, 12) }] }, day).sleep, 8, 'même nuit notée deux fois par la même app');
});
