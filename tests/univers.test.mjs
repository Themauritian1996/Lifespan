// T6 — univers : catalogue, palettes (CSS = JS), contraste AA, palette dérivée, validation stricte, import/export.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadLS, APP_JS } from './helpers/load.mjs';

// Objets créés dans le contexte vm : comparaison par JSON (prototypes différents).
const same = (a, b, msg) => assert.equal(JSON.stringify(a), JSON.stringify(b), msg);
const U = loadLS(['app/univers.js']).Univers;
const CSS = readFileSync(join(APP_JS, '..', 'css', 'univers.css'), 'utf8');
const BASE_CSS = readFileSync(join(APP_JS, '..', 'css', 'styles.css'), 'utf8');

// Lit les jetons d'un bloc CSS dont le sélecteur est exactement `sel`.
function block(css, sel) {
  const i = css.indexOf(sel + ' {');
  assert.ok(i >= 0, 'bloc absent : ' + sel);
  const body = css.slice(i + sel.length + 2, css.indexOf('}', i));
  const out = {};
  for (const m of body.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}

test('5 univers prêts à l\'emploi, vocabulaire complet et 10 rangs ou plus', () => {
  same(U.PRESETS.map((p) => p.id), ['classic', 'knight', 'cowboy', 'space', 'garden']);
  same(U.PRESETS.map((p) => p.metaphor), ['classic', 'tower', 'trail', 'space', 'garden']);
  for (const p of U.PRESETS) {
    for (const k of U.KEYS) assert.ok(p.words[k] && p.words[k].length <= U.LIMITS.word, `${p.id} : mot ${k}`);
    assert.ok(p.ranks.length >= 10, `${p.id} : rangs`);
    p.ranks.forEach((r) => assert.ok(r.length <= U.LIMITS.rank));
    for (const m of ['dark', 'light']) same(Object.keys(p.palette[m]).sort(), U.TOKENS.slice().sort());
    // Chaque univers prêt à l'emploi passe sa propre validation (comme un univers créé)
    const v = U.validateUniverse({ name: p.name, role: p.role, decor: p.decor, metaphor: p.metaphor, accent: p.palette.dark.accent, bg: p.palette.dark.bg, words: p.words, ranks: p.ranks });
    assert.ok(v.ok, v.errors.join(' | '));
  }
});

test('univers.css et le catalogue JS ont exactement les mêmes palettes (clair et sombre)', () => {
  for (const p of U.PRESETS.filter((x) => x.id !== 'classic')) {
    const dark = block(CSS, `:root[data-universe='${p.id}']`);
    const light = block(CSS, `:root[data-theme='light'][data-universe='${p.id}']`);
    const lightSys = block(CSS, `  :root:not([data-theme='dark'])[data-universe='${p.id}']`);
    same(dark, p.palette.dark, p.id + ' sombre');
    same(light, p.palette.light, p.id + ' clair');
    same(lightSys, p.palette.light, p.id + ' clair (système)');
  }
  // Classique = styles.css d'origine (non modifié)
  const base = block(BASE_CSS, ':root');
  for (const t of U.TOKENS) assert.equal(base[t], U.PRESETS[0].palette.dark[t], 'classique ' + t);
});

/* Contraste AA (WCAG 2.x) : rapport (L1 + 0,05) / (L2 + 0,05), L = luminance relative.
   Seuil 4,5 pour le texte normal. Vérifié pour texte, texte secondaire, texte discret et accent
   sur fond, surface et surface 2, dans chaque univers et chaque mode. */
test('contraste AA : texte et accent sur les surfaces, chaque univers, chaque mode', () => {
  const rows = [];
  for (const p of U.PRESETS) for (const mode of ['dark', 'light']) {
    const t = p.palette[mode];
    // T9 : le Classique est contrôlé comme les autres univers (fond, surface, surface 2).
    const backs = ['bg', 'surface', 'surface-2'];
    for (const fg of ['text', 'text-2', 'muted', 'accent']) for (const bg of backs) {
      const c = U.contrast(t[fg], t[bg]);
      rows.push(`${p.id}/${mode} ${fg} sur ${bg} = ${c.toFixed(2)}`);
      assert.ok(c >= 4.5, `${p.id} ${mode} : ${fg} sur ${bg} = ${c.toFixed(2)} < 4,5`);
    }
    // Texte des boutons principaux (accent-ink sur accent) : plus d'exception (T9 : encre sombre sur le rouge signal sombre).
    assert.ok(U.contrast(t['accent-ink'], t.accent) >= 4.5, `${p.id} ${mode} : texte sur accent`);
  }
  assert.ok(rows.length >= 5 * 2 * 4);
});

test('contraste T9 : jetons réels de styles.css (accents de réglage et couleurs d\'état) ≥ 4,5, clair et sombre', () => {
  const root = block(BASE_CSS, ':root');
  for (const mode of ['dark', 'light']) {
    const t = mode === 'dark' ? root : Object.assign({}, root, block(BASE_CSS, ":root[data-theme='light']"));
    const backs = ['bg', 'surface', 'surface-2'];
    for (const fg of ['text', 'text-2', 'muted', 'accent', 'good', 'warn', 'bad']) for (const bg of backs) assert.ok(U.contrast(t[fg], t[bg]) >= 4.5, `${mode} ${fg}/${bg}`);
    assert.ok(U.contrast(t['accent-ink'], t.accent) >= 4.5, mode + ' : texte sur accent');
    for (const a of ['amber', 'mint', 'ice', 'mono']) {
      const ac = Object.assign({}, t, block(BASE_CSS, mode === 'dark' ? `:root[data-accent='${a}']` : `:root[data-theme='light'][data-accent='${a}']`));
      for (const bg of backs) assert.ok(U.contrast(ac.accent, ac[bg]) >= 4.5, `${mode} accent ${a}/${bg}`);
      assert.ok(U.contrast(ac['accent-ink'], ac.accent) >= 4.5, `${mode} accent ${a} : texte sur accent`);
    }
  }
});

test('contraste : couleurs d\'état (bon / attention / élevé) restent ≥ 3 sur la surface de chaque univers', () => {
  const dark = block(BASE_CSS, ':root');
  const light = block(BASE_CSS, ":root[data-theme='light']");
  for (const p of U.PRESETS) for (const [mode, src] of [['dark', dark], ['light', light]]) {
    for (const k of ['good', 'warn', 'bad']) {
      const c = U.contrast(src[k], p.palette[mode].surface);
      assert.ok(c >= 3, `${p.id} ${mode} : ${k} = ${c.toFixed(2)}`);
    }
  }
});

test('palette dérivée d\'un univers créé : toujours lisible, corrections signalées', () => {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed; };
  const hex = () => '#' + (rnd() % 0x1000000).toString(16).padStart(6, '0');
  for (let i = 0; i < 300; i++) {
    const d = U.derivePalettes(hex(), hex());
    for (const mode of ['dark', 'light']) {
      const t = d[mode];
      for (const fg of ['text', 'text-2', 'muted', 'accent']) for (const bg of ['bg', 'surface', 'surface-2']) {
        assert.ok(U.contrast(t[fg], t[bg]) >= 4.5, `${mode} ${fg}/${bg}`);
      }
      assert.ok(U.contrast(t['accent-ink'], t.accent) >= 4.5);
      for (const k of U.TOKENS) assert.ok(/^(#[0-9a-f]{6}|rgba\(\d+, \d+, \d+, 0\.\d+\))$/.test(t[k]), k + ' = ' + t[k]);
    }
  }
  // Gris moyen + rouge pur : fond et accent corrigés dans les deux modes, avec explication
  const g = U.derivePalettes('#ff0000', '#808080');
  same(g.notes.sort(), ['accent-dark', 'accent-light', 'bg-dark', 'bg-light']);
  g.notes.forEach((n) => assert.ok(U.NOTE_TEXT[n]));
  // Palette déjà correcte : aucune correction en mode sombre
  same(U.derivePalette('#5cc8ff', '#05070f', 'dark').notes, []);
});

const good = () => ({ name: 'Pirates', role: 'Capitaine', decor: 'Archipel', metaphor: 'trail', accent: '#12a0c0', bg: '#0a1020', words: { quest: 'Cap', xp: 'Doublons' }, ranks: ['Mousse', 'Matelot'] });

test('validation : univers correct accepté, copie propre renvoyée', () => {
  const r = U.validateUniverse(good());
  assert.ok(r.ok, r.errors.join());
  same(r.value.words, { quest: 'Cap', xp: 'Doublons' });
  const r2 = U.validateUniverse(Object.assign(good(), { name: '  Mer   du  Sud ', words: { quest: '' } }));
  assert.equal(r2.value.name, 'Mer du Sud');
  same(r2.value.words, {});
});

test('validation stricte : types, longueurs, couleurs #rrggbb, champs inconnus', () => {
  const bad = (patch, why) => assert.equal(U.validateUniverse(Object.assign(good(), patch)).ok, false, why);
  for (const c of ['#FFF', '#fff', 'red', '#ff00007', '#GG0000', '#ABCDEF', 'rgb(1,2,3)', 'url(x)', '#000000;color:red', 12, null]) bad({ accent: c }, 'accent ' + c);
  bad({ bg: 'var(--text)' }, 'bg variable');
  bad({ name: '' }, 'nom vide');
  bad({ name: 'x'.repeat(41) }, 'nom trop long');
  bad({ name: 42 }, 'nom non texte');
  bad({ role: 'a' + String.fromCharCode(0) + 'b' }, 'caractère de contrôle');
  bad({ decor: 'a' + String.fromCharCode(0x202e) + 'b' }, 'inversion bidi');
  bad({ metaphor: 'castle' }, 'métaphore inconnue');
  bad({ words: { evil: 'x' } }, 'mot inconnu');
  bad({ words: { quest: 'x'.repeat(25) } }, 'mot trop long');
  bad({ words: ['a'] }, 'mots en liste');
  bad({ ranks: [] }, 'aucun rang');
  bad({ ranks: Array(21).fill('a') }, 'trop de rangs');
  bad({ ranks: [{}] }, 'rang non texte');
  bad({ ranks: 'a,b' }, 'rangs en texte');
  bad({ script: '<b>' }, 'champ inconnu');
  bad({ id: '../x' }, 'identifiant invalide');
  bad({ base: 'nope' }, 'départ inconnu');
  assert.equal(U.validateUniverse([good()]).ok, false);
  assert.equal(U.validateUniverse(null).ok, false);
  // Le texte n'est jamais interprété : il est gardé tel quel puis échappé à l'affichage
  assert.equal(U.validateUniverse(Object.assign(good(), { name: '<img src=x onerror=alert(1)>' })).value.name, '<img src=x onerror=alert(1)>');
});

test('import / export JSON : aller-retour, refus des fichiers douteux', () => {
  const u = Object.assign({ id: 'u-abcd1234' }, U.validateUniverse(good()).value);
  const text = U.exportText(u);
  assert.ok(!text.includes('u-abcd1234'), 'identifiant non exporté');
  const r = U.parseImport(text);
  assert.ok(r.ok, r.errors.join());
  assert.equal(r.value.id, undefined);
  assert.equal(r.value.name, 'Pirates');
  assert.equal(U.parseImport('').ok, false);
  assert.equal(U.parseImport('{oops').ok, false);
  assert.equal(U.parseImport('x'.repeat(U.LIMITS.importChars + 1)).ok, false);
  assert.equal(U.parseImport(JSON.stringify({ kind: 'autre', v: 1, universe: good() })).ok, false);
  assert.equal(U.parseImport(JSON.stringify({ kind: 'lifespan-universe', v: 2, universe: good() })).ok, false);
  assert.equal(U.parseImport(JSON.stringify({ kind: 'lifespan-universe', v: 1, universe: good(), extra: 1 })).ok, false);
  // __proto__ dans le JSON = champ inconnu (aucune pollution de prototype)
  const evil = '{"kind":"lifespan-universe","v":1,"universe":{"__proto__":{"x":1},"name":"a","metaphor":"space","accent":"#112233","bg":"#000000","ranks":["a"]}}';
  assert.equal(U.parseImport(evil).ok, false);
  assert.equal({}.x, undefined);
});

test('ancien profil sans champ « universe » : Classique, sans erreur ni modification', () => {
  const old = { id: 'p1', name: 'Alex', values: {} };
  const s = U.stateOf(old);
  assert.equal(JSON.stringify(s), JSON.stringify({ active: 'classic', custom: [] }));
  assert.equal(old.universe, undefined);
  assert.equal(U.resolve(s).id, 'classic');
  assert.equal(U.resolve(U.stateOf(null)).id, 'classic');
  assert.equal(U.resolve(U.stateOf({ universe: 'garbage' })).id, 'classic');
  assert.equal(U.resolve(U.stateOf({ universe: { active: 'inconnu', custom: 5 } })).id, 'classic');
  // Univers créés invalides ignorés, valides gardés
  const ok = Object.assign({ id: 'u-zzzz9999' }, U.validateUniverse(good()).value);
  const s2 = U.stateOf({ universe: { active: 'u-zzzz9999', custom: [ok, { id: 'u-bad00000', name: 'x', accent: 'red' }] } });
  assert.equal(s2.custom.length, 1);
  const r = U.resolve(s2);
  assert.equal(r.custom, true);
  assert.equal(r.metaphor, 'trail');
  assert.equal(U.resolve(s2, 'space').name, 'Explorateur spatial');
});

test('traduction anglaise : tous les textes des univers prêts à l\'emploi, sans conflit', () => {
  const EN = loadLS(['i18n/en-univers.js']).I18N_EN;
  const MAIN = loadLS(['i18n-en.js']).I18N_EN;
  for (const p of U.PRESETS) {
    for (const s of [p.name, p.role, p.decor, ...Object.values(p.words), ...p.ranks]) assert.ok(EN[s] || MAIN[s], 'traduction manquante : ' + s);
  }
  for (const k of [...Object.values(U.KEY_LABELS), ...Object.values(U.METAPHOR_LABELS), ...Object.values(U.NOTE_TEXT)]) assert.ok(EN[k], 'traduction manquante : ' + k);
  for (const k of Object.keys(EN)) if (k in MAIN) assert.equal(EN[k], MAIN[k], 'conflit avec i18n-en.js : ' + k);
});
