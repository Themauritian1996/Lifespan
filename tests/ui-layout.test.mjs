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

// D1 — système de design : jetons partagés et corrections téléphone
const cssDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', 'css');
const D1_FILES = ['styles', 'gamify', 'missions', 'units', 'motion', 'fx', 'hero', 'onboarding', 'ai', 'wellbeing', 'univers', 'plan', 'rewards', 'extras', 'scene'];
const allCss = D1_FILES.map((f) => readFileSync(join(cssDir, f + '.css'), 'utf8').replace(/\r\n/g, '\n')).join('\n');

test('D1 : jetons d\'espacement, de texte, de rayon, d\'ombre et de bordure définis', () => {
  for (let i = 1; i <= 6; i++) assert.match(css, new RegExp('--s-' + i + ':\\s*\\d+px'), '--s-' + i);
  for (let i = 1; i <= 5; i++) assert.match(css, new RegExp('--fs-' + i + ':\\s*\\d+px'), '--fs-' + i);
  for (const t of ['--r-tile', '--r-btn', '--r-chip', '--r-card', '--sh-1', '--sh-2', '--bw']) assert.match(css, new RegExp(t + ':'), t);
});

test('D1 : texte courant limité à l\'échelle de 5 tailles (seuls chiffres d\'affichage, logo, graphiques et onglets en px)', () => {
  const lit = [...allCss.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)].map((m) => +m[1]);
  // < 18 px : uniquement 10/10.5 (graphiques SVG, barre d'onglets) et 14 (logo) ; le reste passe par --fs-1…5
  const small = lit.filter((v) => v < 18 && ![10, 10.5, 14].includes(v));
  assert.deepEqual(small, [], 'tailles hors échelle : ' + small.join(', '));
  const used = (allCss.match(/var\(--fs-[1-5]\)/g) || []).length;
  assert.ok(used >= 100, 'jetons --fs utilisés ' + used);
});

test('D1 : titres de section qui passent à la ligne au lieu de se couper', () => {
  assert.match(css, /\.section-title \{[^}]*flex-wrap: wrap/);
});

test('D1 : check-in et boutique en deux colonnes sur téléphone', () => {
  assert.match(css, /\.checkin-grid \{ grid-template-columns: repeat\(auto-fit, minmax\(min\(100%, 128px\), 1fr\)\)/);
  assert.match(allCss, /\.rw-shop-grid \{ grid-template-columns: repeat\(auto-fill, minmax\(min\(100%, 140px\), 1fr\)\)/);
});

test('D1 : étapes du profil avec zone tactile 44 px', () => {
  assert.match(css, /\.steps button::before \{[^}]*max\(100%, 44px\)/);
});

// M1 — mobile tactile, Android bord à bord et feuilles avec barre d'actions collante
const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const planCss = readFileSync(join(cssDir, 'plan.css'), 'utf8').replace(/\r\n/g, '\n');
const onbCss = readFileSync(join(cssDir, 'onboarding.css'), 'utf8').replace(/\r\n/g, '\n');

test('M1 : barres d\'actions collantes en bas des feuilles au-dessus de --sab', () => {
  assert.match(css, /\.sheet-foot \{[^}]*position:\s*sticky[^}]*bottom:\s*0[^}]*var\(--sab\)/s);
  assert.match(planCss, /\.plan-wiz-foot \{[^}]*position:\s*sticky[^}]*bottom:\s*0[^}]*var\(--sab\)/s);
  assert.match(onbCss, /\.onb-actions \{[^}]*position:\s*sticky[^}]*bottom:\s*0[^}]*var\(--sab\)/s);
});

