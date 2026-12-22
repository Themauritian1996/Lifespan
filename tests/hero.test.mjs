// Tests de la partie pure du héros (app/js/hero.js). Usage : node --test tests/hero.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLS, readApp } from './helpers/load.mjs';

const LS = loadLS(['hero.js']);
const H = LS.Hero;
const plain = (o) => JSON.parse(JSON.stringify(o));
const METAS = ['classic', 'tower', 'trail', 'space', 'garden'];

// Faux contexte 2D : enregistre chaque appel et chaque affectation, accepte toute méthode.
function fakeCtx() {
  const calls = [];
  let depth = 0;
  const target = {};
  const ctx = new Proxy(target, {
    get(t, k) {
      if (k === 'calls') return calls;
      if (k === 'depth') return depth;
      if (k in t) return t[k];
      return (...a) => {
        calls.push([k, a]);
        if (k === 'save') depth++;
        if (k === 'restore') depth--;
        for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) throw new Error('valeur non finie passée à ' + String(k));
      };
    },
    set(t, k, v) { calls.push(['=' + String(k), [v]]); t[k] = v; return true; }
  });
  return ctx;
}

test('API exposée', () => {
  for (const k of ['DEFAULT', 'SKINS', 'HAIRS', 'BODIES', 'GEAR', 'clean', 'unlocked', 'draw']) assert.ok(k in H, k);
  assert.equal(H.SKINS.length, 6);
  assert.deepEqual(plain(H.BODIES), ['a', 'b', 'c']);
  assert.deepEqual(plain(H.HAIRS), ['none', 'short', 'long', 'curly', 'bun', 'braid']);
  for (const m of METAS) {
    const g = H.GEAR[m];
    assert.ok(g.length >= 3 && g.length <= 4, m);
    assert.equal(g[0].rank, 0);
    for (const x of g) { assert.ok(x.id && x.name); assert.ok(x.rank >= 0 && x.rank <= 8); }
  }
});

test('clean : null, ancien profil, objet vide → héros par défaut', () => {
  for (const v of [null, undefined, 0, 'abc', [], {}, { v: 9 }]) {
    const h = H.clean(v);
    assert.deepEqual(plain(h), plain(H.DEFAULT));
    assert.notEqual(h, H.DEFAULT);
  }
});

test('clean : garde les bonnes valeurs', () => {
  const h = H.clean({ body: 'c', skin: 5, hair: 'braid', hairColor: '#AABBCC', main: '#112233', gear: { tower: 'cape', space: 'drone' } });
  assert.deepEqual(plain(h), { v: 1, g: 'x', body: 'c', skin: 5, hair: 'braid', hairColor: '#aabbcc', main: '#112233', gear: { tower: 'cape', space: 'drone' } });
});

test('clean : valeurs piégées corrigées', () => {
  const evil = JSON.parse('{"__proto__":{"polluted":1},"body":"z","skin":6,"hair":"<img src=x onerror=alert(1)>","hairColor":"red","main":"#12345","gear":{"__proto__":{"x":1},"tower":"bazooka","trail":{"id":"lasso"},"space":"jetpack","toString":"sword"}}');
  const h = H.clean(evil);
  assert.equal(h.body, H.DEFAULT.body); assert.equal(h.skin, H.DEFAULT.skin); assert.equal(h.hair, H.DEFAULT.hair);
  assert.equal(h.hairColor, H.DEFAULT.hairColor); assert.equal(h.main, H.DEFAULT.main);
  assert.deepEqual(plain(h.gear), { space: 'jetpack' });
  assert.equal(({}).polluted, undefined);
  assert.equal(Object.getPrototypeOf(h), Object.getPrototypeOf(H.clean({})));
  // chaînes énormes, nombres étranges
  const big = 'x'.repeat(1e6);
  const h2 = H.clean({ body: big, skin: 2.5, hair: big, hairColor: '#' + big, main: big, gear: big });
  assert.deepEqual(plain(h2), plain(H.DEFAULT));
  assert.equal(H.clean({ skin: -1 }).skin, H.DEFAULT.skin);
  assert.equal(H.clean({ skin: NaN }).skin, H.DEFAULT.skin);
  assert.equal(H.clean({ skin: '3' }).skin, H.DEFAULT.skin);
  // héritage interdit : une clé héritée n'est pas lue
  const proto = { body: 'a' }; const child = Object.create(proto);
  assert.equal(H.clean(child).body, H.DEFAULT.body);
});

test('unlocked : par rang, croissant, borné', () => {
  assert.deepEqual(plain(H.unlocked('tower', 0)), ['sword']);
  assert.deepEqual(plain(H.unlocked('tower', 2)), ['sword', 'shield']);
  assert.deepEqual(plain(H.unlocked('tower', 7)), ['sword', 'shield', 'cape']);
  assert.deepEqual(plain(H.unlocked('tower', 8)), ['sword', 'shield', 'cape', 'crown']);
  assert.deepEqual(plain(H.unlocked('tower', 99)), ['sword', 'shield', 'cape', 'crown']);
  assert.deepEqual(plain(H.unlocked('tower', -3)), ['sword']);
  assert.deepEqual(plain(H.unlocked('tower', 'abc')), ['sword']);
  assert.deepEqual(plain(H.unlocked('garden', 6)), plain(H.GEAR.garden.map((g) => g.id)));
  for (const m of METAS) for (let r = 0; r <= 8; r++) {
    const u = H.unlocked(m, r), u2 = H.unlocked(m, r + 1);
    assert.ok(u.length >= 1 && u2.length >= u.length);
  }
  // custom ou inconnu → classic
  assert.deepEqual(plain(H.unlocked('custom', 0)), plain(H.unlocked('classic', 0)));
  assert.deepEqual(plain(H.unlocked('__proto__', 8)), plain(H.unlocked('classic', 8)));
});

