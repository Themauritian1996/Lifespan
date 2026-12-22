// Widget Android : file des touchers, vidage par l'app, données et mises en page. Usage : node --test tests/widget.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { loadLS, readApp } from './helpers/load.mjs';

const H = loadLS(['app/health.js']).healthLogic;
const NOW = new Date(2026, 5, 10, 12).getTime();
const e = (key, grade, over = {}) => ({ day: '2026-06-10', key, grade, at: NOW - 3600e3, pid: 'p1', ...over });
const plain = (v) => JSON.parse(JSON.stringify(v));

test('file : la plus forte gradation gagne, second toucher = annule, 30 entrées au plus', () => {
  let q = H.queueToggle([], e('a', 1));
  q = H.queueToggle(q, e('a', 3));
  assert.deepEqual(plain(q.map((x) => x.grade)), [3]);
  assert.equal(H.queueToggle(q, e('a', 1))[0].grade, 3);
  assert.equal(H.queueToggle(q, e('a', 3)).length, 0);
  for (let i = 0; i < 40; i++) q = H.queueToggle(q, e('k' + i, 1));
  assert.equal(q.length, 30);
  assert.equal(q.at(-1).key, 'k39');
  assert.equal(H.queueParse('pas du json').length, 0);
});

test('vidage : clés inconnues et entrées de plus de 48 h ignorées, autre profil conservé', () => {
  const q = [e('a', 1), e('a', 3), e('inconnu', 3), e('a', 3, { day: '2026-06-09', at: NOW - 20 * 3600e3 }),
    e('b', 3, { at: NOW - 49 * 3600e3 }), e('b', 3, { pid: 'p2' }), e('b', 7)];
  const p = H.queuePlan(q, { now: NOW, keys: ['a', 'b'], pid: 'p1' });
  assert.deepEqual(plain(p.apply.map((x) => [x.day, x.key, x.grade])), [['2026-06-09', 'a', 3], ['2026-06-10', 'a', 3]]);
  assert.deepEqual(plain(H.queueAck(q, p.ack).map((x) => x.pid)), ['p2']);
});

test('données : monstre, 3 objectifs au plus, dégâts par gradation', () => {
  const w = H.widgetData({ pid: 'p1', hunt: { mon: 'golem', name: 'Golem', hp: 12, max: 20 }, goals: [
    { key: 'a', label: 'A', weak: true }, { key: 'b', label: 'B', done: true }, { key: 'c', label: 'C', grade: 2 }, { key: 'd', label: 'D' }] });
  assert.deepEqual(plain(w.goals.map((g) => [g.key, g.grade])), [['a', 0], ['b', 3], ['c', 2]]);
  assert.deepEqual(plain(w.goals[0].dmg), [0, 1, 2, 5]);
  assert.deepEqual([w.hunt.hp, w.hunt.max, w.pid], [12, 20, 'p1']);
  assert.deepEqual(plain(H.widgetGoal({ key: 'x' }, { mon: 'voleur' }).dmg), [0, 1, 1, 1]);
});

// Application factice avec plugins natifs : la file vit dans « native », comme dans les préférences Android
function app({ example = false } = {}) {
  const native = { queue: [], data: null, marks: [], during: null };
  const prof = { id: 'p1', example, game: {}, quests: [], checkins: {} };
  const items = [{ key: 'a', label: 'A', done: false }, { key: 'b', label: 'B', done: false }];
  const plugins = {
    Preferences: { set: async ({ value }) => { native.data = value; }, get: async () => ({ value: native.data }) },
    LifespanWidget: {
      refresh: async () => {},
      peek: async () => ({ queue: JSON.stringify(native.queue) }),
      ack: async ({ entries }) => { native.queue = plain(H.queueAck(native.queue, entries)); }
    }
  };
  const APP = {
    on() {}, emit() {}, slot() {}, esc: (s) => s, isNative: () => true, active: () => prof, store: { save() {}, data: { activeId: 'p1' } },
    todayItems: () => items,
    quest: {
      battle: () => ({ mon: 'brume', name: 'Brume', hp: 10, max: 12 }),
      today: () => ({ main: items.map((i) => ({ ...i, grade: 0 })), more: [] }),
      mark: (key, grade, el, opts) => { native.marks.push([key, grade, opts.day]); if (native.during) native.during(); }
    }
  };
  const ctx = { console, setTimeout, clearTimeout, capacitorExports: { registerPlugin: (n) => plugins[n] } };
  ctx.window = ctx;
  ctx.LS = { app: APP };
  vm.createContext(ctx);
  vm.runInContext(readApp('app/health.js'), ctx);
  return { APP, native, prof };
}
const tap = (key, grade, over = {}) => { const now = Date.now(), d = new Date(now); return { day: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), key, grade, at: now, pid: 'p1', ...over }; };

