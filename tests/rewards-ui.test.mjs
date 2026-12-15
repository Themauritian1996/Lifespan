// Tests des écrans des récompenses (G2) : helpers purs, rendu, boutique, compagnon, boss, XSS, CSS, i18n.
// Usage : node --test tests/rewards-ui.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const jsDir = join(rootDir, 'app', 'js');
const cssDir = join(rootDir, 'app', 'css');

const escHtml = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function makeFakeEl(tag = 'div') {
  const listeners = {};
  return {
    tagName: tag.toUpperCase(),
    className: '',
    dataset: {},
    attrs: {},
    innerHTML: '',
    textContent: '',
    hidden: false,
    children: [],
    parentNode: null,
    classList: {
      set: new Set(),
      add(c) { this.set.add(c); },
      remove(c) { this.set.delete(c); },
      contains(c) { return this.set.has(c); }
    },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k]; },
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    dispatch(ev, arg) { (listeners[ev] || []).forEach((fn) => fn(arg || { preventDefault() {} })); },
    appendChild(child) { child.parentNode = this; this.children.push(child); return child; },
    removeChild(child) { this.children = this.children.filter((c) => c !== child); child.parentNode = null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { left: 100, top: 100, width: 80, height: 44 }; }
  };
}

function loadUI({ todayStr = '2026-06-10', reduced = false } = {}) {
  const slots = {};
  const handlers = {};
  const events = [];
  const toasts = [];
  const bursts = [];
  let lastSheet = null;
  let sheetOpen = false;
  let activeProf = null;
  const body = makeFakeEl('body');

  const doc = {
    body,
    activeElement: null,
    documentElement: { getAttribute: () => null },
    createElement: (t) => makeFakeEl(t),
    getElementById: (id) => (id === 'sheet' && sheetOpen ? lastSheet.el : null),
    querySelector: () => null,
    addEventListener: () => {},
    removeEventListener: () => {}
  };

  const ctx = {
    console,
    innerWidth: 1280,
    innerHeight: 800,
    setTimeout: () => 1,
    clearTimeout: () => {},
    document: doc
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;

  const APP = {
    LOC: 'fr-FR',
    esc: escHtml,
    store: { saved: 0, save() { this.saved++; } },
    $: () => null,
    active: () => activeProf,
    icon: (n) => `<svg data-icon="${n}"></svg>`,
    toast: (m) => toasts.push(m),
    todayKey: (d) => {
      if (!d) return todayStr;
      const x = new Date(d);
      return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
    },
    word: (k, fr) => fr,
    universe: () => ({ id: 'classic', metaphor: 'classic', name: 'Classique' }),
    ctxFor: () => ({ lev: { list: [{ id: 'steps' }, { id: 'sleep' }, { id: 'mvpa' }] } }),
    reducedMotion: () => reduced,
    slot: (name, fn) => { (slots[name] = slots[name] || []).push(fn); },
    on: (name, fn) => { (handlers[name] = handlers[name] || []).push(fn); },
    emit: (name, data) => {
      events.push({ name, data });
      (handlers[name] || []).slice().forEach((fn) => fn(data));
    },
    sheet: (title, html) => {
      const el = makeFakeEl('div');
      el.innerHTML = html;
      lastSheet = { title, html, el };
      sheetOpen = true;
      return el;
    }
  };

  ctx.LS = {
    app: APP,
    FX: { burst: (x, y, o) => bursts.push({ x, y, o }) },
    i18n: { lang: 'fr', t: (s) => s }
  };

  vm.createContext(ctx);
  vm.runInContext(readFileSync(join(jsDir, 'rewards.js'), 'utf8'), ctx, { filename: 'rewards.js' });
  vm.runInContext(readFileSync(join(jsDir, 'i18n', 'en-rewards.js'), 'utf8'), ctx, { filename: 'en-rewards.js' });
  vm.runInContext(readFileSync(join(jsDir, 'app', 'gamify.js'), 'utf8'), ctx, { filename: 'gamify.js' });
  vm.runInContext(readFileSync(join(jsDir, 'app', 'rewards-ui.js'), 'utf8'), ctx, { filename: 'rewards-ui.js' });

  return {
    R: ctx.LS.Rewards,
    UI: ctx.LS.RewardsUI,
    APP,
    slots,
    events,
    toasts,
    bursts,
    body,
    EN: ctx.LS.I18N_EN,
    PAT: ctx.LS.I18N_EN_PATTERNS,
    setActive: (p) => { activeProf = p; },
    getSheet: () => lastSheet
  };
}

function makeProf(overrides = {}) {
  return Object.assign({
    id: 'p1',
    name: 'Test',
    xp: 300,
    xpLog: {},
    quests: [],
    checkins: {},
    badges: {},
    game: {
      days: {},
      wallet: { v: 1, coins: 120, earned: 120, freezes: 1, frozenDays: {}, owned: [], equipped: { outfit: null, deco: null, companion: null, skin: null }, chests: {}, boss: { week: '', hp: 0, max: 0, won: false }, recovery: { day: null, done: false, claimed: false } }
    }
  }, overrides);
}

test('helpers purs : onglets, nettoyage du nom, tri boutique, gel récent et SVG', () => {
  const { R, UI } = loadUI();
  assert.deepEqual(Array.from(UI.SHOP_TABS, (t) => t.id), ['outfit', 'deco', 'companion', 'freeze', 'skin']);

  assert.equal(UI.cleanCompanionName('  Lumen\x00  '), 'Lumen');
  assert.equal(UI.cleanCompanionName('   '), '');
  assert.equal(UI.cleanCompanionName('A'.repeat(40)).length, 24);

  const prof = makeProf();
  const st = R.state(prof, '2026-06-10', { universe: 'space' });
  const outfits = UI.shopItemsFor(st.shop, 'outfit', 'space');
  assert.ok(outfits.length >= 2);
  assert.equal(outfits[0].universe, 'space');

  assert.equal(UI.recentFrozenDay({ '2026-06-09': true }, '2026-06-10'), '2026-06-09');
  assert.equal(UI.recentFrozenDay({ '2026-06-08': true }, '2026-06-10'), '2026-06-08');
  assert.equal(UI.recentFrozenDay({ '2026-06-05': true }, '2026-06-10'), null);
  assert.equal(UI.recentFrozenDay(null, '2026-06-10'), null);

  const sumPending = UI.bossRewardSummary({ won: false });
  assert.equal(sumPending.won, false);
  assert.equal(sumPending.coinsMin, 75);
  const sumWon = UI.bossRewardSummary({ won: true, reward: { coins: 88, xp: 60, freeze: 1 } });
  assert.equal(sumWon.won, true);
  assert.equal(sumWon.coins, 88);

  for (const svg of [
    UI.chestSvg('closed'),
    UI.chestSvg('ready'),
    UI.chestSvg('opened'),
    UI.companionSvg({ species: 'owl', stage: 5, mood: 'radiant' }),
    UI.companionSvg({ species: 'dragon', stage: 2, mood: 'sleepy' }),
    UI.bossSvg({ hp: 5, max: 21, pct: 24, won: false }),
    UI.bossSvg({ hp: 0, max: 21, pct: 0, won: true }),
    UI.itemArtSvg({ kind: 'outfit', universe: 'classic' }),
    UI.itemArtSvg({ kind: 'freeze', universe: null })
  ]) {
    assert.ok(svg.includes('<svg') && svg.includes('aria-hidden="true"'));
  }
});

test('barre rewards-bar : affiche pièces, gels, quêtes, coffre, boss, rattrapage et échappe le HTML', () => {
  const { APP, slots } = loadUI({ todayStr: '2026-06-10' });
  assert.ok(Array.isArray(slots['rewards-bar']) && slots['rewards-bar'].length === 1);
  assert.equal(typeof APP.openShop, 'function');
  assert.equal(typeof APP.openCompanion, 'function');
  assert.equal(typeof APP.openBoss, 'function');

  const prof = makeProf({
    checkins: { '2026-06-08': { steps: 6000 } }, // jour actif avant hier → hier manqué → rattrapage actif
    game: {
      days: { '2026-06-10': ['lv:steps', 'lv:sleep', 'lv:mvpa'] },
      companion: { v: 1, species: 'owl', name: '<img src=x onerror=alert(1)>', stage: 2, care: 100 },
      wallet: { v: 1, coins: 120, earned: 120, freezes: 1, frozenDays: { '2026-06-09': true }, owned: [], equipped: { outfit: null, deco: null, companion: null, skin: null }, chests: {}, boss: { week: '', hp: 0, max: 0, won: false }, recovery: { day: null, done: false, claimed: false } }
    }
  });

  const el = makeFakeEl('div');
  slots['rewards-bar'][0](el, prof);
  assert.ok(el.innerHTML.includes('120'));
  assert.ok(el.innerHTML.includes('1/2'));
  assert.ok(el.innerHTML.includes('Quêtes du jour'));
  assert.ok(el.innerHTML.includes('Coffre prêt !'));
  assert.ok(el.innerHTML.includes('Gel de série utilisé'));
  assert.ok(el.innerHTML.includes('Ne manque pas 2 jours de suite'));
  // Protection XSS sur le nom du compagnon
  assert.ok(!el.innerHTML.includes('<img src=x'));
  assert.ok(el.innerHTML.includes('&lt;img src=x onerror=alert(1)&gt;'));
});

test('boutique, compagnon et boss : ouverture des feuilles via APP.openShop / openCompanion / openBoss', () => {
  const { APP, setActive, getSheet } = loadUI();
  const prof = makeProf({ xp: 800 });
  setActive(prof);

  APP.openShop('outfit');
  const s1 = getSheet();
  assert.equal(s1.title, 'Boutique');
  assert.ok(s1.html.includes('Blouse de chercheur'));
  assert.ok(s1.html.includes('Acheter'));

  APP.openCompanion();
  const s2 = getSheet();
  assert.equal(s2.title, 'Compagnon');
  assert.ok(s2.html.includes('Nom du compagnon'));
  assert.ok(s2.html.includes('Prochaine évolution'));

  APP.openBoss();
  const s3 = getSheet();
  assert.equal(s3.title, 'Boss de la semaine');
  assert.ok(s3.html.includes('Actions restantes'));
  assert.ok(s3.html.includes('Récompense de victoire'));
});

test('victoire du boss : célébration fx respectant APP.reducedMotion()', () => {
  const envNormal = loadUI({ reduced: false });
  envNormal.APP.emit('rewards', { prof: makeProf(), kind: 'boss', reward: { coins: 85, xp: 60, freeze: 1 } });
  assert.equal(envNormal.bursts.length, 1);
  assert.equal(envNormal.body.children.length, 1);
  assert.ok(envNormal.body.children[0].innerHTML.includes('+85 pièces'));

  const envReduced = loadUI({ reduced: true });
  envReduced.APP.emit('rewards', { prof: makeProf(), kind: 'boss', reward: { coins: 85, xp: 60, freeze: 0 } });
  assert.equal(envReduced.bursts.length, 0);
  assert.equal(envReduced.body.children.length, 1);
  assert.ok(envReduced.body.children[0].className.includes('no-anim'));
});

test('CSS rewards.css : mouvement réduit (système + data-motion), cibles ≥ 44 px, pas de outline:none', () => {
  const css = readFileSync(join(cssDir, 'rewards.css'), 'utf8');
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'), 'prefers-reduced-motion requis');
  assert.ok(css.includes(":root[data-motion='reduce']"), "data-motion='reduce' requis");
  assert.ok(css.includes('min-height: 44px'), 'cibles tactiles >= 44px requises');
  assert.ok(!/outline\s*:\s*(none|0)\b/i.test(css), 'ne jamais supprimer le contour de focus');
});

test('i18n en-rewards.js : traductions G1 intactes et clés G2 présentes', () => {
  const { EN, PAT } = loadUI();
  // G1 intact
  assert.equal(EN['Gel de série'], 'Streak freeze');
  assert.equal(EN['Boss vaincu'], 'Boss defeated');
  // G2 ajouté
  assert.equal(EN['Boutique'], 'Shop');
  assert.equal(EN['Coffre prêt !'], 'Chest ready!');
  assert.equal(EN['Ne manque pas 2 jours de suite'], 'Never miss two days in a row');
  assert.equal(EN['Nom du compagnon'], 'Companion name');
  assert.equal(EN['Boss de la semaine'], 'Weekly boss');

  // Test des motifs G2
  const applyPat = (s) => {
    for (const [re, rep] of PAT) {
      const next = s.replace(re, rep);
      if (next !== s) return next;
    }
    return s;
  };
  assert.equal(applyPat('2 / 3 quêtes'), '2 / 3 quests');
  assert.equal(applyPat('12 / 21 PV'), '12 / 21 HP');
  assert.equal(applyPat('Solde après achat : 60 pièces'), 'Balance after purchase: 60 coins');
  assert.equal(applyPat('Manque 30 pièces'), 'Need 30 more coins');
});