test('draw : aucune exception, pour chaque métaphore, pose et accessoire', () => {
  const colors = { text: '#111111', accent: '#ff3b30', surface: '#ffffff', muted: '#888888' };
  for (const m of [...METAS, 'custom', 'inconnu', null]) {
    const gears = (H.GEAR[m] || H.GEAR.classic).map((g) => g.id).concat([undefined]);
    for (const pose of ['idle', 'walk', 'cheer', 'victory', 'danse', undefined]) {
      for (const id of gears) {
        for (const t of [undefined, 0, 1234.5, 987654]) {
          const ctx = fakeCtx();
          const hero = { body: 'c', hair: 'long', gear: { [m]: id } };
          assert.doesNotThrow(() => H.draw(ctx, { x: 100, y: 200, h: 70, hero, metaphor: m, rank: 8, pose, t, colors }));
          assert.ok(ctx.calls.length > 20, 'dessine quelque chose');
          assert.equal(ctx.depth, 0, 'save/restore équilibrés');
        }
      }
    }
  }
});

test('draw : toutes les coiffures et silhouettes, entrées absurdes', () => {
  for (const hair of H.HAIRS) for (const body of H.BODIES) {
    const ctx = fakeCtx();
    H.draw(ctx, { x: 0, y: 0, h: 200, hero: { hair, body }, metaphor: 'classic', pose: 'idle', t: 100 });
    assert.equal(ctx.depth, 0);
  }
  for (const o of [null, undefined, {}, { h: -5 }, { h: NaN }, { h: 50, x: 'a', y: {}, hero: 'x', colors: 5, rank: Infinity, t: NaN }]) {
    assert.doesNotThrow(() => H.draw(fakeCtx(), o));
  }
  assert.doesNotThrow(() => H.draw(null, { h: 50 }));
  // contexte qui lève : draw avale l'erreur
  const bad = new Proxy({}, { get: () => () => { throw new Error('boom'); }, set: () => true });
  assert.doesNotThrow(() => H.draw(bad, { x: 0, y: 0, h: 50 }));
});

test('draw : accessoire verrouillé non dessiné (rang trop bas)', () => {
  const run = (rank) => { const c = fakeCtx(); H.draw(c, { x: 0, y: 0, h: 80, hero: { gear: { tower: 'crown' } }, metaphor: 'tower', rank, pose: 'idle' }); return c.calls.length; };
  assert.ok(run(8) > run(0));
  assert.equal(run(0), (() => { const c = fakeCtx(); H.draw(c, { x: 0, y: 0, h: 80, hero: {}, metaphor: 'tower', rank: 0, pose: 'idle' }); return c.calls.length; })());
});

test('draw : sans t, le dessin est fixe (identique d\'un appel à l\'autre)', () => {
  for (const pose of ['idle', 'walk', 'cheer', 'victory']) {
    const a = fakeCtx(), b = fakeCtx();
    const o = { x: 10, y: 90, h: 80, hero: { gear: { space: 'drone' } }, metaphor: 'space', rank: 8, pose };
    H.draw(a, o); H.draw(b, o);
    assert.deepEqual(JSON.stringify(a.calls), JSON.stringify(b.calls));
  }
});

test('clean : genre f, m ou x ; absent ou invalide → x', () => {
  for (const g of ['f', 'm', 'x']) assert.equal(H.clean({ g }).g, g);
  for (const v of [{}, { g: 'F' }, { g: 1 }, { g: null }]) assert.equal(H.clean(v).g, 'x');
});

test('APP.accord et titres accordés selon le genre ; neutre inchangé', () => {
  const prof = { game: { hero: { g: 'x' } } };
  const L = loadLS(['hero.js']);
  // hero-ui.js n'a besoin que d'un APP minimal pour exposer l'accord.
  L.app = { esc: (s) => s, active: () => prof };
  const src = readApp('app/hero-ui.js');
  new Function('window', src)({ LS: L });
  const A = L.app;
  assert.equal(A.accordTitle('Régulier·ère'), 'Régulier·ère');
  prof.game.hero.g = 'f';
  assert.equal(A.accord('Prêt', 'Prête', 'Prêt·e'), 'Prête');
  const cases = { 'Initié·e': ['Initié', 'Initiée'], 'Explorateur·rice': ['Explorateur', 'Exploratrice'], 'Régulier·ère': ['Régulier', 'Régulière'], 'Écuyer·ère': ['Écuyer', 'Écuyère'], 'Gardien·ne de la tour': ['Gardien de la tour', 'Gardienne de la tour'], 'Convoyeur·se': ['Convoyeur', 'Convoyeuse'], 'Cadet·te': ['Cadet', 'Cadette'], 'Chevalier·ère errant·e': ['Chevalier errant', 'Chevalière errante'] };
  for (const [k, [m, f]] of Object.entries(cases)) {
    prof.game.hero.g = 'f'; assert.equal(A.accordTitle(k), f);
    prof.game.hero.g = 'm'; assert.equal(A.accordTitle(k), m);
  }
});