test('app : la file est vidée une seule fois, un toucher arrivé pendant le vidage reste', async () => {
  const { APP, native } = app();
  native.queue = [tap('a', 1), tap('zzz', 3)];
  native.during = () => { native.during = null; native.queue.push(tap('a', 3, { at: Date.now() + 1 })); };
  await Promise.all([APP.widgetDrain(), APP.widgetDrain()]);
  assert.deepEqual(native.marks.map((m) => m.slice(0, 2)), [['a', 1]]);
  assert.deepEqual(native.queue.map((x) => x.grade), [3]);
  await APP.widgetDrain();
  await APP.widgetDrain();
  assert.equal(native.marks.length, 2);
  assert.equal(native.queue.length, 0);
});

test('app : profil exemple, la file n\'est pas touchée', async () => {
  const { APP, native } = app({ example: true });
  native.queue = [tap('a', 3)];
  await APP.widgetDrain();
  assert.equal(native.marks.length, 0);
  assert.equal(native.queue.length, 1);
});

test('app : données écrites pour le widget', async () => {
  const { APP, native } = app();
  await APP.widgetRefresh();
  const w = JSON.parse(native.data);
  assert.equal(w.hunt.mon, 'brume');
  assert.deepEqual(w.goals.map((g) => g.key), ['a', 'b']);
  assert.equal(w.labels.done, 'Fait');
});

test('natif : PendingIntent immuables, mêmes ids dans les deux tailles, récepteur non exporté', async () => {
  const java = readFileSync('android-extra/java/app/lifespan/simulator/LifespanWidgetProvider.java', 'utf8');
  assert.equal([...java.matchAll(/PendingIntent\.get(Broadcast|Activity)\([^;]*FLAG_IMMUTABLE\)/g)].length, 2);
  assert.match(java, /100 \+ slot \* 2 \+ button/);
  for (const f of ['lifespan_widget', 'lifespan_widget_small']) {
    const xml = readFileSync(`android-extra/res/layout/${f}.xml`, 'utf8');
    for (const m of java.matchAll(/R\.id\.(\w+)/g)) assert.ok(xml.includes(`@+id/${m[1]}"`), f + ' ' + m[1]);
  }
  const { patchManifest } = await import('../android-extra/patch-android.mjs');
  assert.match(patchManifest('<application></application>'), /LifespanWidgetProvider"\s+android:exported="false"/);
});

test('app : le vidage du widget attend les données de l\'autre appareil', async () => {
  const { APP, native } = app(); const h = {}; const src = readApp('app/health.js');
  const ctx = { console, setTimeout, clearTimeout, capacitorExports: { registerPlugin: (n) => (n === 'LifespanWidget' ? { peek: async () => ({ queue: JSON.stringify(native.queue) }), ack: async () => { native.queue = []; }, refresh: async () => {} } : { get: async () => ({ value: null }), set: async () => {} }) } };
  ctx.window = ctx; let done; APP.on = (n, f) => { (h[n] = h[n] || []).push(f); }; APP.pulling = new Promise((r) => { done = r; }); ctx.LS = { app: APP }; vm.createContext(ctx); vm.runInContext(src, ctx);
  native.queue = [tap('a', 3)]; h.render.forEach((f) => f({ prof: APP.active() })); await new Promise((r) => setTimeout(r, 20)); assert.equal(native.marks.length, 0);
  done(); await new Promise((r) => setTimeout(r, 20)); assert.equal(native.marks.length, 1);
});
