// U — mise en page mobile et boutons : lecture du CSS (pas de navigateur).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'app', 'css', 'styles.css'), 'utf8').replace(/\r\n/g, '\n');
// CSS sans les blocs @media / @container (règles de base seulement)
const noMedia = css.replace(/@(?:media|container)[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const rule = (src, sel) => { const m = src.match(new RegExp('(?:^|\\n)' + esc(sel) + '\\s*\\{([^}]*)\\}')); return m ? m[1] : ''; };

test("sous 720 px, .grid n'a qu'une seule colonne", () => {
  const base = rule(noMedia, '.grid');
  assert.match(base, /grid-template-columns:\s*minmax\(0,\s*1fr\)\s*;/, 'colonne unique par défaut');
  assert.doesNotMatch(base, /repeat\(/);
  assert.match(css, /@media \(min-width: 720px\) \{\s*\.grid \{ grid-template-columns: repeat\(6/, 'les 6 colonnes ne commencent qu\'à 720 px');
});

test('.span-2 ne crée pas de seconde colonne sur téléphone', () => {
  assert.equal(rule(noMedia, '.span-2'), '');
});

test('.btn a une hauteur minimale de 44 px', () => {
  const all = [...css.matchAll(/(?:^|\n)\.btn \{([^}]*)\}/g)].map((m) => m[1]).join(';');
  const mins = [...all.matchAll(/min-height:\s*(\d+)px/g)].map((m) => +m[1]);
  assert.ok(mins.length && Math.min(...mins) >= 44, 'min-height ' + mins.join(','));
  assert.match(css, /\.btn\.sm \{[^}]*min-height: 36px/);
  assert.match(css, /\.btn\.sm::before[^{]*\{[^}]*max\(100%, 44px\)/, 'zone tactile 44 px pour .sm');
});

test('--r-btn est défini et utilisé par .btn', () => {
  assert.match(css, /--r-btn:\s*\d+px/);
  assert.match(rule(noMedia, '.btn'), /border-radius:\s*var\(--r-btn\)/);
});

test('boutons : trois variantes et requête de conteneur sur .tile', () => {
  assert.match(css, /\.btn\.primary \{/);
  assert.match(css, /\.btn\.ghost \{/);
  assert.match(css, /\.tile \{ container-type: inline-size/);
  assert.match(css, /@container tile \(max-width: 359px\)/);
});