test('M1 : pas de 100vh seul ni 92vh dans les feuilles, et --sab utilisé partout', () => {
  assert.doesNotMatch(planCss, /(?:min|max)-height:\s*(?:100|92|88)vh\b/);
  assert.doesNotMatch(css, /\.sheet\s*\{[^}]*(?:100|92|88)vh\b/s);
  assert.match(css, /\.tabbar \{[^}]*var\(--sab\)/s);
  assert.match(css, /main#view \{[^}]*var\(--sab\)/s);
  assert.match(css, /\.sheet-body \{[^}]*var\(--sab\)/s);
  assert.match(css, /\.toast \{[^}]*var\(--sab\)/s);
  assert.match(css, /\.toast\.out \{[^}]*pointer-events:\s*none/);
});

test('M1 : réglage Android bord à bord présent dans capacitor.config.json', () => {
  const cap = JSON.parse(readFileSync(join(rootDir, 'capacitor.config.json'), 'utf8'));
  assert.equal(cap.android && cap.android.adjustMarginsForEdgeToEdge, 'force');
});

// FIX-UI — corrections revue qa-guard mobile (zoom, cibles 44 px, aperçu du plan, clavier, effets fixes)
const appJsDir = join(rootDir, 'app', 'js', 'app');
const sheetsJs = readFileSync(join(appJsDir, 'sheets.js'), 'utf8').replace(/\r\n/g, '\n');
const viewSimJs = readFileSync(join(appJsDir, 'view-sim.js'), 'utf8').replace(/\r\n/g, '\n');
const fxJs = readFileSync(join(appJsDir, 'fx.js'), 'utf8').replace(/\r\n/g, '\n');
const motionJs = readFileSync(join(appJsDir, 'motion.js'), 'utf8').replace(/\r\n/g, '\n');

test('FIX-UI : syncVV divise --sheet-vh et --sheet-vtop par le zoom du body et bascule kb-open', () => {
  assert.match(sheetsJs, /parseFloat\(getComputedStyle\(document\.body\)\.zoom\)\s*\|\|\s*1/);
  assert.match(sheetsJs, /setProperty\('--sheet-vh',\s*Math\.round\(vv\.height\s*\/\s*z\)\s*\+\s*'px'\)/);
  assert.match(sheetsJs, /setProperty\('--sheet-vtop',\s*Math\.round\(vv\.offsetTop\s*\/\s*z\)\s*\+\s*'px'\)/);
  assert.match(sheetsJs, /classList\.toggle\('kb-open',\s*vv\.height\s*<\s*window\.innerHeight\s*-\s*100\)/);
  // Vérification arithmétique aux 3 tailles de texte (1, 1.1, 1.22) sur un écran 740 px
  for (const [z, expected] of [[1, 740], [1.1, 673], [1.22, 607]]) {
    assert.equal(Math.round(740 / z), expected, 'zoom ' + z);
  }
});

test('FIX-UI : #sim-goal-quick et boutons d\'échéance .goal-dl ont min-height 44 px', () => {
  assert.doesNotMatch(viewSimJs, /class="btn primary sm"[^>]*id="sim-goal-quick"/);
  assert.match(css, /\.sim-sticky-act \.btn \{[^}]*min-height:\s*44px/);
  assert.match(css, /\.sim-goal-card \.seg button,\s*\.goal-dl button \{[^}]*min-height:\s*44px/);
});

test('FIX-UI : barre d\'actions de l\'aperçu du plan sur une seule ligne à 360 px', () => {
  assert.match(planCss, /\.plan-prev-foot \{[^}]*flex-wrap:\s*nowrap/s);
  assert.match(planCss, /\.plan-prev-foot \.plan-sec-btn \{[^}]*min-height:\s*44px/s);
  assert.match(planCss, /\.plan-prev-foot \.plan-main-btn \{[^}]*flex:\s*1\s+1\s+auto/s);
});

test('FIX-UI : clavier ouvert retire --sab dans les feuilles', () => {
  assert.match(css, /#sheet\.kb-open \{[^}]*--sab:\s*0px/);
  assert.match(css, /#sheet\.kb-open \.sheet-foot \{[^}]*padding-bottom:\s*12px/);
  assert.match(planCss, /#sheet\.kb-open \.plan-wiz-foot \{[^}]*padding-bottom:\s*12px/);
});

test('FIX-UI : effets position:fixed (fx.js et motion.js) compensent le zoom du body', () => {
  assert.match(fxJs, /bodyZoom\s*=\s*\(\)\s*=>/);
  assert.match(fxJs, /d\.style\.left\s*=\s*\(clamp\(x,\s*52,\s*vw - 52\)\s*\/\s*z\)/);
  assert.match(fxJs, /flash\.style\.left\s*=\s*\(pt\.x\s*\/\s*z\)/);
  assert.match(motionJs, /bodyZoom\s*=\s*\(\)\s*=>/);
  assert.match(motionJs, /d\.style\.left\s*=\s*\(e\.clientX\s*\/\s*z\)/);
});
