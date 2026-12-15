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
  for (const p of ['READ_STEPS', 'READ_SLEEP', 'READ_EXERCISE']) assert.ok(once.includes('android.permission.health.' + p), p);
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
