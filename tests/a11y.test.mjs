// T9 — accessibilité et traductions : contrôles statiques (CSS, gabarits) et traduction anglaise des textes composés d'univers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { APP_JS } from './helpers/load.mjs';

const read = (f) => readFileSync(join(APP_JS, f), 'utf8');
const css = (f) => readFileSync(join(APP_JS, '..', 'css', f), 'utf8');
const STYLES = css('styles.css');

test('mouvement réduit : préférence système et réglage de l\'app, dans chaque feuille de style animée', () => {
  assert.match(STYLES, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(STYLES, /:root\[data-motion='reduce'\]/);
  for (const f of ['gamify.css', 'scene.css']) {
    assert.match(css(f), /@media \(prefers-reduced-motion: reduce\)/, f);
    assert.match(css(f), /data-motion='reduce'/, f);
  }
});

test('focus visible : règle globale, aucune suppression du contour sans remplacement', () => {
  assert.match(STYLES, /:focus-visible \{ outline: 2px solid var\(--accent\)/);
  for (const f of ['styles.css', 'gamify.css', 'scene.css', 'univers.css', 'wellbeing.css']) {
    const bad = css(f).split('\n').filter((l) => /outline:\s*(none|0)\b/.test(l) && !/:focus-visible|:focus:not/.test(l));
    assert.deepEqual(bad, [], f + ' : outline supprimé');
  }
});

// Dernière déclaration d'une propriété pour un sélecteur exact dans styles.css (ordre du fichier = cascade).
function lastDecl(sel, prop) {
  let val = null;
  const re = new RegExp('(?:^|\\n)' + sel.replace(/[.[\]()]/g, '\\$&') + '\\s*\\{([^}]*)\\}', 'g');
  for (const m of STYLES.matchAll(re)) { const d = m[1].match(new RegExp('(?:^|[;\\s])' + prop + '\\s*:\\s*([^;]+)')); if (d) val = d[1].trim(); }
  return val;
}

test('cibles tactiles ≥ 44 px : boutons, boutons-icônes, jours, champs', () => {
  assert.equal(lastDecl('.btn', 'min-height'), '44px');
  assert.equal(lastDecl('.icon-btn, .days button', 'width'), '44px');
  assert.equal(lastDecl('.icon-btn, .days button', 'height'), '44px');
  assert.equal(lastDecl("input[type='range']", 'height'), '44px');
  // Petits contrôles : zone de clic élargie à 44 px par un pseudo-élément
  for (const sel of ['.btn.sm::before', '.chk::before', '.seg button::before', '.opt-btns button::before']) assert.ok(STYLES.includes(sel), sel);
  assert.match(STYLES, /height: max\(100%, 44px\)/);
});

test('titres : un seul h1 par écran, jamais de h3 sans h2 avant', () => {
  for (const f of ['view-now.js', 'view-sim.js', 'view-time.js', 'view-quests.js', 'view-science.js']) {
    const src = read('app/' + f);
    const tpl = src.slice(src.indexOf('view.innerHTML'));
    assert.equal((tpl.match(/<h1[ >]/g) || []).length, 1, f + ' : un h1');
    const first2 = tpl.indexOf('<h2'), first3 = tpl.indexOf('<h3');
    if (first3 >= 0) assert.ok(first2 >= 0 && first2 < first3, f + ' : h3 avant h2');
  }
});

test('graphiques et canvas : alternative texte', () => {
  for (const f of ['app/view-now.js', 'app/view-sim.js', 'app/view-time.js']) {
    for (const m of read(f).matchAll(/<canvas\b[^>]*>/g)) assert.match(m[0], /role="img"[^>]*aria-label=|aria-hidden="true"/, f + ' : ' + m[0]);
  }
  assert.match(read('charts.js'), /<table class="sr-only">/, 'tableau masqué des courbes');
  assert.match(read('app/view-quests.js'), /role="img" aria-label="\$\{esc\('XP par jour/, 'XP de la semaine');
});

// Traduction anglaise : contexte vm avec la préférence « en » déjà enregistrée.
function enT() {
  const store = { 'lifespan.prefs': JSON.stringify({ lang: 'en' }) };
  const ctx = { console, navigator: { language: 'fr' }, localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem() {}, removeItem() {} } };
  ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  for (const f of ['i18n-en.js', 'i18n/en-gamify.js', 'i18n/en-univers.js', 'i18n/en-wellbeing.js', 'i18n/en-scene.js', 'i18n.js', 'app/univers.js']) vm.runInContext(read(f), ctx, { filename: f });
  assert.equal(ctx.LS.i18n.lang, 'en');
  return { t: ctx.LS.i18n.t, U: ctx.LS.Univers };
}
const FRENCH = /[àâçéèêëîïôùûœ]|\b(du|de la|au|encore|faites|gagnés|jour|semaine|Série)\b/;

test('anglais : textes composés avec un mot d\'univers (Rituel du jour, Floraison 3 j, +60 Pépites…) dans chaque univers', () => {
  const { t, U } = enT();
  const checked = [];
  for (const p of U.PRESETS.filter((x) => x.id !== 'classic')) {
    const w = p.words, r = p.ranks;
    const cases = [
      w.challenge + ' du jour', w.challenge + ' de la semaine', w.habit + ' du jour', w.quest + ' du jour',
      w.streak + ' 3 j', '+60 ' + w.xp, '250 ' + w.xp + ' gagnés', '14 ' + w.habit + ' faites', '3 ' + w.perfect_day,
      '280 / 540 ' + w.xp, w.rank + ' 3 / 9 · ' + r[2], r[3] + ' au ' + w.level.toLowerCase() + ' 7 · encore 920 ' + w.xp,
      w.xp, w.level, w.rank, w.quest, w.quests, w.streak, w.badge, w.challenge, w.perfect_day, w.habit, w.progress, p.name, p.role, p.decor, ...r
    ];
    for (const fr of cases) {
      const en = t(fr);
      checked.push(fr + ' → ' + en);
      assert.ok(!FRENCH.test(en), `${p.id} : « ${fr} » reste français : « ${en} »`);
    }
  }
  assert.ok(checked.length > 100);
  // Exemples exacts demandés par la tâche
  assert.equal(t('Rituel du jour'), 'Daily ritual');
  assert.equal(t('Floraison 3 j'), 'Bloom 3 d');
  assert.equal(t('+60 Pépites'), '+60 Nuggets');
  // Un texte sans mot d'univers connu n'est pas modifié par les motifs composés
  assert.equal(t('Truc inconnu du jour'), 'Truc inconnu du jour');
});

test('anglais : phrases composées des réglages (notifications, remise à zéro)', () => {
  const { t } = enT();
  const a = t('Autorise les notifications pour recevoir les rappels. Sur le site, un rappel s\'affiche quand Lifespan est ouvert ou installé sur l\'écran d\'accueil. Pour un rappel garanti même téléphone verrouillé, ajoute-les à ton agenda ou utilise l\'app Android.');
  assert.ok(a.startsWith('Allow notifications to receive reminders.') && !FRENCH.test(a), a);
  const b = t('« Réinitialiser » remet à zéro XP, badges, quêtes et check-ins du profil actif, sans toucher à tes valeurs de santé. « Effacer » supprime tous les profils de cet appareil.');
  assert.ok(b.includes('from this device') && !FRENCH.test(b), b);
});
