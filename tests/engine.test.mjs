import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLS, makeProfile } from './helpers/load.mjs';

const LS = loadLS();
const core = (o) => LS.engine.core(makeProfile(LS, o));

test('EV dans des bornes plausibles par sexe et pays', () => {
  for (const country of Object.keys(LS.COUNTRIES)) {
    for (const sex of ['M', 'F']) {
      const ev = core({ sex, age: 40, country }).leTotal;
      assert.ok(Number.isFinite(ev), `${country}/${sex} fini`);
      assert.ok(ev > 60 && ev < 105, `${country}/${sex} EV=${ev}`);
    }
  }
});

test('EV femme > EV homme (profil identique, FR)', () => {
  assert.ok(core({ sex: 'F' }).leTotal > core({ sex: 'M' }).leTotal);
});

test('EV toujours >= âge actuel', () => {
  for (const age of [18, 40, 65, 85]) assert.ok(core({ age }).leTotal >= age);
});

test('plus de tabac → EV plus basse', () => {
  for (const sex of ['M', 'F']) {
    const never = core({ sex, age: 30, smoke: 'never' }).leTotal;
    const c10 = core({ sex, age: 30, smoke: 'current', cpd: 10 }).leTotal;
    const c20 = core({ sex, age: 30, smoke: 'current', cpd: 20 }).leTotal;
    const c40 = core({ sex, age: 30, smoke: 'current', cpd: 40 }).leTotal;
    assert.ok(never > c10 && c10 > c20 && c20 > c40, `${sex}: ${never} ${c10} ${c20} ${c40}`);
  }
});

test('plus de pas → EV pas plus basse', () => {
  let prev = -Infinity;
  for (const steps of [2000, 4000, 6000, 8000, 10000, 12000]) {
    const ev = core({ steps }).leTotal;
    assert.ok(ev >= prev - 1e-9, `steps=${steps} ev=${ev} prev=${prev}`);
    prev = ev;
  }
});

test('mortalité à 10 ans entre 0 et 1', () => {
  for (const sex of ['M', 'F']) for (const age of [20, 50, 80, 95]) {
    for (const v of [{}, { smoke: 'current', cpd: 40, bmi: 38 }]) {
      const m = core({ sex, age, ...v }).mort10;
      assert.ok(m >= 0 && m <= 1, `${sex}/${age} mort10=${m}`);
    }
  }
  assert.ok(core({ age: 85 }).mort10 > core({ age: 30 }).mort10);
});

test('valeurs manquantes acceptées', () => {
  const keys = ['vo2max', 'grip', 'waist', 'sbp', 'ldl', 'hdl', 'tg', 'hba1c', 'glucose', 'rhr', 'parents'];
  const p = makeProfile(LS, {});
  for (const k of keys) p[k] = null;
  const r = LS.engine.core(p);
  assert.ok(Number.isFinite(r.leTotal) && Number.isFinite(r.mort10));
  const q = makeProfile(LS, {});
  for (const k of keys) delete q[k];
  assert.ok(Number.isFinite(LS.engine.core(q).leTotal));
});

test('déterminisme', () => {
  const a = core({ smoke: 'former', quit_years: 5, mvpa: 100 });
  const b = core({ smoke: 'former', quit_years: 5, mvpa: 100 });
  assert.equal(a.leTotal, b.leTotal);
  assert.equal(a.mort10, b.mort10);
  assert.equal(a.haleTotal, b.haleTotal);
});
